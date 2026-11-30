import React, { createContext, useContext, useMemo, useState } from 'react';

export type PrecisionFilter = 'todos' | 'reales' | 'estimados' | 'fuera';
export type BaseLayerId = 'osm' | 'satellite' | 'topo';
export type LinkMode = 'all' | 'selected' | 'none';

export interface GisFilters {
  search: string;
  setSearch: (valor: string) => void;
  estado: string;
  setEstado: (valor: string) => void;
  celda: string;
  setCelda: (valor: string) => void;
  precision: PrecisionFilter;
  setPrecision: (valor: PrecisionFilter) => void;
  sobrecapacidad: boolean;
  setSobrecapacidad: (valor: boolean) => void;
  mapaBase: BaseLayerId;
  setMapaBase: (valor: BaseLayerId) => void;
  densidad: boolean;
  setDensidad: (valor: boolean) => void;
  radios: boolean;
  setRadios: (valor: boolean) => void;
  nombres: boolean;
  setNombres: (valor: boolean) => void;
  enlaces: LinkMode;
  setEnlaces: (valor: LinkMode) => void;
  capasCeldas: boolean;
  setCapasCeldas: (valor: boolean) => void;
  capasAbonados: boolean;
  setCapasAbonados: (valor: boolean) => void;
  capasEnlaces: boolean;
  setCapasEnlaces: (valor: boolean) => void;
  etiquetasDistancia: boolean;
  setEtiquetasDistancia: (valor: boolean) => void;
  resaltarSobrecapacidad: boolean;
  setResaltarSobrecapacidad: (valor: boolean) => void;
}

const GisFiltersContext = createContext<GisFilters | null>(null);

export function GisFiltersProvider({ children }: { children: React.ReactNode }) {
  const [search, setSearch] = useState('');
  const [estado, setEstado] = useState('');
  const [celda, setCelda] = useState('');
  const [precision, setPrecision] = useState<PrecisionFilter>('todos');
  const [sobrecapacidad, setSobrecapacidad] = useState(false);
  const [mapaBase, setMapaBase] = useState<BaseLayerId>('osm');
  const [densidad, setDensidad] = useState(false);
  const [radios, setRadios] = useState(true);
  const [nombres, setNombres] = useState(true);
  const [enlaces, setEnlaces] = useState<LinkMode>('selected');
  const [capasCeldas, setCapasCeldas] = useState(true);
  const [capasAbonados, setCapasAbonados] = useState(true);
  const [capasEnlaces, setCapasEnlaces] = useState(true);
  const [etiquetasDistancia, setEtiquetasDistancia] = useState(false);
  const [resaltarSobrecapacidad, setResaltarSobrecapacidad] = useState(false);

  const valor = useMemo<GisFilters>(() => ({
    search, setSearch, estado, setEstado, celda, setCelda,
    precision, setPrecision, sobrecapacidad, setSobrecapacidad,
    mapaBase, setMapaBase, densidad, setDensidad, radios, setRadios,
    nombres, setNombres, enlaces, setEnlaces,
    capasCeldas, setCapasCeldas, capasAbonados, setCapasAbonados,
    capasEnlaces, setCapasEnlaces, etiquetasDistancia, setEtiquetasDistancia,
    resaltarSobrecapacidad, setResaltarSobrecapacidad,
  }), [search, estado, celda, precision, sobrecapacidad, mapaBase, densidad, radios,
    nombres, enlaces, capasCeldas, capasAbonados, capasEnlaces, etiquetasDistancia,
    resaltarSobrecapacidad]);

  return <GisFiltersContext.Provider value={valor}>{children}</GisFiltersContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGisFilters(): GisFilters {
  const contexto = useContext(GisFiltersContext);
  if (!contexto) {
    throw new Error('useGisFilters debe usarse dentro de GisFiltersProvider');
  }
  return contexto;
}
