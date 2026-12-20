const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const raiz = path.resolve(__dirname, '../..');
const codigo = fs.readFileSync(path.join(raiz, 'dashboard/modules/ltcat.js'), 'utf8');

const AGENTES_ETAPA2_24 = [
    { id: 'fisico-ruido', grupo: 'fisico', nome: 'Ruído' },
    { id: 'fisico-calor', grupo: 'fisico', nome: 'Calor' },
    { id: 'fisico-vibracao', grupo: 'fisico', nome: 'Vibração' },
    { id: 'fisico-radiacao-ionizante', grupo: 'fisico', nome: 'Radiação ionizante' },
    { id: 'fisico-radiacao-nao-ionizante', grupo: 'fisico', nome: 'Radiação não ionizante' },
    { id: 'fisico-frio', grupo: 'fisico', nome: 'Frio' },
    { id: 'fisico-umidade', grupo: 'fisico', nome: 'Umidade' },
    { id: 'fisico-pressao', grupo: 'fisico', nome: 'Pressões anormais' },
    { id: 'quimico-poeiras', grupo: 'quimico', nome: 'Poeiras' },
    { id: 'quimico-fumos', grupo: 'quimico', nome: 'Fumos' },
    { id: 'quimico-nevoas', grupo: 'quimico', nome: 'Névoas' },
    { id: 'quimico-gases', grupo: 'quimico', nome: 'Gases' },
    { id: 'quimico-vapores', grupo: 'quimico', nome: 'Vapores' },
    { id: 'biologico-virus', grupo: 'biologico', nome: 'Vírus' },
    { id: 'biologico-bacterias', grupo: 'biologico', nome: 'Bactérias' },
    { id: 'biologico-fungos', grupo: 'biologico', nome: 'Fungos' },
    { id: 'biologico-parasitas', grupo: 'biologico', nome: 'Parasitas' },
    { id: 'ergonomico-postura', grupo: 'ergonomico', nome: 'Postura de trabalho' },
    { id: 'ergonomico-levantamento', grupo: 'ergonomico', nome: 'Levantamento e transporte de carga' },
    { id: 'ergonomico-repetitividade', grupo: 'ergonomico', nome: 'Repetitividade' },
    { id: 'acidente-maquinas', grupo: 'acidente', nome: 'Máquinas e equipamentos' },
    { id: 'acidente-queda', grupo: 'acidente', nome: 'Queda' },
    { id: 'acidente-eletrico', grupo: 'acidente', nome: 'Eletricidade' },
    { id: 'psicossocial-organizacao', grupo: 'psicossocial', nome: 'Organização do trabalho' }
];

const AGENTES_FASE2 = [
    ...AGENTES_ETAPA2_24,
    { id: 'acidente-altura', grupo: 'acidente', nome: 'Trabalho em altura (> 2 m)' },
    { id: 'fisico-vibracao-mb', grupo: 'fisico', nome: 'Vibração de mãos e braços (VMB)' }
];

const GHE_CATALOGO = [
    { id: 'G08', nome: 'Ruído ocupacional' },
    { id: 'G27', nome: 'Vibração de corpo inteiro' }
];

