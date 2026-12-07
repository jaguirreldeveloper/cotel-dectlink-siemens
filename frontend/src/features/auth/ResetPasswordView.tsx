import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Radio } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { ThemeToggle } from '@/shared/ui/ThemeToggle';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://127.0.0.1:8010';

export function ResetPasswordView() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const emailParam = params.get('email') || '';

  const [email, setEmail] = useState(emailParam);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!token) {
      setError('El enlace no es v?lido. Solicita uno nuevo.');
      return;
    }
    if (!email.trim() || !password || !passwordConfirmation) {
      setError('Completa todos los campos.');
      return;
    }
    if (password !== passwordConfirmation) {
      setError('La confirmaci?n de contrase?a no coincide.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          token,
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(data.message || 'No se pudo restablecer la contrase?a.');
        return;
      }
      setMessage(data.message || 'Contrase?a actualizada. Ya puedes iniciar sesi?n.');
      setTimeout(() => navigate('/acceso', { replace: true }), 1500);
    } catch {
      setError('No se pudo comunicar con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-4 mb-8">
          <Link to="/acceso" className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Volver al acceso
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-400">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <p className="text-slate-950 dark:text-white font-bold tracking-tight">COTEL R.L.</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Siemens DECTlink</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-white tracking-tight">Restablecer contrase?a</h1>
        <p className="mt-2 text-sm text-slate-400">Define una nueva contrase?a para tu cuenta.</p>

        {!token && (
          <div className="mt-6 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-sm">
            El enlace no incluye token. Solicita un nuevo enlace desde la pantalla de acceso.
          </div>
        )}

        {error && <div className="mt-6 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-200 text-sm" role="alert">{error}</div>}
        {message && <div className="mt-6 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-200 text-sm">{message}</div>}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Correo</label>
            <Input id="reset-email" dark type="email" icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </div>
          <div>
            <label htmlFor="reset-password" className="block text-sm font-medium text-slate-200 mb-1.5">Nueva contrase?a</label>
            <Input
              id="reset-password"
                            type={showPassword ? 'text' : 'password'}
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              trailing={
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label={showPassword ? 'Ocultar contrase?a' : 'Mostrar contrase?a'}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
          </div>
          <div>
            <label htmlFor="reset-password2" className="block text-sm font-medium text-slate-200 mb-1.5">Confirmar contrase?a</label>
            <Input id="reset-password2" dark type={showPassword ? 'text' : 'password'} icon={Lock} value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)} autoComplete="new-password" required />
          </div>
          <Button type="submit" variant="primary" size="lg" className="w-full justify-center" disabled={loading || !token}>
            {loading ? 'Guardando?' : 'Actualizar contrase?a'}
          </Button>
        </form>
      </div>
    </div>
  );
}
