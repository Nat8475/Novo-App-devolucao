import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { Button } from '@/client/components/ui/button';
import { Entrada } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type TipoFrete = Configuracao<'tiposFrete'>['tipos'][number];

/** Move um item da lista uma posição para cima (-1) ou para baixo (+1). */
function mover<T>(lista: T[], i: number, passo: -1 | 1): T[] {
  const j = i + passo;
  if (j < 0 || j >= lista.length) return lista;
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  return nova;
}

/**
 * Painel Admin › Listas editáveis (requisitos §17; rodada 3c, "Listas e campos"): motivos da
 * baixa para venda e tipos de frete da transferência (exige valor; cobrado ou grátis).
 */
export function PaginaListasEditaveis() {
  const motivos = useConfiguracao('motivosVenda');
  const fretes = useConfiguracao('tiposFrete');
  const salvarMotivos = useSalvarConfiguracao('motivosVenda');
  const salvarFretes = useSalvarConfiguracao('tiposFrete');
  const [rascunhoMotivos, setRascunhoMotivos] = useState<string[] | null>(null);
  const [rascunhoFretes, setRascunhoFretes] = useState<TipoFrete[] | null>(null);

  const erroLeitura = motivos.error ?? fretes.error;
  if (erroLeitura) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {erroLeitura.message}
      </p>
    );
  }
  if (!motivos.data || !fretes.data) {
    return <div className="h-80 animate-pulse rounded-l bg-surface" />;
  }

  const listaMotivos = rascunhoMotivos ?? motivos.data.motivos;
  const listaFretes = rascunhoFretes ?? fretes.data.tipos;
  const validoMotivos = configuracoesSchema.motivosVenda.safeParse({ motivos: listaMotivos });
  const validoFretes = configuracoesSchema.tiposFrete.safeParse({ tipos: listaFretes });
  const problema =
    validoMotivos.error?.issues[0]?.message ?? validoFretes.error?.issues[0]?.message ?? null;
  const mudou = rascunhoMotivos !== null || rascunhoFretes !== null;
  const salvando = salvarMotivos.isPending || salvarFretes.isPending;
  const erroSalvar = salvarMotivos.error ?? salvarFretes.error;

  function desfazer() {
    setRascunhoMotivos(null);
    setRascunhoFretes(null);
  }

  async function gravar() {
    if (!validoMotivos.success || !validoFretes.success) return;
    if (rascunhoMotivos) await salvarMotivos.mutateAsync(validoMotivos.data);
    if (rascunhoFretes) await salvarFretes.mutateAsync(validoFretes.data);
    desfazer();
  }

  function mudarFrete(i: number, mudanca: Partial<TipoFrete>) {
    setRascunhoFretes(listaFretes.map((t, k) => (k === i ? { ...t, ...mudanca } : t)));
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Listas editáveis</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Listas usadas nas telas de venda e de transferência.
          </p>
        </div>
        <div className="flex gap-2">
          {mudou && (
            <Button variant="ghost" onClick={desfazer}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!mudou || problema !== null || salvando}
            onClick={() => void gravar().catch(() => null)}
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
      {(problema || erroSalvar) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {problema ?? erroSalvar?.message}
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        <Cartao
          titulo="Motivos de venda"
          dica="Aparecem na baixa para venda. Vendas já registradas guardam o motivo como estava."
          aoAdicionar={() => setRascunhoMotivos([...listaMotivos, ''])}
          rotuloAdicionar="Adicionar motivo"
        >
          {listaMotivos.map((motivo, i) => (
            <Linha
              key={i}
              rotulo={`Motivo ${i + 1}`}
              total={listaMotivos.length}
              indice={i}
              aoMover={(passo) => setRascunhoMotivos(mover(listaMotivos, i, passo))}
              aoRemover={() => setRascunhoMotivos(listaMotivos.filter((_, k) => k !== i))}
            >
              <Entrada
                aria-label={`Motivo ${i + 1}`}
                value={motivo}
                maxLength={80}
                onChange={(e) =>
                  setRascunhoMotivos(listaMotivos.map((m, k) => (k === i ? e.target.value : m)))
                }
              />
            </Linha>
          ))}
        </Cartao>

        <Cartao
          titulo="Tipos de frete"
          dica="Escolhidos na transferência. “Exige valor” pede o frete calculado; “Cobrado” conta no relatório por tipo de frete."
          aoAdicionar={() =>
            setRascunhoFretes([...listaFretes, { nome: '', exigeValor: false, cobrado: true }])
          }
          rotuloAdicionar="Adicionar tipo"
        >
          {listaFretes.map((tipo, i) => (
            <Linha
              key={i}
              rotulo={`Tipo de frete ${i + 1}`}
              total={listaFretes.length}
              indice={i}
              aoMover={(passo) => setRascunhoFretes(mover(listaFretes, i, passo))}
              aoRemover={() => setRascunhoFretes(listaFretes.filter((_, k) => k !== i))}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Entrada
                  aria-label={`Tipo de frete ${i + 1}`}
                  className="min-w-40 flex-1"
                  value={tipo.nome}
                  maxLength={40}
                  onChange={(e) => mudarFrete(i, { nome: e.target.value })}
                />
                <label className="flex items-center gap-2 text-[0.84rem] text-ink2">
                  <Interruptor
                    checked={tipo.exigeValor}
                    onCheckedChange={(v) => mudarFrete(i, { exigeValor: v })}
                  />
                  Exige valor
                </label>
                <label className="flex items-center gap-2 text-[0.84rem] text-ink2">
                  <Interruptor
                    checked={tipo.cobrado}
                    onCheckedChange={(v) => mudarFrete(i, { cobrado: v })}
                  />
                  {tipo.cobrado ? 'Cobrado' : 'Grátis'}
                </label>
              </div>
            </Linha>
          ))}
        </Cartao>
      </div>
    </section>
  );
}

function Cartao({
  titulo,
  dica,
  aoAdicionar,
  rotuloAdicionar,
  children,
}: {
  titulo: string;
  dica: string;
  aoAdicionar: () => void;
  rotuloAdicionar: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="t-h3 text-title">{titulo}</h3>
        <Button variant="ghost" size="sm" onClick={aoAdicionar}>
          <Plus aria-hidden />
          {rotuloAdicionar}
        </Button>
      </div>
      <p className="mt-1 text-[0.8rem] text-ink3">{dica}</p>
      <ul className="mt-2">{children}</ul>
    </section>
  );
}

function Linha({
  rotulo,
  indice,
  total,
  aoMover,
  aoRemover,
  children,
}: {
  rotulo: string;
  indice: number;
  total: number;
  aoMover: (passo: -1 | 1) => void;
  aoRemover: () => void;
  children: ReactNode;
}) {
  const classeIcone =
    'grid size-ctl-s shrink-0 place-items-center rounded-m text-ink3 hover:bg-surface2 hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent';
  return (
    <li className="flex items-center gap-2 border-b border-line2 py-2.5 last:border-b-0">
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label={`Subir ${rotulo.toLowerCase()}`}
        className={classeIcone}
        disabled={indice === 0}
        onClick={() => aoMover(-1)}
      >
        <ArrowUp aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Descer ${rotulo.toLowerCase()}`}
        className={classeIcone}
        disabled={indice === total - 1}
        onClick={() => aoMover(1)}
      >
        <ArrowDown aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Remover ${rotulo.toLowerCase()}`}
        className={classeIcone}
        disabled={total === 1}
        onClick={aoRemover}
      >
        <Trash2 aria-hidden className="size-4" />
      </button>
    </li>
  );
}
