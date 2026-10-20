import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  confirmacaoFilialSchema,
  recusarConfirmacaoSchema,
  TOKEN_LINK,
  validarConfirmacaoSchema,
} from '@/shared/filial';
import { EXTENSOES } from '@/shared/arquivos';
import {
  conferirComprovante,
  hojeEmBrasilia,
  LIMITE_COMPROVANTES,
  type TipoComprovante,
} from '@/shared/transferencias';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { registrarErro } from '../erros';
import { exigirPermissao } from '../middleware/sessao';
import {
  criarEmailEntregaDaFilial,
  receberAnexosDaFilial,
  type EmailEntregaDaFilial,
} from '../services/emails-transferencia';
import { enderecoLocal } from '../services/gmail';
import { notificarEntregaConfirmada } from '../services/notificacoes';
import {
  abrirLinkFilial,
  conferirLinkParaConfirmar,
  confirmarPelaFilial,
  criarLinkPelaTela,
  podeValidarConfirmacao,
  recusarConfirmacao,
  revogarLinkFilial,
  situacaoLinkFilial,
  validarConfirmacao,
} from '../services/links-filial';
import type { Autor, ComprovanteNovo } from '../services/transferencias';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

/** Formulário da confirmação da filial: campos e as fotos de cada tipo. */
type FormConfirmacao = {
  entregueEm: string;
  recebedor: string;
  observacao?: string;
  canhoto?: File | File[];
  comunicado?: File | File[];
};

const LINK_INVALIDO = {
  erro: 'Link não encontrado. Confira o endereço ou peça um novo à Matriz.',
};

/** Tamanho máximo do envio inteiro (todas as fotos e os campos). Contra abuso. */
const MAXIMO_BYTES_ENVIO = 25 * 1024 * 1024;

function arquivosDe(valor: unknown): File[] {
  const lista = Array.isArray(valor) ? valor : valor === undefined ? [] : [valor];
  return lista.filter((v): v is File => v instanceof File && v.size > 0);
}

/**
 * Página da filial, sem login (requisitos §9.4): /api/filial/* é público (middleware/sessao.ts)
 * e se protege pelo token do link (só o hash fica no banco).
 */
