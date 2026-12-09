// El servidor redacta los faltantes para el alumno ("Te falta…"); en el panel
// se leen en tercera persona.
export function enTerceraPersona(mensaje) {
  return String(mensaje || '')
    .replace(/^Te /, 'Le ')
    .replace(/^Primero aprueba/, 'Le falta aprobar')
    .replace(/^Termina de ver/, 'Le falta terminar de ver')
    .replace(/^Has visto/, 'Ha visto')
    .replace(/^Tu promedio/, 'Su promedio')
    .replace(/\bnecesitas\b/g, 'necesita')
    .replace(/\bllevas\b/g, 'lleva')
    .replace(/\btienes\b/g, 'tiene')
    .replace(/\btu certificado\b/g, 'su certificado');
}
