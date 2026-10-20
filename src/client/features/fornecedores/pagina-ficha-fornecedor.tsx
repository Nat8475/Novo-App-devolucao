import { zodResolver } from '@hookform/resolvers/zod';
import { formatarData } from '@/shared/formatacao';
import { AvisoSomenteLeitura } from '@/client/components/aviso-somente-leitura';
import { ChevronRight, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import type { z } from 'zod';
import {
  FREQUENCIAS_ALERTA,
  ROTULOS_FREQUENCIA,
  ROTULOS_TIPO_NOTA,
  TIPOS_NOTA,
} from '@/shared/alertas';
import { formatarCnpj } from '@/shared/cnpj';
import { UFS } from '@/shared/filiais';
import { alteracaoFornecedorSchema, cadastroIncompleto } from '@/shared/fornecedores';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { CampoDias } from '@/client/components/ui/campo-dias';
import { CampoEmails } from '@/client/components/ui/campo-emails';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { Interruptor } from '@/client/components/ui/interruptor';
import { SelecaoMultipla } from '@/client/components/ui/selecao-multipla';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useComerciais, useFiliais } from '@/client/features/filiais/usar-filiais';
import { PaginaNaoEncontrada } from '@/client/app/pagina-nao-encontrada';
import { cn } from '@/client/lib/utils';
import { DicaCampo } from '@/client/features/ajuda/dica-campo';
import { EntradasCampos } from '@/client/features/campos-personalizados/campos-personalizados';
import { useAlterarFornecedor, useFornecedor, type FichaFornecedor } from './usar-fornecedores';

type Form = z.input<typeof alteracaoFornecedorSchema>;

/** Ficha (cadastro) do fornecedor (requisitos §6.3; rodada 3b). */
export function PaginaFichaFornecedor() {
  const id = Number(useParams().id);
  const { data, isPending, error } = useFornecedor(id);

  if (isPending) {
    return <CarregandoFormulario rotulo="Carregando a ficha do fornecedor…" campos={6} />;
  }
  if (error || !data) {
    return error && 'status' in error && error.status !== 404 ? (
      <p role="alert" className="font-medium text-err">
        {error.message}
      </p>
    ) : (
      <PaginaNaoEncontrada />
    );
  }
  return <Ficha key={data.fornecedor.id} dados={data} />;
}

