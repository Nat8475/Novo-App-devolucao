import { expect, test } from '@playwright/test';
import { entrar, prepararNota } from './apoio';

// E-mails da Fase 2 (requisitos §9.2, §9.3 e §10): e-mail da transferência com prévia ao vivo,
// resposta do cancelamento na mesma conversa e os modelos no Painel Admin. Local: simulado.

test('envia o e-mail da transferência e responde na conversa ao cancelar', async ({ page }) => {
  await entrar(page);
  const { chave } = await prepararNota(page, 'avaria');
  const numero = Number(chave.slice(25, 34));
  const origem = new URL(page.url()).origin;
  const lancada = await page.request.post(`${origem}/api/lancamentos`, {
    data: { notas: [{ chave }] },
    headers: { origin: origem },
  });
  expect(lancada.ok(), await lancada.text()).toBe(true);
  const lista = (await (
    await page.request.get(`${origem}/api/notas?aba=pendentes&busca=${numero}`)
  ).json()) as { notas: { id: number; numero: number }[] };
  const nota = lista.notas.find((n) => n.numero === numero)!;

  await page.goto(`/transferencias/nova?notas=${nota.id}`);
  await page.getByRole('button', { name: 'Próximo: dados da saída' }).click();
  await page.getByLabel('Motorista', { exact: true }).fill('Carlos Eduardo');
  await page.getByRole('button', { name: 'Próximo: revisar' }).click();
  await page.getByRole('button', { name: 'Criar transferência' }).click();

  // Etapa "Anexos e e-mail": destinatários, assunto, mensagem e prévia ao vivo.
  await expect(page.getByRole('heading', { name: 'E-mail de transferência' })).toBeVisible();
  const assunto = page.getByLabel('Assunto');
  await expect(assunto).toHaveValue(/^Transferência TR-\d{6} · /);
  await page.getByLabel('Para', { exact: true }).fill('logistica@exemplo.com.br');
  await page.getByLabel('Para', { exact: true }).press('Enter');
  await page.getByLabel(/Mensagem adicional/).fill('Carga sai cedo.');
  const previa = page.frameLocator('iframe[title="Prévia do e-mail"]');
  await expect(previa.getByText('Carga sai cedo.')).toBeVisible();
  await expect(previa.getByText('Transferência programada')).toBeVisible();
  await page.getByRole('button', { name: 'Enviar e-mail e abrir a transferência' }).click();

  await expect(page).toHaveURL(/\/transferencias\/\d+$/);
  await expect(page.getByText(/E-mail registrado \(simulado/)).toBeVisible();
  await expect(page.getByText('E-mail enviado', { exact: true })).toBeVisible();

  // Cancelar responde na mesma conversa.
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const painel = page.getByRole('dialog');
  await expect(painel.getByText('Responder na mesma conversa do e-mail')).toBeVisible();
  await painel.getByLabel('Motivo').fill('veículo em manutenção');
  await painel.getByRole('button', { name: 'Ver prévia' }).click();
  await expect(
    painel
      .frameLocator('iframe[title="Prévia do e-mail"]')
      .getByText('veículo em manutenção', { exact: true })
      .first(),
  ).toBeVisible();
  await painel.getByRole('button', { name: 'Cancelar transferência' }).click();
  await expect(painel).toBeHidden();
  await expect(page.getByText(/Resposta na mesma conversa: cancelamento/)).toBeVisible();
});

test('Admin › Modelos e envio mostra os e-mails da Fase 2 com prévia', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/modelos-e-envio');
  await expect(
    page.getByRole('heading', { name: 'E-mail de transferência e respostas na conversa' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E-mail de venda' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E-mail de reabertura' })).toBeVisible();
  const secao = page.getByRole('region', { name: 'E-mail de venda' });
  await secao.getByRole('button', { name: 'Ver prévia' }).click();
  await expect(
    page.getByRole('dialog').frameLocator('iframe').getByText('Baixa para venda'),
  ).toBeVisible();
});
