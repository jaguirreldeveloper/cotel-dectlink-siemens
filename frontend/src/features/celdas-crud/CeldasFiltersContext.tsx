import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { CeldasFiltersContext, type CeldasFiltersValue, type Orden } from './celdasFilters.context';
import type { EstadoCelda, EstadoEnergia } from './estados';

/** Estado de filtros y paginación compartido entre las vistas general y técnica. */
export function CeldasFiltersProvider({ children }: { children: ReactNode }) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroCalibracion, setFiltroCalibracion] = useState<'todas' | 'calibradas' | 'sin'>('todas');
  const [filtroSubcentral, setFiltroSubcentral] = useState<'todas' | 'con' | 'sin'>('todas');
  const [filtroAbonados, setFiltroAbonados] = useState<'todos' | 'con' | 'sin'>('todos');
  const [filtroMunicipio, setFiltroMunicipio] = useState<'todas' | 'EL ALTO' | 'LA PAZ'>('todas');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | EstadoCelda>('todos');
  const [filtroEnergia, setFiltroEnergia] = useState<'todas' | EstadoEnergia>('todas');
  const [filtroRegistro, setFiltroRegistro] = useState<'todos' | 'reales' | 'referencias'>('todos');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [sort, setSort] = useState<Orden>({ key: 'id', dir: 'asc' });

  const limpiar = useCallback(() => {
    setBusqueda('');
    setFiltroCalibracion('todas');
    setFiltroSubcentral('todas');
    setFiltroAbonados('todos');
    setFiltroMunicipio('todas');
    setFiltroEstado('todos');
    setFiltroEnergia('todas');
    setFiltroRegistro('todos');
    setPage(1);
  }, []);

  const value = useMemo<CeldasFiltersValue>(() => ({
    busqueda, setBusqueda, filtroCalibracion, setFiltroCalibracion,
    filtroSubcentral, setFiltroSubcentral, filtroAbonados, setFiltroAbonados,
    filtroMunicipio, setFiltroMunicipio, filtroEstado, setFiltroEstado,
    filtroEnergia, setFiltroEnergia, filtroRegistro, setFiltroRegistro,
    page, setPage, pageSize, setPageSize, sort, setSort, limpiar,
  }), [
    busqueda, filtroCalibracion, filtroSubcentral, filtroAbonados, filtroMunicipio,
    filtroEstado, filtroEnergia, filtroRegistro, page, pageSize, sort, limpiar,
  ]);

  return <CeldasFiltersContext.Provider value={value}>{children}</CeldasFiltersContext.Provider>;
}
