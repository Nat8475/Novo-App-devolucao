import { expect, test, type Page } from '@playwright/test';
import { entrar, prepararNota, sufixoUnico } from './apoio';

// Central de notificações e alertas (rodada 5, telas 3 e 4).

async function api(page: Page, metodo: 'post' | 'put', caminho: string, data: object) {
  const origem = new URL(page.url()).origin;
  const resposta = await page.request[metodo](`${origem}${caminho}`, {
    data,
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  return resposta.json();
}

test('menção chega ao sininho e some ao marcar todas como lidas', async ({ page }) => {
  test.setTimeout(60_000);
  await entrar(page);
  const { usuario: admin } = (await (await page.request.get('/api/auth/sessao')).json()) as {
    usuario: { id: number; nome: string };
  };
  // Outra pessoa (Administrador) lança uma nota e menciona o admin num comentário.
  const email = `bruno.${sufixoUnico()}@exemplo.com.br`;
  await api(page, 'post', '/api/usuarios', { email, cargoId: 1 });
  await page.context().clearCookies();
  await entrar(page, email);
  const { chave } = await prepararNota(page, 'avaria');
  const lancamento = (await api(page, 'post', '/api/lancamentos', { notas: [{ chave }] })) as {
    notas: { id: number }[];
  };
  await api(page, 'post', '/api/comentarios', {
    entidade: 'nota',
    id: lancamento.notas[0].id,
    texto: `@${admin.nome} as caixas estão na doca 4?`,
    mencoes: [admin.id],
  });

  await page.context().clearCookies();
  await entrar(page);
  const sininho = page.getByRole('button', { name: /Notificações \(\d+ não lidas\)/ }).first();
  await expect(sininho).toBeVisible();
  await sininho.click();
  const central = page.getByRole('menu');
  await expect(central).toContainText('mencionou você em NFD');
  await expect(central).toContainText('1 NFD lançada por');
  await central.getByRole('tab', { name: 'Menções' }).click();
  await expect(
    central.getByRole('list', { name: 'Notificações' }).getByRole('listitem'),
  ).not.toHaveCount(0);
  const marcar = central.getByRole('button', { name: 'Marcar todas como lidas' });
  await marcar.click();
  await expect(marcar).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Notificações', exact: true }).first(),
  ).toBeVisible();

  await page.goto('/avisos');
  await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Notificações' })).toContainText('mencionou você');
});

test('aviso novo aparece no sininho aberto e na contagem sem recarregar', async ({
  page,
  browser,
}) => {
  // O sininho se atualiza a cada 30 s: o teste espera mais do que isso.
  test.setTimeout(90_000);
  await entrar(page);
  const { usuario: admin } = (await (await page.request.get('/api/auth/sessao')).json()) as {
    usuario: { id: number; nome: string };
  };
  const email = `rita.${sufixoUnico()}@exemplo.com.br`;
  await api(page, 'post', '/api/usuarios', { email, cargoId: 1 });
  await api(page, 'post', '/api/notificacoes/lidas', {});
  const sininho = page.getByRole('button', { name: /^Notificações/ }).first();
  await expect(page.getByRole('button', { name: 'Notificações', exact: true })).toBeVisible();
  await sininho.click();
  const central = page.getByRole('menu');
  await expect(central.getByText('Carregando…')).toBeHidden();

  // Outra pessoa, em outro navegador, lança uma nota e menciona o admin.
  const outro = await browser.newPage();
  await entrar(outro, email);
  const { chave } = await prepararNota(outro, 'falta');
  const lancamento = (await api(outro, 'post', '/api/lancamentos', { notas: [{ chave }] })) as {
    notas: { id: number }[];
  };
  const texto = `@${admin.nome} conferiu a doca ${sufixoUnico()}?`;
  await api(outro, 'post', '/api/comentarios', {
    entidade: 'nota',
    id: lancamento.notas[0].id,
    texto,
    mencoes: [admin.id],
  });
  await outro.close();

  // Sem recarregar: a lista aberta e a contagem se atualizam sozinhas (em até 30 s).
  await expect(central).toContainText(texto, { timeout: 40_000 });
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Notificações (2 não lidas)' }).first(),
  ).toBeVisible();
  await sininho.click();
  await page.getByRole('menu').getByText(texto).click();
  await expect(
    page.getByRole('button', { name: 'Notificações (1 não lidas)' }).first(),
  ).toBeVisible();
});

test('Prazos e alertas: destinatário avulso e último envio', async ({ page }) => {
  await entrar(page);
  await api(page, 'put', '/api/configuracoes/alertas', {});
  await page.goto('/painel-admin/prazos-e-alertas');
  await expect(page.getByRole('heading', { name: 'Nota parada' })).toBeVisible();
  await expect(page.getByText('Último envio:')).toBeVisible();

  await page.getByLabel('Tipo de destinatário').selectOption({ label: 'Avulso' });
  await page.getByLabel('E-mail avulso').fill('Diretoria@Transben.com.br');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  const chips = page.getByRole('list', { name: 'Destinatários' });
  await expect(chips).toContainText('diretoria@transben.com.br');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();

  await page.reload();
  await expect(page.getByRole('list', { name: 'Destinatários' })).toContainText(
    'diretoria@transben.com.br',
  );
  // Outro tipo tem a própria configuração.
  await page.getByRole('button', { name: /Cadastro incompleto/ }).click();
  await expect(page.getByRole('heading', { name: 'Cadastro incompleto' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Destinatários' })).toContainText('Nenhum');

  await api(page, 'put', '/api/configuracoes/alertas', {});
});

test('Prazos e alertas: quem recebe cada aviso do sininho', async ({ page }) => {
  await entrar(page);
  await api(page, 'put', '/api/configuracoes/avisosSininho', {});
  await page.goto('/painel-admin/prazos-e-alertas');
  const avisos = page.getByRole('list', { name: 'Avisos do sininho' });
  const nfd = avisos.getByRole('listitem').filter({ hasText: 'NFD nova lançada' }).first();
  await expect(nfd).toContainText('Padrão: quem consulta notas, menos quem lançou.');
  await expect(avisos).not.toContainText('Quando me mencionarem');
  const salvar = page.getByRole('button', { name: 'Salvar destinatários' });

  await nfd.getByRole('button', { name: /Escolher destinatários/ }).click();
  await expect(salvar).toBeDisabled();
  const tipo = nfd.getByLabel('Tipo de destinatário');
  await expect(tipo.locator('option')).toHaveCount(2);
  await tipo.selectOption({ label: 'Cargo' });
  await nfd.getByLabel('Destinatário', { exact: true }).selectOption({ label: 'Administrador' });
  await nfd.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await salvar.click();
  await expect(salvar).toBeDisabled();

  await page.reload();
  await expect(nfd.getByRole('list', { name: 'Destinatários' })).toContainText('Administrador');
  await nfd.getByRole('button', { name: /Voltar ao padrão/ }).click();
  await salvar.click();
  await expect(salvar).toBeDisabled();
  await expect(nfd).toContainText('Padrão: quem consulta notas');
});
