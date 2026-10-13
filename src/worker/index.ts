import { app } from './app';
import { executarTarefasAgendadas } from './services/tarefas-agendadas';
import type { AppEnv } from './tipos';

export default {
  fetch: app.fetch,

  /**
   * Tarefa agendada (cron do `wrangler.jsonc`, a cada 5 minutos): fila de e-mails sempre; às 3h
   * de Brasília, também a retenção das fotos, a limpeza dos arquivos não lançados e a busca do
   * XML das notas manuais (`services/tarefas-agendadas.ts`). Cada uma independente, com o
   * registro de erros se falhar.
   */
  async scheduled(controle, env, ctx) {
    ctx.waitUntil(executarTarefasAgendadas(env, controle.scheduledTime));
  },
} satisfies ExportedHandler<AppEnv['Bindings']>;
