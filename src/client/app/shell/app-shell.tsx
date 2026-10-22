import { Pin, PinOff } from 'lucide-react';
import { useCallback, useEffect, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { atalhosEfetivos } from '@/shared/atalhos';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { Ajuda } from '@/client/features/ajuda/ajuda';
import { ABRIR_ATALHOS } from '@/client/features/ajuda/eventos';
import { BuscaRapida } from '@/client/features/busca/busca-rapida';
import {
  usePadroesPreferencias,
  useSalvarPreferencias,
} from '@/client/features/perfil/usar-preferencias';
import { useAparencia } from '@/client/lib/aparencia';
import { cn } from '@/client/lib/utils';
import { AvisoInstalar } from '../aplicativo/aviso-instalar';
import { abertoComoAplicativo } from '../aplicativo/instalacao';
import { TelaAbertura } from '../aplicativo/tela-abertura';
import { AbasCelular } from './abas-celular';
import { useAtalhosGlobais } from './atalhos-globais';
import { AvisosTela } from './avisos-tela';
import { AvisoSemConexao } from './aviso-sem-conexao';
import { BarraCompacta } from './barra-compacta';
import { BarraSuperior } from './barra-superior';
import { FaixaAmbiente } from './faixa-ambiente';
import { FaixaAvisoGeral } from './faixa-aviso-geral';
import { mostraAbas } from './itens-visiveis';
import { ListaAtalhos } from './lista-atalhos';
import { MenuLateral } from './menu-lateral';
import { MenuTopo } from './menu-topo';
import { MenuTrilho } from './menu-trilho';
import {
  ATRASO_ABRIR_LATERAL,
  ATRASO_ABRIR_TOPO,
  useMenuOculto,
  type MenuOculto,
} from './usar-menu';

/**
 * Estrutura das telas logadas: faixa vermelha no topo, menu (lateral ou no topo; expandido,
 * recolhido ou oculto, conforme as preferências da pessoa, requisitos §16.1) e conteúdo. Sem
 * sessão, leva ao login. A aparência (tema, densidade, fonte, cor) e os atalhos globais
 * (§16.3) valem em todas as telas.
 */
export function AppShell() {
  const { data: usuario, isPending, isError } = useSessao();
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [listaAtalhosAberta, setListaAtalhosAberta] = useState(false);
  const abrirBusca = useCallback(() => setBuscaAberta(true), []);
  const permissoes = usuario?.permissoes ?? [];
  const preferencias = usuario?.preferencias;
  const { pathname } = useLocation();
  const menuOculto = useMenuOculto();
  const salvar = useSalvarPreferencias();
  const { travada } = usePadroesPreferencias(Boolean(usuario));
  const atalhos = atalhosEfetivos(preferencias?.atalhos);
  const modo = preferencias?.modoMenu ?? 'expandido';
  useAparencia(preferencias);

  // Ctrl+B: no modo oculto abre e fecha; nos outros, alterna entre expandido e recolhido.
  function alternarMenu() {
    if (modo === 'oculto') menuOculto.alternar();
    else if (!travada('modoMenu') && !salvar.isPending) {
      salvar.mutate({ modoMenu: modo === 'expandido' ? 'recolhido' : 'expandido' });
    }
  }
  useAtalhosGlobais({
    atalhos,
    permissoes,
    setBuscaAberta,
    alternarMenu,
    abrirListaAtalhos: () => setListaAtalhosAberta(true),
  });
  useEffect(() => {
    const abrir = () => setListaAtalhosAberta(true);
    window.addEventListener(ABRIR_ATALHOS, abrir);
    return () => window.removeEventListener(ABRIR_ATALHOS, abrir);
  }, []);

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

  // `relative`: os campos escondidos do Radix (interruptor, caixa de seleção, seleção) usam
  // `position: absolute`; sem isso, ficam presos ao <body>, escapam da rolagem do conteúdo e
  // esticam a página inteira (a tela "sobe" e sobra um vão vazio embaixo).
  const conteudo = (
    <main className="relative min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-7">
      <Outlet />
    </main>
  );

  const oculto = modo === 'oculto';
  // O menu oculto aberto: o mouse em cima o mantém; ao sair, fecha (se não estiver fixado).
  // Esc fecha; escolher uma tela também, quando aberto pelo teclado.
  const propsOculto = {
    onMouseEnter: menuOculto.manter,
    onMouseLeave: menuOculto.fecharDepois,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Escape') menuOculto.fechar();
    },
    onClick: (e: MouseEvent) => {
      if (!menuOculto.fixado && (e.target as HTMLElement).closest('a')) menuOculto.fechar();
    },
  };
  const fixar = <BotaoFixar menu={menuOculto} />;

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
          {oculto ? (
            <>
              <BordaMenuOculto
                lado="topo"
                aoEncostar={() => menuOculto.abrirDepois(ATRASO_ABRIR_TOPO)}
                aoSair={menuOculto.fecharDepois}
              />
              {menuOculto.aberto && (
                <MenuTopo
                  usuario={usuario}
                  aoBuscar={abrirBusca}
                  acao={fixar}
                  data-testid="menu-oculto"
                  className="fixed inset-x-0 top-0 z-40 hidden shadow-[0_18px_40px_-18px_rgba(var(--shadow),0.55)] animate-in slide-in-from-top md:flex"
                  {...propsOculto}
                />
              )}
            </>
          ) : (
            <MenuTopo
              usuario={usuario}
              aoBuscar={abrirBusca}
              compacto={modo === 'recolhido'}
              className="hidden md:flex"
            />
          )}
          {conteudo}
        </>
      ) : (
        <div className="flex min-h-0 flex-1">
          {modo === 'expandido' && <MenuLateral usuario={usuario} className="hidden xl:flex" />}
          <MenuTrilho
            usuario={usuario}
            soIcones={modo === 'recolhido'}
            className={cn('hidden md:flex', modo !== 'recolhido' && 'xl:hidden')}
          />
          {oculto && (
            <>
              <BordaMenuOculto
                lado="lateral"
                aoEncostar={() => menuOculto.abrirDepois(ATRASO_ABRIR_LATERAL)}
                aoSair={menuOculto.fecharDepois}
              />
              {menuOculto.aberto && (
                <MenuLateral
                  usuario={usuario}
                  acao={fixar}
                  data-testid="menu-oculto"
                  className="fixed inset-y-0 left-0 z-40 hidden shadow-[24px_0_60px_-20px_rgba(var(--shadow),0.55)] animate-in slide-in-from-left xl:flex"
                  {...propsOculto}
                />
              )}
            </>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <BarraSuperior
              aoBuscar={abrirBusca}
              atalhoBusca={atalhos.busca}
              className="hidden md:flex"
            />
            {conteudo}
          </div>
        </div>
      )}
      {comAbas && <AbasCelular permissoes={permissoes} className="grid md:hidden" />}
      <BuscaRapida aberta={buscaAberta} aoMudar={setBuscaAberta} permissoes={permissoes} />
      <ListaAtalhos aberta={listaAtalhosAberta} aoMudar={setListaAtalhosAberta} atalhos={atalhos} />
      <AvisosTela
        posicao={usuario.preferencias.avisosPosicao}
        segundos={usuario.preferencias.avisosSegundos}
      />
      <AvisoSemConexao acimaDasAbas={comAbas} />
      <AvisoInstalar />
      <Ajuda usuario={usuario} />
    </div>
  );
}

