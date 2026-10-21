import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA, type TipoNota } from '@/shared/alertas';
import {
  CORES_DESTAQUE,
  descreverRegra,
  MAXIMO_REGRAS_DESTAQUE,
  REGRA_AGENDADA_HOJE,
  regraDestaqueSchema,
  ROTULOS_CORES_DESTAQUE,
  type RegraDestaque,
} from '@/shared/destaques';
import { STATUS_NOTA, type StatusNota } from '@/shared/notas';
import { moverItem } from '@/shared/ordem';
import { useNomesStatus } from '@/client/features/status/usar-status';
import { Placa } from '@/client/components/placa';
import { SituacaoNota } from '@/client/components/situacao';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { AlcaArrastar, useListaOrdenavel } from '@/client/components/ui/lista-ordenavel';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { CLASSES_DESTAQUE, destaqueDaLinha } from '@/client/features/notas/destaque';
import { cn } from '@/client/lib/utils';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

/** Notas de exemplo da prévia (rodada 7, "Prévia na lista de notas"). */
const EXEMPLOS: {
  numero: string;
  fornecedor: string;
  status: StatusNota;
  tipo: TipoNota;
  dias: number;
  agendadaHoje?: boolean;
}[] = [
  {
    numero: '3.184.052',
    fornecedor: 'Têxtil Vale Azul Ltda',
    status: 'pendente',
    tipo: 'avaria',
    dias: 57,
  },
  {
    numero: '3.195.530',
    fornecedor: 'Cerâmica Alto Vale',
    status: 'pendente',
    tipo: 'falta',
    dias: 27,
  },
  {
    numero: '3.204.126',
    fornecedor: 'Metalúrgica Serra Leste',
    status: 'pendente',
    tipo: 'rejeicao',
    dias: 9,
  },
  {
    numero: '3.199.447',
    fornecedor: 'Plásticos Rio Novo',
    status: 'em-transferencia',
    tipo: 'avaria',
    dias: 12,
    agendadaHoje: true,
  },
];

/**
 * Painel Admin › Destaques globais (requisitos §17; rodada 7, "Visões e destaques"): regras de
 * cor na lista de notas, iguais para todos. A primeira regra ativa que bater vale; a ordem se
 * muda arrastando ou pelas setas. Salvar grava todas de uma vez.
 */
