import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import type { z } from 'zod';
import { formatarCnpj } from '@/shared/cnpj';
import { UFS } from '@/shared/filiais';
import { novoFornecedorSchema } from '@/shared/fornecedores';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { ErroApi } from '@/client/lib/api';
import { useCriarFornecedor } from './usar-fornecedores';

type Form = z.input<typeof novoFornecedorSchema>;

/**
 * Cadastro manual de fornecedor (decidido com o usuário: permitido; a primeira NFD
 * atualiza os dados com o XML). Depois de criar, abre a ficha para completar.
 */
export function PainelNovoFornecedor({ aoFechar }: { aoFechar: () => void }) {
  const navigate = useNavigate();
  const criar = useCriarFornecedor();
  const form = useForm<Form, unknown, z.output<typeof novoFornecedorSchema>>({
    resolver: zodResolver(novoFornecedorSchema),
    defaultValues: {
      cnpj: '',
      razaoSocial: '',
      inscricaoEstadual: '',
      endereco: '',
      cidade: '',
      uf: '',
      codigoHavan: '',
    },
  });
  const { errors } = form.formState;

  const enviar = form.handleSubmit((dados) =>
    criar.mutate(dados, { onSuccess: ({ id }) => navigate(`/fornecedores/${id}`) }),
  );

  // CNPJ já cadastrado: oferece abrir o cadastro existente.
  const idExistente =
    criar.error instanceof ErroApi && typeof criar.error.dados.id === 'number'
      ? criar.error.dados.id
      : undefined;

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo="Novo fornecedor"
      rodape={
        <>
          <Button type="submit" form="form-novo-fornecedor" disabled={criar.isPending}>
            {criar.isPending ? 'Cadastrando…' : 'Cadastrar e completar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form
        id="form-novo-fornecedor"
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-4.5"
      >
        <Aviso>
          Normalmente o fornecedor é criado sozinho pela primeira NFD. Use o cadastro manual para
          quem ainda não teve nota; quando a primeira NFD chegar, os dados do XML substituem os
          digitados aqui.
        </Aviso>
        <Controller
          control={form.control}
          name="cnpj"
          render={({ field }) => (
            <Campo id="cnpj-fornecedor" rotulo="CNPJ" erro={errors.cnpj?.message}>
              <Entrada
                id="cnpj-fornecedor"
                inputMode="numeric"
                autoFocus
                aria-invalid={Boolean(errors.cnpj)}
                value={field.value}
                onChange={(e) => field.onChange(formatarCnpj(e.target.value))}
                onBlur={field.onBlur}
              />
            </Campo>
          )}
        />
        <Campo id="razao-social" rotulo="Razão social" erro={errors.razaoSocial?.message}>
          <Entrada
            id="razao-social"
            aria-invalid={Boolean(errors.razaoSocial)}
            {...form.register('razaoSocial')}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo id="ie" rotulo="Inscrição estadual (opcional)">
            <Entrada id="ie" {...form.register('inscricaoEstadual')} />
          </Campo>
          <Campo id="codigo-havan" rotulo="Código Havan (opcional)">
            <Entrada id="codigo-havan" inputMode="numeric" {...form.register('codigoHavan')} />
          </Campo>
        </div>
        <Campo id="endereco-fornecedor" rotulo="Endereço (opcional)">
          <Entrada id="endereco-fornecedor" {...form.register('endereco')} />
        </Campo>
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <Campo id="cidade-fornecedor" rotulo="Cidade (opcional)">
            <Entrada id="cidade-fornecedor" {...form.register('cidade')} />
          </Campo>
          <Campo id="uf-fornecedor" rotulo="UF">
            <Selecao id="uf-fornecedor" {...form.register('uf')}>
              <option value="">—</option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>
        {criar.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {criar.error.message}{' '}
            {idExistente && (
              <button
                type="button"
                className="underline"
                onClick={() => navigate(`/fornecedores/${idExistente}`)}
              >
                Abrir o cadastro
              </button>
            )}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}
