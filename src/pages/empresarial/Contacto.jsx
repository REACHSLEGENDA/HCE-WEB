import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';
import { SERVICIOS } from '../../data/empresarial';
import { Formulario, ContactoDirecto } from './comunes';

const PASOS = [
  { titulo: 'Recibimos tu solicitud', texto: 'Llega a nuestro equipo de academia y finanzas.' },
  { titulo: 'Te escribimos', texto: 'Para conocer tu proyecto y agendar la cita, virtual o en persona.' },
  { titulo: 'Te presentamos la propuesta', texto: 'Con alcance, tiempos y costos para tu institución.' },
];

export default function Contacto() {
  useSEO({ title: 'Solicitar cotización | HCE Empresarial', description: 'Solicita una cotización para crear tu curso desde cero o producir tu evento y tus contenidos médicos.' });
  const [params] = useSearchParams();
  const pedido = params.get('servicio');
  const inicial = SERVICIOS.some((s) => s.id === pedido) ? pedido : '';
  return (
    <section className="ee-contacto-pagina" aria-labelledby="ee-contacto-t">
      <span className="ee-portada-luz ee-portada-luz--contacto" aria-hidden="true" />
      <div className="ee-caja ee-contacto-rejilla">
        <div className="ee-contacto-texto">
          <p className="ee-marca-chip">Solicitar cotización</p>
          <h1 id="ee-contacto-t">Cuéntanos qué necesita tu institución</h1>
          <p className="ee-cabeza-bajada">Un curso, un congreso, cápsulas educativas o todo un programa: con unos datos te contactamos para conocer tu proyecto.</p>
          <ol className="ee-despues">
            {PASOS.map((p, i) => (
              <li key={p.titulo}><span aria-hidden="true">{i + 1}</span><div><b>{p.titulo}</b><p>{p.texto}</p></div></li>
            ))}
          </ol>
          <ContactoDirecto />
        </div>
        <Formulario key={inicial} inicial={inicial} />
      </div>
    </section>
  );
}
