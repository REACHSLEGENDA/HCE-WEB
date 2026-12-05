import React, { useEffect, useId, useState } from 'react';
import { PLANTILLA_POR_DEFECTO, recuadroQrMuestra, urlVerificacion, TITULO_RECUADRO_QR, SITIO_RECUADRO_QR } from '../../lib/certificados';
import {
  FUENTES_CERTIFICADO,
  COLORES_SUGERIDOS,
  estiloNombreCertificado,
  asegurarHojaFuentes,
  colorHex,
} from '../../lib/certificadoTipografia';
import { POSICIONES_QR } from '../../lib/reglas';
import './NombreCertificado.css';

const FOLIO_MUESTRA = 'FOL-000000';

/** px de la plantilla → unidades del contenedor de la vista previa (cqw). */
const cqw = (px, ancho) => `${(px / ancho) * 100}cqw`;
const porcentaje = (px, total) => `${(px / total) * 100}%`;

/**
 * QR de ejemplo (apunta a la verificación de un folio de muestra). Si la
 * librería no carga, queda el recuadro gris con su leyenda.
 */
function useQrMuestra() {
  const [qr, setQr] = useState(null);
  useEffect(() => {
    let vigente = true;
    import('qrcode')
      .then((QR) => (QR.default || QR).toDataURL(urlVerificacion(FOLIO_MUESTRA), {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 240,
        color: { dark: '#0f172a', light: '#ffffff' },
      }))
      .then((url) => { if (vigente) setQr(url); })
      .catch(() => {});
    return () => { vigente = false; };
  }, []);
  return qr;
}

/**
 * Editor de cómo va el nombre del alumno en el certificado: tipografía, peso,
 * color, posición y tamaño, con vista previa en vivo sobre la plantilla. La
 * vista previa también muestra, en la esquina elegida en Reglas, el recuadro
 * con el QR que se agrega al descargar el PDF (mismas medidas relativas).
 *
 * `curso`: el formulario del curso (certificado_*); `onCambio(parcial)`.
 */
