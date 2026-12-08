// Tipos de AppTabId - fuente única de verdad para las rutas de la aplicación
export type AppTabId =
  | 'gps-calibration'
  | 'georreferenciacion'
  | 'gis-analisis'
  | 'gis-info'
  | 'field-crews'
  | 'rf-simulation'
  | 'tech-migration'
  | 'official-sheets'
  | 'map'
  | 'dect'
  | 'database'
  | 'overview'
  | 'table'
  | 'audit'
  | 'institutional'
  | 'users'
  | 'infraestructura'
  | 'padron-cargas'
  | 'cell-users'
  | 'cell-detail'
  | 'celdas-crud'
  | 'celdas-indicadores'
  | 'celdas-registros'
  | 'celdas-general'
  | 'celdas-tecnica'
  | 'celdas-lote'
  | 'reportes'
  | 'qa';

// Mapeo de rutas a AppTabId
export const TAB_TO_ROUTE: Record<AppTabId, string> = {
  'gps-calibration': '/gps-calibration',
  'georreferenciacion': '/georreferenciacion',
  'gis-analisis': '/gis-analisis',
  'gis-info': '/gis-info',
  'field-crews': '/field-crews',
  'rf-simulation': '/rf-simulation',
  'tech-migration': '/tech-migration',
  'official-sheets': '/official-sheets',
  'map': '/map',
  'dect': '/dect',
  'database': '/database',
  'overview': '/overview',
  'table': '/',
  'audit': '/audit',
  'institutional': '/institutional',
  'users': '/users',
  'infraestructura': '/infraestructura',
  'padron-cargas': '/padron-cargas',
  'cell-users': '/cell-users',
  'cell-detail': '/cell-detail',
  'celdas-crud': '/celdas-crud',
  'celdas-indicadores': '/celdas/indicadores',
  'celdas-registros': '/celdas/registros',
  'celdas-general': '/celdas/general',
  'celdas-tecnica': '/celdas/tecnica',
  'celdas-lote': '/celdas/lote',
  'reportes': '/reportes',
  'qa': '/qa',
};

// Mapeo de rutas a AppTabId (inverso)
const ROUTE_TO_TAB: Record<string, AppTabId> = {
  '/': 'table',
  '/gps-calibration': 'gps-calibration',
  '/georreferenciacion': 'georreferenciacion',
  '/gis-analisis': 'gis-analisis',
  '/gis-info': 'gis-info',
  '/field-crews': 'field-crews',
  '/rf-simulation': 'rf-simulation',
  '/tech-migration': 'tech-migration',
  '/official-sheets': 'official-sheets',
  '/map': 'map',
  '/dect': 'dect',
  '/database': 'database',
  '/overview': 'overview',
  '/audit': 'audit',
  '/institutional': 'institutional',
  '/users': 'users',
  '/infraestructura': 'infraestructura',
  '/padron-cargas': 'padron-cargas',
  '/cell-users': 'cell-users',
  '/cell-detail': 'cell-detail',
  '/celdas-crud': 'celdas-crud',
  '/celdas/indicadores': 'celdas-indicadores',
  '/celdas/registros': 'celdas-registros',
  // Compatibilidad: el antiguo Resumen pasa a Indicadores.
  '/celdas/resumen': 'celdas-indicadores',
  '/celdas/general': 'celdas-general',
  '/celdas/tecnica': 'celdas-tecnica',
  '/celdas/lote': 'celdas-lote',
  '/reportes': 'reportes',
  '/qa': 'qa',
};

export function getRouteForTab(tabId: AppTabId): string {
  return TAB_TO_ROUTE[tabId] || '/';
}

export function getTabIdFromPath(path: string): AppTabId {
  const normalizedPath = path.replace(/\/$/, '');
  return ROUTE_TO_TAB[normalizedPath] || 'table';
}
