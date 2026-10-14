import { Eye, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import {
  configuracoesSchema,
  MODOS_ENVIO,
  resolverConfiguracao,
  type Configuracao,
  type ModoEnvio,
} from '@/shared/configuracoes';
import {
  codigoVenda,
  montarEmailReabertura,
  montarEmailVenda,
} from '@/shared/emails/modelo-movimentacoes';
import {
  montarEmailTransferencia,
  montarRespostaTransferencia,
  type TransferenciaDoEmail,
} from '@/shared/emails/modelo-transferencia';
import {
  VARIAVEIS_EMAIL_REABERTURA,
  VARIAVEIS_EMAIL_TRANSFERENCIA,
  VARIAVEIS_EMAIL_VENDA,
  variaveisDesconhecidas,
  type ConjuntoVariaveis,
} from '@/shared/emails/variaveis';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { CampoEmails } from '@/client/components/ui/campo-emails';
import { Interruptor } from '@/client/components/ui/interruptor';
import { QuadroEmail } from '@/client/features/emails/quadro-email';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

/**
 * Painel Admin › Modelos e envio, e-mails da Fase 2 (requisitos §9.2, §10.2 e §10.4): modo de
 * envio, cópias, anexos padrão, link da filial e textos da transferência e das respostas na
 * conversa; destinatários e textos da venda e da reabertura. Prévia com dados de exemplo.
 */

const ROTULOS_MODO: Record<ModoEnvio, string> = {
  sempre: 'Sempre enviar',
  'opcional-marcado': 'Opcional · marcado',
  'opcional-desmarcado': 'Opcional · desmarcado',
};

const classeTexto =
  'w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-[0.9rem] text-ink focus-visible:border-focus aria-invalid:border-err';

function Modo({
  id,
  rotulo,
  valor,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  valor: ModoEnvio;
  aoMudar: (m: ModoEnvio) => void;
}) {
  return (
    <Campo id={id} rotulo={rotulo}>
      <Selecao id={id} value={valor} onChange={(e) => aoMudar(e.target.value as ModoEnvio)}>
        {MODOS_ENVIO.map((modo) => (
          <option key={modo} value={modo}>
            {ROTULOS_MODO[modo]}
          </option>
        ))}
      </Selecao>
    </Campo>
  );
}

function Texto({
  id,
  rotulo,
  valor,
  conjunto,
  aoMudar,
  linhas,
}: {
  id: string;
  rotulo: string;
  valor: string;
  conjunto: ConjuntoVariaveis;
  aoMudar: (t: string) => void;
  linhas?: number;
}) {
  const desconhecidas = variaveisDesconhecidas(valor, conjunto);
  const erro = !valor.trim()
    ? 'Preencha o texto.'
    : desconhecidas.length
      ? `Variável desconhecida: ${desconhecidas.map((v) => `{${v}}`).join(', ')}.`
      : undefined;
  return (
    <Campo id={id} rotulo={rotulo} erro={erro}>
      {linhas ? (
        <textarea
          id={id}
          rows={linhas}
          maxLength={500}
          value={valor}
          aria-invalid={Boolean(erro)}
          onChange={(e) => aoMudar(e.target.value)}
          className={classeTexto}
        />
      ) : (
        <Entrada
          id={id}
          maxLength={500}
          value={valor}
          aria-invalid={Boolean(erro)}
          onChange={(e) => aoMudar(e.target.value)}
        />
      )}
    </Campo>
  );
}

function Variaveis({ conjunto }: { conjunto: ConjuntoVariaveis }) {
  return (
    <div className="mt-4">
      <p className="text-[0.88rem] font-semibold">Variáveis</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {Object.entries(conjunto).map(([nome, descricao]) => (
          <span
            key={nome}
            title={descricao}
            className="rounded-s border-(length:--border_w) border-line bg-sel px-2 py-0.5 text-[0.82rem] font-semibold text-primary [[data-tema=escuro]_&]:text-ink"
          >
            {`{${nome}}`}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Rascunho, validação e salvar de uma configuração. */
function useRascunho<C extends 'emailTransferencia' | 'emailVenda' | 'emailReabertura'>(chave: C) {
  const { data: salvo, error } = useConfiguracao(chave);
  const salvar = useSalvarConfiguracao(chave);
  const [rascunho, setRascunho] = useState<Configuracao<C> | null>(null);
  const valor = (rascunho ?? salvo) as Configuracao<C> | undefined;
  const validado = valor ? configuracoesSchema[chave].safeParse(valor) : null;
  return { salvo, error, salvar, rascunho, setRascunho, valor, validado };
}

function Rodape({
  r,
  aoVer,
  aoRestaurar,
  rotuloSalvar,
}: {
  rotuloSalvar: string;
  r: ReturnType<typeof useRascunho>;
  aoVer: () => void;
  aoRestaurar: () => void;
}) {
  return (
    <>
      {r.validado && !r.validado.success && r.rascunho && (
        <Aviso tom="alerta" className="mt-4">
          {r.validado.error.issues[0]?.message ?? 'Confira os campos.'}
        </Aviso>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={aoVer}>
          <Eye aria-hidden />
          {rotuloSalvar.replace('Salvar', 'Ver prévia do')}
        </Button>
        <Button variant="ghost" onClick={aoRestaurar}>
          Restaurar textos padrão
        </Button>
        <span className="ml-auto flex gap-3">
          {r.rascunho && (
            <Button variant="ghost" onClick={() => r.setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!r.rascunho || !r.validado?.success || r.salvar.isPending}
            onClick={() =>
              r.validado?.success &&
              r.salvar.mutate(r.validado.data as never, { onSuccess: () => r.setRascunho(null) })
            }
          >
            {r.salvar.isPending ? 'Salvando…' : rotuloSalvar}
          </Button>
        </span>
      </div>
      {r.salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {r.salvar.error.message}
        </p>
      )}
    </>
  );
}

function Cartao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <h3 id={id} className="t-h3 text-title">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

// --- Exemplos (dados fictícios, como nos protótipos) ---

const EXEMPLO: TransferenciaDoEmail = {
  codigo: 'TR-000124',
  fornecedor: {
    razaoSocial: 'FORNECEDOR TESTE LTDA',
    cnpj: '11222333000181',
    comerciais: ['João Lima'],
  },
  filial: 'Filial 2 – Itajaí',
  agendadaPara: '2026-10-10',
  motorista: 'Carlos Eduardo',
  frota: ['2856', '1365'],
  tipoFrete: 'Cortesia',
  freteCentavos: null,
  transportadora: 'Transben',
  pedido: '',
  pallets: 2,
  observacoes: '',
  notas: [
    {
      numero: 3000002,
      documento: 'nfd',
      tipo: 'avaria',
      nfOrigem: 2002,
      volumes: 3,
      pallets: 1,
      valorCentavos: 198540,
    },
    {
      numero: 7745,
      documento: 'nf-venda',
      tipo: 'rejeicao',
      nfOrigem: null,
      volumes: 18,
      pallets: 1,
      valorCentavos: 2265090,
    },
  ],
};

const COMUM = (momento: number) => ({
  momento,
  usuario: 'Ana Souza',
  mensagem: '',
  ambienteTestes: null,
  imagens: { logo: '/marca/logo.png', assinatura: null },
  rodape:
    'Enviado pelo RMS · Controle de Devoluções Transben. Em caso de dúvidas, responda este e-mail.',
});

function DialogoPrevia({
  titulo,
  exemplos,
  aoFechar,
}: {
  titulo: string;
  exemplos: { rotulo: string; montar: () => { assunto: string; html: string } }[];
  aoFechar: () => void;
}) {
  const [i, setI] = useState(0);
  const email = exemplos[i].montar();
  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed inset-4 z-50 flex flex-col overflow-hidden rounded-l bg-surface shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] md:inset-y-6 md:left-[max(1.5rem,calc(50vw-26rem))] md:right-[max(1.5rem,calc(50vw-26rem))]">
          <div className="flex items-start justify-between gap-4 border-b-(length:--border_w) border-line px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="t-h3 text-title">{titulo}</Dialog.Title>
              <Dialog.Description className="mt-1 text-[0.82rem] text-ink3">
                Assunto: {email.assunto}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s shrink-0 place-items-center rounded-m text-ink2 hover:bg-surface2"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>
          {exemplos.length > 1 && (
            <div className="flex flex-wrap gap-2 border-b-(length:--border_w) border-line px-5 py-2.5">
              {exemplos.map((e, j) => (
                <Button
                  key={e.rotulo}
                  size="sm"
                  variant={i === j ? 'secondary' : 'ghost'}
                  aria-pressed={i === j}
                  onClick={() => setI(j)}
                >
                  {e.rotulo}
                </Button>
              ))}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto bg-bg p-4">
            <QuadroEmail html={email.html} titulo="Prévia do modelo" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// --- Transferência ---

export function SecaoEmailTransferencia() {
  const r = useRascunho('emailTransferencia');
  const [vendo, setVendo] = useState(false);
  const [momento] = useState(() => Date.now());
  if (r.error)
    return (
      <p role="alert" className="text-err">
        {r.error.message}
      </p>
    );
  if (!r.valor) return <CarregandoFormulario rotulo="Carregando o e-mail de transferência…" />;
  const v = r.valor;
  const mudar = (m: Partial<typeof v>) => r.setRascunho({ ...v, ...m });
  const V = VARIAVEIS_EMAIL_TRANSFERENCIA;

  return (
    <Cartao
      id="titulo-email-transferencia"
      titulo="E-mail de transferência e respostas na conversa"
    >
      <div className="mt-3 flex flex-col gap-3">
        <Modo
          id="modo-transferencia"
          rotulo="Transferência · modo de envio"
          valor={v.modoEnvio}
          aoMudar={(modoEnvio) => mudar({ modoEnvio })}
        />
        {(['reagendamento', 'cancelamento', 'entrega'] as const).map((ev) => (
          <Modo
            key={ev}
            id={`modo-${ev}`}
            rotulo={`${ev[0].toUpperCase()}${ev.slice(1)} · modo de envio`}
            valor={v[ev].modoEnvio}
            aoMudar={(modoEnvio) => mudar({ [ev]: { ...v[ev], modoEnvio } })}
          />
        ))}
      </div>

      <fieldset className="mt-4">
        <legend className="text-[0.88rem] font-semibold">Com filial escolhida, em cópia</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem]">
          <label className="flex items-center gap-2.5">
            <Interruptor
              checked={v.copiaComerciais}
              onCheckedChange={(copiaComerciais) => mudar({ copiaComerciais })}
            />
            Comerciais do fornecedor
          </label>
          <label className="flex items-center gap-2.5">
            <Interruptor
              checked={v.copiaFilial}
              onCheckedChange={(copiaFilial) => mudar({ copiaFilial })}
            />
            E-mails da filial
          </label>
          <label className="flex items-center gap-2.5">
            <Interruptor
              checked={v.linkFilial}
              onCheckedChange={(linkFilial) => mudar({ linkFilial })}
            />
            Link da filial (prazo em Confirmação pela filial)
          </label>
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-[0.88rem] font-semibold">Anexos que já vêm marcados</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem]">
          {(
            [
              ['danfe', 'PDF do DANFE'],
              ['xml', 'XML'],
              ['fotos', 'Fotos'],
              ['comunicados', 'Comunicado de retorno'],
            ] as const
          ).map(([chave, rotulo]) => (
            <label key={chave} className="flex items-center gap-2.5">
              <Interruptor
                checked={v.anexos[chave]}
                onCheckedChange={(ligado) => mudar({ anexos: { ...v.anexos, [chave]: ligado } })}
              />
              {rotulo}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[0.8rem] text-ink3">
          Quem envia pode desmarcar. O documento de carga é impresso e não vai anexado.
        </p>
      </fieldset>

      <Variaveis conjunto={V} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <Texto
          id="tr-assunto"
          rotulo="Assunto"
          valor={v.modelo.assunto}
          conjunto={V}
          aoMudar={(assunto) => mudar({ modelo: { ...v.modelo, assunto } })}
        />
        <Texto
          id="tr-abertura"
          rotulo="Abertura · com filial"
          linhas={2}
          valor={v.modelo.abertura}
          conjunto={V}
          aoMudar={(abertura) => mudar({ modelo: { ...v.modelo, abertura } })}
        />
        <Texto
          id="tr-abertura-sem"
          rotulo="Abertura · sem filial"
          linhas={2}
          valor={v.modelo.aberturaSemFilial}
          conjunto={V}
          aoMudar={(aberturaSemFilial) => mudar({ modelo: { ...v.modelo, aberturaSemFilial } })}
        />
        {(['reagendamento', 'cancelamento', 'entrega'] as const).map((ev) => (
          <Texto
            key={ev}
            id={`tr-${ev}`}
            rotulo={`Abertura · ${ev}`}
            linhas={2}
            valor={v[ev].abertura}
            conjunto={V}
            aoMudar={(abertura) => mudar({ [ev]: { ...v[ev], abertura } })}
          />
        ))}
      </div>
      <p className="mt-2 text-[0.8rem] text-ink3">
        O rodapé é o mesmo do e-mail de NFD. As respostas usam o assunto da conversa ("Re: …").
      </p>

      <Rodape
        r={r as never}
        rotuloSalvar="Salvar e-mail de transferência"
        aoVer={() => setVendo(true)}
        aoRestaurar={() => {
          const p = resolverConfiguracao('emailTransferencia', undefined);
          r.setRascunho({
            ...v,
            modelo: p.modelo,
            reagendamento: { ...v.reagendamento, abertura: p.reagendamento.abertura },
            cancelamento: { ...v.cancelamento, abertura: p.cancelamento.abertura },
            entrega: { ...v.entrega, abertura: p.entrega.abertura },
          });
        }}
      />
      {vendo && (
        <DialogoPrevia
          titulo="Prévia do e-mail de transferência"
          aoFechar={() => setVendo(false)}
          exemplos={[
            {
              rotulo: 'Transferência',
              montar: () =>
                montarEmailTransferencia({
                  ...COMUM(momento),
                  transferencia: EXEMPLO,
                  anexos: { danfes: 2, xmls: 2, fotos: 0, comunicados: 1 },
                  link: v.linkFilial
                    ? {
                        url: 'https://rms.transben.com.br/f/exemplo',
                        expiraEm: momento + 7 * 86_400_000,
                      }
                    : null,
                  modelo: v.modelo,
                }),
            },
            ...(['reagendamento', 'cancelamento', 'entrega'] as const).map((ev) => ({
              rotulo: ev[0].toUpperCase() + ev.slice(1),
              montar: () =>
                montarRespostaTransferencia({
                  ...COMUM(momento),
                  transferencia: EXEMPLO,
                  assuntoConversa:
                    'Transferência TR-000124 · FORNECEDOR TESTE LTDA · 2 NFDs · 10/10',
                  original: { momento, usuario: 'Ana Souza' },
                  textoAbertura: v[ev].abertura,
                  evento:
                    ev === 'reagendamento'
                      ? {
                          tipo: ev,
                          de: '2026-10-10',
                          para: '2026-10-14',
                          motivo: 'filial pediu',
                          trocouVeiculo: false,
                        }
                      : ev === 'cancelamento'
                        ? { tipo: ev, motivo: 'veículo em manutenção', notas: 2 }
                        : {
                            tipo: ev,
                            entregueEm: '2026-10-10',
                            recebedor: 'Juliana Pires',
                            confirmacao: null,
                            observacao: '',
                            anexos: { canhotos: 1, comunicados: 1 },
                          },
                }),
            })),
          ]}
        />
      )}
    </Cartao>
  );
}

// --- Venda e reabertura ---

export function SecaoEmailMovimentacao({ chave }: { chave: 'emailVenda' | 'emailReabertura' }) {
  const r = useRascunho(chave);
  const [vendo, setVendo] = useState(false);
  const [momento] = useState(() => Date.now());
  const venda = chave === 'emailVenda';
  const nome = venda ? 'venda' : 'reabertura';
  if (r.error)
    return (
      <p role="alert" className="text-err">
        {r.error.message}
      </p>
    );
  if (!r.valor) return <CarregandoFormulario rotulo={`Carregando o e-mail de ${nome}…`} />;
  const v = r.valor;
  const mudar = (m: Partial<typeof v>) => r.setRascunho({ ...v, ...m });
  const V = venda ? VARIAVEIS_EMAIL_VENDA : VARIAVEIS_EMAIL_REABERTURA;
  const nota = {
    numero: 3000002,
    documento: 'nfd' as const,
    tipo: 'avaria' as const,
    volumes: 12,
    valorCentavos: 1824050,
  };
  const fornecedores = [
    { razaoSocial: 'FORNECEDOR TESTE LTDA', cnpj: '11222333000181', comerciais: [] },
  ];

  return (
    <Cartao id={`titulo-email-${nome}`} titulo={venda ? 'E-mail de venda' : 'E-mail de reabertura'}>
      <div className="mt-3">
        <Modo
          id={`modo-${nome}`}
          rotulo="Modo de envio"
          valor={v.modoEnvio}
          aoMudar={(modoEnvio) => mudar({ modoEnvio })}
        />
      </div>
      <div className="mt-4 lg:max-w-170">
        <Campo
          id={`destinatarios-${nome}`}
          rotulo="Destinatários além dos e-mails fixos"
          dica={`Recebem também os e-mails fixos marcados com "${venda ? 'Venda' : 'Reabertura'}" (Cadastros › E-mails fixos).`}
        >
          <CampoEmails
            id={`destinatarios-${nome}`}
            valor={v.destinatarios}
            aoMudar={(destinatarios) => mudar({ destinatarios })}
          />
        </Campo>
      </div>
      <Variaveis conjunto={V} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <Texto
          id={`${nome}-assunto`}
          rotulo="Assunto"
          valor={v.modelo.assunto}
          conjunto={V}
          aoMudar={(assunto) => mudar({ modelo: { ...v.modelo, assunto } })}
        />
        <Texto
          id={`${nome}-abertura`}
          rotulo="Abertura"
          linhas={2}
          valor={v.modelo.abertura}
          conjunto={V}
          aoMudar={(abertura) => mudar({ modelo: { ...v.modelo, abertura } })}
        />
      </div>
      <Rodape
        r={r as never}
        rotuloSalvar={`Salvar e-mail de ${nome}`}
        aoVer={() => setVendo(true)}
        aoRestaurar={() =>
          r.setRascunho({ ...v, modelo: resolverConfiguracao(chave, undefined).modelo })
        }
      />
      {vendo && (
        <DialogoPrevia
          titulo={`Prévia do e-mail de ${nome}`}
          aoFechar={() => setVendo(false)}
          exemplos={[
            {
              rotulo: nome,
              montar: () =>
                venda
                  ? montarEmailVenda({
                      ...COMUM(momento),
                      modelo: v.modelo,
                      codigo: codigoVenda(31),
                      fornecedores,
                      notas: [nota],
                      venda: {
                        motivo: 'Autorizada pelo fornecedor',
                        valorCentavos: 1450000,
                        data: '2026-10-10',
                        numeroDocumento: 'NF 58.112',
                        observacoes: '',
                      },
                    })
                  : montarEmailReabertura({
                      ...COMUM(momento),
                      modelo: v.modelo,
                      fornecedores,
                      notas: [
                        {
                          ...nota,
                          fornecedor: fornecedores[0].razaoSocial,
                          anterior: 'devolvido',
                          saidaEm: null,
                          transferencia: 'TR-000118',
                        },
                      ],
                      motivo: 'Nota baixada por engano.',
                    }),
            },
          ]}
        />
      )}
    </Cartao>
  );
}
