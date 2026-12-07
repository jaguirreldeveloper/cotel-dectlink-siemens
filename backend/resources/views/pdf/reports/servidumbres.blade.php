@extends('pdf.layouts.institutional')

@section('content')
  <div style="margin-bottom:10px;font-size:11px;color:#334155;">
    <strong>Resumen:</strong>
    Vigentes: {{ $resumen['vigentes'] ?? 0 }} ·
    Por vencer 30 días: {{ $resumen['por_vencer_30'] ?? 0 }} ·
    Por vencer 90 días: {{ $resumen['por_vencer_90'] ?? 0 }} ·
    Monto mensual vigente: {{ number_format((float)($resumen['monto_mensual_vigente'] ?? 0), 2) }} BOB
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:10px;">
    <thead>
      <tr style="background:#f1f5f9;">
        <th style="border:1px solid #cbd5e1;padding:4px;text-align:left;">Celda</th>
        <th style="border:1px solid #cbd5e1;padding:4px;text-align:left;">Propietario</th>
        <th style="border:1px solid #cbd5e1;padding:4px;">Modalidad</th>
        <th style="border:1px solid #cbd5e1;padding:4px;">Monto</th>
        <th style="border:1px solid #cbd5e1;padding:4px;">Equiv. Bs</th>
        <th style="border:1px solid #cbd5e1;padding:4px;">Inicio</th>
        <th style="border:1px solid #cbd5e1;padding:4px;">Fin</th>
        <th style="border:1px solid #cbd5e1;padding:4px;">Estado</th>
      </tr>
    </thead>
    <tbody>
      @forelse($items as $c)
        <tr>
          <td style="border:1px solid #e2e8f0;padding:4px;">{{ $c->celda?->codigo ?? $c->id_celda }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;">{{ $c->propietario_nombre }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;text-align:center;">{{ $c->modalidad_pago }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">{{ $c->monto !== null ? number_format((float)$c->monto,2).' '.($c->moneda ?? 'BOB') : '—' }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;text-align:right;">{{ $c->monto_bob_referencial !== null ? number_format((float)$c->monto_bob_referencial,2).' BOB' : ($c->moneda === 'BOB' && $c->monto !== null ? number_format((float)$c->monto,2).' BOB' : '—') }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;text-align:center;">{{ optional($c->fecha_inicio)->format('Y-m-d') ?? '—' }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;text-align:center;">{{ optional($c->fecha_fin)->format('Y-m-d') ?? '—' }}</td>
          <td style="border:1px solid #e2e8f0;padding:4px;text-align:center;">{{ $c->estado }}</td>
        </tr>
      @empty
        <tr><td colspan="8" style="border:1px solid #e2e8f0;padding:8px;text-align:center;color:#64748b;">Sin contratos registrados.</td></tr>
      @endforelse
    </tbody>
  </table>
@endsection
