import { Megaphone, Trophy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { formatarHora, formatarMoeda } from '@/shared/formatacao';
import { avaliarMeta, INDICADORES_META, SIMBOLOS_COMPARACAO } from '@/shared/metas';
import { barraMeta, ROTULOS_PAINEL_TV, variacao, type PainelTv } from '@/shared/modo-tv';
import { cn } from '@/client/lib/utils';
import { linkInexistente, useDadosTv, type DadosTv } from './usar-tv';

/**
 * Modo TV (requisitos §13.6; rodada 5, `3-modo-tv.html`), aberto pelo link sem login: tela cheia,
 * letras grandes, relógio, aviso geral, painéis que alternam sozinhos e dados que se atualizam.
 */
export function PaginaTv() {
  const token = useParams().token ?? '';
  const { data, error, dataUpdatedAt } = useDadosTv(token);
  const tema = data?.estado === 'ativo' ? data.config.tema : 'escuro';
  useTema(tema);

  if (data?.estado === 'revogado' || (error && !data && linkInexistente(error))) {
    const revogado = data?.estado === 'revogado';
    return (
      <main className="grid h-dvh place-items-center bg-bg p-8 text-center text-ink">
        <div className="flex max-w-3xl flex-col items-center gap-5">
          <img src="/marca/logo.png" alt="Transben" className="h-14" />
          <h1 className="font-display text-[3rem] font-bold text-title">
            {revogado ? 'Link desativado' : 'Link não encontrado'}
          </h1>
          <p className="text-[1.4rem] text-ink2">
            {revogado
              ? 'Este endereço do Modo TV foi revogado pelo administrador. Peça o link novo para continuar exibindo os painéis.'
              : 'Confira o endereço ou peça ao administrador o link do Modo TV.'}
          </p>
        </div>
      </main>
    );
  }
  if (error && !data) {
    return (
      <main className="grid h-dvh place-items-center bg-bg p-8 text-center text-[1.4rem] text-ink2">
        {error.message} Tentando de novo a cada minuto.
      </main>
    );
  }
  if (data?.estado !== 'ativo') {
    return (
      <main className="grid h-dvh place-items-center bg-bg text-[1.4rem] text-ink2">Abrindo…</main>
    );
  }
  return <Tv dados={data} atualizadoEm={dataUpdatedAt} semConexao={Boolean(error)} />;
}

/** A TV usa o tema escolhido no Admin (tokens do design system), só enquanto está aberta. */
function useTema(tema: string) {
  useEffect(() => {
    const html = document.documentElement;
    const anterior = html.dataset.tema;
    html.dataset.tema = tema;
    return () => {
      if (anterior) html.dataset.tema = anterior;
    };
  }, [tema]);
}

function useAgora(intervalo = 10_000) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), intervalo);
    return () => clearInterval(id);
  }, [intervalo]);
  return agora;
}

