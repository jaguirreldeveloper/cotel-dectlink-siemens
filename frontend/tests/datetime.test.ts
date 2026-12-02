import { describe, expect, it } from 'vitest';
import {
  APP_TIME_ZONE,
  APP_UTC_OFFSET,
  formatAuditDateTime,
  formatCalendarDate,
  formatDate,
  formatDateTime,
} from '@/shared/utils/datetime';

describe('fechas institucionales (Bolivia / America/La_Paz)', () => {
  it('expone la zona horaria única y no depende del navegador', () => {
    expect(APP_TIME_ZONE).toBe('America/La_Paz');
    expect(APP_UTC_OFFSET).toBe('UTC-4');
  });

  it('convierte UTC a Bolivia (UTC-4), formato dd mmm aaaa, HH:mm (UTC-4)', () => {
    expect(formatDateTime('2026-11-11T15:30:00.000Z')).toBe('mié, 11 nov 2026, 11:30 (UTC-4)');
    expect(formatAuditDateTime('2026-11-11T15:30:00.000Z')).toBe('mié, 11 nov 2026, 11:30 (UTC-4)');
  });

  it('acepta ISO con offset y timestamps SQL sin zona como UTC', () => {
    expect(formatDateTime('2026-11-11T11:30:00-04:00')).toBe('mié, 11 nov 2026, 11:30 (UTC-4)');
    expect(formatDateTime('2026-11-11T15:30:00+00:00')).toBe('mié, 11 nov 2026, 11:30 (UTC-4)');
    expect(formatDateTime('2026-11-11 15:30:00')).toBe('mié, 11 nov 2026, 11:30 (UTC-4)');
  });

  it('considera que un instante puede cambiar de día al convertir a Bolivia', () => {
    expect(formatDateTime('2026-11-11T02:30:00.000Z')).toBe('mar, 10 nov 2026, 22:30 (UTC-4)');
  });

  it('usa hora 24 y no depende de `timeZone` local', () => {
    expect(formatDateTime('2026-11-11T15:30:00.000Z')).toContain('11:30');
    expect(formatDateTime('2026-11-11T03:30:00.000Z')).toBe('mar, 10 nov 2026, 23:30 (UTC-4)');
  });

  it('formatea solo fecha con la misma zona horaria', () => {
    expect(formatDate('2026-11-11T15:30:00.000Z')).toBe('11 nov 2026');
    expect(formatDate('2026-11-11T02:30:00.000Z')).toBe('10 nov 2026');
  });

  it('no desplaza fechas-calendario sin hora (fecha programada)', () => {
    expect(formatCalendarDate('2026-11-11')).toBe('11 nov 2026');
    expect(formatDate('2026-11-11')).toBe('11 nov 2026');
  });

  it('maneja vacíos e inválidos', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
    expect(formatDateTime('')).toBe('—');
    expect(formatDateTime('no-es-fecha')).toBe('—');
    expect(formatDate(null)).toBe('—');
    expect(formatCalendarDate(null)).toBe('—');
  });
});
