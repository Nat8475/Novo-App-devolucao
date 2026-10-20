import { expect, test } from '@playwright/test';
import { entrar, gerarCnpj, sufixoUnico } from './apoio';

test('cadastro manual de fornecedor, completar na ficha e ver na lista', async ({ page }) => {
  const sufixo = sufixoUnico();
  const codigoFilial = `B${sufixo}`.slice(0, 10);
  const nomeFilial = `Filial ${sufixo} – Brusque`;
  const comercial = `Paulo ${sufixo}`;
  const razao = `Têxtil ${sufixo} Ltda`;

  await entrar(page);

  // Filial e comercial para o atendimento.
  const origem = new URL(page.url()).origin;
  const api = (caminho: string, data: object) =>
    page.request.post(`${origem}${caminho}`, { data, headers: { origin: origem } });
  expect(
    (
      await api('/api/filiais', {
        codigo: codigoFilial,
        nome: nomeFilial,
        cnpj: gerarCnpj(),
        cidade: 'Brusque',
        uf: 'SC',
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await api('/api/comerciais', { nome: comercial, email: `paulo.${sufixo}@transben.com.br` })
    ).ok(),
  ).toBe(true);

  // Cadastro manual: abre a ficha, incompleta.
  await page.getByRole('link', { name: 'Fornecedores' }).click();
  await page.getByRole('button', { name: 'Novo fornecedor' }).first().click();
  await page.getByRole('textbox', { name: 'CNPJ', exact: true }).fill(gerarCnpj());
  await page.getByLabel('Razão social').fill(razao);
  await page.getByLabel('Cidade (opcional)').fill('Brusque');
  await page.getByRole('button', { name: 'Cadastrar e completar' }).click();

  await expect(page.getByRole('heading', { name: razao })).toBeVisible();
  await expect(page.getByText('Cadastro incompleto.')).toBeVisible();
  await expect(page.getByText('Falta a filial e os e-mails')).toBeVisible();

  // Completar: filial, comercial, e-mail e freetime próprio.
  await page.getByLabel('Filial responsável').selectOption({ label: nomeFilial });
  await page.getByLabel('Adicionar comercial').selectOption({ label: comercial });
  const emails = page.getByLabel('E-mails de contato do fornecedor');
  await emails.fill(`logistica@${sufixo}.com.br`);
  await emails.press('Enter');
  await page.getByLabel(/^Freetime/).fill('20');
  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(page.getByText('Cadastro salvo.')).toBeVisible();
  await expect(page.getByText('Completo', { exact: true })).toBeVisible();
  await expect(page.getByText('Cadastro incompleto.')).toHaveCount(0);

  // Na lista.
  await page.getByRole('link', { name: 'Fornecedores', exact: true }).first().click();
  const linha = page.getByRole('row', { name: new RegExp(razao) });
  await expect(linha).toContainText(`${codigoFilial} · Brusque`);
  await expect(linha).toContainText(comercial);
  await expect(linha).toContainText('Próprio · 20 d');
  await expect(linha).toContainText('Padrão · 30 d');
  await expect(linha).toContainText('Completo');
});

test('filial criada com a ficha aberta (outra aba) aparece ao clicar no campo', async ({
  page,
}) => {
  const sufixo = sufixoUnico();
  await entrar(page);
  const origem = new URL(page.url()).origin;
  const api = (caminho: string, data: object) =>
    page.request.post(`${origem}${caminho}`, { data, headers: { origin: origem } });

  const fornecedor = await (
    await api('/api/fornecedores', { cnpj: gerarCnpj(), razaoSocial: `Aberto ${sufixo} Ltda` })
  ).json();
  await page.goto(`/fornecedores/${fornecedor.id}`);
  await expect(page.getByRole('heading', { name: `Aberto ${sufixo} Ltda` })).toBeVisible();

  // Filial criada fora desta tela (como em outra aba), com a ficha já aberta.
  const nomeFilial = `Filial ${sufixo} – Outra aba`;
  expect(
    (
      await api('/api/filiais', {
        codigo: `O${sufixo}`.slice(0, 10),
        nome: nomeFilial,
        cnpj: gerarCnpj(),
        cidade: 'Itajaí',
        uf: 'SC',
      })
    ).ok(),
  ).toBe(true);

  const campo = page.getByLabel('Filial responsável');
  await campo.focus();
  await expect(campo.locator('option', { hasText: nomeFilial })).toHaveCount(1);
  await campo.selectOption({ label: nomeFilial });
  await expect(campo).toHaveValue(/\d+/);
});
