import { Menu, Search } from 'lucide-react';
import { BotaoAjuda } from '@/client/features/ajuda/botao-ajuda';
import { Sininho } from '@/client/features/notificacoes/sininho';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { useLocation } from 'react-router';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { tituloDaTela } from '../navegacao';
import { itemAvisos } from './itens-visiveis';
import { ConteudoMenuLateral } from './menu-lateral';

const classeBotao =
  'grid size-11 shrink-0 place-items-center rounded-m text-white hover:bg-sidehover';

/**
 * Barra do coletor em pé e do celular (rodada 8, coletor; rodada 7, "Menu ☰"): ☰, nome da tela,
 * busca e notificações, com a faixa vermelha embaixo. O ☰ abre o menu em gaveta.
 */
export function BarraCompacta({
  usuario,
  aoBuscar,
  className,
}: {
  usuario: UsuarioLogado;
  aoBuscar: () => void;
  className?: string;
}) {
  const { pathname } = useLocation();
  const [gavetaAberta, setGavetaAberta] = useState(false);

  return (
    <header
      className={cn(
        'shrink-0 items-center gap-1.5 border-b-3 border-red bg-side py-1.5 pr-2 pl-1.5 text-white',
        className,
      )}
    >
      <Dialog.Root open={gavetaAberta} onOpenChange={setGavetaAberta}>
        <Dialog.Trigger aria-label="Abrir o menu" className={classeBotao}>
          <Menu aria-hidden className="size-5.5" />
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(10,14,38,0.45)]" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col bg-side px-3 pt-4.5 pb-3.5 text-sideink shadow-[24px_0_60px_-20px_rgba(var(--shadow),0.45)]"
          >
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <ConteudoMenuLateral usuario={usuario} aoNavegar={() => setGavetaAberta(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <p className="min-w-0 flex-1 truncate font-display text-[1.25rem] font-bold tracking-[0.03em] uppercase">
        {tituloDaTela(pathname) ??
          (pathname.startsWith(itemAvisos.caminho) ? itemAvisos.titulo : 'RMS Transben')}
      </p>

      <button
        type="button"
        onClick={aoBuscar}
        aria-label="Busca rápida"
        aria-keyshortcuts="Control+K"
        className={classeBotao}
      >
        <Search aria-hidden className="size-5" />
      </button>
      <BotaoAjuda className={classeBotao} classeIcone="size-5" />
      <Sininho className={classeBotao} classeIcone="size-5" />
    </header>
  );
}
