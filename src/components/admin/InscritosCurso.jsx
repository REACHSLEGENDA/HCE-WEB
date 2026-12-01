import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Download, Plus, Trash2, Mail, RefreshCw, UserPlus, X, Award, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { llamarInscripcion, extraerCorreos, esTablaFaltante } from '../../lib/cursos';
import { traerTodo } from '../../lib/traerTodo';
import { descargarCsv } from '../../lib/sesiones';
import CorreoBienvenidaCurso from './CorreoBienvenidaCurso';
import './AdminLms.css';

// Alumnos inscritos en un curso: de dónde vienen, cuánto llevan y si ya tienen
// certificado. Desde aquí se inscribe a uno, a una lista de correos, o se quita
// una inscripción. Las altas y bajas pasan por la función curso-inscripcion
// (la tabla no acepta escrituras desde el navegador).

const ORIGENES = { gratis: 'Gratis', pago: 'Pagó', admin: 'Por admin', previo: 'Previo', grupo: 'Por grupo' };
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

// Perfiles que no vinieron en la lista del panel (se piden por id, en tandas).
async function completarPerfiles(ids, conocidos) {
  const faltan = ids.filter((id) => !conocidos.has(id));
  const extra = new Map();
  for (let i = 0; i < faltan.length; i += 100) {
    const { data, error } = await supabase.from('profiles').select('id, nombre_completo, email').in('id', faltan.slice(i, i + 100));
    if (error) throw error;
    (data || []).forEach((p) => extra.set(p.id, p));
  }
  return extra;
}

// Avance como en Métricas (DetalleCurso, "Avance del curso"):
//   - cuentan las lecciones con contenido (sin secciones) y, de ellas, las
//     obligatorias; si el curso no marcó ninguna como obligatoria, cuentan todas;
//   - una lección completada es una fila de leccion_progreso con completada,
//     la escriba el aula (video, PDF, lectura) o el servidor (encuestas,
//     exámenes aprobados, sesiones en vivo, tareas);
//   - con certificado, el avance es 100%.
// Además, como en el aula y en el certificado, una lección en borrador
// (publicada = false) no cuenta: el alumno no la ve.
// Las opcionales hechas (p. ej. una encuesta de satisfacción opcional) se
// cuentan aparte para que se vea que el alumno sí avanzó.
function contarAvance(lecciones, progreso) {
  const contenido = lecciones.filter((l) => l.tipo !== 'seccion' && l.publicada !== false);
  const requeridas = contenido.filter((l) => l.obligatoria !== false);
  const soloObligatorias = requeridas.length > 0;
  const base = new Set((soloObligatorias ? requeridas : contenido).map((l) => Number(l.id)));
  const extra = new Set(contenido.map((l) => Number(l.id)).filter((idLeccion) => !base.has(idLeccion)));
  const completadas = new Map();
  const opcionales = new Map();
  progreso.forEach((p) => {
    const idLeccion = Number(p.leccion_id);
    if (base.has(idLeccion)) completadas.set(p.user_id, (completadas.get(p.user_id) || 0) + 1);
    else if (extra.has(idLeccion)) opcionales.set(p.user_id, (opcionales.get(p.user_id) || 0) + 1);
  });
  return { base, soloObligatorias, completadas, opcionales };
}

const porcentajeAvance = (hechas, total, certificado) => {
  if (certificado) return 100;
  return total ? Math.min(100, Math.round((hechas / total) * 100)) : null;
};

