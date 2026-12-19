import { describe, it, expect, vi, beforeEach } from 'vitest';

const enviados = vi.hoisted(() => []);
vi.mock('../netlify/functions/_brevo.js', () => ({
  isConfigured: () => true,
  enviarCorreo: async (c) => { enviados.push(c); },
}));
vi.mock('../netlify/functions/_supabase.js', () => ({
  isConfigured: () => false,
  admin: () => null,
  json: (statusCode, body) => ({ statusCode, body: JSON.stringify(body) }),
}));
vi.mock('../netlify/functions/_notificaciones.js', () => ({ plantillaHce: (c) => c }));
const { handler } = await import('../netlify/functions/cotizacion.js');

const base = {
  servicio: 'curso', nombre: 'Ana', institucion: 'Hospital Uno', correo: 'ana@ejemplo.com',
  telefono: '+52 55 1234 5678', reunion: 'virtual', necesidades: ['Webinar'], acepta: true,
};
const pedir = (cambios = {}, ip = '1.1.1.1') => handler({
  httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': ip }, body: JSON.stringify({ ...base, ...cambios }),
});

describe('cotización HCE Empresarial', () => {
  beforeEach(() => { enviados.length = 0; });

  it('avisa a academia y finanzas, y la respuesta va a quien la pidió', async () => {
    expect((await pedir()).statusCode).toBe(200);
    expect(enviados[0].para).toEqual(['academia@healthcareexp.com', 'finanzas@healthcareexp.com']);
    expect(enviados[0].responderA).toBe('ana@ejemplo.com');
    expect(enviados[0].html).toContain('Virtual');
    expect(enviados[0].asunto).toContain('curso desde cero');
  });

  it('la cita presencial pide ciudad', async () => {
    expect((await pedir({ reunion: 'presencial' }, '2.2.2.2')).statusCode).toBe(400);
    expect((await pedir({ reunion: 'presencial', ciudad: 'Puebla' }, '2.2.2.2')).statusCode).toBe(200);
    expect(enviados[0].html).toContain('Presencial en Puebla');
  });

  it('rechaza datos incompletos y no manda nada', async () => {
    const malos = [{ nombre: ' ' }, { correo: 'x' }, { telefono: '12' }, { reunion: '' }, { servicio: 'toString' }, { servicio: 'hce' }, { acepta: false }];
    for (const c of malos) expect((await pedir(c, '3.3.3.3')).statusCode).toBe(400);
    expect(enviados).toHaveLength(0);
  });

  it('escapa el contenido, limpia el asunto y descarta robots', async () => {
    await pedir({ institucion: 'A\r\nBcc: x', mensaje: '<script>1</script>' }, '4.4.4.4');
    expect(enviados[0].asunto).not.toMatch(/[\r\n]/);
    expect(enviados[0].html).not.toContain('<script>');
    expect((await pedir({ sitio: 'spam' }, '4.4.4.4')).statusCode).toBe(200);
    expect(enviados).toHaveLength(1);
  });

  it('limita los envíos por IP', async () => {
    const r = [];
    for (let i = 0; i < 6; i += 1) r.push((await pedir({}, '5.5.5.5')).statusCode);
    expect(r).toEqual([200, 200, 200, 200, 200, 429]);
  });
});
