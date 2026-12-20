const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const raiz = path.resolve(__dirname, '../..');
const codigo = fs.readFileSync(path.join(raiz, 'dashboard/modules/ltcat.js'), 'utf8');

const AGENTES = [
    { id: 'fisico-ruido', grupo: 'fisico', nome: 'Ruído' },
    { id: 'acidente-altura', grupo: 'acidente', nome: 'Trabalho em altura (> 2 m)' }
];
const GHES = [{ id: 'G08', nome: 'Ruído ocupacional' }];

function exposicaoBase(extra = {}) {
    return {
        tipo: 'exposicao',
        titulo: 'Exposição local',
        status: 'Rascunho',
        prioridade: 'Média',
        dados: {},
        ...extra
    };
}

function ambiente(op = {}) {
    const root = {
        innerHTML: '',
        onclick: null,
        querySelector: () => null
    };
    const form = {
        onsubmit: null,
        addEventListener() {},
        prepend() {},
        querySelectorAll: () => []
    };
    const erroEl = { textContent: '' };
    const dialog = {
        className: '',
        open: false,
        innerHTML: '',
        addEventListener() {},
        close() { this.open = false; },
        showModal() { this.open = true; },
        querySelector(sel) {
            if (sel === 'form') return form;
            if (sel === '[data-erro]') return erroEl;
            return null;
        },
        querySelectorAll: () => []
    };
    const requests = [];
    const formValues = op.formValues || {};
    let session = { user: { id: 'uid-local' }, access_token: 'token-local' };
    const sandbox = {
        console, URL, Date, Intl, JSON, Object, Array, String, Number, Set, Map, Math, Error,
        confirm: () => true,
        FormData: class {
            constructor() {}
            get(k) { return formValues[k] !== undefined ? formValues[k] : ''; }
        },
        document: {
            getElementById: id => (id === 'page-ltcat' ? root : null),
            body: { appendChild() {} },
            createElement: tag => (tag === 'dialog' ? dialog : {})
        },
        SUPABASE_URL: 'https://local.invalid',
        SUPABASE_KEY: 'chave-local',
        sbAuth: {
            auth: {
                getSession: async () => ({ data: { session } }),
                onAuthStateChange() { return {}; }
            }
        },
        fetch: async (url, opts) => {
            requests.push({ url, opts });
            if (op.fetch) return op.fetch(url, opts);
            return { ok: true, json: async () => (url.includes('ltcat_acessos') ? [{ pode_editar: true, papel: 'editor' }] : []) };
        }
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(codigo.replace('const state = {', 'const state = window.estadoTeste = {'), sandbox);
    return {
        core: sandbox.LtcatCore,
        sandbox,
        state: () => sandbox.estadoTeste,
        root,
        dialog,
        form,
        erroEl,
        requests
    };
}

function payloadImportacao(cargos) {
    return {
        documento: { tipo: 'documento', titulo: 'LTCAT importado', dados: { codigo: 'LT-IMP' } },
        exposicoes: [{
            tipo: 'exposicao',
            titulo: 'Exposição importada',
            agente_id: 'fisico-ruido',
            ghe_id: 'G08',
            dados: { local: 'Britagem', cargos_funcoes_json: cargos }
        }]
    };
}

test('falha ao ler ltcat_medicoes avisa o usuário e bloqueia salvar exposição existente', async () => {
    const payloads = [];
    const exp = {
        id: 'e-med',
        tipo: 'exposicao',
        titulo: 'Ruído britador',
        status: 'Rascunho',
        prioridade: 'Média',
        versao: 3,
        agente_id: 'fisico-ruido',
        dados: { local: 'Britagem', medicao_valor: '87.4', medicao_unidade: 'dB(A)', nivel_acao: '80 dB(A)' }
    };
    const a = ambiente({
        formValues: {
            titulo: 'Ruído britador revisado',
            status: 'Rascunho',
            prioridade: 'Média',
            agente_id: 'fisico-ruido',
            local: 'Britagem',
            medicao_valor: '',
            medicao_unidade: '',
            nivel_acao: '',
            limite_tolerancia: ''
        },
        fetch: async (url, opts) => {
            if (url.includes('ltcat_medicoes')) {
                return { ok: false, status: 500, json: async () => ({ message: 'falha interna' }) };
            }
            if (url.includes('rpc/salvar_ltcat_registro')) {
                const body = JSON.parse(opts.body);
                payloads.push(body);
                return { ok: true, json: async () => ({ ...exp, versao: 4, titulo: body.p_registro.titulo, dados: body.p_registro.dados }) };
            }
            return {
                ok: true,
                json: async () => {
                    if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                    if (url.includes('ltcat_registros')) return [exp];
                    if (url.includes('ltcat_agentes')) return AGENTES;
                    if (url.includes('ghe_catalogo')) return GHES;
                    return [];
                }
            };
        }
    });

    await a.sandbox.renderLtcatPanel();
    assert.equal(a.state().erro, '');
    assert.equal(a.state().carregado, true);
    assert.equal(a.state().medicoesCarregadas, false);
    assert.match(a.state().aviso, /Não foi possível carregar as medições técnicas/);
    assert.match(a.root.innerHTML, /Não foi possível carregar as medições técnicas/);

    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e-med' }, disabled: false } : null) } });
    assert.match(a.dialog.innerHTML, /medições gravadas não puderam ser carregadas/i);
    assert.doesNotMatch(a.dialog.innerHTML, /name="medicao_valor"/);

    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.equal(payloads.length, 0);
    assert.match(a.erroEl.textContent, /medições técnicas não foram carregadas/i);
    assert.equal(a.state().rows.find(r => r.id === 'e-med').dados.medicao_valor, '87.4');
});

test('JSON legado com campos descritivos ou booleanos continua aceito e preservado', () => {
    const { core } = ambiente();
    const registro = json => exposicaoBase({ dados: { cargos_funcoes_json: json } });
    const legadoDescritivo = '{"descricao":"Frente norte","ativo":true}';
    const legadoMisto = '{"setor":"Britagem","observacao":"texto livre"}';
    const legadoComBranco = '{"descricao":"Frente norte","obs":"","nota":null}';

    assert.equal(core.normalizarCargosFuncoes(legadoDescritivo), null);
    assert.equal(core.normalizarCargosFuncoes(legadoMisto), null);
    assert.equal(core.normalizarCargosFuncoes(legadoComBranco), null);
    assert.equal(core.validar(registro(legadoDescritivo)).length, 0);
    assert.equal(core.validar(registro(legadoMisto)).length, 0);
    assert.equal(core.validar(registro(legadoComBranco)).length, 0);
    assert.equal(core.validar(registro('{"agrupamento":{"equipeA":true}}')).length, 0);
    assert.equal(core.validar(registro('{"Soldador":"dois"}')).length, 0);

    const previa = core.prepararPreviaImportacao(
        payloadImportacao({ descricao: 'Frente norte', ativo: true, obs: '', nota: null }),
        [],
        AGENTES,
        GHES
    );
    assert.equal(previa.ok, true, previa.erros.join(' | '));
});

test('validar e a prévia de importação aceitam quantidade em string numérica inteira', () => {
    const { core } = ambiente();
    const registro = json => exposicaoBase({ dados: { cargos_funcoes_json: json } });

    assert.equal(core.validar(registro('[{"cargo":"Operador","quantidade":"2"}]')).length, 0);
    assert.equal(core.validar(registro('[{"cargo":"Operador","quantidade":"0"}]')).length, 0);
    assert.equal(core.validar(registro('[{"cargo":"Operador","quantidade":" 2 "}]')).length, 0);
    assert.deepEqual(
        JSON.parse(JSON.stringify(core.normalizarCargosFuncoes('[{"cargo":"Operador","quantidade":"2"}]'))),
        [{ cargo: 'Operador', quantidade: 2 }]
    );

    assert.ok(core.validar(registro('[{"cargo":"Operador","quantidade":"-1"}]')).some(m => /quantidade exposta/i.test(m)));
    assert.ok(core.validar(registro('[{"cargo":"Operador","quantidade":"1.5"}]')).some(m => /quantidade exposta/i.test(m)));
    assert.ok(core.validar(registro('[{"cargo":"Operador","quantidade":"dois"}]')).some(m => /quantidade exposta/i.test(m)));

    const previaOk = core.prepararPreviaImportacao(
        payloadImportacao('[{"cargo":"Operador","quantidade":"2"}]'),
        [],
        AGENTES,
        GHES
    );
    assert.equal(previaOk.ok, true, previaOk.erros.join(' | '));

    const previaRuim = core.prepararPreviaImportacao(
        payloadImportacao('[{"cargo":"Operador","quantidade":"1.5"}]'),
        [],
        AGENTES,
        GHES
    );
    assert.equal(previaRuim.ok, false);
    assert.ok(previaRuim.erros.some(m => /quantidade exposta/i.test(m)));
});

test('validar rejeita quantidade inválida em objeto, mapa e alias qtd, preservando 0, vazio e JSON legado', () => {
    const { core } = ambiente();
    const registro = json => exposicaoBase({ dados: { cargos_funcoes_json: json } });
    const rejeita = json => core.validar(registro(json)).some(m => /quantidade exposta/i.test(m));
    const aceita = json => assert.equal(core.validar(registro(json)).length, 0, json);

    aceita('[{"cargo":"Operador","qtd":"2"}]');
    aceita('[{"cargo":"Operador","qtd":0}]');
    aceita('[{"cargo":"Operador","quantidade":null}]');
    aceita('[{"cargo":"Operador","quantidade":""}]');
    aceita('{"cargo":"Soldador","quantidade":"4"}');
    aceita('{"funcao":"Vigia","qtd":0}');
    aceita('{"Soldador":4,"Vigia":0,"Auxiliar":null}');
    aceita('{"Soldador":"2"}');
    aceita('{"agrupamento":{"equipeA":true}}');
    aceita('{"descricao":"Frente norte","ativo":true}');
    aceita('{"descricao":"Frente norte","obs":"","nota":null}');
    aceita('');

    assert.equal(rejeita('[{"cargo":"Operador","qtd":-1}]'), true);
    assert.equal(rejeita('[{"cargo":"Operador","qtd":"1.2"}]'), true);
    assert.equal(rejeita('[{"cargo":"Operador","qtd":"abc"}]'), true);
    assert.equal(rejeita('{"cargo":"Soldador","quantidade":-3}'), true);
    assert.equal(rejeita('{"nome":"Vigia","qtd":2.5}'), true);
    assert.equal(rejeita('{"Soldador":-1}'), true);
    assert.equal(rejeita('{"Soldador":1.5}'), true);
    assert.equal(rejeita('{"Soldador":4,"Ajudante":"dois"}'), true);
    assert.equal(rejeita('{"Soldador":"-1"}'), true);

    const previaMapa = core.prepararPreviaImportacao(
        payloadImportacao({ Soldador: -1 }),
        [],
        AGENTES,
        GHES
    );
    assert.equal(previaMapa.ok, false);
    assert.ok(previaMapa.erros.some(m => /quantidade exposta/i.test(m)));

    const previaQtd = core.prepararPreviaImportacao(
        payloadImportacao([{ cargo: 'Operador', qtd: '2' }]),
        [],
        AGENTES,
        GHES
    );
    assert.equal(previaQtd.ok, true, previaQtd.erros.join(' | '));
});
