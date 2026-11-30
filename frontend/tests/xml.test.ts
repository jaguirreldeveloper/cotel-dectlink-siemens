import { describe, expect, it } from 'vitest';
import { escapeXmlText, sanitizeXmlText } from '../src/shared/utils/xml';

describe('sanitizeXmlText', () => {
  it('elimina caracteres de control prohibidos en XML', () => {
    expect(sanitizeXmlText('PE\u001FA ROJAS')).toBe('PEA ROJAS');
    expect(sanitizeXmlText('CONCHARI MU\u001FOZ')).toBe('CONCHARI MUOZ');
    expect(sanitizeXmlText('a\u0000b\u0008c\u000Bd\u001Fe')).toBe('abcde');
  });

  it('conserva tabulador, salto de línea y retorno de carro', () => {
    expect(sanitizeXmlText('a\tb\nc\rd')).toBe('a\tb\nc\rd');
  });

  it('conserva acentos UTF-8 válidos', () => {
    expect(sanitizeXmlText('Dirección Ñandú')).toBe('Dirección Ñandú');
  });
});

describe('escapeXmlText', () => {
  it('escapa entidades después de sanear', () => {
    expect(escapeXmlText('A & B < C > D " E \' F')).toBe('A &amp; B &lt; C &gt; D &quot; E &#39; F');
  });

  it('produce texto apto para un KML', () => {
    const nombre = '2806955 - PE\u001FA        ROJAS       ARMANDO';
    expect(escapeXmlText(nombre)).toBe('2806955 - PEA        ROJAS       ARMANDO');
    expect(escapeXmlText(nombre)).not.toMatch(/[\u0000-\u001F]/);
  });
});
