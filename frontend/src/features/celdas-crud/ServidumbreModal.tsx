import { useEffect, useState } from 'react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { aplicarReajusteServidumbre, downloadArchivoServidumbre, fetchPagosServidumbre, fetchResumenServidumbre, fetchServidumbres, fetchTipoCambioVigente, generarCronogramaServidumbre, savePagoServidumbre, saveServidumbre, saveTipoCambio, uploadArchivoServidumbre, type ContratoServidumbre, type ContratoServidumbreInput, type PagoServidumbre, type PagoServidumbreInput } from './servitudesApi';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  celda: { id: number; codigo: string; nombre: string } | null;
  canManage: boolean;
  notify: (message: string, variant?: 'success' | 'error' | 'warning') => void;
}

const empty = (idCelda: number): ContratoServidumbreInput => ({
  id_celda: idCelda, propietario_nombre: '', propietario_documento: '', propietario_contacto: '', cuenta_bancaria: '', banco: '', direccion_predio: '',
  estado: 'VIGENTE', fecha_inicio: '', fecha_fin: '', vigencia_meses: null, monto: null, garantia_monto: null, moneda: 'BOB', tipo_cambio_referencial: null,
  modalidad_pago: 'MENSUAL', tipo_reajuste: 'NINGUNO', reajuste_valor: null, reajuste_cada_meses: null, dia_pago: null, proximo_pago: '', ultimo_pago: '', observaciones: '', documento_ref: '',
});

const emptyPago = (monto?: number | null, moneda?: string | null, tipoCambio?: number | null): PagoServidumbreInput => ({
  periodo: '', fecha_programada: '', fecha_pago: '', monto: monto ?? null, moneda: moneda ?? 'BOB', tipo_cambio: tipoCambio ?? null, estado: 'PENDIENTE', comprobante: '', observaciones: '',
});

