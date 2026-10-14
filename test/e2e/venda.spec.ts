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

async function api(page: Page, caminho: string, data: object) {
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}${caminho}`, {
    data,
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  return resposta.json();
}

test('baixa para venda e reabertura pelo detalhe da nota', async ({ page }) => {
  await entrar(page);
  const chave = gerarChave();
  const xml = readFileSync(new URL('nfd-falta.xml', pastaFixtures), 'utf8')
    .replaceAll(CHAVE_FALTA, chave)
    .replace('<nNF>3000001</nNF>', `<nNF>${Number(chave.slice(25, 34))}</nNF>`);
  await api(page, '/api/leitura/xml', { xml });
  await api(page, '/api/lancamentos', { notas: [{ chave }] });

  await page.goto(`/notas?aba=todas&busca=${chave.slice(25, 34)}`);
  const numero = Number(chave.slice(25, 34)).toLocaleString('pt-BR');
  await page.getByRole('button', { name: `Abrir a nota ${numero}` }).click();

  await page.getByRole('button', { name: 'Baixa para venda' }).click();
  const venda = page.getByRole('dialog', { name: 'Baixa para venda' });
  await venda.getByLabel('Valor da venda').fill('1.234,56');
  await venda.getByLabel('Nº do documento').fill('NF 58.112');
  await venda.getByLabel('Gerar documento de carga da venda').uncheck();
  await venda.getByRole('button', { name: 'Confirmar venda de 1 nota' }).click();
  await expect(venda).toBeHidden();

  await page.getByRole('button', { name: 'Reabrir' }).click();
  const reabrir = page.getByRole('dialog', { name: 'Reabrir nota' });
  await reabrir.getByLabel('Motivo').fill('Baixada por engano no teste');
  await reabrir.getByRole('button', { name: 'Reabrir' }).click();
  await expect(reabrir).toBeHidden();
  await expect(page.getByRole('button', { name: 'Baixa para venda' })).toBeVisible();
});
