import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

/** O que o Chrome faz quando o site pode ser instalado (código do navegador, em texto). */
const PEDIR_INSTALACAO = `window.dispatchEvent(Object.assign(
  new Event('beforeinstallprompt', { cancelable: true }),
  { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) },
))`;

test.use({ viewport: { width: 400, height: 800 }, isMobile: true, hasTouch: true });

test('aplicativo instalável: manifesto, ícones e service worker', async ({ page }) => {
  await entrar(page);
  const origem = new URL(page.url()).origin;

  const manifesto = await (await page.request.get(`${origem}/manifest.webmanifest`)).json();
  expect(manifesto).toMatchObject({ short_name: 'RMS Transben', display: 'standalone' });
  for (const icone of manifesto.icons as { src: string }[]) {
    const resposta = await page.request.get(`${origem}${icone.src}`);
    expect(resposta.headers()['content-type']).toBe('image/png');
  }
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/manifest.webmanifest');

  // O service worker registra e controla a página.
  // (Código do navegador em texto: os testes não carregam os tipos do DOM.)
  const escopo = await page.evaluate('navigator.serviceWorker.ready.then((r) => r.scope)');
  expect(escopo).toBe(`${origem}/`);
});

test('aviso de instalar no celular: "Agora não" adia', async ({ page }) => {
  await entrar(page);
  await page.evaluate(PEDIR_INSTALACAO);
  const aviso = page.getByRole('dialog', { name: 'Instalar o RMS Transben' });
  await expect(aviso.getByText('Sem loja de aplicativos.', { exact: false })).toBeVisible();
  await aviso.getByRole('button', { name: 'Agora não' }).click();
  await expect(aviso).toBeHidden();

  // Adiado: o mesmo pedido não aparece de novo.
  await page.reload();
  await page.evaluate(PEDIR_INSTALACAO);
  await expect(page.getByRole('heading', { name: 'Notas' })).toBeAttached();
  await expect(aviso).toBeHidden();
});
