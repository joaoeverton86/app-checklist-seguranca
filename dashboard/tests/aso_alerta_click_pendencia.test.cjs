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
            classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }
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

el('listAsoVencendo');
el('asoForm_matricula');
el('asoForm_tipo');
el('asoSearchInput');

function resetCalls() {
    calls.showDbPage.length = 0;
    calls.showSaudeSubtab.length = 0;
    calls.abrirFormAso.length = 0;
    calls.onAsoColaboradorChange = 0;
    calls.filterAsoLista.length = 0;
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

assert.ok(html.includes('abrirPendenciaAsoAlerta(&#39;12345&#39;, &#39;sem_registro&#39;)')
    || html.includes("abrirPendenciaAsoAlerta('12345', 'sem_registro')"),
    'Linha sem registro deve chamar abrirPendenciaAsoAlerta com a matrícula');
assert.ok(html.includes('abrirPendenciaAsoAlerta(&#39;67890&#39;, &#39;vencendo30&#39;)')
    || html.includes("abrirPendenciaAsoAlerta('67890', 'vencendo30')"),
    'Linha vencendo deve chamar abrirPendenciaAsoAlerta com a matrícula e o status');
assert.ok(!html.includes('mostrarDetalheColaborador'), 'Não deve mais redirecionar para o prontuário do colaborador');
assert.ok(html.includes('role="button"'), 'Linha deve ser acessível como botão');
assert.ok(html.includes('tabindex="0"'), 'Linha deve ser focável pelo teclado');
assert.ok(html.includes('onkeydown='), 'Linha deve aceitar Enter/Espaço');
assert.ok(html.includes('Clique para cadastrar ou completar o ASO deste colaborador'), 'Title de cadastro presente');
assert.ok(html.includes('Clique para renovar o ASO deste colaborador'), 'Title de renovação presente');
assert.ok(html.includes('cursor:pointer'), 'Cursor pointer presente');

// --- Sem registro (nenhum ASO): abre formulário novo pré-preenchido ---
resetCalls();
listaAlertasAsoCache = [{
    e: { id: '12345', nome: 'JOSE GENILDO ANTUNES DE OLIVEIRA' },
    r: { status: 'sem_registro', ultimoExame: null }
}];
abrirPendenciaAsoAlerta('12345', 'sem_registro');
assert.deepStrictEqual(calls.showDbPage, ['saude']);
assert.deepStrictEqual(calls.showSaudeSubtab, ['aso']);
assert.deepStrictEqual(calls.abrirFormAso, [undefined]);
assert.strictEqual(elements.asoForm_matricula.value, '12345 - JOSE GENILDO ANTUNES DE OLIVEIRA');
assert.strictEqual(elements.asoForm_tipo.value, '', 'Sem registro sem exame anterior não pré-seleciona o tipo');
assert.strictEqual(calls.onAsoColaboradorChange, 1);
assert.deepStrictEqual(calls.filterAsoLista, ['12345']);
assert.strictEqual(elements.asoSearchInput.value, '12345');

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
    e: { id: '222', nome: 'CICLANO' },
    r: { status: 'vencido', ultimoExame: { id: 'ASO-2' } }
}];
abrirPendenciaAsoAlerta('222', 'vencido');
assert.strictEqual(elements.asoForm_tipo.value, 'periodico');
assert.deepStrictEqual(calls.abrirFormAso, [undefined], 'Vencido abre renovação (novo exame), não edita o ASO antigo');

console.log('✅ Teste de clique nos Alertas de ASO APROVADO!');