function criarAmbiente(op = {}) {
    const controlesRoot = new Map();
    const listaContainer = { innerHTML: '' };
    const root = {
        _html: '',
        onclick: null,
        get innerHTML() { return this._html; },
        set innerHTML(v) {
            this._html = v;
            controlesRoot.clear();
            for (const sel of ['[data-ltcat-busca]', '[data-ltcat-filtro]', '[data-ltcat-filtro-doc]', '[data-ltcat-filtro-ghe]']) {
                controlesRoot.set(sel, {
                    value: '',
                    _listeners: {},
                    addEventListener(tipo, fn) { (this._listeners[tipo] ||= []).push(fn); },
                    disparar(tipo, valor) {
                        if (valor !== undefined) this.value = valor;
                        (this._listeners[tipo] || []).forEach(fn => fn({ target: this }));
                    }
                });
            }
            controlesRoot.set('[data-ltcat-lista]', listaContainer);
        },
        querySelector(sel) {
            return controlesRoot.get(sel) || null;
        }
    };

    const form = {
        onsubmit: null,
        _listeners: {},
        addEventListener(tipo, fn) { (this._listeners[tipo] ||= []).push(fn); },
        prepend() {},
        querySelectorAll: () => []
    };
    const erroEl = { textContent: '' };
    const importEls = {
        '#ltcat-import-json': {
            value: '', disabled: false, readOnly: false, _listeners: {},
            addEventListener(tipo, fn) { (this._listeners[tipo] ||= []).push(fn); },
            dispatch(tipo) { (this._listeners[tipo] || []).forEach(fn => fn({ target: this })); }
        },
        '#ltcat-import-resultado': { innerHTML: '' },
        '[data-ltcat="importar-piloto"]': { onclick: null, disabled: false },
        '[data-ltcat="importar-piloto-pendencias"]': { onclick: null, disabled: false },
        '[data-ltcat="importar-previa"]': { onclick: null, disabled: false },
        '[data-ltcat="importar-gravar"]': { onclick: null, disabled: true, style: { opacity: '0.5' }, textContent: 'Gravar registros' }
    };

    // Estado DOM simulado do editor de cargos no dialog
    let cargosDom = null;
    function inicializarCargosDom(html) {
        if (!html.includes('data-cargos-editor')) { cargosDom = null; return; }
        const hiddenMatch = html.match(/<input type="hidden" name="cargos_funcoes_json" value="([^"]*)"/);
        const desescapar = s => String(s || '')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&amp;/g, '&');
        const hidden = { value: hiddenMatch ? desescapar(hiddenMatch[1]) : '' };
        let temAviso = html.includes('data-cargo-aviso-legado');
        const linhas = [];
        const regexLinha = /data-cargo-nome value="([^"]*)"[\s\S]*?data-cargo-qtd value="([^"]*)"/g;
        let m;
        while ((m = regexLinha.exec(html)) !== null) {
            linhas.push(criarLinhaDom(desescapar(m[1]), desescapar(m[2])));
        }
        function criarLinhaDom(nomeVal = '', qtdVal = '') {
            const inputNome = { value: nomeVal, closest: sel => (sel === '[data-cargos-editor]' ? wrap : sel === '[data-cargo-linha]' ? linhaObj : null), focus() {} };
            const inputQtd = { value: qtdVal, closest: sel => (sel === '[data-cargos-editor]' ? wrap : sel === '[data-cargo-linha]' ? linhaObj : null) };
            const btnRem = {
                disabled: false,
                closest(sel) {
                    if (sel === '[data-cargo-remover]') return btnRem;
                    if (sel === '[data-cargo-linha]') return linhaObj;
                    if (sel === '[data-cargos-editor]') return wrap;
                    return null;
                }
            };
            const linhaObj = {
                inputNome,
                inputQtd,
                btnRem,
                querySelector(sel) {
                    if (sel === '[data-cargo-nome]') return inputNome;
                    if (sel === '[data-cargo-qtd]') return inputQtd;
                    if (sel === '[data-cargo-remover]') return btnRem;
                    return null;
                },
                remove() {
                    const idx = linhas.indexOf(linhaObj);
                    if (idx !== -1) linhas.splice(idx, 1);
                }
            };
            return linhaObj;
        }
        const listaEl = {
            insertAdjacentHTML(_pos, frag) {
                const matchFrag = frag.match(/data-cargo-nome value="([^"]*)"[\s\S]*?data-cargo-qtd value="([^"]*)"/);
                linhas.push(criarLinhaDom(matchFrag ? desescapar(matchFrag[1]) : '', matchFrag ? desescapar(matchFrag[2]) : ''));
            }
        };
        const avisoObj = { remove() { temAviso = false; } };
        const btnAdd = {
            disabled: false,
            closest: sel => (sel === '[data-cargo-adicionar]' ? btnAdd : sel === '[data-cargos-editor]' ? wrap : null)
        };
        const wrap = {
            hidden,
            linhas,
            btnAdd,
            temAviso: () => temAviso,
            querySelector(sel) {
                if (sel === 'input[name="cargos_funcoes_json"]') return hidden;
                if (sel === '[data-cargo-aviso-legado]') return temAviso ? avisoObj : null;
                if (sel === '[data-cargos-lista]') return listaEl;
                if (sel === '[data-cargo-nome]') return linhas[0]?.inputNome || null;
                return null;
            },
            querySelectorAll(sel) {
                if (sel === '[data-cargo-linha]') return [...linhas];
                return [];
            }
        };
        cargosDom = wrap;
    }

    const dialog = {
        className: '',
        open: false,
        _html: '',
        _listeners: {},
        get innerHTML() { return this._html; },
        set innerHTML(v) { this._html = v; inicializarCargosDom(v); },
        addEventListener(tipo, fn) { (this._listeners[tipo] ||= []).push(fn); },
        disparar(tipo, ev) { (this._listeners[tipo] || []).forEach(fn => fn(ev)); },
        close() { this.open = false; },
        showModal() { this.open = true; },
        querySelector(sel) {
            if (sel === 'form') return form;
            if (sel === '[data-erro]') return erroEl;
            if (importEls[sel]) return importEls[sel];
            if (sel === '[data-cargos-editor]') return cargosDom;
            if (sel === '[data-cargos-lista]') return cargosDom?.querySelector('[data-cargos-lista]') || null;
            if (sel === '[data-cargo-aviso-legado]') return cargosDom?.querySelector('[data-cargo-aviso-legado]') || null;
            if (sel === '[data-cargo-nome]') return cargosDom?.querySelector('[data-cargo-nome]') || null;
            if (sel === '[name="cargos_funcoes_json"]') return cargosDom?.hidden || null;
            return null;
        },
        querySelectorAll: () => []
    };

    const requests = [];
    const impressoes = [];
    const alertasModal = [];
    let session = op.session === undefined ? { user: { id: 'uid-local' }, access_token: 'token-local' } : op.session;
    let listenerAuth = null;
    const formValues = op.formValues || {};

    const sandbox = {
        console, URL, Date, Intl, JSON, Object, Array, String, Number, Set, Map, Math, Error,
        confirm: op.confirm || (() => true),
        alert: msg => { alertasModal.push(msg); },
        abrirDocumentoHtmlParaImpressao: (html, titulo) => { impressoes.push({ html, titulo }); },
        FormData: class {
            constructor() {}
            get(k) {
                if (k === 'cargos_funcoes_json' && cargosDom && formValues[k] === undefined) {
                    return cargosDom.hidden.value;
                }
                return formValues[k] !== undefined ? formValues[k] : '';
            }
        },
        document: {
            getElementById: id => (id === 'page-ltcat' ? root : null),
            body: { appendChild() {} },
            createElement: tag => (tag === 'dialog' ? dialog : {})
        },
        SUPABASE_URL: 'https://local.invalid',
        SUPABASE_KEY: 'chave-local',
        localStorage: op.localStorage,
        sbAuth: {
            auth: {
                getSession: async () => ({ data: { session } }),
                onAuthStateChange(fn) { listenerAuth = fn; return {}; }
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
        controlesRoot,
        listaContainer,
        dialog,
        form,
        erroEl,
        importEls,
        getCargosDom: () => cargosDom,
        requests,
        impressoes,
        alertasModal,
        trocarSessao(novaSessao) {
            session = novaSessao;
            if (listenerAuth) listenerAuth(novaSessao ? 'SIGNED_IN' : 'SIGNED_OUT', novaSessao);
        }
    };
}

const docBase = (extra = {}) => ({
    id: 'doc-1',
    tipo: 'documento',
    titulo: 'LTCAT Central COP',
    status: 'Rascunho',
    prioridade: 'Média',
    versao: 1,
    dados: {},
    ...extra
});
const plain = v => JSON.parse(JSON.stringify(v));

// ── 1. Leitura e hidratação de ltcat_medicoes ─────────────────────────

test('Item 1: mesclarMedicoes hidrata exposições distinguindo zero numérico de não informado e preserva mocks vazios', () => {
    const { core } = criarAmbiente();
    const rows = [
        docBase(),
        { id: 'exp-1', tipo: 'exposicao', titulo: 'Ruído britador', dados: { local: 'Britagem' } },
        { id: 'exp-zero', tipo: 'exposicao', titulo: 'Dosimetria zero', dados: {} },
        { id: 'exp-vazia', tipo: 'exposicao', titulo: 'Sem valor medido', dados: { medicao_valor: 'antigo' } },
        { id: 'exp-preservada', tipo: 'exposicao', titulo: 'Sem linha em ltcat_medicoes', dados: { medicao_valor: '81.2', medicao_unidade: 'dB(A)' } }
    ];
    const medicoes = [
        {
            registro_id: 'exp-1',
            valor_informado: true,
            valor_numerico: 87.4,
            unidade: 'dB(A)',
            parametro: 'NHO-01',
            tecnica: 'Dosimetria de ruído',
            instrumento: 'Dosímetro digital',
            numero_serie: 'SN-9901',
            certificado: 'CERT-2026-01',
            validade_calibracao: '2027-05-10',
            nivel_acao: '80 dB(A)',
            limite_tolerancia: '85 dB(A)'
        },
        {
            registro_id: 'exp-zero',
            valor_informado: true,
            valor_numerico: 0,
            unidade: 'ppm',
            parametro: 'ACGIH'
        },
        {
            registro_id: 'exp-vazia',
            valor_informado: false,
            valor_numerico: null,
            unidade: null,
            instrumento: 'Bomba gravimétrica'
        }
    ];

    core.mesclarMedicoes(rows, medicoes);

    assert.equal(rows[1].dados.medicao_valor, '87.4');
    assert.equal(rows[1].dados.medicao_unidade, 'dB(A)');
    assert.equal(rows[1].dados.medicao_parametro, 'NHO-01');
    assert.equal(rows[1].dados.medicao_tecnica, 'Dosimetria de ruído');
    assert.equal(rows[1].dados.medicao_instrumento, 'Dosímetro digital');
    assert.equal(rows[1].dados.medicao_serie, 'SN-9901');
    assert.equal(rows[1].dados.medicao_certificado, 'CERT-2026-01');
    assert.equal(rows[1].dados.medicao_validade, '2027-05-10');
    assert.equal(rows[1].dados.nivel_acao, '80 dB(A)');
    assert.equal(rows[1].dados.limite_tolerancia, '85 dB(A)');

    // Zero informado permanece '0' (nunca vazio)
    assert.equal(rows[2].dados.medicao_valor, '0');
    assert.equal(rows[2].dados.medicao_unidade, 'ppm');

    // valor_informado: false sem valor numérico mantém '' (não informado)
    assert.equal(rows[3].dados.medicao_valor, '');
    assert.equal(rows[3].dados.medicao_instrumento, 'Bomba gravimétrica');
    assert.equal(rows[3].dados.medicao_unidade, undefined);

    // Exposição sem linha correspondente ou quando medicoes = [] preserva r.dados
    assert.equal(rows[4].dados.medicao_valor, '81.2');
    core.mesclarMedicoes(rows, []);
    assert.equal(rows[4].dados.medicao_valor, '81.2');
});

test('Item 1: carregar() só consulta ltcat_medicoes quando etapa2=true e há exposição; falha de leitura avisa e preserva r.dados', async () => {
    // Caso A: apenas documentos -> NÃO consulta ltcat_medicoes
    const aSemExp = criarAmbiente({
        fetch: async url => ({
            ok: true,
            json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) return [docBase()];
                if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                return [];
            }
        })
    });
    await aSemExp.sandbox.renderLtcatPanel();
    assert.equal(aSemExp.requests.some(r => r.url.includes('ltcat_medicoes')), false);

    // Caso B: com exposição e etapa2=true -> consulta ltcat_medicoes e hidrata na tela/formulário
    const aComExp = criarAmbiente({
        fetch: async url => ({
            ok: true,
            json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) {
                    return [docBase(), { id: 'e1', tipo: 'exposicao', titulo: 'Exp Ruído', status: 'Rascunho', prioridade: 'Média', documento_id: 'doc-1', agente_id: 'fisico-ruido', dados: {} }];
                }
                if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                if (url.includes('ltcat_medicoes')) {
                    return [{ registro_id: 'e1', valor_informado: true, valor_numerico: 91.5, unidade: 'dB(A)', parametro: 'NHO-01', certificado: 'RBC-77', nivel_acao: '80 dB(A)', limite_tolerancia: '85 dB(A)' }];
                }
                return [];
            }
        })
    });
    await aComExp.sandbox.renderLtcatPanel();
    assert.equal(aComExp.requests.some(r => r.url.includes('ltcat_medicoes')), true);
    const expCarregada = aComExp.state().rows.find(r => r.id === 'e1');
    assert.equal(expCarregada.dados.medicao_valor, '91.5');
    assert.equal(expCarregada.dados.medicao_certificado, 'RBC-77');

    // Caso C: falha 404/42P01 em ltcat_medicoes avisa, preserva r.dados e marca medições como não carregadas
    const aDegradado = criarAmbiente({
        fetch: async url => {
            if (url.includes('ltcat_medicoes')) return { ok: false, status: 404, json: async () => ({ code: '42P01' }) };
            return {
                ok: true,
                json: async () => {
                    if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                    if (url.includes('ltcat_registros')) return [{ id: 'e2', tipo: 'exposicao', titulo: 'Exp Legada', status: 'Rascunho', prioridade: 'Média', dados: { medicao_valor: '79.0' } }];
                    if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                    return [];
                }
            };
        }
    });
    await aDegradado.sandbox.renderLtcatPanel();
    assert.equal(aDegradado.state().erro, '');
    assert.equal(aDegradado.state().medicoesCarregadas, false);
    assert.match(aDegradado.state().aviso, /Não foi possível carregar as medições técnicas/);
    assert.equal(aDegradado.state().rows[0].dados.medicao_valor, '79.0');
});

