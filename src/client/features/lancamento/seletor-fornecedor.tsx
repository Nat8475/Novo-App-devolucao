import { Building2, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import { Carregando, Esqueleto } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Entrada } from '@/client/components/ui/campo';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useBuscaFornecedores, type FornecedorDaBusca } from './usar-lancamento';

/** Escolha do fornecedor no cadastro, por nome, CNPJ ou código Havan (rodada 3a, tela 5). */
export function SeletorFornecedor({
  id,
  valor,
  aoEscolher,
  invalido,
}: {
  id: string;
  valor: FornecedorDaBusca | null;
  aoEscolher: (fornecedor: FornecedorDaBusca | null) => void;
  invalido?: boolean;
}) {
  const [busca, setBusca] = useState('');
  const { data: resultados = [], isFetching } = useBuscaFornecedores(busca);
  const { data: usuario } = useSessao();
  const podeCadastrar = usuario?.permissoes.includes('cadastrarFornecedores');

  if (valor) {
    return (
      <div className="flex items-center gap-3 rounded-m border-(length:--border_w) border-line bg-surface2 px-3 py-2.5">
        <span className="grid size-8.5 shrink-0 place-items-center rounded-m border border-line bg-surface text-ink2">
          <Building2 aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{valor.razaoSocial}</p>
          <p className="truncate text-[0.8rem] text-ink3 tabular-nums">
            {[formatarCnpj(valor.cnpj), valor.filial].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => aoEscolher(null)}>
          Trocar
        </Button>
      </div>
    );
  }

  const termo = busca.trim();
  return (
    <div>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink3"
        />
        <Entrada
          id={id}
          value={busca}
          autoComplete="off"
          placeholder="Nome, CNPJ ou código Havan"
          aria-invalid={invalido}
          onChange={(e) => setBusca(e.target.value)}
          className="pl-9"
        />
      </div>
      {termo.length >= 2 && (
        <ul
          aria-label="Fornecedores encontrados"
          className="mt-1.5 max-h-64 overflow-auto rounded-m border-(length:--border_w) border-line bg-surface p-1"
        >
          {resultados.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  aoEscolher(f);
                  setBusca('');
                }}
                className="w-full rounded-s px-2.5 py-2 text-left hover:bg-sel"
              >
                <span className="block text-[0.875rem] font-semibold">{f.razaoSocial}</span>
                <span className="block text-[0.78rem] text-ink3 tabular-nums">
                  {[formatarCnpj(f.cnpj), f.filial].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
          {!resultados.length && isFetching && (
            <li>
              <Carregando rotulo="Procurando fornecedores…" avisoDemora={false}>
                {[0, 1].map((i) => (
                  <div key={i} className="flex flex-col gap-1.5 px-2.5 py-2">
                    <Esqueleto className="w-3/5" />
                    <Esqueleto className="h-2.25 w-2/5" />
                  </div>
                ))}
              </Carregando>
            </li>
          )}
          {!resultados.length && !isFetching && (
            <li className="px-2.5 py-2 text-[0.84rem] text-ink2">
              Nenhum fornecedor ativo com esse nome ou CNPJ.{' '}
              {podeCadastrar ? (
                <Link to="/fornecedores" target="_blank" className="font-semibold underline">
                  Cadastrar fornecedor
                </Link>
              ) : (
                'Peça o cadastro a quem cuida dos fornecedores.'
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
