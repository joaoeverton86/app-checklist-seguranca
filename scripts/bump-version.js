#!/usr/bin/env node
/**
 * scripts/bump-version.js
 *
 * Utilitário de versionamento do Painel Gerencial.
 *
 * O painel tem DOIS números independentes e que não devem ser confundidos:
 *
 *   1. Marcador de versão do painel ("letreiro" visível na tela)
 *      Fonte única: VERSAO_PAINEL em dashboard/dashboard.js
 *      Formato: v<MAIOR>.<MENOR>  (ex.: v303.23)
 *      Deve ser incrementado a cada publicação do painel.
 *
 *   2. Cache-buster por recurso (`?v=...` das tags <script>/<link>)
 *      Vive apenas em dashboard/index.html e é POR RECURSO
 *      (ex.: dashboard.js?v=303.22, modules/epi_estoque.js?v=303.5).
 *      Só o recurso alterado é incrementado — nunca todos em bloco,
 *      para não mexer no cache de alterações de outros agentes.
 *
 * O script anterior (29/10/2026) só aceitava versão inteira (`v\d+`).
 * Quando o painel passou a usar versão decimal (`v301.5`, em 12/11/2026),
 * os regex pararam de casar e `npm run bump` passou a falhar em silêncio
 * (exit 1, sem alterar arquivo algum). Desde então o letreiro ficou
 * congelado em v301.5 enquanto o painel seguia publicando em 303.x.
 *
 * Uso:
 *   node scripts/bump-version.js                        -> incrementa o marcador do painel (+0.1)
 *   node scripts/bump-version.js --definir v303.24      -> define o marcador explicitamente
 *   node scripts/bump-version.js --recurso modules/x.js -> incrementa SÓ o cache-buster desse recurso
 *   node scripts/bump-version.js --sincronizar          -> alinha o marcador ao cache-buster do núcleo
 *   node scripts/bump-version.js --verificar            -> mostra o estado; sai com 1 se houver divergência
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const ARQ_DASHBOARD_JS = path.join(RAIZ, 'dashboard', 'dashboard.js');
const ARQ_INDEX_HTML = path.join(RAIZ, 'dashboard', 'index.html');

const IDS_BADGE = ['badgeVersaoDashboardLogin', 'badgeVersaoDashboardSidebar',
  'badgeVersaoDashboardTopbar', 'badgeVersaoDashboardFooter', 'badgeVersaoDashboardConfig'];

// ---------------------------------------------------------------- utilidades

function escaparRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Divide "303.23" em {maior: 303, menor: 23}. */
function parseVersao(texto) {
  const m = String(texto).trim().match(/^v?(\d+)(?:\.(\d+))?$/);
  if (!m) return null;
  return { maior: parseInt(m[1], 10), menor: m[2] === undefined ? null : parseInt(m[2], 10) };
}

function formatarVersao(v) {
  return v.menor === null ? `v${v.maior}` : `v${v.maior}.${v.menor}`;
}

/** Incrementa a parte menor; se não houver, cria ".1". */
function incrementar(v) {
  return { maior: v.maior, menor: v.menor === null ? 1 : v.menor + 1 };
}

function lerMarcador(js) {
  const m = js.match(/var\s+VERSAO_PAINEL\s*=\s*'v(\d+(?:\.\d+)?)';/);
  return m ? `v${m[1]}` : null;
}

