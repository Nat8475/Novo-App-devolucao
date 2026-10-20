import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { formatarCnpj } from '@/shared/cnpj';
import {
  DOCUMENTOS_EMPRESA,
  empresaEmissoraSchema,
  PARTES_DOCUMENTO,
  ROTULOS_DOCUMENTO,
  ROTULOS_PARTE,
  type UsoEmpresas,
} from '@/shared/empresas-emissoras';
import { UFS } from '@/shared/filiais';
import { CarregandoCartoes } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import {
  useEmpresasEmissoras,
  useExcluirEmpresa,
  useSalvarEmpresa,
  useSalvarUsoEmpresas,
  useUsoEmpresas,
  type EmpresaDaLista,
} from './usar-admin';

/** Empresas emissoras e o uso em cada documento (requisitos §6.7; rodada 3b). */
export function PaginaEmpresasEmissoras() {
  const { data: empresas, isPending, error } = useEmpresasEmissoras();
  const [nova, setNova] = useState(false);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="t-h2 text-title">Empresas emissoras</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Dados da empresa que aparecem nos documentos: timbrado, carimbo e local e data.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setNova(true)} disabled={nova}>
          <Plus aria-hidden />
          Nova empresa
        </Button>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {empresas?.map((e) => (
          <CartaoEmpresa key={e.id} empresa={e} />
        ))}
        {nova && <CartaoEmpresa empresa={null} aoTerminar={() => setNova(false)} />}
      </div>
      {isPending && (
        <CarregandoCartoes
          rotulo="Carregando as empresas emissoras…"
          linhas={6}
          className="lg:grid-cols-2"
        />
      )}
      {empresas?.length === 0 && !nova && (
        <div className="rounded-l border-(length:--border_w) border-line bg-surface">
          <EstadoVazio
            titulo="Nenhuma empresa emissora"
            acoes={
              <Button onClick={() => setNova(true)}>
                <Plus aria-hidden />
                Nova empresa
              </Button>
            }
          >
            Cadastre a empresa que aparece no timbrado, no carimbo e no local e data dos documentos.
          </EstadoVazio>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      )}

      {empresas && <UsoEmCadaDocumento empresas={empresas} />}
    </section>
  );
}

type FormEmpresa = z.input<typeof empresaEmissoraSchema>;

