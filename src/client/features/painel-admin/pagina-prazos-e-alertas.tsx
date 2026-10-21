import { useQuery } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ALERTAS_COM_FORNECEDOR,
  ALERTAS_CONFIGURAVEIS,
  NOMES_DIAS_SEMANA,
  ROTULOS_SITUACAO_ALERTA,
  TIPOS_ALERTA,
  resumoAgenda,
  type AgendaAlerta,
  type AlertaConfiguravel,
  type TipoAlerta,
} from '@/shared/alertas-config';
import { TIPOS_RELATORIO, type TipoRelatorio } from '@/shared/relatorios';
import { coberturaDoAgendado, FREQUENCIA_FIXA } from '@/shared/relatorios-config';
import {
  FREQUENCIAS_ALERTA,
  ROTULOS_FREQUENCIA,
  ROTULOS_TIPO_NOTA,
  TIPOS_NOTA,
} from '@/shared/alertas';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { formatarMomento } from '@/shared/formatacao';
import { CarregandoFormulario } from '@/client/components/carregando';
import {
  CamposFiltroRelatorio,
  type FiltroRelatorio,
} from '@/client/features/relatorios/filtro-relatorio';
import { DestinatariosAlerta } from '@/client/components/destinatarios-alerta';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { api, lerResposta } from '@/client/lib/api';
import { cn } from '@/client/lib/utils';
import { QuemRecebeAvisos } from './secao-avisos-sininho';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type ConfigAlertas = Configuracao<'alertas'>;
type ConfigNotaParada = Configuracao<'alertaNotaParada'>;
type ConfigRelatorios = Configuracao<'relatorios'>;

const tipoDoRelatorio = (t: TipoAlerta) =>
  t.startsWith('relatorio-') ? (t.slice('relatorio-'.length) as TipoRelatorio) : null;

function useAlertas() {
  return useQuery({
    queryKey: ['alertas'],
    queryFn: async () => lerResposta(await api.alertas.$get()),
  });
}

type DadosAlertas = NonNullable<ReturnType<typeof useAlertas>['data']>;

const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * Prazos e alertas (requisitos §11.1 e §11.2; rodada 5, tela 3): cada tipo de alerta com
 * destinatários, frequência, horário e modelo; o último envio de cada um; regras por fornecedor.
 */
