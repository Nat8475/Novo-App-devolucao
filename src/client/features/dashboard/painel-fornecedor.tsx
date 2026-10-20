import { ChevronRight, FileText } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { linkNotas } from '@/shared/dashboard';
import { formatarCnpj } from '@/shared/cnpj';
import { formatarMoeda } from '@/shared/formatacao';
import { ROTULOS_STATUS_TRANSFERENCIA, diaCurto } from '@/shared/transferencias';
import { Situacao } from '@/client/components/situacao';
import { Button } from '@/client/components/ui/button';
import { RequerPermissao } from '@/client/features/acesso/requer-permissao';
import { cn } from '@/client/lib/utils';
import { Bloco, BarrasH, Colunas, LinkMais, NumeroGrande, Progresso } from './graficos';
import { useFichaFornecedor } from './usar-dashboard';

/** Ficha do fornecedor (requisitos §13.3; rodada 5, tela 4), aberta pelo cadastro e pelo ranking. */
export function PaginaPainelFornecedor() {
  return (
    <RequerPermissao permissao={['consultar', 'cadastrarFornecedores']}>
      <PainelFornecedor />
    </RequerPermissao>
  );
}

const dias = (n: number | null) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

function PainelFornecedor() {
  const id = Number(useParams().id);
  const { data, error } = useFichaFornecedor(id);
  if (error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!data) return <div className="h-80 animate-pulse rounded-l bg-surface" />;

  const { fornecedor: f, emAberto: a } = data;
  const total = a.pendentes + a.emTransferencia + a.arquivadas;
  const diferenca =
    data.tempoMedioDias != null && data.tempoMedioGeralDias != null
      ? data.tempoMedioDias - data.tempoMedioGeralDias
      : null;
  const meta = [
    formatarCnpj(f.cnpj),
    f.filial,
    f.comerciais.length ? `Comercial: ${f.comerciais.join(', ')}` : null,
    f.prazoProprio ? `prazo próprio de ${f.prazoProprio} dias` : null,
  ].filter(Boolean);

  return (
    <section>
      <nav aria-label="Trilha" className="flex items-center gap-1.5 text-[0.84rem] text-ink3">
        <Link to="/fornecedores" className="text-ink2 no-underline hover:text-ink">
          Fornecedores
        </Link>
        <ChevronRight aria-hidden className="size-3.5" />
        <span className="truncate">{f.razaoSocial}</span>
      </nav>
      <div className="mt-2 mb-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="t-display truncate text-title">{f.razaoSocial}</h1>
          <p className="mt-1.5 text-[0.9rem] text-ink2 tabular-nums">{meta.join(' · ')}</p>
        </div>
        <Button asChild variant="secondary">
          <Link to={`/fornecedores/${f.id}`}>
            <FileText aria-hidden />
            Cadastro
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <Bloco titulo="Em aberto" className="col-span-12 sm:col-span-6 lg:col-span-3">
          <NumeroGrande valor={total} para={linkNotas({ fornecedorId: f.id }, { aba: 'todas' })} />
          {total > 0 && (
            <div className="flex h-3.5 overflow-hidden rounded-[5px]" aria-hidden>
              <span className="bg-pend" style={{ width: `${(a.pendentes / total) * 100}%` }} />
              <span
                className="bg-transf"
                style={{ width: `${(a.emTransferencia / total) * 100}%` }}
              />
              <span className="bg-arq" style={{ width: `${(a.arquivadas / total) * 100}%` }} />
            </div>
          )}
          <span className="text-[0.78rem] text-ink3">
            {a.pendentes} pendentes · {a.emTransferencia} em transferência · {a.arquivadas}{' '}
            arquivadas
          </span>
        </Bloco>
        <Bloco titulo="Valor em aberto" className="col-span-12 sm:col-span-6 lg:col-span-3">
          <NumeroGrande pequeno valor={formatarMoeda(a.valorCentavos)} />
          <Link
            to={linkNotas({ fornecedorId: f.id }, { aba: 'paradas' })}
            className={cn('text-[0.78rem]', a.alemDoPrazo ? 'text-err' : 'text-ink3')}
          >
            {a.alemDoPrazo} {a.alemDoPrazo === 1 ? 'nota além do prazo' : 'notas além do prazo'}
          </Link>
        </Bloco>
        <Bloco
          titulo="Tempo médio até a devolução"
          className="col-span-12 sm:col-span-6 lg:col-span-3"
        >
          <NumeroGrande valor={dias(data.tempoMedioDias)} sufixo="dias" />
          {diferenca != null && (
            <span
              className={cn(
                'self-start rounded-[6px] px-1.75 py-0.5 text-[0.8rem] font-bold',
                diferenca > 0 ? 'bg-err-bg text-err' : 'bg-ok-bg text-ok',
              )}
            >
              {diferenca > 0 ? '+' : '−'}
              {dias(Math.abs(diferenca))} d vs. média geral
            </span>
          )}
        </Bloco>
        <Bloco titulo="Prazo cumprido" className="col-span-12 sm:col-span-6 lg:col-span-3">
          <NumeroGrande valor={data.prazoCumprido ?? '—'} sufixo="%" />
          <Progresso
            fracao={(data.prazoCumprido ?? 0) / 100}
            tom={
              data.prazoCumprido == null
                ? 'neutro'
                : data.prazoCumprido >= data.prazoCumpridoMinimo
                  ? 'ok'
                  : 'err'
            }
            rotulo="Prazo cumprido"
          />
        </Bloco>
        <Bloco
          titulo="Devoluções por mês"
          className="col-span-12 lg:col-span-6"
          acao={
            <span className="text-[0.78rem] text-ink3">
              12 meses · {data.devolucoesPorMes.reduce((s, m) => s + m.notas, 0)} notas
            </span>
          }
        >
          <Colunas
            cor="bg-primary"
            colunas={data.devolucoesPorMes.map((m) => ({ rotulo: m.rotulo, valor: m.notas }))}
          />
        </Bloco>
        <Bloco titulo="Motivos" className="col-span-12 sm:col-span-6 lg:col-span-3">
          <BarrasH
            cor="avaria"
            linhas={data.motivos.map((m) => ({ rotulo: m.motivo, valor: m.notas }))}
          />
        </Bloco>
        <Bloco
          titulo="Produtos que mais voltam"
          className="col-span-12 sm:col-span-6 lg:col-span-3"
        >
          <BarrasH linhas={data.produtos.map((p) => ({ rotulo: p.codigo, valor: p.notas }))} />
        </Bloco>
        <Bloco
          titulo="Transferências"
          className="col-span-12 lg:col-span-7"
          acao={<LinkMais para="/transferencias">Todas</LinkMais>}
        >
          {data.transferencias.length === 0 ? (
            <p className="text-[0.84rem] text-ink3">Nenhuma transferência.</p>
          ) : (
            <table className="w-full text-[0.84rem] tabular-nums">
              <tbody>
                {data.transferencias.map((t) => (
                  <tr key={t.id} className="border-b border-line2 last:border-b-0">
                    <td className="py-1.5 pr-2">
                      <Link
                        to={`/transferencias/${t.id}`}
                        className="font-display font-bold text-title no-underline hover:underline"
                      >
                        {t.codigo}
                      </Link>
                    </td>
                    <td className="pr-2">{diaCurto(t.dia)}</td>
                    <td className="pr-2">{t.filial ? `${t.filial} · ${t.filialNome}` : '—'}</td>
                    <td className="pr-2">{t.notas} NFDs</td>
                    <td>
                      <Situacao
                        tom={
                          t.status === 'em-transferencia'
                            ? 'transf'
                            : t.status === 'concluida'
                              ? 'ok'
                              : 'cancelada'
                        }
                      >
                        {ROTULOS_STATUS_TRANSFERENCIA[t.status]}
                      </Situacao>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Bloco>
        <Bloco
          titulo="Outras unidades da empresa"
          className="col-span-12 lg:col-span-5"
          acao={
            <span className="text-[0.78rem] text-ink3">
              raiz {formatarCnpj(f.cnpj).slice(0, 10)}
            </span>
          }
        >
          {data.outrasUnidades.length === 0 ? (
            <p className="text-[0.84rem] text-ink3">Nenhuma outra unidade cadastrada.</p>
          ) : (
            <ul>
              {data.outrasUnidades.map((u) => (
                <li
                  key={u.id}
                  className="flex justify-between gap-2 border-b border-line2 py-1.75 text-[0.84rem] last:border-b-0"
                >
                  <Link to={`/fornecedores/${u.id}/painel`} className="text-ink no-underline">
                    <b>{u.razaoSocial}</b> · {formatarCnpj(u.cnpj).slice(11)}
                  </Link>
                  <span>{u.emAberto} em aberto</span>
                </li>
              ))}
            </ul>
          )}
        </Bloco>
      </div>
    </section>
  );
}
