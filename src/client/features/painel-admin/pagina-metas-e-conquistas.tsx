import { Award, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import {
  CONQUISTAS,
  IDS_CONQUISTAS,
  IDS_INDICADORES,
  INDICADORES_META,
  SIMBOLOS_COMPARACAO,
  type ComparacaoMeta,
  type IdConquista,
  type IndicadorMeta,
} from '@/shared/metas';
import { Button } from '@/client/components/ui/button';
import { Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { BlocoProdutividade } from './bloco-produtividade';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type ConfigMetas = Configuracao<'metas'>;

const classeCaixa =
  'flex h-8.5 items-center rounded-m border-(length:--border_w) border-line bg-surface pr-2 pl-2.5 focus-within:border-focus';

/**
 * Painel Admin › Produtividade e metas (requisitos §13.4 e §13.5; rodada 5, telas 4.1 e 4.2):
 * produtividade por usuário no topo, depois as metas do dashboard (verde ou vermelho, com barra)
 * e as conquistas do mês ligadas.
 */
export function PaginaMetasEConquistas() {
  const config = useConfiguracao('metas');
  const salvar = useSalvarConfiguracao('metas');
  const [rascunho, setRascunho] = useState<ConfigMetas | null>(null);

  if (config.error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {config.error.message}
      </p>
    );
  }
  if (!config.data) return <div className="h-80 animate-pulse rounded-l bg-surface" />;

  const valores = rascunho ?? config.data;
  const validado = configuracoesSchema.metas.safeParse(valores);
  const erro = validado.error?.issues[0]?.message;
  const livres = IDS_INDICADORES.filter((i) => !valores.metas.some((m) => m.indicador === i));

  const mudarMeta = (i: number, mudanca: Partial<ConfigMetas['metas'][number]>) =>
    setRascunho({
      ...valores,
      metas: valores.metas.map((m, j) => (j === i ? { ...m, ...mudanca } : m)),
    });
  const mudarConquista = (
    id: IdConquista,
    mudanca: Partial<ConfigMetas['conquistas'][IdConquista]>,
  ) =>
    setRascunho({
      ...valores,
      conquistas: { ...valores.conquistas, [id]: { ...valores.conquistas[id], ...mudanca } },
    });

  async function gravar() {
    if (!validado.success) return;
    await salvar.mutateAsync(validado.data);
    setRascunho(null);
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Produtividade e metas</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Quem fez o quê no período, as metas do dashboard e as conquistas do mês.
          </p>
        </div>
        <div className="flex gap-2">
          {rascunho && (
            <Button variant="ghost" onClick={() => setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!rascunho || !validado.success || salvar.isPending}
            onClick={() => void gravar().catch(() => null)}
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
      {(erro || salvar.error) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {erro ?? salvar.error?.message}
        </p>
      )}

      <div className="mt-5">
        <BlocoProdutividade />
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section
          aria-label="Metas"
          className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-3"
        >
          <div className="mb-2 flex items-center justify-between">
            <h3 className="t-h3">Metas</h3>
            {livres.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setRascunho({
                    ...valores,
                    metas: [
                      ...valores.metas,
                      { indicador: livres[0], comparacao: 'max', valor: 0, ligada: true },
                    ],
                  })
                }
              >
                <Plus aria-hidden />
                Nova meta
              </Button>
            )}
          </div>
          <ul>
            {valores.metas.map((m, i) => {
              const { unidade } = INDICADORES_META[m.indicador];
              return (
                <li
                  key={m.indicador}
                  className="grid grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_auto_auto] items-center gap-2 border-b border-line2 py-2 text-[0.875rem] last:border-b-0"
                >
                  <Selecao
                    aria-label="Indicador"
                    value={m.indicador}
                    onChange={(e) => mudarMeta(i, { indicador: e.target.value as IndicadorMeta })}
                    className="h-8.5 font-semibold"
                  >
                    {IDS_INDICADORES.filter((x) => x === m.indicador || livres.includes(x)).map(
                      (x) => (
                        <option key={x} value={x}>
                          {INDICADORES_META[x].rotulo}
                        </option>
                      ),
                    )}
                  </Selecao>
                  <Selecao
                    aria-label={`Comparação · ${INDICADORES_META[m.indicador].rotulo}`}
                    value={m.comparacao}
                    onChange={(e) => mudarMeta(i, { comparacao: e.target.value as ComparacaoMeta })}
                    className="h-8.5"
                  >
                    {(['max', 'min'] as const).map((c) => (
                      <option key={c} value={c}>
                        {SIMBOLOS_COMPARACAO[c]}
                      </option>
                    ))}
                  </Selecao>
                  <div className={classeCaixa}>
                    <input
                      type="number"
                      min={0}
                      max={unidade === '%' ? 100 : undefined}
                      aria-label={`Valor · ${INDICADORES_META[m.indicador].rotulo}`}
                      value={m.valor}
                      onChange={(e) => mudarMeta(i, { valor: Number(e.target.value) })}
                      className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none"
                    />
                    <span className="text-[0.8rem] text-ink3">{unidade}</span>
                  </div>
                  <Interruptor
                    aria-label={`Meta ligada · ${INDICADORES_META[m.indicador].rotulo}`}
                    checked={m.ligada}
                    onCheckedChange={(ligada) => mudarMeta(i, { ligada })}
                  />
                  <button
                    type="button"
                    aria-label={`Excluir meta · ${INDICADORES_META[m.indicador].rotulo}`}
                    onClick={() =>
                      setRascunho({ ...valores, metas: valores.metas.filter((_, j) => j !== i) })
                    }
                    className="grid size-8 place-items-center rounded-m text-ink3 hover:bg-surface2 hover:text-err"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[0.8rem] text-ink3">
            O indicador fica verde ou vermelho no dashboard e no Modo TV.
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line2 pt-3 text-[0.875rem]">
            <label htmlFor="prazo-vencendo">
              <b>Prazo vencendo</b>
              <small className="block text-[0.78rem] text-ink3">
                Bloco do dashboard: notas que passam do prazo nos próximos dias
              </small>
            </label>
            <div className={`${classeCaixa} w-28`}>
              <input
                id="prazo-vencendo"
                type="number"
                min={1}
                max={30}
                value={valores.prazoVencendoDias}
                onChange={(e) =>
                  setRascunho({ ...valores, prazoVencendoDias: Number(e.target.value) })
                }
                className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none"
              />
              <span className="text-[0.8rem] text-ink3">dias</span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line2 pt-3 text-[0.875rem]">
            <label htmlFor="prazo-cumprido">
              <b>Prazo cumprido</b>
              <small className="block text-[0.78rem] text-ink3">
                Ficha do fornecedor: fica verde a partir desta porcentagem
              </small>
            </label>
            <div className={`${classeCaixa} w-28`}>
              <input
                id="prazo-cumprido"
                type="number"
                min={0}
                max={100}
                value={valores.prazoCumpridoMinimo}
                onChange={(e) =>
                  setRascunho({ ...valores, prazoCumpridoMinimo: Number(e.target.value) })
                }
                className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none"
              />
              <span className="text-[0.8rem] text-ink3">%</span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line2 pt-3 text-[0.875rem]">
            <label htmlFor="falta-pouco">
              <b>Falta pouco</b>
              <small className="block text-[0.78rem] text-ink3">
                Modo TV: meta fora até esta porcentagem do valor da meta
              </small>
            </label>
            <div className={`${classeCaixa} w-28`}>
              <input
                id="falta-pouco"
                type="number"
                min={1}
                max={100}
                value={valores.faltaPoucoPercentual}
                onChange={(e) =>
                  setRascunho({ ...valores, faltaPoucoPercentual: Number(e.target.value) })
                }
                className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none"
              />
              <span className="text-[0.8rem] text-ink3">%</span>
            </div>
          </div>
        </section>

        <section
          aria-label="Conquistas do mês"
          className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-3"
        >
          <h3 className="t-h3 mb-2">Conquistas do mês</h3>
          <ul>
            {IDS_CONQUISTAS.map((id) => {
              const c = CONQUISTAS[id];
              const v = valores.conquistas[id];
              return (
                <li
                  key={id}
                  className="flex items-center gap-3 border-b border-line2 py-2 text-[0.875rem] last:border-b-0"
                >
                  <span className="grid size-7.5 shrink-0 place-items-center rounded-full bg-navy text-sideactink">
                    <Award aria-hidden className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b>{c.titulo}</b>
                    <div className="text-[0.78rem] text-ink3">{c.descricao}</div>
                  </div>
                  {c.unidade && (
                    <div className={`${classeCaixa} w-24`}>
                      <input
                        type="number"
                        min={0}
                        aria-label={`Valor · ${c.titulo}`}
                        value={v.valor ?? 0}
                        onChange={(e) => mudarConquista(id, { valor: Number(e.target.value) })}
                        className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none"
                      />
                      <span className="text-[0.8rem] text-ink3">{c.unidade}</span>
                    </div>
                  )}
                  <Interruptor
                    aria-label={`Conquista ligada · ${c.titulo}`}
                    checked={v.ligada}
                    onCheckedChange={(ligada) => mudarConquista(id, { ligada })}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </section>
  );
}
