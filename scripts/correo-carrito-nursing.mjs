// Genera el HTML del carrito abandonado de ECMO Nursing para pegar en Brevo,
// idéntico al que manda el portal (netlify/functions/_correoCarritoNursing.js)
// pero con {{ contact.FIRSTNAME }} en lugar del nombre del alumno.
//
//   node scripts/correo-carrito-nursing.mjs
//
// Escribe entregables/correos/nursing-carrito-abandonado-brevo.html (no se sube).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlCarritoNursing } from '../netlify/functions/_correoCarritoNursing.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'entregables', 'correos', 'nursing-carrito-abandonado-brevo.html');
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, htmlCarritoNursing({ nombre: '{{ contact.FIRSTNAME }}' }), 'utf8');
console.log('Listo:', destino);
