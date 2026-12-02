/** Zona horaria institucional; Bolivia no aplica horario de verano. */
export const APP_TIME_ZONE = 'America/La_Paz';
export const APP_LOCALE = 'es-BO';
export const APP_UTC_OFFSET = 'UTC-4';
/** Texto reutilizable para explicar cómo se presentan fechas y horas. */
export const APP_TIME_ZONE_NOTE =
  `Fecha y hora: ddd, dd mmm aaaa, HH:mm (${APP_UTC_OFFSET}) · zona horaria Bolivia (${APP_TIME_ZONE}).`;

export const MISSING_DATE_TEXT = '—';

export type FechaEntrada = string | number | Date | null | undefined;

const SIN_ZONA_DATETIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?)$/;
const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const formatter = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: APP_TIME_ZONE,
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const calendarFormatter = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

/** Convierte entrada API a instante. Los timestamps sin zona se interpretan como UTC, coherente con Laravel. */
function parseInstant(value: FechaEntrada): Date | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const raw = value.trim();
  if (!raw) return null;

  // No normalizar días inválidos (ej. 31 feb) a otro día.
  const calendarPart = raw.slice(0, 10);
  if (FECHA_ISO.test(calendarPart) && !esFechaCalendarioValida(calendarPart)) return null;

  // Los payloads SQL/PostgreSQL pueden omitir la zona; el backend almacena en UTC.
  const match = raw.match(SIN_ZONA_DATETIME);
  const normalized = match
    ? `${match[1]}T${match[2]}Z`
    : raw;

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Fecha + hora para auditoría y registros: `mié, 11 nov 2026, 11:30 (UTC-4)`.
 * Se muestra siempre en Bolivia (America/La_Paz), sin depender del navegador.
 */
export function formatDateTime(value: FechaEntrada, fallback: string = MISSING_DATE_TEXT): string {
  const date = parseInstant(value);
  if (!date) return fallback;
  return `${formatter.format(date)} (${APP_UTC_OFFSET})`;
}

/** Alias semántico para eventos de bitácora/historial. */
export const formatAuditDateTime = formatDateTime;

/** Fecha para timestamps, con la misma zona horaria que `formatDateTime`. */
export function formatDate(value: FechaEntrada, fallback: string = MISSING_DATE_TEXT): string {
  if (typeof value === 'string') {
    const raw = value.trim();
    if (FECHA_ISO.test(raw) && esFechaCalendarioValida(raw)) {
      return formatCalendarDate(raw);
    }
  }
  const date = parseInstant(value);
  if (!date) return fallback;
  return `${formatterDateOnly(date)}`;
}

/**
 * Fecha-calendario sin instante (`YYYY-MM-DD`), p. ej. fecha programada.
 * No se convierte de zona horaria ni se desplaza un día.
 */
export function formatCalendarDate(value: FechaEntrada, fallback: string = MISSING_DATE_TEXT): string {
  if (value == null || value === '') return fallback;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return fallback;
    return calendarFormatter.format(value);
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : calendarFormatter.format(date);
  }
  const raw = value.trim();
  if (!raw) return fallback;

  if (FECHA_ISO.test(raw) && esFechaCalendarioValida(raw)) {
    const [year, month, day] = raw.split('-').map(Number);
    return calendarFormatter.format(new Date(Date.UTC(year, month - 1, day)));
  }

  return formatDate(raw, fallback);
}

function formatterDateOnly(date: Date): string {
  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '';
  const day = get('day');
  const month = get('month');
  const year = get('year');
  return `${day} ${month} ${year}`;
}

function esFechaCalendarioValida(isoDate: string): boolean {
  const match = isoDate.match(FECHA_ISO);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
