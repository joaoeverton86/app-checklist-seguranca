const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('🧪 Iniciando Teste do Ranking de Consumo de EPI por Colaborador...');

function extractFn(code, name) {
    const re = new RegExp('function ' + name + '\\([\\s\\S]*?\\r?\\n\\}');
    const match = code.match(re);
    if (!match) throw new Error('Não encontrou function ' + name);
    return match[0];
}

const modulePath = path.join('dashboard', 'modules', 'epi_estoque.js');
const htmlPath = path.join('dashboard', 'index.html');
const code = fs.readFileSync(modulePath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Verificação de marcação em dashboard/index.html
assert.ok(html.includes('id="epiSubtabBtn-ranking"'), 'Botão da subaba Ranking deve existir em dashboard/index.html');
assert.ok(html.includes('id="epiSubtab-ranking"'), 'Container da subaba Ranking deve existir em dashboard/index.html');
assert.ok(html.includes('modules/epi_estoque.js?v=303.14'), 'Cache-buster de epi_estoque.js deve estar atualizado para v=303.14');

// 2. Ambiente DOM mínimo em memória (sem rede, sem disco, sem subprocessos)
const elements = {};
function el(id, extras) {
    if (!elements[id]) {
        elements[id] = Object.assign({
            id,
            innerHTML: '',
            value: '',
            textContent: '',
            style: { display: '' },
            classList: {
                _set: new Set(),
                add(c) { this._set.add(c); },
                remove(c) { this._set.delete(c); },
                toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); },
                contains(c) { return this._set.has(c); }
            }
        }, extras || {});
    }
    return elements[id];
}

global.document = {
    getElementById(id) { return elements[id] || null; }
};

global.escapeHTML = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

global.toISODateLocal = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

global.formatSimpleDate = (s) => {
    if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '';
    const [y, m, d] = s.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
};

global.colaboradorEstaAtivo = (c) => !c || String(c.status || 'Ativo').toLowerCase() === 'ativo';
global.LOGO_COP_BASE64 = 'data:image/png;base64,TESTE';

const calls = {
    showEpiSubtab: [],
    popularEpiColabDatalist: 0,
    renderEpiHistoricoColaborador: 0,
    impressao: []
};
global.showEpiSubtab = (t) => calls.showEpiSubtab.push(t);
global.popularEpiColabDatalist = () => { calls.popularEpiColabDatalist += 1; };
global.renderEpiHistoricoColaborador = () => { calls.renderEpiHistoricoColaborador += 1; };
global.abrirDocumentoHtmlParaImpressao = (docHtml, titulo) => calls.impressao.push({ docHtml, titulo });
global.alert = () => {};

// Carrega funções reais do módulo
global.epiRankingEstado = { ultimoResultado: null, expandidos: new Set() };
global.EPI_RANKING_MOTIVO_LABELS = {
    perda: 'Perda',
    dano: 'Dano/Rompimento',
    desgaste: 'Desgaste Natural',
    troca_tamanho: 'Troca de Tamanho',
    vencimento: 'Vencimento (CA)'
};
global.EPI_RANKING_TIPO_ENTREGA_LABELS = {
    inicial: 'Inicial',
    reposicao: 'Reposição',
    troca: 'Troca'
};

[
    'sanitizarSetorDemandaEpi',
    'calcularPeriodoRankingEpi',
    'calcularRankingEpiColaboradores',
    'popularFiltrosRankingEpi',
    'onEpiRankingPeriodoChange',
    'onEpiRankingFiltroChange',
    'filtrarRankingEpiPorSetor',
    'limparFiltrosRankingEpi',
    'toggleDetalheRankingEpi',
    'abrirHistoricoEpiDoRanking',
    'formatarMotivosRankingEpi',
    'renderTabelaRankingEpi',
    'renderEpiRankingColaboradores',
    'imprimirRankingEpiColaboradores'
].forEach(fnName => {
    eval('global.' + fnName + ' = ' + extractFn(code, fnName));
});

// 3. Base fictícia de teste (somente em memória)
global.allEpiCatalogo = [
    { id: 'EPI-1', descricao: 'Luva Vaqueta Mista', tipo_protecao: 'maos', ca: '12345', ativo: true },
    { id: 'EPI-2', descricao: 'Óculos Incolor Antiembaçante', tipo_protecao: 'olhos', ca: '54321', ativo: true },
    { id: 'EPI-3', descricao: 'Botina de Segurança Bico Composite', tipo_protecao: 'pes', ca: '99887', ativo: true }
];

