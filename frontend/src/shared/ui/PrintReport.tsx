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
    <header className='print-run-header hidden print:flex items-start justify-between gap-3 bg-white'>
      <div className='min-w-0'>
        <p className='text-[11px] leading-tight text-slate-700'>
          <span className='font-bold text-slate-900'>COTEL R.L.</span>
          <span className='text-slate-400'> · </span>
          <span>{system}</span>
        </p>
        <p className='text-xs font-semibold leading-tight text-slate-900 mt-0.5 truncate'>{title}</p>
        {meta.length > 0 && (
          <p className='text-[10px] leading-tight text-slate-500 mt-0.5 truncate'>{meta.join(' · ')}</p>
        )}
      </div>
      <div className='text-right text-[10px] leading-tight text-slate-600 shrink-0'>
        <p><span className='font-semibold text-slate-700'>Generado:</span> {formatDateTime(generatedAt)}</p>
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
    <div className='print-run-header hidden print:flex items-start justify-between gap-3 bg-white'>
      <div className='min-w-0'>
        <p className='text-[11px] leading-tight text-slate-700'>
          <span className='font-bold text-slate-900'>COTEL R.L.</span>
          <span className='text-slate-400'> · </span>
          <span>{system}</span>
        </p>
        <p className='text-[10px] leading-tight text-slate-600 mt-0.5 truncate'>{title}</p>
      </div>
      <div className='text-right text-[10px] leading-tight text-slate-600 shrink-0'>
        <p><span className='font-semibold text-slate-700'>Generado:</span> {formatDateTime(generatedAt)}</p>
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
