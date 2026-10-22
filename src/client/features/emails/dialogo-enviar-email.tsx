import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Send, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { montarEmailNfd, rotuloNotaEmail, type DadosEmailNfd } from '@/shared/emails/modelo-nfd';
import { formatarDiaHora, formatarMoeda } from '@/shared/formatacao';
import { codigoLancamento } from '@/shared/notas';
import { Placa } from '@/client/components/placa';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useConfigLancamento } from '@/client/features/lancamento/usar-lancamento';
import { api, lerResposta } from '@/client/lib/api';
import { cn } from '@/client/lib/utils';
import { enviarPorFornecedor, type EstadoEmail } from './enviar-emails';
import { EstadoDoEmail } from './estado-do-email';
import { OpcoesEnvioEmail } from './opcoes-envio';
import { QuadroEmail } from './quadro-email';
import { agendadoPara, problemaDoEnvio, type OpcoesEnvio } from './regras-envio';

function useSelecao(notaIds: number[]) {
  return useQuery({
    // Fora de ['emails']: o envio atualiza essas consultas, e esta não pode mudar no meio.
    queryKey: ['selecao-email', notaIds],
    queryFn: async () => lerResposta(await api.emails.nfd.selecao.$post({ json: { notaIds } })),
    // A seleção é lida uma vez ao abrir: o envio muda o "já enviado".
    staleTime: Infinity,
    gcTime: 0,
  });
}

type Selecao = NonNullable<ReturnType<typeof useSelecao>['data']>;
type NotaDaSelecao = Selecao['fornecedores'][number]['notas'][number];

/**
 * Enviar o e-mail de NFD depois do lançamento (rodada 7, "Reenviar e-mail de NFD"), com uma ou
 * mais notas: um e-mail por fornecedor. A nota que já teve e-mail fica de fora até a pessoa
 * confirmar que vai de novo (decidido com o usuário).
 */
