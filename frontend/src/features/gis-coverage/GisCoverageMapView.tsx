import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { filterRecords } from '@/shared/utils/recordFilters';
import L from 'leaflet';
import {
  Crosshair,
  Link2,
  X,
  Users,
  MapPin,
  AlertTriangle,
  Maximize2,
  Ruler,
  Layers,
  Gauge,
  Expand,
  Radio,
  LocateFixed,
  Focus,
  Navigation,
  Search,
} from 'lucide-react';
import { EnrichedSubscriberRecord, OperationalStatus } from '@/entities/subscriber/types';
import { calculateDistanceKm } from '@/entities/subscriber/analysis';
import { useGisFilters, type BaseLayerId } from './GisFiltersContext';
import { Select } from '@/shared/ui/Select';
import { escapeXmlText } from '@/shared/utils/xml';
import { MapCell, resolveCellName, useCells } from '@/entities/cell/useCells';
import { celdasVisiblesConAbonados } from './gisVisibility';
import {
  buildCellLinks,
  hasCellCoords,
  hasMapCoords,
  subscribersOfCell,
} from './links';

interface GisCoverageMapViewProps {
  records: EnrichedSubscriberRecord[];
  onSelectRecord: (record: EnrichedSubscriberRecord) => void;
  onUpdateStatus?: (
    nro: number,
    newStatus: OperationalStatus,
    details?: { fallaDescripcion?: string; deudaMeses?: number; tiempoDepositoMeses?: number }
  ) => void;
}

const BASE_LAYERS: Record<BaseLayerId, { url: string; attribution: string; maxZoom: number }> = {
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors | Red Siemens DECTlink COTEL',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri | Red Siemens DECTlink COTEL',
    maxZoom: 19,
  },
  topo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap (CC-BY-SA) | Red Siemens DECTlink COTEL',
    maxZoom: 17,
  },
};

const BASE_LAYER_LABELS: Record<BaseLayerId, string> = {
  osm: 'OpenStreetMap',
  satellite: 'Satélite (Esri)',
  topo: 'Topográfico',
};

const STATUS_COLORS: Record<string, string> = {
  'C/SERV.': '#10b981',
  'EN DEPOSITO': '#3b82f6',
  'CORTE X MORA': '#f59e0b',
  'FALLA TECNICA': '#f43f5e',
  'S/SERV.': '#94a3b8',
};

const STATUS_LABELS: Record<string, string> = {
  'C/SERV.': 'Con servicio',
  'EN DEPOSITO': 'En depósito',
  'CORTE X MORA': 'Corte x mora',
  'FALLA TECNICA': 'Falla técnica',
  'S/SERV.': 'Sin servicio',
};

const STATUS_ORDER: OperationalStatus[] = ['C/SERV.', 'EN DEPOSITO', 'CORTE X MORA', 'FALLA TECNICA', 'S/SERV.'];

const COORD_SOURCE_LABEL: Record<MapCell['coordSource'], string> = {
  db: 'Coordenada de BD',
  reference: 'Referencia (sin calibrar)',
  none: 'Sin coordenadas',
};

function statusColor(status: string): string {
  return STATUS_COLORS[status] ?? '#64748b';
}

function escapeHtml(value: unknown): string {
  return escapeXmlText(value);
}

function cellPopupHtml(cell: MapCell, subscriberCount: number): string {
  return `
    <div style="font-family: sans-serif; font-size: 12px; line-height: 1.4; min-width: 220px;">
      <strong style="color: #4f46e5; font-size: 13px;">${escapeHtml(cell.displayName)} (RFP ${cell.id})</strong><br/>
      <strong>Equipamiento:</strong> ${escapeHtml(cell.rfpModelo ?? 'Siemens RFP')}<br/>
      <strong>Frecuencia:</strong> ${escapeHtml(cell.freqBand)}<br/>
      <strong>Capacidad:</strong> ${cell.capacidad} canales RF<br/>
      <strong>Radio de cobertura:</strong> ${cell.radioCoberturaKm} km<br/>
      <strong>Abonados:</strong> ${subscriberCount}<br/>
      <strong>Coordenadas:</strong> ${cell.lat?.toFixed(4)}, ${cell.lng?.toFixed(4)}<br/>
      <em style="color: ${cell.coordSource === 'db' ? '#059669' : '#d97706'};">
        ${COORD_SOURCE_LABEL[cell.coordSource]}
      </em>
    </div>
  `;
}

function subscriberPopupHtml(sub: EnrichedSubscriberRecord, cellName: string): string {
  return `
    <div style="font-family: sans-serif; font-size: 12px; line-height: 1.4; min-width: 210px;">
      <div style="font-weight: 700; color: #0f172a; font-size: 13px; margin-bottom: 2px;">
        ${escapeHtml(sub.nombre)}
      </div>
      <div style="color: #64748b; font-size: 11px; margin-bottom: 6px;">
        Línea: <strong style="color: #0f172a;">${escapeHtml(sub.numero)}</strong> · CTO ${escapeHtml(sub.cto)}
      </div>
      <strong>Dirección:</strong> ${escapeHtml(sub.direccion)}<br/>
      <strong>Zona:</strong> ${escapeHtml(sub.normalizedZona)}<br/>
      <strong>Estado:</strong> <span style="font-weight: 700; color: ${statusColor(sub.estadoOperativo)};">${escapeHtml(sub.estadoOperativo)}</span><br/>
      <strong>Estación:</strong> ${escapeHtml(cellName)} (RFP ${escapeHtml(sub.celda)})<br/>
      <strong>Distancia a torre:</strong> ${sub.distanciaKm} km<br/>
      <strong>Azimut:</strong> ${sub.azimutGrados}°<br/>
      <strong>Equipo FAU:</strong> ${escapeHtml(sub.fauModel ?? '—')}<br/>
      <strong>GPS:</strong> ${sub.lat.toFixed(5)}, ${sub.lng.toFixed(5)}
    </div>
  `;
}

