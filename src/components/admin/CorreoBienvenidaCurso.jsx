// Correo de bienvenida del curso (Editar curso -> Alumnos). Es el correo que
// antes se armaba a mano en Brevo para cada entrenamiento: título y sede,
// bienvenida, fechas, "¿Qué sigue para ti?" con los pasos para entrar al
// portal, botón y contacto. Aquí se edita con vista previa en vivo, se prueba
// y se decide si sale solo al inscribir a alguien. El armado del HTML y el
// envío están en el servidor (netlify/functions/correo-bienvenida.js), así la
// vista previa es exactamente lo que llega.
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Mail, Save, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import EditorTextoFormato from './EditorTextoFormato';
import './AdminLms.css';
import './CorreoBienvenidaCurso.css';

const VACIOS = { asunto: '', titulo: '', sede: '', fechas: '', mensaje: '', pasos: '', boton_texto: '' };

async function llamar(accion, cuerpo) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/.netlify/functions/correo-bienvenida', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify({ accion, ...cuerpo }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'No se pudo completar. Intenta de nuevo.');
    error.faltaTabla = Boolean(data.faltaTabla);
    throw error;
  }
  return data;
}

const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

/**
 * estado: lo que ya sabe la lista de inscritos ({ disponible, activo }), para
 * mostrarlo en el encabezado sin abrir la sección.
 * onGuardado: se llama al guardar, para que la lista se actualice.
 */
