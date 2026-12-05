// El QR del certificado lleva a /verificar/<folio>: ahí, además de comprobar
// el folio, se ve el diploma y se descarga en PDF, aunque quien lo escanea no
// tenga sesión en el portal.
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { simulado } from './simulador.js';
import { consultarFolio, imagenPublica } from '../netlify/functions/certificado-verificar';

// Sin sesión: la subida de la imagen la rechaza Supabase (solo usuarios con
// sesión pueden subir a 'certificates').
const subida = vi.fn(async () => ({ error: { message: 'new row violates row-level security policy' } }));
vi.mock('../src/lib/supabase', () => {
  const supabase = {
    auth: { getSession: async () => ({ data: { session: null } }) },
    storage: { from: () => ({ upload: (...args) => subida(...args) }) },
    from: () => { throw new Error('La descarga no debería consultar tablas desde el navegador.'); },
  };
  return { supabase, publicSupabase: supabase };
});

// La descarga real, envuelta para poder simularla en las pruebas de la página.
vi.mock('../src/lib/certificados', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, descargarCertificadoPdf: vi.fn(real.descargarCertificadoPdf) };
});

// jsPDF y qrcode de mentira: cualquier método del documento se acepta y la
// salida es un Blob, para no depender de cómo se dibuja el recuadro.
const paginasPdf = [];
vi.mock('jspdf', () => ({
  jsPDF: function FakePdf(opciones) {
    paginasPdf.push(opciones);
    const doc = new Proxy({}, {
      get: (_, metodo) => {
        if (metodo === 'output') return () => new Blob(['%PDF-prueba'], { type: 'application/pdf' });
        if (metodo === 'getTextWidth') return () => 10;
        return () => doc;
      },
    });
    return doc;
  },
}));
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:image/png;base64,UVI=' } }));

vi.mock('../src/components/Navbar', () => ({ default: () => null }));
vi.mock('../src/components/Footer', () => ({ default: () => null }));

const { descargarCertificadoPdf } = await import('../src/lib/certificados');
const { default: VerificarCertificado } = await import('../src/pages/VerificarCertificado');

// ---- Servidor: certificado-verificar devuelve el diploma ------------------

/** Base simulada por tabla: { tabla: resultado } (limit o maybeSingle). */
function baseSimulada(porTabla) {
  const llamadas = [];
  return {
    llamadas,
    from(tabla) {
      const consulta = {
        select: (columnas) => { llamadas.push({ tabla, columnas }); return consulta; },
        eq: () => consulta,
        order: () => consulta,
        limit: async () => porTabla[tabla],
        maybeSingle: async () => porTabla[tabla] ?? { data: null },
      };
      return consulta;
    },
  };
}

const FILA = {
  folio: 'FOL-000123',
  created_at: '2026-10-15',
  pdf_url: 'https://prueba.supabase.co/storage/v1/object/public/certificates/u-privado/7_FOL-000123.png',
  course_id: 7,
  user_id: 'u-privado',
  score: 98,
  profiles: { nombre_completo: 'Ana López', email: 'ana@privado.test' },
  courses: { title: 'ECMO básico' },
};