export const rotasFilial = new Hono<AppEnv>()
  .get('/:token', async (c) => {
    const token = c.req.param('token');
    if (!TOKEN_LINK.test(token)) return c.json(LINK_INVALIDO, 404);
    const dados = await abrirLinkFilial(criarDb(c.env.DB), token, {
      ip: c.req.header('cf-connecting-ip') ?? null,
      hoje: hojeEmBrasilia(),
    });
    if (!dados) return c.json(LINK_INVALIDO, 404);
    c.header('cache-control', 'no-store');
    return c.json(dados);
  })

  /** Confirma a entrega: data, quem recebeu, observação e as fotos no mesmo envio. */
  .post(
    '/:token/confirmar',
    // Antes de ler o corpo: formato do token, tamanho declarado e link válido.
    async (c, next) => {
      const token = c.req.param('token');
      if (!TOKEN_LINK.test(token ?? '')) return c.json(LINK_INVALIDO, 404);
      const tamanho = Number(c.req.header('content-length'));
      if (!c.req.header('content-length') || !Number.isFinite(tamanho) || tamanho <= 0) {
        return c.json({ erro: 'Envio sem tamanho declarado. Tente de novo.' }, 411);
      }
      if (tamanho > MAXIMO_BYTES_ENVIO) {
        return c.json(
          { erro: 'As fotos passam do tamanho permitido. Envie menos ou menores.' },
          413,
        );
      }
      const link = await conferirLinkParaConfirmar(criarDb(c.env.DB), token!);
      if (!link.ok) return c.json({ erro: link.erro }, link.status);
      await next();
    },
    // Só agora o corpo é lido; os campos são conferidos abaixo.
    validator('form', (valor) => valor as unknown as FormConfirmacao),
    async (c) => {
      const token = c.req.param('token');
      const db = criarDb(c.env.DB);
      const link = await conferirLinkParaConfirmar(db, token);
      if (!link.ok) return c.json({ erro: link.erro }, link.status);

      const form = c.req.valid('form');
      const dados = confirmacaoFilialSchema.safeParse({
        entregueEm: form.entregueEm,
        recebedor: form.recebedor,
        observacao: typeof form.observacao === 'string' ? form.observacao : '',
      });
      if (!dados.success) {
        return c.json({ erro: dados.error.issues[0]?.message ?? 'Confira os dados.' }, 400);
      }
      const arquivos: { tipo: TipoComprovante; arquivo: File }[] = [
        ...arquivosDe(form.canhoto).map((arquivo) => ({ tipo: 'canhoto' as const, arquivo })),
        ...arquivosDe(form.comunicado).map((arquivo) => ({ tipo: 'comunicado' as const, arquivo })),
      ];
      if (arquivos.length > LIMITE_COMPROVANTES) {
        return c.json({ erro: `Envie no máximo ${LIMITE_COMPROVANTES} fotos.` }, 422);
      }
      if (arquivos.length < link.minimoFotos) {
        return c.json(
          {
            erro:
              link.minimoFotos === 1
                ? 'Envie ao menos uma foto do canhoto ou do comunicado.'
                : `Envie ao menos ${link.minimoFotos} fotos do canhoto e do comunicado.`,
          },
          422,
        );
      }
      for (const { arquivo } of arquivos) {
        const problema = conferirComprovante(arquivo);
        if (problema) return c.json({ erro: `${arquivo.name}: ${problema}` }, 422);
      }

      // Guarda no R2 antes; se a confirmação não for gravada, apaga de novo.
      const agora = new Date();
      const mes = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, '0')}`;
      const novos: ComprovanteNovo[] = [];
      const apagarEnviados = () =>
        novos.length ? c.env.ARQUIVOS.delete(novos.map((n) => n.chaveR2)) : Promise.resolve();
      try {
        for (const { tipo, arquivo } of arquivos) {
          const extensao = EXTENSOES[arquivo.type];
          const chaveR2 = `comprovante/${mes}/${crypto.randomUUID()}.${extensao}`;
          await c.env.ARQUIVOS.put(chaveR2, await arquivo.arrayBuffer(), {
            httpMetadata: { contentType: arquivo.type },
          });
          novos.push({
            tipo,
            chaveR2,
            nome: arquivo.name.trim().slice(-120) || `${tipo}.${extensao}`,
            mime: arquivo.type,
            tamanho: arquivo.size,
          });
        }
        const resultado = await confirmarPelaFilial(db, {
          ...dados.data,
          linkId: link.linkId,
          transferenciaId: link.transferenciaId,
          comprovantes: novos,
          ip: c.req.header('cf-connecting-ip') ?? null,
        });
        if (!resultado.ok) {
          await apagarEnviados();
          return c.json({ erro: resultado.erro }, resultado.status);
        }
        await notificarEntregaConfirmada(c.env, link.transferenciaId, resultado.situacao);
        // Entrega registrada direto: o e-mail da entrega responde na conversa da transferência,
        // com os comprovantes que esta página monta e manda em seguida.
        let email: EmailEntregaDaFilial | null = null;
        if (resultado.situacao === 'validada') {
          try {
            email = await criarEmailEntregaDaFilial(
              db,
              c.env,
              link.transferenciaId,
              resultado.confirmacaoId,
              enderecoLocal(c.req.url),
            );
          } catch (erro) {
            // A entrega já foi registrada: o e-mail pode sair depois, pela Matriz.
            registrarErro(c.env, c.req.url, {
              origem: 'api',
              mensagem: erro instanceof Error ? erro.message : String(erro),
              pilha: erro instanceof Error ? erro.stack : undefined,
              onde: 'e-mail da entrega confirmada pela filial',
            });
          }
        }
        return c.json({ situacao: resultado.situacao, comprovantes: novos.length, email });
      } catch (erro) {
        await apagarEnviados();
        throw erro;
      }
    },
  )

  /** Anexos do e-mail da entrega: o base64 dos comprovantes, um depois do outro (corpo cru). */
  .put('/:token/emails/:id/anexos', async (c) => {
    const token = c.req.param('token');
    const id = lerId(c.req.param('id'));
    if (!TOKEN_LINK.test(token) || !id) return c.json(LINK_INVALIDO, 404);
    const tamanho = Number(c.req.header('content-length'));
    if (!c.req.header('content-length') || !Number.isFinite(tamanho) || tamanho <= 0) {
      return c.json({ erro: 'Envio sem tamanho declarado. Tente de novo.' }, 411);
    }
    const resultado = await receberAnexosDaFilial(
      criarDb(c.env.DB),
      c.env,
      token,
      id,
      c.req.raw.body,
      tamanho,
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ situacao: resultado.envio.situacao });
  });

/** Quem fez, para a auditoria. */
function autorDe(c: {
  get: (k: 'usuario') => AppEnv['Variables']['usuario'];
  req: { header: (n: string) => string | undefined };
}): Autor & { usuarioId: number } {
  const usuario = c.get('usuario')!;
  return {
    usuarioId: usuario.id,
    usuarioEmail: usuario.email,
    usuarioNome: usuario.nome,
    ip: c.req.header('cf-connecting-ip') ?? null,
  };
}

const NAO_ENCONTRADA = { erro: 'Transferência não encontrada.' };
const SEM_PERMISSAO_VALIDAR = {
  erro: 'Você não pode validar confirmações da filial. Fale com o administrador.',
};

/** Link da filial no detalhe da transferência (com login; rodada 4, cartão "Link da filial"). */
export const rotasLinksFilial = new Hono<AppEnv>()
  .use(exigirPermissao('consultar', 'gerenciarTransferencias', 'registrarEntrega'))

  .get('/transferencia/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json(NAO_ENCONTRADA, 404);
    return c.json(await situacaoLinkFilial(criarDb(c.env.DB), id, c.get('usuario')!));
  })

  /** Cria (ou troca) o link: o endereço só aparece nesta resposta. */
  .post('/transferencia/:id', exigirPermissao('gerenciarTransferencias'), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json(NAO_ENCONTRADA, 404);
    const resultado = await criarLinkPelaTela(criarDb(c.env.DB), {
      transferenciaId: id,
      usuarioId: c.get('usuario')!.id,
      origem: new URL(c.req.url).origin,
    });
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ url: resultado.url, expiraEm: resultado.expiraEm }, 201);
  })

  .post('/transferencia/:id/revogar', exigirPermissao('gerenciarTransferencias'), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json(NAO_ENCONTRADA, 404);
    const resultado = await revogarLinkFilial(criarDb(c.env.DB), id, autorDe(c));
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ ok: true });
  })

  .post('/confirmacoes/:id/validar', validarJson(validarConfirmacaoSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'Confirmação não encontrada.' }, 404);
    const db = criarDb(c.env.DB);
    const config = await lerConfiguracao(db, 'confirmacaoFilial');
    if (!podeValidarConfirmacao(c.get('usuario')!, config)) {
      return c.json(SEM_PERMISSAO_VALIDAR, 403);
    }
    const resultado = await validarConfirmacao(db, id, c.req.valid('json'), autorDe(c));
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ notas: resultado.notas });
  })

  .post('/confirmacoes/:id/recusar', validarJson(recusarConfirmacaoSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'Confirmação não encontrada.' }, 404);
    const db = criarDb(c.env.DB);
    const config = await lerConfiguracao(db, 'confirmacaoFilial');
    if (!podeValidarConfirmacao(c.get('usuario')!, config)) {
      return c.json(SEM_PERMISSAO_VALIDAR, 403);
    }
    const resultado = await recusarConfirmacao(db, id, c.req.valid('json').motivo, autorDe(c));
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    if (resultado.chavesR2.length) await c.env.ARQUIVOS.delete(resultado.chavesR2);
    return c.json({ ok: true });
  });
