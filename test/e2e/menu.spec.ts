import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('usuário fica no fim do menu lateral e, no topo, só a foto com as opções', async ({
  page,
}) => {
  await entrar(page);

  // Lateral (padrão): usuário com nome e cargo no fim do menu.
  const conta = page.getByRole('button', { name: /^Conta de / });
  await expect(conta).toContainText('Administrador');

  // Configurações leva ao perfil, onde se escolhe o menu no topo.
  await conta.click();
  await page.getByRole('menuitem', { name: 'Configurações' }).click();
  await expect(page).toHaveURL(/\/perfil\?aba=preferencias$/);
  await page.getByRole('radio', { name: 'Topo', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Topo', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // Topo: só a foto (sem nome à mostra); as opções abrem ao clicar.
  const foto = page.getByRole('button', { name: /^Conta de / });
  await expect(foto).not.toContainText('Administrador');
  await foto.click();
  await expect(page.getByRole('menuitem', { name: 'Configurações' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeVisible();
  await page.keyboard.press('Escape');

  // A escolha fica na conta: continua no topo depois de recarregar.
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Topo', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // Volta ao padrão para não afetar os outros testes.
  await page.getByRole('radio', { name: 'Lateral', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Conta de / })).toContainText('Administrador');
});
