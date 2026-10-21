import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { CONTRASTE_MINIMO, REGEX_COR_HEX, formatarContraste } from '@/shared/contraste';
import { classificarNfd } from '@/shared/nfe/padroes-classificacao';
import { STATUS_NOTA, type StatusNota } from '@/shared/notas';
import { moverItem } from '@/shared/ordem';
import {
  OPCOES_COR_STATUS,
  ROTULOS_TEMA,
  TEMAS,
  problemaDaCor,
  variaveisDoStatus,
  verificarCorStatus,
  type StatusConfig,
} from '@/shared/status-config';
import { Situacao, TOM_STATUS_NOTA } from '@/client/components/situacao';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { AlcaArrastar, useListaOrdenavel } from '@/client/components/ui/lista-ordenavel';
import { CHAVE_SESSAO } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type TipoFrete = Configuracao<'tiposFrete'>['tipos'][number];
type Classificacao = Configuracao<'classificacaoNotas'>;
type ItemStatus = StatusConfig['notas'][StatusNota];

type Ordenavel = ReturnType<typeof useListaOrdenavel>;

/**
 * Painel Admin › Listas editáveis (requisitos §17; rodada 3c, "Listas e campos"): motivos da
 * baixa para venda, tipos de frete da transferência (exige valor; cobrado ou grátis), nome e cor
 * de cada status (com o contraste nos três temas) e os textos que classificam a NFD (§3.1).
 */