function CartaoEmpresa({
  empresa,
  aoTerminar,
}: {
  /** `null` = nova empresa. */
  empresa: EmpresaDaLista | null;
  aoTerminar?: () => void;
}) {
  const salvar = useSalvarEmpresa();
  const excluir = useExcluirEmpresa();
  const [confirmar, setConfirmar] = useState(false);
  const form = useForm<FormEmpresa, unknown, z.output<typeof empresaEmissoraSchema>>({
    resolver: zodResolver(empresaEmissoraSchema),
    defaultValues: empresa
      ? { ...empresa, cnpj: formatarCnpj(empresa.cnpj), uf: empresa.uf as FormEmpresa['uf'] }
      : {
          razaoSocial: '',
          papel: '',
          cnpj: '',
          inscricaoEstadual: '',
          endereco: '',
          cidade: '',
          uf: undefined,
          telefone: '',
          email: '',
        },
  });
  const { errors, isDirty } = form.formState;
  const prefixo = `empresa-${empresa?.id ?? 'nova'}`;

  const enviar = form.handleSubmit((dados) =>
    salvar.mutate(
      { ...dados, id: empresa?.id },
      {
        onSuccess: () => {
          form.reset({ ...form.getValues() });
          aoTerminar?.();
        },
      },
    ),
  );

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-label={empresa?.razaoSocial ?? 'Nova empresa'}
      className="flex flex-col gap-3.5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <div className="flex items-start justify-between gap-3">
        {empresa ? (
          <h3 className="t-h3 text-title">{empresa.razaoSocial}</h3>
        ) : (
          <h3 className="t-h3 text-title">Nova empresa</h3>
        )}
        {empresa?.papel && (
          <Etiqueta tom={/financeira/i.test(empresa.papel) ? 'destaque' : 'ok'}>
            {empresa.papel}
          </Etiqueta>
        )}
      </div>

      {!empresa && (
        <Campo id={`${prefixo}-razao`} rotulo="Razão social" erro={errors.razaoSocial?.message}>
          <Entrada id={`${prefixo}-razao`} autoFocus {...form.register('razaoSocial')} />
        </Campo>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Controller
          control={form.control}
          name="cnpj"
          render={({ field }) => (
            <Campo id={`${prefixo}-cnpj`} rotulo="CNPJ" erro={errors.cnpj?.message}>
              <Entrada
                id={`${prefixo}-cnpj`}
                inputMode="numeric"
                aria-invalid={Boolean(errors.cnpj)}
                value={field.value}
                onChange={(e) => field.onChange(formatarCnpj(e.target.value))}
                onBlur={field.onBlur}
              />
            </Campo>
          )}
        />
        <Campo id={`${prefixo}-ie`} rotulo="Inscrição estadual">
          <Entrada id={`${prefixo}-ie`} {...form.register('inscricaoEstadual')} />
        </Campo>
      </div>
      <Campo id={`${prefixo}-endereco`} rotulo="Endereço">
        <Entrada id={`${prefixo}-endereco`} {...form.register('endereco')} />
      </Campo>
      <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
        <Campo id={`${prefixo}-cidade`} rotulo="Cidade" erro={errors.cidade?.message}>
          <Entrada id={`${prefixo}-cidade`} {...form.register('cidade')} />
        </Campo>
        <Campo id={`${prefixo}-uf`} rotulo="UF" erro={errors.uf?.message}>
          <Selecao id={`${prefixo}-uf`} defaultValue="" {...form.register('uf')}>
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
      <div className="grid grid-cols-2 gap-3">
        <Campo id={`${prefixo}-telefone`} rotulo="Telefone">
          <Entrada id={`${prefixo}-telefone`} type="tel" {...form.register('telefone')} />
        </Campo>
        <Campo id={`${prefixo}-email`} rotulo="E-mail" erro={errors.email?.message}>
          <Entrada id={`${prefixo}-email`} type="email" {...form.register('email')} />
        </Campo>
      </div>
      <Campo
        id={`${prefixo}-papel`}
        rotulo="Papel (opcional)"
        dica="Ex.: Matriz financeira, Matriz operacional."
      >
        <Entrada id={`${prefixo}-papel`} {...form.register('papel')} />
      </Campo>

      {(salvar.error ?? excluir.error) && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {(salvar.error ?? excluir.error)?.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        {(isDirty || !empresa) && (
          <>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => (empresa ? form.reset() : aoTerminar?.())}
            >
              Cancelar
            </Button>
          </>
        )}
        {salvar.isSuccess && !isDirty && empresa && (
          <p role="status" className="text-[0.88rem] font-medium text-ok">
            Salvo.
          </p>
        )}
        {empresa && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto text-err hover:text-err"
            onClick={() => setConfirmar(true)}
          >
            <Trash2 aria-hidden />
            Excluir
          </Button>
        )}
      </div>

      {empresa && (
        <Confirmacao
          aberto={confirmar}
          aoFechar={() => setConfirmar(false)}
          titulo="Excluir empresa?"
          rotuloConfirmar="Excluir"
          ocupado={excluir.isPending}
          aoConfirmar={() => excluir.mutate(empresa.id, { onSettled: () => setConfirmar(false) })}
        >
          <strong className="text-ink">{empresa.razaoSocial}</strong> será excluída. Só é possível
          excluir uma empresa que não aparece em nenhum documento.
        </Confirmacao>
      )}
    </form>
  );
}

function UsoEmCadaDocumento({ empresas }: { empresas: EmpresaDaLista[] }) {
  const { data: salvo } = useUsoEmpresas();
  const salvar = useSalvarUsoEmpresas();
  const [rascunho, setRascunho] = useState<UsoEmpresas | null>(null);
  const uso = rascunho ?? salvo;
  if (!uso) return null;

  const mudar = (doc: keyof UsoEmpresas, parte: (typeof PARTES_DOCUMENTO)[number], v: string) =>
    setRascunho({ ...uso, [doc]: { ...uso[doc], [parte]: v ? Number(v) : null } });

  const nomeCurto = (e: EmpresaDaLista) =>
    e.razaoSocial.replace(/\s+(LTDA|EIRELI|S\.?A\.?|ME)\.?$/i, '');

  return (
    <section className="mt-5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <h3 className="t-h3 text-title">Uso em cada documento</h3>
      <div className="mt-3 overflow-x-auto">
        <table data-tabela className="w-full min-w-170 border-collapse">
          <thead>
            <tr className="border-b-(length:--border_w) border-line">
              <th scope="col" className="t-label px-2.5 py-2.5 text-left font-semibold">
                Documento
              </th>
              {PARTES_DOCUMENTO.map((p) => (
                <th key={p} scope="col" className="t-label px-2.5 py-2.5 text-left font-semibold">
                  {ROTULOS_PARTE[p]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DOCUMENTOS_EMPRESA.map((doc) => (
              <tr key={doc} className="border-b border-line2 last:border-0">
                <th
                  scope="row"
                  className="px-2.5 py-2 text-left text-[0.9rem] font-semibold text-ink"
                >
                  {ROTULOS_DOCUMENTO[doc]}
                </th>
                {PARTES_DOCUMENTO.map((parte) => (
                  <td key={parte} className="px-2.5 py-2">
                    <Selecao
                      aria-label={`${ROTULOS_DOCUMENTO[doc]}: ${ROTULOS_PARTE[parte]}`}
                      className="h-ctl-s w-auto max-w-60 text-[0.88rem]"
                      value={uso[doc][parte] ?? ''}
                      onChange={(e) => mudar(doc, parte, e.target.value)}
                    >
                      <option value="">—</option>
                      {empresas.map((e) => (
                        <option key={e.id} value={e.id}>
                          {parte === 'local' ? e.cidade : nomeCurto(e)}
                        </option>
                      ))}
                    </Selecao>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          disabled={!rascunho || salvar.isPending}
          onClick={() =>
            rascunho && salvar.mutate(rascunho, { onSuccess: () => setRascunho(null) })
          }
        >
          {salvar.isPending ? 'Salvando…' : 'Salvar uso nos documentos'}
        </Button>
        {rascunho && (
          <Button variant="ghost" onClick={() => setRascunho(null)}>
            Desfazer
          </Button>
        )}
        <p className="text-[0.84rem] text-ink3">"—" = a parte não aparece no documento.</p>
      </div>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </section>
  );
}
