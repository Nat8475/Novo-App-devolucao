import { formatarCnpj } from '@/shared/cnpj';
import { Campo, Selecao } from '@/client/components/ui/campo';

export type OpcoesFiltroRelatorio = {
  fornecedores: { id: number; razaoSocial: string; cnpj: string; raizCnpj: string }[];
  filiais: { id: number; codigo: string; nome: string }[];
};

export type FiltroRelatorio = {
  fornecedorId: number | null;
  raizCnpj: string | null;
  filialId: number | null;
};

/**
 * "Fornecedor ou empresa" e "Filial" do relatório (tela Relatórios e relatórios agendados).
 * Empresas com mais de um CNPJ podem ser escolhidas agrupadas (raiz do CNPJ). Vazio = todos.
 */
export function CamposFiltroRelatorio({
  id,
  opcoes,
  valor,
  aoMudar,
}: {
  id: string;
  opcoes: OpcoesFiltroRelatorio;
  valor: FiltroRelatorio;
  aoMudar: (v: FiltroRelatorio) => void;
}) {
  const raizes = new Map<string, { nome: string; total: number }>();
  for (const f of opcoes.fornecedores) {
    const r = raizes.get(f.raizCnpj);
    raizes.set(f.raizCnpj, { nome: r?.nome ?? f.razaoSocial, total: (r?.total ?? 0) + 1 });
  }
  const empresas = [...raizes].filter(([, r]) => r.total > 1);
  const alvo = valor.fornecedorId
    ? `f:${valor.fornecedorId}`
    : valor.raizCnpj
      ? `r:${valor.raizCnpj}`
      : '';
  return (
    <>
      <Campo id={`${id}-fornecedor`} rotulo="Fornecedor ou empresa">
        <Selecao
          id={`${id}-fornecedor`}
          value={alvo}
          onChange={(e) => {
            const v = e.target.value;
            aoMudar({
              ...valor,
              fornecedorId: v.startsWith('f:') ? Number(v.slice(2)) : null,
              raizCnpj: v.startsWith('r:') ? v.slice(2) : null,
            });
          }}
        >
          <option value="">Todos</option>
          {empresas.length > 0 && (
            <optgroup label="Empresa (todos os CNPJs)">
              {empresas.map(([raiz, r]) => (
                <option key={raiz} value={`r:${raiz}`}>
                  {r.nome} · {r.total} CNPJs
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Fornecedor (por CNPJ)">
            {opcoes.fornecedores.map((f) => (
              <option key={f.id} value={`f:${f.id}`}>
                {f.razaoSocial} · {formatarCnpj(f.cnpj)}
              </option>
            ))}
          </optgroup>
        </Selecao>
      </Campo>
      <Campo id={`${id}-filial`} rotulo="Filial">
        <Selecao
          id={`${id}-filial`}
          value={valor.filialId ?? ''}
          onChange={(e) =>
            aoMudar({ ...valor, filialId: e.target.value ? Number(e.target.value) : null })
          }
        >
          <option value="">Todas</option>
          {opcoes.filiais.map((f) => (
            <option key={f.id} value={f.id}>
              {f.codigo} – {f.nome}
            </option>
          ))}
        </Selecao>
      </Campo>
    </>
  );
}
