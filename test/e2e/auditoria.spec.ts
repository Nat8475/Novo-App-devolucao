import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('Painel Admin › Auditoria: lista, filtra, mostra o detalhe e exporta', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin');
  await page.getByRole('link', { name: 'Auditoria' }).first().click();
  await expect(page.getByRole('heading', { name: 'Auditoria', level: 2 })).toBeVisible();

  // A entrada de quem acabou de entrar aparece em "hoje e ontem".
  await page.getByLabel('Ação').selectOption('acessos');
  await expect(page).toHaveURL(/tipo=acessos/);
  const entrada = page.getByRole('button', { name: 'Entrou no sistema' }).first();
  await expect(entrada).toBeVisible();

  // Detalhe com quem, quando e os campos.
  await entrada.click();
  const detalhe = page.getByRole('dialog', { name: 'Entrou no sistema' });
  await expect(detalhe.getByText('acesso.entrada')).toBeVisible();
  await expect(detalhe.getByText('Manter conectado')).toBeVisible();
  await detalhe.getByRole('button', { name: 'Fechar' }).click();

  // Exportar baixa o CSV e a exportação fica registrada.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Exportar' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^auditoria-.*\.csv$/);

  await page.getByLabel('Ação').selectOption('exportacoes');
  await expect(page.getByRole('button', { name: 'Exportou dados' }).first()).toBeVisible();

  // Busca sem resultado mostra o estado vazio.
  await page.getByLabel('Buscar na auditoria').fill('nada-com-este-texto-xyz');
  await page.getByLabel('Buscar na auditoria').press('Enter');
  await expect(page.getByText('Nada combina com os filtros')).toBeVisible();
});

test('Painel Admin › Integrações: mostra o espaço usado no armazenamento', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/integracoes');
  const cartao = page.getByRole('article', { name: 'Armazenamento de arquivos' });
  await expect(cartao.getByText('Espaço usado')).toBeVisible();
  await expect(cartao.getByText(/de 10 GB/)).toBeVisible();
  await expect(cartao.getByRole('meter', { name: 'Espaço usado no armazenamento' })).toBeVisible();
  await expect(cartao.getByText(/Aviso automático a partir de 80%/)).toBeVisible();
});
