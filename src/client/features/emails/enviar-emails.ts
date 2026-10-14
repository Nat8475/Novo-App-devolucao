import type { TipoAnexoNfd } from '@/shared/emails/envio';
import { dividirEmPartes, paraBase64, parteDeAnexo } from '@/shared/emails/mime';
import { api, ErroApi, lerResposta } from '@/client/lib/api';

/**
 * Envio do e-mail de NFD depois do lançamento (requisitos §7 e §10). Os anexos são montados
 * aqui no navegador (requisitos §18.3): o Worker só junta ao começo da mensagem e repassa ao
 * Gmail, sem estourar o limite de CPU.
 */

export type AnexoPronto = {
  notaId: number;
  tipo: TipoAnexoNfd;
  nome: string;
  contentType: string;
  base64: string;
  /** Tamanho do arquivo (antes do base64). */
  tamanho: number;
};

export type EstadoEmail =
  | { etapa: 'aguardando' | 'preparando' | 'enviando' }
  | {
      etapa: 'concluido';
      situacao: 'enviado' | 'agendado' | 'falhou' | 'enviando';
      modo: 'real' | 'simulado' | null;
      enviadoEm: number | null;
      agendadoPara: number | null;
      erro: string | null;
      /** Id da parte que falhou, para "Tentar de novo" (null quando nem foi criado). */
      emailId: number | null;
      faltasArquivadas: number;
      partes: number;
      /** Anexos que não puderam ser buscados (ex.: DANFE fora do Meu DANFE). */
      anexosDeFora: string[];
    };

export type AnexosDoLancamento = Awaited<ReturnType<typeof buscarAnexos>>;

async function buscarAnexos(lancamentoId: number) {
  return lerResposta(
    await api.emails.nfd.anexos.$get({ query: { lancamento: String(lancamentoId) } }),
  );
}

async function baixar(url: string): Promise<Uint8Array> {
  const resposta = await fetch(url, { credentials: 'same-origin' });
  if (!resposta.ok) throw new Error(String(resposta.status));
  return new Uint8Array(await resposta.arrayBuffer());
}

