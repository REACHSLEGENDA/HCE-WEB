import React, { useEffect, useState } from 'react';
import { Archive, CalendarRange, Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  armarZipCertificados,
  esCursoWebinar,
  guardarBlob,
  nombreZipRespaldo,
  posicionQrDe,
} from '../../lib/certificados';
import './RespaldoCertificados.css';

// Supabase limita cuántos ids caben en un `in(...)` dentro de la URL: se
// piden por tandas.
const TANDA_IDS = 150;

async function traerPorIds(tabla, columnas, columnaId, ids) {
  const filas = [];
  for (let i = 0; i < ids.length; i += TANDA_IDS) {
    const { data, error } = await supabase.from(tabla).select(columnas).in(columnaId, ids.slice(i, i + TANDA_IDS));
    if (error) throw error;
    filas.push(...(data || []));
  }
  return filas;
}

async function certificadosDelCurso(courseId) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    // select('*'): antes de la migración de vigencias no existe vigente_hasta.
    const { data, error } = await supabase
      .from('certificates')
      .select('*')
      .eq('course_id', Number(courseId))
      .order('id')
      .range(desde, desde + 999);
    if (error) throw error;
    filas.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  return filas;
}

/** El mes anterior al de hoy, "AAAA-MM" (el último que ya terminó). */
function mesAnterior() {
  const hoy = new Date();
  const d = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

async function pedirRespaldoMes(mes) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/.netlify/functions/respaldo-certificados-manual', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify({ mes }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No se pudo preparar el respaldo del mes.');
  return data;
}

/**
 * Respaldo de los certificados emitidos (pestaña Certificado del curso).
 *
 * - "Descargar certificados (ZIP)": todos los PDF del curso, o solo los de
 *   un grupo, más un indice.csv, para guardarlos en Dropbox al cerrar el curso.
 * - "Respaldo del mes": pide al servidor el ZIP de todos los cursos de un mes
 *   (el mismo que se genera solo el día 1) y muestra los enlaces.
 *
 * Los webinars no entran: sus constancias no son certificados de curso.
 */
