import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { entrar } from './apoio';

const pastaFixtures = new URL('../fixtures/nfe/', import.meta.url);
const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

/** Chave nova (o banco local é persistente) para uma NFD da Havan. */
function gerarChave() {
  const numero = String(Math.floor(1e6 + Math.random() * 8e8)).padStart(9, '0');
  const base = `4226097937949100239955001${numero}1${String(Date.now() % 1e8).padStart(8, '0')}`;
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    soma += Number(base[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  return `${base}${soma % 11 < 2 ? 0 : 11 - (soma % 11)}`;
}

async function lancarFalta(page: Page) {
  const chave = gerarChave();
  const xml = readFileSync(new URL('nfd-falta.xml', pastaFixtures), 'utf8')
    .replaceAll(CHAVE_FALTA, chave)
    .replace('<nNF>3000001</nNF>', `<nNF>${Number(chave.slice(25, 34))}</nNF>`);
  const origem = new URL(page.url()).origin;
  for (const [caminho, data] of [
    ['/api/leitura/xml', { xml }],
    ['/api/lancamentos', { notas: [{ chave }] }],
  ] as const) {
    const resposta = await page.request.post(`${origem}${caminho}`, {
      data,
      headers: { origin: origem },
    });
    expect(resposta.ok(), await resposta.text()).toBe(true);
  }
  return { chave, numero: Number(chave.slice(25, 34)).toLocaleString('pt-BR') };
}

test('busca rápida: Ctrl+K, nota pelo número, fornecedor, telas e leitura do DANFE', async ({
  page,
}) => {
  await entrar(page);
  const { chave, numero } = await lancarFalta(page);

  // Ctrl+K abre de qualquer tela; Esc fecha.
  await page.getByRole('link', { name: 'Fornecedores' }).click();
  await page.keyboard.press('Control+K');
  const busca = page.getByRole('dialog', { name: 'Busca rápida' });
  const campo = busca.getByRole('combobox', { name: 'Buscar' });
  await expect(campo).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(busca).toBeHidden();

  // Número da nota: abre o painel da nota na lista.
  await page.getByRole('button', { name: /Buscar NFD, fornecedor, chave/ }).click();
  await campo.fill(chave.slice(25, 34));
  await expect(busca.getByRole('option', { name: new RegExp(`${numero}.*Falta`) })).toBeVisible();
  await expect(
    busca.getByRole('option', { name: /Novo lançamento/ }),
    'ações ficam no fim',
  ).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(busca).toBeHidden();
  await expect(page).toHaveURL(/\/notas\?nota=\d+/);
  await expect(page.getByRole('dialog').getByText(numero).first()).toBeVisible();

  // Fornecedor pelo nome, sem diferenciar maiúsculas.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+K');
  await campo.fill('fornecedor teste falta');
  const fornecedor = busca.getByRole('option', {
    name: /FORNECEDOR TESTE FALTA LTDA.*11\.222\.333/,
  });
  await expect(fornecedor).toBeVisible();
  await fornecedor.click();
  await expect(page).toHaveURL(/\/fornecedores\/\d+$/);

  // Telas pelo nome.
  await page.keyboard.press('Control+K');
  await campo.fill('filiais');
  await busca.getByRole('option', { name: /Filiais e comerciais/ }).click();
  await expect(page).toHaveURL(/\/filiais-e-comerciais$/);

  // Leitura do código de barras: os 44 números e o Enter de uma vez abrem a nota.
  await page.keyboard.press('Control+K');
  await campo.pressSequentially(chave, { delay: 0 });
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/notas\?nota=\d+/);

  // Nada encontrado.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+K');
  await campo.fill('zzzz nada assim');
  await expect(busca.getByText(/Nada encontrado para “zzzz nada assim”/)).toBeVisible();

  // Alt+L: novo lançamento, fechando a busca.
  await page.keyboard.press('Alt+L');
  await expect(busca).toBeHidden();
  await expect(page).toHaveURL(/\/lancamento$/);
});
