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

export interface ServidumbreReportRow {
  id: number;
  id_celda: number;
  celda_codigo?: string | null;
  celda_nombre?: string | null;
  propietario_nombre: string;
  estado: string;
  modalidad_pago: string;
  monto?: number | null;
  moneda?: string | null;
  tipo_cambio_referencial?: number | null;
  monto_bob_referencial?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  dias_para_vencer?: number | null;
  pagos_pendientes_count?: number;
  pagos_atrasados_count?: number;
}

export async function fetchServidumbresForReport(): Promise<ServidumbreReportRow[]> {
  const res = await apiFetch('/api/servidumbres');
  if (!res.ok) throw new Error('No se pudo cargar servidumbres para el reporte');
  const data = (await res.json()) as { contratos?: ServidumbreReportRow[] };
  return data.contratos ?? [];
}

