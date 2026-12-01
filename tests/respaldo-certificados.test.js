// Respaldo mensual de certificados (netlify/functions/respaldo-certificados.js):
// meses en hora de México, sin webinars, carpetas por curso, índice CSV,
// partes cuando no alcanza el tiempo e idempotencia.
import { describe, it, expect } from 'vitest';
import { unzipSync, strFromU8, strToU8 } from 'fflate';
import {
  apellidoPrimero,
  armarCsv,
  generarRespaldoMes,
  mesAnteriorA,
  nombreArchivoSeguro,
  rangoDelMes,
  rutaImagenCertificado,
  correoRespaldo,
} from '../netlify/functions/respaldo-certificados';
import { handler as manual } from '../netlify/functions/respaldo-certificados-manual';

const URL_PUBLICA = 'https://prueba.supabase.co/storage/v1/object/public/certificates/';
const BOM = String.fromCharCode(0xfeff);

// Base de datos y storage falsos con lo justo que usa la función.
function crearDb({ certificados = [], cursos = [], categorias = [], perfiles = [], imagenes = {} } = {}) {
  const tablas = { certificates: certificados, courses: cursos, categories: categorias, profiles: perfiles };
  const almacen = new Map();
  const subidas = [];
  const archivo = (d) => ({ text: async () => strFromU8(d), arrayBuffer: async () => d.slice().buffer });
  return {
    almacen,
    subidas,
    from(tabla) {
      let filas = [...tablas[tabla]];
      const q = {
        select: () => q,
        order: () => q,
        gte: (c, v) => { filas = filas.filter((f) => f[c] >= v); return q; },
        lt: (c, v) => { filas = filas.filter((f) => f[c] < v); return q; },
        in: async (c, vals) => ({ data: filas.filter((f) => vals.map(String).includes(String(f[c]))), error: null }),
        range: async (a, b) => ({ data: filas.slice(a, b + 1), error: null }),
      };
      return q;
    },
    storage: {
      getBucket: async () => ({ data: { id: 'respaldos' }, error: null }),
      from: (bucket) => ({
        download: async (ruta) => {
          const d = bucket === 'certificates' ? imagenes[ruta] : almacen.get(ruta);
          return d ? { data: archivo(d), error: null } : { data: null, error: { message: 'Object not found' } };
        },
        upload: async (ruta, datos) => {
          almacen.set(ruta, datos);
          subidas.push(ruta);
          return { error: null };
        },
        createSignedUrl: async (ruta, segundos) => ({ data: { signedUrl: `https://firmado.test/${ruta}?s=${segundos}` }, error: null }),
      }),
    },
  };
}

const cert = (id, curso, user, extra = {}) => ({
  id, course_id: curso, user_id: user, folio: `FOL-10000${id}`, score: 90,
  created_at: '2026-11-10T18:00:00.000Z', pdf_url: `${URL_PUBLICA}${user}/${curso}_FOL-10000${id}.png`, ...extra,
});

function escenario() {
  const imagenes = {
    'u1/1_FOL-100001.png': new Uint8Array([1, 1, 1]),
    'u2/1_FOL-100002.png': new Uint8Array([2, 2]),
    'u3/2_FOL-100003.png': new Uint8Array([3]),
    'u1/3_FOL-100004.png': new Uint8Array([4]),
  };
  return {
    cursos: [
      { id: 1, title: 'ECMO Nursing', category_id: 10 },
      { id: 2, title: 'Simulación clínica', category_id: 10 },
      { id: 3, title: 'Charla mensual', category_id: 20 },
    ],
    categorias: [{ id: 10, name: 'Cursos' }, { id: 20, name: 'Webinars' }],
    perfiles: [
      { id: 'u1', nombre_completo: 'María Fernanda Acevedo López', email: 'maria@prueba.test' },
      { id: 'u2', nombre_completo: 'Juan Pérez', email: 'juan@prueba.test' },
      { id: 'u3', nombre_completo: 'Ana de la Torre Ruiz', email: 'ana@prueba.test' },
      { id: 'u4', nombre_completo: 'Luis Gómez', email: 'luis@prueba.test' },
    ],
    certificados: [
      cert(1, 1, 'u1'),
      cert(2, 1, 'u2', { created_at: '2026-11-11T18:00:00.000Z' }),
      cert(3, 2, 'u3', { created_at: '2026-11-12T18:00:00.000Z' }),
      // Webinar (por categoría): no entra.
      cert(4, 3, 'u1', { created_at: '2026-11-13T18:00:00.000Z' }),
      // Sin imagen guardada: solo en el CSV.
      cert(5, 2, 'u4', { created_at: '2026-11-14T18:00:00.000Z', pdf_url: 'local-simulated' }),
      // De octubre (hora de México: 31 oct, 23:00): fuera del mes.
      cert(6, 1, 'u2', { created_at: '2026-11-01T05:00:00.000Z' }),
    ],
    imagenes,
  };
}

