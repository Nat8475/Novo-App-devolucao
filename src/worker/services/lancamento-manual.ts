import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { formatarCnpj } from '@/shared/cnpj';
import { cadastroIncompleto } from '@/shared/fornecedores';
import { partesDaChave } from '@/shared/nfe/chave-acesso';
import { codigoLancamento, statusAoLancar, type DadosLancamentoManual } from '@/shared/notas';
import { formatarDiaHora } from '@/shared/formatacao';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { arquivos, fornecedores, lancamentos, notas, usuarios } from '../db/schema';
import { validarCampos } from './campos-personalizados';
import { conferirArquivosEnviados, type ResultadoLancamento } from './lancamento';
import { emitirWebhook, eventosPorNota } from './webhooks';

type Usuario = { id: number; email: string; nome: string };

/**
 * Lançamento manual (requisitos §7.1): sem XML, com os dados digitados e o fornecedor do
 * cadastro. A nota fica marcada como "lançada manualmente". O bloqueio de duplicidade vale
 * pela chave ou, sem ela, por número + série + emitente (na NFD, o CNPJ emissor da Havan).
 */
export async function lancarManual(
  db: Db,
  dados: DadosLancamentoManual,
  usuario: Usuario,
): Promise<ResultadoLancamento> {
  const falha = (erro: string) => ({ ok: false, status: 422, erro, chave: dados.chave }) as const;

  const fornecedor = await db
    .select({
      id: fornecedores.id,
      cnpj: fornecedores.cnpj,
      razaoSocial: fornecedores.razaoSocial,
      ativo: fornecedores.ativo,
      filialId: fornecedores.filialId,
      emails: fornecedores.emails,
    })
    .from(fornecedores)
    .where(eq(fornecedores.id, dados.fornecedorId))
    .get();
  if (!fornecedor) return falha('Fornecedor não encontrado. Escolha de novo no cadastro.');
  if (!fornecedor.ativo) {
    return falha('Este fornecedor está inativo. Reative o cadastro antes de lançar.');
  }

  const rejeicao = dados.tipo === 'rejeicao';
  const { cnpjEmissorNfd } = await lerConfiguracao(db, 'classificacaoNotas');

  // Emitente: na rejeição, o fornecedor; na NFD, a Havan, sempre pelo mesmo CNPJ (decidido).
  const cnpjEmitente = rejeicao ? fornecedor.cnpj : cnpjEmissorNfd;
  if (dados.chave && partesDaChave(dados.chave).cnpjEmitente !== cnpjEmitente) {
    return falha(
      rejeicao
        ? 'Na rejeição a chave é da NF de venda: o CNPJ dela tem de ser o do fornecedor.'
        : `A chave não é de uma NFD da Havan (CNPJ ${formatarCnpj(cnpjEmissorNfd)}). Confira a chave ou o tipo.`,
    );
  }

  // Bloqueio de duplicidade: pela chave ou por nº + série + emitente.
  const porNumero = and(
    eq(notas.numero, dados.numero),
    eq(notas.serie, dados.serie),
    eq(notas.cnpjEmitente, cnpjEmitente),
  );
  const duplicada = await db
    .select({
      chave: notas.chave,
      numero: notas.numero,
      criadoEm: notas.criadoEm,
      excluidoEm: notas.excluidoEm,
      nome: usuarios.nome,
      email: usuarios.email,
    })
    .from(notas)
    .innerJoin(usuarios, eq(usuarios.id, notas.criadoPor))
    .where(dados.chave ? or(eq(notas.chave, dados.chave), porNumero) : porNumero)
    .get();
  if (duplicada) {
    const por = duplicada.nome || duplicada.email;
    return {
      ok: false,
      status: 409,
      erro: duplicada.excluidoEm
        ? `A nota ${duplicada.numero.toLocaleString('pt-BR')} está na lixeira. Restaure-a na Lixeira para usá-la de novo.`
        : `A nota ${duplicada.numero.toLocaleString('pt-BR')} já foi lançada em ${formatarDiaHora(duplicada.criadoEm)} por ${por}.`,
      duplicadas: [
        {
          chave: duplicada.chave,
          numero: duplicada.numero,
          lancadaEm: duplicada.criadoEm.getTime(),
          por,
          naLixeira: Boolean(duplicada.excluidoEm),
        },
      ],
    };
  }

  const problemaArquivos = await conferirArquivosEnviados(db, usuario.id, [dados]);
  if (problemaArquivos) return falha(problemaArquivos.erro);

  // Lançar pelo formulário é salvar: o obrigatório vale aqui (como na transferência).
  const campos = await validarCampos(db, 'nota', dados.camposPersonalizados);
  if (!campos.ok) return falha(campos.erro);

  const lancamento = await db
    .insert(lancamentos)
    .values({ usuarioId: usuario.id })
    .returning({ id: lancamentos.id })
    .get();
  const codigo = codigoLancamento(lancamento.id);
  const status = statusAoLancar(dados.tipo);
  const valorCentavos = Math.round(dados.valorTotal * 100);

  const valores = {
    lancamentoId: lancamento.id,
    chave: dados.chave || null,
    documento: rejeicao ? ('nf-venda' as const) : ('nfd' as const),
    tipo: dados.tipo,
    status,
    numero: dados.numero,
    serie: dados.serie,
    emissao: new Date(`${dados.emissao}T12:00:00-03:00`),
    cnpjEmitente,
    fornecedorId: fornecedor.id,
    nfOrigem: rejeicao
      ? {
          chave: dados.chave || null,
          numero: dados.numero,
          serie: dados.serie,
          cnpjEmitente: fornecedor.cnpj,
        }
      : dados.nfOrigem
        ? { chave: null, numero: dados.nfOrigem, serie: null, cnpjEmitente: fornecedor.cnpj }
        : null,
    motivo: dados.motivo,
    itens: dados.itens.map((item) => ({
      codigo: '',
      descricao: item.descricao,
      variacao: '',
      quantidade: item.quantidade,
      unidade: '',
      valor: item.valor,
    })),
    volumes: dados.volumes,
    pesoBruto: dados.pesoBruto,
    valorCentavos,
    pallets: dados.pallets,
    observacoes: dados.observacoes,
    camposPersonalizados: campos.valores,
    manual: true,
    criadoPor: usuario.id,
  };

  const idsArquivos = [...dados.fotos, ...dados.comunicados];
  let notaId: number;
  try {
    const [[inserida]] = await db.batch([
      db.insert(notas).values(valores).returning({ id: notas.id }),
      ...(idsArquivos.length
        ? [
            db
              .update(arquivos)
              .set({
                notaId: sql`(select ${notas.id} from ${notas} where ${notas.lancamentoId} = ${lancamento.id})`,
              })
              .where(inArray(arquivos.id, idsArquivos)),
          ]
        : []),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'lancamento.manual',
        entidade: 'lancamento',
        entidadeId: String(lancamento.id),
        depois: { codigo, ...valores, itens: valores.itens.length },
      }),
    ]);
    notaId = inserida.id;
  } catch (erro) {
    await db.delete(lancamentos).where(eq(lancamentos.id, lancamento.id));
    if (String(erro).includes('UNIQUE')) {
      return {
        ok: false,
        status: 409,
        erro: 'Esta nota acabou de ser lançada por outra pessoa.',
        duplicadas: [],
      };
    }
    throw erro;
  }
  await emitirWebhook(
    db,
    usuario,
    await eventosPorNota(db, 'nfd.lancada', [notaId], { lancamento: codigo, manual: true }),
  );

  return {
    ok: true,
    lancamentoId: lancamento.id,
    codigo,
    notas: [
      {
        id: notaId,
        chave: valores.chave,
        numero: dados.numero,
        documento: valores.documento,
        tipo: dados.tipo,
        status,
        valorCentavos,
        fotos: dados.fotos.length,
        fornecedor: {
          id: fornecedor.id,
          razaoSocial: fornecedor.razaoSocial,
          incompleto: cadastroIncompleto(fornecedor),
          novo: false,
        },
      },
    ],
  };
}
