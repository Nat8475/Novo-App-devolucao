import { FileText, Plus, Search, Truck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { formatarMoeda } from '@/shared/formatacao';
import {
  ABAS_TRANSFERENCIAS,
  diaCurto,
  diaDaSemana,
  filtrosTransferenciasSchema,
  formatarFrota,
  type AbaTransferencias,
} from '@/shared/transferencias';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio, SemResultado } from '@/client/components/estado-vazio';
import { Abas } from '@/client/components/ui/abas';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useTelaEstreita } from '@/client/lib/usar-tela';
import { cn } from '@/client/lib/utils';
import { PainelProtocolo } from './painel-protocolo';
import { ConferenciaTransferencia, SituacaoTransferencia } from './partes';
import { textoFrota, useTransferencias, type TransferenciaDaLista } from './usar-transferencias';

const TITULOS_ABA: Record<AbaTransferencias, string> = {
  'em-transferencia': 'Em transferência',
  vencidas: 'Vencidas',
  concluidas: 'Concluídas',
  canceladas: 'Canceladas',
  todas: 'Todas',
};

const CONTADOR_ABA = {
  'em-transferencia': 'emTransferencia',
  vencidas: 'vencidas',
  concluidas: 'concluidas',
  canceladas: 'canceladas',
  todas: 'todas',
} as const;

const classeTh = 't-label px-(--cell-x) py-3 text-left font-semibold whitespace-nowrap';

/** Agendamento com "vencida", "hoje" ou "reagendada". */
function Agendamento({ t, hoje }: { t: TransferenciaDaLista; hoje: string }) {
  if (t.vencida) {
    return <Etiqueta className="bg-err-bg text-err">{diaCurto(t.agendadaPara)} · vencida</Etiqueta>;
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
      {diaCurto(t.agendadaPara)}
      {t.status === 'em-transferencia' && t.agendadaPara === hoje && (
        <Etiqueta tom="destaque">hoje</Etiqueta>
      )}
      {t.status === 'em-transferencia' && t.reagendada && <Etiqueta>reagendada</Etiqueta>}
    </span>
  );
}