global.allEfetivo = [
    { id: '101', nome: 'JOÃO CARLOS DA SILVA', funcao: 'Pedreiro', setor: 'CIVIL', status: 'Ativo' },
    { id: '102', nome: 'MARCOS ANTONIO', funcao: 'Servente', setor: 'MANUTENÇÃO CIVIL', status: 'Ativo' },
    { id: '103', nome: "PEDRO D'AVILA <TESTE>", funcao: 'Ajudante', setor: 'MANUTENÇÃO CIVIL', status: 'Demitido' },
    { id: '201', nome: 'ANA PAULA LIMA', funcao: 'Eletricista', setor: 'ELÉTRICA', status: 'Ativo' }
];

global.allEpiEntregas = [
    // Equipe MANUTENÇÃO CIVIL (3 colaboradores: 101 = 10 un, 102 = 2 un, 103 = 3 un => média = 5,0 un; 101 tem 2,0x média)
    { id: 'E1', matricula: '101', nome: 'JOÃO CARLOS DA SILVA', setor: 'CIVIL', epi_catalogo_id: 'EPI-1', quantidade: 4, data_entrega: '2026-11-10', tipo_entrega: 'reposicao', motivo_reposicao: 'perda', observacoes: 'Perdeu em campo' },
    { id: 'E2', matricula: '101', nome: 'JOÃO CARLOS DA SILVA', setor: 'CIVIL', epi_catalogo_id: 'EPI-1', quantidade: 4, data_entrega: '2026-11-22', tipo_entrega: 'reposicao', motivo_reposicao: 'dano' },
    { id: 'E3', matricula: '101', nome: 'JOÃO CARLOS DA SILVA', setor: 'CIVIL', epi_catalogo_id: 'EPI-2', quantidade: 2, data_entrega: '2026-10-15', tipo_entrega: 'inicial' },
    { id: 'E4', matricula: '102', nome: 'MARCOS ANTONIO', setor: '', epi_catalogo_id: 'EPI-1', quantidade: 2, data_entrega: '2026-11-05', tipo_entrega: 'inicial' },
    { id: 'E5', matricula: '103', nome: "PEDRO D'AVILA <TESTE>", setor: 'MANUTENÇÃO CIVIL', epi_catalogo_id: 'EPI-3', quantidade: 3, data_entrega: '2026-11-18', tipo_entrega: 'reposicao', motivo_reposicao: 'desgaste' },
    // Equipe MANUTENÇÃO ELÉTRICA (1 colaborador => único na equipe, ratioEquipe = null)
    { id: 'E6', matricula: '201', nome: 'ANA PAULA LIMA', setor: 'ELETRICA', epi_catalogo_id: 'EPI-1', quantidade: 6, data_entrega: '2026-11-28', tipo_entrega: 'reposicao', motivo_reposicao: '' },
    // Entrega antiga fora dos últimos 3 meses (ref 2026-12-03 => início 2026-10-01)
    { id: 'E7', matricula: '102', nome: 'MARCOS ANTONIO', setor: 'MANUTENÇÃO CIVIL', epi_catalogo_id: 'EPI-1', quantidade: 20, data_entrega: '2026-05-10', tipo_entrega: 'reposicao', motivo_reposicao: 'desgaste' }
];

const refDate = new Date(2026, 11, 3); // 2026-12-03

// 4. Cálculo padrão (Últimos 3 meses)
const r3m = global.calcularRankingEpiColaboradores({ periodo: '3m', refDate });
assert.strictEqual(r3m.totais.totalColaboradores, 4, 'Deve listar 4 colaboradores nos últimos 3 meses');
assert.strictEqual(r3m.totais.totalUnidades, 21, 'Total de unidades nos últimos 3 meses deve ser 21 (exclui maio)');
assert.strictEqual(r3m.ranking[0].matricula, '101', 'Líder do ranking deve ser matrícula 101');
assert.strictEqual(r3m.ranking[0].totalUnidades, 10);
assert.strictEqual(r3m.ranking[0].setor, 'MANUTENÇÃO CIVIL', 'Setor CIVIL deve ser normalizado para MANUTENÇÃO CIVIL');
assert.strictEqual(r3m.ranking[0].mediaEquipe, 5, 'Média da equipe MANUTENÇÃO CIVIL deve ser 5,0 un');
assert.strictEqual(r3m.ranking[0].ratioEquipe, 2, 'Desvio do colaborador 101 deve ser 2,0x a média da equipe');
assert.strictEqual(r3m.ranking[0].acimaMediaEquipe, true, 'Colaborador 101 deve ser marcado acima da média (>= 1.5x)');

const ana = r3m.ranking.find(c => c.matricula === '201');
assert.strictEqual(ana.ratioEquipe, null, 'Colaborador único na equipe não deve ter razão de desvio');
assert.strictEqual(ana.motivosSemInfo, 1, 'Reposição sem motivo deve ser contabilizada em motivosSemInfo');

