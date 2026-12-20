const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const raiz = path.resolve(__dirname, '../..');
const codigo = fs.readFileSync(path.join(raiz, 'dashboard/modules/ltcat.js'), 'utf8');
const sql = fs.readFileSync(path.join(raiz, 'supabase/migrations/20261220003000_ltcat_fase2.sql'), 'utf8');

const AGENTES_CATALOGO = [
    { id: 'fisico-ruido', grupo: 'fisico', nome: 'Ruído' },
    { id: 'fisico-vibracao', grupo: 'fisico', nome: 'Vibração' },
    { id: 'fisico-vibracao-mb', grupo: 'fisico', nome: 'Vibração de mãos e braços (VMB)' }
];

const GHE_CATALOGO = [
    { id: 'G08', nome: 'Ruído ocupacional' },
    { id: 'G27', nome: 'Vibração de corpo inteiro' }
];

// ── ambiente mínimo ──────────────────────────────────────────────────
function ambiente(op = {}) {
    const root = { innerHTML: '', querySelector: () => null, onclick: null };
    const form = {
        onsubmit: null,
        addEventListener() {},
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
        '[data-ltcat="importar-piloto"]': { onclick: null },
        '[data-ltcat="importar-previa"]': { onclick: null },
        '[data-ltcat="importar-gravar"]': { onclick: null, disabled: true, style: { opacity: '0.5' }, textContent: 'Gravar registros' }
    };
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
            if (importEls[sel]) return importEls[sel];
            return null;
        },
        querySelectorAll: () => []
    };
    let session = op.session === undefined ? { user: { id: 'uid-local' }, access_token: 'token-local' } : op.session;
    let saiu = false;
    const formValues = op.formValues || {};
    const sandbox = {
        console, URL, Date, Intl, JSON, Object, Array, String, Number, Set, Map, Math, confirm: () => false, Error,
        FormData: class { constructor() {} get(k) { return formValues[k] !== undefined ? formValues[k] : ''; } },
        document: { getElementById: () => root, body: { appendChild() {} }, createElement: tag => tag === 'dialog' ? dialog : {} },
        SUPABASE_URL: 'https://local.invalid', SUPABASE_KEY: 'chave-local',
        localStorage: op.localStorage,
        sbAuth: { auth: { getSession: async () => ({ data: { session } }), onAuthStateChange() { return {}; }, signOut: async () => { saiu = true; } } },
        fetch: async (url, opts) => {
            assert.equal(opts.headers.Authorization, 'Bearer token-local');
            if (op.fetch) return op.fetch(url, opts);
            return { ok: true, json: async () => url.includes('ltcat_acessos') ? [{ pode_editar: true, papel: 'editor' }] : [] };
        }
    };
    sandbox.window = sandbox;
    sandbox.abrirDocumentoHtmlParaImpressao = op.abrirDocumentoHtmlParaImpressao || (() => {});
    vm.createContext(sandbox);
    vm.runInContext(codigo, sandbox);
    return { core: sandbox.LtcatCore, sandbox, root, dialog, form, erroEl, importEls, saiu: () => saiu };
}

const registro = (extra) => ({ tipo: 'documento', titulo: 'Doc local', status: 'Rascunho', prioridade: 'Média', dados: {}, ...extra });

// ── 1. Contrato da migração SQL ──────────────────────────────────────

test('migração Fase 2 adiciona colunas opcionais, índice de hash e novos agentes', () => {
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS empresa_razao text/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS empresa_cnpj text/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS tipo_avaliacao text CHECK \(tipo_avaliacao IS NULL OR tipo_avaliacao IN \('qualitativa','quantitativa'\)\)/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS epi_eficaz text CHECK \(epi_eficaz IS NULL OR epi_eficaz IN \('sim','nao','na'\)\)/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS epc_eficaz text CHECK \(epc_eficaz IS NULL OR epc_eficaz IN \('sim','nao','na'\)\)/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS importacao_hash text/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS origem_pagina text/);
    assert.match(sql, /ALTER TABLE public\.ltcat_registros ADD COLUMN IF NOT EXISTS origem_item text/);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS ltcat_registros_importacao_hash\s+ON public\.ltcat_registros\(importacao_hash\)\s+WHERE importacao_hash IS NOT NULL/);
    assert.match(sql, /ALTER TABLE public\.ltcat_medicoes ADD COLUMN IF NOT EXISTS nivel_acao text/);
    assert.match(sql, /ALTER TABLE public\.ltcat_medicoes ADD COLUMN IF NOT EXISTS limite_tolerancia text/);
    assert.match(sql, /Trabalho em altura \(> 2 m\)/);
    assert.match(sql, /Choque elétrico/);
    assert.match(sql, /Vibração de mãos e braços \(VMB\)/);
    assert.match(sql, /Óleo diesel/);
    assert.match(sql, /Imersão \(afogamento\)/);
    assert.match(sql, /Particulados/);
    assert.match(sql, /Fator psicossocial/);
    assert.match(sql, /ON CONFLICT \(id\) DO NOTHING/);
});

test('migração Fase 2 preserva SECURITY DEFINER, search_path, REVOKE/GRANT e NOTIFY', () => {
    assert.match(sql, /SECURITY DEFINER/);
    assert.match(sql, /SET search_path = pg_catalog, public/);
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.salvar_ltcat_registro\(uuid, integer, jsonb\) FROM PUBLIC, anon/);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.salvar_ltcat_registro\(uuid, integer, jsonb\) TO authenticated/);
    assert.match(sql, /NOTIFY pgrst, 'reload schema'/);
    assert.match(sql, /BEGIN;/);
    assert.match(sql, /COMMIT;/);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.salvar_ltcat_registro/);
});

