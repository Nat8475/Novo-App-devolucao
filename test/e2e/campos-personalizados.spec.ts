import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota, sufixoUnico } from './apoio';

// Campos personalizados (requisitos §17; rodada 3c, "Listas e campos"): o Admin cria o campo,
// ele aparece no detalhe da nota para preencher e filtra a lista de notas.

/** O banco local é persistente: desativa os campos criados aqui para não aparecerem em outros testes. */
async function desativarCampos(page: Page, nome: string) {
  const origem = new URL(page.url()).origin;
  const r = await page.request.get(`${origem}/api/campos-personalizados?entidade=nota`);
  const { campos } = (await r.json()) as { campos: { id: number; nome: string }[] };
  for (const c of campos.filter((x) => x.nome.startsWith(nome))) {
    await page.request.patch(`${origem}/api/campos-personalizados/${c.id}`, {
      data: { nome: c.nome, ativo: false },
      headers: { origin: origem },
    });
  }
}

const NOME = 'Lote E2E';

test.afterEach(async ({ page }) => {
  if (page.url().startsWith('http')) await desativarCampos(page, NOME);
});

test('cria o campo no Painel Admin, preenche na nota e filtra a lista', async ({ page }) => {
  await entrar(page);
  const nome = `${NOME} ${sufixoUnico()}`;

  await page.goto('/painel-admin/campos-personalizados');
  await page.getByRole('button', { name: 'Novo campo' }).click();
  await page.getByLabel('Nome').fill(nome);
  await page.getByRole('button', { name: 'Salvar' }).click();
  const lista = page.getByRole('region', { name: 'Campos de NFD' });
  await expect(lista).toContainText(nome);

  const { chave, numero } = await prepararNota(page, 'falta');
  const origem = new URL(page.url()).origin;
  const lancada = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(lancada.ok(), await lancada.text()).toBe(true);
  const { notas } = (await (
    await page.request.get(`${origem}/api/notas?aba=todas&busca=${numero}`)
  ).json()) as { notas: { id: number }[] };

  await page.goto(`/notas/${notas[0].id}`);
  const valor = `L-${sufixoUnico()}`;
  await page.getByLabel(nome).fill(valor);
  await page.getByRole('button', { name: 'Salvar campos' }).click();
  await expect(page.getByText('Campos salvos.')).toBeVisible({ timeout: 15_000 });

  await page.goto('/notas?aba=todas');
  await page.getByLabel('Campo personalizado').selectOption({ label: `Campo: ${nome}` });
  await page.getByLabel(`Valor de ${nome}`).fill(valor);
  await page.getByLabel(`Valor de ${nome}`).press('Enter');
  await expect(page).toHaveURL(/valorCampo=/);
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('preenche no detalhe do celular e filtra na gaveta', async ({ page }) => {
    await entrar(page);
    const origem = new URL(page.url()).origin;
    const nome = `${NOME} ${sufixoUnico()}`;
    const criado = await page.request.post(`${origem}/api/campos-personalizados`, {
      data: { entidade: 'nota', nome, tipo: 'texto' },
      headers: { origin: origem },
    });
    expect(criado.ok(), await criado.text()).toBe(true);

    const { chave, numero } = await prepararNota(page, 'falta');
    const lancada = await page.request.post(`${origem}/api/lancamentos`, {
      data: { notas: [{ chave }] },
      headers: { origin: origem },
    });
    expect(lancada.ok(), await lancada.text()).toBe(true);
    const { notas } = (await (
      await page.request.get(`${origem}/api/notas?aba=todas&busca=${numero}`)
    ).json()) as { notas: { id: number }[] };

    await page.goto(`/notas/${notas[0].id}`);
    const valor = `L-${sufixoUnico()}`;
    await page.getByLabel(nome).fill(valor);
    await page.getByRole('button', { name: 'Salvar campos' }).click();
    await expect(page.getByText('Campos salvos.')).toBeVisible({ timeout: 15_000 });

    await page.goto('/notas?aba=todas');
    await page.getByRole('button', { name: /^Filtros/ }).click();
    const gaveta = page.getByRole('dialog', { name: 'Filtros' });
    await gaveta.getByLabel('Campo personalizado').selectOption({ label: `Campo: ${nome}` });
    await gaveta.getByLabel(`Valor de ${nome}`).fill(valor);
    await gaveta.getByLabel(`Valor de ${nome}`).press('Enter');
    await expect(page).toHaveURL(/valorCampo=/);
    await expect(gaveta.getByRole('button', { name: 'Ver 1 nota' })).toBeVisible();
  });
});
