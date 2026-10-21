import {
  AtSign,
  CircleCheck,
  Clock,
  FilePlus,
  MailWarning,
  MessageSquare,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { formatarMomento } from '@/shared/formatacao';
import type { TipoNotificacao } from '@/shared/notificacoes';
import { Avatar } from '@/client/components/avatar';
import { cn } from '@/client/lib/utils';
import { useMarcarLidas, type NotificacaoDaLista } from './usar-notificacoes';

const ICONES: Record<TipoNotificacao, LucideIcon> = {
  mencao: AtSign,
  'nfd-nova': FilePlus,
  'email-falha': MailWarning,
  'prazo-vencendo': Clock,
  'entrega-confirmada': CircleCheck,
  'transferencia-vencida': Truck,
  'mensagem-admin': MessageSquare,
};

/** Itens da central de notificações (rodada 5, tela 4): no sininho e na tela Avisos. */
export function ListaNotificacoes({
  notificacoes,
  aoAbrir,
}: {
  notificacoes: NotificacaoDaLista[];
  /** Depois de abrir uma (ex.: fechar o menu do sininho). */
  aoAbrir?: () => void;
}) {
  const navegar = useNavigate();
  const marcar = useMarcarLidas();
  if (!notificacoes.length) {
    return <p className="px-3 py-6 text-center text-[0.9rem] text-ink3">Nenhuma notificação.</p>;
  }
  return (
    <ul aria-label="Notificações" className="flex flex-col">
      {notificacoes.map((n) => {
        const Icone = ICONES[n.tipo];
        return (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => {
                if (!n.lida) marcar.mutate([n.id]);
                if (n.link) navegar(n.link);
                aoAbrir?.();
              }}
              className={cn(
                'flex w-full items-start gap-3 rounded-m px-3 py-2.5 text-left hover:bg-surface2',
                !n.lida && 'bg-primary/6',
              )}
            >
              {n.autorNome ? (
                <Avatar nome={n.autorNome} fotoUrl={n.autorFoto} className="size-7" />
              ) : (
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface2 text-ink2">
                  <Icone aria-hidden className="size-4" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[0.88rem] text-ink', !n.lida && 'font-semibold')}>
                  {n.texto}
                </span>
                <span className="text-[0.78rem] text-ink3">{formatarMomento(n.criadoEm)}</span>
              </span>
              {!n.lida && (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-red">
                  <span className="sr-only">Não lida</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
