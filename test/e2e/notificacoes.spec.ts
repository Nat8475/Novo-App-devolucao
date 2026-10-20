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
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();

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
