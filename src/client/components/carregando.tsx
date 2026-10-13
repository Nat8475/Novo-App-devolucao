import { LoaderCircle } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/client/lib/utils';
import './carregando.css';

/** Depois de quanto tempo carregando aparece o aviso "Está demorando…" (rodada 8, tela 5). */
const DEMORA_MS = 8000;

/** Uma barra do esqueleto. Tamanho e cantos pelas classes (padrão: 12 px de altura). */
export function Esqueleto({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden className={cn('esqueleto h-3 rounded-s', className)} style={style} />;
}

type PropsCarregando = {
  /** O que está carregando, para o leitor de tela (ex.: "Carregando os fornecedores…"). */
  rotulo?: string;
  /** Texto do aviso que aparece se demorar; `false` para não mostrar. */
  avisoDemora?: string | false;
  className?: string;
};

/**
 * Região de carregamento (design.md §13, "Carregando"): o esqueleto no formato da tela, o texto
 * para o leitor de tela e, se demorar, o aviso de conexão lenta.
 */
export function Carregando({
  rotulo = 'Carregando…',
  avisoDemora = 'Está demorando mais que o normal. A conexão pode estar lenta.',
  className,
  children,
}: PropsCarregando & { children: ReactNode }) {
  const demorou = useDemorou(DEMORA_MS);
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{rotulo}</span>
      <div aria-hidden>{children}</div>
      {avisoDemora && demorou && (
        <p className="mt-2.5 flex items-center gap-2.5 px-1 text-[0.84rem] text-ink2">
          <LoaderCircle aria-hidden className="esqueleto-girar size-4 shrink-0" />
          {avisoDemora}
        </p>
      )}
    </div>
  );
}

function useDemorou(ms: number) {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setDemorou(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return demorou;
}

/**
 * Linhas de tabela (rodada 8, "Notas · carregando"): a primeira coluna com nome e detalhe, as
 * outras com uma barra e a última como etiqueta. Vai dentro da caixa da tabela, embaixo do
 * cabeçalho.
 */
export function CarregandoTabela({
  colunas = 5,
  linhas = 5,
  ...props
}: PropsCarregando & { colunas?: number; linhas?: number }) {
  const grade: CSSProperties = {
    gridTemplateColumns: `minmax(0,1.6fr) repeat(${Math.max(colunas - 1, 0)}, minmax(0,1fr))`,
  };
  return (
    <Carregando {...props}>
      {Array.from({ length: linhas }, (_, i) => (
        <div
          key={i}
          style={grade}
          className="grid items-center gap-3.5 border-b border-line2 px-(--cell-x) py-4 last:border-0"
        >
          <div className="flex flex-col gap-1.5">
            <Esqueleto className="w-4/5" />
            <Esqueleto className="h-2.25 w-1/2" />
          </div>
          {Array.from({ length: colunas - 1 }, (_, j) =>
            j === colunas - 2 ? (
              <Esqueleto key={j} className="h-5.5 w-20 rounded-full" />
            ) : (
              <Esqueleto key={j} className={j % 2 ? 'w-3/5' : 'w-4/5'} />
            ),
          )}
        </div>
      ))}
    </Carregando>
  );
}

/** Cartões (rodada 8, "Dashboard · carregando"): título, número e linhas, no formato da grade. */
export function CarregandoCartoes({
  quantidade = 2,
  linhas = 4,
  className,
  ...props
}: PropsCarregando & { quantidade?: number; linhas?: number }) {
  return (
    <Carregando {...props}>
      <div className={cn('grid gap-4 xl:grid-cols-2', className)}>
        {Array.from({ length: quantidade }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
          >
            <div className="flex items-center gap-3">
              <Esqueleto className="size-9 rounded-m" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Esqueleto className="h-4 w-2/5" />
                <Esqueleto className="h-2.25 w-1/4" />
              </div>
            </div>
            {Array.from({ length: linhas }, (_, j) => (
              <div key={j} className="flex items-center justify-between gap-4 py-1">
                <Esqueleto className={j % 2 ? 'w-1/3' : 'w-2/5'} />
                <Esqueleto className="w-1/5" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Carregando>
  );
}

/** Formulário: rótulo e campo, um embaixo do outro, e o botão de salvar. */
export function CarregandoFormulario({
  campos = 4,
  className,
  ...props
}: PropsCarregando & { campos?: number }) {
  return (
    <Carregando {...props}>
      <div
        className={cn(
          'flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5',
          className,
        )}
      >
        <Esqueleto className="h-5 w-1/3" />
        {Array.from({ length: campos }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Esqueleto className="h-2.5 w-1/4" />
            <Esqueleto className="h-ctl w-full rounded-m" />
          </div>
        ))}
        <Esqueleto className="h-ctl w-32 rounded-m" />
      </div>
    </Carregando>
  );
}
