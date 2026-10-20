import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { useNavigate } from 'react-router';
import { combinacaoDoEvento, type IdAtalho } from '@/shared/atalhos';
import type { Permissao } from '@/shared/permissoes';
import { abrirAjuda } from '@/client/features/ajuda/eventos';

/** O foco está num campo de texto (os atalhos de uma tecla só não valem enquanto se digita). */
export function digitando(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false;
  if (alvo.isContentEditable) return true;
  if (alvo instanceof HTMLTextAreaElement || alvo instanceof HTMLSelectElement) return true;
  if (!(alvo instanceof HTMLInputElement)) return false;
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(
    alvo.type,
  );
}

/** Telas dos atalhos "Ir para" e quem pode abri-las (sem nenhuma permissão listada, todos). */
const DESTINOS: Partial<Record<IdAtalho, { caminho: string; permissoes?: Permissao[] }>> = {
  lancamento: { caminho: '/lancamento', permissoes: ['lancarNfd', 'lancamentoManual'] },
  transferencia: { caminho: '/transferencias/nova', permissoes: ['gerenciarTransferencias'] },
  conferencia: { caminho: '/conferencia', permissoes: ['conferencia'] },
  // Dashboard e central de notificações: telas provisórias até chegarem (Fase 3).
  dashboard: { caminho: '/dashboard' },
  notificacoes: { caminho: '/avisos' },
};

/**
 * Atalhos que funcionam em qualquer tela (requisitos §16.3), com as combinações da pessoa
 * (Meu perfil › Atalhos). Os de lista (J/K/Enter/X/F) ficam em cada lista. Enquanto se digita num
 * campo, só valem as combinações com Ctrl ou Alt. O Esc fica com cada janela.
 */
export function useAtalhosGlobais({
  atalhos,
  permissoes,
  setBuscaAberta,
  alternarMenu,
  abrirListaAtalhos,
}: {
  atalhos: Record<IdAtalho, string>;
  permissoes: readonly Permissao[];
  setBuscaAberta: Dispatch<SetStateAction<boolean>>;
  alternarMenu: () => void;
  abrirListaAtalhos: () => void;
}) {
  const navigate = useNavigate();
  // Sempre as funções e combinações de agora, sem refazer o ouvinte a cada tela.
  const atual = useRef({ atalhos, permissoes, alternarMenu, abrirListaAtalhos });
  useEffect(() => {
    atual.current = { atalhos, permissoes, alternarMenu, abrirListaAtalhos };
  });

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.repeat || e.defaultPrevented) return;
      const combinacao = combinacaoDoEvento(e);
      if (!combinacao) return;
      const { atalhos, permissoes, alternarMenu, abrirListaAtalhos } = atual.current;
      const id = (Object.keys(atalhos) as IdAtalho[]).find((k) => atalhos[k] === combinacao);
      if (!id || id === 'fechar') return;
      if (!/^(Ctrl|Alt)\+/.test(combinacao) && digitando(e.target)) return;

      if (id === 'busca') {
        e.preventDefault();
        setBuscaAberta((aberta) => !aberta);
      } else if (id === 'menu') {
        e.preventDefault();
        alternarMenu();
      } else if (id === 'listaAtalhos') {
        e.preventDefault();
        setBuscaAberta(false);
        abrirListaAtalhos();
      } else if (id === 'ajuda') {
        e.preventDefault();
        setBuscaAberta(false);
        abrirAjuda();
      } else {
        const destino = DESTINOS[id];
        if (!destino) return;
        if (destino.permissoes && !destino.permissoes.some((p) => permissoes.includes(p))) return;
        e.preventDefault();
        setBuscaAberta(false);
        navigate(destino.caminho);
      }
    }
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [setBuscaAberta, navigate]);
}
