import { useEffect, useState } from 'react';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { fetchServidumbres, saveServidumbre, type ContratoServidumbre, type ContratoServidumbreInput } from './servitudesApi';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  celda: { id: number; codigo: string; nombre: string } | null;
  canManage: boolean;
  notify: (message: string, variant?: 'success' | 'error' | 'warning') => void;
}

const empty = (idCelda: number): ContratoServidumbreInput => ({
  id_celda: idCelda,
  propietario_nombre: '',
  propietario_documento: '',
  propietario_contacto: '',
  direccion_predio: '',
  estado: 'VIGENTE',
  fecha_inicio: '',
  fecha_fin: '',
  vigencia_meses: null,
  monto: null,
  moneda: 'BOB',
  modalidad_pago: 'MENSUAL',
  dia_pago: null,
  proximo_pago: '',
  ultimo_pago: '',
  observaciones: '',
  documento_ref: '',
});

export function ServidumbreModal({ isOpen, onClose, celda, canManage, notify }: Props) {
  const [items, setItems] = useState<ContratoServidumbre[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<ContratoServidumbreInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !celda) return;
    setLoading(true);
    fetchServidumbres(celda.id)
      .then(setItems)
      .catch((e) => notify(e instanceof Error ? e.message : 'Error al cargar contratos', 'error'))
      .finally(() => setLoading(false));
  }, [isOpen, celda, notify]);

  if (!celda) return null;

  const startNew = () => { setEditingId(null); setForm(empty(celda.id)); };
  const startEdit = (c: ContratoServidumbre) => {
    setEditingId(c.id);
    setForm({
      id_celda: c.id_celda,
      propietario_nombre: c.propietario_nombre,
      propietario_documento: c.propietario_documento ?? '',
      propietario_contacto: c.propietario_contacto ?? '',
      direccion_predio: c.direccion_predio ?? '',
      estado: c.estado,
      fecha_inicio: c.fecha_inicio ?? '',
      fecha_fin: c.fecha_fin ?? '',
      vigencia_meses: c.vigencia_meses ?? null,
      monto: c.monto ?? null,
      moneda: c.moneda ?? 'BOB',
      modalidad_pago: c.modalidad_pago,
      dia_pago: c.dia_pago ?? null,
      proximo_pago: c.proximo_pago ?? '',
      ultimo_pago: c.ultimo_pago ?? '',
      observaciones: c.observaciones ?? '',
      documento_ref: c.documento_ref ?? '',
    });
  };

  const save = async () => {
    if (!form) return;
    if (!form.propietario_nombre.trim()) { notify('El propietario es obligatorio.', 'warning'); return; }
    setSaving(true);
    try {
      const saved = await saveServidumbre(form, editingId ?? undefined);
      setItems((prev) => {
        const next = prev.filter((x) => x.id !== saved.id);
        return [saved, ...next].sort((a,b) => (a.estado === 'VIGENTE' ? -1 : 1));
      });
      setForm(null); setEditingId(null);
      notify('Contrato guardado.', 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'No se pudo guardar.', 'error');
    } finally { setSaving(false); }
  };

  const set = (k: keyof ContratoServidumbreInput, v: unknown) => setForm((p) => p ? ({ ...p, [k]: v }) : p);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Servidumbre / Contrato - ${celda.codigo}`} panelClassName="max-w-4xl p-6 max-h-[90vh] overflow-y-auto">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">Contratos de servidumbre del sitio (propietario, vigencia y pagos).</p>
          {canManage && <Button size="sm" variant="primary" onClick={startNew}>Nuevo contrato</Button>}
        </div>

        {form && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 bg-slate-50 dark:bg-slate-900/40">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="block text-xs mb-1">Propietario *</label><Input value={form.propietario_nombre} onChange={(e) => set('propietario_nombre', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">CI/NIT</label><Input value={form.propietario_documento ?? ''} onChange={(e) => set('propietario_documento', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Contacto</label><Input value={form.propietario_contacto ?? ''} onChange={(e) => set('propietario_contacto', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Dirección predio</label><Input value={form.direccion_predio ?? ''} onChange={(e) => set('direccion_predio', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Estado</label>
                <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={form.estado} onChange={(e) => set('estado', e.target.value)}>
                  {['BORRADOR','VIGENTE','POR_VENCER','VENCIDO','RESCINDIDO'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div><label className="block text-xs mb-1">Modalidad pago</label>
                <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={form.modalidad_pago} onChange={(e) => set('modalidad_pago', e.target.value)}>
                  {['MENSUAL','TRIMESTRAL','SEMESTRAL','ANUAL','GLOBAL'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div><label className="block text-xs mb-1">Monto (Bs)</label><Input type="number" value={form.monto ?? ''} onChange={(e) => set('monto', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="block text-xs mb-1">Vigencia (meses)</label><Input type="number" value={form.vigencia_meses ?? ''} onChange={(e) => set('vigencia_meses', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="block text-xs mb-1">Fecha inicio</label><Input type="date" value={form.fecha_inicio ?? ''} onChange={(e) => set('fecha_inicio', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Fecha fin</label><Input type="date" value={form.fecha_fin ?? ''} onChange={(e) => set('fecha_fin', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Próximo pago</label><Input type="date" value={form.proximo_pago ?? ''} onChange={(e) => set('proximo_pago', e.target.value)} /></div>
              <div><label className="block text-xs mb-1">Último pago</label><Input type="date" value={form.ultimo_pago ?? ''} onChange={(e) => set('ultimo_pago', e.target.value)} /></div>
              <div className="sm:col-span-2"><label className="block text-xs mb-1">Observaciones</label><textarea className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" rows={2} value={form.observaciones ?? ''} onChange={(e) => set('observaciones', e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="secondary" onClick={() => { setForm(null); setEditingId(null); }}>Cancelar</Button>
              <Button variant="primary" onClick={() => void save()} disabled={saving}>{saving ? 'Guardando…' : 'Guardar contrato'}</Button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">Propietario</th>
                <th className="px-3 py-2 text-left">Modalidad</th>
                <th className="px-3 py-2 text-left">Monto</th>
                <th className="px-3 py-2 text-left">Vigencia</th>
                <th className="px-3 py-2 text-left">Estado</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Cargando…</td></tr>
              : items.length === 0 ? <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Sin contratos registrados.</td></tr>
              : items.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2"><div className="font-medium text-slate-800 dark:text-slate-100">{c.propietario_nombre}</div><div className="text-xs text-slate-500">{c.propietario_documento || '—'}</div></td>
                  <td className="px-3 py-2">{c.modalidad_pago}</td>
                  <td className="px-3 py-2">{c.monto != null ? `${c.monto} ${c.moneda ?? 'BOB'}` : '—'}</td>
                  <td className="px-3 py-2 text-xs">{c.fecha_inicio || '—'} → {c.fecha_fin || '—'}{typeof c.dias_para_vencer === 'number' ? <div className={c.dias_para_vencer < 0 ? 'text-rose-500' : c.dias_para_vencer <= 30 ? 'text-amber-500' : 'text-slate-500'}>{c.dias_para_vencer} días</div> : null}</td>
                  <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-slate-300 dark:border-slate-700">{c.estado}</span></td>
                  <td className="px-3 py-2 text-right">{canManage && <Button size="sm" variant="ghost" onClick={() => startEdit(c)}>Editar</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
