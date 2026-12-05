// Letra, color y grosor del nombre del alumno en el certificado, y la muestra
// del QR en la vista previa del editor (pedidos de la directora).
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// jsPDF de mentira que anota el recuadro del QR y mide el texto con las
// mismas proporciones que el real (Helvetica negrita 11.16, Courier 10.2).
const llamadasPdf = [];
vi.mock('jspdf', () => ({
  jsPDF: function FakePdf(opciones) {
    let fuente = 'helvetica';
    let tam = 10;
    const doc = new Proxy({}, {
      get: (_, metodo) => {
        if (metodo === 'output') return () => new Blob(['%PDF-prueba'], { type: 'application/pdf' });
        if (metodo === 'setFont') return (nombre) => { fuente = nombre; return doc; };
        if (metodo === 'setFontSize') return (t) => { tam = t; return doc; };
        if (metodo === 'getTextWidth') return (texto) => (fuente === 'courier' ? 0.6 * texto.length : 11.16) * tam;
        return (...args) => { llamadasPdf.push({ metodo, args, opciones }); return doc; };
      },
    });
    return doc;
  },
}));
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:image/png;base64,UVI=' } }));

const {
  estiloNombreCertificado,
  columnasTipografia,
  faltanColumnasTipografia,
  cargarFuenteCertificado,
  fuenteCanvas,
  colorHex,
  URL_FUENTES_CERTIFICADO,
} = await import('../src/lib/certificadoTipografia');
const { dibujarCertificado, generarCertificadoPdfBlob, recuadroQrMuestra } = await import('../src/lib/certificados');
const { default: NombreCertificado } = await import('../src/components/admin/NombreCertificado');

describe('Estilo del nombre', () => {
  it('sin datos (o sin la migración) queda como siempre: Georgia, negrita, azul marino', () => {
    const e = estiloNombreCertificado({});
    expect(e).toMatchObject({ familia: 'Georgia', peso: 'bold', color: '#1B2B3C' });
    expect(fuenteCanvas(e, 40)).toBe('bold 40px "Georgia", serif');
  });

  it('usa la letra elegida y descarta valores que no sabe dibujar', () => {
    const e = estiloNombreCertificado({ certificado_fuente: 'playfair display', certificado_color: '#b08d57', certificado_peso: 'normal' });
    expect(e).toMatchObject({ familia: 'Playfair Display', peso: 'normal', color: '#B08D57', cssFamilia: '"Playfair Display", serif' });
    const raro = estiloNombreCertificado({ certificado_fuente: 'Comic Sans', certificado_color: 'red;}', certificado_peso: '900' });
    expect(raro).toMatchObject({ familia: 'Georgia', peso: 'bold', color: '#1B2B3C' });
    expect(colorHex('#abc')).toBe('#AABBCC');
  });

  it('la caligráfica siempre va sin negrita', () => {
    expect(estiloNombreCertificado({ certificado_fuente: 'Great Vibes', certificado_peso: 'bold' }).peso).toBe('normal');
  });

  it('guarda null lo vacío y solo valores válidos (lo exige el SQL)', () => {
    expect(columnasTipografia({ certificado_fuente: '', certificado_color: '', certificado_peso: '' }))
      .toEqual({ certificado_fuente: null, certificado_color: null, certificado_peso: null });
    expect(columnasTipografia({ certificado_fuente: 'cinzel', certificado_color: '#005fe6', certificado_peso: 'bold' }))
      .toEqual({ certificado_fuente: 'Cinzel', certificado_color: '#005FE6', certificado_peso: 'bold' });
    expect(faltanColumnasTipografia({ code: 'PGRST204', message: "Could not find the 'certificado_fuente' column" })).toBe(true);
    expect(faltanColumnasTipografia({ code: '23514', message: 'check constraint' })).toBe(false);
  });
});

