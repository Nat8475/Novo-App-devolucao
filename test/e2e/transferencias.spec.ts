import { expect, test } from '@playwright/test';
import { entrar, PNG, prepararNota } from './apoio';

// Transferências (requisitos §9; rodada 4): nova transferência, detalhe, reagendar e entrega.

test('cria a transferência, reagenda e registra a entrega', async ({ page }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'avaria');
  const numero = Number(chave.slice(25, 34));
  const origem = new URL(page.url()).origin;
  const lancada = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave, pallets: 1 }] },
    headers: { origin: origem },
  });
  expect(lancada.ok(), await lancada.text()).toBe(true);
  const id = (await (
    await page.request.get(`${origem}/api/notas?aba=pendentes&busca=${numero}`)
  ).json()) as { notas: { id: number; numero: number }[] };
  const nota = id.notas.find((n) => n.numero === numero)!;

  // Nova transferência com a nota marcada (vindo da lista ou do detalhe da nota).
  await page.goto(`/transferencias/nova?notas=${nota.id}`);
  await expect(page.getByRole('heading', { name: 'Nova transferência' })).toBeVisible();
  await page.getByRole('button', { name: 'Próximo: dados da saída' }).click();
  await page.getByLabel('Tipo de frete').selectOption('Valor');
  await page.getByLabel('Motorista', { exact: true }).fill('Carlos Eduardo');
  await page.getByLabel('Cavalo').fill('2856');
  await page.getByRole('button', { name: 'Próximo: revisar' }).click();
  await expect(page.getByText(/exige/)).toBeVisible();
  await page.getByLabel('Valor do frete').fill('1.240,00');
  await page.getByRole('button', { name: 'Próximo: revisar' }).click();
  await expect(page.getByText('Valor · R$ 1.240,00')).toBeVisible();
  await page.getByRole('button', { name: 'Criar transferência' }).click();
  // Etapa do e-mail (E-mails da Fase 2): segue com o e-mail.
  await page.getByRole('button', { name: /abrir a transferência/ }).click();

  // Detalhe: linha do tempo e ações.
  await expect(page).toHaveURL(/\/transferencias\/\d+$/);
  await expect(page.getByText('Transferência criada')).toBeVisible();
  await page.getByRole('button', { name: 'Reagendar' }).click();
  const reagendar = page.getByRole('dialog');
  const amanha = new Date(Date.now() + 2 * 86_400_000 - 3 * 3_600_000).toISOString().slice(0, 10);
  await reagendar.getByLabel('Nova data').fill(amanha);
  await reagendar.getByLabel('Motivo').fill('veículo em manutenção');
  await reagendar.getByRole('button', { name: 'Reagendar' }).click();
  await expect(reagendar).toBeHidden();
  await expect(page.getByText(/motivo: veículo em manutenção/)).toBeVisible();

  await page.getByRole('button', { name: 'Registrar entrega' }).click();
  const entrega = page.getByRole('dialog', { name: 'Registrar entrega' });
  await entrega.getByLabel('Quem recebeu').fill('Juliana Pires');
  await entrega
    .getByLabel('Arquivos do comprovante')
    .setInputFiles({ name: 'canhoto.png', mimeType: 'image/png', buffer: PNG });
  await expect(entrega.getByText('canhoto.png')).toBeVisible();
  await entrega.getByRole('button', { name: 'Registrar entrega' }).click();
  await expect(entrega).toBeHidden();
  await expect(page.getByText('Entrega registrada')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Canhoto assinado' })).toBeVisible();

  // A lista mostra a transferência na aba Concluídas.
  await page.goto('/transferencias?aba=concluidas');
  await expect(page.getByRole('cell', { name: /Carlos Eduardo/ }).first()).toBeVisible();
});