async function cargarInscritos(courseId, perfiles) {
  const id = Number(courseId);
  const [inscripciones, lecciones, progreso, certificados] = await Promise.all([
    traerTodo('inscripciones', 'id, user_id, origen, created_at', (q) => q.eq('course_id', id)),
    // `*`: trae `publicada` si ya se corrió lecciones-publicar.sql (sin la columna, todas cuentan).
    traerTodo('curso_lecciones', '*', (q) => q.eq('course_id', id)),
    traerTodo('leccion_progreso', 'user_id, leccion_id', (q) => q.eq('course_id', id).eq('completada', true).order('leccion_id'), { orden: 'user_id' }),
    traerTodo('certificates', 'id, user_id', (q) => q.eq('course_id', id)),
  ]);

  const { base, soloObligatorias, completadas, opcionales } = contarAvance(lecciones, progreso);
  const conCertificado = new Set(certificados.map((c) => c.user_id));

  const conocidos = new Map((perfiles || []).map((p) => [p.id, p]));
  const extra = await completarPerfiles([...new Set(inscripciones.map((i) => i.user_id))], conocidos);

  return {
    total: base.size,
    soloObligatorias,
    filas: inscripciones
      .map((i) => {
        const p = conocidos.get(i.user_id) || extra.get(i.user_id) || {};
        return {
          userId: i.user_id,
          nombre: p.nombre_completo || '',
          email: p.email || '',
          origen: i.origen,
          inscritoEn: i.created_at,
          completadas: completadas.get(i.user_id) || 0,
          opcionales: opcionales.get(i.user_id) || 0,
          certificado: conCertificado.has(i.user_id),
          avance: porcentajeAvance(completadas.get(i.user_id) || 0, base.size, conCertificado.has(i.user_id)),
        };
      })
      .sort((a, b) => String(b.inscritoEn || '').localeCompare(String(a.inscritoEn || ''))),
  };
}

// Correo de bienvenida del curso (supabase/correo-bienvenida.sql): si sale
// solo y a quién ya le llegó. Sin la tabla, la lista funciona como antes.
const SIN_BIENVENIDA = { disponible: false, activo: false, enviados: new Map() };
async function cargarBienvenida(courseId) {
  const id = Number(courseId);
  const { data, error } = await supabase.from('correos_bienvenida').select('activo').eq('course_id', id).maybeSingle();
  if (error && esTablaFaltante(error)) return SIN_BIENVENIDA;
  const filas = await traerTodo('correos_bienvenida_enviados', 'id, email, enviado_en', (q) => q.eq('course_id', id)).catch(() => []);
  return {
    disponible: true,
    activo: Boolean(data?.activo),
    enviados: new Map(filas.map((f) => [String(f.email || '').toLowerCase(), f.enviado_en])),
  };
}

// Envío a mano del correo de bienvenida (netlify/functions/correo-bienvenida.js).
async function llamarBienvenida(accion, cuerpo) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/.netlify/functions/correo-bienvenida', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify({ accion, ...cuerpo }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No se pudo mandar el correo. Intenta de nuevo.');
  return data;
}

// Constantes para que los valores por omisión no cambien en cada render (si no,
// los efectos que dependen de ellos se repetirían sin fin).
const SIN_CURSOS = [];
const SIN_PERFILES = [];

