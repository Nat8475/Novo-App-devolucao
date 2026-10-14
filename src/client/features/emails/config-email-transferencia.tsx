import { Eye, Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { formatarTamanho } from '@/shared/arquivos';
import type { ModoEnvio } from '@/shared/configuracoes';
import {
  type EventoTransferencia,
  montarEmailTransferencia,
  montarRespostaTransferencia,
} from '@/shared/emails/modelo-transferencia';
import { Aviso } from '@/client/components/ui/aviso';
import { CampoEmails } from '@/client/components/ui/campo-emails';
import { Interruptor } from '@/client/components/ui/interruptor';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import type { EscolhasEmail, GrupoAnexo, PreviaEmailTransferencia } from './emails-fase-2';
import { QuadroEmail } from './quadro-email';
import { agendadoPara, problemaDoEnvio } from './regras-envio';

/** Escolhas da tela (requisitos §9.2: "configuração do e-mail ao criar a transferência"). */
export type EstadoEmailTransferencia = Omit<EscolhasEmail, 'agendadoPara'> & {
  enviar: boolean;
  agendar: boolean;
  quando: string;
};

export function estadoInicialEmail(previa: PreviaEmailTransferencia): EstadoEmailTransferencia {
  return {
    enviar: previa.modoEnvio !== 'opcional-desmarcado' && !previa.jaEnviado,
    agendar: false,
    quando: '',
    para: previa.para,
    copia: previa.copia,
    assunto: previa.assuntoPadrao,
    mensagem: '',
    linkFilial: previa.link.disponivel,
    anexos: {
      danfe: previa.anexosPadrao.danfe,
      xml: previa.anexosPadrao.xml,
      fotos: previa.anexosPadrao.fotos,
      comunicados: previa.anexosPadrao.comunicados,
    },
    comprovantes: previa.comprovantes.map((c) => c.id),
  };
}

/** O que vai para o envio (null = não enviar). */
export function escolhasDoEstado(e: EstadoEmailTransferencia): EscolhasEmail | null {
  if (!e.enviar) return null;
  return { ...e, agendadoPara: agendadoPara(e) };
}

/** O que impede enviar (null = pode). */
export function problemaDoEmail(
  e: EstadoEmailTransferencia,
  previa: PreviaEmailTransferencia,
): string | null {
  if (!e.enviar) return null;
  const fora = previa.fixos.filter((f) => !e.para.includes(f));
  if (fora.length) return 'Os e-mails fixos não podem sair dos destinatários.';
  if (!e.para.length && !previa.envio.ambienteTestes) return 'Informe pelo menos um destinatário.';
  return problemaDoEnvio(e);
}

const ROTULO_GRUPO: Record<GrupoAnexo, string> = {
  danfe: 'DANFEs',
  xml: 'XMLs',
  fotos: 'Fotos',
  comunicados: 'Comunicados de retorno',
};

function resumoGrupo(previa: PreviaEmailTransferencia, grupo: GrupoAnexo) {
  const n = previa.anexos;
  if (grupo === 'danfe') return { qtd: n.filter((x) => x.danfe).length, tamanho: null };
  if (grupo === 'xml') return { qtd: n.filter((x) => x.xml).length, tamanho: null };
  const lista = n.flatMap((x) => (grupo === 'fotos' ? x.fotos : x.comunicados));
  return { qtd: lista.length, tamanho: lista.reduce((s, a) => s + a.tamanho, 0) };
}

/** "2 NFDs" etc. para o texto puro. */
const modoOpcional = (m: ModoEnvio) => m !== 'sempre';

/**
 * Configuração do e-mail da transferência e das respostas na conversa (rodada 4): destinatários e
 * cópias editáveis (os fixos não saem), assunto, mensagem, anexos marcáveis, link da filial,
 * assinatura, agora ou agendar e a prévia ao vivo. `resumido` = painéis de reagendar, cancelar e
 * entrega (a prévia abre num botão).
 */
export function ConfigEmailTransferencia({
  previa,
  valor,
  aoMudar,
  resumido = false,
  eventoProvisorio,
}: {
  previa: PreviaEmailTransferencia;
  /** O que foi digitado no painel, antes da ação (a prévia usa até o evento existir). */
  eventoProvisorio?: EventoTransferencia | null;
  valor: EstadoEmailTransferencia;
  aoMudar: (v: EstadoEmailTransferencia) => void;
  resumido?: boolean;
}) {
  const { data: usuario } = useSessao();
  const [vendo, setVendo] = useState(!resumido);
  const [editando, setEditando] = useState(!resumido);
  const [momento] = useState(() => Date.now());
  const mudar = (m: Partial<EstadoEmailTransferencia>) => aoMudar({ ...valor, ...m });
  const resposta = previa.evento !== 'transferencia';
  const nomeUsuario = usuario?.nome || usuario?.email || '';
  const comum = {
    momento,
    usuario: nomeUsuario,
    mensagem: valor.mensagem,
    ambienteTestes: previa.envio.ambienteTestes
      ? {
          destinatariosReais: [...valor.para, ...valor.copia],
          redirecionadoPara: previa.envio.ambienteTestes,
        }
      : null,
    imagens: {
      logo: '/marca/logo.png',
      assinatura: usuario?.temAssinatura ? `/api/perfil/assinatura/${usuario.id}` : null,
    },
    rodape: previa.rodape,
  };
  const conta = (g: GrupoAnexo) => (valor.anexos[g] ? resumoGrupo(previa, g).qtd : 0);
  const comprovantesMarcados = previa.comprovantes.filter((c) => valor.comprovantes.includes(c.id));
  const eventoPrevia = eventoProvisorio ?? previa.dadosEvento ?? null;
  let email;
  try {
    email =
      resposta && !eventoPrevia
        ? null
        : resposta
          ? montarRespostaTransferencia({
              ...comum,
              transferencia: previa.transferencia,
              assuntoConversa: previa.conversa?.assunto ?? previa.assuntoPadrao,
              original: previa.conversa
                ? { momento: previa.conversa.momento, usuario: previa.conversa.usuario }
                : null,
              evento:
                eventoPrevia!.tipo === 'entrega'
                  ? {
                      ...eventoPrevia!,
                      anexos: {
                        canhotos: comprovantesMarcados.filter((c) => c.tipo === 'canhoto').length,
                        comunicados: comprovantesMarcados.filter((c) => c.tipo === 'comunicado')
                          .length,
                      },
                    }
                  : eventoPrevia!,
              textoAbertura: previa.textoAbertura,
            })
          : montarEmailTransferencia({
              ...comum,
              transferencia: previa.transferencia,
              assunto: valor.assunto,
              anexos: {
                danfes: conta('danfe'),
                xmls: conta('xml'),
                fotos: conta('fotos'),
                comunicados: conta('comunicados'),
              },
              link:
                valor.linkFilial && previa.link.disponivel
                  ? {
                      url: `${location.origin}/f/…`,
                      expiraEm: momento + previa.link.expiraDias * 86_400_000,
                    }
                  : null,
              modelo: previa.modelo,
            });
  } catch {
    email = null;
  }
  const destinatarios = valor.para.length + valor.copia.length;

  return (
    <section
      aria-label="E-mail"
      className="flex flex-col gap-3.5 rounded-l border-(length:--border_w) border-line bg-surface p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Mail aria-hidden className="size-4 text-ink2" />
        <h3 className="t-h3 flex-1 text-title">
          {resposta ? 'Responder na mesma conversa do e-mail' : 'E-mail de transferência'}
        </h3>
        {modoOpcional(previa.modoEnvio) && (
          <label className="flex items-center gap-2 text-[0.88rem]">
            <Interruptor
              aria-label="Enviar e-mail"
              checked={valor.enviar}
              onCheckedChange={(enviar) => mudar({ enviar })}
            />
            Enviar e-mail
          </label>
        )}
      </div>
      {previa.jaEnviado && (
        <Aviso>
          O e-mail desta transferência já foi enviado. Ligue só se for mesmo outro envio.
        </Aviso>
      )}
      {resposta && !previa.conversa && (
        <p className="text-[0.82rem] text-ink3">
          A transferência não tem e-mail enviado: a resposta sai como e-mail novo.
        </p>
      )}

      {valor.enviar && (
        <>
          {resumido && !editando ? (
            <p className="text-[0.86rem] text-ink2">
              Para e cópia: {destinatarios} {destinatarios === 1 ? 'destinatário' : 'destinatários'}{' '}
              ({valor.para.join(', ')}
              {valor.copia.length ? ` · cópia: ${valor.copia.join(', ')}` : ''}){' '}
              <button
                type="button"
                className="font-semibold text-primary underline"
                onClick={() => setEditando(true)}
              >
                editar
              </button>
            </p>
          ) : (
            <div className="grid gap-3">
              <div>
                <label
                  htmlFor={`email-para-${previa.evento}`}
                  className="t-label mb-1 block text-ink2"
                >
                  Para
                </label>
                <CampoEmails
                  id={`email-para-${previa.evento}`}
                  valor={valor.para}
                  aoMudar={(para) => mudar({ para: [...new Set([...previa.fixos, ...para])] })}
                />
                {previa.fixos.length > 0 && (
                  <p className="mt-1 flex items-center gap-1 text-[0.78rem] text-ink3">
                    <Lock aria-hidden className="size-3" /> E-mails fixos não saem:{' '}
                    {previa.fixos.join(', ')}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor={`email-copia-${previa.evento}`}
                  className="t-label mb-1 block text-ink2"
                >
                  Cópia
                </label>
                <CampoEmails
                  id={`email-copia-${previa.evento}`}
                  valor={valor.copia}
                  aoMudar={(copia) => mudar({ copia })}
                />
              </div>
            </div>
          )}

          {!resposta && (
            <div>
              <label htmlFor="email-assunto" className="t-label mb-1 block text-ink2">
                Assunto
              </label>
              <input
                id="email-assunto"
                maxLength={200}
                value={valor.assunto}
                onChange={(e) => mudar({ assunto: e.target.value })}
                className="h-ctl-s w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 text-[0.9rem] text-ink focus-visible:border-focus"
              />
            </div>
          )}
          <div>
            <label
              htmlFor={`email-mensagem-${previa.evento}`}
              className="t-label mb-1 block text-ink2"
            >
              Mensagem adicional (opcional)
            </label>
            <textarea
              id={`email-mensagem-${previa.evento}`}
              rows={2}
              maxLength={1000}
              value={valor.mensagem}
              onChange={(e) => mudar({ mensagem: e.target.value })}
              className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-[0.9rem] text-ink focus-visible:border-focus"
            />
          </div>

          {!resposta && previa.anexos.length > 0 && (
            <fieldset>
              <legend className="t-label mb-1.5 text-ink2">Anexos</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {(['danfe', 'xml', 'fotos', 'comunicados'] as const).map((g) => {
                  const r = resumoGrupo(previa, g);
                  if (!r.qtd) return null;
                  return (
                    <label key={g} className="flex items-center gap-2 text-[0.88rem]">
                      <input
                        type="checkbox"
                        checked={valor.anexos[g]}
                        onChange={(e) =>
                          mudar({ anexos: { ...valor.anexos, [g]: e.target.checked } })
                        }
                        className="size-4 accent-(--primary)"
                      />
                      {ROTULO_GRUPO[g]}{' '}
                      <span className="text-ink3">
                        {r.qtd}
                        {r.tamanho != null ? ` · ${formatarTamanho(r.tamanho)}` : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-1 text-[0.78rem] text-ink3">
                O documento de carga é impresso pelo sistema e não vai anexado.
              </p>
            </fieldset>
          )}
          {previa.comprovantes.length > 0 && (
            <fieldset>
              <legend className="t-label mb-1.5 text-ink2">Anexos</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {previa.comprovantes.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-[0.88rem]">
                    <input
                      type="checkbox"
                      checked={valor.comprovantes.includes(c.id)}
                      onChange={(e) =>
                        mudar({
                          comprovantes: e.target.checked
                            ? [...valor.comprovantes, c.id]
                            : valor.comprovantes.filter((x) => x !== c.id),
                        })
                      }
                      className="size-4 accent-(--primary)"
                    />
                    {c.tipo === 'canhoto' ? 'Canhoto' : 'Comunicado'}{' '}
                    <span className="text-ink3">{formatarTamanho(c.tamanho)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {!resposta && previa.link.disponivel && (
            <label className="flex items-center gap-2.5 text-[0.88rem]">
              <Interruptor
                checked={valor.linkFilial}
                onCheckedChange={(linkFilial) => mudar({ linkFilial })}
              />
              Link para a filial confirmar a entrega (expira em {previa.link.expiraDias} dias)
            </label>
          )}

          <p className="text-[0.84rem] text-ink2">
            Assinatura: <b>{nomeUsuario}</b>
            {usuario?.temAssinatura ? ' (imagem do perfil)' : ''}
          </p>

          <div className="flex flex-wrap items-center gap-4 text-[0.88rem]">
            {[
              { agendar: false, rotulo: 'Enviar agora' },
              { agendar: true, rotulo: 'Agendar' },
            ].map((o) => (
              <label key={o.rotulo} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`envio-${previa.evento}`}
                  checked={valor.agendar === o.agendar}
                  onChange={() => mudar({ agendar: o.agendar })}
                  className="size-4 accent-(--primary)"
                />
                {o.rotulo}
              </label>
            ))}
            {valor.agendar && (
              <input
                type="datetime-local"
                aria-label="Data e hora do envio"
                value={valor.quando}
                onChange={(e) => mudar({ quando: e.target.value })}
                className="h-ctl-s rounded-m border-(length:--border_w) border-line bg-surface px-2.5"
              />
            )}
          </div>

          {previa.envio.modo === 'nao-configurado' && (
            <Aviso tom="alerta">
              A conta do Gmail não está autorizada: o e-mail não sai. Peça ao administrador para
              autorizar em Painel Admin › Integrações.
            </Aviso>
          )}
          {previa.envio.ambienteTestes && (
            <Aviso>
              {previa.envio.ambienteTestes.length
                ? `Ambiente de testes: o e-mail vai só para ${previa.envio.ambienteTestes.join(', ')}.`
                : 'Ambiente de testes: o e-mail é só simulado, ninguém recebe.'}
            </Aviso>
          )}

          {resumido && (
            <button
              type="button"
              onClick={() => setVendo(!vendo)}
              className="flex items-center gap-1.5 self-start text-[0.86rem] font-semibold text-primary underline"
            >
              <Eye aria-hidden className="size-4" />
              {vendo ? 'Esconder prévia' : 'Ver prévia'}
            </button>
          )}
          {vendo && email && (
            <div className={cn('rounded-m bg-bg p-2')}>
              <p className="mb-2 truncate text-[0.82rem] text-ink3">Assunto: {email.assunto}</p>
              <QuadroEmail html={email.html} assinaturaDe={usuario?.id} titulo="Prévia do e-mail" />
            </div>
          )}
        </>
      )}
    </section>
  );
}
