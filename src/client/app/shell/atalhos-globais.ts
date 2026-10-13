import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { useNavigate } from 'react-router';
import type { Permissao } from '@/shared/permissoes';

/**
 * Atalhos que funcionam em qualquer tela (requisitos §16.3). Por enquanto os das telas que já
 * existem: `Ctrl+K` (busca rápida) e `Alt+L` (novo lançamento). Trocar a combinação entra com
 * Meu perfil › Atalhos (rodada 7).
 */
export function useAtalhosGlobais({
  setBuscaAberta,
  permissoes,
}: {
  setBuscaAberta: Dispatch<SetStateAction<boolean>>;
  permissoes: readonly Permissao[];
}) {
  const navigate = useNavigate();
  const podeLancar = permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.repeat) return;
      // `code` (tecla física): no Mac, Alt+L digita "¬" e o `key` não seria "l".
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') {
        e.preventDefault();
        setBuscaAberta((aberta) => !aberta);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyL') {
        if (!podeLancar) return;
        e.preventDefault();
        setBuscaAberta(false);
        navigate('/lancamento');
      }
    }
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [setBuscaAberta, navigate, podeLancar]);
}
