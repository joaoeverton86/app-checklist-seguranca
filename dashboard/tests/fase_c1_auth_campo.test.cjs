'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const appCampo = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');
const authCampo = fs.readFileSync(path.join(raiz, 'auth-campo.js'), 'utf8');
const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
const painel = fs.readFileSync(path.join(raiz, 'dashboard', 'dashboard.js'), 'utf8');

function armazenamento(inicial = {}) {
    const mapa = new Map(Object.entries(inicial));
    return {
        getItem(chave) { return mapa.has(chave) ? mapa.get(chave) : null; },
        setItem(chave, valor) { mapa.set(chave, String(valor)); },
        removeItem(chave) { mapa.delete(chave); },
        _mapa: mapa
    };
}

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

test('tela pública do campo prioriza e-mail e senha e remove autocadastro', () => {
    assert.match(html, /id="loginEmail"/);
    assert.match(html, /id="loginSenhaAuth"/);
    assert.match(html, /Definir ou recuperar senha/);
    assert.doesNotMatch(html, /Acesso temporário com matrícula/);
    assert.doesNotMatch(html, /Não tem conta\? Cadastre-se/);
    assert.doesNotMatch(html, /onclick="showPage\('pageSignUp'\)"/);
    assert.match(html, /supabase\.min\.js/);
    assert.match(html, /auth-campo\.js\?v=303\.63/);
    assert.match(html, /cancelarDefinicaoSenhaAuthCampo/);
    assert.match(html, /Voltar para o Login/);
    assert.match(appCampo, /APP_VERSION = 'v303.63'/);
    assert.match(appCampo, /pageId === 'pageSignUp'/);
    assert.match(authCampo, /signInWithPassword/);
    assert.match(authCampo, /resetPasswordForEmail/);
    assert.match(authCampo, /PASSWORD_RECOVERY/);
    assert.match(authCampo, /storageKey: CHAVE_AUTH_CAMPO/);
    assert.match(authCampo, /sb-campo-auth-token/);
    assert.doesNotMatch(authCampo, /localStorage\.setItem\([^)]*senha/);
    assert.doesNotMatch(appCampo, /localStorage\.setItem\([^)]*senha/);
});

test('service worker guarda supabase-js local e sobe o cache do campo', () => {
    assert.match(sw, /cache-v239/);
    assert.match(sw, /\.\/supabase\.min\.js/);
    assert.match(sw, /\.\/auth-campo\.js/);
    assert.equal(fs.existsSync(path.join(raiz, 'supabase.min.js')), true);
    const vendor = fs.readFileSync(path.join(raiz, 'supabase.min.js'), 'utf8');
    assert.match(vendor, /createClient/);
});

test('requisições de dados e fotos usam o JWT quando a sessão Auth está ativa', () => {
    assert.match(appCampo, /await window\.authTokenCampo\(\)/);
    assert.match(appCampo, /cabecalhosSupabaseCampo/);
    assert.match(appCampo, /nc-fotos/);
    assert.match(authCampo, /sessao\.access_token/);
});

