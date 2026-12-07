/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AppSidebar, visibleTabIds } from '@/widgets/AppSidebar';
import { landingTab } from '@/shared/utils/roleDashboards';
import { PortalMiLineaView } from '@/features/portal/PortalMiLineaView';
import { CeldasFiltersProvider } from '@/features/celdas-crud/CeldasFiltersContext';
import { UnifiedHeader } from '@/widgets/UnifiedHeader';
import { AppFooter } from '@/widgets/AppFooter';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { downloadTextFile } from '@/shared/utils/downloadTextFile';
import { DataTable } from '@/features/subscriber-table/DataTable';
import { DataAuditView } from '@/features/data-audit/DataAuditView';
import { InstitutionalView } from '@/features/institutional/InstitutionalView';
import { DectLinkOperationsView } from '@/features/dect-operations/DectLinkOperationsView';
import { GisCoverageMapView } from '@/features/gis-coverage/GisCoverageMapView';
import { GisAnalysisView } from '@/features/gis-coverage/GisAnalysisView';
import { GisInfoView } from '@/features/gis-coverage/GisInfoView';
import { GisFiltersProvider } from '@/features/gis-coverage/GisFiltersContext';
import { RecordDetailModal } from '@/features/record-detail/RecordDetailModal';
import { CsvUploaderModal } from '@/features/csv-upload/CsvUploaderModal';
import { DatabaseExplorerView } from '@/features/database-explorer/DatabaseExplorerView';
import { GpsCalibrationView } from '@/features/gps-calibration/GpsCalibrationView';
import { GeorreferenciacionView } from '@/features/georreferenciacion';
import { WorkOrdersKanbanView } from '@/features/work-orders/WorkOrdersKanbanView';
import { RfLineOfSightView } from '@/features/rf-line-of-sight/RfLineOfSightView';
import { TechMigrationPlannerView } from '@/features/tech-migration/TechMigrationPlannerView';
import { OfficialTechnicalSheetsView } from '@/features/technical-sheets/OfficialTechnicalSheetsView';
import { SupabaseMigrationModal } from '@/features/supabase-migration/SupabaseMigrationModal';
import { GitMigrationModal } from '@/features/git-migration/GitMigrationModal';
import { QaView } from '@/features/qa/QaView';
import { UserManagementView } from '@/features/users';
import { InfraestructuraView } from '@/features/infraestructura';
import { PadronCargasView } from '@/features/padron-cargas';
import { CellUsersView } from '@/features/cell-users';
import { CellDetailView } from '@/features/cell-detail';
import { CeldasCrudView } from '@/features/celdas-crud';
import { ReportsView } from '@/features/reports';
import { ExecutiveReport } from '@/widgets/ExecutiveReport';
import { VisualCharts } from '@/widgets/VisualCharts';
import { buildSubscribersCsv, subscribersCsvFilename } from '@/entities/subscriber/exportCsv';
import { useSubscriberData } from '@/entities/subscriber/hooks/useSubscriberData';
import { useAuth, AccessView, ResetPasswordView } from '@/features/auth';
import { LandingView } from '@/features/landing/LandingView';
import { AppTabId, getTabIdFromPath, getRouteForTab } from '@/routes';
import { usePersistentState, useClearNavigationState } from '@/shared/hooks/usePersistentState';
import { Radio } from 'lucide-react';

