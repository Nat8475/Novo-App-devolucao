import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota } from '../e2e/apoio';

// Fotos das telas principais para o README e a documentação (docs/imagens/). Rode de novo com
// `npm run docs:imagens` sempre que uma destas telas mudar (CLAUDE.md §1).

const pasta = 'docs/imagens';

async function lancar(page: Page, tipo: 'falta' | 'avaria') {
  const { chave } = await prepararNota(page, tipo);
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave, pallets: 1 }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
}

async function foto(page: Page, caminho: string, nome: string, pronto: RegExp | string) {
  await page.goto(caminho);
  await expect(page.getByRole('heading', { name: pronto }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${pasta}/${nome}.png` });
}

test.describe('computador', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('telas principais', async ({ page }) => {
    await entrar(page);
    await lancar(page, 'falta');
    await lancar(page, 'avaria');
    await foto(page, '/notas', 'notas', 'Notas');
    await foto(page, '/lancamento', 'lancamento', 'Novo lançamento');
    await foto(page, '/transferencias', 'transferencias', 'Transferências');
    await foto(page, '/dashboard', 'dashboard', 'Dashboard');
    await foto(page, '/painel-admin/integracoes', 'painel-admin', 'Integrações');
  });
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('lista de notas em cartões', async ({ page }) => {
    await entrar(page);
    await foto(page, '/notas', 'celular-notas', 'Notas');
  });
});