test('migração Fase 2 trata cargos_funcoes_json com segurança e aceita nivel_acao/limite_tolerancia vazios ou NULL', () => {
    assert.match(sql, /'empresa_razao','empresa_cnpj','empresa_cnae','empresa_grau_risco'/);
    assert.match(sql, /'unidade_local','responsaveis_empresa','tipo_avaliacao'/);
    assert.match(sql, /'codigo_agente_origem','ambiente_descricao','cargos_funcoes_json'/);
    assert.match(sql, /'epi_eficaz','epc_eficaz','cas_utilizados','danos_saude'/);
    assert.match(sql, /'conclusao_aposentadoria','conclusao_gfip','conclusao_fae'/);
    assert.match(sql, /'conclusao_periculosidade','conclusao_insalubridade'/);
    assert.match(sql, /'importacao_hash','origem_pagina','origem_item'/);
    // nivel_acao e limite_tolerancia estão na lista v_campos e aceitam null/vazio
    assert.match(sql, /'nivel_acao','limite_tolerancia'/);
    assert.match(sql, /v_key = ANY \(ARRAY\['nivel_acao','limite_tolerancia'\]\)/);
    assert.match(sql, /v_nivel_acao IS NOT NULL AND length\(v_nivel_acao\) > 200/);
    assert.match(sql, /v_limite IS NOT NULL AND length\(v_limite\) > 200/);
    // cargos_funcoes_json sem NULLIF(text, jsonb) nem cast livre sem validação
    assert.doesNotMatch(sql, /nullif\(v_dados->>'cargos_funcoes_json',\s*'null'::jsonb\)/i);
    assert.doesNotMatch(sql, /nullif\(v_dados->>'cargos_funcoes_json',\s*''\)::jsonb/i);
    assert.match(sql, /v_cargos_funcoes jsonb := NULL;/);
    assert.match(sql, /EXCEPTION WHEN invalid_text_representation THEN/);
    assert.match(sql, /CARGOS_FUNCOES_INVALIDO/);
    assert.match(sql, /jsonb_typeof\(v_cargos_funcoes\) NOT IN \('array','object'\)/);
    assert.match(sql, /TIPO_AVALIACAO_INVALIDA/);
    assert.match(sql, /EPI_EFICAZ_INVALIDO/);
    assert.match(sql, /EPC_EFICAZ_INVALIDO/);
});

// ── 2. CAMPOS, SECOES e MEDICAO atualizados ──────────────────────────

test('CAMPOS, SECOES e MEDICAO incluem todos os campos da Fase 2', () => {
    const c = ambiente().core;
    assert.ok(c.CAMPOS, 'CAMPOS deve ser exportado');
    assert.ok(c.SECOES, 'SECOES deve ser exportado');
    const docCampos = c.CAMPOS.documento.map(x => x[0]);
    assert.ok(docCampos.includes('empresa_razao'));
    assert.ok(docCampos.includes('empresa_cnpj'));
    assert.ok(docCampos.includes('tipo_avaliacao'));
    assert.ok(docCampos.includes('conclusao_insalubridade'));
    assert.ok(docCampos.includes('importacao_hash'));
    assert.ok(docCampos.includes('origem_pagina'));
    assert.ok(docCampos.includes('origem_item'));
    const expCampos = c.CAMPOS.exposicao.map(x => x[0]);
    assert.ok(expCampos.includes('tipo_avaliacao'));
    assert.ok(expCampos.includes('ambiente_descricao'));
    assert.ok(expCampos.includes('epi_eficaz'));
    assert.ok(expCampos.includes('epc_eficaz'));
    assert.ok(expCampos.includes('importacao_hash'));
    assert.ok(expCampos.includes('origem_pagina'));
    assert.ok(expCampos.includes('origem_item'));
    const medCampos = c.MEDICAO.map(x => x[0]);
    assert.ok(medCampos.includes('nivel_acao'));
    assert.ok(medCampos.includes('limite_tolerancia'));
    const docSecoes = c.SECOES.documento.flatMap(s => s[1]);
    assert.ok(docSecoes.includes('tipo_avaliacao'));
    assert.ok(docSecoes.includes('empresa_razao'));
    assert.ok(docSecoes.includes('importacao_hash'));
});

// ── 3. Validação dos novos campos ────────────────────────────────────

test('validar valida tipo_avaliacao, controles, nivel_acao/limite_tolerancia e cargos_funcoes_json', () => {
    const c = ambiente().core;
    assert.equal(c.validar(registro({ tipo: 'documento', dados: { tipo_avaliacao: 'qualitativa' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'documento', dados: { tipo_avaliacao: 'quantitativa' } })).length, 0);
    assert.ok(c.validar(registro({ tipo: 'documento', dados: { tipo_avaliacao: 'misto' } })).length > 0);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { epi_eficaz: 'talvez' } })).length > 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { epi_eficaz: 'sim' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { epi_eficaz: 'na' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { epc_eficaz: 'nao' } })).length, 0);
    // nivel_acao e limite_tolerancia vazios são aceitos; texto válido também; >200 rejeitado
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { nivel_acao: '', limite_tolerancia: '' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { nivel_acao: '80 dB(A)', limite_tolerancia: '85 dB(A)' } })).length, 0);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { nivel_acao: 'x'.repeat(201) } })).length > 0);
    // cargos_funcoes_json aceita vazio, array JSON ou objeto JSON; rejeita texto livre
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { cargos_funcoes_json: '' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { cargos_funcoes_json: '["Operador","Motorista"]' } })).length, 0);
    assert.equal(c.validar(registro({ tipo: 'exposicao', dados: { cargos_funcoes_json: '{"cargo":"Operador"}' } })).length, 0);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { cargos_funcoes_json: 'Operador sem JSON' } })).length > 0);
    assert.ok(c.validar(registro({ tipo: 'exposicao', dados: { cargos_funcoes_json: '123' } })).length > 0);
});

