export type ReportType = 'celdas' | 'abonados' | 'auditoria' | 'servidumbres';

export interface ReportCatalogItem {
  id: ReportType;
  label: string;
  description: string;
  permission: string;
}

export interface AuditLogRow {
  id: number;
  abonadoNro: number;
  estadoAnterior: string | null;
  nuevoEstado: string | null;
  detalle: string | null;
  tecnico: string | null;
  timestamp: string;
}
