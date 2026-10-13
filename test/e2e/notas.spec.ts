import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { entrar } from './apoio';

const pastaFixtures = new URL('../fixtures/nfe/', import.meta.url);
const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

/** Chave nova (o banco local é persistente) para uma NFD da Havan. */
function gerarChave() {
  const numero = String(Math.floor(1e6 + Math.random() * 8e8)).padStart(9, '0');
  const base = `4226097937949100239955001${numero}1${String(Date.now() % 1e8).padStart(8, '0')}`;
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    soma += Number(base[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  return `${base}${soma % 11 < 2 ? 0 : 11 - (soma % 11)}`;
}

function xmlFalta(chave: string) {
  return readFileSync(new URL('nfd-falta.xml', pastaFixtures), 'utf8')
    .replaceAll(CHAVE_FALTA, chave)
    .replace('<nNF>3000001</nNF>', `<nNF>${Number(chave.slice(25, 34))}</nNF>`);
}

async function api(page: Page, caminho: string, data?: object) {
  const origem = new URL(page.url()).origin;
  const resposta = data
    ? await page.request.post(`${origem}${caminho}`, { data, headers: { origin: origem } })
    : await page.request.get(`${origem}${caminho}`);
  expect(resposta.ok(), await resposta.text()).toBe(true);
  return resposta.json();
}

test('lista, filtros, quadro e detalhe da nota', async ({ page }) => {
  await entrar(page);
  const chave = gerarChave();
  const numero = Number(chave.slice(25, 34)).toLocaleString('pt-BR');
  await api(page, '/api/leitura/xml', { xml: xmlFalta(chave) });
  await api(page, '/api/lancamentos', { notas: [{ chave, pallets: 2, observacoes: 'Ok.' }] });

  await page.getByRole('link', { name: 'Notas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notas', level: 1 })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Pendentes/, selected: true })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Buscar notas' }).fill(chave.slice(25, 34));
  await expect(page).toHaveURL(/busca=/);
  const botao = page.getByRole('button', { name: `Abrir a nota ${numero}` });
  await expect(botao).toBeVisible();

  // Filtro que exclui a nota.
  await page.getByLabel('Tipo').selectOption({ label: 'Tipo: Avaria' });
  const semResultado = page
    .getByRole('status')
    .filter({ hasText: 'Nenhuma nota com estes filtros' });
  await expect(semResultado).toContainText('Nenhuma NFD de avaria pendente com');
  await expect(
    semResultado.getByRole('button', { name: 'Procurar em todos os status' }),
  ).toBeVisible();
  await semResultado.getByRole('button', { name: 'Limpar filtros' }).click();
  await page.getByRole('searchbox', { name: 'Buscar notas' }).fill(chave.slice(25, 34));

  // Quadro por status (preferência da conta) e de volta à tabela.
  await page.getByRole('radio', { name: 'Quadro' }).click();
  await expect(page.getByRole('region', { name: 'Pendente' })).toBeVisible();
  await page.getByRole('radio', { name: 'Tabela' }).click();

  // Detalhe no painel.
  await page.getByRole('button', { name: `Abrir a nota ${numero}` }).click();
  const painel = page.getByRole('dialog');
  await expect(painel.getByRole('heading', { name: 'FORNECEDOR TESTE FALTA LTDA' })).toBeVisible();
  await expect(painel.getByText('Ok.')).toBeVisible();
  await painel.getByRole('tab', { name: /Itens/ }).click();
  await expect(painel.getByRole('cell', { name: /PRODUTO TESTE A/ }).first()).toBeVisible();
  await painel.getByRole('tab', { name: /Histórico/ }).click();
  await expect(painel.getByText('lida pelo código de barras')).toHaveCount(0);
  await expect(painel.getByText(/pelo XML enviado/)).toBeVisible();

  // Página inteira.
  await painel.getByRole('link', { name: 'Abrir em página inteira' }).click();
  await expect(page).toHaveURL(/\/notas\/\d+$/);
  await expect(page.getByRole('heading', { name: 'FORNECEDOR TESTE FALTA LTDA' })).toBeVisible();
});

test('nota manual com chave: completar com o XML', async ({ page }) => {
  await entrar(page);
  const chave = gerarChave();
  // O XML fica guardado (sem lançar), como se tivesse chegado depois.
  await api(page, '/api/leitura/xml', { xml: xmlFalta(chave) });
  const { fornecedores } = await api(page, '/api/lancamentos/fornecedores?busca=11222333');
  const lancada = await api(page, '/api/lancamentos/manual', {
    chave,
    numero: Number(chave.slice(25, 34)),
    serie: 1,
    emissao: '2026-09-16',
    tipo: 'falta',
    fornecedorId: fornecedores[0].id,
    nfOrigem: 1001,
    valorTotal: 3000,
    pesoBruto: 165.6,
    volumes: 10,
  });

  await page.goto(`/notas/${lancada.notas[0].id}`);
  await page.getByRole('button', { name: 'Completar com o XML' }).first().click();
  const dialogo = page.getByRole('dialog');
  await expect(
    dialogo.getByText('O XML desta nota foi encontrado.', { exact: false }),
  ).toBeVisible();
  await expect(dialogo.getByRole('cell', { name: 'Valor total', exact: true })).toBeVisible();
  await expect(dialogo.getByRole('cell', { name: /R\$\s2\.916,00/ })).toBeVisible();
  await dialogo.getByRole('button', { name: /^Atualizar \d campos?$/ }).click();

  await expect(page.getByRole('button', { name: 'Completar com o XML' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Resumo' }).click();
  await expect(page.getByText(/R\$\s2\.916,00/)).toBeVisible();
  await page.getByRole('tab', { name: /Histórico/ }).click();
  await expect(page.getByText('Completada com o XML')).toBeVisible();
});

test('lista carregando e Pendentes vazia como boa notícia', async ({ page }) => {
  await entrar(page);
  // A lista demora e volta sem pendentes (o banco local é persistente: a resposta é trocada).
  let liberar: () => void = () => {};
  const espera = new Promise<void>((r) => (liberar = r));
  await page.route(/\/api\/notas(\?|$)/, async (rota) => {
    await espera;
    const resposta = await rota.fetch();
    const corpo = await resposta.json();
    const pendentes = new URL(rota.request().url()).searchParams.get('aba') === 'pendentes';
    await rota.fulfill({
      response: resposta,
      json: {
        ...corpo,
        notas: pendentes ? [] : corpo.notas,
        totais: pendentes ? { notas: 0, pallets: 0, valorCentavos: 0 } : corpo.totais,
        contadores: {
          ...corpo.contadores,
          todas: Math.max(corpo.contadores.todas, 1),
          pendentes: 0,
        },
      },
    });
  });
  await page.goto('/notas');
  await expect(page.getByRole('status').filter({ hasText: 'Carregando as notas…' })).toBeVisible();
  liberar();

  const vazia = page.getByRole('status').filter({ hasText: 'Nenhuma nota pendente' });
  await expect(vazia).toContainText('Todas as NFDs já foram transferidas ou devolvidas.');
  await expect(page.getByText('depósito sem NFDs aguardando devolução')).toBeVisible();
  await expect(vazia.getByRole('link', { name: 'Novo lançamento' })).toBeVisible();
  await vazia.getByRole('button', { name: 'Ver todas as notas' }).click();
  await expect(page).toHaveURL(/aba=todas/);
  await expect(page.getByRole('tab', { name: /^Todas/, selected: true })).toBeVisible();
  // A lista de "Todas" ainda pode estar passando pela rota trocada: espera terminar.
  await page.unrouteAll({ behavior: 'wait' });
});
