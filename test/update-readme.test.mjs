import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replaceSection, hasSection, pickTop, renderTable, renderLangs, updateReadme, CURATED } from '../scripts/update-readme.mjs';

const repo = (name, stars, extra = {}) => ({
  name, html_url: `https://github.com/juninmd/${name}`, language: 'Rust', description: 'a|b',
  stargazers_count: stars, pushed_at: '2026-01-01', fork: false, archived: false, private: false, ...extra,
});

test('replaceSection troca apenas o miolo', () => {
  assert.equal(replaceSection('x<!--A:START-->old<!--A:END-->y', 'A', 'new'), 'x<!--A:START-->\nnew\n<!--A:END-->y');
  assert.throws(() => replaceSection('sem marcador', 'A', 'n'), /não encontrado/);
});

test('pickTop preserva a curadoria fixa na ordem definida e ignora tokenix', () => {
  const list = [
    repo('roadmap-developer', 50),
    repo('tokenix', 100),
    repo('Token-X', 98),
    repo('skills', 2),
    repo('arbor', 1),
    repo('canto-widget', 6),
    repo('mika', 1),
    repo('ultimate-mugen', 5),
  ];
  assert.deepEqual(CURATED, ['mika', 'canto-widget', 'ultimate-mugen', 'skills', 'arbor']);
  assert.deepEqual(pickTop(list).map((r) => r.name), ['mika', 'canto-widget', 'ultimate-mugen', 'skills', 'arbor']);
  assert.ok(!pickTop(list).some((r) => r.name === 'tokenix' || r.name === 'roadmap-developer'));
});

test('pickTop ignora forks, arquivados, privados e o repo do perfil', () => {
  const list = [
    repo('mika', 9, { fork: true }),
    repo('canto-widget', 5, { archived: true }),
    repo('ultimate-mugen', 7, { private: true }),
    repo('skills', 3),
    repo('juninmd', 99),
    repo('arbor', 4),
  ];
  assert.deepEqual(pickTop(list).map((r) => r.name), ['skills', 'arbor']);
});

test('pickTop não completa a lista com outros repos quando falta um curado', () => {
  const list = [repo('canto-widget', 6), repo('tokenix', 99), repo('outro', 500)];
  assert.deepEqual(pickTop(list).map((r) => r.name), ['canto-widget']);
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
  assert.equal(out, 'intro\n<!--COUNT:START-->\n**2** repositórios públicos · atualizado em 2026-12-19\n<!--COUNT:END-->\nfim');
  assert.ok(hasSection(md, 'COUNT'));
  assert.equal(hasSection(md, 'TOP'), false);
});

test('updateReadme atualiza TOP com a curadoria fixa e nunca reintroduz tokenix', () => {
  const md = '<!--TOP:START--><!--TOP:END-->\n<!--LANGS:START--><!--LANGS:END-->';
  const repos = [
    repo('tokenix', 99, { language: 'Rust' }),
    repo('roadmap-developer', 50, { language: 'Rust' }),
    repo('skills', 2, { language: 'JavaScript' }),
    repo('arbor', 1, { language: 'Rust' }),
    repo('canto-widget', 6, { language: 'TypeScript' }),
    repo('mika', 1, { language: 'TypeScript' }),
    repo('ultimate-mugen', 5, { language: 'Rust' }),
  ];
  const out = updateReadme(md, repos, '2026-12-20');
  const top = out.slice(out.indexOf('<!--TOP:START-->'), out.indexOf('<!--TOP:END-->'));
  const order = ['mika', 'canto-widget', 'ultimate-mugen', 'skills', 'arbor'].map((name) => top.indexOf(`[**${name}**]`));
  assert.ok(order.every((idx) => idx >= 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(!/tokenix/i.test(out));
  assert.ok(!/roadmap-developer/.test(out));
  assert.match(out, /Rust\s+█{20} 3/);
  assert.match(out, /TypeScript\s+█{13} 2/);
});
