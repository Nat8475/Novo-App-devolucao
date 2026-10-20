import { Bell } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { FILTROS_NOTIFICACOES, type FiltroNotificacoes } from '@/shared/notificacoes';
import { Abas } from '@/client/components/ui/abas';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import { cn } from '@/client/lib/utils';
import { ListaNotificacoes } from './lista-notificacoes';
import { useContagemNotificacoes, useMarcarLidas, useNotificacoes } from './usar-notificacoes';

/** Itens mostrados no sininho; o resto em "Ver todas". */
const NO_SININHO = 6;

export const ABAS_NOTIFICACOES = Object.entries(FILTROS_NOTIFICACOES).map(([valor, titulo]) => ({
  valor: valor as FiltroNotificacoes,
  titulo,
}));

/**
 * Sininho da central de notificações (requisitos §11.3; rodada 5, tela 4), nas barras do topo:
 * contagem das não lidas, abas Todas/Menções/Falhas e "Marcar todas como lidas".
 */
export function Sininho({ className, classeIcone }: { className?: string; classeIcone?: string }) {
  const [aberto, setAberto] = useState(false);
  const [filtro, setFiltro] = useState<FiltroNotificacoes>('todas');
  const { data: naoLidas = 0 } = useContagemNotificacoes();
  const { data } = useNotificacoes(filtro, aberto);
  const marcar = useMarcarLidas();

  return (
    <DropdownMenu open={aberto} onOpenChange={setAberto}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={naoLidas ? `Notificações (${naoLidas} não lidas)` : 'Notificações'}
          className={cn('relative', className)}
        >
          <Bell aria-hidden className={classeIcone} />
          {naoLidas > 0 && (
            <span
              aria-hidden
              className="absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full bg-red px-1 text-[0.66rem] leading-4 font-bold text-white tabular-nums"
            >
              {naoLidas > 99 ? '99+' : naoLidas}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="Central de notificações"
        className="w-[min(24rem,calc(100vw-2rem))] p-0"
      >
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <h2 className="t-h3 text-title">Notificações</h2>
          <button
            type="button"
            disabled={!naoLidas || marcar.isPending}
            onClick={() => marcar.mutate(undefined)}
            className="text-[0.82rem] font-semibold text-primary hover:underline disabled:opacity-50"
          >
            Marcar todas como lidas
          </button>
        </div>
        <div className="px-1.5">
          <Abas
            rotulo="Filtrar notificações"
            ativa={filtro}
            aoTrocar={setFiltro}
            abas={ABAS_NOTIFICACOES}
          />
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-1.5">
          {data ? (
            <ListaNotificacoes
              notificacoes={data.notificacoes.slice(0, NO_SININHO)}
              aoAbrir={() => setAberto(false)}
            />
          ) : (
            <p className="px-3 py-6 text-center text-[0.9rem] text-ink3">Carregando…</p>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2.5 text-[0.82rem]">
          <Link
            to="/avisos"
            onClick={() => setAberto(false)}
            className="font-semibold text-primary hover:underline"
          >
            Ver todas
          </Link>
          {data?.resumoHorario && (
            <span className="text-ink3">Resumo diário por e-mail às {data.resumoHorario}</span>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