// ── 4. Alerta suprimido SOMENTE para exposição qualitativa (sem herança) ──

test('alerta "Medição não informada" só é suprimido quando a própria exposição é qualitativa (sem herança)', () => {
    const c = ambiente().core;
    // Exposição quantitativa sem medição → alerta
    const expQuant = { ...registro({ tipo: 'exposicao' }), id: 'exp-q1', titulo: 'Exp Q', dados: { tipo_avaliacao: 'quantitativa', medicao_valor: '' } };
    let alertas = c.alertas([expQuant], '2026-12-18');
    assert.ok(alertas.some(a => a.tipo === 'medicao' && a.id === 'exp-q1'));
    // Exposição qualitativa sem medição → SEM alerta de medição
    const expQual = { ...registro({ tipo: 'exposicao' }), id: 'exp-q2', titulo: 'Exp QL', dados: { tipo_avaliacao: 'qualitativa', medicao_valor: '' } };
    alertas = c.alertas([expQual], '2026-12-18');
    assert.ok(!alertas.some(a => a.tipo === 'medicao' && a.id === 'exp-q2'));
    // Exposição sem tipo_avaliacao → alerta continua
    const expSemTipo = { ...registro({ tipo: 'exposicao' }), id: 'exp-s1', titulo: 'Exp S', dados: { medicao_valor: '' } };
    alertas = c.alertas([expSemTipo], '2026-12-18');
    assert.ok(alertas.some(a => a.tipo === 'medicao' && a.id === 'exp-s1'));
    // Documento qualitativa NÃO suprime alerta da exposição vinculada sem tipo_avaliacao próprio
    const docComTipo = { ...registro({ tipo: 'documento' }), id: 'doc-qt', dados: { tipo_avaliacao: 'qualitativa' } };
    const expVinculada = { ...registro({ tipo: 'exposicao' }), id: 'exp-v1', titulo: 'Exp V', documento_id: 'doc-qt', dados: { medicao_valor: '' } };
    alertas = c.alertas([expVinculada, docComTipo], '2026-12-18');
    assert.ok(alertas.some(a => a.tipo === 'medicao' && a.id === 'exp-v1'), 'exposição não deve herdar supressão do documento');
});

// ── 5. Preservação de tipo_avaliacao, nivel_acao e limite_tolerancia ao editar/salvar ──

test('editar e salvar exposição preservam tipo_avaliacao, nivel_acao e limite_tolerancia no formulário e no payload', async () => {
    const rpcPayloads = [];
    const expExistente = {
        id: 'e1', tipo: 'exposicao', titulo: 'Ruído oficina', status: 'Rascunho', prioridade: 'Média', versao: 1,
        documento_id: 'd1', agente_id: 'fisico-ruido',
        tipo_avaliacao: 'quantitativa',
        dados: { agente: 'Ruído', medicao_valor: '82', medicao_unidade: 'dB(A)', nivel_acao: '80 dB(A)', limite_tolerancia: '85 dB(A)' }
    };
    const formValues = {
        titulo: 'Ruído oficina', status: 'Rascunho', prioridade: 'Média', documento_id: 'd1', agente_id: 'fisico-ruido',
        tipo_avaliacao: 'qualitativa', medicao_valor: '', medicao_unidade: 'dB(A)',
        nivel_acao: 'NA informado', limite_tolerancia: 'LT informado'
    };
    const a = ambiente({
        formValues,
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => [registro({ id: 'd1', titulo: 'Doc' }), expExistente] };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_CATALOGO };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                const body = JSON.parse(opts.body);
                rpcPayloads.push(body);
                return { ok: true, json: async () => ({ ...expExistente, versao: 2, dados: body.p_registro.dados, tipo_avaliacao: body.p_registro.dados.tipo_avaliacao }) };
            }
            return { ok: true, json: async () => [] };
        }
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e1' }, disabled: false } : null } });
    // Hidratação e renderização na abertura do formulário
    assert.match(a.dialog.innerHTML, /<option value="quantitativa" selected>Quantitativa<\/option>/);
    assert.match(a.dialog.innerHTML, /name="nivel_acao"[^>]*value="80 dB\(A\)"/);
    assert.match(a.dialog.innerHTML, /name="limite_tolerancia"[^>]*value="85 dB\(A\)"/);
    // Submissão preserva tipo_avaliacao, nivel_acao e limite_tolerancia no RPC
    await a.form.onsubmit({ preventDefault() {}, target: a.form });
    assert.equal(rpcPayloads.length, 1);
    assert.equal(rpcPayloads[0].p_registro.dados.tipo_avaliacao, 'qualitativa');
    assert.equal(rpcPayloads[0].p_registro.dados.nivel_acao, 'NA informado');
    assert.equal(rpcPayloads[0].p_registro.dados.limite_tolerancia, 'LT informado');
});

// ── 6. Importador — prévia real (dry-run), duplicidade, hashes distintos e piloto G08/G27 ──

test('gerarHash produz hash estável e distinto; pilotoG08G27 usa agentes controlados e hashes únicos', () => {
    const c = ambiente().core;
    const h1 = c.gerarHash('teste-123');
    const h2 = c.gerarHash('teste-123');
    const h3 = c.gerarHash('teste-456');
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.ok(h1.startsWith('imp_'));

    const piloto = c.pilotoG08G27();
    assert.equal(piloto.documento.tipo, 'documento');
    assert.equal(piloto.documento.status, 'Rascunho');
    assert.ok(Array.isArray(piloto.exposicoes));
    assert.equal(piloto.exposicoes.length, 2);
    assert.ok(piloto.exposicoes.some(e => e.ghe_id === 'G08' && e.agente_id === 'fisico-ruido'));
    assert.ok(piloto.exposicoes.some(e => e.ghe_id === 'G27' && e.agente_id === 'fisico-vibracao'));
    assert.ok(piloto.exposicoes.every(e => !e.dados.agente));
    assert.ok(!piloto.documento.dados.empresa_razao.includes('CPF'));
    assert.ok(!piloto.documento.titulo.includes('SGG'));

    const hashes = [
        piloto.documento.dados.importacao_hash,
        ...piloto.exposicoes.map(e => e.dados.importacao_hash)
    ];
    assert.ok(hashes.every(h => typeof h === 'string' && h.startsWith('imp_')));
    assert.equal(new Set(hashes).size, 3, 'documento e cada exposição devem possuir importacao_hash único');
});

