'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '..', '..');
const fonte = fs.readFileSync(path.join(raiz, 'dashboard', 'dashboard.js'), 'utf8');
const html = fs.readFileSync(path.join(raiz, 'dashboard', 'index.html'), 'utf8');
const appCampo = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');

function armazenamento(inicial = {}) {
    const mapa = new Map(Object.entries(inicial));
    return {
        getItem(chave) { return mapa.has(chave) ? mapa.get(chave) : null; },
        setItem(chave, valor) { mapa.set(chave, String(valor)); },
        removeItem(chave) { mapa.delete(chave); },
        _mapa: mapa
    };
}

function extrairFuncao(nome) {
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

test('atalho TESTE e preenchimento de senha de teste saíram do login do painel', () => {
    assert.doesNotMatch(html, /entrarComContaTeste/);
    assert.doesNotMatch(html, /preencherContaTesteNosCampos/);
    assert.doesNotMatch(html, /Preencher Teste/);
    assert.doesNotMatch(html, /Entrar com Conta Teste/);
    assert.doesNotMatch(fonte, /function entrarComContaTeste\(/);
    assert.doesNotMatch(fonte, /function preencherContaTesteNosCampos\(/);
    assert.doesNotMatch(fonte, /loginVal\.toUpperCase\(\) === 'TESTE'/);
});

test('lembrar login grava só e-mail e limpa senha legada no localStorage', () => {
    const storage = armazenamento({
        db_saved_login_cred: JSON.stringify({ email: 'admin@example.test', senha: 'nao-deve-permanecer' })
    });
    const senhaInput = { value: 'senha-digitada' };
    const emailInput = { value: '' };
    const ctx = vm.createContext({
        localStorage: storage,
        document: {
            getElementById(id) {
                if (id === 'dbLoginExternoEmail') return emailInput;
                if (id === 'dbLoginExternoSenha') return senhaInput;
                if (id === 'dbLoginLembrar') return { checked: true };
                return null;
            }
        },
        console
    });
    vm.runInContext([
        extrairFuncao('limparSenhaSalvaLoginDashboard'),
        extrairFuncao('carregarCredenciaisSalvasLoginDashboard')
    ].join('\n'), ctx);
    ctx.carregarCredenciaisSalvasLoginDashboard();
    const salvo = JSON.parse(storage.getItem('db_saved_login_cred'));
    assert.equal(salvo.email, 'admin@example.test');
    assert.equal(Object.prototype.hasOwnProperty.call(salvo, 'senha'), false);
    assert.equal(senhaInput.value, '');
    assert.equal(emailInput.value, 'admin@example.test');
    assert.match(fonte, /JSON\.stringify\(\{ email: emailAuth \}\)/);
    assert.doesNotMatch(fonte, /JSON\.stringify\(\{ matricula: loginVal, senha: senha \}\)/);
});

test('sessão do painel fica em dashboard_session e ignora active_session do campo', () => {
    const storage = armazenamento({
        active_session: JSON.stringify({ matricula: '76', nome: 'Campo', role: 'Admin', loginTime: Date.now() })
    });
    const ctx = vm.createContext({ localStorage: storage, CHAVE_SESSAO_PAINEL: 'dashboard_session' });
    vm.runInContext(extrairFuncao('sessaoDashboardAtual'), ctx);
    assert.equal(ctx.sessaoDashboardAtual(), null);

    storage.setItem('dashboard_session', JSON.stringify({ matricula: '76', nome: 'Painel', role: 'Admin' }));
    const sessao = ctx.sessaoDashboardAtual();
    assert.equal(sessao.nome, 'Painel');
    assert.equal(JSON.parse(storage.getItem('active_session')).nome, 'Campo');
    assert.match(fonte, /localStorage\.getItem\(CHAVE_SESSAO_PAINEL\)/);
    assert.doesNotMatch(fonte, /localStorage\.getItem\('active_session'\)/);
    assert.doesNotMatch(fonte, /localStorage\.setItem\('active_session'/);
});

test('recuperação Auth pede e-mail, chama resetPasswordForEmail e trata o retorno para definir senha', async () => {
    assert.match(html, /id="modalRecuperacaoSenhaAuth"/);
    assert.match(html, /id="modalDefinirSenhaAuth"/);
    assert.match(html, /Definir ou recuperar senha/);
    assert.match(fonte, /resetPasswordForEmail/);
    assert.match(fonte, /PASSWORD_RECOVERY/);
    assert.match(fonte, /updateUser\(\{ password: senha \}\)/);
    assert.match(fonte, /recuperacaoSenhaAuthPainelPendente = urlContemRecuperacaoSenhaAuth\(\)/);
    assert.match(fonte, /sbAuth\.auth\.onAuthStateChange\(function \(evento\) \{\s*if \(evento !== 'PASSWORD_RECOVERY'\) return;/);
    assert.match(fonte, /function aplicarPausaRecuperacaoSenhaAuth\(/);
    assert.match(fonte, /if \(recuperacaoSenhaAuthPainelAtiva\) return SUPABASE_KEY;/);
    assert.match(fonte, /function atualizarAvisoConvivenciaAuthPainel\(/);

    const status = { style: {}, textContent: '' };
    const emailInput = { value: 'pessoa@example.test' };
    const btn = { disabled: false, textContent: '' };
    const chamadas = [];
    const ctx = vm.createContext({
        document: {
            getElementById(id) {
                if (id === 'recuperacaoSenhaAuthEmail') return emailInput;
                if (id === 'recuperacaoSenhaAuthStatus') return status;
                if (id === 'btnEnviarRecuperacaoSenhaAuth') return btn;
                return null;
            }
        },
        sbAuth: {
            auth: {
                resetPasswordForEmail: async (email, opcoes) => {
                    chamadas.push({ email, opcoes });
                    return { data: {}, error: null };
                }
            }
        },
        window: { location: { origin: 'https://painel.example.test', pathname: '/dashboard/' } },
        urlRetornoRecuperacaoSenhaAuth: () => 'https://painel.example.test/dashboard/'
    });
    vm.runInContext(extrairFuncao('solicitarRecuperacaoSenhaAuthPainel'), ctx);
    await ctx.solicitarRecuperacaoSenhaAuthPainel();
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].email, 'pessoa@example.test');
    assert.equal(chamadas[0].opcoes.redirectTo, 'https://painel.example.test/dashboard/');
    assert.match(status.textContent, /Se existir uma conta Auth/);

    const statusSenha = { style: {}, textContent: '' };
    const updates = [];
    const ctxSenha = vm.createContext({
        document: {
            getElementById(id) {
                if (id === 'definirSenhaAuthNova') return { value: 'abcdef' };
                if (id === 'definirSenhaAuthConfirma') return { value: 'abcdef' };
                if (id === 'definirSenhaAuthStatus') return statusSenha;
                if (id === 'btnSalvarNovaSenhaAuth') return { disabled: false, textContent: '' };
                if (id === 'dbLoginExternoEmail') return { value: '' };
                if (id === 'dbLoginPainelExternoForm') return { style: { display: 'none' } };
                if (id === 'dbLoginError') return { style: {}, textContent: '' };
                if (id === 'modalDefinirSenhaAuth') return { style: { display: 'flex' } };
                return null;
            }
        },
        sbAuth: {
            auth: {
                updateUser: async (attrs) => { updates.push(attrs); return { data: { user: { email: 'pessoa@example.test' } }, error: null }; },
                getUser: async () => ({ data: { user: { email: 'pessoa@example.test' } } }),
                signOut: async () => ({ error: null })
            }
        },
        recuperacaoSenhaAuthPainelAtiva: true,
        fecharModalDefinirSenhaAuth() {},
        limparSessaoDashboard() {},
        aplicarVisibilidadeLoginDashboard() {},
        alternarFormLoginPainelExterno() {},
        history: { replaceState() {} },
        window: { location: { pathname: '/dashboard/', search: '' } }
    });
    vm.runInContext(extrairFuncao('salvarNovaSenhaAuthPainel'), ctxSenha);
    await ctxSenha.salvarNovaSenhaAuthPainel();
    assert.equal(updates.length, 1);
    assert.equal(updates[0].password, 'abcdef');
});

test('retorno de recuperação pausa o painel e não reaproveita a sessão visual anterior', () => {
    const storage = armazenamento({
        dashboard_session: JSON.stringify({ matricula: '76', nome: 'Sessao Anterior', role: 'Admin' })
    });
    const modal = { style: { display: 'none' } };
    const ctx = vm.createContext({
        localStorage: storage,
        CHAVE_SESSAO_PAINEL: 'dashboard_session',
        recuperacaoSenhaAuthPainelAtiva: false,
        recuperacaoSenhaAuthPainelPendente: false,
        document: {
            getElementById(id) {
                if (id === 'modalDefinirSenhaAuth') return modal;
                if (id === 'definirSenhaAuthStatus') return { style: {}, textContent: '' };
                return null;
            }
        },
        limparSessaoDashboard() { storage.removeItem('dashboard_session'); },
        aplicarVisibilidadeLoginDashboard() {},
        pararAutoRefresh() {},
        limparSessoesApiAnexos() {}
    });
    vm.runInContext([
        extrairFuncao('abrirModalDefinirSenhaAuth'),
        extrairFuncao('aplicarPausaRecuperacaoSenhaAuth')
    ].join('\n'), ctx);
    ctx.aplicarPausaRecuperacaoSenhaAuth();
    assert.equal(storage.getItem('dashboard_session'), null);
    assert.equal(ctx.recuperacaoSenhaAuthPainelAtiva, true);
    assert.equal(modal.style.display, 'flex');
});

test('bloco de notas do painel ignora troca de active_session do campo', () => {
    const notas = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'bloco_anotacoes.js'), 'utf8');
    assert.match(notas, /window\.BlocoAnotacoesAmbiente \? 'active_session' : 'dashboard_session'/);
    assert.doesNotMatch(notas, /ev\.key === 'dashboard_session' \|\| ev\.key === 'active_session'/);
});

test('app de campo continua usando active_session e entra só com Auth', () => {
    assert.match(appCampo, /localStorage\.getItem\('active_session'\)/);
    assert.match(appCampo, /gravarSessaoVisualCampo|realizarLoginAuthCampo/);
    assert.doesNotMatch(appCampo, /rpc\/verificar_login/);
    assert.doesNotMatch(appCampo, /dashboard_session/);
});
