import { Eye, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';
import {
  configuracoesSchema,
  MODOS_ENVIO,
  resolverConfiguracao,
  VISUAIS_EMAIL_NFD,
  type Configuracao,
  type ModoEnvio,
  type VisualEmailNfd,
} from '@/shared/configuracoes';
import { montarEmailNfd, type DadosEmailNfd } from '@/shared/emails/modelo-nfd';
import { VARIAVEIS_EMAIL_NFD, variaveisDesconhecidas } from '@/shared/emails/variaveis';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Interruptor } from '@/client/components/ui/interruptor';
import { QuadroEmail } from '@/client/features/emails/quadro-email';
import { cn } from '@/client/lib/utils';
import { SecaoEmailMovimentacao, SecaoEmailTransferencia } from './secoes-emails-fase-2';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type ConfigEmailNfd = Configuracao<'emailNfd'>;
type Modelo = ConfigEmailNfd['modelo'];
type CampoModelo = keyof Modelo;

const ROTULOS_MODO: Record<ModoEnvio, string> = {
  sempre: 'Sempre enviar',
  'opcional-marcado': 'Opcional · marcado',
  'opcional-desmarcado': 'Opcional · desmarcado',
};

const DICAS_MODO: Record<ModoEnvio, string> = {
  sempre: 'O e-mail sai sempre no lançamento; não aparece a opção.',
  'opcional-marcado': '"Enviar e-mail" aparece marcado no lançamento.',
  'opcional-desmarcado': '"Enviar e-mail" aparece desmarcado no lançamento.',
};

const ROTULOS_VISUAL: Record<VisualEmailNfd, string> = {
  cartoes: 'Cartões',
  simples: 'Simples',
};

const DICAS_VISUAL: Record<VisualEmailNfd, string> = {
  cartoes: 'Faixa azul com o valor, quadros com os números e um cartão colorido por nota.',
  simples: 'O mesmo padrão com menos caixas e cores: os números na faixa azul e os anexos no fim.',
};

/** Campos de texto do modelo, na ordem da tela. */
const CAMPOS: { campo: CampoModelo; rotulo: string; dica?: string; linhas?: number }[] = [
  { campo: 'assuntoAvaria', rotulo: 'Assunto · NFD de avaria' },
  { campo: 'assuntoFalta', rotulo: 'Assunto · NFD de falta' },
  { campo: 'assuntoRejeicao', rotulo: 'Assunto · NF rejeitada' },
  {
    campo: 'assuntoMisto',
    rotulo: 'Assunto · tipos diferentes no mesmo e-mail',
  },
  { campo: 'aberturaUmaNota', rotulo: 'Texto de abertura · 1 nota', linhas: 2 },
  { campo: 'aberturaVariasNotas', rotulo: 'Texto de abertura · várias notas', linhas: 2 },
  {
    campo: 'aberturaUmaNotaPosterior',
    rotulo: 'Texto de abertura · 1 nota enviada depois do lançamento',
    dica: 'Quando o e-mail é enviado pela lista ou pelo detalhe da nota.',
    linhas: 2,
  },
  {
    campo: 'aberturaVariasNotasPosterior',
    rotulo: 'Texto de abertura · várias notas enviadas depois do lançamento',
    linhas: 2,
  },
  {
    campo: 'observacaoFalta',
    rotulo: 'Observação da NFD de falta',
    dica: 'Vai nas observações quando o e-mail tem NFD de falta.',
    linhas: 3,
  },
  { campo: 'rodape', rotulo: 'Rodapé', linhas: 2 },
];

/**
 * Painel Admin › Modelos e envio (rodada 3c; requisitos §10.3, §10.4 e §17): modo de envio,
 * anexos e textos do e-mail de NFD, da transferência (e respostas), da venda e da reabertura,
 * e o remetente. Os alertas entram com a tela deles.
 */
export function PaginaModelosEmail() {
  return (
    <section>
      <h2 className="t-h2 text-title">Modelos e envio de e-mails</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Texto, modo de envio e anexos de cada tipo de e-mail, e o remetente.
      </p>
      <div className="mt-5 flex flex-col gap-4">
        <SecaoRemetente />
        <SecaoEmailNfd />
        <SecaoEmailTransferencia />
        <SecaoEmailMovimentacao chave="emailVenda" />
        <SecaoEmailMovimentacao chave="emailReabertura" />
      </div>
    </section>
  );
}

