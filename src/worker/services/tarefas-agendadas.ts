import { definirFormatoDados } from '@/shared/formatacao';
import { naHoraDaLimpeza } from '@/shared/retencao';
import { lerConfiguracao } from '../db/configuracoes';
import { criarDb } from '../db/cliente';
import { registrarErro } from '../erros';
import type { AppEnv } from '../tipos';
import { processarFilaDeEmails } from './emails-nfd';
import { enviarLembreteFilial } from './emails-transferencia';
import { lembrarFiliais } from './tarefas-lembrete-filial';
import { apagarPdfsVencidos, enviarRelatoriosAgendados } from './relatorios';
import { apagarArquivosNaoLancados } from './tarefas-arquivos-nao-lancados';
import { limpezasDeAlertas, tarefasDeAlertas } from './tarefas-alertas';
import { apagarLixeiraVencida } from './tarefas-lixeira';
import { apagarAcessosVencidos } from './tarefas-retencao-acessos';
import { apagarComprovantesVencidos } from './tarefas-retencao-comprovantes';
import { apagarFotosVencidas } from './tarefas-retencao-fotos';
import { apagarXmlsNaoLancados, apagarXmlsVencidos } from './tarefas-retencao-xmls';
import { apagarImagensIdentidadeSemUso } from './tarefas-identidade';
import { apagarTimbradosSemUso } from './tarefas-timbrado';
import { buscarXmlsNotasManuais } from './tarefas-xml-notas-manuais';
import { apagarEntregasVencidas, processarFilaWebhooks } from './webhooks';

type Bindings = AppEnv['Bindings'];

/** Cada tarefa devolve o resumo para o log, ou null quando não fez nada. */
export type Tarefa = { nome: string; executar: () => Promise<string | null> };

/**
 * Tarefas do cron (`wrangler.jsonc`, a cada 5 minutos): a fila de e-mails sempre; as limpezas
 * de retenção e a busca do XML das notas manuais só na hora da limpeza diária (3h de Brasília),
 * cada execução com um lote limitado.
 */
