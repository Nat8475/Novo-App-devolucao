import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota, sufixoUnico } from './apoio';

// Visões (rodada 7, "Visões e destaques"; rodada 8): destaques globais na lista de notas,
// sugestões do filtro sem resultado e favoritos no trilho do tablet e no menu do topo.

/** Os destaques são de todos e o banco local é persistente: volta ao padrão no fim. */
async function restaurarDestaques(page: Page) {
  const origem = new URL(page.url()).origin;
  await page.request.put(`${origem}/api/configuracoes/destaques`, {
    data: {},
    headers: { origin: origem },
  });
}

async function lancar(page: Page, tipo: 'falta' | 'avaria') {
  const { chave, numero } = await prepararNota(page, tipo);
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  return numero;
}

test.afterEach(async ({ page }) => {
  if (page.url().startsWith('http')) await restaurarDestaques(page);
});

test('destaques globais: regras no Painel Admin e cores na lista de notas', async ({ page }) => {
  await entrar(page);
  await restaurarDestaques(page);
  const numero = await lancar(page, 'avaria');

  await page.goto('/painel-admin/destaques');
  const regras = page.getByRole('list', { name: 'Regras de destaque' });
  await expect(regras.getByRole('listitem')).toHaveCount(2);
  await expect(regras).toContainText('Pendente parada há mais de 30 dias → vermelho');
  // Prévia: a nota de 57 dias pega a primeira regra.
  await expect(page.getByTitle('Destaque: Pendente parada há mais de 30 dias')).toContainText(
    '3.184.052',
  );

  // Nova regra: avaria pendente, de qualquer idade, em azul; sobe para o topo.
  await page.getByRole('button', { name: 'Nova regra' }).click();
  const painel = page.getByRole('dialog', { name: 'Nova regra' });
  await painel.getByLabel('Tipo').selectOption({ label: 'Avaria' });
  await painel.getByLabel('Parada há mais de (dias)').fill('');
  await painel.getByRole('button', { name: 'Adicionar regra' }).click();
  await expect(painel.getByText('Informe os dias da regra.')).toBeVisible();
  await painel.getByLabel('Parada há mais de (dias)').fill('0');
  await painel.getByRole('radio', { name: 'Azul' }).check();
  await painel.getByRole('button', { name: 'Adicionar regra' }).click();
  await expect(painel).toBeHidden();
  const nova = 'regra "Pendente de avaria"';
  await page.getByRole('button', { name: `Subir a ${nova}` }).click();
  await page.getByRole('button', { name: `Subir a ${nova}` }).click();
  await expect(regras.getByRole('listitem').first()).toContainText('Pendente de avaria → azul');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeHidden();

  // Na lista, a avaria ganha a cor e a descrição da regra (também para o leitor de tela).
  await page.goto(`/notas?busca=${numero.replaceAll('.', '')}`);
  const linha = page.locator('tbody tr', { hasText: numero });
  await expect(linha).toHaveAttribute('title', 'Destaque: Pendente de avaria');
  await expect(linha).toHaveClass(/bg-info-bg/);

  // Desligada, a regra deixa de valer.
  await page.goto('/painel-admin/destaques');
  await page.getByRole('switch', { name: 'Ligar a regra "Pendente de avaria"' }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeHidden();
  await page.goto(`/notas?busca=${numero.replaceAll('.', '')}`);
  await expect(page.locator('tbody tr', { hasText: numero })).not.toHaveAttribute('title');
});

test('filtro sem resultado sugere o tipo que tem notas', async ({ page }) => {
  await entrar(page);
  const numero = await lancar(page, 'avaria');
  const busca = numero.replaceAll('.', '');

  await page.goto(`/notas?tipo=falta&busca=${busca}`);
  const vazio = page.getByRole('status').filter({ hasText: 'Nenhuma nota com estes filtros' });
  await expect(vazio).toContainText('Há 1 nota de avaria com os mesmos filtros.');
  await vazio.getByRole('button', { name: 'Ver a avaria' }).click();
  await expect(page).toHaveURL(/tipo=avaria/);
  await expect(page.locator('tbody tr', { hasText: numero })).toBeVisible();
});

test.describe('tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('favoritos no trilho de ícones', async ({ page }) => {
    await entrar(page);
    const origem = new URL(page.url()).origin;
    const nome = `Favorita ${sufixoUnico()}`;
    const criada = await page.request.post(`${origem}/api/visoes`, {
      data: { nome, filtros: { aba: 'todas', tipo: 'avaria' }, favorito: true },
      headers: { origin: origem },
    });
    expect(criada.ok(), await criada.text()).toBe(true);
    const { id } = (await criada.json()) as { id: number };

    try {
      await page.goto('/perfil');
      const menu = page.getByRole('navigation', { name: 'Menu principal' });
      await menu.getByRole('button', { name: 'Favoritos' }).click();
      await page.getByRole('menuitem', { name: nome }).click();
      await expect(page).toHaveURL(new RegExp(`visao=${id}`));
      await expect(page.getByLabel('Tipo')).toHaveValue('avaria');
    } finally {
      await page.request.delete(`${origem}/api/visoes/${id}`, { headers: { origin: origem } });
    }
  });
});