export default function CorreoBienvenidaCurso({ courseId, estado, notificar, onGuardado }) {
  const [abierto, setAbierto] = useState(false);
  const [carga, setCarga] = useState(null);
  const [campos, setCampos] = useState(VACIOS);
  const [activo, setActivo] = useState(false);
  const [nursing, setNursing] = useState(false);
  const [guardado, setGuardado] = useState(null);
  const [vista, setVista] = useState({ html: '', asunto: '', porDefecto: VACIOS });
  const [ocupado, setOcupado] = useState(null);

  // Se carga al abrir la sección (no hace falta para ver la lista).
  useEffect(() => {
    if (!abierto || carga) return undefined;
    let vigente = true;
    llamar('cargar', { courseId: Number(courseId) })
      .then((r) => {
        if (!vigente) return;
        const guardados = { ...VACIOS, ...(r.campos || {}) };
        setCampos(guardados);
        setActivo(Boolean(r.activo));
        setNursing(r.programa === 'nursing');
        setGuardado({ campos: guardados, activo: Boolean(r.activo), nursing: r.programa === 'nursing', en: r.actualizadoEn });
        setVista((v) => ({ ...v, porDefecto: { ...VACIOS, ...(r.porDefecto || {}) } }));
        setCarga({ ok: true, faltaTabla: Boolean(r.faltaTabla), curso: r.curso || '' });
      })
      .catch((err) => { if (vigente) setCarga({ ok: false, error: err.message }); });
    return () => { vigente = false; };
  }, [abierto, carga, courseId]);

  // Vista previa en vivo: se pide al servidor medio segundo después de dejar de escribir.
  useEffect(() => {
    if (!abierto || !carga?.ok) return undefined;
    let vigente = true;
    const espera = setTimeout(() => {
      llamar('vista-previa', { courseId: Number(courseId), campos })
        .then((r) => { if (vigente) setVista({ html: r.html || '', asunto: r.asunto || '', porDefecto: { ...VACIOS, ...(r.porDefecto || {}) } }); })
        .catch(() => {});
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [abierto, carga, campos, courseId]);

  const sucio = useMemo(() => {
    if (!guardado) return false;
    return guardado.activo !== activo || guardado.nursing !== nursing
      || Object.keys(VACIOS).some((c) => (guardado.campos[c] || '') !== (campos[c] || ''));
  }, [guardado, campos, activo, nursing]);

  const cambiar = (campo) => (valor) => setCampos((c) => ({ ...c, [campo]: typeof valor === 'string' ? valor : valor.target.value }));

  // Pone el texto de ejemplo en los campos vacíos, para editarlo en vez de
  // escribir desde cero.
  const usarEjemplo = () => {
    setCampos((c) => ({
      ...c,
      mensaje: c.mensaje || vista.porDefecto.mensaje,
      pasos: c.pasos || vista.porDefecto.pasos,
    }));
  };

  const guardar = async () => {
    setOcupado('guardar');
    try {
      const r = await llamar('guardar', { courseId: Number(courseId), campos, activo, programa: nursing ? 'nursing' : null });
      setGuardado({ campos, activo, nursing, en: r.actualizadoEn });
      notificar(activo
        ? 'Correo de bienvenida guardado. Saldrá solo a cada persona que inscribas en este curso.'
        : 'Correo de bienvenida guardado. Está apagado: solo sale cuando lo mandes desde la lista.', 'success');
      onGuardado?.();
    } catch (err) {
      if (err.faltaTabla) setCarga((c) => ({ ...c, faltaTabla: true }));
      notificar(`No se pudo guardar: ${err.message}`, 'error');
    } finally {
      setOcupado(null);
    }
  };

  const probar = async () => {
    setOcupado('prueba');
    try {
      const r = await llamar('enviar-prueba', { courseId: Number(courseId), campos });
      notificar(`Te mandamos una prueba a ${r.email}. Revisa también spam o promociones.`, 'success');
    } catch (err) {
      notificar(`No se pudo mandar la prueba: ${err.message}`, 'error');
    } finally {
      setOcupado(null);
    }
  };

  const disponible = estado?.disponible !== false && !carga?.faltaTabla;
  const activoGuardado = guardado ? guardado.activo : Boolean(estado?.activo);
  const insignia = !disponible ? 'Falta activarlo' : activoGuardado ? 'Sale solo al inscribir' : 'Apagado';

  return (
    <section className={`cbv${abierto ? ' cbv--abierto' : ''}`}>
      <button type="button" className="cbv-cabecera" aria-expanded={abierto} onClick={() => {
        // Si la carga falló, al volver a abrir se reintenta.
        if (carga && !carga.ok) setCarga(null);
        setAbierto((v) => !v);
      }}>
        <Mail size={16} aria-hidden="true" />
        <span className="cbv-titulo">Correo de bienvenida</span>
        <span className={`cbv-insignia${activoGuardado && disponible ? ' cbv-insignia--activo' : ''}`}>{insignia}</span>
        {abierto ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
      </button>

      {abierto && (
        <div className="cbv-cuerpo">
          <p className="lms-ayuda cbv-intro">
            El correo con la bienvenida y los pasos para entrar al portal y a este curso. Puede salir solo a cada persona que inscribas, o puedes mandarlo a mano a quien elijas en la lista de abajo.
          </p>

          {!carga && <p className="lms-cargando">Cargando el correo…</p>}
          {carga && !carga.ok && <div className="lms-aviso lms-aviso--error">No se pudo cargar el correo de bienvenida: {carga.error}</div>}
          {carga?.faltaTabla && (
            <div className="lms-aviso lms-aviso--error">
              Todavía no se puede guardar ni mandar: falta correr <code>supabase/correo-bienvenida.sql</code> en Supabase. Mientras tanto puedes ver cómo quedaría.
            </div>
          )}

          {carga?.ok && (
            <div className="cbv-rejilla">
              <div className="cbv-formulario">
                <div className="crm-input-group cbv-interruptor">
                  <label className="lms-check">
                    <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
                    Mandarlo automáticamente al inscribir a alguien
                  </label>
                  <small>Le llega una sola vez a cada persona, en lugar del aviso general de inscripción.</small>
                </div>

                <div className="crm-input-group">
                  <label htmlFor={`cbv-asunto-${courseId}`}>Asunto</label>
                  <input id={`cbv-asunto-${courseId}`} type="text" maxLength={200} value={campos.asunto} onChange={cambiar('asunto')} placeholder={vista.porDefecto.asunto} />
                </div>
                <div className="crm-input-group">
                  <label htmlFor={`cbv-titulo-${courseId}`}>Nombre del entrenamiento</label>
                  <input id={`cbv-titulo-${courseId}`} type="text" maxLength={200} value={campos.titulo} onChange={cambiar('titulo')} placeholder={carga.curso || vista.porDefecto.titulo} />
                  <small>Si lo dejas vacío, se usa el nombre del curso.</small>
                </div>
                <div className="cbv-dos">
                  <div className="crm-input-group">
                    <label htmlFor={`cbv-sede-${courseId}`}>Sede (opcional)</label>
                    <input id={`cbv-sede-${courseId}`} type="text" maxLength={200} value={campos.sede} onChange={cambiar('sede')} placeholder="Ej. Hospital Obrero, Bolivia" />
                  </div>
                  <div className="crm-input-group">
                    <label htmlFor={`cbv-fechas-${courseId}`}>Fechas (opcional)</label>
                    <textarea id={`cbv-fechas-${courseId}`} rows="2" maxLength={1000} className="lms-textarea" value={campos.fechas} onChange={cambiar('fechas')} placeholder="Ej. Del 30 de noviembre al 3 de diciembre de 2026" />
                  </div>
                </div>

                <div className="crm-input-group">
                  <label htmlFor={`cbv-mensaje-${courseId}`}>Mensaje de bienvenida</label>
                  <EditorTextoFormato id={`cbv-mensaje-${courseId}`} rows={5} value={campos.mensaje} onChange={cambiar('mensaje')} placeholder={vista.porDefecto.mensaje} />
                </div>
                <div className="crm-input-group">
                  <label htmlFor={`cbv-pasos-${courseId}`}>¿Qué sigue para ti? (pasos para entrar)</label>
                  <EditorTextoFormato id={`cbv-pasos-${courseId}`} rows={7} value={campos.pasos} onChange={cambiar('pasos')} placeholder={vista.porDefecto.pasos} />
                </div>
                {(!campos.mensaje || !campos.pasos) && (
                  <p className="lms-ayuda cbv-ejemplo">
                    Los cuadros vacíos usan el texto de ejemplo (en gris).{' '}
                    <button type="button" className="btn-crm-action outlined mini" onClick={usarEjemplo}>Escribir sobre el ejemplo</button>
                  </p>
                )}

                <div className="crm-input-group">
                  <label htmlFor={`cbv-boton-${courseId}`}>Texto del botón</label>
                  <input id={`cbv-boton-${courseId}`} type="text" maxLength={60} value={campos.boton_texto} onChange={cambiar('boton_texto')} placeholder={vista.porDefecto.boton_texto} />
                  <small>El botón lleva a healthcareexp.com/login. Abajo siempre van el WhatsApp y el correo de la academia.</small>
                </div>

                <div className="crm-input-group">
                  <label className="lms-check">
                    <input type="checkbox" checked={nursing} onChange={(e) => setNursing(e.target.checked)} />
                    Este es el curso de ECMO Nursing
                  </label>
                  <small>Quien pague ECMO Nursing en la página de inscripción queda inscrito en este curso y recibe este correo. Solo un curso puede tenerlo marcado.</small>
                </div>

                <div className="cbv-acciones">
                  <button type="button" className="btn-crm-action solid" disabled={!!ocupado || carga.faltaTabla || !sucio} onClick={guardar}>
                    <Save size={14} aria-hidden="true" /> {ocupado === 'guardar' ? 'Guardando…' : 'Guardar'}
                  </button>
                  <button type="button" className="btn-crm-action outlined" disabled={!!ocupado} onClick={probar}>
                    <Send size={14} aria-hidden="true" /> {ocupado === 'prueba' ? 'Mandando…' : 'Mandarme una prueba'}
                  </button>
                  <small className="cbv-estado">
                    {sucio ? 'Tienes cambios sin guardar.' : guardado?.en ? `Guardado el ${fechaHora(guardado.en)}.` : ''}
                  </small>
                </div>
              </div>

              <div className="cbv-vista">
                <p className="cbv-asunto"><span>Asunto:</span> {vista.asunto || '…'}</p>
                {vista.html
                  ? <iframe title="Vista previa del correo de bienvenida" className="cbv-iframe" srcDoc={vista.html} sandbox="" />
                  : <p className="lms-cargando">Preparando la vista previa…</p>}
                <small className="lms-ayuda">Así lo verá cada persona; el saludo lleva su nombre.</small>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
