const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('🧪 Iniciando teste da subaba Histórico do DDSMA...');

function extrairFuncao(code, name) {
    const header = 'function ' + name + '(';
    const start = code.indexOf(header);
    if (start < 0) throw new Error('Não encontrou ' + header);
    const relative = code.slice(start);
    const end = relative.search(/\n\}/);
    if (end < 0) throw new Error('Função sem fechamento: ' + name);
    return relative.slice(0, end + 2);
}

function contar(texto, trecho) {
    let n = 0;
    let i = 0;
    while ((i = texto.indexOf(trecho, i)) !== -1) {
        n++;
        i += trecho.length;
    }
    return n;
}

const html = fs.readFileSync(path.join('dashboard', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join('dashboard', 'dashboard.css'), 'utf8');
const modulo = fs.readFileSync(path.join('dashboard', 'modules', 'treinamentos_ddsma.js'), 'utf8');
const nucleo = fs.readFileSync(path.join('dashboard', 'dashboard.js'), 'utf8');

assert.ok(html.includes('id="ddsmaSubtabBtn-historico"'), 'Botão da subaba Histórico deve existir');
assert.ok(html.includes('id="ddsmaSubtab-historico"'), 'Container da subaba Histórico deve existir');
assert.ok(html.includes('onclick="showDdsmaSubtab(\'historico\')"'), 'O botão Histórico deve abrir a subaba historico');

const iBtnLancar = html.indexOf('id="ddsmaSubtabBtn-lancar"');
const iBtnHistorico = html.indexOf('id="ddsmaSubtabBtn-historico"');
const iBtnCalendario = html.indexOf('id="ddsmaSubtabBtn-calendario"');
assert.ok(iBtnLancar >= 0 && iBtnHistorico > iBtnLancar && iBtnCalendario > iBtnHistorico, 'Histórico fica entre Lançar DDS e Calendário de Temas');

const iLancar = html.indexOf('id="ddsmaSubtab-lancar"');
const iHistorico = html.indexOf('id="ddsmaSubtab-historico"');
const iCalendario = html.indexOf('id="ddsmaSubtab-calendario"');
assert.ok(iLancar >= 0 && iHistorico > iLancar && iCalendario > iHistorico, 'A subaba Histórico fica depois de Lançar e antes do Calendário');

const lancar = html.slice(iLancar, iHistorico);
const historico = html.slice(iHistorico, iCalendario);
const iForm = lancar.indexOf('id="lancDdsFormCard"');
const iSemana = lancar.indexOf('id="lancDdsSemanaCard"');
assert.ok(iForm >= 0 && iSemana > iForm, 'O formulário e o card da semana continuam em Lançar DDS');
const formulario = lancar.slice(iForm, iSemana);

assert.ok(historico.includes('id="filtroMesDDS"'), 'Filtro de mês fica no Histórico');
assert.ok(historico.includes('id="filtroSetorDDS"'));
assert.ok(historico.includes('id="filtroBuscaDDS"'));
assert.ok(historico.includes('id="btnFiltrarDDS"'));
assert.ok(historico.includes('id="btnLimparFiltrosDDS"'));
assert.ok(historico.includes('id="filtroDdsContador"'));
assert.ok(historico.includes('id="ddsLancamentosRecentesLista"'));
assert.ok(historico.includes('class="db-chart-card"'), 'O histórico fica dentro de um card');
assert.ok(!formulario.includes('id="filtroMesDDS"'), 'O histórico saiu de #lancDdsFormCard');
assert.ok(!formulario.includes('id="ddsLancamentosRecentesLista"'));
assert.ok(!lancar.includes('id="ddsLancamentosRecentesLista"'), 'A lista de histórico não permanece na aba Lançar');

assert.ok(formulario.includes('id="lancDdsAddColabResults"'));
assert.ok(formulario.includes('id="lancDdsEquipeList"'));
assert.ok(formulario.includes('onclick="salvarLancamentoDds()"'), 'O botão de lançar continua no formulário');
assert.ok(lancar.includes('id="lancDdsSemanaCard"'));
assert.ok(/id="lancDdsSemanaCard"[^>]*style="display:\s*none/.test(lancar), 'O card da semana começa oculto');

assert.ok(/id="lancDdsAddColabResults"[^>]*class="db-list db-list-compact"/.test(formulario));
assert.ok(/id="lancDdsAddColabResults"[^>]*style="display:\s*none/.test(formulario), 'A busca avulsa começa fechada');
assert.ok(/id="lancDdsEquipeList"[^>]*class="db-list db-list-compact"/.test(formulario));
assert.ok(!/id="lancDdsAddColabResults"[^>]*min-height:\s*280px/.test(formulario));
assert.ok(!/id="lancDdsEquipeList"[^>]*min-height:\s*280px/.test(formulario));

for (const id of ['filtroMesDDS', 'filtroSetorDDS', 'filtroBuscaDDS']) {
    const tag = historico.slice(historico.indexOf('id="' + id + '"') - 80, historico.indexOf('id="' + id + '"') + 280);
    assert.ok(!/background:\s*#fff/.test(tag), id + ' não pode forçar fundo branco');
    assert.ok(!/#0f172a/.test(tag), id + ' não pode forçar cor clara fixa');
}

assert.equal(contar(html, 'id="ddsmaSubtabBtn-historico"'), 1);
assert.equal(contar(html, 'id="ddsmaSubtab-historico"'), 1);
assert.equal(contar(html, 'id="filtroMesDDS"'), 1);
assert.equal(contar(html, 'id="ddsLancamentosRecentesLista"'), 1);

assert.match(css, /\.db-list\s*\{[^}]*min-height:\s*280px/);
assert.match(css, /\.db-list-compact\s*\{[^}]*min-height:\s*0[^}]*flex:\s*0\s+1\s+auto/);
assert.ok(css.indexOf('.db-list-compact') > css.indexOf('.db-list {'), 'A classe compacta vem depois de .db-list e cobre o min-height');
assert.ok(!/\.db-list\s*\{[^}]*min-height:\s*0/.test(css), '.db-list global permanece com altura mínima');
assert.match(css, /body\.dark-mode input\[type="month"\]/);
assert.match(css, /body\.dark-mode input\[type="time"\]/);
assert.match(css, /\.db-filter-buttons\s*\{[^}]*flex-wrap:\s*wrap/);

assert.ok(html.includes('dashboard.js?v=' + fs.readFileSync(require('node:path').join(__dirname, '../dashboard.js'), 'utf8').match(/var VERSAO_PAINEL = 'v([0-9.]+)'/)[1]), 'Cache-buster do núcleo deve acompanhar o marcador do painel');
assert.ok(html.includes('modules/treinamentos_ddsma.js?v=303.20'), 'Cache-buster de treinamentos_ddsma.js deve ser 303.20');
assert.ok(html.includes('dashboard.css?v=296.4'), 'Cache-buster de dashboard.css deve ser 296.4');

const copias = [
    ['treinamentos_ddsma.js', modulo],
    ['dashboard.js', nucleo]
];
for (const [nome, code] of copias) {
    const abas = extrairFuncao(code, 'showDdsmaSubtab');
    assert.ok(abas.includes("['visao', 'lancar', 'historico', 'calendario', 'frente', 'imprimir', 'relatorio', 'config']"), nome + ' deve listar a aba historico');
    assert.match(abas, /if\s*\(\s*tab\s*===\s*'historico'\s*\)\s*renderDdsLancamentosRecentes\(\)/, nome + ' redesenha o histórico ao abrir a aba');
    assert.ok(!/if\s*\(\s*tab\s*===\s*'lancar'\s*\)\s*renderDdsLancamentosRecentes\(\)/.test(abas), nome + ' não redesenha o histórico ao abrir Lançar');

    const editar = extrairFuncao(code, 'editarLoteDds');
    const iTroca = editar.indexOf("showDdsmaSubtab('lancar')");
    const iPreenche = editar.indexOf("getElementById('lancDdsData')");
    assert.ok(iTroca >= 0 && iPreenche > iTroca, nome + ' abre Lançar DDS antes de preencher o formulário');
    assert.ok(editar.includes('carregarEquipeFrenteDds()'));
    assert.ok(editar.includes('lancDdsEditandoAviso'));
    assert.ok(editar.includes('renderListaPresencaDds()'));
    assert.ok(editar.includes("getElementById('lancDdsFormCard')"));

    const filtro = extrairFuncao(code, 'filterDdsAddColabLista');
    assert.ok(filtro.includes('q.length < 2'));
    assert.ok(filtro.includes("container.style.display = 'none'"));
    assert.ok(filtro.includes("container.style.display = ''"));

    assert.ok(extrairFuncao(code, 'salvarLancamentoDds').includes('renderDdsLancamentosRecentes()'), nome);
    assert.ok(extrairFuncao(code, 'salvarLancamentoDdsSemana').includes('renderDdsLancamentosRecentes()'), nome);
    assert.ok(extrairFuncao(code, 'salvarLancamentoDdsSemana').includes('aba "Histórico"'), nome + ' cita a aba Histórico na duplicidade da semana');
    const carga = code.slice(code.indexOf('function loadTreinamentosData('), code.indexOf('function loadTreinamentosData(') + 8000);
    assert.ok(carga.includes('renderDdsLancamentosRecentes()'), nome + ' redesenha o histórico ao carregar os dados');
}

assert.equal(
    extrairFuncao(modulo, 'showDdsmaSubtab'),
    extrairFuncao(nucleo, 'showDdsmaSubtab'),
    'showDdsmaSubtab deve ser igual nas duas cópias'
);
assert.equal(
    extrairFuncao(modulo, 'filterDdsAddColabLista'),
    extrairFuncao(nucleo, 'filterDdsAddColabLista'),
    'filterDdsAddColabLista deve ser igual nas duas cópias'
);
assert.equal(
    extrairFuncao(modulo, 'editarLoteDds'),
    extrairFuncao(nucleo, 'editarLoteDds'),
    'editarLoteDds deve ser igual nas duas cópias'
);

const container = { innerHTML: 'antigo', style: { display: 'block' } };
global.document = { getElementById(id) { return id === 'lancDdsAddColabResults' ? container : null; } };
global.allEfetivo = [
    { id: '10', nome: 'JOAO SILVA', funcao: 'Pedreiro' },
    { id: '20', nome: 'MARIA SOUZA', funcao: 'Auxiliar' }
];
global.lancDdsEquipe = new Map();
global.escapeHTML = (s) => String(s == null ? '' : s);
global.colaboradorEstaAtivo = () => true;
eval(extrairFuncao(modulo, 'filterDdsAddColabLista'));

filterDdsAddColabLista('j');
assert.equal(container.innerHTML, '');
assert.equal(container.style.display, 'none');

filterDdsAddColabLista('joao');
assert.equal(container.style.display, '');
assert.ok(container.innerHTML.includes('JOAO SILVA'));

filterDdsAddColabLista('zzzz');
assert.equal(container.innerHTML, '');
assert.equal(container.style.display, 'none');

filterDdsAddColabLista('');
assert.equal(container.style.display, 'none');

console.log('✅ Subaba Histórico do DDSMA validada nas duas cópias.');
