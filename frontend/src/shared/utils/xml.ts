/**
 * Elimina caracteres prohibidos en XML 1.0 antes de serializar un KML.
 * Los importados del padrón (Excel) pueden traer 0x1F en lugar de Ñ; si se
 * escriben crudos, Google Earth rechaza el archivo con "invalid token".
 */
export function sanitizeXmlText(value: unknown): string {
  return String(value ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/\uFFFE|\uFFFF/g, '');
}

/** Escapa entidades XML después de sanear los caracteres de control. */
export function escapeXmlText(value: unknown): string {
  return sanitizeXmlText(value).replace(/[&<>"']/g, ch => {
    const mapas: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return mapas[ch];
  });
}