// ── 2. Detecção explícita da Migração da Fase 2 e degradação segura ──

test('Item 2: detectarFase2 identifica corretamente bancos Etapa 1, Etapa 2 pura, Fase 2 ativa e mocks sintéticos', () => {
    const { core } = criarAmbiente();
    assert.equal(core.detectarFase2(false, [], AGENTES_FASE2, []), false);

    // Linha real PostgREST (possui criado_em) sem colunas Fase 2 vs com colunas Fase 2
    assert.equal(core.detectarFase2(true, [{ id: '1', criado_em: '2026-12-18T00:00:00Z', titulo: 'Doc' }], AGENTES_FASE2, []), false);
    assert.equal(core.detectarFase2(true, [{ id: '1', criado_em: '2026-12-20T00:00:00Z', tipo_avaliacao: null }], AGENTES_ETAPA2_24, []), true);

    // Medições reais PostgREST (possui valor_informado) sem vs com nivel_acao
    assert.equal(core.detectarFase2(true, [], AGENTES_ETAPA2_24, [{ registro_id: 'e1', valor_informado: false }]), false);
    assert.equal(core.detectarFase2(true, [], AGENTES_ETAPA2_24, [{ registro_id: 'e1', valor_informado: false, nivel_acao: null }]), true);

    // Banco sem registros: catálogo de 24 agentes da Etapa 2 -> false; catálogo com IDs da Fase 2 -> true
    assert.equal(core.detectarFase2(true, [], AGENTES_ETAPA2_24, []), false);
    assert.equal(core.detectarFase2(true, [], AGENTES_FASE2, []), true);

    // Mocks sintéticos curtos/vazios com etapa2=true -> true
    assert.equal(core.detectarFase2(true, [], [], []), true);
    assert.equal(core.detectarFase2(true, [{ id: 'd1', titulo: 'Mock' }], [{ id: 'fisico-ruido', grupo: 'fisico', nome: 'Ruído' }], []), true);
});

