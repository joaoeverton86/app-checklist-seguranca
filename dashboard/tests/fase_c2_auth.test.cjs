'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '..', '..');
const htmlCampo = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const htmlPainel = fs.readFileSync(path.join(raiz, 'dashboard', 'index.html'), 'utf8');
const appCampo = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');
const authCampo = fs.readFileSync(path.join(raiz, 'auth-campo.js'), 'utf8');
const painel = fs.readFileSync(path.join(raiz, 'dashboard', 'dashboard.js'), 'utf8');
const epi = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'epi_estoque.js'), 'utf8');
const efetivo = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'efetivo_ferias.js'), 'utf8');
const ghe = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'ghe_os.js'), 'utf8');

function extrairFuncao(fonte, nome) {
    const inicio = fonte.indexOf('function ' + nome + '(');
    const inicioAsync = fonte.indexOf('async function ' + nome + '(');
    const start = inicioAsync >= 0 && (inicio < 0 || inicioAsync < inicio) ? inicioAsync : inicio;
    assert.ok(start >= 0, 'Função ausente: ' + nome);
    let i = fonte.indexOf('{', start);
    let nivel = 0;
    for (; i < fonte.length; i++) {
        if (fonte[i] === '{') nivel++;
        else if (fonte[i] === '}') {
            nivel--;
            if (nivel === 0) return fonte.slice(start, i + 1);
        }
    }
    throw new Error('Não foi possível extrair ' + nome);
}

test('login do campo e do painel ficam só em e-mail e senha Auth', () => {
    assert.match(htmlCampo, /id="loginEmail"/);
    assert.match(htmlCampo, /Definir ou recuperar senha/);
    assert.doesNotMatch(htmlCampo, /loginCampoBlocoLegado/);
    assert.doesNotMatch(htmlCampo, /Acesso temporário com matrícula/);
    assert.doesNotMatch(htmlCampo, /avisoConvivenciaAuthCampo/);
    assert.match(htmlPainel, /Acessar com e-mail/);
    assert.match(htmlPainel, /Definir ou recuperar senha/);
    assert.doesNotMatch(htmlPainel, /id="dbLoginMatricula"/);
    assert.doesNotMatch(htmlPainel, /avisoConvivenciaAuthPainel/);
    assert.doesNotMatch(appCampo, /rpc\/verificar_login/);
    assert.doesNotMatch(painel, /rpc\/verificar_login/);
    assert.doesNotMatch(epi, /rpc\/verificar_login/);
    assert.match(painel, /signOut\(\{ scope: 'local' \}\)/);
    assert.match(authCampo, /signInWithPassword/);
});

test('gravação de epi_estoque usa o JWT autenticado', () => {
    assert.match(epi, /async function supabaseUpsertEstoque/);
    assert.match(epi, /async function supabaseInserirEstoqueSeAusente/);
    assert.match(extrairFuncao(epi, 'supabaseUpsertEstoque'), /authTokenDashboard\(\)/);
    assert.match(extrairFuncao(epi, 'supabaseInserirEstoqueSeAusente'), /authTokenDashboard\(\)/);
    assert.match(extrairFuncao(painel, 'supabaseUpsertEstoque'), /authTokenDashboard\(\)/);
    assert.doesNotMatch(extrairFuncao(epi, 'supabaseUpsertEstoque'), /Bearer \$\{SUPABASE_KEY\}/);
    assert.doesNotMatch(extrairFuncao(painel, 'supabaseUpsertEstoque'), /Bearer \$\{SUPABASE_KEY\}/);
});

test('troca de nível de acesso usa a sessão Auth, sem chave anônima', () => {
    const trechoPainel = extrairFuncao(painel, 'salvarEdicaoColaborador');
    const trechoEpi = extrairFuncao(epi, 'salvarEdicaoColaborador');
    assert.match(trechoPainel, /authTokenDashboard\(\)/);
    assert.match(trechoEpi, /authTokenDashboard\(\)/);
    assert.doesNotMatch(trechoPainel, /rpc\/verificar_login/);
    assert.doesNotMatch(trechoEpi, /rpc\/verificar_login/);
    assert.doesNotMatch(trechoPainel, /Bearer \$\{SUPABASE_KEY\}/);
    assert.doesNotMatch(trechoEpi, /Bearer \$\{SUPABASE_KEY\}/);
});

test('sync de colaboradores_checklist só segue para admin e ignora 403/42501', async () => {
    assert.match(efetivo, /usuarioEhAdminChecklistPainel/);
    assert.match(efetivo, /erroPermissaoChecklist/);
    assert.match(ghe, /gravarColaboradorChecklistSeAdmin/);
    assert.match(painel, /function usuarioEhAdminChecklistPainel/);

    const ctxAdmin = vm.createContext({
        sessaoDashboardAtual: () => ({ role: 'Admin', matricula: '76', email: 'admin@example.test' })
    });
    vm.runInContext([
        extrairFuncao(painel, 'usuarioEhAdminChecklistPainel'),
        extrairFuncao(painel, 'erroPermissaoChecklist')
    ].join('\n'), ctxAdmin);
    assert.equal(ctxAdmin.usuarioEhAdminChecklistPainel(), true);
    assert.equal(ctxAdmin.erroPermissaoChecklist(403, 'permission denied'), true);
    assert.equal(ctxAdmin.erroPermissaoChecklist(500, 'falha interna'), false);

    const ctxNaoAdmin = vm.createContext({
        sessaoDashboardAtual: () => ({ role: 'Saúde (Enfermagem)', matricula: '98', perfil_id: 'modulo_saude' })
    });
    vm.runInContext(extrairFuncao(painel, 'usuarioEhAdminChecklistPainel'), ctxNaoAdmin);
    assert.equal(ctxNaoAdmin.usuarioEhAdminChecklistPainel(), false);

    let chamouFetch = false;
    const ctxSkip = vm.createContext({
        usuarioEhAdminChecklistPainel: () => false,
        erroPermissaoChecklist: () => false,
        fetch: async () => { chamouFetch = true; return { ok: true }; }
    });
    vm.runInContext(extrairFuncao(painel, 'gravarColaboradorChecklistSeAdmin'), ctxSkip);
    const pulado = await ctxSkip.gravarColaboradorChecklistSeAdmin('https://exemplo.invalid', {});
    assert.equal(pulado.pulado, true);
    assert.equal(chamouFetch, false);
});

test('painel e campo não enviam a chave anônima nas gravações autenticadas restantes', () => {
    assert.doesNotMatch(painel, /Authorization: `Bearer \$\{SUPABASE_KEY\}`/);
    assert.doesNotMatch(epi, /Authorization: `Bearer \$\{SUPABASE_KEY\}`/);
    assert.doesNotMatch(appCampo, /Authorization': `Bearer \$\{getSupabaseKey\(\)\}`/);
    assert.match(htmlPainel, /dashboard\.js\?v=303\.61/);
    assert.match(htmlPainel, /modules\/epi_estoque\.js\?v=303\.14/);
    assert.match(htmlPainel, /modules\/efetivo_ferias\.js\?v=303\.3/);
    assert.match(htmlPainel, /modules\/ghe_os\.js\?v=303\.8/);
});
