// uso: node shot.js <arquivo.html> <prefixo> [query]  → um PNG 1440x900 por .frame
const { chromium } = require('playwright');
(async () => {
  const [file, pre, q] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const p = await b.newPage({ viewport: { width: 1520, height: 1000 } });
  await p.goto('file://' + file + (q ? '?' + q : ''));
  await p.waitForTimeout(400);
  const fr = await p.$$('.frame');
  for (let i = 0; i < fr.length; i++) await fr[i].screenshot({ path: `${pre}-${i + 1}.png` });
  console.log(pre + ': ' + fr.length + ' quadros');
  await b.close();
})();
