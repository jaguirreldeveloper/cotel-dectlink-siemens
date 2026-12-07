import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileBarChart2, Printer, RefreshCw } from 'lucide-react';
import type { Operador } from '@/features/auth/types';
import type { EnrichedSubscriberRecord } from '@/entities/subscriber/types';
import { PrintReportFooter, PrintReportRunningHeader } from '@/shared/ui/PrintReport';
import { formatAuditDateTime, formatDateTime } from '@/shared/utils/datetime';
import { apiFetch } from '@/shared/utils/apiFetch';
import { fetchAuditLogsForReport, fetchCellsForReport, fetchServidumbresForReport, type CellReportRow, type ServidumbreReportRow } from './api';
import type { AuditLogRow, ReportType } from './types';

interface ReportsViewProps {
  operador?: Operador | null;
  records: EnrichedSubscriberRecord[];
}

const REPORTES: Array<{ id: ReportType; label: string; description: string }> = [
  { id: 'celdas', label: 'Celdas RFP (filtrado)', description: 'Listado general/técnico de celdas con filtros y totales.' },
  { id: 'abonados', label: 'Abonados (filtrado)', description: 'Padrón de abonados filtrado por zona, celda, estado y búsqueda.' },
  { id: 'auditoria', label: 'Auditoría', description: 'Bitácora de operaciones con filtros por fecha, técnico y texto.' },
  { id: 'servidumbres', label: 'Servidumbres / Contratos', description: 'Contratos de servidumbre por celda, vigencia, montos y estado de pagos.' },
];

const ETIQUETA_ESTADO: Record<string, string> = {
  ACTIVA: 'Activa', EN_MANTENIMIENTO: 'Mantenimiento', FUERA_SERVICIO: 'Fuera serv.', PLANIFICADA: 'Planificada', BAJA: 'Baja',
};
const ETIQUETA_ENERGIA: Record<string, string> = {
  OK: 'OK', SIN_ENERGIA: 'Sin energía', ENERGIA_RESPALDO: 'Respaldo', DESCONOCIDO: 'Desconocido',
};

