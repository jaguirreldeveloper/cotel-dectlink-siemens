<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0 12mm; font-family: DejaVu Sans, Arial, sans-serif; font-size: 9px; color: #334155; }
    .wrap { width: 100%; border-bottom: 1px solid #cbd5e1; padding-bottom: 2mm; }
    .row { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; }
    .brand { font-weight: 700; color: #0f172a; font-size: 10px; }
    .muted { color: #64748b; }
    .title { font-weight: 700; color: #0f172a; font-size: 10px; margin-top: 1mm; }
    .right { text-align: right; }
    .small { font-size: 8px; color: #475569; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="row">
      <div>
        <div><span class="brand">COTEL R.L.</span> <span class="muted">· {{ $system ?? 'COTEL R.L. — Siemens DECTlink' }}</span></div>
        <div class="small">{{ $module ?? 'Gestión de Planta Externa' }}</div>
        <div class="title">{{ $title ?? 'Reporte' }}</div>
      </div>
      <div class="right small">
        <div><strong>ID:</strong> {{ $id ?? '—' }}</div>
        <div><strong>Código:</strong> {{ $code ?? '—' }}</div>
      </div>
    </div>
  </div>
</body>
</html>
