import { expect, test } from '@playwright/test';
import { entrar, sufixoUnico } from './apoio';

test('webhooks: cadastra, envia teste, vê o histórico e exclui', async ({ page }) => {
  const nome = `n8n ${sufixoUnico()}`;
  await entrar(page);
  await page.goto('/painel-admin/webhooks');
  await expect(page.getByRole('heading', { name: 'Webhooks', level: 2 })).toBeVisible();

  await page.getByRole('button', { name: 'Novo webhook' }).first().click();
  const form = page.getByRole('form', { name: 'Novo webhook' });
  await form.getByLabel('Nome').fill(nome);
  await form.getByLabel('Endereço').fill('http://exemplo.com.br');
  await form.getByLabel('Fornecedor criado').check();
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(form.getByText('Use um endereço que comece com https://.')).toBeVisible();

  // Endereço que não responde: o teste falha e fica no histórico para nova tentativa.
  await form.getByLabel('Endereço').fill('https://localhost:1/webhook');
  await form.getByRole('button', { name: 'Salvar' }).click();

  const cartao = page.getByRole('form', { name: nome });
  await expect(cartao.getByText(/•••••• \w{4}/)).toBeVisible();
  await expect(cartao.getByLabel('Fornecedor criado')).toBeChecked();

  await cartao.getByRole('button', { name: 'Enviar teste' }).click();
  await expect(cartao.getByRole('status')).toContainText('Teste não entregue');
  const historico = page.getByRole('region', { name: 'Histórico de entregas' });
  await expect(historico.getByRole('row').filter({ hasText: 'teste' })).toContainText('1ª');

  await cartao.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('form', { name: nome })).toHaveCount(0);
});
