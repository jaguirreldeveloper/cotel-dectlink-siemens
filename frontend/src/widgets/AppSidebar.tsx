import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Crosshair,
  ClipboardList,
  Radio,
  Network,
  FileText,
  Globe,
  Database,
  Sparkles,
  Table as TableIcon,
  ShieldAlert,
  Building2,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  User,
  Users,
  Settings,
  MapPin,
  BarChart2,
  Search,
  Grid3x3,
  Focus,
  LayoutDashboard,
  List,
  SlidersHorizontal,
  Layers3,
  Info,
  X,
  Pin,
} from 'lucide-react';
import { AppTabId } from '@/routes';
import type { Operador } from '@/features/auth/types';
import { puedeVerTab } from '@/shared/utils/roleDashboards';

/** Busca una tab por id en todos los grupos. */
function findNavTab(id: string): NavTab | undefined {
  for (const g of NAV_GROUPS) {
    const t = g.tabs.find(tab => tab.id === id);
    if (t) return t;
  }
  return undefined;
}

/** Configuración de la navegación por grupos semánticos */
interface NavGroup {  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  tabs: NavTab[];
}

interface NavTab {
  id: AppTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeColor?: string;
  roles?: string[]; // Futuro: filtrar por rol
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'field-ops',
    label: 'Operaciones de Campo',
    icon: MapPin,
    color: 'text-brand-500',
    tabs: [
      { id: 'gps-calibration', label: 'Calibración GPS', icon: Crosshair, badgeColor: 'bg-brand-500', roles: ['SUPERADMIN', 'ADMIN', 'SUPERVISOR'] },
      { id: 'field-crews', label: 'Cuadrillas & Kanban', icon: ClipboardList, badgeColor: 'bg-indigo-500', roles: ['SUPERADMIN', 'ADMIN', 'SUPERVISOR', 'DESPACHADOR'] },
      { id: 'dect', label: 'Operaciones DECT', icon: Radio, badgeColor: 'bg-indigo-600' },
    ],
  },
  {
    id: 'analysis',
    label: 'Análisis y Planificación',
    icon: BarChart2,
    color: 'text-blue-500',
    tabs: [
      { id: 'rf-simulation', label: 'Simulación RF (ITU)', icon: Radio, badgeColor: 'bg-blue-500' },
      { id: 'tech-migration', label: 'Migración GPON/LTE', icon: Network, badgeColor: 'bg-purple-500' },
      { id: 'overview', label: 'Diagnóstico Ejecutivo', icon: Sparkles, badgeColor: 'bg-brand-500' },
    ],
  },
  {
    id: 'data-audit',
    label: 'Datos y Auditoría',
    icon: Search,
    color: 'text-amber-500',
    tabs: [
      { id: 'table', label: 'Padrón', icon: TableIcon, badgeColor: 'bg-blue-600' },
      { id: 'cell-users', label: 'Abonados por Celda', icon: Grid3x3, badgeColor: 'bg-teal-500' },
      { id: 'cell-detail', label: 'Detalle por Celda', icon: Focus, badgeColor: 'bg-cyan-500' },
      { id: 'audit', label: 'Auditoría', icon: ShieldAlert, badgeColor: 'bg-amber-500' },
      { id: 'institutional', label: 'Cuentas Clave', icon: Building2, badgeColor: 'bg-indigo-600' },
    ],
  },
  {
    id: 'gis',
    label: 'GIS y Mapas',
    icon: Globe,
    color: 'text-green-500',
    tabs: [
      { id: 'map', label: 'Cobertura GIS', icon: Globe, badgeColor: 'bg-green-500' },
      { id: 'georreferenciacion', label: 'Georreferenciación', icon: MapPin, badgeColor: 'bg-emerald-500', roles: ['SUPERADMIN', 'ADMIN'] },
      { id: 'gis-analisis', label: 'Panel de Análisis', icon: BarChart2, badgeColor: 'bg-indigo-500' },
      { id: 'gis-info', label: 'Info y exportación', icon: Info, badgeColor: 'bg-slate-500', roles: ['SUPERADMIN', 'ADMIN'] },
    ],
  },
  {
    id: 'celdas',
    label: 'Celdas (RFP)',
    icon: Radio,
    color: 'text-indigo-500',
    tabs: [
      { id: 'celdas-resumen', label: 'Resumen', icon: LayoutDashboard, badgeColor: 'bg-indigo-500' },
      { id: 'celdas-general', label: 'Listado general', icon: List, badgeColor: 'bg-emerald-500' },
      { id: 'celdas-tecnica', label: 'Detalle técnico', icon: SlidersHorizontal, badgeColor: 'bg-brand-500' },
      { id: 'celdas-lote', label: 'Generación por lote', icon: Layers3, badgeColor: 'bg-teal-500' },
    ],
  },
  {
    id: 'admin',
    label: 'Administración',
    icon: Settings,
    color: 'text-slate-500',
    tabs: [
      { id: 'database', label: 'Base de Datos', icon: Database, badgeColor: 'bg-brand-500', roles: ['SUPERADMIN'] },
      { id: 'official-sheets', label: 'Fichas Oficiales', icon: FileText, badgeColor: 'bg-brand-500' },
      { id: 'infraestructura', label: 'Infraestructura', icon: Building2, badgeColor: 'bg-rose-500' },
      { id: 'padron-cargas', label: 'Carga de Padrón', icon: FileText, badgeColor: 'bg-teal-500', roles: ['SUPERADMIN', 'ADMIN'] },
      { id: 'users', label: 'Usuarios & Roles', icon: Users, badgeColor: 'bg-indigo-500', roles: ['SUPERADMIN'] },
      { id: 'qa', label: 'Consultas', icon: HelpCircle, badgeColor: 'bg-slate-500', roles: ['SUPERADMIN'] },
    ],
  },
];