function Tv({
  dados,
  atualizadoEm,
  semConexao,
}: {
  dados: DadosTv;
  atualizadoEm: number;
  semConexao: boolean;
}) {
  const { paineis, trocarSegundos } = dados.config;
  const [indice, setIndice] = useState(0);
  const agora = useAgora();
  useEffect(() => {
    const id = setInterval(() => setIndice((i) => i + 1), trocarSegundos * 1000);
    return () => clearInterval(id);
  }, [trocarSegundos]);
  const atual = paineis[indice % paineis.length];
  const posicao = (indice % paineis.length) + 1;
  const titulo =
    atual === 'mes'
      ? `Mês de ${agora.toLocaleDateString('pt-BR', { month: 'long' })}`
      : ROTULOS_PAINEL_TV[atual].nome;
  const dia = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <main
      className="flex h-dvh cursor-none flex-col gap-5 overflow-hidden bg-bg px-10 py-7 text-ink"
      // A TV entra em tela cheia no primeiro toque ou clique (o navegador exige um gesto).
      onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      <header className="flex items-center gap-6">
        <img src="/marca/logo.png" alt="Transben" className="h-12" />
        <h1 className="flex-1 font-display text-[2.6rem] font-bold text-title">{titulo}</h1>
        <div className="text-right">
          <b className="block font-display text-[3rem] leading-none text-title">
            {formatarHora(agora)}
          </b>
          <span className="text-[1.2rem] text-ink2 first-letter:uppercase">
            {dia.replace(',', ' ·').replace(/-feira/, '')}
          </span>
        </div>
      </header>

      {dados.aviso && (
        <div
          role="status"
          className={cn(
            'flex items-center gap-3 rounded-l px-5 py-3 text-[1.4rem] font-semibold',
            {
              info: 'bg-info-bg text-info',
              atencao: 'bg-warn-bg text-warn',
              urgente: 'bg-err-bg text-err',
            }[dados.aviso.tipo],
          )}
        >
          <Megaphone className="size-7 shrink-0" aria-hidden />
          {dados.aviso.texto}
        </div>
      )}

      <section className="min-h-0 flex-1" aria-label={titulo}>
        <Painel painel={atual} dados={dados} agora={agora} />
      </section>

      <footer className="flex items-center gap-4 text-[1.1rem] text-ink2">
        <div className="flex gap-2" aria-hidden>
          {paineis.map((p, i) => (
            <i
              key={p}
              className={cn('size-3 rounded-full', i + 1 === posicao ? 'bg-primary' : 'bg-line')}
            />
          ))}
        </div>
        <span>
          Painel {posicao} de {paineis.length} · troca a cada {trocarSegundos} s · atualizado às{' '}
          {formatarHora(atualizadoEm)}
          {semConexao && ' · sem conexão, tentando de novo'}
        </span>
      </footer>
    </main>
  );
}

function Painel({ painel, dados, agora }: { painel: PainelTv; dados: DadosTv; agora: Date }) {
  const p = dados.paineis;
  switch (painel) {
    case 'situacao':
      return p.situacao && <PainelSituacao s={p.situacao} />;
    case 'mes':
      return p.mes && <PainelMes m={p.mes} agora={agora} />;
    case 'fornecedores':
      return (
        p.fornecedores && (
          <Ranking
            titulo="Notas lançadas no mês por fornecedor"
            linhas={p.fornecedores.map((f) => ({
              nome: f.fornecedor,
              valor: f.notas,
              detalhe: f.valor === null ? null : formatarMoeda(f.valor),
            }))}
          />
        )
      );
    case 'metas':
      return p.metas && <PainelMetas metas={p.metas} />;
    case 'filiais':
      return (
        p.filiais && (
          <Ranking
            titulo="Transferências agendadas no mês por filial"
            linhas={p.filiais.map((f) => ({
              nome: f.filial,
              valor: f.total,
              detalhe: `${f.entregues} entregues · ${f.emAndamento} em andamento`,
            }))}
          />
        )
      );
    case 'motivos':
      return (
        p.motivos && (
          <Ranking
            titulo="Principais motivos das notas lançadas no mês"
            linhas={p.motivos.map((m) => ({ nome: m.motivo, valor: m.notas, detalhe: null }))}
          />
        )
      );
  }
}

const numero = (n: number) => n.toLocaleString('pt-BR');

function Cartao({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'flex min-h-0 flex-col gap-2 rounded-l border-(length:--border_w) border-line bg-surface p-6',
        className,
      )}
    >
      {children}
    </div>
  );
}

function Indicador({
  rotulo,
  valor,
  detalhe,
  alerta,
}: {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  alerta?: boolean;
}) {
  return (
    <Cartao>
      <span className="text-[1.3rem] font-semibold text-ink2">{rotulo}</span>
      <span
        className={cn(
          'font-display text-[4.5rem] leading-none font-bold',
          alerta ? 'text-err' : 'text-title',
        )}
      >
        {valor}
      </span>
      {detalhe && <span className="text-[1.2rem] text-ink2">{detalhe}</span>}
    </Cartao>
  );
}

type Situacao = NonNullable<DadosTv['paineis']['situacao']>;

