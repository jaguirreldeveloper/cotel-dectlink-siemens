<!doctype html>
<html lang="es">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
  <meta charset="utf-8">
  <title>{{ $pdfHeader['title'] ?? 'Reporte' }}</title>
  <style>
    @page { margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: DejaVu Sans, Arial, sans-serif;
      font-size: 11px;
      color: #0f172a;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page { padding: 0; }
    .meta-block { margin-bottom: 14px; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; }
    .meta-title { font-size: 12px; font-weight: 700; color: #0f172a; margin: 0 0 4px 0; }
    .meta-line { font-size: 10px; color: #475569; margin: 2px 0; }
    h2.section { font-size: 11px; font-weight: 700; color: #0f172a; margin: 16px 0 8px 0; padding-bottom: 4px; border-bottom: 1px solid #cbd5e1; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 6px 8px; vertical-align: top; text-align: left; border-bottom: 1px solid #e2e8f0; word-break: break-word; }
    th { background: #f1f5f9; color: #334155; font-weight: 700; font-size: 10px; }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    .kv { width: 100%; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; }
    .kv td { border-bottom: 1px solid #e2e8f0; font-size: 10.5px; }
    .kv tr:last-child td { border-bottom: none; }
    .kv .k { width: 34%; background: #f8fafc; color: #334155; font-weight: 600; }
    .muted { color: #64748b; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 9px; font-weight: 700; background: #e2e8f0; color: #334155; }
    .avoid-break { break-inside: avoid; page-break-inside: avoid; }
  </style>
  @stack('styles')
</head>
<body>
  <div class="page">
    @yield('content')
  </div>
</body>
</html>
