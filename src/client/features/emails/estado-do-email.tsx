import { Check, CircleAlert, Clock, LoaderCircle } from 'lucide-react';
import { formatarDiaHora } from '@/shared/formatacao';
import type { EstadoEmail } from './enviar-emails';

/** Andamento do e-mail de um fornecedor (resultado do lançamento, envio pela lista). */
export function EstadoDoEmail({ estado }: { estado: EstadoEmail | undefined }) {
  if (!estado) return <span className="text-ink3">—</span>;
  if (estado.etapa !== 'concluido') {
    return (
      <span className="inline-flex items-center gap-1.5 text-ink2">
        <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
        {estado.etapa === 'aguardando'
          ? 'na fila'
          : estado.etapa === 'preparando'
            ? 'preparando'
            : 'enviando'}
      </span>
    );
  }
  if (estado.situacao === 'enviado') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Check aria-hidden className="size-3.5 text-ok" />
        {estado.modo === 'simulado' ? 'simulado' : 'enviado'}
      </span>
    );
  }
  if (estado.situacao === 'agendado') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Clock aria-hidden className="size-3.5 text-ink2" />
        agendado {estado.agendadoPara ? formatarDiaHora(estado.agendadoPara) : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-err">
      <CircleAlert aria-hidden className="size-3.5" />
      não enviado
    </span>
  );
}
