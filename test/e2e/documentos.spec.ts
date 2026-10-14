import { expect, test } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

// Documentos impressos (requisitos §12): abrir pelo detalhe da nota e montar na folha.

test('detalhe da nota abre a Ficha 002 e as etiquetas numa aba nova', async ({ page, context }) => {
  await entrar(page);
  const { chave, numero: formatado } = await prepararNota(page, 'falta');
  const numero = formatado.replaceAll('.', '');
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  const id = ((await resposta.json()) as { notas: { id: number }[] }).notas[0]!.id;

  await page.goto(`/notas/${id}`);
  await page.getByRole('button', { name: 'Imprimir' }).click();
  const [ficha] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('menuitem', { name: 'Ficha 002' }).click(),
  ]);
  await expect(ficha).toHaveURL(new RegExp(`/imprimir/ficha-002\\?notas=${id}$`));
  await expect(ficha.getByText('FICHA 002 – DEPÓSITO', { exact: true })).toBeVisible();
  await expect(ficha.getByText(String(numero), { exact: true }).first()).toBeVisible();
  await expect(
    ficha.getByRole('img', { name: `Código de barras ${numero}`, exact: true }),
  ).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Imprimir' })).toBeEnabled();

  await ficha.goto(`/imprimir/etiquetas?notas=${id}&modelo=nf`);
  await expect(ficha.getByRole('img', { name: 'QR Code da nota' })).toBeVisible();
  await ficha.getByLabel('Formato das etiquetas').selectOption('a4');
  await expect(ficha.locator('.doc-folha-etiquetas')).toHaveCount(1);

  await ficha.goto('/imprimir/ficha-002');
  await expect(ficha.getByText('Endereço do documento incompleto')).toBeVisible();
});
