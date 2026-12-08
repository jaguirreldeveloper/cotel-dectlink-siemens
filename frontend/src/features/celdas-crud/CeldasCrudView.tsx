import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Radio,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  MapPin,
  Search,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Users,
  Layers3,
  Printer,
} from 'lucide-react';
import { EnrichedSubscriberRecord } from '@/entities/subscriber/types';
import type { Operador } from '@/features/auth/types';
import { can } from '@/shared/utils/permissions';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Modal } from '@/shared/ui/Modal';
import { TablePagination } from '@/shared/ui/TablePagination';
import { ToastViewport } from '@/shared/ui/Toast';
import { useToasts, TOAST_DURATION } from '@/shared/ui/useToasts';
import { pageRange } from '@/shared/utils/pagination';
import { APP_TIME_ZONE_NOTE } from '@/shared/utils/datetime';
import { PrintReportFooter, PrintReportHeader } from '@/shared/ui/PrintReport';
import { apiFetch } from '@/shared/utils/apiFetch';
import { Select } from '@/shared/ui/Select';
import { invalidateCellsCache } from '@/entities/cell/useCells';
import { infraApi } from '@/features/infraestructura/api';
import type { SubcentralDTO } from '@/features/infraestructura/types';
import * as api from './api';
import { CeldasLoteModal } from './CeldasLoteModal';
import { useCeldasFilters } from './useCeldasFilters';
import { CeldaActions } from './CeldaActions';
import { CambiarEstadoModal } from './CambiarEstadoModal';
import { ServidumbreModal } from './ServidumbreModal';
import {
  ESTADOS_CELDA,
  ESTADOS_ENERGIA,
  ETIQUETA_ENERGIA,
  ETIQUETA_ESTADO,
  esTerminal,
  type EstadoCelda,
  type EstadoEnergia,
} from './estados';
import type { EntradaBitacora } from './api';
import { ACCION_LABEL, cambiosDeEntrada, fechaLegible } from './bitacora';
import { CoordenadasMapa } from './CoordenadasMapa';
import { summarizeCeldas, ocupacionCelda, validarFormCelda, UMBRAL_OCUPACION_ALERTA } from './summary';
import type { CeldaCrud, CeldaFormData, ZonaDTO } from './types';

interface CeldasCrudViewProps {
  /** Vista del panel: indicadores, registros, listado general, detalle técnico o generación por lote. */
  modo?: 'indicadores' | 'registros' | 'general' | 'tecnica' | 'lote';
  operador?: Operador | null;
  records: EnrichedSubscriberRecord[];
  /** Drill-down a Abonados por Celda (pestaña cell-users). */
  onOpenCelda?: (celda: string) => void;
  /** Navegación genérica a otra pestaña del shell (p. ej. el mapa GIS). */
  onGoToTab?: (tab: string) => void;
}

const EMPTY_FORM: CeldaFormData = {
  id: 0,
  codigo: '',
  nombre: '',
  tecnologia: 'DECT-Link',
  descripcion: '',
  rfp_modelo: '',
  banda_frecuencia: '1880 - 1900 MHz (DECT GAP)',
  capacidad_canales: '',
  radio_cobertura_km: '',
  latitud: '',
  longitud: '',
  municipio: 'EL ALTO',
  zonaId: '',
  direccion: '',
  capacidadAbonadosPrevista: '',
  estado: 'PLANEADA',
  estadoEnergia: 'APAGADA',
  codigoDpi: '',
  numeroMedidor: '',
  resistenciaTierraOhm: '',
  rangosNumeracion: '',
  corrienteFlotanteA: '',
  corrienteCargaA: '',
  observaciones: '',
};

/** Columnas ordenables de la tabla administrativa. */
type SortKey = 'id' | 'nombre' | 'subcentral' | 'capacidad' | 'ocupacion' | 'abonados';
type SortDir = 'asc' | 'desc';

/** Franja de KPIs del panel (una tarjeta por métrica). */
function KpiTile({
  label,
  value,
  sub,
  tone = 'text-white',
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className='rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2.5'>
      <div className='text-[10px] font-bold uppercase tracking-wider text-slate-400'>{label}</div>
      <div className={`text-2xl font-extrabold font-mono mt-0.5 ${tone}`}>{value}</div>
      {sub && <div className='text-[10px] text-slate-500 mt-0.5'>{sub}</div>}
    </div>
  );
}

/** Cabecera de columna ordenable (patrón de DataTable). */
function Th({
  label,
  sortKey,
  current,
  dir,
  onSort,
  align = 'center',
}: {
  label: string;
  sortKey: SortKey;
  current: SortKey;
  dir: SortDir;
  onSort: (k: SortKey) => void;
  align?: 'left' | 'center' | 'right';
}) {
  const activa = current === sortKey;
  const Icon = !activa ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={activa ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={`px-3 py-2 select-none ${
        align === 'right' ? 'text-right' : align === 'left' ? 'text-left' : 'text-center'
      } ${activa ? 'text-white' : ''}`}
    >
      <button
        type='button'
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-white transition ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <span>{label}</span>
        <Icon className='w-3 h-3 text-slate-500' aria-hidden='true' />
      </button>
    </th>
  );
}

/** Texto en minúsculas sobre el que busca el input (cliente, sobre `celdas` ya cargadas). */
function textoBusquedaCelda(c: CeldaCrud): string {
  const campos: Array<unknown> = [
    c.id,
    c.codigo,
    c.nombre,
    c.tecnologia,
    c.descripcion,
    c.rfpModelo,
    c.bandaFrecuencia,
    c.nombreSubcentral,
    c.municipio,
    c.zona,
    c.direccion,
    c.numeroCelda,
    c.codigoDpi,
    c.numeroMedidor,
    c.observaciones,
    c.motivoEstado,
    c.estado,
    c.estadoEnergia,
    ...(c.rangosNumeracion ?? []).flatMap(r => [`${r.desde}-${r.hasta}`, r.desde, r.hasta]),
  ];
  return campos
    .filter(v => v !== null && v !== undefined && v !== '')
    .join(' ')
    .toLowerCase();
}

