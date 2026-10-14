import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VincularGtin } from '@/shared/conferencia';
import { api, ErroApi, lerResposta } from '@/client/lib/api';
import { gravarFila, lerFila, type LeituraNaFila } from './fila-leituras';

export function useTransferenciasParaConferir() {
  return useQuery({
    queryKey: ['conferencias'],
    queryFn: async () => lerResposta(await api.conferencias.$get()),
  });
}

export function useIniciarConferencia() {
  return useMutation({
    mutationFn: async (transferenciaId: number) =>
      lerResposta(await api.conferencias.$post({ json: { transferenciaId } })),
  });
}

const chaveCopia = (usuarioId: number, id: number) => `rms.conferencia.${usuarioId}.${id}.dados`;

async function buscarConferencia(usuarioId: number, id: number) {
  const dados = await lerResposta(
    await api.conferencias[':id'].$get({ param: { id: String(id) } }),
  );
  try {
    // Cópia no aparelho: reabrir a tela sem internet continua mostrando a conferência.
    localStorage.setItem(chaveCopia(usuarioId, id), JSON.stringify(dados));
  } catch {
    // Sem armazenamento: só não guarda a cópia.
  }
  return dados;
}

export type DadosConferencia = Awaited<ReturnType<typeof buscarConferencia>>;

function copiaGuardada(usuarioId: number, id: number): DadosConferencia | undefined {
  try {
    const texto = localStorage.getItem(chaveCopia(usuarioId, id));
    return texto ? (JSON.parse(texto) as DadosConferencia) : undefined;
  } catch {
    return undefined;
  }
}

export function useConferencia(usuarioId: number, id: number) {
  return useQuery({
    queryKey: ['conferencias', id],
    queryFn: () => buscarConferencia(usuarioId, id),
    initialData: () => copiaGuardada(usuarioId, id),
    initialDataUpdatedAt: 0,
    networkMode: 'always',
    retry: (falhas, erro) => !(erro instanceof ErroApi) && falhas < 2,
  });
}

/** Falha de rede (sem resposta do servidor), diferente de um erro que a API respondeu. */
function semConexao(erro: unknown) {
  return !(erro instanceof ErroApi);
}

/**
 * Fila de leituras do aparelho: guarda cada leitura e envia em lote; sem internet, espera a
 * conexão voltar (evento `online` ou nova tentativa a cada 10 s).
 */
export function useFilaLeituras(usuarioId: number, id: number) {
  const queryClient = useQueryClient();
  const [fila, setFila] = useState<LeituraNaFila[]>(() => lerFila(usuarioId, id));
  const [semInternet, setSemInternet] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  const [erro, setErro] = useState<string | null>(null);
  const enviando = useRef(false);

  const enviar = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    try {
      // Envia em lotes até esvaziar (leituras feitas durante o envio entram no próximo lote).
      for (
        let lote = lerFila(usuarioId, id).slice(0, 200);
        lote.length;
        lote = lerFila(usuarioId, id).slice(0, 200)
      ) {
        const resposta = await lerResposta(
          await api.conferencias[':id'].leituras.$post({
            param: { id: String(id) },
            json: { leituras: lote },
          }),
        );
        const enviados = new Set(lote.map((l) => l.idCliente));
        const restante = lerFila(usuarioId, id).filter((l) => !enviados.has(l.idCliente));
        gravarFila(usuarioId, id, restante);
        setFila(restante);
        setSemInternet(false);
        setErro(null);
        queryClient.setQueryData(['conferencias', id], resposta);
      }
    } catch (e) {
      if (semConexao(e)) setSemInternet(true);
      else setErro((e as Error).message);
    } finally {
      enviando.current = false;
    }
  }, [usuarioId, id, queryClient]);

  useEffect(() => {
    const voltou = () => {
      setSemInternet(false);
      void enviar();
    };
    const caiu = () => setSemInternet(true);
    window.addEventListener('online', voltou);
    window.addEventListener('offline', caiu);
    const tentar = window.setInterval(() => void enviar(), 10_000);
    const primeira = window.setTimeout(() => void enviar(), 0);
    return () => {
      window.removeEventListener('online', voltou);
      window.removeEventListener('offline', caiu);
      window.clearInterval(tentar);
      window.clearTimeout(primeira);
    };
  }, [enviar]);

  const adicionar = useCallback(
    (leitura: LeituraNaFila) => {
      const nova = [...lerFila(usuarioId, id), leitura];
      gravarFila(usuarioId, id, nova);
      setFila(nova);
      void enviar();
    },
    [usuarioId, id, enviar],
  );

  return { fila, adicionar, semInternet, erro };
}

export function useVincularGtin(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dados: VincularGtin) =>
      lerResposta(
        await api.conferencias[':id'].vincular.$post({ param: { id: String(id) }, json: dados }),
      ),
    onSuccess: (dados) => {
      queryClient.setQueryData(['conferencias', id], dados);
      void queryClient.invalidateQueries({ queryKey: ['produtos'] });
    },
  });
}

export function useConcluirConferencia(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (observacao: string) =>
      lerResposta(
        await api.conferencias[':id'].concluir.$post({
          param: { id: String(id) },
          json: { observacao },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conferencias'] }),
  });
}
