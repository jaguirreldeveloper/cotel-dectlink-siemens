export type TipoCoordenadas = 'celdas' | 'abonados';

export interface FilaCoordenada {
  identificador: string;
  nombre: string;
  latActual: number | null;
  lngActual: number | null;
  lat: number | null;
  lng: number | null;
  precisionGps: string;
  accion: 'ACTUALIZAR' | 'SIN_CAMBIOS' | 'RECHAZADO';
  motivo: string | null;
}

export interface PreviewCoordenadas {
  tipo: TipoCoordenadas;
  filas: FilaCoordenada[];
  conteo: {
    ACTUALIZAR: number;
    SIN_CAMBIOS: number;
    RECHAZADO: number;
  };
}

export interface ResultadoAplicacion {
  tipo: TipoCoordenadas;
  aplicadas: number;
  sinCambios: number;
  rechazadas: number;
}

export interface EstadoGeorreferenciacion {
  celdas: number;
  abonados: number;
  sinDato: number;
  estimadas: number;
  reales: number;
  fueraRadio: number;
}