const nomeArquivoSeguro = (nome: string) => nome.replace(/[\\/:*?"<>|]+/g, '_').slice(-120);

/** Busca e codifica os anexos de cada nota do fornecedor, na ordem das notas. */
export async function prepararAnexos(
  notas: AnexosDoLancamento['fornecedores'][number]['notas'],
): Promise<{ anexos: AnexoPronto[]; deFora: string[] }> {
  const anexos: AnexoPronto[] = [];
  const deFora: string[] = [];
  for (const nota of notas) {
    const prefixo = `${nota.documento === 'nfd' ? 'NFD' : 'NF'}-${nota.numero}`;
    const rotulo = `${nota.documento === 'nfd' ? 'NFD' : 'NF'} ${nota.numero.toLocaleString('pt-BR')}`;
    if (nota.danfe) {
      try {
        const { base64 } = await lerResposta(
          await api.notas[':id'].danfe.$get({ param: { id: String(nota.notaId) } }),
        );
        anexos.push({
          notaId: nota.notaId,
          tipo: 'danfe',
          nome: `${prefixo}-DANFE.pdf`,
          contentType: 'application/pdf',
          base64,
          tamanho: Math.floor((base64.replace(/\s/g, '').length * 3) / 4),
        });
      } catch {
        deFora.push(`DANFE da ${rotulo}`);
      }
    }
    if (nota.xml) {
      try {
        const bytes = await baixar(`/api/notas/${nota.notaId}/xml`);
        anexos.push({
          notaId: nota.notaId,
          tipo: 'xml',
          nome: `${prefixo}.xml`,
          contentType: 'application/xml',
          base64: paraBase64(bytes),
          tamanho: bytes.length,
        });
      } catch {
        deFora.push(`XML da ${rotulo}`);
      }
    }
    const arquivos = [
      ...nota.fotos.map((a, i) => ({
        ...a,
        tipo: 'foto' as const,
        nome: `${prefixo}-foto-${i + 1}.jpg`,
      })),
      ...nota.comunicados.map((a) => ({
        ...a,
        tipo: 'comunicado' as const,
        nome: `${prefixo}-${nomeArquivoSeguro(a.nome)}`,
      })),
    ];
    for (const arquivo of arquivos) {
      try {
        const resposta = await fetch(`/api/arquivos/${arquivo.id}`, { credentials: 'same-origin' });
        if (!resposta.ok) throw new Error(String(resposta.status));
        const bytes = new Uint8Array(await resposta.arrayBuffer());
        anexos.push({
          notaId: nota.notaId,
          tipo: arquivo.tipo,
          nome: arquivo.nome,
          contentType: resposta.headers.get('content-type') ?? 'application/octet-stream',
          base64: paraBase64(bytes),
          tamanho: bytes.length,
        });
      } catch {
        deFora.push(`${arquivo.tipo === 'foto' ? 'Foto' : 'Comunicado'} da ${rotulo}`);
      }
    }
  }
  return { anexos, deFora };
}

type ResultadoParte = {
  id: number;
  parte: number;
  situacao: 'agendado' | 'enviado' | 'falhou' | 'enviando';
  modo: 'real' | 'simulado';
  enviadoEm: number | null;
  agendadoPara: number | null;
  erro: string | null;
  faltasArquivadas: number;
};

/** Manda os anexos de uma parte (corpo cru, já codificado). */
export async function enviarParte(id: number, separador: string, anexos: AnexoPronto[]) {
  const corpo = new Blob(
    anexos.map((a) =>
      parteDeAnexo(separador, { nome: a.nome, tipo: a.contentType, base64: a.base64 }),
    ),
    { type: 'application/octet-stream' },
  );
  const resposta = await fetch(`/api/emails/${id}/anexos`, {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/octet-stream' },
    body: corpo,
  });
  return lerResposta(resposta as Response & { json(): Promise<ResultadoParte | { erro: string }> });
}

/**
 * Cria e envia (ou agenda) o e-mail de cada fornecedor do lançamento, um de cada vez.
 * `aoMudar` recebe o andamento de cada fornecedor.
 */
export async function enviarEmailsDoLancamento(
  lancamentoId: number,
  agendadoPara: number | null,
  aoMudar: (fornecedorId: number, estado: EstadoEmail) => void,
): Promise<void> {
  let dados: AnexosDoLancamento;
  try {
    dados = await buscarAnexos(lancamentoId);
  } catch (erro) {
    throw erro instanceof ErroApi ? erro : new Error('Não foi possível preparar os e-mails.');
  }
  await enviarPorFornecedor(
    dados.fornecedores,
    dados.limiteAnexosMb,
    () => ({ lancamentoId, agendadoPara }),
    aoMudar,
  );
}

/** Grupo de notas de um fornecedor com o que vai anexado em cada uma. */
type GrupoParaEnvio = AnexosDoLancamento['fornecedores'][number];

/**
 * Cria e envia (ou agenda) o e-mail de cada fornecedor, um de cada vez. `pedido` completa o
 * corpo do `POST /api/emails/nfd` de cada fornecedor (lançamento ou notas escolhidas).
 */
export async function enviarPorFornecedor(
  grupos: GrupoParaEnvio[],
  limiteAnexosMb: number,
  pedido: (fornecedorId: number) => {
    lancamentoId?: number;
    notaIds?: number[];
    agendadoPara: number | null;
    mensagem?: string;
    reenviar?: boolean;
    responderA?: number | null;
  },
  aoMudar: (fornecedorId: number, estado: EstadoEmail) => void,
): Promise<void> {
  for (const fornecedor of grupos) aoMudar(fornecedor.fornecedorId, { etapa: 'aguardando' });

  for (const fornecedor of grupos) {
    const id = fornecedor.fornecedorId;
    const falhou = (erro: string, emailId: number | null = null, deFora: string[] = []) =>
      aoMudar(id, {
        etapa: 'concluido',
        situacao: 'falhou',
        modo: null,
        enviadoEm: null,
        agendadoPara: null,
        erro,
        emailId,
        faltasArquivadas: 0,
        partes: 1,
        anexosDeFora: deFora,
      });
    try {
      aoMudar(id, { etapa: 'preparando' });
      const { anexos, deFora } = await prepararAnexos(fornecedor.notas);
      const partes = dividirEmPartes(anexos, limiteAnexosMb * 1024 * 1024);

      let criado;
      try {
        criado = await lerResposta(
          await api.emails.nfd.$post({
            json: {
              lancamentoId: null,
              notaIds: [],
              mensagem: '',
              reenviar: false,
              responderA: null,
              ...pedido(id),
              fornecedorId: id,
              partes: partes.map((p) => ({
                anexos: p.map(({ notaId, tipo }) => ({ notaId, tipo })),
              })),
            },
          }),
        );
      } catch (erro) {
        falhou(
          erro instanceof ErroApi ? erro.message : 'Não foi possível criar o e-mail.',
          null,
          deFora,
        );
        continue;
      }

      aoMudar(id, { etapa: 'enviando' });
      let ultimo: ResultadoParte | null = null;
      let faltasArquivadas = 0;
      for (const [i, parte] of criado.emails.entries()) {
        try {
          ultimo = await enviarParte(parte.id, parte.separador, partes[i]);
        } catch (erro) {
          falhou(
            erro instanceof ErroApi ? erro.message : 'Não foi possível enviar os anexos.',
            null,
            deFora,
          );
          ultimo = null;
          break;
        }
        faltasArquivadas += ultimo.faltasArquivadas;
        if (ultimo.situacao === 'falhou') break;
      }
      if (!ultimo) continue;
      aoMudar(id, {
        etapa: 'concluido',
        situacao: ultimo.situacao,
        modo: ultimo.modo,
        enviadoEm: ultimo.enviadoEm,
        agendadoPara: ultimo.agendadoPara,
        erro: ultimo.erro,
        emailId: ultimo.situacao === 'falhou' ? ultimo.id : null,
        faltasArquivadas,
        partes: criado.emails.length,
        anexosDeFora: deFora,
      });
    } catch {
      falhou('Não foi possível enviar o e-mail. Tente de novo.');
    }
  }
}

/** Tenta de novo o envio que falhou, com a mensagem guardada no servidor. */
export async function tentarDeNovo(emailId: number) {
  return lerResposta(await api.emails[':id'].enviar.$post({ param: { id: String(emailId) } }));
}
