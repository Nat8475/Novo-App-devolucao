import { useState } from 'react';
import { PERIODOS_DASHBOARD, ROTULOS_PERIODO, type PeriodoDashboard } from '@/shared/dashboard';
import { Avatar } from '@/client/components/avatar';
import { Selecao } from '@/client/components/ui/campo';
import { Bloco, Legenda } from '@/client/features/dashboard/graficos';
import { useProdutividade } from '@/client/features/dashboard/usar-dashboard';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/**
 * Produtividade por usuário (requisitos §13.5; rodada 5, tela 4.2): quem lançou, transferiu e
 * conferiu no período. Fica no topo de Painel Admin › Produtividade e metas; o consumo dos
 * serviços fica nos cartões de Integrações.
 */
export function BlocoProdutividade() {
  const [periodo, setPeriodo] = useState<PeriodoDashboard>('mes-atual');
  const { data: dados, error } = useProdutividade(periodo);
  const maximo = Math.max(
    1,
    ...(dados?.usuarios ?? []).map((u) => u.lancadas + u.transferidas + u.conferidas),
  );
  return (
    <Bloco
      titulo={`Produtividade · ${dados?.rotulo ?? ROTULOS_PERIODO[periodo].toLowerCase()}`}
      acao={
        <div className="flex flex-wrap items-center gap-3">
          <Legenda
            itens={[
              { nome: 'Lançadas', cor: 'bg-primary' },
              { nome: 'Transferidas', cor: 'bg-transf' },
              { nome: 'Conferidas', cor: 'bg-avaria' },
            ]}
          />
          <Selecao
            aria-label="Período da produtividade"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as PeriodoDashboard)}
            className="h-ctl-s w-auto text-[0.84rem]"
          >
            {PERIODOS_DASHBOARD.map((p) => (
              <option key={p} value={p}>
                {ROTULOS_PERIODO[p]}
              </option>
            ))}
          </Selecao>
        </div>
      }
    >
      {error ? (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      ) : !dados ? (
        <div className="h-24 animate-pulse rounded-m bg-surface2" />
      ) : dados.usuarios.length === 0 ? (
        <p className="text-[0.84rem] text-ink3">
          Ninguém lançou, transferiu ou conferiu no período.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[0.84rem] tabular-nums">
            <thead>
              <tr className="t-label text-ink3">
                <th className="p-1 text-left font-semibold">Usuário</th>
                <th className="p-1 text-right font-semibold">Lançadas</th>
                <th className="p-1 text-right font-semibold">Transferidas</th>
                <th className="p-1 text-right font-semibold">Conferidas</th>
                <th className="w-2/5 p-1">
                  <span className="sr-only">Gráfico</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {dados.usuarios.map((u) => (
                <tr key={u.id} className="border-t border-line2">
                  <td className="p-1">
                    <span className="flex items-center gap-2">
                      <Avatar nome={u.nome} fotoUrl={u.fotoUrl} className="size-6.5" />
                      <b>{u.nome}</b>
                    </span>
                  </td>
                  <td className="p-1 text-right">{fmt(u.lancadas)}</td>
                  <td className="p-1 text-right">{fmt(u.transferidas)}</td>
                  <td className="p-1 text-right">{fmt(u.conferidas)}</td>
                  <td className="p-1">
                    <div className="flex h-3 overflow-hidden rounded-[4px] bg-line2" aria-hidden>
                      <span
                        className="bg-primary"
                        style={{ width: `${(u.lancadas / maximo) * 100}%` }}
                      />
                      <span
                        className="bg-transf"
                        style={{ width: `${(u.transferidas / maximo) * 100}%` }}
                      />
                      <span
                        className="bg-avaria"
                        style={{ width: `${(u.conferidas / maximo) * 100}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Bloco>
  );
}
