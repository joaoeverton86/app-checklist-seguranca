const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const raiz = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'ghe_os.js'), 'utf8');
const html = fs.readFileSync(path.join(raiz, 'dashboard', 'index.html'), 'utf8');

function extrairFuncao(texto, nome) {
    const marca = 'function ' + nome + '(';
    const inicio = texto.indexOf(marca);
    assert.ok(inicio >= 0, 'função não encontrada: ' + nome);
    let i = texto.indexOf('{', inicio);
    let profundidade = 0;
    let estado = 'code';
    for (; i < texto.length; i++) {
        const c = texto[i];
        const prox = texto[i + 1];
        if (estado === 'code') {
            if (c === "'") estado = 'squote';
            else if (c === '"') estado = 'dquote';
            else if (c === '`') estado = 'template';
            else if (c === '/' && prox === '/') estado = 'line';
            else if (c === '/' && prox === '*') estado = 'block';
            else if (c === '{') profundidade++;
            else if (c === '}') {
                profundidade--;
                if (profundidade === 0) return texto.slice(inicio, i + 1);
            }
        } else if (estado === 'squote') {
            if (c === '\\') i++;
            else if (c === "'") estado = 'code';
        } else if (estado === 'dquote') {
            if (c === '\\') i++;
            else if (c === '"') estado = 'code';
        } else if (estado === 'template') {
            if (c === '\\') i++;
            else if (c === '`') estado = 'code';
        } else if (estado === 'line') {
            if (c === '\n') estado = 'code';
        } else if (estado === 'block') {
            if (c === '*' && prox === '/') { estado = 'code'; i++; }
        }
    }
    assert.fail('fim da função não encontrado: ' + nome);
}

const funcoes = [
    'normalizarBuscaFuncaoTroca',
    'chaveBuscaFuncaoTroca',
    'montarCatalogoFuncoesTroca',
    'filtrarCatalogoFuncoesTroca',
    'sugerirVinculosFuncaoTroca',
    'catalogoFuncoesTrocaAtual',
    'fecharListaFuncoesTroca',
    'aplicarVinculoFuncaoTroca',
    'selecionarFuncaoTroca',
    'acharGheCatalogoPorTexto',
    'irParaCadastroNovaFuncaoTroca'
];

function normalizarGhe(v) {
    const s = String(v || '').trim();
    return /^\d+$/.test(s) ? s.padStart(2, '0') : s;
}

