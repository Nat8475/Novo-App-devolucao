// Prepara o computador para rodar o sistema: cria o .dev.vars (se não existir)
// e aplica as migrações no banco local. Pode rodar quantas vezes quiser.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, readFileSync } from 'node:fs';

if (!existsSync('.dev.vars')) {
  copyFileSync('.dev.vars.example', '.dev.vars');
  console.log('Criado .dev.vars a partir do .dev.vars.example.');
}

// Chave que criptografa as chaves de integração guardadas no banco local.
if (!/^CHAVE_CRIPTOGRAFIA=\S+/m.test(readFileSync('.dev.vars', 'utf8'))) {
  appendFileSync('.dev.vars', `\nCHAVE_CRIPTOGRAFIA=${randomBytes(32).toString('base64')}\n`);
  console.log('Gerada a CHAVE_CRIPTOGRAFIA no .dev.vars.');
}

execSync('npx wrangler d1 migrations apply DB --local', {
  stdio: 'inherit',
  env: { ...process.env, CI: '1' },
});
