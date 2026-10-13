import { CircleCheck, FunnelX, Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/client/components/ui/button';
import { cn } from '@/client/lib/utils';

type PropsEstadoVazio = {
  titulo: string;
  /** Explicação: por que está vazio e o que acontece em seguida. */
  children?: ReactNode;
  /** Botões com a ação sugerida (a principal primeiro). */
  acoes?: ReactNode;
  /** Ícone do quadrado no topo (padrão: caixa de entrada; `ok` usa o de confirmação). */
  icone?: LucideIcon;
  /** `ok` para quando vazio é uma boa notícia ("Nenhum e-mail falhou"). */
  tom?: 'neutro' | 'ok';
  /** `pagina` ocupa a área da lista; `bloco` cabe dentro de um cartão ou de uma tabela. */
  tamanho?: 'pagina' | 'bloco';
  className?: string;
};

/**
 * Tela ou bloco sem dados (design.md §13, "Vazio"; rodada 8): ícone, título, explicação e a ação
 * sugerida. Fica numa região de status para o leitor de tela anunciar quando aparece.
 */
export function EstadoVazio({
  titulo,
  children,
  acoes,
  icone,
  tom = 'neutro',
  tamanho = 'pagina',
  className,
}: PropsEstadoVazio) {
  const Icone = icone ?? (tom === 'ok' ? CircleCheck : Inbox);
  const pagina = tamanho === 'pagina';
  return (
    <div
      role="status"
      className={cn(
        'mx-auto flex flex-col items-center gap-2 text-center',
        pagina ? 'max-w-130 px-6 py-12' : 'px-6 py-8',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'mb-1.5 grid place-items-center',
          pagina ? 'size-16 rounded-[16px]' : 'size-12 rounded-l',
          tom === 'ok' ? 'bg-ok-bg text-ok' : 'bg-surface2 text-ink3',
          '[[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-current',
        )}
      >
        <Icone className={pagina ? 'size-7' : 'size-6'} />
      </span>
      <strong
        className={cn(
          'font-display font-semibold tracking-[0.02em] uppercase',
          pagina ? 'text-[1.4rem] text-title' : 'text-[1.15rem] text-ink',
        )}
      >
        {titulo}
      </strong>
      {children && (
        <p
          className={cn(
            'm-0 leading-normal text-ink2',
            pagina ? 'max-w-[46ch] text-[0.95rem]' : 'max-w-[36ch] text-[0.875rem]',
          )}
        >
          {children}
        </p>
      )}
      {acoes && <div className="mt-1.5 flex flex-wrap justify-center gap-2.5">{acoes}</div>}
    </div>
  );
}

/**
 * Busca ou filtro sem resultado (rodada 8, "Notas · filtro sem resultado"): explica o que os
 * filtros escondem e oferece "Limpar filtros".
 */
export function SemResultado({
  titulo,
  children,
  aoLimpar,
  acoes,
  tamanho,
  className,
}: Omit<PropsEstadoVazio, 'icone' | 'tom'> & { aoLimpar: () => void }) {
  return (
    <EstadoVazio
      titulo={titulo}
      icone={FunnelX}
      tamanho={tamanho}
      className={className}
      acoes={
        <>
          <Button variant="secondary" onClick={aoLimpar}>
            <FunnelX aria-hidden />
            Limpar filtros
          </Button>
          {acoes}
        </>
      }
    >
      {children}
    </EstadoVazio>
  );
}
