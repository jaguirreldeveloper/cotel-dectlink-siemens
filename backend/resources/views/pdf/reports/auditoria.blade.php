@extends('pdf.layouts.institutional')

@section('content')
  @php use App\Support\PdfFormatter; @endphp

  <div class="meta-block avoid-break">
    <p class="meta-title">{{ $pdfHeader['title'] ?? 'Reporte de Auditoría' }}</p>
    <p class="meta-line"><strong>Total:</strong> {{ $total ?? count($rows ?? []) }} registro(s) &nbsp;·&nbsp; <strong>Generado:</strong> {{ $pdfHeader['generated_at'] ?? '—' }} &nbsp;·&nbsp; <strong>Por:</strong> {{ $pdfFooter['generated_by'] ?? '—' }}</p>
    @if(!empty($pdfFilters))
      <p class="meta-line"><strong>Filtros:</strong> {{ implode(' · ', array_map(fn($v) => PdfFormatter::text($v, ''), $pdfFilters)) }}</p>
    @endif
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th><th>Fecha (UTC-4)</th><th>Abonado</th><th>Estado anterior</th><th>Nuevo estado</th><th>Técnico</th><th>Detalle</th>
      </tr>
    </thead>
    <tbody>
      @forelse(($rows ?? []) as $idx => $r)
        <tr>
          <td>{{ $idx + 1 }}</td>
          <td>{{ PdfFormatter::dateTimeLaPaz($r['timestamp'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['abonadoNro'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['estadoAnterior'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['nuevoEstado'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['tecnico'] ?? null) }}</td>
          <td>{{ PdfFormatter::text($r['detalle'] ?? null) }}</td>
        </tr>
      @empty
        <tr><td colspan="7" class="muted">Sin registros para los filtros seleccionados.</td></tr>
      @endforelse
    </tbody>
  </table>
@endsection