test('Item 2: quando etapa2=true e state.fase2=false, exibe aviso, oculta importador/campos Fase 2 e salvar omite chaves Fase 2', async () => {
    const payloadsRpc = [];
    const docEtapa2 = { id: 'd1', tipo: 'documento', titulo: 'Doc Etapa 2', status: 'Rascunho', prioridade: 'Média', versao: 1, criado_em: '2026-12-18T10:00:00Z', dados: { codigo: 'LT-01' } };
    const expEtapa2 = { id: 'e1', tipo: 'exposicao', titulo: 'Exp Etapa 2', status: 'Rascunho', prioridade: 'Média', versao: 1, documento_id: 'd1', criado_em: '2026-12-18T10:00:00Z', dados: { local: 'Oficina' } };

    const a = criarAmbiente({
        formValues: {
            titulo: 'Exp Etapa 2 Editada',
            status: 'Rascunho',
            prioridade: 'Alta',
            documento_id: 'd1',
            agente_id: 'fisico-ruido',
            local: 'Oficina Mecânica',
            medicao_valor: '84.2',
            medicao_unidade: 'dB(A)',
            // Mesmo se um valor Fase 2 viesse no FormData, salvar() não deve enviá-lo quando state.fase2 === false
            empresa_razao: 'Não enviar',
            tipo_avaliacao: 'quantitativa',
            epi_eficaz: 'sim',
            nivel_acao: '80 dB(A)',
            limite_tolerancia: '85 dB(A)',
            cargos_funcoes_json: '[{"cargo":"Mecânico","quantidade":2}]'
        },
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => [docEtapa2, expEtapa2] };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_ETAPA2_24 };
            if (url.includes('ltcat_medicoes')) return { ok: true, json: async () => [] };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                const body = JSON.parse(opts.body);
                payloadsRpc.push(body);
                // Simula o SQL da Etapa 2 pura que levanta CAMPO_INVALIDO para qualquer chave da Fase 2
                for (const k of Object.keys(body.p_registro.dados)) {
                    if (a.core.CAMPOS_COLUNA_FASE2.includes(k)) {
                        return { ok: false, status: 400, json: async () => ({ code: '22023', message: 'CAMPO_INVALIDO' }) };
                    }
                }
                return { ok: true, json: async () => ({ ...expEtapa2, versao: 2, titulo: body.p_registro.titulo, dados: body.p_registro.dados }) };
            }
            return { ok: true, json: async () => [] };
        }
    });

    await a.sandbox.renderLtcatPanel();
    assert.equal(a.state().etapa2, true);
    assert.equal(a.state().fase2, false);
    assert.match(a.root.innerHTML, /A migração da Fase 2 ainda não está ativa neste banco/);
    assert.doesNotMatch(a.root.innerHTML, /Importar lote \(prévia\)/);

    // Formulário de documento oculta seções exclusivas da Fase 2
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'd1' }, disabled: false } : null) } });
    assert.match(a.dialog.innerHTML, /Identificação/);
    assert.doesNotMatch(a.dialog.innerHTML, /Dados da empresa/);
    assert.doesNotMatch(a.dialog.innerHTML, /Avaliação e conclusão/);
    assert.doesNotMatch(a.dialog.innerHTML, /Origem da importação/);
    assert.doesNotMatch(a.dialog.innerHTML, /name="empresa_razao"/);

    // Formulário de exposição oculta Controles e danos, Origem da importação, nivel_acao e limite_tolerancia
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e1' }, disabled: false } : null) } });
    assert.match(a.dialog.innerHTML, /Medição técnica/);
    assert.match(a.dialog.innerHTML, /name="medicao_valor"/);
    assert.doesNotMatch(a.dialog.innerHTML, /Controles e danos/);
    assert.doesNotMatch(a.dialog.innerHTML, /name="nivel_acao"/);
    assert.doesNotMatch(a.dialog.innerHTML, /name="limite_tolerancia"/);
    assert.doesNotMatch(a.dialog.innerHTML, /name="epi_eficaz"/);

    // Salvar omite todas as chaves de CAMPOS_COLUNA_FASE2 e passa no RPC da Etapa 2
    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.equal(payloadsRpc.length, 1);
    assert.equal(payloadsRpc[0].p_registro.dados.local, 'Oficina Mecânica');
    assert.equal(payloadsRpc[0].p_registro.dados.medicao_valor, '84.2');
    for (const k of a.core.CAMPOS_COLUNA_FASE2) {
        assert.equal(k in payloadsRpc[0].p_registro.dados, false, `chave Fase 2 não deveria ser enviada: ${k}`);
    }
});

test('Item 2: requisicao traduz erro CAMPO_INVALIDO do banco para mensagem clara em português', async () => {
    const a = criarAmbiente({
        formValues: { titulo: 'Doc Teste', status: 'Rascunho', prioridade: 'Média' },
        fetch: async url => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => [docBase()] };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_FASE2 };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                return { ok: false, status: 400, json: async () => ({ code: '22023', message: 'CAMPO_INVALIDO' }) };
            }
            return { ok: true, json: async () => [] };
        }
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'doc-1' }, disabled: false } : null) } });
    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.match(a.erroEl.textContent, /campo não suportado pela migração atual|Fase 2/i);
});

// ── 3. Editor visual estruturado para Cargos e Funções Expostos ──────

test('Item 3: normalizarCargosFuncoes e serializarCargosFuncoes suportam formatos legados e distinguem 0 de null', () => {
    const { core } = criarAmbiente();

    assert.deepEqual(plain(core.normalizarCargosFuncoes('')), []);
    assert.deepEqual(plain(core.normalizarCargosFuncoes('   ')), []);
    assert.deepEqual(plain(core.normalizarCargosFuncoes(null)), []);

    // Array de objetos com cargo, funcao, nome e quantidades 0 vs null
    const l1 = core.normalizarCargosFuncoes(JSON.stringify([
        { cargo: 'Operador de escavadeira', quantidade: 0 },
        { funcao: 'Motorista basculante', quantidade: 5 },
        { nome: 'Sinaleiro', quantidade: null },
        { cargo: 'Encarregado' }
    ]));
    assert.deepEqual(plain(l1), [
        { cargo: 'Operador de escavadeira', quantidade: 0 },
        { cargo: 'Motorista basculante', quantidade: 5 },
        { cargo: 'Sinaleiro', quantidade: null },
        { cargo: 'Encarregado', quantidade: null }
    ]);

    // Array de strings
    assert.deepEqual(plain(core.normalizarCargosFuncoes('["Pedreiro", "Carpinteiro"]')), [
        { cargo: 'Pedreiro', quantidade: null },
        { cargo: 'Carpinteiro', quantidade: null }
    ]);

    // Objeto mapa { Cargo: quantidade }
    assert.deepEqual(plain(core.normalizarCargosFuncoes('{"Soldador": 4, "Vigia": 0, "Auxiliar": null}')), [
        { cargo: 'Soldador', quantidade: 4 },
        { cargo: 'Vigia', quantidade: 0 },
        { cargo: 'Auxiliar', quantidade: null }
    ]);

    // Objeto legado arbitrário não conversível retorna null para preservação segura
    assert.equal(core.normalizarCargosFuncoes('{"setor":{"bloco":[1,2]},"ativo":true}'), null);

    // Serialização preserva 0 e null distintos e retorna '' quando vazio
    assert.equal(core.serializarCargosFuncoes([]), '');
    assert.equal(core.serializarCargosFuncoes([{ cargo: '  ', quantidade: 3 }]), '');
    assert.equal(
        core.serializarCargosFuncoes([
            { cargo: 'Operador', quantidade: 0 },
            { cargo: 'Motorista', quantidade: '' },
            { cargo: 'Ajudante', quantidade: 3 }
        ]),
        '[{"cargo":"Operador","quantidade":0},{"cargo":"Motorista","quantidade":null},{"cargo":"Ajudante","quantidade":3}]'
    );
});

