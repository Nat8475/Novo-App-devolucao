import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  OPCOES_PADRAO_USUARIOS,
  padroesUsuariosSchema,
  type ChaveTravavel,
  type PadroesUsuarios,
} from '@/shared/padroes-usuarios';
import { PREFERENCIAS_PADRAO } from '@/shared/preferencias';
import { Button } from '@/client/components/ui/button';
import { Selecao } from '@/client/components/ui/campo';
import { CHAVE_SESSAO } from '@/client/features/acesso/usar-sessao';
import { OPCOES_ADMIN } from '@/client/features/perfil/opcoes-preferencias';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

/** Valor em texto para o `<select>` ('' = padrão do sistema). */
const paraTexto = (v: unknown) => (v === undefined || v === null ? '' : String(v));
const deTexto = (t: string) =>
  t === '' ? null : t === 'true' ? true : t === 'false' ? false : /^\d+$/.test(t) ? Number(t) : t;

/**
 * Padrões dos usuários novos e travas das preferências (requisitos §16 e §17; rodada 3c,
 * "Identidade e padrões"): o que vale para quem ainda não escolheu e o que ninguém pode mudar
 * (aparece com o cadeado "definido pelo Admin" em Meu perfil).
 */
export function SecaoPadroesUsuarios() {
  const { data: salvo, error } = useConfiguracao('padroesUsuarios');
  const salvar = useSalvarConfiguracao('padroesUsuarios');
  const queryClient = useQueryClient();
  const [rascunho, setRascunho] = useState<PadroesUsuarios | null>(null);

  if (error) {
    return (
      <p role="alert" className="mt-5 text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!salvo) return null;

  const v = rascunho ?? salvo;
  const travadas = new Set<ChaveTravavel>(v.travadas);

  function mudarValor(chave: ChaveTravavel, texto: string) {
    setRascunho({ ...v, valores: { ...v.valores, [chave]: deTexto(texto) } });
  }
  function alternarTrava(chave: ChaveTravavel) {
    const novas = new Set(travadas);
    if (novas.has(chave)) novas.delete(chave);
    else novas.add(chave);
    setRascunho({ ...v, travadas: [...novas] });
  }
  function gravar() {
    salvar.mutate(padroesUsuariosSchema.parse(v), {
      onSuccess: () => {
        setRascunho(null);
        // As preferências de quem está logado (o próprio Admin) mudam junto.
        void queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO });
        void queryClient.invalidateQueries({ queryKey: ['perfil', 'padroes'] });
      },
    });
  }

  return (
    <section
      aria-labelledby="titulo-padroes-usuarios"
      className="mt-6 border-t-(length:--border_w) border-line pt-5"
    >
      <h3 id="titulo-padroes-usuarios" className="t-h3 text-title">
        Padrões dos usuários novos
      </h3>
      <p className="mt-1 text-[0.86rem] text-ink2">
        Valem para quem ainda não escolheu. Travada, a opção fica igual para todos e aparece com
        cadeado em Meu perfil.
      </p>
      <ul className="mt-3 lg:max-w-170">
        {OPCOES_PADRAO_USUARIOS.map(({ chave, rotulo }) => {
          const valor = paraTexto(v.valores[chave]);
          const opcoes = OPCOES_ADMIN[chave];
          const sistema = opcoes.find((o) => o.valor === String(PREFERENCIAS_PADRAO[chave]));
          const extra = valor && !opcoes.some((o) => o.valor === valor) ? [valor] : [];
          const id = `padrao-${chave}`;
          return (
            <li
              key={chave}
              className="flex flex-wrap items-center gap-3 border-b-(length:--border_w) border-line2 py-2"
            >
              <label htmlFor={id} className="w-48 text-[0.9rem] font-semibold text-ink">
                {rotulo}
              </label>
              <Selecao
                id={id}
                value={valor}
                onChange={(e) => mudarValor(chave, e.target.value)}
                className="w-auto min-w-56 flex-1"
              >
                <option value="">Padrão do sistema ({sistema?.rotulo ?? '—'})</option>
                {opcoes.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.rotulo}
                  </option>
                ))}
                {extra.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </Selecao>
              <label className="inline-flex items-center gap-2 text-[0.86rem] text-ink2">
                <input
                  type="checkbox"
                  aria-label={`Travar ${rotulo.toLowerCase()}`}
                  checked={travadas.has(chave)}
                  onChange={() => alternarTrava(chave)}
                  className="size-4 accent-[var(--primary)]"
                />
                Travar
              </label>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button disabled={!rascunho || salvar.isPending} onClick={gravar}>
          {salvar.isPending ? 'Salvando…' : 'Salvar padrões'}
        </Button>
        {rascunho && (
          <Button variant="ghost" onClick={() => setRascunho(null)}>
            Desfazer
          </Button>
        )}
      </div>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </section>
  );
}
