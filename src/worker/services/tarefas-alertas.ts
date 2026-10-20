import { naHoraDaLimpeza } from '@/shared/retencao';
import type { Db } from '../db/cliente';
import type { AppEnv } from '../tipos';
import { apagarEnviosVencidos, executarAlertas } from './alertas';
import {
  apagarNotificacoesVencidas,
  enviarNotificacoesPorEmail,
  notificarEmailsComFalha,
  notificarPrazos,
} from './notificacoes';
import type { Tarefa } from './tarefas-agendadas';

/** Tarefas da central de notificações e dos alertas por tipo, a cada execução do cron. */
export function tarefasDeAlertas(db: Db, env: AppEnv['Bindings'], momento: number): Tarefa[] {
  return [
    {
      nome: 'alertas por tipo',
      executar: async () => {
        const resumos = await executarAlertas(db, env, momento, {
          medirArmazenamento: naHoraDaLimpeza(momento),
        });
        return resumos.length ? resumos.join(' ') : null;
      },
    },
    {
      // Em sequência: os avisos gravados agora já saem por e-mail na mesma execução.
      nome: 'notificações',
      executar: async () => {
        const falhas = await notificarEmailsComFalha(db, momento);
        const prazos = await notificarPrazos(db, momento);
        const emails = await enviarNotificacoesPorEmail(db, env, momento);
        return falhas || prazos || emails
          ? `Notificações: ${falhas + prazos} gravadas, ${emails} e-mails.`
          : null;
      },
    },
  ];
}

/** Limpezas diárias da central de notificações e dos alertas (prazos em `retencao`). */
export function limpezasDeAlertas(db: Db, momento: number): Tarefa[] {
  return [
    {
      nome: 'retenção das notificações',
      executar: async () => {
        const { apagadas } = await apagarNotificacoesVencidas(db, momento);
        return apagadas ? `Retenção: ${apagadas} notificações apagadas.` : null;
      },
    },
    {
      nome: 'retenção dos envios de alertas',
      executar: async () => {
        const { apagados } = await apagarEnviosVencidos(db, momento);
        return apagados ? `Retenção: ${apagados} envios de alertas apagados.` : null;
      },
    },
  ];
}
