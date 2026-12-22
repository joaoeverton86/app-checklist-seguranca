const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { preparar, URL_BANCO } = require('../homologacao-ltcat.cjs');
const raiz = path.resolve(__dirname, '../..');
const chave = payload => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify(payload)).toString('base64url') + '.assinatura-ficticia';
const publica = chave({ role: 'anon', ref: 'aopcnutzorzuyenzjbsk' });
// Caminho local somente para validar o contrato de arquivos, sem executar SDK neste teste.
const arquivoLocal = __filename;
test('bancada exige chave pública e recusa segredo ou chave legada de produção', () => {
    for (const valor of ['', 'sb_secret_ficticia', chave({ role: 'service_role', ref: 'aopcnutzorzuyenzjbsk' }), chave({ role: 'anon', ref: 'qqtcwxvbjmybyzubocgd' })]) {
        assert.throws(() => preparar(raiz, valor, arquivoLocal));
    }
    assert.throws(() => preparar(raiz, publica, '/caminho-inexistente/sdk.js'));
});
test('núcleo servido usa exclusivamente homologação e fonte original permanece intacta', () => {
    const original = fs.readFileSync(path.join(raiz, 'dashboard/dashboard.js'), 'utf8');
    const b = preparar(raiz, publica, arquivoLocal), servido = b.arquivo('/dashboard/dashboard.js');
    assert.ok(servido.includes(URL_BANCO)); assert.ok(servido.includes(publica));
    assert.ok(!servido.includes('qqtcwxvbjmybyzubocgd'));
    assert.equal(fs.readFileSync(path.join(raiz, 'dashboard/dashboard.js'), 'utf8'), original);
});
test('CSP bloqueia conexões de produção, APIs locais, workers e envio de formulário', () => {
    const b = preparar(raiz, publica, arquivoLocal);
    const conexoes = b.csp.split(';').find(x => x.trim().startsWith('connect-src'));
    assert.equal(conexoes.trim(), `connect-src ${URL_BANCO} wss://aopcnutzorzuyenzjbsk.supabase.co`);
    assert.match(b.csp, /form-action 'none'/); assert.match(b.csp, /worker-src 'none'/);
    for (const rota of ['/.git/config', '/.env', '/api/anexos-upload', '/app.js', '/scripts/homologacao-ltcat.cjs', '/../package.json']) assert.equal(b.arquivo(rota), null);
});
test('painel mantém ordem de scripts locais com SDK real, login Auth e navegação pelo menu', () => {
    const b = preparar(raiz, publica, arquivoLocal);
    assert.ok(b.html.indexOf('/__homol/sdk.js') < b.html.indexOf('src="dashboard.js?'));
    assert.ok(b.html.indexOf('src="dashboard.js?') < b.html.indexOf('src="modules/epi_estoque.js?'));
    assert.match(b.html, /id="navLtcat"/); assert.match(b.html, /__homol\/login.js/);
    assert.doesNotMatch(b.html, /<script[^>]+src="https?:/);
    assert.match(b.arquivo('/__homol/login.js'), /signInWithPassword/);
    assert.match(b.arquivo('/__homol/login.js'), /showDbPage\('ltcat'\)/);
    assert.match(b.html, /overflow-x:hidden/);
    assert.match(b.arquivo('/__homol/login.js'), /font-size:16px/);
    assert.match(b.arquivo('/__homol/login.js'), /dashboard_session/);
    assert.match(b.arquivo('/__homol/login.js'), /removeEventListener\('DOMContentLoaded',init\)/);
});

function memoria() {
    const map = new Map();
    return { getItem(k) { return map.has(k) ? map.get(k) : null; }, setItem(k, v) { map.set(k, String(v)); }, removeItem(k) { map.delete(k); } };
}
function sessaoAuth(expira) {
    return { access_token: 'token-ficticio', expires_at: expira, user: { id: '11111111-1111-4111-8111-111111111111', email: 'ltcat-editor@example.invalid' } };
}
function abrirAba(storage, auth) {
    const listeners = {};
    const els = new Map();
    const login = { id: 'dashboardLoginScreen', style: {} };
    Object.defineProperty(login, 'innerHTML', { set(html) {
        this._html = html;
        const form = { elements: { email: { value: 'ltcat-editor@example.invalid' }, password: { value: 'senha-ficticia' } }, querySelector: () => form.botao, botao: { disabled: false } };
        els.set('loginHomologacao', form);
        els.set('loginHomologacaoStatus', { textContent: '' });
    } });
    els.set('dashboardLoginScreen', login);
    els.set('dashboardApp', { id: 'dashboardApp', style: {} });
    els.set('sairHomologacao', { id: 'sairHomologacao' });
    let inits = 0;
    const paginas = [];
    const sandbox = {
        localStorage: storage, JSON, Date, console,
        document: {
            getElementById: id => els.get(id) || null,
            addEventListener(nome, fn) { (listeners[nome] ||= []).push(fn); },
            removeEventListener(nome, fn) { listeners[nome] = (listeners[nome] || []).filter(item => item !== fn); }
        },
        init() { inits += 1; },
        showDbPage(p) { paginas.push(p); },
        sessaoDashboardAtual() {
            try {
                const session = JSON.parse(storage.getItem('dashboard_session') || 'null');
                if (!session || !session.nome) return null;
                return (session.matricula || session.tipo === 'painel_externo') ? session : null;
            } catch (e) { return null; }
        },
        aplicarVisibilidadeLoginDashboard() {
            const logado = !!sandbox.sessaoDashboardAtual();
            login.style.display = logado ? 'none' : 'flex';
            els.get('dashboardApp').style.display = logado ? '' : 'none';
        },
        setTimeout(fn) { fn(); },
        sbAuth: { auth },
        addEventListener(nome, fn) { (listeners[nome] ||= []).push(fn); }
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(preparar(raiz, publica, arquivoLocal).arquivo('/__homol/login.js'), sandbox);
    return { login, els, paginas, inits: () => inits, aplicarVisibilidade: () => sandbox.aplicarVisibilidadeLoginDashboard(), disparar(nome, ev) { (listeners[nome] || []).forEach(fn => fn(ev)); } };
}
test('banner de homologação reserva altura dinâmica e o login nunca começa sob o banner', async () => {
    const vm = require('node:vm');
    const b = preparar(raiz, publica, arquivoLocal);
    const status = { textContent: '' }, botao = { disabled: false };
    const form = { elements: { email: { value: 'conta-ficticia@example.invalid' }, password: { value: '' } }, querySelector: () => botao };
    const login = { style: {}, innerHTML: '' }, painel = { style: {} };
    const banner = { rect: { height: 112, bottom: 112 }, observado: false, getBoundingClientRect() { return this.rect; } };
    const itens = { bannerHomologacaoLtcat: banner, dashboardLoginScreen: login, loginHomologacao: form, loginHomologacaoStatus: status, dashboardApp: painel };
    const ouvintes = {};
    let observador = null;
    class Observador { constructor(cb) { this.cb = cb; observador = this; } observe(el) { banner.observado = el === banner; } disconnect() {} }
    const ctx = {
        document: { getElementById: id => itens[id] },
        localStorage: memoria(),
        sbAuth: { auth: { getSession: async () => ({ data: { session: null } }), signInWithPassword: async () => ({}), onAuthStateChange() {} } },
        window: { scrollY: 40, addEventListener: (nome, fn) => { ouvintes[nome] = fn; } },
        ResizeObserver: Observador,
        setTimeout() {},
        showDbPage() {}
    };
    vm.createContext(ctx);
    vm.runInContext(b.arquivo('/__homol/login.js'), ctx);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    assert.ok(b.html.includes('id="bannerHomologacaoLtcat"'));
    assert.doesNotMatch(b.arquivo('/__homol/login.js'), /padding:72px/);
    assert.match(login.style.cssText, /position:fixed/);
    assert.match(login.style.cssText, /overflow:auto/);
    assert.match(login.style.cssText, /align-items:flex-start/);
    assert.match(login.innerHTML, /margin:auto/);
    // Usa rect.height sem somar window.scrollY: com scrollY=40 a reserva continua 112 px.
    assert.equal(login.style.top, '112px');
    assert.equal(banner.observado, true);
    for (const evento of ['resize', 'orientationchange', 'load']) assert.equal(typeof ouvintes[evento], 'function');
    // Banner quebra mais linhas em tela estreita: a reserva cresce e não cobre o título.
    banner.rect = { height: 148, bottom: 148 };
    ouvintes.resize();
    assert.equal(login.style.top, '148px');
    ouvintes.orientationchange();
    assert.equal(login.style.top, '148px');
    // Reflora via ResizeObserver (ex.: fonte/carregamento tardio) também atualiza a reserva.
    banner.rect = { height: 96, bottom: 96 };
    observador.cb();
    assert.equal(login.style.top, '96px');
    // Navegador antigo sem rect.height: usa rect.bottom como reserva.
    banner.rect = { bottom: 120 };
    observador.cb();
    assert.equal(login.style.top, '120px');
});
test('login grava dashboard_session; recarga e segunda aba permanecem no LTCAT; sair limpa as duas', async () => {
    const storage = memoria();
    let entradas = 0;
    const auth = {
        async signInWithPassword() { entradas += 1; return { data: { session: sessaoAuth(Math.floor(Date.now() / 1000) + 3600) }, error: null }; },
        async signOut() { return { error: null }; },
        onAuthStateChange() {}
    };
    const aba1 = abrirAba(storage, auth);
    aba1.disparar('DOMContentLoaded');
    assert.equal(aba1.login.style.display, 'flex');
    assert.equal(aba1.inits(), 0);
    await aba1.els.get('loginHomologacao').onsubmit({ preventDefault() {} });
    const gravada = JSON.parse(storage.getItem('dashboard_session'));
    assert.equal(gravada.tipo, 'painel_externo');
    assert.equal(gravada.modulos[0], 'ltcat');
    assert.equal(aba1.els.get('loginHomologacao').elements.password.value, '');
    assert.equal(aba1.login.style.display, 'none');
    assert.ok(aba1.paginas.includes('ltcat'));
    const recarga = abrirAba(storage, { async signInWithPassword() { throw Error('recarga não pede senha'); }, async signOut() {}, onAuthStateChange() {} });
    recarga.disparar('DOMContentLoaded');
    assert.equal(recarga.inits(), 0);
    assert.equal(recarga.login.style.display, 'none');
    assert.ok(recarga.paginas.includes('ltcat'));
    assert.ok(storage.getItem('dashboard_session'), 'recarga mantém dashboard_session gravada');
    // Se o núcleo chamar aplicarVisibilidadeLoginDashboard após o reload, o painel continua aberto.
    recarga.aplicarVisibilidade();
    assert.equal(recarga.login.style.display, 'none');
    assert.equal(recarga.els.get('dashboardApp').style.display, 'flex');
    const segunda = abrirAba(storage, { async signInWithPassword() { throw Error('segunda aba não pede senha'); }, async signOut() {}, onAuthStateChange() {} });
    segunda.disparar('DOMContentLoaded');
    assert.equal(segunda.login.style.display, 'none');
    assert.equal(entradas, 1);
    await aba1.els.get('sairHomologacao').onclick();
    assert.equal(storage.getItem('dashboard_session'), null);
    assert.equal(storage.getItem('sb-aopcnutzorzuyenzjbsk-auth-token'), null);
    assert.equal(aba1.login.style.display, 'flex');
    assert.equal(aba1.els.get('dashboardApp').style.display, 'none');
    // Mesmo se o núcleo chamar a visibilidade depois do logout, volta ao login.
    aba1.aplicarVisibilidade();
    assert.equal(aba1.login.style.display, 'flex');
    assert.equal(aba1.els.get('dashboardApp').style.display, 'none');
    segunda.disparar('storage', { key: 'dashboard_session' });
    assert.equal(segunda.login.style.display, 'flex');
    assert.equal(segunda.els.get('dashboardApp').style.display, 'none');
});
test('token expirado não reabre o painel e remove dashboard_session obsoleta', () => {
    const storage = memoria();
    storage.setItem('sb-aopcnutzorzuyenzjbsk-auth-token', JSON.stringify(sessaoAuth(1)));
    storage.setItem('dashboard_session', JSON.stringify({ nome: 'Sessão antiga', tipo: 'painel_externo' }));
    const aba = abrirAba(storage, { onAuthStateChange() {}, async signOut() {} });
    aba.disparar('DOMContentLoaded');
    assert.equal(storage.getItem('dashboard_session'), null);
    assert.equal(aba.login.style.display, 'flex');
    assert.equal(aba.paginas.length, 0);
});
test('acesso tem campos identificados e diferencia credenciais inválidas, limite e falha de rede', async () => {
    const vm = require('node:vm');
    const b = preparar(raiz, publica, arquivoLocal);
    for (const caso of [{ error: { code: 'invalid_credentials' }, esperado: /E-mail ou senha.*não conferem/ }, { error: { status: 429 }, esperado: /Limite de tentativas/ }, { falha: true, esperado: /Falha de conexão/ }]) {
        const status = { textContent: '' }, botao = { disabled: false };
        const form = { elements: { email: { value: 'conta-ficticia@example.invalid' }, password: { value: '' } }, querySelector: () => botao };
        const login = { style: {}, innerHTML: '' }, painel = { style: {} };
        const itens = { dashboardLoginScreen: login, loginHomologacao: form, loginHomologacaoStatus: status, dashboardApp: painel };
        const ctx = { document: { getElementById: id => itens[id] }, sbAuth: { auth: {
            getSession: async () => ({ data: { session: null } }),
            signInWithPassword: async () => { if (caso.falha) throw Error('Rede simulada'); return { error: caso.error }; },
            onAuthStateChange() {}
        } }, setTimeout() {}, showDbPage() {} };
        vm.createContext(ctx); vm.runInContext(b.arquivo('/__homol/login.js'), ctx);
        for (let i = 0; i < 8; i++) await Promise.resolve();
        assert.match(login.innerHTML, /for="homolSenha"/); assert.match(login.innerHTML, /id="homolSenha"[^>]*type="password"/);
        assert.match(login.innerHTML, /max-width:420px/);
        await form.onsubmit({ preventDefault() {} });
        assert.match(status.textContent, caso.esperado); assert.equal(botao.disabled, false);
    }
});
