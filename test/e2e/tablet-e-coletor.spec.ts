import { expect, test } from '@playwright/test';
import { entrar, PNG, prepararNota } from './apoio';

test.describe('tablet deitado', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('menu em trilho de ícones, com o usuário no fim', async ({ page }) => {
    await entrar(page);
    const menu = page.getByRole('navigation', { name: 'Menu principal' });
    await expect(menu.getByText('Lançar')).toBeVisible();
    await menu.getByRole('link', { name: 'Lançamento' }).click();
    await expect(page).toHaveURL(/\/lancamento$/);
    await expect(page.getByRole('button', { name: /Conta de/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Buscar NFD, fornecedor, chave/ })).toBeVisible();
  });
});

test.describe('coletor em pé', () => {
  test.use({ viewport: { width: 400, height: 800 }, hasTouch: true });

  test('barra com ☰, nome da tela e busca', async ({ page }) => {
    await entrar(page);
    await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeHidden();
    await expect(page.getByRole('banner').getByText('Notas', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Abrir o menu' }).click();
    const gaveta = page.getByRole('dialog', { name: 'Menu' });
    await gaveta.getByRole('link', { name: 'Lançamento' }).click();
    await expect(gaveta).toBeHidden();
    await expect(page).toHaveURL(/\/lancamento$/);
    await expect(page.getByRole('banner').getByText('Lançamento', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Busca rápida' }).click();
    await expect(page.getByRole('dialog', { name: 'Busca rápida' })).toBeVisible();
  });

  test('lançamento: ler pelo gatilho, completar a nota, revisar e lançar', async ({ page }) => {
    await entrar(page);
    const falta = await prepararNota(page, 'falta');
    const avaria = await prepararNota(page, 'avaria');
    await page.goto('/lancamento');

    // O gatilho digita a chave no campo, que já está com o foco.
    const campo = page.getByLabel('Leitura de código');
    await expect(page.getByPlaceholder('Aperte o gatilho para ler')).toBeVisible();
    await campo.fill(falta.chave);
    await campo.fill(avaria.chave);
    await expect(page.getByText('2 lidas · 2 fornecedores')).toBeVisible();
    const cartaoFalta = page.getByRole('button', { name: `Completar a nota ${falta.numero}` });
    await expect(cartaoFalta.getByText('Será arquivada')).toBeVisible();
    await expect(
      page
        .getByRole('button', { name: `Completar a nota ${avaria.numero}` })
        .getByText('Sem fotos'),
    ).toBeVisible();

    // Completar a avaria: foto pela câmera e pallets com o +.
    await page.getByRole('button', { name: `Completar a nota ${avaria.numero}` }).click();
    await expect(page.getByRole('heading', { name: 'FORNECEDOR TESTE AVARIA LTDA' })).toBeVisible();
    await page.getByLabel('Tirar foto com a câmera').setInputFiles({
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: PNG,
    });
    await expect(page.getByRole('img', { name: 'foto.jpg' })).toBeVisible();
    await page.getByRole('button', { name: 'Mais um pallet' }).click();
    await page.getByRole('button', { name: 'Mais um pallet' }).click();
    await expect(page.getByLabel('Pallets')).toHaveValue('2');
    await page.getByLabel('Observações').fill('Caixas com lacre rompido.');
    await page.getByRole('button', { name: 'Salvar e ler a próxima' }).click();

    // De volta à lista: a avaria ficou pronta e o campo, pronto para a próxima leitura.
    await expect(campo).toBeFocused();
    await expect(
      page.getByRole('button', { name: `Completar a nota ${avaria.numero}` }).getByText('Pronta'),
    ).toBeVisible();

    // Revisar e lançar com os modelos padrão.
    await page.getByRole('button', { name: 'Revisar e lançar' }).click();
    await expect(page.getByRole('heading', { name: '2 e-mails' })).toBeVisible();
    await expect(
      page.getByText('A prévia completa do e-mail fica no computador.', { exact: false }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Lançar 2 notas e enviar 2 e-mails' }).click();
    await expect(page.getByRole('heading', { name: '2 notas lançadas' })).toBeVisible();
  });

  test('notas em cartões, atalhos e filtros na gaveta', async ({ page }) => {
    await entrar(page);
    const { chave, numero } = await prepararNota(page, 'avaria');
    const origem = new URL(page.url()).origin;
    await page.request.post(`${origem}/api/lancamentos`, {
      data: { notas: [{ chave }] },
      headers: { origin: origem },
    });
    await page.goto('/notas');

    await expect(
      page.getByRole('button', { name: /^Pendentes · \d+/, pressed: true }),
    ).toBeVisible();
    await page.getByRole('searchbox', { name: 'Buscar notas' }).fill(chave.slice(25, 34));
    const cartao = page.getByRole('button', { name: `Abrir a nota ${numero}` });
    await expect(cartao.getByText('parada há 0 d')).toBeVisible();

    // Filtro de tipo na gaveta: avaria fica, falta some.
    await page.getByRole('button', { name: /^Filtros/ }).click();
    const gaveta = page.getByRole('dialog', { name: 'Filtros' });
    await gaveta.getByRole('button', { name: 'Falta' }).click();
    await gaveta.getByRole('button', { name: /^Ver \d+ notas?$|^Ver as notas$/ }).click();
    await expect(page.getByText('Nenhuma nota com estes filtros', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Filtros · 1' }).click();
    await gaveta.getByRole('button', { name: 'Avaria' }).click();
    await gaveta.getByRole('button', { name: /^Ver 1 nota$/ }).click();

    await cartao.click();
    await expect(
      page.getByRole('dialog', { name: 'Detalhe da nota' }).getByText(numero),
    ).toBeVisible();
  });
});