describe('Carga de la tipografía antes de dibujar', () => {
  const fontsOriginal = Object.getOwnPropertyDescriptor(document, 'fonts');
  afterEach(() => {
    if (fontsOriginal) Object.defineProperty(document, 'fonts', fontsOriginal);
    else delete document.fonts;
    document.getElementById('hce-fuentes-certificado')?.remove();
  });

  const conFuentes = (load) => Object.defineProperty(document, 'fonts', { value: { load }, configurable: true });
  // La hoja de Google Fonts "carga" en cuanto se agrega.
  const hojaCarga = () => {
    const observador = new MutationObserver(() => {
      const link = document.getElementById('hce-fuentes-certificado');
      if (link) { observador.disconnect(); setTimeout(() => link.dispatchEvent(new Event('load')), 0); }
    });
    observador.observe(document.head, { childList: true });
  };

  it('Georgia es del sistema: no pide nada', async () => {
    const load = vi.fn();
    conFuentes(load);
    expect(await cargarFuenteCertificado(estiloNombreCertificado({}), 40, 'Ana')).toBe(true);
    expect(load).not.toHaveBeenCalled();
  });

  it('pone la hoja de Google Fonts y espera la fuente con el peso, tamaño y texto', async () => {
    const load = vi.fn(async () => [{ family: 'Playfair Display' }]);
    conFuentes(load);
    hojaCarga();
    const estilo = estiloNombreCertificado({ certificado_fuente: 'Playfair Display', certificado_peso: 'bold' });
    expect(await cargarFuenteCertificado(estilo, 64, 'José Núñez')).toBe(true);
    const link = document.getElementById('hce-fuentes-certificado');
    expect(link.href).toBe(URL_FUENTES_CERTIFICADO);
    expect(URL_FUENTES_CERTIFICADO).toContain('family=Playfair+Display');
    expect(load).toHaveBeenCalledWith('bold 64px "Playfair Display"', 'José Núñez');
  });

  it('si la fuente no llega a tiempo o no existe, responde false (se usa la de respaldo)', async () => {
    hojaCarga();
    conFuentes(() => new Promise(() => {}));
    const estilo = estiloNombreCertificado({ certificado_fuente: 'Lora' });
    expect(await cargarFuenteCertificado(estilo, 40, 'Ana', { espera: 20 })).toBe(false);
    conFuentes(async () => []);
    expect(await cargarFuenteCertificado(estilo, 40, 'Ana', { espera: 20 })).toBe(false);
  });

  it('sin document.fonts (navegador viejo) no truena', async () => {
    conFuentes(undefined);
    expect(await cargarFuenteCertificado(estiloNombreCertificado({ certificado_fuente: 'Cinzel' }), 40, 'Ana')).toBe(false);
  });
});

