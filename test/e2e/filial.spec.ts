import { expect, test } from '@playwright/test';
import { entrar, PNG, prepararNota } from './apoio';

// Confirmação de entrega pela filial, por link (requisitos §9.4; rodada 4).

test('a filial confirma pelo link e a Matriz valida', async ({ page, browser }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'avaria');
  const numero = Number(chave.slice(25, 34));
  const origem = new URL(page.url()).origin;
  const cabecalho = { origin: origem };
  expect(
    (
      await page.request.post(`${origem}/api/lancamentos`, {
        data: { notas: [{ chave, pallets: 1 }] },
        headers: cabecalho,
      })
    ).ok(),
  ).toBe(true);
  const lista = (await (
    await page.request.get(`${origem}/api/notas?aba=pendentes&busca=${numero}`)
  ).json()) as { notas: { id: number; numero: number }[] };
  const nota = lista.notas.find((n) => n.numero === numero)!;
  const hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  const criada = await page.request.post(`${origem}/api/transferencias`, {
    data: {
      notas: [nota.id],
      tipoFrete: 'Tabela',
      agendadaPara: hoje,
      motorista: 'Carlos Eduardo',
      frota: ['2856'],
    },
    headers: cabecalho,
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  const { id } = (await criada.json()) as { id: number };

  // Matriz cria o link no detalhe.
  await page.goto(`/transferencias/${id}`);
  const cartao = page.getByRole('region', { name: 'Link da filial' });
  await cartao.getByRole('button', { name: 'Criar link' }).click();
  const endereco = cartao.getByLabel('Endereço do link');
  await expect(endereco).toHaveValue(/\/f\//);
  const url = await endereco.inputValue();
  await expect(cartao.getByText(/Ativo · expira em 7 dias/)).toBeVisible();

  // Filial, sem login, no celular.
  const filial = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const celular = await filial.newPage();
  await celular.goto(new URL(url).pathname);
  await expect(
    celular.getByText('Confirme a entrega desta devolução ao fornecedor.'),
  ).toBeVisible();
  await expect(celular.getByText('Carlos Eduardo')).toBeVisible();
  await celular.getByRole('button', { name: 'Confirmar entrega' }).click();
  await expect(celular.getByText('Diga quem recebeu.')).toBeVisible();
  await celular.getByLabel('Quem recebeu no fornecedor').fill('Juliana Pires');
  await celular.getByRole('button', { name: 'Confirmar entrega' }).click();
  await expect(celular.getByRole('alert')).toBeVisible();
  await celular
    .getByLabel('Escolher da galeria')
    .setInputFiles({ name: 'comunicado.png', mimeType: 'image/png', buffer: PNG });
  await expect(celular.getByText(/1 foto com data e hora/)).toBeVisible();
  await celular.getByRole('button', { name: 'Confirmar entrega' }).click();
  await expect(celular.getByRole('heading', { name: 'Entrega informada' })).toBeVisible();

  // Abrir de novo: já confirmada.
  await celular.reload();
  await expect(celular.getByRole('heading', { name: 'Já confirmada' })).toBeVisible();
  await filial.close();

  // Matriz valida no cartão.
  await page.reload();
  await expect(page.getByText('Entrega confirmada pela filial via link')).toBeVisible();
  await expect(cartao.getByText(/A filial confirmou pelo link/)).toBeVisible();
  await cartao.getByRole('button', { name: 'Validar entrega' }).click();
  await expect(page.getByText('Confirmação da filial validada')).toBeVisible();
  await expect(page.getByText('Entrega registrada')).toBeVisible();
  // E o e-mail da entrega sai junto (simulado no computador local).
  await expect(
    page.getByRole('status').filter({ hasText: /E-mail (registrado|enviado)/ }),
  ).toBeVisible();
});

test('link desconhecido mostra o aviso', async ({ page }) => {
  await page.goto('/f/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
  await expect(page.getByRole('heading', { name: 'Link não encontrado' })).toBeVisible();
});

test('sem validação: a página da filial manda o e-mail da entrega com as fotos na conversa', async ({
  page,
  browser,
}) => {
  await entrar(page);
  const origem = new URL(page.url()).origin;
  const cabecalho = { origin: origem };
  const configuracao = `${origem}/api/configuracoes/confirmacaoFilial`;
  const { valor } = (await (await page.request.get(configuracao)).json()) as {
    valor: Record<string, unknown>;
  };
  await page.request.put(configuracao, {
    data: { ...valor, exigeValidacao: false },
    headers: cabecalho,
  });
  try {
    const { chave } = await prepararNota(page, 'avaria');
    const numero = Number(chave.slice(25, 34));
    await page.request.post(`${origem}/api/lancamentos`, {
      data: { notas: [{ chave, pallets: 1 }] },
      headers: cabecalho,
    });
    const lista = (await (
      await page.request.get(`${origem}/api/notas?aba=pendentes&busca=${numero}`)
    ).json()) as { notas: { id: number; numero: number }[] };
    const nota = lista.notas.find((n) => n.numero === numero)!;
    const hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
    const criada = await page.request.post(`${origem}/api/transferencias`, {
      data: {
        notas: [nota.id],
        tipoFrete: 'Tabela',
        agendadaPara: hoje,
        motorista: 'Ana',
        frota: ['2856'],
      },
      headers: cabecalho,
    });
    const { id } = (await criada.json()) as { id: number };
    // O e-mail da transferência abre a conversa.
    const email = await page.request.post(`${origem}/api/emails/transferencia`, {
      data: {
        transferenciaId: id,
        evento: 'transferencia',
        para: ['logistica@transben.com.br'],
        copia: [],
        partes: [{ anexos: [] }],
      },
      headers: cabecalho,
    });
    expect(email.ok(), await email.text()).toBe(true);
    const [primeiro] = ((await email.json()) as { emails: { id: number }[] }).emails;
    await page.request.put(`${origem}/api/emails/${primeiro.id}/anexos`, {
      data: '',
      headers: { ...cabecalho, 'content-type': 'application/octet-stream' },
    });
    const link = await page.request.post(`${origem}/api/links-filial/transferencia/${id}`, {
      headers: cabecalho,
    });
    const { url } = (await link.json()) as { url: string };

    const filial = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const celular = await filial.newPage();
    await celular.goto(new URL(url).pathname);
    await celular.getByLabel('Quem recebeu no fornecedor').fill('Juliana Pires');
    await celular
      .getByLabel('Escolher da galeria')
      .setInputFiles({ name: 'comunicado.png', mimeType: 'image/png', buffer: PNG });
    await expect(celular.getByText(/1 foto com data e hora/)).toBeVisible();
    await celular.getByRole('button', { name: 'Confirmar entrega' }).click();
    await expect(celular.getByRole('heading', { name: 'Entrega informada' })).toBeVisible();
    await filial.close();

    await expect
      .poll(async () => {
        const r = (await (
          await page.request.get(`${origem}/api/emails/transferencia/${id}`)
        ).json()) as { emails: { tipo: string; situacao: string }[] };
        return r.emails.map((e) => `${e.tipo}:${e.situacao}`);
      })
      .toEqual(['transferencia:enviado', 'entrega:enviado']);
  } finally {
    await page.request.put(configuracao, { data: valor, headers: cabecalho });
  }
});
