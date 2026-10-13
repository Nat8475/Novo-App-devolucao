import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('Painel Admin › Cloudflare: mostra ambiente, recursos, segredos e uso de exemplo', async ({
  page,
}) => {
  await entrar(page);
  await page.goto('/painel-admin');
  await page.getByRole('link', { name: 'Cloudflare' }).first().click();
  await expect(page.getByRole('heading', { name: 'Cloudflare', level: 2 })).toBeVisible();

  await expect(page.getByRole('article', { name: 'Ambiente' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Banco de dados (D1)' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Arquivos (R2)' })).toBeVisible();
  const segredos = page.getByRole('article', { name: 'Segredos' });
  await expect(segredos.getByText('CHAVE_CRIPTOGRAFIA')).toBeVisible();

  // Sem token, no computador local: valores de exemplo.
  await expect(page.getByText('Exemplo', { exact: true })).toBeVisible();
  await expect(page.getByText('Nenhum token cadastrado')).toBeVisible();

  // ID da conta inválido: o formulário avisa antes de enviar.
  await page.getByRole('button', { name: 'Cadastrar token' }).click();
  await page.getByLabel('Token da API').fill('token-com-mais-de-vinte-letras');
  await page.getByLabel('ID da conta').fill('123');
  await page.getByRole('button', { name: 'Salvar token' }).click();
  await expect(page.getByRole('alert')).toContainText('32 letras e números');
});