function normalizarTextoCargoBasico(s) {
    return String(s || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[.\-_/,;:()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function criarDom() {
    const els = {};
    function campo(id, extra) {
        const el = Object.assign({
            id,
            value: '',
            textContent: '',
            innerHTML: '',
            style: { display: 'none' },
            attributes: {},
            setAttribute(k, v) { this.attributes[k] = String(v); },
            removeAttribute(k) { delete this.attributes[k]; },
            getAttribute(k) { return this.attributes[k]; },
            scrollIntoView() {},
            contains() { return false; },
            classList: { contains: () => false }
        }, extra || {});
        els[id] = el;
        return el;
    }
    [
        'tfForm_funcao', 'tfForm_funcaoBusca', 'tfForm_funcaoLista', 'tfForm_funcaoHint',
        'tfForm_ghe', 'tfForm_setor', 'tfForm_funcaoCaixa', 'gheResumo', 'gheGerenciarStatus',
        'gheCargoFuncao-0', 'gheCargoCargo-0'
    ].forEach(id => campo(id));
    campo('page-efetivo', { classList: { contains: nome => nome === 'active' } });
    return {
        els,
        document: {
            getElementById: id => els[id] || null,
            addEventListener() {},
            activeElement: null
        }
    };
}

const catalogo = [
    {
        id: '12',
        nome: 'Transporte',
        cargos: [
            { funcao: 'MOTORISTA DE VEÍCULO PESADO', cargo: 'Motorista', cbo: '7825-10' },
            { funcao: '', cargo: 'Sem função', cbo: '0000-00' },
            { funcao: 'MOTORISTA DE VEÍCULO PESADO', cargo: 'Motorista', cbo: '7825-10' }
        ]
    },
    {
        id: '11',
        nome: 'Máquinas',
        cargos: [
            { funcao: 'OPERADOR DE MÁQUINAS', cargo: 'Operador', cbo: '7151-25' }
        ]
    },
    {
        id: '05',
        nome: 'Elétrica',
        cargos: [
            { funcao: 'OPERADOR DE MÁQUINAS', cargo: 'Operador de apoio', cbo: '7151-30' }
        ]
    },
    {
        id: '21',
        nome: 'Topografia',
        cargos: [
            { funcao: 'Topógrafo', cargo: 'Topógrafo', cbo: '3123-05' }
        ]
    }
];

const mapaSetor = {
    'TRANSPORTE||MOTORISTA DE VEICULO PESADO': 'G12',
    'MANUTENÇÃO CIVIL||MOTORISTA DE VEICULO PESADO': 'G12',
    'CONSERVAÇÃO E LIMPEZA||MOTORISTA DE VEÍCULO PESADO': 'G12',
    'TOPOGRAFIA||TOPÓGRAFO': 'G21'
};

const dom = criarDom();
const chamadas = { subtab: [], ghe: [], cargo: 0, preview: 0, pagina: [] };
const sandbox = {
    document: dom.document,
    allGheCatalogo: catalogo,
    allEfetivo: [{ id: '154', ghe: '12', setor: 'TRANSPORTE', funcao: 'MOTORISTA DE VEICULO PESADO' }],
    PCMSO_SETOR_FUNCAO_GHE: mapaSetor,
    trocaFuncaoMatriculaAtual: '154',
    trocaFuncaoIndiceAtivo: -1,
    trocaFuncaoOpcoesVisiveis: [],
    trocaFuncaoTotalFiltrado: 0,
    gheCargoExpandidoIdx: null,
    normalizarGhe,
    normalizarTextoCargoBasico,
    showDbPage(id) { chamadas.pagina.push(id); },
    showEfetivoSubtab(tab) { chamadas.subtab.push(tab); },
    abrirGerenciarGhe(id) { chamadas.ghe.push(id); },
    adicionarCargoGhe() { chamadas.cargo++; sandbox.gheCargoExpandidoIdx = 0; },
    atualizarPreviewTrocaFuncao() { chamadas.preview++; }
};
vm.createContext(sandbox);
vm.runInContext(funcoes.map(nome => extrairFuncao(src, nome)).join('\n'), sandbox);

const itens = sandbox.montarCatalogoFuncoesTroca(catalogo);
assert.equal(itens.some(item => item.nome === 'Sem função' || item.nome === ''), false);
const motorista = itens.find(item => item.nome === 'MOTORISTA DE VEÍCULO PESADO');
assert.ok(motorista);
assert.equal(motorista.ocorrencias.length, 1, 'cargo repetido no mesmo GHE não duplica a opção');
const operador = itens.find(item => item.nome === 'OPERADOR DE MÁQUINAS');
assert.equal(operador.ocorrencias.length, 2);

const nomesDe = lista => Array.from(lista, item => item.nome);
const porAcento = sandbox.filtrarCatalogoFuncoesTroca(itens, 'veiculo');
assert.deepEqual(nomesDe(porAcento), ['MOTORISTA DE VEÍCULO PESADO']);
const porMaiuscula = sandbox.filtrarCatalogoFuncoesTroca(itens, 'VEÍCULO PESADO');
assert.deepEqual(nomesDe(porMaiuscula), ['MOTORISTA DE VEÍCULO PESADO']);
const porCbo = sandbox.filtrarCatalogoFuncoesTroca(itens, '7825-10');
assert.equal(porCbo.length, 1);
assert.equal(porCbo[0].nome, 'MOTORISTA DE VEÍCULO PESADO');

const vinculoMotorista = sandbox.sugerirVinculosFuncaoTroca(motorista, mapaSetor);
assert.equal(vinculoMotorista.gheId, '12');
assert.equal(vinculoMotorista.cbo, '7825-10');
assert.equal(vinculoMotorista.setor, null);
assert.equal(vinculoMotorista.setores.length, 3);

const vinculoOperador = sandbox.sugerirVinculosFuncaoTroca(operador, mapaSetor);
assert.equal(vinculoOperador.gheId, null);
assert.deepEqual(Array.from(vinculoOperador.gheIds), ['11', '05']);

const topografo = itens.find(item => item.nome === 'Topógrafo');
const vinculoTopo = sandbox.sugerirVinculosFuncaoTroca(topografo, mapaSetor);
assert.equal(vinculoTopo.gheId, '21');
assert.equal(vinculoTopo.setor, 'TOPOGRAFIA');

dom.els.tfForm_ghe.value = '05';
dom.els.tfForm_setor.value = 'TRANSPORTE';
sandbox.selecionarFuncaoTroca('MOTORISTA DE VEÍCULO PESADO');
assert.equal(dom.els.tfForm_funcao.value, 'MOTORISTA DE VEÍCULO PESADO');
assert.equal(dom.els.tfForm_funcaoBusca.value, 'MOTORISTA DE VEÍCULO PESADO');
assert.equal(dom.els.tfForm_ghe.value, '12');
assert.equal(dom.els.tfForm_setor.value, 'TRANSPORTE');
assert.match(dom.els.tfForm_funcaoHint.textContent, /GHE 12/);
assert.match(dom.els.tfForm_funcaoHint.textContent, /CBO 7825-10/);
assert.match(dom.els.tfForm_funcaoHint.textContent, /setor atual foi mantido/);
assert.equal(chamadas.preview, 1);

dom.els.tfForm_setor.value = '';
dom.els.tfForm_ghe.value = '21';
sandbox.selecionarFuncaoTroca('Topógrafo');
assert.equal(dom.els.tfForm_funcao.value, 'Topógrafo');
assert.equal(dom.els.tfForm_setor.value, 'TOPOGRAFIA');
assert.equal(dom.els.tfForm_ghe.value, '21');

dom.els.tfForm_funcao.value = '';
dom.els.tfForm_funcaoBusca.value = 'Soldador Especial';
dom.els.tfForm_ghe.value = '12';
sandbox.irParaCadastroNovaFuncaoTroca();
assert.deepEqual(Array.from(chamadas.subtab), ['ghe']);
assert.deepEqual(Array.from(chamadas.ghe), ['12']);
assert.equal(chamadas.cargo, 1);
assert.equal(dom.els['gheCargoFuncao-0'].value, 'Soldador Especial');
assert.equal(dom.els['gheCargoCargo-0'].value, 'Soldador Especial');
assert.match(dom.els.gheGerenciarStatus.textContent, /Soldador Especial/);
assert.equal(chamadas.pagina.length, 0);

dom.els.tfForm_funcao.value = '';
dom.els.tfForm_funcaoBusca.value = 'motorista de veiculo pesado';
dom.els.tfForm_ghe.value = '05';
dom.els.tfForm_setor.value = 'TRANSPORTE';
sandbox.irParaCadastroNovaFuncaoTroca();
assert.equal(chamadas.subtab.length, 1, 'atalho não abre cadastro quando a busca já corresponde a uma função');
assert.equal(chamadas.cargo, 1);
assert.equal(dom.els.tfForm_funcao.value, 'MOTORISTA DE VEÍCULO PESADO');
assert.equal(dom.els.tfForm_ghe.value, '12');
assert.match(dom.els.tfForm_funcaoHint.textContent, /já está cadastrada/);

const bloco = html.slice(html.indexOf('id="trocaFuncaoFormCard"'), html.indexOf('id="trocaFuncaoPreview"'));
assert.match(bloco, /id="tfForm_funcaoBusca"/);
assert.match(bloco, /role="combobox"/);
assert.match(bloco, /type="hidden" id="tfForm_funcao"/);
assert.match(bloco, /Criar nova função/);
assert.match(bloco, /irParaCadastroNovaFuncaoTroca\(\)/);
assert.doesNotMatch(bloco, /<input type="text"[^>]*id="tfForm_funcao"/);
assert.match(src, /Selecione a função na lista/);
assert.match(src, /showEfetivoSubtab\('ghe'\)/);
assert.match(src, /adicionarCargoGhe\(\)/);

console.log('troca de função: catálogo, busca sem acento e atalho de cadastro ok');
