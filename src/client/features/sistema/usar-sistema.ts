import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { situacaoManutencao, type SituacaoManutencao } from '@/shared/aviso-geral';
import { definirFormatoDados } from '@/shared/formatacao';
import { formatoDadosSchema, NOME_PADRAO, type FormatoDados } from '@/shared/identidade';
import { organizacaoMenuSchema, type OrganizacaoMenu } from '@/shared/organizacao-menu';
import { definirOrganizacaoMenu } from '@/client/app/shell/itens-visiveis';
import { CHAVE_SESSAO } from '@/client/features/acesso/usar-sessao';
import { api, lerResposta } from '@/client/lib/api';

/**
 * Configurações do sistema que valem para todos (requisitos §17): identidade, formato de dados,
 * aviso geral, manutenção e organização do menu. Vêm de `/api/sistema` (logado) ou
 * `/api/sistema/publico` (tela de entrar).
 */

const INTERVALO_MS = 60_000;
const INTERVALO_MANUTENCAO_MS = 20_000;

/** Última organização e formato recebidos, para o menu e as datas já saírem certos ao abrir. */
const GUARDADO = 'rms:sistema';

function lerGuardado(): { formato?: FormatoDados; organizacaoMenu?: OrganizacaoMenu } {
  try {
    const dados = JSON.parse(localStorage.getItem(GUARDADO) ?? '{}') as Record<string, unknown>;
    return {
      formato: formatoDadosSchema.safeParse(dados.formato).data,
      organizacaoMenu: organizacaoMenuSchema.safeParse(dados.organizacaoMenu).data,
    };
  } catch {
    return {};
  }
}

let aplicado = '';

/** Aplica formato e organização (devolve true se mudou algo). */
function aplicar(formato: FormatoDados, organizacaoMenu?: OrganizacaoMenu): boolean {
  const chave = JSON.stringify({ formato, organizacaoMenu });
  if (chave === aplicado) return false;
  aplicado = chave;
  definirFormatoDados(formato);
  if (organizacaoMenu) definirOrganizacaoMenu(organizacaoMenu);
  try {
    localStorage.setItem(GUARDADO, chave);
  } catch {
    // Sem armazenamento local: vale só nesta página.
  }
  return true;
}

// Ao carregar o módulo (antes da primeira tela), usa o que veio da última vez.
const guardado = lerGuardado();
if (guardado.formato) {
  definirFormatoDados(guardado.formato);
  if (guardado.organizacaoMenu) definirOrganizacaoMenu(guardado.organizacaoMenu);
  aplicado = JSON.stringify(guardado);
}

/** Dados de `/api/sistema/publico`, sem login (tela de entrar). */
export function useSistemaPublico() {
  const consulta = useQuery({
    queryKey: ['sistema', 'publico'],
    queryFn: async () => lerResposta(await api.sistema.publico.$get()),
    refetchInterval: INTERVALO_MS,
    staleTime: 30_000,
  });
  useIdentidadeNaAba(consulta.data?.identidade);
  useEffect(() => {
    if (consulta.data) aplicar(consulta.data.formato);
  }, [consulta.data]);
  return consulta;
}

export type DadosSistema = NonNullable<ReturnType<typeof useSistema>['data']>;

/**
 * Dados de `/api/sistema` para as telas logadas. Ao mudar o formato ou o menu, redesenha a
 * estrutura (menus e lista de telas leem a organização ao desenhar). Quando a manutenção
 * termina, recarrega os dados de todas as telas.
 */
export function useSistema() {
  const queryClient = useQueryClient();
  const consulta = useQuery({
    queryKey: ['sistema'],
    queryFn: async () => lerResposta(await api.sistema.$get()),
    refetchInterval: (q) =>
      q.state.data?.manutencao.situacao === 'nenhuma' ? INTERVALO_MS : INTERVALO_MANUTENCAO_MS,
    staleTime: 30_000,
  });
  const dados = consulta.data;
  useIdentidadeNaAba(dados?.identidade);

  useEffect(() => {
    if (!dados) return;
    if (aplicar(dados.formato, dados.organizacaoMenu)) {
      // Nova referência da sessão: a estrutura (menus) desenha de novo com a organização nova.
      queryClient.setQueryData(CHAVE_SESSAO, (u: object | null | undefined) =>
        u ? { ...u, versaoSistema: Date.now() } : u,
      );
    }
  }, [dados, queryClient]);

  const situacao = useSituacaoManutencao(dados?.manutencao);
  const anterior = useRef(situacao);
  useEffect(() => {
    if (anterior.current === 'em-andamento' && situacao !== 'em-andamento') {
      void queryClient.invalidateQueries();
    }
    anterior.current = situacao;
  }, [situacao, queryClient]);

  return { ...consulta, situacao };
}

/** Situação da manutenção recalculada a cada 15 s (começa e termina sem esperar a API). */
export function useSituacaoManutencao(
  m: { agendada: boolean; inicio: number | null; fim: number | null } | undefined,
): SituacaoManutencao {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setAgora(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return m ? situacaoManutencao(m, agora) : 'nenhuma';
}

/** Nome do sistema no título da aba e ícone da aba escolhido no Painel Admin. */
function useIdentidadeNaAba(identidade: { nome: string; icone: string | null } | undefined) {
  const nome = identidade?.nome;
  const icone = identidade?.icone;
  useEffect(() => {
    if (nome) document.title = nome;
  }, [nome]);
  useEffect(() => {
    if (identidade === undefined) return;
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    link.href = icone ?? '/icones/favicon-48.png';
    if (icone) link.removeAttribute('type');
    else link.type = 'image/png';
  }, [icone, identidade]);
}

/** Nome curto (antes do "·"): "RMS Transben". */
export function nomeCurto(nome: string = NOME_PADRAO): string {
  return nome.split(' · ')[0] || nome;
}
