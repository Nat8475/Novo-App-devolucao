import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { entrar, gerarChave, prepararNota } from './apoio';
import { gerarVideoCodigo } from './video-codigo';

// A câmera falsa do Chromium mostra o código de barras desta chave.
const chave = gerarChave();
const video = fileURLToPath(new URL('../../test-results/camera-danfe.y4m', import.meta.url));
gerarVideoCodigo(chave, video);

test.use({
  viewport: { width: 1180, height: 820 },
  hasTouch: true,
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${video}`,
    ],
  },
});

test('lançamento no tablet: lê a chave do DANFE pela câmera', async ({ page }) => {
  await entrar(page);
  const { numero } = await prepararNota(page, 'falta', chave);
  await page.goto('/lancamento');

  await page.getByRole('button', { name: 'Ler pela câmera' }).click();
  const camera = page.getByRole('dialog', { name: 'Ler código' });
  await expect(camera.getByText(`NFD ${numero} lida`)).toBeVisible({ timeout: 15_000 });
  await camera.getByRole('button', { name: 'Concluir' }).click();
  await expect(camera).toBeHidden();

  await expect(page.getByRole('button', { name: `Nota ${numero}` })).toBeVisible();
});

test.describe('celular', () => {
  test.use({ viewport: { width: 400, height: 800 }, isMobile: true });

  test('notas: busca pela câmera acha a nota lançada e abre', async ({ page }) => {
    await entrar(page);
    const { numero } = await prepararNota(page, 'falta', chave);
    const origem = new URL(page.url()).origin;
    // Lança a nota da câmera (se o teste anterior não lançou).
    await page.request.post(`${origem}/api/lancamentos`, {
      data: { notas: [{ chave }] },
      headers: { origin: origem },
    });

    await page.getByRole('button', { name: 'Buscar pela câmera' }).click();
    const camera = page.getByRole('dialog', { name: 'Ler código' });
    await expect(camera.getByText(`NFD ${numero} encontrada`)).toBeVisible({ timeout: 15_000 });
    await camera.getByRole('button', { name: 'Abrir a nota' }).click();
    await expect(camera).toBeHidden();
    await expect(page).toHaveURL(/nota=\d+/);
    await expect(
      page.getByRole('dialog', { name: 'Detalhe da nota' }).getByText(numero),
    ).toBeVisible();
  });
});
