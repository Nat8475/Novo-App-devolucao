import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RotateCw, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { formatarDiaHora, formatarHora } from '@/shared/formatacao';
import {
  DADOS_TESTE,
  EVENTOS_WEBHOOK,
  gerarSegredo,
  montarMensagem,
  ROTULOS_EVENTO_WEBHOOK,
  webhookSchema,
  type DadosWebhook,
  type EventoWebhook,
} from '@/shared/webhooks';
import { CarregandoCartoes } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { Interruptor } from '@/client/components/ui/interruptor';
import { api, lerResposta } from '@/client/lib/api';

function useWebhooks() {
  return useQuery({
    queryKey: ['webhooks'],
    queryFn: async () =>
      (await lerResposta(await api.webhooks.$get())).webhooks.map((w) => ({
        ...w,
        eventos: w.eventos as EventoWebhook[],
      })),
  });
}

type WebhookDaLista = NonNullable<ReturnType<typeof useWebhooks>['data']>[number];

function useSalvarWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dados }: DadosWebhook & { id?: number }) =>
      id
        ? lerResposta(await api.webhooks[':id'].$put({ param: { id: String(id) }, json: dados }))
        : lerResposta(await api.webhooks.$post({ json: dados })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['webhooks'] }),
  });
}

function useExcluirWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api.webhooks[':id'].$delete({ param: { id: String(id) } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['webhooks'] }),
  });
}

/** Histórico de entregas, com "Mostrar mais" (páginas de 30). */
function useEntregas(id: number) {
  const [paginas, setPaginas] = useState(1);
  const consulta = useQuery({
    queryKey: ['webhooks', id, 'entregas', paginas],
    queryFn: async () => {
      const pagina = (antes?: string) =>
        api.webhooks[':id'].entregas.$get({
          param: { id: String(id) },
          query: { antes: antes ?? '' },
        });
      let resposta = await lerResposta(await pagina());
      const entregas = [...resposta.entregas];
      for (let i = 1; i < paginas && resposta.mais; i++) {
        resposta = await lerResposta(await pagina(String(entregas.at(-1)?.id)));
        entregas.push(...resposta.entregas);
      }
      return { entregas, mais: resposta.mais };
    },
  });
  return { ...consulta, maisUma: () => setPaginas((p) => p + 1) };
}

function useAcaoEntrega(webhookId: number) {
  const queryClient = useQueryClient();
  const atualizar = () => queryClient.invalidateQueries({ queryKey: ['webhooks', webhookId] });
  const teste = useMutation({
    mutationFn: async () =>
      lerResposta(await api.webhooks[':id'].teste.$post({ param: { id: String(webhookId) } })),
    onSuccess: atualizar,
  });
  const reenvio = useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api.webhooks.entregas[':id'].reenviar.$post({ param: { id: String(id) } })),
    onSuccess: atualizar,
  });
  return { teste, reenvio };
}

/** Webhooks de saída (requisitos §17.1; rodada 5, tela 4.3). */
export function PaginaWebhooks() {
  const { data: lista, isPending, error } = useWebhooks();
  const [escolhido, setEscolhido] = useState<number | 'novo' | null>(null);
  const novo = escolhido === 'novo';
  const atual = novo ? null : (lista?.find((w) => w.id === escolhido) ?? lista?.[0] ?? null);

  return (
    <section>
      <div>
        <h2 className="t-h2 text-title">Webhooks</h2>
        <p className="mt-1 text-[0.92rem] text-ink2">
          Avisos para outras ferramentas (n8n, ERP, BI) quando algo acontece no sistema.
        </p>
      </div>

      {isPending && <CarregandoCartoes rotulo="Carregando os webhooks…" linhas={6} />}
      {error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      )}
      {lista?.length === 0 && !novo && (
        <div className="mt-5 rounded-l border-(length:--border_w) border-line bg-surface">
          <EstadoVazio
            titulo="Nenhum webhook"
            acoes={
              <Button onClick={() => setEscolhido('novo')}>
                <Plus aria-hidden />
                Novo webhook
              </Button>
            }
          >
            Cadastre um endereço para avisar outra ferramenta quando uma NFD for lançada, uma
            entrega for registrada e outros eventos.
          </EstadoVazio>
        </div>
      )}

      {lista && (novo || atual) && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <FormWebhook
              key={atual?.id ?? 'novo'}
              webhook={atual}
              aoCriar={setEscolhido}
              aoSair={() => setEscolhido(null)}
            />
            {atual && <Historico key={atual.id} webhookId={atual.id} />}
          </div>
          <div className="flex flex-col gap-4">
            <OutrosEnderecos
              lista={lista.filter((w) => w.id !== atual?.id)}
              aoEscolher={setEscolhido}
            />
            <ExemploMensagem />
          </div>
        </div>
      )}
    </section>
  );
}

