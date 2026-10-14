import { CircleAlert, FileCode2, Keyboard, LoaderCircle, RotateCw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import { linhasDoCarimbo, type CategoriaArquivo } from '@/shared/arquivos';
import { resolverConfiguracao } from '@/shared/configuracoes';
import { formatarMoeda, formatarNumeroNota } from '@/shared/formatacao';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import {
  agendadoPara,
  opcoesIniciais,
  problemaDoEnvio,
  rotuloDoBotao,
  type OpcoesEnvio,
} from '@/client/features/emails/regras-envio';
import { ErroApi } from '@/client/lib/api';
import { cameraDisponivel } from '@/client/features/camera/ler-codigo';
import { useTelaEstreita, useToque } from '@/client/lib/usar-tela';
import { cn } from '@/client/lib/utils';
import { CampoLeitura } from './campo-leitura';
import { DialogoPrevia } from './dialogo-previa';
import {
  agruparPorFornecedor,
  aplicarResposta,
  falhaNaLeitura,
  leiturasComProblema,
  novaLeitura,
  paraLancamento,
  pendencia,
  resumir,
  rotuloDaNota,
  type ArquivoDaNota,
  type GrupoFornecedor,
  type Leitura,
} from './leituras';
import { ErrosArquivos, InicioLancamento } from './inicio-lancamento';
import { LancamentoColetor } from './lancamento-coletor';
import { LeituraPelaCamera } from './leitura-pela-camera';
import { NotaLida } from './nota-lida';
import { ResultadoLancamento } from './resultado-lancamento';
import { ResumoLancamento } from './resumo-lancamento';
import { descartarArquivo, novosArquivos, prepararEEnviarArquivo } from './enviar-arquivos';
import {
  apagarArquivo,
  lerPorChave,
  lerPorXml,
  useConfigLancamento,
  useLancar,
  type ResultadoDoLancamento,
} from './usar-lancamento';

/** Intervalo entre consultas enquanto a SEFAZ processa (o Meu DANFE pede ao menos 2 s). */
const ESPERA_CONSULTA = 3_000;
/** Depois disso (~1 min), para de consultar sozinho e oferece "Tentar de novo". */
const MAXIMO_TENTATIVAS = 20;

/**
 * Lançamento de NFDs (requisitos §7; rodada 3a, telas 1, 2, 4 e 7). No coletor em pé (tela
 * estreita) o mesmo lançamento segue o fluxo da rodada 8 (`LancamentoColetor`).
 */
export function PaginaLancamento() {
  const estreita = useTelaEstreita();
  const toque = useToque();
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const [avisoLeitura, setAvisoLeitura] = useState<string | null>(null);
  const [errosArquivos, setErrosArquivos] = useState<string[]>([]);
  const [resultado, setResultado] = useState<{
    lancamento: ResultadoDoLancamento;
    deFora: Leitura[];
    envio: { agendadoPara: number | null } | null;
  } | null>(null);
  const [envioEscolhido, setEnvio] = useState<OpcoesEnvio | null>(null);
  const [previaAberta, setPreviaAberta] = useState(false);
  const [cameraAberta, setCameraAberta] = useState(false);
  const [erroLancar, setErroLancar] = useState<string | null>(null);
  const lancar = useLancar();
  const { data: usuario } = useSessao();
  const podeManual = Boolean(usuario?.permissoes.includes('lancamentoManual'));
  const navigate = useNavigate();
  const { data: config } = useConfigLancamento();
  const configFotos = config?.fotos ?? resolverConfiguracao('fotos', undefined);
  const envio = envioEscolhido ?? opcoesIniciais(config?.emailNfd.modoEnvio);

  const campoRef = useRef<HTMLInputElement>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const temporizadores = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const leiturasRef = useRef(leituras);
  leiturasRef.current = leituras;

  useEffect(() => {
    const mapa = temporizadores.current;
    return () => {
      mapa.forEach((t) => clearTimeout(t));
      leiturasRef.current.forEach(liberarPrevias);
    };
  }, []);

  // Não perder as leituras ao fechar a aba por engano.
  useEffect(() => {
    if (!leituras.length) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [leituras.length]);

  const atualizar = useCallback((chave: string, mudar: (l: Leitura) => Leitura) => {
    setLeituras((atuais) => atuais.map((l) => (l.chave === chave ? mudar(l) : l)));
  }, []);

  /** Ao chegar uma nota lida, ela abre; as outras prontas fecham. */
  const abrirAoLer = useCallback((chave: string) => {
    setAbertas((atuais) => {
      const novas = new Set([chave]);
      for (const l of leiturasRef.current) {
        if (atuais.has(l.chave) && pendencia(l)) novas.add(l.chave);
      }
      return novas;
    });
  }, []);

  const consultar = useCallback(
    async (chave: string) => {
      temporizadores.current.delete(chave);
      try {
        const resposta = await lerPorChave(chave);
        const atual = leiturasRef.current.find((l) => l.chave === chave);
        if (!atual) return; // Tirada da lista enquanto consultava.
        const nova = aplicarResposta(atual, resposta);
        if (nova.estado === 'consultando' && nova.tentativas >= MAXIMO_TENTATIVAS) {
          atualizar(chave, () =>
            falhaNaLeitura(nova, 'A SEFAZ está demorando para responder. Tente de novo.'),
          );
          return;
        }
        atualizar(chave, () => nova);
        if (nova.estado === 'consultando') {
          temporizadores.current.set(
            chave,
            setTimeout(() => void consultar(chave), ESPERA_CONSULTA),
          );
        } else if (nova.estado === 'lida') {
          abrirAoLer(chave);
        }
      } catch (erro) {
        atualizar(chave, (l) =>
          falhaNaLeitura(
            l,
            erro instanceof ErroApi ? erro.message : 'Não foi possível consultar. Tente de novo.',
          ),
        );
      }
    },
    [atualizar, abrirAoLer],
  );

  function aoLer(chave: string) {
    const existente = leiturasRef.current.find((l) => l.chave === chave);
    if (existente) {
      setAvisoLeitura(`A nota ${rotuloDaNota(existente)} já está na lista.`);
      if (existente.estado === 'lida') setAbertas((a) => new Set(a).add(chave));
      return;
    }
    setAvisoLeitura(null);
    setErroLancar(null);
    setLeituras((atuais) => [...atuais, novaLeitura(chave)]);
    void consultar(chave);
  }

  function tentarDeNovo(chave: string) {
    atualizar(chave, (l) => ({ ...novaLeitura(l.chave), ...entradasDoUsuario(l) }));
    void consultar(chave);
  }

  function remover(chave: string) {
    clearTimeout(temporizadores.current.get(chave));
    temporizadores.current.delete(chave);
    const leitura = leiturasRef.current.find((l) => l.chave === chave);
    if (leitura) {
      leitura.arquivos.forEach((a) => a.id && apagarArquivo(a.id));
      liberarPrevias(leitura);
    }
    setLeituras((atuais) => atuais.filter((l) => l.chave !== chave));
    campoRef.current?.focus();
  }

  function mudarArquivo(chave: string, idLocal: string, mudanca: Partial<ArquivoDaNota>) {
    atualizar(chave, (l) => ({
      ...l,
      arquivos: l.arquivos.map((a) => (a.idLocal === idLocal ? { ...a, ...mudanca } : a)),
    }));
  }

  function adicionarArquivos(chave: string, categoria: CategoriaArquivo, arquivos: File[]) {
    const leitura = leiturasRef.current.find((l) => l.chave === chave);
    if (!leitura?.dados || !arquivos.length) return;
    const { nota, fornecedor } = leitura.dados;
    const novos = novosArquivos(arquivos, categoria);
    atualizar(chave, (l) => ({ ...l, arquivos: [...l.arquivos, ...novos] }));
    novos.forEach(
      (novo, i) =>
        void prepararEEnviarArquivo({
          arquivo: arquivos[i],
          novo,
          linhasCarimbo: linhasDoCarimbo(configFotos.carimbo, {
            // Data e hora da foto (câmera), ou as de agora.
            momento: new Date(arquivos[i].lastModified || Date.now()),
            nota: `${nota.documento === 'nf-venda' ? 'NF' : 'NFD'} ${formatarNumeroNota(nota.numero)}`,
            usuario: usuario?.nome || usuario?.email || '',
            fornecedor: fornecedor?.razaoSocial ?? nota.fornecedor.razaoSocial,
            filial: fornecedor?.filial?.nome ?? null,
          }),
          tamanhoKb: configFotos.tamanhoKb,
          aoMudar: (mudanca) => mudarArquivo(chave, novo.idLocal, mudanca),
          continua: () =>
            Boolean(
              leiturasRef.current
                .find((l) => l.chave === chave)
                ?.arquivos.some((a) => a.idLocal === novo.idLocal),
            ),
        }),
    );
  }

  function removerArquivo(chave: string, idLocal: string) {
    descartarArquivo(
      leiturasRef.current
        .find((l) => l.chave === chave)
        ?.arquivos.find((a) => a.idLocal === idLocal),
    );
    atualizar(chave, (l) => ({ ...l, arquivos: l.arquivos.filter((a) => a.idLocal !== idLocal) }));
  }

  async function enviarArquivos(arquivos: FileList | null) {
    if (!arquivos?.length) return;
    const erros: string[] = [];
    for (const arquivo of Array.from(arquivos)) {
      try {
        const resposta = await lerPorXml(await arquivo.text());
        if (resposta.situacao !== 'lida') continue;
        const chave = resposta.nota.chave;
        clearTimeout(temporizadores.current.get(chave));
        temporizadores.current.delete(chave);
        setLeituras((atuais) => {
          const existente = atuais.find((l) => l.chave === chave);
          const nova = aplicarResposta(existente ?? novaLeitura(chave), resposta);
          return existente ? atuais.map((l) => (l.chave === chave ? nova : l)) : [...atuais, nova];
        });
        abrirAoLer(chave);
      } catch (erro) {
        erros.push(
          `${arquivo.name}: ${erro instanceof ErroApi ? erro.message : 'não foi possível ler o arquivo.'}`,
        );
      }
    }
    setErrosArquivos(erros);
    if (arquivoRef.current) arquivoRef.current.value = '';
    campoRef.current?.focus();
  }

  async function confirmarLancamento() {
    setErroLancar(null);
    try {
      const lancamento = await lancar.mutateAsync(paraLancamento(leituras));
      leiturasRef.current.forEach((l) => clearTimeout(temporizadores.current.get(l.chave)));
      temporizadores.current.clear();
      leituras.forEach(liberarPrevias);
      setResultado({
        lancamento,
        deFora: leiturasComProblema(leituras),
        envio: envio.enviar ? { agendadoPara: agendadoPara(envio) } : null,
      });
      setLeituras([]);
      setAbertas(new Set());
      setPreviaAberta(false);
      setEnvio(null);
    } catch (erro) {
      setPreviaAberta(false);
      if (!(erro instanceof ErroApi)) {
        setErroLancar('Não foi possível lançar. Tente de novo.');
        return;
      }
      setErroLancar(erro.message);
      const duplicadas = (erro.dados.duplicadas ?? []) as {
        chave: string;
        lancadaEm: number;
        por: string;
      }[];
      for (const d of duplicadas) {
        atualizar(d.chave, (l) =>
          l.dados
            ? aplicarResposta(l, { ...l.dados, jaLancada: { id: 0, ...d } })
            : falhaNaLeitura(l, 'Já lançada.'),
        );
      }
    }
  }

  function novoLancamento() {
    setResultado(null);
    setAvisoLeitura(null);
    setErrosArquivos([]);
  }

  const enviarXml = (
    <>
      <input
        ref={arquivoRef}
        type="file"
        accept=".xml,text/xml,application/xml"
        multiple
        hidden
        data-testid="arquivo-xml"
        onChange={(e) => void enviarArquivos(e.target.files)}
      />
    </>
  );

  const podeCamera = toque && cameraDisponivel();
  const abrirCamera = podeCamera ? () => setCameraAberta(true) : undefined;
  /** A câmera fica fora das telas do lançamento: segue aberta quando a 1ª nota muda a tela. */
  const comCamera = (conteudo: ReactNode) => (
    <>
      {conteudo}
      {podeCamera && (
        <LeituraPelaCamera
          aberta={cameraAberta}
          aoFechar={() => setCameraAberta(false)}
          aoLer={aoLer}
        />
      )}
    </>
  );

  if (resultado) {
    return (
      <ResultadoLancamento
        lancamento={resultado.lancamento}
        deFora={resultado.deFora}
        envio={resultado.envio}
        aoNovo={novoLancamento}
      />
    );
  }

  if (estreita) {
    return comCamera(
      <LancamentoColetor
        leituras={leituras}
        campo={
          <CampoLeitura
            ref={campoRef}
            aoAbrirCamera={abrirCamera}
            consultando={leituras.some((l) => l.estado === 'consultando')}
            aviso={avisoLeitura}
            placeholder="Aperte o gatilho para ler"
            aoLer={aoLer}
          />
        }
        envio={envio}
        config={config}
        usuario={usuario}
        lancando={lancar.isPending}
        erro={erroLancar}
        aoMudar={(chave, mudanca) => atualizar(chave, (atual) => ({ ...atual, ...mudanca }))}
        aoRemover={remover}
        aoTentar={tentarDeNovo}
        aoAdicionarArquivos={adicionarArquivos}
        aoRemoverArquivo={removerArquivo}
        aoLancar={() => void confirmarLancamento()}
      />,
    );
  }

  if (!leituras.length) {
    return comCamera(
      <>
        {enviarXml}
        <InicioLancamento
          campo={
            <CampoLeitura
              ref={campoRef}
              aoAbrirCamera={abrirCamera}
              grande
              consultando={false}
              aviso={avisoLeitura}
              placeholder="Leia o código de barras do DANFE ou digite a chave de 44 dígitos"
              aoLer={aoLer}
            />
          }
          errosArquivos={errosArquivos}
          aoLeitor={() => campoRef.current?.focus()}
          aoEnviarXml={() => arquivoRef.current?.click()}
          aoManual={podeManual ? () => void navigate('/lancamento/manual') : undefined}
        />
      </>,
    );
  }

  const grupos = agruparPorFornecedor(leituras);
  const problemas = leiturasComProblema(leituras);
  const resumo = resumir(leituras);

  return comCamera(
    <section className="flex flex-col gap-5">
      {enviarXml}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Novo lançamento</h1>
          <p className="mt-1.5 text-[0.9rem] text-ink2">
            Leia o código de barras de cada DANFE. As notas são agrupadas por fornecedor.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => arquivoRef.current?.click()}>
            <FileCode2 aria-hidden />
            Enviar XML
          </Button>
          {podeManual ? (
            // Em outra aba, para não perder as notas lidas.
            <Button variant="secondary" asChild>
              <Link to="/lancamento/manual" target="_blank">
                <Keyboard aria-hidden />
                Lançamento manual
              </Link>
            </Button>
          ) : (
            <Button variant="secondary" disabled title="Requer a permissão Lançamento manual">
              <Keyboard aria-hidden />
              Lançamento manual
            </Button>
          )}
        </div>
      </div>

      <div className="grid items-start gap-5.5 lg:grid-cols-[minmax(0,1fr)_318px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <CampoLeitura
            ref={campoRef}
            aoAbrirCamera={abrirCamera}
            consultando={resumo.consultando > 0}
            aviso={avisoLeitura}
            placeholder="Leia o próximo DANFE ou digite a chave"
            aoLer={aoLer}
          />
          {errosArquivos.length > 0 && <ErrosArquivos erros={errosArquivos} />}

          {problemas.length > 0 && (
            <Grupo
              titulo="Precisam de atenção"
              subtitulo={
                problemas.every((p) => p.estado === 'consultando')
                  ? 'aguardando a consulta'
                  : 'não serão lançadas'
              }
            >
              {problemas.map((l) => (
                <LinhaProblema
                  key={l.chave}
                  leitura={l}
                  aoTentar={() => tentarDeNovo(l.chave)}
                  aoEnviarXml={() => arquivoRef.current?.click()}
                  linkManual={
                    podeManual ? `/lancamento/manual?chave=${encodeURIComponent(l.chave)}` : null
                  }
                  aoRemover={() => remover(l.chave)}
                />
              ))}
            </Grupo>
          )}

          {grupos.map((g) => (
            <GrupoDoFornecedor key={g.cnpj} grupo={g}>
              {g.leituras.map((l) => (
                <NotaLida
                  key={l.chave}
                  leitura={l}
                  aberta={abertas.has(l.chave)}
                  aoAlternar={() =>
                    setAbertas((a) => {
                      const novas = new Set(a);
                      if (!novas.delete(l.chave)) novas.add(l.chave);
                      return novas;
                    })
                  }
                  aoMudar={(mudanca) => atualizar(l.chave, (atual) => ({ ...atual, ...mudanca }))}
                  aoRemover={() => remover(l.chave)}
                  aoAdicionarArquivos={(categoria, arquivos) =>
                    adicionarArquivos(l.chave, categoria, arquivos)
                  }
                  aoRemoverArquivo={(idLocal) => removerArquivo(l.chave, idLocal)}
                />
              ))}
            </GrupoDoFornecedor>
          ))}
        </div>

        <ResumoLancamento
          leituras={leituras}
          config={config}
          envio={envio}
          aoMudarEnvio={setEnvio}
          aoVerPrevia={() => setPreviaAberta(true)}
          lancando={lancar.isPending}
          erro={erroLancar}
          aoLancar={() => void confirmarLancamento()}
        />
      </div>

      {previaAberta && config && (
        <DialogoPrevia
          grupos={grupos}
          config={config}
          rotuloLancar={rotuloDoBotao(resumo.prontas, resumo.fornecedores, envio)}
          lancando={lancar.isPending}
          podeLancar={!problemaDoEnvio(envio)}
          aoLancar={() => void confirmarLancamento()}
          aoFechar={() => setPreviaAberta(false)}
        />
      )}
    </section>,
  );
}

function entradasDoUsuario(l: Leitura) {
  return {
    tipo: l.tipo,
    motivo: l.motivo,
    pallets: l.pallets,
    observacoes: l.observacoes,
    arquivos: l.arquivos,
  };
}

function liberarPrevias(l: Leitura) {
  l.arquivos.forEach((a) => a.previa && URL.revokeObjectURL(a.previa));
}

function Grupo({
  titulo,
  subtitulo,
  direita,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  direita?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-l border-(length:--border_w) border-line bg-surface"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-(length:--border_w) border-line px-4 py-3">
        <h2 className="text-[0.95rem] font-bold">{titulo}</h2>
        {subtitulo && <span className="text-[0.8rem] text-ink3 tabular-nums">{subtitulo}</span>}
        {direita && (
          <span className="ml-auto flex items-center gap-2.5 text-[0.84rem] text-ink2">
            {direita}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

function GrupoDoFornecedor({ grupo, children }: { grupo: GrupoFornecedor; children: ReactNode }) {
  const { cadastro } = grupo;
  const n = grupo.leituras.length;
  return (
    <Grupo
      titulo={grupo.razaoSocial}
      subtitulo={[formatarCnpj(grupo.cnpj), cadastro?.filial?.nome].filter(Boolean).join(' · ')}
      direita={
        <>
          {n} {n === 1 ? 'nota' : 'notas'} ·{' '}
          <b className="text-ink tabular-nums">{formatarMoeda(grupo.valorCentavos)}</b>
        </>
      }
    >
      {!cadastro ? (
        <Aviso tom="alerta" className="mx-4 mt-3 mb-1">
          <b>Fornecedor novo.</b> Será criado a partir da nota com cadastro incompleto: falta a
          filial e os e-mails de contato.
        </Aviso>
      ) : (
        cadastro.incompleto && (
          <Aviso tom="alerta" className="mx-4 mt-3 mb-1">
            <b>Cadastro incompleto:</b> falta a filial ou os e-mails de contato.{' '}
            <Link
              to={`/fornecedores/${cadastro.id}`}
              target="_blank"
              className="font-semibold underline"
            >
              Completar cadastro
            </Link>
          </Aviso>
        )
      )}
      {children}
    </Grupo>
  );
}

const ICONE_PROBLEMA = {
  consultando: LoaderCircle,
  'ja-lancada': X,
  'nao-encontrada': CircleAlert,
  erro: CircleAlert,
  lida: CircleAlert,
};

function LinhaProblema({
  leitura,
  aoTentar,
  aoEnviarXml,
  linkManual,
  aoRemover,
}: {
  leitura: Leitura;
  aoTentar: () => void;
  aoEnviarXml: () => void;
  /** Lançamento manual com a chave preenchida (abre em outra aba). */
  linkManual: string | null;
  aoRemover: () => void;
}) {
  const Icone = ICONE_PROBLEMA[leitura.estado];
  const esperando = leitura.estado === 'consultando';
  const nota = leitura.dados?.nota;
  const titulo = nota
    ? `${nota.documento === 'nf-venda' ? 'NF' : 'NFD'} ${rotuloDaNota(leitura).replace(/^NF /, '')} · ${leitura.dados?.fornecedor?.razaoSocial ?? nota.fornecedor.razaoSocial}`
    : leitura.chave.replace(/(\d{4})(?=\d)/g, '$1 ');
  // Erro do Meu DANFE ou da SEFAZ (não do conteúdo da nota): vale tentar de novo.
  const podeTentar = leitura.estado === 'nao-encontrada' || (leitura.estado === 'erro' && !nota);

  return (
    <div className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line2 px-4 py-3 text-[0.875rem] last:border-0">
      <span
        className={cn(
          'grid size-6 place-items-center rounded-full',
          esperando ? 'bg-info-bg text-info' : 'bg-err-bg text-err',
        )}
      >
        <Icone aria-hidden className={cn('size-3.5', esperando && 'animate-spin')} />
      </span>
      <div className="min-w-0">
        <p className="font-semibold tabular-nums">{titulo}</p>
        <p className="mt-0.5 text-[0.8rem] text-ink3">{leitura.mensagem}</p>
      </div>
      {esperando ? (
        <div className="flex items-center gap-2">
          <span className="text-[0.8rem] text-ink3">aguardando</span>
          <Button variant="ghost" size="sm" onClick={aoRemover} aria-label="Remover">
            <X aria-hidden />
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-1.5">
          {podeTentar && (
            <Button variant="ghost" size="sm" onClick={aoTentar}>
              <RotateCw aria-hidden />
              Tentar de novo
            </Button>
          )}
          {podeTentar && (
            <Button variant="ghost" size="sm" onClick={aoEnviarXml}>
              Enviar XML
            </Button>
          )}
          {leitura.estado === 'ja-lancada' && Boolean(leitura.dados?.jaLancada?.id) && (
            // Em outra aba, para não perder as leituras (rodada 3a, tela 2: "Ver nota").
            <Button variant="ghost" size="sm" asChild>
              {leitura.dados!.jaLancada!.naLixeira ? (
                // Na lixeira o detalhe da nota não abre (404): leva à Lixeira.
                <Link to="/lixeira" target="_blank">
                  Ver na Lixeira
                </Link>
              ) : (
                <Link to={`/notas?nota=${leitura.dados!.jaLancada!.id}`} target="_blank">
                  Ver nota
                </Link>
              )}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={aoRemover}>
            Remover
          </Button>
          {podeTentar && linkManual && (
            <Button variant="secondary" size="sm" asChild>
              <Link to={linkManual} target="_blank">
                Lançar manualmente
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