/**
 * Nome que aparece como remetente, limite diário da conta e por quantos dias guardar a mensagem
 * dos e-mails que falharam (configuração `gmail`).
 */
function SecaoRemetente() {
  const { data: salvo } = useConfiguracao('gmail');
  const salvar = useSalvarConfiguracao('gmail');
  const [nome, setNome] = useState<string | null>(null);
  const [limite, setLimite] = useState<string | null>(null);
  const [dias, setDias] = useState<string | null>(null);
  if (!salvo) return <CarregandoFormulario rotulo="Carregando o remetente…" campos={3} />;

  const valorNome = nome ?? salvo.nomeRemetente;
  const valorLimite = limite ?? String(salvo.limiteDiario);
  const valorDias = dias ?? String(salvo.diasGuardarFalhas);
  const campos = configuracoesSchema.gmail.shape;
  const limiteValido = campos.limiteDiario.safeParse(Number(valorLimite)).success;
  const diasValido = campos.diasGuardarFalhas.safeParse(Number(valorDias)).success;
  const validado = configuracoesSchema.gmail.safeParse({
    ...salvo,
    nomeRemetente: valorNome,
    limiteDiario: Number(valorLimite),
    diasGuardarFalhas: Number(valorDias),
  });
  const mudou = nome !== null || limite !== null || dias !== null;
  const desfazer = () => {
    setNome(null);
    setLimite(null);
    setDias(null);
  };

  return (
    <section
      aria-labelledby="titulo-remetente"
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <h3 id="titulo-remetente" className="t-h3 text-title">
        Remetente e conta
      </h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem_12rem] lg:max-w-210">
        <Campo
          id="remetente-nome"
          rotulo="Nome do remetente"
          dica="Aparece como quem enviou, na caixa de entrada de quem recebe."
          erro={valorNome.trim() ? undefined : 'Informe o nome do remetente.'}
        >
          <Entrada
            id="remetente-nome"
            maxLength={80}
            value={valorNome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <Campo
          id="remetente-limite"
          rotulo="Limite por dia"
          dica="E-mails da conta do Gmail."
          erro={limiteValido ? undefined : 'Informe um número de 1 a 2000.'}
        >
          <Entrada
            id="remetente-limite"
            type="number"
            min={1}
            max={2000}
            value={valorLimite}
            onChange={(e) => setLimite(e.target.value)}
          />
        </Campo>
        <Campo
          id="remetente-dias-falhas"
          rotulo="Guardar falhas por (dias)"
          dica="Depois disso, o reenvio é feito pela nota."
          erro={diasValido ? undefined : 'Informe um número de 1 a 365.'}
        >
          <Entrada
            id="remetente-dias-falhas"
            type="number"
            min={1}
            max={365}
            value={valorDias}
            onChange={(e) => setDias(e.target.value)}
          />
        </Campo>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          disabled={!mudou || !validado.success || salvar.isPending}
          onClick={() => validado.success && salvar.mutate(validado.data, { onSuccess: desfazer })}
        >
          {salvar.isPending ? 'Salvando…' : 'Salvar remetente e conta'}
        </Button>
        {mudou && (
          <Button variant="ghost" onClick={desfazer}>
            Desfazer
          </Button>
        )}
      </div>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </section>
  );
}

