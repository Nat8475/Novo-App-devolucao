import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

// Modo TV com link revogável sem login (requisitos §13.6; rodada 5, 3-modo-tv.html).

test('o Admin gera o link, a TV abre sem login e mostra "Link desativado" depois de revogar', async ({
  page,
  browser,
}) => {
  await entrar(page);
  await page.goto('/painel-admin/modo-tv');
  const cartao = page.getByRole('region', { name: 'Link da TV' });
  const gerar = cartao.getByRole('button', { name: /^Gerar link/ });
  await gerar.click();
  if (await page.getByRole('alertdialog').isVisible()) {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Gerar link novo' }).click();
  }
  const endereco = cartao.getByTestId('link-tv');
  await expect(endereco).toHaveText(/\/tv\//);
  const url = (await endereco.textContent())!;
  await expect(cartao.getByText(/Ativo · ainda não aberto/)).toBeVisible();

  // TV, sem login.
  const contexto = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await contexto.newPage();
  await tv.goto(new URL(url).pathname);
  await expect(tv.getByRole('heading', { name: 'Situação agora' })).toBeVisible();
  await expect(tv.getByText('Pendentes')).toBeVisible();
  await expect(tv.getByText(/Painel 1 de \d/)).toBeVisible();
  await expect(tv.locator('html')).toHaveAttribute('data-tema', 'escuro');

  // Admin vê a abertura e revoga.
  await page.reload();
  await expect(cartao.getByText(/Ativo · aberto hoje/)).toBeVisible();
  await cartao.getByRole('button', { name: 'Revogar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Revogar' }).click();
  await expect(cartao.getByText('Sem link')).toBeVisible();

  await tv.reload();
  await expect(tv.getByRole('heading', { name: 'Link desativado' })).toBeVisible();
  await contexto.close();
});

test('a TV mostra as metas do mês e a conquista no painel do mês', async ({ page, browser }) => {
  await entrar(page);
  await page.goto('/painel-admin/modo-tv');
  // O painel Metas aparece na lista do Admin como os demais.
  await expect(page.getByText('Metas do mês')).toBeVisible();
  const origem = new URL(page.url()).origin;
  const configurar = (json: object) =>
    page.request.put(`${origem}/api/configuracoes/modoTv`, {
      data: json,
      headers: { origin: origem },
    });
  expect((await configurar({ paineis: ['metas', 'mes'], trocarSegundos: 5 })).ok()).toBe(true);
  const link = await page.request.post(`${origem}/api/links-tv`, { headers: { origin: origem } });
  const { url } = (await link.json()) as { url: string };

  const contexto = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await contexto.newPage();
  try {
    await tv.goto(new URL(url).pathname);
    await expect(tv.getByRole('heading', { name: 'Metas do mês' })).toBeVisible();
    await expect(tv.getByText(/^meta ≤ /).first()).toBeVisible();
    await expect(tv.getByRole('heading', { name: /^Mês de / })).toBeVisible({ timeout: 10_000 });
    await expect(tv.getByText('Conquista do mês')).toBeVisible();
    // Meta do tempo médio (configuração `metas`) embaixo do Tempo médio.
    await expect(tv.getByText(/^meta ≤ [\d,]+ dias/)).toBeVisible();
  } finally {
    await contexto.close();
    await configurar({ paineis: ['situacao', 'mes', 'fornecedores', 'metas'], trocarSegundos: 20 });
  }
});
