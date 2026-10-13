import { Cloud, Database, ExternalLink, HardDrive, KeyRound, Lock } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { credencialCloudflareSchema } from '@/shared/cloudflare';
import { formatarDiaHora, formatarTamanho } from '@/shared/formatacao';
import { CarregandoCartoes } from '@/client/components/carregando';
import { Situacao } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import {
  useCloudflare,
  useSalvarCredencialCloudflare,
  useTirarCredencialCloudflare,
  useUsoCloudflare,
} from './usar-admin';

const numero = (valor: number) => valor.toLocaleString('pt-BR');

const ROTULO_AMBIENTE: Record<string, string> = { producao: 'Produção', testes: 'Testes' };
const ROTULO_LOGIN: Record<string, string> = { google: 'Google', simulado: 'Simulado' };

/**
 * Painel Admin › Cloudflare: onde o sistema está rodando (ambiente, banco, arquivos, segredos)
 * e quanto a conta usou no mês. Só leitura, exceto o token do uso.
 */
export function PaginaCloudflare() {
  const { data, isPending, error } = useCloudflare();

  return (
    <section>
      <h2 className="t-h2 text-title">Cloudflare</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Onde o sistema está publicado: ambiente, banco, arquivos, segredos e uso da conta.
      </p>

      {isPending && (
        <CarregandoCartoes
          rotulo="Carregando os dados da Cloudflare…"
          quantidade={4}
          className="mt-5"
        />
      )}
      {error && (
        <Aviso tom="alerta" className="mt-5">
          {error.message}
        </Aviso>
      )}
      {data && (
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <Cartao titulo="Ambiente" subtitulo="Este Worker" icone={Cloud}>
            <Linha rotulo="Ambiente">
              <Situacao tom={data.ambiente.nome === 'producao' ? 'ok' : 'pendente'}>
                {ROTULO_AMBIENTE[data.ambiente.nome] ?? data.ambiente.nome}
              </Situacao>
            </Linha>
            <Linha rotulo="Login">
              {ROTULO_LOGIN[data.ambiente.loginModo] ?? data.ambiente.loginModo}
            </Linha>
            <Linha rotulo="Google (GOOGLE_CLIENT_ID)">
              {data.ambiente.googleClientId ? 'Preenchido' : 'Vazio'}
            </Linha>
          </Cartao>

          <Cartao titulo="Banco de dados (D1)" subtitulo="Neste ambiente" icone={Database}>
            <Linha rotulo="Tabelas">{numero(data.banco.tabelas)}</Linha>
            <Linha rotulo="Migrações aplicadas">
              {data.banco.migracoesAplicadas === null
                ? 'Não informado'
                : numero(data.banco.migracoesAplicadas)}
            </Linha>
            <Linha rotulo="Tamanho">
              {data.banco.tamanhoBytes === null
                ? 'Não informado'
                : formatarTamanho(data.banco.tamanhoBytes)}
            </Linha>
          </Cartao>

          <Cartao titulo="Arquivos (R2)" subtitulo="Fotos e comunicados" icone={HardDrive}>
            <Linha rotulo="Arquivos">
              {data.arquivos.parcial ? 'Mais de ' : ''}
              {numero(data.arquivos.objetos)}
            </Linha>
            <Linha rotulo="Tamanho">
              {data.arquivos.parcial ? 'Mais de ' : ''}
              {formatarTamanho(data.arquivos.bytes)}
            </Linha>
          </Cartao>

          <Cartao
            titulo="Segredos"
            subtitulo="Só mostra se estão definidos, nunca o valor"
            icone={KeyRound}
          >
            {data.segredos.map((segredo) => (
              <Linha
                key={segredo.nome}
                rotulo={
                  <>
                    <span className="font-mono text-[0.84rem]">{segredo.nome}</span>
                    <span className="block text-[0.8rem] font-normal text-ink3">{segredo.uso}</span>
                  </>
                }
              >
                <Situacao
                  tom={
                    segredo.invalido
                      ? 'venda'
                      : segredo.definido
                        ? 'ok'
                        : segredo.obrigatorio
                          ? 'venda'
                          : 'arquivada'
                  }
                >
                  {segredo.invalido
                    ? 'Definido, mas inválido'
                    : segredo.definido
                      ? 'Definido'
                      : segredo.obrigatorio
                        ? 'Falta definir'
                        : 'Não usado'}
                </Situacao>
              </Linha>
            ))}
            <p className="text-[0.8rem] text-ink3">
              Para definir: <span className="font-mono">npx wrangler secret put NOME</span>
              {data.ambiente.nome === 'testes' && <span className="font-mono"> --env testes</span>}
            </p>
          </Cartao>
        </div>
      )}

      <h3 className="mt-8 font-bold text-title">Uso da conta neste mês</h3>
      <UsoDaConta credencial={data?.credencial ?? null} />

      <p className="mt-4 flex items-center gap-2 rounded-l bg-info-bg px-4 py-3 text-[0.88rem] text-info">
        <Lock aria-hidden className="size-4 shrink-0" />O token fica criptografado e nunca aparece
        por inteiro. Toda troca fica na auditoria.
      </p>
    </section>
  );
}

