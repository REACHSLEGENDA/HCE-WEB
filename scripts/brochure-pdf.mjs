// Genera public/brochure/HCE-Presentacion.pdf: una hoja horizontal por diapositiva,
// tomada a 1920x1080 tal como se ve en pantalla (sin barra de botones ni controles).
// Se abre la página una vez y se avanza con la flecha derecha, como un visitante.
//
// Uso (puppeteer-core no es dependencia del proyecto; se indica dónde está):
//   PUPPETEER_CORE=<ruta a node_modules/puppeteer-core> CHROME=<ruta a chrome.exe> \
//   node scripts/brochure-pdf.mjs https://healthcareexp.com/brochure/ public/brochure/HCE-Presentacion.pdf 16
// DIAPOS=<carpeta> guarda además cada diapositiva en JPG para revisarlas.
import { createRequire } from 'module';
import fs from 'node:fs';
const puppeteer = createRequire(import.meta.url)(process.env.PUPPETEER_CORE || 'puppeteer-core');
const [,, base, salida, total = '16'] = process.argv;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
await p.goto(base, { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise((r) => setTimeout(r, 4500));
const fotos = [];
for (let n = 1; n <= Number(total); n++) {
  if (n > 1) { 
    await p.keyboard.press('ArrowRight'); await new Promise((r) => setTimeout(r, 900));
    // Las vitrinas salen en su primera pantalla (clic = deja de cambiar sola).
    await p.evaluate(() => document.querySelector('.diapo.activa [data-ver]')?.click());
    await new Promise((r) => setTimeout(r, 2900));
  }
  // Sin barra de botones, controles ni el botón "comenzar"; el ratón en el centro.
  await p.addStyleTag({ content: '.cromo,.controles,.telon,.grano,.comenzar,.pista{display:none!important}' });
  // En el PDF la leyenda de derechos va más grande y más arriba (pedido de la Dra. Trejo: se veía muy chica y en la orilla).
  await p.addStyleTag({ content: '.leyenda{bottom:34px!important;font-size:19px!important;color:rgba(255,255,255,.85)!important}body.tono-claro .leyenda{color:rgba(15,23,42,.78)!important}' });
  await p.evaluate(() => { document.body.style.setProperty('--mx', '0'); document.body.style.setProperty('--my', '0'); });
  await new Promise((r) => setTimeout(r, 300));
  const foto = await p.screenshot({ type: 'jpeg', quality: 84 });
  if (process.env.DIAPOS) fs.writeFileSync(`${process.env.DIAPOS}/d${String(n).padStart(2, '0')}.jpg`, foto);
  fotos.push(Buffer.from(foto).toString('base64'));
  console.log('diapositiva', n, await p.evaluate(() => location.hash));
}
const html = `<!doctype html><html><head><style>@page{size:1920px 1080px;margin:0}html,body{margin:0}img{display:block;width:1920px;height:1080px;break-after:page}</style></head><body>${fotos.map((f) => `<img src="data:image/jpeg;base64,${f}">`).join('')}</body></html>`;
await p.setContent(html, { waitUntil: 'load' });
await p.pdf({ path: salida, width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true });
await b.close();
console.log('PDF', salida, (fs.statSync(salida).size / 1048576).toFixed(1), 'MB');
