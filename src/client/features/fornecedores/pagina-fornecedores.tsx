import { Pencil, Plus, Search } from 'lucide-react';
import { AvisoSomenteLeitura } from '@/client/components/aviso-somente-leitura';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { formatarCnpj, somenteDigitos } from '@/shared/cnpj';
import { resumoAlerta, resumoFreetime, temPrazoProprio } from '@/shared/fornecedores';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio, SemResultado } from '@/client/components/estado-vazio';
import { Abas } from '@/client/components/ui/abas';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { Interruptor } from '@/client/components/ui/interruptor';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useComerciais, useFiliais } from '@/client/features/filiais/usar-filiais';
import { cn } from '@/client/lib/utils';
import { PainelNovoFornecedor } from './painel-novo-fornecedor';
import { useFornecedores, type FornecedorDaLista } from './usar-fornecedores';

type Aba = 'todos' | 'incompletos' | 'prazo-proprio' | 'inativos';

const FILTRO_ABA: Record<Aba, (f: FornecedorDaLista) => boolean> = {
  todos: () => true,
  incompletos: (f) => f.ativo && f.incompleto,
  'prazo-proprio': (f) => temPrazoProprio(f),
  inativos: (f) => !f.ativo,
};

/** Aba sem fornecedores e sem busca nem filtro: vazio é boa notícia (rodada 8). */
const VAZIO_ABA: Record<Exclude<Aba, 'todos'>, { titulo: string; texto: string }> = {
  incompletos: {
    titulo: 'Nenhum cadastro incompleto',
    texto: 'Todos os fornecedores ativos têm filial e e-mails.',
  },
  'prazo-proprio': {
    titulo: 'Nenhum fornecedor com prazo próprio',
    texto: 'Todos seguem o freetime e o alerta de nota parada padrão.',
  },
  inativos: { titulo: 'Nenhum fornecedor inativo', texto: 'Todos os fornecedores estão ativos.' },
};

const classeTh = 't-label px-(--cell-x) py-3 text-left font-semibold whitespace-nowrap';

