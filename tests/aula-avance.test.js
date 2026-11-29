// Reglas del aula (29 nov): autocompletar lecturas/PDF/web, aviso al avanzar,
// notas y dudas solo en contenido, guardar el curso sin conexión y visor.
import { describe, it, expect } from 'vitest';
import {
  contarPalabras, segundosParaCompletar, accionAlAvanzar, llevaNotasYDudas, formatoCuenta,
  MINIMO_LECTURA, MAXIMO_LECTURA, TIEMPO_PDF_WEB,
} from '../src/lib/aulaAvance';
import { guardableSinConexion, idMaterialLeccion, leccionesGuardadas, guardarCursoSinConexion } from '../src/lib/sinConexion';
import { esPdf, esImagen, seVeEnAula, conAjusteAncho } from '../src/lib/visorAula';
import { TIPOS_CON_REPASO, nombreDescarga, leccionesBloqueadas } from '../src/lib/lecciones';

const palabras = (n) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(' ');

describe('autocompletar lecciones', () => {
  it('cuenta palabras sin las marcas del editor', () => {
    expect(contarPalabras('# Título\n**ECMO** {rojo}VA{/rojo} [enlace](https://x.test) <p>fin</p>')).toBe(5);
    expect(contarPalabras('')).toBe(0);
  });

  it('lectura: según el largo, entre 30 s y 3 min', () => {
    expect(segundosParaCompletar({ tipo: 'texto', contenido: { texto: 'corto' } })).toBe(MINIMO_LECTURA);
    expect(segundosParaCompletar({ tipo: 'texto', contenido: { texto: palabras(400) } })).toBe(120);
    expect(segundosParaCompletar({ tipo: 'texto', contenido: { texto: palabras(5000) } })).toBe(MAXIMO_LECTURA);
  });

  it('PDF y web: 60 s; lo demás no se marca solo', () => {
    expect(segundosParaCompletar({ tipo: 'pdf' })).toBe(TIEMPO_PDF_WEB);
    expect(segundosParaCompletar({ tipo: 'web' })).toBe(TIEMPO_PDF_WEB);
    for (const tipo of ['video', 'tarea', 'examen', 'encuesta', 'sesion']) expect(segundosParaCompletar({ tipo })).toBeNull();
    expect(segundosParaCompletar({ tipo: 'texto', implicita: true })).toBeNull();
    expect(segundosParaCompletar(null)).toBeNull();
  });

  it('formato de la cuenta regresiva', () => {
    expect(formatoCuenta(65)).toBe('1:05');
    expect(formatoCuenta(0)).toBe('0:00');
  });
});

describe('aviso al pasar a la siguiente', () => {
  it('pregunta si la lección se puede marcar y no está hecha', () => {
    expect(accionAlAvanzar({ hecha: false, marcable: true })).toBe('preguntar');
    expect(accionAlAvanzar({ hecha: true, marcable: true })).toBe('ir');
    // Examen, encuesta, tarea, video que mide, o administrador: no se pregunta.
    expect(accionAlAvanzar({ hecha: false, marcable: false })).toBe('ir');
  });

  it('curso en orden: solo "Marcar y seguir" si marcarla abre la siguiente', () => {
    expect(accionAlAvanzar({ hecha: false, marcable: true, siguienteBloqueada: true, seAbreAlMarcar: true })).toBe('marcar');
    expect(accionAlAvanzar({ hecha: false, marcable: true, siguienteBloqueada: true, seAbreAlMarcar: false })).toBe('bloqueada');
    expect(accionAlAvanzar({ hecha: false, marcable: false, siguienteBloqueada: true, seAbreAlMarcar: true })).toBe('bloqueada');
  });

  it('marcar la actual abre la siguiente en un curso en orden (y no se brinca otras pendientes)', () => {
    const lecciones = [{ id: 1, tipo: 'texto' }, { id: 2, tipo: 'pdf' }, { id: 3, tipo: 'texto' }];
    expect(leccionesBloqueadas(lecciones, {}, 'secuencial').has(2)).toBe(true);
    expect(leccionesBloqueadas(lecciones, { 1: { completada: true } }, 'secuencial').has(2)).toBe(false);
    // Estando en la 2 sin haber hecho la 1, marcar la 2 no abre la 3.
    expect(leccionesBloqueadas(lecciones, { 2: { completada: true } }, 'secuencial').has(3)).toBe(true);
  });
});

