import { createBrowserRouter } from 'react-router';
import { PaginaAcessoNegado } from '@/client/features/acesso/pagina-acesso-negado';
import { PaginaEntrar } from '@/client/features/acesso/pagina-entrar';
import { PaginaEntrarSimulado } from '@/client/features/acesso/pagina-entrar-simulado';
import { RequerPermissao } from '@/client/features/acesso/requer-permissao';
import { LayoutAdmin } from '@/client/features/painel-admin/layout-admin';
import { PaginaCloudflare } from '@/client/features/painel-admin/pagina-cloudflare';
import { PaginaDestaques } from '@/client/features/painel-admin/pagina-destaques';
import { PaginaEmailsFixos } from '@/client/features/painel-admin/pagina-emails-fixos';
import { PaginaEmpresasEmissoras } from '@/client/features/painel-admin/pagina-empresas-emissoras';
import { PaginaIdentidadeEPadroes } from '@/client/features/painel-admin/pagina-identidade-e-padroes';
import { PaginaHistoricoEmails } from '@/client/features/painel-admin/pagina-historico-emails';
import { PaginaModelosEmail } from '@/client/features/painel-admin/pagina-modelos-email';
import { PaginaIntegracoes } from '@/client/features/painel-admin/pagina-integracoes';
import { PaginaRetencao } from '@/client/features/painel-admin/pagina-retencao';
import { PaginaVisoesPublicadas } from '@/client/features/visoes/pagina-visoes-publicadas';
import { PaginaCatalogo } from '@/client/features/catalogo/pagina-catalogo';
import { PaginaConferencia } from '@/client/features/conferencia/pagina-conferencia';
import { PaginaImprimir } from '@/client/features/documentos/pagina-imprimir';
import { PaginaFilial } from '@/client/features/filial/pagina-filial';
import { PaginaLixeira } from '@/client/features/lixeira/pagina-lixeira';
import { PaginaConfirmacaoFilial } from '@/client/features/painel-admin/pagina-confirmacao-filial';
import { PaginaDocumentos } from '@/client/features/painel-admin/pagina-documentos';
import { PaginaListasEditaveis } from '@/client/features/painel-admin/pagina-listas-editaveis';
import { PaginaNovaTransferencia } from '@/client/features/transferencias/pagina-nova-transferencia';
import { PaginaTransferencia } from '@/client/features/transferencias/pagina-transferencia';
import { PaginaTransferencias } from '@/client/features/transferencias/pagina-transferencias';
import { PaginaFiliaisEComerciais } from '@/client/features/filiais/pagina-filiais-e-comerciais';
import { PaginaFichaFornecedor } from '@/client/features/fornecedores/pagina-ficha-fornecedor';
import { PaginaFornecedores } from '@/client/features/fornecedores/pagina-fornecedores';
import { PaginaLancamento } from '@/client/features/lancamento/pagina-lancamento';
import { PaginaLancamentoManual } from '@/client/features/lancamento/pagina-lancamento-manual';
import { PaginaNota } from '@/client/features/notas/pagina-nota';
import { PaginaNotas } from '@/client/features/notas/pagina-notas';
import { PaginaPerfil } from '@/client/features/perfil/pagina-perfil';
import { PaginaCargos } from '@/client/features/usuarios/pagina-cargos';
import { PaginaUsuarios } from '@/client/features/usuarios/pagina-usuarios';
import { PaginaAvisoGeral } from '@/client/features/painel-admin/pagina-aviso-geral';
import { PaginaOrganizacaoMenu } from '@/client/features/painel-admin/pagina-organizacao-do-menu';
import { PaginaCamposPersonalizados } from '@/client/features/painel-admin/pagina-campos-personalizados';
import { PaginaPrazosEAlertas } from '@/client/features/painel-admin/pagina-prazos-e-alertas';
import { PaginaMetasEConquistas } from '@/client/features/painel-admin/pagina-metas-e-conquistas';
import { PaginaAuditoria } from '@/client/features/painel-admin/pagina-auditoria';
import { PaginaModoTv } from '@/client/features/painel-admin/pagina-modo-tv';
import { PaginaProdutividadeEConsumo } from '@/client/features/painel-admin/pagina-produtividade-e-consumo';
import { PaginaWebhooks } from '@/client/features/painel-admin/pagina-webhooks';
import { PaginaDashboard } from '@/client/features/dashboard/pagina-dashboard';
import { PaginaPainelFornecedor } from '@/client/features/dashboard/painel-fornecedor';
import { PaginaAvisos } from '@/client/features/notificacoes/pagina-avisos';
import { PaginaRelatorios } from '@/client/features/relatorios/pagina-relatorios';
import { PaginaTv } from '@/client/features/tv/pagina-tv';
import { ErroInesperado } from './erro-inesperado';
import { itensMenu } from './navegacao';
import { PaginaEmConstrucao } from './pagina-em-construcao';
import { PaginaNaoEncontrada } from './pagina-nao-encontrada';
import { TelaInicial } from './tela-inicial';
import { AppShell } from './shell/app-shell';