export default function App() {
  const auth = useAuth();
  const clearNavigationState = useClearNavigationState();
  const navigate = useNavigate();
  const location = useLocation();

  // La carga del padrón y el SSE solo arrancan con sesión iniciada; en modo
  // demo se usan los datos locales sin llamar a la API.
  const data = useSubscriberData({
    enabled: auth.isAuthenticated || auth.isDemoMode,
    demo: auth.isDemoMode,
  });

  // Persistencia de estado de navegación en sessionStorage
  const [sidebarCollapsed, setSidebarCollapsed] = usePersistentState('sidebarCollapsed', false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = usePersistentState('mobileSidebarOpen', false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isGitModalOpen, setIsGitModalOpen] = useState(false);

  const [externalCeldaFilter, setExternalCeldaFilter] = usePersistentState('externalCeldaFilter', '');
  const [externalZoneFilter, setExternalZoneFilter] = usePersistentState('externalZoneFilter', '');
  const [externalYearFilter, setExternalYearFilter] = usePersistentState<number | undefined>('externalYearFilter', undefined);

  // Drill-down desde el Padrón: celda a preseleccionar en "Abonados por Celda".
  const [drilldownCelda, setDrilldownCelda] = usePersistentState<string | null>('drilldownCelda', null);

  // Obtener el tab activo de la URL
  const activeTab: AppTabId = getTabIdFromPath(location.pathname);

  // Función para navegar a un tab
  const setActiveTab = (tab: AppTabId) => {
    navigate(getRouteForTab(tab));
  };

  // Limpiar estado de navegación al cerrar sesión o cambiar de modo
  useEffect(() => {
    if (!auth.isAuthenticated && !auth.isDemoMode) {
      clearNavigationState();
    }
  }, [auth.isAuthenticated, auth.isDemoMode, clearNavigationState]);

  // Si el tab activo no es visible para el rol de la sesión (o la sesión es
  // de solo lectura), redirigir al primer módulo visible y sin 403 a ciegas.
  useEffect(() => {
    const visibles = visibleTabIds(auth.operador);
    // Cada rol entra por su propio tablero; un deep-link sin permiso cae ahí.
    if (!visibles.includes(activeTab) && visibles.length > 0) {
      setActiveTab(landingTab(auth.operador));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.operador?.role, auth.operador?.permisos, activeTab]);

  const handleFilterByZone = (zone: string) => {
    setExternalZoneFilter(zone);
    setExternalYearFilter(undefined);
    setExternalCeldaFilter('');
    setActiveTab('table');
  };

  const handleFilterByYear = (year: number) => {
    setExternalYearFilter(year);
    setExternalZoneFilter('');
    setExternalCeldaFilter('');
    setActiveTab('table');
  };

  const handleFilterByCelda = (celda: string) => {
    setExternalCeldaFilter(celda);
    setExternalZoneFilter('');
    setExternalYearFilter(undefined);
    setActiveTab('table');
  };

  const handleClearExternalFilters = () => {
    setExternalZoneFilter('');
    setExternalYearFilter(undefined);
    setExternalCeldaFilter('');
  };

  const handleExportCsv = () => {
    downloadTextFile(subscribersCsvFilename(), buildSubscribersCsv(data.records, data.isNormalizedApplied));
  };

  const handlePrint = () => {
    setActiveTab('official-sheets');
    setTimeout(() => {
      window.print();
    }, 200);
  };

  const handleLoadCsvData = (csvText: string) => {
    data.loadCsvData(csvText);
    handleClearExternalFilters();
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'gps-calibration':
        return (
          <GpsCalibrationView
            records={data.records}
            onUpdateCoordinates={data.updateCoordinates}
            onSelectRecord={data.selectRecord}
          />
        );
      case 'georreferenciacion':
        return (
          <GeorreferenciacionView
            records={data.records}
            onRecargarPadrón={data.loadSubscribersFromDb}
          />
        );
      case 'gis-analisis':
        return <GisAnalysisView records={data.records} />;
      case 'gis-info':
        return <GisInfoView records={data.records} />;
      case 'field-crews':
        return <WorkOrdersKanbanView records={data.records} />;
      case 'rf-simulation':
        return <RfLineOfSightView records={data.records} />;
      case 'tech-migration':
        return <TechMigrationPlannerView records={data.records} />;
      case 'official-sheets':
        return <OfficialTechnicalSheetsView records={data.records} />;
      case 'database':
        return <DatabaseExplorerView operador={auth.operador} onOpenSupabaseMigration={() => setIsSupabaseModalOpen(true)} />;
      case 'map':
        return (
          <GisCoverageMapView
            records={data.records}
            onSelectRecord={data.selectRecord}
            onUpdateStatus={data.updateStatus}
          />
        );
      case 'dect':
        return (
          <DectLinkOperationsView
            records={data.records}
            onUpdateStatus={data.updateStatus}
            onSelectRecord={data.selectRecord}
          />
        );
      case 'overview':
        return (
          <div className='space-y-6'>
            <ExecutiveReport
              records={data.records}
              auditIssues={data.auditIssues}
              onGoToTab={tab => setActiveTab(tab as AppTabId)}
            />
            <VisualCharts
              records={data.records}
              onFilterByZone={handleFilterByZone}
              onFilterByYear={handleFilterByYear}
              onFilterByCelda={handleFilterByCelda}
            />
          </div>
        );
      case 'table':
        return (
          <div className='space-y-4'>
            <DataTable
              records={data.records}
              onSelectRecord={data.selectRecord}
              externalZoneFilter={externalZoneFilter}
              externalYearFilter={externalYearFilter}
              externalCeldaFilter={externalCeldaFilter}
              onClearExternalFilters={handleClearExternalFilters}
              onOpenCelda={celda => {
                setDrilldownCelda(celda);
                setActiveTab('cell-users');
              }}
              onUpdateStatus={data.updateStatus}
            />
          </div>
        );
      case 'audit':
        return (
          <DataAuditView
            issues={data.auditIssues}
            records={data.records}
            onSelectRecordNro={data.selectRecordByNro}
            onApplyAllFixes={data.toggleNormalization}
            isNormalizedApplied={data.isNormalizedApplied}
          />
        );
      case 'institutional':
        return (
          <InstitutionalView
            records={data.records}
            onSelectRecord={data.selectRecord}
          />
        );
      case 'users':
        return <UserManagementView currentOperador={auth.operador} />;
      case 'infraestructura':
        return <InfraestructuraView operador={auth.operador} />;
      case 'padron-cargas':
        return <PadronCargasView currentOperador={auth.operador} />;
      case 'cell-users':
        return (
          <CellUsersView
            records={data.records}
            onSelectRecord={data.selectRecord}
            initialCelda={drilldownCelda}
          />
        );
      case 'cell-detail':
        return (
          <CellDetailView
            records={data.records}
            onSelectRecord={data.selectRecord}
          />
        );
      case 'celdas-crud':
      case 'celdas-indicadores':
      case 'celdas-registros':
      case 'celdas-general':
      case 'celdas-tecnica':
      case 'celdas-lote':
        return (
          <CeldasCrudView
            modo={
              activeTab === 'celdas-tecnica'
                ? 'tecnica'
                : activeTab === 'celdas-lote'
                  ? 'lote'
                  : activeTab === 'celdas-general'
                    ? 'general'
                    : activeTab === 'celdas-registros'
                      ? 'registros'
                      : 'indicadores'
            }
            operador={auth.operador}
            records={data.records}
            onOpenCelda={celda => {
              setDrilldownCelda(celda);
              setActiveTab('cell-users');
            }}
            onGoToTab={tab => setActiveTab(tab as AppTabId)}
          />
        );
      case 'reportes':
        return <ReportsView operador={auth.operador} records={data.records} />;
      case 'qa':
        return <QaView />;
      default:
        return null;
    }
  };

  // Portal del abonado: vista autónoma, sin shell ni permisos de operador.
  // Va antes del bloque de login: el cliente no tiene sesión de operador.
  if (new URLSearchParams(location.search).get('portal') === '1') {
    return <PortalMiLineaView />;
  }

  if (auth.isLoading) {
    return (
      <div className='min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 p-6'>
        <div className='w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4 animate-pulse'>
          <Radio className='w-6 h-6' />
        </div>
        <div className='flex items-center gap-2 text-sm font-semibold text-white mb-1'>
          <span>COTEL R.L.</span>
          <span className='text-slate-600'>·</span>
          <span className='text-indigo-400'>Siemens DECTlink</span>
        </div>
        <p className='text-xs text-slate-500'>Verificando sesión de operador...</p>
      </div>
    );
  }

  const isPublicAccess = location.pathname === '/acceso';
  const isPublicLanding = location.pathname === '/';
  const isPublicReset = location.pathname === '/restablecer-clave';
  const nextPath = new URLSearchParams(location.search).get('next');

  if (auth.isAuthenticated || auth.isDemoMode) {
    if (isPublicAccess) {
      const target = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('/acceso')
        ? nextPath
        : getRouteForTab(landingTab(auth.operador));
      return <Navigate to={target} replace />;
    }
  } else {
    if (isPublicReset) {
      return (
        <ErrorBoundary>
          <ResetPasswordView />
        </ErrorBoundary>
      );
    }
    if (isPublicAccess) {
      return (
        <ErrorBoundary>
          <AccessView onLogin={auth.login} onEnterDemo={auth.enterDemoMode} isLoading={auth.isLoading} />
        </ErrorBoundary>
      );
    }
    if (isPublicLanding) {
      return (
        <ErrorBoundary>
          <LandingView onEnterDemo={auth.enterDemoMode} />
        </ErrorBoundary>
      );
    }
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/acceso?next=${encodeURIComponent(next)}`} replace />;
  }

  const sessionWarning = auth.sessionWarning;
  const sessionWarningMinutes = sessionWarning ? Math.max(0, Math.ceil(sessionWarning.remainingMs / 60000)) : 0;

  return (
    <CeldasFiltersProvider>
    <GisFiltersProvider>
    <ErrorBoundary>
      <div className='min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] dark:bg-slate-950 dark:text-slate-100 flex flex-col font-sans print:min-h-0 print:h-auto print:bg-white print:text-slate-900'>
        {sessionWarning && !auth.isDemoMode && (
          <div className="print:hidden fixed bottom-4 right-4 z-[80] max-w-sm rounded-xl border border-amber-400/40 bg-slate-900 text-slate-100 shadow-2xl p-4">
            <p className="text-sm font-semibold text-amber-300">Tu sesión está por vencer</p>
            <p className="mt-1 text-xs text-slate-300">
              {sessionWarning.kind === 'idle'
                ? `Por inactividad, la sesión se cerrará en aprox. ${sessionWarningMinutes} min.`
                : `Por seguridad, la sesión vencerá en aprox. ${sessionWarningMinutes} min.`}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void auth.keepSessionAlive()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400"
              >
                Seguir conectado
              </button>
              <button
                type="button"
                onClick={auth.logout}
                className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs hover:bg-slate-800"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
        <div className='print:hidden'>
        <UnifiedHeader
          dataSource={data.dataSource}
          rawCount={data.rawRecords.length}
          loadAttempt={data.loadAttempt}
          maxLoadAttempts={data.maxLoadAttempts}
          backendError={data.backendError}
          onDismissError={data.dismissError}
          onReload={data.loadSubscribersFromDb}
          isNormalizedApplied={data.isNormalizedApplied}
          onToggleNormalization={data.toggleNormalization}
          dbProvider={data.dbProvider}
          onOpenUploader={() => setIsUploaderOpen(true)}
          onExportCsv={handleExportCsv}
          onPrint={handlePrint}
          onOpenDatabase={() => setActiveTab('database')}
          onOpenSupabaseMigration={() => setIsSupabaseModalOpen(true)}
          onOpenGitMigration={() => setIsGitModalOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          operador={auth.operador}
          onLogout={auth.logout}
          isDemoMode={auth.isDemoMode}
          onOpenLogin={auth.logout}
        />
        </div>

        <div className='flex flex-1 overflow-hidden print:overflow-visible print:h-auto print:block'>
          <div className='print:hidden'>
          <AppSidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            recordCount={data.records.length}
            auditIssueCount={data.auditIssues.length}
            operadorRole={auth.operador?.role ?? null}
            operador={auth.operador}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed(prev => !prev)}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
          </div>

          <main className='flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 print:overflow-visible print:h-auto print:bg-white print:flex-none'>
            <div className='max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 print:max-w-none print:px-0 print:py-0 print:mx-0'>
              {renderActiveView()}
            </div>
          </main>
        </div>

        <div className='print:hidden'>
        <AppFooter
          dataSource={data.dataSource}
          rawCount={data.rawRecords.length}
          loadAttempt={data.loadAttempt}
          maxLoadAttempts={data.maxLoadAttempts}
        />
        </div>

        <div className='print:hidden'>
        <RecordDetailModal
          record={data.selectedRecord}
          onClose={data.clearSelection}
          allRecords={data.records}
          onSelectRelatedRecord={data.selectRecord}
          onUpdateStatus={data.updateStatus}
        />

        <CsvUploaderModal
          isOpen={isUploaderOpen}
          onClose={() => setIsUploaderOpen(false)}
          onLoadData={handleLoadCsvData}
        />

        <SupabaseMigrationModal
          isOpen={isSupabaseModalOpen}
          onClose={() => setIsSupabaseModalOpen(false)}
          onConnected={data.connectDatabase}
        />

        <GitMigrationModal
          isOpen={isGitModalOpen}
          onClose={() => setIsGitModalOpen(false)}
          onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
        />
        </div>
      </div>
    </ErrorBoundary>
    </GisFiltersProvider>
    </CeldasFiltersProvider>
  );
}
