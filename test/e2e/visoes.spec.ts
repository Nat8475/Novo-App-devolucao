import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota, sufixoUnico } from './apoio';

/** Exclui as visões do administrador: o banco local é persistente e a visão inicial muda a lista. */
async function excluirMinhasVisoes(page: Page) {
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.get(`${origem}/api/visoes`);
  if (!resposta.ok()) return;
  const { visoes } = (await resposta.json()) as { visoes: { id: number; minha: boolean }[] };
  for (const v of visoes.filter((x) => x.minha)) {
    await page.request.delete(`${origem}/api/visoes/${v.id}`, { headers: { origin: origem } });
  }
}

test.afterEach(async ({ page }) => {
  if (page.url().startsWith('http')) await excluirMinhasVisoes(page);
});

test('salvar, abrir, gerenciar e publicar visões da lista de notas', async ({ page }) => {
  await entrar(page);
  await excluirMinhasVisoes(page);
  const nome = `Avarias ${sufixoUnico()}`;
  // Uma nota de avaria pendente, para a tabela aparecer.
  const { chave } = await prepararNota(page, 'avaria');
  const origem = new URL(page.url()).origin;
  const lancada = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave, pallets: 1 }] },
    headers: { origin: origem },
  });
  expect(lancada.ok(), await lancada.text()).toBe(true);
  await page.reload();

  // Filtros e colunas da lista.
  await page.getByLabel('Tipo').selectOption({ label: 'Tipo: Avaria' });
  await page.getByRole('button', { name: 'Colunas' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'NF origem' }).click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/colunas=/);

  // Salvar visão: o que fica salvo e quem vê.
  await page.getByRole('button', { name: 'Salvar visão' }).click();
  const janela = page.getByRole('dialog', { name: 'Salvar visão' });
  const salvo = janela.getByRole('list', { name: 'O que fica salvo' });
  await expect(salvo).toContainText('Status: Pendentes');
  await expect(salvo).toContainText('Tipo: Avaria');
  await expect(salvo).toContainText('9 colunas');
  await expect(salvo).toContainText('Mais antigas primeiro');
  await janela.getByRole('button', { name: 'Salvar visão' }).click();
  await expect(janela.getByText('Dê um nome à visão.')).toBeVisible();
  await janela.getByLabel('Nome').fill(nome);
  await janela.getByRole('radio', { name: /Todos/ }).check();
  await janela.getByRole('switch', { name: 'Abrir as Notas nesta visão' }).click();
  await janela.getByRole('switch', { name: 'Fixar no menu (favoritos)' }).click();
  await janela.getByRole('button', { name: 'Salvar visão' }).click();
  await expect(janela).toBeHidden();
  const abaVisao = page.getByRole('tab', { name: nome, selected: true });
  await expect(abaVisao).toBeVisible();
  // Contador na aba da visão (quantas notas ela mostra).
  await expect(abaVisao).toHaveText(new RegExp(`^${nome}\\s*\\d+$`));
  // Favoritos no menu.
  const menu = page.getByRole('navigation', { name: 'Menu principal' });
  await expect(menu.getByRole('link', { name: nome })).toHaveAttribute('aria-current', 'page');

  // Trocar de aba sai da visão; voltar a ela aplica os filtros e as colunas.
  await page.getByRole('tab', { name: /^Todas/ }).click();
  await expect(page).not.toHaveURL(/visao=/);
  await expect(page.getByLabel('Tipo')).toHaveValue('');
  await expect(page.locator('thead').getByText('NF origem')).toBeVisible();
  await page.getByRole('tab', { name: nome }).click();
  await expect(page).toHaveURL(/visao=\d+/);
  await expect(page.getByLabel('Tipo')).toHaveValue('avaria');
  await expect(page.locator('thead').getByText('NF origem')).toBeHidden();

  // "Salvar alterações": só aparece quando a visão aberta mudou.
  const salvarAlteracoes = page.getByRole('button', { name: 'Salvar alterações' });
  await expect(salvarAlteracoes).toBeHidden();
  await page
    .getByRole('combobox', { name: 'Lançamento' })
    .selectOption({ label: 'Lançamento: automático' });
  await salvarAlteracoes.click();
  await expect(salvarAlteracoes).toBeHidden();
  await page.getByRole('tab', { name: /^Todas/ }).click();
  await expect(page.getByRole('combobox', { name: 'Lançamento' })).toHaveValue('todos');
  // Pelo favorito do menu, a visão abre com o que foi salvo.
  await menu.getByRole('link', { name: nome }).click();
  await expect(page.getByRole('combobox', { name: 'Lançamento' })).toHaveValue('automatico');
  await expect(page.getByLabel('Tipo')).toHaveValue('avaria');

  // Visão inicial: abrir as Notas pelo menu cai nela.
  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Notas', exact: true }).click();
  await expect(page).toHaveURL(/visao=\d+/);
  await expect(page.getByRole('tab', { name: nome, selected: true })).toBeVisible();

  // Gerenciar abas: renomear e esconder.
  await page.getByRole('button', { name: 'Gerenciar' }).click();
  const abas = page.getByRole('dialog', { name: 'Minhas abas' });
  await expect(abas.getByText('padrão do sistema').first()).toBeVisible();
  await expect(abas.getByText('minha · publicada para todos')).toBeVisible();
  await abas.getByRole('button', { name: `Renomear ${nome}` }).click();
  await abas.getByLabel('Novo nome da visão').fill(`${nome} F3`);
  await abas.getByRole('button', { name: 'Salvar o nome' }).click();
  await expect(abas.getByText(`${nome} F3`)).toBeVisible();

  // Tirar dos favoritos e deixar de ser a visão inicial.
  await expect(menu.getByRole('link', { name: `${nome} F3` })).toBeVisible();
  const favorito = abas.getByRole('button', { name: `Fixar ${nome} F3 no menu` });
  await expect(favorito).toHaveAttribute('aria-pressed', 'true');
  await favorito.click();
  await expect(menu.getByRole('link', { name: `${nome} F3` })).toBeHidden();
  const inicial = abas.getByRole('button', { name: `Abrir as Notas em ${nome} F3` });
  await expect(inicial).toHaveAttribute('aria-pressed', 'true');
  await inicial.click();
  await expect(inicial).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Notas', exact: true }).click();
  await expect(page.getByRole('tab', { name: /^Pendentes/, selected: true })).toBeVisible();
  await expect(page).not.toHaveURL(/visao=/);
  await page.goto('/notas?aba=todas');
  await page.getByRole('button', { name: 'Gerenciar' }).click();
  await abas.getByRole('switch', { name: `Mostrar ${nome} F3 como aba` }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tab', { name: `${nome} F3` })).toBeHidden();

  // Painel Admin › Visões publicadas.
  await page.goto('/painel-admin/visoes-publicadas');
  await expect(page.getByRole('heading', { name: 'Visões publicadas' })).toBeVisible();
  const linha = page.getByRole('row', { name: new RegExp(`${nome} F3`) });
  await expect(linha).toContainText('Todos');
  await linha.getByRole('button', { name: `Excluir ${nome} F3` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(linha).toBeHidden();
});

test('ordenar as abas pelo teclado e escolher a visão no celular', async ({ page }) => {
  await entrar(page);
  await excluirMinhasVisoes(page);
  const origem = new URL(page.url()).origin;
  const sufixo = sufixoUnico();
  for (const [nome, filtros] of [
    [`Faltas ${sufixo}`, { tipo: 'falta' }],
    [`Todas ${sufixo}`, { aba: 'todas' }],
  ] as const) {
    const r = await page.request.post(`${origem}/api/visoes`, {
      data: { nome, filtros },
      headers: { origin: origem },
    });
    expect(r.ok(), await r.text()).toBe(true);
  }
  await page.reload();
  const abas = page.getByRole('tablist', { name: 'Visões das notas' }).getByRole('tab');
  await expect(abas.last()).toHaveText(new RegExp(`^Todas ${sufixo}`));

  await page.getByRole('button', { name: 'Gerenciar' }).click();
  await page.getByRole('button', { name: `Mover Todas ${sufixo}` }).press('ArrowUp');
  await expect(abas.last()).toHaveText(new RegExp(`^Faltas ${sufixo}`));
  await page.keyboard.press('Escape');

  // No celular, a visão sai na gaveta de filtros.
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole('button', { name: /^Filtros/ }).click();
  await page.getByLabel('Visão salva').selectOption({ label: `Faltas ${sufixo}` });
  await expect(page).toHaveURL(/tipo=falta/);
  await expect(page).toHaveURL(/visao=\d+/);
});