test('logout do painel encerra só a sessão local', () => {
    assert.match(painel, /async function realizarLogoutDashboard\(/);
    assert.match(painel, /sbAuth\.auth\.signOut\(\{ scope: 'local' \}\)/);
    const trecho = extrairFuncao(painel, 'realizarLogoutDashboard');
    assert.match(trecho, /signOut\(\{ scope: 'local' \}\)/);
    assert.doesNotMatch(trecho, /signOut\(\)/);
    assert.doesNotMatch(painel, /sbAuth\.auth\.signOut\(\)/);
    assert.match(painel, /desfazerSeLogout[\s\S]*signOut\(\{ scope: 'local' \}\)/);
});

test('sincronização espera sessão e não dispara anônima antes do login', () => {
    assert.match(appCampo, /A sincronização inicial espera a sessão/);
    assert.match(appCampo, /garantirSessaoParaSincronizarCampo/);
    const trecho = extrairFuncao(appCampo, 'sincronizarFilaPendente');
    assert.match(trecho, /garantirSessaoParaSincronizarCampo/);
    assert.match(trecho, /preserva a fila no IndexedDB/);
});

test('falha ao renovar Auth pausa o envio e preserva a fila offline', async () => {
    const storage = armazenamento({
        active_session: JSON.stringify({
            matricula: '76',
            nome: 'Tecnico Campo',
            role: 'Tecnico',
            auth_user_id: 'uid-campo-1',
            loginTime: Date.now()
        })
    });
    const fila = [{ id: 'chk-1', tipo: 'checklist', data: { id: 'chk-1' } }];
    let apagouFila = false;
    const ctx = vm.createContext({
        localStorage: storage,
        navigator: { onLine: true },
        CHAVE_SESSAO_CAMPO: 'active_session',
        recuperacaoSenhaAuthCampoAtiva: false,
        recuperacaoSenhaAuthCampoPendente: false,
        syncCampoPausadaPorAuth: false,
        obterClienteAuthCampo() {
            return {
                auth: {
                    getSession: async () => ({ data: { session: null } }),
                    refreshSession: async () => ({ data: { session: null }, error: { message: 'refresh failed' } })
                }
            };
        },
        sessaoVisualCampoAtual() {
            return JSON.parse(storage.getItem('active_session'));
        },
        obterSessaoAuthCampo: async () => null,
        marcarPausaSyncPorAuthCampo(pausar) { ctx.syncCampoPausadaPorAuth = !!pausar; },
        atualizarAvisoSessaoAuthCampo() {},
        getAllFromIndexedDB: async () => fila.slice(),
        deleteFromIndexedDB: async () => { apagouFila = true; },
        saveToIndexedDB: async () => {},
        updatePendingBadge() {},
        isSupabaseConfigured: () => true,
        window: {},
        console
    });
    ctx.window.garantirSessaoParaSincronizarCampo = (...args) => ctx.garantirSessaoParaSincronizarCampo(...args);
    vm.runInContext([
        extrairFuncao(authCampo, 'garantirSessaoParaSincronizarCampo'),
        extrairFuncao(appCampo, 'sincronizarFilaPendente')
    ].join('\n'), ctx);
    ctx.window.garantirSessaoParaSincronizarCampo = (...args) => ctx.garantirSessaoParaSincronizarCampo(...args);

    const gate = await ctx.garantirSessaoParaSincronizarCampo();
    assert.equal(gate.ok, false);
    assert.equal(gate.motivo, 'auth_expirada');
    assert.equal(gate.pedirRelogin, true);
    assert.equal(ctx.syncCampoPausadaPorAuth, true);

    await ctx.sincronizarFilaPendente();
    assert.equal(apagouFila, false);
    assert.equal(fila.length, 1);
    assert.equal(fila[0].id, 'chk-1');
});

test('sem login a sincronização não começa e a fila permanece', async () => {
    const storage = armazenamento();
    const ctx = vm.createContext({
        localStorage: storage,
        navigator: { onLine: true },
        recuperacaoSenhaAuthCampoAtiva: false,
        recuperacaoSenhaAuthCampoPendente: false,
        sessaoVisualCampoAtual() { return null; },
        obterClienteAuthCampo() { return null; },
        obterSessaoAuthCampo: async () => null,
        marcarPausaSyncPorAuthCampo() {},
        console
    });
    vm.runInContext(extrairFuncao(authCampo, 'garantirSessaoParaSincronizarCampo'), ctx);
    const gate = await ctx.garantirSessaoParaSincronizarCampo();
    assert.equal(gate.ok, false);
    assert.equal(gate.motivo, 'sem_login');
});

test('recuperação Auth do campo envia resetPasswordForEmail com retorno ao app', async () => {
    const chamadas = [];
    const status = { style: {}, textContent: '' };
    const ctx = vm.createContext({
        document: {
            getElementById(id) {
                if (id === 'recoverEmailAuth') return { value: 'tecnico@example.test' };
                if (id === 'recoverError') return status;
                return null;
            }
        },
        obterClienteAuthCampo() {
            return {
                auth: {
                    resetPasswordForEmail: async (email, opcoes) => {
                        chamadas.push({ email, opcoes });
                        return { data: {}, error: null };
                    }
                }
            };
        },
        urlRetornoRecuperacaoSenhaAuthCampo: () => 'https://app-checklist-seguranca.vercel.app/'
    });
    vm.runInContext(extrairFuncao(authCampo, 'solicitarRecuperacaoSenhaAuthCampo'), ctx);
    await ctx.solicitarRecuperacaoSenhaAuthCampo();
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].email, 'tecnico@example.test');
    assert.equal(chamadas[0].opcoes.redirectTo, 'https://app-checklist-seguranca.vercel.app/');
    assert.match(status.textContent, /link para definir ou redefinir a senha/);
});