test('Item 3: editor visual de cargos sincroniza hidden em input/adicionar/remover, marca dirty e preserva JSON legado arbitrário até edição', async () => {
    const payloads = [];
    const expComCargos = {
        id: 'e-cargos',
        tipo: 'exposicao',
        titulo: 'Exposição Solda',
        status: 'Rascunho',
        prioridade: 'Média',
        versao: 1,
        documento_id: 'doc-1',
        agente_id: 'fisico-ruido',
        dados: { cargos_funcoes_json: '[{"cargo":"Soldador","quantidade":0}]' }
    };
    const expLegadoArbitrario = {
        id: 'e-legado',
        tipo: 'exposicao',
        titulo: 'Exposição Legada',
        status: 'Rascunho',
        prioridade: 'Média',
        versao: 1,
        documento_id: 'doc-1',
        agente_id: 'fisico-ruido',
        dados: { cargos_funcoes_json: '{"agrupamento":{"equipeA":true}}' }
    };

    const a = criarAmbiente({
        formValues: {
            titulo: 'Exposição Solda',
            status: 'Rascunho',
            prioridade: 'Média',
            documento_id: 'doc-1',
            agente_id: 'fisico-ruido'
        },
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => [docBase(), expComCargos, expLegadoArbitrario] };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_FASE2 };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                const body = JSON.parse(opts.body);
                payloads.push(body);
                return { ok: true, json: async () => ({ ...expComCargos, versao: 2, dados: body.p_registro.dados }) };
            }
            return { ok: true, json: async () => [] };
        }
    });

    await a.sandbox.renderLtcatPanel();

    // 1) Abre exposição com [{"cargo":"Soldador","quantidade":0}]
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e-cargos' }, disabled: false } : null) } });
    assert.match(a.dialog.innerHTML, /data-cargo-nome/);
    assert.match(a.dialog.innerHTML, /data-cargo-qtd/);
    assert.match(a.dialog.innerHTML, /placeholder="Não informado"/);
    assert.match(a.dialog.innerHTML, /data-cargo-adicionar/);

    let domCargos = a.getCargosDom();
    assert.equal(domCargos.linhas.length, 1);
    assert.equal(domCargos.linhas[0].inputNome.value, 'Soldador');
    assert.equal(domCargos.linhas[0].inputQtd.value, '0');

    // Adiciona nova linha com quantidade em branco (não informado -> null)
    a.dialog.disparar('click', { target: domCargos.btnAdd });
    assert.equal(domCargos.linhas.length, 2);
    domCargos.linhas[1].inputNome.value = 'Maçariqueiro';
    domCargos.linhas[1].inputQtd.value = '';
    a.dialog.disparar('input', { target: domCargos.linhas[1].inputNome });

    assert.equal(
        domCargos.hidden.value,
        '[{"cargo":"Soldador","quantidade":0},{"cargo":"Maçariqueiro","quantidade":null}]'
    );

    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.equal(payloads.length, 1);
    assert.equal(
        payloads[0].p_registro.dados.cargos_funcoes_json,
        '[{"cargo":"Soldador","quantidade":0},{"cargo":"Maçariqueiro","quantidade":null}]'
    );

    // 2) Abre exposição com JSON legado arbitrário: exibe aviso e preserva hidden até edição explícita
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e-legado' }, disabled: false } : null) } });
    assert.match(a.dialog.innerHTML, /data-cargo-aviso-legado/);
    domCargos = a.getCargosDom();
    assert.equal(domCargos.hidden.value, '{"agrupamento":{"equipeA":true}}');

    // Sem tocar nos cargos, salvar preserva o JSON legado intacto
    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.equal(payloads[1].p_registro.dados.cargos_funcoes_json, '{"agrupamento":{"equipeA":true}}');
});

// ── 4. Suporte a pendencias[] no Importador Assistido ────────────────

test('Item 4: pilotoG08G27() sem argumentos mantém 3 itens; pilotoComPendencias inclui pendências saneadas e prévia valida pendencias[]', () => {
    const { core } = criarAmbiente();

    // Compatibilidade estrita: pilotoG08G27() sem args retorna apenas { documento, exposicoes } (3 itens)
    const pilotoPadrao = core.pilotoG08G27();
    assert.deepEqual(Object.keys(pilotoPadrao).sort(), ['documento', 'exposicoes']);
    const previaPadrao = core.prepararPreviaImportacao(pilotoPadrao, [], AGENTES_FASE2, GHE_CATALOGO);
    assert.equal(previaPadrao.ok, true);
    assert.equal(previaPadrao.itens.length, 3);

    // Com pendências
    const pilotoPend = core.pilotoComPendencias();
    assert.ok(Array.isArray(pilotoPend.pendencias) && pilotoPend.pendencias.length >= 1);
    const previaPend = core.prepararPreviaImportacao(pilotoPend, [], AGENTES_FASE2, GHE_CATALOGO);
    assert.equal(previaPend.ok, true, previaPend.erros.join('; '));
    assert.equal(previaPend.itens.length, 1 + pilotoPend.exposicoes.length + pilotoPend.pendencias.length);
    assert.ok(previaPend.itens.some(i => i.label === 'Pendência 1'));
    assert.ok(previaPend.pendencias.every(p => p.status === 'Rascunho' && p.tipo === 'pendencia'));

    // Validação de formato inválido em pendencias
    const invalido = core.prepararPreviaImportacao({ ...pilotoPadrao, pendencias: 'nao-lista' }, [], AGENTES_FASE2, GHE_CATALOGO);
    assert.equal(invalido.ok, false);
    assert.ok(invalido.erros.includes('O campo pendencias deve ser uma lista.'));

    // Duplicidade de hash de pendência e ghe_id inválido
    const gheRuim = core.prepararPreviaImportacao({
        documento: pilotoPadrao.documento,
        exposicoes: [],
        pendencias: [{ tipo: 'pendencia', titulo: 'Pendência GHE ruim', ghe_id: 'G999', dados: {} }]
    }, [], AGENTES_FASE2, GHE_CATALOGO);
    assert.equal(gheRuim.ok, false);
    assert.ok(gheRuim.erros.some(e => /Pendência 1: ghe_id/.test(e)));
});

