const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [root, out] = process.argv.slice(2);
  const files = ['rodada-3a/1-lancamento.html','rodada-3a/2-notas.html','rodada-3b/1-fornecedores.html','rodada-3b/2-filiais-e-comerciais.html','rodada-3b/3-emails-fixos-e-empresas.html',
   'rodada-3c/1-usuarios-e-cargos.html','rodada-3c/2-preferencias.html','rodada-3c/3-painel-admin.html','rodada-3c/4-auditoria-e-emails.html',
   'rodada-4/1-transferencias.html','rodada-4/2-celular-filial-e-conferencia.html','rodada-4/3-venda-reabertura-e-apoio.html',
   'rodada-5/1-dashboard-e-ficha.html','rodada-5/2-relatorios-alertas-e-notificacoes.html','rodada-5/3-modo-tv.html','rodada-5/4-admin-metas-consumo-e-webhooks.html',
   ...fs.readdirSync(root + '/rodada-7').filter(f => f.endsWith('.html')).map(f => 'rodada-7/' + f)];
  const modos = { escuro: 'tema=escuro', contraste: 'tema=alto-contraste', fonte: 'fonte=grande' };
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const p = await b.newPage({ viewport: { width: 1520, height: 1000 } });
  fs.mkdirSync(out, { recursive: true });
  for (const f of files) for (const [m, q] of Object.entries(modos)) {
    await p.goto('file://' + root + '/' + f + '?' + q); await p.waitForTimeout(250);
    const fr = await p.$$('.frame'); const base = f.replace('/', '_').replace('.html', '');
    for (let i = 0; i < fr.length; i++) await fr[i].screenshot({ path: path.join(out, `${base}__${m}__${i + 1}.png`) });
  }
  console.log('ok'); await b.close();
})();