export const GisCoverageMapView: React.FC<GisCoverageMapViewProps> = ({
  records,
  onSelectRecord,
}) => {
  const { mapCells, byId: cellsById, isLoading: cellsLoading } = useCells();
  const filtros = useGisFilters();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const cellsLayerRef = useRef<L.LayerGroup | null>(null);
  const linksLayerRef = useRef<L.LayerGroup | null>(null);
  const rendererRef = useRef<L.Canvas | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const measureLayerRef = useRef<L.LayerGroup | null>(null);
  const densityLayerRef = useRef<L.LayerGroup | null>(null);
  const measureModeRef = useRef(false);
  const saveTimeoutRef = useRef<number | null>(null);

  const {
    search: searchQuery,
    estado: filterStatus,
    celda: filterCelda,
    precision: filterPrecision,
    sobrecapacidad: filterSobrecapacidad,
    mapaBase: baseLayer, densidad: densityMode,
    radios: showCellRadii, nombres: showCellNames, enlaces: linkMode,
    capasCeldas, capasAbonados, capasEnlaces,
    etiquetasDistancia, resaltarSobrecapacidad,
  } = filtros;
  const [selectedCellId, setSelectedCellId] = useState<number | null>(null);
  const [selectedSubNro, setSelectedSubNro] = useState<number | null>(null);
  const [zoom, setZoom] = useState(12);
  const [panelPlegado, setPanelPlegado] = useState(true);
  const [leyendaVisible, setLeyendaVisible] = useState(false);
  const [panelCapasVisible, setPanelCapasVisible] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<L.LatLngTuple[]>([]);
  const [autoFit, setAutoFit] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    measureModeRef.current = measureMode;
  }, [measureMode]);

  // El panel lateral solo aparece cuando hay una selección (drawer contextual).
  useEffect(() => {
    setPanelPlegado(selectedCellId === null && selectedSubNro === null);
  }, [selectedCellId, selectedSubNro]);

  const guardarVista = useCallback(() => {
    const inst = mapInstanceRef.current;
    if (!inst) return;
    const q = new URLSearchParams();
    q.set('lat', inst.getCenter().lat.toFixed(6));
    q.set('lng', inst.getCenter().lng.toFixed(6));
    q.set('z', String(inst.getZoom()));
    q.set('base', filtros.mapaBase);
    window.history.replaceState({}, '', `/map?${q}`);
    try {
      window.localStorage.setItem(
        'gis-last-view',
        JSON.stringify({ lat: inst.getCenter().lat, lng: inst.getCenter().lng, z: inst.getZoom(), base: filtros.mapaBase })
      );
    } catch { /* almacenamiento no disponible */ }
  }, [filtros.mapaBase]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const config = BASE_LAYERS[baseLayer];
    tileLayerRef.current?.remove();
    tileLayerRef.current = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: config.maxZoom,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
    guardarVista();
  }, [baseLayer, guardarVista]);

  // Restaurar vista desde la URL (o última vista guardada) al montar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let lat = Number(params.get('lat'));
    let lng = Number(params.get('lng'));
    let z = Number(params.get('z'));
    let baseParam = params.get('base');
    const desdeUrl = Number.isFinite(lat) && Number.isFinite(lng);
    if (!desdeUrl) {
      try {
        const guardado = JSON.parse(window.localStorage.getItem('gis-last-view') || 'null') as
          | { lat?: number; lng?: number; z?: number; base?: string }
          | null;
        if (guardado && Number.isFinite(guardado.lat) && Number.isFinite(guardado.lng)) {
          const latGuardado = Number(guardado.lat);
          const lngGuardado = Number(guardado.lng);
          lat = latGuardado;
          lng = lngGuardado;
          z = Number.isFinite(guardado.z) ? Number(guardado.z) : 12;
          baseParam = baseParam ?? guardado.base ?? null;
        }
      } catch { /* localStorage no disponible */ }
    }
    const inst = mapInstanceRef.current;
    if (inst) {
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        inst.flyTo([lat, lng], Number.isFinite(z) ? z : 12, { duration: 0.8 });
      }
      const baseFinal: BaseLayerId = baseParam && ['osm', 'satellite', 'topo'].includes(baseParam) ? (baseParam as BaseLayerId) : filtros.mapaBase;
      const configFinal = BASE_LAYERS[baseFinal];
      tileLayerRef.current?.remove();
      tileLayerRef.current = L.tileLayer(configFinal.url, { attribution: configFinal.attribution, maxZoom: configFinal.maxZoom }).addTo(inst);
      tileLayerRef.current.bringToBack();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only: initialize map from URL/localStorage once
  }, []);

  // Guardar vista (debounce) en URL y memoria local al mover/zoomar.
  useEffect(() => {
    const inst = mapInstanceRef.current;
    if (!inst) return;
    const onMoveEnd = () => {
      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = window.setTimeout(() => guardarVista(), 300);
    };
    inst.on('moveend', onMoveEnd);
    return () => {
      inst.off('moveend', onMoveEnd);
      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    };
  }, [filtros.mapaBase, guardarVista]);

  // Celdas visibles: solo con usuarios asignados en el padrón y sin marcar como inexistentes.
  const mapCellsMapa = useMemo(
    () => celdasVisiblesConAbonados(records, mapCells),
    [records, mapCells]
  );

  // Filtered subscribers for map display
  const mapSubscribers = useMemo(() => {
    return filterRecords(records, searchQuery).filter(r => {
      if (filterStatus && r.estadoOperativo !== filterStatus) return false;
      if (filterCelda && r.celda !== filterCelda) return false;
      if (filterPrecision === 'reales' && !r.coordsReales) return false;
      if (filterPrecision === 'estimados' && r.coordsReales) return false;
      if (filterPrecision === 'fuera') {
        const celda = cellsById.get(Number(r.celda));
        if (!celda || (r.distanciaKm || 0) <= celda.radioCoberturaKm) return false;
      }
      if (filterSobrecapacidad) {
        const celda = mapCells.find(c => c.id === Number(r.celda));
        const total = records.filter(x => Number(x.celda) === Number(r.celda)).length;
        if (!celda?.capacidadAbonadosPrevista || total <= celda.capacidadAbonadosPrevista) return false;
      }
      if (!mapCellsMapa.some(c => c.id === Number(r.celda))) return false;
      return true;
    });
  }, [records, searchQuery, filterStatus, filterCelda, filterPrecision, cellsById, filterSobrecapacidad, mapCells, mapCellsMapa]);

  const resultadosBusqueda = useMemo(() => {
    const termino = filtros.search.trim().toLowerCase();
    if (termino.length < 2) return [] as EnrichedSubscriberRecord[];
    const texto = (sub: EnrichedSubscriberRecord) => `${sub.numero} ${sub.nombre} ${sub.direccion} ${sub.normalizedZona}`.toLowerCase();
    return mapSubscribers.filter(sub => texto(sub).includes(termino)).slice(0, 8);
  }, [filtros.search, mapSubscribers]);

  interface CellStat {
    id: number;
    nombre: string;
    abonados: number;
    capacidad: number | null;
    ocupacion: number | null;
    distanciaMedia: number;
    lat: number;
    lng: number;
  }

  const cellStats = useMemo<CellStat[]>(() => {
    const agrupado = new Map<number, { total: number; distancia: number }>();
    records.forEach(r => {
      const id = Number(r.celda);
      const actual = agrupado.get(id) ?? { total: 0, distancia: 0 };
      actual.total += 1;
      actual.distancia += r.distanciaKm || 0;
      agrupado.set(id, actual);
    });

    return mapCellsMapa
      .filter(c => c.lat !== null && c.lng !== null)
      .map(c => {
        const dato = agrupado.get(c.id) ?? { total: 0, distancia: 0 };
        return {
          id: c.id,
          nombre: c.displayName,
          abonados: dato.total,
          capacidad: c.capacidadAbonadosPrevista,
          ocupacion: c.capacidadAbonadosPrevista && c.capacidadAbonadosPrevista > 0
            ? Number((dato.total / c.capacidadAbonadosPrevista).toFixed(2))
            : null,
          distanciaMedia: dato.total ? Number((dato.distancia / dato.total).toFixed(2)) : 0,
          lat: c.lat as number,
          lng: c.lng as number,
        };
      })
      .sort((a, b) => (b.ocupacion ?? -1) - (a.ocupacion ?? -1));
  }, [records, mapCellsMapa]);

  const celdasSobrecapacidad = useMemo(
    () => cellStats.filter(c => c.ocupacion !== null && c.ocupacion > 1),
    [cellStats]
  );

  const selectedSub = useMemo(
    () => (selectedSubNro === null ? null : records.find(r => r.nro === selectedSubNro) ?? null),
    [records, selectedSubNro]
  );

  const selectedCell = selectedCellId === null ? null : cellsById.get(selectedCellId) ?? null;

  const selectedCellSubscribers = useMemo(
    () => subscribersOfCell(mapSubscribers, selectedCellId),
    [mapSubscribers, selectedCellId]
  );

  const selectedCellStats = useMemo(() => {
    const counts: Record<string, number> = {};
    const zonas = new Set<string>();
    let sum = 0;
    let max = 0;

    selectedCellSubscribers.forEach(sub => {
      counts[sub.estadoOperativo] = (counts[sub.estadoOperativo] || 0) + 1;
      sum += sub.distanciaKm || 0;
      max = Math.max(max, sub.distanciaKm || 0);
      zonas.add(sub.normalizedZona);
    });

    return {
      counts,
      zonas: Array.from(zonas).sort(),
      avg: selectedCellSubscribers.length ? sum / selectedCellSubscribers.length : 0,
      max,
    };
  }, [selectedCellSubscribers]);

  // Telemetry stats
  const avgDistance = useMemo(() => {
    if (records.length === 0) return 0;
    const totalDist = records.reduce((acc, r) => acc + (r.distanciaKm || 0), 0);
    return Number((totalDist / records.length).toFixed(2));
  }, [records]);

  const maxDistanceRecord = useMemo(() => {
    if (records.length === 0) return null;
    return [...records].sort((a, b) => (b.distanciaKm || 0) - (a.distanciaKm || 0))[0];
  }, [records]);

  const visibleLinkCount = useMemo(() => {
    if (linkMode === 'none') return 0;
    const drawableSubs = mapSubscribers.filter(hasMapCoords).length;
    if (selectedSub) {
      return linkMode === 'all' ? drawableSubs : 1;
    }
    if (selectedCell) {
      const cellSubs = selectedCellSubscribers.filter(hasMapCoords).length;
      return linkMode === 'all' ? drawableSubs : cellSubs;
    }
    return linkMode === 'all' ? drawableSubs : 0;
  }, [linkMode, mapSubscribers, selectedCell, selectedCellSubscribers, selectedSub]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Center on Tilata / Viacha corridor (-16.574, -68.232)
    const map = L.map(mapContainerRef.current, {
      center: [-16.565, -68.230],
      zoom: 12,
      minZoom: 10,
      maxZoom: 18,
    });

    const configInicial = BASE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(configInicial.url, {
      attribution: configInicial.attribution,
      maxZoom: configInicial.maxZoom,
    }).addTo(map);

    rendererRef.current = L.canvas({ padding: 0.5 });
    cellsLayerRef.current = L.layerGroup().addTo(map);
    linksLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    measureLayerRef.current = L.layerGroup().addTo(map);
    densityLayerRef.current = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    setZoom(map.getZoom());
    map.addControl(L.control.scale({ imperial: false, position: 'bottomleft' }));

    const onZoomEnd = () => setZoom(map.getZoom());
    const onMapClick = (event: L.LeafletMouseEvent) => {
      if (measureModeRef.current) {
        setMeasurePoints(prev => [...prev, [event.latlng.lat, event.latlng.lng]]);
        return;
      }
      setSelectedCellId(null);
      setSelectedSubNro(null);
    };
    map.on('zoomend', onZoomEnd);
    map.on('click', onMapClick);

    return () => {
      map.off('zoomend', onZoomEnd);
      map.off('click', onMapClick);
      map.remove();
      mapInstanceRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  // Auto-encuadrar al filtrar cuando está activo.
  useEffect(() => {
    if (!autoFit) return;
    const inst = mapInstanceRef.current;
    if (!inst) return;
    const puntos: L.LatLngExpression[] = [];
    mapSubscribers.forEach(sub => {
      if (hasMapCoords(sub)) puntos.push([sub.lat, sub.lng]);
    });
    if (puntos.length === 0) return;
    const bounds = L.latLngBounds(puntos);
    inst.fitBounds(bounds, { padding: [48, 48] });
  }, [autoFit, mapSubscribers, mapCellsMapa]);

  // Atajos de teclado para la navegación del mapa.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const objetivo = event.target as HTMLElement | null;
      if (objetivo && (objetivo.tagName === 'INPUT' || objetivo.tagName === 'TEXTAREA' || objetivo.tagName === 'SELECT')) {
        return;
      }
      const inst = mapInstanceRef.current;
      if (!inst) return;
      switch (event.key) {
        case '+':
        case '=':
          inst.zoomIn();
          break;
        case '-':
        case '_':
          inst.zoomOut();
          break;
        case 'ArrowUp':
          inst.panBy([0, 60]);
          break;
        case 'ArrowDown':
          inst.panBy([0, -60]);
          break;
        case 'ArrowLeft':
          inst.panBy([-60, 0]);
          break;
        case 'ArrowRight':
          inst.panBy([60, 0]);
          break;
        case 'Escape':
          setSelectedCellId(null);
          setSelectedSubNro(null);
          break;
        case 'f':
        case 'F': {
          const puntos: L.LatLngExpression[] = [];
          mapSubscribers.forEach(sub => {
            if (hasMapCoords(sub)) puntos.push([sub.lat, sub.lng]);
          });
          if (puntos.length > 0) {
            inst.fitBounds(L.latLngBounds(puntos), { padding: [48, 48] });
          }
          break;
        }
        case 'm':
        case 'M': {
          const nuevo = !measureModeRef.current;
          setMeasureMode(nuevo);
          measureModeRef.current = nuevo;
          if (!nuevo) setMeasurePoints([]);
          break;
        }
        case 'l':
        case 'L':
          setLeyendaVisible(v => !v);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mapSubscribers]);

  // Render Base Station towers, labels and coverage circles
  useEffect(() => {
    const layer = cellsLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (!capasCeldas) return;
    const showLabels = showCellNames && zoom >= 12;

    mapCellsMapa.forEach(cell => {
      if (!hasCellCoords(cell)) return;

      const isSelected = selectedCellId === cell.id;
      const subscriberCount = subscribersOfCell(records, cell.id).length;
      const towerIcon = L.divIcon({
        className: 'cotel-cell-marker',
        html: `
          <div class="cell-marker${isSelected ? ' is-selected' : ''}${cell.coordSource === 'reference' ? ' is-reference' : ''}"
               role="button" tabindex="0"
               aria-label="${escapeHtml(cell.displayName)} RFP ${cell.id}">
            <span class="cell-marker-icon" aria-hidden="true">📡</span>
            <span class="cell-marker-text">
              ${showLabels ? `<span class="cell-marker-label">${escapeHtml(cell.displayName)}</span>` : ''}
              <span class="cell-marker-rfp">RFP ${cell.id}${cell.coordSource === 'reference' ? ' · ref.' : ''}</span>
            </span>
          </div>
        `,
        iconSize: [220, 48],
        iconAnchor: [110, 24],
      });

      const stationMarker = L.marker([cell.lat, cell.lng], {
        icon: towerIcon,
        title: `${cell.displayName} (RFP ${cell.id})`,
        keyboard: true,
        riseOnHover: true,
      });

      stationMarker.on('click', event => {
        L.DomEvent.stopPropagation(event.originalEvent);
        setSelectedSubNro(null);
        setSelectedCellId(cell.id);
      });
      stationMarker.bindPopup(cellPopupHtml(cell, subscriberCount));

      layer.addLayer(stationMarker);

      if (showCellRadii) {
        const circle = L.circle([cell.lat, cell.lng], {
          radius: cell.radioCoberturaKm * 1000,
          color: isSelected ? '#8b5cf6' : '#6366f1',
          weight: isSelected ? 2.5 : 1.5,
          dashArray: cell.coordSource === 'reference' ? '2, 6' : '4, 6',
          fillColor: isSelected ? '#8b5cf6' : '#6366f1',
          fillOpacity: isSelected ? 0.12 : 0.06,
        });
        circle.on('click', event => {
          L.DomEvent.stopPropagation(event.originalEvent);
          setSelectedSubNro(null);
          setSelectedCellId(cell.id);
        });
        layer.addLayer(circle);
      }

      if (resaltarSobrecapacidad && cell.capacidadAbonadosPrevista != null && subscriberCount > cell.capacidadAbonadosPrevista) {
        L.circle([cell.lat, cell.lng], {
          color: '#ef4444',
          weight: 2,
          dashArray: '4, 4',
          fillColor: '#ef4444',
          fillOpacity: 0.1,
        }).addTo(layer);
      }
    });
  }, [mapCells, records, showCellRadii, showCellNames, selectedCellId, zoom, capasCeldas, resaltarSobrecapacidad, mapCellsMapa]);

  // Render Subscriber Markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (!capasAbonados) return;

    mapSubscribers.forEach(sub => {
      if (!hasMapCoords(sub)) return;

      const pinColor = statusColor(sub.estadoOperativo);
      const isSelected = selectedSubNro === sub.nro;
      const cellName = resolveCellName(sub.celda, sub.celdaNombre, cellsById);
      const celda = cellsById.get(Number(sub.celda));
      const isFuera = celda !== undefined && (sub.distanciaKm || 0) > celda.radioCoberturaKm;

      const subIcon = L.divIcon({
        className: 'cotel-sub-marker',
        html: `
          <div class="sub-marker${isSelected ? ' is-selected' : ''}${sub.coordsReales ? '' : ' is-estimada'}${isFuera ? ' is-fuera' : ''}"
               style="--pin-color:${pinColor}"
               title="${escapeHtml(sub.nombre)} (${escapeHtml(sub.numero)}) - ${escapeHtml(sub.estadoOperativo)} - ${sub.coordsReales ? 'coordenada real' : 'coordenada estimada'}${isFuera ? ' - FUERA DE RADIO' : ''}"></div>
        `,
        iconSize: isSelected ? [20, 20] : [14, 14],
        iconAnchor: isSelected ? [10, 10] : [7, 7],
      });

      const marker = L.marker([sub.lat, sub.lng], {
        icon: subIcon,
        title: `${sub.numero} · ${sub.nombre}`,
        keyboard: true,
        riseOnHover: true,
      });

      marker.on('click', event => {
        L.DomEvent.stopPropagation(event.originalEvent);
        setSelectedSubNro(sub.nro);
        const cellId = Number(sub.celda);
        setSelectedCellId(Number.isFinite(cellId) ? cellId : null);
      });

      marker.bindPopup(subscriberPopupHtml(sub, cellName));

      layer.addLayer(marker);
    });
  }, [mapSubscribers, selectedSubNro, cellsById, capasAbonados]);

  // Herramienta de medición: clic-clic sobre el mapa.
  useEffect(() => {
    const layer = measureLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (measurePoints.length === 0) return;

    measurePoints.forEach((punto, indice) => {
      L.circleMarker(punto, {
        radius: 5,
        color: '#f59e0b',
        fillColor: '#f59e0b',
        fillOpacity: 1,
      }).bindTooltip(String(indice + 1), { permanent: true, direction: 'top' }).addTo(layer);
    });

    if (measurePoints.length > 1) {
      L.polyline(measurePoints, { color: '#f59e0b', weight: 3, dashArray: '6 4' }).addTo(layer);
    }
  }, [measurePoints]);

  const distanciaMedida = useMemo(() => {
    if (measurePoints.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < measurePoints.length; i += 1) {
      const [lat1, lng1] = measurePoints[i - 1];
      const [lat2, lng2] = measurePoints[i];
      total += calculateDistanceKm(lat1, lng1, lat2, lng2);
    }
    return total;
  }, [measurePoints]);

  // Capa agregada de densidad / ocupación por celda.
  useEffect(() => {
    const layer = densityLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!densityMode) return;

    cellStats.forEach(stat => {
      const ocupacion = stat.ocupacion;
      const color = ocupacion === null ? '#94a3b8' : ocupacion > 1 ? '#ef4444' : ocupacion >= 0.7 ? '#f59e0b' : '#10b981';
      const radio = 220 + Math.min(900, stat.abonados * 6);

      L.circle([stat.lat, stat.lng], {
        radius: radio,
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.18,
      })
        .bindPopup(`
          <strong style="font-size:13px">RFP ${stat.id} · ${escapeHtml(stat.nombre)}</strong><br/>
          Abonados: <strong>${stat.abonados}</strong><br/>
          Capacidad prevista: <strong>${stat.capacidad ?? 'sin dato'}</strong><br/>
          Ocupación: <strong style="color:${color}">${ocupacion === null ? '—' : `${Math.round(ocupacion * 100)}%`}</strong><br/>
          Distancia media: ${stat.distanciaMedia} km<br/>
          <span style="font-size:10px;color:#64748b">Agregado por celda · posiciones individuales pueden ser estimadas</span>
        `)
        .on('click', () => setSelectedCellId(stat.id))
        .addTo(layer);
    });
  }, [densityMode, cellStats]);

  // Render cell ↔ subscriber links
  useEffect(() => {
    const layer = linksLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (linkMode === 'none' || !capasEnlaces) return;

    const drawLinks = (
      cell: MapCell | null | undefined,
      subscribers: EnrichedSubscriberRecord[],
      style: { weight: number; opacity: number; dashArray?: string }
    ) => {
      buildCellLinks(cell, subscribers).forEach(({ subscriber }) => {
        if (!cell || !hasCellCoords(cell)) return;
        const linea = L.polyline(
          [
            [cell.lat, cell.lng],
            [subscriber.lat, subscriber.lng],
          ],
          {
            color: statusColor(subscriber.estadoOperativo),
            weight: style.weight,
            opacity: style.opacity,
            dashArray: style.dashArray,
            className: 'cell-link',
            interactive: false,
            renderer: rendererRef.current ?? undefined,
          }
        ).addTo(layer);

        if (etiquetasDistancia) {
          const distanciaKm = calculateDistanceKm(cell.lat, cell.lng, subscriber.lat, subscriber.lng);
          linea.bindTooltip(`📏 ${distanciaKm.toFixed(2)} km`, {
            permanent: true,
            direction: 'center',
            className: 'cotel-link-tooltip',
          });
        }
      });
    };

    const faint = { weight: 1.1, opacity: 0.22, dashArray: '3, 5' };
    const cellStyle = { weight: 1.8, opacity: 0.7, dashArray: '5, 4' };
    const focusStyle = { weight: 3, opacity: 0.95 };

    if (selectedSub) {
      const cell = cellsById.get(Number(selectedSub.celda));
      drawLinks(cell, [selectedSub], focusStyle);
      if (linkMode === 'all') {
        mapCellsMapa.forEach(cellItem => {
          const subs = subscribersOfCell(mapSubscribers, cellItem.id).filter(
            sub => sub.nro !== selectedSub.nro
          );
          drawLinks(cellItem, subs, faint);
        });
      }
      return;
    }

    if (selectedCell) {
      drawLinks(selectedCell, selectedCellSubscribers, cellStyle);
      if (linkMode === 'all') {
        mapCellsMapa.forEach(cellItem => {
          if (cellItem.id === selectedCell.id) return;
          drawLinks(cellItem, subscribersOfCell(mapSubscribers, cellItem.id), faint);
        });
      }
      return;
    }

    if (linkMode === 'all') {
      mapCellsMapa.forEach(cellItem => {
        drawLinks(cellItem, subscribersOfCell(mapSubscribers, cellItem.id), faint);
      });
    }
  }, [cellsById, linkMode, capasEnlaces, mapCellsMapa, mapSubscribers, selectedCell, selectedCellSubscribers, selectedSub, etiquetasDistancia]);

  // Center map on a specific subscriber
  const handleFocusSubscriber = (sub: EnrichedSubscriberRecord) => {
    setSelectedSubNro(sub.nro);
    const cellId = Number(sub.celda);
    setSelectedCellId(Number.isFinite(cellId) ? cellId : null);
    if (mapInstanceRef.current && hasMapCoords(sub)) {
      mapInstanceRef.current.flyTo([sub.lat, sub.lng], 16, { duration: 1 });
    }
  };

  // Center map on base station
  const handleFocusStation = (cellId: number) => {
    const station = cellsById.get(cellId);
    if (!station || !hasCellCoords(station)) return;
    setSelectedSubNro(null);
    setSelectedCellId(cellId);
    mapInstanceRef.current?.flyTo([station.lat, station.lng], 14, { duration: 1 });
  };

  const handleClearSelection = () => {
    setSelectedSubNro(null);
    setSelectedCellId(null);
  };

  // Encuadrar todas las celdas con coordenadas disponibles.
  const handleAjustarExtension = () => {
    const puntos: Array<[number, number]> = [];
    mapCellsMapa.forEach(cell => {
      if (hasCellCoords(cell)) puntos.push([cell.lat, cell.lng]);
    });
    if (mapInstanceRef.current && puntos.length > 0) {
      mapInstanceRef.current.fitBounds(L.latLngBounds(puntos), { padding: [48, 48] });
    }
  };

  // Atajos de zona rápida: El Alto / La Paz / Todas.
  const handleZonaRapida = (lat: number, lng: number) => {
    setSelectedCellId(null);
    setSelectedSubNro(null);
    mapInstanceRef.current?.flyTo([lat, lng], 12, { duration: 0.8 });
  };

  // Centrar en la geolocalización del dispositivo.
  const handleMiUbicacion = () => {
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocalización no disponible en este navegador.');
      return;
    }
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        mapInstanceRef.current?.flyTo([lat, lng], 15, { duration: 0.8 });
        measureLayerRef.current?.addLayer(L.marker([lat, lng], { interactive: false }).bindPopup('Mi ubicación'));
      },
      () => setGeoError('Geolocalización no disponible o permiso denegado.'),
      { timeout: 10000 }
    );
  };

  // Centrar en el centroide de los abonados visibles.
  const handleCentrarVisibles = () => {
    const inst = mapInstanceRef.current;
    if (!inst) return;
    const puntos: L.LatLngExpression[] = [];
    mapSubscribers.forEach(sub => {
      if (hasMapCoords(sub)) puntos.push([sub.lat, sub.lng]);
    });
    if (puntos.length > 0) {
      inst.fitBounds(L.latLngBounds(puntos), { padding: [48, 48] });
    } else if (mapCellsMapa.length > 0) {
      const cell = mapCellsMapa.find(c => c.lat !== null && c.lng !== null);
      if (cell?.lat != null && cell.lng != null) inst.flyTo([cell.lat, cell.lng], 12, { duration: 0.8 });
    }
  };

  // Centrar en el abonado más cercano / más lejano visible.
  const handleMasCercano = () => {
    const sub = [...mapSubscribers].sort((a, b) => (a.distanciaKm || 0) - (b.distanciaKm || 0))[0];
    if (sub && hasMapCoords(sub)) mapInstanceRef.current?.flyTo([sub.lat, sub.lng], 15, { duration: 0.8 });
  };

  const handleMasLejano = () => {
    const sub = [...mapSubscribers].sort((a, b) => (b.distanciaKm || 0) - (a.distanciaKm || 0))[0];
    if (sub && hasMapCoords(sub)) mapInstanceRef.current?.flyTo([sub.lat, sub.lng], 15, { duration: 0.8 });
  };

  const renderSubscriberInspector = (sub: EnrichedSubscriberRecord) => {
    const cell = cellsById.get(Number(sub.celda));
    const cellName = resolveCellName(sub.celda, sub.celdaNombre, cellsById);

    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4 space-y-3 text-xs">
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
          <div className="min-w-0">
            <span className="text-[10px] text-slate-400 uppercase font-mono">
              Abonado seleccionado en mapa
            </span>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate" title={sub.nombre}>
              {sub.nombre}
            </h4>
          </div>
          <button
            type="button"
            onClick={handleClearSelection}
            className="p-1 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Limpiar selección"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Línea telefónica:</span>
            <strong className="font-mono text-slate-900 dark:text-white">{sub.numero}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Contrato (CTO):</span>
            <span className="font-mono">{sub.cto}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Estado operativo:</span>
            <strong style={{ color: statusColor(sub.estadoOperativo) }}>{sub.estadoOperativo}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Zona:</span>
            <span className="truncate max-w-[170px]" title={sub.normalizedZona}>{sub.normalizedZona}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Dirección:</span>
            <span className="truncate max-w-[170px]" title={sub.direccion}>{sub.direccion}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Estación RFP:</span>
            <span className="font-mono text-violet-600 dark:text-violet-400 font-semibold truncate max-w-[170px]" title={cellName}>
              {cellName}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Distancia radio:</span>
            <strong className="font-mono text-slate-900 dark:text-white">{sub.distanciaKm} km</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Azimut:</span>
            <span className="font-mono">{sub.azimutGrados}°</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Coordenadas GPS:</span>
            <span className="font-mono text-[10px]">
              {sub.lat.toFixed(5)}, {sub.lng.toFixed(5)}
            </span>
          </div>
        </div>

        {sub.estadoOperativo === 'FALLA TECNICA' && (
          <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300">
            <strong>Avería de radio:</strong> {sub.fallaDescripcion || 'Pérdida de sincronismo con la celda'}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => onSelectRecord(sub)}
            className="px-2.5 py-1.5 text-[11px] font-semibold rounded bg-slate-800 text-white hover:bg-slate-700"
          >
            Abrir ficha
          </button>
          {cell && (
            <button
              type="button"
              onClick={() => setSelectedSubNro(null)}
              className="px-2.5 py-1.5 text-[11px] font-semibold rounded border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40"
            >
              Ver celda completa
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderCellInspector = (cell: MapCell) => (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4 space-y-3 text-xs">
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
        <div className="min-w-0">
          <span className="text-[10px] text-slate-400 uppercase font-mono">
            Inspector de celda · RFP {cell.id}
          </span>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
            {cell.displayName}
          </h4>
        </div>
        <button
          type="button"
          onClick={handleClearSelection}
          className="p-1 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Limpiar selección"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
            cell.coordSource === 'db'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
          }`}
        >
          <MapPin className="w-3 h-3" />
          {COORD_SOURCE_LABEL[cell.coordSource]}
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {cell.capacidad} canales
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {cell.radioCoberturaKm} km
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded border border-slate-100 dark:border-slate-800">
          <span className="text-slate-400 text-[10px] block">Abonados</span>
          <strong className="text-base font-mono text-slate-900 dark:text-white">
            {selectedCellSubscribers.length}
          </strong>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded border border-slate-100 dark:border-slate-800">
          <span className="text-slate-400 text-[10px] block">Dist. media</span>
          <strong className="text-base font-mono text-slate-900 dark:text-white">
            {selectedCellStats.avg.toFixed(2)}
          </strong>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded border border-slate-100 dark:border-slate-800">
          <span className="text-slate-400 text-[10px] block">Dist. máx.</span>
          <strong className="text-base font-mono text-violet-600 dark:text-violet-400">
            {selectedCellStats.max.toFixed(2)}
          </strong>
        </div>
      </div>

      <div>
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
          Distribución por estado
        </span>
        <div className="space-y-1">
          {STATUS_ORDER.map(status => {
            const count = selectedCellStats.counts[status] || 0;
            const pct = selectedCellSubscribers.length ? (count / selectedCellSubscribers.length) * 100 : 0;
            return (
              <div key={status} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: statusColor(status) }} />
                <span className="text-slate-500 w-24 shrink-0">{STATUS_LABELS[status]}</span>
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: statusColor(status) }} />
                </div>
                <span className="font-mono text-slate-600 dark:text-slate-300 w-6 text-right">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {selectedCellStats.zonas.length > 0 && (
        <div>
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
            Zonas atendidas ({selectedCellStats.zonas.length})
          </span>
          <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
            {selectedCellStats.zonas.map(zona => (
              <span
                key={zona}
                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px]"
              >
                {zona}
              </span>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
          Abonados de la celda
        </span>
        <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
          {selectedCellSubscribers.length === 0 && (
            <span className="text-slate-400">Sin abonados visibles con los filtros actuales.</span>
          )}
          {selectedCellSubscribers.map(sub => (
            <button
              key={sub.nro}
              type="button"
              onClick={() => handleFocusSubscriber(sub)}
              className="w-full p-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition text-[11px]"
            >
              <span className="flex items-center gap-1.5 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: statusColor(sub.estadoOperativo) }}
                />
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{sub.numero}</span>
                <span className="text-slate-400 truncate">· {sub.nombre}</span>
              </span>
              <span className="font-mono text-slate-500 shrink-0">{sub.distanciaKm} km</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => handleFocusStation(cell.id)}
          className="px-2.5 py-1.5 text-[11px] font-semibold rounded bg-slate-800 text-white hover:bg-slate-700"
        >
          Centrar celda
        </button>
        <button
          type="button"
          onClick={() => filtros.setEnlaces(linkMode === 'selected' ? 'all' : 'selected')}
          className="px-2.5 py-1.5 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          {linkMode === 'all' ? 'Ver solo esta celda' : 'Comparar con todas'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Estado flotante: filtros activos o selección contextual (el banner vive en /gis-info) */}
      {(filterStatus || filterCelda || filterPrecision !== 'todos' || filterSobrecapacidad) && !selectedCell && !selectedSub && (
        <div className="absolute top-3 left-3 z-20 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-[11px] font-semibold shadow-sm pointer-events-none">
          filtros activos
        </div>
      )}

      {/* Map and Side Panel Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Leaflet Map Box */}
        <div className={`${panelPlegado ? 'lg:col-span-12' : 'lg:col-span-8'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card overflow-hidden relative`}>
          <div
            ref={mapContainerRef}
            className="w-full h-[540px] z-10"
            style={{ background: '#f8fafc' }}
            role="application"
            aria-label="Mapa GIS de celdas y abonados"
          />

          {/* Barra flotante mínima: el mapa queda despejado */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-lg bg-slate-900/90 p-1 shadow-md">
            <button
              type="button"
              onClick={() => setPanelCapasVisible(v => !v)}
              aria-label="Abrir panel de capas y vista"
              aria-expanded={panelCapasVisible}
              title="Capas y vista"
              className={`p-1.5 rounded text-white hover:bg-white/10 ${panelCapasVisible ? 'bg-emerald-600' : ''}`}
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const nuevo = !measureMode;
                setMeasureMode(nuevo);
                measureModeRef.current = nuevo;
                if (!nuevo) setMeasurePoints([]);
              }}
              aria-label="Medir distancias"
              title="Medir distancias"
              className={`p-1.5 rounded text-white hover:bg-white/10 ${measureMode ? 'bg-amber-500' : ''}`}
            >
              <Ruler className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleAjustarExtension}
              aria-label="Ajustar a extensión"
              title="Ajustar a extensión"
              className="p-1.5 rounded text-white hover:bg-white/10"
            >
              <Expand className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const contenedor = mapContainerRef.current;
                if (!contenedor) return;
                if (document.fullscreenElement) void document.exitFullscreen();
                else void contenedor.requestFullscreen().then(() => mapInstanceRef.current?.invalidateSize());
              }}
              aria-label="Pantalla completa"
              title="Pantalla completa"
              className="p-1.5 rounded text-white hover:bg-white/10"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
          {panelCapasVisible && (
            <div className="absolute top-14 right-3 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-lg text-[11px] space-y-2.5 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
                  Capas y vista
                </span>
                <button
                  type="button"
                  onClick={() => setPanelCapasVisible(false)}
                  aria-label="Cerrar panel de capas"
                  className="p-0.5 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <span className="block text-slate-500 font-semibold">Mapa base</span>
                <div className="flex flex-wrap gap-1">
                  {(['osm', 'satellite', 'topo'] as BaseLayerId[]).map(id => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => filtros.setMapaBase(id)}
                      aria-pressed={filtros.mapaBase === id}
                      className={`px-2 py-1 rounded border font-semibold ${filtros.mapaBase === id ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                    >
                      {BASE_LAYER_LABELS[id]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLeyendaVisible(v => !v)}
                  aria-pressed={leyendaVisible}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${leyendaVisible ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <Layers className="w-3 h-3" /> Leyenda / referencias
                </button>
                <button
                  type="button"
                  onClick={() => filtros.setDensidad(!filtros.densidad)}
                  aria-pressed={filtros.densidad}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${filtros.densidad ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <Gauge className="w-3 h-3" /> Densidad / capacidad
                </button>
                <button
                  type="button"
                  onClick={() => filtros.setRadios(!filtros.radios)}
                  aria-pressed={filtros.radios}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${filtros.radios ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <Radio className="w-3 h-3" /> Radios
                </button>
                <button
                  type="button"
                  onClick={() => filtros.setNombres(!filtros.nombres)}
                  aria-pressed={filtros.nombres}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${filtros.nombres ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <MapPin className="w-3 h-3" /> Nombres
                </button>
              </div>

              <div className="space-y-1.5">
                <span className="block text-slate-500 font-semibold">Enlaces</span>
                <Select
                  size="sm"
                  value={filtros.enlaces}
                  onChange={e => filtros.setEnlaces(e.target.value as typeof filtros.enlaces)}
                  aria-label="Modo de enlaces"
                >
                  <option value="selected">Enlaces: selección</option>
                  <option value="all">Enlaces: todos</option>
                  <option value="none">Enlaces: ninguno</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-slate-500 font-semibold">Visualización</span>
                <button
                  type="button"
                  onClick={() => filtros.setEtiquetasDistancia(!filtros.etiquetasDistancia)}
                  aria-pressed={filtros.etiquetasDistancia}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${filtros.etiquetasDistancia ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <Ruler className="w-3 h-3" /> Etiquetas de distancia
                </button>
                <button
                  type="button"
                  onClick={() => filtros.setResaltarSobrecapacidad(!filtros.resaltarSobrecapacidad)}
                  aria-pressed={filtros.resaltarSobrecapacidad}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${filtros.resaltarSobrecapacidad ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <AlertTriangle className="w-3 h-3" /> Resaltar sobrecapacidad
                </button>
              </div>

              <div className="space-y-1.5">
                <span className="block text-slate-500 font-semibold">Navegación</span>
                <button
                  type="button"
                  onClick={() => setAutoFit(v => !v)}
                  aria-pressed={autoFit}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${autoFit ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}
                >
                  <Focus className="w-3 h-3" /> Auto-encuadrar al filtrar
                </button>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={handleMiUbicacion}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <LocateFixed className="w-3 h-3" /> Mi ubicación
                  </button>
                  {geoError && <span className="text-[11px] text-amber-600 dark:text-amber-400">{geoError}</span>}
                  <button
                    type="button"
                    onClick={handleCentrarVisibles}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Focus className="w-3 h-3" /> Centroide de visibles
                  </button>
                  <button
                    type="button"
                    onClick={handleMasCercano}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Navigation className="w-3 h-3" /> Más cercano
                  </button>
                  <button
                    type="button"
                    onClick={handleMasLejano}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Navigation className="w-3 h-3" /> Más lejano
                  </button>
                </div>

                <div className="space-y-1">
                  <span className="block text-slate-500 font-semibold">Búsqueda</span>
                  <input
                    type="text"
                    value={filtros.search}
                    onChange={e => filtros.setSearch(e.target.value)}
                    placeholder="Buscar abonado, teléfono o calle..."
                    aria-label="Buscar abonado en el mapa"
                    className="w-full pl-7 pr-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] outline-none"
                  />
                  {resultadosBusqueda.length > 0 && (
                    <div className="max-h-40 overflow-y-auto rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      {resultadosBusqueda.map(sub => (
                        <button
                          key={sub.nro}
                          type="button"
                          onClick={() => {
                            if (!hasMapCoords(sub)) return;
                            setSelectedSubNro(sub.nro);
                            setSelectedCellId(Number(sub.celda) || null);
                            mapInstanceRef.current?.flyTo([sub.lat, sub.lng], 15, { duration: 0.8 });
                          }}
                          className="w-full text-left px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-0 flex items-center gap-2"
                        >
                          <Search className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{sub.numero}</span>
                          <span className="text-slate-600 dark:text-slate-300 truncate">{sub.nombre}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={handleAjustarExtension}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <Maximize2 className="w-3 h-3" /> Ajustar a extensión
                </button>
                <button
                  type="button"
                  onClick={() => handleZonaRapida(-16.578, -68.236)}
                  className="px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  El Alto
                </button>
                <button
                  type="button"
                  onClick={() => handleZonaRapida(-16.5, -68.15)}
                  className="px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  La Paz
                </button>
                <button
                  type="button"
                  onClick={handleAjustarExtension}
                  className="px-2 py-1 rounded border font-semibold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Todas
                </button>
              </div>
            </div>
          )}
          {measureMode && measurePoints.length > 0 && (
            <div className="absolute top-3 left-3 z-20 rounded-lg bg-amber-500 text-white text-[11px] font-mono px-2 py-1 shadow">
              {distanciaMedida.toFixed(3)} km
            </div>
          )}

          {/* Map Legend Overlay (plegable) */}
          {leyendaVisible && <div className="absolute bottom-3 left-3 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-md text-[11px] space-y-1">
            <span className="font-bold text-slate-800 dark:text-slate-200 block text-[10px] uppercase tracking-wider mb-1">
              Referencias de Red
            </span>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block border border-white"></span>
              <span>Activo (C/SERV.)</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block border border-white"></span>
              <span>En Depósito (Custodia)</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block border border-white"></span>
              <span>Corte x Falta de Pago</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block border border-white"></span>
              <span>Falla Técnica Radio DECT</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono text-[10px]">📡 RFP</span>
              <span>Estación Base Siemens</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="font-bold text-amber-600 dark:text-amber-400 font-mono text-[10px]">┄ RFP</span>
              <span>Coordenada de referencia</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-emerald-500 inline-block"></span>
              <span>Coordenada estimada</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-white inline-block ring-2 ring-rose-500"></span>
              <span>Fuera de cobertura</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/40 border border-emerald-500 inline-block"></span>
              <span>Ocupación por celda (&lt;70 % / 70–100 % / &gt;100 %)</span>
            </div>
          </div>}

          {/* Selection hint */}
          {(selectedCell || selectedSub) && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-2 bg-slate-900/90 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-lg shadow-md">
              <Link2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{visibleLinkCount} enlace(s) dibujados</span>
              <button
                type="button"
                onClick={handleClearSelection}
                className="ml-1 p-0.5 rounded hover:bg-white/10"
                aria-label="Limpiar selección"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Geographic Telemetry & Inspector */}
        {!panelPlegado && <div className="lg:col-span-4 space-y-3">
          {/* Ranking de ocupación por celda */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5" /> Ocupación por celda
              </span>
              {celdasSobrecapacidad.length > 0 && (
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                  {celdasSobrecapacidad.length} sobrecapacidad
                </span>
              )}
            </div>
            <div className="space-y-1 max-h-52 overflow-y-auto">
              {cellStats.slice(0, 12).map(stat => {
                const color = stat.ocupacion === null
                  ? 'bg-slate-400'
                  : stat.ocupacion > 1
                    ? 'bg-rose-500'
                    : stat.ocupacion >= 0.7
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                return (
                  <button
                    key={stat.id}
                    type="button"
                    onClick={() => handleFocusStation(stat.id)}
                    className="w-full flex items-center gap-2 rounded px-1.5 py-1 hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
                  >
                    <span className="font-mono text-[10px] text-slate-500 w-9 shrink-0">RFP {stat.id}</span>
                    <span className="text-[11px] text-slate-700 dark:text-slate-200 truncate flex-1">{stat.nombre}</span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">
                      {stat.abonados}/{stat.capacidad ?? '—'}
                    </span>
                    <span className={`text-[10px] font-bold shrink-0 ${stat.ocupacion !== null && stat.ocupacion > 1 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>
                      {stat.ocupacion === null ? '—' : `${Math.round(stat.ocupacion * 100)}%`}
                    </span>
                    <span className={`h-1.5 w-8 rounded ${color} shrink-0`} />
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-400">
              Agregado por celda · las posiciones individuales pueden ser estimadas.
            </p>
          </div>

          {/* Radio Metric Cards */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-3.5 space-y-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Telemetría Espacial WLL
            </span>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded border border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 text-[10px] block">Distancia Promedio:</span>
                <strong className="text-base font-mono text-slate-900 dark:text-white">
                  {avgDistance} km
                </strong>
                <span className="text-[10px] text-slate-500 block">hacia estación base</span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded border border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 text-[10px] block">Abonado más lejano:</span>
                <strong className="text-base font-mono text-indigo-600 dark:text-indigo-400">
                  {maxDistanceRecord?.distanciaKm || 0} km
                </strong>
                <span className="text-[10px] text-slate-500 block truncate">
                  {maxDistanceRecord?.normalizedZona || ''}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500">
              <div className="flex items-center justify-between px-1">
                <span>Celdas RFP</span>
                <strong className="font-mono text-slate-800 dark:text-slate-200">{mapCellsMapa.length}</strong>
              </div>
              <div className="flex items-center justify-between px-1">
                <span>Enlaces</span>
                <strong className="font-mono text-slate-800 dark:text-slate-200">{visibleLinkCount}</strong>
              </div>
            </div>
          </div>

          {/* Inspector */}
          <div aria-live="polite">
            {selectedSub ? (
              renderSubscriberInspector(selectedSub)
            ) : selectedCell ? (
              renderCellInspector(selectedCell)
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4 space-y-3 text-xs">
                <div className="text-center text-slate-400">
                  <Crosshair className="w-6 h-6 mx-auto mb-2 text-slate-400" />
                  <span>
                    Haga clic en una celda para ver el abanico de enlaces a todos sus abonados, o en un abonado
                    para aislar su línea de vista.
                  </span>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                    Estaciones RFP ({mapCellsMapa.length})
                  </span>
                  {cellsLoading && <span className="text-slate-400">Cargando celdas…</span>}
                  <div className="space-y-1">
                    {mapCellsMapa.map(cell => (
                      <button
                        key={cell.id}
                        type="button"
                        onClick={() => handleFocusStation(cell.id)}
                        className="w-full p-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition text-[11px]"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">RFP {cell.id}</span>
                          <span className="text-slate-500 truncate">{cell.displayName}</span>
                        </span>
                        {cell.coordSource !== 'db' && (
                          <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" aria-label="Sin calibrar" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick list of subscribers displayed */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-3 text-xs space-y-2">
            <div className="flex justify-between items-center text-slate-500 font-semibold text-[11px]">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                Puntos Visibles ({mapSubscribers.length})
              </span>
              <span>Distancia</span>
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {mapSubscribers.slice(0, 15).map(sub => (
                <button
                  key={sub.nro}
                  type="button"
                  onClick={() => handleFocusSubscriber(sub)}
                  className="w-full p-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer transition text-[11px] text-left"
                >
                  <span className="flex items-center gap-1.5 truncate max-w-[180px]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: statusColor(sub.estadoOperativo) }}
                    />
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{sub.numero}</span>
                    <span className="text-slate-400 truncate">· {sub.nombre}</span>
                  </span>
                  <span className="font-mono text-slate-500 shrink-0">{sub.distanciaKm} km</span>
                </button>
              ))}
            </div>
          </div>
        </div>}
      </div>
    </div>
  );
};
