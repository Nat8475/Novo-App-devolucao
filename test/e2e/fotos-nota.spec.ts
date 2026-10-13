import { expect, test } from '@playwright/test';
import { entrar, PNG, prepararNota } from './apoio';

// Fotos tiradas depois do lançamento (decisão do usuário, 13/10/2026).

test('adicionar fotos na nota já lançada', async ({ page }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'avaria');
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  const { notas } = (await resposta.json()) as { notas: { id: number }[] };

  await page.goto(`/notas/${notas[0]!.id}`);
  await page.getByRole('tab', { name: /Anexos/ }).click();
  await page
    .getByLabel('Escolher fotos')
    .setInputFiles([{ name: 'avaria.png', mimeType: 'image/png', buffer: PNG }]);
  await expect(page.getByText('Foto adicionada.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fotos (1)' })).toBeVisible();
  await page.getByRole('tab', { name: /Histórico/ }).click();
  await expect(page.getByText('Fotos adicionadas')).toBeVisible();
});