export const router = createBrowserRouter([
  {
    // Erro inesperado fora das telas logadas (ou no próprio shell): tela inteira.
    errorElement: <ErroInesperado telaInteira />,
    children: [
      { path: '/entrar', element: <PaginaEntrar /> },
      { path: '/entrar/simulado', element: <PaginaEntrarSimulado /> },
      { path: '/acesso-negado', element: <PaginaAcessoNegado /> },
      // Página da filial, aberta pelo link do e-mail, sem login (requisitos §9.4).
      { path: '/f/:token', element: <PaginaFilial /> },
      // Documentos impressos no navegador, fora do menu (requisitos §12). Exigem login (API).
      { path: '/imprimir/:documento', element: <PaginaImprimir /> },
      // Modo TV, aberto pelo link na TV, sem login (requisitos §13.6).
      { path: '/tv/:token', element: <PaginaTv /> },
      {
        element: <AppShell />,
        children: [
          {
            // Erro inesperado numa tela: aparece no lugar dela, com o menu (rodada 7).
            errorElement: <ErroInesperado />,
            children: [
              { index: true, element: <TelaInicial /> },
              {
                path: '/painel-admin',
                element: <LayoutAdmin />,
                children: [
                  {
                    path: 'aviso-geral',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaAvisoGeral />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'organizacao-do-menu',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaOrganizacaoMenu />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'campos-personalizados',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaCamposPersonalizados />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'prazos-e-alertas',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaPrazosEAlertas />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'metas-e-conquistas',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaMetasEConquistas />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'auditoria',
                    element: (
                      <RequerPermissao permissao="auditoria">
                        <PaginaAuditoria />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'modo-tv',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaModoTv />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'produtividade-e-consumo',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaProdutividadeEConsumo />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'webhooks',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaWebhooks />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'identidade-e-padroes',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaIdentidadeEPadroes />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'visoes-publicadas',
                    element: (
                      <RequerPermissao permissao="publicarVisoes">
                        <PaginaVisoesPublicadas />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'destaques',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaDestaques />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'documentos',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaDocumentos />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'emails-fixos',
                    element: (
                      <RequerPermissao permissao="cadastrarFiliais">
                        <PaginaEmailsFixos />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'modelos-e-envio',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaModelosEmail />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'historico-de-emails',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaHistoricoEmails />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'empresas-emissoras',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaEmpresasEmissoras />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'listas-editaveis',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaListasEditaveis />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'confirmacao-pela-filial',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaConfirmacaoFilial />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'retencao',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaRetencao />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'cloudflare',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaCloudflare />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'integracoes',
                    element: (
                      <RequerPermissao permissao="painelAdmin">
                        <PaginaIntegracoes />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'usuarios',
                    element: (
                      <RequerPermissao permissao="gerenciarUsuarios">
                        <PaginaUsuarios />
                      </RequerPermissao>
                    ),
                  },
                  {
                    path: 'cargos',
                    element: (
                      <RequerPermissao permissao="gerenciarUsuarios">
                        <PaginaCargos />
                      </RequerPermissao>
                    ),
                  },
                ],
              },
              {
                path: '/filiais-e-comerciais',
                element: (
                  <RequerPermissao permissao={['consultar', 'cadastrarFiliais']}>
                    <PaginaFiliaisEComerciais />
                  </RequerPermissao>
                ),
              },
              {
                path: '/fornecedores',
                element: (
                  <RequerPermissao permissao={['consultar', 'cadastrarFornecedores']}>
                    <PaginaFornecedores />
                  </RequerPermissao>
                ),
              },
              {
                path: '/lancamento',
                element: (
                  <RequerPermissao permissao={['lancarNfd', 'lancamentoManual']}>
                    <PaginaLancamento />
                  </RequerPermissao>
                ),
              },
              {
                path: '/notas',
                element: (
                  <RequerPermissao permissao={['consultar', 'lancarNfd', 'lancamentoManual']}>
                    <PaginaNotas />
                  </RequerPermissao>
                ),
              },
              {
                path: '/notas/:id',
                element: (
                  <RequerPermissao permissao={['consultar', 'lancarNfd', 'lancamentoManual']}>
                    <PaginaNota />
                  </RequerPermissao>
                ),
              },
              {
                path: '/lancamento/manual',
                element: (
                  <RequerPermissao permissao="lancamentoManual">
                    <PaginaLancamentoManual />
                  </RequerPermissao>
                ),
              },
              {
                path: '/fornecedores/:id',
                element: (
                  <RequerPermissao permissao={['consultar', 'cadastrarFornecedores']}>
                    <PaginaFichaFornecedor />
                  </RequerPermissao>
                ),
              },
              {
                path: '/fornecedores/:id/painel',
                element: <PaginaPainelFornecedor />,
              },
              {
                path: '/transferencias',
                element: (
                  <RequerPermissao
                    permissao={['consultar', 'gerenciarTransferencias', 'registrarEntrega']}
                  >
                    <PaginaTransferencias />
                  </RequerPermissao>
                ),
              },
              {
                path: '/transferencias/nova',
                element: (
                  <RequerPermissao permissao="gerenciarTransferencias">
                    <PaginaNovaTransferencia />
                  </RequerPermissao>
                ),
              },
              {
                path: '/transferencias/:id',
                element: (
                  <RequerPermissao
                    permissao={['consultar', 'gerenciarTransferencias', 'registrarEntrega']}
                  >
                    <PaginaTransferencia />
                  </RequerPermissao>
                ),
              },
              {
                path: '/conferencia',
                element: (
                  <RequerPermissao permissao="conferencia">
                    <PaginaConferencia />
                  </RequerPermissao>
                ),
              },
              {
                path: '/catalogo-de-produtos',
                element: (
                  <RequerPermissao permissao={['consultar', 'catalogoProdutos']}>
                    <PaginaCatalogo />
                  </RequerPermissao>
                ),
              },
              {
                path: '/lixeira',
                element: (
                  <RequerPermissao permissao="lixeira">
                    <PaginaLixeira />
                  </RequerPermissao>
                ),
              },
              ...itensMenu
                .filter(
                  (item) =>
                    ![
                      '/painel-admin',
                      '/filiais-e-comerciais',
                      '/fornecedores',
                      '/lancamento',
                      '/notas',
                      '/transferencias',
                      '/conferencia',
                      '/catalogo-de-produtos',
                      '/lixeira',
                      '/dashboard',
                      '/relatorios',
                    ].includes(item.caminho),
                )
                .map((item) => ({
                  path: item.caminho,
                  element: <PaginaEmConstrucao titulo={item.titulo} fase={item.fase} />,
                })),
              { path: '/dashboard', element: <PaginaDashboard /> },
              { path: '/relatorios', element: <PaginaRelatorios /> },
              { path: '/perfil', element: <PaginaPerfil /> },
              // Avisos do usuário (barra de abas do celular, rodada 7): central de notificações.
              { path: '/avisos', element: <PaginaAvisos /> },
              { path: '*', element: <PaginaNaoEncontrada /> },
            ],
          },
        ],
      },
    ],
  },
]);
