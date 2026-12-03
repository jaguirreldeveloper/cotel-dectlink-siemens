import { apiFetch } from '@/shared/utils/apiFetch';
import type { AuditLogRow } from './types';

export interface CellReportRow {
  id: number;
  codigo?: string | null;
  nombre: string;
  estado: string;
  estadoEnergia: string;
  municipio?: string | null;
  zona?: string | null;
  nombreSubcentral?: string | null;
  capacidadCanales?: number | null;
  capacidadAbonadosPrevista?: number | null;
  latitud?: number | null;
  longitud?: number | null;
  codigoDpi?: string | null;
  numeroMedidor?: string | null;
  resistenciaTierraOhm?: number | null;
  rangosNumeracion?: Array<{ desde: string; hasta: string }>;
}

export async function fetchCellsForReport(): Promise<CellReportRow[]> {
  const res = await apiFetch('/api/cells');
  if (!res.ok) throw new Error('No se pudo cargar las celdas para el reporte');
  return (await res.json()) as CellReportRow[];
}

export async function fetchAuditLogsForReport(): Promise<AuditLogRow[]> {
  const res = await apiFetch('/api/logs');
  if (!res.ok) throw new Error('No se pudo cargar la auditoría para el reporte');
  return (await res.json()) as AuditLogRow[];
}
