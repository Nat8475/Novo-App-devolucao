import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('erro inesperado numa tela: código para o suporte, com o menu, e voltar', async ({ page }) => {
  await entrar(page);
  // Resposta quebrada da API: a tela de fornecedores não consegue montar a lista.
  await page.route('**/api/fornecedores', (rota) =>
    rota.fulfill({ json: { fornecedores: [{ id: 1 }], padroes: {} } }),
  );
  const relato = page.waitForResponse(
    (r) => r.url().endsWith('/api/erros') && r.request().method() === 'POST',
  );
  await page.getByRole('link', { name: 'Fornecedores' }).click();

  await expect(page.getByRole('heading', { name: 'Algo deu errado' })).toBeVisible();
  await expect(page.getByText('Não foi possível carregar a tela Fornecedores.')).toBeVisible();
  const { codigo } = (await (await relato).json()) as { codigo: string };
  await expect(page.getByText(codigo)).toBeVisible();
  await expect(page.getByText('Detalhes para o suporte')).toBeVisible();
  // O menu continua lá.
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible();

  await page.unroute('**/api/fornecedores');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page).toHaveURL(/\/notas$/);
  await expect(page.getByRole('heading', { name: 'Notas', level: 1 })).toBeVisible();
});

test('sem internet, avisa que tenta de novo quando a conexão voltar', async ({ page, context }) => {
  await entrar(page);
  await context.setOffline(true);
  await expect(page.getByText('Sem conexão com a internet')).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('Sem conexão com a internet')).toBeHidden();
});
