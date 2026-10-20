import { useState } from 'react';
import { PERIODOS_DASHBOARD, ROTULOS_PERIODO, type PeriodoDashboard } from '@/shared/dashboard';
import { formatarMoeda, formatarTamanho } from '@/shared/formatacao';
import { Avatar } from '@/client/components/avatar';
import { Selecao } from '@/client/components/ui/campo';
import { Bloco, Legenda, Progresso } from '@/client/features/dashboard/graficos';
import { useConsumo, useProdutividade } from '@/client/features/dashboard/usar-dashboard';
import { AVISO_ARMAZENAMENTO } from '@/shared/armazenamento';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/**
 * Painel Admin › Produtividade e consumo (requisitos §13.5; rodada 5, tela 4.2): quem fez o quê
 * no período e quanto o sistema está usando dos serviços.
 */
export function PaginaProdutividadeEConsumo() {
  const [periodo, setPeriodo] = useState<PeriodoDashboard>('mes-atual');
  const produtividade = useProdutividade(periodo);
  const consumo = useConsumo();
  const erro = produtividade.error ?? consumo.error;

  return (
    <section>
      <h2 className="t-h2 text-title">Produtividade e consumo</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Só no Painel Admin: quem fez o quê e quanto o sistema está usando dos serviços.
      </p>
      {erro && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {erro.message}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3.5">
        <Produtividade periodo={periodo} aoMudar={setPeriodo} dados={produtividade.data} />
        {consumo.data ? (
          <Consumo dados={consumo.data} />
        ) : (
          <div className="h-40 animate-pulse rounded-l bg-surface" />
        )}
      </div>
    </section>
  );
}

function Produtividade({
  periodo,
  aoMudar,
  dados,
}: {
  periodo: PeriodoDashboard;
  aoMudar: (p: PeriodoDashboard) => void;
  dados: ReturnType<typeof useProdutividade>['data'];
}) {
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
            onChange={(e) => aoMudar(e.target.value as PeriodoDashboard)}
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
      {!dados ? (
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

function Medidor({
  titulo,
  dica,
  principal,
  detalhe,
  fracao,
}: {
  titulo: string;
  dica: string;
  principal: string;
  detalhe: string;
  fracao: number | null;
}) {
  return (
    <Bloco
      titulo={titulo}
      className="col-span-2 md:col-span-1"
      acao={<span className="text-[0.78rem] text-ink3">{dica}</span>}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.9rem]">
        <b className="tabular-nums">{principal}</b>
        <span className="text-[0.78rem] text-ink3">{detalhe}</span>
      </div>
      {fracao != null && (
        <Progresso
          fracao={fracao}
          tom={fracao >= AVISO_ARMAZENAMENTO ? 'err' : 'ok'}
          rotulo={`${titulo}: ${Math.round(fracao * 100)}% do limite`}
        />
      )}
    </Bloco>
  );
}

function Consumo({ dados }: { dados: NonNullable<ReturnType<typeof useConsumo>['data']> }) {
  const { meuDanfe, emails, armazenamento, pdfs } = dados;
  const pico = emails.pico
    ? `pico ${fmt(emails.pico.emails)} em ${emails.pico.dia.slice(8, 10)}/${emails.pico.dia.slice(5, 7)}`
    : 'nenhum enviado no mês';
  return (
    <div className="grid grid-cols-2 gap-3">
      <Medidor
        titulo="Meu DANFE"
        dica={`no mês · ${formatarMoeda(meuDanfe.custoUnitarioCentavos)} cada`}
        principal={`${fmt(meuDanfe.cobradas)} ${meuDanfe.cobradas === 1 ? 'consulta paga' : 'consultas pagas'}`}
        detalhe={`${formatarMoeda(meuDanfe.custoCentavos)} · ${fmt(meuDanfe.consultas)} no total`}
        fracao={null}
      />
      <Medidor
        titulo="E-mails"
        dica="limite diário do Gmail"
        principal={`${fmt(emails.hoje)} de ${fmt(emails.limiteDiario)} hoje`}
        detalhe={pico}
        fracao={emails.hoje / emails.limiteDiario}
      />
      <Medidor
        titulo="Armazenamento"
        dica={`aviso a partir de ${Math.round(AVISO_ARMAZENAMENTO * 100)}%`}
        principal={`${formatarTamanho(armazenamento.bytes)} de ${formatarTamanho(armazenamento.limiteBytes)}`}
        detalhe={`fotos ${formatarTamanho(armazenamento.fotosBytes)} · PDFs ${formatarTamanho(armazenamento.pdfsBytes)}`}
        fracao={armazenamento.bytes / armazenamento.limiteBytes}
      />
      <Medidor
        titulo="PDFs de relatório"
        dica="gerador principal"
        principal={`${fmt(pdfs.principal)} no mês · ${pdfs.minutosNavegadorHoje.toLocaleString('pt-BR')} de ${pdfs.limiteMinutosDia} min hoje`}
        detalhe={`${fmt(pdfs.reserva)} no reserva (PDFShift) de ${pdfs.limiteReserva}`}
        fracao={pdfs.minutosNavegadorHoje / pdfs.limiteMinutosDia}
      />
    </div>
  );
}