export function CeldasCrudView({
  modo = 'general',
  operador,
  records,
  onOpenCelda,
  onGoToTab,
}: CeldasCrudViewProps) {
  // Autorización efectiva del backend (rol + overrides), con fallback por rol
  // para sesiones antiguas. El servidor vuelve a validar cada escritura.
  const escritura = can(operador, 'cells.create');
  const borrado = can(operador, 'cells.delete');

  const [celdas, setCeldas] = useState<CeldaCrud[]>([]);
  const [subcentrales, setSubcentrales] = useState<SubcentralDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Notificaciones emergentes transitorias para cambios lógicos (crear/editar/estado/lote/subcentral).
  const { toasts, pushToast, dismissToast } = useToasts();

  // Detalle de la celda seleccionada (ficha + historial)
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [bitacora, setBitacora] = useState<EntradaBitacora[]>([]);
  const [bitacoraLoading, setBitacoraLoading] = useState(false);
  const [bitacoraError, setBitacoraError] = useState<string | null>(null);

  // Filtros, búsqueda, orden y paginación compartidos entre vistas.
  const {
    busqueda, setBusqueda,
    filtroCalibracion, setFiltroCalibracion,
    filtroSubcentral, setFiltroSubcentral,
    filtroAbonados, setFiltroAbonados,
    filtroMunicipio, setFiltroMunicipio,
    filtroEstado, setFiltroEstado,
    filtroEnergia, setFiltroEnergia,
    filtroRegistro, setFiltroRegistro,
    page, setPage, pageSize, setPageSize,
    sort, setSort, limpiar: limpiarFiltros,
  } = useCeldasFilters();
  const vista = modo === 'tecnica' ? 'tecnica' : 'general';
  // Registros reutiliza exactamente el listado existente (datos, filtros, orden y paginación); Listado general no cambia.
  const mostrarListado = modo === 'general' || modo === 'tecnica' || modo === 'registros';
  // No alterar `lote`, que históricamente muestra la tabla sin controles de listado.
  const mostrarTabla = mostrarListado || modo === 'lote';
  const [assigningId, setAssigningId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CeldaFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Confirmación de borrado con Modal (sin window.confirm nativo)
  const [pendienteEliminar, setPendienteEliminar] = useState<CeldaCrud | null>(null);
  const [loteOpen, setLoteOpen] = useState(false);
  const [zonas, setZonas] = useState<ZonaDTO[]>([]);
  const [estadoModalCelda, setEstadoModalCelda] = useState<CeldaCrud | null>(null);
  const [servidumbreCelda, setServidumbreCelda] = useState<CeldaCrud | null>(null);
  const [celdaImprimir, setCeldaImprimir] = useState<CeldaCrud | null>(null);
  const [vistaImprimir, setVistaImprimir] = useState(false);
  const esSuperadmin = operador?.role === 'SUPERADMIN';

  useEffect(() => {
    const limpiarImpresion = () => {
      setVistaImprimir(false);
      setCeldaImprimir(null);
    };
    window.addEventListener('afterprint', limpiarImpresion);
    return () => window.removeEventListener('afterprint', limpiarImpresion);
  }, []);

  const descargarFichaPdf = async (c: CeldaCrud) => {
    try {
      const res = await apiFetch(`/api/cells/${c.id}/pdf`);
      if (!res.ok) {
        let msg = 'No se pudo generar el PDF de la celda.';
        try { const j = await res.json(); msg = j?.message || j?.error || msg; } catch { /* ignore */ }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      pushToast({ message: e instanceof Error ? e.message : 'Error al generar PDF', variant: 'error', durationMs: TOAST_DURATION.error });
    }
  };

  // Conteo de abonados por celda
  const abonadosPorCelda = useMemo(() => {
    const map = new Map<number, number>();
    for (const r of records) {
      const id = Number(r.celda);
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [records]);

  const loadCeldas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCeldas(await api.fetchCeldas());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar celdas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCeldas();
  }, [loadCeldas]);

  // Catálogo de subcentrales para la asignación inline (solo quien puede escribir)
  useEffect(() => {
    if (!escritura) return;
    let cancelado = false;
    infraApi
      .fetchSubcentrales()
      .then(lista => {
        if (!cancelado) setSubcentrales(lista);
      })
      .catch(() => {
        /* sin catálogo el select queda solo con «Sin asignar» */
      });
    return () => {
      cancelado = true;
    };
  }, [escritura]);

  // Catálogo de zonas para el formulario individual y el asistente de lote.
  useEffect(() => {
    let cancelado = false;
    api
      .fetchZonas()
      .then(lista => {
        if (!cancelado) setZonas(lista);
      })
      .catch(() => {
        /* sin catálogo, los selects quedan vacíos */
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const resumen = useMemo(() => summarizeCeldas(celdas, abonadosPorCelda), [celdas, abonadosPorCelda]);
  const distribucion = useMemo(() => {
    const contar = (clave: keyof CeldaCrud): Array<[string, number]> => {
      const mapa = new Map<string, number>();
      for (const c of celdas) {
        const valor = String(c[clave] ?? '—');
        mapa.set(valor, (mapa.get(valor) ?? 0) + 1);
      }
      return [...mapa.entries()].sort((a, b) => b[1] - a[1]);
    };
    return {
      municipios: contar('municipio'),
      estados: contar('estado'),
      energias: contar('estadoEnergia'),
    };
  }, [celdas]);

  // Historial de la celda en detalle (se carga al abrir el panel)
  useEffect(() => {
    if (detalleId == null) {
      setBitacora([]);
      setBitacoraError(null);
      return;
    }
    let cancelado = false;
    setBitacoraLoading(true);
    setBitacoraError(null);
    api
      .fetchBitacoraCelda(detalleId)
      .then(entradas => {
        if (!cancelado) setBitacora(entradas);
      })
      .catch(e => {
        if (!cancelado) setBitacoraError(e instanceof Error ? e.message : 'Error al cargar el historial');
      })
      .finally(() => {
        if (!cancelado) setBitacoraLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [detalleId]);

  /** Filtrado + orden (los nulos van siempre al final). */
  const filas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const dirMul = sort.dir === 'asc' ? 1 : -1;

    const filtradas = celdas.filter(c => {
      if (q) {
        const hay = textoBusquedaCelda(c);
        if (!hay.includes(q)) return false;
      }
      if (filtroMunicipio !== 'todas' && c.municipio !== filtroMunicipio) return false;
      if (filtroEstado !== 'todos' && c.estado !== filtroEstado) return false;
      if (filtroEnergia !== 'todas' && c.estadoEnergia !== filtroEnergia) return false;
      const referencia = c.nombre.startsWith('CELDA INEXISTENTE');
      if (filtroRegistro === 'reales' && referencia) return false;
      if (filtroRegistro === 'referencias' && !referencia) return false;
      const calibrada = c.latitud != null && c.longitud != null;
      if (filtroCalibracion === 'calibradas' && !calibrada) return false;
      if (filtroCalibracion === 'sin' && calibrada) return false;
      if (filtroSubcentral === 'con' && c.idSubcentral == null) return false;
      if (filtroSubcentral === 'sin' && c.idSubcentral != null) return false;
      const count = abonadosPorCelda.get(c.id) ?? 0;
      if (filtroAbonados === 'con' && count === 0) return false;
      if (filtroAbonados === 'sin' && count > 0) return false;
      return true;
    });

    const num = (x: number | null, y: number | null): number => {
      if (x == null && y == null) return 0;
      if (x == null) return 1; // nulos al final en ambos sentidos
      if (y == null) return -1;
      return (x - y) * dirMul;
    };

    return [...filtradas].sort((a, b) => {
      switch (sort.key) {
        case 'id':
          return (a.id - b.id) * dirMul;
        case 'nombre':
          return a.nombre.localeCompare(b.nombre, 'es') * dirMul;
        case 'subcentral': {
          if (a.nombreSubcentral == null && b.nombreSubcentral == null) return 0;
          if (a.nombreSubcentral == null) return 1;
          if (b.nombreSubcentral == null) return -1;
          return a.nombreSubcentral.localeCompare(b.nombreSubcentral, 'es') * dirMul;
        }
        case 'capacidad':
          return num(a.capacidadCanales, b.capacidadCanales);
        case 'ocupacion':
          return num(
            ocupacionCelda(a, abonadosPorCelda.get(a.id) ?? 0),
            ocupacionCelda(b, abonadosPorCelda.get(b.id) ?? 0)
          );
        case 'abonados':
          return (
            ((abonadosPorCelda.get(a.id) ?? 0) - (abonadosPorCelda.get(b.id) ?? 0)) * dirMul
          );
      }
    });
  }, [celdas, abonadosPorCelda, busqueda, filtroCalibracion, filtroSubcentral, filtroAbonados, filtroMunicipio, filtroEstado, filtroEnergia, filtroRegistro, sort]);

  const paginacion = pageRange(page, pageSize, filas.length);
  const filasVisibles = filas.slice((paginacion.page - 1) * pageSize, (paginacion.page - 1) * pageSize + pageSize);

  useEffect(() => {
    setPage(1);
  }, [busqueda, filtroCalibracion, filtroSubcentral, filtroAbonados, filtroMunicipio, filtroEstado, filtroEnergia, filtroRegistro, setPage]);

  const hayFiltros =
    busqueda !== '' ||
    filtroCalibracion !== 'todas' ||
    filtroSubcentral !== 'todas' ||
    filtroAbonados !== 'todos' ||
    filtroMunicipio !== 'todas' ||
    filtroEstado !== 'todos' ||
    filtroRegistro !== 'todos' ||
    filtroEnergia !== 'todas';

  /** Celda seleccionada para el panel de detalle. */
  const detalle = detalleId != null ? (celdas.find(c => c.id === detalleId) ?? null) : null;

  const handleSort = (key: SortKey) => {
    setSort(prev => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  };

  /** Asignación inline de la subcentral de servicio (PATCH /cells/{id}/subcentral). */
  const asignarSubcentral = async (c: CeldaCrud, idSubcentral: number | null) => {
    setAssigningId(c.id);
    try {
      const { message } = await infraApi.asignarSubcentralACelda(c.id, idSubcentral);
      pushToast({ message, variant: 'success', durationMs: TOAST_DURATION.assign });
      invalidateCellsCache();
      await loadCeldas();
    } catch (e) {
      pushToast({ message: e instanceof Error ? e.message : 'Error al asignar subcentral', variant: 'error', durationMs: TOAST_DURATION.error });
      await loadCeldas(); // reverte el select al valor real
    } finally {
      setAssigningId(null);
    }
  };

  const openCreate = () => {
    // Sugerencia del siguiente RFP libre (max(id) + 1) para no pisar existentes.
    const siguiente = celdas.reduce((max, c) => Math.max(max, c.id), 0) + 1;
    setForm({
      ...EMPTY_FORM,
      id: siguiente,
      codigo: `RFP-${siguiente}`,
      zonaId: zonas[0] ? String(zonas[0].id) : '',
    });
    setEditingId(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (c: CeldaCrud) => {
    setForm({
      id: c.id,
      codigo: c.codigo,
      nombre: c.nombre,
      tecnologia: c.tecnologia ?? 'DECT-Link',
      descripcion: c.descripcion ?? '',
      rfp_modelo: c.rfpModelo ?? '',
      banda_frecuencia: c.bandaFrecuencia ?? '1880 - 1900 MHz (DECT GAP)',
      capacidad_canales: c.capacidadCanales?.toString() ?? '',
      radio_cobertura_km: c.radioCoberturaKm?.toString() ?? '',
      latitud: c.latitud?.toString() ?? '',
      longitud: c.longitud?.toString() ?? '',
      municipio: c.municipio === 'LA PAZ' ? 'LA PAZ' : 'EL ALTO',
      zonaId: c.zonaId?.toString() ?? '',
      direccion: c.direccion ?? '',
      capacidadAbonadosPrevista: c.capacidadAbonadosPrevista?.toString() ?? '',
      estado: (c.estado as CeldaFormData['estado']) ?? 'PLANEADA',
      estadoEnergia: (c.estadoEnergia as EstadoEnergia) ?? 'APAGADA',
      codigoDpi: c.codigoDpi ?? '',
      numeroMedidor: c.numeroMedidor ?? '',
      resistenciaTierraOhm: c.resistenciaTierraOhm?.toString() ?? '',
      rangosNumeracion: (c.rangosNumeracion ?? [])
        .map(r => `${r.desde}-${r.hasta}`)
        .join('|'),
      corrienteFlotanteA: c.corrienteFlotanteA?.toString() ?? '',
      corrienteCargaA: c.corrienteCargaA?.toString() ?? '',
      observaciones: c.observaciones ?? '',
    });
    setEditingId(c.id);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    const errorValidacion = validarFormCelda(form, editingId !== null);
    if (errorValidacion) {
      setFormError(errorValidacion);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const rangos = form.rangosNumeracion
        .split('|')
        .map(parte => parte.split('-').map(valor => Number(valor.trim())))
        .filter(parte => parte.length === 2 && Number.isFinite(parte[0]) && Number.isFinite(parte[1]))
        .map(([desde, hasta]) => ({ desde, hasta }));

      const body: Record<string, unknown> = {
        codigo: form.codigo.trim(),
        nombre: form.nombre.trim(),
        tecnologia: form.tecnologia.trim() || null,
        descripcion: form.descripcion.trim() || null,
        rfp_modelo: form.rfp_modelo.trim() || null,
        banda_frecuencia: form.banda_frecuencia.trim() || null,
        capacidad_canales: form.capacidad_canales ? Number(form.capacidad_canales) : null,
        radio_cobertura_km: form.radio_cobertura_km ? Number(form.radio_cobertura_km) : null,
        latitud: form.latitud ? Number(form.latitud) : null,
        longitud: form.longitud ? Number(form.longitud) : null,
        municipio: form.municipio,
        zona_id: form.zonaId ? Number(form.zonaId) : null,
        direccion: form.direccion.trim() || null,
        capacidad_abonados_prevista: form.capacidadAbonadosPrevista
          ? Number(form.capacidadAbonadosPrevista)
          : null,
        estado: form.estado,
        estado_energia: form.estadoEnergia,
        codigo_dpi: form.codigoDpi.trim() || null,
        numero_medidor: form.numeroMedidor.trim() || null,
        resistencia_tierra_ohm: form.resistenciaTierraOhm ? Number(form.resistenciaTierraOhm) : null,
        rangos_numeracion: rangos,
        corriente_flotante_a: form.corrienteFlotanteA ? Number(form.corrienteFlotanteA) : null,
        corriente_carga_a: form.corrienteCargaA ? Number(form.corrienteCargaA) : null,
        observaciones: form.observaciones.trim() || null,
      };

      if (editingId === null) {
        body.id = Number(form.id);
        const r = await api.createCelda(body);
        pushToast({ message: r.message, variant: 'success', durationMs: TOAST_DURATION.create });
      } else {
        const r = await api.updateCelda(editingId, body);
        pushToast({ message: r.message, variant: 'success', durationMs: TOAST_DURATION.edit });
      }
      setModalOpen(false);
      invalidateCellsCache();
      await loadCeldas();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const c = pendienteEliminar;
    if (!c) return;
    setPendienteEliminar(null);
    try {
      const r = await api.deleteCelda(c.id);
      setNotice(r.message);
      invalidateCellsCache();
      await loadCeldas();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar');
    }
  };

  const updateField = (field: keyof CeldaFormData, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  /** Barra de ocupación: ámbar sobre el umbral, rojo sobre capacidad, «—» sin capacidad. */
  const celdaOcupacion = (c: CeldaCrud) => {
    const count = abonadosPorCelda.get(c.id) ?? 0;
    const pct = ocupacionCelda(c, count);
    if (pct == null) {
      return (
        <span className='text-slate-600' title='Sin capacidad de canales declarada'>
          —
        </span>
      );
    }
    const sobre = pct > 100;
    const alerta = pct > UMBRAL_OCUPACION_ALERTA;
    const barra = sobre ? 'bg-rose-500' : alerta ? 'bg-amber-500' : 'bg-emerald-500';
    const texto = sobre ? 'text-rose-400' : alerta ? 'text-amber-400' : 'text-emerald-400';
    return (
      <div
        className='flex items-center gap-2 justify-end'
        title={`${count} de ${c.capacidadCanales} canales en uso (${pct}%)`}
      >
        <span className='font-mono text-[10px] text-slate-500'>
          {count}/{c.capacidadCanales}
        </span>
        <div className='w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden'>
          <div className={`h-full rounded-full ${barra}`} style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
        <span className={`font-mono text-[10px] w-9 text-right ${texto}`}>{pct}%</span>
      </div>
    );
  };

  const tituloVistaImpresion =
    modo === 'indicadores' ? 'Indicadores'
      : modo === 'registros' ? 'Registros'
        : modo === 'general' ? 'Listado general'
          : modo === 'tecnica' ? 'Detalle técnico'
            : 'Celdas RFP';

  const filtrosImpresion = [
    busqueda.trim() ? `Búsqueda: "${busqueda.trim()}"` : null,
    filtroMunicipio !== 'todas' ? `Municipio: ${filtroMunicipio}` : null,
    filtroEstado !== 'todos' ? `Estado: ${ETIQUETA_ESTADO[filtroEstado] ?? filtroEstado}` : null,
    filtroEnergia !== 'todas' ? `Energía: ${ETIQUETA_ENERGIA[filtroEnergia] ?? filtroEnergia}` : null,
    filtroCalibracion !== 'todas' ? `Calibración: ${filtroCalibracion === 'calibradas' ? 'Calibradas' : 'Sin calibrar'}` : null,
    filtroSubcentral !== 'todas' ? `Subcentral: ${filtroSubcentral === 'con' ? 'Con subcentral' : 'Sin subcentral'}` : null,
    filtroAbonados !== 'todos' ? `Abonados: ${filtroAbonados === 'con' ? 'Con abonados' : 'Sin abonados'}` : null,
    filtroRegistro !== 'todos' ? `Registro: ${filtroRegistro === 'reales' ? 'Reales' : 'Referencias'}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <div className='space-y-5 print:hidden'>
      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-bold text-white flex items-center gap-2'>
          <Radio className='w-5 h-5 text-brand-400' />
          Panel de Administración de Celdas (RFP)
        </h2>
        <div className='flex gap-2'>
          <Button variant='soft' size='sm' icon={RefreshCw} onClick={loadCeldas} disabled={loading}>
            Recargar
          </Button>
          {(modo === 'indicadores' || modo === 'registros' || modo === 'general' || modo === 'tecnica') && (
            <Button
              variant='soft'
              size='sm'
              icon={Printer}
              onClick={() => {
                setCeldaImprimir(null);
                setVistaImprimir(true);
                setTimeout(() => window.print(), 200);
              }}
            >
              Imprimir
            </Button>
          )}
          {escritura && (
            <Button variant='primary' size='sm' icon={Plus} onClick={openCreate}>
              Nueva Celda
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div className='rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300'>
          {notice}
        </div>
      )}
      {error && (
        <div className='rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-300'>
          {error}
        </div>
      )}

      {modo === 'indicadores' && (
        <div className='space-y-5'>
          {/* Franja de KPIs */}
          <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3'>
            <KpiTile label='Celdas totales' value={resumen.total} sub='RFP registradas' />
            <KpiTile label='Canales instalados' value={resumen.canalesInstalados} sub='capacidad agregada' />
            <KpiTile label='Abonados' value={resumen.abonados} sub='asignados a celdas' />
            <KpiTile
              label='Ocupación media'
              value={`${resumen.ocupacionPct}%`}
              sub={resumen.alertasOcupacion > 0
                ? `${resumen.alertasOcupacion} celda(s) con >${UMBRAL_OCUPACION_ALERTA}%`
                : `sin celdas sobre el ${UMBRAL_OCUPACION_ALERTA}%`}
              tone={resumen.alertasOcupacion > 0 ? 'text-amber-400' : 'text-emerald-400'}
            />
            <KpiTile
              label='Sin calibrar'
              value={resumen.sinCalibrar}
              sub='sin coordenadas GPS'
              tone={resumen.sinCalibrar > 0 ? 'text-rose-400' : 'text-emerald-400'}
            />
            <KpiTile
              label='Sin subcentral'
              value={resumen.sinSubcentral}
              sub='por asignar'
              tone={resumen.sinSubcentral > 0 ? 'text-amber-400' : 'text-emerald-400'}
            />
          </div>

          {/* Distribución de la planta */}
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            {([
              ['Por municipio', distribucion.municipios],
              ['Por estado', distribucion.estados],
              ['Por energía', distribucion.energias],
            ] as const).map(([titulo, filas]) => (
              <div key={titulo} className='rounded-xl border border-slate-700 bg-slate-900/60 p-4'>
                <h3 className='text-xs font-bold uppercase tracking-wider text-slate-400 mb-3'>{titulo}</h3>
                <ul className='space-y-2'>
                  {filas.map(([nombre, total]) => (
                    <li key={nombre} className='flex items-center justify-between text-xs'>
                      <span className='text-slate-300 truncate'>{nombre}</span>
                      <span className='font-mono font-bold text-white'>{total}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {onGoToTab && (
            <div className='flex flex-wrap gap-2'>
              {([
                ['celdas-registros', 'Ir a registros'],
                ['celdas-general', 'Ir al listado general'],
                ['celdas-tecnica', 'Ir al detalle técnico'],
                ...(escritura ? [['celdas-lote', 'Generar lote']] : []),
              ] as Array<[string, string]>).map(([tab, etiqueta]) => (
                <Button key={tab} variant='soft' size='sm' onClick={() => onGoToTab(tab)}>
                  {etiqueta}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {modo === 'lote' && (
        <div className='rounded-xl border border-slate-700 bg-slate-900/60 p-6 max-w-2xl space-y-4'>
          <div>
            <h3 className='text-lg font-bold text-white'>Generación de celdas por lote</h3>
            <p className='text-xs text-slate-400 mt-1'>
              Define municipio, zona, cantidad y centro geográfico; revisa y edita las filas sugeridas antes de guardar.
            </p>
          </div>
          {escritura ? (
            <Button variant='primary' size='sm' icon={Layers3} onClick={() => setLoteOpen(true)}>
              Abrir asistente de lote
            </Button>
          ) : (
            <p className='text-xs text-amber-400'>Requiere permisos de Jefatura para generar celdas.</p>
          )}
        </div>
      )}

      {/* Búsqueda (fila propia) + filtros; Registros reutiliza el listado existente sin tocar Listado general */}
      {mostrarListado && (
      <div className='space-y-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <Input
            dark
            size='sm'
            icon={Search}
            placeholder='Buscar por nombre, RFP, tecnología, DPI, medidor, ubicación…'
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            onClear={() => setBusqueda('')}
            aria-label='Buscar celdas'
            className='w-full sm:w-80 lg:w-96'
          />
          {hayFiltros && (
            <Button variant='ghost' size='sm' onClick={limpiarFiltros}>
              Limpiar filtros
            </Button>
          )}
          <span className='ml-auto text-xs text-slate-500 font-mono tabular-nums'>
            {filas.length} de {celdas.length} celdas
          </span>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
        <Select
          dark
          size='sm'
          value={filtroMunicipio}
          onChange={e => setFiltroMunicipio(e.target.value as 'todas' | 'EL ALTO' | 'LA PAZ')}
          aria-label='Filtrar por municipio'
        >
          <option value='todas'>Municipio: todos</option>
          <option value='EL ALTO'>El Alto</option>
          <option value='LA PAZ'>La Paz</option>
        </Select>
        <Select
          dark
          size='sm'
          value={filtroEstado}
          onChange={e => setFiltroEstado(e.target.value as 'todos' | EstadoCelda)}
          aria-label='Filtrar por estado'
        >
          <option value='todos'>Estado: todos</option>
          {ESTADOS_CELDA.map(estado => (
            <option key={estado} value={estado}>{ETIQUETA_ESTADO[estado]}</option>
          ))}
        </Select>
        <Select
          dark
          size='sm'
          value={filtroEnergia}
          onChange={e => setFiltroEnergia(e.target.value as 'todas' | EstadoEnergia)}
          aria-label='Filtrar por estado eléctrico'
        >
          <option value='todas'>Energía: todas</option>
          {ESTADOS_ENERGIA.map(opcion => (
            <option key={opcion} value={opcion}>{ETIQUETA_ENERGIA[opcion]}</option>
          ))}
        </Select>
        <Select
          dark
          size='sm'
          value={filtroRegistro}
          onChange={e => setFiltroRegistro(e.target.value as 'todos' | 'reales' | 'referencias')}
          aria-label='Filtrar por registro'
        >
          <option value='todos'>Registro: todos</option>
          <option value='reales'>Solo celdas reales</option>
          <option value='referencias'>Solo inexistentes</option>
        </Select>
        <Select
          dark
          size='sm'
          value={filtroCalibracion}
          onChange={e => setFiltroCalibracion(e.target.value as 'todas' | 'calibradas' | 'sin')}
          aria-label='Filtrar por calibración'
        >
          <option value='todas'>Calibración: todas</option>
          <option value='calibradas'>Solo calibradas</option>
          <option value='sin'>Sin calibrar</option>
        </Select>
        <Select
          dark
          size='sm'
          value={filtroSubcentral}
          onChange={e => setFiltroSubcentral(e.target.value as 'todas' | 'con' | 'sin')}
          aria-label='Filtrar por subcentral'
        >
          <option value='todas'>Subcentral: todas</option>
          <option value='con'>Con subcentral</option>
          <option value='sin'>Sin subcentral</option>
        </Select>
        <Select
          dark
          size='sm'
          value={filtroAbonados}
          onChange={e => setFiltroAbonados(e.target.value as 'todos' | 'con' | 'sin')}
          aria-label='Filtrar por abonados'
        >
          <option value='todos'>Abonados: todos</option>
          <option value='con'>Con abonados</option>
          <option value='sin'>Sin abonados</option>
        </Select>
        </div>
      </div>
      )}

      {/* Vista general: columnas esenciales para lectura rápida */}
      {mostrarTabla && vista === 'general' && (
        <div className='rounded-xl border border-slate-700 bg-slate-900/60 overflow-x-auto'>
          <table className='w-full text-xs'>
            <thead className='bg-slate-800/60 text-slate-300'>
              <tr>
                <th className='px-3 py-2 text-center'>N°</th>
                <Th label='Código' sortKey='id' current={sort.key} dir={sort.dir} onSort={handleSort} />
                <Th label='Nombre / Ubicación' sortKey='nombre' current={sort.key} dir={sort.dir} onSort={handleSort} />
                <th className='px-3 py-2 text-center'>Estado</th>
                <Th label='Usuarios' sortKey='abonados' current={sort.key} dir={sort.dir} onSort={handleSort} align='center' />
                <th className='px-3 py-2 text-center'>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filasVisibles.map((c, indice) => {
                const numero = (paginacion.page - 1) * pageSize + indice + 1;
                const count = abonadosPorCelda.get(c.id) ?? 0;
                return (
                  <tr key={c.id} className='border-t border-slate-800 hover:bg-slate-800/40 transition'>
                    <td className='px-3 py-2 text-center'>
                      <span className='block font-mono font-semibold tabular-nums text-slate-200'>{numero}</span>
                      <span className='block font-mono text-[10px] text-slate-500'>ID {c.id}</span>
                    </td>
                    <td className='px-3 py-2 text-center font-mono text-brand-300 whitespace-nowrap'>{c.codigo}</td>
                    <td className='px-3 py-2'>
                      <div className='font-semibold text-white'>{c.nombre}</div>
                      <div className='text-[10px] text-slate-500'>{c.municipio ?? '—'}</div>
                    </td>
                    <td className='px-3 py-2 text-center whitespace-nowrap'>
                      <span className={`inline-flex flex-col items-center gap-0.5 rounded-md border px-2 py-1 text-[10px] font-bold ${
                        c.estado === 'EN_SERVICIO'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-slate-700 bg-slate-800/60 text-slate-300'
                      }`}>
                        <span>{ETIQUETA_ESTADO[c.estado as EstadoCelda] ?? c.estado}</span>
                        <span className='text-[9px] font-normal text-slate-400'>{ETIQUETA_ENERGIA[c.estadoEnergia as EstadoEnergia] ?? c.estadoEnergia}</span>
                      </span>
                    </td>
                    <td className='px-3 py-2 text-center'>
                      <span className={`font-mono font-bold ${count > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                        {c.usuariosActuales ?? count}
                      </span>
                      {c.capacidadAbonadosPrevista != null && (
                        <span className='block text-[10px] text-slate-600'>/ {c.capacidadAbonadosPrevista} previstos</span>
                      )}
                    </td>
                    <td className='px-3 py-2 text-center whitespace-nowrap' onClick={e => e.stopPropagation()}>
                      <CeldaActions
                        celda={c}
                        puedeEditar={escritura}
                        puedeBorrar={borrado}
                        onVer={() => setDetalleId(c.id)}
                        onEditar={() => openEdit(c)}
                        onImprimir={() => { setVistaImprimir(false); setCeldaImprimir(c); setTimeout(() => window.print(), 200); }}
                        onPdf={() => void descargarFichaPdf(c)}
                        onHistorial={() => setDetalleId(c.id)}
                        onServidumbre={() => setServidumbreCelda(c)}
                        onCambiarEstado={() => setEstadoModalCelda(c)}
                        onBaja={() => setEstadoModalCelda(c)}
                        onEliminar={() => setPendienteEliminar(c)}
                      />
                    </td>
                  </tr>
                );
              })}
              {filasVisibles.length === 0 && !loading && (
                <tr><td colSpan={6} className='px-3 py-8 text-center text-slate-500'>Ninguna celda coincide con los filtros.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Vista específica / técnica: todos los campos del registro */}
      {mostrarTabla && vista === 'tecnica' && (
      <div className='rounded-xl border border-slate-700 bg-slate-900/60 overflow-x-auto'>
        <table className='w-full text-xs'>
          <thead className='bg-slate-800/60 text-slate-300'>
            <tr>
              <th className='px-3 py-2 text-center'>N°</th>
              <th className='px-3 py-2 text-center'>Código</th>
              <Th label='Nombre' sortKey='nombre' current={sort.key} dir={sort.dir} onSort={handleSort} />
              <th className='px-3 py-2 text-center'>Municipio / Zona</th>
              <th className='px-3 py-2 text-center'>Dirección</th>
              <th className='px-3 py-2 text-center'>Estado</th>
              <th className='px-3 py-2 text-center'>DPI</th>
              <th className='px-3 py-2 text-center'>Medidor</th>
              <th className='px-3 py-2 text-center'>Tierra (Ω)</th>
              <th className='px-3 py-2 text-center'>Flot / Carga</th>
              <th className='px-3 py-2 text-center'>Rangos</th>
              <th className='px-3 py-2 text-center'>Observaciones</th>
              <Th
                label='Subcentral'
                sortKey='subcentral'
                current={sort.key}
                dir={sort.dir}
                onSort={handleSort}
              />
              <th className='px-3 py-2 text-center'>Tecnología</th>
              <Th
                label='Capacidad'
                sortKey='capacidad'
                current={sort.key}
                dir={sort.dir}
                onSort={handleSort}
                align='center'
              />
              <Th
                label='Ocupación'
                sortKey='ocupacion'
                current={sort.key}
                dir={sort.dir}
                onSort={handleSort}
                align='center'
              />
              <th className='px-3 py-2 text-center'>Coordenadas</th>
              <Th
                label='Usuarios'
                sortKey='abonados'
                current={sort.key}
                dir={sort.dir}
                onSort={handleSort}
                align='center'
              />
              <th className='px-3 py-2 text-center'>Últ. modificación</th>
              <th className='px-3 py-2 text-right'>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filasVisibles.map((c, indice) => {
              const count = abonadosPorCelda.get(c.id) ?? 0;
              const numero = (paginacion.page - 1) * pageSize + indice + 1;
              return (
                <tr
                  key={c.id}
                  className='border-t border-slate-800 hover:bg-slate-800/40 transition'
                >
                  <td className='px-3 py-2 text-center'>
                    <span className='block font-mono font-semibold tabular-nums text-slate-200'>{numero}</span>
                    <span className='block font-mono text-[10px] text-slate-500'>ID {c.id}</span>
                  </td>
                  <td className='px-3 py-2 text-center font-mono text-slate-400 whitespace-nowrap'>{c.codigo}</td>
                  <td className='px-3 py-2 text-center text-white font-medium'>
                    <span>{c.nombre}</span>
                    {c.nombre.startsWith('CELDA INEXISTENTE') && (
                      <span className='mt-0.5 block text-[9px] font-bold uppercase tracking-wider text-slate-500'>
                        Sin registro
                      </span>
                    )}
                  </td>
                  <td className='px-3 py-2 text-center text-slate-400 whitespace-nowrap'>
                    <div>{c.municipio ?? '—'}</div>
                    <div className='text-[10px] text-slate-600'>{c.zona ?? '—'}</div>
                  </td>
                  <td className='px-3 py-2 text-center text-slate-400 text-[11px]'>
                    {c.direccion ?? '—'}
                  </td>
                  <td className='px-3 py-2 text-center whitespace-nowrap'>
                    <span className={`inline-flex flex-col items-center gap-0.5 rounded-md border px-2 py-1 text-[10px] font-bold ${
                      c.estado === 'EN_SERVICIO'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : c.estado === 'EN_MANTENIMIENTO'
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          : 'border-slate-700 bg-slate-800/60 text-slate-300'
                    }`}>
                      <span>{ETIQUETA_ESTADO[c.estado as EstadoCelda] ?? c.estado}</span>
                      <span className='text-[9px] font-normal text-slate-400'>
                        {ETIQUETA_ENERGIA[c.estadoEnergia as EstadoEnergia] ?? c.estadoEnergia}
                      </span>
                    </span>
                  </td>
                  <td className='px-3 py-2 text-center font-mono text-slate-300'>{c.codigoDpi ?? '—'}</td>
                  <td className='px-3 py-2 text-center font-mono text-slate-300'>{c.numeroMedidor ?? '—'}</td>
                  <td className='px-3 py-2 text-center text-slate-400'>
                    {c.resistenciaTierraOhm != null ? `${c.resistenciaTierraOhm} Ω` : '—'}
                  </td>
                  <td className='px-3 py-2 text-center text-slate-400 whitespace-nowrap'>
                    {c.corrienteFlotanteA != null ? `${c.corrienteFlotanteA} A` : '—'}
                    {' / '}
                    {c.corrienteCargaA != null ? `${c.corrienteCargaA} A` : (c.observaciones ?? '—')}
                  </td>
                  <td className='px-3 py-2 text-left'>
                    {(c.rangosNumeracion ?? []).length === 0 ? (
                      <span className='text-slate-600'>—</span>
                    ) : (
                      <span className='flex flex-col font-mono text-[10px] text-slate-400'>
                        {c.rangosNumeracion.map((rango, i) => (
                          <span key={i}>{rango.desde}–{rango.hasta}</span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className='px-3 py-2 text-center text-[10px] text-slate-500 whitespace-nowrap'>
                    {c.observaciones ?? '—'}
                  </td>
                  <td className='px-3 py-2' onClick={e => e.stopPropagation()}>
                    {escritura ? (
                      <Select
                        dark
                        size='sm'
                        value={c.idSubcentral ?? ''}
                        disabled={assigningId === c.id}
                        onChange={e =>
                          asignarSubcentral(c, e.target.value ? Number(e.target.value) : null)
                        }
                        aria-label={`Subcentral de ${c.nombre}`}
                        className='w-44'
                      >
                        <option value=''>— Sin asignar —</option>
                        {subcentrales
                          .filter(s => s.activo || s.id === c.idSubcentral)
                          .map(s => (
                            <option key={s.id} value={s.id}>
                              {s.codigo} · {s.nombre}
                            </option>
                          ))}
                      </Select>
                    ) : (
                      <span className={c.nombreSubcentral ? 'text-slate-300' : 'text-slate-600'}>
                        {c.nombreSubcentral ?? '—'}
                      </span>
                    )}
                  </td>
                  <td className='px-3 py-2 text-center text-slate-400'>
                    <div>{c.tecnologia ?? '—'}</div>
                    <div className='text-[10px] text-slate-600 whitespace-nowrap'>
                      {c.bandaFrecuencia ?? ''}
                    </div>
                  </td>
                  <td className='px-3 py-2 text-center text-slate-400'>
                    <div>{c.capacidadCanales != null ? `${c.capacidadCanales} ch` : '—'}</div>
                    <div className='text-[10px] text-slate-600'>
                      {c.radioCoberturaKm != null ? `${c.radioCoberturaKm} km` : 'sin cobertura'}
                    </div>
                  </td>
                  <td className='px-3 py-2 text-center'>{celdaOcupacion(c)}</td>
                  <td className='px-3 py-2 text-center text-slate-400 whitespace-nowrap'>
                    {c.latitud != null && c.longitud != null ? (
                      <span className='inline-flex items-center gap-1 text-emerald-400'>
                        <MapPin className='w-3 h-3' />
                        {c.latitud.toFixed(4)}, {c.longitud.toFixed(4)}
                      </span>
                    ) : (
                      <span className='text-slate-600'>Sin calibrar</span>
                    )}
                  </td>
                  <td className='px-3 py-2 text-center'>
                    <span className={`font-mono font-bold ${count > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {c.usuariosActuales ?? count}
                    </span>
                    {c.capacidadAbonadosPrevista != null && (
                      <span className='block text-[10px] text-slate-600'>/ {c.capacidadAbonadosPrevista} previstos</span>
                    )}
                  </td>
                  <td className='px-3 py-2 text-center text-slate-500 whitespace-nowrap'>
                    {c.updatedAt ? fechaLegible(c.updatedAt) : '—'}
                  </td>
                  <td className='px-3 py-2 text-center whitespace-nowrap' onClick={e => e.stopPropagation()}>
                    <CeldaActions
                      celda={c}
                      puedeEditar={escritura}
                      puedeBorrar={borrado}
                      onVer={() => setDetalleId(c.id)}
                      onEditar={() => openEdit(c)}
                      onImprimir={() => {
                        setVistaImprimir(false);
                        setCeldaImprimir(c);
                        setTimeout(() => window.print(), 200);
                      }}
                      onPdf={() => void descargarFichaPdf(c)}
                      onHistorial={() => setDetalleId(c.id)}
                      onServidumbre={() => setServidumbreCelda(c)}
                      onCambiarEstado={() => setEstadoModalCelda(c)}
                      onBaja={() => setEstadoModalCelda(c)}
                      onEliminar={() => setPendienteEliminar(c)}
                    />
                  </td>
                </tr>
              );
            })}
            {filas.length === 0 && !loading && (
              <tr>
                <td colSpan={20} className='px-3 py-8 text-center text-slate-500'>
                  {celdas.length === 0 ? (
                    <>
                      No hay celdas registradas. {escritura ? 'Crea una con el botón "Nueva Celda".' : ''}
                    </>
                  ) : (
                    <>
                      Ninguna celda coincide con la búsqueda o los filtros.{' '}
                      {hayFiltros && (
                        <button
                          type='button'
                          onClick={limpiarFiltros}
                          className='text-brand-400 hover:text-brand-300 underline'
                        >
                          Limpiar filtros
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {loading && (
          <div className='flex items-center justify-center py-6 text-slate-500 text-xs'>
            <RefreshCw className='w-4 h-4 animate-pulse mr-2' />
            Cargando celdas…
          </div>
        )}
      </div>
      )}

      {mostrarListado && (
        <TablePagination
          page={paginacion.page}
          pageSize={pageSize}
          total={filas.length}
          onPageChange={setPage}
          onPageSizeChange={size => {
            setPageSize(size);
            setPage(1);
          }}
        />
      )}

      {/* Panel de detalle de la celda (ficha + drill-down + historial) */}
      <Modal
        isOpen={detalleId != null}
        onClose={() => setDetalleId(null)}
        dark
        title={detalle ? `Celda RFP ${detalle.id} · ${detalle.nombre}` : 'Detalle de celda'}
        panelClassName='max-w-2xl p-6 max-h-[90vh] overflow-y-auto'
        footer={
          <div className='flex flex-wrap justify-end gap-2'>
            {onGoToTab && (
              <Button variant='soft' size='sm' icon={MapPin} onClick={() => onGoToTab('map')}>
                Ver en mapa
              </Button>
            )}
            {onOpenCelda && detalle && (
              <Button variant='soft' size='sm' icon={Users} onClick={() => {
                onOpenCelda(String(detalle.id));
                setDetalleId(null);
              }}>
                Ver abonados
              </Button>
            )}
            {escritura && detalle && (
              <Button variant='primary' size='sm' icon={Pencil} onClick={() => {
                setDetalleId(null);
                openEdit(detalle);
              }}>
                Editar
              </Button>
            )}
          </div>
        }
      >
        {detalle && (
          <div className='space-y-4'>
            {/* Ficha completa */}
            <div className='grid grid-cols-2 sm:grid-cols-3 gap-px bg-slate-800 rounded-lg overflow-hidden'>
              <DetalleTile label='Tecnología' value={detalle.tecnologia} />
              <DetalleTile label='Modelo RFP' value={detalle.rfpModelo} />
              <DetalleTile label='Banda' value={detalle.bandaFrecuencia} />
              <DetalleTile
                label='Capacidad'
                value={detalle.capacidadCanales != null ? `${detalle.capacidadCanales} canales` : null}
              />
              <DetalleTile
                label='Cobertura'
                value={detalle.radioCoberturaKm != null ? `${detalle.radioCoberturaKm} km` : null}
              />
              <DetalleTile label='Subcentral' value={detalle.nombreSubcentral} />
              <DetalleTile
                label='Estado'
                value={ETIQUETA_ESTADO[detalle.estado as EstadoCelda] ?? detalle.estado}
                tono={detalle.estado === 'EN_SERVICIO' ? 'ok' : 'warn'}
              />
              <DetalleTile
                label='Energía'
                value={ETIQUETA_ENERGIA[detalle.estadoEnergia as EstadoEnergia] ?? detalle.estadoEnergia}
                tono={detalle.estadoEnergia === 'ENCENDIDA' ? 'ok' : 'warn'}
              />
              <DetalleTile
                label='Coordenadas'
                value={
                  detalle.latitud != null && detalle.longitud != null
                    ? `${detalle.latitud.toFixed(4)}, ${detalle.longitud.toFixed(4)}`
                    : null
                }
                tono={detalle.latitud != null ? 'ok' : 'warn'}
                vacio='Sin calibrar'
              />
              <DetalleTile label='DPI' value={detalle.codigoDpi} />
              <DetalleTile label='N° medidor' value={detalle.numeroMedidor} />
              <DetalleTile
                label='Resistencia tierra'
                value={detalle.resistenciaTierraOhm != null ? `${detalle.resistenciaTierraOhm} Ω` : null}
              />
              <DetalleTile
                label='Corriente flotante'
                value={detalle.corrienteFlotanteA != null ? `${detalle.corrienteFlotanteA} A` : null}
              />
              <DetalleTile
                label='Corriente carga'
                value={detalle.corrienteCargaA != null ? `${detalle.corrienteCargaA} A` : detalle.observaciones ?? null}
              />
              <DetalleTile
                label='Abonados'
                value={String(abonadosPorCelda.get(detalle.id) ?? 0)}
                tono='ok'
              />
              <DetalleTile
                label='Ocupación'
                value={(() => {
                  const pct = ocupacionCelda(detalle, abonadosPorCelda.get(detalle.id) ?? 0);
                  return pct == null ? null : `${pct}%`;
                })()}
                tono={(() => {
                  const pct = ocupacionCelda(detalle, abonadosPorCelda.get(detalle.id) ?? 0);
                  if (pct == null) return 'muted';
                  return pct > UMBRAL_OCUPACION_ALERTA ? 'warn' : 'ok';
                })()}
                vacio='Sin capacidad'
              />
            </div>

            {detalle.descripcion && (
              <p className='text-xs text-slate-400'>{detalle.descripcion}</p>
            )}

            {detalle.rangosNumeracion?.length > 0 && (
              <div>
                <h4 className='text-xs font-bold uppercase tracking-wider text-slate-400 mb-2'>
                  Rangos de numeración
                </h4>
                <div className='flex flex-wrap gap-1.5'>
                  {detalle.rangosNumeracion.map((rango, indice) => (
                    <span key={indice} className='rounded border border-slate-700 bg-slate-950/60 px-2 py-1 font-mono text-[11px] text-brand-300'>
                      {rango.desde} – {rango.hasta}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Historial de cambios */}
            <div>
              <h4 className='text-xs font-bold uppercase tracking-wider text-slate-400 mb-2'>
                Historial de cambios
              </h4>
              <p className='text-[10px] text-slate-500 mb-2'>{APP_TIME_ZONE_NOTE}</p>
              {bitacoraLoading && (
                <div className='flex items-center gap-2 text-xs text-slate-500 py-2'>
                  <RefreshCw className='w-3.5 h-3.5 animate-pulse' />
                  Cargando historial…
                </div>
              )}
              {bitacoraError && (
                <div className='rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300'>
                  {bitacoraError}
                </div>
              )}
              {!bitacoraLoading && !bitacoraError && bitacora.length === 0 && (
                <p className='text-xs text-slate-600'>
                  Sin cambios registrados para esta celda.
                </p>
              )}
              {!bitacoraLoading && bitacora.length > 0 && (
                <ul className='space-y-2'>
                  {bitacora.map(e => {
                    const cambios = cambiosDeEntrada(e);
                    return (
                      <li
                        key={e.id}
                        className='rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2'
                      >
                        <div className='flex items-center justify-between gap-2 text-xs'>
                          <span className='font-semibold text-slate-200'>
                            {ACCION_LABEL[e.accion] ?? e.accion}
                          </span>
                          <span className='text-slate-500 font-mono text-[10px]'>
                            <span className='text-slate-600 font-sans'>Fecha:</span>{' '}
                            {fechaLegible(e.createdAt)}
                          </span>
                        </div>
                        <div className='mt-0.5 space-y-0.5 text-[11px]'>
                          <div className='text-slate-400'>
                            <span className='text-slate-500'>Operador:</span>{' '}
                            {e.operadorNombre ?? e.operadorEmail ?? e.operador ?? 'Sistema'}
                          </div>
                          {e.operadorNombre && e.operadorEmail && (
                            <div className='text-slate-500'>
                              <span className='text-slate-500'>Correo:</span>{' '}
                              <span className='text-slate-400'>{e.operadorEmail}</span>
                            </div>
                          )}
                        </div>
                        {cambios.length > 0 && (
                          <ul className='mt-1.5 space-y-0.5'>
                            {cambios.map(ch => (
                              <li key={ch.campo} className='text-[11px] text-slate-400'>
                                <span className='text-slate-500'>{ch.campo}:</span>{' '}
                                <span className='line-through text-slate-600'>{ch.antes}</span>
                                {' → '}
                                <span className='text-emerald-400'>{ch.despues}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmación de borrado (Modal propio, sin window.confirm) */}
      <Modal
        isOpen={pendienteEliminar != null}
        onClose={() => setPendienteEliminar(null)}
        dark
        title='Eliminar celda'
        panelClassName='max-w-md p-6'
        footer={
          <div className='flex justify-end gap-2'>
            <Button variant='ghost' size='sm' onClick={() => setPendienteEliminar(null)}>
              Cancelar
            </Button>
            <Button variant='primary' size='sm' icon={Trash2} onClick={handleDelete}>
              Eliminar definitivamente
            </Button>
          </div>
        }
      >
        {pendienteEliminar && (
          <div className='space-y-2 text-sm'>
            <p className='text-slate-300'>
              ¿Eliminar la celda <strong className='text-white'>{pendienteEliminar.nombre}</strong>{' '}
              (RFP <span className='font-mono'>{pendienteEliminar.id}</span>)?
            </p>
            <p className='text-xs text-slate-500'>
              Esta acción no se puede deshacer y queda registrada en la bitácora.
            </p>
          </div>
        )}
      </Modal>

      {/* Modal de crear/editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        dark
        title={editingId != null ? `Editar Celda RFP ${editingId}` : 'Nueva Celda'}
        panelClassName='max-w-4xl p-6 max-h-[90vh] overflow-y-auto'
        footer={
          <div className='flex justify-end gap-2'>
            <Button variant='ghost' size='sm' onClick={() => setModalOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button variant='primary' size='sm' onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        }
      >
        <div className='space-y-3'>
          {formError && (
            <div className='rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300'>
              {formError}
            </div>
          )}

          {/* ID (solo al crear) */}
          <div>
            <label className='block text-xs font-semibold text-slate-400 mb-1'>
              Número de RFP (ID) <span className='text-rose-400'>*</span>
            </label>
            <Input
              dark
              type='number'
              value={form.id || ''}
              onChange={e => updateField('id', e.target.value)}
              disabled={editingId !== null}
              placeholder='Ej: 20'
              aria-label='Número de RFP'
            />
            {editingId !== null && (
              <p className='text-[10px] text-slate-500 mt-1'>El ID no se puede cambiar al editar.</p>
            )}
          </div>

          <div>
            <label className='block text-xs font-semibold text-slate-400 mb-1'>
              Código de la celda <span className='text-rose-400'>*</span>
            </label>
            <Input
              dark
              value={form.codigo}
              onChange={e => updateField('codigo', e.target.value.toUpperCase())}
              placeholder='Ej: RFP-ELA-020'
              aria-label='Código de la celda'
            />
          </div>

          <div>
            <label className='block text-xs font-semibold text-slate-400 mb-1'>
              Nombre <span className='text-rose-400'>*</span>
            </label>
            <Input
              dark
              value={form.nombre}
              onChange={e => updateField('nombre', e.target.value)}
              placeholder='Ej: CELDA A-20 NUEVA'
              aria-label='Nombre de la celda'
            />
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Tecnología</label>
              <Input
                dark
                value={form.tecnologia}
                onChange={e => updateField('tecnologia', e.target.value)}
                placeholder='DECT-Link'
              />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Modelo RFP</label>
              <Input
                dark
                value={form.rfp_modelo}
                onChange={e => updateField('rfp_modelo', e.target.value)}
                placeholder='Siemens DECTlink RFP'
              />
            </div>
          </div>

          <div>
            <label className='block text-xs font-semibold text-slate-400 mb-1'>Descripción</label>
            <Input
              dark
              value={form.descripcion}
              onChange={e => updateField('descripcion', e.target.value)}
              placeholder='Estación base A-20 (Nueva zona)'
            />
          </div>

          <div>
            <label className='block text-xs font-semibold text-slate-400 mb-1'>Banda de frecuencia</label>
            <Input
              dark
              value={form.banda_frecuencia}
              onChange={e => updateField('banda_frecuencia', e.target.value)}
              placeholder='1880 - 1900 MHz (DECT GAP)'
            />
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Capacidad (canales)</label>
              <Input
                dark
                type='number'
                value={form.capacidad_canales}
                onChange={e => updateField('capacidad_canales', e.target.value)}
                placeholder='Ej: 120'
              />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Cobertura (km)</label>
              <Input
                dark
                type='number'
                step='0.1'
                value={form.radio_cobertura_km}
                onChange={e => updateField('radio_cobertura_km', e.target.value)}
                placeholder='Ej: 3.5'
              />
            </div>
          </div>

          {/* Perfil geográfico y cupo previsto */}
          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Municipio</label>
              <Select dark value={form.municipio} onChange={e => updateField('municipio', e.target.value)} aria-label='Municipio de la celda'>
                <option value='EL ALTO'>EL ALTO</option>
                <option value='LA PAZ'>LA PAZ</option>
              </Select>
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Zona</label>
              <Select dark value={form.zonaId} onChange={e => updateField('zonaId', e.target.value)} aria-label='Zona de la celda'>
                <option value=''>— Sin zona —</option>
                {zonas.map(z => <option key={z.id} value={z.id}>{z.nombre}</option>)}
              </Select>
            </div>
            <div className='sm:col-span-3'>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Dirección</label>
              <Input dark value={form.direccion} onChange={e => updateField('direccion', e.target.value)} placeholder='Ej. Av. 6 de Marzo N° 123' aria-label='Dirección de la celda' />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Cupo abonados previsto</label>
              <Input dark type='number' min={0} value={form.capacidadAbonadosPrevista} onChange={e => updateField('capacidadAbonadosPrevista', e.target.value)} placeholder='Ej: 120' aria-label='Cupo de abonados previsto' />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Estado</label>
              <Select dark value={form.estado} onChange={e => updateField('estado', e.target.value)} aria-label='Estado de la celda'>
                {ESTADOS_CELDA.map(estado => (
                  <option key={estado} value={estado}>{ETIQUETA_ESTADO[estado]}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Estado eléctrico</label>
              <Select dark value={form.estadoEnergia} onChange={e => updateField('estadoEnergia', e.target.value)} aria-label='Estado eléctrico de la celda'>
                {ESTADOS_ENERGIA.map(opcion => (
                  <option key={opcion} value={opcion}>{ETIQUETA_ENERGIA[opcion]}</option>
                ))}
              </Select>
            </div>
          </div>

          {/* Datos técnicos del listado real */}
          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Código DPI</label>
              <Input dark value={form.codigoDpi} onChange={e => updateField('codigoDpi', e.target.value)} placeholder='Ej: 6_5' aria-label='Código DPI' />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>N° de medidor</label>
              <Input dark value={form.numeroMedidor} onChange={e => updateField('numeroMedidor', e.target.value)} placeholder='Ej: 440846' aria-label='Número de medidor' />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Resistencia tierra (Ω)</label>
              <Input dark type='number' step='0.01' value={form.resistenciaTierraOhm} onChange={e => updateField('resistenciaTierraOhm', e.target.value)} placeholder='Ej: 24.9' aria-label='Resistencia de tierra' />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Corriente flotante (A)</label>
              <Input dark type='number' step='0.1' value={form.corrienteFlotanteA} onChange={e => updateField('corrienteFlotanteA', e.target.value)} placeholder='Ej: 1.4' aria-label='Corriente flotante' />
            </div>
            <div>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Corriente carga (A)</label>
              <Input dark type='number' step='0.1' value={form.corrienteCargaA} onChange={e => updateField('corrienteCargaA', e.target.value)} placeholder='Ej: 2.4 o vacío si S/AUTONOMIA' aria-label='Corriente de carga' />
            </div>
            <div className='sm:col-span-3'>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Rangos de numeración (desde-hasta, separados por |)</label>
              <Input dark value={form.rangosNumeracion} onChange={e => updateField('rangosNumeracion', e.target.value)} placeholder='Ej: 2806500-2806859|2808000-2808119' aria-label='Rangos de numeración' />
            </div>
            <div className='sm:col-span-3'>
              <label className='block text-xs font-semibold text-slate-400 mb-1'>Observaciones</label>
              <Input dark value={form.observaciones} onChange={e => updateField('observaciones', e.target.value)} placeholder='Ej: APAGADO, S/RECTIFICADOR…' aria-label='Observaciones de la celda' />
            </div>
          </div>

          <div className='space-y-2'>
            <label className='block text-xs font-semibold text-slate-400'>
              Coordenadas (clic en el mapa para fijar)
            </label>
            <CoordenadasMapa
              lat={form.latitud ? Number(form.latitud) : null}
              lng={form.longitud ? Number(form.longitud) : null}
              onPick={(la, lo) => {
                setForm(prev => ({ ...prev, latitud: la.toFixed(6), longitud: lo.toFixed(6) }));
              }}
            />
            <div className='grid grid-cols-2 gap-3'>
              <div>
                <label className='block text-xs font-semibold text-slate-400 mb-1'>Latitud</label>
                <Input
                  dark
                  type='number'
                  step='0.000001'
                  min='-90'
                  max='90'
                  value={form.latitud}
                  onChange={e => updateField('latitud', e.target.value)}
                  placeholder='Ej: -16.5210'
                />
              </div>
              <div>
                <label className='block text-xs font-semibold text-slate-400 mb-1'>Longitud</label>
                <Input
                  dark
                  type='number'
                  step='0.000001'
                  min='-180'
                  max='180'
                  value={form.longitud}
                  onChange={e => updateField('longitud', e.target.value)}
                  placeholder='Ej: -68.2350'
                />
              </div>
            </div>
            <p className='text-[10px] text-slate-600'>
              Rangos válidos: latitud −90…90, longitud −180…180. Bolivia: lat ≈ −16 a −22, lng ≈ −57 a −70.
            </p>
          </div>
        </div>
      </Modal>

      <CeldasLoteModal
        isOpen={loteOpen}
        onClose={() => setLoteOpen(false)}
        onSaved={message => {
          pushToast({ message, variant: 'success', durationMs: TOAST_DURATION.batch });
          invalidateCellsCache();
          void loadCeldas();
        }}
      />
      </div>

      <CambiarEstadoModal
        celda={estadoModalCelda}
        isOpen={estadoModalCelda != null}
        onClose={() => setEstadoModalCelda(null)}
        esSuperadmin={esSuperadmin}
        onSave={async (estado, motivo, estadoEnergia) => {
          const r = await api.cambiarEstadoCelda(estadoModalCelda!.id, estado, motivo, estadoEnergia);
          pushToast({
            message: r.message,
            variant: 'success',
            durationMs: esTerminal(estado) ? TOAST_DURATION.retire : TOAST_DURATION.state,
          });
          invalidateCellsCache();
          await loadCeldas();
          setEstadoModalCelda(null);
        }}
      />

      <ServidumbreModal
        isOpen={servidumbreCelda !== null}
        onClose={() => setServidumbreCelda(null)}
        celda={servidumbreCelda ? { id: servidumbreCelda.id, codigo: servidumbreCelda.codigo, nombre: servidumbreCelda.nombre } : null}
        canManage={can(operador, 'servitudes.manage')}
        notify={(message, variant = 'success') => pushToast({ message, variant, durationMs: variant === 'error' ? TOAST_DURATION.error : TOAST_DURATION.default })}
      />

      {vistaImprimir && !celdaImprimir && (
        <section className='hidden print:block bg-white text-slate-900 p-8 max-w-[1100px] mx-auto'>
          <PrintReportHeader
            system='Siemens DECTlink · Panel de Celdas RFP'
            title={tituloVistaImpresion}
            rightMeta={[`Total: ${modo === 'indicadores' ? resumen.total : filas.length} registro(s)`]}
          />

          {filtrosImpresion && modo !== 'indicadores' && (
            <p className='text-[11px] text-slate-600 mb-3'><span className='font-semibold'>Filtros:</span> {filtrosImpresion}</p>
          )}

          {modo === 'indicadores' && (
            <div className='space-y-4'>
              <div className='grid grid-cols-3 gap-3 text-sm'>
                {[
                  ['Celdas totales', String(resumen.total)],
                  ['Canales instalados', String(resumen.canalesInstalados)],
                  ['Abonados', String(resumen.abonados)],
                  ['Ocupación media', `${resumen.ocupacionPct}%`],
                  ['Sin calibrar', String(resumen.sinCalibrar)],
                  ['Sin subcentral', String(resumen.sinSubcentral)],
                ].map(([label, value]) => (
                  <div key={label} className='border border-slate-300 rounded p-2 print-avoid-break'>
                    <div className='text-[10px] uppercase tracking-wider text-slate-500'>{label}</div>
                    <div className='text-lg font-bold font-mono'>{value}</div>
                  </div>
                ))}
              </div>
              <div className='grid grid-cols-3 gap-3 text-xs'>
                {([
                  ['Por municipio', distribucion.municipios],
                  ['Por estado', distribucion.estados],
                  ['Por energía', distribucion.energias],
                ] as const).map(([titulo, items]) => (
                  <div key={titulo} className='border border-slate-300 rounded p-2 print-avoid-break'>
                    <h3 className='font-bold text-[11px] uppercase tracking-wider text-slate-600 mb-2'>{titulo}</h3>
                    <ul className='space-y-1'>
                      {items.map(([nombre, total]) => (
                        <li key={nombre} className='flex justify-between gap-2'><span>{nombre}</span><span className='font-mono font-semibold'>{total}</span></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {modo !== 'indicadores' && modo !== 'lote' && (() => {
            const columnasImpresion = vista === 'tecnica'
              ? ['#', 'ID', 'Código', 'Nombre', 'Estado', 'Energía', 'Municipio', 'Zona', 'Subcentral', 'Lat', 'Lon', 'Canales', 'Abon.', 'DPI', 'Medidor', 'Res.Ω', 'Rangos']
              : ['#', 'ID', 'Código', 'Nombre', 'Subcentral', 'Estado', 'Municipio', 'Capacidad', 'Ocupación', 'Usuarios'];
            return (
              <table className='w-full text-[10px] border-collapse'>
                <thead>
                  <tr className='border-b border-slate-400'>
                    {columnasImpresion.map(h => (
                      <th key={h} className='text-left py-1 pr-2 font-semibold text-slate-700'>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filas.map((c, idx) => {
                    const count = abonadosPorCelda.get(c.id) ?? 0;
                    const pct = ocupacionCelda(c, count);
                    const rangos = (c.rangosNumeracion ?? []).map(r => `${r.desde}-${r.hasta}`).join(' | ') || '—';
                    const comun = [
                      String(idx + 1),
                      String(c.id),
                      c.codigo ?? '—',
                      c.nombre,
                    ];
                    const celdas = vista === 'tecnica'
                      ? [
                          ...comun,
                          ETIQUETA_ESTADO[c.estado as EstadoCelda] ?? c.estado,
                          ETIQUETA_ENERGIA[c.estadoEnergia as EstadoEnergia] ?? c.estadoEnergia,
                          c.municipio ?? '—',
                          c.zona ?? '—',
                          c.nombreSubcentral ?? '—',
                          c.latitud?.toFixed(5) ?? '—',
                          c.longitud?.toFixed(5) ?? '—',
                          c.capacidadCanales != null ? String(c.capacidadCanales) : '—',
                          c.capacidadAbonadosPrevista != null ? String(c.capacidadAbonadosPrevista) : '—',
                          c.codigoDpi ?? '—',
                          c.numeroMedidor ?? '—',
                          c.resistenciaTierraOhm != null ? String(c.resistenciaTierraOhm) : '—',
                          rangos,
                        ]
                      : [
                          ...comun,
                          c.nombreSubcentral ?? '—',
                          ETIQUETA_ESTADO[c.estado as EstadoCelda] ?? c.estado,
                          c.municipio ?? '—',
                          c.capacidadCanales != null ? String(c.capacidadCanales) : '—',
                          pct != null ? `${count}/${c.capacidadCanales} (${pct}%)` : '—',
                          String(count),
                        ];
                    return (
                      <tr key={c.id} className='border-b border-slate-200 align-top print-avoid-break'>
                        {celdas.map((val, i) => (
                          <td key={i} className='py-1 pr-2'>{val}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            );
          })()}

          <PrintReportFooter user={operador?.email} />
        </section>
      )}

      {celdaImprimir && (
        <section className='hidden print:block bg-white text-slate-900 p-10 max-w-3xl mx-auto'>
          <PrintReportHeader
            system='Siemens DECTlink · Panel de Celdas RFP'
            title={`Ficha de celda: ${celdaImprimir.nombre}`}
            rightMeta={[`RFP/ID: ${celdaImprimir.id}`, `Código: ${celdaImprimir.codigo}`]}
          />
          <dl className='grid grid-cols-2 gap-3 text-sm border border-slate-300 rounded p-4 print-avoid-break'>
            <div><dt className='text-xs text-slate-500'>RFP / ID</dt><dd className='font-mono'>{celdaImprimir.id}</dd></div>
            <div><dt className='text-xs text-slate-500'>Código</dt><dd className='font-mono'>{celdaImprimir.codigo}</dd></div>
            <div><dt className='text-xs text-slate-500'>Número / municipio</dt><dd>{celdaImprimir.numeroCelda ?? '—'} · {celdaImprimir.municipio ?? '—'}</dd></div>
            <div><dt className='text-xs text-slate-500'>Estado</dt><dd>{ETIQUETA_ESTADO[celdaImprimir.estado as EstadoCelda] ?? celdaImprimir.estado} · {ETIQUETA_ENERGIA[celdaImprimir.estadoEnergia as EstadoEnergia] ?? celdaImprimir.estadoEnergia}</dd></div>
            <div><dt className='text-xs text-slate-500'>Zona / dirección</dt><dd>{celdaImprimir.zona ?? '—'} · {celdaImprimir.direccion ?? '—'}</dd></div>
            <div><dt className='text-xs text-slate-500'>Coordenadas</dt><dd>{celdaImprimir.latitud != null ? `${celdaImprimir.latitud}, ${celdaImprimir.longitud}` : 'Sin calibrar'}</dd></div>
            <div><dt className='text-xs text-slate-500'>Capacidad</dt><dd>{celdaImprimir.capacidadCanales ?? '—'} canales · {celdaImprimir.capacidadAbonadosPrevista ?? '—'} abonados previstos</dd></div>
            <div><dt className='text-xs text-slate-500'>Usuarios actuales</dt><dd>{celdaImprimir.usuariosActuales ?? 0}</dd></div>
            <div><dt className='text-xs text-slate-500'>DPI / medidor</dt><dd>{celdaImprimir.codigoDpi ?? '—'} · {celdaImprimir.numeroMedidor ?? '—'}</dd></div>
            <div><dt className='text-xs text-slate-500'>Resistencia tierra</dt><dd>{celdaImprimir.resistenciaTierraOhm != null ? `${celdaImprimir.resistenciaTierraOhm} Ω` : '—'}</dd></div>
            <div><dt className='text-xs text-slate-500'>Flotante / carga</dt><dd>{celdaImprimir.corrienteFlotanteA ?? '—'} A / {celdaImprimir.corrienteCargaA ?? (celdaImprimir.observaciones ?? '—')}</dd></div>
            <div className='col-span-2'><dt className='text-xs text-slate-500'>Rangos de numeración</dt><dd className='font-mono text-xs'>{(celdaImprimir.rangosNumeracion ?? []).map(r => `${r.desde}-${r.hasta}`).join(' | ') || '—'}</dd></div>
          </dl>
          <PrintReportFooter user={operador?.email} />
        </section>
      )}

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

/** Tile de la ficha del panel de detalle. */
function DetalleTile({
  label,
  value,
  tono = 'normal',
  vacio = '—',
}: {
  label: string;
  value: string | null;
  tono?: 'normal' | 'ok' | 'warn' | 'muted';
  vacio?: string;
}) {
  const color =
    tono === 'ok'
      ? 'text-emerald-400'
      : tono === 'warn'
        ? 'text-amber-400'
        : tono === 'muted'
          ? 'text-slate-500'
          : 'text-slate-200';
  return (
    <div className='bg-slate-900/60 px-3 py-2.5'>
      <div className='text-[10px] text-slate-500 uppercase tracking-wider mb-1'>{label}</div>
      <div className={`text-sm font-semibold ${color}`}>{value ?? vacio}</div>
    </div>
  );
}
