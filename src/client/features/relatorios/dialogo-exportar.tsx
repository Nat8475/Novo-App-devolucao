import { Download, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useEffectEvent, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CAMPOS_EXPORTACAO,
  CAMPOS_PADRAO_EXPORTACAO,
  FORMATOS_EXPORTACAO,
  GRUPOS_CAMPOS_EXPORTACAO,
  ROTULOS_FORMATO_EXPORTACAO,
  selecaoExportacaoSchema,
  textoExportado,
  type FormatoExportacao,
  type LinhaExportacao,
} from '@/shared/exportacao';
import type { AlcanceVisao } from '@/shared/visoes';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import {
  useDadosExportacao,
  useExcluirSelecao,
  useExportar,
  useSalvarSelecao,
  type TabelaPdf,
} from './usar-relatorios';
import './exportacao.css';

/** Formato padrão do usuário (preferência `exportacaoFormato`; sem ela, CSV). */
function formatoPadrao(preferencias: unknown): FormatoExportacao {
  const f = (preferencias as { exportacaoFormato?: unknown } | undefined)?.exportacaoFormato;
  return (FORMATOS_EXPORTACAO as readonly unknown[]).includes(f) ? (f as FormatoExportacao) : 'csv';
}

/**
 * Botão "Exportar" da lista de notas (rodada 4, tela 6). Só para quem tem "Exportar dados".
 * `filtros` são os da URL da lista (as mesmas notas que ela mostra).
 */
export function BotaoExportar({
  filtros,
  total,
  visao,
  className,
}: {
  filtros: Record<string, string>;
  total: number | undefined;
  visao: string | null;
  className?: string;
}) {
  const { data: usuario } = useSessao();
  const [aberto, setAberto] = useState(false);
  if (!usuario?.permissoes.includes('exportar')) return null;
  return (
    <>
      <Button variant="secondary" className={className} onClick={() => setAberto(true)}>
        <Download aria-hidden />
        Exportar
      </Button>
      {aberto && (
        <DialogoExportar
          filtros={filtros}
          total={total}
          visao={visao}
          formatoInicial={formatoPadrao(usuario.preferencias)}
          aoFechar={() => setAberto(false)}
        />
      )}
    </>
  );
}