test('prepararPreviaImportacao (dry-run real) preserva hashes distintos e bloqueia duplicidades e agente livre', () => {
    const c = ambiente().core;
    const piloto = c.pilotoG08G27();

    // 1) Piloto completo passa na prévia real contra catálogo controlado
    const okPiloto = c.prepararPreviaImportacao(piloto, [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(okPiloto.ok, true, okPiloto.erros.join('; '));
    assert.equal(okPiloto.itens.length, 3);
    assert.equal(okPiloto.documento.dados.importacao_hash, piloto.documento.dados.importacao_hash);
    assert.notEqual(okPiloto.exposicoes[0].dados.importacao_hash, okPiloto.documento.dados.importacao_hash);
    assert.notEqual(okPiloto.exposicoes[1].dados.importacao_hash, okPiloto.documento.dados.importacao_hash);
    assert.notEqual(okPiloto.exposicoes[0].dados.importacao_hash, okPiloto.exposicoes[1].dados.importacao_hash);
    assert.equal(okPiloto.exposicoes[0].agente_id, 'fisico-ruido');
    assert.equal(okPiloto.exposicoes[1].agente_id, 'fisico-vibracao');

    // 2) Duplicidade de documento existente (tanto em coluna quanto em dados) bloqueia
    const dupDocCol = c.prepararPreviaImportacao(piloto, [registro({ id: 'd1', importacao_hash: okPiloto.documento.dados.importacao_hash })], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(dupDocCol.ok, false);
    assert.ok(dupDocCol.duplicatas.some(d => d.label === 'Documento' && d.motivo === 'existente'));

    const dupDocDados = c.prepararPreviaImportacao(piloto, [registro({ id: 'd1', dados: { importacao_hash: okPiloto.documento.dados.importacao_hash } })], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(dupDocDados.ok, false);
    assert.ok(dupDocDados.duplicatas.some(d => d.label === 'Documento'));

    // 3) Duplicidade de exposição existente bloqueia
    const dupExp = c.prepararPreviaImportacao(piloto, [{ id: 'e9', tipo: 'exposicao', importacao_hash: okPiloto.exposicoes[1].dados.importacao_hash, dados: {} }], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(dupExp.ok, false);
    assert.ok(dupExp.duplicatas.some(d => d.label === 'Exposição 2' && d.motivo === 'existente'));

    // 4) Hash repetido dentro do mesmo lote (exposição reutilizando hash do documento) bloqueia
    const loteHashRepetido = {
        documento: { tipo: 'documento', titulo: 'Doc A', dados: { importacao_hash: 'imp_mesmo' } },
        exposicoes: [{ tipo: 'exposicao', titulo: 'Exp A', agente_id: 'fisico-ruido', dados: { importacao_hash: 'imp_mesmo' } }]
    };
    const dupLote = c.prepararPreviaImportacao(loteHashRepetido, [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(dupLote.ok, false);
    assert.ok(dupLote.duplicatas.some(d => d.motivo === 'lote'));

    // 5) Sem hash explícito, gera hashes distintos por item e detecta reimportação
    const semHash = {
        documento: { tipo: 'documento', titulo: 'Doc sem hash', dados: {} },
        exposicoes: [
            { tipo: 'exposicao', titulo: 'Exp 1', agente_id: 'fisico-ruido', dados: {} },
            { tipo: 'exposicao', titulo: 'Exp 2', agente_id: 'fisico-vibracao', dados: {} }
        ]
    };
    const p1 = c.prepararPreviaImportacao(semHash, [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(p1.ok, true);
    const hashesGerados = [p1.documento.dados.importacao_hash, p1.exposicoes[0].dados.importacao_hash, p1.exposicoes[1].dados.importacao_hash];
    assert.equal(new Set(hashesGerados).size, 3);
    const p2 = c.prepararPreviaImportacao(semHash, [registro({ id: 'd2', importacao_hash: hashesGerados[0] })], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(p2.ok, false);

    // 6) Agente em texto livre sem agente_id bloqueia antes do RPC (evita falha parcial)
    const agenteLivre = {
        documento: { tipo: 'documento', titulo: 'Doc livre', dados: {} },
        exposicoes: [{ tipo: 'exposicao', titulo: 'Exp livre', dados: { agente: 'Agente inventado fora do catálogo' } }]
    };
    const resLivre = c.prepararPreviaImportacao(agenteLivre, [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(resLivre.ok, false);
    assert.ok(resLivre.erros.some(e => /agente_id/.test(e)));
});

test('importarDialog executa piloto G08/G27 completo respeitando regras do RPC (hashes únicos e agente_id)', async () => {
    const gravados = [];
    const hashesBanco = new Set();
    const a = ambiente({
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => gravados };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_CATALOGO };
            if (url.includes('ghe_catalogo')) return { ok: true, json: async () => GHE_CATALOGO };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                const { p_registro } = JSON.parse(opts.body);
                // Simula regras críticas do RPC salvar_ltcat_registro
                const hash = p_registro.dados.importacao_hash;
                assert.ok(hash, 'importacao_hash não pode ser descartado');
                assert.ok(!hashesBanco.has(hash), 'importacao_hash duplicado no banco: ' + hash);
                hashesBanco.add(hash);
                if (p_registro.tipo === 'exposicao') {
                    if (p_registro.agente_id) {
                        assert.ok(AGENTES_CATALOGO.some(ag => ag.id === p_registro.agente_id), 'agente_id inválido: ' + p_registro.agente_id);
                    } else {
                        assert.equal((p_registro.dados.agente || '').trim(), '', 'AGENTE_LIVRE_NAO_PERMITIDO');
                    }
                    assert.ok(p_registro.documento_id, 'exposição deve vincular documento recém-criado');
                }
                const salvo = { id: 'reg-' + (gravados.length + 1), versao: 1, ...p_registro, importacao_hash: hash };
                gravados.push(salvo);
                return { ok: true, json: async () => salvo };
            }
            return { ok: true, json: async () => [] };
        }
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'importar' }, disabled: false } : null } });
    a.importEls['[data-ltcat="importar-piloto"]'].onclick();
    await a.importEls['[data-ltcat="importar-previa"]'].onclick();
    assert.equal(a.importEls['[data-ltcat="importar-gravar"]'].disabled, false);
    await a.importEls['[data-ltcat="importar-gravar"]'].onclick();
    assert.equal(gravados.length, 3);
    assert.equal(hashesBanco.size, 3);
    assert.equal(gravados[0].tipo, 'documento');
    assert.equal(gravados[1].documento_id, gravados[0].id);
    assert.equal(gravados[2].documento_id, gravados[0].id);
    assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /Importação concluída: 3 registro\(s\)/);
});

// ── 6b. Prévia valida GHE/agente, lote congelado, retomada segura e piloto quantitativo/qualitativo ──

test('prévia rejeita ghe_id inexistente e agente_id fora do catálogo carregado', () => {
    const c = ambiente().core;
    const base = (extra) => ({
        documento: { tipo: 'documento', titulo: 'Doc GHE', dados: {} },
        exposicoes: [{ tipo: 'exposicao', titulo: 'Exp GHE', ghe_id: 'G08', agente_id: 'fisico-ruido', dados: { tipo_avaliacao: 'qualitativa' }, ...extra }]
    });
    // GHE inexistente bloqueia a prévia
    const gheInvalido = c.prepararPreviaImportacao(base({ ghe_id: 'G99' }), [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(gheInvalido.ok, false);
    assert.ok(gheInvalido.erros.some(e => /ghe_id/.test(e) && /G99/.test(e)));
    // Catálogo de GHE vazio também bloqueia ghe_id informado
    const semCatalogoGhe = c.prepararPreviaImportacao(base({}), [], AGENTES_CATALOGO, []);
    assert.equal(semCatalogoGhe.ok, false);
    assert.ok(semCatalogoGhe.erros.some(e => /ghe_id/.test(e)));
    // GHE existente no catálogo passa
    const gheOk = c.prepararPreviaImportacao(base({}), [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(gheOk.ok, true, gheOk.erros.join('; '));
    assert.equal(gheOk.exposicoes[0].ghe_id, 'G08');
    // agente_id fora da lista controlada bloqueia mesmo com catálogo de GHE válido
    const agenteInvalido = c.prepararPreviaImportacao(base({ agente_id: 'agente-inexistente' }), [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(agenteInvalido.ok, false);
    assert.ok(agenteInvalido.erros.some(e => /agente_id/.test(e)));
    // Sem catálogo de agentes carregado, agente_id informado também é rejeitado
    const semCatalogoAgente = c.prepararPreviaImportacao(base({}), [], [], GHE_CATALOGO);
    assert.equal(semCatalogoAgente.ok, false);
    assert.ok(semCatalogoAgente.erros.some(e => /agente_id/.test(e)));
    // ghe_id no documento também é validado
    const docGheInvalido = c.prepararPreviaImportacao({
        documento: { tipo: 'documento', titulo: 'Doc GHE', ghe_id: 'G99', dados: {} },
        exposicoes: []
    }, [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(docGheInvalido.ok, false);
    assert.ok(docGheInvalido.erros.some(e => /Documento: ghe_id/.test(e)));
});

test('lote congelado: alterar a prévia durante o envio não altera os registros enviados', async () => {
    const gravados = [];
    let liberar;
    const portao = new Promise(res => { liberar = res; });
    let segurou = false;
    let chamadasRpc = 0;
    const a = ambiente({
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => gravados };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_CATALOGO };
            if (url.includes('ghe_catalogo')) return { ok: true, json: async () => GHE_CATALOGO };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                chamadasRpc++;
                if (!segurou) { segurou = true; await portao; }
                const { p_registro } = JSON.parse(opts.body);
                const salvo = { id: 'reg-' + chamadasRpc, versao: 1, ...p_registro };
                gravados.push(salvo);
                return { ok: true, json: async () => salvo };
            }
            return { ok: true, json: async () => [] };
        }
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'importar' }, disabled: false } : null } });
    a.importEls['[data-ltcat="importar-piloto"]'].onclick();
    await a.importEls['[data-ltcat="importar-previa"]'].onclick();
    const campoTxt = a.importEls['#ltcat-import-json'];
    const btnPrevia = a.importEls['[data-ltcat="importar-previa"]'];
    const btnPiloto = a.importEls['[data-ltcat="importar-piloto"]'];
    const btnGravar = a.importEls['[data-ltcat="importar-gravar"]'];
    const envio = btnGravar.onclick();
    await new Promise(res => setImmediate(res));
    // Controles de edição/troca da prévia bloqueados durante o envio
    assert.equal(campoTxt.disabled, true);
    assert.equal(btnPrevia.disabled, true);
    assert.equal(btnPiloto.disabled, true);
    assert.equal(btnGravar.disabled, true);
    // Tenta trocar a prévia durante o await: outro texto, evento input, nova prévia e piloto
    const outroLote = {
        documento: { tipo: 'documento', titulo: 'Outro documento', status: 'Rascunho', prioridade: 'Média', dados: { importacao_hash: 'imp_outro_doc' } },
        exposicoes: [{ tipo: 'exposicao', titulo: 'Outra exposição', status: 'Rascunho', prioridade: 'Média', agente_id: 'fisico-ruido', dados: { tipo_avaliacao: 'qualitativa', importacao_hash: 'imp_outra_exp' } }]
    };
    campoTxt.value = JSON.stringify(outroLote);
    campoTxt.dispatch('input');
    await btnPrevia.onclick();
    btnPiloto.onclick();
    assert.equal(btnGravar.disabled, true, 'gravar deve continuar bloqueado durante o envio');
    liberar();
    await envio;
    const piloto = a.sandbox.LtcatCore.pilotoG08G27();
    assert.equal(gravados.length, 3);
    assert.deepEqual(gravados.map(r => r.dados.importacao_hash), [
        piloto.documento.dados.importacao_hash,
        ...piloto.exposicoes.map(e => e.dados.importacao_hash)
    ]);
    assert.ok(gravados.every(r => !String(r.dados.importacao_hash).includes('outro')));
    assert.ok(gravados.every(r => !String(r.dados.importacao_hash).includes('outra')));
});

test('retomada segura após falha parcial reutiliza documento pelo importacao_hash e grava só os pendentes', async () => {
    const gravados = [];
    const hashesBanco = new Set();
    const piloto = ambiente().core.pilotoG08G27();
    const hashExp2 = piloto.exposicoes[1].dados.importacao_hash;
    let chamadas = 0;
    let falhar = true;
    const a = ambiente({
        fetch: async (url, opts) => {
            if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
            if (url.includes('ltcat_registros')) return { ok: true, json: async () => gravados };
            if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_CATALOGO };
            if (url.includes('ghe_catalogo')) return { ok: true, json: async () => GHE_CATALOGO };
            if (url.includes('rpc/salvar_ltcat_registro')) {
                chamadas++;
                const { p_registro } = JSON.parse(opts.body);
                const hash = p_registro.dados.importacao_hash;
                if (p_registro.tipo === 'exposicao' && hash === hashExp2 && falhar) {
                    falhar = false;
                    return { ok: false, status: 500, json: async () => ({ message: 'falha simulada' }) };
                }
                assert.ok(!hashesBanco.has(hash), 'hash não deve ser regravado: ' + hash);
                hashesBanco.add(hash);
                if (p_registro.tipo === 'exposicao') assert.ok(p_registro.documento_id, 'exposição precisa de documento_id');
                const salvo = { id: 'reg-' + (gravados.length + 1), versao: 1, ...p_registro, importacao_hash: hash };
                gravados.push(salvo);
                return { ok: true, json: async () => salvo };
            }
            return { ok: true, json: async () => [] };
        }
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'importar' }, disabled: false } : null } });
    a.importEls['[data-ltcat="importar-piloto"]'].onclick();
    await a.importEls['[data-ltcat="importar-previa"]'].onclick();
    const btnGravar = a.importEls['[data-ltcat="importar-gravar"]'];
    await btnGravar.onclick();
    // Falha parcial: documento e 1ª exposição já gravados; 2ª exposição falhou
    assert.equal(gravados.length, 2);
    assert.equal(chamadas, 3);
    assert.equal(btnGravar.disabled, false, 'deve permitir tentar novamente após falha');
    assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /Erro:/);
    await btnGravar.onclick();
    assert.equal(gravados.length, 3);
    assert.equal(hashesBanco.size, 3);
    assert.equal(chamadas, 4, 'retomada não deve recriar documento nem exposição já gravados');
    assert.equal(gravados[0].tipo, 'documento');
    assert.equal(gravados[1].documento_id, gravados[0].id);
    assert.equal(gravados[2].documento_id, gravados[0].id);
    assert.equal(gravados[2].dados.importacao_hash, hashExp2);
    assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /Importação concluída: 1 registro\(s\) gravado\(s\) e 2 já existente\(s\) reutilizado\(s\)/);
});

