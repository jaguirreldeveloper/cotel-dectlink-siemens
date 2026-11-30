import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Globe, MapPin, Sparkles } from 'lucide-react';
import { useCells } from '@/entities/cell/useCells';
import type { EnrichedSubscriberRecord } from '@/entities/subscriber/types';
import { downloadTextFile } from '@/shared/utils/downloadTextFile';
import { escapeXmlText } from '@/shared/utils/xml';
import { celdasVisiblesConAbonados } from './gisVisibility';

interface GisInfoViewProps {
  records: EnrichedSubscriberRecord[];
}

export const GisInfoView: React.FC<GisInfoViewProps> = ({ records }) => {
  const navigate = useNavigate();
  const { mapCells } = useCells();
  const celdas = celdasVisiblesConAbonados(records, mapCells);

  const exportarGeoJson = () => {
    const geojson = {
      type: 'FeatureCollection',
      features: [
        ...celdas
          .filter(c => c.lat !== null && c.lng !== null)
          .map(cell => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [cell.lng, cell.lat] },
            properties: {
              tipo: 'ESTACION_BASE_RFP',
              celda: cell.id,
              nombre: cell.displayName,
              capacidadCanales: cell.capacidad,
              frecuencia: cell.freqBand,
              radioKm: cell.radioCoberturaKm,
              coordenadaFuente: cell.coordSource,
            },
          })),
        ...records
          .filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng))
          .map(r => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
            properties: {
              nro: r.nro,
              numero: r.numero,
              titular: r.nombre,
              celda: r.celda,
              estadoOperativo: r.estadoOperativo,
              distanciaKm: r.distanciaKm,
              precisionGps: r.precisionGps,
              coordsReales: r.coordsReales,
            },
          })),
      ],
    };

    downloadTextFile(
      `cotel_dectlink_gis_geolocalizacion_${new Date().toISOString().slice(0, 10)}.geojson`,
      JSON.stringify(geojson, null, 2),
      'application/json'
    );
  };

  const exportarKml = () => {
    const kmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Red Siemens DECTlink COTEL - El Alto y Viacha</name>
    <description>Abonados y Estaciones Base RFP de Telefonía Inalámbrica WLL</description>
    <Folder>
      <name>Estaciones Base Siemens</name>
      ${celdas
        .filter(c => c.lat !== null && c.lng !== null)
        .map(
          cell => `
      <Placemark>
        <name>RFP ${cell.id} - ${escapeXmlText(cell.displayName)}</name>
        <description>Capacidad: ${cell.capacidad} canales. Radio: ${cell.radioCoberturaKm} km. Coordenada: ${cell.coordSource}</description>
        <Point>
          <coordinates>${cell.lng},${cell.lat},0</coordinates>
        </Point>
      </Placemark>`
        )
        .join('')}
    </Folder>
    <Folder>
      <name>Abonados WLL</name>
      ${records
        .filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng))
        .map(
          r => `
      <Placemark>
        <name>${escapeXmlText(r.numero)} - ${escapeXmlText(r.nombre)}</name>
        <description>Estado: ${escapeXmlText(r.estadoOperativo)} | Celda: ${escapeXmlText(r.celda)} | Distancia: ${r.distanciaKm} km | Precisión: ${escapeXmlText(r.precisionGps)}</description>
        <Point>
          <coordinates>${r.lng},${r.lat},0</coordinates>
        </Point>
      </Placemark>`
        )
        .join('')}
    </Folder>
  </Document>
</kml>`;

    downloadTextFile(
      `cotel_dectlink_google_earth_${new Date().toISOString().slice(0, 10)}.kml`,
      kmlContent,
      'application/vnd.google-earth.kml+xml'
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-card shadow-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Sistema de Información Geográfica (GIS) · Radiofrecuencia DECTlink</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Geolocalización de Abonados y Cobertura de Estaciones Base Siemens
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {records.length} puntos de acometida FAU · {celdas.length} celdas RFP visibles. Haga clic en una
              celda del mapa para ver sus enlaces y en un abonado para aislar su línea de vista.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportarGeoJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-800 text-white hover:bg-slate-700 transition"
              title="Exportar archivo GeoJSON para QGIS, ArcGIS o Mapbox"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>GeoJSON</span>
            </button>
            <button
              type="button"
              onClick={exportarKml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-800 text-white hover:bg-slate-700 transition"
              title="Exportar KML para Google Earth"
            >
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              <span>Google Earth (KML)</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          <button
            type="button"
            onClick={() => navigate('/map')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <MapPin className="w-3.5 h-3.5" /> Abrir mapa
          </button>
          <button
            type="button"
            onClick={() => navigate('/gis-analisis')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700"
          >
            <Sparkles className="w-3.5 h-3.5" /> Abrir análisis
          </button>
        </div>
      </div>
    </div>
  );
};
