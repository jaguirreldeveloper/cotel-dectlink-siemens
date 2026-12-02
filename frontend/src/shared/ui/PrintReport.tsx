import { APP_TIME_ZONE_NOTE, formatDateTime } from '@/shared/utils/datetime';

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
    <header className='flex items-start justify-between border-b-2 border-slate-900 pb-3 mb-4 gap-4 print-avoid-break'>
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

interface PrintReportFooterProps {
  user?: string | null;
  generatedAt?: Date;
}

export function PrintReportFooter({ user, generatedAt = new Date() }: PrintReportFooterProps) {
  return (
    <footer className='mt-6 border-t border-slate-300 pt-2 text-[10px] text-slate-500 print-avoid-break'>
      Documento generado por COTEL DECTlink · Uso interno · {user ?? '—'} · {formatDateTime(generatedAt)} · {APP_TIME_ZONE_NOTE}
    </footer>
  );
}
