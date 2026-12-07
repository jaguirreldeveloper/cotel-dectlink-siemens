import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/shared/ui/ThemeToggle';
import { ArrowRight, MapPinned, Radio, ShieldCheck, Workflow } from 'lucide-react';

interface LandingViewProps {
  onEnterDemo: () => void;
}

const zones = ['El Alto', 'Viacha', 'Laja', 'Achocalla', 'Pucarani'];

function CoverageMark() {
  return (
    <svg viewBox="0 0 520 420" className="w-full h-auto" role="img" aria-label="Representación esquemática de cobertura DECTlink sobre el área de servicio">
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="520" height="420" fill="#0f172a" />
      <rect width="520" height="420" fill="url(#grid)" />
      <circle cx="250" cy="210" r="150" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="1" />
      <circle cx="250" cy="210" r="105" fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth="1" />
      <circle cx="250" cy="210" r="58" fill="none" stroke="rgba(56,189,248,0.35)" strokeWidth="1" />
      <circle cx="250" cy="210" r="8" fill="#38bdf8" />
      <path d="M250 210 L390 120" stroke="rgba(52,211,153,0.55)" strokeWidth="1.5" />
      <path d="M250 210 L130 120" stroke="rgba(52,211,153,0.45)" strokeWidth="1.5" />
      <path d="M250 210 L120 300" stroke="rgba(52,211,153,0.35)" strokeWidth="1.5" />
      <path d="M250 210 L360 320" stroke="rgba(52,211,153,0.45)" strokeWidth="1.5" />
      <g fill="#e2e8f0" fontSize="11" fontFamily="ui-sans-serif, system-ui">
        <circle cx="390" cy="120" r="5" fill="#34d399" /><text x="400" y="124">RFP / El Alto</text>
        <circle cx="130" cy="120" r="5" fill="#34d399" /><text x="52" y="108">Zona EAI</text>
        <circle cx="120" cy="300" r="5" fill="#34d399" /><text x="48" y="318">Viacha</text>
        <circle cx="360" cy="320" r="5" fill="#34d399" /><text x="370" y="324">Laja / Pucarani</text>
      </g>
      <g fill="rgba(148,163,184,0.9)" fontSize="10" fontFamily="ui-sans-serif, system-ui">
        <text x="24" y="392">1880–1900 MHz · WLL / DECT</text>
        <text x="390" y="392">COTEL R.L.</text>
      </g>
    </svg>
  );
}

export function LandingView({ onEnterDemo }: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold tracking-tight text-slate-950 leading-none">COTEL R.L.</p>
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 mt-1">Siemens DECTlink</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onEnterDemo} className="hidden sm:inline-flex text-sm text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white px-3 py-2">
              Modo consulta
            </button>
            <ThemeToggle />
            <Link to="/acceso" className="inline-flex items-center gap-2 rounded-lg bg-slate-950 dark:bg-brand-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-slate-800 dark:hover:bg-brand-500 transition-colors">
              Ingresar
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-10 lg:pt-20 lg:pb-16 grid lg:grid-cols-[1fr_1.05fr] gap-10 lg:gap-14 items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-slate-500">Planta externa · La Paz, Bolivia</p>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-950 leading-[0.98] max-w-3xl">
              La red inalámbrica fija, bajo control operativo.
            </h1>
            <p className="mt-6 text-lg text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Sistema COTEL DECTlink para gestionar padrón, celdas RFP, cobertura y trabajo de campo en el área de servicio de El Alto y el altiplano.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/acceso" className="inline-flex items-center gap-2 rounded-lg bg-brand-600 text-white px-5 py-3 text-sm font-semibold hover:bg-brand-700 transition-colors">
                Ingresar al sistema
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button type="button" onClick={onEnterDemo} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                Ver en modo consulta
              </button>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
              <span>1880–1900 MHz</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span>Siemens DECTlink WLL</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span>Uso interno COTEL R.L.</span>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl shadow-slate-900/10">
            <div className="bg-slate-900 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-300 font-medium">Cobertura y celdas RFP — vista operativa</span>
              <span className="text-[11px] text-emerald-400">Área EAI</span>
            </div>
            <CoverageMark />
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white">
          <div className="max-w-7xl mx-auto px-6 py-14 grid md:grid-cols-3 gap-10">
            <div>
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center mb-4">
                <MapPinned className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-950">Padrón y territorio</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Abonados, zonas y georreferenciación en un mismo mapa operativo. Cada punto con su estado y contexto técnico.</p>
            </div>
            <div>
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center mb-4">
                <Radio className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-950">Celdas RFP y radio</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Inventario de celdas, estados, energía y capacidad. Simulación RF para decisiones de planta externa.</p>
            </div>
            <div>
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center mb-4">
                <Workflow className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-950">Operación trazable</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Órdenes de trabajo, cuadrillas, auditoría y reportes. Cada acción queda registrada con responsable y hora.</p>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 py-16 grid lg:grid-cols-[0.9fr_1.1fr] gap-12 items-start">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-slate-500">Área de servicio</p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950">Diseñado para la operación real de COTEL.</h2>
            <p className="mt-4 text-slate-600 leading-relaxed max-w-xl">
              El sistema concentra la información técnica que antes vivía dispersa: padrón, infraestructura, cobertura y mantenimiento. Acceso por roles para proteger la operación.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            <div className="grid sm:grid-cols-2 gap-8">
              <div>
                <p className="text-sm font-semibold text-slate-950">Cobertura</p>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  {zones.map((z) => (
                    <li key={z} className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />{z}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-950">Control de acceso</p>
                <ul className="mt-3 space-y-3 text-sm text-slate-600">
                  <li className="flex gap-2"><ShieldCheck className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />Perfiles por rol (jefatura, administración, campo, auditoría).</li>
                  <li className="flex gap-2"><ShieldCheck className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />Bitácora de cambios y trazabilidad operativa.</li>
                  <li className="flex gap-2"><ShieldCheck className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />Acceso interno autorizado por COTEL R.L.</li>
                </ul>
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-500">¿Tienes credenciales?</p>
              <Link to="/acceso" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800">
                Ir al acceso
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row gap-2 justify-between text-xs text-slate-500">
          <p>© 2026 COTEL R.L. — Cooperativa de Teléfonos La Paz. Uso interno.</p>
          <p>Siemens DECTlink · WLL 1880–1900 MHz</p>
        </div>
      </footer>
    </div>
  );
}
