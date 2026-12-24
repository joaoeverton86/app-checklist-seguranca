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
    assert.equal(ctxAdmin.erroPermissaoChecklist(401, 'JWT expired'), false);
    assert.equal(ctxAdmin.erroPermissaoChecklist(500, 'falha interna'), false);

    const ctxNaoAdmin = vm.createContext({
        sessaoDashboardAtual: () => ({ role: 'Saúde (Enfermagem)', matricula: '98', perfil_id: 'modulo_saude' })
    });
    vm.runInContext(extrairFuncao(painel, 'usuarioEhAdminChecklistPainel'), ctxNaoAdmin);
    assert.equal(ctxNaoAdmin.usuarioEhAdminChecklistPainel(), false);

    const ctxPerfilAdmin = vm.createContext({
        sessaoDashboardAtual: () => ({ role: 'Admin CNH', tipo: 'painel_externo', perfil_id: 'admin_condutores_cnh' })
    });
    vm.runInContext(extrairFuncao(painel, 'usuarioEhAdminChecklistPainel'), ctxPerfilAdmin);
    assert.equal(ctxPerfilAdmin.usuarioEhAdminChecklistPainel(), false);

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
    assert.match(htmlPainel, /dashboard\.js\?v=303\.65/);
    assert.match(htmlPainel, /modules\/epi_estoque\.js\?v=303\.17/);
    assert.match(htmlPainel, /modules\/efetivo_ferias\.js\?v=303\.4/);
    assert.match(htmlPainel, /modules\/ghe_os\.js\?v=303\.8/);
    assert.match(painel, /escolherColaboradorLoginPainel/);
    assert.match(painel, /auth_user_id=eq\.\$\{authData\.user\.id\}/);
    assert.doesNotMatch(extrairFuncao(painel, 'realizarLoginPainelExterno'), /email\.ilike/);
    assert.doesNotMatch(extrairFuncao(painel, 'realizarLoginPainelExterno'), /colabRows\[0\]/);
});

function criarContextoLoginPainel(consultas) {
    const elements = {
        dbLoginExternoEmail: { value: 'pessoa@example.test' },
        dbLoginExternoSenha: { value: 'senha-ficticia' },
        dbLoginExternoError: { style: {}, textContent: '' },
        dbLoginExternoBtn: { disabled: false, textContent: '' },
        dbLoginLembrar: { checked: false }
    };
    const estado = { saved: null, initialized: false, consultas: [] };
    const ctx = vm.createContext({
        document: { getElementById: (id) => elements[id] || null },
        sbAuth: {
            auth: {
                signInWithPassword: async () => ({ data: { user: { id: 'uid-auth-teste', email: 'pessoa@example.test' } }, error: null }),
                signOut: async () => {}
            }
        },
        supabaseFetch: async (tabela, query) => {
            estado.consultas.push({ tabela, query });
            if (typeof consultas[tabela] === 'function') return consultas[tabela](query);
            return consultas[tabela] || [];
        },
        gravarSessaoDashboard: (session) => { estado.saved = session; },
        localStorage: { setItem() {}, removeItem() {} },
        init: () => { estado.initialized = true; },
        recusarLoginPainelAuth: async () => {},
        console
    });
    vm.runInContext([
        extrairFuncao(painel, 'escolherColaboradorLoginPainel'),
        extrairFuncao(painel, 'colaboradorInternoEhAdminPainel'),
        extrairFuncao(painel, 'montarSessaoColaboradorPainel'),
        extrairFuncao(painel, 'montarSessaoPainelExterno'),
        extrairFuncao(painel, 'realizarLoginPainelExterno')
    ].join('\n'), ctx);
    return { ctx, estado, elements };
}

test('Admin em colaboradores_checklist com linha em painel_usuarios entra como Admin completo', async () => {
    const { ctx, estado } = criarContextoLoginPainel({
        colaboradores_checklist: [{
            id: '76',
            matricula: '76',
            nome: 'Admin Interno',
            funcao: 'Engenheiro',
            ativo: true,
            nivel_acesso: 'Admin',
            email: 'pessoa@example.test',
            auth_user_id: 'uid-auth-teste'
        }],
        painel_usuarios: [{
            auth_user_id: 'uid-auth-teste',
            nome: 'Admin Interno',
            ativo: true,
            perfil_id: 'admin_condutores_cnh',
            painel_perfis: { ativo: true, nome: 'Admin CNH', ver_todos: false, modulos: ['gestao_de_condutores'], modulos_edicao: [] }
        }]
    });
    await ctx.realizarLoginPainelExterno();
    assert.equal(estado.initialized, true);
    assert.equal(estado.saved.role, 'Admin');
    assert.notEqual(estado.saved.tipo, 'painel_externo');
    assert.equal(estado.saved.ver_todos, true);
    assert.equal(estado.consultas.some((c) => c.tabela === 'painel_usuarios'), false);
    assert.match(estado.consultas[0].query, /auth_user_id=eq\.uid-auth-teste/);
});