describe('certificado-verificar: diploma', () => {
  it('devuelve la imagen, la plantilla del curso y la esquina del QR, sin user_id ni correo', async () => {
    const db = baseSimulada({
      certificates: { data: [FILA] },
      courses: { data: { certificado_template_url: 'https://cdn.prueba/plantilla.png', certificado_x: '800', certificado_y: 600, certificado_font_size: 52 } },
      curso_reglas: { data: { cert_qr_posicion: 'arriba-izquierda' } },
    });
    const r = await consultarFolio(db, 'FOL-000123');
    expect(r.diploma).toEqual({
      imagen: FILA.pdf_url,
      course_id: 7,
      certificado_template_url: 'https://cdn.prueba/plantilla.png',
      certificado_x: 800,
      certificado_y: 600,
      certificado_font_size: 52,
      certificado_fuente: null,
      certificado_color: null,
      certificado_peso: null,
      cert_qr_posicion: 'arriba-izquierda',
    });
    expect(r).not.toHaveProperty('user_id');
    expect(r.diploma).not.toHaveProperty('user_id');
    expect(JSON.stringify(r)).not.toMatch(/ana@privado|"score"|"user_id"/);
  });

  it('sin imagen ("", local-simulated) o sin columnas de la plantilla, verifica igual con los valores de siempre', async () => {
    const db = baseSimulada({
      certificates: { data: [{ ...FILA, pdf_url: 'local-simulated' }] },
      courses: { error: { code: '42703', message: 'column courses.certificado_font_size does not exist' } },
      curso_reglas: { error: { code: '42P01', message: 'relation "public.curso_reglas" does not exist' } },
    });
    const r = await consultarFolio(db, 'FOL-000123');
    expect(r.titular).toBe('Ana López');
    expect(r.diploma).toEqual({
      imagen: null, course_id: 7, certificado_template_url: null, certificado_x: null,
      certificado_y: null, certificado_font_size: null, certificado_fuente: null, certificado_color: null,
      certificado_peso: null, cert_qr_posicion: 'abajo-derecha',
    });
  });

  it('solo acepta direcciones http(s) como imagen', () => {
    expect(imagenPublica('')).toBeNull();
    expect(imagenPublica(null)).toBeNull();
    expect(imagenPublica('local-simulated')).toBeNull();
    expect(imagenPublica('javascript:alert(1)')).toBeNull();
    expect(imagenPublica(' https://x.test/a.png ')).toBe('https://x.test/a.png');
  });
});

// ---- Página /verificar/:folio ----------------------------------------------

const DIPLOMA = {
  imagen: FILA.pdf_url,
  course_id: 7,
  certificado_template_url: 'https://cdn.prueba/plantilla.png',
  certificado_x: 800,
  certificado_y: 600,
  certificado_font_size: 52,
  certificado_fuente: 'Playfair Display',
  certificado_color: '#B08D57',
  certificado_peso: 'normal',
  cert_qr_posicion: 'abajo-derecha',
};

function respuestaVerificar(diploma) {
  simulado.netlify['certificado-verificar'] = {
    verificado: true,
    certificado: {
      folio: 'FOL-000123', titular: 'Ana López', curso: 'ECMO básico', emitido_en: '2026-10-15T00:00:00Z',
      vigencia: { estado: 'permanente', hasta: null }, diploma,
    },
  };
}

