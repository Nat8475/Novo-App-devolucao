import { and, desc, eq, gt } from 'drizzle-orm';
import { cadastroIncompleto } from '@/shared/fornecedores';
import { conferirChave, MENSAGENS_CHAVE, normalizarChave } from '@/shared/nfe/chave-acesso';
import { ErroLeituraXml, lerXmlNota, type NotaLida } from '@/shared/nfe/ler-xml';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { consultasMeuDanfe, filiais, fornecedores, notas, usuarios, xmlsNotas } from '../db/schema';
import { notasJaEnviadas } from './emails-nfd';
import type { ClienteMeuDanfe, RespostaMeuDanfe } from './meu-danfe';

/** Intervalo mínimo entre consultas da mesma chave no Meu DANFE (requisitos §4). */
const INTERVALO_MESMA_CHAVE = 2_000;

/** Tamanho máximo do XML aceito (as NF-e reais têm dezenas de KB). */
export const TAMANHO_MAXIMO_XML = 2 * 1024 * 1024;

export type FornecedorDaNota = {
  id: number;
  razaoSocial: string;
  incompleto: boolean;
  filial: { codigo: string; nome: string } | null;
} | null;

/**
 * Nota com a mesma chave já lançada (bloqueio de duplicidade; requisitos §7), com o último
 * e-mail de NFD dela, se houve (requisitos §7, passo 4: avisar o e-mail já enviado).
 */
export type NotaJaLancada = {
  id: number;
  lancadaEm: number;
  por: string;
  /** A nota está na lixeira: para lançar de novo, restaure-a (requisitos §14). */
  naLixeira?: boolean;
  email?: { situacao: 'enviado' | 'agendado' | 'enviando'; quando: number; por: string } | null;
} | null;

export type ResultadoLeitura =
  | {
      situacao: 'lida';
      origem: 'banco' | 'meu-danfe' | 'upload';
      nota: NotaLida;
      /** Cadastro existente pelo CNPJ (null = fornecedor novo, criado no lançamento). */
      fornecedor: FornecedorDaNota;
      jaLancada: NotaJaLancada;
    }
  | { situacao: 'processando'; mensagem: string }
  | { situacao: 'nao-encontrada'; mensagem: string }
  | { situacao: 'erro'; status: 400 | 402 | 422 | 429 | 502 | 503; mensagem: string };

const MENSAGENS_FALHA = {
  'chave-api': {
    status: 503,
    mensagem:
      'A chave da API do Meu DANFE é inválida ou foi substituída. Avise o administrador; enquanto isso, envie o XML ou use o lançamento manual.',
  },
  'nao-configurado': {
    status: 503,
    mensagem:
      'O Meu DANFE ainda não está configurado (Painel Admin › Integrações). Envie o XML da nota ou use o lançamento manual.',
  },
  'sem-saldo': {
    status: 402,
    mensagem:
      'O Meu DANFE está sem saldo para buscar notas novas. Avise o administrador; enquanto isso, envie o XML ou use o lançamento manual.',
  },
  indisponivel: {
    status: 502,
    mensagem: 'O Meu DANFE não respondeu. Tente de novo em instantes, ou envie o XML da nota.',
  },
  limite: {
    status: 429,
    mensagem: 'Muitas consultas seguidas ao Meu DANFE. Aguarde alguns segundos e tente de novo.',
  },
} as const;

/**
 * Lê uma nota pela chave de acesso (requisitos §4 e §7):
 * 1. confere a chave; 2. usa o XML já guardado, se houver (nunca consulta duas vezes);
 * 3. pede o XML ao Meu DANFE (grátis); 4. se não estiver na conta, busca na SEFAZ (paga).
 */
