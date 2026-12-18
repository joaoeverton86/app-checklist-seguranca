const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const raiz = path.resolve(__dirname, '../..');
const codigo = fs.readFileSync(path.join(raiz, 'dashboard/modules/ltcat.js'), 'utf8');
function ambiente(op = {}) {
    const root = { innerHTML: '', querySelector: () => null };
    const requests = [];
    let session = { user: { id: 'uid-local' }, access_token: 'token-local' }, listener;
    const sandbox = { console, URL, Date, Intl, JSON, Object, Array, String, Number, FormData: class {}, document: { getElementById: () => root },
        SUPABASE_URL: 'https://local.invalid', SUPABASE_KEY: 'chave-local',
        sbAuth: { auth: { getSession: async () => ({ data: { session } }), onAuthStateChange: fn => { listener = fn; return {}; } } },
        fetch: async (url, opts) => {
            requests.push({ url, opts });
            assert.equal(opts.headers.Authorization, 'Bearer token-local');
            if (op.fetch) return op.fetch(url, opts);
            return { ok: true, json: async () => url.includes('ltcat_acessos') ? [{ pode_editar: true }] : [] };
        }
    };
    sandbox.window = sandbox; vm.createContext(sandbox); vm.runInContext(codigo, sandbox);
    return { core: sandbox.LtcatCore, sandbox, root, requests, trocar(s) { session = s; listener('SIGNED_OUT', s); } };
}
const registro = extra => ({ tipo: 'documento', titulo: 'Documento local', status: 'Rascunho', prioridade: 'Média', dados: {}, ...extra });
test('rascunho preserva campos desconhecidos como pendências, sem concluir enquadramento', () => {
    const c = ambiente().core, r = registro(); assert.equal(c.validar(r).length, 0);
    assert.ok(c.pendencias(r).includes('data_avaliacao')); assert.ok(c.pendencias(r).includes('responsavel_tecnico'));
    assert.deepEqual(r.dados, {}); assert.ok(c.validar(registro({ status: 'Aprovado' })).length);
});
test('datas reais e coerência de emissão; link ativo não permite javascript ou credenciais', () => {
    const c = ambiente().core;
    for (const data of ['2026-02-30','2026-13-01','17/12/2026']) assert.ok(c.validar(registro({ dados: { data_avaliacao: data } })).length);
    assert.equal(c.validar(registro({ dados: { data_avaliacao: '2024-02-29' } })).length, 0);
    assert.ok(c.validar(registro({ dados: { data_elaboracao: '2026-12-17', data_emissao: '2026-12-16' } })).length);
    for (const link of ['javascript:alert(1)', 'https://user:senha@exemplo.invalid']) assert.equal(c.linkSeguro(link), '');
    assert.equal(c.linkSeguro('https://exemplo.invalid/arquivo'), 'https://exemplo.invalid/arquivo');
});
test('conferência exige evidência e critério; prazo vencido considera data civil e arquivamento', () => {
    const c = ambiente().core;
    const r = registro({ tipo: 'pendencia', dados: { prazo: '2026-12-16', conferida: 'Sim' } });
    assert.ok(c.validar(r).length); r.dados.criterio = 'Conferir a fonte'; r.dados.evidencia = 'Fonte conferida';
    assert.equal(c.validar(r).length, 0); assert.equal(c.atrasada(r, '2026-12-17'), false);
    r.dados.conferida = 'Não'; assert.equal(c.atrasada(r, '2026-12-17'), true);
    assert.equal(c.atrasada(r, '2026-12-16'), false); r.status = 'Arquivado'; assert.equal(c.atrasada(r, '2026-12-17'), false);
});
test('sem sessão real não consulta nem grava; mensagens orientam login', async () => {
    const a = ambiente(); a.sandbox.sbAuth.auth.getSession = async () => ({ data: { session: null } });
    await a.sandbox.renderLtcatPanel(); assert.equal(a.requests.length, 0); assert.match(a.root.innerHTML, /Entre com seu e-mail/);
});
test('sem liberação específica falha fechado e não consulta GHE ou registros', async () => {
    const a = ambiente({ fetch: async () => ({ ok: true, json: async () => [] }) });
    await a.sandbox.renderLtcatPanel(); assert.equal(a.requests.length, 1); assert.match(a.root.innerHTML, /liberação específica/);
});
test('consulta pagina até o fim sem depender do limite padrão; GHE é somente leitura', async () => {
    let paginas = 0;
    const a = ambiente({ fetch: async url => ({ ok: true, json: async () => {
        if (url.includes('ltcat_acessos')) return [{ pode_editar: false }];
        if (url.includes('ghe_catalogo')) return [];
        paginas++; return url.includes('offset=0') ? Array.from({ length: 500 }, (_, i) => ({ id: 'r' + i, ...registro() })) : [];
    } }) });
    await a.sandbox.renderLtcatPanel(); assert.equal(paginas, 2); assert.match(a.root.innerHTML, /Somente leitura/);
    assert.ok(a.requests.every(r => r.opts.method === 'GET'));
});
test('logout descarta dados e resposta antiga não repovoa a tela', async () => {
    let continuar;
    const a = ambiente({ fetch: async url => {
        if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true }] };
        if (url.includes('ltcat_registros')) await new Promise(resolve => { continuar = resolve; });
        return { ok: true, json: async () => [registro({ id: 'secreto' })] };
    } });
    const promise = a.sandbox.renderLtcatPanel();
    while (!continuar) await Promise.resolve();
    a.trocar(null); continuar(); await promise;
    assert.doesNotMatch(a.root.innerHTML, /secreto|Documento local/);
});
test('tabela ausente apresenta ativação pendente, sem criar banco no cliente', async () => {
    const a = ambiente({ fetch: async () => ({ ok: false, status: 404, json: async () => ({ code: '42P01' }) }) });
    await a.sandbox.renderLtcatPanel(); assert.match(a.root.innerHTML, /ainda não foi ativado/);
    assert.equal(a.requests.length, 1);
});
test('integração inclui navegação, carregamento e nenhuma cópia dos PDFs ou conclusão estática', () => {
    const html = fs.readFileSync(path.join(raiz, 'dashboard/index.html'), 'utf8');
    const nucleo = fs.readFileSync(path.join(raiz, 'dashboard/dashboard.js'), 'utf8');
    assert.match(html, /id="page-ltcat"/); assert.match(html, /modules\/ltcat.js\?v=/);
    assert.match(nucleo, /key: 'ltcat'/); assert.match(nucleo, /window.renderLtcatPanel\(\)/);
    assert.doesNotMatch(codigo, /60,40|55\.623|024\.936/);
});
function fluxoSalvar(resposta, falha) {
    const valores = { titulo: 'Documento fictício', status: 'Rascunho', prioridade: 'Média' };
    const mensagem = { textContent: '' }, botoes = [{ type: 'submit', disabled: false }, { type: 'button', disabled: false }];
    const draft = { row: registro(), dirty: true, geracao: 0 };
    const renders = [];
    const escopo = {
        ocupado: false, editor: draft, state: { acesso: { pode_editar: true }, geracao: 0, rows: [] },
        dialog: { open: true, querySelector: () => mensagem, close() { this.open = false; } },
        FormData: class { get(k) { return valores[k] || ''; } },
        texto: v => typeof v === 'string' ? v.trim() : '', CAMPOS: { documento: [] }, validar: ambiente().core.validar,
        contexto: async () => ({ geracao: 0 }), requisicao: async () => { if (falha) throw falha; return resposta; }
    };
    escopo.render = () => renders.push(escopo.ocupado); vm.createContext(escopo);
    const trecho = codigo.slice(codigo.indexOf('    async function salvar(e)'), codigo.indexOf('    async function historico(id)'));
    vm.runInContext(trecho + '\nglobalThis.executar = salvar;', escopo);
    const evento = { preventDefault() {}, target: { querySelectorAll: () => botoes } };
    return { escopo, mensagem, botoes, renders, evento, draft };
}
test('salvar atualiza a tela depois de liberar o estado ocupado, reabilitando novos cadastros', async () => {
    const a = fluxoSalvar({ id: 'registro-local', versao: 1 }); await a.escopo.executar(a.evento);
    assert.equal(a.escopo.ocupado, false); assert.equal(a.escopo.dialog.open, false);
    assert.equal(a.escopo.state.rows.length, 1); assert.deepEqual(a.renders, [false]);
});
test('resposta perdida preserva rascunho e impede segundo envio; cancelar permanece disponível', async () => {
    const erro = Object.assign(new Error('Resposta perdida'), { ambigua: true }); const a = fluxoSalvar(null, erro);
    await a.escopo.executar(a.evento); assert.equal(a.escopo.editor, a.draft); assert.equal(a.escopo.state.rows.length, 0);
    assert.equal(a.botoes[0].disabled, true); assert.equal(a.botoes[1].disabled, false);
    assert.equal(a.escopo.dialog.open, true); assert.equal(a.mensagem.textContent, 'Resposta perdida');
});
