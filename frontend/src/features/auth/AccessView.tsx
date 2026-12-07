import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  MapPin,
  Radio,
  ShieldCheck,
  Signal,
} from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Modal } from '@/shared/ui/Modal';
import { ThemeToggle } from '@/shared/ui/ThemeToggle';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://127.0.0.1:8010';

interface AccessViewProps {
  onLogin: (email: string, password: string, rememberMe: boolean) => Promise<{ success: boolean; message?: string }>;
  onEnterDemo: () => void;
  isLoading?: boolean;
}

const SUPPORT_EMAIL = 'sistemas@cotel.bo';

function buildMailto(subject: string, body: string) {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function AccessView({ onLogin, onEnterDemo, isLoading = false }: AccessViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get('next') || '';

  const [sessionNotice, setSessionNotice] = useState<string | null>(() => {
    try {
      const msg = window.sessionStorage.getItem('cotel_auth_notice');
      if (msg) window.sessionStorage.removeItem('cotel_auth_notice');
      return msg;
    } catch {
      return null;
    }
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const [requestOpen, setRequestOpen] = useState(false);
  const [requestSent, setRequestSent] = useState<string | null>(null);
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestForm, setRequestForm] = useState({
    nombre: '',
    correo: '',
    area: '',
    rol: '',
    motivo: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Ingresa tu correo y contraseña.');
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const result = await onLogin(email.trim(), password, rememberMe);
      if (!result.success) {
        setErrorMessage(result.message || 'Credenciales inválidas. Verifica tus datos.');
        return;
      }
      navigate(next.startsWith('/') ? next : '/', { replace: true });
    } catch {
      setErrorMessage('No se pudo comunicar con el servidor. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForgot = () => {
    setForgotEmail(email.trim());
    setForgotNotice(null);
    setForgotOpen(true);
  };

  const forgotMailto = buildMailto(
    'Solicitud de restablecimiento de contraseña - COTEL DECTlink',
    [
      'Hola equipo de sistemas,',
      '',
      'Solicito el restablecimiento de mi contraseña para el sistema COTEL DECTlink / Planta Externa.',
      '',
      `Correo de la cuenta: ${forgotEmail.trim() || '(completar)'}`,
      `Fecha: ${new Date().toLocaleString('es-BO')}`,
      '',
      'Gracias.',
    ].join('\n'),
  );

  const submitForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = forgotEmail.trim();
    if (!value) {
      setForgotNotice('Ingresa el correo de tu cuenta.');
      return;
    }
    setForgotSubmitting(true);
    setForgotNotice(null);
    try {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: value }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      setForgotNotice(data.message || (res.ok ? 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.' : 'No se pudo procesar la solicitud.'));
    } catch {
      setForgotNotice('No se pudo comunicar con el servidor. Puedes usar la opci?n de correo como alternativa.');
    } finally {
      setForgotSubmitting(false);
    }
  };

  const copyText = async (text: string, onDone: (msg: string) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onDone('Solicitud copiada al portapapeles.');
    } catch {
      onDone('No se pudo copiar automáticamente. Usa el botón de correo.');
    }
  };

  const requestBody = [
    'Hola equipo de sistemas,',
    '',
    'Solicito acceso al sistema COTEL DECTlink / Planta Externa.',
    '',
    `Nombre completo: ${requestForm.nombre || '(completar)'}`,
    `Correo corporativo: ${requestForm.correo || '(completar)'}`,
    `?rea/Departamento: ${requestForm.area || '(completar)'}`,
    `Rol solicitado: ${requestForm.rol || '(completar)'}`,
    `Motivo: ${requestForm.motivo || '(completar)'}`,
    `Fecha: ${new Date().toLocaleString('es-BO')}`,
  ].join('\n');

  const requestMailto = buildMailto('Solicitud de acceso - COTEL DECTlink', requestBody);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestForm.nombre.trim() || !requestForm.correo.trim() || !requestForm.area.trim() || !requestForm.rol.trim()) {
      setRequestSent('Completa nombre, correo, ?rea y rol solicitado.');
      return;
    }
    setRequestSubmitting(true);
    setRequestSent(null);
    try {
      const res = await fetch(`${API_BASE}/api/auth/access-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          nombre: requestForm.nombre.trim(),
          correo: requestForm.correo.trim(),
          area: requestForm.area.trim(),
          rol_solicitado: requestForm.rol,
          motivo: requestForm.motivo.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok && res.status !== 202) {
        setRequestSent(data.message || 'No se pudo enviar la solicitud.');
        return;
      }
      setRequestSent(data.message || 'Solicitud recibida. Un administrador revisar? tu acceso.');
      setRequestForm({ nombre: '', correo: '', area: '', rol: '', motivo: '' });
    } catch {
      setRequestSent('No se pudo comunicar con el servidor. Puedes usar "Preparar correo" como alternativa.');
    } finally {
      setRequestSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        {/* Brand panel */}
        <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800 lg:border-b-0 lg:border-r bg-white dark:bg-[#0b1220] px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between">
          <div className="absolute inset-0 opacity-[0.08] dark:opacity-[0.18]" aria-hidden="true"
            style={{ backgroundImage: 'linear-gradient(rgba(148,163,184,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.18) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
          <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-brand-500/10 blur-3xl" aria-hidden="true" />
          <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" aria-hidden="true" />

          <div className="relative">
            <div className="flex items-center justify-between gap-4">
              <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                <ArrowLeft className="w-4 h-4" />
                Volver al inicio
              </Link>
              <ThemeToggle />
            </div>

            <div className="mt-10 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-400">
                <Radio className="w-5 h-5" />
              </div>
              <div>
                <p className="text-slate-950 dark:text-white font-bold tracking-tight text-lg leading-none">COTEL R.L.</p>
                <p className="text-xs text-brand-700 dark:text-brand-300 mt-1 tracking-wide uppercase">Siemens DECTlink · Planta Externa</p>
              </div>
            </div>

            <p className="mt-10 text-xs font-semibold tracking-[0.2em] uppercase text-slate-500 dark:text-slate-400">Acceso seguro</p>
            <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white max-w-xl leading-[1.1]">
              Consola operativa de red inalámbrica fija.
            </h1>
            <p className="mt-5 text-base text-slate-600 dark:text-slate-400 max-w-lg leading-relaxed">
              Ingresa para gestionar padrón, celdas RFP, cobertura y operación técnica en El Alto, La Paz y zonas de servicio.
            </p>

            <dl className="mt-10 grid gap-4 sm:grid-cols-2 max-w-lg">
              <div className="border-t border-slate-200 dark:border-slate-700/80 pt-4">
                <dt className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-500 flex items-center gap-2"><Signal className="w-3.5 h-3.5 text-brand-400" />Banda operativa</dt>
                <dd className="mt-2 text-sm text-slate-700 dark:text-slate-200">1880–1900 MHz (DECT)</dd>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700/80 pt-4">
                <dt className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-500 flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-emerald-400" />Área de servicio</dt>
                <dd className="mt-2 text-sm text-slate-700 dark:text-slate-200">El Alto · Viacha · Laja · entorno EAI</dd>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700/80 pt-4">
                <dt className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-500 flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5 text-amber-400" />Uso</dt>
                <dd className="mt-2 text-sm text-slate-700 dark:text-slate-200">Interno, con roles y trazabilidad</dd>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700/80 pt-4">
                <dt className="text-xs uppercase tracking-wide text-slate-500">Soporte</dt>
                <dd className="mt-2 text-sm text-slate-700 dark:text-slate-200">{SUPPORT_EMAIL}</dd>
              </div>
            </dl>
          </div>

          <p className="relative mt-10 text-xs text-slate-500 dark:text-slate-500">© 2026 COTEL R.L. · La Paz, Bolivia.</p>
        </section>

        {/* Form panel */}
        <section className="px-6 py-10 sm:px-10 lg:px-14 flex items-center justify-center bg-[var(--app-bg)] dark:bg-slate-950">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-700 dark:text-brand-400">COTEL DECTlink</p>
              <h2 className="mt-3 text-2xl font-bold text-slate-950 dark:text-white tracking-tight">Iniciar sesión</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Usa tu cuenta corporativa de operador.</p>
            </div>

            {sessionNotice && !errorMessage && (
              <div className="mb-5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-sm flex items-start gap-2.5" role="status">
                <Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <span>{sessionNotice}</span>
              </div>
            )}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-200 text-sm flex items-start gap-2.5" role="alert">
                <Info className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="access-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Correo electrónico</label>
                <Input
                  id="access-email"
                  type="email"
                  icon={Mail}
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre.apellido@cotel.bo"
                  disabled={isSubmitting || isLoading}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="access-password" className="block text-sm font-medium text-slate-700 dark:text-slate-200">Contraseña</label>
                  <button type="button" onClick={openForgot} className="text-xs text-brand-700 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300 transition-colors">
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <Input
                  id="access-password"
                  type={showPassword ? 'text' : 'password'}
                  icon={Lock}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                  disabled={isSubmitting || isLoading}
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-brand-600 focus:ring-brand-500 w-4 h-4"
                />
                <span>Recordar sesión en este equipo</span>
              </label>

              <Button type="submit" variant="primary" size="lg" className="w-full !py-3 justify-center font-semibold" disabled={isSubmitting || isLoading}>
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Verificando...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Ingresar
                    <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </Button>
            </form>

            <div className="mt-8 space-y-4 border-t border-slate-200 dark:border-slate-800 pt-6">
              <button
                type="button"
                onClick={() => { onEnterDemo(); navigate('/'); }}
                className="w-full py-2.5 px-3 rounded-lg bg-transparent hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white text-sm border border-slate-300 dark:border-slate-800 transition flex items-center justify-center gap-2"
              >
                <Eye className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                Entrar en modo consulta (solo lectura)
              </button>

              <p className="text-sm text-slate-600 dark:text-slate-400 text-center">
                ¿No tienes cuenta?{' '}
                <button type="button" onClick={() => { setRequestSent(null); setRequestOpen(true); }} className="text-brand-700 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300 font-medium">
                  Solicitar acceso
                </button>
              </p>
            </div>
          </div>
        </section>
      </div>

      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Restablecer contraseña"
        panelClassName="max-w-lg p-6"
      >
        <form onSubmit={submitForgotPassword} className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
          <p>Ingresa tu correo corporativo. Si la cuenta existe, recibirás un enlace para restablecer tu contraseña.</p>
          <div>
            <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">Correo de tu cuenta</label>
            <Input id="forgot-email" type="email" icon={Mail} value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="nombre.apellido@cotel.bo" autoComplete="username" />
          </div>
          {forgotNotice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{forgotNotice}</p>}
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-2">
            <a href={forgotMailto} className="inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">Solicitar por correo</a>
            <Button type="submit" variant="primary" disabled={forgotSubmitting}>{forgotSubmitting ? 'Enviando?' : 'Enviar enlace'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Solicitar acceso"
        panelClassName="max-w-xl p-6 max-h-[90vh] overflow-y-auto"
      >
        <form onSubmit={submitRequest} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">Completa los datos. La solicitud se enviará por correo para revisión de un administrador.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="req-nombre" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">Nombre completo *</label>
              <Input id="req-nombre" value={requestForm.nombre} onChange={(e) => setRequestForm((s) => ({ ...s, nombre: e.target.value }))} placeholder="Nombre y apellido" required />
            </div>
            <div>
              <label htmlFor="req-correo" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">Correo corporativo *</label>
              <Input id="req-correo" type="email" icon={Mail} value={requestForm.correo} onChange={(e) => setRequestForm((s) => ({ ...s, correo: e.target.value }))} placeholder="nombre.apellido@cotel.bo" required />
            </div>
            <div>
              <label htmlFor="req-area" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">Área / Departamento *</label>
              <Input id="req-area" value={requestForm.area} onChange={(e) => setRequestForm((s) => ({ ...s, area: e.target.value }))} placeholder="Ej. Planta Externa" required />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="req-rol" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">Rol solicitado *</label>
              <select id="req-rol" value={requestForm.rol} onChange={(e) => setRequestForm((s) => ({ ...s, rol: e.target.value }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100" required>
                <option value="">Selecciona un rol</option>
                <option value="TECNICO">Técnico</option>
                <option value="SUPERVISOR">Supervisor</option>
                <option value="DESPACHADOR">Despachador</option>
                <option value="ENCARGADO_AREA">Encargado de área</option>
                <option value="JEFE_DEPARTAMENTO">Jefe de departamento</option>
                <option value="GERENTE_AREA">Gerente de área</option>
                <option value="AUDITOR">Auditor</option>
                <option value="ADMIN">Administrador</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="req-motivo" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">Motivo / necesidad operativa</label>
              <textarea id="req-motivo" value={requestForm.motivo} onChange={(e) => setRequestForm((s) => ({ ...s, motivo: e.target.value }))} rows={3} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100" placeholder="Describe brevemente para qué necesitas acceso" />
            </div>
          </div>
                    <p className="text-xs text-slate-500">Uso interno. La solicitud ser? revisada por un administrador COTEL.</p>
          {requestSent && <p className="text-sm text-emerald-600 dark:text-emerald-400">{requestSent}</p>}
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-2">
            <a href={requestMailto} className="inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">Preparar correo</a>
            <Button type="submit" variant="primary" disabled={requestSubmitting}>{requestSubmitting ? 'Enviando?' : 'Enviar solicitud'}</Button>
          </div>        </form>
      </Modal>
    </div>
  );
}
