import { expect, test, type Page } from '@playwright/test';
import { entrar, sufixoUnico } from './apoio';

// Em navegador automatizado o tour e as dicas não abrem sozinhos (para não atrapalhar os outros
// testes de tela). Aqui o navegador se apresenta como um comum.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }),
  );
});

async function sair(page: Page) {
  await page.getByRole('button', { name: /^Conta de / }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
}

/** O admin dos testes pode estar com o tour pendente: pula, se aparecer. */
async function entrarComoAdmin(page: Page) {
  await entrar(page);
  // Com as boas-vindas abertas, o resto da tela fica oculto para o leitor de tela.
  const pular = page.getByRole('button', { name: 'Pular o tour' });
  await pular
    .or(page.getByRole('heading', { name: 'Notas', exact: true }))
    .first()
    .waitFor();
  if (await pular.isVisible()) await pular.click();
}

test('tour no primeiro acesso, painel de ajuda, dicas e o Admin reapresentando o tour', async ({
  page,
}) => {
  const email = `tour.${sufixoUnico()}@exemplo.com`;

  // Admin cadastra um usuário novo.
  await entrarComoAdmin(page);
  await page.goto('/painel-admin/usuarios');
  await page.getByRole('button', { name: 'Novo usuário' }).click();
  await page.getByLabel('E-mail da conta Google').fill(email);
  await page.getByLabel('Cargo', { exact: true }).selectOption({ label: 'Administrador' });
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByRole('row', { name: new RegExp(email) })).toBeVisible();
  await sair(page);

  // Primeiro acesso: boas-vindas e passo a passo.
  await entrar(page, email);
  await expect(page.getByRole('heading', { name: /^Boas-vindas/ })).toBeVisible();
  await page.getByRole('button', { name: 'Começar' }).click();
  const passo = page.getByRole('dialog');
  await expect(passo).toContainText(/Passo 1 de \d/);
  await expect(passo.getByRole('heading', { name: 'O menu' })).toBeVisible();
  while (await page.getByRole('button', { name: 'Próximo' }).isVisible()) {
    await page.getByRole('button', { name: 'Próximo' }).click();
  }
  await expect(passo.getByRole('heading', { name: 'Ajuda' })).toBeVisible();
  // Espera gravar a conclusão: fechar a dica antes disso regravaria o tour como não concluído
  // (a tela manda a preferência `tour` inteira) e ele voltaria depois do recarregar.
  const gravouTour = page.waitForResponse(
    (r) => r.url().endsWith('/api/perfil/preferencias') && r.request().method() === 'PATCH',
  );
  await page.getByRole('button', { name: 'Concluir' }).click();
  await gravouTour;
  await expect(passo).toHaveCount(0);

  // Dica da tela, fechável.
  const dica = page.getByRole('complementary', { name: 'Dica' });
  await expect(dica).toContainText('Salve os filtros');
  await dica.getByRole('button', { name: 'Fechar a dica' }).click();
  await expect(dica).toHaveCount(0);

  // Painel de ajuda da tela atual e de outras telas (antes de abrir, a bolinha das novidades).
  await page.getByRole('button', { name: 'Ajuda (há novidades)' }).first().click();
  const painel = page.getByRole('dialog', { name: 'Ajuda' });
  await expect(painel.getByRole('heading', { name: 'Notas' })).toBeVisible();
  await painel.getByRole('button', { name: 'Conferência' }).click();
  await expect(painel.getByText('Como conferir uma carga')).toBeVisible();

  // O que há de novo (marca "Novo" na primeira vez) e falar com o administrador.
  await expect(painel.getByRole('heading', { name: 'O que há de novo' })).toBeVisible();
  await expect(painel.getByText('Novo', { exact: true }).first()).toBeVisible();
  await painel.getByRole('button', { name: 'Falar com o administrador' }).click();
  await painel.getByLabel('Mensagem para o administrador').fill('Preciso de ajuda com o tour.');
  await painel.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.getByText('Mensagem enviada ao administrador.')).toBeVisible();

  await painel.getByRole('button', { name: 'Ligar as dicas' }).click();
  await painel.getByRole('button', { name: 'Fechar' }).click();
  await expect(dica).toBeVisible();

  // Concluído, não volta ao recarregar.
  await page.reload();
  await page.getByRole('heading', { name: 'Notas', exact: true }).waitFor();
  await expect(page.getByRole('heading', { name: /^Boas-vindas/ })).toHaveCount(0);
  // Novidades vistas: o botão de ajuda perde a bolinha.
  await expect(page.getByRole('button', { name: 'Ajuda', exact: true }).first()).toBeVisible();
  await sair(page);

  // Admin reapresenta o tour.
  await entrarComoAdmin(page);
  await page.goto('/painel-admin/usuarios');
  await page.getByRole('button', { name: `Editar ${email}` }).click();
  await expect(page.getByText(/Tour do primeiro acesso concluído em/)).toBeVisible();
  await page.getByRole('button', { name: 'Reapresentar o tour no próximo acesso' }).click();
  await expect(page.getByText('O tour aparece no próximo acesso.')).toBeVisible({
    timeout: 15_000,
  });
  await page.keyboard.press('Escape');
  await sair(page);

  // No próximo acesso, o tour aparece de novo.
  await entrar(page, email);
  await expect(page.getByRole('heading', { name: /^Boas-vindas/ })).toBeVisible();
  await page.getByRole('button', { name: 'Pular o tour' }).click();
});