test('definir senha limpa a sessão visual anterior e o erro de login volta ao vermelho', async () => {
    const storage = armazenamento({
        active_session: JSON.stringify({ matricula: '76', nome: 'Tecnico', role: 'Tecnico', auth_user_id: 'uid-1' })
    });
    const loginError = { style: { display: 'none', color: '#2ecc71' }, textContent: '' };
    const status = { style: {}, textContent: '' };
    const ctx = vm.createContext({
        localStorage: storage,
        CHAVE_SESSAO_CAMPO: 'active_session',
        recuperacaoSenhaAuthCampoAtiva: true,
        recuperacaoSenhaAuthCampoPendente: true,
        window: { recuperacaoSenhaAuthCampoAtiva: true, recuperacaoSenhaAuthCampoPendente: true, location: { pathname: '/', search: '' } },
        history: { replaceState() {} },
        document: {
            getElementById(id) {
                if (id === 'definirSenhaAuthCampoNova') return { value: 'abcdef' };
                if (id === 'definirSenhaAuthCampoConfirma') return { value: 'abcdef' };
                if (id === 'definirSenhaAuthCampoStatus') return status;
                if (id === 'loginEmail') return { value: '' };
                if (id === 'loginError') return loginError;
                return null;
            }
        },
        obterClienteAuthCampo() {
            return {
                auth: {
                    updateUser: async () => ({ data: { user: { email: 'tecnico@example.test' } }, error: null }),
                    getUser: async () => ({ data: { user: { email: 'tecnico@example.test' } } }),
                    signOut: async () => ({ error: null })
                }
            };
        },
        showPage() {},
        updateNavigationForRole() {},
        updateWelcomeBanner() {},
        atualizarAvisoSessaoAuthCampo() {}
    });
    vm.runInContext([
        extrairFuncao(authCampo, 'limparUrlRecuperacaoSenhaAuthCampo'),
        extrairFuncao(authCampo, 'salvarNovaSenhaAuthCampo')
    ].join('\n'), ctx);
    await ctx.salvarNovaSenhaAuthCampo();
    assert.equal(storage.getItem('active_session'), null);

    const errorDiv = { style: { display: 'none', color: '#2ecc71' }, textContent: '' };
    const ctxLogin = vm.createContext({
        document: {
            getElementById(id) {
                if (id === 'loginEmail') return { value: 'tecnico@example.test' };
                if (id === 'loginSenhaAuth') return { value: 'errada' };
                if (id === 'loginError') return errorDiv;
                return null;
            }
        },
        obterClienteAuthCampo() {
            return {
                auth: {
                    signInWithPassword: async () => ({ data: { user: null, session: null }, error: { message: 'invalid' } })
                }
            };
        },
        navigator: { onLine: true },
        mostrarErroLoginCampo: null
    });
    vm.runInContext([
        extrairFuncao(authCampo, 'mostrarErroLoginCampo'),
        extrairFuncao(authCampo, 'realizarLoginAuthCampo')
    ].join('\n'), ctxLogin);
    await ctxLogin.realizarLoginAuthCampo();
    assert.equal(errorDiv.style.color, '#ff7675');
    assert.match(errorDiv.textContent, /incorretos/);
});

test('link de recuperação inválido oferece volta ao login', async () => {
    assert.match(authCampo, /cancelarDefinicaoSenhaAuthCampo/);
    assert.match(authCampo, /Este link de senha é inválido ou já foi usado/);
    const status = { style: {}, textContent: '' };
    let pagina = '';
    const ctx = vm.createContext({
        document: { getElementById(id) { return id === 'definirSenhaAuthCampoStatus' ? status : null; } },
        sessaoAuthCampoConfirmada: async () => false,
        sessaoVisualCampoAtual() { return null; },
        obterClienteAuthCampo() { return { auth: { signOut: async () => ({ error: null }) } }; },
        showPage(id) { pagina = id; },
        history: { replaceState() {} },
        window: { location: { pathname: '/', search: '' }, recuperacaoSenhaAuthCampoAtiva: true, recuperacaoSenhaAuthCampoPendente: true },
        recuperacaoSenhaAuthCampoAtiva: true,
        recuperacaoSenhaAuthCampoPendente: true,
        setTimeout
    });
    vm.runInContext([
        extrairFuncao(authCampo, 'limparUrlRecuperacaoSenhaAuthCampo'),
        extrairFuncao(authCampo, 'confirmarOuInvalidarLinkRecuperacaoCampo'),
        extrairFuncao(authCampo, 'cancelarDefinicaoSenhaAuthCampo')
    ].join('\n'), ctx);
    const ok = await ctx.confirmarOuInvalidarLinkRecuperacaoCampo();
    assert.equal(ok, false);
    assert.match(status.textContent, /inválido ou já foi usado/);
    await ctx.cancelarDefinicaoSenhaAuthCampo();
    assert.equal(pagina, 'pageLogin');
    assert.equal(ctx.recuperacaoSenhaAuthCampoAtiva, false);
});
