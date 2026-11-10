import { Hono } from 'hono';
import { and, asc, eq, or } from 'drizzle-orm';
import { somenteDigitos } from '@/shared/cnpj';
import { cadastroIncompleto } from '@/shared/fornecedores';
import { lancamentoManualSchema, lancamentoSchema } from '@/shared/notas';
import { contemTexto, criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { exigirPermissao } from '../middleware/sessao';
import { filiais, fornecedores } from '../db/schema';
import { lancarNotas, motivosDeRejeicao, notasLancadasHoje } from '../services/lancamento';
import { enderecoLocal, prepararGmail } from '../services/gmail';
import { lancarManual } from '../services/lancamento-manual';
import { prepararMeuDanfe } from '../services/meu-danfe';
import { notificarNfdNova } from '../services/notificacoes';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Lançamento de NFDs e rejeições (requisitos §7; rodada 3a). */
export const rotasLancamentos = new Hono<AppEnv>()
  .use(exigirPermissao('lancarNfd', 'lancamentoManual'))

  /** Notas lançadas hoje (tela inicial do lançamento). */
  .get('/hoje', async (c) => c.json({ notas: await notasLancadasHoje(criarDb(c.env.DB)) }))

  /**
   * Configurações que a tela de lançamento usa: carimbo e tamanho das fotos, e o e-mail de NFD
   * (modo de envio, anexos, modelo e como o Gmail está neste ambiente).
   */
  .get('/config', async (c) => {
    const db = criarDb(c.env.DB);
    const local = enderecoLocal(c.req.url);
    const [fotos, emailNfd, gmail, configGmail, meuDanfe] = await Promise.all([
      lerConfiguracao(db, 'fotos'),
      lerConfiguracao(db, 'emailNfd'),
      prepararGmail(db, c.env, local),
      lerConfiguracao(db, 'gmail'),
      prepararMeuDanfe(db, c.env, c.req.url),
    ]);
    return c.json({
      fotos,
      emailNfd,
      envio: {
        modo: gmail.modo,
        /** O PDF do DANFE só vem com o Meu DANFE de verdade. */
        danfeDisponivel: Boolean(meuDanfe.cliente.obterDanfe),
        /** Ambiente de testes: para onde os e-mails vão (vazio = não saem). */
        ambienteTestes:
          c.env.AMBIENTE === 'testes' || local ? configGmail.destinosAmbienteTestes : null,
      },
    });
  })

  /** Motivos de rejeição já usados, com a quantidade de notas. */
  .get('/motivos-rejeicao', async (c) =>
    c.json({ motivos: await motivosDeRejeicao(criarDb(c.env.DB)) }),
  )

  /**
   * Fornecedores ativos para o lançamento manual, por nome, CNPJ ou código Havan
   * (quem só lança não precisa da permissão de consulta dos cadastros).
   */
  .get('/fornecedores', async (c) => {
    const busca = (c.req.query('busca') ?? '').trim();
    const digitos = somenteDigitos(busca);
    if (busca.length < 2) return c.json({ fornecedores: [] });
    const linhas = await criarDb(c.env.DB)
      .select({
        id: fornecedores.id,
        cnpj: fornecedores.cnpj,
        razaoSocial: fornecedores.razaoSocial,
        filialId: fornecedores.filialId,
        emails: fornecedores.emails,
        filial: filiais.nome,
      })
      .from(fornecedores)
      .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
      .where(
        and(
          eq(fornecedores.ativo, true),
          or(
            contemTexto(fornecedores.razaoSocial, busca),
            digitos.length >= 3 ? contemTexto(fornecedores.cnpj, digitos) : undefined,
            digitos.length >= 3 ? contemTexto(fornecedores.codigoHavan, digitos) : undefined,
          ),
        ),
      )
      .orderBy(asc(fornecedores.razaoSocial))
      .limit(20)
      .all();
    return c.json({
      fornecedores: linhas.map(({ filialId, emails, ...f }) => ({
        ...f,
        incompleto: cadastroIncompleto({ filialId, emails }),
      })),
    });
  })

  .post(
    '/manual',
    exigirPermissao('lancamentoManual'),
    validarJson(lancamentoManualSchema),
    async (c) => {
      const resultado = await lancarManual(
        criarDb(c.env.DB),
        c.req.valid('json'),
        c.get('usuario')!,
      );
      if (!resultado.ok) {
        const { ok: _ok, status, ...corpo } = resultado;
        return c.json(corpo, status);
      }
      const { ok: _ok, ...corpo } = resultado;
      await notificarNfdNova(c.env, {
        lancamentoId: corpo.lancamentoId,
        quantidade: corpo.notas.length,
        autor: c.get('usuario')!,
      });
      return c.json(corpo, 201);
    },
  )

  .post('/', exigirPermissao('lancarNfd'), validarJson(lancamentoSchema), async (c) => {
    const resultado = await lancarNotas(criarDb(c.env.DB), c.req.valid('json'), c.get('usuario')!);
    if (!resultado.ok) {
      const { ok: _ok, status, ...corpo } = resultado;
      return c.json(corpo, status);
    }
    const { ok: _ok, ...corpo } = resultado;
    await notificarNfdNova(c.env, {
      lancamentoId: corpo.lancamentoId,
      quantidade: corpo.notas.length,
      autor: c.get('usuario')!,
    });
    return c.json(corpo, 201);
  });
