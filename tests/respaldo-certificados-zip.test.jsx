// Respaldo en ZIP desde la pestaña Certificado del curso: nombres de archivo,
// índice CSV, fallas que no detienen el ZIP y la sección en la pantalla.
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { unzipSync, strFromU8 } from 'fflate';
import {
  apellidoPrimero,
  armarZipCertificados,
  descargarCertificadoPdf,
  esCursoWebinar,
  generarCertificadoPdfBlob,
  nombreArchivoSeguro,
  nombreZipRespaldo,
} from '../src/lib/certificados';
import RespaldoCertificados from '../src/components/admin/RespaldoCertificados';
import { simulado, reiniciarSimulado, ALUMNO, ADMIN } from './simulador';

// El Blob de jsdom no siempre trae arrayBuffer(): se lee con FileReader.
const leerBlob = (blob) => new Promise((resolve, reject) => {
  const lector = new FileReader();
  lector.onload = () => resolve(new Uint8Array(lector.result));
  lector.onerror = reject;
  lector.readAsArrayBuffer(blob);
});

const pdfFalso = (bytes) => ({ arrayBuffer: async () => new Uint8Array(bytes).buffer });

describe('Respaldo en ZIP: ayudantes', () => {
  it('reconoce webinars por categoría o título, sin importar mayúsculas', () => {
    expect(esCursoWebinar({ title: 'ECMO básico' }, 'Cursos')).toBe(false);
    expect(esCursoWebinar({ title: 'ECMO básico' }, 'WEBINARS')).toBe(true);
    expect(esCursoWebinar({ title: 'Webinar: ventilación' }, '')).toBe(true);
  });

  it('nombra el ZIP con curso, grupo y fecha', () => {
    const fecha = new Date('2026-12-01T18:00:00Z');
    expect(nombreZipRespaldo({ curso: { title: 'ECMO Nursing Care' }, grupo: 'II GEN ECMO', fecha }))
      .toBe('Certificados_ECMO_Nursing_Care_II_GEN_ECMO_2026-12-01.zip');
    expect(nombreZipRespaldo({ curso: { title: 'Simulación clínica' }, fecha }))
      .toBe('Certificados_Simulacion_clinica_Todos_2026-12-01.zip');
    expect(apellidoPrimero('Sofía Hernández')).toBe('Hernández Sofía');
    expect(nombreArchivoSeguro('  ')).toBe('Sin_nombre');
  });

  it('descargarCertificadoPdf conserva su firma y la nueva función exige folio', async () => {
    expect(typeof descargarCertificadoPdf).toBe('function');
    await expect(generarCertificadoPdfBlob({ certificado: {}, curso: {}, nombre: 'X', subirImagen: false }))
      .rejects.toThrow('Este certificado no tiene folio.');
  });
});

describe('Respaldo en ZIP: armarZipCertificados', () => {
  it('un PDF por certificado, ordenado por apellido, con su indice.csv; las fallas siguen', async () => {
    const certificados = [
      { id: 1, folio: 'FOL-111111', user_id: 'a', score: 95, created_at: '2026-11-10T18:00:00Z', vigente_hasta: '2028-11-10' },
      { id: 2, folio: 'FOL-222222', user_id: 'b', score: 88, created_at: '2026-11-11T18:00:00Z' },
      { id: 3, folio: 'FOL-333333', user_id: 'c', score: 70, created_at: '2026-11-12T18:00:00Z' },
    ];
    const perfiles = new Map([
      ['a', { nombre_completo: 'Zoe Martínez Ávila', email: 'zoe@prueba.test' }],
      ['b', { nombre_completo: 'Ana Beltrán', email: 'ana@prueba.test' }],
      ['c', { nombre_completo: 'Pedro Castro', email: 'pedro@prueba.test' }],
    ]);
    const llamadas = [];
    const progreso = [];
    const generarPdf = async ({ certificado, nombre, subirImagen }) => {
      llamadas.push({ folio: certificado.folio, nombre, subirImagen });
      if (certificado.folio === 'FOL-333333') throw new Error('La plantilla no cargó');
      return { blob: pdfFalso([37, 80, 68, 70, certificado.id]) };
    };

    const r = await armarZipCertificados({
      certificados, curso: { id: 7, title: 'ECMO' }, perfiles, generarPdf,
      alProgresar: (hechos, total) => progreso.push(`${hechos} de ${total}`),
    });

    expect(r.total).toBe(3);
    expect(r.incluidos).toBe(2);
    expect(r.fallidos).toEqual([{ nombre: 'Pedro Castro', folio: 'FOL-333333', error: 'La plantilla no cargó' }]);
    expect(progreso).toEqual(['1 de 3', '2 de 3', '3 de 3']);
    // El respaldo nunca sube imágenes a la carpeta del alumno.
    expect(llamadas.every((l) => l.subirImagen === false)).toBe(true);
    // Orden por apellido: Beltrán, Castro, Martínez.
    expect(llamadas.map((l) => l.folio)).toEqual(['FOL-222222', 'FOL-333333', 'FOL-111111']);

    const zip = unzipSync(await leerBlob(r.blob));
    expect(Object.keys(zip)).toEqual([
      'Beltran_Ana_FOL-222222.pdf',
      'Martinez_Avila_Zoe_FOL-111111.pdf',
      'indice.csv',
    ]);
    expect([...zip['Beltran_Ana_FOL-222222.pdf']]).toEqual([37, 80, 68, 70, 2]);

    const csv = strFromU8(zip['indice.csv']);
    const renglones = csv.replace(String.fromCharCode(0xfeff), '').trim().split('\r\n');
    expect(renglones[0]).toBe('Nombre,Correo,Folio,Fecha de emisión,Vigencia,Calificación,Enlace de verificación,Archivo,Estado');
    expect(renglones[1]).toBe('Ana Beltrán,ana@prueba.test,FOL-222222,2026-11-11,Sin vencimiento,88,https://healthcareexp.com/verificar/FOL-222222,Beltran_Ana_FOL-222222.pdf,Incluido');
    expect(renglones[2]).toContain('No se pudo generar: La plantilla no cargó');
    expect(renglones[3]).toContain('2028-11-10');
  });
});

describe('Respaldo en ZIP: pantalla', () => {
  beforeEach(() => reiniciarSimulado());

  it('muestra cuántos certificados hay y el selector de grupo', async () => {
    simulado.tablas.grupos = [{ id: 5, nombre: 'II GEN ECMO' }];
    simulado.tablas.grupo_miembros = [{ grupo_id: 5, user_id: ALUMNO.id }, { grupo_id: 5, user_id: ADMIN.id }];
    render(<RespaldoCertificados courseId={7} />);
    expect(await screen.findByText(/Este curso ha emitido 1 certificado\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar certificados \(ZIP\)/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Todos los inscritos' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'II GEN ECMO' })).toBeTruthy();
    expect(screen.getByText(/Respaldo del mes \(todos los cursos\)/)).toBeTruthy();
  });

  it('en un webinar avisa que no aplica', async () => {
    simulado.tablas.categories = [{ id: 1, name: 'Webinars', nombre: 'Webinars' }];
    render(<RespaldoCertificados courseId={7} />);
    expect(await screen.findByText(/No aplica a webinars/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Descargar certificados/ })).toBeNull();
  });
});