export default function InscritosCurso({ courseId, cursos = SIN_CURSOS, perfiles = SIN_PERFILES, notificar, confirmar }) {
  const [datos, setDatos] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [agregando, setAgregando] = useState(false);
  const [buscaAlumno, setBuscaAlumno] = useState('');
  const [correos, setCorreos] = useState('');
  const [sinCuenta, setSinCuenta] = useState([]);
  // Con supabase/admin-preinscripciones.sql, los que no tienen cuenta quedan pre-inscritos.
  const [preinscritos, setPreinscritos] = useState(false);
  const [ocupado, setOcupado] = useState(null);
  const [bienvenida, setBienvenida] = useState(SIN_BIENVENIDA);
  // Alumnos marcados para mandarles el correo de bienvenida.
  const [seleccion, setSeleccion] = useState(() => new Set());

  const curso = cursos.find((c) => Number(c.id) === Number(courseId));

  const cargarEstadoBienvenida = useCallback(async () => {
    setBienvenida(await cargarBienvenida(courseId).catch(() => SIN_BIENVENIDA));
  }, [courseId]);

  const cargar = useCallback(async () => {
    setErrorCarga('');
    try {
      setDatos(await cargarInscritos(courseId, perfiles));
    } catch (err) {
      setErrorCarga(err.message);
      setDatos((d) => d || { total: 0, filas: [] });
    }
    await cargarEstadoBienvenida();
  }, [courseId, perfiles, cargarEstadoBienvenida]);

  useEffect(() => {
    let vigente = true;
    cargarInscritos(courseId, perfiles)
      .then((r) => { if (vigente) { setDatos(r); setErrorCarga(''); } })
      .catch((err) => { if (vigente) { setErrorCarga(err.message); setDatos({ total: 0, filas: [] }); } });
    cargarBienvenida(courseId)
      .then((b) => { if (vigente) setBienvenida(b); })
      .catch(() => {});
    return () => { vigente = false; };
  }, [courseId, perfiles]);

  const inscritosIds = useMemo(() => new Set((datos?.filas || []).map((f) => f.userId)), [datos]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return datos?.filas || [];
    return (datos?.filas || []).filter((f) => `${f.nombre} ${f.email}`.toLowerCase().includes(q));
  }, [datos, busqueda]);

  const candidatos = useMemo(() => {
    const q = buscaAlumno.trim().toLowerCase();
    if (q.length < 2) return [];
    return perfiles
      .filter((p) => p.rol !== 'admin' && !inscritosIds.has(p.id) && `${p.nombre_completo || ''} ${p.email || ''}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [perfiles, buscaAlumno, inscritosIds]);

  const listaCorreos = extraerCorreos(correos);

  const inscribirUno = async (p) => {
    setOcupado(`alta-${p.id}`);
    try {
      const r = await llamarInscripcion('admin-inscribir', { userId: p.id, courseId: Number(courseId) });
      notificar(`${p.nombre_completo || p.email} quedó inscrito.`, 'success');
      if (r?.borrador) notificar('El curso está en Borrador: los alumnos no lo verán hasta que lo actives (botón "Activar curso" en el editor del curso).', 'warning');
      setBuscaAlumno('');
      await cargar();
    } catch (err) {
      notificar(`No se pudo inscribir: ${err.message}`, 'error');
    } finally {
      setOcupado(null);
    }
  };

  const inscribirCorreos = async (e) => {
    e.preventDefault();
    if (!listaCorreos.length) return;
    // Cuántos de esos correos ya estaban inscritos, para no contarlos como nuevos.
    const yaEstaban = new Set((datos?.filas || []).map((f) => f.email.toLowerCase()).filter(Boolean));
    const repetidos = listaCorreos.filter((c) => yaEstaban.has(c)).length;
    setOcupado('correos');
    try {
      const r = await llamarInscripcion('admin-inscribir-correos', { correos: listaCorreos, courseId: Number(courseId) });
      const nuevos = Math.max(0, (r.inscritos || 0) - repetidos);
      notificar(
        `${nuevos} ${nuevos === 1 ? 'alumno inscrito' : 'alumnos inscritos'}` +
        (repetidos ? ` · ${repetidos} ya estaba${repetidos === 1 ? '' : 'n'} inscrito${repetidos === 1 ? '' : 's'}` : '') +
        (r.sinCuenta?.length ? ` · ${r.sinCuenta.length} ${r.preinscritos ? 'pre-inscritos (sin cuenta todavía)' : 'sin cuenta'}` : '') + '.',
        r.sinCuenta?.length && !r.preinscritos ? 'warning' : 'success'
      );
      if (r.borrador) notificar('El curso está en Borrador: los alumnos no lo verán hasta que lo actives (botón "Activar curso" en el editor del curso).', 'warning');
      setSinCuenta(r.sinCuenta || []);
      setPreinscritos(Boolean(r.preinscritos));
      // Pre-inscritos: ya no hace falta volver a pegarlos. Si no, se quedan en
      // el cuadro para invitarlos y volver a inscribirlos.
      setCorreos(r.preinscritos ? '' : (r.sinCuenta || []).join('\n'));
      // Una lista larga no manda avisos al momento (el servidor no alcanzaría):
      // el correo de bienvenida, si está activo, sale aquí en un solo envío a
      // los nuevos. A quien ya le llegó (p. ej. al inscribirlo) no se le
      // repite. Los que aún no tienen cuenta lo reciben solo si quedaron
      // pre-inscritos: el correo les dice cómo crearla.
      if (bienvenida.activo) {
        const sinCuentaSet = new Set(r.sinCuenta || []);
        const nuevosCorreos = listaCorreos.filter((c) => !yaEstaban.has(c) && (r.preinscritos || !sinCuentaSet.has(c)));
        if (nuevosCorreos.length) {
          try {
            const b = await llamarBienvenida('enviar', { courseId: Number(courseId), emails: nuevosCorreos });
            const total = (b.enviados || 0) + (b.yaRecibido || 0);
            if (total) notificar(`Correo de bienvenida: le llegó a ${total} ${total === 1 ? 'persona' : 'personas'}.`, 'success');
          } catch (err) {
            notificar(`Quedaron inscritos, pero no salió el correo de bienvenida: ${err.message}`, 'warning');
          }
        }
      }
      await cargar();
    } catch (err) {
      notificar(`No se pudo inscribir la lista: ${err.message}`, 'error');
    } finally {
      setOcupado(null);
    }
  };

  const quitar = async (f) => {
    const quien = f.nombre || f.email || 'este alumno';
    const mensaje = `¿Quitar a ${quien} de este curso? Deja de ver las lecciones. Su avance y su certificado (si lo tiene) no se borran: si lo vuelves a inscribir, sigue donde se quedó.`;
    const ok = confirmar ? await confirmar(mensaje, 'Quitar inscripción') : window.confirm(mensaje);
    if (!ok) return;
    setOcupado(`baja-${f.userId}`);
    try {
      await llamarInscripcion('admin-quitar', { userId: f.userId, courseId: Number(courseId) });
      notificar(`${quien} ya no está inscrito.`, 'success');
      await cargar();
    } catch (err) {
      notificar(`No se pudo quitar la inscripción: ${err.message}`, 'error');
    } finally {
      setOcupado(null);
    }
  };

  const preguntar = async (mensaje, titulo) => (confirmar ? confirmar(mensaje, titulo) : window.confirm(mensaje));
  const yaLoTiene = (f) => bienvenida.enviados.has(String(f.email || '').toLowerCase());

  // Manda el correo de bienvenida a los alumnos elegidos. A quien ya lo
  // recibió no se le repite, salvo que se confirme mandarlo otra vez.
  const mandarBienvenida = async (filas) => {
    const conCorreo = filas.filter((f) => f.email);
    if (!conCorreo.length) {
      notificar('Ninguno de los elegidos tiene correo en su perfil.', 'warning');
      return;
    }
    const nuevos = conCorreo.filter((f) => !yaLoTiene(f));
    const repetidos = conCorreo.filter(yaLoTiene);
    const quien = conCorreo.length === 1 ? (conCorreo[0].nombre || conCorreo[0].email) : `${conCorreo.length} alumnos`;
    let mensaje = `¿Mandar el correo de bienvenida a ${quien}?`;
    if (repetidos.length && !nuevos.length) {
      mensaje = conCorreo.length === 1
        ? `${quien} ya recibió el correo de bienvenida. ¿Mandárselo otra vez?`
        : `Los ${repetidos.length} ya recibieron el correo de bienvenida. ¿Mandárselo otra vez?`;
    } else if (repetidos.length) {
      mensaje += ` ${repetidos.length} ya lo ${repetidos.length === 1 ? 'recibió' : 'recibieron'}: a ${repetidos.length === 1 ? 'esa persona' : 'esas personas'} no se le repite.`;
    }
    if (!(await preguntar(mensaje, 'Correo de bienvenida'))) return;

    const soloRepetidos = !nuevos.length;
    const destino = soloRepetidos ? repetidos : nuevos;
    setOcupado('bienvenida');
    try {
      const r = await llamarBienvenida('enviar', {
        courseId: Number(courseId),
        userIds: destino.map((f) => f.userId),
        forzar: soloRepetidos,
      });
      const enviados = r.enviados || 0;
      notificar(enviados
        ? `Correo de bienvenida enviado a ${enviados} ${enviados === 1 ? 'persona' : 'personas'}.`
        : 'No se mandó: ya lo habían recibido.', enviados ? 'success' : 'warning');
      setSeleccion(new Set());
      await cargarEstadoBienvenida();
    } catch (err) {
      notificar(`No se pudo mandar el correo de bienvenida: ${err.message}`, 'error');
    } finally {
      setOcupado(null);
    }
  };

  const alternarSeleccion = (userId) => setSeleccion((s) => {
    const nueva = new Set(s);
    if (nueva.has(userId)) nueva.delete(userId);
    else nueva.add(userId);
    return nueva;
  });

  const exportar = () => {
    const obligatorias = datos?.total || 0;
    descargarCsv(
      `Inscritos_${curso?.title || `curso_${courseId}`}`,
      ['Nombre', 'Correo', 'Origen', 'Inscrito', 'Lecciones completadas', datos?.soloObligatorias === false ? 'Lecciones del curso' : 'Lecciones obligatorias', 'Opcionales completadas', 'Avance %', 'Certificado'],
      visibles.map((f) => [
        f.nombre,
        f.email,
        ORIGENES[f.origen] || f.origen || '',
        f.inscritoEn ? new Date(f.inscritoEn).toLocaleDateString('es-MX') : '',
        f.completadas,
        obligatorias,
        f.opcionales,
        f.avance ?? '',
        f.certificado ? 'Sí' : 'No',
      ])
    );
  };

  if (!datos) return <p className="lms-cargando">Cargando inscritos…</p>;

  const total = datos.total;
  const certificados = datos.filas.filter((f) => f.certificado).length;
  const conBienvenida = bienvenida.disponible;
  const seleccionados = datos.filas.filter((f) => seleccion.has(f.userId));
  const todosVisiblesMarcados = visibles.length > 0 && visibles.every((f) => seleccion.has(f.userId));
  const marcarVisibles = () => setSeleccion((s) => {
    const nueva = new Set(s);
    visibles.forEach((f) => (todosVisiblesMarcados ? nueva.delete(f.userId) : nueva.add(f.userId)));
    return nueva;
  });

  return (
    <div className="inscritos">
      <CorreoBienvenidaCurso courseId={courseId} estado={bienvenida} notificar={notificar} onGuardado={cargarEstadoBienvenida} />

      {errorCarga && (
        <div className="lms-aviso lms-aviso--error">
          No se pudo cargar la lista de inscritos: {errorCarga}
          <button type="button" className="btn-crm-action outlined mini" onClick={cargar}><RefreshCw size={13} /> Reintentar</button>
        </div>
      )}

      <div className="inscritos-barra">
        <span className="inscritos-contador">
          <strong>{datos.filas.length}</strong> {datos.filas.length === 1 ? 'inscrito' : 'inscritos'}
          {certificados > 0 && <> · {certificados} con certificado</>}
          {busqueda.trim() && <> · {visibles.length} {visibles.length === 1 ? 'coincide' : 'coinciden'}</>}
        </span>
        <label className="biblioteca-buscar">
          <Search size={14} />
          <input type="search" aria-label="Buscar inscritos por nombre o correo" placeholder="Buscar por nombre o correo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <div className="inscritos-botones">
          <button type="button" className="btn-crm-action outlined" onClick={cargar} title="Actualizar"><RefreshCw size={14} /></button>
          <button type="button" className="btn-crm-action outlined" onClick={exportar} disabled={!visibles.length}><Download size={14} /> CSV</button>
          <button type="button" className="btn-crm-action solid" onClick={() => setAgregando((v) => !v)}>
            {agregando ? <X size={14} /> : <UserPlus size={14} />} {agregando ? 'Cerrar' : 'Inscribir'}
          </button>
        </div>
      </div>

      {agregando && (
        <div className="inscritos-alta">
          <div className="crm-input-group">
            <label>Inscribir a un alumno</label>
            <input type="text" value={buscaAlumno} onChange={(e) => setBuscaAlumno(e.target.value)} placeholder="Escribe su nombre o correo" />
          </div>
          {buscaAlumno.trim().length >= 2 && candidatos.length === 0 && (
            <small className="lms-ayuda">Nadie sin inscribir coincide con "{buscaAlumno.trim()}".</small>
          )}
          {candidatos.length > 0 && (
            <ul className="lms-lista-simple lms-candidatos">
              {candidatos.map((p) => (
                <li key={p.id}>
                  <span><strong>{p.nombre_completo || 'Sin nombre'}</strong> <small>{p.email}</small></span>
                  <button type="button" className="btn-crm-action outlined mini" disabled={!!ocupado} onClick={() => inscribirUno(p)}>
                    <Plus size={13} /> {ocupado === `alta-${p.id}` ? 'Inscribiendo…' : 'Inscribir'}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={inscribirCorreos} className="crm-input-group inscritos-correos">
            <label><Mail size={13} /> O pega una lista de correos</label>
            <textarea rows="3" className="lms-textarea" value={correos} onChange={(e) => { setCorreos(e.target.value); setSinCuenta([]); }} placeholder={'ana@hospital.mx\nluis@hospital.mx\n…'} />
            <button type="submit" className="btn-crm-action solid" disabled={!listaCorreos.length || !!ocupado}>
              {ocupado === 'correos' ? 'Inscribiendo…' : `Inscribir ${listaCorreos.length || ''} ${listaCorreos.length === 1 ? 'correo' : 'correos'}`}
            </button>
          </form>
          {sinCuenta.length > 0 && (
            <div className="lms-aviso">
              <strong>Sin cuenta en el portal ({sinCuenta.length}):</strong> {sinCuenta.join(', ')}.{' '}
              {preinscritos
                ? 'Quedaron pre-inscritos: en cuanto se registren con ese correo entran solos al curso y les llega el aviso.'
                : 'Invítalos a registrarse y vuelve a inscribirlos.'}
            </div>
          )}
        </div>
      )}

      {conBienvenida && seleccionados.length > 0 && (
        <div className="lms-aviso inscritos-seleccion">
          <span><strong>{seleccionados.length}</strong> {seleccionados.length === 1 ? 'alumno elegido' : 'alumnos elegidos'}</span>
          <button type="button" className="btn-crm-action solid" disabled={!!ocupado} onClick={() => mandarBienvenida(seleccionados)}>
            <Send size={14} /> {ocupado === 'bienvenida' ? 'Mandando…' : 'Mandar correo de bienvenida'}
          </button>
          <button type="button" className="btn-crm-action outlined" disabled={!!ocupado} onClick={() => setSeleccion(new Set())}>
            Quitar selección
          </button>
        </div>
      )}

      {datos.filas.length === 0 ? (
        <p className="lms-vacio">Nadie está inscrito en este curso todavía.</p>
      ) : visibles.length === 0 ? (
        <p className="lms-vacio">Nadie coincide con la búsqueda.</p>
      ) : (
        <div className="biblioteca-tabla-scroll">
          <table className="biblioteca-tabla inscritos-tabla">
            <thead>
              <tr>
                {conBienvenida && (
                  <th className="inscritos-marca">
                    <input type="checkbox" aria-label="Elegir a todos los de la lista" checked={todosVisiblesMarcados} onChange={marcarVisibles} />
                  </th>
                )}
                <th>Alumno</th>
                <th>Origen</th>
                <th>Inscrito</th>
                <th className="num">Avance</th>
                <th>Certificado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => {
                const tipoTotal = datos.soloObligatorias ? 'lecciones obligatorias' : 'lecciones';
                const detalle = total
                  ? `${f.completadas} de ${total} ${tipoTotal}${f.opcionales ? ` y ${f.opcionales} ${f.opcionales === 1 ? 'opcional' : 'opcionales'}` : ''}${f.certificado ? '. Tiene certificado: cuenta como 100%' : ''}`
                  : 'El curso no tiene lecciones';
                return (
                  <tr key={f.userId}>
                    {conBienvenida && (
                      <td className="inscritos-marca">
                        <input type="checkbox" aria-label={`Elegir a ${f.nombre || f.email || 'este alumno'}`} checked={seleccion.has(f.userId)} onChange={() => alternarSeleccion(f.userId)} />
                      </td>
                    )}
                    <td className="inscritos-alumno">
                      <strong>{f.nombre || 'Sin nombre'}</strong>
                      <small>{f.email || f.userId}</small>
                      {conBienvenida && yaLoTiene(f) && (
                        <small className="inscritos-bienvenida" title={`Correo de bienvenida enviado el ${fecha(bienvenida.enviados.get(String(f.email).toLowerCase()))}`}>
                          <Mail size={12} aria-hidden="true" /> Bienvenida enviada
                        </small>
                      )}
                    </td>
                    <td>{ORIGENES[f.origen] || f.origen || '—'}</td>
                    <td className="inscritos-fecha">{fecha(f.inscritoEn)}</td>
                    <td className="num" title={detalle}>
                      {total ? `${f.completadas}/${total} · ${f.avance}%` : f.certificado ? '100%' : '—'}
                      {f.opcionales > 0 && <small className="inscritos-opcionales" style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.76rem' }}>+{f.opcionales} {f.opcionales === 1 ? 'opcional' : 'opcionales'}</small>}
                    </td>
                    <td>{f.certificado ? <span className="lms-detectado"><Award size={13} /> Sí</span> : 'No'}</td>
                    <td className="inscritos-acciones">
                      {conBienvenida && (
                        <button type="button" className="icon-action-btn" title="Mandar correo de bienvenida" aria-label={`Mandar correo de bienvenida a ${f.nombre || f.email || 'este alumno'}`} disabled={!!ocupado || !f.email} onClick={() => mandarBienvenida([f])}>
                          <Send size={15} />
                        </button>
                      )}
                      <button type="button" className="icon-action-btn delete" title="Quitar inscripción" disabled={!!ocupado} onClick={() => quitar(f)}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
