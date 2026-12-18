const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const raiz = path.resolve(__dirname, '../..');
const codigo = fs.readFileSync(path.join(raiz, 'dashboard/modules/ltcat.js'), 'utf8');
const sql = fs.readFileSync(path.join(raiz, 'supabase/migrations/20261218_ltcat_etapa2.sql'), 'utf8');
function ambiente(op = {}) {
    const root = { innerHTML: '', querySelector: () => null, onclick: null };
    const form = { addEventListener() {}, prepend() {} };
    const dialog = { className: '', open: false, innerHTML: '', addEventListener() {}, close() { this.open = false; }, showModal() { this.open = true; }, querySelector: () => form, querySelectorAll: () => [] };
    let session = op.session === undefined ? { user: { id: 'uid-local' }, access_token: 'token-local' } : op.session;
    let saiu = false;
    const sandbox = {
        console, URL, Date, Intl, JSON, Object, Array, String, Number, confirm: () => false,
        FormData: class { constructor() {} get() { return ''; } },
        document: { getElementById: () => root, body: { appendChild() {} }, createElement: tag => tag === 'dialog' ? dialog : {} },
        SUPABASE_URL: 'https://local.invalid', SUPABASE_KEY: 'chave-local',
        localStorage: op.localStorage,
        sbAuth: { auth: { getSession: async () => ({ data: { session } }), onAuthStateChange() { return {}; }, signOut: async () => { saiu = true; } } },
        fetch: async (url, opts) => {
            assert.equal(opts.headers.Authorization, 'Bearer token-local');
            if (op.fetch) return op.fetch(url, opts);
            return { ok: true, json: async () => url.includes('ltcat_acessos') ? [{ pode_editar: true }] : [] };
        }
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(codigo, sandbox);
    return { core: sandbox.LtcatCore, sandbox, root, dialog, saiu: () => saiu };
}
const registro = extra => ({ tipo: 'documento', titulo: 'Documento local', status: 'Rascunho', prioridade: 'Média', dados: {}, ...extra });
test('transições exigem justificativa na revisão técnica e ao sair de aprovado', () => {
    const c = ambiente().core;
    const livre = (de, para, just) => c.transicao(de, para, just).length;
    assert.equal(livre('Rascunho', 'Em conferência', ''), 0);
    assert.match(c.transicao('Rascunho', 'Revisão técnica', '').join(' '), /justificativa/);
    assert.equal(livre('Em conferência', 'Revisão técnica', 'Conferido o agente'), 0);
    assert.match(c.transicao('Revisão técnica', 'Em conferência', ' ').join(' '), /justificativa/);
    assert.equal(livre('Revisão técnica', 'Aprovado', 'Revisão aceita'), 0);
    assert.match(c.transicao('Aprovado', 'Substituído', '').join(' '), /justificativa/);
    assert.equal(livre('Aprovado', 'Arquivado', 'Laudo substituído por revisão posterior'), 0);
    assert.match(c.transicao('Substituído', 'Rascunho', 'reabrir').join(' '), /não permitida/);
    assert.match(c.transicao(null, 'Aprovado', 'atalho').join(' '), /não pode nascer/);
    assert.match(c.transicao(null, 'Revisão técnica', '').join(' '), /justificativa/);
});
test('matriz do cliente é a mesma publicada na migração SQL', () => {
    const c = ambiente().core;
    const linha = sql.match(/-- MATRIZ: (.+)/)[1];
    const pares = {};
    linha.split(';').filter(Boolean).forEach(parte => {
        const [de, destinos] = parte.split('>');
        pares[de] = destinos ? destinos.split('|').filter(Boolean) : [];
    });
    assert.deepEqual(pares, JSON.parse(JSON.stringify(c.MATRIZ)));
});
test('medição numérica, zero e vazio; parâmetro fora da lista é recusado', () => {
    const c = ambiente().core;
    assert.equal(c.medicaoRotulo(''), 'não informado');
    assert.equal(c.medicaoRotulo('não informado'), 'não informado');
    assert.equal(c.medicaoRotulo('0'), '0');
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { medicao_valor: '' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { medicao_valor: '85,5', medicao_parametro: 'NHO-01' } })).length, 0);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { medicao_valor: 'abc' } })).length);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { medicao_parametro: 'limite inventado' } })).length);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { medicao_validade: '2026-02-30' } })).length);
});
test('alertas de revisão, evidência, datas, calibração e campos não informados', () => {
    const c = ambiente().core;
    const rows = [
        registro({ id: 'd1', titulo: 'Laudo A', status: 'Em conferência', dados: { revisao_programada: '2026-12-01', data_elaboracao: '2026-12-20', data_emissao: '2026-12-10' } }),
        registro({ id: 'd2', titulo: 'Laudo B', status: 'Aprovado', dados: { revisao_programada: '2027-01-10', data_emissao: '2026-12-01' } }),
        registro({ id: 'p1', tipo: 'pendencia', titulo: 'Fonte', status: 'Em conferência', dados: { prazo: '2026-12-01', evidencia: '', conferida: 'Não' } }),
        registro({ id: 'e1', tipo: 'exposicao', titulo: 'Ruído', ghe_id: 'G1', dados: { agente: 'Ruído', medicao_valor: '', medicao_validade: '2026-01-01', data_avaliacao: '2026-06-01' } })
    ];
    const lista = c.alertas(rows, '2026-12-18');
    assert.ok(lista.some(a => a.titulo === 'Revisão programada vencida' && a.id === 'd1'));
    assert.ok(lista.some(a => a.titulo === 'Revisão programada próxima' && a.id === 'd2'));
    assert.ok(lista.some(a => a.titulo === 'Pendência atrasada'));
    assert.ok(lista.some(a => a.titulo === 'Pendência sem evidência'));
    assert.ok(lista.some(a => a.titulo === 'Datas incoerentes' && /emissão anterior/.test(a.detalhe)));
    assert.ok(lista.some(a => a.titulo === 'Medição não informada' && /ausência de exposição/.test(a.detalhe)));
    assert.ok(lista.some(a => a.titulo === 'Calibração vencida'));
    assert.ok(lista.some(a => a.titulo === 'Calibração anterior à avaliação'));
    assert.ok(lista.some(a => a.titulo === 'Campos críticos não informados'));
    const grupos = c.porGheAgente(rows, [{ id: 'G1', nome: 'Operação' }]);
    assert.equal(grupos[0].ghe, 'Operação');
    assert.equal(grupos[0].agente, 'Ruído');
    assert.equal(grupos[0].semMedicao, 1);
});
test('detalhe liga documento, exposição e pendência; histórico mostra antes e depois sem JSON', () => {
    const c = ambiente().core;
    const doc = registro({ id: 'd1', titulo: 'Doc 1' });
    const exp = registro({ id: 'e1', tipo: 'exposicao', titulo: 'Exposição <img src=x onerror=alert(1)>', documento_id: 'd1', dados: { agente: 'Ruído' } });
    const pen = registro({ id: 'p1', tipo: 'pendencia', titulo: 'Pendência 1', documento_id: 'd1' });
    const detalhe = c.htmlDetalhe(doc, [doc, exp, pen]);
    assert.match(detalhe, /Exposição &lt;img/);
    assert.match(detalhe, /Pendência 1/);
    assert.match(detalhe, /data-navegar="e1"/);
    assert.match(detalhe, /&lt;img/);
    assert.doesNotMatch(detalhe, /<img/);
    const volta = c.htmlDetalhe(exp, [doc, exp, pen]);
    assert.match(volta, /data-navegar="d1"/);
    assert.match(volta, /Pendência 1/);
    const html = c.htmlHistorico([
        { versao: 1, em: '2026-12-17T15:00:00Z', autor: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', snapshot: { titulo: 'Doc', status: 'Rascunho', dados: { codigo: '' } } },
        { versao: 2, em: '2026-12-18T15:00:00Z', autor: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', justificativa: 'Código conferido', snapshot: { titulo: 'Doc', status: 'Em conferência', dados: { codigo: 'LTCAT-1' } } }
    ]);
    assert.match(html, /Versão 2/);
    assert.match(html, /18\/12\/2026/);
    assert.match(html, /aaaaaaaa/);
    assert.match(html, /Código do documento: não informado → LTCAT-1/);
    assert.match(html, /Situação: Rascunho → Em conferência/);
    assert.match(html, /Código conferido/);
    assert.doesNotMatch(html, /\{/);
    assert.doesNotMatch(codigo, /JSON\.stringify\(\s*(x\.)?snapshot/);
});
test('formulário em seções destaca atalho e a medição não presume ausência', async () => {
    const doc = registro({ id: 'd1', titulo: 'Doc 1', dados: {} });
    const exp = registro({ id: 'e1', tipo: 'exposicao', titulo: 'Exp 1', documento_id: 'd1', dados: { agente: 'Ruído antigo' } });
    const a = ambiente({ fetch: async url => ({ ok: true, json: async () => {
        if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
        if (url.includes('ltcat_registros')) return [doc, exp];
        if (url.includes('ghe_catalogo')) return [{ id: 'G1', nome: 'Operação' }];
        if (url.includes('ltcat_agentes')) return [{ id: 'fisico-ruido', grupo: 'fisico', nome: 'Ruído' }];
        return [];
    } }) });
    await a.sandbox.renderLtcatPanel();
    assert.match(a.root.innerHTML, /font-size:16px/);
    assert.match(a.root.innerHTML, /overflow-x:clip/);
    assert.doesNotMatch(a.root.innerHTML, /min-width:\s*160px/);
    assert.match(a.root.innerHTML, /Exposições por GHE e agente/);
    a.root.onclick({ target: { closest: sel => sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'd1' }, disabled: false } : null } });
    assert.match(a.dialog.innerHTML, /Identificação/);
    assert.match(a.dialog.innerHTML, /Datas/);
    assert.match(a.dialog.innerHTML, /Campos a conferir/);
    assert.match(a.dialog.innerHTML, /data-foco="codigo"/);
    assert.match(a.dialog.innerHTML, /ltcat-a-conferir/);
    assert.match(a.dialog.innerHTML, /Exp 1/);
    assert.match(a.dialog.innerHTML, /font-size:16px/);
    a.root.onclick({ target: { closest: sel => sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e1' }, disabled: false } : null } });
    assert.match(a.dialog.innerHTML, /Medição técnica/);
    assert.match(a.dialog.innerHTML, /não afirma ausência de exposição/);
    assert.match(a.dialog.innerHTML, /Ruído antigo/);
});
test('matrícula sem sessão Auth explica o bloqueio e não encerra o painel', async () => {
    const guardada = JSON.stringify({ nome: 'Técnico sem e-mail', matricula: '123' });
    const memoria = { getItem: () => guardada, setItem() { throw Error('não gravar'); }, removeItem() { throw Error('não apagar'); } };
    const a = ambiente({ session: null, localStorage: memoria });
    await a.sandbox.renderLtcatPanel();
    assert.match(a.root.innerHTML, /matrícula/);
    assert.match(a.root.innerHTML, /não encerra o login da matrícula/);
    assert.equal(a.saiu(), false);
});
test('administração de acessos só aparece para administrador e escapa o UID', async () => {
    const c = ambiente().core;
    assert.equal(c.podeAdministrar({ pode_editar: true, papel: 'editor' }), false);
    assert.equal(c.podeAdministrar({ pode_editar: true }), false);
    assert.equal(c.podeAdministrar({ papel: 'administrador' }), true);
    const html = c.htmlAcessos([{ usuario_id: '<script>', papel: 'leitor' }]);
    assert.match(html, /Conceder acesso/);
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /<script>/);
    const editor = ambiente({ fetch: async url => ({ ok: true, json: async () => url.includes('ltcat_acessos') ? [{ pode_editar: true, papel: 'editor' }] : [] }) });
    await editor.sandbox.renderLtcatPanel();
    assert.doesNotMatch(editor.root.innerHTML, /Administrar acessos/);
    const admin = ambiente({ fetch: async url => ({ ok: true, json: async () => url.includes('ltcat_acessos') ? [{ pode_editar: true, papel: 'administrador' }] : [] }) });
    await admin.sandbox.renderLtcatPanel();
    assert.match(admin.root.innerHTML, /Administrar acessos/);
});
test('migração mantém RLS, recusa anon, fixa search_path e não carrega segredo', () => {
    assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
    assert.match(sql, /SECURITY DEFINER/);
    assert.match(sql, /SET search_path = pg_catalog, public/);
    assert.match(sql, /valor_informado/);
    assert.match(sql, /JUSTIFICATIVA_OBRIGATORIA/);
    assert.match(sql, /40001/);
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.conceder_ltcat_acesso/);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.conceder_ltcat_acesso\(uuid, text\) TO authenticated/);
    assert.doesNotMatch(sql, /GRANT\s+[^;]*\sTO\s+anon/i);
    assert.doesNotMatch(sql, /sb_secret|service_role|password|senha/i);
    assert.match(sql, /Não interpretar como ausência de exposição/);
});
