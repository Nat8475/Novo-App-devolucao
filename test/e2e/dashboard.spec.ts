import { expect, test } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

test('dashboard: situação, análise, editar painel e ficha do fornecedor', async ({ page }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'avaria');
  const origem = new URL(page.url()).origin;
  const lancamento = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(lancamento.ok(), await lancamento.text()).toBe(true);

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  const pendentes = page.getByRole('region', { name: 'Pendentes' });
  await expect(pendentes.getByRole('link', { name: 'Ver notas' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Precisa de atenção hoje' })).toBeVisible();

  // Análise do período: metas, conquistas e o ranking que abre a ficha do fornecedor.
  await page.getByRole('button', { name: 'Análise do período' }).click();
  await expect(page).toHaveURL(/visao=analise/);
  await expect(page.getByRole('region', { name: 'Metas' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Conquistas do mês' })).toBeVisible();
  const ranking = page.getByRole('region', { name: 'Por fornecedor' });
  await ranking.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/fornecedores\/\d+\/painel$/);
  await expect(page.getByRole('region', { name: 'Em aberto', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Devoluções por mês' })).toBeVisible();

  // Editar painel: desliga "Pendentes", salva, e depois restaura o padrão.
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Editar painel' }).click();
  await page.getByRole('checkbox', { name: 'Pendentes' }).uncheck();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('region', { name: 'Pendentes' })).toBeHidden();
  await page.getByRole('button', { name: 'Editar painel' }).click();
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  await expect(page.getByRole('region', { name: 'Pendentes' })).toBeVisible();
});

test('Painel Admin: metas e conquistas, produtividade e consumo', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/metas-e-conquistas');
  await expect(page.getByRole('heading', { name: 'Metas e conquistas' })).toBeVisible();
  const salvar = page.getByRole('button', { name: 'Salvar', exact: true });
  await expect(salvar).toBeDisabled();
  // O banco local fica entre as execuções: usa um valor novo a cada vez.
  const valor = String(100 + Math.floor(Math.random() * 900));
  await page.getByLabel('Valor · Notas pendentes').fill(valor);
  await salvar.click();
  await expect(salvar).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Valor · Notas pendentes')).toHaveValue(valor);
  // Limite do "Prazo cumprido" da ficha do fornecedor, sem valor fixo no código.
  await expect(page.getByLabel(/Prazo cumprido/)).toHaveValue(/^\d+$/);
  // Limite do "falta pouco" das barras de meta do Modo TV.
  await expect(page.getByLabel(/Falta pouco/)).toHaveValue(/^\d+$/);

  await page.goto('/painel-admin/produtividade-e-consumo');
  await expect(page.getByRole('heading', { name: 'Produtividade e consumo' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Meu DANFE' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'E-mails' })).toContainText('de 500 hoje');
});
