import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Download, Gauge, Globe, MapPin, Search, Layers, Radio, Ruler } from 'lucide-react';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { downloadTextFile } from '@/shared/utils/downloadTextFile';
import { escapeXmlText } from '@/shared/utils/xml';
import { filterRecords } from '@/shared/utils/recordFilters';
import { useCells } from '@/entities/cell/useCells';
import type { EnrichedSubscriberRecord } from '@/entities/subscriber/types';
import { useGisFilters, type BaseLayerId, type PrecisionFilter } from './GisFiltersContext';

interface Props {
  records: EnrichedSubscriberRecord[];
}

const ESTADOS = [
  ['C/SERV.', 'Activos Con Servicio'],
  ['EN DEPOSITO', 'En Depósito (Custodia)'],
  ['CORTE X MORA', 'Corte por Falta de Pago'],
  ['FALLA TECNICA', 'Falla Técnica Radio DECT'],
  ['S/SERV.', 'Sin Servicio / Baja'],
] as const;

const BASES: ReadonlyArray<[BaseLayerId, string]> = [
  ['osm', 'OpenStreetMap'],
  ['satellite', 'Satélite (Esri)'],
  ['topo', 'Topográfico'],
];

export const GisAnalysisView: React.FC<Props> = ({ records }) => {
  const navigate = useNavigate();
  const filtros = useGisFilters();
  const { mapCells, byId: cellsById } = useCells();

  const visibles = useMemo(() => filterRecords(records, filtros.search).filter(r => {
    if (filtros.estado && r.estadoOperativo !== filtros.estado) return false;
    if (filtros.celda && r.celda !== filtros.celda) return false;
    if (filtros.precision === 'reales' && !r.coordsReales) return false;
    if (filtros.precision === 'estimados' && r.coordsReales) return false;
    if (filtros.precision === 'fuera') {
      const celda = cellsById.get(Number(r.celda));
      if (!celda || (r.distanciaKm || 0) <= celda.radioCoberturaKm) return false;
    }
    if (filtros.sobrecapacidad) {
      const celda = mapCells.find(c => c.id === Number(r.celda));
      const total = records.filter(x => Number(x.celda) === Number(r.celda)).length;
      if (!celda?.capacidadAbonadosPrevista || total <= celda.capacidadAbonadosPrevista) return false;
    }
    return true;
  }), [records, filtros, cellsById, mapCells]);

  const celdas = useMemo(() => mapCells.map(c => {
    const total = records.filter(r => Number(r.celda) === c.id).length;
    const ocupacion = c.capacidadAbonadosPrevista && c.capacidadAbonadosPrevista > 0
      ? total / c.capacidadAbonadosPrevista
      : null;
    return { celda: c, total, ocupacion };
  }).sort((a, b) => (b.ocupacion ?? -1) - (a.ocupacion ?? -1)), [mapCells, records]);

  const sobrecapacidad = celdas.filter(c => c.ocupacion !== null && c.ocupacion > 1);

  const exportarGeoJson = () => {
    const geojson = {
      type: 'FeatureCollection',
      features: visibles.filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng)).map(r => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
        properties: {
          nro: r.nro, numero: r.numero, titular: r.nombre, celda: r.celda,
          estado: r.estadoOperativo, zona: r.normalizedZona,
          precisionGps: r.precisionGps, coordsReales: r.coordsReales,
          distanciaKm: r.distanciaKm,
        },
      })),
    };
    downloadTextFile(
      `cotel_dectlink_gis_analisis_${new Date().toISOString().slice(0, 10)}.geojson`,
      JSON.stringify(geojson, null, 2),
      'application/json'
    );
  };

  const exportarKml = () => {
    const puntos = visibles
      .filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng))
      .map(r => `
      <Placemark>
        <name>${escapeXmlText(r.numero)} - ${escapeXmlText(r.nombre)}</name>
        <description>Estado: ${escapeXmlText(r.estadoOperativo)} | Celda: ${escapeXmlText(r.celda)} | Precisión: ${escapeXmlText(r.precisionGps)} | Distancia: ${r.distanciaKm} km</description>
        <Point><coordinates>${r.lng},${r.lat},0</coordinates></Point>
      </Placemark>`).join('');
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
<name>COTEL DECTlink - análisis GIS</name>
${puntos}
</Document></kml>`;
    downloadTextFile(
      `cotel_dectlink_gis_analisis_${new Date().toISOString().slice(0, 10)}.kml`,
      kml,
      'application/vnd.google-earth.kml+xml'
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <Gauge className="w-4 h-4" /> Análisis geoespacial
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Panel de Análisis GIS</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Filtros, ocupación y exportación. El mapa se muestra limpio en la vista Cobertura GIS.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/map')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <MapPin className="w-3.5 h-3.5" /> Ver en el mapa ({visibles.length})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <Input size='sm' type='text' icon={Search} value={filtros.search} onChange={e => filtros.setSearch(e.target.value)}
            placeholder='Buscar abonado, teléfono o calle...' aria-label='Buscar en el análisis' />
          <Select size='sm' value={filtros.estado} onChange={e => filtros.setEstado(e.target.value)} aria-label='Filtrar por estado'>
            <option value=''>Todos los estados ({records.length})</option>
            {ESTADOS.map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </Select>
          <Select size='sm' value={filtros.celda} onChange={e => filtros.setCelda(e.target.value)} aria-label='Filtrar por celda'>
            <option value=''>Todas las celdas</option>
            {mapCells.map(c => <option key={c.id} value={c.id}>RFP {c.id} - {c.displayName}</option>)}
          </Select>
          <Select size='sm' value={filtros.precision} onChange={e => filtros.setPrecision(e.target.value as PrecisionFilter)} aria-label='Filtrar por precisión'>
            <option value='todos'>Todas las precisiones</option>
            <option value='reales'>Solo coordenadas reales</option>
            <option value='estimados'>Solo estimadas</option>
            <option value='fuera'>Fuera de cobertura</option>
          </Select>
        </div>

        <div className='flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-[11px]'>
          <button type='button' onClick={() => filtros.setSobrecapacidad(!filtros.sobrecapacidad)} aria-pressed={filtros.sobrecapacidad}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold ${filtros.sobrecapacidad ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
            <AlertTriangle className='w-3 h-3' /> Solo sobrecapacidad ({sobrecapacidad.length})
          </button>
          <span className='mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700' />
          <span className='flex items-center gap-1 text-slate-500'><Layers className='w-3 h-3' /> Mapa base:</span>
          {BASES.map(([id, etiqueta]) => (
            <button key={id} type='button' onClick={() => filtros.setMapaBase(id)} aria-pressed={filtros.mapaBase === id}
              className={`px-2 py-1 rounded border font-semibold ${filtros.mapaBase === id ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
              {etiqueta}
            </button>
          ))}
          <span className='mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700' />
          <button type='button' onClick={() => filtros.setDensidad(!filtros.densidad)} aria-pressed={filtros.densidad}
            className={`px-2 py-1 rounded border font-semibold ${filtros.densidad ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
            Densidad / capacidad
          </button>
          <button type='button' onClick={() => filtros.setRadios(!filtros.radios)} aria-pressed={filtros.radios}
            className={`px-2 py-1 rounded border font-semibold ${filtros.radios ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
            <Radio className='inline w-3 h-3 mr-1' /> Radios
          </button>
          <button type='button' onClick={() => filtros.setNombres(!filtros.nombres)} aria-pressed={filtros.nombres}
            className={`px-2 py-1 rounded border font-semibold ${filtros.nombres ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
            Nombres
          </button>
          <Select size='sm' value={filtros.enlaces} onChange={e => filtros.setEnlaces(e.target.value as typeof filtros.enlaces)} aria-label='Modo de enlaces'>
            <option value='selected'>Enlaces: selección</option>
            <option value='all'>Enlaces: todos</option>
            <option value='none'>Enlaces: ninguno</option>
          </Select>
          <span className='mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700' />
          <span className='flex items-center gap-1 text-slate-500'><Ruler className='w-3 h-3' /> Medición en el mapa</span>
        </div>
      </div>

      <div className='grid grid-cols-1 lg:grid-cols-3 gap-4'>
        <div className='lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-bold text-slate-900 dark:text-white'>Ocupación por celda</h3>
            <div className='flex gap-2'>
              <button type='button' onClick={exportarGeoJson} className='inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-white text-[11px] font-semibold'>
                <Download className='w-3 h-3' /> GeoJSON
              </button>
              <button type='button' onClick={exportarKml} className='inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-white text-[11px] font-semibold'>
                <Globe className='w-3 h-3' /> KML
              </button>
            </div>
          </div>
          <p className='text-[11px] text-slate-500 mb-2'>Exportando {visibles.length} de {records.length} abonados visibles.</p>
          <div className='overflow-x-auto'>
            <table className='w-full text-xs'>
              <thead className='bg-slate-800/60 text-slate-300'>
                <tr>
                  <th className='px-2 py-1.5 text-left'>RFP</th>
                  <th className='px-2 py-1.5 text-left'>Celda</th>
                  <th className='px-2 py-1.5 text-right'>Abonados</th>
                  <th className='px-2 py-1.5 text-right'>Capacidad</th>
                  <th className='px-2 py-1.5 text-right'>Ocupación</th>
                </tr>
              </thead>
              <tbody>
                {celdas.map(({ celda, total, ocupacion }) => (
                  <tr key={celda.id} className='border-t border-slate-800'>
                    <td className='px-2 py-1.5 font-mono'>{celda.id}</td>
                    <td className='px-2 py-1.5'>{celda.displayName}</td>
                    <td className='px-2 py-1.5 text-right font-mono'>{total}</td>
                    <td className='px-2 py-1.5 text-right font-mono'>{celda.capacidadAbonadosPrevista ?? '—'}</td>
                    <td className={`px-2 py-1.5 text-right font-bold ${ocupacion !== null && ocupacion > 1 ? 'text-rose-500' : 'text-slate-300'}`}>
                      {ocupacion === null ? '—' : `${Math.round(ocupacion * 100)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className='space-y-4'>
          <div className='bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4'>
            <h3 className='text-sm font-bold text-slate-900 dark:text-white mb-2'>Resumen</h3>
            <dl className='space-y-1.5 text-xs'>
              <div className='flex justify-between'><dt className='text-slate-400'>Abonados visibles</dt><dd className='font-mono text-white'>{visibles.length}</dd></div>
              <div className='flex justify-between'><dt className='text-slate-400'>Coordenadas reales</dt><dd className='font-mono text-emerald-400'>{visibles.filter(r => r.coordsReales).length}</dd></div>
              <div className='flex justify-between'><dt className='text-slate-400'>Estimadas</dt><dd className='font-mono text-amber-400'>{visibles.filter(r => !r.coordsReales).length}</dd></div>
              <div className='flex justify-between'><dt className='text-slate-400'>Celdas sobrecapacidad</dt><dd className='font-mono text-rose-400'>{sobrecapacidad.length}</dd></div>
            </dl>
          </div>
          {sobrecapacidad.length > 0 && (
            <div className='rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200'>
              <div className='flex items-center gap-2 font-bold mb-1'><AlertTriangle className='w-4 h-4' /> Sobrecapacidad detectada</div>
              {sobrecapacidad.map(({ celda, total, ocupacion }) => (
                <p key={celda.id}>RFP {celda.id} · {celda.displayName}: {total}/{celda.capacidadAbonadosPrevista} ({Math.round((ocupacion ?? 0) * 100)}%)</p>
              ))}
              <p className='mt-2 text-[11px] opacity-80'>Considere ampliar la capacidad prevista o distribuir abonados en celdas vecinas.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