test('retomada bloqueia e falha quando importacao_hash pertence a outro documento ou outro tipo', async () => {
    const piloto = ambiente().core.pilotoG08G27();
    const docHash = piloto.documento.dados.importacao_hash;
    const exp1Hash = piloto.exposicoes[0].dados.importacao_hash;
    const cenarios = [
        {
            nome: 'exposição vinculada a outro-doc',
            existentesNaRetomada: [
                { id: 'doc-atual', tipo: 'documento', importacao_hash: docHash, dados: { importacao_hash: docHash } },
                { id: 'exp-outro', tipo: 'exposicao', documento_id: 'outro-doc', importacao_hash: exp1Hash, dados: { importacao_hash: exp1Hash } }
            ],
            esperado: /outro-doc/
        },
        {
            nome: 'exposição com hash ocupado por outro tipo',
            existentesNaRetomada: [
                { id: 'doc-atual', tipo: 'documento', importacao_hash: docHash, dados: { importacao_hash: docHash } },
                { id: 'pend-conflito', tipo: 'pendencia', documento_id: 'doc-atual', importacao_hash: exp1Hash, dados: { importacao_hash: exp1Hash } }
            ],
            esperado: /pendencia/
        },
        {
            nome: 'documento com hash ocupado por outro tipo',
            existentesNaRetomada: [
                { id: 'reg-errado', tipo: 'exposicao', documento_id: 'outro-doc', importacao_hash: docHash, dados: { importacao_hash: docHash } }
            ],
            esperado: /exposicao/
        }
    ];
    for (const cenario of cenarios) {
        let registrosAtuais = [];
        let chamadasRpc = 0;
        const a = ambiente({
            fetch: async (url) => {
                if (url.includes('ltcat_acessos')) return { ok: true, json: async () => [{ pode_editar: true, papel: 'editor' }] };
                if (url.includes('ltcat_registros')) return { ok: true, json: async () => registrosAtuais };
                if (url.includes('ltcat_agentes')) return { ok: true, json: async () => AGENTES_CATALOGO };
                if (url.includes('ghe_catalogo')) return { ok: true, json: async () => GHE_CATALOGO };
                if (url.includes('rpc/salvar_ltcat_registro')) {
                    chamadasRpc++;
                    return { ok: true, json: async () => ({ id: 'nao-deveria-gravar-' + chamadasRpc }) };
                }
                return { ok: true, json: async () => [] };
            }
        });
        await a.sandbox.renderLtcatPanel();
        a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'importar' }, disabled: false } : null } });
        a.importEls['[data-ltcat="importar-piloto"]'].onclick();
        await a.importEls['[data-ltcat="importar-previa"]'].onclick();
        const btnGravar = a.importEls['[data-ltcat="importar-gravar"]'];
        assert.equal(btnGravar.disabled, false, cenario.nome + ': prévia inicial deve habilitar gravação');
        // Simula retomada em memória encontrando registro conflitante na releitura do servidor
        registrosAtuais = cenario.existentesNaRetomada;
        await btnGravar.onclick();
        assert.equal(chamadasRpc, 0, cenario.nome + ': não deve gravar registros diante de conflito');
        assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /Erro:/, cenario.nome + ': deve exibir erro');
        assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, /Conflito/, cenario.nome + ': deve detalhar conflito');
        assert.match(a.importEls['#ltcat-import-resultado'].innerHTML, cenario.esperado, cenario.nome + ': deve informar origem do conflito');
        assert.doesNotMatch(a.importEls['#ltcat-import-resultado'].innerHTML, /Importação concluída/, cenario.nome + ': não pode anunciar sucesso');
        assert.equal(btnGravar.textContent, 'Gravar registros', cenario.nome + ': botão não pode ficar como Concluído');
    }
});

