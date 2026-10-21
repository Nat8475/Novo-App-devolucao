import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronRight, Keyboard, ListPlus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA } from '@/shared/alertas';
import { linhasDoCarimbo, type CategoriaArquivo } from '@/shared/arquivos';
import { resolverConfiguracao } from '@/shared/configuracoes';
import { formatarNumeroNota, hojeIso, lerNumeroBr } from '@/shared/formatacao';
import {
  conferirChave,
  formatarChave,
  normalizarChave,
  partesDaChave,
} from '@/shared/nfe/chave-acesso';
import {
  lancamentoManualSchema,
  type DadosLancamentoManual,
  type FormLancamentoManual,
} from '@/shared/notas';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { EntradasCampos } from '@/client/features/campos-personalizados/campos-personalizados';
import { OpcoesEnvioEmail } from '@/client/features/emails/opcoes-envio';
import {
  agendadoPara,
  opcoesIniciais,
  problemaDoEnvio,
  type OpcoesEnvio,
} from '@/client/features/emails/regras-envio';
import { ErroApi } from '@/client/lib/api';
import { cn } from '@/client/lib/utils';
import { ComunicadoDaNota, FotosDaNota } from './arquivos-da-nota';
import { descartarArquivo, novosArquivos, prepararEEnviarArquivo } from './enviar-arquivos';
import type { ArquivoDaNota } from './leituras';
import { MotivoRejeicao } from './motivo-rejeicao';
import { ResultadoLancamento } from './resultado-lancamento';
import { SeletorFornecedor } from './seletor-fornecedor';
import {
  useConfigLancamento,
  useLancarManual,
  type FornecedorDaBusca,
  type ResultadoDoLancamento,
} from './usar-lancamento';
import { CarregandoConfigLancamento } from './carregando-config';

/**
 * Número digitado; vazio vira `vazio` (undefined deixa o schema usar o padrão). O valor inicial
 * do campo já pode vir como número (ex.: série tirada da chave).
 */
const numero =
  (vazio: null | undefined = undefined) =>
  (valor: unknown) =>
    typeof valor === 'number' ? valor : (lerNumeroBr(String(valor ?? '')) ?? vazio);

/** Lançamento manual (requisitos §7.1; rodada 3a, tela 5). */
export function PaginaLancamentoManual() {
  const [parametros] = useSearchParams();
  const [resultado, setResultado] = useState<{
    lancamento: ResultadoDoLancamento;
    envio: { agendadoPara: number | null } | null;
  } | null>(null);
  const [chaveInicial, setChaveInicial] = useState(() => parametros.get('chave') ?? '');

  if (resultado) {
    return (
      <ResultadoLancamento
        lancamento={resultado.lancamento}
        envio={resultado.envio}
        deFora={[]}
        textoNovo="Novo lançamento manual"
        aoNovo={() => {
          setChaveInicial('');
          setResultado(null);
        }}
      />
    );
  }
  return (
    <FormularioManual
      chaveInicial={chaveInicial}
      aoLancar={(lancamento, envio) => setResultado({ lancamento, envio })}
    />
  );
}

