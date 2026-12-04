@extends('pdf.layouts.institutional')

@section('content')
  @php use App\Support\PdfFormatter; @endphp

  <div class="meta-block avoid-break">
    <p class="meta-title">{{ $pdfHeader['title'] ?? 'Reporte de Abonados' }}</p>
    <p class="meta-line"><strong>Total:</strong> {{ $total ?? count($rows ?? []) }} registro(s) &nbsp;·&nbsp; <strong>Generado:</strong> {{ $pdfHeader['generated_at'] ?? '—' }} &nbsp;·&nbsp; <strong>Por:</strong> {{ $pdfFooter['generated_by'] ?? '—' }}</p>
    @if(!empty($pdfFilters))
      <p class="meta-line"><strong>Filtros:</strong> {{ implode(' · ', array_map(fn($v) => PdfFormatter::text($v, ''), $pdfFilters)) }}</p>
    @endif
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th><th>Nro</th><th>Número</th><th>Nombre</th><th>Dirección</th><th>Zona</th><th>Celda</th><th>Estado Op.</th><th>Estado</th><th>FAU</th><th>Señal</th>
      </tr>
    </thead>
    <tbody>
      @forelse(($rows ?? []) as $idx => $r)
        <tr>
          <td>{{ $idx + 1 }}</td>
          <td>{{ PdfFormatter::text($r['nro'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['numero'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['nombre'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['direccion'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['zona'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['celdaNombre'] ?? ($r['celdaId'] ?? null)) }}</td>
          <td>{{ PdfFormatter::text($r['estadoOperativo'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['estado'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['fauModel'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['signalDect'] ?? null) }}</td>
        </tr>
      @empty
        <tr><td colspan="11" class="muted">Sin registros para los filtros seleccionados.</td></tr>
      @endforelse
    </tbody>
  </table>
@endsection
