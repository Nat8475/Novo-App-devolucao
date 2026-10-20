import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import {
  ENTIDADES_CAMPO,
  novoCampoSchema,
  ROTULOS_ENTIDADE_CAMPO,
  ROTULOS_TIPO_CAMPO,
  TIPOS_CAMPO,
  type DefinicaoCampo,
  type EntidadeCampo,
} from '@/shared/campos-personalizados';
import { moverItem } from '@/shared/ordem';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { Interruptor } from '@/client/components/ui/interruptor';
import { AlcaArrastar, useListaOrdenavel } from '@/client/components/ui/lista-ordenavel';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import {
  useCamposPersonalizados,
  useOrdenarCampos,
  useSalvarCampo,
} from '@/client/features/campos-personalizados/usar-campos';
import { cn } from '@/client/lib/utils';

/** O que o painel lateral edita: `null` = fechado. */
type Edicao = { campo: DefinicaoCampo } | { nova: EntidadeCampo } | null;

/**
 * Campos personalizados (requisitos §17; rodada 3c, "Listas e campos"): campos novos em NFDs,
 * fornecedores e transferências. Campo não se exclui: é desativado (os valores continuam).
 */
export function PaginaCamposPersonalizados() {
  const [edicao, setEdicao] = useState<Edicao>(null);
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="t-h2 text-title">Campos personalizados</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Campos novos em NFDs, fornecedores e transferências, sem alterar o sistema. Desative o
            que não usar mais: os valores já preenchidos continuam visíveis.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setEdicao({ nova: 'nota' })}>
          <Plus aria-hidden />
          Novo campo
        </Button>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {ENTIDADES_CAMPO.map((e) => (
          <ListaCampos
            key={e}
            entidade={e}
            aoEditar={(campo) => setEdicao({ campo })}
            aoCriar={() => setEdicao({ nova: e })}
          />
        ))}
      </div>
      {edicao && (
        <PainelCampo
          key={'campo' in edicao ? edicao.campo.id : 'novo'}
          edicao={edicao}
          aoFechar={() => setEdicao(null)}
        />
      )}
    </section>
  );
}

