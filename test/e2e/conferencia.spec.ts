import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { EMAIL_ADMIN, entrar, gerarCnpj, sufixoUnico } from './apoio';

/** Executa SQL no banco local (a API de transferências é de outra área). */
function sql(comando: string) {
  const arquivo = join(tmpdir(), `rms-conferencia-${Date.now()}.sql`);
  writeFileSync(arquivo, comando);
  execSync(`npx wrangler d1 execute DB --local --file "${arquivo}"`, {
    stdio: 'pipe',
  });
}

test('confere uma transferência: código novo, caixa repetida e conclusão com divergência', async ({
  page,
}) => {
  await entrar(page);
  const origem = new URL(page.url()).origin;
  const razao = `Metalúrgica Conferência ${sufixoUnico()}`;
  const criado = await page.request.post(`${origem}/api/fornecedores`, {
    data: { cnpj: gerarCnpj(), razaoSocial: razao },
    headers: { origin: origem },
  });
  const { id: fornecedorId } = (await criado.json()) as { id: number };

  const numero = 3000000 + Math.floor(Math.random() * 900000);
  const usuario = `(SELECT id FROM usuarios WHERE email = '${EMAIL_ADMIN}')`;
  const itens = JSON.stringify([
    {
      codigo: '445612-1',
      descricao: 'Escorredor louças 41cm',
      variacao: '',
      quantidade: 12,
      unidade: 'PC',
      valor: 1,
    },
  ]);
  sql(
    [
      `INSERT INTO lancamentos (usuario_id) VALUES (${usuario})`,
      `INSERT INTO notas (lancamento_id, documento, tipo, status, numero, serie, emissao, cnpj_emitente, fornecedor_id, itens, volumes, valor_centavos, criado_por) VALUES ((SELECT max(id) FROM lancamentos), 'nfd', 'falta', 'em-transferencia', ${numero}, 1, 0, '79379491000850', ${fornecedorId}, '${itens}', 2, 100, ${usuario})`,
      `INSERT INTO transferencias (fornecedor_id, tipo_frete, agendada_para, criado_por) VALUES (${fornecedorId}, 'Frota própria', 4102444800000, ${usuario})`,
      `INSERT INTO transferencias_notas (transferencia_id, nota_id) VALUES ((SELECT max(id) FROM transferencias), (SELECT max(id) FROM notas))`,
    ].join('; '),
  );

  await page.goto('/conferencia');
  await page.getByRole('button', { name: new RegExp(razao) }).click();
  const campo = page.getByLabel('Código da caixa');

  // GTIN novo: liga ao item da nota com 6 peças por caixa.
  await campo.fill('305B03234784464000000B7E');
  await campo.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Caixa nova no catálogo' })).toBeVisible();
  await page.getByRole('button', { name: 'Aumentar' }).click();
  await page.locator('#pecas-por-caixa').fill('6');
  await page.getByRole('button', { name: 'Ligar e contar esta caixa' }).click();
  await expect(page.getByText('6 de 12 pç')).toBeVisible();

  // A mesma caixa de novo é avisada e não conta.
  await campo.fill('305B03234784464000000B7E');
  await campo.press('Enter');
  await expect(page.getByText(/Caixa já lida/)).toBeVisible();
  await expect(page.getByText('6 de 12 pç')).toBeVisible();

  await page.getByRole('button', { name: 'Concluir', exact: true }).click();
  await expect(page.getByText(/Faltam 6 peças em 1 item/)).toBeVisible();
  await page.getByRole('button', { name: 'Concluir com divergência' }).click();
  await expect(page.getByText('Conferência concluída.')).toBeVisible();
});