test('Item 4: importarDialog grava lote com pendências, suporta retomada segura e barra conflito de vínculo/hash em pendências', async () => {
    const gravados = [];
    let falharPrimeiraPendencia = true;
    const a = criarAmbiente({
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => gravados };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_FASE2 };
            if (url.includes('ghe_catalogo')) return { ok: true, json: async () => GHE_CATALOGO };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                const { p_registro } = JSON.parse(opts.body);
                if (p_registro.tipo === 'pendencia' && falharPrimeiraPendencia) {
                    falharPrimeiraPendencia = false;
                    return { ok: false, status: 500, json: async () => ({ message: 'erro temporário' }) };
                }
                const salvo = { id: 'id-' + (gravados.length + 1), versao: 1, ...p_registro, importacao_hash: p_registro.dados.importacao_hash };
                gravados.push(salvo);
                return { ok: true, json: async () => salvo };
            }
            return { ok: true, json: async () => [] };
        }
    });

    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'importar' }, disabled: false } : null) } });
    a.importEls['[data-ltcat="importar-piloto-pendencias"]'].onclick();
    await a.importEls['[data-ltcat="importar-previa"]'].onclick();
    assert.equal(a.importEls['[data-ltcat="importar-gravar"]'].disabled, false);

    // 1ª tentativa: grava doc + 2 exposições e falha na 1ª pendência
    await a.importEls['[data-ltcat="importar-gravar"]'].onclick();
    assert.equal(gravados.length, 3);
    assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /Erro:/);

    // Retomada segura: reutiliza doc + 2 exposições e grava as 2 pendências vinculadas ao mesmo docId
    await a.importEls['[data-ltcat="importar-gravar"]'].onclick();
    assert.equal(gravados.length, 5);
    const docSalvo = gravados[0];
    const pendsSalvas = gravados.filter(r => r.tipo === 'pendencia');
    assert.equal(pendsSalvas.length, 2);
    assert.ok(pendsSalvas.every(p => p.documento_id === docSalvo.id));
    assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /2 registro\(s\) gravado\(s\) e 3 já existente\(s\) reutilizado\(s\)/);
});

// ── 5. Seleção de Documento Específico e Dossiê Técnico A4 Enriquecido ──

test('Item 5: htmlDossie e imprimirDossie geram dossiê enriquecido sem JSON cru, escapam XSS e permitem impressão por documento ou filtro', async () => {
    const doc1 = docBase({
        id: 'doc-1',
        titulo: 'LTCAT Britagem <script>alert(1)</script>',
        ghe_id: 'G08',
        dados: {
            codigo: 'LTCAT-2026-01',
            revisao: '02',
            data_avaliacao: '2026-11-10',
            data_elaboracao: '2026-11-15',
            data_emissao: '2026-11-20',
            revisao_programada: '2027-11-20',
            responsavel_tecnico: 'Eng. João',
            registro_profissional: 'CREA-0000',
            abrangencia: 'Planta de britagem primária',
            empresa_razao: 'Consórcio COP',
            empresa_cnpj: '00.000.000/0001-00',
            empresa_cnae: '42.99-5',
            empresa_grau_risco: '4',
            responsaveis_empresa: 'Gestão SST',
            tipo_avaliacao: 'quantitativa',
            conclusao_aposentadoria: 'Conferência técnica manual registrada'
        }
    });
    const doc2 = docBase({ id: 'doc-2', titulo: 'LTCAT Pátio Veículos', dados: { codigo: 'LTCAT-2026-02' } });
    const exp1 = {
        id: 'exp-1',
        tipo: 'exposicao',
        titulo: 'Ruído Britador Primário',
        status: 'Em conferência',
        prioridade: 'Alta',
        versao: 2,
        documento_id: 'doc-1',
        ghe_id: 'G08',
        agente_id: 'fisico-ruido',
        dados: {
            local: 'Praça do britador',
            unidade_local: 'Unidade Norte',
            ambiente_descricao: 'Galpão semiaberto',
            funcao: 'Operador de britador',
            descricao: 'Supervisão de alimentação de rocha',
            fonte: 'Britador de mandíbulas',
            via: 'Auditiva',
            frequencia: 'Habitual e permanente',
            data_avaliacao: '2026-11-10',
            tipo_avaliacao: 'quantitativa',
            metodologia: 'NHO-01 Fundacentro',
            criterio: 'NR-15 Anexo 1',
            medicao_valor: '89.2',
            medicao_unidade: 'dB(A)',
            medicao_parametro: 'NHO-01',
            medicao_tecnica: 'Dosimetria',
            medicao_instrumento: 'Dosímetro',
            medicao_serie: 'SR-10',
            medicao_certificado: 'CERT-88',
            medicao_validade: '2027-06-01',
            nivel_acao: '80 dB(A)',
            limite_tolerancia: '85 dB(A)',
            epi_eficaz: 'sim',
            epc_eficaz: 'nao',
            cargos_funcoes_json: '[{"cargo":"Operador","quantidade":0},{"cargo":"Auxiliar","quantidade":null}]',
            danos_saude: 'PAIR',
            cas_utilizados: 'N/A',
            origem: 'Planilha de campo',
            pagina: '4'
        }
    };
    const pend1 = {
        id: 'pend-1',
        tipo: 'pendencia',
        titulo: 'Validar atenuação NRRsf',
        status: 'Em conferência',
        prioridade: 'Alta',
        documento_id: 'doc-1',
        ghe_id: 'G08',
        dados: {
            responsavel: 'Engenharia',
            prazo: '2026-12-28',
            conferida: 'Não',
            descricao: 'Conferir ficha de EPI',
            criterio: 'CA válido',
            evidencia: 'Pendente de coleta'
        }
    };

    const a = criarAmbiente({
        fetch: async url => ({
            ok: true,
            json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) return [doc1, doc2, exp1, pend1];
                if (url.includes('ghe_catalogo')) return GHE_CATALOGO;
                if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                return [];
            }
        })
    });
    await a.sandbox.renderLtcatPanel();

    // Lista de documentos possui botão individual [data-ltcat="imprimir-doc"]
    assert.match(a.listaContainer.innerHTML, /data-ltcat="imprimir-doc"[^>]*data-id="doc-1"/);

    // Impressão individual do doc-2 imprime somente doc-2
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'imprimir-doc', id: 'doc-2' }, disabled: false } : null) } });
    assert.equal(a.impressoes.length, 1);
    assert.ok(a.impressoes[0].titulo.startsWith('Dossie_LTCAT'));
    assert.ok(a.impressoes[0].html.includes('LTCAT Pátio Veículos'));
    assert.equal(a.impressoes[0].html.includes('LTCAT-2026-01'), false);

    // Com state.filtroDoc = 'doc-1', o botão geral imprimir-dossie imprime apenas doc-1 enriquecido
    a.controlesRoot.get('[data-ltcat-filtro-doc]').disparar('change', 'doc-1');
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'imprimir-dossie' }, disabled: false } : null) } });
    assert.equal(a.impressoes.length, 2);
    const htmlDoc1 = a.impressoes[1].html;
    assert.equal(htmlDoc1.includes('LTCAT Pátio Veículos'), false);
    assert.ok(htmlDoc1.includes('DOSSIÊ PREPARATÓRIO DE CONFERÊNCIA TÉCNICA — Não constitui laudo LTCAT assinado, enquadramento legal automático ou envio ao eSocial. Campos não exibidos ou marcados como não informado não indicam ausência de exposição.'));
    assert.ok(htmlDoc1.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.equal(htmlDoc1.includes('<script>alert(1)</script>'), false);
    assert.ok(htmlDoc1.includes('G08 — Ruído ocupacional'));
    assert.ok(htmlDoc1.includes('Ruído (Físico)'));
    assert.ok(htmlDoc1.includes('EPI eficaz:</strong> Sim'));
    assert.ok(htmlDoc1.includes('EPC eficaz:</strong> Não'));
    assert.ok(htmlDoc1.includes('Operador (quantidade: 0); Auxiliar (quantidade: não informado)'));
    assert.equal(htmlDoc1.includes('[{"cargo"'), false, 'não deve exibir JSON cru de cargos no dossiê');
    assert.ok(htmlDoc1.includes('Conclusões:'));
    assert.ok(htmlDoc1.includes('Validar atenuação NRRsf'));

    // Dentro do diálogo de consulta/edição de documento existente há botão imprimir-doc funcional
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'doc-1' }, disabled: false } : null) } });
    assert.match(a.dialog.innerHTML, /data-ltcat="imprimir-doc" data-id="doc-1"/);
    const btnImpDialog = { dataset: { ltcat: 'imprimir-doc', id: 'doc-1' }, disabled: false, closest: sel => (sel === '[data-ltcat="imprimir-doc"]' ? btnImpDialog : null) };
    a.dialog.disparar('click', { target: btnImpDialog });
    assert.equal(a.impressoes.length, 3);
});

