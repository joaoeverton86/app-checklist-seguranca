const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('🧪 Iniciando Teste de clique nos Alertas de ASO...');

function extractFn(code, name) {
    const re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}');
    const match = code.match(re);
    if (!match) throw new Error('Não encontrou function ' + name);
    return match[0];
}

const modulePath = path.join('dashboard', 'modules', 'saude_psicossocial.js');
const code = fs.readFileSync(modulePath, 'utf8');
const renderSrc = extractFn(code, 'renderListaAsoAlertasFiltrada');
const abrirSrc = extractFn(code, 'abrirPendenciaAsoAlerta');
const focarSrc = extractFn(code, 'focarFormularioAsoPendencia');

const focusCalls = [];
const calls = {
    showDbPage: [],
    showSaudeSubtab: [],
    abrirFormAso: [],
    onAsoColaboradorChange: 0,
    filterAsoLista: []
};

const elements = {};
function el(id, extras) {
    if (!elements[id]) {
        elements[id] = Object.assign({
            id,
            innerHTML: '',
            value: '',
            style: { display: '' },
            textContent: '',
            classList: { _classes: new Set(), add(c) { this._classes.add(c); }, remove(c) { this._classes.delete(c); }, toggle() {}, contains(c) { return this._classes.has(c); } },
            focus() { focusCalls.push(id); }
        }, extras || {});
    }
    return elements[id];
}

global.document = {
    getElementById(id) { return elements[id] || null; },
    querySelectorAll() { return []; }
};
global.escapeHTML = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
global.formatSimpleDate = (d) => d || '';
global.normalizarGhe = (g) => String(g || '').padStart(2, '0');
global.ASO_TIPO_LABELS = { admissional: 'Admissional', periodico: 'Periódico' };
global.asoAlertFilterAtual = 'todos';
global.listaAlertasAsoCache = [];
global.showDbPage = (p) => calls.showDbPage.push(p);
global.showSaudeSubtab = (t) => calls.showSaudeSubtab.push(t);
global.abrirFormAso = (id) => {
    calls.abrirFormAso.push(id);
    el('asoForm_matricula').value = '';
    el('asoForm_tipo').value = '';
};
global.onAsoColaboradorChange = () => { calls.onAsoColaboradorChange += 1; };
global.filterAsoLista = (q) => calls.filterAsoLista.push(q);

eval(renderSrc);
eval(abrirSrc);
eval(focarSrc);

el('listAsoVencendo');
el('asoForm_matricula');
el('asoForm_tipo');
el('asoForm_dataExame');
el('asoSearchInput');
el('page-saude');

function resetCalls() {
    calls.showDbPage.length = 0;
    calls.showSaudeSubtab.length = 0;
    calls.abrirFormAso.length = 0;
    calls.onAsoColaboradorChange = 0;
    calls.filterAsoLista.length = 0;
    focusCalls.length = 0;
}

// --- Renderização da lista ---
listaAlertasAsoCache = [
    {
        e: { id: '12345', nome: 'JOSE GENILDO ANTUNES DE OLIVEIRA', setor: 'MANUTENÇÃO CIVIL', ghe: '07' },
        r: { status: 'sem_registro', ultimoExame: null, diffDays: null, dataVencimento: null }
    },
    {
        e: { id: '67890', nome: 'JOSÉ JANDSON DA SILVA', setor: 'ADMINISTRATIVO', ghe: '03' },
        r: { status: 'vencendo30', ultimoExame: { tipo_aso: 'admissional' }, diffDays: 3, dataVencimento: '2026-12-04' }
    }
];

renderListaAsoAlertasFiltrada();
const html = elements.listAsoVencendo.innerHTML;

assert.ok(html.includes('data-matricula="12345"') && html.includes('data-status="sem_registro"'),
    'Linha sem registro deve expor matrícula e status em data-*');
assert.ok(html.includes('data-matricula="67890"') && html.includes('data-status="vencendo30"'),
    'Linha vencendo deve expor matrícula e status em data-*');
assert.ok(html.includes('abrirPendenciaAsoAlerta(this.dataset.matricula, this.dataset.status)'),
    'Clique deve ler matrícula e status de this.dataset');
