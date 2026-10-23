import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

/** Lança uma NFD de avaria (como se tivesse sido lida) e devolve o número. */
async function lancarNota(page: Page) {
  const { chave, numero } = await prepararNota(page, 'avaria');
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  return { chave, numero };
}

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a página não estica além da tela (só o conteúdo rola)', async ({ page }) => {
    await entrar(page);
    // Cargos tem muitos interruptores; os campos escondidos deles esticavam a página inteira.
    await page.goto('/painel-admin/cargos');
    await expect(page.getByRole('switch').first()).toBeVisible();
    const excesso = await page.evaluate<number>(
      'document.documentElement.scrollHeight - window.innerHeight',
    );
    expect(excesso).toBeLessThanOrEqual(0);
  });

  test('barra de abas embaixo, sem cobrir o conteúdo e fora do lançamento', async ({ page }) => {
    await entrar(page);
    const abas = page.getByRole('navigation', { name: 'Abas' });
    await expect(abas).toBeVisible();
    await expect(abas.getByRole('link')).toHaveText([
      'Notas',
      'Transferências',
      'Conferência',
      'Avisos',
    ]);
    await expect(abas.getByRole('link', { name: 'Notas' })).toHaveAttribute('aria-current', 'page');

    // Fica no fim da tela e o conteúdo rola acima dela.
    const caixaAbas = await abas.boundingBox();
    const caixaConteudo = await page.locator('main').boundingBox();
    expect(caixaAbas!.y + caixaAbas!.height).toBeCloseTo(844, 0);
    expect(caixaConteudo!.y + caixaConteudo!.height).toBeLessThanOrEqual(caixaAbas!.y + 1);

    await abas.getByRole('link', { name: 'Transferências' }).click();
    await expect(page).toHaveURL(/\/transferencias$/);
    await expect(abas.getByRole('link', { name: 'Transferências' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await abas.getByRole('link', { name: 'Avisos' }).click();
    await expect(page).toHaveURL(/\/avisos$/);
    await expect(page.getByRole('banner').getByText('Avisos', { exact: true })).toBeVisible();

    // O lançamento no coletor tem os botões dele no rodapé (rodada 8): sem a barra de abas.
    await page.goto('/lancamento');
    await expect(page.getByPlaceholder('Aperte o gatilho para ler')).toBeVisible();
    await expect(abas).toBeHidden();
  });

  test('detalhe da nota no formato do celular', async ({ page }) => {
    await entrar(page);
    const { chave, numero } = await lancarNota(page);
    await page.goto('/notas');
    await page.getByRole('searchbox', { name: 'Buscar notas' }).fill(chave.slice(25, 34));
    await page.getByRole('button', { name: `Abrir a nota ${numero}` }).click();

    const detalhe = page.getByRole('dialog', { name: 'Detalhe da nota' });
    await expect(detalhe.getByRole('heading', { name: numero })).toBeVisible();
    await expect(detalhe.getByText('FORNECEDOR TESTE AVARIA LTDA')).toBeVisible();
    await expect(detalhe.getByText('Valor', { exact: true })).toBeVisible();
    await expect(detalhe.getByRole('heading', { name: 'Fotos · 0' })).toBeVisible();
    await expect(detalhe.getByRole('heading', { name: 'Últimos eventos' })).toBeVisible();
    await expect(detalhe.getByRole('button', { name: 'Compartilhar' })).toBeVisible();
    await expect(detalhe.getByRole('button', { name: /^(Re)?[Ee]nviar e-mail$/ })).toBeVisible();
    // No celular não há as abas do computador.
    await expect(detalhe.getByRole('tablist')).toHaveCount(0);

    // Itens, Anexos, E-mails e Histórico abrem por cima do resumo.
    await detalhe.getByRole('button', { name: /^Itens/ }).click();
    await expect(detalhe.getByRole('heading', { name: 'Itens' })).toBeVisible();
    await expect(detalhe.getByRole('table')).toBeVisible();
    await detalhe.getByRole('button', { name: 'Voltar ao resumo' }).click();
    await expect(detalhe.getByRole('heading', { name: numero })).toBeVisible();

    // Página inteira: ocupa a tela, sem a barra de abas.
    await detalhe.getByRole('button', { name: 'Mais opções' }).click();
    await page.getByRole('menuitem', { name: 'Abrir em página inteira' }).click();
    await expect(page).toHaveURL(/\/notas\/\d+$/);
    await expect(page.getByRole('heading', { name: numero })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Abas' })).toBeHidden();

    // Voltar leva à tela anterior (a lista, com a nota aberta); fechando, as abas voltam.
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(page).toHaveURL(/\/notas\?.*nota=\d+/);
    await page
      .getByRole('dialog', { name: 'Detalhe da nota' })
      .getByRole('button', { name: 'Voltar' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Detalhe da nota' })).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Abas' })).toBeVisible();
  });
});

test('no computador, sem a barra de abas', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await entrar(page);
  await expect(page.getByRole('navigation', { name: 'Abas' })).toBeHidden();
});
