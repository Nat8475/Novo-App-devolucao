import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

test('retenção: prazos com mínimo legal e carimbo das fotos', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/identidade-e-padroes');
  await page.getByRole('link', { name: 'Retenção' }).click();
  await expect(page).toHaveURL(/\/painel-admin\/retencao$/);
  await expect(page.getByRole('heading', { name: 'Retenção e carimbo das fotos' })).toBeVisible();
  await expect(page.getByText('Próxima limpeza:')).toBeVisible();

  // XMLs e registros de acesso já têm limpeza; comprovantes, relatórios e lixeira ainda não.
  const prazos = page.getByRole('region', { name: 'Prazos de guarda' });
  await expect(prazos.getByText('Entra com as transferências')).toBeVisible();
  await expect(prazos.getByText('Entra com a auditoria')).toBeHidden();
  await expect(
    prazos.getByText(
      'Entradas, saídas, acessos negados, visualizações e downloads. Mínimo: 6 meses',
    ),
  ).toBeVisible();

  // Abaixo do mínimo legal não deixa salvar.
  const xmls = page.getByLabel('XMLs das notas', { exact: true });
  await xmls.fill('4');
  await expect(page.getByText('XMLs das notas: o mínimo legal é 5 anos.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();
  await page.getByLabel('Unidade · XMLs das notas').selectOption('dias');
  await xmls.fill('1827');
  await expect(page.getByText('XMLs das notas: o mínimo legal é 5 anos.')).toBeHidden();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(xmls).toHaveValue(/\d+/);

  // Alterna o prazo das fotos entre 12 e 11 meses: o banco local guarda o da execução anterior.
  const fotos = page.getByLabel('Fotos das NFDs', { exact: true });
  const novo = (await fotos.inputValue()) === '12' ? '11' : '12';
  await fotos.fill(novo);
  await page.getByLabel('Unidade · Fotos das NFDs').selectOption('meses');

  // Carimbo: o exemplo mostra o que vai na foto.
  const fornecedor = page.getByRole('checkbox', { name: 'Fornecedor' });
  const marcarFornecedor = !(await fornecedor.isChecked());
  await fornecedor.setChecked(marcarFornecedor);
  const exemplo = page.getByRole('figure', { name: 'Exemplo de foto com o carimbo' });
  if (marcarFornecedor) await expect(exemplo).toContainText('Têxtil Vale Azul');
  else await expect(exemplo).not.toContainText('Têxtil Vale Azul');

  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();
  await page.reload();
  await expect(fotos).toHaveValue(novo);
  await expect(page.getByRole('checkbox', { name: 'Fornecedor' })).toBeChecked({
    checked: marcarFornecedor,
  });
});