test('piloto G08 é quantitativo com medição preenchida e G27 é qualitativo sem medição numérica', () => {
    const c = ambiente().core;
    const piloto = c.pilotoG08G27();
    const g08 = piloto.exposicoes.find(e => e.ghe_id === 'G08');
    const g27 = piloto.exposicoes.find(e => e.ghe_id === 'G27');
    assert.ok(g08 && g27);
    assert.equal(g08.dados.tipo_avaliacao, 'quantitativa');
    assert.equal(g08.dados.medicao_valor, '101.33');
    assert.match(String(g08.dados.medicao_valor), /^-?\d+([.,]\d+)?$/);
    assert.equal(Number(g08.dados.medicao_valor), 101.33);
    assert.equal(g08.dados.medicao_unidade, 'dB(A)');
    assert.equal(g08.dados.medicao_parametro, 'NHO-01');
    assert.equal(g08.dados.medicao_tecnica, 'Dosimetria');
    assert.equal(g08.dados.medicao_instrumento, 'Inlite DOSEMAX');
    assert.equal(g08.dados.medicao_serie, '22051301601B');
    assert.equal(g08.dados.limite_tolerancia, '85 dB(A)');
    assert.equal(g27.dados.tipo_avaliacao, 'qualitativa');
    assert.equal(String(g27.dados.medicao_valor || '').trim(), '');
    // Nenhuma exposição quantitativa do piloto pode ficar sem medicao_valor
    for (const exp of piloto.exposicoes) {
        if (exp.dados.tipo_avaliacao === 'quantitativa') {
            assert.match(String(exp.dados.medicao_valor || ''), /^-?\d+([.,]\d+)?$/, exp.titulo);
        }
    }
    // Prévia preserva os campos de medição do G08 e mantém G27 qualitativa
    const previa = c.prepararPreviaImportacao(piloto, [], AGENTES_CATALOGO, GHE_CATALOGO);
    assert.equal(previa.ok, true, previa.erros.join('; '));
    const pg08 = previa.exposicoes.find(e => e.ghe_id === 'G08');
    assert.equal(pg08.dados.medicao_valor, '101.33');
    assert.equal(pg08.dados.medicao_parametro, 'NHO-01');
    assert.equal(pg08.dados.limite_tolerancia, '85 dB(A)');
    const pg27 = previa.exposicoes.find(e => e.ghe_id === 'G27');
    assert.equal(pg27.dados.tipo_avaliacao, 'qualitativa');
    assert.equal(String(pg27.dados.medicao_valor || '').trim(), '');
    // G27 qualitativa não gera alerta de medição não informada
    const alertasG27 = c.alertas([{ ...registro({ tipo: 'exposicao' }), id: 'g27', titulo: 'G27', dados: pg27.dados }], '2026-12-19');
    assert.ok(!alertasG27.some(al => al.tipo === 'medicao'));
    // G08 quantitativa tem medição e não gera alerta de medição
    const alertasG08 = c.alertas([{ ...registro({ tipo: 'exposicao' }), id: 'g08', titulo: 'G08', dados: pg08.dados }], '2026-12-19');
    assert.ok(!alertasG08.some(al => al.tipo === 'medicao'));
});

