import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replaceSection, hasSection, pickTop, renderTable, renderLangs, renderCount, updateReadme } from '../scripts/update-readme.mjs';

const repo = (name, stars, extra = {}) => ({
  name, html_url: `https://github.com/juninmd/${name}`, language: 'Rust', description: 'a|b',
  stargazers_count: stars, pushed_at: '2026-01-01', fork: false, archived: false, private: false, ...extra,
});

test('replaceSection troca apenas o miolo', () => {
  assert.equal(replaceSection('x<!--A:START-->old<!--A:END-->y', 'A', 'new'), 'x<!--A:START-->\nnew\n<!--A:END-->y');
  assert.throws(() => replaceSection('sem marcador', 'A', 'n'), /não encontrado/);
});

test('pickTop ignora forks, arquivados, privados, o repo do perfil e tokenix', () => {
  const list = [repo('a', 1), repo('b', 9, { fork: true }), repo('c', 5, { archived: true }),
    repo('d', 7, { private: true }), repo('juninmd', 99), repo('e', 3),
    repo('tokenix', 100), repo('Token-X', 98)];
  assert.deepEqual(pickTop(list).map((r) => r.name), ['e', 'a']);
});

test('renderTable escapa pipes, barras invertidas e quebras de linha, e trata descrição vazia', () => {
  const t = renderTable([repo('a', 2), repo('b', 1, { description: 'linha1\\|x\nlinha2' }), repo('c', 0, { description: null })]);
  assert.match(t, /a\\\|b/);
  assert.match(t, /linha1\\\\\\\|x linha2/);
  assert.match(t, /\| — \|$/m);
  assert.equal(t.split('\n').length, 5);
});

test('renderLangs ignora forks, arquivados, privados e o repo do perfil', () => {
  const out = renderLangs([
    repo('a', 0, { language: 'Rust' }),
    repo('b', 0, { language: 'Rust', archived: true }),
    repo('c', 0, { language: 'Rust', fork: true }),
    repo('d', 0, { language: 'Rust', private: true }),
    repo('juninmd', 0, { language: 'Rust' }),
    repo('e', 0, { language: 'Go' }),
  ]);
  assert.match(out, /Rust\s+█{20} 1/);
  assert.match(out, /Go\s+█{20} 1/);
});

test('renderLangs gera barras proporcionais', () => {
  const out = renderLangs([repo('a', 0), repo('b', 0), repo('c', 0, { language: 'Go' })]);
  assert.match(out, /Rust\s+█{20} 2/);
  assert.match(out, /Go\s+█{10} 1/);
});

test('pickTop não quebra com pushed_at nulo (repo vazio) no desempate', () => {
  const list = [repo('vazio', 1, { pushed_at: null }), repo('novo', 1, { pushed_at: '2026-05-01' })];
  assert.deepEqual(pickTop(list).map((r) => r.name), ['novo', 'vazio']);
});

test('replaceSection insere o corpo literalmente, mesmo com padrões de substituição ($1, $&)', () => {
  const md = 'a<!--TOP:START-->x<!--TOP:END-->b';
  const body = '| preco | Preços em R$100 e $& de desconto |';
  assert.equal(replaceSection(md, 'TOP', body), `a<!--TOP:START-->\n${body}\n<!--TOP:END-->b`);
});

test('renderLangs também ignora tokenix', () => {
  const out = renderLangs([repo('a', 0, { language: 'Rust' }), repo('tokenix', 0, { language: 'Rust' })]);
  assert.match(out, /Rust\s+█{20} 1/);
});

test('updateReadme atualiza apenas seções presentes e não exige TOP/LANGS', () => {
  const md = 'intro\n<!--COUNT:START-->antigo<!--COUNT:END-->\nfim';
  const out = updateReadme(md, [repo('a', 2), repo('tokenix', 9)], '2026-12-19');
  assert.equal(out, `intro\n<!--COUNT:START-->\n${renderCount(2, '2026-12-19')}\n<!--COUNT:END-->\nfim`);
  assert.ok(hasSection(md, 'COUNT'));
  assert.equal(hasSection(md, 'TOP'), false);
});

test('updateReadme não reintroduz tokenix em README com marcadores legados', () => {
  const md = '<!--TOP:START--><!--TOP:END-->\n<!--LANGS:START--><!--LANGS:END-->';
  const out = updateReadme(md, [repo('canto-widget', 2), repo('tokenix', 99)], '2026-12-19');
  assert.match(out, /canto-widget/);
  assert.ok(!/tokenix/i.test(out));
});