export function PaginaDestaques() {
  const nomes = useNomesStatus();
  const config = useConfiguracao('destaques');
  const salvar = useSalvarConfiguracao('destaques');
  const queryClient = useQueryClient();
  const [rascunho, setRascunho] = useState<RegraDestaque[] | null>(null);
  /** Regra aberta no painel: índice, `'nova'` ou nada. */
  const [editando, setEditando] = useState<number | 'nova' | null>(null);
  const arrastar = useListaOrdenavel();

  if (config.error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {config.error.message}
      </p>
    );
  }
  if (!config.data) return <div className="h-80 animate-pulse rounded-l bg-surface" />;

  const regras = rascunho ?? config.data.regras;
  const mudou = rascunho !== null;

  function mudar(novas: RegraDestaque[]) {
    setRascunho(novas);
  }

  const mover = (de: number, para: number) => mudar(moverItem(regras, de, para));

  async function gravar() {
    await salvar.mutateAsync({ regras });
    // A lista de notas recebe as regras junto com as notas.
    await queryClient.invalidateQueries({ queryKey: ['notas'] });
    setRascunho(null);
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Destaques globais</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Cores automáticas na lista de notas, iguais para todos.
          </p>
        </div>
        <div className="flex gap-2">
          {mudou && (
            <Button variant="ghost" onClick={() => setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!mudou || salvar.isPending}
            onClick={() => void gravar().catch(() => null)}
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        <div className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="t-h3 text-title">Regras</h3>
            <div className="flex flex-wrap gap-1">
              {!regras.some((r) => r.agendadaHoje) && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={regras.length >= MAXIMO_REGRAS_DESTAQUE}
                  onClick={() => mudar([...regras, REGRA_AGENDADA_HOJE])}
                >
                  <Plus aria-hidden />
                  Agendada para hoje
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                disabled={regras.length >= MAXIMO_REGRAS_DESTAQUE}
                onClick={() => setEditando('nova')}
              >
                <Plus aria-hidden />
                Nova regra
              </Button>
            </div>
          </div>
          {regras.length === 0 ? (
            <p className="py-6 text-center text-[0.9rem] text-ink2">
              Nenhuma regra. As notas aparecem sem cor na lista.
            </p>
          ) : (
            <ol aria-label="Regras de destaque" className="mt-1 flex flex-col">
              {regras.map((regra, i) => {
                const descricao = descreverRegra(regra, nomes);
                return (
                  <li
                    key={`${i}-${descricao}-${regra.cor}`}
                    {...arrastar.item(
                      i,
                      mover,
                      'flex items-center gap-2.5 border-b border-line2 py-2.5 text-[0.875rem] last:border-b-0',
                    )}
                  >
                    <AlcaArrastar rotulo={`a regra "${descricao}"`} />
                    <span
                      aria-hidden
                      className={cn(
                        'size-6.5 shrink-0 rounded-s border border-line',
                        CLASSES_DESTAQUE[regra.cor].fundo,
                      )}
                    />
                    <span className={cn('min-w-0 flex-1', !regra.ativa && 'text-ink3')}>
                      {descricao} → <b>{ROTULOS_CORES_DESTAQUE[regra.cor].toLowerCase()}</b>
                      {!regra.ativa && ' (desligada)'}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <Interruptor
                        aria-label={`Ligar a regra "${descricao}"`}
                        checked={regra.ativa}
                        onCheckedChange={(ativa) =>
                          mudar(regras.map((r, j) => (j === i ? { ...r, ativa } : r)))
                        }
                        className="mr-1.5"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Subir a regra "${descricao}"`}
                        disabled={i === 0}
                        onClick={() => mover(i, i - 1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Descer a regra "${descricao}"`}
                        disabled={i === regras.length - 1}
                        onClick={() => mover(i, i + 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar a regra "${descricao}"`}
                        onClick={() => setEditando(i)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir a regra "${descricao}"`}
                        onClick={() => mudar(regras.filter((_, j) => j !== i))}
                      >
                        <Trash2 />
                      </Button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="mt-1.5 text-[0.8rem] text-ink3">
            A primeira regra ligada que bater vale. As cores seguem o tema (claro, escuro, alto
            contraste).
          </p>
        </div>

        <PreviaDestaques regras={regras} />
      </div>

      {editando !== null && (
        <PainelRegra
          regra={editando === 'nova' ? null : regras[editando]}
          aoFechar={() => setEditando(null)}
          aoSalvar={(regra) => {
            mudar(
              editando === 'nova'
                ? [...regras, regra]
                : regras.map((r, j) => (j === editando ? regra : r)),
            );
            setEditando(null);
          }}
        />
      )}
    </section>
  );
}

function PreviaDestaques({ regras }: { regras: RegraDestaque[] }) {
  return (
    <section
      aria-labelledby="previa-destaques"
      className="overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface"
    >
      <h3 id="previa-destaques" className="t-label px-3 pt-2.5 pb-1.5">
        Prévia na lista de notas
      </h3>
      <ul>
        {EXEMPLOS.map((n) => {
          const destaque = destaqueDaLinha(regras, n);
          return (
            <li
              key={n.numero}
              title={destaque?.descricao}
              className={cn(
                'grid grid-cols-[6rem_minmax(0,1fr)_2.75rem_8rem] items-center gap-2.5 border-b border-line2 px-3 py-2.5 text-[0.84rem] last:border-b-0',
                destaque?.fundo,
              )}
            >
              <Placa>{n.numero}</Placa>
              <span className="truncate">{n.fornecedor}</span>
              <span className={cn('tabular-nums', destaque && `font-bold ${destaque.texto}`)}>
                {n.dias} d
              </span>
              <SituacaoNota status={n.status} />
              {destaque && <span className="sr-only">{destaque.descricao}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type FormRegra = z.input<typeof regraDestaqueSchema>;

function PainelRegra({
  regra,
  aoFechar,
  aoSalvar,
}: {
  /** `null` = nova regra. */
  regra: RegraDestaque | null;
  aoFechar: () => void;
  aoSalvar: (regra: RegraDestaque) => void;
}) {
  const nomes = useNomesStatus();
  const form = useForm<FormRegra, unknown, RegraDestaque>({
    resolver: zodResolver(regraDestaqueSchema),
    defaultValues: regra ?? {
      ativa: true,
      status: 'pendente',
      tipo: null,
      diasMaisQue: 30,
      cor: 'vermelho',
    },
  });
  const { errors } = form.formState;
  const enviar = form.handleSubmit(aoSalvar);

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={regra ? 'Editar regra' : 'Nova regra'}
      rodape={
        <>
          <Button type="submit" form="form-regra-destaque">
            {regra ? 'Aplicar' : 'Adicionar regra'}
          </Button>
          <Button type="button" variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="form-regra-destaque" onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <Campo id="regra-status" rotulo="Status da nota" erro={errors.status?.message}>
          <Selecao id="regra-status" {...form.register('status')}>
            {STATUS_NOTA.map((s) => (
              <option key={s} value={s}>
                {nomes[s]}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo id="regra-tipo" rotulo="Tipo">
          <Controller
            control={form.control}
            name="tipo"
            render={({ field }) => (
              <Selecao
                id="regra-tipo"
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value || null)}
              >
                <option value="">Todos os tipos</option>
                {TIPOS_NOTA.map((t) => (
                  <option key={t} value={t}>
                    {ROTULOS_TIPO_NOTA[t]}
                  </option>
                ))}
              </Selecao>
            )}
          />
        </Campo>
        <Campo
          id="regra-dias"
          rotulo="Parada há mais de (dias)"
          dica="Dias corridos desde a entrada. Use 0 para qualquer nota do status."
          erro={errors.diasMaisQue?.message}
        >
          <Entrada
            id="regra-dias"
            type="number"
            inputMode="numeric"
            min={0}
            max={999}
            aria-invalid={Boolean(errors.diasMaisQue)}
            {...form.register('diasMaisQue', { valueAsNumber: true })}
          />
        </Campo>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[0.84rem] font-semibold text-ink2">Cor</legend>
          <div className="flex flex-wrap gap-2">
            {CORES_DESTAQUE.map((cor) => (
              <label
                key={cor}
                className="flex cursor-pointer items-center gap-2 rounded-m border-(length:--border_w) border-line px-3 py-2 text-[0.875rem] has-checked:border-primary has-checked:font-semibold"
              >
                <input
                  type="radio"
                  value={cor}
                  className="accent-(--primary)"
                  {...form.register('cor')}
                />
                <span
                  aria-hidden
                  className={cn(
                    'size-4.5 rounded-s border border-line',
                    CLASSES_DESTAQUE[cor].fundo,
                  )}
                />
                {ROTULOS_CORES_DESTAQUE[cor]}
              </label>
            ))}
          </div>
          {errors.cor && (
            <p role="alert" className="text-[0.8rem] font-medium text-err">
              {errors.cor.message}
            </p>
          )}
        </fieldset>
        <p className="text-[0.84rem] text-ink3">
          A regra só vale depois de <b>Salvar</b> na página.
        </p>
      </form>
    </PainelLateral>
  );
}