type FormDados = z.input<typeof webhookSchema>;

function FormWebhook({
  webhook,
  aoCriar,
  aoSair,
}: {
  /** `null` = novo webhook. */
  webhook: WebhookDaLista | null;
  aoCriar: (id: number) => void;
  aoSair: () => void;
}) {
  const salvar = useSalvarWebhook();
  const excluir = useExcluirWebhook();
  const [confirmar, setConfirmar] = useState(false);
  // A chave só é digitada (ou gerada) no cadastro e no "Trocar"; depois, só os 4 últimos.
  const [trocarSegredo, setTrocarSegredo] = useState(!webhook);
  const form = useForm<FormDados, unknown, DadosWebhook>({
    resolver: zodResolver(webhookSchema),
    defaultValues: webhook
      ? { nome: webhook.nome, url: webhook.url, ligado: webhook.ligado, eventos: webhook.eventos }
      : { nome: '', url: 'https://', ligado: true, eventos: [], segredo: gerarSegredo() },
  });
  const { errors, isDirty } = form.formState;
  const prefixo = `webhook-${webhook?.id ?? 'novo'}`;

  const enviar = form.handleSubmit((dados) =>
    salvar.mutate(
      { ...dados, segredo: trocarSegredo ? dados.segredo : undefined, id: webhook?.id },
      {
        onSuccess: (resposta) => {
          setTrocarSegredo(false);
          form.reset({ ...form.getValues(), segredo: undefined });
          if (!webhook && 'id' in resposta) aoCriar(resposta.id);
        },
      },
    ),
  );

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-label={webhook?.nome ?? 'Novo webhook'}
      className="flex flex-col gap-3.5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h3 className="t-h3 text-title">{webhook?.nome ?? 'Novo webhook'}</h3>
          {webhook && (
            <Etiqueta tom={webhook.ligado ? 'ok' : 'neutro'}>
              {webhook.ligado ? 'Ligado' : 'Desligado'}
            </Etiqueta>
          )}
        </div>
        {webhook && <BotaoTeste webhookId={webhook.id} />}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id={`${prefixo}-nome`} rotulo="Nome" erro={errors.nome?.message}>
          <Entrada id={`${prefixo}-nome`} {...form.register('nome')} />
        </Campo>
        <div className="flex items-end gap-2.5 pb-2">
          <Controller
            control={form.control}
            name="ligado"
            render={({ field }) => (
              <Interruptor
                id={`${prefixo}-ligado`}
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
          <label htmlFor={`${prefixo}-ligado`} className="text-[0.9rem] text-ink">
            Ligado
          </label>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id={`${prefixo}-url`} rotulo="Endereço" erro={errors.url?.message}>
          <Entrada id={`${prefixo}-url`} type="url" {...form.register('url')} />
        </Campo>
        {trocarSegredo ? (
          <Campo
            id={`${prefixo}-segredo`}
            rotulo="Chave secreta"
            erro={errors.segredo?.message}
            dica="Copie agora para o destino: depois, só aparecem os 4 últimos caracteres."
          >
            <Entrada
              id={`${prefixo}-segredo`}
              className="font-mono text-[0.85rem]"
              {...form.register('segredo')}
            />
          </Campo>
        ) : (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[0.84rem] font-semibold text-ink2">Chave secreta</span>
            <div className="flex h-ctl items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface2 px-3">
              <span className="flex-1 font-mono text-[0.85rem] text-ink2">
                •••••• {webhook?.segredoUltimos4}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTrocarSegredo(true);
                  form.setValue('segredo', gerarSegredo(), { shouldDirty: true });
                }}
              >
                Trocar
              </Button>
            </div>
          </div>
        )}
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[0.84rem] font-semibold text-ink2">
          Eventos enviados a este endereço
        </legend>
        <Controller
          control={form.control}
          name="eventos"
          render={({ field }) => (
            <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
              {EVENTOS_WEBHOOK.map((evento) => (
                <label key={evento} className="flex items-center gap-2 text-[0.9rem] text-ink">
                  <input
                    type="checkbox"
                    className="size-4 accent-(--primary)"
                    checked={field.value.includes(evento)}
                    onChange={(e) =>
                      field.onChange(
                        e.target.checked
                          ? [...field.value, evento]
                          : field.value.filter((v) => v !== evento),
                      )
                    }
                  />
                  {ROTULOS_EVENTO_WEBHOOK[evento]}
                </label>
              ))}
            </div>
          )}
        />
        {errors.eventos && (
          <p role="alert" className="text-[0.8rem] font-medium text-err">
            {errors.eventos.message}
          </p>
        )}
      </fieldset>

      {(salvar.error ?? excluir.error) && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {(salvar.error ?? excluir.error)?.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        {(isDirty || !webhook) && (
          <>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                if (!webhook) return aoSair();
                setTrocarSegredo(false);
                form.reset();
              }}
            >
              Cancelar
            </Button>
          </>
        )}
        {salvar.isSuccess && !isDirty && webhook && (
          <p role="status" className="text-[0.88rem] font-medium text-ok">
            Salvo.
          </p>
        )}
        {webhook && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto text-err hover:text-err"
            onClick={() => setConfirmar(true)}
          >
            <Trash2 aria-hidden />
            Excluir
          </Button>
        )}
      </div>

      {webhook && (
        <Confirmacao
          aberto={confirmar}
          aoFechar={() => setConfirmar(false)}
          titulo="Excluir webhook?"
          rotuloConfirmar="Excluir"
          ocupado={excluir.isPending}
          aoConfirmar={() =>
            excluir.mutate(webhook.id, {
              onSettled: () => setConfirmar(false),
              onSuccess: aoSair,
            })
          }
        >
          <strong className="text-ink">{webhook.nome}</strong> para de receber os eventos, e o
          histórico de entregas dele é apagado.
        </Confirmacao>
      )}
    </form>
  );
}

