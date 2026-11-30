import { apiFetch } from '@/shared/utils/apiFetch';
import type {
  EstadoGeorreferenciacion,
  PreviewCoordenadas,
  ResultadoAplicacion,
  TipoCoordenadas,
} from './types';

const BASE = '/api/georreferenciacion';

async function leer<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || data?.message || `Error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchEstado(): Promise<EstadoGeorreferenciacion> {
  return leer<EstadoGeorreferenciacion>(await apiFetch(`${BASE}/status`));
}

export async function previewCoordenadas(tipo: TipoCoordenadas, csv: string): Promise<PreviewCoordenadas> {
  return leer<PreviewCoordenadas>(await apiFetch(`${BASE}/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tipo, csv }),
  }));
}

export async function applyCoordenadas(tipo: TipoCoordenadas, csv: string): Promise<ResultadoAplicacion> {
  return leer<ResultadoAplicacion>(await apiFetch(`${BASE}/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tipo, csv }),
  }));
}

export async function recalcularEstimadas(): Promise<{ recalculadas: number; protegidas: number }> {
  return leer<{ recalculadas: number; protegidas: number }>(await apiFetch(`${BASE}/recalcular`, { method: 'POST' }));
}
