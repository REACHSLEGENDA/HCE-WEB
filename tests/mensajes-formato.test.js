// Mensajes con formato: el correo y el portal dibujan lo mismo, cada línea es
// un párrafo y nada de lo que se escriba se interpreta como HTML.
import { describe, expect, it } from 'vitest';
import { formatoAHtmlCorreo } from '../netlify/functions/_formatoCorreo.js';
import { conSaltosDeLinea, sinFormato } from '../src/lib/mensajeFormato.js';

describe('formatoAHtmlCorreo', () => {
  it('negritas, cursiva, colores y enlaces', () => {
    const html = formatoAHtmlCorreo('Hola **Ana**, *bienvenida* al {naranja}ECMO SIM{/naranja}. [Portal](https://healthcareexp.com)');
    expect(html).toContain('<strong>Ana</strong>');
    expect(html).toContain('<em>bienvenida</em>');
    expect(html).toContain('<span style="color:#c2410c;">ECMO SIM</span>');
    expect(html).toContain('<a href="https://healthcareexp.com"');
  });

  it('cada línea es un párrafo y las viñetas forman una lista', () => {
    const html = formatoAHtmlCorreo('Saludos,\nEquipo HCE\n\n- uno\n- dos\n1. primero');
    expect(html.match(/<p /g)).toHaveLength(2);
    expect(html).toMatch(/<ul[^>]*><li[^>]*>uno<\/li><li[^>]*>dos<\/li><\/ul>/);
    expect(html).toMatch(/<ol[^>]*><li[^>]*>primero<\/li><\/ol>/);
  });

  it('escapa el HTML y no acepta enlaces que no sean http', () => {
    const html = formatoAHtmlCorreo('<script>alert(1)</script> [clic](javascript:alert(1))');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('javascript:');
  });
});

describe('mensajes en el portal', () => {
  it('separa las líneas en párrafos, pero no dentro de una lista', () => {
    expect(conSaltosDeLinea('Saludos,\nEquipo HCE')).toBe('Saludos,\n\nEquipo HCE');
    expect(conSaltosDeLinea('- uno\n- dos')).toBe('- uno\n- dos');
  });

  it('el extracto no muestra las marcas', () => {
    expect(sinFormato('## Aviso\n**Hola** {rojo}Ana{/rojo}, [entra](https://x.com)')).toBe('Aviso Hola Ana, entra');
  });
});