function SecaoEmailNfd() {
  const { data: salvo, error: erroLeitura } = useConfiguracao('emailNfd');
  const salvar = useSalvarConfiguracao('emailNfd');
  const [rascunho, setRascunho] = useState<ConfigEmailNfd | null>(null);
  const [vendoPrevia, setVendoPrevia] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  // Último campo de texto em foco: é onde a variável clicada entra.
  const ultimoCampo = useRef<{
    campo: CampoModelo;
    elemento: HTMLInputElement | HTMLTextAreaElement;
  } | null>(null);

  if (erroLeitura) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {erroLeitura.message}
      </p>
    );
  }
  if (!salvo) {
    return <CarregandoFormulario rotulo="Carregando o modelo do e-mail de NFD…" campos={6} />;
  }

  const valor = rascunho ?? salvo;
  const validado = configuracoesSchema.emailNfd.safeParse(valor);
  const erroDoCampo = (campo: CampoModelo) => {
    const texto = valor.modelo[campo];
    if (!texto.trim()) return 'Preencha o texto.';
    const desconhecidas = variaveisDesconhecidas(texto);
    return desconhecidas.length
      ? `Variável desconhecida: ${desconhecidas.map((v) => `{${v}}`).join(', ')}.`
      : undefined;
  };

  const mudar = (mudanca: Partial<ConfigEmailNfd>) => setRascunho({ ...valor, ...mudanca });
  const mudarModelo = (campo: CampoModelo, texto: string) =>
    mudar({ modelo: { ...valor.modelo, [campo]: texto } });

  function inserirVariavel(nome: string) {
    const alvo = ultimoCampo.current;
    if (!alvo) return;
    const { campo, elemento } = alvo;
    const texto = valor.modelo[campo];
    const inicio = elemento.selectionStart ?? texto.length;
    const fim = elemento.selectionEnd ?? texto.length;
    const inserido = `{${nome}}`;
    mudarModelo(campo, texto.slice(0, inicio) + inserido + texto.slice(fim));
    requestAnimationFrame(() => {
      elemento.focus();
      elemento.setSelectionRange(inicio + inserido.length, inicio + inserido.length);
    });
  }

  return (
    <section
      aria-labelledby="titulo-email-nfd"
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <h3 id="titulo-email-nfd" className="t-h3 text-title">
        E-mail de NFD
      </h3>

      <fieldset className="mt-3">
        <legend className="text-[0.88rem] font-semibold">Modo de envio</legend>
        <div
          role="radiogroup"
          aria-label="Modo de envio"
          className="mt-1.5 inline-flex flex-wrap rounded-m border-(length:--border_w) border-line p-0.75"
        >
          {MODOS_ENVIO.map((modo) => (
            <button
              key={modo}
              type="button"
              role="radio"
              aria-checked={valor.modoEnvio === modo}
              onClick={() => mudar({ modoEnvio: modo })}
              className={cn(
                'h-[calc(var(--ctl)-10px)] rounded-s px-3 text-[0.84rem] font-semibold',
                valor.modoEnvio === modo
                  ? 'bg-surface2 text-ink shadow-[inset_0_0_0_1px_var(--line)]'
                  : 'text-ink2 hover:text-ink',
              )}
            >
              {ROTULOS_MODO[modo]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[0.8rem] text-ink3">{DICAS_MODO[valor.modoEnvio]}</p>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-[0.88rem] font-semibold">Visual do e-mail</legend>
        <div
          role="radiogroup"
          aria-label="Visual do e-mail"
          className="mt-1.5 inline-flex flex-wrap rounded-m border-(length:--border_w) border-line p-0.75"
        >
          {VISUAIS_EMAIL_NFD.map((visual) => (
            <button
              key={visual}
              type="button"
              role="radio"
              aria-checked={valor.visual === visual}
              onClick={() => mudar({ visual })}
              className={cn(
                'h-[calc(var(--ctl)-10px)] rounded-s px-3 text-[0.84rem] font-semibold',
                valor.visual === visual
                  ? 'bg-surface2 text-ink shadow-[inset_0_0_0_1px_var(--line)]'
                  : 'text-ink2 hover:text-ink',
              )}
            >
              {ROTULOS_VISUAL[visual]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[0.8rem] text-ink3">
          {DICAS_VISUAL[valor.visual]} Use "Ver prévia" para comparar.
        </p>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-[0.88rem] font-semibold">Anexos do e-mail de NFD</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
          {(
            [
              ['fotos', 'Fotos'],
              ['danfe', 'PDF do DANFE'],
              ['xml', 'XML'],
            ] as const
          ).map(([chave, rotulo]) => (
            <label key={chave} className="flex items-center gap-2.5 text-[0.9rem]">
              <Interruptor
                checked={valor.anexos[chave]}
                onCheckedChange={(ligado) =>
                  mudar({ anexos: { ...valor.anexos, [chave]: ligado } })
                }
              />
              {rotulo}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[0.8rem] text-ink3">
          O comunicado de retorno vai sempre que houver.
        </p>
      </fieldset>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:max-w-170">
        <Campo
          id="email-notas-detalhadas"
          rotulo="Notas detalhadas"
          dica="Até este número, um bloco por nota; acima, a tabela compacta."
        >
          <Entrada
            id="email-notas-detalhadas"
            type="number"
            min={1}
            max={20}
            value={valor.notasDetalhadas}
            onChange={(e) => mudar({ notasDetalhadas: Number(e.target.value) })}
          />
        </Campo>
        <Campo
          id="email-limite-anexos"
          rotulo="Arquivos por mensagem (MB)"
          dica="Acima disso, o e-mail é dividido em partes. Máximo: 18 MB."
        >
          <Entrada
            id="email-limite-anexos"
            type="number"
            min={1}
            max={18}
            value={valor.limiteAnexosMb}
            onChange={(e) => mudar({ limiteAnexosMb: Number(e.target.value) })}
          />
        </Campo>
      </div>

      <div className="mt-5">
        <p className="text-[0.88rem] font-semibold">Variáveis</p>
        <p className="text-[0.8rem] text-ink3">
          Clique para pôr no texto em que você está escrevendo.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {Object.entries(VARIAVEIS_EMAIL_NFD).map(([nome, descricao]) => (
            <button
              key={nome}
              type="button"
              title={descricao}
              // Não tira o foco do campo de texto.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => inserirVariavel(nome)}
              className="rounded-s border-(length:--border_w) border-line bg-sel px-2 py-0.5 text-[0.82rem] font-semibold text-primary [[data-tema=escuro]_&]:text-ink"
            >
              {`{${nome}}`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {CAMPOS.map(({ campo, rotulo, dica, linhas }) => {
          const erro = erroDoCampo(campo);
          const comum = {
            id: `modelo-${campo}`,
            value: valor.modelo[campo],
            'aria-invalid': Boolean(erro),
            onFocus: (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => {
              ultimoCampo.current = { campo, elemento: e.currentTarget };
            },
            onChange: (e: { target: { value: string } }) => mudarModelo(campo, e.target.value),
          };
          return (
            <Campo key={campo} id={`modelo-${campo}`} rotulo={rotulo} dica={dica} erro={erro}>
              {linhas ? (
                <textarea
                  {...comum}
                  rows={linhas}
                  maxLength={500}
                  className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-[0.9rem] text-ink focus-visible:border-focus aria-invalid:border-err"
                />
              ) : (
                <Entrada {...comum} maxLength={500} />
              )}
            </Campo>
          );
        })}
      </div>

      {!validado.success && rascunho && (
        <Aviso tom="alerta" className="mt-4">
          {validado.error.issues[0]?.message ?? 'Confira os campos.'}
        </Aviso>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => setVendoPrevia(true)}>
          <Eye aria-hidden />
          Ver prévia
        </Button>
        <Button variant="ghost" onClick={() => setRestaurando(true)}>
          Restaurar modelo padrão
        </Button>
        <span className="ml-auto flex gap-3">
          {rascunho && (
            <Button variant="ghost" onClick={() => setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!rascunho || !validado.success || salvar.isPending}
            onClick={() =>
              validado.success &&
              salvar.mutate(validado.data, { onSuccess: () => setRascunho(null) })
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </span>
      </div>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}

      <Confirmacao
        aberto={restaurando}
        aoFechar={() => setRestaurando(false)}
        titulo="Restaurar o modelo padrão?"
        rotuloConfirmar="Restaurar"
        aoConfirmar={() => {
          const padrao = resolverConfiguracao('emailNfd', undefined);
          setRascunho({ ...valor, modelo: padrao.modelo });
          setRestaurando(false);
        }}
      >
        Os assuntos e textos voltam aos do modelo aprovado. Modo de envio, visual e anexos não
        mudam. Nada é salvo até você clicar em "Salvar".
      </Confirmacao>

      {vendoPrevia && <DialogoPreviaModelo config={valor} aoFechar={() => setVendoPrevia(false)} />}
    </section>
  );
}

/** Prévia do modelo com notas de exemplo (dados fictícios, como nos protótipos). */
function DialogoPreviaModelo({
  config,
  aoFechar,
}: {
  config: ConfigEmailNfd;
  aoFechar: () => void;
}) {
  const [exemplo, setExemplo] = useState<'uma' | 'varias'>('uma');
  const [momento] = useState(() => Date.now());
  const email = montarEmailNfd(dadosDeExemplo(config, exemplo, momento), config.notasDetalhadas);
  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed inset-4 z-50 flex flex-col overflow-hidden rounded-l bg-surface shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] md:inset-y-6 md:left-[max(1.5rem,calc(50vw-26rem))] md:right-[max(1.5rem,calc(50vw-26rem))]">
          <div className="flex items-start justify-between gap-4 border-b-(length:--border_w) border-line px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="t-h3 text-title">Prévia do e-mail de NFD</Dialog.Title>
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
          <div className="flex gap-2 border-b-(length:--border_w) border-line px-5 py-2.5">
            {(
              [
                ['uma', '1 nota de avaria'],
                ['varias', '7 notas de tipos diferentes'],
              ] as const
            ).map(([valor, rotulo]) => (
              <Button
                key={valor}
                size="sm"
                variant={exemplo === valor ? 'secondary' : 'ghost'}
                aria-pressed={exemplo === valor}
                onClick={() => setExemplo(valor)}
              >
                {rotulo}
              </Button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-bg p-4">
            <QuadroEmail html={email.html} titulo="Prévia do modelo" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function dadosDeExemplo(
  config: ConfigEmailNfd,
  exemplo: 'uma' | 'varias',
  momento: number,
): DadosEmailNfd {
  const nota = (numero: number, tipo: 'falta' | 'avaria' | 'rejeicao', fotos: number) => ({
    numero,
    documento: tipo === 'rejeicao' ? ('nf-venda' as const) : ('nfd' as const),
    tipo,
    nfOrigem: tipo === 'rejeicao' ? null : 2002,
    percentualDevolvido: tipo === 'rejeicao' ? null : 100,
    emissao: momento,
    motivo: tipo === 'falta' ? '' : 'DEVOLUCAO - PRODUTO TROCADO',
    observacoes: tipo === 'avaria' ? 'Caixas com lacre rompido.' : '',
    itens: [
      {
        descricao: 'PRODUTO TESTE B',
        variacao: 'COR TESTE',
        quantidade: 225,
        unidade: 'PC',
        valor: 11283.75,
      },
    ],
    volumes: 75,
    especie: 'CAIXA',
    pesoBruto: 234,
    pallets: 2,
    valorCentavos: 1128375,
    anexos: { fotos, comunicados: 0, danfe: config.anexos.danfe, xml: config.anexos.xml },
  });
  const notas =
    exemplo === 'uma'
      ? [nota(3000002, 'avaria', config.anexos.fotos ? 4 : 0)]
      : [
          nota(3000002, 'avaria', 4),
          nota(3000003, 'avaria', 2),
          nota(3000004, 'falta', 0),
          nota(3000005, 'avaria', 0),
          nota(7745, 'rejeicao', 3),
          nota(3000006, 'falta', 0),
          nota(3000007, 'avaria', 1),
        ];
  return {
    codigo: 'LAN-000123',
    momento,
    usuario: 'Ana Souza',
    fornecedor: {
      razaoSocial: 'FORNECEDOR TESTE LTDA',
      cnpj: '11222333000181',
      filial: 'Filial 3 – Brusque',
      comerciais: ['João Lima'],
    },
    notas,
    partes: [
      {
        fotos: notas.reduce((s, n) => s + n.anexos.fotos, 0),
        comunicados: 0,
        danfes: config.anexos.danfe ? notas.length : 0,
        xmls: config.anexos.xml ? notas.length : 0,
        notas: notas.map((n) => n.numero),
      },
    ],
    ambienteTestes: null,
    imagens: { logo: '/marca/logo.png', assinatura: null },
    modelo: config.modelo,
    visual: config.visual,
  };
}
