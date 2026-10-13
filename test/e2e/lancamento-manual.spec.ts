import { expect, test } from '@playwright/test';
import { entrar, gerarCnpj, sufixoUnico } from './apoio';

/** Imagem PNG pequena (64×48, cinza) para simular a foto da câmera. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAlklEQVR4nNXOQREAAAyDMKRX+kTw4BYFYc9RByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AHrADqdAQ+lBuUWAAAAAElFTkSuQmCC',
  'base64',
);

test('lançamento manual: conferência, fornecedor do cadastro, itens, foto e repetição', async ({
  page,
}) => {
  const razao = `Metalúrgica ${sufixoUnico()} Ltda`;
  const numero = String(Math.floor(1e6 + Math.random() * 8e8));

  await entrar(page);
  const origem = new URL(page.url()).origin;
  const criado = await page.request.post(`${origem}/api/fornecedores`, {
    data: { cnpj: gerarCnpj(), razaoSocial: razao },
    headers: { origin: origem },
  });
  expect(criado.ok()).toBe(true);

  await page.getByRole('link', { name: 'Lançamento', exact: true }).click();
  await page.getByRole('button', { name: /Lançamento manual/ }).click();
  await expect(page.getByRole('heading', { name: 'Lançamento manual' })).toBeVisible();

  // Sem preencher: o formulário diz o que falta.
  await page.getByRole('button', { name: /^Lançar nota/ }).click();
  await expect(page.getByText('Informe o número da nota.')).toBeVisible();
  await expect(page.getByText('Escolha o tipo da nota.')).toBeVisible();
  await expect(page.getByText('Escolha o fornecedor do cadastro.')).toBeVisible();

  // Foto só depois do número (vai no carimbo).
  await expect(page.getByRole('button', { name: 'Adicionar fotos' })).toBeDisabled();

  await page.getByLabel('Nº da NFD').fill(numero);
  await page.getByLabel('Série').fill('1');
  await page.getByLabel('Avaria').check();
  await page.getByLabel('Fornecedor', { exact: true }).fill(razao.slice(0, 18));
  await page.getByRole('button', { name: new RegExp(razao) }).click();
  await expect(page.getByRole('button', { name: 'Trocar' })).toBeVisible();
  await page.getByLabel('NF de origem').fill('7902');
  await page.getByLabel('Volumes').fill('8');
  await page.getByLabel('Peso bruto (kg)').fill('42,5');
  await page.getByLabel('Valor total (R$)').fill('3.480,00');

  await page.getByRole('button', { name: 'Detalhar itens' }).click();
  await page.getByLabel('Descrição do item 1').fill('Escorredor de louças');
  await page.getByLabel('Quantidade do item 1').fill('12');
  await page.getByLabel('Valor do item 1').fill('3.480,00');

  await page.getByLabel('Escolher fotos').setInputFiles({
    name: 'avaria.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByRole('img', { name: 'avaria.jpg' })).toBeVisible();
  await page.getByLabel('Motivo').fill('Embalagem danificada');
  await page.getByLabel('Pallets').fill('1');
  await page.getByLabel('Observações').fill('Meu DANFE sem resposta da SEFAZ.');

  await page.getByRole('button', { name: /^Lançar nota/ }).click();
  await expect(page.getByRole('heading', { name: '1 nota lançada' })).toBeVisible();
  await expect(page.getByRole('cell', { name: razao })).toBeVisible();
  // O e-mail sai junto (simulado no computador local).
  await expect(page.getByRole('cell', { name: 'simulado' })).toBeVisible();

  // A mesma nota de novo: bloqueada.
  await page.getByRole('button', { name: 'Novo lançamento manual' }).click();
  await page.getByLabel('Nº da NFD').fill(numero);
  await page.getByLabel('Série').fill('1');
  await page.getByLabel('Avaria').check();
  await page.getByLabel('Fornecedor', { exact: true }).fill(razao.slice(0, 18));
  await page.getByRole('button', { name: new RegExp(razao) }).click();
  await page.getByLabel('Valor total (R$)').fill('3.480,00');
  await page.getByRole('button', { name: /^Lançar nota/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'já foi lançada' })).toBeVisible();
});

test('nota não encontrada leva ao lançamento manual com a chave', async ({ page }) => {
  await entrar(page);
  await page.getByRole('link', { name: 'Lançamento', exact: true }).click();
  // Chave válida que o Meu DANFE simulado não encontra.
  const base = `4226091122233300018155001${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}1${String(Date.now() % 1e8).padStart(8, '0')}`;
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    soma += Number(base[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const chave = `${base}${soma % 11 < 2 ? 0 : 11 - (soma % 11)}`;
  await page.getByLabel('Leitura de código').fill(chave);
  await page.getByLabel('Leitura de código').press('Enter');
  const link = page.getByRole('link', { name: 'Lançar manualmente' });
  await expect(link).toHaveAttribute('href', `/lancamento/manual?chave=${chave}`);

  await page.goto(`/lancamento/manual?chave=${chave}`);
  await expect(page.getByLabel('Nº da NFD')).toHaveValue(String(Number(chave.slice(25, 34))));
});
