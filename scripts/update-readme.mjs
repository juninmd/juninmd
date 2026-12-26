// Atualiza as seções dinâmicas do README (entre marcadores) com dados da API do GitHub.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const USER = 'juninmd';
const README = new URL('../README.md', import.meta.url);
// Repos fora de qualquer destaque automático (o README do perfil é curado).
const EXCLUDED = new Set(['tokenix', 'token-x']);
// Lista curada de destaques; a ordem do README é preservada entre execuções.
export const CURATED = ['mika', 'canto-widget', 'ultimate-mugen', 'skills', 'arbor'];

/** Troca o conteúdo entre `<!--NAME:START-->` e `<!--NAME:END-->`. */
export function replaceSection(text, name, body) {
  const re = new RegExp(`(<!--${name}:START-->)[\\s\\S]*?(<!--${name}:END-->)`);
  if (!re.test(text)) throw new Error(`Marcador ${name} não encontrado`);
  // Função como substituto: o corpo vem da API (descrições com "R$100", "$&") e não pode ser lido como padrão.
  return text.replace(re, (_, start, end) => `${start}\n${body}\n${end}`);
}

/** Seção opcional: só atualiza se o marcador existir no README. */
export function hasSection(text, name) {
  return new RegExp(`<!--${name}:START-->[\\s\\S]*?<!--${name}:END-->`).test(text);
}

/** Repos públicos e ativos do próprio usuário (exclui forks, arquivados, o repo do perfil e os excluídos). */
const isVisible = (r) => !r.fork && !r.archived && !r.private && r.name !== USER && !EXCLUDED.has(String(r.name).toLowerCase());

/** Seleciona a curadoria fixa na ordem definida, ignorando repos invisíveis ou ausentes. */
export function pickTop(repos, names = CURATED) {
  const visible = repos.filter(isVisible);
  const byName = new Map(visible.map((r) => [String(r.name).toLowerCase(), r]));
  return names.map((name) => byName.get(String(name).toLowerCase())).filter(Boolean);
}

/** Linhas de tabela markdown para os repositórios. */
export function renderTable(repos) {
  const rows = repos.map((r) => {
    // Escapa barra invertida antes do pipe e achata quebras de linha para não quebrar a tabela.
    const desc = (r.description || '—')
      .replace(/\\/g, '\\\\')
      .replace(/\|/g, '\\|')
      .replace(/[\r\n]+/g, ' ');
    return `| [**${r.name}**](${r.html_url}) | ${r.language || '—'} | ⭐ ${r.stargazers_count} | ${desc} |`;
  });
  return ['| Repo | Linguagem | Stars | Descrição |', '|---|---|---|---|', ...rows].join('\n');
}

/** Aplica as seções dinâmicas presentes no README (TOP/COUNT são opcionais). */
export function updateReadme(text, repos, date = new Date().toISOString().slice(0, 10)) {
  let md = text;
  if (hasSection(md, 'TOP')) md = replaceSection(md, 'TOP', renderTable(pickTop(repos)));
  if (hasSection(md, 'COUNT')) md = replaceSection(md, 'COUNT', `**${repos.length}** repositórios públicos · atualizado em ${date}`);
  return md;
}

/** Total de repositórios que o README mostra hoje (0 se ainda não houver). */
export function shownCount(text) {
  return Number(/<!--COUNT:START-->\s*\*\*(\d+)\*\*/.exec(text)?.[1] ?? 0);
}

/**
 * O workflow publica o README sozinho: com uma resposta vazia ou cortada da API, é melhor falhar
 * e manter o perfil como está do que trocar os destaques por uma tabela vazia.
 */
export function assertComplete(repos, previousCount = 0) {
  if (pickTop(repos).length === 0 || repos.length < previousCount / 2) {
    throw new Error(
      `Resposta incompleta da API do GitHub: ${repos.length} repositórios, o README mostra ${previousCount}. README mantido.`,
    );
  }
}

export async function fetchRepos(fetchImpl = fetch) {
  const headers = { 'User-Agent': USER, Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetchImpl(`https://api.github.com/users/${USER}/repos?per_page=100&page=${page}&type=owner`, {
      headers,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const batch = await res.json();
    if (!Array.isArray(batch)) throw new Error('A API do GitHub não devolveu uma lista de repositórios.');
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

async function main() {
  const repos = (await fetchRepos()).filter((r) => !r.private);
  const current = await readFile(README, 'utf8');
  assertComplete(repos, shownCount(current));
  const md = updateReadme(current, repos);
  await writeFile(README, md);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
