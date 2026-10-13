import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('Painel Admin › Integrações: cadastrar e tirar a chave do Meu DANFE', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/integracoes');
  const cartao = page.getByRole('article', { name: 'Meu DANFE' });
  await expect(cartao.getByText('Simulado', { exact: true })).toBeVisible();
  await expect(cartao.getByText('Nenhuma chave cadastrada')).toBeVisible();

  try {
    await cartao.getByRole('button', { name: 'Cadastrar chave' }).click();
    // Chave com espaço: o formulário avisa antes de enviar.
    await cartao.getByLabel('Api-Key').fill('com espaco');
    await cartao.getByRole('button', { name: 'Salvar chave' }).click();
    await expect(cartao.getByRole('alert')).toContainText('não tem espaços');

    await cartao.getByLabel('Api-Key').fill('chave-de-teste-e2e-9X7Q');
    await cartao.getByRole('button', { name: 'Salvar chave' }).click();
    await expect(cartao.getByText('Conectado', { exact: true })).toBeVisible();
    await expect(cartao.getByText('9X7Q')).toBeVisible();
    await expect(cartao.getByText('chave-de-teste-e2e')).toHaveCount(0);
  } finally {
    // Sem chave de novo: os outros testes usam o modo simulado.
    const origem = new URL(page.url()).origin;
    await page.request.delete(`${origem}/api/integracoes/meu-danfe`, {
      headers: { origin: origem },
    });
  }
  await page.reload();
  await expect(cartao.getByText('Simulado', { exact: true })).toBeVisible();
});
