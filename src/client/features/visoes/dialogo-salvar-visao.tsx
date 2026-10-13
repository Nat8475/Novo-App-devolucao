import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, Bookmark, Columns3, Filter, Lock, Rows3, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import {
  COLUNAS_NOTAS,
  ROTULOS_ABAS_NOTAS,
  ROTULOS_ORDENS_NOTAS,
  ROTULOS_PERIODOS,
  type FiltrosNotas,
} from '@/shared/lista-notas';
import {
  formularioVisaoSchema,
  type AlcanceVisao,
  type FormularioVisao,
  type LayoutVisao,
} from '@/shared/visoes';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { cn } from '@/client/lib/utils';
import { useCriarVisao, type DadosVisoes } from './usar-visoes';

type Opcoes = {
  fornecedores: { id: number; razaoSocial: string }[];
  filiais: { id: number; codigo: string; nome: string }[];
};

/** O que fica salvo, em etiquetas (rodada 8, "Salvar visão"). */
function resumoDaVisao(
  filtros: FiltrosNotas,
  layout: LayoutVisao,
  opcoes: Opcoes | undefined,
): { icone: 'filtro' | 'colunas' | 'ordem' | 'layout'; texto: string }[] {
  const filial = opcoes?.filiais.find((f) => f.id === filtros.filialId);
  const fornecedor = opcoes?.fornecedores.find((f) => f.id === filtros.fornecedorId);
  const itens: { icone: 'filtro' | 'colunas' | 'ordem' | 'layout'; texto: string }[] = [
    { icone: 'filtro', texto: `Status: ${ROTULOS_ABAS_NOTAS[filtros.aba]}` },
  ];
  const filtro = (texto: string) => itens.push({ icone: 'filtro', texto });
  if (filtros.tipo) filtro(`Tipo: ${ROTULOS_TIPO_NOTA[filtros.tipo]}`);
  if (filtros.fornecedorId) filtro(`Fornecedor: ${fornecedor?.razaoSocial ?? 'escolhido'}`);
  if (filtros.filialId) {
    filtro(`Filial: ${filial ? `${filial.codigo} – ${filial.nome}` : 'escolhida'}`);
  }
  if (filtros.entrada !== 'todas') filtro(`Entrada: ${ROTULOS_PERIODOS[filtros.entrada]}`);
  if (filtros.lancamento !== 'todos') {
    filtro(`Lançamento: ${filtros.lancamento === 'manual' ? 'manual' : 'automático'}`);
  }
  if (filtros.busca) filtro(`Busca: "${filtros.busca}"`);
  const colunas = 1 + (filtros.colunas ?? COLUNAS_NOTAS).length;
  itens.push({ icone: 'colunas', texto: `${colunas} colunas` });
  itens.push({ icone: 'ordem', texto: ROTULOS_ORDENS_NOTAS[filtros.ordem] });
  itens.push({ icone: 'layout', texto: layout === 'tabela' ? 'Tabela' : 'Quadro' });
  return itens;
}

const ICONES = { filtro: Filter, colunas: Columns3, ordem: ArrowDown, layout: Rows3 };

/**
 * Janela "Salvar visão" (rodada 8): nome, o que fica salvo, quem vê e onde aparece. Publicar
 * para um cargo ou para todos só com a permissão "Publicar visões" (requisitos §5.2).
 */
