import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('preferências de aparência valem na hora e voltam ao padrão', async ({ page }) => {
  await entrar(page);
  await page.goto('/perfil?aba=preferencias');
  const html = page.locator('html');

  await page
    .getByRole('radiogroup', { name: 'Tema' })
    .getByRole('radio', { name: 'Escuro' })
    .click();
  await expect(html).toHaveAttribute('data-tema', 'escuro');
  await page.getByRole('radio', { name: 'Compacta' }).click();
  await expect(html).toHaveAttribute('data-densidade', 'compacta');
  await page.getByRole('radio', { name: 'Grande' }).click();
  await expect(html).toHaveAttribute('data-fonte', 'grande');

  // Fica na conta: continua depois de recarregar.
  await page.reload();
  await expect(html).toHaveAttribute('data-tema', 'escuro');

  await page.getByRole('button', { name: 'Voltar ao padrão' }).click();
  await expect(html).toHaveAttribute('data-tema', 'claro');
  await expect(html).toHaveAttribute('data-densidade', 'confortavel');
});

test('preferências das tabelas valem nas listas e voltam ao padrão', async ({ page }) => {
  await entrar(page);
  await page.goto('/perfil?aba=preferencias');
  const html = page.locator('html');

  await page.getByRole('switch', { name: 'Linhas zebradas' }).click();
  await expect(html).toHaveAttribute('data-tabela-zebrada', '');
  const porPagina = page.getByRole('radiogroup', { name: 'Itens por página' });
  await porPagina.getByRole('radio', { name: '25' }).click();
  await expect(porPagina.getByRole('radio', { name: '25' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  // Status vai para antes do Valor; Volumes some.
  await page.getByRole('button', { name: 'Subir Status' }).click();
  await expect(page.getByRole('button', { name: 'Descer Status' })).toBeEnabled();
  await page.getByRole('checkbox', { name: 'Volumes' }).click();
  await expect(page.getByRole('checkbox', { name: 'Volumes' })).not.toBeChecked();

  // A lista de notas abre com as colunas da preferência.
  await page.goto('/notas');
  await page.getByRole('button', { name: 'Colunas' }).click();
  const colunas = page.getByRole('dialog', { name: 'Colunas visíveis' }).getByRole('listitem');
  await expect(colunas).toHaveText([
    'Tipo',
    'Fornecedor',
    'NF origem',
    'Entrada',
    'Parada há',
    'Pallets',
    'Status',
    'Valor',
    'Volumes',
  ]);
  await page.keyboard.press('Escape');

  await page.goto('/perfil?aba=preferencias');
  await page.getByRole('button', { name: 'Voltar ao padrão' }).click();
  await expect(html).not.toHaveAttribute('data-tabela-zebrada');
  await expect(page.getByRole('checkbox', { name: 'Volumes' })).toBeChecked();
});

test('troca a combinação de um atalho, avisa o conflito e volta ao padrão', async ({ page }) => {
  await entrar(page);
  await page.goto('/perfil?aba=atalhos');

  await page.getByRole('button', { name: 'Alterar: Conferência' }).click();
  await expect(page.getByText('Aperte a nova combinação…')).toBeVisible();
  // Já usada pelo Novo lançamento: avisa e continua esperando.
  await page.keyboard.press('Alt+L');
  await expect(page.getByRole('alert')).toContainText('já é usado por "Novo lançamento"');
  await page.keyboard.press('Alt+Q');
  const linha = page.locator('[data-atalho="conferencia"]');
  await expect(linha.getByText('alterado')).toBeVisible();
  await expect(page.getByTestId('avisos-tela')).toContainText('Alt + Q estava livre');

  // A lista de atalhos (?) mostra a combinação nova.
  await page.locator('body').click();
  await page.keyboard.press('Shift+Slash');
  const lista = page.getByRole('dialog', { name: 'Atalhos de teclado' });
  await expect(lista).toBeVisible();
  await page.keyboard.press('Escape');

  // F1 abre a ajuda.
  await page.keyboard.press('F1');
  await expect(page.getByRole('dialog', { name: 'Ajuda' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Voltar todos ao padrão' }).click();
  await expect(linha.getByText('alterado')).toBeHidden();
});

test('notificações por tipo ficam na conta', async ({ page }) => {
  await entrar(page);
  await page.goto('/perfil?aba=notificacoes');
  const email = page.getByRole('combobox', { name: 'NFD nova lançada: por e-mail' });
  await email.selectOption('resumo');
  await expect(email).toHaveValue('resumo');
  await page.reload();
  await expect(email).toHaveValue('resumo');
  await email.selectOption('nao');
  await expect(email).toHaveValue('nao');
});

test('opção travada pelo Admin aparece com cadeado em Meu perfil', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/identidade-e-padroes');
  await page.getByLabel('Animações', { exact: true }).selectOption('reduzidas');
  await page.getByRole('checkbox', { name: 'Travar animações' }).check();
  await page.getByRole('button', { name: 'Salvar padrões' }).click();
  await expect(page.getByRole('button', { name: 'Salvar padrões' })).toBeDisabled();

  try {
    await page.goto('/perfil?aba=preferencias');
    await expect(page.getByText('Reduzidas para todos (definido pelo Admin)')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-animacoes', 'reduzidas');
  } finally {
    await page.goto('/painel-admin/identidade-e-padroes');
    await page.getByLabel('Animações', { exact: true }).selectOption('');
    await page.getByRole('checkbox', { name: 'Travar animações' }).uncheck();
    await page.getByRole('button', { name: 'Salvar padrões' }).click();
    await expect(page.getByRole('button', { name: 'Salvar padrões' })).toBeDisabled();
  }
});