describe('Respaldo mensual: ayudantes', () => {
  it('corta los meses a la medianoche de la Ciudad de México', () => {
    expect(mesAnteriorA(new Date('2026-12-01T08:10:00Z'))).toBe('2026-11');
    // A las 00:10 UTC del día 1 en México todavía es 30 de noviembre.
    expect(mesAnteriorA(new Date('2026-12-01T00:10:00Z'))).toBe('2026-10');
    expect(mesAnteriorA(new Date('2027-01-01T12:00:00Z'))).toBe('2026-12');
    expect(rangoDelMes('2026-11')).toEqual({ desde: '2026-11-01T06:00:00.000Z', hasta: '2026-12-01T06:00:00.000Z' });
  });

  it('saca la ruta de la imagen de la URL pública y arma nombres seguros', () => {
    expect(rutaImagenCertificado(`${URL_PUBLICA}u1/7_FOL-123456.png`)).toBe('u1/7_FOL-123456.png');
    expect(rutaImagenCertificado('local-simulated')).toBeNull();
    expect(apellidoPrimero('María Fernanda Acevedo López')).toBe('Acevedo López María Fernanda');
    expect(apellidoPrimero('Ana de la Torre Ruiz')).toBe('de la Torre Ruiz Ana');
    expect(apellidoPrimero('Juan Pérez')).toBe('Pérez Juan');
    expect(nombreArchivoSeguro('Acevedo López, María / Ñandú')).toBe('Acevedo_Lopez_Maria_Nandu');
  });

  it('el CSV abre en Excel y no deja pasar fórmulas', () => {
    const csv = armarCsv([['Nombre', 'Nota'], ['=HIPERVINCULO("x")', 'con, coma']]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toContain(`"'=HIPERVINCULO(""x"")","con, coma"\r\n`);
  });
});

describe('Respaldo mensual: generarRespaldoMes', () => {
  it('arma el ZIP del mes con carpetas por curso, sin webinars, y el índice completo', async () => {
    const datos = escenario();
    const db = crearDb(datos);
    const r = await generarRespaldoMes(db, { mes: '2026-11', conEnlaces: true });

    expect(r.estado).toBe('completo');
    expect(r.total).toBe(4);
    expect(r.porCurso).toEqual({ 'ECMO Nursing': 2, 'Simulación clínica': 2 });
    expect(r.enlaces.map((e) => e.archivo)).toEqual(['certificados/2026-11.zip', 'certificados/2026-11-indice.csv']);
    expect(r.enlaces[0].url).toContain('?s=604800');

    const zip = unzipSync(db.almacen.get('certificados/2026-11.zip'));
    expect(Object.keys(zip).sort()).toEqual([
      'ECMO_Nursing/Acevedo_Lopez_Maria_Fernanda_FOL-100001.png',
      'ECMO_Nursing/Perez_Juan_FOL-100002.png',
      'Simulacion_clinica/de_la_Torre_Ruiz_Ana_FOL-100003.png',
      'indice.csv',
    ]);
    expect([...zip['ECMO_Nursing/Perez_Juan_FOL-100002.png']]).toEqual([2, 2]);
    const indiceZip = strFromU8(zip['indice.csv']);
    expect(indiceZip).toContain('Luis Gómez');
    expect(indiceZip).toContain('Sin imagen guardada');
    expect(indiceZip).toContain('https://healthcareexp.com/verificar/FOL-100005');
    expect(indiceZip).not.toContain('FOL-100004'); // webinar
    expect(indiceZip).not.toContain('FOL-100006'); // octubre

    const indice = strFromU8(db.almacen.get('certificados/2026-11-indice.csv'));
    expect(indice.split('\r\n').filter(Boolean)).toHaveLength(5);
    expect(indice).toContain('2026-11.zip > ECMO_Nursing/Perez_Juan_FOL-100002.png');
  });

  it('es idempotente: si el mes ya está completo no vuelve a subir nada', async () => {
    const db = crearDb(escenario());
    await generarRespaldoMes(db, { mes: '2026-11' });
    const subidas = db.subidas.length;
    const r = await generarRespaldoMes(db, { mes: '2026-11', conEnlaces: true });
    expect(r.yaExistia).toBe(true);
    expect(r.estado).toBe('completo');
    expect(db.subidas.length).toBe(subidas);
  });

  it('si no alcanza el tiempo, deja partes y la siguiente corrida continúa', async () => {
    // Ocho imágenes: se descargan de seis en seis.
    const datos = escenario();
    for (let id = 11; id <= 15; id += 1) {
      const user = `x${id}`;
      datos.perfiles.push({ id: user, nombre_completo: `Alumno ${id} Prueba`, email: `${user}@prueba.test` });
      datos.certificados.push(cert(id, 1, user, { folio: `FOL-1000${id}`, pdf_url: `${URL_PUBLICA}${user}/1_FOL-1000${id}.png`, created_at: `2026-11-20T1${id - 10}:00:00.000Z` }));
      datos.imagenes[`${user}/1_FOL-1000${id}.png`] = new Uint8Array([id]);
    }
    const db = crearDb(datos);
    // Reloj falso: cada lectura avanza 1 s. Con 3.5 s de límite y 1 s de
    // reserva, a cada corrida solo le alcanza para una tanda.
    let t = 0;
    const reloj = () => { t += 1000; return t; };
    const corrida = () => { t = 0; return generarRespaldoMes(db, { mes: '2026-11', limiteMs: 3500, reservaMs: 1000, ahora: reloj }); };

    const primera = await corrida();
    expect(primera.estado).toBe('pendiente');
    expect(primera.procesados).toBe(6);
    const segunda = await corrida();
    expect(segunda.estado).toBe('completo');

    const zips = [...db.almacen.keys()].filter((k) => k.endsWith('.zip')).sort();
    expect(zips).toEqual(['certificados/2026-11-parte-2.zip', 'certificados/2026-11.zip']);
    // Entre las dos partes están las ocho imágenes, sin repetirse.
    const pngs = zips.flatMap((k) => Object.keys(unzipSync(db.almacen.get(k))).filter((n) => n.endsWith('.png')));
    expect(pngs).toHaveLength(8);
    expect(new Set(pngs).size).toBe(8);
    // El índice completo dice en qué parte quedó cada uno.
    expect(strFromU8(db.almacen.get('certificados/2026-11-indice.csv'))).toContain('2026-11-parte-2.zip > ECMO_Nursing/');
  });

  it('una imagen que no se puede leer no detiene el respaldo y queda anotada', async () => {
    const datos = escenario();
    delete datos.imagenes['u2/1_FOL-100002.png'];
    const db = crearDb(datos);
    const r = await generarRespaldoMes(db, { mes: '2026-11' });
    expect(r.estado).toBe('completo');
    expect(r.fallidos).toBe(1);
    const zip = unzipSync(db.almacen.get('certificados/2026-11.zip'));
    expect(Object.keys(zip).filter((n) => n.endsWith('.png'))).toHaveLength(2);
    expect(strFromU8(zip['indice.csv'])).toMatch(/FOL-100002.*No se pudo leer la imagen/);
  });

  it('un mes sin certificados termina sin ZIP', async () => {
    const db = crearDb({ ...escenario(), certificados: [] });
    const r = await generarRespaldoMes(db, { mes: '2026-09', conEnlaces: true });
    expect(r.estado).toBe('completo');
    expect(r.total).toBe(0);
    expect(r.enlaces).toEqual([]);
    expect([...db.almacen.keys()]).toEqual(['certificados/2026-09.json']);
  });

  it('no deja que dos corridas trabajen el mismo mes a la vez', async () => {
    const db = crearDb(escenario());
    db.almacen.set('certificados/2026-11.json', strToU8(JSON.stringify({ mes: '2026-11', siguiente: 0, partes: [], ocupadoHasta: Date.now() + 60_000 })));
    const r = await generarRespaldoMes(db, { mes: '2026-11' });
    expect(r.estado).toBe('ocupado');
  });

  it('el correo trae el resumen por curso y el enlace', () => {
    const { asunto, html } = correoRespaldo(
      { mes: '2026-11', total: 4, sinImagen: 1, fallidos: [], porCurso: { 'ECMO Nursing': 2, 'Simulación clínica': 2 } },
      [{ archivo: 'certificados/2026-11.zip', nombre: 'ZIP del mes', url: 'https://firmado.test/zip' }],
    );
    expect(asunto).toBe('Respaldo de certificados: noviembre de 2026');
    expect(html).toContain('Simulación clínica');
    expect(html).toContain('https://firmado.test/zip');
    expect(html).toContain('7 días');
  });
});

describe('Respaldo mensual: llamada manual', () => {
  it('solo acepta POST y pide el servidor configurado', async () => {
    expect((await manual({ httpMethod: 'GET', headers: {} })).statusCode).toBe(405);
    // En las pruebas no hay llave de servicio: no se toca ninguna base.
    expect((await manual({ httpMethod: 'POST', headers: {}, body: '{"mes":"2026-11"}' })).statusCode).toBe(500);
  });
});
