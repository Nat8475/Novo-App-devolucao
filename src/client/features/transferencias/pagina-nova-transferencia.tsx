import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Check, Plus, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { EntradasCampos } from '@/client/features/campos-personalizados/campos-personalizados';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import { formatarMoeda, formatarNumeroNota, lerNumeroBr } from '@/shared/formatacao';
import {
  diaCompleto,
  formatarFrota,
  MAXIMO_VEICULOS_FROTA,
  novaTransferenciaSchema,
  tipoFreteExigeValor,
  type DadosNovaTransferencia,
  type FormNovaTransferencia,
} from '@/shared/transferencias';
import { CarregandoFormulario } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Placa } from '@/client/components/placa';
import { TipoDaNota } from '@/client/components/situacao';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { EtapaEmailTransferencia } from '@/client/features/emails/email-da-transferencia';
import { cn } from '@/client/lib/utils';
import {
  useCriarTransferencia,
  usePrepararTransferencia,
  type PreparoTransferencia,
} from './usar-transferencias';

type Etapa = 1 | 2 | 3;

const ETAPAS: { numero: Etapa; titulo: string }[] = [
  { numero: 1, titulo: 'Notas' },
  { numero: 2, titulo: 'Dados da saída' },
  { numero: 3, titulo: 'Revisar, anexos e e-mail' },
];

function idsDaUrl(texto: string | null) {
  return (texto ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
}

const classeCartao = 'rounded-l border-(length:--border_w) border-line bg-surface p-4.5';

/**
 * Nova transferência em etapas (requisitos §9.1; rodada 4, telas 2 e 3): notas pendentes de um
 * fornecedor, dados da saída e revisão. Aceita `?notas=1,2` (vindo da lista ou do detalhe da
 * nota). Depois de criar, a etapa "Anexos e e-mail" envia o e-mail da transferência.
 */
export function PaginaNovaTransferencia() {
  const navigate = useNavigate();
  const [parametros] = useSearchParams();
  const [notasPedidas] = useState(() => idsDaUrl(parametros.get('notas')));
  const [fornecedorId, setFornecedorId] = useState<number | undefined>();
  const preparo = usePrepararTransferencia({ notas: notasPedidas, fornecedorId });
  const [etapa, setEtapa] = useState<Etapa>(1);
  const [escolha, setMarcadas] = useState<Set<number> | null>(null);
  /** Transferência já criada: falta o e-mail (etapa "Anexos e e-mail"). */
  const [criada, setCriada] = useState<number | null>(null);
  const dados = preparo.data;

  // Até a pessoa mexer, valem as notas pedidas pela URL (ou todas as pendentes do fornecedor).
  const marcadas =
    escolha ??
    (dados?.fornecedor
      ? new Set(dados.selecionadas.length ? dados.selecionadas : dados.pendentes.map((n) => n.id))
      : null);

  if (preparo.isPending) return <CarregandoFormulario rotulo="Preparando a transferência…" />;
  if (preparo.error || !dados) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {preparo.error?.message}
      </p>
    );
  }

  const escolhidas = dados.pendentes.filter((n) => marcadas?.has(n.id));

  return (
    <section>
      <nav aria-label="Caminho" className="text-[0.84rem] text-ink2">
        <Link to="/transferencias" className="hover:underline">
          Transferências
        </Link>{' '}
        › Nova
      </nav>
      <h1 className="t-display mt-1 text-title">Nova transferência</h1>
      {dados.fornecedor && (
        <p className="mt-1 text-[0.92rem] text-ink2">
          {dados.fornecedor.razaoSocial} · {formatarCnpj(dados.fornecedor.cnpj)}
        </p>
      )}

      <ol className="mt-4 grid grid-cols-3 overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface">
        {ETAPAS.map((e) => (
          <li
            key={e.numero}
            aria-current={e.numero === etapa ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2.5 px-3 py-3 text-[0.88rem]',
              e.numero === etapa
                ? 'font-semibold text-ink shadow-[inset_0_-3px_0_var(--red)]'
                : 'text-ink2',
            )}
          >
            <span
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full text-[0.78rem]',
                e.numero < etapa
                  ? 'bg-ok-bg text-ok'
                  : e.numero === etapa
                    ? 'bg-primary text-onprimary'
                    : 'bg-surface2 text-ink3',
              )}
            >
              {e.numero < etapa ? <Check aria-hidden className="size-3.5" /> : e.numero}
            </span>
            <span className="hidden sm:inline">{e.titulo}</span>
          </li>
        ))}
      </ol>

      {etapa === 1 && (
        <EtapaNotas
          dados={dados}
          marcadas={marcadas ?? new Set()}
          aoMarcar={setMarcadas}
          aoTrocarFornecedor={(id) => {
            setMarcadas(null);
            setFornecedorId(id);
          }}
          aoCancelar={() => navigate('/transferencias')}
          aoAvancar={() => setEtapa(2)}
        />
      )}
      {criada !== null && (
        <div className="mt-4">
          <EtapaEmailTransferencia
            transferenciaId={criada}
            aoConcluir={(aviso) =>
              navigate(`/transferencias/${criada}`, { state: aviso ? { avisoEmail: aviso } : null })
            }
          />
        </div>
      )}
      {criada === null && etapa >= 2 && dados.fornecedor && (
        <EtapaDados
          dados={dados}
          notas={escolhidas.map((n) => n.id)}
          revisando={etapa === 3}
          aoVoltar={() => setEtapa(etapa === 3 ? 2 : 1)}
          aoAvancar={() => setEtapa(3)}
          aoCriar={setCriada}
          resumo={
            <ResumoNotas
              notas={escolhidas}
              aoTirar={(id) => {
                const novo = new Set(marcadas);
                novo.delete(id);
                setMarcadas(novo);
                if (novo.size === 0) setEtapa(1);
              }}
              aoAdicionar={() => setEtapa(1)}
            />
          }
        />
      )}
    </section>
  );
}