export function PaginaListasEditaveis() {
  const queryClient = useQueryClient();
  const motivos = useConfiguracao('motivosVenda');
  const fretes = useConfiguracao('tiposFrete');
  const status = useConfiguracao('status');
  const classificacao = useConfiguracao('classificacaoNotas');
  const salvarMotivos = useSalvarConfiguracao('motivosVenda');
  const salvarFretes = useSalvarConfiguracao('tiposFrete');
  const salvarStatus = useSalvarConfiguracao('status');
  const salvarClassificacao = useSalvarConfiguracao('classificacaoNotas');
  const [rascunhoMotivos, setRascunhoMotivos] = useState<string[] | null>(null);
  const [rascunhoFretes, setRascunhoFretes] = useState<TipoFrete[] | null>(null);
  const [rascunhoStatus, setRascunhoStatus] = useState<StatusConfig['notas'] | null>(null);
  const [rascunhoClassificacao, setRascunhoClassificacao] = useState<Pick<
    Classificacao,
    'padroesFalta' | 'padroesAvaria'
  > | null>(null);
  const arrastarMotivos = useListaOrdenavel();
  const arrastarFretes = useListaOrdenavel();

  const erroLeitura = motivos.error ?? fretes.error ?? status.error ?? classificacao.error;
  if (erroLeitura) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {erroLeitura.message}
      </p>
    );
  }
  if (!motivos.data || !fretes.data || !status.data || !classificacao.data) {
    return <div className="h-80 animate-pulse rounded-l bg-surface" />;
  }

  const listaMotivos = rascunhoMotivos ?? motivos.data.motivos;
  const listaFretes = rascunhoFretes ?? fretes.data.tipos;
  const itensStatus = rascunhoStatus ?? status.data.notas;
  const padroes = rascunhoClassificacao ?? classificacao.data;
  const validoMotivos = configuracoesSchema.motivosVenda.safeParse({ motivos: listaMotivos });
  const validoFretes = configuracoesSchema.tiposFrete.safeParse({ tipos: listaFretes });
  const validoStatus = configuracoesSchema.status.safeParse({ notas: itensStatus });
  const validoClassificacao = configuracoesSchema.classificacaoNotas.safeParse({
    ...classificacao.data,
    padroesFalta: padroes.padroesFalta,
    padroesAvaria: padroes.padroesAvaria,
  });
  const problema =
    validoMotivos.error?.issues[0]?.message ??
    validoFretes.error?.issues[0]?.message ??
    validoStatus.error?.issues[0]?.message ??
    validoClassificacao.error?.issues[0]?.message ??
    null;
  const mudou =
    rascunhoMotivos !== null ||
    rascunhoFretes !== null ||
    rascunhoStatus !== null ||
    rascunhoClassificacao !== null;
  const salvando =
    salvarMotivos.isPending ||
    salvarFretes.isPending ||
    salvarStatus.isPending ||
    salvarClassificacao.isPending;
  const erroSalvar =
    salvarMotivos.error ?? salvarFretes.error ?? salvarStatus.error ?? salvarClassificacao.error;

  function desfazer() {
    setRascunhoMotivos(null);
    setRascunhoFretes(null);
    setRascunhoStatus(null);
    setRascunhoClassificacao(null);
  }

  async function gravar() {
    if (
      !validoMotivos.success ||
      !validoFretes.success ||
      !validoStatus.success ||
      !validoClassificacao.success
    ) {
      return;
    }
    if (rascunhoMotivos) await salvarMotivos.mutateAsync(validoMotivos.data);
    if (rascunhoFretes) await salvarFretes.mutateAsync(validoFretes.data);
    if (rascunhoClassificacao) await salvarClassificacao.mutateAsync(validoClassificacao.data);
    if (rascunhoStatus) {
      await salvarStatus.mutateAsync(validoStatus.data);
      // Os nomes e as cores chegam às telas com a sessão.
      await queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO });
    }
    desfazer();
  }

  function mudarFrete(i: number, mudanca: Partial<TipoFrete>) {
    setRascunhoFretes(listaFretes.map((t, k) => (k === i ? { ...t, ...mudanca } : t)));
  }

  function mudarStatus(s: StatusNota, mudanca: Partial<ItemStatus>) {
    setRascunhoStatus({ ...itensStatus, [s]: { ...itensStatus[s], ...mudanca } });
  }

  function mudarPadroes(tipo: 'padroesFalta' | 'padroesAvaria', lista: string[]) {
    setRascunhoClassificacao({ ...padroes, [tipo]: lista });
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Listas editáveis</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Listas usadas nas telas de venda e de transferência, nomes e cores dos status e textos
            que classificam a NFD.
          </p>
        </div>
        <div className="flex gap-2">
          {mudou && (
            <Button variant="ghost" onClick={desfazer}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!mudou || problema !== null || salvando}
            onClick={() => void gravar().catch(() => null)}
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
      {(problema || erroSalvar) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {problema ?? erroSalvar?.message}
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        <Cartao
          titulo="Motivos de venda"
          dica="Aparecem na baixa para venda. Vendas já registradas guardam o motivo como estava."
          aoAdicionar={() => setRascunhoMotivos([...listaMotivos, ''])}
          rotuloAdicionar="Adicionar motivo"
        >
          {listaMotivos.map((motivo, i) => (
            <Linha
              key={i}
              rotulo={`Motivo ${i + 1}`}
              total={listaMotivos.length}
              indice={i}
              arrastar={arrastarMotivos}
              aoMover={(de, para) => setRascunhoMotivos(moverItem(listaMotivos, de, para))}
              aoRemover={() => setRascunhoMotivos(listaMotivos.filter((_, k) => k !== i))}
            >
              <Entrada
                aria-label={`Motivo ${i + 1}`}
                value={motivo}
                maxLength={80}
                onChange={(e) =>
                  setRascunhoMotivos(listaMotivos.map((m, k) => (k === i ? e.target.value : m)))
                }
              />
            </Linha>
          ))}
        </Cartao>

        <Cartao
          titulo="Tipos de frete"
          dica="Escolhidos na transferência. “Exige valor” pede o frete calculado; “Cobrado” conta no relatório por tipo de frete."
          aoAdicionar={() =>
            setRascunhoFretes([...listaFretes, { nome: '', exigeValor: false, cobrado: true }])
          }
          rotuloAdicionar="Adicionar tipo"
        >
          {listaFretes.map((tipo, i) => (
            <Linha
              key={i}
              rotulo={`Tipo de frete ${i + 1}`}
              total={listaFretes.length}
              indice={i}
              arrastar={arrastarFretes}
              aoMover={(de, para) => setRascunhoFretes(moverItem(listaFretes, de, para))}
              aoRemover={() => setRascunhoFretes(listaFretes.filter((_, k) => k !== i))}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Entrada
                  aria-label={`Tipo de frete ${i + 1}`}
                  className="min-w-40 flex-1"
                  value={tipo.nome}
                  maxLength={40}
                  onChange={(e) => mudarFrete(i, { nome: e.target.value })}
                />
                <label className="flex items-center gap-2 text-[0.84rem] text-ink2">
                  <Interruptor
                    checked={tipo.exigeValor}
                    onCheckedChange={(v) => mudarFrete(i, { exigeValor: v })}
                  />
                  Exige valor
                </label>
                <label className="flex items-center gap-2 text-[0.84rem] text-ink2">
                  <Interruptor
                    checked={tipo.cobrado}
                    onCheckedChange={(v) => mudarFrete(i, { cobrado: v })}
                  />
                  {tipo.cobrado ? 'Cobrado' : 'Grátis'}
                </label>
              </div>
            </Linha>
          ))}
        </Cartao>

        <Cartao
          titulo="Status (nome e cor)"
          dica="O nome e a cor mudam em todas as telas, e-mails e documentos; o significado do status não muda. Cor só é aceita com contraste de pelo menos 4,5:1 nos três temas."
        >
          {STATUS_NOTA.map((s) => (
            <LinhaStatus
              key={s}
              status={s}
              item={itensStatus[s]}
              aoMudar={(mudanca) => mudarStatus(s, mudanca)}
            />
          ))}
        </Cartao>

        <Cartao
          titulo="Textos de classificação"
          dica="Procurados nas informações complementares da NFD, sem diferenciar maiúsculas e acentos. Se nenhum texto casar (ou casarem os dois tipos), o usuário escolhe o tipo no lançamento."
        >
          <ListaPadroes
            tipo="Falta"
            lista={padroes.padroesFalta}
            aoMudar={(lista) => mudarPadroes('padroesFalta', lista)}
          />
          <ListaPadroes
            tipo="Avaria"
            lista={padroes.padroesAvaria}
            aoMudar={(lista) => mudarPadroes('padroesAvaria', lista)}
          />
          <TestarTexto padroes={padroes} />
        </Cartao>
      </div>
    </section>
  );
}

/** Cor da lista de opções: "padrao", uma das opções seguras ou "outra" (digitada). */
function opcaoDaCor(cor: string | null): string {
  if (cor === null) return 'padrao';
  return OPCOES_COR_STATUS.some((o) => o.cor === cor.toLowerCase()) ? cor.toLowerCase() : 'outra';
}

function LinhaStatus({
  status,
  item,
  aoMudar,
}: {
  status: StatusNota;
  item: ItemStatus;
  aoMudar: (mudanca: Partial<ItemStatus>) => void;
}) {
  const nome = item.nome.trim() || '—';
  const corValida = item.cor === null || REGEX_COR_HEX.test(item.cor);
  const verificacao = verificarCorStatus(status, corValida ? item.cor : null);
  const problema = corValida ? problemaDaCor(verificacao) : 'Cor inválida. Use o formato #RRGGBB.';
  // "Outra cor" fica escolhida mesmo se a cor digitada for igual a uma das opções.
  const [outra, setOutra] = useState(false);
  const opcao = outra ? 'outra' : opcaoDaCor(item.cor);
  const idErro = `status-${status}-erro`;
  return (
    <li className="border-b border-line2 py-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <Entrada
          aria-label={`Nome do status ${nome}`}
          className="min-w-36 flex-1"
          value={item.nome}
          maxLength={30}
          onChange={(e) => aoMudar({ nome: e.target.value })}
        />
        <Selecao
          aria-label={`Cor do status ${nome}`}
          className="w-auto min-w-36 flex-none"
          value={opcao}
          onChange={(e) => {
            const valor = e.target.value;
            setOutra(valor === 'outra');
            if (valor === 'padrao') aoMudar({ cor: null });
            else if (valor === 'outra') aoMudar({ cor: verificacao.cores.claro.texto });
            else aoMudar({ cor: valor });
          }}
        >
          <option value="padrao">Cor padrão</option>
          {OPCOES_COR_STATUS.map((o) => (
            <option key={o.cor} value={o.cor}>
              {o.nome}
            </option>
          ))}
          <option value="outra">Outra cor…</option>
        </Selecao>
        {opcao === 'outra' && (
          <>
            <input
              type="color"
              aria-label={`Escolher a cor do status ${nome}`}
              className="h-ctl w-11 shrink-0 cursor-pointer rounded-m border-(length:--border_w) border-line bg-surface p-1"
              value={corValida && item.cor ? item.cor : verificacao.cores.claro.texto}
              onChange={(e) => aoMudar({ cor: e.target.value })}
            />
            <Entrada
              aria-label={`Código da cor do status ${nome}`}
              aria-invalid={problema ? true : undefined}
              aria-describedby={problema ? idErro : undefined}
              className="w-28 flex-none font-mono"
              value={item.cor ?? ''}
              maxLength={7}
              onChange={(e) => aoMudar({ cor: e.target.value.trim() })}
            />
          </>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {TEMAS.map((tema) => (
          <div
            key={tema}
            data-tema={tema}
            title={`Tema ${ROTULOS_TEMA[tema]}: contraste ${formatarContraste(verificacao.contrastes[tema])}`}
            className="rounded-m border-(length:--border_w) border-line bg-surface px-2 py-1.5"
            style={variaveisDoStatus(status, verificacao.cores[tema]) as CSSProperties}
          >
            <Situacao tom={TOM_STATUS_NOTA[status]}>{nome}</Situacao>
          </div>
        ))}
        <span
          className={cn(
            'text-[0.8rem]',
            verificacao.minimo < CONTRASTE_MINIMO ? 'font-semibold text-err' : 'text-ink3',
          )}
          title={TEMAS.map(
            (t) => `${ROTULOS_TEMA[t]}: ${formatarContraste(verificacao.contrastes[t])}`,
          ).join(' · ')}
        >
          contraste {formatarContraste(verificacao.minimo)}
        </span>
      </div>
      {problema && (
        <p id={idErro} className="mt-1.5 text-[0.8rem] font-medium text-err">
          {problema}
        </p>
      )}
    </li>
  );
}

function ListaPadroes({
  tipo,
  lista,
  aoMudar,
}: {
  tipo: string;
  lista: string[];
  aoMudar: (lista: string[]) => void;
}) {
  const arrastar = useListaOrdenavel();
  return (
    <li className="border-b border-line2 py-2.5 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-[0.84rem] font-semibold text-ink2">{tipo}</h4>
        <Button variant="ghost" size="sm" onClick={() => aoMudar([...lista, ''])}>
          <Plus aria-hidden />
          Adicionar texto de {tipo.toLowerCase()}
        </Button>
      </div>
      <ul>
        {lista.map((padrao, i) => (
          <Linha
            key={i}
            rotulo={`Texto de ${tipo.toLowerCase()} ${i + 1}`}
            total={lista.length}
            indice={i}
            arrastar={arrastar}
            aoMover={(de, para) => aoMudar(moverItem(lista, de, para))}
            aoRemover={() => aoMudar(lista.filter((_, k) => k !== i))}
          >
            <Entrada
              aria-label={`Texto de ${tipo.toLowerCase()} ${i + 1}`}
              value={padrao}
              maxLength={80}
              onChange={(e) => aoMudar(lista.map((p, k) => (k === i ? e.target.value : p)))}
            />
          </Linha>
        ))}
      </ul>
    </li>
  );
}

/** Confere na hora como um texto de informações complementares seria classificado. */
function TestarTexto({
  padroes,
}: {
  padroes: Pick<Classificacao, 'padroesFalta' | 'padroesAvaria'>;
}) {
  const [texto, setTexto] = useState('');
  const limpos = {
    padroesFalta: padroes.padroesFalta.map((p) => p.trim()).filter((p) => p.length >= 3),
    padroesAvaria: padroes.padroesAvaria.map((p) => p.trim()).filter((p) => p.length >= 3),
  };
  const tipo = texto.trim() ? classificarNfd(texto, limpos) : undefined;
  return (
    <li className="pt-3">
      <label htmlFor="testar-classificacao" className="text-[0.84rem] font-semibold text-ink2">
        Testar um texto
      </label>
      <Entrada
        id="testar-classificacao"
        className="mt-1.5"
        placeholder="Cole as informações complementares de uma NFD"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
      {tipo !== undefined && (
        <p role="status" className="mt-1.5 text-[0.84rem] text-ink2">
          {tipo
            ? `Seria lançada como ${ROTULOS_TIPO_NOTA[tipo]}.`
            : 'Nenhum tipo: o usuário escolheria no lançamento.'}
        </p>
      )}
    </li>
  );
}

function Cartao({
  titulo,
  dica,
  aoAdicionar,
  rotuloAdicionar,
  children,
}: {
  titulo: string;
  dica: string;
  aoAdicionar?: () => void;
  rotuloAdicionar?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="t-h3 text-title">{titulo}</h3>
        {aoAdicionar && (
          <Button variant="ghost" size="sm" onClick={aoAdicionar}>
            <Plus aria-hidden />
            {rotuloAdicionar}
          </Button>
        )}
      </div>
      <p className="mt-1 text-[0.8rem] text-ink3">{dica}</p>
      <ul className="mt-2">{children}</ul>
    </section>
  );
}

function Linha({
  rotulo,
  indice,
  total,
  arrastar,
  aoMover,
  aoRemover,
  children,
}: {
  rotulo: string;
  indice: number;
  total: number;
  arrastar: Ordenavel;
  aoMover: (de: number, para: number) => void;
  aoRemover: () => void;
  children: ReactNode;
}) {
  const classeIcone =
    'grid size-ctl-s shrink-0 place-items-center rounded-m text-ink3 hover:bg-surface2 hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent';
  return (
    <li
      {...arrastar.item(
        indice,
        aoMover,
        'flex items-center gap-2 border-b border-line2 py-2.5 last:border-b-0',
      )}
    >
      <AlcaArrastar rotulo={rotulo.toLowerCase()} />
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label={`Subir ${rotulo.toLowerCase()}`}
        className={classeIcone}
        disabled={indice === 0}
        onClick={() => aoMover(indice, indice - 1)}
      >
        <ArrowUp aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Descer ${rotulo.toLowerCase()}`}
        className={classeIcone}
        disabled={indice === total - 1}
        onClick={() => aoMover(indice, indice + 1)}
      >
        <ArrowDown aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Remover ${rotulo.toLowerCase()}`}
        className={classeIcone}
        disabled={total === 1}
        onClick={aoRemover}
      >
        <Trash2 aria-hidden className="size-4" />
      </button>
    </li>
  );
}