describe('dibujarCertificado con la letra del curso', () => {
  const originales = {};
  let ctx;
  beforeEach(() => {
    vi.stubGlobal('Image', class {
      constructor() { this.width = 2000; this.height = 1414; }
      set src(valor) { this._src = valor; setTimeout(() => this.onload?.(), 0); }
      get src() { return this._src; }
    });
    ctx = { drawImage: vi.fn(), fillText: vi.fn() };
    originales.getContext = HTMLCanvasElement.prototype.getContext;
    originales.toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.getContext = () => ctx;
    HTMLCanvasElement.prototype.toBlob = (cb) => cb(new Blob(['png'], { type: 'image/png' }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    HTMLCanvasElement.prototype.getContext = originales.getContext;
    HTMLCanvasElement.prototype.toBlob = originales.toBlob;
  });

  it('pinta con la fuente, el color y el grosor elegidos', async () => {
    await dibujarCertificado({
      curso: { certificado_x: 1000, certificado_y: 700, certificado_font_size: 72, certificado_fuente: 'Great Vibes', certificado_color: '#b08d57', certificado_peso: 'bold' },
      nombre: 'Ana López',
    });
    expect(ctx.font).toBe('normal 72px "Great Vibes", cursive');
    expect(ctx.fillStyle).toBe('#B08D57');
    expect(ctx.fillText).toHaveBeenCalledWith('Ana López', 1000, 700);
  });

  it('un curso sin las columnas nuevas sale como siempre', async () => {
    await dibujarCertificado({ curso: { certificado_x: 10, certificado_y: 20, certificado_font_size: 40 }, nombre: 'Ana' });
    expect(ctx.font).toBe('bold 40px "Georgia", serif');
    expect(ctx.fillStyle).toBe('#1B2B3C');
  });
});

describe('Muestra del QR en la vista previa', () => {
  it('ocupa la esquina elegida con el margen del PDF', () => {
    const W = 2000; const H = 1414;
    const abajo = recuadroQrMuestra('abajo-derecha', W, H);
    expect(abajo.x + abajo.ancho + abajo.margen).toBeCloseTo(W);
    expect(abajo.y + abajo.alto + abajo.margen).toBeCloseTo(H);
    const arriba = recuadroQrMuestra('arriba-izquierda', W, H);
    expect(arriba.x).toBeCloseTo(arriba.margen);
    expect(arriba.y).toBeCloseTo(arriba.margen);
  });

  it('tiene el mismo tamaño y lugar relativos que el recuadro del PDF', async () => {
    const originales = {
      getContext: HTMLCanvasElement.prototype.getContext,
      toDataURL: HTMLCanvasElement.prototype.toDataURL,
    };
    vi.stubGlobal('Image', class {
      constructor() { this.width = 2000; this.height = 1414; this.naturalWidth = 2000; this.naturalHeight = 1414; }
      set src(valor) { this._src = valor; setTimeout(() => this.onload?.(), 0); }
      get src() { return this._src; }
    });
    HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
    HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,SlBH';
    globalThis.fetch.mockImplementationOnce(async () => new Response(new Blob(['png'])));
    llamadasPdf.length = 0;
    try {
      await generarCertificadoPdfBlob({
        certificado: { folio: 'FOL-123456', pdf_url: 'https://cdn.prueba/c.png', course_id: 7 },
        curso: { cert_qr_posicion: 'arriba-derecha' },
        nombre: 'Ana',
        subirImagen: false,
      });
    } finally {
      vi.unstubAllGlobals();
      HTMLCanvasElement.prototype.getContext = originales.getContext;
      HTMLCanvasElement.prototype.toDataURL = originales.toDataURL;
    }
    const caja = llamadasPdf.find((l) => l.metodo === 'roundedRect');
    const [Wpt, Hpt] = caja.opciones.format;
    const [x, y, ancho, alto] = caja.args;
    const muestra = recuadroQrMuestra('arriba-derecha', 2000, 1414);
    expect(x / Wpt).toBeCloseTo(muestra.x / 2000, 4);
    expect(y / Hpt).toBeCloseTo(muestra.y / 1414, 4);
    expect(ancho / Wpt).toBeCloseTo(muestra.ancho / 2000, 4);
    expect(alto / Hpt).toBeCloseTo(muestra.alto / 1414, 4);
  });
});

describe('Editor: Nombre del alumno', () => {
  const montar = (curso = {}, extra = {}) => {
    const onCambio = vi.fn();
    render(
      <NombreCertificado
        curso={{ certificado_x: 1500, certificado_y: 700, certificado_font_size: 60, ...curso }}
        onCambio={onCambio}
        dimensiones={{ width: 2000, height: 1414 }}
        {...extra}
      />,
    );
    return onCambio;
  };

  it('cambia tipografía, grosor y color', () => {
    const onCambio = montar();
    expect(screen.getByRole('heading', { name: 'Nombre del alumno' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Tipografía'), { target: { value: 'Cinzel' } });
    expect(onCambio).toHaveBeenLastCalledWith({ certificado_fuente: 'Cinzel' });
    fireEvent.click(screen.getByLabelText('Normal'));
    expect(onCambio).toHaveBeenLastCalledWith({ certificado_peso: 'normal' });
    fireEvent.click(screen.getByRole('button', { name: 'Dorado (#B08D57)' }));
    expect(onCambio).toHaveBeenLastCalledWith({ certificado_color: '#B08D57' });
    fireEvent.change(screen.getByLabelText('Otro color para el nombre'), { target: { value: '#123456' } });
    expect(onCambio).toHaveBeenLastCalledWith({ certificado_color: '#123456' });
    expect(screen.getByRole('button', { name: 'Azul marino (#1B2B3C)' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('la vista previa usa la letra y el color elegidos, en proporción a la plantilla', () => {
    montar({ certificado_fuente: 'Lora', certificado_color: '#005FE6', certificado_peso: 'normal' });
    const nombre = screen.getByTestId('nombre-muestra');
    expect(nombre.style.fontFamily).toContain('Lora');
    expect(nombre.style.fontWeight).toBe('normal');
    expect(nombre.style.color).toBe('rgb(0, 95, 230)');
    expect(nombre.style.left).toBe('75%');
    expect(nombre.style.fontSize).toBe('3cqw'); // 60 px de 2000
  });

  it('con Great Vibes la negrita no se puede elegir', () => {
    montar({ certificado_fuente: 'Great Vibes', certificado_peso: 'bold' });
    expect(screen.getByLabelText('Negrita').disabled).toBe(true);
    expect(screen.getByLabelText('Normal').checked).toBe(true);
    expect(screen.getByText('Esta letra no tiene negrita.')).toBeTruthy();
  });

  it('muestra el QR de verificación en la esquina de Reglas, con la nota', async () => {
    montar({}, { posicionQr: 'arriba-izquierda' });
    const qr = screen.getByTestId('qr-muestra');
    expect(qr.getAttribute('data-posicion')).toBe('arriba-izquierda');
    expect(parseFloat(qr.style.left)).toBeLessThan(10);
    expect(parseFloat(qr.style.top)).toBeLessThan(10);
    expect(qr.textContent).toContain('Folio: FOL-000000');
    expect(screen.getByText(/El QR con el folio se agrega al descargar el certificado/).textContent).toContain('arriba a la izquierda');
    // El QR de ejemplo llega de la librería (aquí, simulada).
    await waitFor(() => expect(qr.querySelector('img')?.getAttribute('src')).toMatch(/^data:image/));
  });

  it('sin esquina guardada, abajo a la derecha como el PDF', () => {
    montar({}, { posicionQr: undefined });
    const qr = screen.getByTestId('qr-muestra');
    expect(qr.getAttribute('data-posicion')).toBe('abajo-derecha');
    expect(parseFloat(qr.style.left)).toBeGreaterThan(70);
  });
});

describe('Pestaña Certificado: la esquina del QR llega a la vista previa', () => {
  it('pasa a la plantilla la esquina guardada en Reglas', async () => {
    const { simulado, reiniciarSimulado } = await import('./simulador.js');
    const { default: CertificadoDelCurso } = await import('../src/components/admin/CertificadoDelCurso');
    reiniciarSimulado();
    simulado.tablas.curso_reglas = [{ course_id: 7, entrega_certificado: true, cert_qr_posicion: 'arriba-derecha' }];
    render(
      <CertificadoDelCurso courseId={7}>
        {({ posicionQr }) => <p data-testid="esquina">{posicionQr}</p>}
      </CertificadoDelCurso>,
    );
    await waitFor(() => expect(screen.getByText(/Este curso entrega certificado/)).toBeTruthy());
    expect(screen.getByTestId('esquina').textContent).toBe('arriba-derecha');
    reiniciarSimulado();
  });

  it('un curso nuevo (sin guardar) muestra la esquina de siempre', async () => {
    const { default: CertificadoDelCurso } = await import('../src/components/admin/CertificadoDelCurso');
    render(<CertificadoDelCurso>{({ posicionQr }) => <p data-testid="esquina">{posicionQr}</p>}</CertificadoDelCurso>);
    expect(screen.getByTestId('esquina').textContent).toBe('abajo-derecha');
  });
});
