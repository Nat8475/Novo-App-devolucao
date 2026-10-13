import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { cargoSchema } from '@/shared/cargos';
import {
  ehSomenteLeitura,
  GRUPOS_PERMISSOES,
  PERMISSOES_LEITURA,
  type Permissao,
} from '@/shared/permissoes';
import { CarregandoFormulario, Esqueleto } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Entrada } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { cn } from '@/client/lib/utils';
import { useCargos, useExcluirCargo, useSalvarCargo, type CargoDaLista } from './usar-usuarios';

function resumo(cargo: CargoDaLista) {
  const usuarios = cargo.usuarios === 1 ? '1 usuário' : `${cargo.usuarios} usuários`;
  const permissoes = cargo.protegido
    ? 'todas as permissões'
    : cargo.permissoes.length === 1
      ? '1 permissão'
      : `${cargo.permissoes.length} permissões`;
  return `${permissoes} · ${usuarios}`;
}

/** Cargos e permissões (requisitos §5.2; rodada 3c). */
export function PaginaCargos() {
  const cargos = useCargos();
  const [selecionado, setSelecionado] = useState<number | 'novo' | null>(null);

  const lista = cargos.data ?? [];
  const atual =
    selecionado === 'novo'
      ? null
      : (lista.find((c) => c.id === selecionado) ?? lista.find((c) => !c.protegido) ?? lista[0]);

  return (
    <section>
      <h2 className="t-h2 text-title">Cargos e permissões</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Cada usuário tem um cargo; cada cargo, as permissões marcadas.
      </p>

      <div className="mt-5 grid gap-5 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-2.5">
          {cargos.isPending &&
            Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                aria-hidden
                className="flex flex-col gap-1.5 rounded-l border-(length:--border_w) border-line bg-surface px-3.5 py-3"
              >
                <Esqueleto className="h-3.5 w-3/5" />
                <Esqueleto className="h-2.25 w-4/5" />
              </div>
            ))}
          {lista.map((cargo) => {
            const ativo = selecionado !== 'novo' && atual?.id === cargo.id;
            return (
              <button
                key={cargo.id}
                type="button"
                aria-pressed={ativo}
                onClick={() => setSelecionado(cargo.id)}
                className={cn(
                  'flex items-center gap-2 rounded-l border-(length:--border_w) bg-surface px-3.5 py-2.5 text-left',
                  ativo
                    ? 'border-navy shadow-[inset_0_0_0_1px_var(--navy)]'
                    : 'border-line hover:bg-surface2',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{cargo.nome}</span>
                  <span className="block text-[0.78rem] text-ink3">{resumo(cargo)}</span>
                </span>
                {cargo.protegido && <Lock aria-label="Protegido" className="size-4 text-ink3" />}
              </button>
            );
          })}
          <Button
            variant="secondary"
            onClick={() => setSelecionado('novo')}
            aria-pressed={selecionado === 'novo'}
          >
            <Plus aria-hidden />
            Novo cargo
          </Button>
          <p className="text-[0.8rem] text-ink3">
            O cargo Administrador não pode ser excluído nem perder permissões.
          </p>
        </div>

        {cargos.isPending ? (
          <CarregandoFormulario rotulo="Carregando os cargos…" campos={5} />
        ) : (
          <EditorCargo
            key={selecionado === 'novo' ? 'novo' : (atual?.id ?? 'vazio')}
            cargo={selecionado === 'novo' ? null : (atual ?? null)}
            aoSalvar={(id) => setSelecionado(id)}
            aoExcluir={() => setSelecionado(null)}
          />
        )}
      </div>
    </section>
  );
}

type FormCargo = z.input<typeof cargoSchema>;