function normalizar(txt: string): string {
  return txt.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function ReportsView({ operador, records }: ReportsViewProps) {
  const [tipo, setTipo] = useState<ReportType>('celdas');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cells, setCells] = useState<CellReportRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [servidumbres, setServidumbres] = useState<ServidumbreReportRow[]>([]);
  const [vistaCeldas, setVistaCeldas] = useState<'general' | 'tecnica'>('general');

  // Filtros celdas
  const [cEstado, setCEstado] = useState('');
  const [cEnergia, setCEnergia] = useState('');
  const [cMunicipio, setCMunicipio] = useState('');
  const [cBusqueda, setCBusqueda] = useState('');

  // Filtros abonados
  const [aZona, setAZona] = useState('');
  const [aCelda, setACelda] = useState('');
  const [aEstado, setAEstado] = useState('');
  const [aBusqueda, setABusqueda] = useState('');

  // Filtros auditoría
  const [auDesde, setAuDesde] = useState('');
  const [auHasta, setAuHasta] = useState('');
  const [auTecnico, setAuTecnico] = useState('');
  const [auBusqueda, setAuBusqueda] = useState('');

  const [printStamp, setPrintStamp] = useState<string | null>(null);

  const cargar = useCallback(async (reportType: ReportType) => {
    setLoading(true);
    setError(null);
    try {
      if (reportType === 'celdas') setCells(await fetchCellsForReport());
      if (reportType === 'auditoria') setLogs(await fetchAuditLogsForReport());
      if (reportType === 'servidumbres') setServidumbres(await fetchServidumbresForReport());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar datos del reporte');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void cargar(tipo); }, [tipo, cargar]);

  useEffect(() => {
    const clear = () => setPrintStamp(null);
    window.addEventListener('afterprint', clear);
    return () => window.removeEventListener('afterprint', clear);
  }, []);

  const abonadosPorCelda = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of records) {
      const key = r.celda || r.celdaNombre || '';
      if (!key) continue;
      m.set(key, (m.get(key) ?? 0) + 1);
    }
    return m;
  }, [records]);

  const celdasFiltradas = useMemo(() => {
    const q = normalizar(cBusqueda.trim());
    return cells.filter(c => {
      if (cEstado && c.estado !== cEstado) return false;
      if (cEnergia && c.estadoEnergia !== cEnergia) return false;
      if (cMunicipio && (c.municipio ?? '') !== cMunicipio) return false;
      if (q) {
        const hay = normalizar([c.codigo, c.nombre, c.municipio, c.zona, c.nombreSubcentral].filter(Boolean).join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cells, cEstado, cEnergia, cMunicipio, cBusqueda]);

  const abonadosFiltrados = useMemo(() => {
    const q = normalizar(aBusqueda.trim());
    return records.filter(r => {
      if (aZona && r.normalizedZona !== aZona && r.zona !== aZona) return false;
      if (aCelda && r.celda !== aCelda && r.celdaNombre !== aCelda) return false;
      if (aEstado && r.estadoOperativo !== aEstado) return false;
      if (q) {
        const hay = normalizar([String(r.nro), r.numero, r.nombre, r.direccion, r.celda, r.celdaNombre, r.zona].filter(Boolean).join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, aZona, aCelda, aEstado, aBusqueda]);

  const logsFiltrados = useMemo(() => {
    const q = normalizar(auBusqueda.trim());
    const desde = auDesde ? new Date(`${auDesde}T00:00:00`).getTime() : null;
    const hasta = auHasta ? new Date(`${auHasta}T23:59:59.999`).getTime() : null;
    return logs.filter(l => {
      const t = new Date(l.timestamp).getTime();
      if (desde !== null && t < desde) return false;
      if (hasta !== null && t > hasta) return false;
      if (auTecnico && !(l.tecnico ?? '').toLowerCase().includes(auTecnico.toLowerCase())) return false;
      if (q) {
        const hay = normalizar([String(l.abonadoNro), l.estadoAnterior, l.nuevoEstado, l.detalle, l.tecnico].filter(Boolean).join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, auDesde, auHasta, auTecnico, auBusqueda]);

  const municipios = useMemo(() => Array.from(new Set(cells.map(c => c.municipio).filter(Boolean) as string[])).sort(), [cells]);
  const zonas = useMemo(() => Array.from(new Set(records.map(r => r.normalizedZona || r.zona).filter(Boolean))).sort(), [records]);
  const celdasOpts = useMemo(() => Array.from(new Set(records.map(r => r.celda).filter(Boolean))).sort(), [records]);
  const estadosAbonado = useMemo(() => Array.from(new Set(records.map(r => r.estadoOperativo).filter(Boolean))).sort(), [records]);

  const imprimir = () => {
    setPrintStamp(formatDateTime(new Date()));
    setTimeout(() => window.print(), 150);
  };

  const descargarPdf = async () => {
    setError(null);
    try {
      const params = new URLSearchParams();
      if (tipo === 'celdas') {
        if (cEstado) params.set('estado', cEstado);
        if (cEnergia) params.set('energia', cEnergia);
        if (cMunicipio) params.set('municipio', cMunicipio);
        if (cBusqueda.trim()) params.set('busqueda', cBusqueda.trim());
        params.set('vista', vistaCeldas);
      } else if (tipo === 'abonados') {
        if (aZona) params.set('zona', aZona);
        if (aCelda) params.set('celda', aCelda);
        if (aEstado) params.set('estado', aEstado);
        if (aBusqueda.trim()) params.set('busqueda', aBusqueda.trim());
      } else if (tipo === 'auditoria') {
        if (auDesde) params.set('desde', auDesde);
        if (auHasta) params.set('hasta', auHasta);
        if (auTecnico.trim()) params.set('tecnico', auTecnico.trim());
        if (auBusqueda.trim()) params.set('busqueda', auBusqueda.trim());
      }
      const qs = params.toString();
      const res = await apiFetch(`/api/reports/${tipo}/pdf${qs ? `?${qs}` : ''}`);
      if (!res.ok) {
        let msg = 'No se pudo generar el PDF del reporte.';
        try { const j = await res.json(); msg = j?.message || j?.error || msg; } catch { /* ignore */ }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al generar PDF');
    }
  };

  const tituloReporte = REPORTES.find(r => r.id === tipo)?.label ?? 'Reporte';
  const filtrosResumen = tipo === 'celdas'
    ? [cEstado && `Estado: ${ETIQUETA_ESTADO[cEstado] ?? cEstado}`, cEnergia && `Energía: ${ETIQUETA_ENERGIA[cEnergia] ?? cEnergia}`, cMunicipio && `Municipio: ${cMunicipio}`, cBusqueda && `Búsqueda: ${cBusqueda}`, `Vista: ${vistaCeldas}`].filter(Boolean).join(' · ') || 'Sin filtros'
    : tipo === 'abonados'
      ? [aZona && `Zona: ${aZona}`, aCelda && `Celda: ${aCelda}`, aEstado && `Estado: ${aEstado}`, aBusqueda && `Búsqueda: ${aBusqueda}`].filter(Boolean).join(' · ') || 'Sin filtros'
      : tipo === 'auditoria'
        ? [auDesde && `Desde: ${auDesde}`, auHasta && `Hasta: ${auHasta}`, auTecnico && `Técnico: ${auTecnico}`, auBusqueda && `Búsqueda: ${auBusqueda}`].filter(Boolean).join(' · ') || 'Sin filtros'
        : 'Resumen general de contratos de servidumbre';

  const totalFilas = tipo === 'celdas' ? celdasFiltradas.length : tipo === 'abonados' ? abonadosFiltrados.length : tipo === 'auditoria' ? logsFiltrados.length : servidumbres.length;

  return (
    <div className='space-y-4'>
      <section className='print:hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div>
            <h2 className='text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2'><FileBarChart2 className='w-5 h-5 text-violet-500' />Centro de Reportes</h2>
            <p className='text-sm text-slate-500 mt-1'>Reportes predefinidos con filtros, vista previa e impresión/PDF.</p>
          </div>
          <div className='flex gap-2'>
            <button type='button' onClick={() => void cargar(tipo)} className='inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800'><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Actualizar</button>
            <button type='button' onClick={imprimir} className='inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800'><Printer className='w-4 h-4' />Imprimir</button>
            <button type='button' onClick={() => void descargarPdf()} className='inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-600 text-white text-sm hover:bg-violet-700'><Download className='w-4 h-4' />Descargar PDF</button>
          </div>
        </div>

        <div className='mt-4 grid gap-3 md:grid-cols-3'>
          {REPORTES.map(r => (
            <button key={r.id} type='button' onClick={() => setTipo(r.id)} className={`text-left rounded-xl border p-3 transition ${tipo === r.id ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/30' : 'border-slate-200 dark:border-slate-700 hover:border-violet-300'}`}>
              <div className='font-semibold text-sm text-slate-900 dark:text-white'>{r.label}</div>
              <div className='text-xs text-slate-500 mt-1'>{r.description}</div>
            </button>
          ))}
        </div>

        <div className='mt-4 rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3'>
          <div className='text-sm font-semibold text-slate-700 dark:text-slate-200'>Filtros</div>
          {tipo === 'celdas' && (
            <div className='grid gap-3 md:grid-cols-5'>
              <select value={cEstado} onChange={e => setCEstado(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value=''>Estado (todos)</option>{Object.entries(ETIQUETA_ESTADO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select value={cEnergia} onChange={e => setCEnergia(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value=''>Energía (todas)</option>{Object.entries(ETIQUETA_ENERGIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select value={cMunicipio} onChange={e => setCMunicipio(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value=''>Municipio (todos)</option>{municipios.map(m => <option key={m} value={m}>{m}</option>)}</select>
              <select value={vistaCeldas} onChange={e => setVistaCeldas(e.target.value as 'general' | 'tecnica')} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value='general'>Vista general</option><option value='tecnica'>Vista técnica</option></select>
              <input value={cBusqueda} onChange={e => setCBusqueda(e.target.value)} placeholder='Buscar código, nombre...' className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm' />
            </div>
          )}
          {tipo === 'abonados' && (
            <div className='grid gap-3 md:grid-cols-4'>
              <select value={aZona} onChange={e => setAZona(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value=''>Zona (todas)</option>{zonas.map(z => <option key={z} value={z}>{z}</option>)}</select>
              <select value={aCelda} onChange={e => setACelda(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value=''>Celda (todas)</option>{celdasOpts.map(c => <option key={c} value={c}>{c}</option>)}</select>
              <select value={aEstado} onChange={e => setAEstado(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm'><option value=''>Estado (todos)</option>{estadosAbonado.map(s => <option key={s} value={s}>{s}</option>)}</select>
              <input value={aBusqueda} onChange={e => setABusqueda(e.target.value)} placeholder='Buscar nro, nombre, dirección...' className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm' />
            </div>
          )}
          {tipo === 'auditoria' && (
            <div className='grid gap-3 md:grid-cols-4'>
              <input type='date' value={auDesde} onChange={e => setAuDesde(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm' />
              <input type='date' value={auHasta} onChange={e => setAuHasta(e.target.value)} className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm' />
              <input value={auTecnico} onChange={e => setAuTecnico(e.target.value)} placeholder='Técnico / usuario' className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm' />
              <input value={auBusqueda} onChange={e => setAuBusqueda(e.target.value)} placeholder='Buscar detalle, estado...' className='rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm' />
            </div>
          )}
          {error && <div className='text-sm text-red-600'>{error}</div>}
        </div>

        <div className='mt-4 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden'>
          <div className='px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 flex justify-between gap-2'>
            <span>Vista previa: <strong className='text-slate-900 dark:text-white'>{tituloReporte}</strong></span>
            <span>Total: <strong className='text-slate-900 dark:text-white'>{totalFilas}</strong> registro(s)</span>
          </div>
          <div className='overflow-auto max-h-[60vh]'>
            {tipo === 'celdas' && (
              <table className='w-full text-xs border-collapse'>
                <thead className='bg-slate-100 dark:bg-slate-800 sticky top-0'>
                  <tr>{(vistaCeldas === 'tecnica' ? ['#','Código','Nombre','Estado','Energía','Municipio','Zona','Subcentral','Lat','Lon','Canales','Abon.','DPI','Medidor','Res.Ω','Rangos'] : ['#','Código','Nombre','Subcentral','Estado','Municipio','Capacidad','Ocupación','Usuarios']).map(h => <th key={h} className='text-left px-3 py-2 font-semibold text-slate-700 dark:text-slate-200'>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {celdasFiltradas.map((c, idx) => {
                    const countByCode = abonadosPorCelda.get(c.codigo ?? '') ?? 0;
                    const countByName = c.nombre ? (abonadosPorCelda.get(c.nombre) ?? 0) : 0;
                    const countFinal = Math.max(countByCode, countByName);
                    const pct = c.capacidadCanales ? `${countFinal}/${c.capacidadCanales} (${Math.round((countFinal / c.capacidadCanales) * 100)}%)` : '—';
                    const rangos = (c.rangosNumeracion ?? []).map(r => `${r.desde}-${r.hasta}`).join(' | ') || '—';
                    const cols = vistaCeldas === 'tecnica'
                      ? [idx + 1, c.codigo ?? '—', c.nombre, ETIQUETA_ESTADO[c.estado] ?? c.estado, ETIQUETA_ENERGIA[c.estadoEnergia] ?? c.estadoEnergia, c.municipio ?? '—', c.zona ?? '—', c.nombreSubcentral ?? '—', c.latitud?.toFixed(5) ?? '—', c.longitud?.toFixed(5) ?? '—', c.capacidadCanales ?? '—', c.capacidadAbonadosPrevista ?? '—', c.codigoDpi ?? '—', c.numeroMedidor ?? '—', c.resistenciaTierraOhm ?? '—', rangos]
                      : [idx + 1, c.codigo ?? '—', c.nombre, c.nombreSubcentral ?? '—', ETIQUETA_ESTADO[c.estado] ?? c.estado, c.municipio ?? '—', c.capacidadCanales ?? '—', pct, countFinal];
                    return <tr key={c.id} className='border-t border-slate-200 dark:border-slate-700 align-top'>{cols.map((v, i) => <td key={i} className='px-3 py-2 text-slate-700 dark:text-slate-300'>{String(v)}</td>)}</tr>;
                  })}
                  {!loading && celdasFiltradas.length === 0 && <tr><td colSpan={16} className='px-3 py-6 text-center text-slate-500'>Sin registros para los filtros seleccionados.</td></tr>}
                </tbody>
              </table>
            )}
            {tipo === 'abonados' && (
              <table className='w-full text-xs border-collapse'>
                <thead className='bg-slate-100 dark:bg-slate-800 sticky top-0'>
                  <tr>{['#','Nro','Número','Nombre','Dirección','Zona','Celda','Estado Op.','Estado','FAU','Señal'].map(h => <th key={h} className='text-left px-3 py-2 font-semibold text-slate-700 dark:text-slate-200'>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {abonadosFiltrados.map((r, idx) => (
                    <tr key={`${r.nro}-${idx}`} className='border-t border-slate-200 dark:border-slate-700 align-top'>
                      {[idx + 1, r.nro, r.numero, r.nombre, r.direccion, r.normalizedZona || r.zona || '—', r.celda || r.celdaNombre || '—', r.estadoOperativo || '—', r.estado || '—', r.fauModel || '—', r.signalDect || '—'].map((v, i) => <td key={i} className='px-3 py-2 text-slate-700 dark:text-slate-300'>{String(v)}</td>)}
                    </tr>
                  ))}
                  {!loading && abonadosFiltrados.length === 0 && <tr><td colSpan={11} className='px-3 py-6 text-center text-slate-500'>Sin registros para los filtros seleccionados.</td></tr>}
                </tbody>
              </table>
            )}
            {tipo === 'auditoria' && (
              <table className='w-full text-xs border-collapse'>
                <thead className='bg-slate-100 dark:bg-slate-800 sticky top-0'>
                  <tr>{['#','Fecha (UTC-4)','Abonado','Estado anterior','Nuevo estado','Técnico','Detalle'].map(h => <th key={h} className='text-left px-3 py-2 font-semibold text-slate-700 dark:text-slate-200'>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {logsFiltrados.map((l, idx) => (
                    <tr key={l.id} className='border-t border-slate-200 dark:border-slate-700 align-top'>
                      {[idx + 1, formatAuditDateTime(l.timestamp), l.abonadoNro, l.estadoAnterior ?? '—', l.nuevoEstado ?? '—', l.tecnico ?? '—', l.detalle ?? '—'].map((v, i) => <td key={i} className='px-3 py-2 text-slate-700 dark:text-slate-300'>{String(v)}</td>)}
                    </tr>
                  ))}
                  {!loading && logsFiltrados.length === 0 && <tr><td colSpan={7} className='px-3 py-6 text-center text-slate-500'>Sin registros para los filtros seleccionados.</td></tr>}
                </tbody>
              </table>
            )}

            {tipo === 'servidumbres' && (
              <table className='w-full text-sm min-w-[980px]'>
                <thead className='bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-500'>
                  <tr>{['Celda','Propietario','Modalidad','Monto','Inicio','Fin','Días','Pagos','Estado'].map(h => <th key={h} className='px-3 py-2 text-left font-semibold whitespace-nowrap'>{h}</th>)}</tr>
                </thead>
                <tbody className='divide-y divide-slate-200 dark:divide-slate-800'>
                  {servidumbres.map((c) => (
                    <tr key={c.id} className='hover:bg-slate-50 dark:hover:bg-slate-800/40'>
                      <td className='px-3 py-2 whitespace-nowrap'>{c.celda_codigo ?? c.id_celda}{c.celda_nombre ? ` - ${c.celda_nombre}` : ''}</td>
                      <td className='px-3 py-2'>{c.propietario_nombre}</td>
                      <td className='px-3 py-2'>{c.modalidad_pago}</td>
                      <td className='px-3 py-2 whitespace-nowrap'>{c.monto != null ? `${c.monto} ${c.moneda ?? 'BOB'}` : '—'}{c.moneda === 'USD' && c.monto_bob_referencial != null ? <div className='text-[10px] text-slate-500'>= {c.monto_bob_referencial} BOB</div> : null}</td>
                      <td className='px-3 py-2 whitespace-nowrap'>{c.fecha_inicio ?? '—'}</td>
                      <td className='px-3 py-2 whitespace-nowrap'>{c.fecha_fin ?? '—'}</td>
                      <td className={`px-3 py-2 whitespace-nowrap ${typeof c.dias_para_vencer === 'number' && c.dias_para_vencer < 0 ? 'text-rose-600' : typeof c.dias_para_vencer === 'number' && c.dias_para_vencer <= 30 ? 'text-amber-600' : ''}`}>{typeof c.dias_para_vencer === 'number' ? c.dias_para_vencer : '—'}</td>
                      <td className='px-3 py-2 whitespace-nowrap'>P:{c.pagos_pendientes_count ?? 0} / A:{c.pagos_atrasados_count ?? 0}</td>
                      <td className='px-3 py-2'>{c.estado}</td>
                    </tr>
                  ))}
                  {!loading && servidumbres.length === 0 && <tr><td colSpan={9} className='px-3 py-6 text-center text-slate-500'>Sin contratos de servidumbre.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>

      {/* Print-only report */}
      <section className='hidden print:block bg-white text-slate-900 p-0 print-landscape'>
        <PrintReportRunningHeader system='Siemens DECTlink · Centro de Reportes' title={tituloReporte} />
        <div className='hidden print:block mb-3 pb-2 border-b border-slate-300'>
          <p className='text-sm font-semibold text-slate-900'>{tituloReporte}</p>
          <p className='text-[10px] text-slate-600 mt-0.5'>Filtros: {filtrosResumen}</p>
          <p className='text-[10px] text-slate-600'>Total: {totalFilas} registro(s){printStamp ? ` · Impreso: ${printStamp}` : ''}</p>
        </div>

        {tipo === 'celdas' && (
          <table className='w-full text-[10px] border-collapse'>
            <thead>
              <tr className='border-b border-slate-400'>
                {(vistaCeldas === 'tecnica' ? ['#','Código','Nombre','Estado','Energía','Municipio','Zona','Subcentral','Lat','Lon','Canales','Abon.','DPI','Medidor','Res.Ω','Rangos'] : ['#','Código','Nombre','Subcentral','Estado','Municipio','Capacidad','Ocupación','Usuarios']).map(h => <th key={h} className='text-left py-1 pr-2 font-semibold text-slate-700'>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {celdasFiltradas.map((c, idx) => {
                const countByCode = abonadosPorCelda.get(c.codigo ?? '') ?? 0;
                const countByName = c.nombre ? (abonadosPorCelda.get(c.nombre) ?? 0) : 0;
                const countFinal = Math.max(countByCode, countByName);
                const pct = c.capacidadCanales ? `${countFinal}/${c.capacidadCanales} (${Math.round((countFinal / c.capacidadCanales) * 100)}%)` : '—';
                const rangos = (c.rangosNumeracion ?? []).map(r => `${r.desde}-${r.hasta}`).join(' | ') || '—';
                const cols = vistaCeldas === 'tecnica'
                  ? [idx + 1, c.codigo ?? '—', c.nombre, ETIQUETA_ESTADO[c.estado] ?? c.estado, ETIQUETA_ENERGIA[c.estadoEnergia] ?? c.estadoEnergia, c.municipio ?? '—', c.zona ?? '—', c.nombreSubcentral ?? '—', c.latitud?.toFixed(5) ?? '—', c.longitud?.toFixed(5) ?? '—', c.capacidadCanales ?? '—', c.capacidadAbonadosPrevista ?? '—', c.codigoDpi ?? '—', c.numeroMedidor ?? '—', c.resistenciaTierraOhm ?? '—', rangos]
                  : [idx + 1, c.codigo ?? '—', c.nombre, c.nombreSubcentral ?? '—', ETIQUETA_ESTADO[c.estado] ?? c.estado, c.municipio ?? '—', c.capacidadCanales ?? '—', pct, countFinal];
                return <tr key={c.id} className='border-b border-slate-200 align-top print-avoid-break'>{cols.map((v, i) => <td key={i} className='py-1 pr-2'>{String(v)}</td>)}</tr>;
              })}
            </tbody>
          </table>
        )}

        {tipo === 'abonados' && (
          <table className='w-full text-[10px] border-collapse'>
            <thead><tr className='border-b border-slate-400'>{['#','Nro','Número','Nombre','Dirección','Zona','Celda','Estado Op.','Estado','FAU','Señal'].map(h => <th key={h} className='text-left py-1 pr-2 font-semibold text-slate-700'>{h}</th>)}</tr></thead>
            <tbody>
              {abonadosFiltrados.map((r, idx) => (
                <tr key={`${r.nro}-${idx}`} className='border-b border-slate-200 align-top print-avoid-break'>
                  {[idx + 1, r.nro, r.numero, r.nombre, r.direccion, r.normalizedZona || r.zona || '—', r.celda || r.celdaNombre || '—', r.estadoOperativo || '—', r.estado || '—', r.fauModel || '—', r.signalDect || '—'].map((v, i) => <td key={i} className='py-1 pr-2'>{String(v)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tipo === 'auditoria' && (
          <table className='w-full text-[10px] border-collapse'>
            <thead><tr className='border-b border-slate-400'>{['#','Fecha (UTC-4)','Abonado','Estado anterior','Nuevo estado','Técnico','Detalle'].map(h => <th key={h} className='text-left py-1 pr-2 font-semibold text-slate-700'>{h}</th>)}</tr></thead>
            <tbody>
              {logsFiltrados.map((l, idx) => (
                <tr key={l.id} className='border-b border-slate-200 align-top print-avoid-break'>
                  {[idx + 1, formatAuditDateTime(l.timestamp), l.abonadoNro, l.estadoAnterior ?? '—', l.nuevoEstado ?? '—', l.tecnico ?? '—', l.detalle ?? '—'].map((v, i) => <td key={i} className='py-1 pr-2'>{String(v)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}


        {tipo === 'servidumbres' && (
          <table className='w-full text-[10px] border-collapse'>
            <thead><tr className='border-b border-slate-400'>{['#','Celda','Propietario','Modalidad','Monto','Inicio','Fin','Días','Pend/Atras','Estado'].map(h => <th key={h} className='text-left py-1 pr-2 font-semibold text-slate-700'>{h}</th>)}</tr></thead>
            <tbody>
              {servidumbres.map((c, idx) => (
                <tr key={c.id} className='border-b border-slate-200 align-top print-avoid-break'>
                  {[idx + 1, c.celda_codigo ?? c.id_celda, c.propietario_nombre, c.modalidad_pago, c.monto != null ? `${c.monto} ${c.moneda ?? 'BOB'}${c.moneda === 'USD' && c.monto_bob_referencial != null ? ` (= ${c.monto_bob_referencial} BOB)` : ''}` : '—', c.fecha_inicio ?? '—', c.fecha_fin ?? '—', c.dias_para_vencer ?? '—', `${c.pagos_pendientes_count ?? 0}/${c.pagos_atrasados_count ?? 0}`, c.estado].map((v, i) => <td key={i} className='py-1 pr-2'>{String(v)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <PrintReportFooter user={operador?.email} />
      </section>
    </div>
  );
}
