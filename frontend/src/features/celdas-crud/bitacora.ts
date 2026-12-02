import type { EntradaBitacora } from './api';
import { formatAuditDateTime, formatDateTime, MISSING_DATE_TEXT } from '@/shared/utils/datetime';

/** Etiquetas legibles de los campos de una celda (para el historial). */
const ETIQUETAS: Record<string, string> = {
  nombre: 'Nombre',
  tecnologia: 'Tecnología',
  descripcion: 'Descripción',
  rfp_modelo: 'Modelo RFP',
  banda_frecuencia: 'Banda de frecuencia',
  capacidad_canales: 'Capacidad (canales)',
  radio_cobertura_km: 'Cobertura (km)',
  latitud: 'Latitud',
  longitud: 'Longitud',
  updated_at: 'Última modificación',
  created_at: 'Creación',
  fecha_estado: 'Fecha del estado',
  id_subcentral: 'Subcentral',
};

/** Un campo modificado entre el antes y el después de la bitácora. */
export interface CambioDetalle {
  campo: string;
  antes: string;
  despues: string;
}

/** Etiqueta de la acción de bitácora para mostrar en la UI. */
export const ACCION_LABEL: Record<string, string> = {
  CREAR: 'Creación de registro',
  MODIFICAR: 'Modificación de registro',
  DESACTIVAR: 'Desactivación de registro',
  ELIMINAR: 'Eliminación de registro',
};

const CAMPOS_FECHA = new Set(['created_at', 'updated_at', 'fecha_estado']);

function fmt(valor: unknown, campo?: string): string {
  if (valor == null || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';

  const texto = String(valor);
  if (campo && CAMPOS_FECHA.has(campo)) {
    const fecha = formatDateTime(texto);
    return fecha === MISSING_DATE_TEXT ? texto : fecha;
  }
  return texto;
}

/**
 * Diferencia legible «antes → después» de una entrada de bitácora.
 * Entradas planas (CREAR/ELIMINAR, payload = fila) o anidadas con
 * `{antes, despues}` (MODIFICAR) devuelven la lista de campos cambiados.
 * Función pura: testeable de forma aislada.
 */
export function cambiosDeEntrada(entrada: Pick<EntradaBitacora, 'accion' | 'payload'>): CambioDetalle[] {
  const payload = entrada.payload;
  if (!payload) return [];

  const antes = payload.antes;
  const despues = payload.despues;

  // Payload anidado {antes, despues}: diff campo a campo.
  if (antes && despues && typeof antes === 'object' && typeof despues === 'object') {
    const a = antes as Record<string, unknown>;
    const d = despues as Record<string, unknown>;
    const campos = new Set([...Object.keys(a), ...Object.keys(d)]);
    const cambios: CambioDetalle[] = [];
    for (const campo of campos) {
      if (JSON.stringify(a[campo] ?? null) === JSON.stringify(d[campo] ?? null)) continue;
      cambios.push({
        campo: ETIQUETAS[campo] ?? campo,
        antes: fmt(a[campo], campo),
        despues: fmt(d[campo], campo),
      });
    }
    return cambios;
  }

  // Payload plano (CREAR/ELIMINAR): sin diff, solo los datos relevantes.
  return [];
}

/** Fecha legible en Bolivia (America/La_Paz, UTC-4) a partir del ISO de la bitácora. */
export function fechaLegible(iso: string): string {
  const fecha = formatAuditDateTime(iso);
  return fecha === MISSING_DATE_TEXT ? iso : fecha;
}