function EditorCargo({
  cargo,
  aoSalvar,
  aoExcluir,
}: {
  cargo: CargoDaLista | null;
  aoSalvar: (id: number) => void;
  aoExcluir: () => void;
}) {
  const salvar = useSalvarCargo();
  const excluir = useExcluirCargo();
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const protegido = cargo?.protegido ?? false;
  const [somenteLeitura, setSomenteLeitura] = useState(
    Boolean(
      cargo && !protegido && cargo.permissoes.length > 0 && ehSomenteLeitura(cargo.permissoes),
    ),
  );

  const form = useForm<FormCargo, unknown, z.output<typeof cargoSchema>>({
    resolver: zodResolver(cargoSchema),
    defaultValues: { nome: cargo?.nome ?? '', permissoes: cargo?.permissoes ?? [] },
  });
  const erroNome = form.formState.errors.nome?.message;

  function alternarSomenteLeitura(ligado: boolean) {
    setSomenteLeitura(ligado);
    if (ligado) {
      const atuais = form.getValues('permissoes');
      form.setValue(
        'permissoes',
        atuais.filter((p) => (PERMISSOES_LEITURA as string[]).includes(p)),
        { shouldDirty: true },
      );
    }
  }

  const enviar = form.handleSubmit((dados) =>
    salvar.mutate({ ...dados, id: cargo?.id }, { onSuccess: ({ id }) => aoSalvar(id) }),
  );

  return (
    <form
      onSubmit={enviar}
      noValidate
      className="rounded-l border-(length:--border_w) border-line bg-surface"
    >
      <div className="flex flex-wrap items-end gap-4 p-4.5">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <label htmlFor="nome-cargo" className="text-[0.84rem] font-semibold text-ink2">
            Nome do cargo
          </label>
          <Entrada
            id="nome-cargo"
            disabled={protegido}
            aria-invalid={Boolean(erroNome)}
            {...form.register('nome')}
          />
          {erroNome && (
            <p role="alert" className="text-[0.8rem] font-medium text-err">
              {erroNome}
            </p>
          )}
        </div>
        <label className="flex h-ctl items-center gap-2.5 text-[0.9rem] text-ink">
          <Interruptor
            checked={somenteLeitura}
            disabled={protegido}
            onCheckedChange={alternarSomenteLeitura}
          />
          Somente leitura
        </label>
        {!protegido && (
          <Button type="submit" disabled={salvar.isPending}>
            {salvar.isPending ? 'Salvando…' : cargo ? 'Salvar' : 'Criar cargo'}
          </Button>
        )}
      </div>

      {(salvar.error || excluir.error) && (
        <p role="alert" className="px-4.5 pb-3 text-[0.9rem] font-medium text-err">
          {(salvar.error ?? excluir.error)?.message}
        </p>
      )}

      <Controller
        control={form.control}
        name="permissoes"
        render={({ field }) => (
          <div>
            {GRUPOS_PERMISSOES.map((grupo) => {
              const bloqueadoPorLeitura = somenteLeitura && !('somenteLeitura' in grupo);
              return (
                <fieldset key={grupo.titulo} className="border-0 p-0">
                  <legend className="t-label w-full bg-surface2 px-4.5 py-2">{grupo.titulo}</legend>
                  {(Object.entries(grupo.permissoes) as [Permissao, string][]).map(
                    ([chave, rotulo]) => {
                      const marcado = protegido || field.value.includes(chave);
                      const id = `permissao-${chave}`;
                      return (
                        <div
                          key={chave}
                          className="flex min-h-11 items-center gap-4 border-b border-line2 px-4.5 py-1.5 last:border-0"
                        >
                          <label htmlFor={id} className="flex-1 text-[0.92rem] text-ink">
                            {rotulo}
                          </label>
                          <Interruptor
                            id={id}
                            checked={marcado}
                            disabled={protegido || bloqueadoPorLeitura}
                            onCheckedChange={(ligado) =>
                              field.onChange(
                                ligado
                                  ? [...field.value, chave]
                                  : field.value.filter((p) => p !== chave),
                              )
                            }
                          />
                          <span aria-hidden className="w-8 text-[0.88rem] text-ink2">
                            {marcado ? 'Sim' : 'Não'}
                          </span>
                        </div>
                      );
                    },
                  )}
                </fieldset>
              );
            })}
          </div>
        )}
      />

      {cargo && !protegido && (
        <div className="border-t-(length:--border_w) border-line p-4.5">
          <Button
            type="button"
            variant="ghost"
            className="text-err hover:text-err"
            onClick={() => setConfirmarExclusao(true)}
          >
            <Trash2 aria-hidden />
            Excluir cargo
          </Button>
        </div>
      )}

      {cargo && (
        <Confirmacao
          aberto={confirmarExclusao}
          aoFechar={() => setConfirmarExclusao(false)}
          titulo="Excluir cargo?"
          rotuloConfirmar="Excluir cargo"
          ocupado={excluir.isPending}
          aoConfirmar={() =>
            excluir.mutate(cargo.id, {
              onSuccess: aoExcluir,
              onSettled: () => setConfirmarExclusao(false),
            })
          }
        >
          O cargo <strong className="text-ink">{cargo.nome}</strong> será excluído. Só é possível
          excluir um cargo sem usuários.
        </Confirmacao>
      )}
    </form>
  );
}
