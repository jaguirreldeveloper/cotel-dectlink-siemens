<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0 12mm; font-family: DejaVu Sans, Arial, sans-serif; font-size: 8px; color: #475569; }
    .wrap { width: 100%; border-top: 1px solid #cbd5e1; padding-top: 2mm; display: flex; justify-content: space-between; gap: 8px; }
    .left { max-width: 75%; }
    .right { text-align: right; white-space: nowrap; color: #334155; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="left">
      {{ $classification ?? 'COTEL DECTlink — Uso interno' }}
      · Generado por: {{ $generated_by ?? '—' }}
      · {{ $generated_at ?? '—' }}
      @if(($id ?? '—') !== '—' || ($code ?? '—') !== '—')
        · RFP/ID: {{ $id ?? '—' }} · Código: {{ $code ?? '—' }}
      @endif
    </div>
    <div class="right">Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>
  </div>
</body>
</html>
