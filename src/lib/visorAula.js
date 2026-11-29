// Qué archivos se pueden ver dentro del aula y cómo se le pide al navegador
// que ajuste el PDF al ancho.

export const esPdf = (archivo) => /pdf/i.test(archivo?.tipo || '') || /\.pdf$/i.test(archivo?.nombre || '');
export const esImagen = (archivo) => /^image\//i.test(archivo?.tipo || '') || /\.(png|jpe?g|gif|webp|avif)$/i.test(archivo?.nombre || '');
/** Se puede ver dentro del aula (si no, solo se descarga). */
export const seVeEnAula = (archivo) => esPdf(archivo) || esImagen(archivo);

/** El visor del navegador ajusta el PDF al ancho de la página. */
export const conAjusteAncho = (url) => (url && !url.includes('#') ? `${url}#view=FitH` : url);
