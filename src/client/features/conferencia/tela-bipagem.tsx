import { ArrowLeft, Camera, CameraOff, Check, Clock, Copy, Keyboard, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calcularConferencia,
  fraseDivergencia,
  interpretarCodigo,
  type LinhaConferencia,
} from '@/shared/conferencia';
import { Carregando } from '@/client/components/carregando';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { cameraDisponivel } from '@/client/features/camera/ler-codigo';
import { cn } from '@/client/lib/utils';
import { juntarLeituras, novoIdCliente } from './fila-leituras';
import { CampoNumero, Folha } from './folha';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useSalvarPreferencias } from '@/client/features/perfil/usar-preferencias';
import { sinalizar, type AjustesLeitura } from './sinais';
import {
  useConcluirConferencia,
  useConferencia,
  useFilaLeituras,
  useVincularGtin,
  type DadosConferencia,
} from './usar-conferencia';
import { VisorCamera } from './visor-camera';

const numero = (n: number) => n.toLocaleString('pt-BR');
const hora = (ms: number) =>
  new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

type Mensagem = { tom: 'ok' | 'aviso'; texto: string };

/** Telas B a F: bipando as caixas, código novo, sem internet, peças fora da caixa e concluir. */
export function TelaBipagem({
  id,
  usuarioId,
  aoSair,
}: {
  id: number;
  usuarioId: number;
  aoSair: () => void;
}) {
  const { data, error } = useConferencia(usuarioId, id);
  if (!data) {
    return error ? (
      <section className="mx-auto max-w-xl">
        <Aviso tom="alerta">{error.message}</Aviso>
        <Button variant="secondary" className="mt-4" onClick={aoSair}>
          Voltar à lista
        </Button>
      </section>
    ) : (
      <Carregando rotulo="Carregando a conferência…">
        <p className="text-ink3">Carregando a conferência…</p>
      </Carregando>
    );
  }
  return <Bipagem id={id} usuarioId={usuarioId} dados={data} aoSair={aoSair} />;
}

