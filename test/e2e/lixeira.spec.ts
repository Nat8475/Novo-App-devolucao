import { expect, test } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

// Lixeira (rodada 4): excluir a nota com motivo, ver na lixeira e restaurar.

test('exclui a nota com motivo e restaura pela lixeira', async ({ page }) => {
  await entrar(page);
  const { chave, numero } = await prepararNota(page, 'falta');
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  const id = ((await resposta.json()) as { notas: { id: number }[] }).notas[0]!.id;

  await page.goto(`/notas/${id}`);
  await page.getByRole('button', { name: 'Excluir', exact: true }).first().click();
  const dialogo = page.getByRole('alertdialog');
  await dialogo.getByRole('button', { name: 'Mandar para a lixeira' }).click();
  await expect(dialogo.getByText('Diga o motivo da exclusão.')).toBeVisible();
  await dialogo.getByLabel('Motivo').fill('Teste de lançamento');
  await dialogo.getByRole('button', { name: 'Mandar para a lixeira' }).click();
  await expect(page).toHaveURL(/\/notas$/);

  await page.goto('/lixeira');
  // O banco local pode ter itens de outras rodadas: a linha é a desta nota.
  const linha = page
    .getByRole('row')
    .filter({ hasText: 'Teste de lançamento' })
    .filter({ hasText: numero });
  await expect(linha).toContainText('30 dias');
  await linha.getByRole('button', { name: 'Restaurar' }).click();
  await expect(page.getByText('Item restaurado.')).toBeVisible();
  await expect(linha).toBeHidden();

  await page.goto(`/notas/${id}`);
  await expect(page.getByText('Restaurada da lixeira').first()).toBeVisible();
});