function ListaCampos({
  entidade,
  aoEditar,
  aoCriar,
}: {
  entidade: EntidadeCampo;
  aoEditar: (c: DefinicaoCampo) => void;
  aoCriar: () => void;
}) {
  const { data: campos, isPending, error } = useCamposPersonalizados(entidade);
  const ordenar = useOrdenarCampos(entidade);
  const salvar = useSalvarCampo(entidade);
  const [desativando, setDesativando] = useState<DefinicaoCampo | null>(null);
  const arrastar = useListaOrdenavel();
  const titulo = ROTULOS_ENTIDADE_CAMPO[entidade];

  const mover = (de: number, para: number) => {
    if (!campos || ordenar.isPending) return;
    ordenar.mutate(
      moverItem(
        campos.map((c) => c.id),
        de,
        para,
      ),
    );
  };
  const mudarAtivo = (c: DefinicaoCampo, ativo: boolean) =>
    salvar.mutate({ id: c.id, campo: { ...c, ativo } }, { onSettled: () => setDesativando(null) });

  return (
    <section
      aria-label={`Campos de ${titulo}`}
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="t-h3 text-title">{titulo}</h3>
        <Button variant="ghost" size="sm" onClick={aoCriar}>
          <Plus aria-hidden />
          Adicionar
        </Button>
      </div>
      {isPending && <p className="py-2 text-[0.88rem] text-ink3">Carregando…</p>}
      {campos?.length === 0 && (
        <p className="py-2 text-[0.88rem] text-ink3">Nenhum campo criado.</p>
      )}
      <ol>
        {campos?.map((c, i) => (
          <li
            key={c.id}
            {...arrastar.item(
              i,
              mover,
              'flex flex-wrap items-center gap-2 border-b border-line2 py-2.5 text-[0.9rem] last:border-b-0',
            )}
          >
            <AlcaArrastar rotulo={`o campo "${c.nome}"`} />
            <span className={cn('min-w-0 flex-1 font-semibold', !c.ativo && 'text-ink3')}>
              {c.nome}
              {!c.ativo && ' (desativado)'}
            </span>
            <Etiqueta>{ROTULOS_TIPO_CAMPO[c.tipo]}</Etiqueta>
            {c.obrigatorio && <Etiqueta tom="aviso">Obrigatório</Etiqueta>}
            <span className="flex items-center gap-0.5">
              <Interruptor
                aria-label={`Campo "${c.nome}" ativo`}
                checked={c.ativo}
                disabled={salvar.isPending}
                onCheckedChange={(ativo) => (ativo ? mudarAtivo(c, true) : setDesativando(c))}
                className="mr-1.5"
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Subir o campo "${c.nome}"`}
                disabled={i === 0 || ordenar.isPending}
                onClick={() => mover(i, i - 1)}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Descer o campo "${c.nome}"`}
                disabled={i === campos.length - 1 || ordenar.isPending}
                onClick={() => mover(i, i + 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar o campo "${c.nome}"`}
                onClick={() => aoEditar(c)}
              >
                <Pencil />
              </Button>
            </span>
          </li>
        ))}
      </ol>
      {(error ?? ordenar.error ?? salvar.error) && (
        <p role="alert" className="mt-2 text-[0.88rem] font-medium text-err">
          {(error ?? ordenar.error ?? salvar.error)?.message}
        </p>
      )}
      <Confirmacao
        aberto={Boolean(desativando)}
        aoFechar={() => setDesativando(null)}
        titulo="Desativar campo?"
        rotuloConfirmar="Desativar"
        ocupado={salvar.isPending}
        aoConfirmar={() => desativando && mudarAtivo(desativando, false)}
      >
        <strong className="text-ink">{desativando?.nome}</strong> deixa de aparecer para
        preenchimento. Os valores já preenchidos continuam visíveis, e você pode reativar depois.
      </Confirmacao>
    </section>
  );
}

type Form = z.input<typeof novoCampoSchema>;

function PainelCampo({ edicao, aoFechar }: { edicao: NonNullable<Edicao>; aoFechar: () => void }) {
  const atual = 'campo' in edicao ? edicao.campo : null;
  const form = useForm<Form, unknown, z.output<typeof novoCampoSchema>>({
    resolver: zodResolver(novoCampoSchema),
    defaultValues: atual ?? {
      entidade: 'nova' in edicao ? edicao.nova : 'nota',
      nome: '',
      tipo: 'texto',
      opcoes: [],
      obrigatorio: false,
      ajuda: '',
      ativo: true,
    },
  });
  const [entidade, tipo] = useWatch({ control: form.control, name: ['entidade', 'tipo'] });
  const salvar = useSalvarCampo(entidade);
  const { errors } = form.formState;

  const enviar = form.handleSubmit((campo) =>
    salvar.mutate(atual ? { id: atual.id, campo } : { campo }, { onSuccess: aoFechar }),
  );

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={atual ? `Editar "${atual.nome}"` : 'Novo campo'}
      rodape={
        <>
          <Button type="submit" form="form-campo" disabled={salvar.isPending}>
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="form-campo" onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <Campo id="campo-nome" rotulo="Nome" erro={errors.nome?.message}>
          <Entrada id="campo-nome" autoFocus {...form.register('nome')} />
        </Campo>
        {atual ? (
          // Entidade e tipo não mudam depois de criado (os valores gravados dependem deles).
          <p className="text-[0.88rem] text-ink2">
            Em <strong>{ROTULOS_ENTIDADE_CAMPO[atual.entidade]}</strong>, do tipo{' '}
            <strong>{ROTULOS_TIPO_CAMPO[atual.tipo]}</strong>. Não mudam depois de criado.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Campo id="campo-entidade" rotulo="Aparece em">
              <Selecao id="campo-entidade" {...form.register('entidade')}>
                {ENTIDADES_CAMPO.map((e) => (
                  <option key={e} value={e}>
                    {ROTULOS_ENTIDADE_CAMPO[e]}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo id="campo-tipo" rotulo="Tipo">
              <Selecao id="campo-tipo" {...form.register('tipo')}>
                {TIPOS_CAMPO.map((t) => (
                  <option key={t} value={t}>
                    {ROTULOS_TIPO_CAMPO[t]}
                  </option>
                ))}
              </Selecao>
            </Campo>
          </div>
        )}
        {tipo === 'lista' && (
          <Controller
            control={form.control}
            name="opcoes"
            render={({ field }) => (
              <Campo
                id="campo-opcoes"
                rotulo="Opções (uma por linha)"
                erro={errors.opcoes?.message ?? errors.opcoes?.[0]?.message}
              >
                <textarea
                  id="campo-opcoes"
                  rows={5}
                  defaultValue={(field.value ?? []).join('\n')}
                  onChange={(e) =>
                    field.onChange(
                      e.target.value
                        .split('\n')
                        .map((o) => o.trim())
                        .filter(Boolean),
                    )
                  }
                  className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus"
                />
              </Campo>
            )}
          />
        )}
        <Campo
          id="campo-ajuda"
          rotulo="Texto de ajuda (opcional)"
          erro={errors.ajuda?.message}
          dica="Aparece abaixo do campo."
        >
          <Entrada id="campo-ajuda" {...form.register('ajuda')} />
        </Campo>
        <Controller
          control={form.control}
          name="obrigatorio"
          render={({ field }) => (
            <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
              <Interruptor checked={field.value} onCheckedChange={field.onChange} />
              Obrigatório ao salvar
            </label>
          )}
        />
        {salvar.error && (
          <p role="alert" className="text-[0.88rem] font-medium text-err">
            {salvar.error.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}
