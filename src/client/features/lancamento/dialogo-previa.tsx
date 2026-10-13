import { Camera, FileCode2, FileText, Mail, Paperclip, Send, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { formatarMoeda } from '@/shared/formatacao';
import { Carregando, Esqueleto } from '@/client/components/carregando';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { QuadroEmail } from '@/client/features/emails/quadro-email';
import { usePreviaDestinatarios } from '@/client/features/emails/usar-emails';
import { cn } from '@/client/lib/utils';
import type { GrupoFornecedor } from './leituras';
import { montarPrevias, type ConfigEnvio } from './previa-emails';

/**
 * Prévia dos e-mails (rodada 3a, tela 3): um por fornecedor, com Para/Cópia, assunto, anexos
 * e o e-mail como os destinatários vão ver. Dá para lançar e enviar daqui.
 */
export function DialogoPrevia({
  grupos,
  config,
  rotuloLancar,
  lancando,
  podeLancar,
  aoLancar,
  aoFechar,
}: {
  grupos: GrupoFornecedor[];
  config: ConfigEnvio;
  rotuloLancar: string;
  lancando: boolean;
  /** Falso quando falta algo (ex.: data do agendamento). */
  podeLancar: boolean;
  aoLancar: () => void;
  aoFechar: () => void;
}) {
  const { data: usuario } = useSessao();
  const cnpjs = grupos.map((g) => g.cnpj);
  const destinatarios = usePreviaDestinatarios(cnpjs, true);
  const [escolhido, setEscolhido] = useState(0);
  const [celular, setCelular] = useState(false);

  const previas =
    destinatarios.data && usuario
      ? montarPrevias(grupos, destinatarios.data.fornecedores, destinatarios.data.fixos, config, {
          id: usuario.id,
          nome: usuario.nome || usuario.email,
          temAssinatura: usuario.temAssinatura,
        })
      : [];
  const atual = previas[Math.min(escolhido, previas.length - 1)];

  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed inset-4 z-50 flex flex-col overflow-hidden rounded-l bg-surface shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] md:inset-y-6 md:left-[max(1.5rem,calc(50vw-36rem))] md:right-[max(1.5rem,calc(50vw-36rem))] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line">
          <Dialog.Description className="sr-only">
            Um e-mail por fornecedor, com os destinatários, o assunto, os anexos e o conteúdo.
          </Dialog.Description>
          <div className="grid min-h-0 flex-1 md:grid-cols-[330px_minmax(0,1fr)]">
            <div className="flex min-h-0 flex-col gap-4 overflow-y-auto border-b-(length:--border_w) border-line p-5 md:border-r-(length:--border_w) md:border-b-0">
              <div className="flex items-center justify-between gap-3">
                <Dialog.Title className="t-h3 text-title">Prévia dos e-mails</Dialog.Title>
                <Dialog.Close
                  aria-label="Fechar"
                  className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2"
                >
                  <X aria-hidden className="size-4.5" />
                </Dialog.Close>
              </div>

              {destinatarios.isPending && (
                <Carregando rotulo="Montando os e-mails…">
                  <div className="flex flex-col gap-2">
                    {grupos.map((g) => (
                      <div
                        key={g.cnpj}
                        className="flex items-start gap-2.5 rounded-m border-(length:--border_w) border-line px-3 py-2.5"
                      >
                        <Esqueleto className="size-4 shrink-0 rounded-s" />
                        <div className="flex flex-1 flex-col gap-1.5">
                          <Esqueleto className="w-4/5" />
                          <Esqueleto className="h-2.25 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                </Carregando>
              )}
              {destinatarios.error && <Aviso tom="alerta">{destinatarios.error.message}</Aviso>}

              <ul className="flex flex-col gap-2" aria-label="E-mails">
                {previas.map((p, i) => (
                  <li key={p.cnpj}>
                    <button
                      type="button"
                      aria-pressed={p === atual}
                      onClick={() => setEscolhido(i)}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-m border-(length:--border_w) px-3 py-2.5 text-left',
                        p === atual ? 'border-primary bg-surface' : 'border-line hover:bg-surface2',
                      )}
                    >
                      <Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-ink2" />
                      <span className="min-w-0">
                        <span className="block truncate text-[0.88rem] font-bold">
                          {p.razaoSocial}
                        </span>
                        <span className="block text-[0.78rem] text-ink3 tabular-nums">
                          {p.notas} {p.notas === 1 ? 'nota' : 'notas'} ·{' '}
                          {formatarMoeda(p.valorCentavos)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {atual && (
                <>
                  <ListaEnderecos titulo="Para" enderecos={atual.para} />
                  {atual.copia.length > 0 && (
                    <ListaEnderecos titulo="Cópia" enderecos={atual.copia} />
                  )}
                  <p className="-mt-2 text-[0.78rem] text-ink3">
                    {atual.redirecionado
                      ? 'Ambiente de testes: o e-mail vai só para estes endereços, não para os destinatários reais.'
                      : 'Fixos + comercial do fornecedor. Contatos do fornecedor em cópia (configurado no cadastro).'}
                  </p>
                  {!atual.para.length && (
                    <Aviso tom="alerta">
                      {atual.redirecionado
                        ? 'Sem endereço de testes: o e-mail será só simulado.'
                        : 'Sem destinatários: cadastre os e-mails fixos de NFD ou os comerciais do fornecedor.'}
                    </Aviso>
                  )}
                  <div>
                    <p className="t-label mb-1.5 text-ink2">Assunto</p>
                    <p className="rounded-m border-(length:--border_w) border-line px-3 py-2 text-[0.88rem]">
                      {atual.assunto}
                    </p>
                  </div>
                  <div>
                    <p className="t-label mb-1.5 text-ink2">Anexos</p>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip icone={Camera} n={atual.anexos.fotos} um="foto" varios="fotos" />
                      <Chip icone={FileText} n={atual.anexos.danfes} um="DANFE" varios="DANFEs" />
                      <Chip icone={FileCode2} n={atual.anexos.xmls} um="XML" varios="XMLs" />
                      <Chip
                        icone={Paperclip}
                        n={atual.anexos.comunicados}
                        um="comunicado"
                        varios="comunicados"
                      />
                    </div>
                  </div>
                </>
              )}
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
                {destinatarios.isPending && (
                  <div
                    aria-hidden
                    className={cn(
                      'mx-auto flex flex-col gap-3 rounded-l bg-surface p-5',
                      celular ? 'max-w-95' : 'max-w-150',
                    )}
                  >
                    <Esqueleto className="h-16 w-full rounded-m" />
                    <Esqueleto className="mt-2 h-5 w-1/2" />
                    {['w-full', 'w-11/12', 'w-4/5', 'w-2/3'].map((w) => (
                      <Esqueleto key={w} className={w} />
                    ))}
                    <Esqueleto className="mt-2 h-24 w-full rounded-m" />
                  </div>
                )}
                {atual && (
                  <QuadroEmail html={atual.html} celular={celular} assinaturaDe={usuario?.id} />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t-(length:--border_w) border-line bg-surface px-5 py-3">
                <Button variant="ghost" onClick={aoFechar}>
                  Voltar e editar
                </Button>
                <Button disabled={lancando || !podeLancar} onClick={aoLancar}>
                  <Send aria-hidden />
                  {lancando ? 'Lançando…' : rotuloLancar}
                </Button>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ListaEnderecos({ titulo, enderecos }: { titulo: string; enderecos: string[] }) {
  return (
    <div>
      <p className="t-label mb-1.5 text-ink2">{titulo}</p>
      <ul className="flex flex-wrap gap-1.5">
        {enderecos.map((e) => (
          <li
            key={e}
            className="rounded-s border-(length:--border_w) border-line bg-surface2 px-2 py-0.5 text-[0.82rem]"
          >
            {e}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chip({
  icone: Icone,
  n,
  um,
  varios,
}: {
  icone: typeof Camera;
  n: number;
  um: string;
  varios: string;
}) {
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-s border-(length:--border_w) border-line px-2 py-0.5 text-[0.82rem]">
      <Icone aria-hidden className="size-3.5" />
      {n} {n === 1 ? um : varios}
    </span>
  );
}
