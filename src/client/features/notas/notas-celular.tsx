import { CircleAlert, CircleCheck, ScanBarcode, Search, SlidersHorizontal } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA } from '@/shared/alertas';
import { formatarMoeda, formatarNumeroNota } from '@/shared/formatacao';
import {
  PERIODOS_ENTRADA,
  ROTULOS_PERIODOS,
  type AbaNotas,
  type FiltrosNotas,
} from '@/shared/lista-notas';
import { partesDaChave } from '@/shared/nfe/chave-acesso';
import { CarregandoCartoes } from '@/client/components/carregando';
import { Placa } from '@/client/components/placa';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Selecao } from '@/client/components/ui/campo';
import { FiltroCampo } from '@/client/features/campos-personalizados/filtro-campo';
import { useBuscarAgora, type ResultadoBusca } from '@/client/features/busca/usar-busca';
import { cameraDisponivel } from '@/client/features/camera/ler-codigo';
import type { Visao } from '@/client/features/visoes/usar-visoes';
import { LeitorCamera } from '@/client/features/camera/leitor-camera';
import { useNomesStatus } from '@/client/features/status/usar-status';
import { cn } from '@/client/lib/utils';
import { destaqueDaLinha, type DestaqueDaNota } from './destaque';
import { ListaNotasVazia } from './lista-vazia';
import { rotuloNota } from './rotulo-nota';
import type { ListaNotas, NotaDaLista } from './usar-notas';

const ORDEM: Record<FiltrosNotas['ordem'], string> = {
  parada: 'mais antigas primeiro',
  entrada: 'mais recentes primeiro',
  valor: 'maior valor primeiro',
  numero: 'maior número primeiro',
};

/** Situação na gaveta de filtros: as abas da lista no computador. */
const SITUACOES: { aba: AbaNotas; titulo: string }[] = [
  { aba: 'pendentes', titulo: 'Pendente' },
  { aba: 'paradas', titulo: 'Parada' },
  { aba: 'em-transferencia', titulo: 'Em transferência' },
  { aba: 'arquivadas', titulo: 'Arquivada' },
  { aba: 'todas', titulo: 'Todas' },
];

type Props = {
  data: ListaNotas | undefined;
  carregando: boolean;
  atualizando: boolean;
  erro: Error | null;
  filtros: FiltrosNotas;
  busca: string;
  aoBuscar: (texto: string) => void;
  mudar: (mudanca: Partial<FiltrosNotas>, manterPagina?: boolean) => void;
  aoLimpar: () => void;
  /** Limpa os filtros e fica na mesma situação (filtro sem resultado). */
  aoLimparFiltros: () => void;
  podeLancar: boolean;
  /** Esperando as visões para saber se abre na visão inicial. */
  esperandoInicial: boolean;
  aoAbrir: (id: number) => void;
  /** Visões salvas e publicadas (rodada 7, "Visão salva" na gaveta de filtros). */
  visoes: Visao[];
  visaoAtiva: Visao | null;
  aoAplicarVisao: (visao: Visao) => void;
};

/**
 * Notas no celular e no coletor (rodada 7, `4-celular-consulta.html`): busca (também pela
 * câmera), atalhos Pendentes e Paradas, filtros numa gaveta e as notas em cartões.
 */
