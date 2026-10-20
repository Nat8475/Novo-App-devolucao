import { Info, OctagonAlert, TriangleAlert, Wrench, X } from 'lucide-react';
import type { TipoAviso } from '@/shared/aviso-geral';
import { cn } from '@/client/lib/utils';

const TONS: Record<TipoAviso | 'manutencao', string> = {
  info: 'bg-info-bg text-info',
  atencao: 'bg-warn-bg text-warn',
  urgente: 'bg-err-bg text-err',
  manutencao: 'bg-warn-bg text-warn',
};

const ICONES = { info: Info, atencao: TriangleAlert, urgente: OctagonAlert, manutencao: Wrench };

/**
 * Faixa do aviso geral (rodada 7, "Aviso geral e manutenção", `.av-ban`): ícone, texto com a
 * parte antes dos dois-pontos em negrito e, se o Admin deixou, o botão de fechar.
 */
export function FaixaAviso({
  tipo,
  texto,
  aoFechar,
  className,
}: {
  tipo: TipoAviso | 'manutencao';
  texto: string;
  aoFechar?: () => void;
  className?: string;
}) {
  const Icone = ICONES[tipo];
  const doisPontos = texto.indexOf(':');
  const [destaque, resto] =
    doisPontos > 0 && doisPontos < 60
      ? [texto.slice(0, doisPontos + 1), texto.slice(doisPontos + 1)]
      : ['', texto];
  return (
    <div
      role={tipo === 'urgente' || tipo === 'manutencao' ? 'alert' : 'status'}
      className={cn(
        'flex items-center gap-2.5 px-4 py-2.25 text-[0.875rem] font-medium',
        '[[data-tema=alto-contraste]_&]:border-b-2 [[data-tema=alto-contraste]_&]:border-current',
        TONS[tipo],
        className,
      )}
    >
      <Icone aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        {destaque && <b className="font-bold">{destaque}</b>}
        {resto}
      </span>
      {aoFechar && (
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar o aviso"
          className="-my-1 grid size-7 shrink-0 place-items-center rounded-s opacity-70 hover:opacity-100"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
