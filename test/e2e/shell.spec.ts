import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test.beforeEach(async ({ page }) => {
  await entrar(page);
});

test('abre na lista de notas com o menu principal', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1, name: 'Notas' })).toBeVisible();

  const menu = page.getByRole('navigation', { name: 'Menu principal' });
  await expect(menu.getByRole('link', { name: 'Notas', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await menu.getByRole('link', { name: 'Fornecedores' }).click();
  await expect(page).toHaveURL(/\/fornecedores$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Fornecedores' })).toBeVisible();
});

test('mostra página não encontrada para endereço desconhecido', async ({ page }) => {
  await page.goto('/endereco-que-nao-existe');
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
});

test('API de saúde responde', async ({ request }) => {
  const resposta = await request.get('/api/saude');
  expect(resposta.ok()).toBe(true);
  expect(await resposta.json()).toMatchObject({ ok: true, banco: 'ok' });
});