/** IDs de tabs visibles para un rol (misma lógica que el filtrado del sidebar). */
// eslint-disable-next-line react-refresh/only-export-components
export function visibleTabIds(operador: Operador | null | undefined): AppTabId[] {
  return NAV_GROUPS
    .flatMap(g => g.tabs)
    .filter(tab => puedeVerTab(operador, tab.id))
    .map(tab => tab.id);
}

export interface AppSidebarProps {
  activeTab: AppTabId;
  onTabChange: (tab: AppTabId) => void;
  recordCount: number;
  auditIssueCount: number;
  /** Badges dinámicos por tab; sobrescriben `table`/`audit` y `tab.badge`. */
  dynamicBadges?: Partial<Record<AppTabId, number>>;
  operadorRole?: string | null;
  /** Operador completo (rol + permisos efectivos) para filtrar por permiso. */
  operador?: Operador | null;
  className?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function AppSidebar({
  activeTab,
  onTabChange,
  recordCount,
  auditIssueCount,
  dynamicBadges,
  operadorRole,
  operador,
  className = '',
  collapsed: propCollapsed,
  onToggleCollapse,
  mobileOpen: propMobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  const [localCollapsed, setLocalCollapsed] = useState(false);
  // Grupos abiertos; persistido entre sesiones (key 'sidebar-open-groups').
  const [openGroups, setOpenGroups] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sidebar-open-groups');
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((id): id is string => typeof id === 'string' && NAV_GROUPS.some(g => g.id === id));
          return valid;
        }
      }
    } catch { /* localStorage no disponible o JSON inválido */ }
    return NAV_GROUPS.map(g => g.id);
  });
  const [localMobileOpen, setLocalMobileOpen] = useState(false);
  // Flyout en modo colapsado (desktop): grupo abierto + posición fija.
  const [flyoutGroupId, setFlyoutGroupId] = useState<string | null>(null);
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const flyoutPanelRef = useRef<HTMLDivElement | null>(null);
  const flyoutTriggerRef = useRef<HTMLElement | null>(null);
  const flyoutCloseTimerRef = useRef<number | null>(null);

  const isCollapsed = propCollapsed !== undefined ? propCollapsed : localCollapsed;
  const toggleCollapse = onToggleCollapse ?? (() => setLocalCollapsed(c => !c));
  const isMobileOpen = propMobileOpen !== undefined ? propMobileOpen : localMobileOpen;
  const closeMobile = useMemo(
    () => onCloseMobile ?? (() => setLocalMobileOpen(false)),
    [onCloseMobile]
  );

  const toggleGroup = (groupId: string) => {
    setOpenGroups(prev => prev.includes(groupId)
      ? prev.filter(g => g !== groupId)
      : [...prev, groupId]);
  };

  // ---- Accesos recientes / fijados (persistidos) ----
  const [pinnedTabs, setPinnedTabs] = useState<AppTabId[]>(() => {
    try {
      const saved = localStorage.getItem('sidebar-pinned-tabs');
      const parsed = saved ? (JSON.parse(saved) as unknown) : null;
      if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string').filter(id => !!findNavTab(id)) as AppTabId[];
    } catch { /* noop */ }
    return [];
  });
  const [recentTabs, setRecentTabs] = useState<AppTabId[]>(() => {
    try {
      const saved = localStorage.getItem('sidebar-recent-tabs');
      const parsed = saved ? (JSON.parse(saved) as unknown) : null;
      if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string').filter(id => !!findNavTab(id)).slice(0, 5) as AppTabId[];
    } catch { /* noop */ }
    return [];
  });

  useEffect(() => { try { localStorage.setItem('sidebar-pinned-tabs', JSON.stringify(pinnedTabs)); } catch { /* noop */ } }, [pinnedTabs]);
  useEffect(() => { try { localStorage.setItem('sidebar-recent-tabs', JSON.stringify(recentTabs)); } catch { /* noop */ } }, [recentTabs]);

  const togglePinned = useCallback((id: AppTabId) => {
    setPinnedTabs(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);
  }, []);

  const handleTabChange = useCallback((id: AppTabId) => {
    onTabChange(id);
    setRecentTabs(prev => [id, ...prev.filter(t => t !== id)].slice(0, 5));
  }, [onTabChange]);

  // Persistir grupos abiertos/cerrados entre sesiones.
  useEffect(() => {
    try {
      localStorage.setItem('sidebar-open-groups', JSON.stringify(openGroups));
    } catch { /* localStorage no disponible */ }
  }, [openGroups]);

  // ---- Flyout en modo colapsado (desktop) ----
  const clearFlyoutCloseTimer = useCallback(() => {
    if (flyoutCloseTimerRef.current !== null) {
      window.clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
  }, []);

  const cancelCloseFlyout = useCallback(() => clearFlyoutCloseTimer(), [clearFlyoutCloseTimer]);

  const closeFlyout = useCallback(() => {
    clearFlyoutCloseTimer();
    setFlyoutGroupId(null);
  }, [clearFlyoutCloseTimer]);

  const scheduleCloseFlyout = useCallback(() => {
    clearFlyoutCloseTimer();
    flyoutCloseTimerRef.current = window.setTimeout(() => setFlyoutGroupId(null), 140);
  }, [clearFlyoutCloseTimer]);

  const openFlyout = useCallback((groupId: string, trigger: HTMLElement) => {
    clearFlyoutCloseTimer();
    const rect = trigger.getBoundingClientRect();
    setFlyoutPos({ top: rect.top, left: rect.right + 8 });
    setFlyoutGroupId(groupId);
    flyoutTriggerRef.current = trigger;
  }, [clearFlyoutCloseTimer]);

  // Si se expande el sidebar, cerrar flyout.
  useEffect(() => {
    if (!isCollapsed) closeFlyout();
  }, [isCollapsed, closeFlyout]);

  // Escape + scroll/resize + click fuera.
  useEffect(() => {
    if (!flyoutGroupId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeFlyout();
        flyoutTriggerRef.current?.focus();
      }
    };
    const onScrollOrResize = () => closeFlyout();
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (flyoutPanelRef.current?.contains(t)) return;
      // si el click es en el trigger, su handler gestiona; igualmente cerramos.
      closeFlyout();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [flyoutGroupId, closeFlyout]);

  // Búsqueda rápida de módulos + atajo Ctrl/Cmd+K.
  const [navQuery, setNavQuery] = useState('');
  const navSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isCollapsed) {
          toggleCollapse();
          setTimeout(() => navSearchRef.current?.focus(), 0);
        } else {
          navSearchRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCollapsed, toggleCollapse]);

  // Módulos visibles según los permisos efectivos del operador (misma regla
  // que visibleTabIds y que el backend: nunca solo una lista de roles).
  const gruposVisibles = useMemo(() => NAV_GROUPS.map(group => ({
    ...group,
    tabs: group.tabs.filter(tab => puedeVerTab(operador, tab.id)),
  })).filter(group => group.tabs.length > 0), [operador]);

  // Búsqueda rápida de módulos: filtra grupos y tabs por nombre.
  const gruposFiltrados = useMemo(() => {
    const q = navQuery.trim().toLowerCase();
    if (!q) return gruposVisibles;
    return gruposVisibles
      .map(g => {
        const labelMatch = g.label.toLowerCase().includes(q);
        return { ...g, tabs: labelMatch ? g.tabs : g.tabs.filter(t => t.label.toLowerCase().includes(q)) };
      })
      .filter(g => g.tabs.length > 0 || g.label.toLowerCase().includes(q));
  }, [gruposVisibles, navQuery]);

  // Persistir estado colapsado cuando no se controla externamente
  useEffect(() => {
    if (propCollapsed === undefined) {
      const saved = localStorage.getItem('sidebar-collapsed');
      if (saved !== null) setLocalCollapsed(saved === 'true');
    }
  }, [propCollapsed]);

  useEffect(() => {
    if (propCollapsed === undefined) {
      localStorage.setItem('sidebar-collapsed', String(localCollapsed));
    }
  }, [propCollapsed, localCollapsed]);

  // Cierre con Escape en vista móvil
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, closeMobile]);

  // Resolución de badge: dinámico (`dynamicBadges`) > `table`/`audit` > `tab.badge`.
  const badgeFor = useCallback((tab: NavTab): number | undefined => {
    const dyn = dynamicBadges?.[tab.id];
    if (dyn !== undefined) return dyn;
    if (tab.id === 'table') return recordCount;
    if (tab.id === 'audit') return auditIssueCount;
    return tab.badge;
  }, [dynamicBadges, recordCount, auditIssueCount]);

  const renderTab = (tab: NavTab, isMobile: boolean, opts?: { forceLabels?: boolean }) => {
    const isActive = activeTab === tab.id;
    const count = badgeFor(tab);
    const forceLabels = opts?.forceLabels ?? false;
    const isPinned = pinnedTabs.includes(tab.id);

    return (
      <div key={tab.id} className="flex items-center gap-1 group">
        <button
          type="button"
          onClick={() => {
            handleTabChange(tab.id);
            if (isMobile) closeMobile();
            closeFlyout();
          }}
          aria-current={isActive ? 'page' : undefined}
          className={`flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-md transition-colors text-left touch-target
            ${isActive
              ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300 font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
            }
          `}
          title={isCollapsed && !isMobile ? tab.label : ''}
        >
          <tab.icon
            className={`w-4 h-4 flex-shrink-0
              ${isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'}
            `}
            aria-hidden="true"
          />
          {(!isCollapsed || isMobile || forceLabels) && (
            <span className="text-xs truncate flex-1">{tab.label}</span>
          )}
          {count !== undefined && count > 0 && (!isCollapsed || isMobile || forceLabels) && (
            <span className={`ml-auto font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
              isActive ? 'bg-brand-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}>
              {count}
            </span>
          )}
          {isActive && (!isCollapsed || forceLabels) && !isMobile && (
            <span className="w-1 h-4 bg-brand-600 dark:bg-brand-500 rounded-full ml-1" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={() => togglePinned(tab.id)}
          aria-label={isPinned ? 'Quitar fijado del módulo' : 'Fijar módulo'}
          aria-pressed={isPinned}
          title={isPinned ? 'Quitar fijado' : 'Fijar'}
          className="shrink-0 p-1.5 rounded-md text-slate-400 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current text-brand-600' : ''}`} />
        </button>
      </div>
    );
  };

  // Fijados / Recientes resueltos (respetan permisos; recientes excluyen fijados).
  const pinnedResolved = useMemo(() => pinnedTabs
    .map(id => findNavTab(id))
    .filter((t): t is NavTab => !!t && puedeVerTab(operador, t.id)), [pinnedTabs, operador]);
  const recentResolved = useMemo(() => recentTabs
    .filter(id => !pinnedTabs.includes(id))
    .map(id => findNavTab(id))
    .filter((t): t is NavTab => !!t && puedeVerTab(operador, t.id))
    .slice(0, 5), [recentTabs, pinnedTabs, operador]);
  const sectionTabIds = useMemo(() => {
    const s = new Set<string>();
    pinnedResolved.forEach(t => s.add(t.id));
    recentResolved.forEach(t => s.add(t.id));
    return s;
  }, [pinnedResolved, recentResolved]);

  // Secciones "Fijados" / "Recientes" (ocultas al buscar).
  const renderSections = (isMobile: boolean) => {
    if (navQuery.trim().length > 0) return null;
    if (pinnedResolved.length === 0 && recentResolved.length === 0) return null;

    return (
      <>
        {pinnedResolved.length > 0 && (
          <div className="space-y-1" aria-label="Fijados">
            <p className="px-2.5 py-1 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">Fijados</p>
            {pinnedResolved.map(tab => renderTab(tab, isMobile))}
          </div>
        )}
        {recentResolved.length > 0 && (
          <div className="space-y-1" aria-label="Recientes">
            <p className="px-2.5 py-1 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">Recientes</p>
            {recentResolved.map(tab => renderTab(tab, isMobile))}
          </div>
        )}
      </>
    );
  };

  const renderGroup = (group: NavGroup, isMobile: boolean) => {
    const isOpen = openGroups.includes(group.id) || navQuery.trim().length > 0;
    const hasActiveTab = group.tabs.some(t => t.id === activeTab);
    const activeCount = group.tabs.reduce((sum, t) => {
      const c = badgeFor(t);
      return sum + (c || 0);
    }, 0);

    // Modo colapsado en desktop: flyout flotante en vez de acordeón.
    const flyoutMode = isCollapsed && !isMobile;
    const isFlyoutOpen = flyoutGroupId === group.id;
    // No duplicar tabs ya mostrados en Fijados/Recientes.
    const sectionsShown = navQuery.trim().length === 0 && (isMobile || !isCollapsed);
    const groupTabs = sectionsShown ? group.tabs.filter(t => !sectionTabIds.has(t.id)) : group.tabs;

    if (flyoutMode) {
      return (
        <div
          key={group.id}
          className="relative space-y-1"
          onMouseEnter={(e) => {
            const btn = e.currentTarget.querySelector('button');
            if (btn) openFlyout(group.id, btn);
          }}
          onMouseLeave={scheduleCloseFlyout}
          onFocus={(e) => {
            const btn = e.currentTarget.querySelector('button');
            if (btn) openFlyout(group.id, btn);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) scheduleCloseFlyout();
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              if (isFlyoutOpen) closeFlyout();
              else openFlyout(group.id, e.currentTarget);
            }}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 min-h-[44px] rounded-md transition-colors touch-target
              font-medium text-[11px] uppercase tracking-wider justify-center
              ${hasActiveTab
                ? 'text-brand-700 dark:text-brand-300 bg-brand-50/50 dark:bg-brand-950/20'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }
            `}
            title={group.label}
            aria-haspopup="menu"
            aria-expanded={isFlyoutOpen}
          >
            <group.icon className={`w-3.5 h-3.5 flex-shrink-0
              ${hasActiveTab ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400 dark:text-slate-500'}
            `} />
          </button>
        </div>
      );
    }

    return (
      <div key={group.id} className="space-y-1">
        <button
          type="button"
          onClick={() => toggleGroup(group.id)}
          className={`w-full flex items-center gap-2 px-2.5 py-1.5 min-h-[44px] rounded-md transition-colors touch-target
            font-medium text-[11px] uppercase tracking-wider
            ${hasActiveTab
              ? 'text-brand-700 dark:text-brand-300 bg-brand-50/50 dark:bg-brand-950/20'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }
          `}
          title={isCollapsed && !isMobile ? group.label : ''}
        >
          <group.icon className={`w-3.5 h-3.5 flex-shrink-0
            ${hasActiveTab ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400 dark:text-slate-500'}
          `} />
          {(!isCollapsed || isMobile) && (
            <>
              <span className="flex-1 text-left truncate">{group.label}</span>
              {activeCount > 0 && (
                <span className="ml-auto font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {activeCount}
                </span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''} text-slate-400`} />
            </>
          )}
        </button>
        {(!isCollapsed || isMobile) && isOpen && (
          <div className="ml-2 pl-2 space-y-0.5 border-l border-slate-200 dark:border-slate-800">
            {groupTabs.map(tab => renderTab(tab, isMobile))}
          </div>
        )}
      </div>
    );
  };

  // Bloquear scroll del body cuando el drawer esté abierto en móvil
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  return (
    <>
      {/* Mobile Drawer (con accesibilidad aria-modal y tecla Escape) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          {/* Backdrop - cierra el drawer al hacer click */}
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
            onClick={closeMobile}
            aria-hidden="true"
          />
          
          {/* Drawer lateral */}
          <aside className="fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-xl flex flex-col animate-in slide-in-from-left duration-200">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white">COTEL DECTlink</span>
                <p className="text-[11px] text-slate-500">Módulos de Planta Externa</p>
              </div>
              <button
                onClick={closeMobile}
                className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Cerrar menú"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-3" aria-label="Navegación principal">
              <div className="px-2.5 pb-2 relative">
                <Search className="w-3.5 h-3.5 absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  ref={navSearchRef}
                  type="text"
                  value={navQuery}
                  onChange={e => setNavQuery(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Escape') { setNavQuery(''); (e.target as HTMLInputElement).blur(); } }}
                  placeholder="Buscar módulo... (Ctrl+K)"
                  aria-label="Buscar módulo"
                  className="w-full pl-8 pr-7 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-brand-500"
                />
                {navQuery && (
                  <button type="button" onClick={() => setNavQuery('')} aria-label="Limpiar búsqueda" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {renderSections(true)}
              {gruposFiltrados.map(group => renderGroup(group, true))}
            </nav>
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        className={`${isCollapsed ? 'w-16' : 'w-64'} hidden lg:flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-200 ease-in-out shrink-0 ${className}`}
        aria-label="Navegación principal"
      >
        <div className="flex h-12 items-center justify-between px-3 border-b border-slate-200 dark:border-slate-800">
          {!isCollapsed && (
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Módulos
            </span>
          )}
          <button
            onClick={toggleCollapse}
            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition text-slate-500 ml-auto"
            aria-label={isCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-2.5" aria-label="Módulos de la consola">
          {!isCollapsed && (
            <div className="px-2.5 pb-2 relative">
              <Search className="w-3.5 h-3.5 absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                ref={navSearchRef}
                type="text"
                value={navQuery}
                onChange={e => setNavQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') { setNavQuery(''); (e.target as HTMLInputElement).blur(); } }}
                placeholder="Buscar módulo... (Ctrl+K)"
                aria-label="Buscar módulo"
                className="w-full pl-8 pr-7 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-brand-500"
              />
              {navQuery && (
                <button type="button" onClick={() => setNavQuery('')} aria-label="Limpiar búsqueda" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          {!isCollapsed && renderSections(false)}
          {gruposFiltrados.map(group => renderGroup(group, false))}
        </nav>

        {/* Footer Sidebar */}
        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800">
          {!isCollapsed ? (
            <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-xs text-slate-600 dark:text-slate-400">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900 dark:text-slate-200 truncate">{operadorRole || 'Operador'}</p>
                <p className="text-[10px] text-slate-500 truncate">Siemens DECTlink</p>
              </div>
            </div>
          ) : (
            <div className="flex justify-center py-1 text-slate-400" title={operadorRole || 'Operador'}>
              <User className="w-4 h-4" />
            </div>
          )}
        </div>
      </aside>

      {/* Flyout flotante en modo colapsado (desktop) */}
      {(() => {
        if (!isCollapsed) return null;
        const flyoutGroup = flyoutGroupId
          ? gruposVisibles.find(g => g.id === flyoutGroupId) ?? null
          : null;
        if (!flyoutGroup) return null;
        return (
          <div
            ref={flyoutPanelRef}
            role="menu"
            aria-label={flyoutGroup.label}
            className="fixed z-50 w-56 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg p-2"
            style={{
              top: flyoutPos.top,
              left: flyoutPos.left,
              maxHeight: `calc(100vh - ${flyoutPos.top}px - 8px)`,
              overflowY: 'auto',
            }}
            onMouseEnter={cancelCloseFlyout}
            onMouseLeave={scheduleCloseFlyout}
          >
            <p className="px-2 py-1.5 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
              {flyoutGroup.label}
            </p>
            <div className="space-y-0.5">
              {flyoutGroup.tabs.map(tab => renderTab(tab, false, { forceLabels: true }))}
            </div>
          </div>
        );
      })()}
    </>
  );
}

// Hook para usar en vistas que necesiten el estado del sidebar
// eslint-disable-next-line react-refresh/only-export-components
export function useSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  return { collapsed, setCollapsed };
}