import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('admin cria cargo e usuário; o usuário entra só com as permissões do cargo', async ({
  page,
}) => {
  // Nomes únicos: o banco local guarda os dados entre uma execução e outra.
  const sufixo = Date.now().toString(36);
  const nomeCargo = `Operação ${sufixo}`;
  const email = `lucas.${sufixo}@exemplo.com`;

  await entrar(page);
  await page.getByRole('link', { name: 'Painel Admin' }).click();
  await page.getByRole('link', { name: 'Usuários' }).click();
  await expect(page).toHaveURL(/\/painel-admin\/usuarios$/);

  // Cargo novo com duas permissões.
  await page.getByRole('link', { name: 'Cargos e permissões' }).click();
  await page.getByRole('button', { name: 'Novo cargo' }).click();
  await page.getByLabel('Nome do cargo').fill(nomeCargo);
  await page.getByRole('switch', { name: 'Lançar NFDs e enviar e-mail de NFD' }).click();
  await page.getByRole('switch', { name: 'Consultar notas, transferências e relatórios' }).click();
  await page.getByRole('button', { name: 'Criar cargo' }).click();
  await expect(page.getByRole('button', { name: new RegExp(nomeCargo) })).toContainText(
    '2 permissões · 0 usuários',
  );

  // Administrador é protegido.
  await page.getByRole('button', { name: /^Administrador/ }).click();
  await expect(page.getByLabel('Nome do cargo')).toBeDisabled();

  // Usuário novo com o cargo: aparece como convite pendente.
  await page.getByRole('link', { name: 'Usuários' }).click();
  await page.getByRole('button', { name: 'Novo usuário' }).click();
  await page.getByLabel('E-mail da conta Google').fill(email);
  await page.getByLabel('Cargo', { exact: true }).selectOption({ label: nomeCargo });
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  const linha = page.getByRole('row', { name: new RegExp(email) });
  await expect(linha).toContainText('Convite pendente');
  await expect(linha).toContainText(nomeCargo);

  // O usuário entra e não vê o Painel Admin.
  await page.getByRole('button', { name: /^Conta de / }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await entrar(page, email);
  await expect(page.getByRole('link', { name: 'Painel Admin' })).toHaveCount(0);
  await page.goto('/painel-admin/usuarios');
  await expect(page.getByRole('heading', { name: 'Sem permissão para esta tela' })).toBeVisible();

  // Com "Consultar" e sem as de cadastro, os cadastros abrem só para ver.
  await page.goto('/fornecedores');
  await expect(page.getByText(/^Somente leitura\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Novo fornecedor' })).toHaveCount(0);
  await page.goto('/filiais-e-comerciais');
  await expect(page.getByText(/^Somente leitura\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova filial' }).first()).toBeDisabled();
});
