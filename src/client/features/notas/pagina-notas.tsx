import {
  ArrowDown,
  Keyboard,
  LayoutGrid,
  Mail,
  Plus,
  Rows3,
  Save,
  ScanBarcode,
  Search,
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA } from '@/shared/alertas';
import { formatarCnpj } from '@/shared/cnpj';
import type { RegraDestaque } from '@/shared/destaques';
import { formatarMoeda } from '@/shared/formatacao';
import {
  ABAS_NOTAS,
  COLUNAS_NOTAS,
  filtrosNotasSchema,
  PERIODOS_ENTRADA,
  ROTULOS_ABAS_NOTAS,
  ROTULOS_PERIODOS,
  type AbaNotas,
  type ColunaNotas,
  type FiltrosNotas,
} from '@/shared/lista-notas';
import { STATUS_NOTA } from '@/shared/notas';
import { useNomesStatus } from '@/client/features/status/usar-status';
import { queryDaVisao, visaoMudou } from '@/shared/visoes';
import { CarregandoCartoes, CarregandoTabela } from '@/client/components/carregando';
import { Placa } from '@/client/components/placa';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Abas } from '@/client/components/ui/abas';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { FiltroCampo } from '@/client/features/campos-personalizados/filtro-campo';
import { DialogoEnviarEmail } from '@/client/features/emails/dialogo-enviar-email';
import { useSalvarPreferencias } from '@/client/features/perfil/usar-preferencias';
import { BotaoExportar } from '@/client/features/relatorios/dialogo-exportar';
import { DialogoSalvarVisao } from '@/client/features/visoes/dialogo-salvar-visao';
import { EscolherColunas } from '@/client/features/visoes/escolher-colunas';
import { GerenciarAbas } from '@/client/features/visoes/gerenciar-abas';
import {
  useAtualizarVisao,
  useContadoresVisoes,
  useVisoes,
  type Visao,
} from '@/client/features/visoes/usar-visoes';
import { useTelaEstreita } from '@/client/lib/usar-tela';
import { cn } from '@/client/lib/utils';
import { DetalheNota } from './detalhe-nota';
import { PreviaNota } from './previa-nota';
import { destaqueDaLinha, type DestaqueDaNota } from './destaque';
import { ListaNotasVazia } from './lista-vazia';
import { NotasCelular } from './notas-celular';
import { rotuloNota } from './rotulo-nota';
import { AcoesEmLote, PERMISSOES_SELECAO } from './acoes-em-lote';
import { filtrosParaQuery, useNotas, type NotaDaLista } from './usar-notas';

const classeTh = 't-label px-3 py-3 text-left font-semibold whitespace-nowrap';
/** Aviso do esqueleto quando a lista demora (rodada 8, "Notas · carregando"). */
const AVISO_DEMORA =
  'Está demorando mais que o normal. A conexão pode estar lenta; os filtros continuam valendo.';

const dataCurta = (ms: number) =>
  new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/**
 * Lista de notas em tabela ou quadro, com filtros e detalhe no painel (rodada 3a). No celular e
 * no coletor, em cartões (rodada 7, `NotasCelular`).
 */
