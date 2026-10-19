import { Check, Copy, Link2 } from 'lucide-react';
import { useState } from 'react';
import { formatarDiaHora } from '@/shared/formatacao';
import { diaCurto, ROTULOS_COMPROVANTE } from '@/shared/transferencias';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { enderecoComprovante } from '@/client/features/transferencias/usar-transferencias';
import { textoResultado, useEmailDaAcao } from '@/client/features/emails/email-da-transferencia';
import {
  useCriarLinkFilial,
  useLinkFilial,
  useRecusarConfirmacao,
  useRevogarLinkFilial,
  useValidarConfirmacao,
} from './usar-filial';

const classeTexto =
  'min-h-20 w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus';

/**
 * Cartão "Link da filial" no detalhe da transferência (rodada 4, `1-transferencias.html`): criar,
 * copiar, validade, revogar e a confirmação enviada pela filial aguardando validação. O endereço
 * só aparece logo depois de criado (o banco guarda só o hash do token).
 */
export function CartaoLinkFilial({
  transferenciaId,
  aberta = true,
}: {
  transferenciaId: number;
  /** Transferência em andamento: só então dá para criar o link. */
  aberta?: boolean;
}) {
  const { data } = useLinkFilial(transferenciaId);
  const { data: usuario } = useSessao();
  const criar = useCriarLinkFilial(transferenciaId);
  const revogar = useRevogarLinkFilial(transferenciaId);
  const validar = useValidarConfirmacao();
  const recusar = useRecusarConfirmacao();
  const [copiado, setCopiado] = useState(false);
  const [confirmarRevogar, setConfirmarRevogar] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [resultadoEmail, setResultadoEmail] = useState<string | null>(null);

  if (!data) return null;
  const { link, aguardando } = data;
  const podeGerenciar = usuario?.permissoes.includes('gerenciarTransferencias') ?? false;
  // Depois de validar, a transferência fecha e o cartão some: fica só o resultado do e-mail.
  if ((!data.ligado && !link && !aguardando) || (!aberta && !aguardando)) {
    return resultadoEmail ? (
      <p role="status" className="text-[0.88rem] text-ink2">
        {resultadoEmail}
      </p>
    ) : null;
  }
  const novo = criar.data;
  const erro = criar.error ?? revogar.error ?? validar.error ?? recusar.error;

  async function copiar(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <section
      aria-label="Link da filial"
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-h3 text-title">Link da filial</h2>
        {link && (
          <span className="rounded-full bg-ok-bg px-2.5 py-0.5 text-[0.78rem] font-semibold text-ok">
            Ativo ·{' '}
            {link.diasParaExpirar <= 0
              ? 'expira hoje'
              : `expira em ${link.diasParaExpirar} ${link.diasParaExpirar === 1 ? 'dia' : 'dias'}`}
          </span>
        )}
      </div>

      {aguardando && (
        <div className="mt-3 rounded-m bg-info-bg p-3 text-[0.88rem] text-info">
          <p>
            <strong>A filial confirmou pelo link</strong> em {formatarDiaHora(aguardando.enviadaEm)}
            : recebido por {aguardando.recebedor} em {diaCurto(aguardando.entregueEm)}
            {aguardando.comprovantes.length
              ? ` · ${aguardando.comprovantes.length} ${aguardando.comprovantes.length === 1 ? 'arquivo' : 'arquivos'}`
              : ''}
            . Confira e valide.
          </p>
          {aguardando.observacoes && <p className="mt-1">Obs.: {aguardando.observacoes}</p>}
          {aguardando.comprovantes.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {aguardando.comprovantes.map((c) => (
                <li key={c.id}>
                  <a
                    href={enderecoComprovante(transferenciaId, c.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline"
                  >
                    {ROTULOS_COMPROVANTE[c.tipo]}
                  </a>{' '}
                  · {c.nome}
                </li>
              ))}
            </ul>
          )}
          {data.podeValidar ? (
            recusando ? (
              <div className="mt-3 flex flex-col gap-2">
                <label htmlFor="motivo-recusa" className="font-semibold text-ink">
                  Motivo da recusa
                </label>
                <textarea
                  id="motivo-recusa"
                  className={classeTexto}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    disabled={recusar.isPending || motivo.trim().length < 3}
                    onClick={() =>
                      recusar.mutate(
                        { id: aguardando.id, motivo },
                        {
                          onSuccess: () => {
                            setRecusando(false);
                            setMotivo('');
                          },
                        },
                      )
                    }
                  >
                    Recusar confirmação
                  </Button>
                  <Button variant="ghost" onClick={() => setRecusando(false)}>
                    Voltar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <BotaoValidar
                  transferenciaId={transferenciaId}
                  confirmacaoId={aguardando.id}
                  validar={validar}
                  aoTerminar={setResultadoEmail}
                />
                <Button variant="secondary" onClick={() => setRecusando(true)}>
                  Recusar
                </Button>
              </div>
            )
          ) : (
            <p className="mt-2 text-ink2">Aguardando quem valida as confirmações da filial.</p>
          )}
        </div>
      )}

      {novo && link && (
        <div className="mt-3 flex items-center gap-2 rounded-m border border-line2 bg-surface2 px-3 py-2">
          <Link2 aria-hidden className="size-4 shrink-0 text-ink3" />
          <input
            readOnly
            aria-label="Endereço do link"
            value={novo.url}
            onFocus={(e) => e.target.select()}
            className="min-w-0 flex-1 bg-transparent text-[0.86rem] text-ink2 outline-none"
          />
          <Button size="sm" variant="ghost" onClick={() => void copiar(novo.url)}>
            <Copy aria-hidden />
            {copiado ? 'Copiado' : 'Copiar'}
          </Button>
        </div>
      )}

      {aberta && !aguardando && (
        <>
          <p className="mt-3 text-[0.84rem] text-ink2">
            {link
              ? novo
                ? 'Copie agora: por segurança, o endereço não fica guardado.'
                : `Criado em ${formatarDiaHora(link.criadoEm)}${link.abertoEm ? ` · aberto em ${formatarDiaHora(link.abertoEm)}` : ' · ainda não aberto'}.`
              : 'A filial confirma a entrega por este link, sem login.'}{' '}
            {data.exigeValidacao
              ? 'A confirmação fica aguardando validação.'
              : 'A confirmação registra a entrega direto.'}
          </p>
          {podeGerenciar && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant={link ? 'secondary' : 'primary'}
                disabled={criar.isPending || !data.ligado}
                onClick={() => criar.mutate()}
              >
                {link ? 'Gerar novo link' : 'Criar link'}
              </Button>
              {link && (
                <Button variant="ghost" onClick={() => setConfirmarRevogar(true)}>
                  Revogar
                </Button>
              )}
            </div>
          )}
        </>
      )}

      {erro && (
        <p role="alert" className="mt-2 text-[0.88rem] font-medium text-err">
          {erro.message}
        </p>
      )}
      {resultadoEmail && (
        <p role="status" className="mt-2 text-[0.88rem] text-ink2">
          {resultadoEmail}
        </p>
      )}

      <Confirmacao
        aberto={confirmarRevogar}
        aoFechar={() => setConfirmarRevogar(false)}
        titulo="Revogar o link da filial?"
        rotuloConfirmar="Revogar"
        ocupado={revogar.isPending}
        aoConfirmar={() =>
          revogar.mutate(undefined, {
            onSuccess: () => {
              setConfirmarRevogar(false);
              criar.reset();
            },
          })
        }
      >
        A filial deixa de conseguir confirmar a entrega por ele. Dá para gerar outro depois.
      </Confirmacao>
    </section>
  );
}

/**
 * "Validar entrega" no cartão: registra a entrega e manda o e-mail da entrega na conversa da
 * transferência, com os comprovantes da filial (a configuração padrão do e-mail; para mudar
 * destinatários ou texto, use "Registrar entrega").
 */
function BotaoValidar({
  transferenciaId,
  confirmacaoId,
  validar,
  aoTerminar,
}: {
  transferenciaId: number;
  confirmacaoId: number;
  validar: ReturnType<typeof useValidarConfirmacao>;
  aoTerminar: (aviso: string | null) => void;
}) {
  const email = useEmailDaAcao(transferenciaId, 'entrega');
  const [enviando, setEnviando] = useState(false);

  async function validarEEnviar() {
    setEnviando(true);
    try {
      await validar.mutateAsync({ id: confirmacaoId });
      const r = await email.enviar();
      aoTerminar(r ? textoResultado(r) : null);
    } catch {
      // O erro da validação aparece no cartão.
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Button disabled={enviando || !email.estado} onClick={() => void validarEEnviar()}>
      <Check aria-hidden />
      {enviando ? 'Validando…' : 'Validar entrega'}
    </Button>
  );
}