async function abrirPagina() {
  render(
    <MemoryRouter initialEntries={['/verificar/FOL-000123']}>
      <Routes>
        <Route path="/verificar/:folio" element={<VerificarCertificado />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Certificado válido');
}

describe('Página de verificación: diploma', () => {
  // Con llaves: mockClear() devuelve el mock y vitest tomaría esa función
  // como limpieza del beforeEach (la llamaría sin argumentos).
  beforeEach(() => { descargarCertificadoPdf.mockClear(); });

  it('muestra la imagen del diploma y descarga el PDF con los datos públicos', async () => {
    respuestaVerificar(DIPLOMA);
    descargarCertificadoPdf.mockResolvedValueOnce({});
    await abrirPagina();

    const img = screen.getByRole('img', { name: /Diploma de Ana López/ });
    expect(img.getAttribute('src')).toBe(DIPLOMA.imagen);

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Descargar certificado \(PDF\)/ })); });
    expect(descargarCertificadoPdf).toHaveBeenCalledTimes(1);
    const [{ certificado, curso, nombre, subirImagen }] = descargarCertificadoPdf.mock.calls[0];
    expect(subirImagen).toBe(false);
    expect(certificado).toEqual({ folio: 'FOL-000123', pdf_url: DIPLOMA.imagen, course_id: 7 });
    expect(curso).toMatchObject({ id: 7, certificado_template_url: DIPLOMA.certificado_template_url, certificado_x: 800, cert_qr_posicion: 'abajo-derecha' });
    // La letra del nombre viaja también, para dibujar el diploma igual que en el portal.
    expect(curso).toMatchObject({ certificado_fuente: 'Playfair Display', certificado_color: '#B08D57', certificado_peso: 'normal' });
    expect(nombre).toBe('Ana López');
  });

  it('sin imagen avisa que se puede descargar en PDF', async () => {
    respuestaVerificar({ ...DIPLOMA, imagen: null });
    await abrirPagina();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText(/vista previa del diploma aún no está disponible/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar certificado \(PDF\)/ })).toBeTruthy();
  });

  it('si la imagen guardada no carga, la oculta y deja el botón', async () => {
    respuestaVerificar(DIPLOMA);
    await abrirPagina();
    fireEvent.error(screen.getByRole('img', { name: /Diploma de Ana López/ }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('button', { name: /Descargar certificado \(PDF\)/ })).toBeTruthy();
  });

  it('si la descarga falla lo dice en la página sin romperla', async () => {
    respuestaVerificar(DIPLOMA);
    descargarCertificadoPdf.mockRejectedValueOnce(new Error('No se pudo cargar la plantilla del certificado.'));
    await abrirPagina();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Descargar certificado \(PDF\)/ })); });
    expect((await screen.findByRole('alert')).textContent).toMatch(/No se pudo cargar la plantilla/);
    expect(screen.getByText('Certificado válido')).toBeTruthy();
  });

  it('con una respuesta vieja (sin diploma) sigue verificando', async () => {
    respuestaVerificar(undefined);
    await abrirPagina();
    expect(screen.queryByRole('button', { name: /Descargar certificado/ })).toBeNull();
  });
});

// ---- descargarCertificadoPdf sin sesión ------------------------------------

describe('descargarCertificadoPdf sin sesión (visitante del QR)', () => {
  const originales = {};

  beforeEach(() => {
    subida.mockClear();
    paginasPdf.length = 0;
    // jsdom no dibuja: imagen y canvas de mentira con el tamaño de una plantilla.
    vi.stubGlobal('Image', class {
      constructor() { this.width = 2000; this.height = 1414; this.naturalWidth = 2000; this.naturalHeight = 1414; }
      set src(valor) { this._src = valor; setTimeout(() => this.onload?.(), 0); }
      get src() { return this._src; }
    });
    originales.getContext = HTMLCanvasElement.prototype.getContext;
    originales.toBlob = HTMLCanvasElement.prototype.toBlob;
    originales.toDataURL = HTMLCanvasElement.prototype.toDataURL;
    originales.click = HTMLAnchorElement.prototype.click;
    const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
    HTMLCanvasElement.prototype.getContext = () => ctx;
    HTMLCanvasElement.prototype.toBlob = (cb) => cb(new Blob(['png'], { type: 'image/png' }));
    HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,SlBH';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    HTMLCanvasElement.prototype.getContext = originales.getContext;
    HTMLCanvasElement.prototype.toBlob = originales.toBlob;
    HTMLCanvasElement.prototype.toDataURL = originales.toDataURL;
    HTMLAnchorElement.prototype.click = originales.click;
  });

  it('si no puede guardar la imagen, solo avisa en consola y entrega el PDF', async () => {
    const descargas = [];
    HTMLAnchorElement.prototype.click = function clic() { descargas.push(this.download); };
    console.warn.mockClear();

    await expect(descargarCertificadoPdf({
      certificado: { folio: 'FOL-000123', pdf_url: null, course_id: 7 },
      curso: { ...DIPLOMA, id: 7 },
      nombre: 'Ana López',
    })).resolves.toBeTruthy();

    expect(subida).toHaveBeenCalledTimes(1); // intentó guardar la imagen...
    expect(console.warn).toHaveBeenCalled(); // ...el rechazo quedó en consola...
    await waitFor(() => expect(descargas).toEqual(['Certificado_FOL-000123.pdf'])); // ...y el PDF salió.
    expect(paginasPdf).toHaveLength(1);
  });
});
