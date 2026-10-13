import { eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { credencialCloudflareSchema, type CredencialCloudflare } from '@/shared/cloudflare';
import { ultimos4 } from '@/shared/integracoes';
import { chaveCriptografiaValida, cifrar, decifrar, ErroCriptografia } from '../cripto';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { integracoes, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import {
  consultarUsoCloudflare,
  ErroCloudflare,
  usoCloudflareSimulado,
} from '../services/cloudflare';
import { repositorioGithubValido } from '../services/github';
import { inicioDoMes } from '../services/lancamento';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

const SERVICO = 'cloudflare';
/** Páginas de 1.000 objetos lidas do bucket por consulta; acima disso, o total é parcial. */
const PAGINAS_DO_BUCKET = 10;

/** Estado do banco D1 deste ambiente: tabelas, migrações aplicadas e tamanho. */
async function lerBanco(banco: D1Database) {
  const tabelas = await banco
    .prepare(
      "select count(*) as total from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '_cf_%' and name != 'd1_migrations'",
    )
    .first<{ total: number }>();
  const migracoes = await banco
    .prepare('select count(*) as total from d1_migrations')
    .first<{ total: number }>()
    .catch(() => null);
  const { meta } = await banco.prepare('select 1').run();
  return {
    tabelas: tabelas?.total ?? 0,
    migracoesAplicadas: migracoes?.total ?? null,
    tamanhoBytes: typeof meta.size_after === 'number' ? meta.size_after : null,
  };
}

/** Quantidade e tamanho dos arquivos do bucket R2 deste ambiente. */
async function lerArquivos(bucket: R2Bucket) {
  let objetos = 0;
  let bytes = 0;
  let cursor: string | undefined;
  for (let pagina = 0; pagina < PAGINAS_DO_BUCKET; pagina++) {
    const lote = await bucket.list({ limit: 1000, cursor });
    objetos += lote.objects.length;
    bytes += lote.objects.reduce((soma, o) => soma + o.size, 0);
    if (!lote.truncated) return { objetos, bytes, parcial: false };
    cursor = lote.cursor;
  }
  return { objetos, bytes, parcial: true };
}

type Credencial = { credencial: CredencialCloudflare; ultimos4: string };

/** Lê a credencial guardada; `null` sem credencial, `'ilegivel'` se a chave do servidor mudou. */
async function lerCredencial(
  db: ReturnType<typeof criarDb>,
  chaveCriptografia: string | undefined,
): Promise<Credencial | null | 'ilegivel'> {
  const guardada = await db
    .select({ valorCifrado: integracoes.valorCifrado, ultimos4: integracoes.ultimos4 })
    .from(integracoes)
    .where(eq(integracoes.servico, SERVICO))
    .get();
  if (!guardada) return null;
  try {
    const credencial = JSON.parse(
      await decifrar(guardada.valorCifrado, chaveCriptografia),
    ) as CredencialCloudflare;
    return { credencial, ultimos4: guardada.ultimos4 };
  } catch {
    return 'ilegivel';
  }
}

/**
 * Painel Admin › Cloudflare: ambiente, recursos (banco e arquivos), segredos definidos e uso da
 * conta no mês. Só leitura; o token da API (opcional, só para o uso) fica criptografado.
 */
export const rotasCloudflare = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) => {
    const db = criarDb(c.env.DB);
    const env = c.env;
    const [banco, arquivos, guardada, atualizacao] = await Promise.all([
      lerBanco(env.DB),
      lerArquivos(env.ARQUIVOS),
      lerCredencial(db, env.CHAVE_CRIPTOGRAFIA),
      db
        .select({
          atualizadoEm: integracoes.atualizadoEm,
          por: sql<string | null>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
        })
        .from(integracoes)
        .leftJoin(usuarios, eq(usuarios.id, integracoes.atualizadoPor))
        .where(eq(integracoes.servico, SERVICO))
        .get(),
    ]);
    const google = env.LOGIN_MODO === 'google';
    return c.json({
      ambiente: {
        nome: env.AMBIENTE,
        loginModo: env.LOGIN_MODO,
        googleClientId: Boolean(env.GOOGLE_CLIENT_ID),
      },
      banco,
      arquivos,
      // Só se o valor existe: nunca o valor em si.
      segredos: [
        {
          nome: 'CHAVE_CRIPTOGRAFIA',
          uso: 'Criptografa as chaves de integração guardadas no banco',
          obrigatorio: true,
          definido: Boolean(env.CHAVE_CRIPTOGRAFIA),
          invalido:
            Boolean(env.CHAVE_CRIPTOGRAFIA) && !chaveCriptografiaValida(env.CHAVE_CRIPTOGRAFIA),
        },
        {
          nome: 'ADMIN_INICIAL_EMAIL',
          uso: 'E-mail do primeiro administrador',
          obrigatorio: true,
          definido: Boolean(env.ADMIN_INICIAL_EMAIL),
          invalido: false,
        },
        {
          nome: 'GOOGLE_CLIENT_SECRET',
          uso: 'Login com Google',
          obrigatorio: google,
          definido: Boolean(env.GOOGLE_CLIENT_SECRET),
          invalido: false,
        },
        {
          nome: 'MEUDANFE_API_KEY',
          uso: 'Chave do Meu DANFE (opcional: o Painel Admin › Integrações tem prioridade)',
          obrigatorio: false,
          definido: Boolean(env.MEUDANFE_API_KEY),
          invalido: false,
        },
        {
          nome: 'LOGIN_SIMULADO_CHAVE',
          uso: 'Chave do login simulado no ambiente de testes publicado',
          obrigatorio: env.AMBIENTE === 'testes' && env.LOGIN_MODO === 'simulado',
          definido: Boolean(env.LOGIN_SIMULADO_CHAVE),
          invalido: false,
        },
        {
          nome: 'ERROS_GITHUB_TOKEN',
          uso: 'Registro de erros: token que abre issues no GitHub',
          obrigatorio: false,
          definido: Boolean(env.ERROS_GITHUB_TOKEN),
          invalido: false,
        },
        {
          nome: 'ERROS_GITHUB_REPOSITORIO',
          uso: 'Registro de erros: repositório das issues (dono/repositorio)',
          obrigatorio: false,
          definido: Boolean(env.ERROS_GITHUB_REPOSITORIO),
          invalido:
            Boolean(env.ERROS_GITHUB_REPOSITORIO) &&
            !repositorioGithubValido(env.ERROS_GITHUB_REPOSITORIO!),
        },
      ],
      credencial:
        guardada && guardada !== 'ilegivel'
          ? {
              ultimos4: guardada.ultimos4,
              accountId: guardada.credencial.accountId,
              atualizadoEm: atualizacao?.atualizadoEm.getTime() ?? null,
              por: atualizacao?.por ?? null,
              legivel: true,
            }
          : guardada === 'ilegivel'
            ? { ultimos4: '', accountId: '', atualizadoEm: null, por: null, legivel: false }
            : null,
    });
  })

  /** Uso do mês: da conta (com token) ou de exemplo (local e testes, sem token). */
  .get('/uso', async (c) => {
    const db = criarDb(c.env.DB);
    const guardada = await lerCredencial(db, c.env.CHAVE_CRIPTOGRAFIA);
    const agora = Date.now();
    const inicio = inicioDoMes(agora);
    if (guardada === 'ilegivel') {
      return c.json({
        modo: 'nao-configurado' as const,
        uso: null,
        aviso: 'O token guardado não pode ser lido. Cadastre o token de novo.',
      });
    }
    if (!guardada) {
      const { hostname } = new URL(c.req.url);
      const local = hostname === 'localhost' || hostname === '127.0.0.1';
      return c.json(
        c.env.AMBIENTE === 'testes' || local
          ? {
              modo: 'simulado' as const,
              uso: usoCloudflareSimulado(inicio, agora),
              aviso: 'Valores de exemplo: cadastre o token da Cloudflare para ver o uso real.',
            }
          : {
              modo: 'nao-configurado' as const,
              uso: null,
              aviso: 'Cadastre o token da Cloudflare para ver o uso da conta.',
            },
      );
    }
    try {
      const uso = await consultarUsoCloudflare(guardada.credencial, inicio, agora);
      return c.json({ modo: 'real' as const, uso, aviso: null });
    } catch (erro) {
      if (erro instanceof ErroCloudflare) return c.json({ erro: erro.message }, 502);
      throw erro;
    }
  })

  /** Cadastra ou troca o token. Antes de guardar, confere se a Cloudflare o aceita. */
  .put('/credencial', validarJson(credencialCloudflareSchema), async (c) => {
    const credencial = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const agora = Date.now();
    try {
      await consultarUsoCloudflare(credencial, inicioDoMes(agora), agora);
    } catch (erro) {
      if (erro instanceof ErroCloudflare) return c.json({ erro: erro.message }, 422);
      throw erro;
    }
    let valorCifrado: string;
    try {
      valorCifrado = await cifrar(JSON.stringify(credencial), c.env.CHAVE_CRIPTOGRAFIA);
    } catch (erro) {
      if (erro instanceof ErroCriptografia) return c.json({ erro: erro.message }, 503);
      throw erro;
    }
    const usuario = c.get('usuario')!;
    const anterior = await db
      .select({ ultimos4: integracoes.ultimos4 })
      .from(integracoes)
      .where(eq(integracoes.servico, SERVICO))
      .get();
    const valores = {
      valorCifrado,
      ultimos4: ultimos4(credencial.apiToken),
      atualizadoEm: new Date(),
      atualizadoPor: usuario.id,
    };
    await db.batch([
      db
        .insert(integracoes)
        .values({ servico: SERVICO, ...valores })
        .onConflictDoUpdate({ target: integracoes.servico, set: valores }),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'integracao.alterada',
        entidade: 'integracao',
        entidadeId: SERVICO,
        antes: anterior ? { token: `…${anterior.ultimos4}` } : null,
        depois: { token: `…${valores.ultimos4}` },
      }),
    ]);
    return c.json({ ultimos4: valores.ultimos4 });
  })

  .delete('/credencial', async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const anterior = await db
      .select({ ultimos4: integracoes.ultimos4 })
      .from(integracoes)
      .where(eq(integracoes.servico, SERVICO))
      .get();
    if (!anterior) return c.json({ erro: 'Não há token cadastrado.' }, 404);
    await db.batch([
      db.delete(integracoes).where(eq(integracoes.servico, SERVICO)),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'integracao.removida',
        entidade: 'integracao',
        entidadeId: SERVICO,
        antes: { token: `…${anterior.ultimos4}` },
      }),
    ]);
    return c.json({ ok: true });
  });