// ── 7. Impressão ─────────────────────────────────────────────────────

test('imprimirDossie gera HTML, usa abrirDocumentoHtmlParaImpressao e inclui conclusões isoladas (aposentadoria, GFIP, FAE)', async () => {
    const casos = [
        { campo: 'conclusao_aposentadoria', valor: 'Aposentadoria especial — conferir enquadramento', esperado: 'Aposentadoria especial — conferir enquadramento' },
        { campo: 'conclusao_gfip', valor: 'Código GFIP 04 informado', esperado: 'Código GFIP 04 informado' },
        { campo: 'conclusao_fae', valor: 'FAE 6% informado', esperado: 'FAE 6% informado' }
    ];
    for (const caso of casos) {
        const chamadas = [];
        const a = ambiente({
            fetch: async url => ({ ok: true, json: async () => {
                if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
                if (url.includes('ltcat_registros')) return [
                    registro({
                        id: 'd1',
                        titulo: 'Laudo X',
                        dados: {
                            empresa_razao: 'Empresa X',
                            empresa_cnpj: '00.000-0',
                            tipo_avaliacao: 'quantitativa',
                            conclusao_periculosidade: '',
                            conclusao_insalubridade: '',
                            [caso.campo]: caso.valor
                        }
                    }),
                    {
                        tipo: 'exposicao', id: 'e1', titulo: 'Exp 1', documento_id: 'd1', ghe_id: 'G1',
                        dados: { medicao_valor: '85', medicao_unidade: 'dB(A)', nivel_acao: '80 dB(A)', limite_tolerancia: '85 dB(A)', local: 'Sala', epi_eficaz: 'sim' }
                    }
                ];
                return [];
            } })
        });
        a.sandbox.abrirDocumentoHtmlParaImpressao = (html, titulo) => { chamadas.push({ html, titulo }); };
        await a.sandbox.renderLtcatPanel();
        a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'imprimir-dossie' }, disabled: false } : null } });
        assert.equal(chamadas.length, 1);
        assert.ok(chamadas[0].titulo.startsWith('Dossie_LTCAT'));
        assert.ok(chamadas[0].html.includes('Laudo X'));
        assert.ok(chamadas[0].html.includes('Empresa X'));
        assert.ok(chamadas[0].html.includes('85 dB(A)'));
        assert.ok(chamadas[0].html.includes('page-break-before'));
        assert.ok(chamadas[0].html.includes('Conclusões:'), 'seção de conclusões deve aparecer mesmo sem periculosidade/insalubridade');
        assert.ok(chamadas[0].html.includes(caso.esperado), 'deve imprimir ' + caso.campo + ' isoladamente');
    }
});

