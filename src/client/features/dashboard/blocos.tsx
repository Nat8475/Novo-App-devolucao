import {
  AlertTriangle,
  Award,
  Building2,
  CameraOff,
  FileWarning,
  Link2,
  MailX,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import {
  blocoPorId,
  FAIXAS_ARMAZENAGEM,
  linkNotas,
  variacaoPercentual,
  type FiltrosDashboard,
  type IdBloco,
} from '@/shared/dashboard';
import { formatarMoeda } from '@/shared/formatacao';
import { descreverMeta } from '@/shared/metas';
import { diaCurto, diaDaSemana } from '@/shared/transferencias';
import { cn } from '@/client/lib/utils';
import {
  Bloco,
  BarrasH,
  Colunas,
  GraficoLinhas,
  Legenda,
  LinkMais,
  MapaDeCalor,
  NumeroGrande,
  Progresso,
} from './graficos';
import type { DadosBloco } from './tipos';

/** Largura de cada bloco na grade de 12 colunas (rodada 5). */
const LARGURA: Record<IdBloco, string> = {
  atencao: 'lg:col-span-4',
  pendentes: 'lg:col-span-5',
  'em-transferencia': 'lg:col-span-3',
  paradas: 'lg:col-span-3',
  'prazo-vencendo': 'lg:col-span-3',
  armazenagem: 'lg:col-span-3',
  agenda: 'lg:col-span-3',
  falhas: 'lg:col-span-3',
  comparativo: 'lg:col-span-12',
  tendencia: 'lg:col-span-8',
  metas: 'lg:col-span-4',
  fornecedores: 'lg:col-span-5',
  motivos: 'lg:col-span-3',
  conquistas: 'lg:col-span-4',
  movimento: 'lg:col-span-6',
  'tempo-medio': 'lg:col-span-4',
  produtos: 'lg:col-span-4',
  categorias: 'lg:col-span-4',
  filiais: 'lg:col-span-4',
  fretes: 'lg:col-span-4',
  conferencia: 'lg:col-span-4',
  'faltas-localizadas': 'lg:col-span-4',
  'dia-semana': 'lg:col-span-8',
};

const fmt = (n: number) => n.toLocaleString('pt-BR');
const dias = (n: number | null) =>
  n == null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`;
const pct = (n: number | null) => (n == null ? '—' : `${n}%`);
const plural = (n: number, um: string, varios: string) => `${fmt(n)} ${n === 1 ? um : varios}`;

/** Mês curto em português (centavos grandes: "R$ 1,18 mi"). */
function moedaCurta(centavos: number) {
  const reais = centavos / 100;
  if (Math.abs(reais) >= 1_000_000) {
    return `R$ ${(reais / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`;
  }
  return formatarMoeda(centavos);
}

type Props = {
  id: IdBloco;
  dados: unknown;
  filtros: FiltrosDashboard;
  rotuloAnterior: string;
};

/** Um bloco do dashboard com os dados da API. */
export function BlocoDashboard({ id, dados, filtros, rotuloAnterior }: Props) {
  const titulo = blocoPorId(id).titulo;
  const classe = cn('col-span-12 md:col-span-6', LARGURA[id]);
  const notas = (extra: Record<string, string | number | undefined> = {}) =>
    linkNotas(filtros, extra);
  if (dados === undefined) {
    return (
      <Bloco titulo={titulo} className={classe}>
        <div className="h-16 animate-pulse rounded-m bg-surface2" />
      </Bloco>
    );
  }

  switch (id) {
    case 'atencao': {
      const d = dados as DadosBloco<'atencao'>;
      const tarefas: {
        n: number;
        texto: ReactNode;
        para: string;
        acao: string;
        icone: LucideIcon;
        tom: 'warn' | 'err' | 'info';
      }[] = [
        {
          n: d.semFotos,
          texto: (
            <>
              <b>{plural(d.semFotos, 'nota', 'notas')}</b> sem fotos
            </>
          ),
          para: notas({ aba: 'pendentes' }),
          acao: 'Adicionar',
          icone: CameraOff,
          tom: 'warn' as const,
        },
        {
          n: d.entreguesSemComprovante,
          texto: (
            <>
              <b>{plural(d.entreguesSemComprovante, 'transferência', 'transferências')}</b>{' '}
              entregues sem comprovante
            </>
          ),
          para: '/transferencias?aba=concluidas',
          acao: 'Ver',
          icone: FileWarning,
          tom: 'warn' as const,
        },
        {
          n: d.cadastrosIncompletos,
          texto: (
            <>
              <b>{plural(d.cadastrosIncompletos, 'fornecedor', 'fornecedores')}</b> com cadastro
              incompleto
            </>
          ),
          para: '/fornecedores',
          acao: 'Completar',
          icone: Building2,
          tom: 'info' as const,
        },
        {
          n: d.emailsComFalha,
          texto: (
            <>
              <b>{plural(d.emailsComFalha, 'e-mail', 'e-mails')}</b> não{' '}
              {d.emailsComFalha === 1 ? 'saiu' : 'saíram'}
            </>
          ),
          para: '/painel-admin/historico-emails?aba=falharam',
          acao: 'Reenviar',
          icone: MailX,
          tom: 'err' as const,
        },
        {
          n: d.confirmacoesAguardando,
          texto: (
            <>
              <b>{plural(d.confirmacoesAguardando, 'entrega', 'entregas')}</b> confirmada pela
              filial aguardando validação
            </>
          ),
          para: '/transferencias',
          acao: 'Validar',
          icone: Link2,
          tom: 'info' as const,
        },
      ].filter((t) => t.n > 0);
      const total = tarefas.reduce((s, t) => s + t.n, 0);
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={
            total > 0 && (
              <span className="rounded-full bg-warn-bg px-2 text-[0.78rem] font-semibold text-warn">
                {total}
              </span>
            )
          }
        >
          {tarefas.length === 0 ? (
            <p className="text-[0.84rem] text-ink3">Nada pendente por aqui. Bom trabalho!</p>
          ) : (
            <ul>
              {tarefas.map((t) => (
                <li
                  key={t.acao + t.para}
                  className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-line2 py-2 text-[0.84rem] last:border-b-0"
                >
                  <span
                    className={cn(
                      'grid size-7.5 place-items-center rounded-[8px]',
                      t.tom === 'warn'
                        ? 'bg-warn-bg text-warn'
                        : t.tom === 'err'
                          ? 'bg-err-bg text-err'
                          : 'bg-info-bg text-info',
                    )}
                  >
                    <t.icone aria-hidden className="size-4" />
                  </span>
                  <span>{t.texto}</span>
                  <Link
                    to={t.para}
                    className="text-[0.78rem] font-semibold whitespace-nowrap text-info"
                  >
                    {t.acao}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Bloco>
      );
    }
    case 'pendentes': {
      const d = dados as DadosBloco<'pendentes'>;
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={<LinkMais para={notas({ aba: 'pendentes' })}>Ver notas</LinkMais>}
        >
          <NumeroGrande
            valor={fmt(d.notas)}
            sufixo={d.notas === 1 ? 'nota' : 'notas'}
            para={notas({ aba: 'pendentes' })}
          />
          <div className="flex flex-wrap gap-4 text-[0.84rem] text-ink2 tabular-nums">
            <span>
              <b className="font-semibold text-ink">{formatarMoeda(d.valorCentavos)}</b>
            </span>
            <span>
              <b className="font-semibold text-ink">{fmt(d.pecas)}</b> peças
            </span>
            <span>
              <b className="font-semibold text-ink">{fmt(d.volumes)}</b> volumes
            </span>
            <span>
              <b className="font-semibold text-ink">{fmt(d.pallets)}</b> pallets
            </span>
          </div>
          <BarrasH
            cor="avaria"
            linhas={d.porTipo.map((t) => ({
              rotulo: ROTULOS_TIPO_NOTA[t.tipo],
              valor: t.notas,
              para: linkNotas({ ...filtros, tipo: t.tipo }, { aba: 'pendentes' }),
            }))}
          />
        </Bloco>
      );
    }
    case 'em-transferencia': {
      const d = dados as DadosBloco<'em-transferencia'>;
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={<LinkMais para="/transferencias">Ver</LinkMais>}
        >
          <NumeroGrande valor={fmt(d.notas)} para={notas({ aba: 'em-transferencia' })} />
          <span className="text-[0.84rem] font-semibold text-ink tabular-nums">
            {formatarMoeda(d.valorCentavos)}
          </span>
          {d.vencidas > 0 && d.primeiraVencida && (
            <Link
              to="/transferencias?aba=vencidas"
              className="inline-flex items-center gap-1.5 rounded-m bg-err-bg px-2 py-1 text-[0.8rem] text-err"
            >
              <AlertTriangle aria-hidden className="size-3.5" />
              <span>
                <b>{plural(d.vencidas, 'vencida', 'vencidas')}</b> desde{' '}
                {diaCurto(new Date(d.primeiraVencida.agendadaPara).toISOString().slice(0, 10))} ·{' '}
                {d.primeiraVencida.codigo}
              </span>
            </Link>
          )}
        </Bloco>
      );
    }
    case 'paradas': {
      const d = dados as DadosBloco<'paradas'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <NumeroGrande valor={fmt(d.notas)} erro={d.notas > 0} para={notas({ aba: 'paradas' })} />
          <span className="text-[0.84rem] text-ink2">
            <b className="text-ink">{formatarMoeda(d.valorCentavos)}</b> parados
          </span>
          <span className="text-[0.78rem] text-ink3">
            Pela regra de cada fornecedor (padrão {d.prazoPadrao} dias)
          </span>
        </Bloco>
      );
    }
    case 'prazo-vencendo': {
      const d = dados as DadosBloco<'prazo-vencendo'>;
      const principais = d.porFornecedor.slice(0, 2);
      const outras = d.notas - principais.reduce((s, f) => s + f.notas, 0);
      return (
        <Bloco titulo={titulo} className={classe}>
          <NumeroGrande valor={fmt(d.notas)} para={notas({ aba: 'pendentes', ordem: 'parada' })} />
          <span className="text-[0.84rem] text-ink2">
            nos próximos <b className="text-ink">{plural(d.dias, 'dia', 'dias')}</b>
          </span>
          {d.notas > 0 && (
            <span className="text-[0.78rem] text-ink3">
              {[
                ...principais.map((f) => `${f.notas} da ${f.razaoSocial}`),
                ...(outras > 0 ? [`${outras} ${outras === 1 ? 'outra' : 'outras'}`] : []),
              ].join(' · ')}
            </span>
          )}
        </Bloco>
      );
    }
    case 'armazenagem': {
      const d = dados as DadosBloco<'armazenagem'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <BarrasH
            linhas={d.faixas.map((f) => ({
              rotulo: FAIXAS_ARMAZENAGEM.find((x) => x.id === f.faixa)!.rotulo,
              valor: f.notas,
            }))}
          />
        </Bloco>
      );
    }
    case 'agenda': {
      const d = dados as DadosBloco<'agenda'>;
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={<LinkMais para="/transferencias">Transferências</LinkMais>}
        >
          <Colunas
            destaque={0}
            colunas={d.dias.map((x) => ({ rotulo: diaDaSemana(x.dia), valor: x.transferencias }))}
          />
          <span className="text-[0.78rem] text-ink3">
            {d.hoje.filiais.length || d.hoje.frotas.length
              ? `Hoje: ${[d.hoje.filiais.join(' e '), d.hoje.frotas.length ? `frota ${d.hoje.frotas.join(', ')}` : ''].filter(Boolean).join(' · ')}`
              : 'Nenhuma saída hoje.'}
          </span>
        </Bloco>
      );
    }
    case 'falhas': {
      const d = dados as DadosBloco<'falhas'>;
      const linhas = [
        { rotulo: 'E-mails', valor: d.emails, para: '/painel-admin/historico-emails?aba=falharam' },
        { rotulo: 'Alertas (7 dias)', valor: d.alertas },
        { rotulo: 'Webhooks (7 dias)', valor: d.webhooks, para: '/painel-admin/webhooks' },
        { rotulo: 'PDFs (7 dias)', valor: d.relatorios, para: '/relatorios' },
      ];
      return (
        <Bloco titulo={titulo} className={classe}>
          {linhas.every((l) => !l.valor) ? (
            <p className="text-[0.84rem] text-ink3">Nenhuma falha.</p>
          ) : (
            <BarrasH cor="err" linhas={linhas.filter((l) => l.valor)} />
          )}
        </Bloco>
      );
    }
    case 'comparativo': {
      const { atual, anterior } = dados as DadosBloco<'comparativo'>;
      const cartoes = [
        {
          rotulo: 'Lançadas',
          valor: fmt(atual.lancadas),
          antes: fmt(anterior.lancadas),
          v: variacaoPercentual(atual.lancadas, anterior.lancadas),
          bom: null,
          para: notas({ aba: 'todas', ordem: 'entrada' }),
        },
        {
          rotulo: 'Devolvidas',
          valor: fmt(atual.devolvidas),
          antes: fmt(anterior.devolvidas),
          v: variacaoPercentual(atual.devolvidas, anterior.devolvidas),
          bom: true,
          para: notas({ aba: 'todas' }),
        },
        {
          rotulo: 'Tempo médio até a devolução',
          valor: dias(atual.tempoMedioDias),
          antes: dias(anterior.tempoMedioDias),
          v: null,
          dif:
            atual.tempoMedioDias != null && anterior.tempoMedioDias != null
              ? atual.tempoMedioDias - anterior.tempoMedioDias
              : null,
          bom: false,
        },
        {
          rotulo: 'Valor devolvido',
          valor: moedaCurta(atual.valorDevolvidoCentavos),
          antes: moedaCurta(anterior.valorDevolvidoCentavos),
          v: variacaoPercentual(atual.valorDevolvidoCentavos, anterior.valorDevolvidoCentavos),
          bom: true,
        },
      ];
      return (
        <div
          className={cn(classe, 'grid grid-cols-2 gap-3 lg:grid-cols-4')}
          aria-label={titulo}
          role="group"
        >
          {cartoes.map((c) => {
            const dif = 'dif' in c ? c.dif : c.v;
            const texto =
              dif == null
                ? null
                : 'dif' in c
                  ? `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${Math.abs(dif).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`
                  : `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${Math.abs(dif).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
            // Subir é bom (devolvidas) ou ruim (tempo médio); lançadas não têm cor.
            const tom =
              dif == null || dif === 0 || c.bom === null
                ? 'neu'
                : dif > 0 === c.bom
                  ? 'up'
                  : 'down';
            return (
              <div
                key={c.rotulo}
                className="flex flex-col gap-1 rounded-l border-(length:--border_w) border-line bg-surface px-4 py-3"
              >
                <span className="text-[0.78rem] text-ink3">{c.rotulo}</span>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <NumeroGrande pequeno valor={c.valor} para={c.para} />
                  {texto && (
                    <span
                      className={cn(
                        'rounded-[6px] px-1.75 py-0.5 text-[0.8rem] font-bold tabular-nums',
                        tom === 'up'
                          ? 'bg-ok-bg text-ok'
                          : tom === 'down'
                            ? 'bg-err-bg text-err'
                            : 'bg-surface2 text-ink2',
                      )}
                    >
                      {texto}
                    </span>
                  )}
                </div>
                <span className="text-[0.78rem] text-ink3">
                  vs. {c.antes} em {rotuloAnterior}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    case 'tendencia': {
      const d = dados as DadosBloco<'tendencia'>;
      return (
        <Bloco
          titulo={`${titulo} · entradas × saídas`}
          className={classe}
          acao={
            <Legenda
              itens={[
                { nome: 'Entradas', cor: 'bg-primary' },
                { nome: 'Saídas', cor: 'bg-red' },
              ]}
            />
          }
        >
          <GraficoLinhas
            rotulos={d.meses.map((m) => m.rotulo)}
            series={[
              { nome: 'Entradas', cor: 'primary', valores: d.meses.map((m) => m.entradas) },
              { nome: 'Saídas', cor: 'red', valores: d.meses.map((m) => m.saidas) },
            ]}
          />
        </Bloco>
      );
    }
    case 'metas': {
      const d = dados as DadosBloco<'metas'>;
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={<LinkMais para="/painel-admin/metas-e-conquistas">Configurar</LinkMais>}
        >
          {d.metas.length === 0 && <p className="text-[0.84rem] text-ink3">Nenhuma meta ligada.</p>}
          {d.metas.map((m) => (
            <div key={m.indicador} className="flex flex-col gap-1.25 text-[0.84rem]">
              <div className="flex justify-between gap-2">
                <span>{m.rotulo}</span>
                <b
                  className={cn(
                    'tabular-nums',
                    m.cumprida === true
                      ? 'text-ok'
                      : m.cumprida === false
                        ? 'text-err'
                        : 'text-ink3',
                  )}
                >
                  {descreverMeta(m, m.atual)}
                </b>
              </div>
              <Progresso
                fracao={m.progresso}
                tom={m.cumprida === null ? 'neutro' : m.cumprida ? 'ok' : 'err'}
                rotulo={`${m.rotulo}: ${m.cumprida ? 'cumprida' : 'não cumprida'}`}
              />
            </div>
          ))}
        </Bloco>
      );
    }
    case 'fornecedores': {
      const d = dados as DadosBloco<'fornecedores'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          {d.fornecedores.length === 0 ? (
            <p className="text-[0.84rem] text-ink3">Nenhuma nota no período.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[0.84rem] tabular-nums">
                <thead>
                  <tr className="t-label text-left text-ink3">
                    <th className="p-1 font-semibold">Fornecedor</th>
                    <th className="p-1 text-right font-semibold">Notas</th>
                    <th className="p-1 text-right font-semibold">Valor</th>
                    <th className="p-1 text-right font-semibold">Tempo</th>
                    <th className="p-1 text-right font-semibold">No prazo</th>
                  </tr>
                </thead>
                <tbody>
                  {d.fornecedores.map((f) => (
                    <tr key={f.fornecedorId} className="border-t border-line2">
                      <td className="max-w-48 truncate p-1">
                        <Link
                          to={`/fornecedores/${f.fornecedorId}/painel`}
                          className="font-semibold text-ink no-underline hover:underline"
                        >
                          {f.razaoSocial}
                        </Link>
                      </td>
                      <td className="p-1 text-right">
                        <Link
                          to={linkNotas(
                            { ...filtros, fornecedorId: f.fornecedorId },
                            { aba: 'todas' },
                          )}
                          className="text-ink"
                        >
                          {fmt(f.notas)}
                        </Link>
                      </td>
                      <td className="p-1 text-right whitespace-nowrap">
                        {formatarMoeda(f.valorCentavos)}
                      </td>
                      <td className="p-1 text-right whitespace-nowrap">{dias(f.tempoMedioDias)}</td>
                      <td className="p-1 text-right">{pct(f.noPrazo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Bloco>
      );
    }
    case 'motivos': {
      const d = dados as DadosBloco<'motivos'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <h4 className="text-[0.78rem] font-semibold text-ink3">Avaria</h4>
          <BarrasH
            cor="avaria"
            linhas={d.avaria.map((m) => ({ rotulo: m.motivo, valor: m.notas }))}
          />
          <h4 className="text-[0.78rem] font-semibold text-ink3">Venda</h4>
          <BarrasH
            cor="primary"
            linhas={d.venda.map((m) => ({ rotulo: m.motivo, valor: m.notas }))}
          />
        </Bloco>
      );
    }
    case 'conquistas': {
      const d = dados as DadosBloco<'conquistas'>;
      const feitas = d.conquistas.filter((c) => c.conquistada).length;
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={
            <span className="text-[0.78rem] text-ink3">
              {feitas} de {d.conquistas.length}
            </span>
          }
        >
          <ul className="grid grid-cols-3 gap-2">
            {d.conquistas.map((c) => (
              <li
                key={c.id}
                className={cn(
                  'flex flex-col items-center gap-0.75 rounded-l border border-line2 bg-surface2 px-1 py-1.75 text-center text-[0.75rem] leading-tight text-ink2',
                  !c.conquistada &&
                    'opacity-45 [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-dashed [[data-tema=alto-contraste]_&]:border-ink [[data-tema=alto-contraste]_&]:opacity-100',
                )}
              >
                <span
                  className={cn(
                    'grid size-7.5 place-items-center rounded-full',
                    c.conquistada ? 'bg-navy text-sideactink' : 'bg-line text-ink3',
                  )}
                >
                  <Award aria-hidden className="size-4" />
                </span>
                <b className="text-[0.8rem] text-ink">{c.titulo}</b>
                <span>
                  <span className="sr-only">{c.conquistada ? 'Conquistada: ' : 'Ainda não: '}</span>
                  {c.detalhe}
                </span>
              </li>
            ))}
          </ul>
        </Bloco>
      );
    }
    case 'movimento': {
      const d = dados as DadosBloco<'movimento'>;
      const colunas = [
        ['lancadas', 'Lançadas'],
        ['devolvidas', 'Devolvidas'],
        ['vendidas', 'Vendidas'],
        ['arquivadas', 'Arquivadas'],
        ['reabertas', 'Reabertas'],
      ] as const;
      return (
        <Bloco
          titulo={titulo}
          className={classe}
          acao={
            <span className="text-[0.78rem] text-ink3">reabertura {pct(d.taxaReabertura)}</span>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[0.84rem] tabular-nums">
              <thead>
                <tr className="t-label text-ink3">
                  <th className="p-1 text-left font-semibold">Tipo</th>
                  {colunas.map(([, r]) => (
                    <th key={r} className="p-1 text-right font-semibold">
                      {r}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.porTipo.map((t) => (
                  <tr key={t.tipo} className="border-t border-line2">
                    <td className="p-1">{ROTULOS_TIPO_NOTA[t.tipo]}</td>
                    {colunas.map(([k]) => (
                      <td key={k} className="p-1 text-right">
                        {fmt(t[k])}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-line font-bold">
                  <td className="p-1">Total</td>
                  {colunas.map(([k]) => (
                    <td key={k} className="p-1 text-right">
                      {fmt(d.total[k])}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Bloco>
      );
    }
    case 'tempo-medio': {
      const d = dados as DadosBloco<'tempo-medio'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <NumeroGrande valor={dias(d.totalDias)} />
          <span className="text-[0.78rem] text-ink3">
            da entrada até a devolução · {plural(d.notas, 'nota devolvida', 'notas devolvidas')}
          </span>
          <BarrasH
            linhas={[
              {
                rotulo: 'Até a transferência',
                valor: d.ateTransferenciaDias ?? 0,
                texto: dias(d.ateTransferenciaDias),
              },
              {
                rotulo: 'Até a entrega',
                valor: d.ateEntregaDias ?? 0,
                texto: dias(d.ateEntregaDias),
              },
            ]}
          />
        </Bloco>
      );
    }
    case 'produtos': {
      const d = dados as DadosBloco<'produtos'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <BarrasH
            linhas={d.produtos.map((p) => ({
              rotulo: p.descricao ? `${p.codigo} · ${p.descricao}` : p.codigo,
              valor: p.notas,
            }))}
          />
        </Bloco>
      );
    }
    case 'categorias': {
      const d = dados as DadosBloco<'categorias'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <BarrasH
            cor="avaria"
            linhas={d.categorias.map((c) => ({ rotulo: c.categoria, valor: c.notas }))}
          />
        </Bloco>
      );
    }
    case 'filiais': {
      const d = dados as DadosBloco<'filiais'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <BarrasH
            cor="transf"
            linhas={d.filiais.map((f) => ({
              rotulo: f.filial,
              valor: f.transferencias,
              texto: `${f.entregues}/${f.transferencias}`,
            }))}
            vazio="Nenhuma transferência no período."
          />
          {d.filiais.length > 0 && (
            <span className="text-[0.78rem] text-ink3">entregues / transferências</span>
          )}
        </Bloco>
      );
    }
    case 'fretes': {
      const d = dados as DadosBloco<'fretes'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <div className="grid grid-cols-2 gap-2 text-[0.84rem] tabular-nums">
            <div>
              <span className="text-ink3">Cobrados</span>
              <br />
              <b>{fmt(d.cobrados.transferencias)}</b> · {formatarMoeda(d.cobrados.valorCentavos)}
            </div>
            <div>
              <span className="text-ink3">Cortesia</span>
              <br />
              <b>{fmt(d.cortesia.transferencias)}</b>
            </div>
          </div>
          <BarrasH
            cor="transf"
            linhas={d.porTipo.map((t) => ({ rotulo: t.tipoFrete, valor: t.transferencias }))}
            vazio="Nenhuma transferência no período."
          />
        </Bloco>
      );
    }
    case 'conferencia': {
      const d = dados as DadosBloco<'conferencia'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <NumeroGrande valor={pct(d.percentualConferidas)} />
          <span className="text-[0.78rem] text-ink3">
            {fmt(d.conferidas)} de{' '}
            {plural(d.total, 'transferência conferida', 'transferências conferidas')}
          </span>
          <span className="text-[0.84rem] text-ink2">
            Divergência: <b className="text-ink">{pct(d.taxaDivergencia)}</b>
          </span>
        </Bloco>
      );
    }
    case 'faltas-localizadas': {
      const d = dados as DadosBloco<'faltas-localizadas'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <BarrasH
            linhas={[
              { rotulo: 'Localizadas no CD', valor: d.localizadasNoCd },
              {
                rotulo: 'Do fornecedor',
                valor: d.faltasDoFornecedor,
                para: linkNotas({ ...filtros, tipo: 'falta' }, { aba: 'arquivadas' }),
              },
            ]}
          />
        </Bloco>
      );
    }
    case 'dia-semana': {
      const d = dados as DadosBloco<'dia-semana'>;
      return (
        <Bloco titulo={titulo} className={classe}>
          <MapaDeCalor celulas={d.celulas} />
        </Bloco>
      );
    }
  }
}