assert.ok(!html.includes('mostrarDetalheColaborador'), 'Não deve mais redirecionar para o prontuário do colaborador');
assert.ok(html.includes('role="button"'), 'Linha deve ser acessível como botão');
assert.ok(html.includes('tabindex="0"'), 'Linha deve ser focável pelo teclado');
assert.ok(html.includes('onkeydown='), 'Linha deve aceitar Enter/Espaço');
assert.ok(html.includes('Resolver pendência: cadastrar ou completar o ASO deste colaborador'), 'Title de cadastro presente');
assert.ok(html.includes('Resolver pendência: renovar o ASO deste colaborador'), 'Title de renovação presente');
assert.ok(html.includes('cursor:pointer'), 'Cursor pointer presente');

// --- Sem registro (nenhum ASO): abre formulário novo pré-preenchido ---
resetCalls();
listaAlertasAsoCache = [{
    e: { id: '12345', nome: 'JOSE GENILDO ANTUNES DE OLIVEIRA' },
    r: { status: 'sem_registro', ultimoExame: null }
}];
elements['page-saude'].classList.add('active');
abrirPendenciaAsoAlerta('12345', 'sem_registro');
assert.deepStrictEqual(calls.showDbPage, [], 'Não reabre a página de Saúde se ela já está ativa');
assert.deepStrictEqual(calls.showSaudeSubtab, ['aso']);
assert.deepStrictEqual(calls.abrirFormAso, [undefined]);
assert.strictEqual(elements.asoForm_matricula.value, '12345 - JOSE GENILDO ANTUNES DE OLIVEIRA');
assert.strictEqual(elements.asoForm_tipo.value, '', 'Sem registro sem exame anterior não pré-seleciona o tipo');
assert.strictEqual(calls.onAsoColaboradorChange, 1);
assert.deepStrictEqual(calls.filterAsoLista, ['12345']);
assert.strictEqual(elements.asoSearchInput.value, '12345');
assert.ok(focusCalls.length > 0, 'Deve focar um campo do formulário');

resetCalls();
elements['page-saude'].classList.remove('active');
abrirPendenciaAsoAlerta('12345', 'sem_registro');
assert.deepStrictEqual(calls.showDbPage, ['saude'], 'Se a página de Saúde não está ativa, chama showDbPage');

// --- Sem registro com exame sem vencimento: edita o registro existente ---
resetCalls();
listaAlertasAsoCache = [{
    e: { id: '111', nome: 'FULANO' },
    r: { status: 'sem_registro', ultimoExame: { id: 'ASO-99' } }
}];
abrirPendenciaAsoAlerta('111', 'sem_registro');
assert.deepStrictEqual(calls.abrirFormAso, ['ASO-99']);
assert.strictEqual(calls.onAsoColaboradorChange, 0, 'Edição do exame existente não reabre formulário novo');

// --- Vencendo/vencido: renovação periódica pré-preenchida ---
resetCalls();
listaAlertasAsoCache = [{
    e: { id: '67890', nome: 'JOSÉ JANDSON DA SILVA' },
    r: { status: 'vencendo30', ultimoExame: { id: 'ASO-1', tipo_aso: 'admissional' }, diffDays: 3 }
}];
abrirPendenciaAsoAlerta('67890', 'vencendo30');
assert.deepStrictEqual(calls.abrirFormAso, [undefined]);
assert.strictEqual(elements.asoForm_matricula.value, '67890 - JOSÉ JANDSON DA SILVA');
assert.strictEqual(elements.asoForm_tipo.value, 'periodico');
assert.strictEqual(calls.onAsoColaboradorChange, 1);

resetCalls();
listaAlertasAsoCache = [{
    e: { id: '555', nome: 'BELTRANO' },
    r: { status: 'vencendo60', ultimoExame: { id: 'ASO-60' }, diffDays: 45 }
}];
abrirPendenciaAsoAlerta('555', 'vencendo60');
assert.strictEqual(elements.asoForm_tipo.value, 'periodico');
assert.deepStrictEqual(calls.abrirFormAso, [undefined]);

resetCalls();
listaAlertasAsoCache = [{
    e: { id: '222', nome: 'CICLANO' },
    r: { status: 'vencido', ultimoExame: { id: 'ASO-2' } }
}];
abrirPendenciaAsoAlerta('222', 'vencido');
assert.strictEqual(elements.asoForm_tipo.value, 'periodico');
assert.deepStrictEqual(calls.abrirFormAso, [undefined], 'Vencido abre renovação (novo exame), não edita o ASO antigo');

console.log('✅ Teste de clique nos Alertas de ASO APROVADO!');