export function PaginaPrazosEAlertas() {
  const { data: alertas, error } = useConfiguracao('alertas');
  const { data: notaParada } = useConfiguracao('alertaNotaParada');
  const { data: relatorios } = useConfiguracao('relatorios');
  const { data: dados } = useAlertas();
  const salvarAlertas = useSalvarConfiguracao('alertas');
  const salvarNotaParada = useSalvarConfiguracao('alertaNotaParada');
  const salvarRelatorios = useSalvarConfiguracao('relatorios');
  const [rascunho, setRascunho] = useState<ConfigAlertas | null>(null);
  const [rascunhoNp, setRascunhoNp] = useState<ConfigNotaParada | null>(null);
  const [rascunhoRel, setRascunhoRel] = useState<ConfigRelatorios | null>(null);
  const [tipo, setTipo] = useState<TipoAlerta>('nota-parada');

  if (error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!alertas || !notaParada || !relatorios || !dados) {
    return <CarregandoFormulario rotulo="Carregando os alertas…" campos={6} />;
  }

  const v = rascunho ?? alertas;
  const np = rascunhoNp ?? notaParada;
  const rel = rascunhoRel ?? relatorios;
  const validado = configuracoesSchema.alertas.safeParse(v);
  const validadoNp = configuracoesSchema.alertaNotaParada.safeParse(np);
  const validadoRel = configuracoesSchema.relatorios.safeParse(rel);
  const valido = validado.success && validadoNp.success && validadoRel.success;
  const mudou = rascunho != null || rascunhoNp != null || rascunhoRel != null;
  const salvando =
    salvarAlertas.isPending || salvarNotaParada.isPending || salvarRelatorios.isPending;
  const erroSalvar = salvarAlertas.error ?? salvarNotaParada.error ?? salvarRelatorios.error;
  const agenda = (t: TipoAlerta): AgendaAlerta => {
    const r = tipoDoRelatorio(t);
    return r ? rel.agendamentos[r] : v[t as AlertaConfiguravel];
  };
  // O filtro (fornecedor, empresa, filial) só chega dos relatórios agendados.
  const mudarTipo = (t: TipoAlerta, parte: Partial<AgendaAlerta & FiltroRelatorio>) => {
    const r = tipoDoRelatorio(t);
    if (r) {
      setRascunhoRel({
        ...rel,
        agendamentos: { ...rel.agendamentos, [r]: { ...rel.agendamentos[r], ...parte } },
      });
    } else {
      const a = t as AlertaConfiguravel;
      setRascunho({ ...v, [a]: { ...v[a], ...parte } });
    }
  };

  async function salvar() {
    if (!validado.success || !validadoNp.success || !validadoRel.success) return;
    if (rascunho) await salvarAlertas.mutateAsync(validado.data);
    if (rascunhoNp) await salvarNotaParada.mutateAsync(validadoNp.data);
    if (rascunhoRel) await salvarRelatorios.mutateAsync(validadoRel.data);
    setRascunho(null);
    setRascunhoNp(null);
    setRascunhoRel(null);
  }

  const itemDaLista = (t: TipoAlerta) => {
    const a = agenda(t);
    return (
      <li key={t}>
        <button
          type="button"
          aria-current={t === tipo}
          onClick={() => setTipo(t)}
          className={cn(
            'flex w-full items-center justify-between gap-2 rounded-m px-3 py-2 text-left',
            t === tipo ? 'bg-surface2' : 'hover:bg-surface2',
          )}
        >
          <span>
            <span className="block font-semibold text-ink">{TIPOS_ALERTA[t]}</span>
            <small className="text-[0.8rem] text-ink3">
              {a.ligado
                ? resumoAgenda(t, t === 'nota-parada' ? { ...a, frequencia: 'diario' } : a)
                : 'Desligado'}
            </small>
          </span>
        </button>
      </li>
    );
  };

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Alertas</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Cada tipo de alerta com destinatários, frequência e modelo próprios.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {mudou && (
            <Button
              variant="ghost"
              onClick={() => {
                setRascunho(null);
                setRascunhoNp(null);
                setRascunhoRel(null);
              }}
            >
              Desfazer
            </Button>
          )}
          <Button
            disabled={!mudou || !valido || salvando}
            onClick={() => void salvar().catch(() => null)}
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <ul
          aria-label="Tipos de alerta"
          className="flex flex-col gap-0.5 self-start rounded-l border-(length:--border_w) border-line bg-surface p-2"
        >
          {ALERTAS_CONFIGURAVEIS.map(itemDaLista)}
          <li className="t-label px-3 pt-3 pb-1 text-ink3">Relatórios agendados</li>
          {TIPOS_RELATORIO.map((t) => itemDaLista(`relatorio-${t}`))}
        </ul>

        <div className="flex min-w-0 flex-col gap-4">
          <CartaoAlerta
            key={tipo}
            tipo={tipo}
            v={agenda(tipo)}
            mudar={(parte) => mudarTipo(tipo, parte)}
            dados={dados}
            extra={
              tipo === 'nota-parada' ? (
                <>
                  <Campo id="al-prazo" rotulo="Prazo padrão (dias)">
                    <Entrada
                      id="al-prazo"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={np.prazoDias}
                      onChange={(e) =>
                        setRascunhoNp({ ...np, prazoDias: Math.trunc(Number(e.target.value)) })
                      }
                    />
                  </Campo>
                  <Campo id="al-freq-np" rotulo="Frequência padrão">
                    <Selecao
                      id="al-freq-np"
                      value={np.frequencia}
                      onChange={(e) =>
                        setRascunhoNp({
                          ...np,
                          frequencia: e.target.value as ConfigNotaParada['frequencia'],
                        })
                      }
                    >
                      {FREQUENCIAS_ALERTA.map((f) => (
                        <option key={f} value={f}>
                          {capitalizar(ROTULOS_FREQUENCIA[f])}
                        </option>
                      ))}
                    </Selecao>
                  </Campo>
                </>
              ) : tipo === 'transferencia-vencida' ? (
                <Campo
                  id="al-tv-dias"
                  rotulo="Vencida depois de (dias)"
                  dica="Prazo único para todas. 0 = no dia seguinte ao agendado."
                >
                  <Entrada
                    id="al-tv-dias"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={v.transferenciaVencidaDias}
                    onChange={(e) =>
                      setRascunho({
                        ...v,
                        transferenciaVencidaDias: Math.trunc(Number(e.target.value)),
                      })
                    }
                  />
                </Campo>
              ) : tipoDoRelatorio(tipo) ? (
                <CamposFiltroRelatorio
                  id="al-rel"
                  opcoes={dados.filtrosRelatorio}
                  valor={rel.agendamentos[tipoDoRelatorio(tipo)!]}
                  aoMudar={(filtro) => mudarTipo(tipo, filtro)}
                />
              ) : null
            }
          />
          {tipo === 'nota-parada' && <RegrasPorFornecedor dados={dados} padrao={np} />}

          <div className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
            <h3 className="t-h3 text-title">Avisos no sininho</h3>
            <p className="mt-1 text-[0.84rem] text-ink2">
              Prazo vencendo e transferência vencida chegam a cada usuário uma vez por dia, neste
              horário. Cada um escolhe em Meu perfil se quer o aviso e por onde.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Campo id="al-not-horario" rotulo="Horário dos avisos">
                <Entrada
                  id="al-not-horario"
                  type="time"
                  value={v.notificacoes.horario}
                  onChange={(e) =>
                    setRascunho({
                      ...v,
                      notificacoes: { ...v.notificacoes, horario: e.target.value },
                    })
                  }
                />
              </Campo>
              <Campo
                id="al-not-dias"
                rotulo="Prazo vencendo (dias)"
                dica="Avisa das notas que passam do prazo nos próximos dias."
              >
                <Entrada
                  id="al-not-dias"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={v.notificacoes.prazoVencendoDias}
                  onChange={(e) =>
                    setRascunho({
                      ...v,
                      notificacoes: {
                        ...v.notificacoes,
                        prazoVencendoDias: Math.trunc(Number(e.target.value)),
                      },
                    })
                  }
                />
              </Campo>
            </div>
          </div>
          <QuemRecebeAvisos opcoes={dados.opcoes} />
        </div>
      </div>

      {!valido && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {(validado.error ?? validadoNp.error ?? validadoRel.error)?.issues[0]?.message ??
            'Confira os valores.'}
        </p>
      )}
      {erroSalvar && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {erroSalvar.message}
        </p>
      )}
    </section>
  );
}