describe('notas y dudas', () => {
  it('solo en lecciones de contenido', () => {
    for (const tipo of ['video', 'texto', 'pdf', 'web', 'tarea', 'sesion']) expect(llevaNotasYDudas({ tipo })).toBe(true);
    expect(llevaNotasYDudas({ tipo: 'examen' })).toBe(false);
    expect(llevaNotasYDudas({ tipo: 'encuesta' })).toBe(false);
    expect(llevaNotasYDudas({ tipo: 'video', implicita: true })).toBe(true);
  });
});

describe('PDF con repaso y fuentes', () => {
  it('los PDF (artículos) llevan repaso y fuentes', () => {
    expect(TIPOS_CON_REPASO).toEqual(expect.arrayContaining(['texto', 'web', 'pdf']));
  });

  it('nombre de descarga seguro', () => {
    expect(nombreDescarga('Artículo: ECMO/VA')).toBe('Artículo ECMO VA.pdf');
    expect(nombreDescarga('guia.pdf')).toBe('guia.pdf');
    expect(nombreDescarga('')).toBe('documento.pdf');
  });
});

describe('guardar el curso sin conexión', () => {
  const lecciones = [
    { id: 1, tipo: 'texto', titulo: 'Lectura', contenido: { texto: 'Hola' } },
    { id: 2, tipo: 'pdf', titulo: 'Artículo', contenido: { archivo_path: '7/2/a.pdf' } },
    { id: 3, tipo: 'texto', titulo: 'Vacía', contenido: { texto: '  ' } },
    { id: 4, tipo: 'video', titulo: 'Video', contenido: {} },
    { id: 5, tipo: 'pdf', titulo: 'Sin archivo', contenido: {} },
  ];

  it('solo lecturas con texto y PDF con archivo', () => {
    expect(lecciones.filter(guardableSinConexion).map((l) => l.id)).toEqual([1, 2]);
  });

  it('usa el mismo id que el botón de cada lección', () => {
    expect(idMaterialLeccion(7, lecciones[0])).toBe('7:1:texto');
    expect(idMaterialLeccion(7, lecciones[1])).toBe('7:2:pdf');
  });

  it('marca en el temario las lecciones ya guardadas de este curso', () => {
    const materiales = [{ id: '7:2:pdf' }, { id: '8:1:texto' }, { id: '7:4:archivo-9' }];
    expect([...leccionesGuardadas(materiales, 7, lecciones)]).toEqual([2]);
    expect(leccionesGuardadas([], 7, lecciones).size).toBe(0);
  });

  it('guarda solo las que faltan y sigue aunque una falle', async () => {
    const guardados = [];
    const avances = [];
    const guardar = async (registro) => {
      if (registro.leccionId === 2) throw new Error('sin red');
      guardados.push(registro);
    };
    const r = await guardarCursoSinConexion({
      cursoId: 7, curso: 'ECMO', lecciones, yaGuardadas: new Set(), guardar,
      obtenerUrl: async (l) => `https://firmado.test/${l.id}`, alAvanzar: (a) => avances.push(a),
    });
    expect(r.total).toBe(2);
    expect(r.guardadas).toEqual([1]);
    expect(r.fallidas.map((f) => f.leccion.id)).toEqual([2]);
    expect(guardados[0]).toMatchObject({ id: '7:1:texto', tipo: 'texto', texto: 'Hola', url: '' });
    expect(avances.at(-1)).toEqual({ hechas: 2, total: 2 });

    const pdf = [];
    await guardarCursoSinConexion({
      cursoId: 7, curso: 'ECMO', lecciones, yaGuardadas: new Set([1]),
      guardar: async (registro) => pdf.push(registro), obtenerUrl: async () => 'https://firmado.test/pdf',
    });
    expect(pdf).toHaveLength(1);
    expect(pdf[0]).toMatchObject({ id: '7:2:pdf', tipo: 'pdf', url: 'https://firmado.test/pdf', nombre: 'Artículo.pdf' });
  });
});

describe('visor de archivos del aula', () => {
  it('PDF e imágenes se ven en el aula; lo demás se descarga', () => {
    expect(esPdf({ nombre: 'guia.PDF' })).toBe(true);
    expect(esPdf({ tipo: 'application/pdf', nombre: 'x' })).toBe(true);
    expect(esImagen({ nombre: 'foto.jpeg' })).toBe(true);
    expect(seVeEnAula({ nombre: 'tabla.xlsx' })).toBe(false);
  });

  it('pide al visor ajustar el PDF al ancho', () => {
    expect(conAjusteAncho('https://x.test/a.pdf?token=1')).toBe('https://x.test/a.pdf?token=1#view=FitH');
    expect(conAjusteAncho('https://x.test/a.pdf#page=2')).toBe('https://x.test/a.pdf#page=2');
  });
});