export function tarefasDoMomento(env: Bindings, momento: number): Tarefa[] {
  const db = criarDb(env.DB);
  const tarefas: Tarefa[] = [
    {
      nome: 'fila de e-mails',
      executar: async () => {
        // Datas e pesos dos e-mails no formato do Painel Admin (identidade).
        definirFormatoDados((await lerConfiguracao(db, 'identidade')).formato);
        const { enviados, falhas, apagadas } = await processarFilaDeEmails(db, env, momento);
        const partes = [
          (enviados || falhas) && `${enviados} enviados, ${falhas} com falha`,
          apagadas && `${apagadas} mensagens de falhas antigas apagadas`,
        ].filter(Boolean);
        return partes.length ? `E-mails da fila: ${partes.join('; ')}.` : null;
      },
    },
    {
      nome: 'fila de webhooks',
      executar: async () => {
        const { tentadas } = await processarFilaWebhooks(db, env.CHAVE_CRIPTOGRAFIA, momento);
        return tentadas ? `Webhooks: ${tentadas} entregas tentadas.` : null;
      },
    },
    {
      nome: 'relatórios agendados',
      executar: async () => {
        const { enviados, falhas } = await enviarRelatoriosAgendados(db, env, momento);
        return enviados || falhas
          ? `Relatórios agendados: ${enviados} enviados, ${falhas} com falha.`
          : null;
      },
    },
    ...tarefasDeAlertas(db, env, momento),
  ];
  if (naHoraDaLimpeza(momento)) {
    tarefas.push({
      nome: 'retenção dos webhooks',
      executar: async () => {
        const { apagadas } = await apagarEntregasVencidas(db, momento);
        return apagadas ? `Retenção: ${apagadas} entregas de webhook apagadas.` : null;
      },
    });
  }
  if (!naHoraDaLimpeza(momento)) return tarefas;
  // Lembrete à filial: uma vez por dia, junto das limpezas (a regra conta em dias).
  return [
    ...tarefas,
    ...limpezasDeAlertas(db, momento),
    {
      nome: 'lembrete à filial',
      executar: async () => {
        const { lembrados } = await lembrarFiliais(db, momento, async (link) => {
          const resultado = await enviarLembreteFilial(db, env, link.transferenciaId, {
            url: '',
            expiraEm: link.expiraEm,
          });
          if (!resultado.ok) throw new Error(resultado.erro);
        });
        return lembrados ? `Lembrete à filial: ${lembrados} links marcados.` : null;
      },
    },
    {
      nome: 'retenção das fotos',
      executar: async () => {
        const { apagadas } = await apagarFotosVencidas(db, env, momento);
        return apagadas ? `Retenção: ${apagadas} fotos apagadas.` : null;
      },
    },
    {
      nome: 'retenção dos XMLs',
      executar: async () => {
        const { apagados } = await apagarXmlsVencidos(db, momento);
        return apagados ? `Retenção: ${apagados} XMLs apagados.` : null;
      },
    },
    {
      nome: 'retenção dos registros de acesso',
      executar: async () => {
        const { registros, sessoes } = await apagarAcessosVencidos(db, momento);
        return registros || sessoes
          ? `Retenção: ${registros} registros de acesso e ${sessoes} sessões vencidas apagados.`
          : null;
      },
    },
    {
      nome: 'arquivos não lançados',
      executar: async () => {
        const { apagados } = await apagarArquivosNaoLancados(db, env, momento);
        return apagados ? `Arquivos não lançados apagados: ${apagados}.` : null;
      },
    },
    {
      nome: 'XMLs não lançados',
      executar: async () => {
        const { apagados } = await apagarXmlsNaoLancados(db, momento);
        return apagados ? `XMLs de notas não lançadas apagados: ${apagados}.` : null;
      },
    },
    {
      nome: 'retenção dos comprovantes',
      executar: async () => {
        const { apagados } = await apagarComprovantesVencidos(db, env, momento);
        return apagados ? `Retenção: ${apagados} comprovantes de entrega apagados.` : null;
      },
    },
    {
      nome: 'retenção dos PDFs de relatório',
      executar: async () => {
        const { apagados } = await apagarPdfsVencidos(db, env, momento);
        return apagados ? `Retenção: ${apagados} PDFs de relatório apagados.` : null;
      },
    },
    {
      nome: 'lixeira',
      executar: async () => {
        const { apagados } = await apagarLixeiraVencida(db, env, momento);
        return apagados ? `Lixeira: ${apagados} itens apagados de vez.` : null;
      },
    },
    {
      nome: 'papel timbrado sem uso',
      executar: async () => {
        const { apagados } = await apagarTimbradosSemUso(db, env, momento);
        return apagados ? `Papel timbrado: ${apagados} imagens sem uso apagadas.` : null;
      },
    },
    {
      nome: 'imagens da identidade sem uso',
      executar: async () => {
        const { apagados } = await apagarImagensIdentidadeSemUso(db, env, momento);
        return apagados ? `Identidade: ${apagados} imagens sem uso apagadas.` : null;
      },
    },
    {
      nome: 'XML das notas manuais',
      executar: async () => {
        const { consultadas, encontradas } = await buscarXmlsNotasManuais(db, env, {
          agora: momento,
        });
        return consultadas
          ? `XML das notas manuais: ${encontradas} encontrados em ${consultadas} consultas.`
          : null;
      },
    },
  ];
}

/**
 * Roda as tarefas do momento, cada uma independente: a falha de uma vai para o registro de
 * erros (requisitos §19.6) e não impede as outras.
 */
export async function executarTarefasAgendadas(
  env: Bindings,
  momento: number,
  tarefas: Tarefa[] = tarefasDoMomento(env, momento),
) {
  const resultados = await Promise.all(
    tarefas.map(async ({ nome, executar }) => {
      try {
        const resumo = await executar();
        if (resumo) console.log(resumo);
        return [nome, 'ok'] as const;
      } catch (erro) {
        await registrarErro(env, null, {
          origem: 'tarefa',
          mensagem: erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro),
          pilha: erro instanceof Error ? erro.stack : undefined,
          onde: nome,
        }).envio.catch(() => null);
        return [nome, 'falhou'] as const;
      }
    }),
  );
  return Object.fromEntries(resultados) as Record<string, 'ok' | 'falhou'>;
}
