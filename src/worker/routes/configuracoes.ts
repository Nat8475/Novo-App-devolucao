import { inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  configuracoesSchema,
  resolverConfiguracao,
  type ChaveConfiguracao,
  type Configuracao,
} from '@/shared/configuracoes';
import { empresasEmUso, type UsoEmpresas } from '@/shared/empresas-emissoras';
import { IMAGENS_IDENTIDADE } from '@/shared/identidade';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { gravarConfiguracao, lerConfiguracao } from '../db/configuracoes';
import { empresasEmissoras } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';

function ehChave(valor: string): valor is ChaveConfiguracao {
  return Object.hasOwn(configuracoesSchema, valor);
}

/** Conferências que dependem do banco, por chave (além da validação do schema). */
const conferencias: Partial<
  Record<ChaveConfiguracao, (db: Db, valor: never) => Promise<string | null>>
> = {
  documentosEmpresas: async (db, uso: UsoEmpresas) => {
    const ids = empresasEmUso(uso);
    if (!ids.length) return null;
    const existentes = await db
      .select({ id: empresasEmissoras.id })
      .from(empresasEmissoras)
      .where(inArray(empresasEmissoras.id, ids));
    return existentes.length === ids.length ? null : 'Empresa emissora não encontrada.';
  },
};

/**
 * Configurações do Painel Admin (requisitos §2 e §17): lê com os padrões preenchidos e grava
 * só valores válidos, com auditoria. Exige "Painel Admin (configurações)".
 */
export const rotasConfiguracoes = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/:chave', async (c) => {
    const chave = c.req.param('chave');
    if (!ehChave(chave)) return c.json({ erro: 'Configuração não encontrada.' }, 404);
    return c.json({ valor: await lerConfiguracao(criarDb(c.env.DB), chave) });
  })

  // O corpo é validado abaixo pelo schema da chave; aqui só fica tipado para o cliente.
  .put(
    '/:chave',
    validator('json', (valor) => valor as Record<string, unknown>),
    async (c) => {
      const chave = c.req.param('chave');
      if (!ehChave(chave)) return c.json({ erro: 'Configuração não encontrada.' }, 404);

      const resultado = configuracoesSchema[chave].safeParse(c.req.valid('json'));
      if (!resultado.success) {
        return c.json({ erro: resultado.error.issues[0]?.message ?? 'Valor inválido.' }, 400);
      }
      const valor = resolverConfiguracao(chave, resultado.data);
      const db = criarDb(c.env.DB);
      const problema = await conferencias[chave]?.(db, valor as never);
      if (problema) return c.json({ erro: problema }, 400);

      const quem = c.get('usuario')!;
      const antes = await lerConfiguracao(db, chave);
      await db.batch([
        gravarConfiguracao(db, chave, valor, quem.id),
        registrarAuditoria(db, {
          usuarioId: quem.id,
          usuarioEmail: quem.email,
          usuarioNome: quem.nome,
          acao: 'configuracao.alterada',
          entidade: 'configuracao',
          entidadeId: chave,
          antes,
          depois: valor,
          ip: c.req.header('cf-connecting-ip') ?? null,
        }),
      ]);
      // Papel timbrado trocado ou retirado: a imagem anterior não é mais usada.
      if (chave === 'documentos') {
        type Documentos = Configuracao<'documentos'>;
        const anterior = (antes as Documentos).comunicado.timbrado;
        const novo = (valor as Documentos).comunicado.timbrado;
        if (anterior && anterior !== novo) await c.env.ARQUIVOS.delete(anterior);
      }
      // Logo, ícone da aba ou imagem do login trocados ou retirados: apaga as anteriores.
      if (chave === 'identidade') {
        type Identidade = Configuracao<'identidade'>;
        const [a, n] = [antes as Identidade, valor as Identidade];
        const trocadas = IMAGENS_IDENTIDADE.map((t) => a[t]).filter(
          (c): c is string => !!c && !IMAGENS_IDENTIDADE.some((t) => n[t] === c),
        );
        if (trocadas.length) await c.env.ARQUIVOS.delete(trocadas);
      }
      return c.json({ valor });
    },
  );
