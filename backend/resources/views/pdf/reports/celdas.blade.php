@extends('pdf.layouts.institutional')

@section('content')
  @php
    use App\Support\PdfFormatter;
    $etiquetaEstado = fn($e) => match($e) {
      'ACTIVA' => 'Activa', 'EN_PLANIFICACION' => 'En planificación', 'INACTIVA' => 'Inactiva',
      'EN_MANTENIMIENTO' => 'En mantenimiento', 'FUERA_SERVICIO' => 'Fuera de servicio', 'DADA_DE_BAJA' => 'Dada de baja',
      default => $e ?? '—',
    };
    $etiquetaEnergia = fn($e) => match($e) {
      'OK' => 'OK', 'SIN_ENERGIA' => 'Sin energía', 'EN_BATERIA' => 'En batería', 'DESCONOCIDO' => 'Desconocido',
      default => $e ?? '—',
    };
  @endphp

  <div class="meta-block avoid-break">
    <p class="meta-title">{{ $pdfHeader['title'] ?? 'Reporte de Celdas RFP' }}</p>
    <p class="meta-line"><strong>Total:</strong> {{ $total ?? count($cells ?? []) }} registro(s) &nbsp;·&nbsp; <strong>Generado:</strong> {{ $pdfHeader['generated_at'] ?? '—' }} &nbsp;·&nbsp; <strong>Por:</strong> {{ $pdfFooter['generated_by'] ?? '—' }}</p>
    @if(!empty($pdfFilters))
      <p class="meta-line"><strong>Filtros:</strong> {{ implode(' · ', array_map(fn($v) => PdfFormatter::text($v, ''), $pdfFilters)) }}</p>
    @endif
  </div>

  <table>
    <thead>
      <tr>
        @if(($vista ?? 'general') === 'tecnica')
          <th>#</th><th>Código</th><th>Nombre</th><th>Estado</th><th>Energía</th><th>Municipio</th><th>Zona</th><th>Subcentral</th><th>Lat</th><th>Lon</th><th>Canales</th><th>Abon. prev.</th><th>DPI</th><th>Medidor</th><th>Res.Ω</th><th>Rangos</th>
        @else
          <th>#</th><th>Código</th><th>Nombre</th><th>Subcentral</th><th>Estado</th><th>Municipio</th><th>Capacidad</th><th>Ocupación</th><th>Usuarios</th>
        @endif
      </tr>
    </thead>
    <tbody>
      @forelse(($cells ?? []) as $idx => $c)
        @php
          $usuarios = (int) ($c['usuariosActuales'] ?? 0);
          $cap = $c['capacidadCanales'] ?? null;
          $pct = ($cap && (int)$cap > 0) ? $usuarios.'/'.(int)$cap.' ('.(int)round(($usuarios/(int)$cap)*100).'%)' : '—';
          $rangos = collect($c['rangosNumeracion'] ?? [])->map(fn($r) => is_array($r) ? trim(($r['desde'] ?? '').'-'.($r['hasta'] ?? ''), '-') : (string)$r)->filter()->implode(' | ');
        @endphp
        <tr>
          @if(($vista ?? 'general') === 'tecnica')
            <td>{{ $idx + 1 }}</td>
            <td>{{ PdfFormatter::text($c['codigo'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['nombre'] ?? null) }}</td>
            <td>{{ $etiquetaEstado($c['estado'] ?? null) }}</td>
            <td>{{ $etiquetaEnergia($c['estadoEnergia'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['municipio'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['zona'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['nombreSubcentral'] ?? null) }}</td>
            <td>{{ $c['latitud'] !== null ? number_format((float)$c['latitud'], 5, '.', '') : '—' }}</td>
            <td>{{ $c['longitud'] !== null ? number_format((float)$c['longitud'], 5, '.', '') : '—' }}</td>
            <td>{{ PdfFormatter::text($c['capacidadCanales'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['capacidadAbonadosPrevista'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['codigoDpi'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['numeroMedidor'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['resistenciaTierraOhm'] ?? null) }}</td>
            <td>{{ $rangos !== '' ? $rangos : '—' }}</td>
          @else
            <td>{{ $idx + 1 }}</td>
            <td>{{ PdfFormatter::text($c['codigo'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['nombre'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['nombreSubcentral'] ?? null) }}</td>
            <td>{{ $etiquetaEstado($c['estado'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['municipio'] ?? null) }}</td>
            <td>{{ PdfFormatter::text($c['capacidadCanales'] ?? null) }}</td>
            <td>{{ $pct }}</td>
            <td>{{ $usuarios }}</td>
          @endif
        </tr>
      @empty
        <tr><td colspan="16" class="muted">Sin registros para los filtros seleccionados.</td></tr>
      @endforelse
    </tbody>
  </table>
@endsection