function FormularioManual({
  chaveInicial,
  aoLancar,
}: {
  chaveInicial: string;
  aoLancar: (
    resultado: ResultadoDoLancamento,
    envio: { agendadoPara: number | null } | null,
  ) => void;
}) {
  const { data: usuario } = useSessao();
  const { data: config } = useConfigLancamento();
  const configFotos = config?.fotos ?? resolverConfiguracao('fotos', undefined);
  const lancar = useLancarManual();
  const [envioEscolhido, setEnvio] = useState<OpcoesEnvio | null>(null);
  const envio = envioEscolhido ?? opcoesIniciais(config?.emailNfd.modoEnvio);
  const problemaEnvio = problemaDoEnvio(envio);
  const [erro, setErro] = useState<string | null>(null);
  const [fornecedor, setFornecedor] = useState<FornecedorDaBusca | null>(null);
  const [detalharItens, setDetalharItens] = useState(false);
  const [arquivos, setArquivos] = useState<ArquivoDaNota[]>([]);
  const arquivosRef = useRef(arquivos);
  useEffect(() => {
    arquivosRef.current = arquivos;
  }, [arquivos]);

  const partesIniciais = !conferirChave(chaveInicial) ? partesDaChave(chaveInicial) : null;
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<FormLancamentoManual, unknown, DadosLancamentoManual>({
    resolver: zodResolver(lancamentoManualSchema),
    defaultValues: {
      chave: chaveInicial ? formatarChave(chaveInicial) : '',
      numero: partesIniciais?.numero,
      serie: partesIniciais?.serie,
      emissao: hojeIso(),
      motivo: '',
      observacoes: '',
      itens: [],
      fotos: [],
      comunicados: [],
      camposPersonalizados: {},
    },
  });
  const itens = useFieldArray({ control, name: 'itens' });
  const tipo = useWatch({ control, name: 'tipo' });
  const numeroNota = useWatch({ control, name: 'numero' });

  // Ao sair, tira os arquivos enviados e não lançados.
  useEffect(() => () => arquivosRef.current.forEach(descartarArquivo), []);
  useEffect(() => {
    if (!isDirty && !arquivos.length) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [isDirty, arquivos.length]);

  const numeroValido = typeof numeroNota === 'number' && numeroNota > 0;
  const enviando = arquivos.some((a) => a.estado === 'preparando' || a.estado === 'enviando');
  const comErro = arquivos.some((a) => a.estado === 'erro');

  function mudarArquivo(idLocal: string, mudanca: Partial<ArquivoDaNota>) {
    setArquivos((atuais) => atuais.map((a) => (a.idLocal === idLocal ? { ...a, ...mudanca } : a)));
  }

  function adicionarArquivos(categoria: CategoriaArquivo, escolhidos: File[]) {
    if (!escolhidos.length) return;
    const novos = novosArquivos(escolhidos, categoria);
    setArquivos((atuais) => [...atuais, ...novos]);
    const { numero: n, tipo: t } = getValues();
    novos.forEach(
      (novo, i) =>
        void prepararEEnviarArquivo({
          arquivo: escolhidos[i],
          novo,
          linhasCarimbo: linhasDoCarimbo(configFotos.carimbo, {
            momento: new Date(escolhidos[i].lastModified || Date.now()),
            nota: `${t === 'rejeicao' ? 'NF' : 'NFD'} ${formatarNumeroNota(Number(n))}`,
            usuario: usuario?.nome || usuario?.email || '',
            fornecedor: fornecedor?.razaoSocial ?? '',
            filial: fornecedor?.filial ?? null,
          }),
          tamanhoKb: configFotos.tamanhoKb,
          aoMudar: (mudanca) => mudarArquivo(novo.idLocal, mudanca),
          continua: () => arquivosRef.current.some((a) => a.idLocal === novo.idLocal),
        }),
    );
  }

  function removerArquivo(idLocal: string) {
    descartarArquivo(arquivosRef.current.find((a) => a.idLocal === idLocal));
    setArquivos((atuais) => atuais.filter((a) => a.idLocal !== idLocal));
  }

  /** Com a chave completa, número e série vêm dela. */
  function aoSairDaChave(texto: string) {
    const chave = normalizarChave(texto);
    if (chave.length !== 44 || conferirChave(chave)) return;
    const partes = partesDaChave(chave);
    setValue('numero', partes.numero, { shouldValidate: true });
    setValue('serie', partes.serie, { shouldValidate: true });
  }

  async function enviar(dados: DadosLancamentoManual) {
    setErro(null);
    const ids = (categoria: CategoriaArquivo) =>
      arquivos.filter((a) => a.categoria === categoria && a.id).map((a) => a.id!);
    try {
      const resultado = await lancar.mutateAsync({
        ...dados,
        fotos: ids('foto'),
        comunicados: ids('comunicado'),
      });
      arquivos.forEach((a) => a.previa && URL.revokeObjectURL(a.previa));
      arquivosRef.current = [];
      aoLancar(resultado, envio.enviar ? { agendadoPara: agendadoPara(envio) } : null);
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : 'Não foi possível lançar. Tente de novo.');
    }
  }

  const erroCampo = (caminho: string) =>
    caminho
      .split('.')
      .reduce<unknown>(
        (no, parte) => (no as Record<string, unknown> | undefined)?.[parte],
        errors,
      ) as { message?: string } | undefined;

  return (
    <section>
      <nav aria-label="Caminho" className="mb-1.5 flex items-center gap-1.5 text-[0.84rem]">
        <Link to="/lancamento" className="text-ink2 hover:underline">
          Lançamento
        </Link>
        <ChevronRight aria-hidden className="size-3.5 text-ink3" />
        <span className="text-ink3">Lançamento manual</span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Lançamento manual</h1>
          <p className="mt-1.5 text-[0.9rem] text-ink2">
            Use quando não for possível ler a nota. Ela ficará marcada como{' '}
            <b className="text-ink">lançada manualmente</b>.
          </p>
        </div>
        <Etiqueta tom="aviso">
          <Keyboard aria-hidden className="size-3.5" />
          Manual
        </Etiqueta>
      </div>

      <form
        noValidate
        onSubmit={(e) => void handleSubmit(enviar)(e)}
        className="mt-5 grid items-start gap-5.5 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="flex min-w-0 flex-col gap-3.5">
          <Secao titulo="Nota">
            <div className="grid gap-3.5 md:grid-cols-[2.2fr_1fr_0.8fr_1.2fr]">
              <Campo
                id="chave"
                rotulo="Chave de acesso (opcional)"
                erro={errors.chave?.message}
                dica="Com a chave, o sistema poderá completar os dados com o XML depois."
              >
                <Entrada
                  id="chave"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.chave)}
                  className="tabular-nums"
                  {...register('chave', { onBlur: (e) => aoSairDaChave(e.target.value) })}
                />
              </Campo>
              <Campo
                id="numero"
                rotulo={tipo === 'rejeicao' ? 'Nº da NF' : 'Nº da NFD'}
                erro={errors.numero?.message}
              >
                <Entrada
                  id="numero"
                  inputMode="numeric"
                  aria-invalid={Boolean(errors.numero)}
                  className="tabular-nums"
                  {...register('numero', { setValueAs: numero() })}
                />
              </Campo>
              <Campo id="serie" rotulo="Série" erro={errors.serie?.message}>
                <Entrada
                  id="serie"
                  inputMode="numeric"
                  aria-invalid={Boolean(errors.serie)}
                  {...register('serie', { setValueAs: numero() })}
                />
              </Campo>
              <Campo id="emissao" rotulo="Emissão" erro={errors.emissao?.message}>
                <Entrada
                  id="emissao"
                  type="date"
                  max={hojeIso()}
                  aria-invalid={Boolean(errors.emissao)}
                  {...register('emissao')}
                />
              </Campo>
            </div>
            <fieldset className="mt-3.5">
              <legend className="mb-1.5 text-[0.84rem] font-semibold text-ink2">Tipo</legend>
              <div className="flex gap-2">
                {TIPOS_NOTA.map((t) => (
                  <label
                    key={t}
                    className={cn(
                      'flex h-ctl flex-1 items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface px-3 text-[0.875rem]',
                      tipo === t && 'border-primary shadow-[inset_0_0_0_1px_var(--primary)]',
                      errors.tipo && 'border-err',
                    )}
                  >
                    <input type="radio" value={t} {...register('tipo')} />
                    {ROTULOS_TIPO_NOTA[t]}
                  </label>
                ))}
              </div>
              {errors.tipo && (
                <p role="alert" className="mt-1.5 text-[0.8rem] font-medium text-err">
                  {errors.tipo.message}
                </p>
              )}
            </fieldset>
          </Secao>

          <Secao titulo="Fornecedor e origem">
            <div
              className={cn(
                'grid gap-3.5',
                tipo !== 'rejeicao' && 'md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]',
              )}
            >
              <Campo id="fornecedor" rotulo="Fornecedor" erro={errors.fornecedorId?.message}>
                <Controller
                  control={control}
                  name="fornecedorId"
                  render={({ field }) => (
                    <SeletorFornecedor
                      id="fornecedor"
                      valor={fornecedor}
                      invalido={Boolean(errors.fornecedorId)}
                      aoEscolher={(f) => {
                        setFornecedor(f);
                        field.onChange(f?.id);
                      }}
                    />
                  )}
                />
              </Campo>
              {tipo !== 'rejeicao' && (
                <Campo id="nf-origem" rotulo="NF de origem" erro={errors.nfOrigem?.message}>
                  <Entrada
                    id="nf-origem"
                    inputMode="numeric"
                    aria-invalid={Boolean(errors.nfOrigem)}
                    {...register('nfOrigem', { setValueAs: numero(null) })}
                  />
                </Campo>
              )}
            </div>
          </Secao>

          <Secao titulo="Totais">
            <div className="grid gap-3.5 md:grid-cols-3">
              <Campo id="volumes" rotulo="Volumes" erro={errors.volumes?.message}>
                <Entrada
                  id="volumes"
                  inputMode="numeric"
                  aria-invalid={Boolean(errors.volumes)}
                  {...register('volumes', { setValueAs: numero() })}
                />
              </Campo>
              <Campo id="peso" rotulo="Peso bruto (kg)" erro={errors.pesoBruto?.message}>
                <Entrada
                  id="peso"
                  inputMode="decimal"
                  aria-invalid={Boolean(errors.pesoBruto)}
                  {...register('pesoBruto', { setValueAs: numero() })}
                />
              </Campo>
              <Campo id="valor" rotulo="Valor total (R$)" erro={errors.valorTotal?.message}>
                <Entrada
                  id="valor"
                  inputMode="decimal"
                  aria-invalid={Boolean(errors.valorTotal)}
                  {...register('valorTotal', { setValueAs: numero() })}
                />
              </Campo>
            </div>

            {detalharItens || itens.fields.length ? (
              <div className="mt-4">
                <p className="t-label mb-2">Itens da nota</p>
                <ul className="flex flex-col gap-2">
                  {itens.fields.map((item, i) => (
                    <li
                      key={item.id}
                      className="grid grid-cols-[minmax(0,1fr)_110px_140px_auto] items-start gap-2"
                    >
                      <Entrada
                        aria-label={`Descrição do item ${i + 1}`}
                        placeholder="Descrição"
                        aria-invalid={Boolean(erroCampo(`itens.${i}.descricao`))}
                        {...register(`itens.${i}.descricao`)}
                      />
                      <Entrada
                        aria-label={`Quantidade do item ${i + 1}`}
                        placeholder="Qtd."
                        inputMode="decimal"
                        aria-invalid={Boolean(erroCampo(`itens.${i}.quantidade`))}
                        {...register(`itens.${i}.quantidade`, { setValueAs: numero() })}
                      />
                      <Entrada
                        aria-label={`Valor do item ${i + 1}`}
                        placeholder="Valor (R$)"
                        inputMode="decimal"
                        aria-invalid={Boolean(erroCampo(`itens.${i}.valor`))}
                        {...register(`itens.${i}.valor`, { setValueAs: numero() })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Tirar o item ${i + 1}`}
                        onClick={() => itens.remove(i)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
                {errors.itens && (
                  <p role="alert" className="mt-1.5 text-[0.8rem] font-medium text-err">
                    Confira os itens: descrição, quantidade e valor.
                  </p>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-2.5"
                  onClick={() =>
                    itens.append({ descricao: '', quantidade: 1, valor: 0 }, { shouldFocus: true })
                  }
                >
                  <Plus aria-hidden />
                  Adicionar item
                </Button>
              </div>
            ) : (
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-[0.875rem] text-ink2">
                  Itens da nota são <b className="text-ink">opcionais</b>.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDetalharItens(true);
                    itens.append({ descricao: '', quantidade: 1, valor: 0 }, { shouldFocus: true });
                  }}
                >
                  <ListPlus aria-hidden />
                  Detalhar itens
                </Button>
              </div>
            )}
          </Secao>
        </div>

        <aside
          aria-label="Evidências"
          className="flex flex-col gap-3.5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5 lg:sticky lg:top-4"
        >
          <h2 className="t-h3 text-title">Evidências</h2>
          <FotosDaNota
            arquivos={arquivos}
            aoAdicionar={(escolhidos) => adicionarArquivos('foto', escolhidos)}
            aoRemover={removerArquivo}
            bloqueio={
              numeroValido ? undefined : 'Informe o nº da nota antes das fotos: ele vai no carimbo.'
            }
          />
          <ComunicadoDaNota
            id="comunicado"
            arquivos={arquivos}
            aoAdicionar={(escolhidos) => adicionarArquivos('comunicado', escolhidos)}
            aoRemover={removerArquivo}
          />
          {tipo === 'rejeicao' ? (
            <Controller
              control={control}
              name="motivo"
              render={({ field }) => (
                <MotivoRejeicao id="motivo" valor={field.value ?? ''} aoMudar={field.onChange} />
              )}
            />
          ) : (
            <Campo id="motivo" rotulo="Motivo" erro={errors.motivo?.message}>
              <Entrada id="motivo" maxLength={300} {...register('motivo')} />
            </Campo>
          )}
          <Campo id="pallets" rotulo="Pallets" erro={errors.pallets?.message}>
            <Entrada
              id="pallets"
              inputMode="numeric"
              aria-invalid={Boolean(errors.pallets)}
              {...register('pallets', { setValueAs: numero(null) })}
            />
          </Campo>
          <Campo id="observacoes" rotulo="Observações" erro={errors.observacoes?.message}>
            <textarea
              id="observacoes"
              rows={3}
              maxLength={1000}
              className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus"
              {...register('observacoes')}
            />
          </Campo>
          <Controller
            control={control}
            name="camposPersonalizados"
            render={({ field }) => (
              <EntradasCampos
                entidade="nota"
                valores={field.value ?? {}}
                aoMudar={field.onChange}
              />
            )}
          />

          <CarregandoConfigLancamento />
          <OpcoesEnvioEmail
            config={config}
            valor={envio}
            aoMudar={setEnvio}
            temFalta={tipo === 'falta'}
          />

          <Button
            type="submit"
            className="h-12 w-full text-[1rem]"
            disabled={lancar.isPending || enviando || comErro || Boolean(problemaEnvio) || !config}
          >
            {lancar.isPending
              ? 'Lançando…'
              : envio.enviar
                ? `Lançar nota e ${envio.agendar ? 'agendar' : 'enviar'} e-mail`
                : 'Lançar nota'}
          </Button>
          {(enviando || comErro || problemaEnvio) && (
            <p className="text-[0.8rem] text-ink3">
              {enviando
                ? 'Aguarde o envio das fotos e arquivos.'
                : comErro
                  ? 'Tire o arquivo que não foi enviado para lançar.'
                  : problemaEnvio}
            </p>
          )}
          {erro && (
            <p role="alert" className="text-[0.84rem] font-medium text-err">
              {erro}
            </p>
          )}
        </aside>
      </form>
    </section>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section
      aria-label={titulo}
      className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-4"
    >
      <h2 className="t-h3 mb-3 text-title">{titulo}</h2>
      {children}
    </section>
  );
}