const SITUACAO_SAIDA: Record<
  NonNullable<Situacao['saidas']>[number]['situacao'],
  { texto: string; classe: string }
> = {
  agendada: { texto: 'Agendada', classe: 'text-ink2' },
  conferida: { texto: 'Conferida', classe: 'text-ok' },
  entregue: { texto: 'Entregue', classe: 'text-ok' },
  vencida: { texto: 'Vencida', classe: 'text-err' },
};

function PainelSituacao({ s }: { s: Situacao }) {
  const maior = Math.max(1, ...s.armazenagem.map((f) => f.quantidade));
  return (
    <div className="grid h-full grid-cols-4 grid-rows-[auto_1fr] gap-5">
      <Indicador
        rotulo="Pendentes"
        valor={numero(s.pendentes)}
        detalhe={[
          s.valorPendentes === null ? null : formatarMoeda(s.valorPendentes),
          `${numero(s.palletsPendentes)} plts`,
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      <Indicador
        rotulo="Em transferência"
        valor={numero(s.emTransferencia)}
        detalhe={s.valorEmTransferencia === null ? null : formatarMoeda(s.valorEmTransferencia)}
      />
      <Indicador
        rotulo="Notas paradas"
        valor={numero(s.paradas)}
        detalhe="além do prazo"
        alerta={s.paradas > 0}
      />
      <Indicador
        rotulo="Lançadas hoje"
        valor={numero(s.lancadasHoje)}
        detalhe={`média do mês: ${numero(s.mediaDiariaMes)}`}
      />
      {s.saidas && (
        <Cartao className="col-span-2">
          <span className="text-[1.3rem] font-semibold text-ink2">Saídas de hoje</span>
          {s.saidas.length === 0 ? (
            <p className="mt-2 text-[1.4rem] text-ink2">Nenhuma saída agendada para hoje.</p>
          ) : (
            <ul className="mt-2 flex flex-col divide-y divide-line">
              {s.saidas.map((t) => (
                <li key={t.codigo} className="flex items-baseline gap-4 py-2.5 text-[1.35rem]">
                  <span className="font-mono font-semibold text-title">{t.codigo}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {t.fornecedor}
                    {t.filial && ` · ${t.filial}`}
                    {t.frota && <span className="text-ink2"> · frota {t.frota}</span>}
                  </span>
                  <span className={cn('font-semibold', SITUACAO_SAIDA[t.situacao].classe)}>
                    {SITUACAO_SAIDA[t.situacao].texto}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      )}
      <Cartao className={s.saidas ? 'col-span-2' : 'col-span-4'}>
        <span className="text-[1.3rem] font-semibold text-ink2">Tempo em armazenagem</span>
        <div className="mt-4 flex flex-col gap-6">
          {s.armazenagem.map((f) => (
            <div key={f.rotulo} className="grid grid-cols-[10rem_1fr_4rem] items-center gap-4">
              <span className="text-[1.2rem]">{f.rotulo}</span>
              <span className="h-4 overflow-hidden rounded-full bg-surface2">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${(f.quantidade / maior) * 100}%` }}
                />
              </span>
              <b className="text-right text-[1.5rem] text-title">{numero(f.quantidade)}</b>
            </div>
          ))}
        </div>
      </Cartao>
    </div>
  );
}

type Mes = NonNullable<DadosTv['paineis']['mes']>;

function PainelMes({ m, agora }: { m: Mes; agora: Date }) {
  const maior = Math.max(1, ...m.meses.flatMap((x) => [x.entradas, x.saidas]));
  const delta = variacao(m.devolvidas, m.devolvidasAnterior);
  const mesAnterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1).toLocaleDateString(
    'pt-BR',
    { month: 'long' },
  );
  return (
    <div className="grid h-full grid-cols-4 grid-rows-2 gap-5">
      <Cartao className="col-span-2 row-span-2">
        <span className="text-[1.3rem] font-semibold text-ink2">Entradas × saídas · 12 meses</span>
        <div className="flex min-h-0 flex-1 items-end gap-3 pt-4">
          {m.meses.map((x) => (
            <div key={x.mes} className="flex h-full flex-1 flex-col items-center gap-2">
              <div className="flex w-full flex-1 items-end justify-center gap-1">
                <span
                  className="w-1/3 rounded-t-s bg-info"
                  style={{ height: `${(x.entradas / maior) * 100}%` }}
                  title={`Entradas: ${x.entradas}`}
                />
                <span
                  className="w-1/3 rounded-t-s bg-err"
                  style={{ height: `${(x.saidas / maior) * 100}%` }}
                  title={`Saídas: ${x.saidas}`}
                />
              </div>
              <span className="text-[1rem] text-ink2">
                {new Date(`${x.mes}-15T12:00:00`)
                  .toLocaleDateString('pt-BR', { month: 'short' })
                  .replace('.', '')}
              </span>
            </div>
          ))}
        </div>
        <div className="flex gap-6 text-[1.1rem] text-ink2">
          <span className="flex items-center gap-2">
            <i className="size-3.5 rounded-s bg-info" /> Entradas
          </span>
          <span className="flex items-center gap-2">
            <i className="size-3.5 rounded-s bg-err" /> Saídas
          </span>
        </div>
      </Cartao>
      <Indicador
        rotulo="Devolvidas no mês"
        valor={numero(m.devolvidas)}
        detalhe={
          delta === null ? null : (
            <span className={delta >= 0 ? 'text-ok' : 'text-err'}>
              {delta >= 0 ? '+' : ''}
              {delta.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. {mesAnterior}
            </span>
          )
        }
      />
      <Indicador
        rotulo="Tempo médio"
        valor={
          m.tempoMedioDias === null ? (
            '—'
          ) : (
            <>
              {m.tempoMedioDias.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
              <span className="text-[1.6rem] text-ink2"> dias</span>
            </>
          )
        }
        detalhe={
          m.metaTempoMedio ? (
            <MetaTempoMedio meta={m.metaTempoMedio} atual={m.tempoMedioDias} />
          ) : (
            'da entrada à saída, notas que saíram no mês'
          )
        }
      />
      <Cartao className="col-span-2">
        <span className="text-[1.3rem] font-semibold text-ink2">Conquista do mês</span>
        {m.conquistas.length === 0 ? (
          <p className="mt-2 text-[1.4rem] text-ink2">Nenhuma conquista no mês ainda.</p>
        ) : (
          <>
            <div className="mt-1 flex items-center gap-5">
              <span className="grid size-16 shrink-0 place-items-center rounded-full bg-navy text-sideactink">
                <Trophy className="size-8" aria-hidden />
              </span>
              <div>
                <b className="block font-display text-[2rem] text-title">
                  {m.conquistas[0].titulo}
                </b>
                <span className="text-[1.2rem] text-ink2">{m.conquistas[0].detalhe}</span>
              </div>
            </div>
            {m.conquistas.length > 1 && (
              <span className="mt-auto text-[1.1rem] text-ink2">
                Também no mês:{' '}
                {m.conquistas
                  .slice(1)
                  .map((c) => c.titulo)
                  .join(' · ')}
              </span>
            )}
          </>
        )}
      </Cartao>
    </div>
  );
}

type MetaTempo = NonNullable<NonNullable<DadosTv['paineis']['mes']>['metaTempoMedio']>;

/** "meta ≤ 20 dias ✓" embaixo do Tempo médio (rodada 5): verde se cumprida, vermelha se não. */
function MetaTempoMedio({ meta, atual }: { meta: MetaTempo; atual: number | null }) {
  const { cumprida } = avaliarMeta(meta, atual);
  return (
    <span className={cumprida == null ? undefined : cumprida ? 'text-ok' : 'text-err'}>
      meta {SIMBOLOS_COMPARACAO[meta.comparacao]}{' '}
      {meta.valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} dias
      {cumprida && ' ✓'}
    </span>
  );
}

type Metas = NonNullable<DadosTv['paineis']['metas']>;

/** Metas do mês (rodada 7, `6-modo-tv.html`): valor atual, barra e a marca da meta. */
function PainelMetas({ metas }: { metas: Metas }) {
  if (metas.length === 0) {
    return (
      <Cartao className="h-full">
        <p className="text-[1.4rem] text-ink2">Nenhuma meta ligada no Painel Admin.</p>
      </Cartao>
    );
  }
  return (
    <div className="grid h-full auto-rows-fr grid-cols-2 gap-5">
      {metas.map((m) => {
        const { unidade } = INDICADORES_META[m.indicador];
        const pct = unidade === '%';
        const barra = barraMeta(pct, m.valor, m.atual);
        const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
        const cor = m.cumprida == null ? 'text-title' : m.cumprida ? 'text-ok' : 'text-err';
        const fundo = m.cumprida == null ? 'bg-line' : m.cumprida ? 'bg-ok' : 'bg-err';
        return (
          <Cartao key={m.indicador} className="justify-between">
            <div className="flex items-center gap-3">
              <span className="flex-1 text-[1.3rem] font-semibold text-ink2">{m.rotulo}</span>
              {m.cumprida != null && (
                <span
                  className={cn(
                    'rounded-m px-3.5 py-1 font-display text-[1.4rem] font-bold uppercase',
                    m.cumprida ? 'bg-ok-bg text-ok' : 'bg-err-bg text-err',
                  )}
                >
                  {m.cumprida ? 'Na meta' : 'Fora'}
                </span>
              )}
            </div>
            <span className="flex items-baseline gap-3">
              <b className={cn('font-display text-[4.4rem] leading-none', cor)}>
                {m.atual == null ? '—' : fmt(m.atual)}
              </b>
              <span className="text-[1.3rem] text-ink2">{unidade}</span>
            </span>
            <span
              className="relative h-4.5 rounded-full bg-surface2"
              role="img"
              aria-label={`${m.atual == null ? 'sem valor' : fmt(m.atual)} de ${fmt(m.valor)} ${unidade}`}
            >
              <span
                className={cn('absolute inset-y-0 left-0 rounded-full', fundo)}
                style={{ width: `${barra.preenchido * 100}%` }}
              />
              <i
                className="absolute -inset-y-1.5 w-0.75 rounded-s bg-ink"
                style={{ left: `${barra.marca * 100}%` }}
              />
            </span>
            <span className="flex justify-between gap-3 text-[1.05rem] text-ink2">
              <span>
                meta {SIMBOLOS_COMPARACAO[m.comparacao]} {fmt(m.valor)}
                {pct ? '%' : ` ${unidade}`}
              </span>
              {m.faltaPouco && <span>falta pouco</span>}
            </span>
          </Cartao>
        );
      })}
    </div>
  );
}

function Ranking({
  titulo,
  linhas,
}: {
  titulo: string;
  linhas: { nome: string; valor: number; detalhe: string | null }[];
}) {
  const maior = Math.max(1, ...linhas.map((l) => l.valor));
  return (
    <Cartao className="h-full">
      <span className="text-[1.3rem] font-semibold text-ink2">{titulo}</span>
      {linhas.length === 0 ? (
        <p className="mt-4 text-[1.4rem] text-ink2">Nada no mês ainda.</p>
      ) : (
        <ol className="mt-4 flex flex-col gap-4">
          {linhas.map((l, i) => (
            <li
              key={l.nome}
              className="grid grid-cols-[2.5rem_minmax(0,22rem)_1fr_auto] items-center gap-4"
            >
              <b className="text-[1.4rem] text-ink2">{i + 1}º</b>
              <span className="truncate text-[1.35rem]">
                {l.nome}
                {l.detalhe && <small className="block text-[1rem] text-ink2">{l.detalhe}</small>}
              </span>
              <span className="h-4 overflow-hidden rounded-full bg-surface2">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${(l.valor / maior) * 100}%` }}
                />
              </span>
              <b className="text-right text-[1.6rem] text-title">{numero(l.valor)}</b>
            </li>
          ))}
        </ol>
      )}
    </Cartao>
  );
}
