import {
  Check,
  GripVertical,
  House,
  Lock,
  Pencil,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Popover } from 'radix-ui';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ABAS_NOTAS, ROTULOS_ABAS_NOTAS } from '@/shared/lista-notas';
import { descreverVisao, renomearVisaoSchema } from '@/shared/visoes';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Interruptor } from '@/client/components/ui/interruptor';
import { cn } from '@/client/lib/utils';
import {
  useAjustarVisao,
  useExcluirVisao,
  useOrdenarVisoes,
  useRenomearVisao,
  type Visao,
} from './usar-visoes';

/**
 * "Gerenciar abas" (rodada 8): as abas do sistema ficam fixas no começo; as visões são
 * ordenadas arrastando (ou com as setas no puxador), as próprias são renomeadas e excluídas e
 * qualquer uma pode sair das abas, ser fixada no menu (favoritos) ou ser a visão inicial (e
 * deixar de ser).
 */
export function GerenciarAbas({
  visoes,
  aoExcluir,
}: {
  visoes: Visao[];
  /** Avisa a lista (para sair da visão excluída, se estiver nela). */
  aoExcluir: (id: number) => void;
}) {
  const ordenar = useOrdenarVisoes();
  const ajustar = useAjustarVisao();
  const excluir = useExcluirVisao();
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [excluindo, setExcluindo] = useState<Visao | null>(null);
  const erro = ordenar.error ?? ajustar.error ?? excluir.error;

  function mover(id: number, destino: number) {
    const ids = visoes.map((v) => v.id);
    const de = ids.indexOf(id);
    if (de < 0 || destino < 0 || destino >= ids.length || de === destino) return;
    ids.splice(de, 1);
    ids.splice(destino, 0, id);
    ordenar.mutate(ids);
  }

  function teclado(e: KeyboardEvent, indice: number, id: number) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      mover(id, indice + (e.key === 'ArrowUp' ? -1 : 1));
    }
  }

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="sm">
          <SlidersHorizontal aria-hidden />
          Gerenciar
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          aria-label="Minhas abas"
          className="z-40 max-h-[min(560px,calc(100dvh-120px))] w-[min(430px,calc(100vw-32px))] overflow-y-auto rounded-l bg-surface p-2 text-ink shadow-[0_12px_32px_-8px_rgba(var(--shadow),0.35)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          <div className="flex items-baseline justify-between px-1.5 pt-1 pb-2">
            <h2 className="t-h3 text-title">Minhas abas</h2>
            <span className="text-[0.78rem] text-ink3">Arraste para ordenar</span>
          </div>
          <ul>
            {ABAS_NOTAS.map((aba) => (
              <li
                key={aba}
                className="flex items-center gap-2.5 border-t border-line2 px-1.5 py-2 first:border-0"
              >
                <span aria-hidden className="w-6" />
                <span className="min-w-0 flex-1">
                  <b className="block text-[0.88rem]">{ROTULOS_ABAS_NOTAS[aba]}</b>
                  <small className="text-[0.76rem] text-ink3">padrão do sistema</small>
                </span>
                <Lock aria-label="fixa" role="img" className="mr-1 size-3.5 text-ink3" />
              </li>
            ))}
            {visoes.map((v, i) => (
              <li
                key={v.id}
                draggable
                onDragStart={(e) => {
                  setArrastando(v.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => setArrastando(null)}
                onDragOver={(e) => {
                  if (arrastando !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (arrastando !== null) mover(arrastando, i);
                  setArrastando(null);
                }}
                className={cn(
                  'flex items-center gap-2.5 border-t border-line2 px-1.5 py-2',
                  arrastando === v.id && 'opacity-50',
                )}
              >
                <button
                  type="button"
                  aria-label={`Mover ${v.nome} (setas para cima e para baixo)`}
                  onKeyDown={(e) => teclado(e, i, v.id)}
                  className="grid h-8 w-6 cursor-grab place-items-center rounded-s text-ink3 hover:text-ink"
                >
                  <GripVertical aria-hidden className="size-4" />
                </button>
                <LinhaVisao visao={v} aoExcluir={() => setExcluindo(v)} />
                <Alternar
                  ligado={v.favorito}
                  rotulo={`Fixar ${v.nome} no menu`}
                  dica={v.favorito ? 'Nos favoritos do menu' : 'Fixar no menu (favoritos)'}
                  aoMudar={(favorito) => ajustar.mutate({ id: v.id, favorito })}
                >
                  <Star className={cn(v.favorito && 'fill-current')} />
                </Alternar>
                <Alternar
                  ligado={v.inicial}
                  rotulo={`Abrir as Notas em ${v.nome}`}
                  dica={v.inicial ? 'Visão inicial das Notas' : 'Abrir as Notas nesta visão'}
                  aoMudar={(inicial) => ajustar.mutate({ id: v.id, inicial })}
                >
                  <House />
                </Alternar>
                <Interruptor
                  aria-label={`Mostrar ${v.nome} como aba`}
                  title="Mostrar como aba"
                  checked={v.mostrarComoAba}
                  onCheckedChange={(mostrarComoAba) => ajustar.mutate({ id: v.id, mostrarComoAba })}
                />
              </li>
            ))}
          </ul>
          {erro && (
            <p role="alert" className="px-1.5 pt-2 text-[0.84rem] font-medium text-err">
              {erro.message}
            </p>
          )}
          <p className="border-t border-line2 px-1.5 pt-2.5 pb-1 text-[0.78rem] text-ink3">
            {visoes.length
              ? 'As publicadas por outras pessoas podem ser escondidas, não excluídas.'
              : 'Nenhuma visão salva ainda. Use "Salvar visão" para guardar os filtros atuais.'}
          </p>
        </Popover.Content>
      </Popover.Portal>
      {excluindo && (
        <Confirmacao
          aberto
          aoFechar={() => setExcluindo(null)}
          titulo="Excluir visão?"
          rotuloConfirmar="Excluir"
          ocupado={excluir.isPending}
          aoConfirmar={() =>
            excluir.mutate(excluindo.id, {
              onSuccess: () => {
                aoExcluir(excluindo.id);
                setExcluindo(null);
              },
            })
          }
        >
          A visão <strong className="text-ink">{excluindo.nome}</strong> sai das abas
          {excluindo.alcance === 'eu' ? '' : ' de todos que a recebem'}. As notas não mudam.
        </Confirmacao>
      )}
    </Popover.Root>
  );
}

/** Botão de ligar e desligar com ícone (favorito, visão inicial). */
function Alternar({
  ligado,
  rotulo,
  dica,
  aoMudar,
  children,
}: {
  ligado: boolean;
  rotulo: string;
  dica: string;
  aoMudar: (ligado: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={rotulo}
      aria-pressed={ligado}
      title={dica}
      className={cn('size-8', ligado ? 'text-primary' : 'text-ink3')}
      onClick={() => aoMudar(!ligado)}
    >
      {children}
    </Button>
  );
}

/** Nome e origem da visão; as próprias têm renomear e excluir. */
function LinhaVisao({ visao, aoExcluir }: { visao: Visao; aoExcluir: () => void }) {
  const renomear = useRenomearVisao();
  const [nome, setNome] = useState<string | null>(null);
  const erroNome = nome !== null ? renomearVisaoSchema.safeParse({ nome }).error : undefined;

  if (nome !== null) {
    const salvar = () =>
      !erroNome &&
      renomear.mutate({ id: visao.id, nome: nome.trim() }, { onSuccess: () => setNome(null) });
    return (
      <form
        className="flex min-w-0 flex-1 items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
      >
        <input
          autoFocus
          aria-label="Novo nome da visão"
          aria-invalid={Boolean(erroNome)}
          value={nome}
          maxLength={60}
          onChange={(e) => setNome(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setNome(null);
            }
          }}
          className="h-ctl-s min-w-0 flex-1 rounded-m border-(length:--border_w) border-line bg-surface px-2 text-[0.88rem] focus-visible:border-focus aria-invalid:border-err"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          aria-label="Salvar o nome"
          disabled={renomear.isPending}
          className="size-8"
        >
          <Check />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Cancelar"
          className="size-8"
          onClick={() => setNome(null)}
        >
          <X />
        </Button>
      </form>
    );
  }

  return (
    <>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[0.88rem]">{visao.nome}</b>
        <small className="text-[0.76rem] text-ink3">{descreverVisao(visao)}</small>
      </span>
      {visao.minha && (
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Renomear ${visao.nome}`}
            className="size-8"
            onClick={() => setNome(visao.nome)}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Excluir ${visao.nome}`}
            className="size-8"
            onClick={aoExcluir}
          >
            <Trash2 />
          </Button>
        </>
      )}
    </>
  );
}