/** Lista de transferências (requisitos §9; rodada 4, tela 1). */
export function PaginaTransferencias() {
  const navigate = useNavigate();
  const estreita = useTelaEstreita();
  const { data: usuario } = useSessao();
  const podeGerenciar = Boolean(usuario?.permissoes.includes('gerenciarTransferencias'));
  const [parametros, setParametros] = useSearchParams();
  const filtros = filtrosTransferenciasSchema.parse(Object.fromEntries(parametros));
  const { data, isPending, error } = useTransferencias(filtros);
  const [selecao, setSelecao] = useState<Set<number>>(new Set());
  const [protocolo, setProtocolo] = useState(false);

  function mudar(mudanca: Record<string, string | undefined>) {
    const novo = new URLSearchParams(parametros);
    for (const [k, v] of Object.entries(mudanca)) {
      if (v) novo.set(k, v);
      else novo.delete(k);
    }
    setParametros(novo, { replace: true });
  }

  const lista = useMemo(() => data?.transferencias ?? [], [data]);
  const selecionadas = lista.filter((t) => selecao.has(t.id));
  const filtrando = Boolean(
    filtros.busca ||
    filtros.filialId ||
    filtros.fornecedorId ||
    filtros.frete ||
    filtros.conferencia ||
    filtros.dia,
  );
  const limpar = () =>
    setParametros(filtros.aba !== 'em-transferencia' ? { aba: filtros.aba } : {});
  const frotas = new Set(selecionadas.map((t) => formatarFrota(t.frota)));
  const alternar = (id: number) =>
    setSelecao((s) => {
      const novo = new Set(s);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  const c = data?.contadores;

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Transferências</h1>
          {c && (
            <p className="mt-1.5 text-[0.92rem] text-ink2">
              <strong className="text-ink">{c.emTransferencia} em transferência</strong>
              {c.vencidas > 0 && (
                <>
                  {' · '}
                  <strong className="text-err">
                    {c.vencidas} {c.vencidas === 1 ? 'vencida' : 'vencidas'}
                  </strong>
                </>
              )}
              {` · ${c.paraHoje} para hoje · ${c.palletsNaRua} pallets na rua`}
            </p>
          )}
        </div>
        {podeGerenciar && (
          <Button asChild>
            <Link to="/transferencias/nova">
              <Plus aria-hidden />
              Nova transferência
            </Link>
          </Button>
        )}
      </div>

      <div className="mt-5 overflow-x-auto">
        <Abas<AbaTransferencias>
          rotulo="Situação das transferências"
          ativa={filtros.aba}
          aoTrocar={(aba) => {
            setSelecao(new Set());
            mudar({ aba: aba === 'em-transferencia' ? undefined : aba });
          }}
          abas={ABAS_TRANSFERENCIAS.map((valor) => ({
            valor,
            titulo: TITULOS_ABA[valor],
            contador: c?.[CONTADOR_ABA[valor]],
          }))}
        />
      </div>

      {data && (
        <div
          className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8"
          aria-label="Agenda dos próximos 7 dias"
        >
          {c && c.vencidas > 0 && (
            <button
              type="button"
              onClick={() => mudar({ aba: 'vencidas', dia: undefined })}
              className="rounded-m border-(length:--border_w) border-err bg-err-bg p-2.5 text-left text-err"
            >
              <span className="block text-[0.8rem]">Antes de hoje</span>
              <strong className="block">Vencidas</strong>
              <span className="text-[0.8rem]">{c.vencidas} transf.</span>
            </button>
          )}
          {data.agenda.map((a) => {
            const ativo = filtros.dia === a.dia;
            return (
              <button
                key={a.dia}
                type="button"
                aria-pressed={ativo}
                onClick={() => mudar({ dia: ativo ? undefined : a.dia })}
                className={cn(
                  'rounded-m border-(length:--border_w) bg-surface p-2.5 text-left hover:bg-surface2',
                  ativo ? 'border-primary' : 'border-line',
                )}
              >
                <span className="block text-[0.8rem] text-ink2">
                  {a.dia === data.hoje ? 'Hoje' : diaDaSemana(a.dia)}
                </span>
                <strong className="block text-ink tabular-nums">{diaCurto(a.dia)}</strong>
                <span className="text-[0.8rem] text-ink3">
                  {a.quantidade ? `${a.quantidade} transf.` : '— transf.'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Buscar por código, fornecedor, motorista ou frota</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink3"
          />
          <Entrada
            type="search"
            placeholder="TR, fornecedor, motorista ou frota"
            defaultValue={filtros.busca ?? ''}
            onKeyDown={(e) => {
              if (e.key === 'Enter') mudar({ busca: e.currentTarget.value.trim() || undefined });
            }}
            onBlur={(e) => mudar({ busca: e.currentTarget.value.trim() || undefined })}
            className="pl-9"
          />
        </label>
        <Selecao
          aria-label="Filtrar por filial"
          className="w-auto"
          value={filtros.filialId ?? ''}
          onChange={(e) => mudar({ filialId: e.target.value })}
        >
          <option value="">Todas as filiais</option>
          {data?.opcoes.filiais.map((f) => (
            <option key={f.id} value={f.id}>
              {f.codigo} · {f.cidade}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Filtrar por fornecedor"
          className="w-auto max-w-60"
          value={filtros.fornecedorId ?? ''}
          onChange={(e) => mudar({ fornecedorId: e.target.value })}
        >
          <option value="">Todos os fornecedores</option>
          {data?.opcoes.fornecedores.map((f) => (
            <option key={f.id} value={f.id}>
              {f.razaoSocial}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Filtrar por tipo de frete"
          className="w-auto"
          value={filtros.frete ?? ''}
          onChange={(e) => mudar({ frete: e.target.value })}
        >
          <option value="">Todo frete</option>
          {data?.opcoes.tiposFrete.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Filtrar por conferência"
          className="w-auto"
          value={filtros.conferencia ?? ''}
          onChange={(e) => mudar({ conferencia: e.target.value })}
        >
          <option value="">Toda conferência</option>
          <option value="conferida">Conferida</option>
          <option value="divergente">Divergência</option>
          <option value="em-andamento">Em conferência</option>
          <option value="sem">Sem conferência</option>
        </Selecao>
      </div>

      {selecionadas.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-l bg-navy px-4 py-2.5 text-white">
          <span className="text-[0.9rem]">
            <strong>
              {selecionadas.length === 1 ? '1 selecionada' : `${selecionadas.length} selecionadas`}
            </strong>
            {' · '}
            {frotas.size === 1
              ? `mesma frota (${[...frotas][0] || 'sem frota'})`
              : 'frotas diferentes'}
            {` · ${selecionadas.reduce((s, t) => s + t.notas, 0)} NFDs`}
          </span>
          <Button size="sm" variant="secondary" onClick={() => setProtocolo(true)}>
            <FileText aria-hidden />
            Gerar protocolo
          </Button>
          <button
            type="button"
            className="ml-auto text-[0.88rem] font-semibold"
            onClick={() => setSelecao(new Set())}
          >
            Limpar seleção
          </button>
        </div>
      )}

      {estreita ? (
        <ul className="mt-4 flex flex-col gap-2.5">
          {lista.map((t) => (
            <li
              key={t.id}
              className="rounded-l border-(length:--border_w) border-line bg-surface p-3.5"
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 size-5"
                  aria-label={`Selecionar ${t.codigo}`}
                  checked={selecao.has(t.id)}
                  onChange={() => alternar(t.id)}
                />
                <Link to={`/transferencias/${t.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-ink">{t.codigo}</strong>
                    <Agendamento t={t} hoje={data!.hoje} />
                  </div>
                  <p className="truncate text-[0.95rem] font-semibold text-ink">
                    {t.fornecedor.razaoSocial}
                  </p>
                  <p className="text-[0.85rem] text-ink2">
                    {t.notas} {t.notas === 1 ? 'NFD' : 'NFDs'} · {formatarMoeda(t.valorCentavos)}
                    {t.filial ? ` · ${t.filial.codigo}` : ''}
                  </p>
                  <p className="text-[0.85rem] text-ink2">
                    {[t.motorista, textoFrota(t.frota)].filter(Boolean).join(' · ') ||
                      'Sem motorista'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <SituacaoTransferencia status={t.status} />
                    <ConferenciaTransferencia situacao={t.conferencia} />
                  </div>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
          <table data-tabela className="w-full min-w-260 border-collapse">
            <thead>
              <tr className="border-b-(length:--border_w) border-line">
                <th scope="col" className="w-10 px-(--cell-x)">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todas"
                    checked={lista.length > 0 && selecionadas.length === lista.length}
                    onChange={(e) =>
                      setSelecao(e.target.checked ? new Set(lista.map((t) => t.id)) : new Set())
                    }
                  />
                </th>
                <th scope="col" className={classeTh}>
                  Nº
                </th>
                <th scope="col" className={classeTh}>
                  Fornecedor
                </th>
                <th scope="col" className={classeTh}>
                  Filial
                </th>
                <th scope="col" className={classeTh}>
                  Agendamento
                </th>
                <th scope="col" className={classeTh}>
                  Motorista
                </th>
                <th scope="col" className={`${classeTh} text-right`}>
                  Plts
                </th>
                <th scope="col" className={classeTh}>
                  Frete
                </th>
                <th scope="col" className={classeTh}>
                  Conferência
                </th>
                <th scope="col" className={classeTh}>
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {lista.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => navigate(`/transferencias/${t.id}`)}
                  className={cn(
                    'h-row cursor-pointer border-b border-line2 last:border-0 hover:bg-surface2',
                    selecao.has(t.id) && 'bg-surface2',
                  )}
                >
                  <td className="px-(--cell-x)" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${t.codigo}`}
                      checked={selecao.has(t.id)}
                      onChange={() => alternar(t.id)}
                    />
                  </td>
                  <td className="px-(--cell-x) text-[0.88rem] font-bold whitespace-nowrap text-ink">
                    <Link to={`/transferencias/${t.id}`} onClick={(e) => e.stopPropagation()}>
                      {t.codigo}
                    </Link>
                  </td>
                  <td className="px-(--cell-x) py-2">
                    <span className="block max-w-64 truncate text-[0.9rem] font-semibold text-ink">
                      {t.fornecedor.razaoSocial}
                    </span>
                    <span className="block text-[0.78rem] text-ink3 tabular-nums">
                      {t.notas} {t.notas === 1 ? 'NFD' : 'NFDs'} · {formatarMoeda(t.valorCentavos)}
                    </span>
                  </td>
                  <td className="px-(--cell-x) text-[0.9rem] whitespace-nowrap text-ink">
                    {t.filial ? `${t.filial.codigo} · ${t.filial.cidade}` : 'Nenhuma'}
                  </td>
                  <td className="px-(--cell-x) text-[0.9rem] text-ink">
                    <Agendamento t={t} hoje={data!.hoje} />
                  </td>
                  <td className="px-(--cell-x) py-2 text-[0.9rem]">
                    <span className="block text-ink">{t.motorista || '—'}</span>
                    {t.frota.length > 0 && (
                      <span className="block text-[0.78rem] whitespace-nowrap text-ink3">
                        {textoFrota(t.frota)}
                      </span>
                    )}
                  </td>
                  <td className="num px-(--cell-x) text-[0.9rem] text-ink">{t.pallets ?? '—'}</td>
                  <td className="px-(--cell-x) text-[0.9rem] whitespace-nowrap text-ink">
                    {t.tipoFrete}
                  </td>
                  <td className="px-(--cell-x)">
                    <ConferenciaTransferencia situacao={t.conferencia} />
                  </td>
                  <td className="px-(--cell-x)">
                    <SituacaoTransferencia status={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {isPending && <CarregandoTabela rotulo="Carregando as transferências…" colunas={8} />}
        </div>
      )}

      {data && lista.length === 0 && (
        <div className="mt-4">
          {filtrando ? (
            <SemResultado titulo="Nenhuma transferência com estes filtros" aoLimpar={limpar}>
              A busca e os filtros escondem as transferências desta aba.
            </SemResultado>
          ) : (
            <EstadoVazio
              titulo={
                filtros.aba === 'vencidas'
                  ? 'Nenhuma transferência vencida'
                  : 'Nenhuma transferência aqui'
              }
              icone={Truck}
              tom={filtros.aba === 'vencidas' ? 'ok' : 'neutro'}
              acoes={
                podeGerenciar &&
                filtros.aba === 'em-transferencia' && (
                  <Button asChild>
                    <Link to="/transferencias/nova">
                      <Plus aria-hidden />
                      Nova transferência
                    </Link>
                  </Button>
                )
              }
            >
              {filtros.aba === 'em-transferencia'
                ? 'Escolha notas pendentes de um fornecedor para programar a devolução.'
                : 'Quando houver, elas aparecem nesta aba.'}
            </EstadoVazio>
          )}
        </div>
      )}
      {data && lista.length >= data.limite && (
        <p className="mt-2 text-[0.84rem] text-ink3">
          Mostrando as {data.limite} primeiras. Use os filtros para achar as outras.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      )}

      {protocolo && (
        <PainelProtocolo
          selecionadas={selecionadas}
          aoFechar={() => setProtocolo(false)}
          aoGerar={() => {
            setProtocolo(false);
            setSelecao(new Set());
          }}
        />
      )}
    </section>
  );
}
