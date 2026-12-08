import { createContext } from 'react';
import type { EstadoCelda, EstadoEnergia } from './estados';

export type Orden = { key: 'id' | 'nombre' | 'subcentral' | 'capacidad' | 'ocupacion' | 'abonados'; dir: 'asc' | 'desc' };

export interface CeldasFiltersValue {
  busqueda: string;
  setBusqueda: (v: string) => void;
  filtroCalibracion: 'todas' | 'calibradas' | 'sin';
  setFiltroCalibracion: (v: 'todas' | 'calibradas' | 'sin') => void;
  filtroSubcentral: 'todas' | 'con' | 'sin';
  setFiltroSubcentral: (v: 'todas' | 'con' | 'sin') => void;
  filtroAbonados: 'todos' | 'con' | 'sin';
  setFiltroAbonados: (v: 'todos' | 'con' | 'sin') => void;
  filtroMunicipio: 'todas' | 'EL ALTO' | 'LA PAZ';
  setFiltroMunicipio: (v: 'todas' | 'EL ALTO' | 'LA PAZ') => void;
  filtroEstado: 'todos' | EstadoCelda;
  setFiltroEstado: (v: 'todos' | EstadoCelda) => void;
  filtroEnergia: 'todas' | EstadoEnergia;
  setFiltroEnergia: (v: 'todas' | EstadoEnergia) => void;
  filtroRegistro: 'todos' | 'reales' | 'referencias';
  setFiltroRegistro: (v: 'todos' | 'reales' | 'referencias') => void;
  page: number;
  setPage: (v: number) => void;
  pageSize: number;
  setPageSize: (v: number) => void;
  sort: Orden;
  setSort: (v: Orden | ((prev: Orden) => Orden)) => void;
  limpiar: () => void;
}

export const CeldasFiltersContext = createContext<CeldasFiltersValue | null>(null);
