import { expect, test, type Page } from '@playwright/test';
import { entrar, sufixoUnico } from './apoio';

/** O banco local é compartilhado entre os testes: volta os status ao padrão no fim. */
async function voltarAoPadrao(page: Page, chave: 'status' | 'classificacaoNotas', valor: object) {
  const origem = new URL(page.url()).origin;
  const r = await page.request.put(`${origem}/api/configuracoes/${chave}`, {
    data: valor,
    headers: { origin: origem },
  });
  expect(r.ok(), await r.text()).toBe(true);
}

test('status: nome e cor com contraste, aplicados nas telas', async ({ page }) => {
  const nome = `Aguardando ${sufixoUnico()}`;
  await entrar(page);
  try {
    await page.goto('/painel-admin/listas-editaveis');
    const cartao = page.getByRole('region', { name: 'Status (nome e cor)' });
    await expect(cartao.getByText('contraste 7,2:1')).toBeVisible();

    await cartao.getByLabel('Nome do status Pendente', { exact: true }).fill(nome);

    // Cor clara demais: avisa e não deixa salvar.
    await cartao.getByLabel(`Cor do status ${nome}`, { exact: true }).selectOption('Outra cor…');
    await cartao.getByLabel(`Código da cor do status ${nome}`).fill('#ffd700');
    await expect(cartao.getByText(/Pouco contraste no tema Claro/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();

    // Opção segura: passa nos três temas.
    await cartao.getByLabel(`Cor do status ${nome}`, { exact: true }).selectOption('Vinho');
    await expect(cartao.getByText(/Pouco contraste/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByRole('button', { name: 'Desfazer' })).toHaveCount(0);

    // A cor troca o token do status para todos; o nome aparece nas listas de status.
    await expect
      .poll(() =>
        page.evaluate<string>(
          "getComputedStyle(document.documentElement).getPropertyValue('--pend').trim()",
        ),
      )
      .toBe('#7a1f3d');
    await page.goto('/painel-admin/destaques');
    await page.getByRole('button', { name: 'Nova regra' }).click();
    await expect(page.getByLabel('Status da nota').locator('option').first()).toHaveText(nome);
  } finally {
    await voltarAoPadrao(page, 'status', {});
  }
});

test('textos de classificação: editar e testar um texto', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/listas-editaveis');
  const cartao = page.getByRole('region', { name: 'Textos de classificação' });
  await expect(cartao.getByRole('textbox', { name: 'Texto de falta 1', exact: true })).toHaveValue(
    'acerto de faltas',
  );

  await cartao.getByRole('button', { name: 'Adicionar texto de falta' }).click();
  await cartao
    .getByRole('textbox', { name: 'Texto de falta 2', exact: true })
    .fill('Acerto de avarias');
  await expect(page.getByRole('alert')).toContainText('está na falta e na avaria');
  await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();

  await cartao
    .getByRole('textbox', { name: 'Texto de falta 2', exact: true })
    .fill('falta de mercadoria');
  await cartao.getByLabel('Testar um texto').fill('NFD REF. FALTA DE MERCADORIA');
  await expect(cartao.getByRole('status')).toHaveText('Seria lançada como Falta.');
  await cartao.getByLabel('Testar um texto').fill('Devolução comum');
  await expect(cartao.getByRole('status')).toHaveText(
    'Nenhum tipo: o usuário escolheria no lançamento.',
  );
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(cartao.getByRole('textbox', { name: 'Texto de falta 2', exact: true })).toHaveCount(
    0,
  );
});
