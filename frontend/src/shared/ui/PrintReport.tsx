import { formatDateTime } from '@/shared/utils/datetime';

interface PrintReportHeaderProps {
  system: string;
  title: string;
  generatedAt?: Date;
  meta?: string[];
  rightMeta?: string[];
}

export function PrintReportHeader({
  system,
  title,
  generatedAt = new Date(),
  meta = [],
  rightMeta = [],
}: PrintReportHeaderProps) {
  return (
    <header className='print-run-header hidden print:flex items-start justify-between gap-4 bg-white'>
      <div>
        <p className='font-bold text-lg text-slate-900'>COTEL R.L.</p>
        <p className='text-xs text-slate-600'>{system}</p>
        <p className='text-sm font-semibold mt-1 text-slate-900'>{title}</p>
        {meta.length > 0 && (
          <p className='text-[11px] text-slate-600 mt-1'>{meta.join(' · ')}</p>
        )}
      </div>
      <div className='text-right text-xs text-slate-600 shrink-0'>
        <p><span className='font-semibold'>Generado:</span> {formatDateTime(generatedAt)}</p>
        {rightMeta.map(item => (
          <p key={item}>{item}</p>
        ))}
      </div>
    </header>
  );
}

interface PrintReportRunningHeaderProps {
  system: string;
  title: string;
  generatedAt?: Date;
}

export function PrintReportRunningHeader({
  system,
  title,
  generatedAt = new Date(),
}: PrintReportRunningHeaderProps) {
  return (
    <div className='print-run-header hidden print:flex items-start justify-between gap-4 bg-white'>
      <div>
        <p className='font-bold text-sm text-slate-900'>COTEL R.L.</p>
        <p className='text-[10px] text-slate-600'>{system} · {title}</p>
      </div>
      <div className='text-right text-[10px] text-slate-600 shrink-0'>
        <p><span className='font-semibold'>Generado:</span> {formatDateTime(generatedAt)}</p>
      </div>
    </div>
  );
}

interface PrintReportFooterProps {
  user?: string | null;
}

export function PrintReportFooter({ user }: PrintReportFooterProps) {
  return (
    <footer className='print-run-footer hidden print:block text-[10px] text-slate-500 bg-white'>
      COTEL DECTlink · Uso interno · Generado por {user ?? '—'}
    </footer>
  );
}
