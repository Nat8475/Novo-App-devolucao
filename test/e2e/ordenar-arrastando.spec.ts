import { expect, test } from '@playwright/test';
import { entrar } from './apoio';

// Ordenar arrastando (useListaOrdenavel): arrastar é a mais, as setas continuam.

test('Admin › Modo TV: arrastar um painel muda a ordem, como as setas', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/modo-tv');
  const lista = page.getByRole('list', { name: 'Painéis' });
  const alcas = lista.getByRole('img', { name: /^Arrastar / });
  await expect(alcas.nth(1)).toBeVisible();
  const nomes = async () =>
    (await alcas.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).map((n) =>
      n!.replace(/^Arrastar (.+) para mudar a ordem$/, '$1'),
    );
  const antes = await nomes();

  // O primeiro vai para depois do segundo (metade de baixo do segundo item).
  const segundo = lista.getByRole('listitem').nth(1);
  const caixa = (await segundo.boundingBox())!;
  await alcas.first().dragTo(segundo, {
    targetPosition: { x: caixa.width / 2, y: caixa.height - 4 },
  });
  await expect.poll(nomes).toEqual([antes[1], antes[0], ...antes.slice(2)]);

  // As setas continuam e desfazem a troca.
  await page.getByRole('button', { name: `Subir ${antes[0]}` }).click();
  await expect.poll(nomes).toEqual(antes);
  await page.getByRole('button', { name: 'Desfazer' }).click();
});

test('Admin › Listas editáveis: arrastar um motivo muda a ordem, sem gravar', async ({ page }) => {
  await entrar(page);
  await page.goto('/painel-admin/listas-editaveis');
  const cartao = page.getByRole('region', { name: 'Motivos de venda' });
  const campos = cartao.getByRole('textbox');
  await expect(campos.nth(1)).toBeVisible();
  const valores = async () => Promise.all((await campos.all()).map((c) => c.inputValue()));
  const antes = await valores();

  const segundo = cartao.getByRole('listitem').nth(1);
  const caixa = (await segundo.boundingBox())!;
  await cartao
    .getByRole('img', { name: /^Arrastar / })
    .first()
    .dragTo(segundo, { targetPosition: { x: caixa.width / 2, y: caixa.height - 4 } });
  await expect.poll(valores).toEqual([antes[1], antes[0], ...antes.slice(2)]);

  // Desfazer: nada foi salvo.
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect.poll(valores).toEqual(antes);
});
