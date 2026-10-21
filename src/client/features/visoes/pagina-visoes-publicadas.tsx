import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ROTULOS_TELAS_VISAO } from '@/shared/visoes';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useExcluirVisao, useVisoesPublicadas } from './usar-visoes';

const classeTh = 't-label px-3 py-2.5 text-left font-semibold';

/**
 * Painel Admin › Visões publicadas (requisitos §17; rodada 7, "Visões e destaques"): as visões
 * salvas publicadas para todos ou para um cargo. Publicar é na lista de notas ("Salvar visão");
 * aqui se vê e se exclui. Cada usuário pode esconder as que não usa.
 */
export function PaginaVisoesPublicadas() {
  const { data, isPending, error } = useVisoesPublicadas();
  const excluir = useExcluirVisao();
  const [excluindo, setExcluindo] = useState<{ id: number; nome: string } | null>(null);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="t-h2 text-title">Visões publicadas</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">Abas prontas para todos ou para um cargo.</p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/notas">
            <Plus aria-hidden />
            Publicar visão
          </Link>
        </Button>
      </div>

      <div className="mt-5 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        <table data-tabela className="w-full border-collapse text-[0.9rem]">
          <thead>
            <tr className="border-b border-line bg-surface2">
              <th className={classeTh}>Visão</th>
              <th className={classeTh}>Tela</th>
              <th className={classeTh}>Para</th>
              <th className={classeTh}>Publicada por</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {data?.visoes.map((v) => (
              <tr key={v.id} className="border-b border-line2 last:border-0">
                <td className="px-3 py-3 font-semibold">{v.nome}</td>
                <td className="px-3">{ROTULOS_TELAS_VISAO[v.tela]}</td>
                <td className="px-3">
                  {v.alcance === 'todos' ? (
                    <Etiqueta tom="destaque">Todos</Etiqueta>
                  ) : (
                    <Etiqueta>{v.cargo ?? 'Cargo excluído'}</Etiqueta>
                  )}
                </td>
                <td className="px-3 text-ink2">{v.dono}</td>
                <td className="px-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Excluir ${v.nome}`}
                    onClick={() => setExcluindo(v)}
                  >
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
            {data?.visoes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink2">
                  Nenhuma visão publicada. Na lista de notas, use "Salvar visão" e escolha quem vê.
                </td>
              </tr>
            )}
            {isPending && (
              <tr>
                <td colSpan={5} className="p-4">
                  <div className="h-4 w-1/2 animate-pulse rounded-s bg-surface2" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {(error ?? excluir.error) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {(error ?? excluir.error)?.message}
        </p>
      )}

      <Aviso className="mt-4">
        Publicar transforma uma visão salva (filtros, colunas e ordem) em aba para todos ou para um
        cargo. Cada usuário pode esconder as que não usa.
      </Aviso>

      {excluindo && (
        <Confirmacao
          aberto
          aoFechar={() => setExcluindo(null)}
          titulo="Excluir visão publicada?"
          rotuloConfirmar="Excluir"
          ocupado={excluir.isPending}
          aoConfirmar={() => excluir.mutate(excluindo.id, { onSuccess: () => setExcluindo(null) })}
        >
          A visão <strong className="text-ink">{excluindo.nome}</strong> sai das abas de todos que a
          recebem. As notas não mudam.
        </Confirmacao>
      )}
    </section>
  );
}