export function NotasCelular({
  data,
  carregando,
  atualizando,
  erro,
  filtros,
  busca,
  aoBuscar,
  mudar,
  aoLimpar,
  aoLimparFiltros,
  podeLancar,
  esperandoInicial,
  aoAbrir,
  visoes,
  visaoAtiva,
  aoAplicarVisao,
}: Props) {
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const contadores = data?.contadores;
  // Fora a situação (que tem os atalhos), quantos filtros estão ligados.
  const ligados = [
    filtros.tipo,
    filtros.filialId,
    filtros.fornecedorId,
    filtros.entrada !== 'todas',
    filtros.lancamento !== 'todos',
    filtros.campo,
    visaoAtiva,
  ].filter(Boolean).length;

  return (
    <section className="flex flex-col gap-3">
      <h1 className="sr-only">Notas</h1>
      <div className="flex h-12 items-center gap-2.5 rounded-l border-(length:--border_w) border-line bg-surface pl-3.5">
        <Search aria-hidden className="size-4.5 shrink-0 text-ink3" />
        <input
          type="search"
          aria-label="Buscar notas"
          value={busca}
          onChange={(e) => aoBuscar(e.target.value)}
          placeholder="NFD, fornecedor ou chave"
          className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink3"
        />
        {cameraDisponivel() && <BuscaPelaCamera aoAbrir={aoAbrir} />}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-0.5">
        <Atalho ativo={filtros.aba === 'pendentes'} onClick={() => mudar({ aba: 'pendentes' })}>
          Pendentes{contadores && ` · ${contadores.pendentes}`}
        </Atalho>
        <Atalho ativo={filtros.aba === 'paradas'} onClick={() => mudar({ aba: 'paradas' })}>
          Paradas{contadores && ` · ${contadores.paradas}`}
        </Atalho>
        <Atalho
          ativo={ligados > 0 || !['pendentes', 'paradas'].includes(filtros.aba)}
          onClick={() => setFiltrosAbertos(true)}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          Filtros{ligados > 0 && ` · ${ligados}`}
        </Atalho>
      </div>

      {data && (
        <p className="flex justify-between gap-3 text-[0.84rem] text-ink2">
          <span>
            {data.totais.notas} {data.totais.notas === 1 ? 'nota' : 'notas'} ·{' '}
            {ORDEM[filtros.ordem]}
          </span>
          <b className="text-ink tabular-nums">{formatarMoeda(data.totais.valorCentavos)}</b>
        </p>
      )}

      {(carregando || esperandoInicial) && !erro && (
        <CarregandoCartoes
          rotulo="Carregando as notas…"
          avisoDemora="Está demorando mais que o normal. A conexão pode estar lenta; os filtros continuam valendo."
          quantidade={3}
          linhas={2}
          className="gap-2.5 xl:grid-cols-1"
        />
      )}
      {erro && <Aviso tom="alerta">{erro.message}</Aviso>}
      {data && !esperandoInicial && data.notas.length === 0 && (
        <div className="rounded-l border-(length:--border_w) border-line bg-surface">
          <ListaNotasVazia
            data={data}
            filtros={filtros}
            temFiltro={Boolean(
              filtros.tipo ||
              filtros.fornecedorId ||
              filtros.filialId ||
              filtros.busca ||
              filtros.entrada !== 'todas' ||
              filtros.lancamento !== 'todos' ||
              filtros.campo,
            )}
            podeLancar={podeLancar}
            aoLimpar={aoLimparFiltros}
            aoVerTodas={() => mudar({ aba: 'todas' })}
            aoVerTipo={(tipo) => mudar({ tipo })}
            aoAbrir={aoAbrir}
            tamanho="bloco"
          />
        </div>
      )}
      <ul className={cn('flex flex-col gap-2.5', atualizando && 'opacity-60')}>
        {!esperandoInicial &&
          data?.notas.map((n) => (
            <li key={n.id}>
              <CartaoNota
                nota={n}
                destaque={destaqueDaLinha(data?.destaques, n)}
                aoAbrir={() => aoAbrir(n.id)}
              />
            </li>
          ))}
      </ul>

      {data && data.totais.notas > data.porPagina && (
        <div className="flex items-center justify-between gap-3 text-[0.84rem] text-ink2">
          <Button
            variant="secondary"
            className="h-11"
            disabled={filtros.pagina <= 1}
            onClick={() => mudar({ pagina: filtros.pagina - 1 }, true)}
          >
            Anterior
          </Button>
          <span className="tabular-nums">
            {(filtros.pagina - 1) * data.porPagina + 1}–
            {Math.min(filtros.pagina * data.porPagina, data.totais.notas)} de {data.totais.notas}
          </span>
          <Button
            variant="secondary"
            className="h-11"
            disabled={filtros.pagina * data.porPagina >= data.totais.notas}
            onClick={() => mudar({ pagina: filtros.pagina + 1 }, true)}
          >
            Próxima
          </Button>
        </div>
      )}

      <GavetaFiltros
        aberta={filtrosAbertos}
        aoFechar={() => setFiltrosAbertos(false)}
        data={data}
        filtros={filtros}
        mudar={mudar}
        aoLimpar={aoLimpar}
        visoes={visoes}
        visaoAtiva={visaoAtiva}
        aoAplicarVisao={aoAplicarVisao}
      />
    </section>
  );
}

function Atalho({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={cn(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-m border-(length:--border_w) px-3.5 text-[0.875rem] font-semibold whitespace-nowrap',
        ativo ? 'border-primary bg-primary text-onprimary' : 'border-line bg-surface text-ink2',
      )}
    >
      {children}
    </button>
  );
}

