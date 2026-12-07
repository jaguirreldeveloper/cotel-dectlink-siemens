import { apiFetch } from '@/shared/utils/apiFetch';

export type EstadoServidumbre = 'BORRADOR' | 'VIGENTE' | 'POR_VENCER' | 'VENCIDO' | 'RESCINDIDO';
export type ModalidadPago = 'MENSUAL' | 'TRIMESTRAL' | 'SEMESTRAL' | 'ANUAL' | 'GLOBAL';
export type EstadoPago = 'PENDIENTE' | 'PAGADO' | 'ATRASADO';
export type FormaPago = 'EFECTIVO' | 'DEPOSITO_BANCARIO' | 'CHEQUE' | 'TRANSFERENCIA' | 'OTRO';
export type RolPropietario = 'TITULAR' | 'COTITULAR' | 'REPRESENTANTE' | 'CONTACTO';

export interface PropietarioServidumbre {
  id?: number;
  nombre: string;
  documento?: string | null;
  contacto?: string | null;
  participacion_pct?: number | null;
  rol?: RolPropietario;
  es_principal?: boolean;
  observaciones?: string | null;
}

export interface ContratoServidumbre {
  id: number;
  id_celda: number;
  celda_codigo?: string | null;
  celda_nombre?: string | null;
  propietario_nombre: string;
  propietario_documento?: string | null;
  propietario_contacto?: string | null;
  cuenta_bancaria?: string | null;
  banco?: string | null;
  direccion_predio?: string | null;
  estado: EstadoServidumbre;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  vigencia_meses?: number | null;
  monto?: number | null;
  garantia_monto?: number | null;
  moneda?: string | null;
  tipo_cambio_referencial?: number | null;
  monto_bob_referencial?: number | null;
  modalidad_pago: ModalidadPago;
  forma_pago?: FormaPago | null;
  forma_pago_detalle?: string | null;
  tipo_reajuste?: 'NINGUNO' | 'FIJO' | 'IPC' | null;
  reajuste_valor?: number | null;
  reajuste_cada_meses?: number | null;
  dia_pago?: number | null;
  proximo_pago?: string | null;
  ultimo_pago?: string | null;
  observaciones?: string | null;
  documento_ref?: string | null;
  propietarios?: PropietarioServidumbre[];
  propietarios_count?: number | null;
  archivo_nombre?: string | null;
  tiene_archivo?: boolean;
  dias_para_vencer?: number | null;
  pagos_pendientes_count?: number;
  pagos_atrasados_count?: number;
}

export interface ContratoServidumbreInput {
  id_celda: number;
  propietario_nombre: string;
  propietario_documento?: string | null;
  propietario_contacto?: string | null;
  cuenta_bancaria?: string | null;
  banco?: string | null;
  direccion_predio?: string | null;
  estado: EstadoServidumbre;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  vigencia_meses?: number | null;
  monto?: number | null;
  garantia_monto?: number | null;
  moneda?: string | null;
  tipo_cambio_referencial?: number | null;
  modalidad_pago: ModalidadPago;
  forma_pago?: FormaPago | null;
  forma_pago_detalle?: string | null;
  tipo_reajuste?: 'NINGUNO' | 'FIJO' | 'IPC' | null;
  reajuste_valor?: number | null;
  reajuste_cada_meses?: number | null;
  dia_pago?: number | null;
  proximo_pago?: string | null;
  ultimo_pago?: string | null;
  observaciones?: string | null;
  documento_ref?: string | null;
  propietarios?: PropietarioServidumbre[];
}

export interface PagoServidumbre {
  id: number;
  contrato_servidumbre_id: number;
  periodo?: string | null;
  fecha_programada?: string | null;
  fecha_pago?: string | null;
  monto?: number | null;
  moneda?: string | null;
  tipo_cambio?: number | null;
  monto_bob?: number | null;
  estado: EstadoPago;
  metodo_pago?: FormaPago | null;
  referencia_pago?: string | null;
  banco_pago?: string | null;
  beneficiario_nombre?: string | null;
  beneficiario_documento?: string | null;
  pago_con_poder?: boolean;
  poder_representante_nombre?: string | null;
  poder_representante_documento?: string | null;
  poder_referencia?: string | null;
  comprobante?: string | null;
  observaciones?: string | null;
}