export default function NombreCertificado({ curso, onCambio, dimensiones, onDimensiones, posicionQr = 'abajo-derecha' }) {
  const qr = useQrMuestra();
  const idFuente = useId();
  useEffect(() => { void asegurarHojaFuentes(); }, []);

  const W = dimensiones?.width || 800;
  const H = dimensiones?.height || 600;
  const x = curso.certificado_x ?? 300;
  const y = curso.certificado_y ?? 400;
  const tam = curso.certificado_font_size || 40;
  const estilo = estiloNombreCertificado(curso);
  const esquina = POSICIONES_QR[posicionQr] ? posicionQr : 'abajo-derecha';
  const caja = recuadroQrMuestra(esquina, W, H);
  const colorElegido = estilo.color;

  const numero = (campo) => (e) => onCambio({ [campo]: parseInt(e.target.value, 10) || 0 });

  return (
    <div className="ec-certificado">
      <h4>Nombre del alumno</h4>
      <p>Elige la letra, el color y el lugar del nombre; la vista previa muestra cómo queda en el certificado.</p>

      <div className="nc-tipografia">
        <div className="nc-campo">
          <label htmlFor={idFuente}>Tipografía</label>
          <select
            id={idFuente}
            value={estilo.familia}
            onChange={(e) => onCambio({ certificado_fuente: e.target.value })}
          >
            {FUENTES_CERTIFICADO.map((f) => (
              <option key={f.familia} value={f.familia} style={{ fontFamily: `"${f.familia}", ${f.respaldo}` }}>{f.etiqueta}</option>
            ))}
          </select>
        </div>

        <fieldset className="nc-campo nc-peso">
          <legend>Grosor</legend>
          <label>
            <input type="radio" name="certificado-peso" value="normal" checked={estilo.peso === 'normal'} onChange={() => onCambio({ certificado_peso: 'normal' })} />
            Normal
          </label>
          <label>
            <input
              type="radio"
              name="certificado-peso"
              value="bold"
              checked={estilo.peso === 'bold'}
              disabled={!!estilo.fuente.soloNormal}
              onChange={() => onCambio({ certificado_peso: 'bold' })}
            />
            Negrita
          </label>
          {estilo.fuente.soloNormal && <small>Esta letra no tiene negrita.</small>}
        </fieldset>

        <fieldset className="nc-campo nc-color">
          <legend>Color</legend>
          <div className="nc-colores">
            {COLORES_SUGERIDOS.map((c) => (
              <button
                key={c.valor}
                type="button"
                className={`nc-muestra${colorElegido === c.valor ? ' activa' : ''}`}
                style={{ background: c.valor }}
                title={`${c.nombre} (${c.valor})`}
                aria-label={`${c.nombre} (${c.valor})`}
                aria-pressed={colorElegido === c.valor}
                onClick={() => onCambio({ certificado_color: c.valor })}
              />
            ))}
            <label className="nc-otro-color" title="Otro color">
              <input
                type="color"
                aria-label="Otro color para el nombre"
                value={colorElegido.toLowerCase()}
                onChange={(e) => onCambio({ certificado_color: colorHex(e.target.value) || colorElegido })}
              />
              <span>{colorElegido}</span>
            </label>
          </div>
        </fieldset>
      </div>

      <div className="ec-deslizadores">
        <label>
          <span>Horizontal (X)</span>
          <input type="range" min="0" max={W} value={x} onChange={numero('certificado_x')} />
          <input type="number" aria-label="Posición X en píxeles" value={x} onChange={numero('certificado_x')} />
        </label>
        <label>
          <span>Vertical (Y)</span>
          <input type="range" min="0" max={H} value={y} onChange={numero('certificado_y')} />
          <input type="number" aria-label="Posición Y en píxeles" value={y} onChange={numero('certificado_y')} />
        </label>
        <label>
          <span>Tamaño de letra</span>
          <input type="range" min="10" max="150" value={tam} onChange={numero('certificado_font_size')} />
          <input type="number" aria-label="Tamaño de letra en píxeles" value={tam} onChange={numero('certificado_font_size')} />
        </label>
      </div>

      <div className="ec-certificado-vista nc-vista">
        <img
          src={curso.certificado_template_url || PLANTILLA_POR_DEFECTO}
          alt="Vista previa del certificado"
          onLoad={(e) => onDimensiones?.({
            width: e.target.naturalWidth || 800,
            height: e.target.naturalHeight || 600,
          })}
        />
        {/* Medidas en cqw (1% del ancho de la vista previa): el nombre y el
            QR guardan la misma proporción que en la plantilla real. */}
        <div
          className="nc-nombre"
          data-testid="nombre-muestra"
          style={{
            left: porcentaje(x, W),
            top: porcentaje(y, H),
            fontSize: cqw(tam, W),
            fontFamily: estilo.cssFamilia,
            fontWeight: estilo.peso,
            color: estilo.color,
          }}
        >
          Nombre del Alumno
        </div>
        <div
          className="nc-qr"
          data-testid="qr-muestra"
          data-posicion={esquina}
          role="img"
          aria-label={`Muestra del QR de verificación (${POSICIONES_QR[esquina].toLowerCase()})`}
          style={{
            left: porcentaje(caja.x, W),
            top: porcentaje(caja.y, H),
            width: porcentaje(caja.ancho, W),
            height: porcentaje(caja.alto, H),
            padding: cqw(caja.pad, W),
            borderRadius: cqw(caja.radio, W),
            borderWidth: `max(1px, ${cqw(0.18 * caja.u, W)})`,
          }}
        >
          <div className="nc-qr-codigo" style={{ width: cqw(caja.lado, W), height: cqw(caja.lado, W) }}>
            {qr ? <img src={qr} alt="" /> : <span style={{ fontSize: cqw(caja.tamTitulo, W) }}>QR de verificación</span>}
          </div>
          <strong style={{ fontSize: cqw(caja.tamTitulo, W), marginTop: cqw(0.9 * caja.u, W) }}>{TITULO_RECUADRO_QR}</strong>
          <span style={{ fontSize: cqw(caja.tamSitio, W), marginTop: cqw(0.45 * caja.u, W) }}>{SITIO_RECUADRO_QR}</span>
          <code style={{ fontSize: cqw(caja.tamFolio, W), marginTop: cqw(0.55 * caja.u, W) }}>Folio: {FOLIO_MUESTRA}</code>
        </div>
      </div>
      <p className="nc-nota">
        El QR con el folio se agrega al descargar el certificado ({POSICIONES_QR[esquina].toLowerCase()}).
        La esquina se cambia en Reglas → Certificado.
      </p>
    </div>
  );
}