const marcos = r3m.ranking.find(c => c.matricula === '102');
assert.strictEqual(marcos.setor, 'MANUTENÇÃO CIVIL', 'Entrega sem setor deve herdar setor do Efetivo');

// 5. Filtro somente reposições + categoria mãos (luvas)
const rRepMaos = global.calcularRankingEpiColaboradores({
    periodo: '3m',
    tipoProtecao: 'maos',
    tipoEntrega: 'reposicao',
    refDate
});
assert.strictEqual(rRepMaos.totais.totalColaboradores, 2, 'Somente 101 e 201 tiveram reposição de luvas nos últimos 3 meses');
assert.strictEqual(rRepMaos.ranking[0].totalUnidades, 8);
assert.strictEqual(rRepMaos.ranking[1].totalUnidades, 6);

// 6. Período personalizado com datas invertidas deve normalizar automaticamente
const rCustom = global.calcularRankingEpiColaboradores({
    periodo: 'personalizado',
    dataInicio: '2026-05-31',
    dataFim: '2026-05-01',
    refDate
});
assert.strictEqual(rCustom.totais.totalColaboradores, 1);
assert.strictEqual(rCustom.ranking[0].matricula, '102');
assert.strictEqual(rCustom.ranking[0].totalUnidades, 20);

// 7. Renderização DOM, expansão de detalhe, filtro por clique na equipe, atalho histórico e impressão
el('epiRanking_filtroPeriodo', { value: 'todos' });
el('epiRanking_filtroSetor', { value: 'todos' });
el('epiRanking_filtroTipo', { value: 'todos' });
el('epiRanking_filtroItem', { value: '' });
el('epiRanking_filtroTipoEntrega', { value: 'todos' });
el('epiRanking_ordem', { value: 'unidades' });
el('epiRanking_busca', { value: '' });
el('epiRanking_dataInicio', { value: '' });
el('epiRanking_dataFim', { value: '' });
el('epiRankingCatalogoList');
el('epiRankingPeriodoResumo');
el('kpiRankingEpiTotalUnidades');
el('kpiRankingEpiColaboradores');
el('kpiRankingEpiMediaColab');
el('kpiRankingEpiLider');
el('kpiRankingEpiLiderSub');
el('kpiRankingEpiReposicoes');
el('kpiRankingEpiReposicoesSub');
el('epiRankingResumoEquipes');
el('epiRankingEquipesCount');
el('epiRankingTabelaWrap');
el('epiRankingContagemLinhas');
el('epiHistoricoColabInput');

global.renderEpiRankingColaboradores();
assert.strictEqual(el('kpiRankingEpiTotalUnidades').textContent, '41');
assert.strictEqual(el('kpiRankingEpiColaboradores').textContent, '4');
assert.ok(el('epiRankingTabelaWrap').innerHTML.includes('MARCOS ANTONIO'), 'Tabela deve exibir o líder do histórico completo');
assert.ok(!el('epiRankingTabelaWrap').innerHTML.includes('<TESTE>'), 'HTML malicioso/especial deve ser escapado');
assert.ok(el('epiRankingTabelaWrap').innerHTML.includes('&lt;TESTE&gt;'), 'Nome escapado deve estar presente na tabela');

// Expande detalhe do primeiro colocado
global.toggleDetalheRankingEpi(0);
assert.ok(el('epiRankingTabelaWrap').innerHTML.includes('Detalhamento das'), 'Clique em Detalhar deve expandir lista de entregas');

// Clique no card de equipe filtra e segundo clique limpa
global.filtrarRankingEpiPorSetor('MANUTENÇÃO ELÉTRICA');
assert.strictEqual(el('epiRanking_filtroSetor').value, 'MANUTENÇÃO ELÉTRICA');
assert.strictEqual(el('kpiRankingEpiColaboradores').textContent, '1');
global.filtrarRankingEpiPorSetor('MANUTENÇÃO ELÉTRICA');
assert.strictEqual(el('epiRanking_filtroSetor').value, 'todos');

// Atalho para histórico/ficha
global.abrirHistoricoEpiDoRanking(0);
assert.deepStrictEqual(calls.showEpiSubtab, ['historico']);
assert.strictEqual(calls.renderEpiHistoricoColaborador, 1);
assert.ok(el('epiHistoricoColabInput').value.includes('102 - MARCOS ANTONIO'));

// Impressão via função padronizada (sem window.open)
global.imprimirRankingEpiColaboradores();
assert.strictEqual(calls.impressao.length, 1);
assert.strictEqual(calls.impressao[0].titulo, 'Ranking_Consumo_EPI_Colaboradores');
assert.ok(calls.impressao[0].docHtml.includes('Ranking Interno de Consumo de EPI por Colaborador'));

console.log('✅ Todos os cenários do Ranking de Consumo de EPI passaram com sucesso!');
