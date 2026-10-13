/** Frequências dos alertas (requisitos §11.1). */
export const FREQUENCIAS_ALERTA = ['diario', 'semanal', 'mensal'] as const;

export type FrequenciaAlerta = (typeof FREQUENCIAS_ALERTA)[number];

export const ROTULOS_FREQUENCIA: Record<FrequenciaAlerta, string> = {
  diario: 'diário',
  semanal: 'semanal',
  mensal: 'mensal',
};

/** Tipos de nota de retorno (requisitos §3). */
export const TIPOS_NOTA = ['falta', 'avaria', 'rejeicao'] as const;

export type TipoNota = (typeof TIPOS_NOTA)[number];

export const ROTULOS_TIPO_NOTA: Record<TipoNota, string> = {
  falta: 'Falta',
  avaria: 'Avaria',
  rejeicao: 'Rejeição',
};
