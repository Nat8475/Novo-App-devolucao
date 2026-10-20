import { expect, test } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

test('gera o relatório em PDF e reaproveita o pronto', async ({ page }) => {
  await entrar(page);
  await page.goto('/relatorios');
  await page.getByRole('button', { name: /^Pendentes/ }).click();
  await expect(page.getByRole('heading', { name: 'Relatório pendentes' })).toBeVisible();
  await page.getByRole('button', { name: /^(Gerar PDF|Gerar de novo)$/ }).click();
  await expect(page.getByText(/PDF (gerado|já guardado): Pendentes ·/)).toBeVisible();
  const gerados = page.getByRole('region', { name: 'Gerados' });
  await expect(gerados.getByRole('link', { name: /^Baixar Pendentes ·/ }).first()).toBeVisible();
  // O mesmo período: avisa que já existe um PDF e oferece gerar de novo.
  await page.reload();
  await page.getByRole('button', { name: /^Pendentes/ }).click();
  await expect(page.getByText(/Já existe um PDF deste período/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gerar de novo' })).toBeVisible();
});

test('exporta a lista de notas em CSV com os campos escolhidos', async ({ page }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'avaria');
  const origem = new URL(page.url()).origin;
  const lancada = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave, pallets: 1 }] },
    headers: { origin: origem },
  });
  expect(lancada.ok(), await lancada.text()).toBe(true);
  await page.reload();

  await page.getByRole('button', { name: 'Exportar' }).click();
  const janela = page.getByRole('dialog');
  await expect(janela.getByRole('heading', { name: /^Exportar \d/ })).toBeVisible();
  // Itens só com "Uma linha por item".
  await expect(janela.getByLabel('Descrição')).toBeDisabled();
  await janela.getByRole('button', { name: 'Item da nota' }).click();
  await expect(janela.getByLabel('Descrição')).toBeEnabled();
  await janela.getByRole('button', { name: 'CSV' }).click();
  const download = page.waitForEvent('download');
  await janela.getByRole('button', { name: 'Exportar', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^notas-\d{4}-\d{2}-\d{2}\.csv$/);
});

test('Integrações mostra o cartão Relatórios em PDF', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/integracoes');
  const cartao = page.getByRole('article', { name: 'Relatórios em PDF' });
  await expect(cartao.getByText('Reserva · PDFShift')).toBeVisible();
  await cartao.getByRole('button', { name: 'Gerar PDF de teste' }).click();
  await expect(cartao.getByRole('status')).toContainText('PDF de teste');
});
