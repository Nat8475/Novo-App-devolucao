import { Barcode, Download, Pencil, Plus, ScanLine, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  alteracaoProdutoSchema,
  filtrarProdutos,
  novoProdutoSchema,
  type FiltrosCatalogo,
} from '@/shared/produtos';
import { AvisoSomenteLeitura } from '@/client/components/aviso-somente-leitura';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio, SemResultado } from '@/client/components/estado-vazio';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import {
  useAlterarProduto,
  useCriarProduto,
  useExcluirProduto,
  useProdutos,
  type ProdutoDaLista,
} from './usar-produtos';

const classeTh = 't-label px-(--cell-x) py-3 text-left font-semibold whitespace-nowrap';
const dataCurta = (ms: number) =>
  new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** Catálogo de produtos (requisitos §6.6; rodada 4, apoio 1). */
export function PaginaCatalogo() {
  const { data: usuario } = useSessao();
  const podeEditar = Boolean(usuario?.permissoes.includes('catalogoProdutos'));
  const podeExportar = Boolean(usuario?.permissoes.includes('exportar'));
  const { data, isPending, error } = useProdutos();
  const [busca, setBusca] = useState('');
  const [fornecedorId, setFornecedorId] = useState('');
  const [gtin, setGtin] = useState<FiltrosCatalogo['gtin']>('');
  const [categoria, setCategoria] = useState('');
  const [editando, setEditando] = useState<ProdutoDaLista | 'novo' | null>(null);

  const todos = useMemo(() => data?.produtos ?? [], [data]);
  const nomeFornecedor = useMemo(
    () => new Map(data?.fornecedores.map((f) => [f.id, f.razaoSocial])),
    [data],
  );
  const semGtin = todos.filter((p) => !p.gtins.length).length;
  const qtdFornecedores = new Set(todos.map((p) => p.fornecedorId)).size;
  const filtrando = Boolean(busca.trim() || fornecedorId || gtin || categoria);
  const categorias = useMemo(
    () =>
      [...new Set(todos.map((p) => p.categoria).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      ),
    [todos],
  );

  const filtros: FiltrosCatalogo = {
    busca: busca.trim(),
    fornecedorId: fornecedorId ? Number(fornecedorId) : null,
    gtin,
    categoria,
  };
  const visiveis = filtrarProdutos(todos, filtros);
  // O arquivo sai com os mesmos filtros da tela.
  const enderecoExportar = `/api/produtos/exportar?${new URLSearchParams(
    Object.entries(filtros).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])),
  )}`;

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Catálogo de produtos</h1>
          {data && (
            <p className="mt-1.5 text-[0.92rem] text-ink2">
              <strong className="text-ink">
                {todos.length} {todos.length === 1 ? 'produto' : 'produtos'}
              </strong>{' '}
              de {qtdFornecedores} {qtdFornecedores === 1 ? 'fornecedor' : 'fornecedores'} ·{' '}
              {semGtin} ainda sem GTIN
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {podeExportar && (
            <Button variant="secondary" asChild>
              <a href={enderecoExportar} download>
                <Download aria-hidden /> Exportar
              </a>
            </Button>
          )}
          {podeEditar && (
            <Button onClick={() => setEditando('novo')}>
              <Plus aria-hidden /> Novo produto
            </Button>
          )}
        </div>
      </div>

      {usuario && !podeEditar && <AvisoSomenteLeitura oQue="o catálogo" className="mt-4" />}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Buscar por código Havan, descrição ou GTIN</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink3"
          />
          <Entrada
            type="search"
            placeholder="Código Havan, descrição ou GTIN"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </label>
        <Selecao
          aria-label="Filtrar por fornecedor"
          value={fornecedorId}
          onChange={(e) => setFornecedorId(e.target.value)}
          className="w-auto"
        >
          <option value="">Todos os fornecedores</option>
          {data?.fornecedores.map((f) => (
            <option key={f.id} value={f.id}>
              {f.razaoSocial}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Filtrar por GTIN"
          value={gtin}
          onChange={(e) => setGtin(e.target.value as typeof gtin)}
          className="w-auto"
        >
          <option value="">Com e sem GTIN</option>
          <option value="sem">Sem GTIN</option>
          <option value="com">Com GTIN</option>
        </Selecao>
        {categorias.length > 0 && (
          <Selecao
            aria-label="Filtrar por categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className="w-auto"
          >
            <option value="">Todas as categorias</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Selecao>
        )}
      </div>

      <Aviso className="mt-4">
        As NFDs vêm sem código de barras. O GTIN da caixa é{' '}
        <strong>aprendido na conferência</strong> (código desconhecido → item da nota) e pode ser
        corrigido aqui.
      </Aviso>

      <div className="mt-4 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        <table data-tabela className="w-full min-w-230 border-collapse">
          <thead>
            <tr className="border-b-(length:--border_w) border-line">
              <th scope="col" className={classeTh}>
                Código Havan
              </th>
              <th scope="col" className={classeTh}>
                Descrição
              </th>
              <th scope="col" className={classeTh}>
                GTIN da caixa
              </th>
              <th scope="col" className={`${classeTh} text-right`}>
                Pç/cx
              </th>
              <th scope="col" className={classeTh}>
                Último vínculo
              </th>
              <th scope="col" className={`${classeTh} text-right`}>
                NFDs
              </th>
              <th scope="col" className="w-12">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map((p) => (
              <tr key={p.id} className="h-row border-b border-line2 last:border-0">
                <td className="px-(--cell-x) text-[0.9rem] font-semibold text-ink">{p.codigo}</td>
                <td className="px-(--cell-x) text-[0.9rem] text-ink">
                  {p.descricao || '—'}
                  {(!fornecedorId || p.categoria) && (
                    <span className="block text-[0.78rem] text-ink3">
                      {[!fornecedorId && nomeFornecedor.get(p.fornecedorId), p.categoria]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </td>
                <td className="px-(--cell-x) py-2">
                  {p.gtins.length ? (
                    <span className="flex flex-wrap gap-1.5">
                      {p.gtins.map((g) => (
                        <span
                          key={g}
                          className="inline-flex items-center gap-1.5 rounded-s border border-line bg-surface2 px-2 py-0.5 text-[0.8rem] text-ink tabular-nums"
                        >
                          <Barcode aria-hidden className="size-3.5 text-ink3" />
                          {g}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="rounded-s bg-warn-bg px-2 py-0.5 text-[0.75rem] font-semibold text-warn">
                      sem GTIN · liga na próxima conferência
                    </span>
                  )}
                </td>
                <td className="num px-(--cell-x) text-[0.9rem] text-ink">
                  {p.pecasPorEmbalagem ?? '—'}
                </td>
                <td className="px-(--cell-x) text-[0.84rem] text-ink2">
                  {p.ultimoVinculo ? (
                    <span className="inline-flex items-center gap-1.5">
                      <ScanLine aria-hidden className="size-3.5" />
                      {p.ultimoVinculo.por ?? '—'} · {dataCurta(p.ultimoVinculo.em)}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="num px-(--cell-x) text-[0.9rem] text-ink">{p.nfds}</td>
                <td className="px-2">
                  {podeEditar && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ${p.codigo}`}
                      onClick={() => setEditando(p)}
                    >
                      <Pencil />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {data && visiveis.length === 0 && (
              <tr>
                <td colSpan={7}>
                  {todos.length === 0 ? (
                    <EstadoVazio titulo="Nenhum produto ainda">
                      Os produtos entram aqui quando um GTIN é ligado a um item na conferência.
                    </EstadoVazio>
                  ) : (
                    filtrando && (
                      <SemResultado
                        titulo="Nenhum produto com estes filtros"
                        aoLimpar={() => {
                          setBusca('');
                          setFornecedorId('');
                          setGtin('');
                          setCategoria('');
                        }}
                      >
                        A busca e os filtros escondem os {todos.length} produtos.
                      </SemResultado>
                    )
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {isPending && <CarregandoTabela rotulo="Carregando o catálogo…" colunas={6} />}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      )}

      {editando && data && (
        <PainelProduto
          produto={editando === 'novo' ? null : editando}
          fornecedores={data.fornecedores}
          categorias={categorias}
          fornecedorPadrao={fornecedorId}
          aoFechar={() => setEditando(null)}
        />
      )}
    </section>
  );
}

function PainelProduto({
  produto,
  fornecedores,
  categorias,
  fornecedorPadrao,
  aoFechar,
}: {
  produto: ProdutoDaLista | null;
  fornecedores: { id: number; razaoSocial: string }[];
  /** Categorias já usadas, como sugestão. */
  categorias: string[];
  fornecedorPadrao: string;
  aoFechar: () => void;
}) {
  const criar = useCriarProduto();
  const alterar = useAlterarProduto(produto?.id ?? 0);
  const excluir = useExcluirProduto(produto?.id ?? 0);
  const [fornecedorId, setFornecedorId] = useState(
    produto ? String(produto.fornecedorId) : fornecedorPadrao,
  );
  const [codigo, setCodigo] = useState(produto?.codigo ?? '');
  const [descricao, setDescricao] = useState(produto?.descricao ?? '');
  const [pecas, setPecas] = useState(produto?.pecasPorEmbalagem?.toString() ?? '');
  const [categoria, setCategoria] = useState(produto?.categoria ?? '');
  const [gtins, setGtins] = useState(produto?.gtins.join('\n') ?? '');
  const [erro, setErro] = useState<string | null>(null);

  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    const comum = {
      descricao,
      categoria,
      pecasPorEmbalagem: pecas.trim() ? Number(pecas) : null,
      gtins: gtins
        .split(/[\s,;]+/)
        .map((g) => g.trim())
        .filter(Boolean),
    };
    const validado = produto
      ? alteracaoProdutoSchema.safeParse(comum)
      : novoProdutoSchema.safeParse({ ...comum, fornecedorId: Number(fornecedorId), codigo });
    if (!validado.success) {
      setErro(validado.error.issues[0].message);
      return;
    }
    setErro(null);
    if (produto) alterar.mutate(comum, { onSuccess: aoFechar });
    else
      criar.mutate(
        { ...comum, fornecedorId: Number(fornecedorId), codigo },
        { onSuccess: aoFechar },
      );
  };

  const pendente = criar.isPending || alterar.isPending || excluir.isPending;
  const mensagem = erro ?? (criar.error ?? alterar.error ?? excluir.error)?.message;

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={produto ? `Produto ${produto.codigo}` : 'Novo produto'}
      rodape={
        <>
          <Button type="submit" form="form-produto" disabled={pendente}>
            {pendente ? 'Salvando…' : produto ? 'Salvar' : 'Cadastrar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
          {produto && (
            <Button
              variant="ghost"
              className="ml-auto text-err"
              disabled={pendente}
              onClick={() => excluir.mutate(undefined, { onSuccess: aoFechar })}
            >
              Excluir
            </Button>
          )}
        </>
      }
    >
      <form id="form-produto" onSubmit={salvar} noValidate className="flex flex-col gap-4.5">
        <Campo id="produto-fornecedor" rotulo="Fornecedor">
          <Selecao
            id="produto-fornecedor"
            disabled={Boolean(produto)}
            value={fornecedorId}
            onChange={(e) => setFornecedorId(e.target.value)}
          >
            <option value="">Escolha…</option>
            {fornecedores.map((f) => (
              <option key={f.id} value={f.id}>
                {f.razaoSocial}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo id="produto-codigo" rotulo="Código Havan + variação" dica="Como na nota: 448866-2.">
          <Entrada
            id="produto-codigo"
            disabled={Boolean(produto)}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
          />
        </Campo>
        <Campo id="produto-descricao" rotulo="Descrição">
          <Entrada
            id="produto-descricao"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />
        </Campo>
        <Campo
          id="produto-categoria"
          rotulo="Categoria"
          dica="Como na etiqueta sorter (ex.: Utilidades domésticas)."
        >
          <Entrada
            id="produto-categoria"
            list="categorias-produto"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          />
          <datalist id="categorias-produto">
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Campo>
        <Campo
          id="produto-pecas"
          rotulo="Peças por caixa"
          dica="Impresso na etiqueta (“Embalagem: 6 PC”)."
        >
          <Entrada
            id="produto-pecas"
            inputMode="numeric"
            value={pecas}
            onChange={(e) => setPecas(e.target.value.replace(/\D/g, ''))}
          />
        </Campo>
        <Campo id="produto-gtins" rotulo="GTINs da caixa" dica="Um por linha. Pode ter vários.">
          <textarea
            id="produto-gtins"
            rows={4}
            value={gtins}
            onChange={(e) => setGtins(e.target.value)}
            className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-[0.9rem] text-ink tabular-nums"
          />
        </Campo>
        {mensagem && (
          <p role="alert" className="text-[0.88rem] font-medium text-err">
            {mensagem}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}
