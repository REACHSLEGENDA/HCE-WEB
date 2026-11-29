// Pedido 39 de Jen: el color de letra no salía en el aula con textos reales
// (color dentro de negritas, en párrafos que empiezan con **6.- …:**, en
// viñetas y listas numeradas, o con la selección de varias líneas).
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import TextoLeccion from '../src/components/TextoLeccion';
import { colorear } from '../src/lib/formatoTexto';

const dibujar = (texto) => render(<TextoLeccion texto={texto} />).container;
const sinMarcas = (c) => expect(c.textContent).not.toMatch(/\{\/?(rojo|azul|verde|naranja|morado)\}/);

describe('Color de letra con textos reales del aula', () => {
  it('párrafo que empieza con negritas y luego lleva color', () => {
    const c = dibujar('**6.- Aplicar el protocolo de seguridad:** realizar el {naranja}ECMO SIM {/naranja}para practicar.');
    expect(c.querySelector('strong').textContent).toBe('6.- Aplicar el protocolo de seguridad:');
    expect(c.querySelector('.tl-color--naranja').textContent).toBe('ECMO SIM ');
    expect(c.textContent).toContain('ECMO SIM para practicar.');
    sinMarcas(c);
  });

  it('color dentro de las negritas del inicio del párrafo', () => {
    const c = dibujar('**6.- Aplicar el {naranja}ECMO SIM{/naranja} en equipo:** con el instructor.');
    const fuerte = c.querySelector('strong');
    expect(fuerte.querySelector('.tl-color--naranja').textContent).toBe('ECMO SIM');
    expect(fuerte.textContent).toBe('6.- Aplicar el ECMO SIM en equipo:');
    sinMarcas(c);
  });

  it('color pegado a otra palabra, sin espacios', () => {
    const c = dibujar('pre{azul}ECMO{/azul}post y {rojo}uno{/rojo}{azul}dos{/azul}');
    expect(c.querySelector('.tl-color--azul').textContent).toBe('ECMO');
    expect([...c.querySelectorAll('.tl-color')].map((s) => s.textContent)).toEqual(['ECMO', 'uno', 'dos']);
    expect(c.textContent).toBe('preECMOpost y unodos');
  });

  it('color dentro de viñetas y de listas numeradas', () => {
    const c = dibujar('- Revisar el {azul}circuito{/azul}\n- {rojo}Nunca{/rojo} pinzar sin aviso\n\n1. Paso {naranja}uno{/naranja}\n2. **Paso {verde}dos{/verde}**');
    expect(c.querySelectorAll('ul li')).toHaveLength(2);
    expect(c.querySelectorAll('ol li')).toHaveLength(2);
    expect(c.querySelector('ul .tl-color--azul').textContent).toBe('circuito');
    expect(c.querySelector('ul .tl-color--rojo').textContent).toBe('Nunca');
    expect(c.querySelector('ol .tl-color--naranja').textContent).toBe('uno');
    expect(c.querySelector('ol strong .tl-color--verde').textContent).toBe('dos');
    sinMarcas(c);
  });

  it('color que envuelve negritas y negritas que envuelven color', () => {
    const c = dibujar('{rojo}**alto riesgo**{/rojo} y **{rojo}x{/rojo}** y **a {morado}b{/morado} c**');
    expect(c.querySelector('.tl-color--rojo > strong').textContent).toBe('alto riesgo');
    const fuertes = [...c.querySelectorAll('strong')];
    expect(fuertes[1].querySelector('.tl-color--rojo').textContent).toBe('x');
    expect(fuertes[2].querySelector('.tl-color--morado').textContent).toBe('b');
    sinMarcas(c);
  });

  it('color dentro de cursiva y de la etiqueta de un enlace', () => {
    const c = dibujar('*nota {azul}importante{/azul}* y [ver {verde}guía{/verde}](https://www.elso.org)');
    expect(c.querySelector('em .tl-color--azul').textContent).toBe('importante');
    expect(c.querySelector('a .tl-color--verde').textContent).toBe('guía');
    sinMarcas(c);
  });

  it('color que abarca varias líneas o párrafos (selección larga)', () => {
    const c = dibujar('{naranja}Primera línea\nsegunda línea\n\nOtro párrafo{/naranja} normal');
    const naranjas = [...c.querySelectorAll('.tl-color--naranja')].map((s) => s.textContent);
    expect(naranjas).toEqual(['Primera línea', 'segunda línea', 'Otro párrafo']);
    expect(c.textContent).toContain('normal');
    sinMarcas(c);
  });

  it('color puesto sobre varias viñetas enteras', () => {
    const c = dibujar('{rojo}- uno\n- dos{/rojo}\n- tres');
    const items = [...c.querySelectorAll('ul li')];
    expect(items).toHaveLength(3);
    expect(items[0].querySelector('.tl-color--rojo').textContent).toBe('uno');
    expect(items[1].querySelector('.tl-color--rojo').textContent).toBe('dos');
    expect(items[2].querySelector('.tl-color')).toBeNull();
    sinMarcas(c);
  });

  it('marcas que se cruzan con las negritas no se ven como texto', () => {
    const c = dibujar('**6.- Aplicar {rojo}ECMO:** SIM{/rojo} final');
    expect(c.querySelector('strong .tl-color--rojo').textContent).toBe('ECMO:');
    sinMarcas(c);
  });

  it('un cierre de otro color o sin apertura no se muestra', () => {
    const c = dibujar('{naranja}uno{/rojo} y dos{/azul}');
    expect(c.querySelector('.tl-color--naranja').textContent).toBe('uno');
    sinMarcas(c);
  });
});

describe('Botón de color con selecciones reales', () => {
  it('los espacios de las orillas quedan fuera de la marca', () => {
    const t = 'el ECMO SIM para';
    const r = colorear(t, 3, 12, 'naranja');
    expect(r.texto).toBe('el {naranja}ECMO SIM{/naranja} para');
    expect(r.texto.slice(r.inicio, r.fin)).toBe('ECMO SIM');
  });

  it('con varias líneas pone el color en cada una, después de la viñeta o el número', () => {
    const t = '- uno\n- dos\n\n1. tres';
    const r = colorear(t, 0, t.length, 'azul');
    expect(r.texto).toBe('- {azul}uno{/azul}\n- {azul}dos{/azul}\n\n1. {azul}tres{/azul}');
    const c = dibujar(r.texto);
    expect(c.querySelectorAll('li .tl-color--azul')).toHaveLength(3);
  });

  it('"Sin color" quita las marcas de toda la selección', () => {
    const t = 'a {rojo}b{/rojo} c\n- {azul}d{/azul}';
    expect(colorear(t, 0, t.length, '').texto).toBe('a b c\n- d');
  });

  it('cambiar de color una selección que ya tenía otro', () => {
    const t = 'x {rojo}ECMO{/rojo} y';
    expect(colorear(t, 2, t.length - 2, 'naranja').texto).toBe('x {naranja}ECMO{/naranja} y');
    // Si solo se seleccionó la palabra (sin las marcas), también se cambia.
    const r = colorear(t, t.indexOf('ECMO'), t.indexOf('ECMO') + 4, 'azul');
    expect(r.texto).toBe('x {azul}ECMO{/azul} y');
    expect(r.texto.slice(r.inicio, r.fin)).toBe('ECMO');
    expect(colorear(t, t.indexOf('ECMO'), t.indexOf('ECMO') + 4, '').texto).toBe('x ECMO y');
  });
});