export default function RespaldoCertificados({ courseId }) {
  const [datos, setDatos] = useState({ cargando: true, curso: null, webinar: false, certificados: [], grupos: [], error: '' });
  const [grupoId, setGrupoId] = useState('');
  const [zip, setZip] = useState({ fase: 'listo', hechos: 0, total: 0, mensaje: '', fallidos: [] });
  const [mes, setMes] = useState(mesAnterior);
  const [mensual, setMensual] = useState({ fase: 'listo', mensaje: '', enlaces: [] });

  useEffect(() => {
    if (!courseId) return undefined;
    let vigente = true;
    (async () => {
      const { data: curso, error } = await supabase.from('courses').select('*').eq('id', Number(courseId)).maybeSingle();
      if (error || !curso) throw error || new Error('No se encontró el curso.');
      let categoria = '';
      if (curso.category_id != null) {
        const { data: cat } = await supabase.from('categories').select('name').eq('id', curso.category_id).maybeSingle();
        categoria = cat?.name || '';
      }
      const webinar = esCursoWebinar(curso, categoria);
      if (webinar) return { cargando: false, curso, webinar, certificados: [], grupos: [], error: '' };

      const certificados = await certificadosDelCurso(courseId);
      // Solo los grupos con al menos un alumno certificado en este curso:
      // la lista completa de grupos sería larga y casi toda vacía.
      const ids = [...new Set(certificados.map((c) => c.user_id))];
      const miembros = ids.length ? await traerPorIds('grupo_miembros', 'grupo_id, user_id', 'user_id', ids).catch(() => []) : [];
      const porGrupo = new Map();
      for (const m of miembros) {
        if (!porGrupo.has(m.grupo_id)) porGrupo.set(m.grupo_id, new Set());
        porGrupo.get(m.grupo_id).add(m.user_id);
      }
      const filasGrupos = porGrupo.size
        ? await traerPorIds('grupos', 'id, nombre', 'id', [...porGrupo.keys()]).catch(() => [])
        : [];
      const grupos = filasGrupos
        .map((g) => ({ id: String(g.id), nombre: g.nombre, miembros: porGrupo.get(g.id) || new Set() }))
        .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
      return { cargando: false, curso, webinar, certificados, grupos, error: '' };
    })()
      .then((nuevo) => { if (vigente) setDatos(nuevo); })
      .catch((err) => {
        if (vigente) setDatos({ cargando: false, curso: null, webinar: false, certificados: [], grupos: [], error: err?.message || 'No se pudieron leer los certificados.' });
      });
    return () => { vigente = false; };
  }, [courseId]);

  if (!courseId) return null;
  if (datos.cargando) return <p className="lms-cargando">Revisando los certificados emitidos…</p>;

  if (datos.webinar) {
    return (
      <section className="rcz" aria-labelledby="rcz-titulo">
        <h4 id="rcz-titulo" className="rcz-titulo"><Archive size={16} aria-hidden="true" /> Respaldo de certificados</h4>
        <p className="rcz-nota">No aplica a webinars: el respaldo en ZIP es solo para los certificados de cursos.</p>
      </section>
    );
  }

  const grupo = datos.grupos.find((g) => g.id === grupoId) || null;
  const delGrupo = grupo ? datos.certificados.filter((c) => grupo.miembros.has(c.user_id)) : datos.certificados;
  const generando = zip.fase === 'generando';

  const descargarZip = async () => {
    setZip({ fase: 'generando', hechos: 0, total: 0, mensaje: 'Preparando…', fallidos: [] });
    try {
      // Se vuelven a leer: pudo emitirse alguno desde que se abrió la pestaña.
      const todos = await certificadosDelCurso(courseId);
      const certificados = grupo ? todos.filter((c) => grupo.miembros.has(c.user_id)) : todos;
      if (!certificados.length) {
        setZip({ fase: 'listo', hechos: 0, total: 0, mensaje: grupo ? 'Nadie de este grupo tiene certificado en el curso.' : 'El curso todavía no ha emitido certificados.', fallidos: [] });
        return;
      }
      const perfiles = new Map(
        (await traerPorIds('profiles', 'id, nombre_completo, email', 'id', [...new Set(certificados.map((c) => c.user_id))]))
          .map((p) => [p.id, p]),
      );
      // La esquina del QR se resuelve una vez y no por cada certificado.
      const curso = { ...datos.curso, cert_qr_posicion: await posicionQrDe(datos.curso, courseId) };
      setZip((z) => ({ ...z, total: certificados.length, mensaje: '' }));

      const { blob, total, incluidos, fallidos } = await armarZipCertificados({
        certificados,
        curso,
        perfiles,
        alProgresar: (hechos, de) => setZip((z) => ({ ...z, hechos, total: de })),
      });
      guardarBlob(blob, nombreZipRespaldo({ curso: datos.curso, grupo: grupo?.nombre }));
      setZip({
        fase: 'hecho',
        hechos: total,
        total,
        fallidos,
        mensaje: fallidos.length
          ? `Se descargó el ZIP con ${incluidos} de ${total} certificados. Los que fallaron están anotados en indice.csv:`
          : `Se descargó el ZIP con ${total} ${total === 1 ? 'certificado' : 'certificados'} y su indice.csv.`,
      });
    } catch (err) {
      setZip({ fase: 'error', hechos: 0, total: 0, mensaje: err?.message || 'No se pudo armar el ZIP.', fallidos: [] });
    }
  };

  const respaldoMensual = async () => {
    setMensual({ fase: 'generando', mensaje: 'Preparando el respaldo del mes…', enlaces: [] });
    try {
      // El servidor avanza por tandas (cada llamada tiene pocos segundos): se
      // le vuelve a pedir hasta que termina.
      let respuesta = null;
      for (let intento = 0; intento < 40; intento += 1) {
        respuesta = await pedirRespaldoMes(mes);
        if (respuesta.estado === 'completo') break;
        setMensual({ fase: 'generando', mensaje: `Preparando… ${respuesta.procesados || 0} de ${respuesta.conImagen || 0} imágenes.`, enlaces: [] });
        // 'ocupado': la corrida automática está trabajando en ese mes; se
        // espera un poco antes de volver a preguntar.
        if (respuesta.estado === 'ocupado') await new Promise((listo) => setTimeout(listo, 4000));
      }
      if (respuesta?.estado !== 'completo') {
        setMensual({ fase: 'error', mensaje: 'El respaldo sigue en proceso. Vuelve a intentarlo en unos minutos; continuará donde se quedó.', enlaces: [] });
        return;
      }
      setMensual({ fase: 'hecho', mensaje: respuesta?.mensaje || 'Listo.', enlaces: respuesta?.enlaces || [] });
    } catch (err) {
      setMensual({ fase: 'error', mensaje: err?.message || 'No se pudo preparar el respaldo del mes.', enlaces: [] });
    }
  };

  return (
    <section className="rcz" aria-labelledby="rcz-titulo">
      <h4 id="rcz-titulo" className="rcz-titulo"><Archive size={16} aria-hidden="true" /> Respaldo de certificados</h4>
      {datos.error ? (
        <p className="rcz-nota rcz-error" role="alert">{datos.error}</p>
      ) : (
        <p className="rcz-nota">
          {datos.certificados.length
            ? `Este curso ha emitido ${datos.certificados.length} ${datos.certificados.length === 1 ? 'certificado' : 'certificados'}. `
            : 'Este curso todavía no ha emitido certificados. '}
          Descárgalos en un ZIP (un PDF por alumno y un indice.csv) para guardarlos en Dropbox.
        </p>
      )}

      <div className="rcz-fila">
        {datos.grupos.length > 0 && (
          <label className="rcz-campo">
            <span>Alumnos</span>
            <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)} disabled={generando}>
              <option value="">Todos los inscritos</option>
              {datos.grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </select>
          </label>
        )}
        <button
          type="button"
          className="btn-crm-action rcz-boton"
          onClick={descargarZip}
          disabled={generando || !delGrupo.length}
        >
          <Download size={15} aria-hidden="true" />
          {generando ? 'Armando el ZIP…' : 'Descargar certificados (ZIP)'}
        </button>
      </div>

      {generando && (
        <div className="rcz-progreso" role="status" aria-live="polite">
          <progress max={zip.total || 1} value={zip.hechos} />
          <span>{zip.total ? `${zip.hechos} de ${zip.total}` : zip.mensaje}</span>
          <small>No cierres esta pestaña mientras se arma.</small>
        </div>
      )}
      {!generando && zip.mensaje && (
        <div className={`rcz-resultado${zip.fase === 'error' || zip.fallidos.length ? ' aviso' : ''}`} role="status">
          <p>{zip.mensaje}</p>
          {zip.fallidos.length > 0 && (
            <ul>{zip.fallidos.map((f) => <li key={`${f.folio}-${f.nombre}`}>{f.nombre} ({f.folio || 'sin folio'}): {f.error}</li>)}</ul>
          )}
        </div>
      )}

      <details className="rcz-mensual">
        <summary><CalendarRange size={15} aria-hidden="true" /> Respaldo del mes (todos los cursos)</summary>
        <p className="rcz-nota">
          El día 1 de cada mes se guarda solo un ZIP con las imágenes de los certificados de cursos emitidos el mes
          anterior y se manda el enlace a academia@healthcareexp.com. Aquí puedes prepararlo o volver a descargarlo.
        </p>
        <div className="rcz-fila">
          <label className="rcz-campo">
            <span>Mes</span>
            <input type="month" value={mes} max={mesAnterior()} onChange={(e) => setMes(e.target.value)} disabled={mensual.fase === 'generando'} />
          </label>
          <button
            type="button"
            className="btn-crm-action outlined rcz-boton"
            onClick={respaldoMensual}
            disabled={mensual.fase === 'generando' || !/^\d{4}-\d{2}$/.test(mes)}
          >
            {mensual.fase === 'generando' ? 'Preparando…' : 'Preparar respaldo del mes'}
          </button>
        </div>
        {mensual.mensaje && (
          <div className={`rcz-resultado${mensual.fase === 'error' ? ' aviso' : ''}`} role="status">
            <p>{mensual.mensaje}</p>
            {mensual.enlaces.length > 0 && (
              <ul>
                {mensual.enlaces.map((e) => (
                  <li key={e.archivo}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.nombre || e.archivo}</a></li>
                ))}
              </ul>
            )}
          </div>
        )}
      </details>
    </section>
  );
}