function EtapaNotas({
  dados,
  marcadas,
  aoMarcar,
  aoTrocarFornecedor,
  aoCancelar,
  aoAvancar,
}: {
  dados: PreparoTransferencia;
  marcadas: Set<number>;
  aoMarcar: (s: Set<number>) => void;
  aoTrocarFornecedor: (id: number | undefined) => void;
  aoCancelar: () => void;
  aoAvancar: () => void;
}) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      <div className={classeCartao}>
        <Campo
          id="fornecedor"
          rotulo="Fornecedor"
          dica="Só aparecem fornecedores com notas pendentes."
        >
          <Selecao
            id="fornecedor"
            value={dados.fornecedor?.id ?? ''}
            onChange={(e) => aoTrocarFornecedor(Number(e.target.value) || undefined)}
          >
            <option value="">Escolha o fornecedor</option>
            {dados.fornecedores.map((f) => (
              <option key={f.id} value={f.id}>
                {f.razaoSocial} · {f.pendentes} {f.pendentes === 1 ? 'pendente' : 'pendentes'}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>

      {dados.fornecedor &&
        (dados.pendentes.length === 0 ? (
          <EstadoVazio titulo="Nenhuma nota pendente" tamanho="bloco">
            Este fornecedor não tem notas pendentes para transferir.
          </EstadoVazio>
        ) : (
          <div className={classeCartao}>
            <h2 className="t-h3 text-title">Notas pendentes</h2>
            <ul className="mt-3 flex flex-col">
              {dados.pendentes.map((n) => (
                <li key={n.id} className="border-b border-line2 last:border-0">
                  <label className="flex cursor-pointer items-center gap-3 py-2.5">
                    <input
                      type="checkbox"
                      className="size-4.5"
                      checked={marcadas.has(n.id)}
                      onChange={() => {
                        const novo = new Set(marcadas);
                        if (novo.has(n.id)) novo.delete(n.id);
                        else novo.add(n.id);
                        aoMarcar(novo);
                      }}
                    />
                    <Placa>{formatarNumeroNota(n.numero)}</Placa>
                    <TipoDaNota tipo={n.tipo} />
                    <span className="text-[0.84rem] text-ink2">
                      {n.volumes} vol.{n.pallets ? ` · ${n.pallets} plt` : ''}
                    </span>
                    <span className="ml-auto text-[0.9rem] font-semibold text-ink tabular-nums">
                      {formatarMoeda(n.valorCentavos)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={aoCancelar}>
          Cancelar
        </Button>
        <Button disabled={marcadas.size === 0} onClick={aoAvancar}>
          Próximo: dados da saída
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function ResumoNotas({
  notas,
  aoTirar,
  aoAdicionar,
}: {
  notas: PreparoTransferencia['pendentes'];
  aoTirar: (id: number) => void;
  aoAdicionar: () => void;
}) {
  const volumes = notas.reduce((s, n) => s + n.volumes, 0);
  const pallets = notas.reduce((s, n) => s + (n.pallets ?? 0), 0);
  const valor = notas.reduce((s, n) => s + n.valorCentavos, 0);
  return (
    <aside className={classeCartao}>
      <div className="flex items-center justify-between">
        <h2 className="t-h3 text-title">
          {notas.length} {notas.length === 1 ? 'nota' : 'notas'}
        </h2>
        <button
          type="button"
          onClick={aoAdicionar}
          className="text-[0.88rem] font-semibold text-primary underline"
        >
          Adicionar
        </button>
      </div>
      <ul className="mt-2">
        {notas.map((n) => (
          <li key={n.id} className="flex items-center gap-2.5 border-b border-line2 py-2.5">
            <Placa>{formatarNumeroNota(n.numero)}</Placa>
            <TipoDaNota tipo={n.tipo} />
            <span className="ml-auto text-[0.88rem] font-semibold text-ink tabular-nums">
              {formatarMoeda(n.valorCentavos)}
            </span>
            <button
              type="button"
              aria-label={`Tirar a NFD ${formatarNumeroNota(n.numero)}`}
              onClick={() => aoTirar(n.id)}
              className="grid size-7 place-items-center rounded-m text-ink3 hover:bg-surface2"
            >
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 flex justify-between text-[0.88rem] text-ink2">
        <span>
          {volumes} vol. · {pallets} pallets
        </span>
        <strong className="text-ink tabular-nums">{formatarMoeda(valor)}</strong>
      </p>
      <p className="mt-2 text-[0.8rem] text-ink3">Só notas pendentes do mesmo fornecedor.</p>
    </aside>
  );
}

function EtapaDados({
  dados,
  notas,
  revisando,
  resumo,
  aoVoltar,
  aoAvancar,
  aoCriar,
}: {
  dados: PreparoTransferencia;
  notas: number[];
  revisando: boolean;
  resumo: ReactNode;
  aoVoltar: () => void;
  aoAvancar: () => void;
  aoCriar: (id: number) => void;
}) {
  const criar = useCriarTransferencia();
  const palletsDasNotas = dados.pendentes
    .filter((n) => notas.includes(n.id))
    .reduce((s, n) => s + (n.pallets ?? 0), 0);
  const form = useForm<FormNovaTransferencia, unknown, DadosNovaTransferencia>({
    resolver: zodResolver(novaTransferenciaSchema),
    defaultValues: {
      notas,
      tipoFrete: dados.tiposFrete[0]?.nome ?? '',
      freteCentavos: null,
      agendadaPara: dados.hoje,
      transportadora: 'Transben',
      pedido: '',
      motorista: '',
      frota: [''],
      pallets: palletsDasNotas || null,
      filialId: dados.fornecedor?.filialId ?? null,
      observacoes: '',
    },
  });
  const { register, setValue, watch, formState } = form;
  const erros = formState.errors;
  useEffect(() => setValue('notas', notas), [notas, setValue]);

  const tipoFrete = watch('tipoFrete');
  const frota = watch('frota') ?? [''];
  const filialId = watch('filialId');
  const exigeValor = tipoFreteExigeValor(dados.tiposFrete, tipoFrete) === true;
  const [valorTexto, setValorTexto] = useState('');
  const [erroValor, setErroValor] = useState('');

  function conferirValor(): boolean {
    const numero = lerNumeroBr(valorTexto);
    if (numero !== undefined && (Number.isNaN(numero) || numero < 0)) {
      setErroValor('Digite o valor em reais, ex.: 1.240,00.');
      return false;
    }
    if (numero === undefined && exigeValor) {
      setErroValor(`Informe o valor do frete (o tipo "${tipoFrete}" exige).`);
      return false;
    }
    setErroValor('');
    setValue('freteCentavos', numero === undefined ? null : Math.round(numero * 100));
    return true;
  }

  const avancar = form.handleSubmit(() => {
    if (conferirValor()) aoAvancar();
  });
  const enviar = form.handleSubmit(async (valores) => {
    if (!conferirValor()) return;
    const { id } = await criar.mutateAsync({
      ...valores,
      freteCentavos: form.getValues('freteCentavos') ?? null,
    });
    aoCriar(id);
  });
  const filial = dados.filiais.find((f) => f.id === filialId);
  const v = form.getValues();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (revisando) void enviar();
        else void avancar();
      }}
      className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="flex flex-col gap-4">
        {revisando ? (
          <div className={classeCartao}>
            <h2 className="t-h3 text-title">Revisar</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[0.9rem] sm:grid-cols-3">
              {(
                [
                  ['Agendamento', diaCompleto(v.agendadaPara)],
                  [
                    'Frete',
                    `${v.tipoFrete}${
                      v.freteCentavos != null ? ` · ${formatarMoeda(v.freteCentavos)}` : ''
                    }`,
                  ],
                  ['Transportadora', v.transportadora || '—'],
                  ['Nº do pedido', v.pedido || '—'],
                  ['Motorista', v.motorista || '—'],
                  ['Frota', formatarFrota((v.frota ?? []).filter(Boolean)) || '—'],
                  ['Pallets', v.pallets ?? '—'],
                  ['Filial', filial ? `${filial.codigo} · ${filial.cidade}` : 'Nenhuma'],
                  ['Observações', v.observacoes || '—'],
                ] as const
              ).map(([rotulo, valor]) => (
                <div key={rotulo}>
                  <dt className="text-[0.8rem] text-ink3">{rotulo}</dt>
                  <dd className="font-semibold text-ink">{valor}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[0.84rem] text-ink3">
              Ao criar, as notas passam para Em Transferência. Em seguida você configura os anexos e
              o e-mail da transferência.
            </p>
          </div>
        ) : (
          <>
            <section className={classeCartao}>
              <h2 className="t-h3 mb-3 text-title">Frete e agendamento</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <Campo id="tipo-frete" rotulo="Tipo de frete" erro={erros.tipoFrete?.message}>
                  <Selecao id="tipo-frete" {...register('tipoFrete')}>
                    {dados.tiposFrete.map((t) => (
                      <option key={t.nome} value={t.nome}>
                        {t.nome}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
                <Campo
                  id="valor-frete"
                  rotulo={exigeValor ? 'Valor do frete' : 'Valor do frete (opcional)'}
                  dica="Calculado pelo setor de fretes"
                  erro={erroValor || erros.freteCentavos?.message}
                >
                  <Entrada
                    id="valor-frete"
                    inputMode="decimal"
                    placeholder="R$ 0,00"
                    value={valorTexto}
                    onChange={(e) => setValorTexto(e.target.value)}
                    onBlur={conferirValor}
                    aria-invalid={Boolean(erroValor)}
                  />
                </Campo>
                <Campo id="agendamento" rotulo="Agendamento" erro={erros.agendadaPara?.message}>
                  <Entrada
                    id="agendamento"
                    type="date"
                    min={dados.hoje}
                    {...register('agendadaPara')}
                  />
                </Campo>
                <Campo id="transportadora" rotulo="Transportadora">
                  <Entrada id="transportadora" {...register('transportadora')} />
                </Campo>
                <Campo id="pedido" rotulo="Nº do pedido">
                  <Entrada id="pedido" placeholder="Opcional" {...register('pedido')} />
                </Campo>
              </div>
            </section>

            <section className={classeCartao}>
              <h2 className="t-h3 mb-3 text-title">Veículo</h2>
              <div className="grid gap-4 sm:grid-cols-[1fr_2fr_7rem]">
                <Campo id="motorista" rotulo="Motorista">
                  <Entrada id="motorista" {...register('motorista')} />
                </Campo>
                <Campo
                  id="frota-0"
                  rotulo="Frota · cavalo e reboques"
                  dica={`Até 3 reboques. Aparece como ${formatarFrota(frota.filter(Boolean)) || '2856/1365'}.`}
                  erro={erros.frota?.message ?? erros.frota?.root?.message}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {frota.map((numero, i) => (
                      <span key={i} className="flex items-center gap-1.5">
                        {i > 0 && <span className="text-ink3">/</span>}
                        <Entrada
                          id={`frota-${i}`}
                          aria-label={i === 0 ? 'Cavalo' : `Reboque ${i}`}
                          placeholder={i === 0 ? 'cavalo' : 'reboque'}
                          inputMode="numeric"
                          className="w-24"
                          value={numero}
                          onChange={(e) => {
                            const nova = [...frota];
                            nova[i] = e.target.value.replace(/\D/g, '');
                            setValue('frota', nova);
                          }}
                        />
                      </span>
                    ))}
                    {frota.length < MAXIMO_VEICULOS_FROTA && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setValue('frota', [...frota, ''])}
                      >
                        <Plus aria-hidden />
                        Reboque
                      </Button>
                    )}
                  </div>
                </Campo>
                <Campo
                  id="pallets"
                  rotulo="Pallets"
                  dica={`Soma das notas: ${palletsDasNotas}`}
                  erro={erros.pallets?.message}
                >
                  <Entrada
                    id="pallets"
                    type="number"
                    min={0}
                    {...register('pallets', {
                      setValueAs: (valor) => (valor === '' || valor == null ? null : Number(valor)),
                    })}
                  />
                </Campo>
              </div>
            </section>

            <section className={classeCartao}>
              <h2 className="t-h3 mb-3 text-title">Filial que entrega</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo
                  id="filial"
                  rotulo="Filial"
                  dica={'Pode trocar, ou escolher "Nenhuma" quando a Matriz entrega direto.'}
                >
                  <Selecao
                    id="filial"
                    value={filialId ?? ''}
                    onChange={(e) =>
                      setValue('filialId', e.target.value ? Number(e.target.value) : null)
                    }
                  >
                    <option value="">Nenhuma</option>
                    {dados.filiais.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.codigo} – {f.cidade}
                        {f.id === dados.fornecedor?.filialId ? ' (do fornecedor)' : ''}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
                <Campo id="observacoes" rotulo="Observações">
                  <Entrada
                    id="observacoes"
                    placeholder="Aparecem no documento de carga"
                    {...register('observacoes')}
                  />
                </Campo>
                <div className="sm:col-span-2">
                  <EntradasCampos
                    entidade="transferencia"
                    valores={watch('camposPersonalizados') ?? {}}
                    aoMudar={(v) => setValue('camposPersonalizados', v, { shouldDirty: true })}
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {(criar.error || erros.notas) && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {criar.error?.message ?? erros.notas?.message}
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="secondary" onClick={aoVoltar}>
            <ArrowLeft aria-hidden />
            Voltar
          </Button>
          {revisando ? (
            <Button type="submit" disabled={criar.isPending}>
              <Check aria-hidden />
              Criar transferência
            </Button>
          ) : (
            <Button type="submit">
              Próximo: revisar
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {resumo}
    </form>
  );
}