function Ficha({ dados }: { dados: FichaFornecedor }) {
  const { fornecedor: f, padroes, outrasUnidades } = dados;
  const navigate = useNavigate();
  const { data: usuario } = useSessao();
  const podeEditar = Boolean(usuario?.permissoes.includes('cadastrarFornecedores'));
  const filiais = useFiliais();
  const comerciais = useComerciais();
  const alterar = useAlterarFornecedor(f.id);
  const dadosEditaveis = podeEditar && !f.dadosDoXml;

  const form = useForm<Form, unknown, z.output<typeof alteracaoFornecedorSchema>>({
    resolver: zodResolver(alteracaoFornecedorSchema),
    defaultValues: {
      filialId: f.filialId,
      comercialIds: f.comercialIds,
      emails: f.emails,
      copiaContatos: f.copiaContatos,
      freetimeDias: f.freetimeDias,
      alerta: f.alerta,
      ativo: f.ativo,
      camposPersonalizados: f.camposPersonalizados,
      ...(dadosEditaveis
        ? {
            dadosNota: {
              razaoSocial: f.razaoSocial,
              inscricaoEstadual: f.inscricaoEstadual,
              endereco: f.endereco,
              cidade: f.cidade,
              uf: f.uf as (typeof UFS)[number] | '',
              codigoHavan: f.codigoHavan,
            },
          }
        : {}),
    },
  });
  const { errors, isDirty } = form.formState;
  const [filialId, emails, alerta] = useWatch({
    control: form.control,
    name: ['filialId', 'emails', 'alerta'],
  });
  const incompleto = cadastroIncompleto({ filialId: filialId ?? null, emails: emails ?? [] });

  const enviar = form.handleSubmit((valores) =>
    alterar.mutate(valores, { onSuccess: () => form.reset(form.getValues()) }),
  );

  const prazoGeral = alerta?.prazoDias ?? padroes.alertaPrazoDias;
  const opcoesFilial = (filiais.data ?? []).filter((x) => x.ativa || x.id === f.filialId);
  const opcoesComercial = (comerciais.data ?? [])
    .filter((c) => c.ativo || f.comercialIds.includes(c.id))
    .map((c) => ({ valor: c.id, rotulo: c.nome }));

  return (
    <form onSubmit={enviar} noValidate>
      <nav aria-label="Trilha" className="flex items-center gap-1.5 text-[0.84rem] text-ink3">
        <Link to="/fornecedores" className="text-ink2 no-underline hover:text-ink">
          Fornecedores
        </Link>
        <ChevronRight aria-hidden className="size-3.5" />
        <span className="truncate">{f.razaoSocial}</span>
      </nav>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="t-display truncate text-[2.2rem] text-title">{f.razaoSocial}</h1>
          <p className="mt-1 text-[0.92rem] text-ink2 tabular-nums">
            {formatarCnpj(f.cnpj)}
            {f.codigoHavan && ` · código Havan ${f.codigoHavan}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to={`/fornecedores/${f.id}/painel`}
            className="text-[0.9rem] font-semibold text-info"
          >
            Painel do fornecedor
          </Link>
          {!f.ativo ? (
            <Etiqueta>Inativo</Etiqueta>
          ) : incompleto ? (
            <Etiqueta tom="aviso">Cadastro incompleto</Etiqueta>
          ) : (
            <Etiqueta tom="ok">Completo</Etiqueta>
          )}
          {podeEditar && (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => (isDirty ? form.reset() : navigate('/fornecedores'))}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={alterar.isPending || !isDirty}>
                {alterar.isPending ? 'Salvando…' : 'Salvar'}
              </Button>
            </>
          )}
        </div>
      </div>

      {usuario && !podeEditar && <AvisoSomenteLeitura oQue="os fornecedores" className="mt-4" />}

      {alterar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {alterar.error.message}
        </p>
      )}
      {alterar.isSuccess && !isDirty && (
        <p role="status" className="mt-3 text-[0.9rem] font-medium text-ok">
          Cadastro salvo.
        </p>
      )}

      {incompleto && f.ativo && (
        <Aviso tom="alerta" className="mt-4">
          <strong>Cadastro incompleto.</strong>{' '}
          {f.origem === 'nfd' && f.criadoPorNfd
            ? `Criado automaticamente pela NFD ${f.criadoPorNfd} em ${new Date(f.criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}. `
            : ''}
          Falta{' '}
          {[!filialId && 'a filial', !emails?.length && 'os e-mails'].filter(Boolean).join(' e ')};
          enquanto isso, os e-mails deste fornecedor vão só para os e-mails fixos.
        </Aviso>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Cartao titulo="Dados da nota fiscal">
            <div className="grid gap-3 sm:grid-cols-3">
              <CampoNota
                id="razao"
                rotulo="Razão social"
                valor={f.razaoSocial}
                editavel={dadosEditaveis}
                {...(dadosEditaveis ? form.register('dadosNota.razaoSocial') : {})}
              />
              <CampoNota id="cnpj" rotulo="CNPJ" valor={formatarCnpj(f.cnpj)} editavel={false} />
              <CampoNota
                id="ie"
                rotulo="Inscrição estadual"
                valor={f.inscricaoEstadual || '—'}
                editavel={dadosEditaveis}
                {...(dadosEditaveis ? form.register('dadosNota.inscricaoEstadual') : {})}
              />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_6rem]">
              <CampoNota
                id="endereco"
                rotulo="Endereço"
                valor={f.endereco || '—'}
                editavel={dadosEditaveis}
                {...(dadosEditaveis ? form.register('dadosNota.endereco') : {})}
              />
              <CampoNota
                id="cidade"
                rotulo="Cidade"
                valor={f.cidade || '—'}
                editavel={dadosEditaveis}
                {...(dadosEditaveis ? form.register('dadosNota.cidade') : {})}
              />
              {dadosEditaveis ? (
                <Campo id="uf" rotulo="UF">
                  <Selecao id="uf" {...(dadosEditaveis ? form.register('dadosNota.uf') : {})}>
                    <option value="">—</option>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
              ) : (
                <CampoNota id="uf" rotulo="UF" valor={f.uf || '—'} editavel={false} />
              )}
            </div>
            {dadosEditaveis && (
              <div className="mt-3 max-w-56">
                <CampoNota
                  id="codigo-havan"
                  rotulo="Código Havan"
                  valor={f.codigoHavan}
                  editavel
                  {...(dadosEditaveis ? form.register('dadosNota.codigoHavan') : {})}
                />
              </div>
            )}
            <p className="mt-3 text-[0.8rem] text-ink3">
              {f.dadosDoXml
                ? 'Vêm do XML das NFDs. Atualizados automaticamente na próxima nota.'
                : 'Digitados no cadastro manual. Quando chegar a primeira NFD, os dados do XML substituem estes.'}
            </p>
          </Cartao>

          <Cartao titulo="Atendimento Transben">
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="filialId"
                render={({ field }) => (
                  <Campo
                    id="filial"
                    rotulo="Filial responsável"
                    dica={
                      filiais.data && opcoesFilial.length === 0 ? (
                        <span className="font-medium text-warn">
                          Nenhuma filial ativa cadastrada. Cadastre em{' '}
                          <Link to="/filiais-e-comerciais" className="underline">
                            Filiais e comerciais
                          </Link>
                          .
                        </span>
                      ) : (
                        !field.value && (
                          <span className="font-medium text-warn">
                            Obrigatório para completar o cadastro.
                          </span>
                        )
                      )
                    }
                  >
                    <Selecao
                      id="filial"
                      disabled={!podeEditar}
                      // A lista pode ter mudado em outra aba: recarrega ao entrar no campo.
                      onFocus={() => void filiais.refetch()}
                      value={field.value ?? ''}
                      onChange={(e) =>
                        field.onChange(e.target.value ? Number(e.target.value) : null)
                      }
                      className={cn(!field.value && 'border-warn')}
                    >
                      <option value="">Escolha a filial que atende este fornecedor</option>
                      {opcoesFilial.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nome}
                        </option>
                      ))}
                    </Selecao>
                  </Campo>
                )}
              />
              <Controller
                control={form.control}
                name="comercialIds"
                render={({ field }) => (
                  <Campo
                    id="comerciais"
                    rotulo="Comerciais"
                    dica={
                      comerciais.data &&
                      opcoesComercial.length === 0 && (
                        <span>
                          Nenhum comercial ativo cadastrado. Cadastre em{' '}
                          <Link to="/filiais-e-comerciais?aba=comerciais" className="underline">
                            Filiais e comerciais
                          </Link>
                          .
                        </span>
                      )
                    }
                  >
                    <SelecaoMultipla
                      id="comerciais"
                      opcoes={opcoesComercial}
                      valor={field.value}
                      aoMudar={field.onChange}
                      rotuloAdicionar="Adicionar comercial"
                      desabilitado={!podeEditar}
                      aoAbrir={() => void comerciais.refetch()}
                    />
                  </Campo>
                )}
              />
            </div>
            <div className="mt-4">
              <Controller
                control={form.control}
                name="emails"
                render={({ field }) => (
                  <Campo
                    id="emails-fornecedor"
                    rotulo="E-mails de contato do fornecedor"
                    erro={errors.emails?.message}
                    dica={
                      !field.value?.length && (
                        <span className="font-medium text-warn">
                          Obrigatório para completar o cadastro.
                        </span>
                      )
                    }
                  >
                    <CampoEmails
                      id="emails-fornecedor"
                      valor={field.value ?? []}
                      aoMudar={field.onChange}
                    />
                  </Campo>
                )}
              />
            </div>
            <Controller
              control={form.control}
              name="copiaContatos"
              render={({ field }) => (
                <label className="mt-4 flex items-center gap-2.5 text-[0.9rem] text-ink">
                  <Interruptor
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={!podeEditar}
                  />
                  Incluir contatos do fornecedor em cópia nos e-mails de NFD
                </label>
              )}
            />
          </Cartao>

          <Cartao titulo="Prazos">
            <LinhaPrazo
              rotulo={
                <>
                  <strong>Freetime</strong> (dias de armazenagem sem cobrança)
                  <DicaCampo rotulo="freetime">
                    Quantos dias a mercadoria pode ficar no depósito sem cobrança de armazenagem.
                    Vazio usa o padrão geral, definido em Painel Admin › Prazos e alertas.
                  </DicaCampo>
                </>
              }
              padrao={`${padroes.freetimeDias} dias`}
            >
              <Controller
                control={form.control}
                name="freetimeDias"
                render={({ field }) => (
                  <CampoDias
                    id="freetime"
                    rotulo="Freetime"
                    valor={field.value ?? null}
                    aoMudar={field.onChange}
                    desabilitado={!podeEditar}
                    invalido={Boolean(errors.freetimeDias)}
                  />
                )}
              />
            </LinhaPrazo>

            <Controller
              control={form.control}
              name="alerta"
              render={({ field }) => {
                const valor = field.value ?? {
                  desligado: false,
                  prazoDias: null,
                  prazoPorTipo: null,
                  frequencia: null,
                };
                const mudar = (parcial: Partial<typeof valor>) =>
                  field.onChange({ ...valor, ...parcial });
                const bloqueado = !podeEditar || valor.desligado;
                return (
                  <>
                    <LinhaPrazo
                      rotulo={
                        <span className="flex items-center gap-3">
                          <strong>Alerta de nota parada</strong>
                          <label className="flex items-center gap-2 text-[0.84rem] text-ink2">
                            <Interruptor
                              checked={!valor.desligado}
                              onCheckedChange={(ligado) => mudar({ desligado: !ligado })}
                              disabled={!podeEditar}
                            />
                            {valor.desligado ? 'Desligado' : 'Ligado'}
                          </label>
                        </span>
                      }
                      padrao={`${padroes.alertaPrazoDias} dias`}
                    >
                      <CampoDias
                        id="alerta-prazo"
                        rotulo="Prazo do alerta de nota parada"
                        valor={valor.prazoDias ?? null}
                        aoMudar={(prazoDias) => mudar({ prazoDias })}
                        desabilitado={bloqueado}
                        invalido={Boolean(errors.alerta?.prazoDias)}
                      />
                    </LinhaPrazo>

                    <LinhaPrazo
                      rotulo={
                        <>
                          Prazo diferente por tipo{' '}
                          <span className="text-ink3">(falta, avaria, rejeição)</span>
                        </>
                      }
                      padrao="igual para todos"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={bloqueado}
                        onClick={() =>
                          mudar({
                            prazoPorTipo: valor.prazoPorTipo
                              ? null
                              : { falta: null, avaria: null, rejeicao: null },
                          })
                        }
                      >
                        {valor.prazoPorTipo ? 'Usar o mesmo prazo' : 'Definir por tipo'}
                      </Button>
                    </LinhaPrazo>
                    {valor.prazoPorTipo && (
                      <div className="flex flex-wrap gap-4 border-b border-line2 pb-4 pl-1">
                        {TIPOS_NOTA.map((tipo) => (
                          <div key={tipo} className="flex flex-col gap-1.5">
                            <span className="text-[0.84rem] font-semibold text-ink2">
                              {ROTULOS_TIPO_NOTA[tipo]}
                            </span>
                            <CampoDias
                              id={`prazo-${tipo}`}
                              rotulo={`Prazo para ${ROTULOS_TIPO_NOTA[tipo]}`}
                              valor={valor.prazoPorTipo?.[tipo] ?? null}
                              aoMudar={(dias) =>
                                mudar({
                                  prazoPorTipo: {
                                    falta: null,
                                    avaria: null,
                                    rejeicao: null,
                                    ...valor.prazoPorTipo,
                                    [tipo]: dias,
                                  },
                                })
                              }
                              desabilitado={bloqueado}
                            />
                          </div>
                        ))}
                        <p className="w-full text-[0.8rem] text-ink3">
                          Vazio usa o prazo geral deste fornecedor ({prazoGeral} dias).
                        </p>
                      </div>
                    )}

                    <LinhaPrazo
                      rotulo="Frequência do alerta"
                      padrao={ROTULOS_FREQUENCIA[padroes.alertaFrequencia]}
                    >
                      <Selecao
                        aria-label="Frequência do alerta"
                        className="w-42"
                        disabled={bloqueado}
                        value={valor.frequencia ?? ''}
                        onChange={(e) =>
                          mudar({
                            frequencia: (e.target.value || null) as typeof valor.frequencia,
                          })
                        }
                      >
                        <option value="">Usar padrão</option>
                        {FREQUENCIAS_ALERTA.map((fr) => (
                          <option key={fr} value={fr}>
                            {ROTULOS_FREQUENCIA[fr]}
                          </option>
                        ))}
                      </Selecao>
                    </LinhaPrazo>
                  </>
                );
              }}
            />
          </Cartao>
        </div>

        <div className="flex flex-col gap-5">
          <Cartao titulo="Cadastro">
            <Controller
              control={form.control}
              name="ativo"
              render={({ field }) => (
                <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                  <Interruptor
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={!podeEditar}
                  />
                  Fornecedor ativo
                </label>
              )}
            />
            <p className="mt-3 text-[0.84rem] text-ink3">
              {f.origem === 'nfd'
                ? `Criado automaticamente${f.criadoPorNfd ? ` pela NFD ${f.criadoPorNfd}` : ''}`
                : 'Cadastrado manualmente'}{' '}
              em {formatarData(f.criadoEm)}.
            </p>
          </Cartao>

          <Controller
            control={form.control}
            name="camposPersonalizados"
            render={({ field }) => (
              <EntradasCampos
                entidade="fornecedor"
                valores={field.value ?? {}}
                aoMudar={field.onChange}
                desabilitado={!podeEditar}
                comoCartao
              />
            )}
          />

          <Cartao titulo="Outras unidades">
            {outrasUnidades.length === 0 ? (
              <p className="text-[0.88rem] text-ink3">
                Nenhuma outra unidade cadastrada com a raiz {formatarCnpj(f.cnpj).slice(0, 10)}.
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {outrasUnidades.map((u) => (
                  <li key={u.id}>
                    <Link
                      to={`/fornecedores/${u.id}`}
                      className="block rounded-m border-(length:--border_w) border-line px-3 py-2.5 no-underline hover:bg-surface2"
                    >
                      <span className="block text-[0.88rem] font-semibold text-ink">
                        {u.cidade ? `Unidade ${u.cidade}` : u.razaoSocial}
                      </span>
                      <span className="block text-[0.76rem] text-ink3 tabular-nums">
                        {formatarCnpj(u.cnpj)}
                        {u.filial ? ` · ${u.filial.nome}` : ' · sem filial'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>
      </div>
    </form>
  );
}

function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <h2 className="t-h3 mb-4 text-title">{titulo}</h2>
      {children}
    </section>
  );
}

function LinhaPrazo({
  rotulo,
  padrao,
  children,
}: {
  rotulo: ReactNode;
  padrao: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line2 py-3.5 first:pt-0 last:border-0 last:pb-0">
      <div className="min-w-56 flex-1 text-[0.92rem] text-ink">{rotulo}</div>
      <p className="text-[0.84rem] text-ink3">
        Padrão geral: <strong className="font-semibold text-blue">{padrao}</strong>
      </p>
      {children}
    </div>
  );
}

/** Campo dos dados da nota: travado (com cadeado) quando vem do XML. */
function CampoNota({
  id,
  rotulo,
  valor,
  editavel,
  ...props
}: {
  id: string;
  rotulo: string;
  valor: string;
  editavel: boolean;
} & Partial<React.ComponentProps<'input'>>) {
  return (
    <Campo id={id} rotulo={rotulo}>
      {editavel ? (
        <Entrada id={id} {...props} />
      ) : (
        <div
          id={id}
          className="flex h-ctl min-w-0 items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface2 px-3 text-ink"
        >
          <Lock aria-label="Travado" className="size-3.5 shrink-0 text-ink3" />
          <span className="truncate">{valor}</span>
        </div>
      )}
    </Campo>
  );
}