export function DialogoEnviarEmail({
  notaIds,
  aoFechar,
}: {
  notaIds: number[];
  aoFechar: () => void;
}) {
  const queryClient = useQueryClient();
  const selecao = useSelecao(notaIds);
  const { data: config } = useConfigLancamento();
  const { data: usuario } = useSessao();
  const [incluidas, setIncluidas] = useState<Set<number>>(new Set());
  const [mensagem, setMensagem] = useState('');
  const [envio, setEnvio] = useState<OpcoesEnvio>({ enviar: true, agendar: false, quando: '' });
  const [escolhido, setEscolhido] = useState(0);
  const [celular, setCelular] = useState(false);
  const [momento] = useState(() => Date.now());
  const [estados, setEstados] = useState<Map<number, EstadoEmail> | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Reenvio: responder na conversa do e-mail anterior é o recomendado (rodada 7).
  const [responder, setResponder] = useState(true);

  const grupos = (selecao.data?.fornecedores ?? []).map((g) => ({
    ...g,
    notas: g.notas.filter((n) => !n.jaEnviado || incluidas.has(n.notaId)),
  }));
  // Ao enviar, o lote fica congelado: o andamento de cada e-mail continua na tela.
  const [lote, setLote] = useState<typeof grupos | null>(null);
  const comNotas = lote ?? grupos.filter((g) => g.notas.length);
  const jaEnviadas = (selecao.data?.fornecedores ?? []).flatMap((g) =>
    g.notas.filter((n) => n.jaEnviado),
  );
  const atual = comNotas[Math.min(escolhido, comNotas.length - 1)];
  const enviando = estados !== null;
  const terminou =
    enviando && comNotas.every((g) => estados.get(g.fornecedorId)?.etapa === 'concluido');
  const comConversa = comNotas.filter((g) => conversaDoGrupo(g));
  const problemaEnvio = problemaDoEnvio(envio);
  const temFalta = comNotas.some((g) => g.notas.some((n) => n.dados.tipo === 'falta'));

  const html =
    atual && config && usuario
      ? montarEmailNfd(
          dadosDaPrevia(atual, {
            momento,
            usuario: usuario.nome || usuario.email,
            assinatura: usuario.temAssinatura ? `/api/perfil/assinatura/${usuario.id}` : null,
            mensagem,
            ambienteTestes: config.envio.ambienteTestes,
            modelo: config.emailNfd.modelo,
            visual: config.emailNfd.visual,
          }),
          config.emailNfd.notasDetalhadas,
        ).html
      : null;

  async function enviar() {
    if (!selecao.data) return;
    setErro(null);
    setEstados(new Map());
    setLote(comNotas);
    try {
      await enviarPorFornecedor(
        comNotas,
        selecao.data.limiteAnexosMb,
        (fornecedorId) => {
          const doFornecedor = comNotas.find((g) => g.fornecedorId === fornecedorId)!.notas;
          return {
            notaIds: doFornecedor.map((n) => n.notaId),
            agendadoPara: agendadoPara(envio),
            mensagem,
            reenviar: doFornecedor.some((n) => n.jaEnviado),
            responderA: responder
              ? (conversaDoGrupo(comNotas.find((g) => g.fornecedorId === fornecedorId)!)?.emailId ??
                null)
              : null,
          };
        },
        (fornecedorId, estado) =>
          setEstados((atuais) => new Map(atuais ?? []).set(fornecedorId, estado)),
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar os e-mails.');
    } finally {
      void queryClient.invalidateQueries({ queryKey: ['notas'] });
      void queryClient.invalidateQueries({ queryKey: ['emails'] });
    }
  }

  const n = comNotas.length;
  const rotuloEnviar = `${envio.agendar ? 'Agendar' : 'Enviar'} ${n} ${n === 1 ? 'e-mail' : 'e-mails'}`;

  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && (!enviando || terminou) && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed inset-4 z-50 flex flex-col overflow-hidden rounded-l bg-surface shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] md:inset-y-6 md:left-[max(1.5rem,calc(50vw-36rem))] md:right-[max(1.5rem,calc(50vw-36rem))] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line">
          <div className="grid min-h-0 flex-1 md:grid-cols-[400px_minmax(0,1fr)]">
            <div className="flex min-h-0 flex-col gap-4 overflow-y-auto border-b-(length:--border_w) border-line p-5 md:border-r-(length:--border_w) md:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Dialog.Title className="t-h3 text-title">Enviar e-mail de NFD</Dialog.Title>
                  <Dialog.Description className="mt-1 text-[0.82rem] text-ink3">
                    {notaIds.length}{' '}
                    {notaIds.length === 1 ? 'nota selecionada' : 'notas selecionadas'} · um e-mail
                    por fornecedor
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Fechar"
                  disabled={enviando && !terminou}
                  className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2 disabled:opacity-40"
                >
                  <X aria-hidden className="size-4.5" />
                </Dialog.Close>
              </div>

              {selecao.isPending && <p className="text-ink2">Carregando as notas…</p>}
              {selecao.error && <Aviso tom="alerta">{selecao.error.message}</Aviso>}

              {jaEnviadas.length > 0 && (
                <JaEnviadas
                  notas={jaEnviadas}
                  incluidas={incluidas}
                  bloqueado={enviando}
                  aoMudar={(notaId, incluir) =>
                    setIncluidas((atuais) => {
                      const novas = new Set(atuais);
                      if (incluir) novas.add(notaId);
                      else novas.delete(notaId);
                      return novas;
                    })
                  }
                />
              )}

              {comConversa.length > 0 && !enviando && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="sr-only">Como enviar as notas que já tiveram e-mail</legend>
                  <OpcaoConversa
                    marcada={responder}
                    aoMarcar={() => setResponder(true)}
                    titulo="Responder na mesma conversa"
                    texto={`Assunto "${conversaDoGrupo(comConversa[0])!.assunto}", para os mesmos destinatários. Recomendado.`}
                  />
                  <OpcaoConversa
                    marcada={!responder}
                    aoMarcar={() => setResponder(false)}
                    titulo="Enviar um e-mail novo"
                    texto="As notas num e-mail só, com os destinatários atuais do cadastro."
                  />
                </fieldset>
              )}

              {selecao.data && !n && (
                <Aviso tom="alerta">
                  Nenhuma nota vai no e-mail. Marque "Enviar de novo" nas que já tiveram e-mail para
                  incluí-las.
                </Aviso>
              )}

              <ul className="flex flex-col gap-2" aria-label="E-mails">
                {comNotas.map((g, i) => {
                  const estado = estados?.get(g.fornecedorId);
                  return (
                    <li key={g.fornecedorId}>
                      <button
                        type="button"
                        aria-pressed={g === atual}
                        onClick={() => setEscolhido(i)}
                        className={cn(
                          'flex w-full items-start gap-2.5 rounded-m border-(length:--border_w) px-3 py-2.5 text-left',
                          g === atual ? 'border-primary' : 'border-line hover:bg-surface2',
                        )}
                      >
                        <Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-ink2" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.88rem] font-bold">
                            {g.razaoSocial}
                          </span>
                          <span className="block text-[0.78rem] text-ink3 tabular-nums">
                            {g.notas.length} {g.notas.length === 1 ? 'nota' : 'notas'} ·{' '}
                            {formatarMoeda(g.notas.reduce((s, x) => s + x.dados.valorCentavos, 0))}
                            {' · '}
                            {config?.envio.ambienteTestes
                              ? 'ambiente de testes'
                              : `${g.para.length + g.copia.length} destinatários`}
                          </span>
                          {responder && conversaDoGrupo(g) && (
                            <span className="block truncate text-[0.78rem] text-ink2">
                              Resposta na conversa: {conversaDoGrupo(g)!.assunto}
                            </span>
                          )}
                        </span>
                        {estado && (
                          <span className="shrink-0 text-[0.8rem]">
                            <EstadoDoEmail estado={estado} />
                          </span>
                        )}
                      </button>
                      {estado?.etapa === 'concluido' && estado.situacao === 'falhou' && (
                        <p className="mt-1 text-[0.8rem] font-medium text-err">{estado.erro}</p>
                      )}
                    </li>
                  );
                })}
              </ul>

              {!enviando && n > 0 && (
                <>
                  <div>
                    <label htmlFor="mensagem-email" className="t-label mb-1.5 block text-ink2">
                      Mensagem antes das notas (opcional)
                    </label>
                    <textarea
                      id="mensagem-email"
                      rows={2}
                      maxLength={1000}
                      value={mensagem}
                      onChange={(e) => setMensagem(e.target.value)}
                      className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-[0.9rem] text-ink focus-visible:border-focus"
                    />
                  </div>
                  <OpcoesEnvioEmail
                    config={config}
                    valor={envio}
                    aoMudar={setEnvio}
                    temFalta={temFalta}
                    semEscolha
                  />
                </>
              )}
              {erro && <Aviso tom="alerta">{erro}</Aviso>}
            </div>

            <div className="flex min-h-0 flex-col bg-bg">
              <div className="flex items-center justify-between gap-3 border-b-(length:--border_w) border-line bg-surface px-5 py-3">
                <p className="text-[0.88rem] text-ink2">Como os destinatários vão ver</p>
                <div
                  role="radiogroup"
                  aria-label="Tamanho da tela"
                  className="inline-flex rounded-m border-(length:--border_w) border-line p-0.75"
                >
                  {[
                    { valor: false, rotulo: 'Computador' },
                    { valor: true, rotulo: 'Celular' },
                  ].map((o) => (
                    <button
                      key={o.rotulo}
                      type="button"
                      role="radio"
                      aria-checked={celular === o.valor}
                      onClick={() => setCelular(o.valor)}
                      className={cn(
                        'h-[calc(var(--ctl-s)-6px)] rounded-s px-3 text-[0.82rem] font-semibold',
                        celular === o.valor
                          ? 'bg-surface2 text-ink shadow-[inset_0_0_0_1px_var(--line)]'
                          : 'text-ink2 hover:text-ink',
                      )}
                    >
                      {o.rotulo}
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {html ? (
                  <QuadroEmail html={html} celular={celular} assinaturaDe={usuario?.id} />
                ) : (
                  selecao.data && (
                    <p className="py-10 text-center text-[0.9rem] text-ink3">
                      A prévia aparece quando houver nota no e-mail.
                    </p>
                  )
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t-(length:--border_w) border-line bg-surface px-5 py-3">
                {terminou ? (
                  <Button onClick={aoFechar}>Fechar</Button>
                ) : (
                  <>
                    <Button variant="ghost" disabled={enviando} onClick={aoFechar}>
                      Cancelar
                    </Button>
                    <Button
                      disabled={enviando || !n || !config || Boolean(problemaEnvio)}
                      onClick={() => void enviar()}
                    >
                      <Send aria-hidden />
                      {enviando ? 'Enviando…' : rotuloEnviar}
                    </Button>
                  </>
                )}
              </div>
              {problemaEnvio && !enviando && (
                <p className="bg-surface px-5 pb-3 text-right text-[0.8rem] text-ink3">
                  {problemaEnvio}
                </p>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type GrupoDaSelecao = Selecao['fornecedores'][number];

/**
 * Conversa em que o reenvio responde: a do e-mail mais recente entre as notas do grupo que já
 * tiveram e-mail (só e-mails que já saíram). null = não há conversa (vai como e-mail novo).
 */
function conversaDoGrupo(grupo: GrupoDaSelecao) {
  const maisRecente = grupo.notas
    .filter((n) => n.jaEnviado && grupo.conversas.some((c) => c.emailId === n.jaEnviado!.emailId))
    .sort((a, b) => b.jaEnviado!.quando - a.jaEnviado!.quando)[0];
  return maisRecente
    ? grupo.conversas.find((c) => c.emailId === maisRecente.jaEnviado!.emailId)!
    : null;
}

/** Opção do reenvio (rodada 7, "Reenviar e-mail de NFD"). */
function OpcaoConversa({
  marcada,
  aoMarcar,
  titulo,
  texto,
}: {
  marcada: boolean;
  aoMarcar: () => void;
  titulo: string;
  texto: string;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer gap-3 rounded-m border-(length:--border_w) px-3.5 py-3',
        marcada ? 'border-primary' : 'border-line hover:bg-surface2',
      )}
    >
      <input
        type="radio"
        name="como-reenviar"
        checked={marcada}
        onChange={aoMarcar}
        className="mt-0.5 size-4 accent-(--primary)"
      />
      <span className="min-w-0">
        <span className="block text-[0.88rem] font-bold">{titulo}</span>
        <span className="block text-[0.8rem] break-words text-ink3">{texto}</span>
      </span>
    </label>
  );
}

/** Aviso das notas que já tiveram e-mail: ficam de fora até marcar "Enviar de novo". */
function JaEnviadas({
  notas,
  incluidas,
  bloqueado,
  aoMudar,
}: {
  notas: NotaDaSelecao[];
  incluidas: Set<number>;
  bloqueado: boolean;
  aoMudar: (notaId: number, incluir: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <Aviso tom="alerta">
        <b>
          {notas.length === 1
            ? 'Esta nota já teve o e-mail enviado'
            : 'Estas notas já tiveram o e-mail enviado'}
        </b>{' '}
        e ficam de fora, para o fornecedor não receber em duplicidade. Marque "Enviar de novo" se
        devem ir mesmo assim.
      </Aviso>
      <ul className="flex flex-col rounded-m border-(length:--border_w) border-line">
        {notas.map((nota) => {
          const ja = nota.jaEnviado!;
          return (
            <li
              key={nota.notaId}
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line2 px-3 py-2.5 last:border-0"
            >
              <Placa>{rotuloNotaEmail(nota.dados).replace(/^NFD /, '')}</Placa>
              <span className="min-w-0 flex-1 text-[0.82rem] text-ink2">
                {ja.situacao === 'agendado' ? 'Agendado para' : 'Enviado em'}{' '}
                <b className="text-ink">{formatarDiaHora(ja.quando)}</b> por {ja.por}
                {ja.vezes > 1 && ` · ${ja.vezes} vezes`}
              </span>
              <label className="flex items-center gap-1.5 text-[0.84rem] font-semibold">
                <input
                  type="checkbox"
                  disabled={bloqueado}
                  checked={incluidas.has(nota.notaId)}
                  onChange={(e) => aoMudar(nota.notaId, e.target.checked)}
                  className="size-4 accent-(--primary)"
                />
                Enviar de novo
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** O e-mail de um fornecedor para a prévia, igual ao que o Worker vai montar. */
function dadosDaPrevia(
  grupo: Selecao['fornecedores'][number],
  extra: {
    momento: number;
    usuario: string;
    assinatura: string | null;
    mensagem: string;
    ambienteTestes: string[] | null;
    modelo: DadosEmailNfd['modelo'];
    visual: DadosEmailNfd['visual'];
  },
): DadosEmailNfd {
  const lancamentos = new Set(grupo.notas.map((n) => n.lancamentoId));
  const notas = grupo.notas.map((n) => n.dados);
  const contar = (campo: 'fotos' | 'comunicados') => notas.reduce((s, x) => s + x.anexos[campo], 0);
  return {
    // Notas de lançamentos diferentes: só a data (decidido com o usuário).
    codigo: lancamentos.size === 1 ? codigoLancamento(grupo.notas[0].lancamentoId) : null,
    momento: extra.momento,
    usuario: extra.usuario,
    posterior: true,
    mensagem: extra.mensagem,
    fornecedor: {
      razaoSocial: grupo.razaoSocial,
      cnpj: grupo.cnpj,
      filial: grupo.filial,
      comerciais: grupo.comerciais,
    },
    notas,
    partes: [
      {
        fotos: contar('fotos'),
        comunicados: contar('comunicados'),
        danfes: notas.filter((x) => x.anexos.danfe).length,
        xmls: notas.filter((x) => x.anexos.xml).length,
        notas: notas.map((x) => x.numero),
      },
    ],
    ambienteTestes: extra.ambienteTestes
      ? {
          destinatariosReais: [...grupo.para, ...grupo.copia],
          redirecionadoPara: extra.ambienteTestes,
        }
      : null,
    imagens: { logo: '/marca/logo.png', assinatura: extra.assinatura },
    modelo: extra.modelo,
    visual: extra.visual,
  };
}
