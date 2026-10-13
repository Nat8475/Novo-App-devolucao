import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { formatarCnpj } from '@/shared/cnpj';
import { alteracaoComercialSchema } from '@/shared/filiais';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { SelecaoMultipla } from '@/client/components/ui/selecao-multipla';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useFornecedores } from '@/client/features/fornecedores/usar-fornecedores';
import { useSalvarComercial, type ComercialDaLista } from './usar-filiais';

type Form = z.input<typeof alteracaoComercialSchema>;

/** Cadastro e edição de comercial com os fornecedores que atende (rodada 3b). */
export function PainelComercial({
  comercial,
  outrosComerciais,
  aoFechar,
}: {
  /** `null` = novo comercial. */
  comercial: ComercialDaLista | null;
  /** Ativos que podem assumir os fornecedores ao inativar este. */
  outrosComerciais: ComercialDaLista[];
  aoFechar: () => void;
}) {
  const salvar = useSalvarComercial();
  const { data: usuario } = useSessao();
  const veFornecedores = Boolean(
    usuario?.permissoes.some((p) => p === 'consultar' || p === 'cadastrarFornecedores'),
  );
  const fornecedores = useFornecedores({ habilitado: veFornecedores });

  const atendidos = comercial?.fornecedores ?? [];
  const form = useForm<Form, unknown, z.output<typeof alteracaoComercialSchema>>({
    resolver: zodResolver(alteracaoComercialSchema),
    defaultValues: {
      nome: comercial?.nome ?? '',
      email: comercial?.email ?? '',
      ativo: comercial?.ativo ?? true,
      fornecedorIds: atendidos.map((f) => f.id),
      substitutoId: undefined,
    },
  });
  const { errors } = form.formState;
  const [ativo, fornecedorIds] = useWatch({
    control: form.control,
    name: ['ativo', 'fornecedorIds'],
  });
  const inativando = Boolean(comercial?.ativo) && !ativo;
  const quantos = fornecedorIds?.length ?? 0;

  // Opções: fornecedores ativos (ou já atendidos), quando o cargo pode vê-los.
  const opcoes = veFornecedores
    ? (fornecedores.data?.fornecedores ?? [])
        .filter((f) => f.ativo || atendidos.some((a) => a.id === f.id))
        .map((f) => ({
          valor: f.id,
          rotulo: f.razaoSocial,
          detalhe: `${formatarCnpj(f.cnpj)}${f.filial ? ` · ${f.filial.codigo}` : ''}`,
        }))
    : atendidos.map((f) => ({
        valor: f.id,
        rotulo: f.razaoSocial,
        detalhe: `${formatarCnpj(f.cnpj)}${f.filial ? ` · ${f.filial}` : ''}`,
      }));

  const enviar = form.handleSubmit((dados) => {
    if (inativando && quantos > 0 && dados.substitutoId === undefined) {
      form.setError('substitutoId', { message: 'Escolha quem assume os fornecedores.' });
      return;
    }
    salvar.mutate({ ...dados, id: comercial?.id }, { onSuccess: aoFechar });
  });

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={comercial ? 'Editar comercial' : 'Novo comercial'}
      rodape={
        <>
          <Button type="submit" form="form-comercial" disabled={salvar.isPending}>
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="form-comercial" onSubmit={enviar} noValidate className="flex flex-col gap-4.5">
        <Campo id="nome-comercial" rotulo="Nome" erro={errors.nome?.message}>
          <Entrada
            id="nome-comercial"
            autoFocus={!comercial}
            aria-invalid={Boolean(errors.nome)}
            {...form.register('nome')}
          />
        </Campo>
        <Campo id="email-comercial" rotulo="E-mail" erro={errors.email?.message}>
          <Entrada
            id="email-comercial"
            type="email"
            aria-invalid={Boolean(errors.email)}
            {...form.register('email')}
          />
        </Campo>

        <Controller
          control={form.control}
          name="fornecedorIds"
          render={({ field }) => (
            <Campo id="fornecedores-comercial" rotulo={`Fornecedores que atende (${quantos})`}>
              <SelecaoMultipla
                id="fornecedores-comercial"
                opcoes={opcoes}
                valor={field.value ?? []}
                aoMudar={field.onChange}
                rotuloAdicionar="Adicionar fornecedor"
                desabilitado={!veFornecedores || inativando}
                aoAbrir={() => void fornecedores.refetch()}
              />
            </Campo>
          )}
        />

        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
              <Interruptor checked={field.value} onCheckedChange={field.onChange} />
              Comercial ativo
            </label>
          )}
        />

        {inativando && quantos > 0 ? (
          <Controller
            control={form.control}
            name="substitutoId"
            render={({ field }) => (
              <Campo
                id="substituto"
                erro={errors.substitutoId?.message}
                rotulo={`Quem assume ${quantos === 1 ? 'o fornecedor' : `os ${quantos} fornecedores`} dele`}
              >
                <Selecao
                  id="substituto"
                  value={field.value === undefined ? '' : String(field.value)}
                  onChange={(e) =>
                    field.onChange(
                      e.target.value === 'ninguem'
                        ? null
                        : e.target.value
                          ? Number(e.target.value)
                          : undefined,
                    )
                  }
                >
                  <option value="" disabled>
                    Escolha quem assume
                  </option>
                  {outrosComerciais.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                  <option value="ninguem">Ninguém (ficam sem comercial)</option>
                </Selecao>
              </Campo>
            )}
          />
        ) : (
          comercial?.ativo && (
            <Aviso>
              Ao inativar, o sistema pede para escolher quem assume os fornecedores dele.
            </Aviso>
          )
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