/**
 * Borda onde o mouse abre o menu oculto (rodada 2: "a pequena marca azul indica onde"). Na
 * lateral, só no computador (no tablet fica o trilho); no topo, a partir do tablet.
 */
function BordaMenuOculto({
  lado,
  aoEncostar,
  aoSair,
}: {
  lado: 'lateral' | 'topo';
  aoEncostar: () => void;
  aoSair: () => void;
}) {
  return (
    <div
      aria-hidden
      data-testid="borda-menu-oculto"
      onMouseEnter={aoEncostar}
      onMouseLeave={aoSair}
      className={cn(
        'fixed z-30',
        lado === 'lateral'
          ? 'inset-y-0 left-0 hidden w-2 xl:block'
          : 'inset-x-0 top-0 hidden h-2 md:block',
      )}
    >
      <span
        className={cn(
          'absolute rounded-full bg-focus opacity-70',
          lado === 'lateral'
            ? 'top-1/2 left-0 h-10 w-0.75 -translate-y-1/2'
            : 'top-0 left-1/2 h-0.75 w-16 -translate-x-1/2',
        )}
      />
    </div>
  );
}

/** Alfinete 📌 do menu oculto: deixa o menu aberto até soltar (requisitos §16.1). */
function BotaoFixar({ menu }: { menu: MenuOculto }) {
  const Icone = menu.fixado ? PinOff : Pin;
  return (
    <button
      type="button"
      onClick={menu.alternarFixado}
      aria-pressed={menu.fixado}
      aria-label={menu.fixado ? 'Soltar o menu' : 'Fixar o menu aberto'}
      title={menu.fixado ? 'Soltar o menu' : 'Fixar o menu aberto'}
      className="grid size-8 place-items-center rounded-m text-sidemut hover:bg-sidehover hover:text-white aria-pressed:text-white"
    >
      <Icone aria-hidden className="size-4" />
    </button>
  );
}
