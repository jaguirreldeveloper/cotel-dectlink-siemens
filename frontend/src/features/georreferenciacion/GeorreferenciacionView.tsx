import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Compass, Download, FileUp, MapPin, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Textarea } from '@/shared/ui/Textarea';
import { useCells } from '@/entities/cell/useCells';
import type { EnrichedSubscriberRecord } from '@/entities/subscriber/types';
import * as api from './api';
import type { EstadoGeorreferenciacion, PreviewCoordenadas, TipoCoordenadas } from './types';

interface Props {
  records: EnrichedSubscriberRecord[];
  onRecargarPadrón: () => void;
}

const EJEMPLO: Record<TipoCoordenadas, string> = {
  celdas: 'id;latitud;longitud;precision_gps\n4;-16.496000;-68.140000;CALIBRADO_MAPA',
  abonados: 'nro;latitud;longitud;precision_gps\n176;-16.496500;-68.140300;GPS_CAMPO_ALTA',
};

function formato(valor: number | null): string {
  return valor === null ? '—' : valor.toFixed(6);
}

export const GeorreferenciacionView: React.FC<Props> = ({ records, onRecargarPadrón }) => {
  const { reload: recargarCeldas } = useCells();
  const [tipo, setTipo] = useState<TipoCoordenadas>('celdas');
  const [csv, setCsv] = useState(EJEMPLO.celdas);
  const [preview, setPreview] = useState<PreviewCoordenadas | null>(null);
  const [estado, setEstado] = useState<EstadoGeorreferenciacion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);

  const cargarEstado = useCallback(async () => {
    try {
      setEstado(await api.fetchEstado());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void cargarEstado();
  }, [cargarEstado]);

  const cambiarTipo = (valor: TipoCoordenadas) => {
    setTipo(valor);
    setCsv(EJEMPLO[valor]);
    setPreview(null);
    setError(null);
    setMensaje(null);
  };

  const manejarArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    setCsv(await archivo.text());
    setPreview(null);
    setMensaje(null);
  };

  const refrescarTodo = useCallback(() => {
    onRecargarPadrón();
    recargarCeldas();
    void cargarEstado();
  }, [onRecargarPadrón, recargarCeldas, cargarEstado]);

  const manejarPreview = async () => {
    setCargando(true);
    setError(null);
    try {
      setPreview(await api.previewCoordenadas(tipo, csv));
    } catch (e) {
      setError((e as Error).message);
      setPreview(null);
    } finally {
      setCargando(false);
    }
  };

  const manejarApply = async () => {
    setCargando(true);
    setError(null);
    try {
      const resultado = await api.applyCoordenadas(tipo, csv);
      setMensaje(
        `${resultado.aplicadas} coordenadas actualizadas · ${resultado.sinCambios} sin cambios · ${resultado.rechazadas} rechazadas.`
      );
      setPreview(null);
      refrescarTodo();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  };

  const manejarRecalcular = async () => {
    if (!window.confirm('Se recalcularán solo las coordenadas estimadas. Las calibraciones reales se conservarán. ¿Continuar?')) {
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const resultado = await api.recalcularEstimadas();
      setMensaje(`${resultado.recalculadas} estimadas recalculadas · ${resultado.protegidas} coordenadas reales protegidas.`);
      refrescarTodo();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  };

  const resumen = useMemo(() => {
    if (!estado) return [];
    return [
      { label: 'Celdas georreferenciadas', valor: formatoConteo(estado.celdas, 60) },
      { label: 'Abonados con coordenada', valor: formatoConteo(estado.abonados, 522) },
      { label: 'Coordenadas reales', valor: String(estado.reales) },
      { label: 'Estimadas', valor: String(estado.estimadas) },
      { label: 'Sin dato', valor: String(estado.sinDato) },
      { label: 'Fuera de radio', valor: String(estado.fueraRadio) },
    ];
  }, [estado]);

  const usuariosPorCelda = useMemo(() => {
    const mapa = new Map<string, number>();
    records.forEach(r => {
      const id = String(r.celda);
      mapa.set(id, (mapa.get(id) ?? 0) + 1);
    });
    return [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [records]);

  return (
    <div className='space-y-5'>
      <div className='rounded-xl border border-slate-700 bg-slate-900/60 p-5'>
        <div className='flex items-center gap-2'>
          <Compass className='h-5 w-5 text-brand-400' />
          <div>
            <h2 className='text-sm font-bold text-white'>Georreferenciación</h2>
            <p className='text-xs text-slate-400'>
              Carga coordenadas reales de celdas y abonados, o regenera solo las estimadas. Los cambios se reflejan de inmediato en el padrón, el detalle y los mapas.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div role='alert' className='rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 flex items-center gap-2'>
          <AlertCircle className='h-4 w-4' /> {error}
        </div>
      )}
      {mensaje && (
        <div role='status' className='rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 flex items-center gap-2'>
          <CheckCircle2 className='h-4 w-4' /> {mensaje}
        </div>
      )}

      <div className='grid gap-4 lg:grid-cols-3'>
        {resumen.map(item => (
          <div key={item.label} className='rounded-xl border border-slate-700 bg-slate-900/60 p-4'>
            <div className='text-[10px] uppercase tracking-wider text-slate-400'>{item.label}</div>
            <div className='mt-1 text-xl font-bold text-white'>{item.valor}</div>
          </div>
        ))}
      </div>

      <div className='rounded-xl border border-slate-700 bg-slate-900/60 p-5 space-y-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <Button variant={tipo === 'celdas' ? 'primary' : 'ghost'} size='sm' onClick={() => cambiarTipo('celdas')}>
            Celdas
          </Button>
          <Button variant={tipo === 'abonados' ? 'primary' : 'ghost'} size='sm' onClick={() => cambiarTipo('abonados')}>
            Abonados
          </Button>
          <span className='ml-auto text-[11px] text-slate-500'>
            Columnas: {tipo === 'celdas' ? 'id, latitud, longitud, precision_gps' : 'nro, latitud, longitud, precision_gps'}
          </span>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <input
            ref={archivoRef}
            type='file'
            accept='.csv,text/csv'
            className='hidden'
            onChange={e => void manejarArchivo(e.target.files?.[0])}
          />
          <Button variant='ghost' size='sm' onClick={() => archivoRef.current?.click()}>
            <FileUp className='mr-2 h-4 w-4' /> Elegir CSV
          </Button>
          <Button variant='ghost' size='sm' onClick={() => setCsv(EJEMPLO[tipo])}>
            <Download className='mr-2 h-4 w-4' /> Cargar ejemplo
          </Button>
        </div>

        <Textarea
          dark
          value={csv}
          onChange={e => { setCsv(e.target.value); setPreview(null); }}
          rows={6}
          aria-label={`CSV de coordenadas de ${tipo}`}
          placeholder={EJEMPLO[tipo]}
        />

        <div className='flex flex-wrap gap-2'>
          <Button variant='primary' size='sm' onClick={() => void manejarPreview()} disabled={cargando || !csv.trim()}>
            Previsualizar cambios
          </Button>
          <Button variant='primary' size='sm' onClick={() => void manejarApply()} disabled={cargando || !csv.trim()}>
            <MapPin className='mr-2 h-4 w-4' /> Aplicar coordenadas
          </Button>
        </div>

        {preview && (
          <div className='overflow-x-auto rounded-lg border border-slate-700'>
            <table className='w-full text-xs'>
              <thead className='bg-slate-800/60 text-slate-300'>
                <tr>
                  <th className='px-2 py-1.5 text-left'>ID</th>
                  <th className='px-2 py-1.5 text-left'>Nombre</th>
                  <th className='px-2 py-1.5 text-right'>Lat actual</th>
                  <th className='px-2 py-1.5 text-right'>Lng actual</th>
                  <th className='px-2 py-1.5 text-right'>Lat nuevo</th>
                  <th className='px-2 py-1.5 text-right'>Lng nuevo</th>
                  <th className='px-2 py-1.5 text-left'>Precisión</th>
                  <th className='px-2 py-1.5 text-left'>Acción</th>
                </tr>
              </thead>
              <tbody>
                {preview.filas.map((fila, i) => (
                  <tr key={`${fila.identificador}-${i}`} className='border-t border-slate-800'>
                    <td className='px-2 py-1.5 font-mono'>{fila.identificador}</td>
                    <td className='px-2 py-1.5'>{fila.nombre || '—'}</td>
                    <td className='px-2 py-1.5 text-right font-mono text-slate-500'>{formato(fila.latActual)}</td>
                    <td className='px-2 py-1.5 text-right font-mono text-slate-500'>{formato(fila.lngActual)}</td>
                    <td className='px-2 py-1.5 text-right font-mono text-emerald-400'>{formato(fila.lat)}</td>
                    <td className='px-2 py-1.5 text-right font-mono text-emerald-400'>{formato(fila.lng)}</td>
                    <td className='px-2 py-1.5'>{fila.precisionGps}</td>
                    <td className={`px-2 py-1.5 font-semibold ${fila.accion === 'RECHAZADO' ? 'text-rose-400' : fila.accion === 'ACTUALIZAR' ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {fila.accion.replace(/_/g, ' ')}{fila.motivo ? ` · ${fila.motivo}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className='rounded-xl border border-slate-700 bg-slate-900/60 p-5 flex flex-wrap items-center gap-4'>
        <div className='flex-1'>
          <h3 className='text-sm font-bold text-white'>Regenerar coordenadas estimadas</h3>
          <p className='text-xs text-slate-400'>
            Recalcula únicamente las filas sin coordenada real, usando como ancla la celda y el centroide de zona. Las calibraciones se conservan.
          </p>
        </div>
        <Button variant='ghost' size='sm' onClick={() => void manejarRecalcular()} disabled={cargando}>
          <RefreshCw className='mr-2 h-4 w-4' /> Recalcular estimadas
        </Button>
      </div>

      <div className='rounded-xl border border-slate-700 bg-slate-900/60 p-5'>
        <h3 className='mb-3 text-sm font-bold text-white'>Abonados por celda (top 10)</h3>
        <div className='grid gap-2 sm:grid-cols-2 lg:grid-cols-3'>
          {usuariosPorCelda.map(([id, total]) => (
            <div key={id} className='flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs'>
              <span className='font-mono text-slate-300'>RFP {id}</span>
              <span className='font-bold text-white'>{total}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

function formatoConteo(valor: number, total: number): string {
  return `${valor} / ${total}`;
}
