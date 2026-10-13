import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

// Telas vazias e carregando (rodada 8) no detalhe da nota e no lançamento.

/** Lança uma NFD de falta (sem fotos e sem e-mail) e devolve o id e o número. */
async function lancarFalta(page: Page) {
  const { chave, numero } = await prepararNota(page, 'falta');
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  const corpo = (await resposta.json()) as { notas: { id: number }[] };
  return { id: corpo.notas[0]!.id, numero };
}

test('detalhe da nota: carregando, abas vazias e nota não encontrada', async ({ page }) => {
  await entrar(page);
  const { id } = await lancarFalta(page);

  // Carregando: esqueleto no formato do detalhe até a resposta chegar.
  let liberar = () => {};
  const liberado = new Promise<void>((resolver) => (liberar = resolver));
  await page.route(`**/api/notas/${id}`, async (rota) => {
    await liberado;
    // Sem itens, anexos nem eventos, para ver as abas vazias.
    const resposta = await rota.fetch();
    const nota = await resposta.json();
    await rota.fulfill({
      response: resposta,
      json: { ...nota, itens: [], anexos: [], temXml: false, eventos: [] },
    });
  });
  await page.goto(`/notas/${id}`);
  const carregando = page.locator('[aria-busy="true"]');
  await expect(carregando).toContainText('Carregando a nota…');
  liberar();
  await expect(carregando).toHaveCount(0);
  await expect(page.getByText('Nenhum evento registrado ainda.')).toBeVisible();

  await page.getByRole('tab', { name: /Itens/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum item' })).toContainText(
    'A nota não tem itens.',
  );
  await page.getByRole('tab', { name: /Anexos/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum anexo' })).toContainText(
    'A falta não precisa de foto.',
  );
  await page.getByRole('tab', { name: /E-mails/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum e-mail' })).toContainText(
    'Nenhum e-mail foi enviado para esta nota.',
  );
  await page.getByRole('tab', { name: /Histórico/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum evento' })).toBeVisible();

  // Nota que não existe: explica e leva para a lista.
  await page.goto('/notas/999999999');
  const naoEncontrada = page.getByRole('status').filter({ hasText: 'Nota não encontrada' });
  await expect(naoEncontrada).toContainText('erro de digitação no número ou um link antigo');
  await naoEncontrada.getByRole('link', { name: 'Ver as notas' }).click();
  await expect(page).toHaveURL(/\/notas$/);

  await page.goto('/notas/abc');
  await expect(page.getByRole('status').filter({ hasText: 'Nota não encontrada' })).toBeVisible();
});

test.describe('celular', () => {
  test.use({ viewport: { width: 400, height: 800 }, hasTouch: true });

  test('detalhe da nota: carregando e não encontrada', async ({ page }) => {
    await entrar(page);
    const { id, numero } = await lancarFalta(page);

    let liberar = () => {};
    const liberado = new Promise<void>((resolver) => (liberar = resolver));
    await page.route(`**/api/notas/${id}`, async (rota) => {
      await liberado;
      await rota.continue();
    });
    await page.goto(`/notas/${id}`);
    await expect(page.locator('[aria-busy="true"]')).toContainText('Carregando a nota…');
    liberar();
    await expect(page.getByRole('heading', { name: numero })).toBeVisible();

    await page.goto('/notas/999999999');
    await expect(page.getByRole('status').filter({ hasText: 'Nota não encontrada' })).toBeVisible();
  });

  test('coletor: antes da primeira leitura', async ({ page }) => {
    await entrar(page);
    await page.goto('/lancamento');
    await expect(page.getByRole('status').filter({ hasText: 'Nenhuma nota lida' })).toContainText(
      'aperte o gatilho',
    );
  });
});

test('lançamento: opções de envio carregando e com erro', async ({ page }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'falta');

  let responder = (_falhar: boolean) => {};
  const resposta = new Promise<boolean>((resolver) => (responder = resolver));
  await page.route('**/api/lancamentos/config', async (rota) => {
    if (await resposta) {
      await rota.fulfill({ status: 500, json: { erro: 'Falha de teste.' } });
    } else {
      await rota.continue();
    }
  });

  await page.goto('/lancamento');
  await page.getByLabel('Leitura de código').fill(chave);
  const resumo = page.getByRole('complementary', { name: 'Resumo' });
  await expect(resumo.locator('[aria-busy="true"]')).toContainText(
    'Carregando as opções de envio…',
  );

  responder(true);
  await expect(resumo).toContainText('Não foi possível carregar as opções de envio.', {
    timeout: 15_000,
  });
  await expect(resumo.getByRole('button', { name: /Lançar/ })).toBeDisabled();

  // Tentar de novo, agora sem falha: as opções aparecem.
  await page.unroute('**/api/lancamentos/config');
  await resumo.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(resumo.locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(resumo).not.toContainText('Não foi possível carregar');
});
