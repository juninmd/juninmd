import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

async function yamlFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await yamlFiles(full)));
    else if (/\.ya?ml$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('arquivos YAML do .github não contêm caracteres de controle C1', async () => {
  const files = await yamlFiles(path.join(root, '.github'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    assert.ok(!/[\u0080-\u009f]/.test(text), `caractere C1 em ${file}`);
  }
});

test('release-drafter.yml é UTF-8 sem BOM e tem títulos de categoria legíveis', async () => {
  const bytes = await readFile(path.join(root, '.github/release-drafter.yml'));
  assert.ok(!(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf), 'BOM em release-drafter.yml');
  const config = bytes.toString('utf8');
  for (const title of ['🚀 Features', '🐛 Bug Fixes', '🛡️ Security', '⬆️ Dependencies']) {
    assert.ok(config.includes(title), `título ausente: ${title}`);
  }
});