function DialogoExportar({
  filtros,
  total,
  visao,
  formatoInicial,
  aoFechar,
}: {
  filtros: Record<string, string>;
  total: number | undefined;
  visao: string | null;
  formatoInicial: FormatoExportacao;
  aoFechar: () => void;
}) {
  const dados = useDadosExportacao(true).data;
  const exportar = useExportar();
  const salvar = useSalvarSelecao();
  const excluir = useExcluirSelecao();
  const [formato, setFormato] = useState(formatoInicial);
  const [linhaPor, setLinhaPor] = useState<LinhaExportacao>('nota');
  const [campos, setCampos] = useState<string[]>(CAMPOS_PADRAO_EXPORTACAO);
  const [selecaoId, setSelecaoId] = useState('');
  const [salvando, setSalvando] = useState<{
    nome: string;
    alcance: AlcanceVisao;
    cargoId: number | null;
  } | null>(null);
  const [impressao, setImpressao] = useState<TabelaPdf | null>(null);

  const ehItem = (c: string) =>
    c in CAMPOS_EXPORTACAO && CAMPOS_EXPORTACAO[c as keyof typeof CAMPOS_EXPORTACAO].item;
  const validos = linhaPor === 'item' ? campos : campos.filter((c) => !ehItem(c));
  const grupos = [
    ...GRUPOS_CAMPOS_EXPORTACAO.map((g) => ({
      titulo: g.titulo,
      campos: Object.entries(g.campos).map(([chave, c]) => ({
        chave,
        rotulo: c.rotulo,
        bloqueado: 'item' in c && c.item && linhaPor === 'nota',
      })),
    })),
    ...(dados?.personalizados.length
      ? [
          {
            titulo: 'Campos personalizados',
            campos: dados.personalizados.map((p) => ({
              chave: `campo:${p.id}`,
              rotulo: p.nome,
              bloqueado: false,
            })),
          },
        ]
      : []),
  ];

  const alternar = (chave: string, marcar: boolean) =>
    setCampos((atual) => (marcar ? [...atual, chave] : atual.filter((c) => c !== chave)));

  function aplicarSelecao(id: string) {
    setSelecaoId(id);
    const s = dados?.selecoes.find((x) => String(x.id) === id);
    if (!s) return;
    setCampos(s.campos);
    setLinhaPor(s.linhaPor);
    if (s.formato) setFormato(s.formato);
  }

  function enviar() {
    exportar.mutate(
      { filtros, campos: validos, linhaPor, formato },
      {
        onSuccess: (tabela) => {
          if (tabela) setImpressao(tabela);
          else aoFechar();
        },
      },
    );
  }

  const selecaoNova = salvando && { ...salvando, campos: validos, linhaPor, formato: null };
  const validacaoSelecao = selecaoNova ? selecaoExportacaoSchema.safeParse(selecaoNova) : null;
  const selecaoAtual = dados?.selecoes.find((x) => String(x.id) === selecaoId);

  return (
    <Dialog.Root open onOpenChange={(a) => !a && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-32px)] w-[min(760px,calc(100vw-32px))] -translate-1/2 overflow-y-auto rounded-l bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="t-h2 text-title">
                Exportar {total != null ? `${total.toLocaleString('pt-BR')} notas` : 'notas'}
              </Dialog.Title>
              <p className="mt-1 text-[0.86rem] text-ink3">
                {visao ? `Visão “${visao}” com os filtros atuais` : 'Lista com os filtros atuais'}
              </p>
            </div>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Campo id="exp-selecao" rotulo="Seleção salva">
              <Selecao
                id="exp-selecao"
                value={selecaoId}
                onChange={(e) => aplicarSelecao(e.target.value)}
              >
                <option value="">Nenhuma</option>
                {dados?.selecoes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <fieldset className="border-0 p-0">
              <legend className="mb-1.5 text-[0.84rem] font-semibold text-ink2">Formato</legend>
              <Segmentos
                opcoes={FORMATOS_EXPORTACAO.map((f) => [f, ROTULOS_FORMATO_EXPORTACAO[f]])}
                valor={formato}
                aoMudar={setFormato}
              />
            </fieldset>
            <fieldset className="border-0 p-0">
              <legend className="mb-1.5 text-[0.84rem] font-semibold text-ink2">
                Uma linha por
              </legend>
              <Segmentos
                opcoes={[
                  ['nota', 'Nota'],
                  ['item', 'Item da nota'],
                ]}
                valor={linhaPor}
                aoMudar={setLinhaPor}
              />
            </fieldset>
          </div>
          {selecaoAtual?.minha && (
            <button
              type="button"
              className="mt-1 text-[0.82rem] text-ink3 underline"
              onClick={() => excluir.mutate(selecaoAtual.id, { onSuccess: () => setSelecaoId('') })}
            >
              Excluir a seleção “{selecaoAtual.nome}”
            </button>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {grupos.map((g) => {
              const disponiveis = g.campos.filter((c) => !c.bloqueado);
              const todos =
                disponiveis.length > 0 && disponiveis.every((c) => campos.includes(c.chave));
              return (
                <fieldset key={g.titulo} className="border-0 p-0">
                  <legend className="mb-1.5 flex w-full items-center justify-between gap-2 text-[0.86rem] font-bold text-ink">
                    {g.titulo}
                    <button
                      type="button"
                      className="text-[0.78rem] font-semibold text-ink3 underline"
                      onClick={() =>
                        setCampos((atual) =>
                          todos
                            ? atual.filter((c) => !g.campos.some((x) => x.chave === c))
                            : [
                                ...atual,
                                ...disponiveis
                                  .map((c) => c.chave)
                                  .filter((c) => !atual.includes(c)),
                              ],
                        )
                      }
                    >
                      {todos ? 'nenhum' : 'todos'}
                    </button>
                  </legend>
                  {g.campos.map((c) => (
                    <label
                      key={c.chave}
                      className={cn(
                        'flex items-center gap-2 py-0.5 text-[0.88rem]',
                        c.bloqueado ? 'text-ink3' : 'text-ink',
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        disabled={c.bloqueado}
                        checked={!c.bloqueado && campos.includes(c.chave)}
                        onChange={(e) => alternar(c.chave, e.target.checked)}
                      />
                      {c.rotulo}
                    </label>
                  ))}
                  {g.titulo === 'Itens' && linhaPor === 'nota' && (
                    <p className="text-[0.78rem] text-ink3">Com “Uma linha por item da nota”.</p>
                  )}
                </fieldset>
              );
            })}
          </div>

          {salvando && (
            <div className="mt-4 grid gap-3 rounded-m bg-surface2 p-3 sm:grid-cols-3">
              <Campo id="exp-nome" rotulo="Nome da seleção">
                <Entrada
                  id="exp-nome"
                  autoFocus
                  maxLength={60}
                  value={salvando.nome}
                  onChange={(e) => setSalvando({ ...salvando, nome: e.target.value })}
                />
              </Campo>
              <Campo
                id="exp-alcance"
                rotulo="Quem vê"
                dica={dados?.podePublicar ? undefined : 'Publicar depende de "Publicar visões".'}
              >
                <Selecao
                  id="exp-alcance"
                  value={salvando.alcance}
                  onChange={(e) =>
                    setSalvando({ ...salvando, alcance: e.target.value as AlcanceVisao })
                  }
                >
                  <option value="eu">Só eu</option>
                  {dados?.podePublicar && <option value="cargo">Um cargo</option>}
                  {dados?.podePublicar && <option value="todos">Todos</option>}
                </Selecao>
              </Campo>
              {salvando.alcance === 'cargo' && (
                <Campo id="exp-cargo" rotulo="Cargo">
                  <Selecao
                    id="exp-cargo"
                    value={salvando.cargoId ?? ''}
                    onChange={(e) =>
                      setSalvando({ ...salvando, cargoId: Number(e.target.value) || null })
                    }
                  >
                    <option value="">Escolha o cargo</option>
                    {dados?.cargos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
              )}
              <div className="flex items-end gap-2 sm:col-span-3">
                <Button
                  size="sm"
                  disabled={!validacaoSelecao?.success || salvar.isPending}
                  onClick={() =>
                    selecaoNova &&
                    salvar.mutate(selecaoNova, {
                      onSuccess: ({ id }) => {
                        setSalvando(null);
                        setSelecaoId(String(id));
                      },
                    })
                  }
                >
                  {salvar.isPending ? 'Salvando…' : 'Salvar seleção'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSalvando(null)}>
                  Cancelar
                </Button>
                {validacaoSelecao && !validacaoSelecao.success && salvando.nome && (
                  <span className="text-[0.82rem] text-err">
                    {validacaoSelecao.error.issues[0]?.message}
                  </span>
                )}
              </div>
            </div>
          )}

          {(exportar.error ?? salvar.error) && (
            <Aviso tom="alerta" className="mt-4">
              {(exportar.error ?? salvar.error)?.message}
            </Aviso>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t-(length:--border_w) border-line pt-4">
            <p className="text-[0.84rem] text-ink3">
              {validos.length} campos · o formato padrão de cada usuário fica nas preferências
            </p>
            {!salvando && (
              <button
                type="button"
                className="text-[0.84rem] font-semibold text-primary underline [[data-tema=escuro]_&]:text-ink"
                onClick={() => setSalvando({ nome: '', alcance: 'eu', cargoId: null })}
              >
                Salvar como nova seleção
              </button>
            )}
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" onClick={aoFechar}>
                Cancelar
              </Button>
              <Button disabled={!validos.length || exportar.isPending} onClick={enviar}>
                {exportar.isPending ? 'Exportando…' : 'Exportar'}
              </Button>
            </div>
          </div>
          {impressao && <Impressao tabela={impressao} aoTerminar={aoFechar} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Segmentos<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: [T, string][];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <div className="flex rounded-m border-(length:--border_w) border-line p-0.5">
      {opcoes.map(([v, rotulo]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === valor}
          onClick={() => aoMudar(v)}
          className={cn(
            'h-ctl-s flex-1 rounded-[6px] px-2 text-[0.84rem] font-semibold',
            v === valor ? 'bg-primary text-onprimary' : 'text-ink2 hover:bg-surface2',
          )}
        >
          {rotulo}
        </button>
      ))}
    </div>
  );
}

/** PDF da exportação: a tabela vai para a impressão do navegador ("Salvar como PDF"). */
function Impressao({ tabela, aoTerminar }: { tabela: TabelaPdf; aoTerminar: () => void }) {
  const fechar = useEffectEvent(aoTerminar);
  useEffect(() => {
    const terminar = () => {
      document.body.classList.remove('imprimindo-exportacao');
      fechar();
    };
    document.body.classList.add('imprimindo-exportacao');
    window.addEventListener('afterprint', terminar, { once: true });
    const id = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(id);
      window.removeEventListener('afterprint', terminar);
      document.body.classList.remove('imprimindo-exportacao');
    };
  }, []);
  return createPortal(
    <div className="impressao-exportacao text-ink">
      <h1 className="t-h2 mb-2">{tabela.nome.replace(/\.pdf$/, '')}</h1>
      <table className="w-full text-[8pt]">
        <thead>
          <tr>
            {tabela.colunas.map((c) => (
              <th key={c.rotulo} className="border-b border-line px-1 py-0.5 text-left">
                {c.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tabela.linhas.map((l, i) => (
            <tr key={i}>
              {l.map((v, j) => (
                <td key={j} className="border-b border-line2 px-1 py-0.5">
                  {textoExportado(v, tabela.colunas[j].formato)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}
