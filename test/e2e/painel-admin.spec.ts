import { expect, test } from '@playwright/test';
import { entrar, sufixoUnico } from './apoio';

test('e-mails fixos: adicionar com os tipos e pausar', async ({ page }) => {
  const email = `devolucao.${sufixoUnico()}@transben.com.br`;
  await entrar(page);
  await page.getByRole('link', { name: 'Painel Admin' }).click();
  await expect(page).toHaveURL(/\/painel-admin\/aviso-geral$/);
  await page.getByRole('link', { name: 'E-mails fixos' }).click();

  await page.getByRole('button', { name: 'Adicionar e-mail' }).first().click();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Descrição (opcional)').fill('Setor de devoluções');
  await page.getByLabel('Venda').check();
  await page.getByRole('button', { name: 'Salvar' }).click();

  const item = page.getByRole('listitem').filter({ hasText: email });
  await expect(item).toContainText('NFD');
  await expect(item).toContainText('Transferência');
  await expect(item).toContainText('Venda');

  await item.getByRole('switch').click();
  await expect(item).toContainText('Inativo');
});

test('empresas emissoras: as duas iniciais e o uso nos documentos', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/empresas-emissoras');

  await expect(page.getByRole('heading', { name: 'Transben Transportes LTDA' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'TB Transportes Rodoviários EIRELI' }),
  ).toBeVisible();
  await expect(page.getByLabel('Comunicado de retorno: Local e data')).toHaveValue(/\d+/);
  await expect(
    page.getByLabel('Comunicado de retorno: Local e data').locator('option:checked'),
  ).toHaveText('Barra Velha');

  // Trocar e salvar o uso (alterna entre "—" e a Transben: o banco local guarda o anterior).
  const timbrado = page.getByLabel('Protocolo de notas entregues: Timbrado');
  const atual = await timbrado.locator('option:checked').textContent();
  const novo = atual === 'Transben Transportes' ? '—' : 'Transben Transportes';
  await timbrado.selectOption({ label: novo });
  await page.getByRole('button', { name: 'Salvar uso nos documentos' }).click();
  await expect(page.getByRole('button', { name: 'Salvar uso nos documentos' })).toBeDisabled();
  await page.reload();
  await expect(timbrado.locator('option:checked')).toHaveText(novo);
});

test('sessão: troca o tempo de inatividade', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/identidade-e-padroes');

  // Alterna entre 8 e 12 horas: o banco local guarda o valor da execução anterior.
  const inatividade = page.getByLabel('Desconectar após inatividade');
  const novo = (await inatividade.inputValue()) === '8' ? '12' : '8';
  await expect(page.getByLabel('Manter conectado')).toHaveValue(/\d+/);

  await inatividade.fill('30');
  await expect(page.getByText('Informe um número inteiro de 1 a 24 horas.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar sessão' })).toBeDisabled();

  await inatividade.fill(novo);
  await page.getByRole('button', { name: 'Salvar sessão' }).click();
  await expect(page.getByRole('button', { name: 'Salvar sessão' })).toBeDisabled();

  await page.reload();
  await expect(page.getByLabel('Desconectar após inatividade')).toHaveValue(novo);
});

test('visual dos documentos: PDF de teste do comunicado e prévia das etiquetas', async ({
  page,
}) => {
  await entrar(page);
  // A impressão do navegador não abre nos testes: conta as chamadas e simula o fim dela.
  await page.addInitScript(() => {
    const janela = globalThis as unknown as {
      impressoes: number;
      print: () => void;
      dispatchEvent: (evento: Event) => void;
    };
    janela.impressoes = 0;
    janela.print = () => {
      janela.impressoes++;
      setTimeout(() => janela.dispatchEvent(new Event('afterprint')), 50);
    };
  });
  await page.goto('/painel-admin/documentos');

  await expect(page.getByLabel('Prévia da etiqueta')).toContainText('NFD 3199447');
  await page.getByLabel('Largura do rolo (mm)').fill('');
  await expect(page.getByText('Preencha o tamanho para ver a prévia.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Imprimir etiqueta de teste' })).toBeDisabled();
  await page.getByRole('button', { name: 'Desfazer' }).click();

  const impressoes = () =>
    page.evaluate(() => (globalThis as unknown as { impressoes: number }).impressoes);
  await page.getByRole('button', { name: 'Gerar PDF de teste' }).click();
  await expect.poll(impressoes).toBe(1);
  await expect(page.locator('.doc-impressao-teste')).toHaveCount(0);

  await page.getByRole('button', { name: 'Imprimir etiqueta de teste' }).click();
  await expect.poll(impressoes).toBe(2);
  await expect(page.locator('.doc-impressao-teste')).toHaveCount(0);
});

test('aviso geral: publicado aparece no topo de todas as telas', async ({ page }) => {
  const texto = `Inventário na sexta ${sufixoUnico()}`;
  await entrar(page);
  await page.goto('/painel-admin/aviso-geral');

  await page.getByLabel('Texto').fill(texto);
  await page.getByLabel('Topo do sistema').check();
  await page.getByLabel('Não publicado').click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();

  await page.goto('/notas');
  await expect(page.getByText(texto)).toBeVisible();

  // Tira o aviso para não aparecer nos outros testes.
  await page.goto('/painel-admin/aviso-geral');
  await page.getByLabel('Publicado', { exact: true }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();
  await page.goto('/notas');
  await expect(page.getByText(texto)).toHaveCount(0);
});
