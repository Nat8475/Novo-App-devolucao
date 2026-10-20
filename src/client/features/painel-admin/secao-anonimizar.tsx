import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { normalizarNome } from '@/shared/anonimizar';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { api, lerResposta } from '@/client/lib/api';

/** Quantos nomes a busca mostra de uma vez. */
const MAXIMO = 20;

/**
 * Pedido de exclusão (requisitos §19.4): o Admin busca um motorista ou recebedor e o anonimiza
 * (o nome vira "Anonimizado" nos registros). Sem tela no protótipo: segue o estilo da Retenção.
 */
export function SecaoAnonimizar() {
  const queryClient = useQueryClient();
  const [busca, setBusca] = useState('');
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const nomes = useQuery({
    queryKey: ['anonimizacao'],
    queryFn: async () => (await lerResposta(await api.anonimizacao.$get())).nomes,
  });
  const anonimizar = useMutation({
    mutationFn: async (nome: string) =>
      lerResposta(await api.anonimizacao.$post({ json: { nome } })),
    onSuccess: ({ registros }) => {
      setFeito(`Nome anonimizado em ${registros} ${registros === 1 ? 'registro' : 'registros'}.`);
      setEscolhido(null);
      return queryClient.invalidateQueries({ queryKey: ['anonimizacao'] });
    },
  });

  const termo = normalizarNome(busca);
  const achados = termo
    ? (nomes.data ?? []).filter((n) => normalizarNome(n.nome).includes(termo))
    : [];

  return (
    <section
      aria-labelledby="titulo-anonimizar"
      className="mt-4 flex flex-col gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <div>
        <h3 id="titulo-anonimizar" className="t-h3 text-title">
          Pedido de exclusão
        </h3>
        <p className="mt-1 text-[0.875rem] text-ink2">
          Anonimize um motorista ou recebedor: o nome vira “Anonimizado” nas transferências, nas
          confirmações da filial e na linha do tempo.
        </p>
      </div>
      <Campo id="anonimizar-busca" rotulo="Buscar motorista ou recebedor">
        <Entrada
          id="anonimizar-busca"
          type="search"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setFeito(null);
          }}
        />
      </Campo>
      {nomes.error && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {nomes.error.message}
        </p>
      )}
      {feito && (
        <p role="status" className="text-[0.9rem] text-ink2">
          {feito}
        </p>
      )}
      {termo && nomes.data && (
        <ul className="flex flex-col">
          {achados.length === 0 && (
            <li className="text-[0.875rem] text-ink3">Nenhum nome encontrado.</li>
          )}
          {achados.slice(0, MAXIMO).map((n) => (
            <li
              key={n.nome}
              className="flex items-center justify-between gap-3 border-b border-line2 py-2 text-[0.875rem] last:border-b-0"
            >
              <span>
                <span className="font-semibold text-ink">{n.nome}</span>{' '}
                <span className="text-ink3">
                  · {n.registros} {n.registros === 1 ? 'registro' : 'registros'}
                </span>
              </span>
              <Button variant="secondary" size="sm" onClick={() => setEscolhido(n.nome)}>
                Anonimizar
              </Button>
            </li>
          ))}
          {achados.length > MAXIMO && (
            <li className="pt-2 text-[0.8rem] text-ink3">
              Mais {achados.length - MAXIMO} nomes. Digite mais para filtrar.
            </li>
          )}
        </ul>
      )}
      <Confirmacao
        aberto={escolhido !== null}
        aoFechar={() => {
          setEscolhido(null);
          anonimizar.reset();
        }}
        titulo={`Anonimizar “${escolhido ?? ''}”?`}
        rotuloConfirmar={anonimizar.isPending ? 'Anonimizando…' : 'Anonimizar'}
        ocupado={anonimizar.isPending}
        aoConfirmar={() => escolhido && anonimizar.mutate(escolhido)}
      >
        O nome vira “Anonimizado” em todos os registros. Não dá para desfazer.
        {anonimizar.error && (
          <p role="alert" className="mt-2 font-medium text-err">
            {anonimizar.error.message}
          </p>
        )}
      </Confirmacao>
    </section>
  );
}
