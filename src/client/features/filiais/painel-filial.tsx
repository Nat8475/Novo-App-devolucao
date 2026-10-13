import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { formatarCnpj } from '@/shared/cnpj';
import { filialSchema, UFS } from '@/shared/filiais';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { CampoEmails } from '@/client/components/ui/campo-emails';
import { Interruptor } from '@/client/components/ui/interruptor';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useSalvarFilial, type FilialDaLista } from './usar-filiais';

type Form = z.input<typeof filialSchema>;

/** Cadastro e edição de filial em painel lateral (rodada 3b, "Editar filial"). */
export function PainelFilial({
  filial,
  aoFechar,
}: {
  /** `null` = nova filial. */
  filial: FilialDaLista | null;
  aoFechar: () => void;
}) {
  const salvar = useSalvarFilial();
  const form = useForm<Form, unknown, z.output<typeof filialSchema>>({
    resolver: zodResolver(filialSchema),
    defaultValues: filial
      ? { ...filial, cnpj: formatarCnpj(filial.cnpj), uf: filial.uf as Form['uf'] }
      : {
          codigo: '',
          nome: '',
          cnpj: '',
          endereco: '',
          cidade: '',
          uf: undefined,
          emails: [],
          matriz: false,
          ativa: true,
        },
  });
  const { errors } = form.formState;

  const enviar = form.handleSubmit((dados) =>
    salvar.mutate({ ...dados, id: filial?.id }, { onSuccess: aoFechar }),
  );

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={filial ? 'Editar filial' : 'Nova filial'}
      rodape={
        <>
          <Button type="submit" form="form-filial" disabled={salvar.isPending}>
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="form-filial" onSubmit={enviar} noValidate className="flex flex-col gap-4.5">
        <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
          <Campo id="codigo" rotulo="Código" erro={errors.codigo?.message}>
            <Entrada
              id="codigo"
              autoFocus={!filial}
              aria-invalid={Boolean(errors.codigo)}
              {...form.register('codigo')}
            />
          </Campo>
          <Campo id="nome" rotulo="Nome" erro={errors.nome?.message}>
            <Entrada id="nome" aria-invalid={Boolean(errors.nome)} {...form.register('nome')} />
          </Campo>
        </div>

        <Controller
          control={form.control}
          name="cnpj"
          render={({ field }) => (
            <Campo id="cnpj" rotulo="CNPJ" erro={errors.cnpj?.message}>
              <Entrada
                id="cnpj"
                inputMode="numeric"
                aria-invalid={Boolean(errors.cnpj)}
                value={field.value}
                onChange={(e) => field.onChange(formatarCnpj(e.target.value))}
                onBlur={field.onBlur}
              />
            </Campo>
          )}
        />

        <Campo id="endereco" rotulo="Endereço" erro={errors.endereco?.message}>
          <Entrada id="endereco" {...form.register('endereco')} />
        </Campo>

        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <Campo id="cidade" rotulo="Cidade" erro={errors.cidade?.message}>
            <Entrada
              id="cidade"
              aria-invalid={Boolean(errors.cidade)}
              {...form.register('cidade')}
            />
          </Campo>
          <Campo id="uf" rotulo="UF" erro={errors.uf?.message}>
            <Selecao
              id="uf"
              defaultValue=""
              aria-invalid={Boolean(errors.uf)}
              {...form.register('uf')}
            >
              <option value="" disabled>
                —
              </option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>

        <Controller
          control={form.control}
          name="emails"
          render={({ field }) => (
            <Campo
              id="emails"
              rotulo="E-mails da filial"
              erro={errors.emails?.message}
              dica="Recebem em cópia os e-mails de transferência para esta filial."
            >
              <CampoEmails
                id="emails"
                valor={field.value ?? []}
                aoMudar={field.onChange}
                invalido={Boolean(errors.emails)}
              />
            </Campo>
          )}
        />

        <div className="flex flex-wrap gap-6">
          <Controller
            control={form.control}
            name="ativa"
            render={({ field }) => (
              <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                <Interruptor checked={field.value} onCheckedChange={field.onChange} />
                Filial ativa
              </label>
            )}
          />
          <Controller
            control={form.control}
            name="matriz"
            render={({ field }) => (
              <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                <Interruptor
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={filial?.matriz}
                />
                É a Matriz
              </label>
            )}
          />
        </div>
        {filial?.matriz && (
          <p className="text-[0.8rem] text-ink3">
            Para trocar a Matriz, marque outra filial como Matriz.
          </p>
        )}

        {salvar.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {salvar.error.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}
