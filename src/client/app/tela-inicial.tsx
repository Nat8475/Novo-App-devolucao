import { Navigate } from 'react-router';
import { TELAS_INICIAIS } from '@/shared/preferencias';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { itensMenu } from './navegacao';

/**
 * Endereço `/`: abre a tela inicial escolhida em Meu perfil (requisitos §16.1). Sem permissão
 * para ela (ex.: mudou de cargo), abre as Notas.
 */
export function TelaInicial() {
  const { data: usuario } = useSessao();
  const caminho = TELAS_INICIAIS[usuario?.preferencias.telaInicial ?? 'notas'].caminho;
  const item = itensMenu.find((i) => i.caminho === caminho);
  const pode = !item?.permissoes || item.permissoes.some((p) => usuario?.permissoes.includes(p));
  return <Navigate to={pode ? caminho : '/notas'} replace />;
}
