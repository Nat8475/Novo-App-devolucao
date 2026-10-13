import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** E-mail do administrador inicial em `.dev.vars.example`. */
export const EMAIL_ADMIN = 'admin@exemplo.com.br';

/** Entra pelo login simulado e espera a tela de notas. */
export async function entrar(page: Page, email = EMAIL_ADMIN) {
  await page.goto('/entrar');
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/notas$/);
}

/** Sufixo único por execução: o banco local guarda os dados entre uma execução e outra. */
export function sufixoUnico() {
  return Date.now().toString(36);
}

/** CNPJ válido e diferente a cada chamada (para cadastros nos testes). */
export function gerarCnpj(): string {
  const base = String(Date.now() % 1e12).padStart(12, '0');
  const digito = (numeros: string) => {
    const pesos =
      numeros.length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const resto = [...numeros].reduce((t, d, i) => t + Number(d) * pesos[i], 0) % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = digito(base);
  return `${base}${d1}${digito(base + d1)}`;
}

const pastaFixtures = new URL('../fixtures/nfe/', import.meta.url);
const CHAVES = {
  falta: '42260979379491002399550010030000011100000014',
  avaria: '42260979379491002399550010030000021100000020',
};

/** Imagem PNG pequena (64×48, cinza) para simular a foto da câmera. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAlklEQVR4nNXOQREAAAyDMKRX+kTw4BYFYc9RByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AGLOmBRByzqgEUdsKgDFnXAog5Y1AHrADqdAQ+lBuUWAAAAAElFTkSuQmCC',
  'base64',
);

/** Chave nova da Havan (o banco local é persistente), com o dígito verificador certo. */
export function gerarChave() {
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

/** Guarda o XML de uma NFD nova (como se o Meu DANFE já tivesse buscado) e devolve a chave. */
export async function prepararNota(page: Page, tipo: 'falta' | 'avaria', chave = gerarChave()) {
  const numero = Number(chave.slice(25, 34));
  const xml = readFileSync(new URL(`nfd-${tipo}.xml`, pastaFixtures), 'utf8')
    .replaceAll(CHAVES[tipo], chave)
    .replace(/<nNF>\d+<\/nNF>/, `<nNF>${numero}</nNF>`);
  const origem = new URL(page.url()).origin;
  const resposta = await page.request.post(`${origem}/api/leitura/xml`, {
    data: { xml },
    headers: { origin: origem },
  });
  expect(resposta.ok(), await resposta.text()).toBe(true);
  return { chave, numero: numero.toLocaleString('pt-BR') };
}
