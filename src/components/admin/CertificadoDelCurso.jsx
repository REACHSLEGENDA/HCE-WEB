import React, { useEffect, useState } from 'react';
import { BadgeCheck, CircleSlash } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { cargarReglasCurso, describirRequisitos, POSICIONES_QR } from '../../lib/reglas';
import RespaldoCertificados from './RespaldoCertificados';
import './RequisitosCertificado.css';

/**
 * Pestaña "Certificado": si el curso lo entrega y qué pide (solo lectura; se
 * edita en Reglas → Certificado). Si no lo entrega, la plantilla (children)
 * se oculta. Un curso nuevo, sin guardar, muestra la plantilla. Si lo
 * entrega, también el respaldo en ZIP de los certificados emitidos.
 *
 * `children` puede ser una función: recibe `{ posicionQr }` (la esquina del
 * QR guardada en Reglas) para que la vista previa de la plantilla lo muestre.
 */
export default function CertificadoDelCurso({ courseId, preguntas = 0, recarga, onIrReglas, children: hijos }) {
  const [estado, setEstado] = useState({ cargando: !!courseId, reglas: null, lecciones: [] });

  useEffect(() => {
    if (!courseId) return undefined;
    let vigente = true;
    Promise.all([
      cargarReglasCurso(courseId).catch(() => null),
      supabase.from('curso_lecciones').select('*').eq('course_id', Number(courseId)).then((r) => (r.error ? [] : r.data || []), () => []),
    ]).then(([reglas, lecciones]) => {
      if (vigente) setEstado({ cargando: false, reglas, lecciones });
    });
    return () => { vigente = false; };
  }, [courseId, recarga]);

  const posicionQr = POSICIONES_QR[estado.reglas?.cert_qr_posicion] ? estado.reglas.cert_qr_posicion : 'abajo-derecha';
  const children = typeof hijos === 'function' ? hijos({ posicionQr }) : hijos;

  if (!courseId) return children;
  if (estado.cargando) return <><p className="lms-cargando">Revisando si el curso entrega certificado…</p>{children}</>;

  const entrega = estado.reglas?.entrega_certificado !== false;
  const requisitos = describirRequisitos(estado.reglas, { lecciones: estado.lecciones, preguntas });
  const posicion = POSICIONES_QR[posicionQr];

  return (
    <>
      <div className={`cc-estado${entrega ? '' : ' no'}`}>
        <div className="cc-estado-texto">
          {entrega ? (
            <>
              <strong><BadgeCheck size={15} aria-hidden="true" /> Este curso entrega certificado.</strong>
              {requisitos.length ? (
                <>
                  <span>Para obtenerlo, el alumno debe:</span>
                  <ul>{requisitos.map((r) => <li key={r}>{r}</li>)}</ul>
                </>
              ) : <span>Sin requisitos: cualquier alumno inscrito puede obtenerlo.</span>}
              <small>El PDF lleva un QR con el folio ({posicion.toLowerCase()}) que abre la página de verificación.</small>
            </>
          ) : (
            <>
              <strong><CircleSlash size={15} aria-hidden="true" /> Este curso no entrega certificado.</strong>
              <span>El aula no lo ofrece y no hace falta plantilla.</span>
            </>
          )}
          {estado.reglas == null && <small>Las reglas del curso todavía no están disponibles (migración lms-reglas.sql).</small>}
        </div>
        {onIrReglas && (
          <button type="button" className="btn-crm-action outlined mini" onClick={onIrReglas}>
            {entrega ? 'Cambiar requisitos' : 'Activar el certificado'}
          </button>
        )}
      </div>
      {/* Respaldo en ZIP de lo ya emitido: solo si el curso entrega
          certificado (el componente mismo se aparta en los webinars). */}
      {entrega && <RespaldoCertificados key={courseId} courseId={courseId} />}
      {entrega ? children : (
        <details className="cc-plantilla">
          <summary>Ver la plantilla de todos modos</summary>
          {children}
        </details>
      )}
    </>
  );
}
