import { expect, test } from '@playwright/test';
import { entrar, gerarCnpj, sufixoUnico } from './apoio';

test('cadastra filial com e-mails e um comercial', async ({ page }) => {
  const sufixo = sufixoUnico();
  const codigo = `F${sufixo}`.slice(0, 10);
  const cnpj = gerarCnpj();

  await entrar(page);
  await page.getByRole('link', { name: 'Filiais e comerciais' }).click();
  await expect(page.getByRole('heading', { name: 'Filiais e comerciais' })).toBeVisible();

  await page.getByRole('button', { name: 'Nova filial' }).first().click();
  await page.getByLabel('Código').fill(codigo);
  await page.getByLabel('Nome', { exact: true }).fill(`Filial ${sufixo} – Brusque`);
  await page.getByLabel('CNPJ').fill(cnpj);
  await expect(page.getByLabel('CNPJ')).toHaveValue(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/);
  await page.getByLabel('Cidade').fill('Brusque');
  await page.getByLabel('UF', { exact: true }).selectOption('SC');
  const emails = page.getByLabel('E-mails da filial');
  await emails.fill('Expedicao@transben.com.br');
  await emails.press('Enter');
  await emails.fill('gerencia@transben.com.br,');
  await expect(
    page.getByRole('button', { name: 'Remover expedicao@transben.com.br' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Salvar' }).click();

  const linha = page.getByRole('row', { name: new RegExp(codigo) });
  await expect(linha).toContainText('Brusque/SC');
  await expect(linha).toContainText('Ativa');
  await expect(linha.getByRole('cell').nth(2)).toHaveText('2');

  // CNPJ repetido é recusado com mensagem clara.
  await page.getByRole('button', { name: 'Nova filial' }).first().click();
  await page.getByLabel('Código').fill(`X${sufixo}`.slice(0, 10));
  await page.getByLabel('Nome', { exact: true }).fill('Repetida');
  await page.getByLabel('CNPJ').fill(cnpj);
  await page.getByLabel('Cidade').fill('Itajaí');
  await page.getByLabel('UF', { exact: true }).selectOption('SC');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Já existe uma filial com este CNPJ.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  // Comercial.
  await page.getByRole('tab', { name: /Comerciais/ }).click();
  await page.getByRole('button', { name: 'Novo comercial' }).first().click();
  await page.getByLabel('Nome', { exact: true }).fill(`João ${sufixo}`);
  await page.getByLabel('E-mail').fill(`joao.${sufixo}@transben.com.br`);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('row', { name: new RegExp(`João ${sufixo}`) })).toContainText(
    'Ativo',
  );
});
