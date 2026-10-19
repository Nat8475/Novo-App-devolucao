import { eq } from 'drizzle-orm';
import type { TipoEmail } from '@/shared/emails/envio';
import {
  gerarSeparador,
  inicioDaMensagem,
  paraBase64,
  type ImagemEmbutida,
} from '@/shared/emails/mime';
import type { EmailMontado } from '@/shared/emails/modelo-nfd';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { emails, emailsNotas, usuarios } from '../db/schema';
import { ambienteDeTestes, LOGO, messageIdDaRaiz, type EnvEmails } from './emails-nfd';
import { MENSAGENS_FALHA_GMAIL, prepararGmail } from './gmail';

/**
 * Peças comuns aos e-mails da Fase 2 (transferência e respostas, venda, reabertura): como o
 * Gmail está neste ambiente, para quem vai de fato e a gravação das mensagens (uma linha por
 * parte), no mesmo formato do e-mail de NFD. Os anexos chegam depois, do navegador
 * (`receberAnexos`), e o envio é o mesmo (`enviarEmail`).
 */

export type Usuario = { id: number; email: string; nome: string };

export type Contas = Awaited<ReturnType<typeof prepararContas>>;

/** Gmail, configuração do remetente e se é ambiente de testes. */
export async function prepararContas(
  db: Db,
  env: EnvEmails,
  local: boolean,
  fetcher: typeof fetch = fetch,
) {
  const [gmail, configGmail, { modelo }] = await Promise.all([
    prepararGmail(db, env, local, fetcher),
    lerConfiguracao(db, 'gmail'),
    lerConfiguracao(db, 'emailNfd'),
  ]);
  return { gmail, configGmail, testes: ambienteDeTestes(env, local), rodape: modelo.rodape };
}

/**
 * Para quem vai de fato: no ambiente de testes, só para os endereços do cartão do Gmail (sem
 * nenhum, o envio é simulado); os destinatários reais ficam guardados.
 */
export function destinos(contas: Contas, para: string[], copia: string[]) {
  const reais = [...para, ...copia];
  let modo: 'real' | 'simulado' = contas.gmail.modo === 'real' ? 'real' : 'simulado';
  if (contas.testes) {
    const redirecionado = contas.configGmail.destinosAmbienteTestes;
    if (!redirecionado.length) modo = 'simulado';
    return { para: redirecionado, copia: [] as string[], reais, modo };
  }
  return { para, copia, reais, modo };
}

/** A assinatura do usuário em imagem (null = sem imagem) e o logo, para embutir. */
export async function imagensDoUsuario(db: Db, env: EnvEmails, usuarioId: number) {
  const autor = await db
    .select({ assinaturaArquivo: usuarios.assinaturaArquivo })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .get();
  const imagens: ImagemEmbutida[] = [LOGO];
  if (autor?.assinaturaArquivo) {
    const objeto = await env.ARQUIVOS.get(autor.assinaturaArquivo);
    if (objeto) {
      imagens.push({
        cid: 'assinatura',
        tipo: objeto.httpMetadata?.contentType ?? 'image/png',
        nome: 'assinatura.png',
        base64: paraBase64(new Uint8Array(await objeto.arrayBuffer())),
      });
    }
  }
  return {
    embutidas: imagens,
    enderecos: {
      logo: 'cid:logo',
      assinatura: imagens.length > 1 ? 'cid:assinatura' : null,
    },
  };
}

export type ParteNova = {
  montado: EmailMontado;
  anexos: { fotos: number; comunicados: number; danfes: number; xmls: number };
};

/**
 * Grava as partes do e-mail (situação `montando`, ou `falhou` com o motivo) e o começo de cada
 * mensagem no R2. `conversa` = e-mail anterior a que a parte 1 responde (mesma conversa).
 */
export async function gravarMensagens(
  db: Db,
  env: EnvEmails,
  m: {
    tipo: TipoEmail;
    transferenciaId?: number | null;
    fornecedorId?: number | null;
    notaIds: number[];
    conversa: { id: number; messageId: string } | null;
    partes: ParteNova[];
    para: string[];
    copia: string[];
    reais: string[];
    modo: 'real' | 'simulado';
    agendadoPara: number | null;
    falhaInicial: string | null;
  },
  contas: Contas,
  imagens: ImagemEmbutida[],
  usuario: Usuario,
) {
  const remetente = contas.gmail.conta ?? 'envio@rms-transben.invalid';
  const dominio = remetente.split('@')[1];
  const raizConversa = m.conversa ? await messageIdDaRaiz(db, m.conversa.id) : null;
  const criados: { id: number; parte: number; separador: string; messageId: string }[] = [];
  for (const [i, parte] of m.partes.entries()) {
    const numero = i + 1;
    const separador = gerarSeparador();
    const messageId = `<rms.${crypto.randomUUID()}@${dominio}>`;
    const linha = await db
      .insert(emails)
      .values({
        tipo: m.tipo,
        transferenciaId: m.transferenciaId ?? null,
        fornecedorId: m.fornecedorId ?? null,
        principalId: criados[0]?.id ?? m.conversa?.id ?? null,
        parte: numero,
        totalPartes: m.partes.length,
        assunto: parte.montado.assunto,
        para: m.para,
        copia: m.copia,
        destinatariosReais: contas.testes ? m.reais : null,
        modo: m.modo,
        situacao: m.falhaInicial ? 'falhou' : 'montando',
        erro: m.falhaInicial,
        agendadoPara: m.agendadoPara != null ? new Date(m.agendadoPara) : null,
        anexos: parte.anexos,
        separador,
        messageId,
        criadoPor: usuario.id,
      })
      .returning({ id: emails.id })
      .get();
    criados.push({ id: linha.id, parte: numero, separador, messageId });
    // O D1 aceita até 100 parâmetros por comando.
    for (let j = 0; j < m.notaIds.length; j += 40) {
      await db
        .insert(emailsNotas)
        .values(m.notaIds.slice(j, j + 40).map((notaId) => ({ emailId: linha.id, notaId })));
    }
    await env.ARQUIVOS.put(`emails/${linha.id}/corpo.html`, parte.montado.html, {
      httpMetadata: { contentType: 'text/html; charset=utf-8' },
    });
    if (!m.falhaInicial) {
      const inicio = inicioDaMensagem(
        {
          de: { nome: contas.configGmail.nomeRemetente, email: remetente },
          para: m.para,
          copia: m.copia,
          assunto: parte.montado.assunto,
          messageId,
          emResposta: numero > 1 ? criados[0].messageId : (m.conversa?.messageId ?? null),
          raiz: raizConversa ?? criados[0].messageId,
        },
        { texto: parte.montado.texto, html: parte.montado.html, imagens },
        separador,
      );
      await env.ARQUIVOS.put(`emails/${linha.id}/inicio.eml`, inicio);
    }
  }
  return criados.map(({ id, parte, separador }) => ({ id, parte, separador }));
}

/** Motivo de falha já na criação (Gmail não configurado ou sem destinatários). */
export function falhaInicial(contas: Contas, para: string[], semDestinatarios: string) {
  if (contas.gmail.modo === 'nao-configurado') return MENSAGENS_FALHA_GMAIL['nao-configurado'];
  if (!contas.testes && !para.length) return semDestinatarios;
  return null;
}
