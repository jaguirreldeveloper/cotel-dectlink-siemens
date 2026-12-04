@extends('pdf.layouts.institutional')

@section('content')
  @php
    use App\Support\PdfFormatter;
    $c = $cell ?? [];
    $rangos = is_array($c['rangosNumeracion'] ?? null) ? $c['rangosNumeracion'] : [];
    $rangosTexto = [];
    foreach ($rangos as $r) {
      if (is_array($r)) {
        $desde = PdfFormatter::text($r['desde'] ?? null, '');
        $hasta = PdfFormatter::text($r['hasta'] ?? null, '');
        if ($desde !== '' || $hasta !== '') $rangosTexto[] = trim($desde.'-'.$hasta, '-');
      } elseif (is_string($r) && trim($r) !== '') {
        $rangosTexto[] = trim($r);
      }
    }
  @endphp

  <div class="meta-block avoid-break">
    <p class="meta-title">{{ PdfFormatter::text($c['nombre'] ?? null, 'Celda RFP') }}</p>
    <p class="meta-line"><strong>Código:</strong> {{ PdfFormatter::text($c['codigo'] ?? null) }} &nbsp;·&nbsp; <strong>ID:</strong> {{ PdfFormatter::text($c['id'] ?? null) }} &nbsp;·&nbsp; <strong>Estado:</strong> {{ PdfFormatter::text($c['estado'] ?? null) }}</p>
    <p class="meta-line"><strong>Generado:</strong> {{ $pdfHeader['generated_at'] ?? '—' }} &nbsp;·&nbsp; <strong>Por:</strong> {{ $pdfFooter['generated_by'] ?? '—' }}</p>
    @if(!empty($pdfFilters))
      <p class="meta-line"><strong>Filtros/Contexto:</strong> {{ implode(' · ', array_map(fn($v) => PdfFormatter::text($v, ''), $pdfFilters)) }}</p>
    @endif
  </div>

  <h2 class="section">Identificación</h2>
  <table class="kv avoid-break">
    <tr><td class="k">Código</td><td>{{ PdfFormatter::text($c['codigo'] ?? null) }}</td></tr>
    <tr><td class="k">Nombre</td><td>{{ PdfFormatter::text($c['nombre'] ?? null) }}</td></tr>
    <tr><td class="k">Número de celda</td><td>{{ PdfFormatter::text($c['numeroCelda'] ?? null) }}</td></tr>
    <tr><td class="k">Tecnología</td><td>{{ PdfFormatter::text($c['tecnologia'] ?? null) }}</td></tr>
    <tr><td class="k">Modelo RFP</td><td>{{ PdfFormatter::text($c['rfpModelo'] ?? null) }}</td></tr>
    <tr><td class="k">Banda de frecuencia</td><td>{{ PdfFormatter::text($c['bandaFrecuencia'] ?? null) }}</td></tr>
    <tr><td class="k">Descripción</td><td>{{ PdfFormatter::text($c['descripcion'] ?? null) }}</td></tr>
  </table>

  <h2 class="section">Ubicación y jerarquía</h2>
  <table class="kv avoid-break">
    <tr><td class="k">Departamento</td><td>{{ PdfFormatter::text($c['departamento'] ?? null) }}</td></tr>
    <tr><td class="k">Municipio</td><td>{{ PdfFormatter::text($c['municipio'] ?? null) }}</td></tr>
    <tr><td class="k">Zona</td><td>{{ PdfFormatter::text($c['zona'] ?? null) }}</td></tr>
    <tr><td class="k">Dirección</td><td>{{ PdfFormatter::text($c['direccion'] ?? null) }}</td></tr>
    <tr><td class="k">Subcentral</td><td>{{ PdfFormatter::text($c['nombreSubcentral'] ?? null) }}</td></tr>
    <tr><td class="k">Latitud / Longitud</td><td>{{ PdfFormatter::coords($c['latitud'] ?? null, $c['longitud'] ?? null) }}</td></tr>
  </table>

  <h2 class="section">Estado y capacidad</h2>
  <table class="kv avoid-break">
    <tr><td class="k">Estado operativo</td><td>{{ PdfFormatter::text($c['estado'] ?? null) }}</td></tr>
    <tr><td class="k">Estado energía</td><td>{{ PdfFormatter::text($c['estadoEnergia'] ?? null) }}</td></tr>
    <tr><td class="k">Activo</td><td>{{ PdfFormatter::boolLabel($c['activo'] ?? null) }}</td></tr>
    <tr><td class="k">Fecha estado</td><td>{{ PdfFormatter::dateTimeLaPaz($c['fechaEstado'] ?? null) }}</td></tr>
    <tr><td class="k">Motivo estado</td><td>{{ PdfFormatter::text($c['motivoEstado'] ?? null) }}</td></tr>
    <tr><td class="k">Capacidad canales</td><td>{{ PdfFormatter::unit($c['capacidadCanales'] ?? null, 'canales', 0) }}</td></tr>
    <tr><td class="k">Capacidad abonados prevista</td><td>{{ PdfFormatter::unit($c['capacidadAbonadosPrevista'] ?? null, 'abonados', 0) }}</td></tr>
    <tr><td class="k">Usuarios actuales</td><td>{{ PdfFormatter::unit($c['usuariosActuales'] ?? null, 'usuarios', 0) }}</td></tr>
    <tr><td class="k">Radio cobertura</td><td>{{ PdfFormatter::unit($c['radioCoberturaKm'] ?? null, 'km', 2) }}</td></tr>
  </table>

  <h2 class="section">Energía, tierra y medición</h2>
  <table class="kv avoid-break">
    <tr><td class="k">Código DPI</td><td>{{ PdfFormatter::text($c['codigoDpi'] ?? null) }}</td></tr>
    <tr><td class="k">Número medidor</td><td>{{ PdfFormatter::text($c['numeroMedidor'] ?? null) }}</td></tr>
    <tr><td class="k">Resistencia tierra</td><td>{{ PdfFormatter::unit($c['resistenciaTierraOhm'] ?? null, 'Ω', 2) }}</td></tr>
    <tr><td class="k">Corriente flotante</td><td>{{ PdfFormatter::unit($c['corrienteFlotanteA'] ?? null, 'A', 2) }}</td></tr>
    <tr><td class="k">Corriente carga</td><td>{{ PdfFormatter::unit($c['corrienteCargaA'] ?? null, 'A', 2) }}</td></tr>
  </table>

  <h2 class="section">Numeración y observaciones</h2>
  <table class="kv avoid-break">
    <tr><td class="k">Rangos de numeración</td><td>{{ $rangosTexto === [] ? '—' : implode(' | ', $rangosTexto) }}</td></tr>
    <tr><td class="k">Observaciones</td><td>{{ PdfFormatter::text($c['observaciones'] ?? null) }}</td></tr>
    <tr><td class="k">Actualizado</td><td>{{ PdfFormatter::dateTimeLaPaz($c['updatedAt'] ?? null) }}</td></tr>
  </table>
@endsection