/** Cartão da nota (rodada 7, "Notas no celular"). */
function CartaoNota({
  nota: n,
  destaque,
  aoAbrir,
}: {
  nota: NotaDaLista;
  /** Destaque global da nota (regras de cor do Painel Admin). */
  destaque: DestaqueDaNota | null;
  aoAbrir: () => void;
}) {
  const aguardando = n.status === 'pendente' || n.status === 'em-transferencia';
  const detalhe = [n.volumes ? `${n.volumes} vol.` : null, n.filial].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      onClick={aoAbrir}
      aria-label={`Abrir a nota ${rotuloNota(n)}`}
      title={destaque?.descricao}
      className={cn(
        'block w-full rounded-l border-(length:--border_w) border-line bg-surface p-3.5 text-left hover:border-primary',
        destaque?.fundo,
      )}
    >
      {destaque && <span className="sr-only">{destaque.descricao}</span>}
      <span className="flex items-start justify-between gap-2">
        <Placa>{rotuloNota(n)}</Placa>
        <TipoDaNota tipo={n.tipo} />
      </span>
      <span className="mt-2 block truncate font-semibold text-ink">{n.razaoSocial}</span>
      <span className="mt-1.5 flex items-center gap-3 text-[0.84rem]">
        {aguardando ? (
          <span
            title={`Prazo do fornecedor: ${n.prazo} dias`}
            className={cn(
              'rounded-s py-0.5 tabular-nums',
              destaque
                ? `font-bold ${destaque.texto}`
                : n.parada
                  ? 'bg-err-bg px-1.5 font-bold text-err'
                  : 'text-ink3',
            )}
          >
            parada há {n.dias} d
          </span>
        ) : (
          <SituacaoNota status={n.status} />
        )}
        <span className="flex-1 text-right text-ink3 tabular-nums">{detalhe}</span>
        <b className="text-ink tabular-nums">{formatarMoeda(n.valorCentavos)}</b>
      </span>
    </button>
  );
}

/** Gaveta de filtros (rodada 7, "Filtros"): cada escolha já vale; "Ver N notas" fecha. */
function GavetaFiltros({
  aberta,
  aoFechar,
  data,
  filtros,
  mudar,
  aoLimpar,
  visoes,
  visaoAtiva,
  aoAplicarVisao,
}: Pick<Props, 'visoes' | 'visaoAtiva' | 'aoAplicarVisao'> & {
  aberta: boolean;
  aoFechar: () => void;
  data: ListaNotas | undefined;
  filtros: FiltrosNotas;
  mudar: Props['mudar'];
  aoLimpar: () => void;
}) {
  const total = data?.totais.notas;
  return (
    <Dialog.Root open={aberta} onOpenChange={(abrir) => !abrir && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(10,14,38,0.45)]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[18px] bg-surface px-4 pt-2.5 pb-4"
        >
          <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line" />
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="t-h3 text-title">Filtros</Dialog.Title>
            <button
              type="button"
              onClick={aoLimpar}
              className="text-[0.9rem] font-semibold text-primary underline"
            >
              Limpar
            </button>
          </div>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto pb-2">
            <Grupo titulo="Situação">
              {SITUACOES.map(({ aba, titulo }) => (
                <Opcao key={aba} ativa={filtros.aba === aba} onClick={() => mudar({ aba })}>
                  {titulo}
                </Opcao>
              ))}
            </Grupo>
            <Grupo titulo="Tipo">
              {TIPOS_NOTA.map((t) => (
                <Opcao
                  key={t}
                  ativa={filtros.tipo === t}
                  onClick={() => mudar({ tipo: filtros.tipo === t ? undefined : t })}
                >
                  {ROTULOS_TIPO_NOTA[t]}
                </Opcao>
              ))}
            </Grupo>
            <label className="flex flex-col gap-1.5">
              <span className="text-[0.84rem] font-semibold text-ink2">Filial</span>
              <Selecao
                className="h-12"
                value={filtros.filialId ?? ''}
                onChange={(e) => mudar({ filialId: Number(e.target.value) || undefined })}
              >
                <option value="">Todas</option>
                {data?.opcoes.filiais.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.codigo} – {f.nome}
                  </option>
                ))}
              </Selecao>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[0.84rem] font-semibold text-ink2">Entrada</span>
              <Selecao
                className="h-12"
                value={filtros.entrada}
                onChange={(e) => mudar({ entrada: e.target.value as FiltrosNotas['entrada'] })}
              >
                {PERIODOS_ENTRADA.map((p) => (
                  <option key={p} value={p}>
                    {ROTULOS_PERIODOS[p][0].toUpperCase() + ROTULOS_PERIODOS[p].slice(1)}
                  </option>
                ))}
              </Selecao>
            </label>
            <div className="flex flex-col gap-1.5 empty:hidden">
              <FiltroCampo
                campo={filtros.campo}
                valor={filtros.valorCampo}
                aoMudar={mudar}
                grande
              />
            </div>
            {visoes.length > 0 && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[0.84rem] font-semibold text-ink2">Visão salva</span>
                <Selecao
                  className="h-12"
                  value={visaoAtiva?.id ?? ''}
                  onChange={(e) => {
                    const v = visoes.find((x) => x.id === Number(e.target.value));
                    if (v) aoAplicarVisao(v);
                    // Sem visão: fica com os filtros de agora.
                    else mudar({ aba: filtros.aba });
                  }}
                >
                  <option value="">Nenhuma</option>
                  {visoes.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nome}
                    </option>
                  ))}
                </Selecao>
              </label>
            )}
          </div>
          <Button className="mt-3 h-13 w-full text-[1rem]" onClick={aoFechar}>
            {total === undefined
              ? 'Ver as notas'
              : `Ver ${total} ${total === 1 ? 'nota' : 'notas'}`}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[0.84rem] font-semibold text-ink2">{titulo}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Opcao({
  ativa,
  onClick,
  children,
}: {
  ativa: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={onClick}
      className={cn(
        'h-11 rounded-m border-(length:--border_w) px-3.5 text-[0.875rem] font-semibold',
        ativa ? 'border-primary bg-primary text-onprimary' : 'border-line bg-surface text-ink2',
      )}
    >
      {children}
    </button>
  );
}

