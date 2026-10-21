import { Hono } from 'hono';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { emSegundoPlano, registrarErro } from './erros';
import { registrarRastro } from './middleware/rastro';
import { carregarSessao, exigirLogin } from './middleware/sessao';
import { aplicarSistema } from './middleware/sistema';
import { rotasArquivos } from './routes/arquivos';
import { auth } from './routes/auth';
import { rotasBusca } from './routes/busca';
import { rotasCargos } from './routes/cargos';
import { rotasComerciais } from './routes/comerciais';
import { rotasConfiguracoes } from './routes/configuracoes';
import { rotasRetencao } from './routes/retencao';
import { rotasAnonimizacao } from './routes/anonimizacao';
import { rotasEmails } from './routes/emails';
import { rotasEmailsFixos } from './routes/emails-fixos';
import { rotasEmpresasEmissoras } from './routes/empresas-emissoras';
import { rotasErros } from './routes/erros';
import { rotasFiliais } from './routes/filiais';
import { rotasFornecedores } from './routes/fornecedores';
import { rotasLancamentos } from './routes/lancamentos';
import { rotasCloudflare } from './routes/cloudflare';
import { rotasArmazenamento } from './routes/armazenamento';
import { rotasIntegracoes } from './routes/integracoes';
import { rotasLeitura } from './routes/leitura';
import { rotasNotas } from './routes/notas';
import { perfil } from './routes/perfil';
import { saude } from './routes/saude';
import { rotasUsuarios } from './routes/usuarios';
import { rotasVisoes } from './routes/visoes';
import { rotasComentarios } from './routes/comentarios';
import { rotasConferencias } from './routes/conferencias';
import { rotasDocumentos } from './routes/documentos';
import { rotasFilial, rotasLinksFilial } from './routes/filial';
import { rotasLixeira } from './routes/lixeira';
import { rotasMovimentacoes } from './routes/movimentacoes';
import { rotasProdutos } from './routes/produtos';
import { rotasTransferencias } from './routes/transferencias';
import { rotasAuditoria } from './routes/auditoria';
import { rotasSistema } from './routes/sistema';
import { rotasNotificacoes } from './routes/notificacoes';
import { rotasAlertas } from './routes/alertas';
import { rotasRelatorios } from './routes/relatorios';
import { rotasDashboard } from './routes/dashboard';
import { rotasLinksTv, rotasTv } from './routes/tv';
import { rotasWebhooks } from './routes/webhooks';
import { rotasCamposPersonalizados } from './routes/campos-personalizados';
import { rotasAjuda } from './routes/ajuda';
import type { AppEnv } from './tipos';

/**
 * API do sistema, montada em /api. Cada área entra com `.route()`.
 * Tudo exige login, exceto os endereços públicos listados em middleware/sessao.ts.
 * Os cabeçalhos de segurança das telas ficam em public/_headers.
 */
export const app = new Hono<AppEnv>()
  .basePath('/api')
  .use(
    secureHeaders({
      xFrameOptions: 'DENY',
      strictTransportSecurity: 'max-age=31536000; includeSubDomains',
    }),
  )
  .use(async (c, next) => {
    await next();
    // Dados de quem está logado não ficam em cache, salvo quando a rota diz outra coisa (fotos).
    if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
    // JSON, XML e redirecionamentos não carregam nada nem podem ser embutidos. Fotos e PDFs
    // ficam de fora: abrem no visualizador do navegador, que a regra poderia bloquear.
    const tipo = c.res.headers.get('content-type') ?? '';
    if (!/^(image\/|application\/pdf)/.test(tipo)) {
      c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    }
  })
  .use(csrf())
  .use(carregarSessao)
  .use(exigirLogin)
  .use(aplicarSistema)
  .use(registrarRastro)
  .route('/saude', saude)
  .route('/auth', auth)
  .route('/perfil', perfil)
  .route('/usuarios', rotasUsuarios)
  .route('/cargos', rotasCargos)
  .route('/filiais', rotasFiliais)
  .route('/comerciais', rotasComerciais)
  .route('/fornecedores', rotasFornecedores)
  .route('/emails-fixos', rotasEmailsFixos)
  .route('/empresas-emissoras', rotasEmpresasEmissoras)
  .route('/configuracoes', rotasConfiguracoes)
  .route('/retencao', rotasRetencao)
  .route('/anonimizacao', rotasAnonimizacao)
  .route('/leitura', rotasLeitura)
  .route('/lancamentos', rotasLancamentos)
  .route('/arquivos', rotasArquivos)
  .route('/notas', rotasNotas)
  .route('/visoes', rotasVisoes)
  .route('/emails', rotasEmails)
  .route('/integracoes', rotasIntegracoes)
  .route('/cloudflare', rotasCloudflare)
  .route('/armazenamento', rotasArmazenamento)
  .route('/busca', rotasBusca)
  .route('/erros', rotasErros)
  .route('/transferencias', rotasTransferencias)
  .route('/conferencias', rotasConferencias)
  .route('/produtos', rotasProdutos)
  .route('/movimentacoes', rotasMovimentacoes)
  .route('/documentos', rotasDocumentos)
  .route('/lixeira', rotasLixeira)
  .route('/comentarios', rotasComentarios)
  .route('/filial', rotasFilial)
  .route('/links-filial', rotasLinksFilial)
  .route('/auditoria', rotasAuditoria)
  .route('/sistema', rotasSistema)
  .route('/notificacoes', rotasNotificacoes)
  .route('/alertas', rotasAlertas)
  .route('/relatorios', rotasRelatorios)
  .route('/dashboard', rotasDashboard)
  .route('/tv', rotasTv)
  .route('/links-tv', rotasLinksTv)
  .route('/webhooks', rotasWebhooks)
  .route('/campos-personalizados', rotasCamposPersonalizados)
  .route('/ajuda', rotasAjuda)
  .notFound((c) => c.json({ erro: 'Endereço não encontrado.' }, 404))
  .onError((erro, c) => {
    if (erro instanceof HTTPException) {
      // 403 sem rota por trás vem da proteção contra CSRF: pedido feito por outro site.
      if (erro.status === 403) {
        return c.json(
          { erro: 'Pedido recusado por não vir das telas do sistema. Recarregue a página.' },
          403,
        );
      }
      return erro.getResponse();
    }
    // Registro de erros (requisitos §19.6): código para o suporte e issue no GitHub.
    const { codigo, envio } = registrarErro(c.env, c.req.url, {
      origem: 'api',
      mensagem: erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro),
      pilha: erro instanceof Error ? erro.stack : undefined,
      onde: `${c.req.method} ${c.req.path}`,
      usuarioId: c.get('usuario')?.id,
    });
    emSegundoPlano(c, envio);
    return c.json(
      {
        erro: `Erro inesperado (código ${codigo}). Tente de novo; se continuar, avise o administrador e informe o código.`,
        codigo,
      },
      500,
    );
  });

/** Tipo usado pelo cliente RPC das telas (`hc<AppType>`). */
export type AppType = typeof app;
