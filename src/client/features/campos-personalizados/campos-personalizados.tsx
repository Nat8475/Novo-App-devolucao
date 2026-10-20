import type { QueryKey } from '@tanstack/react-query';
import { useState } from 'react';
import {
  PERMISSOES_VALORES_CAMPO,
  type DefinicaoCampo,
  type EntidadeCampo,
  type ValorCampo,
  type ValoresCampos,
} from '@/shared/campos-personalizados';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useCamposPersonalizados, useSalvarValoresCampos } from './usar-campos';

const vazio = (v: ValorCampo | undefined) => v === undefined || v === null || v === '';

/**
 * Entradas dos campos personalizados da entidade (requisitos §17), na ordem do Admin. Campo
 * desativado só aparece se o registro tem valor, travado. Sem campos, não mostra nada.
 */
export function EntradasCampos({
  entidade,
  valores,
  aoMudar,
  desabilitado,
  comoCartao,
}: {
  entidade: EntidadeCampo;
  valores: ValoresCampos;
  aoMudar: (valores: ValoresCampos) => void;
  desabilitado?: boolean;
  /** Num cartão com título, como na ficha do fornecedor (rodada 3b). */
  comoCartao?: boolean;
}) {
  const { data } = useCamposPersonalizados(entidade);
  const campos = (data ?? []).filter((c) => c.ativo || !vazio(valores[c.id]));
  if (!campos.length) return null;
  const entradas = (
    <div className="flex flex-col gap-3">
      {campos.map((c) => (
        <EntradaCampo
          key={c.id}
          campo={c}
          valor={valores[c.id]}
          aoMudar={(v) => aoMudar({ ...valores, [c.id]: v })}
          desabilitado={desabilitado || !c.ativo}
        />
      ))}
    </div>
  );
  if (!comoCartao) return entradas;
  return (
    <section className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <h2 className="t-h3 mb-4 text-title">Campos personalizados</h2>
      {entradas}
      <p className="mt-3 text-[0.8rem] text-ink3">Campos criados pelo Admin.</p>
    </section>
  );
}

function EntradaCampo({
  campo,
  valor,
  aoMudar,
  desabilitado,
}: {
  campo: DefinicaoCampo;
  valor: ValorCampo | undefined;
  aoMudar: (v: ValorCampo) => void;
  desabilitado?: boolean;
}) {
  const id = `campo-personalizado-${campo.id}`;
  const rotulo = campo.obrigatorio ? `${campo.nome} (obrigatório)` : campo.nome;
  const dica = campo.ativo ? campo.ajuda : 'Campo desativado pelo Admin.';
  const comum = { id, disabled: desabilitado };

  let controle;
  switch (campo.tipo) {
    case 'lista': {
      const opcoes =
        typeof valor === 'string' && valor && !campo.opcoes.includes(valor)
          ? [...campo.opcoes, valor]
          : campo.opcoes;
      controle = (
        <Selecao
          {...comum}
          value={typeof valor === 'string' ? valor : ''}
          onChange={(e) => aoMudar(e.target.value || null)}
        >
          <option value="">—</option>
          {opcoes.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Selecao>
      );
      break;
    }
    case 'sim-nao':
      controle = (
        <Selecao
          {...comum}
          value={valor === true ? 'sim' : valor === false ? 'nao' : ''}
          onChange={(e) => aoMudar(e.target.value ? e.target.value === 'sim' : null)}
        >
          <option value="">—</option>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Selecao>
      );
      break;
    case 'numero':
      controle = (
        <Entrada
          {...comum}
          type="number"
          inputMode="decimal"
          step="any"
          value={typeof valor === 'number' ? valor : ''}
          onChange={(e) => aoMudar(e.target.value === '' ? null : Number(e.target.value))}
        />
      );
      break;
    default:
      controle = (
        <Entrada
          {...comum}
          type={campo.tipo === 'data' ? 'date' : 'text'}
          maxLength={campo.tipo === 'texto' ? 500 : undefined}
          value={typeof valor === 'string' ? valor : ''}
          onChange={(e) => aoMudar(e.target.value)}
        />
      );
  }
  return (
    <Campo id={id} rotulo={rotulo} dica={dica}>
      {controle}
    </Campo>
  );
}

/**
 * Bloco "Campos personalizados" com botão Salvar próprio, para os detalhes que não são um
 * formulário (nota, transferência). Grava em `/api/campos-personalizados/valores`.
 */
export function BlocoCampos({
  entidade,
  id,
  valores,
  atualizar,
}: {
  entidade: EntidadeCampo;
  id: number;
  valores: ValoresCampos;
  /** Consulta da tela que mostra o registro (recarrega depois de salvar). */
  atualizar: QueryKey;
}) {
  const { data: usuario } = useSessao();
  const { data } = useCamposPersonalizados(entidade);
  const salvar = useSalvarValoresCampos(entidade, id, atualizar);
  const [rascunho, setRascunho] = useState<ValoresCampos | null>(null);
  const podeEditar = Boolean(
    usuario?.permissoes.some((p) => PERMISSOES_VALORES_CAMPO[entidade].includes(p)),
  );
  if (!(data ?? []).some((c) => c.ativo || !vazio(valores[c.id]))) return null;

  return (
    <section aria-label="Campos personalizados">
      <h3 className="t-label mb-2">Campos personalizados</h3>
      <EntradasCampos
        entidade={entidade}
        valores={rascunho ?? valores}
        aoMudar={(v) => {
          salvar.reset();
          setRascunho(v);
        }}
        desabilitado={!podeEditar}
      />
      {salvar.error && (
        <p role="alert" className="mt-2 text-[0.84rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
      {salvar.isSuccess && !rascunho && (
        <p role="status" className="mt-2 text-[0.84rem] font-medium text-ok">
          Campos salvos.
        </p>
      )}
      {rascunho && (
        <div className="mt-3 flex gap-2.5">
          <Button
            size="sm"
            disabled={salvar.isPending}
            onClick={() => salvar.mutate(rascunho, { onSuccess: () => setRascunho(null) })}
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar campos'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setRascunho(null)}>
            Cancelar
          </Button>
        </div>
      )}
    </section>
  );
}
