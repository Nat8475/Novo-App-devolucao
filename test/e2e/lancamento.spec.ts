import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { entrar, gerarCnpj } from './apoio';

const pastaFixtures = new URL('../fixtures/nfe/', import.meta.url);
const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

/** Imagem PNG pequena (64×48, cinza) para simular a foto da câmera. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAlklEQVR4nNXOQREAAAyDMKRX+kTw4BYFYc9RByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AHrADqdAQ+lBuUWAAAAAElFTkSuQmCC',
  'base64',
);

/** Chave válida com o CNPJ e o modelo dados e número aleatório (o banco local é persistente). */
function gerarChave(cnpj: string, serie = '001') {
  const numero = String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  const base = `422609${cnpj}55${serie}${numero}1${String(Date.now() % 1e8).padStart(8, '0')}`;
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    soma += Number(base[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return `${base}${resto < 2 ? 0 : 11 - resto}`;
}

function xmlRejeicao(chave: string, cnpj: string) {
  return `<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe><infNFe Id="NFe${chave}"><ide><finNFe>1</finNFe><nNF>${Number(chave.slice(25, 34))}</nNF>
  <serie>2</serie><dhEmi>2026-09-10T10:00:00-03:00</dhEmi><natOp>VENDA</natOp></ide>
  <emit><CNPJ>${cnpj}</CNPJ><xNome>METALURGICA TESTE REJEICAO LTDA</xNome><IE>999999993</IE>
  <enderEmit><xLgr>RUA DE TESTE</xLgr><nro>10</nro><xMun>JOINVILLE</xMun><UF>SC</UF></enderEmit></emit>
  <dest><CNPJ>79379491002399</CNPJ><xNome>HAVAN S.A.</xNome></dest>
  <det><prod><cProd>900003-1</cProd><xProd>ESCORREDOR TESTE</xProd><qCom>120</qCom>
  <uCom>PC</uCom><vProd>21480.00</vProd></prod></det>
  <total><ICMSTot><vNF>21480.00</vNF></ICMSTot></total>
  <transp><modFrete>0</modFrete><vol><qVol>34</qVol><esp>CAIXAS</esp><pesoB>296.0</pesoB></vol></transp>
  </infNFe></NFe></nfeProc>`;
}

test('lançamento: leitura, problemas, envio de XML, rejeição e resultado', async ({ page }) => {
  await entrar(page);
  await page.getByRole('link', { name: 'Lançamento', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Novo lançamento' })).toBeVisible();

  const campo = page.getByLabel('Leitura de código');
  await expect(campo).toBeFocused();

  // Chave incompleta: avisa e não entra na lista.
  await campo.fill('4226 0979');
  await campo.press('Enter');
  await expect(page.getByRole('alert')).toContainText('tem 44 números');

  // Chave válida que o Meu DANFE (simulado) não encontra: vai para "Precisam de atenção".
  await campo.fill(gerarChave('11222333000181'));
  await campo.press('Enter');
  const atencao = page.getByRole('region', { name: 'Precisam de atenção' });
  await expect(atencao.getByText(/Meu DANFE em modo simulado/)).toBeVisible();
  await expect(atencao.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();

  // Dois XMLs: uma NFD de falta (chave nova) e uma rejeição de fornecedor novo.
  const cnpjNovo = gerarCnpj();
  const chaveFalta = gerarChave('79379491002399');
  const chaveRejeicao = gerarChave(cnpjNovo, '002');
  const falta = readFileSync(new URL('nfd-falta.xml', pastaFixtures), 'utf8').replaceAll(
    CHAVE_FALTA,
    chaveFalta,
  );
  await page.getByTestId('arquivo-xml').setInputFiles([
    { name: 'falta.xml', mimeType: 'text/xml', buffer: Buffer.from(falta) },
    {
      name: 'rejeicao.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(xmlRejeicao(chaveRejeicao, cnpjNovo)),
    },
  ]);

  // O fornecedor da nota de falta pode já existir no banco local: procura pelo CNPJ.
  const grupoFalta = page.getByRole('region').filter({ hasText: '11.222.333/0001-81' });
  const grupoRejeicao = page.getByRole('region', { name: 'METALURGICA TESTE REJEICAO LTDA' });
  await expect(grupoFalta.getByText('Falta', { exact: true })).toBeVisible();
  await expect(grupoRejeicao.getByText('Fornecedor novo.')).toBeVisible();
  await expect(grupoRejeicao.getByText('Falta o motivo')).toBeVisible();

  const resumo = page.getByRole('complementary', { name: 'Resumo' });
  const lancar = resumo.getByRole('button', { name: /^Lançar/ });
  await expect(lancar).toBeDisabled();
  await expect(resumo.getByText(/Preencha o motivo da NF .* para liberar/)).toBeVisible();

  // O motivo da rejeição, como está no papel.
  await grupoRejeicao.getByLabel('Motivo da rejeição').fill('MERCADORIA EM DESACORDO COM O PEDIDO');
  await expect(grupoRejeicao.getByText('Sem fotos')).toBeVisible();

  // Foto (carimbada e comprimida no navegador) e comunicado.
  await grupoRejeicao.getByLabel('Escolher fotos').setInputFiles({
    name: 'foto-da-carga.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(grupoRejeicao.getByRole('img', { name: 'foto-da-carga.jpg' })).toBeVisible();
  await grupoRejeicao.getByLabel('Escolher arquivo do comunicado').setInputFiles({
    name: 'comunicado.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
  });
  await expect(grupoRejeicao.getByText('comunicado.pdf')).toBeVisible();
  await expect(grupoRejeicao.getByText('Pronta')).toBeVisible();

  // Pallets na nota de falta.
  await grupoFalta.getByRole('button', { name: /^Nota / }).click();
  await grupoFalta.getByLabel('Pallets').fill('2');

  await expect(lancar).toHaveText('Lançar 2 notas e enviar 2 e-mails');

  // Prévia dos e-mails: um por fornecedor, com o modelo aprovado.
  await resumo.getByRole('button', { name: 'Ver prévia dos 2 e-mails' }).click();
  const previa = page.getByRole('dialog', { name: 'Prévia dos e-mails' });
  await previa.getByRole('button', { name: /METALURGICA TESTE REJEICAO LTDA/ }).click();
  await expect(
    previa.getByText(/^\[TESTE\] NF rejeitada · METALURGICA TESTE REJEICAO LTDA/),
  ).toBeVisible();
  await expect(
    previa.frameLocator('iframe').getByText('Segue a nota de devolução de', { exact: false }),
  ).toBeVisible();
  await previa.getByRole('button', { name: 'Voltar e editar' }).click();

  await lancar.click();

  await expect(page.getByRole('heading', { name: '2 notas lançadas' })).toBeVisible();
  // No computador local o e-mail é simulado; a NFD de falta vai para Arquivada.
  await expect(page.getByText(/2 e-mails simulados às/)).toBeVisible();
  await expect(page.getByText('1 NFD de falta arquivada', { exact: false })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'simulado' })).toHaveCount(2);
  await expect(page.getByText('1 leitura ficou de fora.')).toBeVisible();
  await expect(
    page.getByText('METALURGICA TESTE REJEICAO LTDA foi cadastrado com cadastro incompleto.'),
  ).toBeVisible();

  // De volta à tela inicial: as notas aparecem em "Lançados hoje".
  await page.getByRole('button', { name: 'Novo lançamento' }).click();
  await expect(page.getByText('Lançados hoje')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'METALURGICA TESTE REJEICAO LTDA' }).first(),
  ).toBeVisible();

  // A mesma NFD de novo: fica bloqueada como já lançada.
  await page
    .getByTestId('arquivo-xml')
    .setInputFiles([{ name: 'falta.xml', mimeType: 'text/xml', buffer: Buffer.from(falta) }]);
  await expect(
    page.getByRole('region', { name: 'Precisam de atenção' }).getByText(/^Já lançada em/),
  ).toBeVisible();
});