export function PaginaNotas() {
  const estreita = useTelaEstreita();
  const [parametros, setParametros] = useSearchParams();
  const filtros = filtrosNotasSchema.parse(Object.fromEntries(parametros));
  const notaAberta = Number(parametros.get('nota')) || null;
  const { data: usuario } = useSessao();
  // As colunas só mudam a tabela: não pedem as notas de novo.
  const { data, isPending, error, isPlaceholderData } = useNotas({
    ...filtros,
    colunas: undefined,
    porPagina: usuario?.preferencias.tabelaPorPagina ?? filtros.porPagina,
  });
  // As da URL (ou da visão aberta); sem elas, as da preferência da pessoa.
  const colunas = filtros.colunas ?? usuario?.preferencias.tabelaColunasNotas ?? [...COLUNAS_NOTAS];
  const navigate = useNavigate();
  const detalheEm = usuario?.preferencias.detalheNota ?? 'painel';
  const salvarPreferencias = useSalvarPreferencias();
  const visao = usuario?.preferencias.visaoNotas ?? 'tabela';
  const podeLancar = usuario?.permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');
  // Marcar notas vale para quem tem alguma ação em lote (e-mail, transferência, venda, lixeira…).
  const podeSelecionar = usuario?.permissoes.some((p) => PERMISSOES_SELECAO.includes(p));
  // Notas marcadas para as ações em lote (rodada 3a, tela 1); continuam ao trocar de página.
  const [selecionadas, setSelecionadas] = useState<Map<number, NotaDaLista>>(new Map());
  const [enviandoEmail, setEnviandoEmail] = useState(false);

  // Visões salvas e publicadas (requisitos §16.2; rodada 8). A aberta fica na URL (`visao`).
  const visoesQuery = useVisoes();
  const visoes = visoesQuery.data?.visoes ?? [];
  const visaoAtiva = visoes.find((v) => v.id === Number(parametros.get('visao'))) ?? null;
  const abasVisoes = visoes.filter((v) => v.mostrarComoAba || v.id === visaoAtiva?.id);
  const [salvandoVisao, setSalvandoVisao] = useState(false);
  const contadoresVisoes = useContadoresVisoes(abasVisoes.length > 0).data;
  const atualizarVisao = useAtualizarVisao();
  // "Salvar alterações": a visão aberta mudou e é de quem está vendo (só quem criou edita).
  const visaoAlterada = Boolean(
    visaoAtiva?.minha && visaoMudou(visaoAtiva, filtros, visao) && !atualizarVisao.isPending,
  );

  function aplicarVisao(v: Visao, substituir = false) {
    setBusca(v.filtros.busca ?? '');
    setParametros(queryDaVisao(v.id, v.filtros), { replace: substituir });
    if (v.layout !== (usuario?.preferencias.visaoNotas ?? 'tabela')) {
      salvarPreferencias.mutate({ visaoNotas: v.layout });
    }
  }

  // Visão inicial: vale ao abrir as Notas sem filtros na URL (ex.: pelo menu).
  const semParametros = useRef(parametros.size === 0);
  const esperandoInicial = semParametros.current && visoesQuery.isPending;
  useEffect(() => {
    if (!semParametros.current || visoesQuery.isPending) return;
    semParametros.current = false;
    const inicial = visoesQuery.data?.visoes.find((v) => v.inicial);
    if (inicial) aplicarVisao(inicial, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visoesQuery.isPending]);

  function alternar(notas: NotaDaLista[], marcar: boolean) {
    setSelecionadas((atuais) => {
      const novas = new Map(atuais);
      for (const n of notas) {
        if (marcar) novas.set(n.id, n);
        else novas.delete(n.id);
      }
      return novas;
    });
  }

  // A busca digitada vai para a URL depois de uma pausa.
  const [busca, setBusca] = useState(filtros.busca ?? '');
  // Visão aberta por fora da lista (favoritos do menu): a busca vem dela.
  const visaoDaUrl = parametros.get('visao');
  useEffect(() => {
    if (visaoDaUrl) setBusca(filtros.busca ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visaoDaUrl]);
  useEffect(() => {
    const espera = setTimeout(() => mudar({ busca: busca.trim() || undefined }, false, true), 350);
    return () => clearTimeout(espera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  /**
   * Muda os filtros na URL. Parte sempre da URL do navegador (a do react-router pode ser a de
   * quando a busca começou a esperar), para não fechar a nota aberta nem desfazer outra mudança.
   * Trocar a aba sai da visão aberta; os outros filtros a mantêm marcada.
   */
  function mudar(mudanca: Partial<FiltrosNotas>, manterPagina = false, soSeMudou = false) {
    setParametros(() => {
      const atual = new URLSearchParams(window.location.search);
      const anteriores = filtrosNotasSchema.parse(Object.fromEntries(atual));
      if (soSeMudou && anteriores.busca === mudanca.busca) return atual;
      const query = filtrosParaQuery({
        ...anteriores,
        ...(manterPagina ? {} : { pagina: 1 }),
        ...mudanca,
      });
      // Os padrões não precisam aparecer na URL.
      for (const [chave, padrao] of Object.entries(filtrosNotasSchema.parse({}))) {
        if (query[chave] === String(padrao)) delete query[chave];
      }
      const nota = atual.get('nota');
      const visaoAberta = 'aba' in mudanca ? null : atual.get('visao');
      return {
        ...query,
        ...(visaoAberta ? { visao: visaoAberta } : {}),
        ...(nota ? { nota } : {}),
      };
    });
  }

  function abrirNota(id: number | null) {
    // Detalhe da nota na página inteira, se a pessoa preferir (requisitos §16.2).
    if (id && !estreita && detalheEm === 'pagina') return navigate(`/notas/${id}`);
    setParametros(() => {
      const novos = new URLSearchParams(window.location.search);
      if (id) novos.set('nota', String(id));
      else novos.delete('nota');
      return novos;
    });
  }

  function limparFiltros(mudanca: Partial<FiltrosNotas> = {}) {
    setBusca('');
    mudar({
      tipo: undefined,
      fornecedorId: undefined,
      filialId: undefined,
      busca: undefined,
      entrada: 'todas',
      lancamento: 'todos',
      campo: undefined,
      valorCampo: undefined,
      ...mudanca,
    });
  }

  const contadores = data?.contadores;
  const temFiltro = Boolean(
    filtros.tipo ||
    filtros.fornecedorId ||
    filtros.filialId ||
    filtros.busca ||
    filtros.entrada !== 'todas' ||
    filtros.lancamento !== 'todos' ||
    Boolean(filtros.campo),
  );

  // Detalhe da nota num painel (no celular, ocupa a tela).
  const detalhe = (
    <Dialog.Root open={notaAberta !== null} onOpenChange={(aberto) => !aberto && abrirNota(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35" />
        <Dialog.Content
          aria-describedby={undefined}
          className={
            !estreita && detalheEm === 'janela'
              ? 'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-3rem)] w-[min(60rem,calc(100vw-3rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-l bg-surface shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.45)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line'
              : 'fixed inset-y-0 right-0 z-50 flex w-full max-w-140 flex-col bg-surface shadow-[-24px_0_60px_-20px_rgba(var(--shadow),0.45)] [[data-tema=alto-contraste]_&]:border-l-2 [[data-tema=alto-contraste]_&]:border-line'
          }
        >
          <Dialog.Title className="sr-only">Detalhe da nota</Dialog.Title>
          {notaAberta && (
            <DetalheNota
              id={notaAberta}
              aoFechar={() => abrirNota(null)}
              linkPagina={`/notas/${notaAberta}`}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );

  if (estreita) {
    return (
      <>
        <NotasCelular
          data={data}
          carregando={isPending}
          atualizando={isPlaceholderData}
          erro={error}
          filtros={filtros}
          busca={busca}
          aoBuscar={setBusca}
          mudar={mudar}
          aoLimpar={() => limparFiltros({ aba: 'pendentes' })}
          aoLimparFiltros={() => limparFiltros()}
          podeLancar={Boolean(podeLancar)}
          esperandoInicial={esperandoInicial}
          aoAbrir={abrirNota}
          visoes={visoes}
          visaoAtiva={visaoAtiva}
          aoAplicarVisao={aplicarVisao}
        />
        {detalhe}
      </>
    );
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Notas</h1>
          {!contadores ? (
            !error && <p className="mt-1.5 text-[0.9rem] text-ink3">Carregando as notas…</p>
          ) : contadores.pendentes === 0 ? (
            <p className="mt-1.5 text-[0.9rem] text-ink2">
              <b className="text-ink">Nenhuma nota pendente</b> · depósito sem NFDs aguardando
              devolução
            </p>
          ) : (
            <p className="mt-1.5 text-[0.9rem] text-ink2">
              <b className="text-ink">{contadores.pendentes} pendentes</b> · {contadores.paradas}{' '}
              paradas além do prazo ·{' '}
              <b className="text-ink">{contadores.palletsDeposito} pallets</b> no depósito ·{' '}
              <b className="text-ink">{formatarMoeda(contadores.valorAguardando)}</b> aguardando
              devolução
            </p>
          )}
        </div>
        <BotaoExportar
          className="ml-auto"
          filtros={Object.fromEntries(parametros)}
          total={data?.totais.notas}
          visao={visaoAtiva?.nome ?? null}
        />
        {podeLancar && (
          <Button asChild>
            <Link to="/lancamento">
              <ScanBarcode aria-hidden />
              Novo lançamento
            </Link>
          </Button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2">
        <div data-tour="notas-visoes" className="max-w-full min-w-0 overflow-x-auto">
          <Abas<string>
            rotulo="Visões das notas"
            ativa={visaoAtiva ? `visao-${visaoAtiva.id}` : filtros.aba}
            aoTrocar={(valor) => {
              const v = abasVisoes.find((x) => `visao-${x.id}` === valor);
              const aba = valor as AbaNotas;
              if (v) aplicarVisao(v);
              // Saindo de uma visão, a aba do sistema abre sem os filtros dela.
              else if (visaoAtiva) limparFiltros({ aba, colunas: undefined, ordem: 'parada' });
              else mudar({ aba });
            }}
            abas={[
              ...ABAS_NOTAS.map((aba) => ({
                valor: aba,
                titulo: ROTULOS_ABAS_NOTAS[aba],
                contador: contadores
                  ? {
                      todas: contadores.todas,
                      pendentes: contadores.pendentes,
                      paradas: contadores.paradas,
                      'em-transferencia': contadores.emTransferencia,
                      arquivadas: contadores.arquivadas,
                    }[aba]
                  : undefined,
              })),
              ...abasVisoes.map((v) => ({
                valor: `visao-${v.id}`,
                titulo: v.nome,
                contador: contadoresVisoes?.[v.id],
              })),
            ]}
          />
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          disabled={!visoesQuery.data}
          onClick={() => setSalvandoVisao(true)}
        >
          <Plus aria-hidden />
          Salvar visão
        </Button>
        {visaoAtiva && visaoAlterada && (
          <Button
            variant="secondary"
            size="sm"
            title={`Grava em "${visaoAtiva.nome}" os filtros, as colunas e a ordem de agora`}
            onClick={() =>
              atualizarVisao.mutate({
                id: visaoAtiva.id,
                filtros: { ...filtros, pagina: undefined } as never,
                layout: visao,
              })
            }
          >
            <Save aria-hidden />
            Salvar alterações
          </Button>
        )}
        {atualizarVisao.error && (
          <span role="alert" className="text-[0.84rem] font-medium text-err">
            {atualizarVisao.error.message}
          </span>
        )}
        <div className="ml-auto">
          <GerenciarAbas
            visoes={visoes}
            aoExcluir={(id) => {
              if (id === visaoAtiva?.id) mudar({ aba: filtros.aba });
            }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="relative">
          <span className="sr-only">Buscar notas</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink3"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="NFD, fornecedor, CNPJ ou chave"
            className="h-ctl-s w-56 rounded-m border-(length:--border_w) border-line bg-surface pr-3 pl-9 text-[0.875rem] focus-visible:border-focus"
          />
        </label>
        <Filtro
          rotulo="Tipo"
          value={filtros.tipo ?? ''}
          ativo={Boolean(filtros.tipo)}
          onChange={(e) => mudar({ tipo: (e.target.value || undefined) as FiltrosNotas['tipo'] })}
        >
          <option value="">Tipo: todos</option>
          {TIPOS_NOTA.map((t) => (
            <option key={t} value={t}>
              Tipo: {ROTULOS_TIPO_NOTA[t]}
            </option>
          ))}
        </Filtro>
        <Filtro
          rotulo="Fornecedor"
          value={filtros.fornecedorId ?? ''}
          ativo={Boolean(filtros.fornecedorId)}
          onChange={(e) => mudar({ fornecedorId: Number(e.target.value) || undefined })}
        >
          <option value="">Fornecedor: todos</option>
          {data?.opcoes.fornecedores.map((f) => (
            <option key={f.id} value={f.id}>
              {f.razaoSocial}
            </option>
          ))}
        </Filtro>
        <Filtro
          rotulo="Filial"
          value={filtros.filialId ?? ''}
          ativo={Boolean(filtros.filialId)}
          onChange={(e) => mudar({ filialId: Number(e.target.value) || undefined })}
        >
          <option value="">Filial: todas</option>
          {data?.opcoes.filiais.map((f) => (
            <option key={f.id} value={f.id}>
              {f.codigo} – {f.nome}
            </option>
          ))}
        </Filtro>
        <Filtro
          rotulo="Entrada"
          value={filtros.entrada}
          ativo={filtros.entrada !== 'todas'}
          onChange={(e) => mudar({ entrada: e.target.value as FiltrosNotas['entrada'] })}
        >
          {PERIODOS_ENTRADA.map((p) => (
            <option key={p} value={p}>
              Entrada: {ROTULOS_PERIODOS[p]}
            </option>
          ))}
        </Filtro>
        <Filtro
          rotulo="Lançamento"
          value={filtros.lancamento}
          ativo={filtros.lancamento !== 'todos'}
          onChange={(e) => mudar({ lancamento: e.target.value as FiltrosNotas['lancamento'] })}
        >
          <option value="todos">Lançamento: todos</option>
          <option value="automatico">Lançamento: automático</option>
          <option value="manual">Lançamento: manual</option>
        </Filtro>
        <FiltroCampo campo={filtros.campo} valor={filtros.valorCampo} aoMudar={mudar} />
        {temFiltro && (
          <Button variant="ghost" size="sm" onClick={() => limparFiltros()}>
            Limpar filtros
          </Button>
        )}

        <div
          role="radiogroup"
          aria-label="Visão"
          className="ml-auto flex rounded-m border-(length:--border_w) border-line bg-surface p-0.5"
        >
          {(
            [
              ['tabela', 'Tabela', Rows3],
              ['quadro', 'Quadro', LayoutGrid],
            ] as const
          ).map(([valor, titulo, Icone]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={visao === valor}
              onClick={() => salvarPreferencias.mutate({ visaoNotas: valor })}
              className={cn(
                'flex h-ctl-s items-center gap-1.5 rounded-s px-3 text-[0.84rem] font-semibold',
                visao === valor ? 'bg-sel text-ink' : 'text-ink2 hover:text-ink',
              )}
            >
              <Icone aria-hidden className="size-4" />
              {titulo}
            </button>
          ))}
        </div>
        <EscolherColunas colunas={colunas} aoMudar={(novas) => mudar({ colunas: novas }, true)} />
      </div>

      {selecionadas.size > 0 && (
        <BarraSelecao
          notas={[...selecionadas.values()]}
          aoEnviarEmail={podeLancar ? () => setEnviandoEmail(true) : undefined}
          aoLimpar={() => setSelecionadas(new Map())}
        />
      )}

      <div className={cn('mt-4', isPlaceholderData && 'opacity-60')}>
        {(isPending || esperandoInicial) &&
          !error &&
          (visao === 'quadro' ? (
            <CarregandoCartoes
              rotulo="Carregando as notas…"
              avisoDemora={AVISO_DEMORA}
              quantidade={4}
              linhas={3}
              className="xl:grid-cols-4"
            />
          ) : (
            <TabelaNotas
              notas={[]}
              ordem={filtros.ordem}
              colunas={colunas}
              aoOrdenar={(ordem) => mudar({ ordem })}
              aoAbrir={abrirNota}
              aberta={null}
              selecao={null}
            >
              <CarregandoTabela
                rotulo="Carregando as notas…"
                avisoDemora={AVISO_DEMORA}
                colunas={Math.min(colunas.length + 1, 8)}
                linhas={6}
              />
            </TabelaNotas>
          ))}
        {error && <Aviso tom="alerta">{error.message}</Aviso>}
        {data &&
          !esperandoInicial &&
          (data.notas.length === 0 ? (
            <div className="rounded-l border-(length:--border_w) border-line bg-surface">
              <ListaNotasVazia
                data={data}
                filtros={filtros}
                temFiltro={temFiltro}
                podeLancar={Boolean(podeLancar)}
                aoLimpar={() => limparFiltros()}
                aoVerTodas={() => mudar({ aba: 'todas' })}
                aoVerTipo={(tipo) => mudar({ tipo })}
                aoAbrir={abrirNota}
              />
            </div>
          ) : visao === 'quadro' ? (
            <QuadroNotas notas={data.notas} destaques={data.destaques} aoAbrir={abrirNota} />
          ) : (
            <TabelaNotas
              notas={data.notas}
              destaques={data.destaques}
              ordem={filtros.ordem}
              colunas={colunas}
              aoOrdenar={(ordem) => mudar({ ordem })}
              aoAbrir={abrirNota}
              aberta={notaAberta}
              selecao={podeSelecionar ? { selecionadas, alternar } : null}
            />
          ))}
      </div>

      {data && data.totais.notas > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.84rem] text-ink2">
          <span>
            Mostrando{' '}
            <b className="text-ink">
              {(filtros.pagina - 1) * data.porPagina + 1}–
              {Math.min(filtros.pagina * data.porPagina, data.totais.notas)}
            </b>{' '}
            de <b className="text-ink">{data.totais.notas}</b>
          </span>
          <span className="flex items-center gap-1.5 text-ink3">
            <Keyboard aria-hidden className="size-3.5" /> lançada manualmente
          </span>
          <span className="ml-auto">
            Total filtrado <b className="text-ink">{data.totais.pallets} pallets</b> ·{' '}
            <b className="text-ink">{formatarMoeda(data.totais.valorCentavos)}</b>
          </span>
          <span className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={filtros.pagina <= 1}
              onClick={() => mudar({ pagina: filtros.pagina - 1 }, true)}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={filtros.pagina * data.porPagina >= data.totais.notas}
              onClick={() => mudar({ pagina: filtros.pagina + 1 }, true)}
            >
              Próxima
            </Button>
          </span>
        </div>
      )}

      {enviandoEmail && (
        <DialogoEnviarEmail
          notaIds={[...selecionadas.keys()]}
          aoFechar={() => {
            setEnviandoEmail(false);
            setSelecionadas(new Map());
          }}
        />
      )}

      {salvandoVisao && (
        <DialogoSalvarVisao
          filtros={{ ...filtros, colunas }}
          layout={visao}
          opcoes={data?.opcoes}
          dados={visoesQuery.data}
          aoFechar={() => setSalvandoVisao(false)}
          aoSalvar={(id) => {
            setSalvandoVisao(false);
            setParametros(() => {
              const novos = new URLSearchParams(window.location.search);
              novos.set('visao', String(id));
              novos.delete('pagina');
              return novos;
            });
          }}
        />
      )}

      {detalhe}
    </section>
  );
}

function Filtro({
  rotulo,
  ativo,
  className,
  ...props
}: ComponentProps<'select'> & { rotulo: string; ativo: boolean }) {
  return (
    <select
      aria-label={rotulo}
      className={cn(
        'h-ctl-s max-w-48 rounded-m border-(length:--border_w) px-2.5 text-[0.84rem] font-semibold',
        ativo ? 'border-primary bg-primary text-onprimary' : 'border-line bg-surface text-ink2',
        className,
      )}
      {...props}
    />
  );
}

/**
 * "57 d": na cor do destaque global da nota ou, sem destaque, em vermelho quando passou do prazo
 * do fornecedor.
 */
function ParadaHa({ nota, destaque }: { nota: NotaDaLista; destaque?: DestaqueDaNota | null }) {
  if (nota.status !== 'pendente' && nota.status !== 'em-transferencia') {
    return <span className="text-ink3">—</span>;
  }
  return (
    <span
      title={`Prazo do fornecedor: ${nota.prazo} dias`}
      className={cn(
        'rounded-s px-1.5 py-0.5 tabular-nums',
        destaque ? `font-bold ${destaque.texto}` : nota.parada && 'bg-err-bg font-bold text-err',
      )}
    >
      {nota.dias} d
    </span>
  );
}

function Ordenar({
  valor,
  titulo,
  ordem,
  aoOrdenar,
}: {
  valor: FiltrosNotas['ordem'];
  titulo: string;
  ordem: FiltrosNotas['ordem'];
  aoOrdenar: (ordem: FiltrosNotas['ordem']) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => aoOrdenar(valor)}
      aria-pressed={ordem === valor}
      className={cn(
        'inline-flex items-center gap-1 uppercase hover:text-ink',
        ordem === valor && 'text-ink',
      )}
    >
      {titulo}
      {ordem === valor && <ArrowDown aria-hidden className="size-3.5" />}
    </button>
  );
}

/** Barra das notas marcadas, com as ações em lote (rodada 3a, tela 1). */
function BarraSelecao({
  notas,
  aoEnviarEmail,
  aoLimpar,
}: {
  notas: NotaDaLista[];
  /** Só para quem lança (envia o e-mail de NFD). */
  aoEnviarEmail?: () => void;
  aoLimpar: () => void;
}) {
  const valor = notas.reduce((s, n) => s + n.valorCentavos, 0);
  const pallets = notas.reduce((s, n) => s + (n.pallets ?? 0), 0);
  return (
    <div
      role="region"
      aria-label="Notas selecionadas"
      className="mt-4 flex flex-wrap items-center gap-3 rounded-l bg-navy px-4 py-2.5 text-white"
    >
      <p className="text-[0.88rem]">
        <b>
          {notas.length} {notas.length === 1 ? 'selecionada' : 'selecionadas'}
        </b>{' '}
        · {formatarMoeda(valor)}
        {pallets > 0 && ` · ${pallets} ${pallets === 1 ? 'pallet' : 'pallets'}`}
      </p>
      {aoEnviarEmail && (
        <button
          type="button"
          onClick={aoEnviarEmail}
          className="inline-flex h-ctl-s items-center gap-2 rounded-m bg-white/12 px-3 text-[0.84rem] font-semibold hover:bg-white/20"
        >
          <Mail aria-hidden className="size-4" />
          Enviar e-mail
        </button>
      )}
      <AcoesEmLote notas={notas} aoConcluir={aoLimpar} />
      <button
        type="button"
        onClick={aoLimpar}
        className="ml-auto text-[0.84rem] font-semibold hover:underline"
      >
        Limpar seleção
      </button>
    </div>
  );
}

function TabelaNotas({
  notas,
  destaques,
  ordem,
  colunas,
  aoOrdenar,
  aoAbrir,
  aberta,
  selecao,
  children,
}: {
  notas: NotaDaLista[];
  /** Destaques globais (regras de cor do Painel Admin). */
  destaques?: readonly RegraDestaque[];
  ordem: FiltrosNotas['ordem'];
  /** Colunas visíveis, na ordem (a NFD aparece sempre, na frente). */
  colunas: readonly ColunaNotas[];
  aoOrdenar: (ordem: FiltrosNotas['ordem']) => void;
  aoAbrir: (id: number) => void;
  aberta: number | null;
  /** Só para quem pode enviar o e-mail (ações em lote). */
  selecao: {
    selecionadas: Map<number, NotaDaLista>;
    alternar: (notas: NotaDaLista[], marcar: boolean) => void;
  } | null;
  /** Embaixo da tabela, na mesma caixa (o esqueleto ao carregar). */
  children?: ReactNode;
}) {
  const todasMarcadas = Boolean(selecao) && notas.every((n) => selecao!.selecionadas.has(n.id));
  return (
    <div className="overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
      <table data-tabela className="w-full border-collapse text-[0.875rem]">
        <thead>
          <tr className="border-b border-line">
            {selecao && (
              <th className="w-10 pl-3.5">
                <input
                  type="checkbox"
                  aria-label="Marcar todas desta página"
                  checked={todasMarcadas}
                  onChange={(e) => selecao.alternar(notas, e.target.checked)}
                  className="size-4 accent-(--primary)"
                />
              </th>
            )}
            <th className={classeTh}>
              <Ordenar valor="numero" titulo="NFD" ordem={ordem} aoOrdenar={aoOrdenar} />
            </th>
            {colunas.map((c) => (
              <Cabecalho key={c} coluna={c} ordem={ordem} aoOrdenar={aoOrdenar} />
            ))}
          </tr>
        </thead>
        <tbody>
          {notas.map((n) => {
            const destaque = destaqueDaLinha(destaques, n);
            return (
              <tr
                key={n.id}
                onClick={() => aoAbrir(n.id)}
                title={destaque?.descricao}
                className={cn(
                  'cursor-pointer border-b border-line2 last:border-0 hover:bg-surface2',
                  destaque?.fundo,
                  (aberta === n.id || selecao?.selecionadas.has(n.id)) && 'bg-sel',
                )}
              >
                {selecao && (
                  <td className="pl-3.5" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Marcar a nota ${rotuloNota(n)}`}
                      checked={selecao.selecionadas.has(n.id)}
                      onChange={(e) => selecao.alternar([n], e.target.checked)}
                      className="size-4 accent-(--primary)"
                    />
                  </td>
                )}
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-1.5">
                    <PreviaNota id={n.id}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          aoAbrir(n.id);
                        }}
                        aria-label={`Abrir a nota ${rotuloNota(n)}`}
                      >
                        <Placa>{rotuloNota(n)}</Placa>
                      </button>
                    </PreviaNota>
                    {destaque && <span className="sr-only">{destaque.descricao}</span>}
                    {n.manual && (
                      <Keyboard
                        aria-label="lançada manualmente"
                        role="img"
                        className="size-3.5 text-warn"
                      />
                    )}
                  </span>
                </td>
                {colunas.map((c) => (
                  <Celula key={c} coluna={c} nota={n} destaque={destaque} />
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {children}
    </div>
  );
}

function Cabecalho({
  coluna,
  ordem,
  aoOrdenar,
}: {
  coluna: ColunaNotas;
  ordem: FiltrosNotas['ordem'];
  aoOrdenar: (ordem: FiltrosNotas['ordem']) => void;
}) {
  const direita = `${classeTh} text-right`;
  const ordenar = (valor: FiltrosNotas['ordem'], titulo: string) => (
    <th className={direita}>
      <Ordenar valor={valor} titulo={titulo} ordem={ordem} aoOrdenar={aoOrdenar} />
    </th>
  );
  switch (coluna) {
    case 'tipo':
      return <th className={classeTh}>Tipo</th>;
    case 'fornecedor':
      return <th className={classeTh}>Fornecedor</th>;
    case 'nfOrigem':
      return <th className={direita}>NF origem</th>;
    case 'entrada':
      return ordenar('entrada', 'Entrada');
    case 'parada':
      return ordenar('parada', 'Parada há');
    case 'volumes':
      return <th className={direita}>Vol.</th>;
    case 'pallets':
      return <th className={direita}>Plts</th>;
    case 'valor':
      return ordenar('valor', 'Valor');
    case 'status':
      return <th className={classeTh}>Status</th>;
  }
}

function Celula({
  coluna,
  nota: n,
  destaque,
}: {
  coluna: ColunaNotas;
  nota: NotaDaLista;
  destaque: ReturnType<typeof destaqueDaLinha>;
}) {
  switch (coluna) {
    case 'tipo':
      return (
        <td className="px-3">
          <TipoDaNota tipo={n.tipo} />
        </td>
      );
    case 'fornecedor':
      return (
        <td className="max-w-72 px-3">
          <span className="block truncate font-semibold">{n.razaoSocial}</span>
          <span className="block text-[0.78rem] text-ink3 tabular-nums">
            {formatarCnpj(n.cnpj)}
            {n.filial && ` · ${n.filial}`}
          </span>
        </td>
      );
    case 'nfOrigem':
      return (
        <td className="num px-3">
          {n.nfOrigem ? Number(n.nfOrigem).toLocaleString('pt-BR') : '—'}
        </td>
      );
    case 'entrada':
      return <td className="num px-3">{dataCurta(n.entrada)}</td>;
    case 'parada':
      return (
        <td className="num px-3">
          <ParadaHa nota={n} destaque={destaque} />
        </td>
      );
    case 'volumes':
      return <td className="num px-3">{n.volumes || '—'}</td>;
    case 'pallets':
      return <td className="num px-3">{n.pallets ?? '—'}</td>;
    case 'valor':
      return <td className="num px-3 whitespace-nowrap">{formatarMoeda(n.valorCentavos)}</td>;
    case 'status':
      return (
        <td className="px-3">
          <SituacaoNota status={n.status} />
        </td>
      );
  }
}

/** As mesmas notas em colunas por status (rodada 3a, tela 2). */
function QuadroNotas({
  notas,
  destaques,
  aoAbrir,
}: {
  notas: NotaDaLista[];
  destaques: readonly RegraDestaque[];
  aoAbrir: (id: number) => void;
}) {
  const nomes = useNomesStatus();
  const colunas = STATUS_NOTA.map((status) => ({
    status,
    notas: notas.filter((n) => n.status === status),
  })).filter((c) => c.notas.length || c.status !== 'venda');
  return (
    <div className="flex gap-3.5 overflow-x-auto pb-2">
      {colunas.map((coluna) => (
        <section
          key={coluna.status}
          aria-label={nomes[coluna.status]}
          className="flex w-72 shrink-0 flex-col gap-2 rounded-l bg-surface2 p-2.5"
        >
          <h2 className="flex items-center justify-between px-1 text-[0.9rem] font-bold">
            {nomes[coluna.status]}
            <span className="text-[0.8rem] font-medium text-ink3">
              {coluna.notas.length} {coluna.notas.length === 1 ? 'nota' : 'notas'}
            </span>
          </h2>
          {coluna.notas.map((n) => {
            const destaque = destaqueDaLinha(destaques, n);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => aoAbrir(n.id)}
                aria-label={`Abrir a nota ${rotuloNota(n)}`}
                title={destaque?.descricao}
                className={cn(
                  'rounded-m border-(length:--border_w) border-line bg-surface p-3 text-left hover:border-primary',
                  destaque?.fundo,
                )}
              >
                {destaque && <span className="sr-only">{destaque.descricao}</span>}
                <span className="flex items-center gap-2">
                  <Placa>{rotuloNota(n)}</Placa>
                  {n.manual && <Keyboard aria-hidden className="size-3.5 text-warn" />}
                  <span className="ml-auto">
                    <TipoDaNota tipo={n.tipo} />
                  </span>
                </span>
                <span className="mt-2 block truncate text-[0.875rem] font-semibold">
                  {n.razaoSocial}
                </span>
                <span className="mt-0.5 block text-[0.84rem] tabular-nums">
                  {formatarMoeda(n.valorCentavos)}
                </span>
                <span className="mt-1.5 flex gap-3 text-[0.78rem] text-ink3 tabular-nums">
                  <span>
                    <b className="text-ink2">{n.volumes || '—'}</b> cxs
                  </span>
                  <span>
                    <b className="text-ink2">{n.pallets ?? '—'}</b> plts
                  </span>
                  <span className="ml-auto">
                    <ParadaHa nota={n} destaque={destaque} />
                  </span>
                </span>
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}
