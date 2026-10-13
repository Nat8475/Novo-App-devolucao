import type { Context } from 'hono';
import {
  formatarMomentoErro,
  gerarCodigoErro,
  impressaoDigital,
  limparDadosSensiveis,
} from '@/shared/erros';
import { prepararGithub, type ResultadoGithub } from './services/github';
import type { AppEnv } from './tipos';

/**
 * Registro de erros (requisitos §19.6): todo erro inesperado ganha um código para o suporte,
 * vai para o log do Worker e, na publicação com os segredos do GitHub, vira issue (o mesmo erro
 * de novo vira comentário na mesma issue).
 */

export type DadosErro = {
  origem: 'api' | 'tela' | 'tarefa';
  mensagem: string;
  pilha?: string;
  /** API: "GET /api/notas/12". Tela: o caminho da tela. Tarefa: o nome da tarefa agendada. */
  onde: string;
  usuarioId?: number;
  /** Navegador de quem viu o erro (erros de tela). */
  navegador?: string;
  /** Pilha de componentes do React (erros de tela). */
  componentes?: string;
};

/** O mesmo erro não vai de novo ao GitHub antes deste intervalo (por instância do Worker). */
const INTERVALO_MESMO_ERRO = 10 * 60_000;
/** No máximo estes relatos ao GitHub por hora (por instância): uma pane não vira avalanche. */
const MAXIMO_POR_HORA = 30;

const enviados = new Map<string, number>();
let janela = { inicio: 0, quantidade: 0 };

/** Esquece os relatos enviados (para os testes). */
export function limparMemoriaDeErros() {
  enviados.clear();
  janela = { inicio: 0, quantidade: 0 };
}

function podeRelatar(impressao: string, agora: number) {
  const ultimo = enviados.get(impressao);
  if (ultimo !== undefined && agora - ultimo < INTERVALO_MESMO_ERRO) return false;
  if (agora - janela.inicio >= 60 * 60_000) janela = { inicio: agora, quantidade: 0 };
  if (janela.quantidade >= MAXIMO_POR_HORA) return false;
  janela.quantidade++;
  enviados.set(impressao, agora);
  // A memória não cresce sem limite.
  if (enviados.size > 500) enviados.delete(enviados.keys().next().value!);
  return true;
}

const NOMES_AMBIENTE: Record<string, string> = { producao: 'produção', testes: 'testes' };

const ONDE: Record<DadosErro['origem'], { rotulo: string; titulo: string }> = {
  api: { rotulo: 'API', titulo: 'na API' },
  tela: { rotulo: 'Tela', titulo: 'na tela' },
  tarefa: { rotulo: 'Tarefa agendada', titulo: 'na tarefa agendada' },
};

function bloco(texto: string) {
  // Crases no texto não fecham o bloco de código.
  return `\`\`\`\n${texto.replaceAll('```', "'''")}\n\`\`\``;
}

/**
 * Registra o erro: devolve o código na hora e o envio ao GitHub para rodar em segundo plano
 * (`waitUntil`), sem atrasar a resposta.
 */
export function registrarErro(
  env: AppEnv['Bindings'],
  /** Endereço do pedido que falhou; `null` na tarefa agendada. */
  url: string | null,
  dados: DadosErro,
  opcoes: { agora?: Date; fetcher?: typeof fetch } = {},
): { codigo: string; envio: Promise<ResultadoGithub | null> } {
  const agora = opcoes.agora ?? new Date();
  const codigo = gerarCodigoErro(agora);
  const mensagem = limparDadosSensiveis(dados.mensagem);
  const pilha = dados.pilha && limparDadosSensiveis(dados.pilha);
  const impressao = impressaoDigital(dados.origem, dados.mensagem, dados.pilha);
  const ambiente = NOMES_AMBIENTE[env.AMBIENTE] ?? env.AMBIENTE;

  // O log do Worker (Cloudflare › Observability) guarda tudo, inclusive no modo simulado.
  console.error(
    JSON.stringify({ erro: codigo, impressao, origem: dados.origem, onde: dados.onde, mensagem }),
    pilha ?? '',
  );

  const github = prepararGithub(env, url, opcoes.fetcher);
  if (github.modo === 'simulado' || !podeRelatar(impressao, agora.getTime())) {
    return {
      codigo,
      envio: Promise.resolve(github.modo === 'simulado' ? { tipo: 'simulado' } : null),
    };
  }

  const quem = dados.usuarioId ? `usuário #${dados.usuarioId}` : 'sem login';
  const linhas = [
    `**Código:** \`${codigo}\``,
    `**Ambiente:** ${ambiente}`,
    `**Quando:** ${formatarMomentoErro(agora)} (Brasília)`,
    `**Onde:** ${ONDE[dados.origem].rotulo} \`${limparDadosSensiveis(dados.onde)}\``,
    `**Quem:** ${quem}`,
    ...(dados.navegador ? [`**Navegador:** ${limparDadosSensiveis(dados.navegador)}`] : []),
  ];
  const corpo = [
    linhas.join('  \n'),
    '### Mensagem',
    bloco(mensagem),
    ...(pilha ? ['### Pilha', bloco(pilha)] : []),
    ...(dados.componentes
      ? ['### Componentes', bloco(limparDadosSensiveis(dados.componentes))]
      : []),
    `<sub>Aberta automaticamente pelo RMS (requisitos §19.6). Impressão digital \`${impressao}\`: o mesmo erro, enquanto esta issue estiver aberta, entra como comentário aqui.</sub>`,
  ].join('\n\n');

  const resumo = mensagem.split('\n')[0].slice(0, 90);
  const prefixo = env.AMBIENTE === 'producao' ? '' : `[${ambiente}] `;
  const envio = github
    .relatar({
      impressao,
      titulo: `${prefixo}Erro ${ONDE[dados.origem].titulo}: ${resumo} [${impressao}]`,
      corpo,
      ocorrencia: `Nova ocorrência: \`${codigo}\` · ${formatarMomentoErro(agora)} · ${quem} · \`${limparDadosSensiveis(dados.onde)}\``,
    })
    .then((resultado) => {
      if (resultado.tipo === 'falha') {
        console.error(`Não foi possível relatar ${codigo} ao GitHub: ${resultado.mensagem}`);
      }
      return resultado;
    });
  return { codigo, envio };
}

/** Roda depois da resposta, quando o Worker permite (nos testes, `app.request` não tem). */
export function emSegundoPlano(c: Context<AppEnv>, tarefa: Promise<unknown>) {
  try {
    c.executionCtx.waitUntil(tarefa);
  } catch {
    void tarefa;
  }
}