function BotaoTeste({ webhookId }: { webhookId: number }) {
  const { teste } = useAcaoEntrega(webhookId);
  const entrega = teste.data?.entrega;
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {entrega && (
        <span role="status" className="text-[0.85rem] text-ink2">
          {entrega.situacao === 'entregue'
            ? `Teste entregue (${entrega.statusHttp}).`
            : `Teste não entregue: ${entrega.erro ?? 'sem resposta'}`}
        </span>
      )}
      {teste.error && (
        <span role="alert" className="text-[0.85rem] font-medium text-err">
          {teste.error.message}
        </span>
      )}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={teste.isPending}
        onClick={() => teste.mutate()}
      >
        <Send aria-hidden />
        {teste.isPending ? 'Enviando…' : 'Enviar teste'}
      </Button>
    </div>
  );
}

type Entrega = NonNullable<ReturnType<typeof useEntregas>['data']>['entregas'][number];

/** O que a etiqueta mostra: o código HTTP ou a situação. */
function resposta(e: Entrega) {
  if (e.statusHttp) return String(e.statusHttp);
  if (e.situacao === 'enviando') return 'Enviando';
  return e.tentativas ? 'Sem resposta' : 'Na fila';
}

function Historico({ webhookId }: { webhookId: number }) {
  const { data, isPending, error, maisUma } = useEntregas(webhookId);
  const { reenvio } = useAcaoEntrega(webhookId);
  return (
    <section
      aria-label="Histórico de entregas"
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4"
    >
      <h3 className="t-h3 text-title">Histórico de entregas</h3>
      {isPending && <p className="mt-2 text-[0.88rem] text-ink3">Carregando o histórico…</p>}
      {error && (
        <p role="alert" className="mt-2 text-[0.88rem] font-medium text-err">
          {error.message}
        </p>
      )}
      {data?.entregas.length === 0 && (
        <p className="mt-2 text-[0.88rem] text-ink3">
          Nenhuma entrega ainda. Use “Enviar teste” para conferir o endereço.
        </p>
      )}
      {!!data?.entregas.length && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-[0.88rem]">
            <thead className="sr-only">
              <tr>
                <th>Data</th>
                <th>Evento</th>
                <th>Resposta</th>
                <th>Tentativa</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {data.entregas.map((e) => (
                <tr key={e.id} className="border-t border-line">
                  <td className="py-2 pr-3 whitespace-nowrap text-ink2 tabular-nums">
                    {formatarDiaHora(e.criadoEm)}
                  </td>
                  <td className="py-2 pr-3">
                    <code className="text-[0.78rem]">{e.evento}</code>
                  </td>
                  <td className="py-2 pr-3" title={e.erro ?? e.resposta ?? undefined}>
                    <Etiqueta
                      tom={
                        e.situacao === 'entregue'
                          ? 'ok'
                          : e.statusHttp || e.tentativas
                            ? 'aviso'
                            : 'neutro'
                      }
                    >
                      {resposta(e)}
                    </Etiqueta>
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap text-ink3">
                    {e.tentativas ? `${e.tentativas}ª` : '—'}
                    {e.situacao === 'pendente' && e.tentativas > 0 && e.proximaTentativaEm
                      ? ` · de novo ${formatarHora(e.proximaTentativaEm)}`
                      : ''}
                    {e.situacao === 'falhou' ? ' · falhou' : ''}
                  </td>
                  <td className="w-9 py-1">
                    {e.situacao === 'falhou' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Reenviar"
                        title="Reenviar"
                        disabled={reenvio.isPending}
                        onClick={() => reenvio.mutate(e.id)}
                      >
                        <RotateCw aria-hidden />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {reenvio.error && (
        <p role="alert" className="mt-2 text-[0.85rem] font-medium text-err">
          {reenvio.error.message}
        </p>
      )}
      {data?.mais && (
        <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={maisUma}>
          Mostrar mais
        </Button>
      )}
      <p className="mt-2 text-[0.8rem] text-ink3">
        Sem resposta, tenta de novo em 1 min, 10 min, 1 h e 6 h.
      </p>
    </section>
  );
}

function OutrosEnderecos({
  lista,
  aoEscolher,
}: {
  lista: WebhookDaLista[];
  aoEscolher: (id: number | 'novo') => void;
}) {
  const salvar = useSalvarWebhook();
  return (
    <section
      aria-label="Outros endereços"
      className="rounded-l border-(length:--border_w) border-line bg-surface p-3"
    >
      <div className="t-label mb-2">Outros endereços</div>
      <ul className="flex flex-col gap-1">
        {lista.map((w) => (
          <li key={w.id} className="flex items-center gap-2 px-1.5 py-1">
            <button
              type="button"
              className="min-w-0 flex-1 text-left"
              onClick={() => aoEscolher(w.id)}
            >
              <b className="block truncate text-[0.9rem] text-ink">{w.nome}</b>
              <span className="text-[0.78rem] text-ink3">
                {w.eventos.length} {w.eventos.length === 1 ? 'evento' : 'eventos'} ·{' '}
                {w.ligado ? 'ligado' : 'desligado'}
              </span>
            </button>
            <Interruptor
              aria-label={`Ligar ${w.nome}`}
              checked={w.ligado}
              disabled={salvar.isPending}
              onCheckedChange={(ligado) =>
                salvar.mutate({ id: w.id, nome: w.nome, url: w.url, eventos: w.eventos, ligado })
              }
            />
          </li>
        ))}
      </ul>
      {salvar.error && (
        <p role="alert" className="mt-1 text-[0.82rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-1.5"
        onClick={() => aoEscolher('novo')}
      >
        <Plus aria-hidden />
        Novo webhook
      </Button>
    </section>
  );
}

const EXEMPLO = JSON.stringify(
  montarMensagem(
    'entrega.registrada',
    'evt_01J9ZQ…',
    Date.UTC(2026, 9, 10, 12, 5, 12),
    'Ana Souza',
    {
      transferencia: 'TR-000124',
      fornecedor: { cnpj: '44555666000181', razaoSocial: 'Têxtil Vale Azul Ltda' },
      nfds: [3191402, 3202880],
      valor: 24636.3,
    },
  ),
  null,
  2,
);

function ExemploMensagem() {
  return (
    <section
      aria-label="Exemplo da mensagem"
      className="rounded-l border-(length:--border_w) border-line bg-surface p-3"
    >
      <div className="t-label mb-2">Exemplo da mensagem</div>
      <pre className="overflow-x-auto rounded-m bg-surface2 p-2.5 text-[0.75rem] leading-snug text-ink">
        {EXEMPLO}
      </pre>
      <p className="mt-2 text-[0.78rem] text-ink3">
        Assinada com a chave secreta (HMAC-SHA256 do corpo) no cabeçalho{' '}
        <code>X-RMS-Assinatura: sha256=…</code>. No teste, os dados são{' '}
        <code>{JSON.stringify(DADOS_TESTE)}</code>.
      </p>
    </section>
  );
}