test('técnico interno com perfil restrito no painel usa o convite, e técnico sem convite entra como Tecnico', async () => {
    const tecnicoComPerfil = criarContextoLoginPainel({
        colaboradores_checklist: [{
            id: '98', matricula: '98', nome: 'Tecnica Saude', funcao: 'Enfermeira',
            ativo: true, nivel_acesso: 'Tecnico', email: 'pessoa@example.test', auth_user_id: 'uid-auth-teste'
        }],
        painel_usuarios: [{
            auth_user_id: 'uid-auth-teste', nome: 'Tecnica Saude', matricula: '98', ativo: true,
            perfil_id: 'modulo_saude',
            painel_perfis: { ativo: true, nome: 'Saúde', ver_todos: false, modulos: ['saude'], modulos_edicao: ['saude'] }
        }]
    });
    await tecnicoComPerfil.ctx.realizarLoginPainelExterno();
    assert.equal(tecnicoComPerfil.estado.saved.tipo, 'painel_externo');
    assert.equal(tecnicoComPerfil.estado.saved.perfil_id, 'modulo_saude');

    const tecnicoSemPerfil = criarContextoLoginPainel({
        colaboradores_checklist: [{
            id: '12', matricula: '12', nome: 'Tecnico Campo', funcao: 'Técnico',
            ativo: true, nivel_acesso: 'Tecnico', email: 'pessoa@example.test', auth_user_id: 'uid-auth-teste'
        }],
        painel_usuarios: []
    });
    await tecnicoSemPerfil.ctx.realizarLoginPainelExterno();
    assert.equal(tecnicoSemPerfil.estado.saved.role, 'Tecnico');
    assert.notEqual(tecnicoSemPerfil.estado.saved.tipo, 'painel_externo');
});

test('falha ao ler painel_usuarios não amplia o acesso do login', async () => {
    const { ctx, estado, elements } = criarContextoLoginPainel({
        colaboradores_checklist: [{
            id: '12', matricula: '12', nome: 'Tecnico Campo', funcao: 'Técnico',
            ativo: true, nivel_acesso: 'Tecnico', email: 'pessoa@example.test', auth_user_id: 'uid-auth-teste'
        }],
        painel_usuarios: () => { throw new Error('falha de leitura'); }
    });
    await ctx.realizarLoginPainelExterno();
    assert.equal(estado.saved, null);
    assert.equal(estado.initialized, false);
    assert.match(elements.dbLoginExternoError.textContent, /Não foi possível confirmar o perfil/);
});

test('sessão restaurada confere o usuário Auth e a troca de nível exige linha atualizada', () => {
    assert.match(extrairFuncao(painel, 'sessaoAuthPainelConfirmada'), /auth_user_id/);
    assert.match(extrairFuncao(painel, 'init'), /await sbAuth\.auth\.signOut\(\{ scope: 'local' \}\)/);
    assert.match(extrairFuncao(painel, 'erroPermissaoChecklist'), /status === 403/);
    assert.doesNotMatch(extrairFuncao(painel, 'erroPermissaoChecklist'), /status === 401/);
    assert.match(extrairFuncao(appCampo, 'buscarColaboradorOnline'), /auth_user_id=eq/);
    assert.match(extrairFuncao(appCampo, 'alterarNivelAcessoOnlineSupabase'), /return=representation/);
    assert.match(extrairFuncao(appCampo, 'alterarNivelAcessoOnlineSupabase'), /linhas\.length === 0/);
    assert.doesNotMatch(extrairFuncao(appCampo, 'alterarNivelAcessoOnlineSupabase'), /toUpperCase/);
    assert.match(efetivo, /if \(podeSync && typeof allColaboradoresInternos/);
    assert.match(appCampo, /row\.auth_user_id && String\(row\.auth_user_id\) !== String\(authUserId\)/);
    assert.match(authCampo, /c\.auth_user_id && String\(c\.auth_user_id\) !== String\(authUserId\)/);
    assert.match(authCampo, /estadoConsulta\.concluida \|\| estadoConsulta\.recusado/);
    assert.match(appCampo, /marcar\('recusado'\)/);
    assert.match(painel, /reset && reset\.error/);
    assert.match(epi, /reset && reset\.error/);
    assert.match(extrairFuncao(painel, 'usuarioEhAdminChecklistPainel'), /session\.role \|\| ''\) === 'Admin'/);
});
