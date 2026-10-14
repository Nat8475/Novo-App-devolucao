import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { entrar, gerarCnpj, sufixoUnico } from './apoio';

/** PNG de 1×1 pixel. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('assinatura dos e-mails no perfil', async ({ page }) => {
  await entrar(page);
  await page.goto('/perfil');
  const secao = page.getByRole('region', { name: 'Assinatura dos e-mails' });
  await page.getByTestId('arquivo-assinatura').setInputFiles({
    name: 'assinatura.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(secao.getByRole('img', { name: 'Sua assinatura' })).toBeVisible();
  await secao.getByRole('button', { name: 'Remover' }).click();
  await expect(secao.getByText(/Sem imagem de assinatura/)).toBeVisible();
});

test('conta Gmail de envio em Integrações', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/integracoes');
  const cartao = page.getByRole('article', { name: 'Conta Gmail de envio' });
  await expect(cartao.getByText('Simulado')).toBeVisible();
  await expect(cartao.getByText('E-mails hoje')).toBeVisible();
  await cartao.getByRole('button', { name: 'Enviar teste' }).click();
  await expect(cartao.getByRole('status')).toHaveText(/Modo simulado/);
});

test('enviar o e-mail depois do lançamento, pela lista; de novo só confirmando', async ({
  page,
}) => {
  await entrar(page);
  const origem = new URL(page.url()).origin;
  const razao = `Distribuidora ${sufixoUnico()} Ltda`;
  const fornecedor = await page.request.post(`${origem}/api/fornecedores`, {
    data: { cnpj: gerarCnpj(), razaoSocial: razao },
    headers: { origin: origem },
  });
  const { id: fornecedorId } = (await fornecedor.json()) as { id: number };
  const numero = Math.floor(1e6 + Math.random() * 8e8);
  // Lançada sem e-mail (pela API, como quem desmarcou o envio).
  const lancada = await page.request.post(`${origem}/api/lancamentos/manual`, {
    data: {
      numero,
      serie: 1,
      emissao: '2026-10-01',
      tipo: 'avaria',
      fornecedorId,
      valorTotal: 150,
      volumes: 2,
    },
    headers: { origin: origem },
  });
  expect(lancada.ok()).toBe(true);

  await page.goto('/notas?aba=todas');
  await page.getByLabel('Buscar notas').fill(String(numero));
  const marcar = page.getByLabel(/^Marcar a nota /);
  await expect(marcar).toHaveCount(1);
  await marcar.check();
  await page
    .getByRole('region', { name: 'Notas selecionadas' })
    .getByRole('button', { name: 'Enviar e-mail' })
    .click();

  const dialogo = page.getByRole('dialog', { name: 'Enviar e-mail de NFD' });
  await expect(dialogo.getByText(razao)).toBeVisible();
  await dialogo.getByLabel('Mensagem antes das notas (opcional)').fill('Segue conforme combinado.');
  await expect(dialogo.frameLocator('iframe').getByText('Segue conforme combinado.')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Enviar 1 e-mail' }).click();
  await expect(dialogo.getByText('simulado')).toBeVisible();
  // O resultado continua na tela depois que as listas de e-mails se atualizam.
  await page.waitForLoadState('networkidle');
  await expect(dialogo.getByText('simulado')).toBeVisible();
  await expect(dialogo.getByText(razao)).toBeVisible();
  await dialogo.getByRole('button', { name: 'Fechar', exact: true }).last().click();

  // De novo: a nota fica de fora até confirmar.
  await marcar.check();
  await page
    .getByRole('region', { name: 'Notas selecionadas' })
    .getByRole('button', { name: 'Enviar e-mail' })
    .click();
  await expect(dialogo.getByText('Esta nota já teve o e-mail enviado')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: /^Enviar 0 e-mails/ })).toBeDisabled();
  await dialogo.getByLabel('Enviar de novo').check();
  // Reenvio: responder na mesma conversa vem marcado (rodada 7).
  await expect(dialogo.getByRole('radio', { name: /Responder na mesma conversa/ })).toBeChecked();
  await expect(dialogo.getByText(/^Resposta na conversa: Re: /)).toBeVisible();
  await dialogo.getByRole('button', { name: 'Enviar 1 e-mail' }).click();
  await expect(dialogo.getByText('simulado')).toBeVisible();

  // Os dois envios aparecem no histórico do Painel Admin (rodada 3c).
  await page.goto('/painel-admin/historico-de-emails');
  await expect(page.getByRole('heading', { name: 'Histórico de e-mails' })).toBeVisible();
  await expect(page.getByText(/e-mails? hoje, de um limite de/)).toBeVisible();
  const linhas = page.getByRole('row').filter({ hasText: razao });
  await expect(linhas).toHaveCount(2);
  await expect(linhas.first()).toContainText(/^.*Re: /);
  await linhas.first().getByRole('button', { name: 'Ver' }).click();
  await expect(page.getByRole('dialog').getByText(/^Para: /)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('tab', { name: /Agendados/ }).click();
  await expect(page).toHaveURL(/aba=agendados/);
  await expect(page.getByRole('row').filter({ hasText: razao })).toHaveCount(0);
});

test('Painel Admin › Modelos e envio: textos, variáveis, prévia e remetente', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/modelos-e-envio');
  await expect(page.getByLabel('Nome do remetente')).toHaveValue('Logistica Reversa Transben');

  const assunto = page.getByLabel('Assunto · NFD de avaria');
  await assunto.fill('NFD {tipo} · {valor}');
  await expect(page.getByText('Variável desconhecida: {valor}.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();

  // Clicar na variável põe no campo em que se está escrevendo.
  await assunto.fill('Devolução {tipo} · ');
  await page.getByRole('button', { name: '{fornecedor}' }).click();
  await expect(assunto).toHaveValue('Devolução {tipo} · {fornecedor}');

  await page.getByRole('button', { name: 'Ver prévia', exact: true }).click();
  const previa = page.getByRole('dialog', { name: 'Prévia do e-mail de NFD' });
  await expect(previa.getByText('Assunto: Devolução Avaria · FORNECEDOR TESTE LTDA')).toBeVisible();
  await previa.getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Assunto · NFD de avaria')).toHaveValue(
    'Devolução {tipo} · {fornecedor}',
  );

  // Volta ao modelo aprovado (os outros testes contam com ele).
  await page.getByRole('button', { name: 'Restaurar modelo padrão' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Assunto · NFD de avaria')).toHaveValue(
    'NFD Avaria · {fornecedor} · {notas} · {valor_total}',
  );
});

test('envio opcional desmarcado vale logo depois de salvar no Admin', async ({ page }) => {
  await entrar(page);
  const origem = new URL(page.url()).origin;
  // Quem já estava com o lançamento aberto…
  await page.getByRole('link', { name: 'Lançamento', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Novo lançamento' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  try {
    // …muda o modo de envio no Painel Admin, sem recarregar a página.
    await page.getByRole('link', { name: 'Painel Admin' }).click();
    await page.getByRole('link', { name: 'Modelos e envio' }).click();
    await page.getByRole('radio', { name: 'Opcional · desmarcado' }).click();
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();

    await page.getByRole('link', { name: 'Lançamento', exact: true }).click();
    const xml = readFileSync(new URL('../fixtures/nfe/nfd-avaria.xml', import.meta.url), 'utf8');
    await page
      .getByTestId('arquivo-xml')
      .setInputFiles([{ name: 'a.xml', mimeType: 'text/xml', buffer: Buffer.from(xml) }]);
    const resumo = page.getByRole('complementary', { name: 'Resumo' });
    const enviar = resumo.getByRole('checkbox', { name: 'Enviar e-mail' });
    await expect(enviar).not.toBeChecked();
    await expect(resumo.getByRole('button', { name: /^Lançar/ })).toHaveText('Lançar 1 nota');
    await enviar.check();
    await expect(resumo.getByRole('button', { name: /^Lançar/ })).toHaveText(
      'Lançar 1 nota e enviar 1 e-mail',
    );

    // No lançamento manual também.
    await page.goto('/lancamento/manual');
    await expect(page.getByRole('checkbox', { name: 'Enviar e-mail' })).not.toBeChecked();
    await expect(page.getByRole('button', { name: /^Lançar nota/ })).toHaveText('Lançar nota');
  } finally {
    // Volta ao padrão (os outros testes contam com "Sempre enviar").
    await page.request.put(`${origem}/api/configuracoes/emailNfd`, {
      data: { modoEnvio: 'sempre' },
      headers: { origin: origem },
    });
  }
});