export interface PagoServidumbreInput {
  periodo?: string | null;
  fecha_programada?: string | null;
  fecha_pago?: string | null;
  monto?: number | null;
  moneda?: string | null;
  tipo_cambio?: number | null;
  estado: EstadoPago;
  metodo_pago?: FormaPago | null;
  referencia_pago?: string | null;
  banco_pago?: string | null;
  beneficiario_nombre?: string | null;
  beneficiario_documento?: string | null;
  pago_con_poder?: boolean;
  poder_representante_nombre?: string | null;
  poder_representante_documento?: string | null;
  poder_referencia?: string | null;
  comprobante?: string | null;
  observaciones?: string | null;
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

export async function fetchPagosServidumbre(contratoId: number): Promise<PagoServidumbre[]> {
  const res = await apiFetch(`/api/servidumbres/${contratoId}/pagos`);
  const data = await res.json() as { pagos?: PagoServidumbre[]; message?: string };
  if (!res.ok) throw new Error(data.message || 'No se pudieron cargar los pagos.');
  return data.pagos ?? [];
}

export async function savePagoServidumbre(contratoId: number, input: PagoServidumbreInput, id?: number): Promise<PagoServidumbre> {
  const res = await apiFetch(id ? `/api/servidumbres/${contratoId}/pagos/${id}` : `/api/servidumbres/${contratoId}/pagos`, {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json() as { pago?: PagoServidumbre; message?: string };
  if (!res.ok || !data.pago) throw new Error(data.message || 'No se pudo guardar el pago.');
  return data.pago;
}

export async function generarCronogramaServidumbre(contratoId: number): Promise<string> {
  const res = await apiFetch(`/api/servidumbres/${contratoId}/generar-cronograma`, { method: 'POST' });
  const data = await res.json() as { message?: string };
  if (!res.ok) throw new Error(data.message || 'No se pudo generar el cronograma.');
  return data.message || 'Cronograma generado.';
}

export async function fetchResumenServidumbre(): Promise<{ resumen: Record<string, number>; por_vencer: ContratoServidumbre[] }> {
  const res = await apiFetch('/api/servidumbres/resumen');
  const data = await res.json() as { resumen?: Record<string, number>; por_vencer?: ContratoServidumbre[]; message?: string };
  if (!res.ok) throw new Error(data.message || 'No se pudo cargar el resumen.');
  return { resumen: data.resumen ?? {}, por_vencer: data.por_vencer ?? [] };
}

export async function aplicarReajusteServidumbre(contratoId: number): Promise<string> {
  const res = await apiFetch(`/api/servidumbres/${contratoId}/aplicar-reajuste`, { method: 'POST' });
  const data = await res.json() as { message?: string };
  if (!res.ok) throw new Error(data.message || 'No se pudo aplicar el reajuste.');
  return data.message || 'Reajuste aplicado.';
}

export interface TipoCambio {
  id: number;
  fecha: string;
  moneda_origen: string;
  moneda_destino: string;
  tasa: number;
  tasa_compra?: number | null;
  tasa_venta?: number | null;
  fuente?: string | null;
}

export async function fetchTipoCambioVigente(): Promise<TipoCambio | null> {
  const res = await apiFetch('/api/servidumbres/tipo-cambio/vigente');
  const data = await res.json() as { tipo_cambio?: TipoCambio | null };
  if (!res.ok) return null;
  return data.tipo_cambio ?? null;
}

export async function saveTipoCambio(input: { fecha: string; tasa: number; tasa_compra?: number | null; tasa_venta?: number | null; fuente?: string }): Promise<TipoCambio> {
  const res = await apiFetch('/api/servidumbres/tipo-cambio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json() as { tipo_cambio?: TipoCambio; message?: string };
  if (!res.ok || !data.tipo_cambio) throw new Error(data.message || 'No se pudo guardar el tipo de cambio.');
  return data.tipo_cambio;
}


export async function uploadArchivoServidumbre(contratoId: number, file: File): Promise<ContratoServidumbre> {
  const form = new FormData();
  form.append('archivo', file);
  const res = await apiFetch(`/api/servidumbres/${contratoId}/archivo`, { method: 'POST', body: form });
  const data = await res.json() as { contrato?: ContratoServidumbre; message?: string };
  if (!res.ok || !data.contrato) throw new Error(data.message || 'No se pudo adjuntar el archivo.');
  return data.contrato;
}

export async function downloadArchivoServidumbre(contratoId: number, nombre?: string | null): Promise<void> {
  const res = await apiFetch(`/api/servidumbres/${contratoId}/archivo`);
  if (!res.ok) throw new Error('No se pudo descargar el archivo.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre || 'contrato-servidumbre';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