// ── 6. Avaliações Qualitativas no quadro porGheAgente ────────────────

test('Item 6: porGheAgente não conta avaliação qualitativa como semMedicao, contabiliza qualitativas e resolve nome do agente no catálogo', async () => {
    const rows = [
        docBase(),
        { id: 'e-qual', tipo: 'exposicao', titulo: 'Vibração VCI', status: 'Rascunho', prioridade: 'Média', ghe_id: 'G27', agente_id: 'fisico-vibracao', dados: { tipo_avaliacao: 'qualitativa', medicao_valor: '' } },
        { id: 'e-quant-sem', tipo: 'exposicao', titulo: 'Ruído sem valor', status: 'Rascunho', prioridade: 'Média', ghe_id: 'G08', agente_id: 'fisico-ruido', dados: { tipo_avaliacao: 'quantitativa', medicao_valor: '' } },
        { id: 'e-quant-com', tipo: 'exposicao', titulo: 'Ruído medido', status: 'Rascunho', prioridade: 'Média', ghe_id: 'G08', agente_id: 'fisico-ruido', dados: { tipo_avaliacao: 'quantitativa', medicao_valor: '86.0' } }
    ];
    const a = criarAmbiente({
        fetch: async url => ({
            ok: true,
            json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) return rows;
                if (url.includes('ghe_catalogo')) return GHE_CATALOGO;
                if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                return [];
            }
        })
    });

    const grupos = a.core.porGheAgente(rows, GHE_CATALOGO, AGENTES_FASE2);
    const g27 = grupos.find(g => g.ghe === 'Vibração de corpo inteiro');
    const g08 = grupos.find(g => g.ghe === 'Ruído ocupacional');

    assert.deepEqual(plain(g27), { ghe: 'Vibração de corpo inteiro', agente: 'Vibração', quantidade: 1, semMedicao: 0, qualitativas: 1 });
    assert.deepEqual(plain(g08), { ghe: 'Ruído ocupacional', agente: 'Ruído', quantidade: 2, semMedicao: 1, qualitativas: 0 });

    await a.sandbox.renderLtcatPanel();
    assert.match(a.root.innerHTML, /1 qualitativa\(s\)/);
});

// ── 7. Filtros por Documento, por GHE e Busca Ampliada ───────────────