/**
 * Busca pela câmera (rodada 7, "Buscar pela câmera"): lê o código do DANFE e mostra a nota
 * encontrada, com "Abrir a nota".
 */
function BuscaPelaCamera({ aoAbrir }: { aoAbrir: (id: number) => void }) {
  const nomes = useNomesStatus();
  const [aberta, setAberta] = useState(false);
  const [lida, setLida] = useState<
    | { chave: string; estado: 'buscando' }
    | { chave: string; estado: 'achou'; nota: ResultadoBusca['notas'][number] }
    | { chave: string; estado: 'nao-achou' }
  >();
  const buscarAgora = useBuscarAgora();
  const fechar = () => {
    setAberta(false);
    setLida(undefined);
  };
  const numero = lida && formatarNumeroNota(partesDaChave(lida.chave).numero);

  return (
    <>
      <button
        type="button"
        onClick={() => setAberta(true)}
        aria-label="Buscar pela câmera"
        className="grid size-12 shrink-0 place-items-center rounded-r-l text-ink2 hover:text-ink"
      >
        <ScanBarcode aria-hidden className="size-5" />
      </button>
      <LeitorCamera
        aberto={aberta}
        aoFechar={fechar}
        aoLer={(chave) => {
          setLida({ chave, estado: 'buscando' });
          buscarAgora(chave)
            .then((r) =>
              setLida(
                r.notas[0]
                  ? { chave, estado: 'achou', nota: r.notas[0] }
                  : { chave, estado: 'nao-achou' },
              ),
            )
            .catch(() => setLida({ chave, estado: 'nao-achou' }));
        }}
        resultado={
          lida &&
          (lida.estado === 'buscando' ? (
            <p role="status" className="py-3 text-center text-ink2">
              Procurando a nota {numero}…
            </p>
          ) : lida.estado === 'achou' ? (
            <>
              <p className="flex items-center gap-2.5 font-semibold">
                <CircleCheck aria-hidden className="size-5 shrink-0 text-ok" />
                NFD {formatarNumeroNota(lida.nota.numero)} encontrada
              </p>
              <p className="mt-0.5 pl-7.5 text-[0.84rem] text-ink3">
                {lida.nota.razaoSocial} · {nomes[lida.nota.status]}
                {lida.nota.status === 'pendente' && ` · ${lida.nota.dias} d`}
              </p>
              <Button
                className="mt-3.5 h-13 w-full text-[1rem]"
                onClick={() => {
                  const id = lida.nota.id;
                  fechar();
                  aoAbrir(id);
                }}
              >
                Abrir a nota
              </Button>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2.5 font-semibold">
                <CircleAlert aria-hidden className="size-5 shrink-0 text-err" />
                NFD {numero} não foi lançada
              </p>
              <p className="mt-0.5 pl-7.5 text-[0.84rem] text-ink3">
                Nenhuma nota lançada com esta chave.
              </p>
              <Button
                variant="secondary"
                className="mt-3.5 h-12 w-full"
                onClick={() => setLida(undefined)}
              >
                Ler outro código
              </Button>
            </>
          ))
        }
      />
    </>
  );
}
