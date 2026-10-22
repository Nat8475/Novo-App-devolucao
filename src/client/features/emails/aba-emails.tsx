import { Clock, Mail, RotateCw, TriangleAlert, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { formatarHora } from '@/shared/formatacao';
import { Carregando, Esqueleto } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { CancelarAgendado } from './cancelar-agendado';
import { QuadroEmail } from './quadro-email';
import { rotuloSituacaoEmail, useEmail, useEmailsDaNota, useTentarDeNovo } from './usar-emails';

const dataCurta = (ms: number) =>
  new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** "18/09 · 14:32". */
const momento = (ms: number) => `${dataCurta(ms)} · ${formatarHora(ms)}`;

/** Aba E-mails do detalhe da nota (rodada 7, "aba E-mails"). */
export function AbaEmails({ notaId }: { notaId: number }) {
  const { data: emails, isPending, error } = useEmailsDaNota(notaId);
  const [vendo, setVendo] = useState<number | null>(null);
  const tentar = useTentarDeNovo();
  const { data: usuario } = useSessao();
  const podeEnviar = usuario?.permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');
  const admin = Boolean(usuario?.permissoes.includes('painelAdmin'));

  if (isPending) {
    return (
      <Carregando rotulo="Carregando os e-mails…">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 border-b border-line2 py-3 last:border-0">
            <Esqueleto className="size-9 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Esqueleto className="w-3/5" />
              <Esqueleto className="h-2.25 w-2/5" />
            </div>
            <Esqueleto className="h-5.5 w-20 rounded-full" />
          </div>
        ))}
      </Carregando>
    );
  }
  if (error) return <Aviso tom="alerta">{error.message}</Aviso>;
  if (!emails.length) {
    return (
      <EstadoVazio tamanho="bloco" icone={Mail} titulo="Nenhum e-mail">
        Nenhum e-mail foi enviado para esta nota.
        {podeEnviar && ' Para avisar o fornecedor, use “Enviar e-mail”.'}
      </EstadoVazio>
    );
  }

  const ultimoEnviado = emails.find((e) => e.situacao === 'enviado' && e.parte === 1);

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col">
        {emails.map((email) => {
          const destinatarios = email.para.length + email.copia.length;
          const anexos =
            email.anexos.fotos + email.anexos.comunicados + email.anexos.danfes + email.anexos.xmls;
          const quando =
            email.situacao === 'agendado' && email.agendadoPara
              ? `agendado para ${momento(email.agendadoPara)}`
              : momento(email.enviadoEm ?? email.criadoEm);
          return (
            <li
              key={email.id}
              className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-start gap-3 border-b border-line2 py-3 last:border-0"
            >
              <span
                className={cn(
                  'grid size-9 place-items-center rounded-m',
                  email.situacao === 'falhou'
                    ? 'bg-err-bg text-err'
                    : email.situacao === 'agendado'
                      ? 'bg-info-bg text-info'
                      : 'bg-ok-bg text-ok',
                )}
              >
                {email.situacao === 'falhou' ? (
                  <TriangleAlert aria-hidden className="size-4.5" />
                ) : email.situacao === 'agendado' ? (
                  <Clock aria-hidden className="size-4.5" />
                ) : (
                  <Mail aria-hidden className="size-4.5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[0.88rem] font-bold">
                  {email.assunto}
                  {email.totalPartes > 1 && (
                    <span className="font-normal text-ink3">
                      {' '}
                      · parte {email.parte} de {email.totalPartes}
                    </span>
                  )}
                  {email.parte === 1 && email.principalId && (
                    <span className="font-normal text-ink3"> · resposta na mesma conversa</span>
                  )}
                </p>
                <p className="mt-0.5 text-[0.8rem] text-ink3">
                  {[
                    quando,
                    email.por,
                    `${destinatarios} ${destinatarios === 1 ? 'destinatário' : 'destinatários'}`,
                    `${anexos} ${anexos === 1 ? 'anexo' : 'anexos'}`,
                  ].join(' · ')}
                </p>
                {email.situacao === 'falhou' && email.erro && (
                  <p className="mt-1 text-[0.8rem] font-medium text-err">{email.erro}</p>
                )}
                {email.situacao === 'falhou' && !email.podeTentarDeNovo && (
                  <p className="mt-1 text-[0.8rem] text-ink3">
                    A mensagem guardada foi apagada. Para reenviar, use "Enviar e-mail" na nota.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Etiqueta
                  tom={
                    email.situacao === 'enviado'
                      ? 'ok'
                      : email.situacao === 'falhou'
                        ? 'aviso'
                        : 'neutro'
                  }
                >
                  {rotuloSituacaoEmail(email)}
                </Etiqueta>
                {email.situacao === 'agendado' &&
                  email.parte === 1 &&
                  (admin || email.criadoPor === usuario?.id) && <CancelarAgendado id={email.id} />}
                {email.podeTentarDeNovo && podeEnviar && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={tentar.isPending}
                    onClick={() => tentar.mutate(email.id)}
                  >
                    <RotateCw aria-hidden />
                    Tentar de novo
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => setVendo(email.id)}>
                  Ver
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {tentar.error && <Aviso tom="alerta">{tentar.error.message}</Aviso>}

      {ultimoEnviado && (
        <div>
          <p className="t-label mb-2 text-ink2">Destinatários do último envio</p>
          <ul className="flex flex-wrap gap-1.5">
            {[...ultimoEnviado.para, ...ultimoEnviado.copia].map((e) => (
              <li
                key={e}
                className="rounded-s border-(length:--border_w) border-line px-2 py-0.5 text-[0.82rem]"
              >
                {e}
              </li>
            ))}
          </ul>
          {ultimoEnviado.destinatariosReais && (
            <p className="mt-2 text-[0.8rem] text-ink3">
              Ambiente de testes: seria para{' '}
              {ultimoEnviado.destinatariosReais.join(', ') || 'ninguém'}.
            </p>
          )}
        </div>
      )}

      {vendo != null && <DialogoVerEmail id={vendo} aoFechar={() => setVendo(null)} />}
    </div>
  );
}

/** O e-mail como saiu (HTML guardado), com destinatários. */
export function DialogoVerEmail({ id, aoFechar }: { id: number; aoFechar: () => void }) {
  const { data: email, isPending, error } = useEmail(id);
  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed inset-4 z-50 flex flex-col overflow-hidden rounded-l bg-surface shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] md:inset-y-6 md:left-[max(1.5rem,calc(50vw-26rem))] md:right-[max(1.5rem,calc(50vw-26rem))] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line">
          <div className="flex items-start justify-between gap-4 border-b-(length:--border_w) border-line px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="t-h3 text-title">{email?.assunto ?? 'E-mail'}</Dialog.Title>
              <Dialog.Description className="mt-1 text-[0.82rem] text-ink3">
                {email
                  ? `Para: ${email.para.join(', ') || '—'}${email.copia.length ? ` · Cópia: ${email.copia.join(', ')}` : ''}`
                  : 'Carregando…'}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s shrink-0 place-items-center rounded-m text-ink2 hover:bg-surface2"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-bg p-4">
            {isPending && (
              <Carregando rotulo="Carregando o e-mail…">
                <div className="mx-auto flex max-w-150 flex-col gap-3 rounded-l bg-surface p-5">
                  <Esqueleto className="h-16 w-full rounded-m" />
                  <Esqueleto className="mt-2 h-5 w-1/2" />
                  {['w-full', 'w-11/12', 'w-4/5', 'w-2/3'].map((w) => (
                    <Esqueleto key={w} className={w} />
                  ))}
                  <Esqueleto className="mt-2 h-ctl w-40 rounded-m" />
                </div>
              </Carregando>
            )}
            {error && <Aviso tom="alerta">{error.message}</Aviso>}
            {email &&
              (email.html ? (
                <QuadroEmail
                  html={email.html}
                  assinaturaDe={email.criadoPor}
                  titulo={email.assunto}
                />
              ) : (
                <Aviso tom="alerta">O conteúdo deste e-mail não ficou guardado.</Aviso>
              ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
