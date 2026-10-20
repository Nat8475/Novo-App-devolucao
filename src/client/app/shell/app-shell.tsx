import { useCallback, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { Ajuda } from '@/client/features/ajuda/ajuda';
import { BuscaRapida } from '@/client/features/busca/busca-rapida';
import { AvisoInstalar } from '../aplicativo/aviso-instalar';
import { abertoComoAplicativo } from '../aplicativo/instalacao';
import { TelaAbertura } from '../aplicativo/tela-abertura';
import { AbasCelular } from './abas-celular';
import { useAtalhosGlobais } from './atalhos-globais';
import { AvisoSemConexao } from './aviso-sem-conexao';
import { BarraCompacta } from './barra-compacta';
import { BarraSuperior } from './barra-superior';
import { FaixaAmbiente } from './faixa-ambiente';
import { FaixaAvisoGeral } from './faixa-aviso-geral';
import { mostraAbas } from './itens-visiveis';
import { MenuLateral } from './menu-lateral';
import { MenuTopo } from './menu-topo';
import { MenuTrilho } from './menu-trilho';

/**
 * Estrutura das telas logadas: faixa vermelha no topo, menu (lateral ou no topo,
 * conforme a preferência do usuário) e conteúdo. Sem sessão, leva ao login.
 * A busca rápida (`Ctrl+K`) e os atalhos globais valem em todas as telas.
 */
export function AppShell() {
  const { data: usuario, isPending, isError } = useSessao();
  const [buscaAberta, setBuscaAberta] = useState(false);
  const abrirBusca = useCallback(() => setBuscaAberta(true), []);
  const permissoes = usuario?.permissoes ?? [];
  const { pathname } = useLocation();
  useAtalhosGlobais({ setBuscaAberta, permissoes });

  if (isPending) {
    return abertoComoAplicativo() ? <TelaAbertura /> : <div aria-busy className="h-dvh bg-bg" />;
  }
  if (isError) {
    return (
      <div role="alert" className="grid h-dvh place-items-center bg-bg p-6 text-center text-ink2">
        Não foi possível falar com o servidor. Confira a conexão e recarregue a página.
      </div>
    );
  }
  if (!usuario) {
    return <Navigate to="/entrar" replace />;
  }

  const conteudo = (
    <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-7">
      <Outlet />
    </main>
  );

  // Tamanhos (design.md §14, rodadas 7 e 8): abaixo de 768 px (coletor em pé, celular) a barra
  // com ☰ e, embaixo, a barra de abas; até 1280 px (tablet deitado) o menu lateral vira trilho.
  const comAbas = mostraAbas(pathname);
  return (
    <div className="flex h-dvh flex-col">
      <div aria-hidden className="hidden h-1 shrink-0 bg-red md:block" />
      <FaixaAmbiente />
      <FaixaAvisoGeral />
      <BarraCompacta usuario={usuario} aoBuscar={abrirBusca} className="flex md:hidden" />
      {usuario.preferencias.posicaoMenu === 'topo' ? (
        <>
          <MenuTopo usuario={usuario} aoBuscar={abrirBusca} className="hidden md:flex" />
          {conteudo}
        </>
      ) : (
        <div className="flex min-h-0 flex-1">
          <MenuLateral usuario={usuario} className="hidden xl:flex" />
          <MenuTrilho usuario={usuario} className="hidden md:flex xl:hidden" />
          <div className="flex min-w-0 flex-1 flex-col">
            <BarraSuperior aoBuscar={abrirBusca} className="hidden md:flex" />
            {conteudo}
          </div>
        </div>
      )}
      {comAbas && <AbasCelular permissoes={permissoes} className="grid md:hidden" />}
      <BuscaRapida aberta={buscaAberta} aoMudar={setBuscaAberta} permissoes={permissoes} />
      <AvisoSemConexao acimaDasAbas={comAbas} />
      <AvisoInstalar />
      <Ajuda usuario={usuario} />
    </div>
  );
}
