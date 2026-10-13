import { expect, test } from '@playwright/test';
import { EMAIL_ADMIN, entrar, gerarCnpj, sufixoUnico } from './apoio';

// Telas vazias e carregando (rodada 8) nos cadastros e no Painel Admin.

test('cadastro vazio mostra o primeiro uso com a ação sugerida', async ({ page }) => {
  await entrar(page);
  // Respostas vazias: o banco local guarda os dados das outras execuções.
  await page.route('**/api/fornecedores', (rota) =>
    rota.fulfill({
      json: { fornecedores: [], padroes: { freetimeDias: 30, alertaPrazoDias: 15 } },
    }),
  );
  await page.route('**/api/emails-fixos', (rota) => rota.fulfill({ json: { emailsFixos: [] } }));

  await page.goto('/fornecedores');
  const vazio = page.getByRole('status').filter({ hasText: 'Nenhum fornecedor ainda' });
  await expect(vazio).toContainText('criados sozinhos pela primeira NFD');
  await expect(vazio.getByRole('button', { name: 'Novo fornecedor' })).toBeVisible();

  await page.goto('/painel-admin/emails-fixos');
  const semEmails = page.getByRole('status').filter({ hasText: 'Nenhum e-mail fixo ainda' });
  await semEmails.getByRole('button', { name: 'Adicionar e-mail' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('busca sem resultado explica e limpa os filtros', async ({ page }) => {
  await entrar(page);

  // Um fornecedor para a lista não ficar vazia.
  await page.getByRole('link', { name: 'Fornecedores' }).click();
  await page.getByRole('button', { name: 'Novo fornecedor' }).first().click();
  await page.getByRole('textbox', { name: 'CNPJ', exact: true }).fill(gerarCnpj());
  await page.getByLabel('Razão social').fill(`Estados ${sufixoUnico()} Ltda`);
  await page.getByRole('button', { name: 'Cadastrar e completar' }).click();
  await expect(page.getByText('Cadastro incompleto.')).toBeVisible();

  await page.goto('/fornecedores');
  const busca = page.getByRole('searchbox', { name: 'Buscar por nome, CNPJ ou código Havan' });
  await busca.fill('zzz-ninguem-tem-esse-nome');
  const semResultado = page
    .getByRole('status')
    .filter({ hasText: 'Nenhum fornecedor com estes filtros' });
  await expect(semResultado).toContainText('A busca e os filtros escondem');
  await semResultado.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(busca).toHaveValue('');
  await expect(semResultado).toHaveCount(0);

  await page.goto('/painel-admin/usuarios');
  const buscaUsuario = page.getByRole('searchbox', { name: 'Buscar por nome ou e-mail' });
  await buscaUsuario.fill('zzz-ninguem');
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(buscaUsuario).toHaveValue('');
  await expect(page.getByRole('row', { name: new RegExp(EMAIL_ADMIN) })).toBeVisible();
});

test('carregando mostra o esqueleto e avisa se demorar', async ({ page }) => {
  await entrar(page);
  await page.clock.install();
  let liberar = () => {};
  const liberado = new Promise<void>((resolver) => (liberar = resolver));
  await page.route('**/api/usuarios', async (rota) => {
    await liberado;
    await rota.continue();
  });

  await page.goto('/painel-admin/usuarios');
  const carregando = page.locator('[aria-busy="true"]');
  await expect(carregando).toContainText('Carregando os usuários…');
  await expect(carregando).not.toContainText('Está demorando');
  await page.clock.fastForward(9000);
  await expect(carregando).toContainText('Está demorando mais que o normal');

  liberar();
  await expect(page.getByRole('row', { name: new RegExp(EMAIL_ADMIN) })).toBeVisible();
  await expect(carregando).toHaveCount(0);
});
