// Testimonios de /comunidad: quién los escribió, sin exponer de más.
//
// La llave pública no puede leer `profiles` de otras personas (RLS: cada quien
// ve el suyo y el admin todos), así que el join `profiles:user_id` llegaba
// vacío y todos salían como "Usuario HCE · Estudiante". La función
// `testimonios_publicos` (supabase/testimonios-nombres.sql) devuelve cada
// testimonio con solo el nombre, país, hospital o institución, profesión y
// especialidad de su autor:
// ni correo, ni teléfono, ni id de usuario. Si la función aún no existe, se lee
// la tabla como antes y la página sigue funcionando igual que hoy.

// Si el perfil no tiene nombre (no debería pasar: el testimonio exige cuenta),
// se atribuye a la escuela en general sin inventar una profesión.
export const AUTOR_SIN_NOMBRE = 'Alumno de HCE';

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'do', 'dos', 'van', 'von']);

// Nombre como lo escribió la persona; solo se acomoda si viene TODO en
// mayúsculas o todo en minúsculas ("MARIA JOSE DE LA CRUZ" -> "Maria Jose de la Cruz").
export function nombrePublico(nombre) {
  const limpio = String(nombre ?? '').replace(/\s+/g, ' ').trim();
  if (!limpio) return '';
  const todoMayus = limpio === limpio.toLocaleUpperCase('es-MX');
  const todoMinus = limpio === limpio.toLocaleLowerCase('es-MX');
  if (!todoMayus && !todoMinus) return limpio;
  return limpio.toLocaleLowerCase('es-MX').split(' ').map((palabra, i) => (
    i > 0 && PARTICULAS.has(palabra)
      ? palabra
      : palabra.replace(/(^|[-'’])(\p{L})/gu, (_, sep, letra) => sep + letra.toLocaleUpperCase('es-MX'))
  )).join(' ');
}

const sinAcentos = (texto) => texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// "Médico Especialista · Cardiología". Sin profesión ni especialidad: ''.
export function detalleProfesional(profesion, especialidad) {
  const prof = String(profesion ?? '').trim();
  const esp = String(especialidad ?? '').trim();
  const partes = [];
  if (prof && sinAcentos(prof) !== 'otro') partes.push(prof);
  if (esp && !partes.some((p) => sinAcentos(p).includes(sinAcentos(esp)))) partes.push(esp);
  return partes.join(' · ');
}

// Autor listo para mostrar. Acepta la fila de `testimonios_publicos`
// (autor_*), la fila vieja con `profiles` embebido o un respaldo local.
export function autorDeTestimonio(item) {
  const perfil = item?.profiles || {};
  const nombre = nombrePublico(item?.autor_nombre ?? perfil.nombre_completo);
  return {
    nombre: nombre || AUTOR_SIN_NOMBRE,
    tieneNombre: Boolean(nombre),
    pais: String(item?.autor_pais ?? perfil.pais ?? '').trim(),
    institucion: String(item?.autor_institucion ?? perfil.institucion ?? '').trim(),
    // Foto de perfil (3 dic, pedido de la Dra. Trejo): solo direcciones https.
    foto: /^https:\/\//.test(String(item?.autor_foto ?? perfil.avatar_url ?? '')) ? String(item?.autor_foto ?? perfil.avatar_url) : '',
    detalle: detalleProfesional(item?.autor_profesion ?? perfil.grado, item?.autor_especialidad ?? perfil.especialidad),
  };
}

export const esTestimonioPropio = (item, userId) => (
  typeof item?.es_mio === 'boolean' ? item.es_mio : Boolean(userId && item?.user_id === userId)
);

// Lectura de hoy (respaldo si la función SQL aún no se ha corrido).
const SELECT_ANTERIOR = `
  id, user_id, experience, content, rating, image_url, created_at,
  profiles:user_id ( nombre_completo, avatar_url, pais, institucion, grado, especialidad )
`;

export async function cargarTestimonios(supabase, experiencias) {
  const { data, error } = await supabase.rpc('testimonios_publicos', { p_experiencias: experiencias });
  if (!error) return data || [];

  const anterior = await supabase
    .from('testimonials')
    .select(SELECT_ANTERIOR)
    .in('experience', experiencias)
    .order('created_at', { ascending: false });
  if (anterior.error) throw anterior.error;
  return anterior.data || [];
}