export function DialogoSalvarVisao({
  filtros,
  layout,
  opcoes,
  dados,
  aoFechar,
  aoSalvar,
}: {
  filtros: FiltrosNotas;
  layout: LayoutVisao;
  opcoes: Opcoes | undefined;
  dados: DadosVisoes | undefined;
  aoFechar: () => void;
  /** Recebe o id da visão criada (a lista passa a mostrá-la). */
  aoSalvar: (id: number) => void;
}) {
  const criar = useCriarVisao();
  const podePublicar = dados?.podePublicar ?? false;
  const form = useForm<FormularioVisao>({
    resolver: zodResolver(formularioVisaoSchema),
    defaultValues: {
      nome: '',
      alcance: 'eu',
      cargoId: null,
      mostrarComoAba: true,
      favorito: false,
      inicial: false,
    },
  });
  const { errors } = form.formState;
  const alcance = useWatch({ control: form.control, name: 'alcance' });

  const enviar = form.handleSubmit((valores) => {
    const { pagina: _pagina, ...guardar } = filtros;
    criar.mutate(
      {
        ...valores,
        cargoId: valores.alcance === 'cargo' ? valores.cargoId : null,
        filtros: guardar,
        layout,
      },
      { onSuccess: ({ id }) => aoSalvar(id) },
    );
  });

  const opcoesAlcance: { valor: AlcanceVisao; titulo: string; dica: string }[] = [
    { valor: 'eu', titulo: 'Só eu', dica: 'Aba na sua lista de notas' },
    { valor: 'cargo', titulo: 'Um cargo', dica: 'Ex.: Operação' },
    { valor: 'todos', titulo: 'Todos', dica: 'Publicada para a equipe' },
  ];

  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-32px)] w-[min(620px,calc(100vw-32px))] -translate-1/2 overflow-y-auto rounded-l bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="t-h2 text-title">Salvar visão</Dialog.Title>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>

          <form onSubmit={enviar} noValidate className="mt-4 flex flex-col gap-4.5">
            <Campo id="nome-visao" rotulo="Nome" erro={errors.nome?.message}>
              <Entrada
                id="nome-visao"
                autoFocus
                maxLength={60}
                aria-invalid={Boolean(errors.nome)}
                {...form.register('nome')}
              />
            </Campo>

            <div>
              <p className="mb-2 text-[0.84rem] font-semibold text-ink2">O que fica salvo</p>
              <ul aria-label="O que fica salvo" className="flex flex-wrap gap-1.5">
                {resumoDaVisao(filtros, layout, opcoes).map(({ icone, texto }) => {
                  const Icone = ICONES[icone];
                  return (
                    <li
                      key={texto}
                      className="flex items-center gap-1.5 rounded-m border-(length:--border_w) border-line px-2.5 py-1 text-[0.82rem] text-ink2"
                    >
                      <Icone aria-hidden className="size-3.5" />
                      {texto}
                    </li>
                  );
                })}
              </ul>
            </div>

            <Controller
              control={form.control}
              name="alcance"
              render={({ field }) => (
                <fieldset className="border-0 p-0">
                  <legend className="mb-2 text-[0.84rem] font-semibold text-ink2">Quem vê</legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {opcoesAlcance.map((op) => {
                      const bloqueada = op.valor !== 'eu' && !podePublicar;
                      return (
                        <OpcaoAlcance
                          key={op.valor}
                          marcada={field.value === op.valor}
                          bloqueada={bloqueada}
                          aoMarcar={() => field.onChange(op.valor)}
                          titulo={op.titulo}
                        >
                          {op.dica}
                        </OpcaoAlcance>
                      );
                    })}
                  </div>
                  {!podePublicar && (
                    <p className="mt-2 flex items-center gap-1.5 text-[0.8rem] text-ink3">
                      <Lock aria-hidden className="size-3.5" />
                      Publicar para um cargo ou para todos depende da permissão de publicar visões
                      (Admin).
                    </p>
                  )}
                </fieldset>
              )}
            />

            {alcance === 'cargo' && (
              <Campo id="cargo-visao" rotulo="Cargo" erro={errors.cargoId?.message}>
                <Controller
                  control={form.control}
                  name="cargoId"
                  render={({ field }) => (
                    <Selecao
                      id="cargo-visao"
                      aria-invalid={Boolean(errors.cargoId)}
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(Number(e.target.value) || null)}
                    >
                      <option value="">Escolha o cargo</option>
                      {dados?.cargos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </Selecao>
                  )}
                />
              </Campo>
            )}

            <div className="flex flex-wrap gap-x-6 gap-y-3">
              <Controller
                control={form.control}
                name="mostrarComoAba"
                render={({ field }) => (
                  <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                    <Interruptor checked={field.value} onCheckedChange={field.onChange} />
                    Mostrar como aba
                  </label>
                )}
              />
              <Controller
                control={form.control}
                name="favorito"
                render={({ field }) => (
                  <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                    <Interruptor checked={field.value} onCheckedChange={field.onChange} />
                    Fixar no menu (favoritos)
                  </label>
                )}
              />
              <Controller
                control={form.control}
                name="inicial"
                render={({ field }) => (
                  <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                    <Interruptor checked={field.value} onCheckedChange={field.onChange} />
                    Abrir as Notas nesta visão
                  </label>
                )}
              />
            </div>

            {criar.error && (
              <p role="alert" className="text-[0.9rem] font-medium text-err">
                {criar.error.message}
              </p>
            )}

            <div className="flex justify-end gap-2.5">
              <Button type="button" variant="ghost" onClick={aoFechar}>
                Cancelar
              </Button>
              <Button type="submit" disabled={criar.isPending}>
                <Bookmark aria-hidden />
                {criar.isPending ? 'Salvando…' : 'Salvar visão'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function OpcaoAlcance({
  marcada,
  bloqueada,
  aoMarcar,
  titulo,
  children,
}: {
  marcada: boolean;
  bloqueada: boolean;
  aoMarcar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'flex items-start gap-2.5 rounded-m border-(length:--border_w) px-3 py-2.5',
        marcada ? 'border-primary shadow-[inset_0_0_0_1px_var(--primary)]' : 'border-line',
        bloqueada ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-surface2',
      )}
    >
      <input
        type="radio"
        name="alcance-visao"
        checked={marcada}
        disabled={bloqueada}
        onChange={aoMarcar}
        className="mt-0.5 size-4 accent-(--primary)"
      />
      <span>
        <b className="block text-[0.88rem] text-ink">{titulo}</b>
        <small className="text-[0.78rem] text-ink3">{children}</small>
      </span>
    </label>
  );
}