export async function lerNotaPorChave(
  db: Db,
  cliente: ClienteMeuDanfe,
  chaveDigitada: string,
  /** null na tarefa agendada (busca do XML das notas manuais). */
  usuarioId: number | null,
  agora = Date.now(),
): Promise<ResultadoLeitura> {
  const problema = conferirChave(chaveDigitada);
  if (problema) return { situacao: 'erro', status: 400, mensagem: MENSAGENS_CHAVE[problema] };
  const chave = normalizarChave(chaveDigitada);

  const guardado = await db
    .select({ xml: xmlsNotas.xml })
    .from(xmlsNotas)
    .where(eq(xmlsNotas.chave, chave))
    .get();
  if (guardado) return montarResultado(db, guardado.xml, 'banco');

  // Respeita o intervalo entre consultas da mesma chave.
  const recente = await db
    .select({ id: consultasMeuDanfe.id })
    .from(consultasMeuDanfe)
    .where(
      and(
        eq(consultasMeuDanfe.chave, chave),
        gt(consultasMeuDanfe.realizadaEm, new Date(agora - INTERVALO_MESMA_CHAVE)),
      ),
    )
    .get();
  if (recente) {
    return { situacao: 'processando', mensagem: 'Consultando o Meu DANFE…' };
  }

  const registrar = (
    operacao: 'obter-xml' | 'buscar-sefaz',
    r: RespostaMeuDanfe,
    cobrada = false,
  ) =>
    db.insert(consultasMeuDanfe).values({
      chave,
      operacao,
      resultado:
        r.tipo === 'xml'
          ? 'xml'
          : r.tipo === 'andamento'
            ? r.andamento
            : r.tipo === 'falha'
              ? r.falha
              : r.tipo,
      cobrada,
      realizadaEm: new Date(agora),
      usuarioId,
    });

  let resposta = await cliente.obterXml(chave);
  await registrar('obter-xml', resposta);

  if (resposta.tipo === 'nao-esta-na-conta') {
    const jaCobrada = await db
      .select({ id: consultasMeuDanfe.id })
      .from(consultasMeuDanfe)
      .where(and(eq(consultasMeuDanfe.chave, chave), eq(consultasMeuDanfe.cobrada, true)))
      .orderBy(desc(consultasMeuDanfe.realizadaEm))
      .get();
    const busca = await cliente.buscarNaSefaz(chave);
    // Cobrada: a primeira busca da chave que teve resposta (a simulada não custa nada).
    await registrar(
      'buscar-sefaz',
      busca,
      busca.tipo === 'andamento' && !jaCobrada && !cliente.simulado,
    );

    if (busca.tipo === 'andamento') {
      if (busca.andamento === 'OK') {
        resposta = await cliente.obterXml(chave);
        await registrar('obter-xml', resposta);
        if (resposta.tipo !== 'xml') {
          return { situacao: 'processando', mensagem: 'Nota encontrada; buscando o XML…' };
        }
      } else if (busca.andamento === 'WAITING' || busca.andamento === 'SEARCHING') {
        return { situacao: 'processando', mensagem: 'Buscando a nota na SEFAZ…' };
      } else if (busca.andamento === 'NOT_FOUND') {
        return {
          situacao: 'nao-encontrada',
          mensagem: cliente.simulado
            ? 'Meu DANFE em modo simulado: só as notas de exemplo são encontradas. Para consultar de verdade, cadastre a chave em Painel Admin › Integrações.'
            : 'Nota não encontrada na SEFAZ. Confira a chave, envie o XML ou use o lançamento manual.',
        };
      } else {
        return {
          situacao: 'erro',
          status: 502,
          mensagem: 'A SEFAZ não respondeu à busca. Tente de novo em instantes, ou envie o XML.',
        };
      }
    } else {
      resposta = busca;
    }
  }

  if (resposta.tipo === 'falha') return { situacao: 'erro', ...MENSAGENS_FALHA[resposta.falha] };
  if (resposta.tipo !== 'xml') {
    return { situacao: 'erro', ...MENSAGENS_FALHA.indisponivel };
  }

  const resultado = await montarResultado(db, resposta.xml, 'meu-danfe');
  if (resultado.situacao === 'lida') {
    await db
      .insert(xmlsNotas)
      .values({ chave, xml: resposta.xml, origem: 'meu-danfe', obtidoPor: usuarioId })
      .onConflictDoNothing();
  }
  return resultado;
}

/** Lê um XML enviado pelo usuário (alternativa sempre disponível; requisitos §4). */
export async function lerNotaPorXml(
  db: Db,
  xml: string,
  usuarioId: number,
): Promise<ResultadoLeitura> {
  if (xml.length > TAMANHO_MAXIMO_XML) {
    return {
      situacao: 'erro',
      status: 422,
      mensagem: 'O arquivo é grande demais para ser um XML de NF-e.',
    };
  }
  const resultado = await montarResultado(db, xml, 'upload');
  if (resultado.situacao === 'lida') {
    await db
      .insert(xmlsNotas)
      .values({ chave: resultado.nota.chave, xml, origem: 'upload', obtidoPor: usuarioId })
      .onConflictDoNothing();
  }
  return resultado;
}

async function montarResultado(
  db: Db,
  xml: string,
  origem: 'banco' | 'meu-danfe' | 'upload',
): Promise<ResultadoLeitura> {
  let nota: NotaLida;
  try {
    nota = lerXmlNota(xml, await lerConfiguracao(db, 'classificacaoNotas'));
  } catch (erro) {
    if (erro instanceof ErroLeituraXml) {
      return { situacao: 'erro', status: 422, mensagem: erro.message };
    }
    throw erro;
  }
  const [fornecedor, jaLancada] = await Promise.all([
    db
      .select({
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        filialId: fornecedores.filialId,
        emails: fornecedores.emails,
        filialCodigo: filiais.codigo,
        filialNome: filiais.nome,
      })
      .from(fornecedores)
      .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
      .where(eq(fornecedores.cnpj, nota.fornecedor.cnpj))
      .get(),
    buscarNotaLancada(db, nota.chave),
  ]);
  return {
    situacao: 'lida',
    origem,
    nota,
    fornecedor: fornecedor
      ? {
          id: fornecedor.id,
          razaoSocial: fornecedor.razaoSocial,
          incompleto: cadastroIncompleto(fornecedor),
          filial: fornecedor.filialCodigo
            ? { codigo: fornecedor.filialCodigo, nome: fornecedor.filialNome! }
            : null,
        }
      : null,
    jaLancada,
  };
}

/** A nota com esta chave, se já foi lançada: quando e por quem. */
export async function buscarNotaLancada(db: Db, chave: string): Promise<NotaJaLancada> {
  const nota = await db
    .select({
      id: notas.id,
      criadoEm: notas.criadoEm,
      excluidoEm: notas.excluidoEm,
      nome: usuarios.nome,
      email: usuarios.email,
    })
    .from(notas)
    .innerJoin(usuarios, eq(usuarios.id, notas.criadoPor))
    .where(eq(notas.chave, chave))
    .get();
  if (!nota) return null;
  const [email] = await notasJaEnviadas(db, [nota.id]);
  return {
    id: nota.id,
    lancadaEm: nota.criadoEm.getTime(),
    por: nota.nome || nota.email,
    naLixeira: Boolean(nota.excluidoEm),
    email: email
      ? {
          situacao: email.situacao as 'enviado' | 'agendado' | 'enviando',
          quando: email.quando,
          por: email.por,
        }
      : null,
  };
}
