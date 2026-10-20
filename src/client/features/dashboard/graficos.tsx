import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/client/lib/utils';

/**
 * Gráficos do dashboard em SVG/HTML próprios, com os tokens do tema (rodada 5): barras
 * horizontais, linhas de 12 meses, colunas e mapa de calor. Sem biblioteca de gráficos.
 */

/** Cartão de um bloco (rodada 5, `.blk`), com título e link "Ver". */
export function Bloco({
  titulo,
  acao,
  className,
  children,
}: {
  titulo: string;
  acao?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className={cn(
        'flex min-w-0 flex-col gap-2.5 rounded-l border-(length:--border_w) border-line bg-surface px-4 py-3.5',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-[0.95rem] font-semibold tracking-[0.06em] text-ink2 uppercase">
          {titulo}
        </h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Link pequeno do cabeçalho do bloco ("Ver notas"). */
export function LinkMais({ para, children }: { para: string; children: ReactNode }) {
  return (
    <Link to={para} className="text-[0.78rem] font-semibold text-info no-underline hover:underline">
      {children}
    </Link>
  );
}

/** Número grande clicável (abre a lista que forma o número). */
export function NumeroGrande({
  valor,
  para,
  sufixo,
  erro,
  pequeno,
}: {
  valor: ReactNode;
  para?: string;
  sufixo?: string;
  erro?: boolean;
  pequeno?: boolean;
}) {
  const classe = cn(
    'font-display leading-none font-bold tabular-nums no-underline',
    pequeno ? 'text-[2rem]' : 'text-[2.5rem]',
    erro ? 'text-err' : 'text-title',
    para && 'hover:underline hover:decoration-2',
  );
  const conteudo = (
    <>
      {valor}
      {sufixo && <small className="ml-1 text-base font-semibold text-ink3">{sufixo}</small>}
    </>
  );
  return para ? (
    <Link to={para} className={classe}>
      {conteudo}
    </Link>
  ) : (
    <span className={classe}>{conteudo}</span>
  );
}

const COR_BARRA = {
  primary: 'bg-primary',
  avaria: 'bg-avaria',
  transf: 'bg-transf',
  ok: 'bg-ok',
  err: 'bg-err',
} as const;

/** Barras horizontais com rótulo e número (rodada 5, `.hb`). */
export function BarrasH({
  linhas,
  cor = 'primary',
  vazio = 'Nada no período.',
}: {
  linhas: { rotulo: string; valor: number; para?: string; texto?: string }[];
  cor?: keyof typeof COR_BARRA;
  vazio?: string;
}) {
  if (!linhas.length) return <p className="text-[0.84rem] text-ink3">{vazio}</p>;
  const maximo = Math.max(1, ...linhas.map((l) => l.valor));
  return (
    <div className="flex flex-col gap-1.5">
      {linhas.map((l) => (
        <div
          key={l.rotulo}
          className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_4rem] items-center gap-2.5 text-[0.8rem] text-ink2 tabular-nums"
        >
          <span className="truncate" title={l.rotulo}>
            {l.rotulo}
          </span>
          <span className="h-3 overflow-hidden rounded-[4px] bg-line2">
            <span
              className={cn('block h-full rounded-[4px]', COR_BARRA[cor])}
              style={{ width: `${(l.valor / maximo) * 100}%` }}
            />
          </span>
          {l.para ? (
            <Link
              to={l.para}
              className="text-right font-bold text-ink no-underline hover:underline"
            >
              {l.texto ?? l.valor.toLocaleString('pt-BR')}
            </Link>
          ) : (
            <b className="text-right text-ink">{l.texto ?? l.valor.toLocaleString('pt-BR')}</b>
          )}
        </div>
      ))}
    </div>
  );
}

/** Linhas de 12 meses (tendência: entradas × saídas). */
export function GraficoLinhas({
  rotulos,
  series,
}: {
  rotulos: string[];
  series: { nome: string; cor: 'primary' | 'red'; valores: number[] }[];
}) {
  const [l, r, t, b] = [34, 754, 8, 128];
  const maximo = Math.max(1, ...series.flatMap((s) => s.valores));
  const x = (i: number) => l + (rotulos.length > 1 ? ((r - l) * i) / (rotulos.length - 1) : 0);
  const y = (v: number) => b - ((b - t) * v) / maximo;
  const grade = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maximo * f));
  const descricao = series
    .map((s) => `${s.nome}: ${s.valores.map((v, i) => `${rotulos[i]} ${v}`).join(', ')}`)
    .join('. ');
  return (
    <svg width="100%" viewBox="0 0 760 150" role="img" aria-label={descricao}>
      {grade.map((v) => (
        <g key={v}>
          <line x1={l} x2={r} y1={y(v)} y2={y(v)} className="stroke-line2" />
          <text x={l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" className="fill-ink3">
            {v}
          </text>
        </g>
      ))}
      {rotulos.map((rotulo, i) => (
        <text key={i} x={x(i)} y={145} textAnchor="middle" fontSize="10" className="fill-ink3">
          {rotulo}
        </text>
      ))}
      {series.map((s) => (
        <g key={s.nome} className={s.cor === 'primary' ? 'text-primary' : 'text-red'}>
          <polyline
            points={s.valores.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {s.valores.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="currentColor" />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Legenda pequena (quadradinho de cor + nome). */
export function Legenda({ itens }: { itens: { nome: string; cor: string }[] }) {
  return (
    <div className="flex gap-3.5 text-[0.78rem] text-ink2">
      {itens.map((i) => (
        <span key={i.nome} className="inline-flex items-center gap-1.5">
          <i className={cn('inline-block size-2.5 rounded-[2px]', i.cor)} />
          {i.nome}
        </span>
      ))}
    </div>
  );
}

/** Colunas verticais (agenda da semana, devoluções por mês). */
export function Colunas({
  colunas,
  destaque,
  cor = 'bg-transf',
}: {
  colunas: { rotulo: string; valor: number }[];
  destaque?: number;
  cor?: string;
}) {
  const maximo = Math.max(1, ...colunas.map((c) => c.valor));
  return (
    <div
      className="grid h-24 items-end gap-1 text-center text-[0.72rem] text-ink3"
      style={{ gridTemplateColumns: `repeat(${colunas.length}, minmax(0, 1fr))` }}
    >
      {colunas.map((c, i) => (
        <div
          key={i}
          className={cn(
            'flex flex-col items-center gap-0.5',
            i === destaque && 'font-bold text-ink',
          )}
        >
          <i
            className={cn('block w-full rounded-[4px]', cor, !c.valor && 'opacity-25')}
            style={{ height: `${Math.max(3, (c.valor / maximo) * 56)}px` }}
          />
          {c.rotulo}
          <b className="text-ink tabular-nums">{c.valor}</b>
        </div>
      ))}
    </div>
  );
}

/** Barra de progresso (metas, consumo). */
export function Progresso({
  fracao,
  tom,
  rotulo,
}: {
  fracao: number;
  tom: 'ok' | 'err' | 'neutro';
  rotulo: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fracao * 100)}
      className="h-2 overflow-hidden rounded-full bg-line2"
    >
      <span
        className={cn(
          'block h-full',
          tom === 'ok' ? 'bg-ok' : tom === 'err' ? 'bg-err' : 'bg-ink3',
        )}
        style={{ width: `${Math.min(1, Math.max(0, fracao)) * 100}%` }}
      />
    </div>
  );
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Mapa de calor das entradas por dia da semana e hora (Brasília). */
export function MapaDeCalor({
  celulas,
}: {
  celulas: { dia: number; hora: number; notas: number }[];
}) {
  const maximo = Math.max(1, ...celulas.map((c) => c.notas));
  const valor = (dia: number, hora: number) =>
    celulas.find((c) => c.dia === dia && c.hora === hora)?.notas ?? 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0.5 text-[0.7rem] text-ink3">
        <thead>
          <tr>
            <th />
            {Array.from({ length: 24 }, (_, h) => (
              <th key={h} className="font-normal">
                {h % 3 === 0 ? h : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DIAS.map((nome, d) => (
            <tr key={nome}>
              <th className="pr-1 text-left font-normal">{nome}</th>
              {Array.from({ length: 24 }, (_, h) => {
                const n = valor(d, h);
                return (
                  <td
                    key={h}
                    title={`${nome} ${h}h: ${n} ${n === 1 ? 'nota' : 'notas'}`}
                    className="h-4 min-w-3 rounded-[3px] bg-line2"
                  >
                    {n > 0 && (
                      <span
                        className="block size-full rounded-[3px] bg-primary"
                        style={{ opacity: 0.2 + 0.8 * (n / maximo) }}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