/** Extrai todos os pares recurso -> cache-buster do index.html. */
function listarCacheBusters(html) {
  const re = /(["'])([^"'\n]+?)\?v=(\d+(?:\.\d+)?)\1/g;
  const mapa = new Map();
  let m;
  while ((m = re.exec(html)) !== null) {
    mapa.set(m[2], `v${m[3]}`);
  }
  return mapa;
}

/** Converte o caminho de uma tag do index.html em caminho relativo à raiz do repositório. */
function caminhoDaTag(recurso) {
  if (recurso.startsWith('../')) return recurso.slice(3);
  return 'dashboard/' + recurso;
}

function git(args) {
  try {
    return execFileSync('git', args, {
      cwd: RAIZ,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024
    });
  } catch (e) {
    return null;
  }
}

/**
 * Recursos alterados no working tree cujo cache-buster NÃO foi incrementado.
 * É o que faz o navegador continuar servindo a versão antiga do arquivo.
 */
function recursosComCachePreso() {
  const saida = git(['diff', '--name-only', 'HEAD', '--', 'dashboard']);
  if (saida === null) return null;

  const alterados = saida.split(/\r?\n/).filter(Boolean);
  if (!alterados.length) return [];

  const htmlAtual = fs.readFileSync(ARQ_INDEX_HTML, 'utf8');
  const htmlHead = git(['show', 'HEAD:dashboard/index.html']);
  if (htmlHead === null) return [];

  const bsAtual = listarCacheBusters(htmlAtual);
  const bsHead = listarCacheBusters(htmlHead);
  const porCaminho = new Map();
  bsAtual.forEach((tag, recurso) => porCaminho.set(caminhoDaTag(recurso), tag));

  const problemas = [];
  for (const arquivo of alterados) {
    if (!/\.(js|css)$/i.test(arquivo)) continue;
    const tagAtual = porCaminho.get(arquivo);
    if (!tagAtual) continue; // recurso não carregado com cache-buster: fora do escopo
    const recurso = [...bsAtual.keys()].find(r => caminhoDaTag(r) === arquivo);
    const tagHead = bsHead.get(recurso);
    if (tagHead === undefined) continue; // recurso novo: ainda não há cache antigo para invalidar
    if (tagHead === tagAtual) problemas.push({ arquivo, tag: tagAtual });
  }
  return problemas;
}

// ------------------------------------------------------------------ escritas

function gravarMarcador(versao) {
  let js = fs.readFileSync(ARQ_DASHBOARD_JS, 'utf8');
  const novo = js.replace(
    /var\s+VERSAO_PAINEL\s*=\s*'v\d+(?:\.\d+)?';/,
    `var VERSAO_PAINEL = '${versao}';`
  );
  if (novo === js) {
    console.error("❌ Não foi possível localizar 'var VERSAO_PAINEL = ...' em dashboard/dashboard.js");
    process.exit(1);
  }
  fs.writeFileSync(ARQ_DASHBOARD_JS, novo, 'utf8');
  console.log(`  ✅ dashboard/dashboard.js: VERSAO_PAINEL = '${versao}'`);

  let html = fs.readFileSync(ARQ_INDEX_HTML, 'utf8');
  const reBadge = new RegExp('(id="(?:' + IDS_BADGE.join('|') + ')"[^>]*>)v\\d+(?:\\.\\d+)?(</span>)', 'g');
  let n = 0;
  html = html.replace(reBadge, (_, a, b) => { n++; return a + versao + b; });
  fs.writeFileSync(ARQ_INDEX_HTML, html, 'utf8');
  console.log(`  ✅ dashboard/index.html: ${n} badge(s) de versão sincronizado(s) para ${versao}`);
}

/** Incrementa o cache-buster de UM recurso. Nunca toca nos demais. */
function gravarCacheBusterRecurso(recurso) {
  let html = fs.readFileSync(ARQ_INDEX_HTML, 'utf8');
  const re = new RegExp('(' + escaparRe(recurso) + '\\?v=)(\\d+(?:\\.\\d+)?)');
  const m = html.match(re);
  if (!m) {
    console.error(`❌ Recurso não encontrado no dashboard/index.html: ${recurso}`);
    console.error('   Use o mesmo caminho usado na tag <script src="..."> (ex.: modules/epi_estoque.js).');
    process.exit(1);
  }
  const atual = parseVersao(m[2]);
  const nova = formatarVersao(incrementar(atual));
  html = html.replace(re, (_, prefixo) => prefixo + nova.slice(1));
  fs.writeFileSync(ARQ_INDEX_HTML, html, 'utf8');
  console.log(`  ✅ dashboard/index.html: ${recurso}?v=${atual.maior}${atual.menor === null ? '' : '.' + atual.menor} -> ?v=${nova.slice(1)}`);
}

// ------------------------------------------------------------------- modos

function modoVerificar() {
  const js = fs.readFileSync(ARQ_DASHBOARD_JS, 'utf8');
  const html = fs.readFileSync(ARQ_INDEX_HTML, 'utf8');
  const marcador = lerMarcador(js);
  const bs = listarCacheBusters(html);
  const problemas = [];

  console.log('📋 Estado do versionamento do Painel Gerencial\n');
  console.log(`  Marcador (VERSAO_PAINEL): ${marcador}`);

  for (const id of IDS_BADGE) {
    const re = new RegExp('id="' + id + '"[^>]*>(v\\d+(?:\\.\\d+)?)<');
    const m = html.match(re);
    if (!m) continue;
    const ok = m[1] === marcador;
    if (!ok) problemas.push(`badge ${id} (${m[1]}) divergente do marcador (${marcador})`);
    console.log(`  Badge ${id}: ${m[1]} ${ok ? '✔' : '✘ divergente do marcador'}`);
  }

  const nucleo = bs.get('dashboard.js');
  console.log(`  Cache-buster do núcleo (dashboard.js): ${nucleo || 'não encontrado'}`);
  if (nucleo && nucleo !== marcador) {
    console.log('  ℹ️  O marcador e o cache-buster do núcleo estão em linhas diferentes.');
    console.log('     Use --sincronizar para alinhar, ou --definir para fixar o marcador.');
  }

  console.log('\n  Cache-busters por recurso:');
  [...bs.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([recurso, tag]) => {
    console.log(`    ${tag.padEnd(10)} ${recurso}`);
  });

  // Recurso alterado sem incremento do cache-buster: o navegador serve a versão antiga.
  const cachePreso = recursosComCachePreso();
  if (cachePreso === null) {
    console.log('\n  ℹ️  Não foi possível comparar com o Git (fora do repositório?).');
  } else if (cachePreso.length) {
    console.log('\n  ✘ Recursos alterados sem incremento do cache-buster:');
    cachePreso.forEach(p => console.log(`      ${p.arquivo} (ainda em ${p.tag})`));
    problemas.push('recurso alterado com cache-buster não incrementado');
  } else {
    console.log('\n  ✔ Nenhum recurso alterado ficou com cache-buster antigo.');
  }

  // Painel alterado sem incremento do marcador: o letreiro não muda na tela.
  const marcadorHead = marcadorNoHead();
  if (marcadorHead !== null && marcadorHead === marcador) {
    const alterados = arquivosDoPainelAlterados();
    if (alterados && alterados.length) {
      console.log(`\n  ✘ Arquivos do painel alterados (${alterados.length}) sem incremento da versão:`);
      alterados.forEach(a => console.log(`      ${a}`));
      problemas.push('painel alterado sem incremento da versão do painel');
    }
  }

  if (problemas.length) {
    console.error('\n❌ Verificação de versionamento falhou:');
    problemas.forEach(p => console.error(`   - ${p}`));
    console.error('\n   Correções:');
    console.error('   - node scripts/bump-version.js                 (incrementa a versão do painel)');
    console.error('   - node scripts/bump-version.js --recurso <arquivo>  (incrementa o cache-buster do recurso)');
    process.exit(1);
  }
  console.log('\n✅ Versionamento consistente.');
}

/** Marcador de versão como está no HEAD (null se não houver histórico Git). */
function marcadorNoHead() {
  const head = git(['show', 'HEAD:dashboard/dashboard.js']);
  if (head === null) return null;
  const m = head.match(/var\s+VERSAO_PAINEL\s*=\s*'v(\d+(?:\.\d+)?)';/);
  return m ? `v${m[1]}` : null;
}

/** Arquivos de runtime do painel alterados no working tree (ignora testes e docs). */
function arquivosDoPainelAlterados() {
  const saida = git(['diff', '--name-only', 'HEAD', '--', 'dashboard']);
  if (saida === null) return null;
  return saida.split(/\r?\n/).filter(Boolean).filter(a =>
    !a.startsWith('dashboard/tests/') &&
    !/\.(md|json|css\.map)$/i.test(a) &&
    !a.endsWith('/MAPA_MODULOS.md')
  );
}

function modoSincronizar() {
  const html = fs.readFileSync(ARQ_INDEX_HTML, 'utf8');
  const bs = listarCacheBusters(html);
  const nucleo = bs.get('dashboard.js');
  if (!nucleo) {
    console.error('❌ Não encontrei a tag dashboard.js?v=... em dashboard/index.html');
    process.exit(1);
  }
  console.log(`🔄 Sincronizando marcador do painel com o cache-buster do núcleo: ${nucleo}`);
  gravarMarcador(nucleo);
}

function principal(argv) {
  const arg = argv[0];
  const js = fs.readFileSync(ARQ_DASHBOARD_JS, 'utf8');
  const marcadorAtual = lerMarcador(js);

  if (!marcadorAtual) {
    console.error("❌ Não foi possível encontrar \"var VERSAO_PAINEL = 'v...';\" em dashboard/dashboard.js");
    process.exit(1);
  }

  if (arg === '--verificar' || arg === '-v') return modoVerificar();
  if (arg === '--sincronizar') return modoSincronizar();

  if (arg === '--recurso') {
    const recurso = argv[1];
    if (!recurso) {
      console.error('❌ Informe o recurso: node scripts/bump-version.js --recurso modules/nome_do_modulo.js');
      process.exit(1);
    }
    console.log(`🔄 Incrementando o cache-buster de ${recurso}\n`);
    return gravarCacheBusterRecurso(recurso);
  }

  if (arg === '--definir') {
    const alvo = argv[1];
    const v = parseVersao(alvo || '');
    if (!v) {
      console.error(`❌ Versão inválida: "${alvo}". Use v<MAIOR>.<MENOR> (ex.: v303.24).`);
      process.exit(1);
    }
    const nova = formatarVersao(v);
    console.log(`🔄 Definindo a versão do Painel Gerencial: ${marcadorAtual} ➔ ${nova}\n`);
    return gravarMarcador(nova);
  }

  if (arg) {
    console.error(`❌ Opção desconhecida: ${arg}`);
    console.error('   Use: (sem argumento) | --definir <versao> | --recurso <recurso> | --sincronizar | --verificar');
    process.exit(1);
  }

  const nova = formatarVersao(incrementar(parseVersao(marcadorAtual)));
  console.log(`🔄 Atualizando a versão do Painel Gerencial: ${marcadorAtual} ➔ ${nova}\n`);
  gravarMarcador(nova);
}

principal(process.argv.slice(2));
