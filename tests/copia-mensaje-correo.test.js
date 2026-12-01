// Copia por correo de los mensajes del equipo (1 dic): saludo por persona,
// de quién, de qué curso o grupo, fecha y cómo responder.
import { describe, it, expect } from 'vitest';
import { htmlCopiaMensaje } from '../netlify/functions/_mensajes.js';

describe('Copia por correo de un mensaje', () => {
  it('lleva saludo, curso, remitente, fecha y cómo responder', () => {
    const html = htmlCopiaMensaje({
      asunto: 'Recordatorio <examen>', texto: 'Cierra **mañana**.', destinoTipo: 'curso',
      destinoNombre: 'Curso: Entrenamiento Introductorio en ECMO', enviadoEn: new Date('2026-12-01T09:05:00Z'),
    });
    expect(html).toContain('{{ params.SALUDO }}');
    expect(html).toContain('Recordatorio &lt;examen&gt;');
    expect(html).toContain('>Curso<');
    expect(html).toContain('Entrenamiento Introductorio en ECMO');
    expect(html).not.toContain('Curso: Entrenamiento');
    expect(html).toContain('Academia HCE (academia@healthcareexp.com)');
    expect(html).toMatch(/1 de diciembre de 2026.*3:05/);
    expect(html).toContain('Ver y responder en mi portal');
    expect(html).toContain('<strong>mañana</strong>');
  });

  it('un mensaje personal dice "Mensaje personal para ti" y muestra el adjunto', () => {
    const html = htmlCopiaMensaje({ asunto: 'Hola', texto: 'Texto', destinoTipo: 'usuario', destinoNombre: 'Ana', adjuntoNombre: 'guia.pdf' });
    expect(html).toContain('Mensaje personal para ti');
    expect(html).toContain('guia.pdf (ábrelo en tu portal)');
  });
});
