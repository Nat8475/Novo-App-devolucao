import { useQuery } from '@tanstack/react-query';
import type { EventoEmailTransferencia } from '@/shared/emails/envio';
import { dividirEmPartes, paraBase64 } from '@/shared/emails/mime';
import { api, ErroApi, lerResposta } from '@/client/lib/api';
import { enviarParte, prepararAnexos, type AnexoPronto } from './enviar-emails';

/**
 * E-mails da Fase 2 nas telas (requisitos §9.2, §9.3, §8.2 e §8.3): configuração vinda do
 * Worker, envio do e-mail da transferência (anexos montados aqui no navegador, como no de NFD) e
 * os e-mails de venda e reabertura (montados inteiros pelo Worker).
 */

/** Modos de envio de cada tipo e como o Gmail está neste ambiente. */
export function useConfigEmailsFase2() {
  return useQuery({
    queryKey: ['emails', 'fase-2', 'config'],
    queryFn: async () => lerResposta(await api.emails['fase-2'].config.$get()),
    staleTime: 60_000,
  });
}

export function usePreviaEmailTransferencia(
  transferenciaId: number | null,
  evento: EventoEmailTransferencia,
) {
  return useQuery({
    queryKey: ['emails-transferencia', transferenciaId, evento],
    queryFn: async () =>
      lerResposta(
        await api.emails.transferencia[':id'].previa.$get({
          param: { id: String(transferenciaId) },
          query: { evento },
        }),
      ),
    enabled: transferenciaId !== null,
    staleTime: Infinity,
    gcTime: 0,
  });
}

export type PreviaEmailTransferencia = NonNullable<
  ReturnType<typeof usePreviaEmailTransferencia>['data']
>;

/** Grupos de anexos marcáveis (requisitos §9.2: "anexos marcáveis com o tamanho de cada um"). */
export const GRUPOS_ANEXO = ['danfe', 'xml', 'fotos', 'comunicados'] as const;

export type GrupoAnexo = (typeof GRUPOS_ANEXO)[number];

export type EscolhasEmail = {
  para: string[];
  copia: string[];
  assunto: string;
  mensagem: string;
  linkFilial: boolean;
  anexos: Record<GrupoAnexo, boolean>;
  /** Comprovantes marcados (entrega). */
  comprovantes: number[];
  agendadoPara: number | null;
};

export type ResultadoEmail = {
  situacao: 'agendado' | 'enviado' | 'falhou' | 'enviando';
  modo: 'real' | 'simulado' | null;
  erro: string | null;
  anexosDeFora: string[];
};

/**
 * Cria e envia (ou agenda) o e-mail da transferência ou a resposta na conversa. Nunca lança:
 * a ação na transferência já foi feita, o resultado do e-mail volta para a tela mostrar.
 */
export async function enviarEmailTransferencia(
  previa: PreviaEmailTransferencia,
  transferenciaId: number,
  escolhas: EscolhasEmail,
): Promise<ResultadoEmail> {
  const falhou = (erro: string, deFora: string[] = []): ResultadoEmail => ({
    situacao: 'falhou',
    modo: null,
    erro,
    anexosDeFora: deFora,
  });
  try {
    const notas = previa.anexos.map((n) => ({
      ...n,
      danfe: escolhas.anexos.danfe && n.danfe,
      xml: escolhas.anexos.xml && n.xml,
      fotos: escolhas.anexos.fotos ? n.fotos : [],
      comunicados: escolhas.anexos.comunicados ? n.comunicados : [],
    }));
    const { anexos, deFora } = await prepararAnexos(notas);
    type Item = {
      anexo: AnexoPronto;
      pedido: { notaId: number; tipo: AnexoPronto['tipo'] } | { comprovanteId: number };
      tamanho: number;
    };
    const itens: Item[] = anexos.map((a) => ({
      anexo: a,
      pedido: { notaId: a.notaId, tipo: a.tipo },
      tamanho: a.tamanho,
    }));
    for (const c of previa.comprovantes.filter((x) => escolhas.comprovantes.includes(x.id))) {
      try {
        const r = await fetch(`/api/transferencias/${transferenciaId}/comprovantes/${c.id}`, {
          credentials: 'same-origin',
        });
        if (!r.ok) throw new Error(String(r.status));
        const bytes = new Uint8Array(await r.arrayBuffer());
        itens.push({
          anexo: {
            notaId: 0,
            tipo: 'comunicado',
            nome: `${previa.transferencia.codigo}-${c.tipo}-${c.nome}`.replace(
              /[\\/:*?"<>|]+/g,
              '_',
            ),
            contentType: r.headers.get('content-type') ?? 'application/octet-stream',
            base64: paraBase64(bytes),
            tamanho: bytes.length,
          },
          pedido: { comprovanteId: c.id },
          tamanho: bytes.length,
        });
      } catch {
        deFora.push(`Comprovante ${c.nome}`);
      }
    }
    const partes = dividirEmPartes(itens, previa.limiteAnexosMb * 1024 * 1024);
    let criado;
    try {
      criado = await lerResposta(
        await api.emails.transferencia.$post({
          json: {
            transferenciaId,
            evento: previa.evento,
            para: escolhas.para,
            copia: escolhas.copia,
            assunto: escolhas.assunto,
            mensagem: escolhas.mensagem,
            linkFilial: escolhas.linkFilial,
            agendadoPara: escolhas.agendadoPara,
            partes: partes.map((p) => ({ anexos: p.map((i) => i.pedido) })),
          },
        }),
      );
    } catch (erro) {
      return falhou(
        erro instanceof ErroApi ? erro.message : 'Não foi possível criar o e-mail.',
        deFora,
      );
    }
    let ultimo: Awaited<ReturnType<typeof enviarParte>> | null = null;
    for (const [i, parte] of criado.emails.entries()) {
      ultimo = await enviarParte(
        parte.id,
        parte.separador,
        partes[i].map((x) => x.anexo),
      );
      if (ultimo.situacao === 'falhou') break;
    }
    return {
      situacao: ultimo?.situacao ?? 'falhou',
      modo: ultimo?.modo ?? null,
      erro: ultimo?.erro ?? null,
      anexosDeFora: deFora,
    };
  } catch (erro) {
    return falhou(erro instanceof ErroApi ? erro.message : 'Não foi possível enviar o e-mail.');
  }
}

/** E-mail de venda (depois da baixa). Devolve a mensagem de erro, ou null. */
export async function enviarEmailVenda(vendaId: number): Promise<string | null> {
  try {
    const r = await lerResposta(await api.emails.venda.$post({ json: { vendaId } }));
    return r.situacao === 'falhou' ? (r.erro ?? 'O e-mail de venda não saiu.') : null;
  } catch (erro) {
    return erro instanceof Error ? erro.message : 'O e-mail de venda não saiu.';
  }
}

/** E-mail de reabertura (depois de reabrir). Devolve a mensagem de erro, ou null. */
export async function enviarEmailReabertura(notas: number[]): Promise<string | null> {
  try {
    const r = await lerResposta(await api.emails.reabertura.$post({ json: { notas } }));
    return r.situacao === 'falhou' ? (r.erro ?? 'O e-mail de reabertura não saiu.') : null;
  } catch (erro) {
    return erro instanceof Error ? erro.message : 'O e-mail de reabertura não saiu.';
  }
}