export function ServidumbreModal({ isOpen, onClose, celda, canManage, notify }: Props) {
  const [items, setItems] = useState<ContratoServidumbre[]>([]);
  const [loading, setLoading] = useState(false);
  const [resumen, setResumen] = useState<Record<string, number> | null>(null);
  const [tipoCambio, setTipoCambio] = useState<number | null>(null);
  const [nuevaTasa, setNuevaTasa] = useState('');
  const [tasaCompra, setTasaCompra] = useState('');
  const [tasaVenta, setTasaVenta] = useState('');
  const [form, setForm] = useState<ContratoServidumbreInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [pagosContrato, setPagosContrato] = useState<ContratoServidumbre | null>(null);
  const [pagos, setPagos] = useState<PagoServidumbre[]>([]);
  const [pagoForm, setPagoForm] = useState<PagoServidumbreInput | null>(null);
  const [editingPagoId, setEditingPagoId] = useState<number | null>(null);
  const [loadingPagos, setLoadingPagos] = useState(false);

  useEffect(() => {
    if (!isOpen || !celda) return;
    setLoading(true);
    fetchServidumbres(celda.id)
      .then(setItems)
      .catch((e) => notify(e instanceof Error ? e.message : 'Error al cargar contratos', 'error'))
      .finally(() => setLoading(false));
    fetchResumenServidumbre().then((r) => setResumen(r.resumen)).catch(() => {});
    fetchTipoCambioVigente().then((tc) => { if (tc) { const ref = tc.tasa_venta ?? tc.tasa; setTipoCambio(ref); setNuevaTasa(String(ref)); setTasaCompra(tc.tasa_compra != null ? String(tc.tasa_compra) : ''); setTasaVenta(tc.tasa_venta != null ? String(tc.tasa_venta) : String(tc.tasa)); } }).catch(() => {});
  }, [isOpen, celda, notify]);

  if (!celda) return null;

  const startNew = () => { const f = empty(celda.id); if (tipoCambio) f.tipo_cambio_referencial = tipoCambio; setEditingId(null); setForm(f); };
  const startEdit = (c: ContratoServidumbre) => {
    setEditingId(c.id);
    setForm({
      id_celda: c.id_celda, propietario_nombre: c.propietario_nombre, propietario_documento: c.propietario_documento ?? '', propietario_contacto: c.propietario_contacto ?? '',
      cuenta_bancaria: c.cuenta_bancaria ?? '', banco: c.banco ?? '', direccion_predio: c.direccion_predio ?? '', estado: c.estado, fecha_inicio: c.fecha_inicio ?? '', fecha_fin: c.fecha_fin ?? '', vigencia_meses: c.vigencia_meses ?? null,
      monto: c.monto ?? null, garantia_monto: c.garantia_monto ?? null, moneda: c.moneda ?? 'BOB', tipo_cambio_referencial: c.tipo_cambio_referencial ?? null, modalidad_pago: c.modalidad_pago, tipo_reajuste: c.tipo_reajuste ?? 'NINGUNO', reajuste_valor: c.reajuste_valor ?? null, reajuste_cada_meses: c.reajuste_cada_meses ?? null, dia_pago: c.dia_pago ?? null, proximo_pago: c.proximo_pago ?? '', ultimo_pago: c.ultimo_pago ?? '',
      observaciones: c.observaciones ?? '', documento_ref: c.documento_ref ?? '',
    });
  };

  const save = async () => {
    if (!form) return;
    if (!form.propietario_nombre.trim()) { notify('El propietario es obligatorio.', 'warning'); return; }
    setSaving(true);
    try {
      const saved = await saveServidumbre(form, editingId ?? undefined);
      setItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
      setForm(null); setEditingId(null);
      notify('Contrato guardado.', 'success');
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo guardar.', 'error'); }
    finally { setSaving(false); }
  };

  const openPagos = async (c: ContratoServidumbre) => {
    setPagosContrato(c); setPagoForm(null); setEditingPagoId(null); setLoadingPagos(true);
    try { setPagos(await fetchPagosServidumbre(c.id)); }
    catch (e) { notify(e instanceof Error ? e.message : 'No se pudieron cargar pagos.', 'error'); }
    finally { setLoadingPagos(false); }
  };

  const savePago = async () => {
    if (!pagosContrato || !pagoForm) return;
    try {
      const saved = await savePagoServidumbre(pagosContrato.id, pagoForm, editingPagoId ?? undefined);
      setPagos((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
      setPagoForm(null); setEditingPagoId(null);
      notify('Pago guardado.', 'success');
      // refrescar lista contratos para contadores
      const refreshed = await fetchServidumbres(celda.id); setItems(refreshed);
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo guardar el pago.', 'error'); }
  };

  const set = (k: keyof ContratoServidumbreInput, v: unknown) => setForm((p) => p ? ({ ...p, [k]: v }) : p);
  const setP = (k: keyof PagoServidumbreInput, v: unknown) => setPagoForm((p) => p ? ({ ...p, [k]: v }) : p);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Servidumbre / Contrato - ${celda.codigo}`} panelClassName="max-w-5xl p-6 max-h-[90vh] overflow-y-auto">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-300">Contratos y pagos de servidumbre del sitio.</p>
            {resumen && <p className="text-xs text-slate-500 mt-1">Vigentes: {resumen.vigentes ?? 0} · Por vencer 30d: {resumen.por_vencer_30 ?? 0} · 90d: {resumen.por_vencer_90 ?? 0} · Pagos pendientes: {resumen.pagos_pendientes ?? 0} · Atrasados: {resumen.pagos_atrasados ?? 0}</p>}
          </div>
          <div className="flex items-end gap-2">
            {canManage && (
              <div className="flex items-end gap-2 text-xs flex-wrap">
                <div><label className="block text-[10px] text-slate-500 mb-1">Compra (Bs/$us)</label><input className="w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs" type="number" step="0.0001" value={tasaCompra} onChange={(e)=>setTasaCompra(e.target.value)} placeholder="6.86" /></div>
                <div><label className="block text-[10px] text-slate-500 mb-1">Venta/Ref (Bs/$us)</label><input className="w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs" type="number" step="0.0001" value={tasaVenta || nuevaTasa} onChange={(e)=>{ setTasaVenta(e.target.value); setNuevaTasa(e.target.value); }} placeholder="6.96" /></div>
                <Button size="sm" variant="secondary" onClick={async ()=>{ const venta=Number(tasaVenta || nuevaTasa); const compra=tasaCompra?Number(tasaCompra):null; if(!venta||venta<=0){notify('Ingresa un tipo de cambio válido.','warning'); return;} try{ const tc=await saveTipoCambio({fecha:new Date().toISOString().slice(0,10), tasa:venta, tasa_compra:compra, tasa_venta:venta, fuente:'MANUAL'}); const ref=tc.tasa_venta ?? tc.tasa; setTipoCambio(ref); setNuevaTasa(String(ref)); setTasaVenta(String(ref)); if(tc.tasa_compra!=null) setTasaCompra(String(tc.tasa_compra)); notify('Tipo de cambio guardado.','success'); } catch(e){ notify(e instanceof Error?e.message:'No se pudo guardar TC.','error'); } }}>Guardar TC</Button>
              </div>
            )}
            {canManage && <Button size="sm" variant="primary" onClick={startNew}>Nuevo contrato</Button>}
          </div>
        </div>

        {form && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 bg-slate-50 dark:bg-slate-900/40">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="block text-xs mb-1">Propietario *</label><Input value={form.propietario_nombre} onChange={(e) => set('propietario_nombre', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">CI/NIT</label><Input value={form.propietario_documento ?? ''} onChange={(e) => set('propietario_documento', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Contacto</label><Input value={form.propietario_contacto ?? ''} onChange={(e) => set('propietario_contacto', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Banco</label><Input value={form.banco ?? ''} onChange={(e) => set('banco', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Cuenta bancaria</label><Input value={form.cuenta_bancaria ?? ''} onChange={(e) => set('cuenta_bancaria', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Dirección predio</label><Input value={form.direccion_predio ?? ''} onChange={(e) => set('direccion_predio', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Estado</label><select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={form.estado} onChange={(e) => set('estado', e.target.value)}>{['BORRADOR','VIGENTE','POR_VENCER','VENCIDO','RESCINDIDO'].map(s => <option key={s} value={s}>{s}</option>)}</select></div>
              <div><label className="block text-xs mb-1">Modalidad pago</label><select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={form.modalidad_pago} onChange={(e) => set('modalidad_pago', e.target.value)}>{['MENSUAL','TRIMESTRAL','SEMESTRAL','ANUAL','GLOBAL'].map(s => <option key={s} value={s}>{s}</option>)}</select></div>
              <div><label className="block text-xs mb-1">Moneda</label>
                <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={form.moneda ?? 'BOB'} onChange={(e) => { const m = e.target.value; set('moneda', m); if (m === 'USD' && !form.tipo_cambio_referencial && tipoCambio) set('tipo_cambio_referencial', tipoCambio); if (m === 'BOB') set('tipo_cambio_referencial', null); }}>
                  <option value="BOB">BOB (Bs)</option>
                  <option value="USD">USD ($us)</option>
                </select>
              </div>
              <div><label className="block text-xs mb-1">Monto ({form.moneda === 'USD' ? '$us' : 'Bs'})</label><Input type="number" value={form.monto ?? ''} onChange={(e) => set('monto', e.target.value === '' ? null : Number(e.target.value))} /></div>
              {form.moneda === 'USD' && (
                <div><label className="block text-xs mb-1">Tipo de cambio (Bs por $us)</label><Input type="number" step="0.0001" value={form.tipo_cambio_referencial ?? ''} onChange={(e) => set('tipo_cambio_referencial', e.target.value === '' ? null : Number(e.target.value))} /></div>
              )}
              {form.moneda === 'USD' && form.monto != null && form.tipo_cambio_referencial != null && (
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-end pb-2">Equivalente: <strong className="ml-1">{(form.monto * form.tipo_cambio_referencial).toFixed(2)} BOB</strong></div>
              )}
              <div><label className="block text-xs mb-1">Garantía (Bs)</label><Input type="number" value={form.garantia_monto ?? ''} onChange={(e) => set('garantia_monto', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="block text-xs mb-1">Vigencia (meses)</label><Input type="number" value={form.vigencia_meses ?? ''} onChange={(e) => set('vigencia_meses', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="block text-xs mb-1">Reajuste</label><select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={form.tipo_reajuste ?? 'NINGUNO'} onChange={(e) => set('tipo_reajuste', e.target.value)}><option value="NINGUNO">NINGUNO</option><option value="FIJO">FIJO</option><option value="IPC">IPC</option></select></div>
              <div><label className="block text-xs mb-1">Valor reajuste (%)</label><Input type="number" value={form.reajuste_valor ?? ''} onChange={(e) => set('reajuste_valor', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="block text-xs mb-1">Reajuste cada (meses)</label><Input type="number" value={form.reajuste_cada_meses ?? ''} onChange={(e) => set('reajuste_cada_meses', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="block text-xs mb-1">Fecha inicio</label><Input type="date" value={form.fecha_inicio ?? ''} onChange={(e) => set('fecha_inicio', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Fecha fin</label><Input type="date" value={form.fecha_fin ?? ''} onChange={(e) => set('fecha_fin', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Próximo pago</label><Input type="date" value={form.proximo_pago ?? ''} onChange={(e) => set('proximo_pago', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Último pago</label><Input type="date" value={form.ultimo_pago ?? ''} onChange={(e) => set('ultimo_pago', e.target.value)} /></div>
              <div className="sm:col-span-2"><label className="block text-xs mb-1">Observaciones</label><textarea className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" rows={2} value={form.observaciones ?? ''} onChange={(e) => set('observaciones', e.target.value)} /></div>
              <div className="sm:col-span-2"><label className="block text-xs mb-1">Archivo contrato (PDF/JPG/PNG)</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {editingId && <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="text-xs" onChange={async (e) => { const f = e.target.files?.[0]; if (!f || !editingId) return; try { const updated = await uploadArchivoServidumbre(editingId, f); setItems((prev)=>[updated,...prev.filter(x=>x.id!==updated.id)]); startEdit(updated); notify('Archivo adjuntado.','success'); } catch(err){ notify(err instanceof Error ? err.message : 'No se pudo adjuntar.','error'); } finally { e.target.value=''; } }} />}
                  {editingId && items.find(x=>x.id===editingId)?.tiene_archivo && <Button size="sm" variant="ghost" onClick={() => { const c = items.find(x=>x.id===editingId); if(c) void downloadArchivoServidumbre(c.id, c.archivo_nombre); }}>Descargar adjunto</Button>}
                  {!editingId && <span className="text-xs text-slate-500">Guarda el contrato para poder adjuntar un archivo.</span>}
                </div>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              {editingId && canManage && <Button variant="secondary" onClick={async () => { try { const msg = await aplicarReajusteServidumbre(editingId); notify(msg,'success'); const refreshed = await fetchServidumbres(celda.id); setItems(refreshed); const current = refreshed.find(x=>x.id===editingId); if(current) startEdit(current); } catch(e){ notify(e instanceof Error ? e.message : 'No se pudo aplicar reajuste','error'); } }}>Aplicar reajuste</Button>}
              <Button variant="secondary" onClick={() => { setForm(null); setEditingId(null); }}>Cancelar</Button>
              <Button variant="primary" onClick={() => void save()} disabled={saving}>{saving ? 'Guardando…' : 'Guardar contrato'}</Button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-500"><tr><th className="px-3 py-2 text-left">Propietario</th><th className="px-3 py-2 text-left">Modalidad</th><th className="px-3 py-2 text-left">Monto</th><th className="px-3 py-2 text-left">Vigencia</th><th className="px-3 py-2 text-left">Estado</th><th className="px-3 py-2"></th></tr></thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Cargando…</td></tr>
              : items.length === 0 ? <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Sin contratos registrados.</td></tr>
              : items.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2"><div className="font-medium text-slate-800 dark:text-slate-100">{c.propietario_nombre}</div><div className="text-xs text-slate-500">{c.propietario_documento || '—'}{(c.pagos_pendientes_count || c.pagos_atrasados_count) ? ` · Pend:${c.pagos_pendientes_count ?? 0} Atr:${c.pagos_atrasados_count ?? 0}` : ''}</div></td>
                  <td className="px-3 py-2">{c.modalidad_pago}</td>
                  <td className="px-3 py-2">{c.monto != null ? `${c.monto} ${c.moneda ?? 'BOB'}` : '—'}{c.moneda === 'USD' && c.monto_bob_referencial != null ? <div className="text-[10px] text-slate-500">= {c.monto_bob_referencial} BOB (TC {c.tipo_cambio_referencial ?? '—'})</div> : null}</td>
                  <td className="px-3 py-2 text-xs">{c.fecha_inicio || '—'} → {c.fecha_fin || '—'}{typeof c.dias_para_vencer === 'number' ? <div className={c.dias_para_vencer < 0 ? 'text-rose-500' : c.dias_para_vencer <= 30 ? 'text-amber-500' : c.dias_para_vencer <= 90 ? 'text-amber-400' : 'text-slate-500'}>{c.dias_para_vencer < 0 ? `Vencido hace ${Math.abs(c.dias_para_vencer)} días` : `Vence en ${c.dias_para_vencer} días`}</div> : null}</td>
                  <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-slate-300 dark:border-slate-700">{c.estado}</span></td>
                  <td className="px-3 py-2 text-right space-x-2">{canManage && <Button size="sm" variant="ghost" onClick={() => startEdit(c)}>Editar</Button>}<Button size="sm" variant="ghost" onClick={() => void openPagos(c)}>Pagos</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagosContrato && (
          <div className="rounded-xl border border-brand-200 dark:border-brand-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Pagos / obligaciones — {pagosContrato.propietario_nombre}</p>
                <p className="text-xs text-slate-500">Control de cronograma (pendiente/pagado/atrasado) y comprobante.</p>
              </div>
              <div className="flex gap-2">{canManage && <Button size="sm" variant="secondary" onClick={() => { setEditingPagoId(null); setPagoForm(emptyPago(pagosContrato.monto, pagosContrato.moneda, pagosContrato.tipo_cambio_referencial ?? tipoCambio)); }}>Nuevo pago</Button>}{canManage && <Button size="sm" variant="secondary" onClick={async () => { try { const msg = await generarCronogramaServidumbre(pagosContrato.id); notify(msg,'success'); setPagos(await fetchPagosServidumbre(pagosContrato.id)); } catch(e){ notify(e instanceof Error ? e.message : 'No se pudo generar cronograma.','error'); } }}>Generar cronograma</Button>}<Button size="sm" variant="ghost" onClick={() => setPagosContrato(null)}>Cerrar</Button></div>
            </div>
            {pagoForm && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div><label className="block text-xs mb-1">Periodo</label><Input value={pagoForm.periodo ?? ''} onChange={(e) => setP('periodo', e.target.value)} placeholder="2026-12 / 2026-T4" /></div>
                <div><label className="block text-xs mb-1">Fecha programada</label><Input type="date" value={pagoForm.fecha_programada ?? ''} onChange={(e) => setP('fecha_programada', e.target.value)} /></div>
                <div><label className="block text-xs mb-1">Fecha pago</label><Input type="date" value={pagoForm.fecha_pago ?? ''} onChange={(e) => setP('fecha_pago', e.target.value)} /></div>
                <div><label className="block text-xs mb-1">Monto</label><Input type="number" value={pagoForm.monto ?? ''} onChange={(e) => setP('monto', e.target.value === '' ? null : Number(e.target.value))} /></div>
                <div><label className="block text-xs mb-1">Estado</label><select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={pagoForm.estado} onChange={(e) => setP('estado', e.target.value)}>{['PENDIENTE','PAGADO','ATRASADO'].map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                <div><label className="block text-xs mb-1">Comprobante</label><Input value={pagoForm.comprobante ?? ''} onChange={(e) => setP('comprobante', e.target.value)} /></div>
                <div className="sm:col-span-3 flex gap-2 justify-end"><Button variant="secondary" onClick={() => { setPagoForm(null); setEditingPagoId(null); }}>Cancelar</Button><Button variant="primary" onClick={() => void savePago()}>Guardar pago</Button></div>
              </div>
            )}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500"><tr><th className="px-2 py-2 text-left">Periodo</th><th className="px-2 py-2">Programado</th><th className="px-2 py-2">Pagado</th><th className="px-2 py-2">Monto</th><th className="px-2 py-2">Estado</th><th className="px-2 py-2">Comprobante</th><th></th></tr></thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {loadingPagos ? <tr><td colSpan={7} className="px-2 py-4 text-center text-slate-500">Cargando…</td></tr>
                  : pagos.length === 0 ? <tr><td colSpan={7} className="px-2 py-4 text-center text-slate-500">Sin pagos registrados.</td></tr>
                  : pagos.map((p) => (
                    <tr key={p.id}>
                      <td className="px-2 py-2">{p.periodo || '—'}</td><td className="px-2 py-2 text-center">{p.fecha_programada || '—'}</td><td className="px-2 py-2 text-center">{p.fecha_pago || '—'}</td>
                      <td className="px-2 py-2 text-center">{p.monto != null ? `${p.monto} ${p.moneda ?? 'BOB'}` : '—'}{p.moneda === 'USD' && p.monto_bob != null ? <div className="text-[10px] text-slate-500">= {p.monto_bob} BOB</div> : null}</td>
                      <td className="px-2 py-2 text-center"><span className={`px-2 py-0.5 rounded-full font-semibold ${p.estado === 'PAGADO' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : p.estado === 'ATRASADO' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'}`}>{p.estado}</span></td>
                      <td className="px-2 py-2">{p.comprobante || '—'}</td>
                      <td className="px-2 py-2 text-right">{canManage && <Button size="sm" variant="ghost" onClick={() => { setEditingPagoId(p.id); setPagoForm({ periodo: p.periodo ?? '', fecha_programada: p.fecha_programada ?? '', fecha_pago: p.fecha_pago ?? '', monto: p.monto ?? null, moneda: p.moneda ?? 'BOB', tipo_cambio: p.tipo_cambio ?? null, estado: p.estado, comprobante: p.comprobante ?? '', observaciones: p.observaciones ?? '' }); }}>Editar</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