// ── 8. Formulário renderiza novos campos ─────────────────────────────

test('formulário de documento renderiza os novos campos da Fase 2', async () => {
    const a = ambiente({
        fetch: async url => ({ ok: true, json: async () => {
            if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
            if (url.includes('ltcat_registros')) return [registro({ id: 'd1', titulo: 'Doc', dados: {} })];
            if (url.includes('ghe_catalogo')) return [];
            if (url.includes('ltcat_agentes')) return AGENTES_CATALOGO;
            return [];
        } })
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'd1' }, disabled: false } : null } });
    assert.match(a.dialog.innerHTML, /empresa_razao/);
    assert.match(a.dialog.innerHTML, /tipo_avaliacao/);
    assert.match(a.dialog.innerHTML, /conclusao_aposentadoria/);
    assert.match(a.dialog.innerHTML, /importacao_hash/);
    assert.match(a.dialog.innerHTML, /Dados da empresa/);
    assert.match(a.dialog.innerHTML, /Avaliação e conclusão/);
});

test('formulário de exposição renderiza novos campos da Fase 2', async () => {
    const a = ambiente({
        fetch: async url => ({ ok: true, json: async () => {
            if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
            if (url.includes('ltcat_registros')) return [registro({ id: 'd1', titulo: 'Doc', dados: {} }), { tipo: 'exposicao', id: 'e1', titulo: 'Exp', documento_id: 'd1', dados: {} }];
            if (url.includes('ghe_catalogo')) return [];
            if (url.includes('ltcat_agentes')) return AGENTES_CATALOGO;
            return [];
        } })
    });
    await a.sandbox.renderLtcatPanel();
    a.root.onclick({ target: { closest: (sel) => sel === '[data-ltcat]' ? { dataset: { ltcat: 'editar', id: 'e1' }, disabled: false } : null } });
    assert.match(a.dialog.innerHTML, /epi_eficaz/);
    assert.match(a.dialog.innerHTML, /epc_eficaz/);
    assert.match(a.dialog.innerHTML, /ambiente_descricao/);
    assert.match(a.dialog.innerHTML, /importacao_hash/);
    assert.match(a.dialog.innerHTML, /nivel_acao/);
    assert.match(a.dialog.innerHTML, /limite_tolerancia/);
    assert.match(a.dialog.innerHTML, /Controles e danos/);
    assert.match(a.dialog.innerHTML, /Origem da importação/);
});

// ── 9. Botões da barra superior ──────────────────────────────────────

test('botão Importar lote aparece quando acesso permite editar', async () => {
    const a = ambiente({
        fetch: async url => ({ ok: true, json: async () => {
            if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
            if (url.includes('ltcat_registros')) return [registro({ id: 'd1', titulo: 'Doc', dados: {} })];
            if (url.includes('ghe_catalogo')) return [];
            if (url.includes('ltcat_agentes')) return AGENTES_CATALOGO;
            return [];
        } })
    });
    await a.sandbox.renderLtcatPanel();
    assert.match(a.root.innerHTML, /Importar lote \(prévia\)/);
});

test('botão Imprimir dossiê aparece quando há documentos', async () => {
    const a = ambiente({
        fetch: async url => ({ ok: true, json: async () => {
            if (url.includes('ltcat_acessos')) return [{ pode_editar: true, papel: 'editor' }];
            if (url.includes('ltcat_registros')) return [registro({ id: 'd1', titulo: 'Doc', dados: {} })];
            return [];
        } })
    });
    await a.sandbox.renderLtcatPanel();
    assert.match(a.root.innerHTML, /Imprimir dossiê/);
});