function Cartao({
  titulo,
  subtitulo,
  icone: Icone,
  children,
}: {
  titulo: string;
  subtitulo: string;
  icone: typeof Cloud;
  children: ReactNode;
}) {
  return (
    <article
      aria-label={titulo}
      className="flex flex-col gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <header className="flex items-start gap-3">
        <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-sel text-primary [[data-tema=escuro]_&]:text-ink">
          <Icone aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{titulo}</h3>
          <p className="text-[0.84rem] text-ink3">{subtitulo}</p>
        </div>
      </header>
      <div className="flex flex-col">{children}</div>
    </article>
  );
}

function Linha({ rotulo, children }: { rotulo: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line2 py-2.5 text-[0.9rem] first:border-t-0">
      <span className="font-medium text-ink2">{rotulo}</span>
      <b className="text-right tabular-nums">{children}</b>
    </div>
  );
}

type Credencial = NonNullable<ReturnType<typeof useCloudflare>['data']>['credencial'];

function UsoDaConta({ credencial }: { credencial: Credencial }) {
  const { data, isPending, error, refetch, isFetching } = useUsoCloudflare();
  const [editando, setEditando] = useState(false);
  const [tirando, setTirando] = useState(false);
  const tirar = useTirarCredencialCloudflare();
  const uso = data?.uso;

  return (
    <div className="mt-3 flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {data && (
            <Situacao
              tom={data.modo === 'real' ? 'ok' : data.modo === 'simulado' ? 'pendente' : 'venda'}
            >
              {data.modo === 'real'
                ? 'Conectado'
                : data.modo === 'simulado'
                  ? 'Exemplo'
                  : 'Não configurado'}
            </Situacao>
          )}
          {uso && (
            <span className="text-[0.84rem] text-ink3">
              De {formatarDiaHora(uso.inicio)} até {formatarDiaHora(uso.fim)}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {isFetching ? 'Atualizando…' : 'Atualizar'}
          </Button>
          <a
            href="https://dash.cloudflare.com/?to=/:account/billing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-m px-3 text-[0.88rem] font-semibold text-primary hover:underline"
          >
            Faturas e plano na Cloudflare
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        </div>
      </div>

      {isPending && (
        <CarregandoCartoes
          rotulo="Lendo o uso na Cloudflare…"
          quantidade={4}
          linhas={1}
          className="sm:grid-cols-2 xl:grid-cols-4"
        />
      )}
      {error && <Aviso tom="alerta">{error.message}</Aviso>}
      {data?.aviso && <Aviso>{data.aviso}</Aviso>}

      {uso && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Numero
              rotulo="Requisições (Workers)"
              valor={numero(uso.requisicoes)}
              detalhe={`${numero(uso.erros)} com erro`}
            />
            <Numero
              rotulo="Linhas lidas (D1)"
              valor={numero(uso.banco.linhasLidas)}
              detalhe={`${numero(uso.banco.consultasLeitura)} consultas`}
            />
            <Numero
              rotulo="Linhas gravadas (D1)"
              valor={numero(uso.banco.linhasEscritas)}
              detalhe={`${numero(uso.banco.consultasEscrita)} consultas`}
            />
            <Numero
              rotulo="Arquivos guardados (R2)"
              valor={formatarTamanho(uso.arquivos.bytes)}
              detalhe={`${numero(uso.arquivos.objetos)} arquivos · ${numero(uso.arquivos.operacoes)} operações`}
            />
          </div>

          <table className="w-full text-[0.9rem]">
            <caption className="pb-1.5 text-left text-[0.8rem] font-semibold text-ink3">
              Por Worker, desde {formatarDiaHora(uso.workersDesde)} (a Cloudflare só separa por
              Worker em até 7 dias)
            </caption>
            <thead>
              <tr className="text-left text-[0.8rem] text-ink3">
                <th className="py-1.5 font-semibold">Worker</th>
                <th className="py-1.5 text-right font-semibold">Requisições</th>
                <th className="py-1.5 text-right font-semibold">Erros</th>
              </tr>
            </thead>
            <tbody>
              {uso.workers.map((w) => (
                <tr key={w.nome} className="border-t border-line2">
                  <td className="py-2 text-[0.84rem]">
                    {w.nome === '__unknown__' ? (
                      'Não identificado pela Cloudflare'
                    ) : (
                      <span className="font-mono">{w.nome}</span>
                    )}
                  </td>
                  <td className="py-2 text-right tabular-nums">{numero(w.requisicoes)}</td>
                  <td className="py-2 text-right tabular-nums">{numero(w.erros)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div className="border-t border-line2 pt-4">
        {editando ? (
          <FormularioCredencial aoTerminar={() => setEditando(false)} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[0.88rem]">
              <p className="font-semibold text-ink2">Token da Cloudflare</p>
              <p className="text-ink3">
                {credencial?.legivel
                  ? `Terminado em ${credencial.ultimos4}` +
                    (credencial.por ? ` · cadastrado por ${credencial.por}` : '') +
                    (credencial.atualizadoEm
                      ? ` em ${formatarDiaHora(credencial.atualizadoEm)}`
                      : '')
                  : credencial
                    ? 'O token guardado não pode ser lido. Cadastre de novo.'
                    : 'Nenhum token cadastrado. Ele só serve para ler o uso da conta.'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant={credencial ? 'ghost' : 'primary'}
                size="sm"
                onClick={() => setEditando(true)}
              >
                {credencial ? 'Trocar token' : 'Cadastrar token'}
              </Button>
              {credencial && (
                <Button variant="ghost" size="sm" onClick={() => setTirando(true)}>
                  Tirar token
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <Confirmacao
        aberto={tirando}
        aoFechar={() => setTirando(false)}
        titulo="Tirar o token da Cloudflare?"
        rotuloConfirmar="Tirar token"
        ocupado={tirar.isPending}
        aoConfirmar={() => tirar.mutate(undefined, { onSuccess: () => setTirando(false) })}
      >
        O uso da conta deixa de ser lido até um novo token ser cadastrado. O restante desta tela
        continua igual.
      </Confirmacao>
    </div>
  );
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="rounded-m bg-surface2 px-3.5 py-3">
      <p className="text-[0.8rem] font-semibold text-ink3">{rotulo}</p>
      <p className="mt-0.5 text-[1.3rem] font-bold tabular-nums">{valor}</p>
      {detalhe && <p className="text-[0.8rem] text-ink3">{detalhe}</p>}
    </div>
  );
}

function FormularioCredencial({ aoTerminar }: { aoTerminar: () => void }) {
  const [apiToken, setApiToken] = useState('');
  const [accountId, setAccountId] = useState('');
  const [erros, setErros] = useState<{ apiToken?: string; accountId?: string; geral?: string }>({});
  const salvar = useSalvarCredencialCloudflare();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const resultado = credencialCloudflareSchema.safeParse({ apiToken, accountId });
    if (!resultado.success) {
      const campos = resultado.error.flatten().fieldErrors;
      setErros({ apiToken: campos.apiToken?.[0], accountId: campos.accountId?.[0] });
      return;
    }
    try {
      await salvar.mutateAsync(resultado.data);
      aoTerminar();
    } catch (falha) {
      setErros({ geral: falha instanceof Error ? falha.message : 'Não foi possível salvar.' });
    }
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Campo
          id="cloudflare-token"
          rotulo="Token da API"
          erro={erros.apiToken}
          dica="Painel da Cloudflare › Meu perfil › Tokens de API › Criar token, com a permissão Account Analytics: Read."
        >
          <Entrada
            id="cloudflare-token"
            type="password"
            autoComplete="off"
            autoFocus
            value={apiToken}
            aria-invalid={Boolean(erros.apiToken)}
            onChange={(e) => {
              setApiToken(e.target.value);
              setErros({});
            }}
          />
        </Campo>
        <Campo
          id="cloudflare-conta"
          rotulo="ID da conta"
          erro={erros.accountId}
          dica="Painel da Cloudflare › Workers e Pages › ID da conta (32 letras e números)."
        >
          <Entrada
            id="cloudflare-conta"
            autoComplete="off"
            value={accountId}
            aria-invalid={Boolean(erros.accountId)}
            onChange={(e) => {
              setAccountId(e.target.value);
              setErros({});
            }}
          />
        </Campo>
      </div>
      {erros.geral && <Aviso tom="alerta">{erros.geral}</Aviso>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={salvar.isPending}>
          {salvar.isPending ? 'Conferindo na Cloudflare…' : 'Salvar token'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={aoTerminar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