test('Item 7: filtros por documento vinculado, por GHE (incluindo __sem_ghe__), busca ampliada e limpeza ao trocar sessão', async () => {
    const registros = [
        docBase({ id: 'doc-a', titulo: 'Laudo Unidade A', ghe_id: 'G08', dados: { codigo: 'COD-ALFA-01', responsavel_tecnico: 'Dra. Helena' } }),
        docBase({ id: 'doc-b', titulo: 'Laudo Unidade B', ghe_id: '', dados: { codigo: 'COD-BETA-02', responsavel_tecnico: 'Dr. Marcos' } }),
        { id: 'exp-a', tipo: 'exposicao', titulo: 'Frente Escavação', status: 'Rascunho', prioridade: 'Média', versao: 1, documento_id: 'doc-a', ghe_id: 'G08', agente_id: 'fisico-vibracao-mb', dados: { funcao: 'Marteleteiro', local: 'Talude Sul' } },
        { id: 'exp-b', tipo: 'exposicao', titulo: 'Frente Almoxarifado', status: 'Rascunho', prioridade: 'Média', versao: 1, documento_id: 'doc-b', ghe_id: '', agente_id: 'fisico-ruido', dados: { funcao: 'Almoxarife', local: 'Galpão Central' } },
        { id: 'pend-a', tipo: 'pendencia', titulo: 'Checar horímetro', status: 'Rascunho', prioridade: 'Alta', versao: 1, documento_id: 'doc-a', ghe_id: 'G27', dados: { responsavel: 'Carlos Técnico' } }
    ];

    const a = criarAmbiente({
        fetch: async url => ({
            ok: true,
            json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) return registros;
                if (url.includes('ghe_catalogo')) return GHE_CATALOGO;
                if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                return [];
            }
        })
    });

    await a.sandbox.renderLtcatPanel();
    assert.match(a.root.innerHTML, /aria-label="Filtrar documento" data-ltcat-filtro-doc/);
    assert.match(a.root.innerHTML, /aria-label="Filtrar GHE" data-ltcat-filtro-ghe/);
    assert.match(a.root.innerHTML, /value="__sem_ghe__"\s*>Sem GHE vinculado/);

    // Busca ampliada em Documentos por código e por responsável técnico
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', 'COD-BETA-02');
    assert.match(a.listaContainer.innerHTML, /Laudo Unidade B/);
    assert.doesNotMatch(a.listaContainer.innerHTML, /Laudo Unidade A/);

    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', 'Dra. Helena');
    assert.match(a.listaContainer.innerHTML, /Laudo Unidade A/);
    assert.doesNotMatch(a.listaContainer.innerHTML, /Laudo Unidade B/);
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', '');

    // Muda para aba Exposições
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'aba', tipo: 'exposicao' }, disabled: false } : null) } });

    // Filtro por documento vinculado
    a.controlesRoot.get('[data-ltcat-filtro-doc]').disparar('change', 'doc-a');
    assert.match(a.listaContainer.innerHTML, /Frente Escavação/);
    assert.doesNotMatch(a.listaContainer.innerHTML, /Frente Almoxarifado/);
    a.controlesRoot.get('[data-ltcat-filtro-doc]').disparar('change', '');

    // Filtro por GHE = __sem_ghe__
    a.controlesRoot.get('[data-ltcat-filtro-ghe]').disparar('change', '__sem_ghe__');
    assert.match(a.listaContainer.innerHTML, /Frente Almoxarifado/);
    assert.doesNotMatch(a.listaContainer.innerHTML, /Frente Escavação/);

    // Filtro por GHE específico + busca por nome do agente no catálogo ("mãos e braços") e por função ("Marteleteiro")
    a.controlesRoot.get('[data-ltcat-filtro-ghe]').disparar('change', 'G08');
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', 'mãos e braços');
    assert.match(a.listaContainer.innerHTML, /Frente Escavação/);
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', 'Marteleteiro');
    assert.match(a.listaContainer.innerHTML, /Frente Escavação/);

    // Busca por nome do GHE no catálogo ("Vibração de corpo inteiro") e por responsável na aba Pendências
    a.controlesRoot.get('[data-ltcat-filtro-ghe]').disparar('change', '');
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', '');
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'aba', tipo: 'pendencia' }, disabled: false } : null) } });
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', 'Vibração de corpo inteiro');
    assert.match(a.listaContainer.innerHTML, /Checar horímetro/);
    a.controlesRoot.get('[data-ltcat-busca]').disparar('input', 'Carlos Técnico');
    assert.match(a.listaContainer.innerHTML, /Checar horímetro/);

    // Limpeza ao deslogar / trocar sessão zera filtroDoc e filtroGhe
    a.state().filtroDoc = 'doc-a';
    a.state().filtroGhe = 'G08';
    a.trocarSessao(null);
    assert.equal(a.state().filtroDoc, '');
    assert.equal(a.state().filtroGhe, '');
});

test('Complementar: remover todas as linhas de cargo limpa hidden para string vazia e bloqueia quantidade negativa; conflito de hash em pendência aborta gravação', async () => {
    // 1) Remoção de linha no editor de cargos + rejeição de quantidade negativa
    const exp = {
        id: 'e-rem',
        tipo: 'exposicao',
        titulo: 'Exp Remoção',
        status: 'Rascunho',
        prioridade: 'Média',
        versao: 1,
        documento_id: 'doc-1',
        agente_id: 'fisico-ruido',
        dados: { cargos_funcoes_json: '[{"cargo":"Operador","quantidade":2}]' }
    };
    const a = criarAmbiente({
        formValues: { titulo: 'Exp Remoção', status: 'Rascunho', prioridade: 'Média', documento_id: 'doc-1', agente_id: 'fisico-ruido' },
        fetch: async url => ({
            ok: true,
            json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) return [docBase(), exp];
                if (url.includes('ltcat_agentes')) return AGENTES_FASE2;
                return [];
            }
        })
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e-rem' }, disabled: false } : null) } });
    const domCargos = a.getCargosDom();
    assert.equal(domCargos.linhas.length, 1);

    // Quantidade negativa é rejeitada em validar()
    domCargos.linhas[0].inputQtd.value = '-3';
    a.dialog.disparar('input', { target: domCargos.linhas[0].inputQtd });
    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.match(a.erroEl.textContent, /quantidade exposta/i);

    // Remover a linha deixa hidden === '' (não informado)
    a.dialog.disparar('click', { target: domCargos.linhas[0].btnRem });
    assert.equal(domCargos.linhas.length, 0);
    assert.equal(domCargos.hidden.value, '');

    // 2) Conflito de hash de pendência na retomada do importador aborta antes de gravar
    const pilotoPend = a.core.pilotoComPendencias();
    const docHash = pilotoPend.documento.dados.importacao_hash;
    const pendHash = pilotoPend.pendencias[0].dados.importacao_hash;
    let registrosServidor = [];
    let chamadasRpc = 0;
    const b = criarAmbiente({
        fetch: async url => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => registrosServidor };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_FASE2 };
            if (url.includes('ghe_catalogo')) return { ok: true, json: async () => GHE_CATALOGO };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                chamadasRpc++;
                return { ok: true, json: async () => ({ id: 'nao-gravar' }) };
            }
            return { ok: true, json: async () => [] };
        }
    });
    await b.sandbox.renderLtcatPanel();
    b.root.onclick({ target: { closest: sel => (sel === '[data-ltcat]' ? { dataset: { ltcat: 'importar' }, disabled: false } : null) } });
    b.importEls['[data-ltcat="importar-piloto-pendencias"]'].onclick();
    await b.importEls['[data-ltcat="importar-previa"]'].onclick();
    registrosServidor = [
        { id: 'doc-atual', tipo: 'documento', importacao_hash: docHash, dados: { importacao_hash: docHash } },
        { id: 'pend-alheia', tipo: 'pendencia', documento_id: 'outro-documento', importacao_hash: pendHash, dados: { importacao_hash: pendHash } }
    ];
    await b.importEls['[data-ltcat="importar-gravar"]'].onclick();
    assert.equal(chamadasRpc, 0);
    assert.match(b.importEls['#ltcat-import-resultado'].innerHTML, /Conflito.*pendência.*outro-documento/);

    // 3) Segurança estática do módulo
    assert.doesNotMatch(codigo, /window\.open\s*\(/);
    assert.doesNotMatch(codigo, /60,40|55\.623|024\.936/);
});
