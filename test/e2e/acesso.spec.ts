import { expect, test } from '@playwright/test';
import { EMAIL_ADMIN, entrar } from './apoio';

test('sem login, as telas levam ao login', async ({ page }) => {
  await page.goto('/notas');
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await expect(page.getByText('Login simulado.')).toBeVisible();
});

test('administrador inicial entra, vê o Painel Admin e sai', async ({ page }) => {
  await entrar(page);
  await expect(page.getByText(EMAIL_ADMIN.split('@')[0]).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Painel Admin' })).toBeVisible();

  await page.getByRole('button', { name: /^Conta de / }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto('/notas');
  await expect(page).toHaveURL(/\/entrar$/);
});

test('e-mail não cadastrado vê "Acesso não autorizado"', async ({ page }) => {
  await page.goto('/entrar/simulado');
  await page.getByLabel('E-mail').fill('desconhecido@exemplo.com');
  await page.getByLabel('Nome (opcional)').fill('Pessoa Desconhecida');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/\/acesso-negado$/);
  await expect(page.getByRole('heading', { name: 'Acesso não autorizado' })).toBeVisible();
  await expect(page.getByText('desconhecido@exemplo.com')).toBeVisible();
  await expect(page.getByText('A tentativa foi registrada na auditoria')).toBeVisible();
});
