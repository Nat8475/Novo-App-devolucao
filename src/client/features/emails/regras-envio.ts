import type { ModoEnvio } from '@/shared/configuracoes';
import { MAXIMO_AGENDAMENTO_DIAS } from '@/shared/emails/envio';

/** Escolhas do envio do e-mail de NFD no lançamento (rodada 3a, tela 2). */
export type OpcoesEnvio = {
  /** Só muda quando o Admin deixou o envio opcional (requisitos §10.4). */
  enviar: boolean;
  agendar: boolean;
  /** Valor do campo `datetime-local` (hora do computador). */
  quando: string;
};

export function opcoesIniciais(modo: ModoEnvio | undefined): OpcoesEnvio {
  return { enviar: modo !== 'opcional-desmarcado', agendar: false, quando: '' };
}

/** Momento do agendamento em milissegundos (null = enviar agora). */
export function agendadoPara(opcoes: OpcoesEnvio): number | null {
  if (!opcoes.enviar || !opcoes.agendar || !opcoes.quando) return null;
  const ms = new Date(opcoes.quando).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** O que impede lançar com estas escolhas (null = pode). */
export function problemaDoEnvio(opcoes: OpcoesEnvio, agora = Date.now()): string | null {
  if (!opcoes.enviar || !opcoes.agendar) return null;
  const quando = agendadoPara(opcoes);
  if (quando == null) return 'Escolha a data e a hora do envio agendado.';
  if (quando <= agora) return 'Escolha uma data e hora futuras para o envio agendado.';
  if (quando > agora + MAXIMO_AGENDAMENTO_DIAS * 86_400_000) {
    return `Agende para no máximo ${MAXIMO_AGENDAMENTO_DIAS} dias à frente.`;
  }
  return null;
}

/** Texto do botão: "Lançar 3 notas e enviar 2 e-mails" (rodada 3a, tela 2). */
export function rotuloDoBotao(notas: number, emails: number, opcoes: OpcoesEnvio) {
  const lancar = `Lançar ${notas} ${notas === 1 ? 'nota' : 'notas'}`;
  if (!opcoes.enviar || !emails) return lancar;
  return `${lancar} e ${opcoes.agendar ? 'agendar' : 'enviar'} ${emails} ${emails === 1 ? 'e-mail' : 'e-mails'}`;
}