/** Lista de fornecedores (requisitos §6.3; rodada 3b). */
export function PaginaFornecedores() {
  const navigate = useNavigate();
  const { data: usuario } = useSessao();
  const podeCadastrar = Boolean(usuario?.permissoes.includes('cadastrarFornecedores'));
  const { data, isPending, error } = useFornecedores();
  const filiais = useFiliais();
  const comerciais = useComerciais();

  const [aba, setAba] = useState<Aba>('todos');
  const [busca, setBusca] = useState('');
  const [filialId, setFilialId] = useState('');
  const [comercialId, setComercialId] = useState('');
  const [agrupar, setAgrupar] = useState(true);
  const [novo, setNovo] = useState(false);

  const todos = useMemo(() => data?.fornecedores ?? [], [data]);
  const padroes = data?.padroes;
  const incompletos = todos.filter(FILTRO_ABA.incompletos).length;
  const empresas = new Set(todos.map((f) => f.raizCnpj)).size;

  const filtrando = Boolean(busca.trim() || filialId || comercialId);
  const limpar = () => {
    setBusca('');
    setFilialId('');
    setComercialId('');
    setAba('todos');
  };

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const digitos = somenteDigitos(busca);
    const lista = todos.filter(
      (f) =>
        FILTRO_ABA[aba](f) &&
        (!termo ||
          f.razaoSocial.toLowerCase().includes(termo) ||
          (digitos.length >= 3 && (f.cnpj.includes(digitos) || f.codigoHavan.includes(digitos)))) &&
        (!filialId || String(f.filialId) === filialId) &&
        (!comercialId || f.comerciais.some((c) => String(c.id) === comercialId)),
    );
    // Agrupado: unidades da mesma empresa (raiz do CNPJ) ficam juntas.
    return agrupar
      ? [...lista].sort((a, b) => {
          const primeiro = (raiz: string) =>
            lista.find((f) => f.raizCnpj === raiz)?.razaoSocial ?? '';
          return (
            primeiro(a.raizCnpj).localeCompare(primeiro(b.raizCnpj), 'pt-BR') ||
            a.raizCnpj.localeCompare(b.raizCnpj) ||
            a.cnpj.localeCompare(b.cnpj)
          );
        })
      : lista;
  }, [todos, aba, busca, filialId, comercialId, agrupar]);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Fornecedores</h1>
          {data && (
            <p className="mt-1.5 text-[0.92rem] text-ink2">
              <strong className="text-ink">
                {todos.length} {todos.length === 1 ? 'fornecedor' : 'fornecedores'}
              </strong>{' '}
              · {empresas} {empresas === 1 ? 'empresa' : 'empresas'}
              {incompletos > 0 && (
                <>
                  {' · '}
                  <strong className="text-warn">{incompletos} com cadastro incompleto</strong>
                </>
              )}
            </p>
          )}
        </div>
        {podeCadastrar && (
          <Button onClick={() => setNovo(true)}>
            <Plus aria-hidden />
            Novo fornecedor
          </Button>
        )}
      </div>

      {usuario && !podeCadastrar && <AvisoSomenteLeitura oQue="os fornecedores" className="mt-4" />}

      <div className="mt-5">
        <Abas<Aba>
          rotulo="Visões"
          ativa={aba}
          aoTrocar={setAba}
          abas={(
            [
              ['todos', 'Todos'],
              ['incompletos', 'Cadastro incompleto'],
              ['prazo-proprio', 'Com prazo próprio'],
              ['inativos', 'Inativos'],
            ] as const
          ).map(([valor, titulo]) => ({
            valor,
            titulo,
            contador: data ? todos.filter(FILTRO_ABA[valor]).length : undefined,
          }))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Buscar por nome, CNPJ ou código Havan</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink3"
          />
          <Entrada
            type="search"
            placeholder="Nome, CNPJ ou código Havan"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </label>
        <Selecao
          aria-label="Filtrar por filial"
          value={filialId}
          onChange={(e) => setFilialId(e.target.value)}
          className="w-auto"
        >
          <option value="">Todas as filiais</option>
          {filiais.data?.map((f) => (
            <option key={f.id} value={f.id}>
              {f.codigo} · {f.cidade}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Filtrar por comercial"
          value={comercialId}
          onChange={(e) => setComercialId(e.target.value)}
          className="w-auto"
        >
          <option value="">Todos os comerciais</option>
          {comerciais.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Selecao>
        <label className="ml-auto flex items-center gap-2.5 text-[0.9rem] text-ink">
          <Interruptor checked={agrupar} onCheckedChange={setAgrupar} />
          Agrupar por empresa
        </label>
      </div>

      {incompletos > 0 && aba !== 'inativos' && (
        <Aviso tom="alerta" className="mt-4">
          <strong>
            {incompletos === 1
              ? '1 fornecedor está com cadastro incompleto'
              : `${incompletos} fornecedores estão com cadastro incompleto`}
          </strong>{' '}
          (sem filial ou sem e-mails). Enquanto isso, os e-mails deles vão só para os e-mails fixos.
        </Aviso>
      )}

      <div className="mt-4 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        <table data-tabela className="w-full min-w-230 border-collapse">
          <thead>
            <tr className="border-b-(length:--border_w) border-line">
              <th scope="col" className={classeTh}>
                Fornecedor
              </th>
              <th scope="col" className={classeTh}>
                Filial
              </th>
              <th scope="col" className={classeTh}>
                Comerciais
              </th>
              <th scope="col" className={`${classeTh} text-right`}>
                Contatos
              </th>
              <th scope="col" className={classeTh}>
                Freetime
              </th>
              <th scope="col" className={classeTh}>
                Alerta de nota parada
              </th>
              <th scope="col" className={classeTh}>
                Situação
              </th>
              <th scope="col" className="w-12">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map((f, i) => {
              const mesmaEmpresa = agrupar && i > 0 && visiveis[i - 1].raizCnpj === f.raizCnpj;
              return (
                <tr
                  key={f.id}
                  onClick={() => navigate(`/fornecedores/${f.id}`)}
                  className={cn(
                    'h-row cursor-pointer border-b border-line2 last:border-0 hover:bg-surface2',
                    mesmaEmpresa && 'border-t-0',
                  )}
                >
                  <td className={cn('px-(--cell-x) py-2', mesmaEmpresa && 'pl-7')}>
                    <span className="block max-w-72 truncate text-[0.9rem] font-semibold text-ink">
                      {f.razaoSocial}
                    </span>
                    <span className="block text-[0.78rem] text-ink3 tabular-nums">
                      {formatarCnpj(f.cnpj)}
                      {f.cidade && ` · ${f.cidade}${f.uf ? `/${f.uf}` : ''}`}
                    </span>
                  </td>
                  <td className="px-(--cell-x) text-[0.9rem] whitespace-nowrap text-ink">
                    {f.filial ? `${f.filial.codigo} · ${f.filial.cidade}` : '—'}
                  </td>
                  <td className="max-w-56 truncate px-(--cell-x) text-[0.9rem] text-ink">
                    {f.comerciais.length ? f.comerciais.map((c) => c.nome).join(', ') : '—'}
                  </td>
                  <td className="num px-(--cell-x) text-[0.9rem] text-ink">
                    {f.emails.length || '—'}
                  </td>
                  <td className="px-(--cell-x) text-[0.9rem] whitespace-nowrap text-ink">
                    {padroes && resumoFreetime(f.freetimeDias, padroes.freetimeDias)}
                  </td>
                  <td className="px-(--cell-x) text-[0.9rem] whitespace-nowrap text-ink">
                    {padroes && resumoAlerta(f.alerta, padroes.alertaPrazoDias)}
                  </td>
                  <td className="px-(--cell-x)">
                    {!f.ativo ? (
                      <Etiqueta>Inativo</Etiqueta>
                    ) : f.incompleto ? (
                      <Etiqueta tom="aviso">Cadastro incompleto</Etiqueta>
                    ) : (
                      <Etiqueta tom="ok">Completo</Etiqueta>
                    )}
                  </td>
                  <td className="px-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Abrir ${f.razaoSocial} ${formatarCnpj(f.cnpj)}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/fornecedores/${f.id}`);
                      }}
                    >
                      <Pencil />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {data && visiveis.length === 0 && (
              <tr>
                <td colSpan={8}>
                  {todos.length === 0 ? (
                    <EstadoVazio
                      titulo="Nenhum fornecedor ainda"
                      acoes={
                        podeCadastrar && (
                          <Button onClick={() => setNovo(true)}>
                            <Plus aria-hidden />
                            Novo fornecedor
                          </Button>
                        )
                      }
                    >
                      Eles são criados sozinhos pela primeira NFD de cada um.
                      {podeCadastrar && ' Também dá para cadastrar um antes da primeira nota.'}
                    </EstadoVazio>
                  ) : filtrando ? (
                    <SemResultado titulo="Nenhum fornecedor com estes filtros" aoLimpar={limpar}>
                      A busca e os filtros escondem os {todos.length}{' '}
                      {todos.length === 1 ? 'fornecedor cadastrado' : 'fornecedores cadastrados'}.
                    </SemResultado>
                  ) : (
                    aba !== 'todos' && (
                      <EstadoVazio tom="ok" titulo={VAZIO_ABA[aba].titulo}>
                        {VAZIO_ABA[aba].texto}
                      </EstadoVazio>
                    )
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {isPending && <CarregandoTabela rotulo="Carregando os fornecedores…" colunas={7} />}
      </div>
      {agrupar && visiveis.length > 0 && (
        <p className="mt-2 text-[0.84rem] text-ink3">
          Unidades da mesma empresa (raiz do CNPJ) aparecem juntas.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      )}

      {novo && <PainelNovoFornecedor aoFechar={() => setNovo(false)} />}
    </section>
  );
}
