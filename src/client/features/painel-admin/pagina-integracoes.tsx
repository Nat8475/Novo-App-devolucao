import { CircleAlert, CircleCheck, FileSearch, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { configuracoesSchema } from '@/shared/configuracoes';
import { chaveIntegracaoSchema } from '@/shared/integracoes';
import { formatarMoeda } from '@/shared/formatacao';
import { CarregandoCartoes } from '@/client/components/carregando';
import { Situacao } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { CampoDias } from '@/client/components/ui/campo-dias';
import { CampoEmails } from '@/client/components/ui/campo-emails';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { cn } from '@/client/lib/utils';
import { CartaoArmazenamento } from './cartao-armazenamento';
import { CartaoRelatoriosPdf } from './cartao-relatorios-pdf';
import {
  useConfiguracao,
  useDesconectarGmail,
  useIntegracoes,
  useSalvarChaveMeuDanfe,
  useSalvarConfiguracao,
  useTestarGmail,
  useTestarMeuDanfe,
  useTirarChaveMeuDanfe,
  type EstadoGmail,
  type EstadoMeuDanfe,
} from './usar-admin';

/** Volta da autorização do Gmail (`?gmail=`), dita na tela. */
const VOLTA_GMAIL: Record<string, { ok: boolean; mensagem: string }> = {
  autorizado: {
    ok: true,
    mensagem: 'Conta do Gmail autorizada. Os e-mails passam a sair por ela.',
  },
  cancelado: { ok: false, mensagem: 'A autorização foi cancelada no Google.' },
  falhou: { ok: false, mensagem: 'Não foi possível autorizar a conta. Tente de novo.' },
  'sem-permissao': {
    ok: false,
    mensagem:
      'O Google não deu a permissão de enviar e-mails. Autorize de novo e marque "Enviar e-mail em seu nome".',
  },
  'sem-google': {
    ok: false,
    mensagem:
      'Para autorizar, configure antes o login com Google (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET).',
  },
  'sem-chave': {
    ok: false,
    mensagem:
      'Falta a chave de criptografia do servidor (CHAVE_CRIPTOGRAFIA). Avise o responsável pelo sistema.',
  },
};

/**
 * Painel Admin › Integrações (requisitos §2 e §17; rodada 3c): Meu DANFE, a conta do Gmail
 * que envia os e-mails e o espaço usado no armazenamento de arquivos.
 */
export function PaginaIntegracoes() {
  const { data, isPending, error } = useIntegracoes();
  const [parametros] = useSearchParams();
  const volta = VOLTA_GMAIL[parametros.get('gmail') ?? ''];

  return (
    <section>
      <h2 className="t-h2 text-title">Integrações</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">Serviços externos usados pelo sistema.</p>

      {isPending && <CarregandoCartoes rotulo="Carregando as integrações…" className="mt-5" />}
      {error && (
        <Aviso tom="alerta" className="mt-5">
          {error.message}
        </Aviso>
      )}
      {volta && (
        <div className="mt-5">
          <ResultadoTeste {...volta} />
        </div>
      )}
      {data && (
        <div className="mt-5 grid items-start gap-4 xl:grid-cols-2">
          <CartaoMeuDanfe estado={data.meuDanfe} />
          <CartaoGmail estado={data.gmail} />
          <CartaoArmazenamento />
          <CartaoRelatoriosPdf />
        </div>
      )}

      <p className="mt-4 flex items-center gap-2 rounded-l bg-info-bg px-4 py-3 text-[0.88rem] text-info">
        <Lock aria-hidden className="size-4 shrink-0" />
        As chaves ficam criptografadas e nunca aparecem por inteiro. Toda troca fica na auditoria.
      </p>
    </section>
  );
}

const SITUACAO = {
  real: { tom: 'ok', texto: 'Conectado' },
  simulado: { tom: 'pendente', texto: 'Simulado' },
  'nao-configurado': { tom: 'venda', texto: 'Não configurado' },
} as const;

function CartaoMeuDanfe({ estado }: { estado: EstadoMeuDanfe }) {
  const [editando, setEditando] = useState(false);
  const [tirando, setTirando] = useState(false);
  const testar = useTestarMeuDanfe();
  const tirar = useTirarChaveMeuDanfe();
  const situacao = SITUACAO[estado.modo];

  return (
    <article
      aria-label="Meu DANFE"
      className="flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <header className="flex items-start gap-3">
        <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-sel text-primary [[data-tema=escuro]_&]:text-ink">
          <FileSearch aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">Meu DANFE</h3>
          <p className="text-[0.84rem] text-ink3">Busca do XML pela chave de acesso</p>
        </div>
        <Situacao tom={situacao.tom}>{situacao.texto}</Situacao>
      </header>

      {editando ? (
        <FormularioChave
          trocando={Boolean(estado.chave)}
          aoTerminar={() => {
            setEditando(false);
            testar.reset();
          }}
        />
      ) : (
        <>
          <div>
            <p className="text-[0.84rem] font-semibold text-ink2">Api-Key</p>
            <p className="mt-1.5 flex h-ctl items-center rounded-m border-(length:--border_w) border-line px-3 tracking-[0.12em] text-ink tabular-nums">
              {estado.chave ? (
                <>
                  <span aria-hidden>•••••••••••••••• </span>
                  <span className="sr-only">Chave terminada em </span>
                  {estado.chave.ultimos4}
                </>
              ) : (
                <span className="tracking-normal text-ink3">Nenhuma chave cadastrada</span>
              )}
            </p>
            <p className="mt-1.5 text-[0.8rem] text-ink3">
              {estado.origem === 'servidor'
                ? 'Chave do segredo do servidor (MEUDANFE_API_KEY). Cadastre aqui para trocar.'
                : estado.modo === 'simulado'
                  ? 'Sem chave: neste ambiente valem só as notas de exemplo.'
                  : estado.modo === 'nao-configurado' && !estado.chave
                    ? 'Sem chave: a leitura pela chave de acesso não funciona. Cadastre a chave da API.'
                    : estado.modo === 'nao-configurado'
                      ? 'A chave guardada não pode ser lida. Cadastre a chave de novo.'
                      : estado.chave?.por
                        ? `Cadastrada por ${estado.chave.por}.`
                        : null}
            </p>
          </div>

          <div className="flex items-center justify-between border-y border-line2 py-2.5 text-[0.9rem]">
            <span>Consultas pagas neste mês</span>
            <b className="tabular-nums">
              {estado.consumoMes.consultasPagas} · {formatarMoeda(estado.consumoMes.valorCentavos)}
            </b>
          </div>

          <DiasBuscandoXml />

          {testar.data && <ResultadoTeste {...testar.data} />}
          {testar.error && <ResultadoTeste ok={false} mensagem={testar.error.message} />}

          <div className="flex flex-wrap gap-2">
            {estado.chave && (
              <Button
                variant="secondary"
                size="sm"
                disabled={testar.isPending}
                onClick={() => testar.mutate(undefined)}
              >
                {testar.isPending ? 'Testando…' : 'Testar conexão'}
              </Button>
            )}
            <Button
              variant={estado.chave ? 'ghost' : 'primary'}
              size="sm"
              onClick={() => {
                testar.reset();
                setEditando(true);
              }}
            >
              {estado.chave ? 'Trocar chave' : 'Cadastrar chave'}
            </Button>
            {estado.origem === 'painel' && (
              <Button variant="ghost" size="sm" onClick={() => setTirando(true)}>
                Tirar chave
              </Button>
            )}
          </div>
        </>
      )}

      <Confirmacao
        aberto={tirando}
        aoFechar={() => setTirando(false)}
        titulo="Tirar a chave do Meu DANFE?"
        rotuloConfirmar="Tirar chave"
        ocupado={tirar.isPending}
        aoConfirmar={() => tirar.mutate(undefined, { onSuccess: () => setTirando(false) })}
      >
        A leitura pela chave de acesso deixa de consultar o Meu DANFE até uma nova chave ser
        cadastrada. Os XMLs já guardados continuam.
      </Confirmacao>
    </article>
  );
}

const SITUACAO_GMAIL = {
  real: { tom: 'ok', texto: 'Autorizada' },
  simulado: { tom: 'pendente', texto: 'Simulado' },
  'nao-configurado': { tom: 'venda', texto: 'Não autorizada' },
} as const;

/** Conta Gmail de envio (rodada 3c, "Integrações"; requisitos §10.1). */
function CartaoGmail({ estado }: { estado: EstadoGmail }) {
  const [desconectando, setDesconectando] = useState(false);
  const testar = useTestarGmail();
  const desconectar = useDesconectarGmail();
  const situacao = SITUACAO_GMAIL[estado.modo];
  const uso = Math.min(1, estado.enviadosHoje / estado.limiteDiario);

  return (
    <article
      aria-label="Conta Gmail de envio"
      className="flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <header className="flex items-start gap-3">
        <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-sel text-primary [[data-tema=escuro]_&]:text-ink">
          <Mail aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">Conta Gmail de envio</h3>
          <p className="truncate text-[0.84rem] text-ink3">
            {estado.conta ?? 'Nenhuma conta autorizada'}
          </p>
        </div>
        <Situacao tom={situacao.tom}>{situacao.texto}</Situacao>
      </header>

      <div>
        <div className="flex items-center justify-between text-[0.9rem]">
          <span>E-mails hoje</span>
          <b className="tabular-nums">
            {estado.enviadosHoje} de {estado.limiteDiario}
          </b>
        </div>
        <div
          role="meter"
          aria-label="E-mails enviados hoje"
          aria-valuemin={0}
          aria-valuemax={estado.limiteDiario}
          aria-valuenow={estado.enviadosHoje}
          className="mt-2 h-2 overflow-hidden rounded-full bg-line2"
        >
          <div className="h-full rounded-full bg-navy" style={{ width: `${uso * 100}%` }} />
        </div>
      </div>

      <p className="text-[0.8rem] text-ink3">
        {estado.ilegivel
          ? 'A autorização guardada não pode ser lida (a chave do servidor mudou). Autorize de novo.'
          : estado.modo === 'simulado'
            ? 'Sem conta: neste ambiente os e-mails são registrados, mas não saem.'
            : estado.modo === 'nao-configurado'
              ? 'Sem conta autorizada os e-mails não saem. Autorize a conta que envia hoje (ex.: devolucao@…).'
              : estado.por
                ? `Autorizada por ${estado.por}.`
                : null}{' '}
        {!estado.podeAutorizar &&
          'Para autorizar, o login com Google precisa estar configurado (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET).'}
      </p>

      {estado.ambienteTestes && <DestinosDeTeste destinos={estado.ambienteTestes.destinos} />}

      {testar.data && <ResultadoTeste {...testar.data} />}
      {testar.error && <ResultadoTeste ok={false} mensagem={testar.error.message} />}

      <div className="flex flex-wrap gap-2">
        {estado.modo !== 'nao-configurado' && (
          <Button
            variant="secondary"
            size="sm"
            disabled={testar.isPending}
            onClick={() => testar.mutate()}
          >
            {testar.isPending ? 'Enviando…' : 'Enviar teste'}
          </Button>
        )}
        {estado.podeAutorizar && (
          <Button variant={estado.conta ? 'ghost' : 'primary'} size="sm" asChild>
            {/* Navegação de verdade: o Google volta para /api/integracoes/gmail/retorno. */}
            <a href="/api/integracoes/gmail/autorizar">
              {estado.conta ? 'Autorizar outra conta' : 'Autorizar conta'}
            </a>
          </Button>
        )}
        {(estado.conta || estado.ilegivel) && (
          <Button variant="ghost" size="sm" onClick={() => setDesconectando(true)}>
            Desconectar
          </Button>
        )}
      </div>

      <Confirmacao
        aberto={desconectando}
        aoFechar={() => setDesconectando(false)}
        titulo="Desconectar a conta do Gmail?"
        rotuloConfirmar="Desconectar"
        ocupado={desconectar.isPending}
        aoConfirmar={() =>
          desconectar.mutate(undefined, { onSuccess: () => setDesconectando(false) })
        }
      >
        Os e-mails do sistema deixam de sair até outra conta ser autorizada. O que já foi enviado
        continua no histórico.
      </Confirmacao>
    </article>
  );
}

/** Ambiente de testes: para onde os e-mails vão (requisitos §19.2; rodada 8). */
function DestinosDeTeste({ destinos }: { destinos: string[] }) {
  const { data: config } = useConfiguracao('gmail');
  const salvar = useSalvarConfiguracao('gmail');
  const queryClient = useQueryClient();
  const [lista, setLista] = useState<string[] | null>(null);
  const atual = lista ?? destinos;
  const mudou = lista !== null && lista.join() !== destinos.join();

  return (
    <div className="rounded-m bg-warn-bg p-3 text-warn">
      <Campo
        id="gmail-destinos-teste"
        rotulo="Ambiente de testes: os e-mails vão só para"
        dica="Sem nenhum endereço, os e-mails só são registrados (ninguém recebe)."
      >
        <CampoEmails id="gmail-destinos-teste" valor={atual} aoMudar={setLista} />
      </Campo>
      {mudou && config && (
        <Button
          size="sm"
          className="mt-2"
          disabled={salvar.isPending}
          onClick={() =>
            salvar.mutate(
              { ...config, destinosAmbienteTestes: atual },
              {
                onSuccess: () =>
                  void queryClient
                    .invalidateQueries({ queryKey: ['integracoes'] })
                    .then(() => setLista(null)),
              },
            )
          }
        >
          {salvar.isPending ? 'Salvando…' : 'Salvar endereços'}
        </Button>
      )}
      {salvar.error && <p className="mt-2 text-[0.84rem] text-err">{salvar.error.message}</p>}
    </div>
  );
}

function FormularioChave({ trocando, aoTerminar }: { trocando: boolean; aoTerminar: () => void }) {
  const [apiKey, setApiKey] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = useSalvarChaveMeuDanfe();
  const testar = useTestarMeuDanfe();

  function conferir() {
    const resultado = chaveIntegracaoSchema.safeParse({ apiKey });
    setErro(resultado.success ? null : (resultado.error.issues[0]?.message ?? 'Chave inválida.'));
    return resultado.success;
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!conferir()) return;
    try {
      await salvar.mutateAsync(apiKey.trim());
      aoTerminar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.');
    }
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
      <Campo
        id="meu-danfe-chave"
        rotulo={trocando ? 'Nova Api-Key' : 'Api-Key'}
        erro={erro ?? undefined}
        dica="Crie a chave no Meu DANFE, em Área do Cliente › API / Integração."
      >
        <Entrada
          id="meu-danfe-chave"
          type="password"
          autoComplete="off"
          autoFocus
          value={apiKey}
          aria-invalid={Boolean(erro)}
          onChange={(e) => {
            setApiKey(e.target.value);
            setErro(null);
            testar.reset();
          }}
        />
      </Campo>
      {testar.data && <ResultadoTeste {...testar.data} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar chave'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={testar.isPending}
          onClick={() => conferir() && testar.mutate(apiKey.trim())}
        >
          {testar.isPending ? 'Testando…' : 'Testar antes de salvar'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={aoTerminar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function ResultadoTeste({ ok, mensagem }: { ok: boolean; mensagem: string }) {
  const Icone = ok ? CircleCheck : CircleAlert;
  return (
    <p
      role="status"
      className={cn(
        'flex items-start gap-2 text-[0.86rem] font-medium',
        ok ? 'text-ok' : 'text-err',
      )}
    >
      <Icone aria-hidden className="mt-0.5 size-4 shrink-0" />
      {mensagem}
    </p>
  );
}

/**
 * Até quantos dias depois do lançamento manual a tarefa diária ainda busca o XML da nota
 * (configuração `meuDanfe.diasBuscandoXmlManual`, padrão 10).
 */
function DiasBuscandoXml() {
  const config = useConfiguracao('meuDanfe');
  const salvar = useSalvarConfiguracao('meuDanfe');
  const [dias, setDias] = useState<number | null>(null);
  if (!config.data) return null;
  const valor = dias ?? config.data.diasBuscandoXmlManual;
  const validado = configuracoesSchema.meuDanfe.safeParse({
    ...config.data,
    diasBuscandoXmlManual: valor,
  });
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="dias-xml-manual" className="text-[0.84rem] font-semibold text-ink2">
        Buscar o XML das notas lançadas à mão por
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <CampoDias
          id="dias-xml-manual"
          valor={valor}
          invalido={!validado.success}
          aoMudar={(v) => setDias(v ?? Number.NaN)}
        />
        {dias !== null && (
          <Button
            size="sm"
            disabled={!validado.success || salvar.isPending}
            onClick={() =>
              validado.success && salvar.mutate(validado.data, { onSuccess: () => setDias(null) })
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        )}
      </div>
      {(validado.error ?? salvar.error) ? (
        <p role="alert" className="text-[0.8rem] font-medium text-err">
          {validado.error?.issues[0]?.message ?? salvar.error?.message}
        </p>
      ) : (
        <p className="text-[0.8rem] text-ink3">
          Depois do lançamento manual, a tarefa da madrugada tenta uma vez por dia.
        </p>
      )}
    </div>
  );
}
