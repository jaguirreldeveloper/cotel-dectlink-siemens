import type { MapCell } from '@/entities/cell/useCells';
import type { EnrichedSubscriberRecord } from '@/entities/subscriber/types';

/** Celdas con nombre `CELDA INEXISTENTE …` no son operativas: se descartan del mapa. */
export function esCeldaInexistente(cell: MapCell): boolean {
  const nombre = `${cell.displayName || ''} ${cell.nombre || ''}`.trim();
  return /^CELDA INEXISTENTE/i.test(nombre);
}

/**
 * Celdas visibles para el mapa: descarta las inexistentes y las que no tienen
 * ningún abonado asignado en el padrón (filtrado para una mejor lectura GIS).
 */
export function celdasVisiblesConAbonados(
  records: EnrichedSubscriberRecord[],
  mapCells: MapCell[]
): MapCell[] {
  const conAbonados = new Set(
    records.map(r => Number(r.celda)).filter(id => Number.isFinite(id))
  );
  return mapCells.filter(c => !esCeldaInexistente(c) && conAbonados.has(c.id));
}