function Bipagem({
  id,
  usuarioId,
  dados,
  aoSair,
}: {
  id: number;
  usuarioId: number;
  dados: DadosConferencia;
  aoSair: () => void;
}) {
  const { fila, adicionar, semInternet, erro } = useFilaLeituras(usuarioId, id);
  const { data: usuario } = useSessao();
  const salvarPreferencias = useSalvarPreferencias();
  // Muda na hora, mesmo sem internet; a conta guarda quando o salvamento passa.
  const [ajustes, setAjustes] = useState<AjustesLeitura>(() => ({
    leituraSom: usuario?.preferencias.leituraSom ?? true,
    leituraVibracao: usuario?.preferencias.leituraVibracao ?? true,
    leituraContinua: usuario?.preferencias.leituraContinua ?? true,
  }));
  const [codigo, setCodigo] = useState('');
  const [camera, setCamera] = useState(false);
  const [mensagem, setMensagem] = useState<Mensagem | null>(null);
  const [gtinNovo, setGtinNovo] = useState<string | null>(null);
  const [manual, setManual] = useState<LinhaConferencia | null>(null);
  const [concluir, setConcluir] = useState(false);
  const [concluida, setConcluida] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const concluidaNoServidor = dados.conferencia.status === 'concluida';

  const leituras = useMemo(
    () => juntarLeituras(dados.leituras, fila, dados.catalogo, dados.itens),
    [dados, fila],
  );
  const resumo = useMemo(
    () =>
      calcularConferencia(
        dados.itens,
        leituras,
        new Map(dados.catalogo.map((p) => [p.codigo, p.pecasPorCaixa])),
      ),
    [dados, leituras],
  );
  const aguardando = fila.length;
  const algumaFolha = Boolean(gtinNovo || manual || concluir);

  // Leitor USB e coletor digitam no campo e mandam Enter: o campo fica sempre pronto.
  useEffect(() => {
    if (!algumaFolha) entrada.current?.focus();
  }, [algumaFolha]);

  const mudarAjustes = (alteracao: Partial<AjustesLeitura>) => {
    setAjustes((atual) => ({ ...atual, ...alteracao }));
    salvarPreferencias.mutate(alteracao);
  };

  const bipar = (texto: string) => {
    const lido = interpretarCodigo(texto);
    if (!lido) {
      sinalizar('aviso', ajustes);
      setMensagem({
        tom: 'aviso',
        texto: `Código não reconhecido (${texto.trim().slice(0, 30)}). Bipe o QR ou o código de barras da etiqueta.`,
      });
      return;
    }
    const idCliente = novoIdCliente();
    const depois = juntarLeituras(
      dados.leituras,
      [
        ...fila,
        {
          idCliente,
          codigo: texto.trim(),
          lidaEm: Date.now(),
          manual: false,
          codigoItem: null,
          pecas: null,
          motivo: '',
        },
      ],
      dados.catalogo,
      dados.itens,
    ).at(-1)!;
    adicionar({
      idCliente,
      codigo: texto.trim(),
      lidaEm: Date.now(),
      manual: false,
      codigoItem: null,
      pecas: null,
      motivo: '',
    });
    const serie = lido.serie ? `série ${lido.serie} de ` : '';
    if (depois.situacao === 'repetida') {
      sinalizar('aviso', ajustes);
      setMensagem({
        tom: 'aviso',
        texto: `Caixa já lida · ${serie}${depois.codigoItem ?? lido.gtin}. Não contou de novo.`,
      });
    } else if (depois.situacao === 'desconhecida') {
      sinalizar('aviso', ajustes);
      setMensagem(null);
      setGtinNovo(lido.gtin);
      if (!ajustes.leituraContinua) setCamera(false);
    } else {
      sinalizar('certo', ajustes);
      setMensagem({ tom: 'ok', texto: `Caixa contada · ${serie}${depois.codigoItem}` });
      if (!ajustes.leituraContinua) setCamera(false);
    }
  };

  if (concluida || concluidaNoServidor) {
    return (
      <section className="mx-auto max-w-xl">
        <Cabecalho dados={dados} aoSair={aoSair} />
        <Aviso className="mt-4">
          <strong>Conferência concluída.</strong>{' '}
          {concluida ?? (dados.conferencia.divergente ? 'Com divergência.' : 'Tudo confere.')} O
          resultado está na linha do tempo da transferência.
        </Aviso>
        <Button className="mt-4" onClick={aoSair}>
          Conferir outra transferência
        </Button>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-3 pb-24">
      <Cabecalho dados={dados} aoSair={aoSair} />

      {semInternet && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-m bg-warn-bg px-3 py-2 text-[0.86rem] font-semibold text-warn"
        >
          <WifiOff aria-hidden className="size-4" /> Sem internet · {aguardando}{' '}
          {aguardando === 1 ? 'leitura guardada' : 'leituras guardadas'} no aparelho
        </div>
      )}
      {erro && <Aviso tom="alerta">{erro}</Aviso>}

      {camera && (
        <VisorCamera
          aoLer={bipar}
          dica={
            semInternet
              ? 'Pode continuar bipando'
              : `Aponte para o QR da etiqueta${ajustes.leituraContinua ? ' · leitura contínua' : ''}`
          }
        />
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (codigo.trim()) bipar(codigo);
          setCodigo('');
        }}
      >
        <Entrada
          ref={entrada}
          aria-label="Código da caixa"
          placeholder="Bipe ou digite o QR / código de barras"
          autoComplete="off"
          enterKeyHint="send"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          className="h-12 flex-1"
        />
        {cameraDisponivel() && (
          <Button
            type="button"
            variant="secondary"
            className="h-12"
            aria-pressed={camera}
            aria-label={camera ? 'Fechar a câmera' : 'Ler pela câmera'}
            onClick={() => setCamera((c) => !c)}
          >
            {camera ? <CameraOff /> : <Camera />}
          </Button>
        )}
      </form>

      <div className="rounded-l border-(length:--border_w) border-line bg-surface p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-display text-ink">
            <span className="text-[2rem] font-bold">{resumo.caixasLidas}</span>
            <span className="text-[1.05rem] font-semibold text-ink2">
              {' '}
              / {dados.volumes} caixas
            </span>
          </p>
          <p className="text-[0.84rem] text-ink3">
            {aguardando > 0
              ? `${aguardando} aguardando envio`
              : `${dados.notas.length} ${dados.notas.length === 1 ? 'NFD' : 'NFDs'} · ${resumo.linhas.length} itens`}
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line2">
          <div
            className="h-full bg-ok"
            style={{
              width: `${Math.min(100, (resumo.caixasLidas / Math.max(1, dados.volumes)) * 100)}%`,
            }}
          />
        </div>
      </div>

      {resumo.gtinsDesconhecidos.length > 0 && !gtinNovo && (
        <Aviso tom="alerta">
          {resumo.gtinsDesconhecidos.length === 1
            ? '1 código bipado ainda não está ligado a um item da nota.'
            : `${resumo.gtinsDesconhecidos.length} códigos bipados ainda não estão ligados a um item da nota.`}{' '}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => setGtinNovo(resumo.gtinsDesconhecidos[0])}
          >
            Ligar agora
          </button>
        </Aviso>
      )}

      <ul className="overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface">
        {resumo.linhas.map((l) => (
          <li key={l.codigo} className="border-b border-line2 last:border-0">
            <button
              type="button"
              onClick={() => setManual(l)}
              aria-label={`${l.descricao || l.codigo}: somar peças fora da caixa`}
              className={cn(
                'flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left hover:bg-surface2',
                l.diferenca !== 0 && l.conferido > 0 && 'bg-surface2',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">
                  {l.descricao || 'Fora das NFDs'}
                </span>
                <span className="block text-[0.8rem] text-ink3">
                  {l.codigo}
                  {l.notas.length > 0 &&
                    ` · NFD ${l.notas.map((n) => numero(n.numero)).join(', ')}`}
                </span>
                {l.pecasManuais > 0 && (
                  <span className="mt-1 inline-block rounded-s bg-warn-bg px-1.5 text-[0.75rem] font-semibold text-warn">
                    +{l.pecasManuais} peças manuais
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span
                  className={cn(
                    'block font-display text-[1.05rem] font-bold',
                    l.diferenca === 0 ? 'text-ok' : 'text-err',
                  )}
                >
                  {l.caixasEsperadas != null
                    ? `${l.caixas}/${l.caixasEsperadas} cx`
                    : `${l.caixas} cx`}
                </span>
                <span className="block text-[0.78rem] text-ink3">
                  {l.pecasPorCaixa ? `${l.pecasPorCaixa} pç/cx · ` : ''}
                  {l.conferido} de {l.esperado} pç
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <UltimasLeituras leituras={leituras} />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.86rem] text-ink2">
        <label className="flex items-center gap-2">
          <Interruptor
            checked={ajustes.leituraSom}
            onCheckedChange={(v) => mudarAjustes({ leituraSom: v })}
          />
          Som
        </label>
        <label className="flex items-center gap-2">
          <Interruptor
            checked={ajustes.leituraVibracao}
            onCheckedChange={(v) => mudarAjustes({ leituraVibracao: v })}
          />
          Vibração
        </label>
        <label className="flex items-center gap-2">
          <Interruptor
            checked={ajustes.leituraContinua}
            onCheckedChange={(v) => mudarAjustes({ leituraContinua: v })}
          />
          Leitura contínua
        </label>
      </div>

      {mensagem && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-22 z-30 mx-auto flex max-w-lg items-center gap-3 rounded-l bg-side px-4 py-3 text-[0.88rem] text-white shadow-lg"
        >
          {mensagem.tom === 'ok' ? (
            <Check aria-hidden className="size-5 shrink-0 text-ok" />
          ) : (
            <Copy aria-hidden className="size-5 shrink-0 text-warn" />
          )}
          <span className="flex-1">{mensagem.texto}</span>
          <button
            type="button"
            className="text-[0.8rem] underline"
            onClick={() => setMensagem(null)}
          >
            Fechar
          </button>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t-(length:--border_w) border-line bg-surface px-4 py-3">
        <div className="mx-auto flex max-w-xl gap-3">
          <Button
            variant="secondary"
            className="h-12 flex-1"
            onClick={() => entrada.current?.focus()}
          >
            <Keyboard aria-hidden /> Digitar
          </Button>
          <Button
            className="h-12 flex-[2]"
            disabled={semInternet || aguardando > 0}
            onClick={() => setConcluir(true)}
          >
            {semInternet ? 'Concluir quando voltar a internet' : 'Concluir'}
          </Button>
        </div>
      </div>

      {gtinNovo && (
        <FolhaGtinNovo
          id={id}
          dados={dados}
          gtin={gtinNovo}
          semInternet={semInternet}
          aoFechar={() => setGtinNovo(null)}
        />
      )}
      {manual && (
        <FolhaPecasManuais
          linha={manual}
          aoFechar={() => setManual(null)}
          aoSomar={(pecas, motivo) => {
            adicionar({
              idCliente: novoIdCliente(),
              codigo: '',
              lidaEm: Date.now(),
              manual: true,
              codigoItem: manual.codigo,
              pecas,
              motivo,
            });
            setManual(null);
            setMensagem({ tom: 'ok', texto: `Somadas ${pecas} peças manuais em ${manual.codigo}` });
          }}
        />
      )}
      {concluir && (
        <FolhaConcluir
          id={id}
          dados={dados}
          resumo={resumo}
          aoFechar={() => setConcluir(false)}
          aoConcluir={setConcluida}
        />
      )}
    </section>
  );
}

function Cabecalho({ dados, aoSair }: { dados: DadosConferencia; aoSair: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon" aria-label="Voltar à lista" onClick={aoSair}>
        <ArrowLeft />
      </Button>
      <div className="min-w-0">
        <h1 className="t-display text-title">{dados.transferencia.codigo}</h1>
        <p className="truncate text-[0.88rem] text-ink2">{dados.transferencia.fornecedor}</p>
      </div>
    </div>
  );
}

function UltimasLeituras({ leituras }: { leituras: ReturnType<typeof juntarLeituras> }) {
  const ultimas = leituras.slice(-5).reverse();
  if (!ultimas.length) return null;
  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface px-3.5 py-2.5">
      <h2 className="t-label text-ink2">Últimas leituras</h2>
      <ul className="mt-1">
        {ultimas.map((l) => (
          <li
            key={l.idCliente}
            className="flex items-center gap-3 border-b border-line2 py-2 last:border-0"
          >
            <span
              aria-hidden
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full',
                l.situacao === 'contada' || l.situacao === 'manual'
                  ? 'bg-ok-bg text-ok'
                  : 'bg-warn-bg text-warn',
              )}
            >
              {l.situacao === 'repetida' ? (
                <Copy className="size-3.5" />
              ) : (
                <Check className="size-3.5" />
              )}
            </span>
            <span className="min-w-0 text-[0.86rem]">
              <span className="block font-semibold text-ink">
                {l.codigoItem ?? l.gtin}
                {l.serie && <span className="font-normal"> · série {l.serie}</span>}
                {l.manual && <span className="font-normal"> · {l.pecas} peças manuais</span>}
              </span>
              <span className="flex items-center gap-1 text-[0.78rem] text-ink3">
                {hora(l.lidaEm)} ·{' '}
                {l.enviada ? (
                  l.situacao === 'repetida' ? (
                    'repetida, não contou'
                  ) : l.situacao === 'desconhecida' ? (
                    'código novo, falta ligar'
                  ) : (
                    'enviado'
                  )
                ) : (
                  <>
                    <Clock aria-hidden className="size-3" /> aguardando envio
                  </>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tela C: GTIN que ainda não está no catálogo do fornecedor → item da nota + peças por caixa. */
function FolhaGtinNovo({
  id,
  dados,
  gtin,
  semInternet,
  aoFechar,
}: {
  id: number;
  dados: DadosConferencia;
  gtin: string;
  semInternet: boolean;
  aoFechar: () => void;
}) {
  const vincular = useVincularGtin(id);
  const itens = useMemo(() => {
    const porCodigo = new Map<
      string,
      { codigo: string; descricao: string; notas: number[]; pecas: number }
    >();
    for (const i of dados.itens) {
      const atual = porCodigo.get(i.codigo) ?? {
        codigo: i.codigo,
        descricao: i.descricao,
        notas: [],
        pecas: 0,
      };
      atual.pecas += i.quantidade;
      if (!atual.notas.includes(i.numeroNota)) atual.notas.push(i.numeroNota);
      porCodigo.set(i.codigo, atual);
    }
    return [...porCodigo.values()];
  }, [dados.itens]);
  const [codigoItem, setCodigoItem] = useState(itens[0]?.codigo ?? '');
  const [pecas, setPecas] = useState(
    () => dados.catalogo.find((p) => p.codigo === itens[0]?.codigo)?.pecasPorCaixa ?? 1,
  );

  return (
    <Folha aberta aoFechar={aoFechar} titulo="Caixa nova no catálogo">
      <p className="text-[0.88rem] text-ink2">
        GTIN <strong className="text-ink">{gtin}</strong> ainda não está ligado a um produto da{' '}
        {dados.transferencia.fornecedor}. Escolha o item da nota:
      </p>
      <fieldset className="mt-3 flex flex-col gap-2">
        <legend className="sr-only">Item da nota</legend>
        {itens.map((i) => (
          <label
            key={i.codigo}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-m border-(length:--border_w) px-3 py-2.5',
              codigoItem === i.codigo ? 'border-2 border-navy' : 'border-line',
            )}
          >
            <input
              type="radio"
              name="item-gtin"
              className="mt-1 size-4 accent-(--primary)"
              checked={codigoItem === i.codigo}
              onChange={() => {
                setCodigoItem(i.codigo);
                const conhecido = dados.catalogo.find((p) => p.codigo === i.codigo)?.pecasPorCaixa;
                if (conhecido) setPecas(conhecido);
              }}
            />
            <span>
              <span className="block font-semibold text-ink">{i.descricao}</span>
              <span className="block text-[0.8rem] text-ink3">
                {i.codigo} · NFD {i.notas.map(numero).join(', ')} · {i.pecas} pç
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="mt-4">
        <Campo
          id="pecas-por-caixa"
          rotulo="Peças por caixa"
          dica="Impresso na etiqueta como “Embalagem: 6 PC”."
        >
          <CampoNumero id="pecas-por-caixa" valor={pecas} aoMudar={setPecas} />
        </Campo>
      </div>
      {semInternet && (
        <Aviso tom="alerta" className="mt-3">
          Sem internet: a leitura ficou guardada. Ligue o código quando a conexão voltar.
        </Aviso>
      )}
      {vincular.error && (
        <p role="alert" className="mt-3 text-[0.88rem] font-medium text-err">
          {vincular.error.message}
        </p>
      )}
      <Button
        className="mt-4 h-12 w-full"
        disabled={semInternet || !codigoItem || pecas < 1 || vincular.isPending}
        onClick={() =>
          vincular.mutate({ gtin, codigoItem, pecasPorCaixa: pecas }, { onSuccess: aoFechar })
        }
      >
        {vincular.isPending ? 'Ligando…' : 'Ligar e contar esta caixa'}
      </Button>
      <p className="mt-2 text-center text-[0.84rem] text-ink3">Da próxima vez será automático.</p>
    </Folha>
  );
}

/** Tela E: peças fora da caixa (o ~1% que cai), somadas à mão no item. */
function FolhaPecasManuais({
  linha,
  aoFechar,
  aoSomar,
}: {
  linha: LinhaConferencia;
  aoFechar: () => void;
  aoSomar: (pecas: number, motivo: string) => void;
}) {
  const [pecas, setPecas] = useState(1);
  const [motivo, setMotivo] = useState('');
  return (
    <Folha aberta aoFechar={aoFechar} titulo="Peças fora da caixa">
      <p className="text-[0.88rem] text-ink2">
        <strong className="text-ink">{linha.descricao || linha.codigo}</strong> · {linha.codigo}
      </p>
      <div className="mt-3 flex flex-col gap-3">
        <Campo id="pecas-manuais" rotulo="Quantidade de peças">
          <CampoNumero id="pecas-manuais" valor={pecas} aoMudar={setPecas} />
        </Campo>
        <Campo id="motivo-manual" rotulo="Motivo">
          <Entrada
            id="motivo-manual"
            placeholder="Peças soltas no pallet"
            maxLength={200}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </Campo>
        <Aviso>
          Fica marcado como <strong>lançamento manual</strong> na conferência.
        </Aviso>
      </div>
      <Button
        className="mt-4 h-12 w-full"
        disabled={pecas < 1 || pecas > 100_000}
        onClick={() => aoSomar(pecas, motivo)}
      >
        Somar {pecas} {pecas === 1 ? 'peça' : 'peças'}
      </Button>
    </Folha>
  );
}

/** Tela F: concluir; a divergência não bloqueia, vai para a linha do tempo. */
function FolhaConcluir({
  id,
  dados,
  resumo,
  aoFechar,
  aoConcluir,
}: {
  id: number;
  dados: DadosConferencia;
  resumo: ReturnType<typeof calcularConferencia>;
  aoFechar: () => void;
  aoConcluir: (frase: string) => void;
}) {
  const concluir = useConcluirConferencia(id);
  const [observacao, setObservacao] = useState('');
  const [aberta] = useState(() => Date.now());
  const minutos = Math.max(1, Math.round((aberta - dados.conferencia.iniciadaEm) / 60000));
  return (
    <Folha aberta aoFechar={aoFechar} titulo="Concluir conferência">
      {resumo.divergente ? (
        <Aviso tom="alerta">
          <strong>{fraseDivergencia(resumo)}.</strong> A saída não é bloqueada; a divergência vai
          para a linha do tempo.
        </Aviso>
      ) : (
        <Aviso>Tudo confere com as NFDs.</Aviso>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-3 rounded-l border-(length:--border_w) border-line p-3 text-[0.84rem]">
        <div>
          <dt className="text-ink3">Caixas lidas</dt>
          <dd className="font-semibold text-ink">
            {resumo.caixasLidas} de {dados.volumes}
          </dd>
        </div>
        <div>
          <dt className="text-ink3">Manuais</dt>
          <dd className="font-semibold text-ink">{resumo.pecasManuais} peças</dd>
        </div>
        <div>
          <dt className="text-ink3">Repetidas ignoradas</dt>
          <dd className="font-semibold text-ink">{resumo.repetidas}</dd>
        </div>
        <div>
          <dt className="text-ink3">Tempo</dt>
          <dd className="font-semibold text-ink">{minutos} min</dd>
        </div>
      </dl>
      <div className="mt-3">
        <Campo id="observacao-conferencia" rotulo="Observação">
          <Entrada
            id="observacao-conferencia"
            placeholder="Opcional"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </Campo>
      </div>
      {concluir.error && (
        <p role="alert" className="mt-3 text-[0.88rem] font-medium text-err">
          {concluir.error.message}
        </p>
      )}
      <Button
        className="mt-4 h-12 w-full"
        disabled={concluir.isPending}
        onClick={() => concluir.mutate(observacao, { onSuccess: (r) => aoConcluir(r.detalhe) })}
      >
        {resumo.divergente ? 'Concluir com divergência' : 'Concluir conferência'}
      </Button>
      <Button variant="ghost" className="mt-2 w-full" onClick={aoFechar}>
        Continuar bipando
      </Button>
    </Folha>
  );
}