function CartaoAlerta({
  tipo,
  v,
  mudar,
  dados,
  extra,
}: {
  tipo: TipoAlerta;
  v: AgendaAlerta;
  mudar: (parte: Partial<AgendaAlerta>) => void;
  dados: DadosAlertas;
  extra: ReactNode;
}) {
  const envio = dados.envios.find((e) => e.tipo === tipo);
  const relatorio = tipoDoRelatorio(tipo);
  const periodico = tipo !== 'falhas-sistema' && tipo !== 'nota-parada';
  // Relatório diário, semanal e mensal saem na frequência do período.
  const escolheFrequencia = periodico && !(relatorio && FREQUENCIA_FIXA[relatorio]);
  return (
    <div className="flex flex-col gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="t-h3 text-title">{TIPOS_ALERTA[tipo]}</h3>
        <label className="flex items-center gap-2 text-[0.9rem] text-ink">
          <Interruptor
            aria-label={`${TIPOS_ALERTA[tipo]} ligado`}
            checked={v.ligado}
            onCheckedChange={(ligado) => mudar({ ligado })}
          />
          {v.ligado ? 'Ligado' : 'Desligado'}
        </label>
      </div>
      <p className="text-[0.84rem] text-ink2">
        Último envio:{' '}
        {envio ? (
          <>
            <b>{formatarMomento(envio.executadoEm)}</b> · {ROTULOS_SITUACAO_ALERTA[envio.situacao]}
            {!relatorio && envio.situacao !== 'vazio' && ` · ${envio.quantidade} itens`}
            {envio.situacao === 'falhou' && envio.erro && ` · ${envio.erro}`}
          </>
        ) : (
          'nunca'
        )}
      </p>
      {relatorio && (
        <p className="text-[0.84rem] text-ink2">
          O e-mail leva o PDF com {coberturaDoAgendado(relatorio, v.frequencia)}.
        </p>
      )}

      <DestinatariosAlerta
        valor={v.destinatarios}
        aoMudar={(destinatarios) => mudar({ destinatarios })}
        opcoes={dados.opcoes}
        comFornecedor={ALERTAS_COM_FORNECEDOR.includes(tipo as AlertaConfiguravel)}
        vazio={relatorio ? 'Nenhum: o relatório não sai.' : undefined}
        dica={tipo === 'nota-parada' ? 'Iguais para todos os fornecedores.' : undefined}
      />

      {tipo !== 'falhas-sistema' && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {extra}
          {escolheFrequencia && (
            <Campo id="al-freq" rotulo="Frequência">
              <Selecao
                id="al-freq"
                value={v.frequencia}
                onChange={(e) => mudar({ frequencia: e.target.value as typeof v.frequencia })}
              >
                {FREQUENCIAS_ALERTA.map((f) => (
                  <option key={f} value={f}>
                    {capitalizar(ROTULOS_FREQUENCIA[f])}
                  </option>
                ))}
              </Selecao>
            </Campo>
          )}
          {periodico && v.frequencia === 'semanal' && (
            <Campo id="al-dia-semana" rotulo="Dia da semana">
              <Selecao
                id="al-dia-semana"
                value={v.diaSemana}
                onChange={(e) => mudar({ diaSemana: Number(e.target.value) })}
              >
                {NOMES_DIAS_SEMANA.map((nome, i) => (
                  <option key={nome} value={i}>
                    {nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
          )}
          {periodico && v.frequencia === 'mensal' && (
            <Campo id="al-dia-mes" rotulo="Dia do mês">
              <Entrada
                id="al-dia-mes"
                type="number"
                inputMode="numeric"
                min={1}
                max={28}
                value={v.diaMes}
                onChange={(e) => mudar({ diaMes: Math.trunc(Number(e.target.value)) })}
              />
            </Campo>
          )}
          <Campo id="al-horario" rotulo="Horário">
            <Entrada
              id="al-horario"
              type="time"
              value={v.horario}
              onChange={(e) => mudar({ horario: e.target.value })}
            />
          </Campo>
          <Campo
            id="al-vazio"
            rotulo="Quando não houver nada"
            dica={relatorio ? 'Vazio: nada no período e no filtro escolhidos.' : undefined}
          >
            <Selecao
              id="al-vazio"
              value={v.enviarVazio ? 'enviar' : 'nao'}
              onChange={(e) => mudar({ enviarVazio: e.target.value === 'enviar' })}
            >
              <option value="nao">Não enviar</option>
              <option value="enviar">Enviar mesmo assim</option>
            </Selecao>
          </Campo>
        </div>
      )}

      <details className="rounded-m border border-line2 px-3 py-2">
        <summary className="cursor-pointer text-[0.9rem] font-semibold text-ink">
          Modelo do e-mail
        </summary>
        <div className="mt-3 grid gap-3">
          <Campo
            id="al-assunto"
            rotulo="Assunto"
            dica={
              relatorio
                ? 'Variáveis: {relatorio} (título do relatório) e {data} (data do envio).'
                : 'Variáveis: {quantidade} (quantos itens) e {data} (data do envio).'
            }
          >
            <Entrada
              id="al-assunto"
              value={v.modelo.assunto}
              onChange={(e) => mudar({ modelo: { ...v.modelo, assunto: e.target.value } })}
            />
          </Campo>
          <Campo id="al-abertura" rotulo="Texto de abertura">
            <Entrada
              id="al-abertura"
              value={v.modelo.abertura}
              onChange={(e) => mudar({ modelo: { ...v.modelo, abertura: e.target.value } })}
            />
          </Campo>
        </div>
      </details>
    </div>
  );
}

/** Fornecedores com prazo, frequência ou alerta diferentes do padrão. */
function RegrasPorFornecedor({ dados, padrao }: { dados: DadosAlertas; padrao: ConfigNotaParada }) {
  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="t-h3 text-title">Regras por fornecedor</h3>
        <Link
          to="/fornecedores"
          className="text-[0.88rem] font-semibold text-primary hover:underline"
        >
          Adicionar
        </Link>
      </div>
      <p className="mt-1 text-[0.84rem] text-ink2">
        A regra de cada fornecedor é editada no cadastro dele.
      </p>
      {dados.regras.length ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[0.88rem]">
            <thead>
              <tr className="text-left text-[0.8rem] text-ink3">
                <th className="py-1.5 pr-3 font-medium">Fornecedor</th>
                <th className="py-1.5 pr-3 font-medium">Prazo e frequência</th>
                <th className="py-1.5 pr-3 font-medium">Por tipo</th>
                <th>
                  <span className="sr-only">Editar</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {dados.regras.map((f) => (
                <tr key={f.id} className="border-t border-line2">
                  <td className="py-2 pr-3 font-semibold text-ink">{f.razaoSocial}</td>
                  <td className="py-2 pr-3 text-ink2">
                    {f.alerta.desligado
                      ? 'alerta desligado'
                      : `${f.alerta.prazoDias ?? padrao.prazoDias} dias · ${ROTULOS_FREQUENCIA[f.alerta.frequencia ?? padrao.frequencia]}`}
                  </td>
                  <td className="py-2 pr-3 text-ink2">
                    {f.alerta.desligado
                      ? '—'
                      : f.alerta.prazoPorTipo
                        ? TIPOS_NOTA.filter((t) => f.alerta.prazoPorTipo?.[t] != null)
                            .map((t) => `${ROTULOS_TIPO_NOTA[t]} ${f.alerta.prazoPorTipo?.[t]}`)
                            .join(' · ')
                        : 'igual para todos'}
                  </td>
                  <td className="py-2 text-right">
                    <Link
                      to={`/fornecedores/${f.id}`}
                      aria-label={`Editar ${f.razaoSocial}`}
                      className="inline-grid size-8 place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
                    >
                      <Pencil aria-hidden className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-2 text-[0.88rem] text-ink3">Todos os fornecedores seguem o padrão.</p>
      )}
    </div>
  );
}
