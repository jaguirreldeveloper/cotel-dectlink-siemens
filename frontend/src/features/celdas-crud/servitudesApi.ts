import { apiFetch } from '@/shared/utils/apiFetch';

export type EstadoServidumbre = 'BORRADOR' | 'VIGENTE' | 'POR_VENCER' | 'VENCIDO' | 'RESCINDIDO';
export type ModalidadPago = 'MENSUAL' | 'TRIMESTRAL' | 'SEMESTRAL' | 'ANUAL' | 'GLOBAL';

export interface ContratoServidumbre {
  id: number;
  id_celda: number;
  celda_codigo?: string | null;
  celda_nombre?: string | null;
  propietario_nombre: string;
  propietario_documento?: string | null;
  propietario_contacto?: string | null;
  direccion_predio?: string | null;
  estado: EstadoServidumbre;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  vigencia_meses?: number | null;
  monto?: number | null;
  moneda?: string | null;
  modalidad_pago: ModalidadPago;
  dia_pago?: number | null;
  proximo_pago?: string | null;
  ultimo_pago?: string | null;
  observaciones?: string | null;
  documento_ref?: string | null;
  dias_para_vencer?: number | null;
}

export interface ContratoServidumbreInput {
  id_celda: number;
  propietario_nombre: string;
  propietario_documento?: string | null;
  propietario_contacto?: string | null;
  direccion_predio?: string | null;
  estado: EstadoServidumbre;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  vigencia_meses?: number | null;
  monto?: number | null;
  moneda?: string | null;
  modalidad_pago: ModalidadPago;
  dia_pago?: number | null;
  proximo_pago?: string | null;
  ultimo_pago?: string | null;
  observaciones?: string | null;
  documento_ref?: string | null;
}

export async function fetchServidumbres(idCelda: number): Promise<ContratoServidumbre[]> {
  const res = await apiFetch(`/api/servidumbres?id_celda=${idCelda}`);
  const data = await res.json() as { contratos?: ContratoServidumbre[]; message?: string };
  if (!res.ok) throw new Error(data.message || 'No se pudieron cargar los contratos.');
  return data.contratos ?? [];
}

export async function saveServidumbre(input: ContratoServidumbreInput, id?: number): Promise<ContratoServidumbre> {
  const res = await apiFetch(id ? `/api/servidumbres/${id}` : '/api/servidumbres', {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json() as { contrato?: ContratoServidumbre; message?: string };
  if (!res.ok || !data.contrato) throw new Error(data.message || 'No se pudo guardar el contrato.');
  return data.contrato;
}
