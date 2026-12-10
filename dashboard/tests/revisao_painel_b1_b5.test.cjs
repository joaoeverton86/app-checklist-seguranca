// Regressões da revisão do Painel de 10/12/2026 (itens B1–B5, B8, B11, B12).
// Extrai as funções reais de dashboard/dashboard.js e
// dashboard/modules/efetivo_ferias.js para um sandbox com DOM mínimo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raizDashboard = path.join(__dirname, '..');
const fontePainel = fs.readFileSync(path.join(raizDashboard, 'dashboard.js'), 'utf8');
const fonteEfetivo = fs.readFileSync(path.join(raizDashboard, 'modules', 'efetivo_ferias.js'), 'utf8');
const fonteIndex = fs.readFileSync(path.join(raizDashboard, 'index.html'), 'utf8');

function extrair(fonte, inicio, fim) {
    const i = fonte.indexOf(inicio);
    assert.ok(i >= 0, 'marcador inicial não encontrado: ' + inicio);
    const j = fonte.indexOf(fim, i);
    assert.ok(j > i, 'marcador final não encontrado: ' + fim);
    return fonte.slice(i, j);
}

function criarSandbox() {
    const elementos = {};
    const sandbox = {
        console,
        document: {
            getElementById(id) {
                if (!elementos[id]) elementos[id] = { textContent: '', innerHTML: '', style: {}, value: '' };
                return elementos[id];
            }
        },
        renderChecklistPendentesLista() {},
        _elementos: elementos
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    return sandbox;
}

function carregarFuncoesDeChecklist(sandbox) {
    vm.runInContext(extrair(fontePainel, 'function parseLocalDateBase', '// Portado de app.js (recalcularStatsChecklist)'), sandbox);
    vm.runInContext(extrair(fontePainel, 'function recalcularStatsChecklist', '\nvar allChecklists = [];'), sandbox);
    vm.runInContext(extrair(fontePainel, 'function renderKPIs', '\n// O painel não grava checklist.'), sandbox);
}

test('B4: data estrita devolve null para ausente/inválida; legado continua caindo em hoje', () => {
    const s = criarSandbox();
    carregarFuncoesDeChecklist(s);
    assert.equal(s.parseLocalDateEstrita(''), null);
    assert.equal(s.parseLocalDateEstrita(undefined), null);
    assert.equal(s.parseLocalDateEstrita('não-é-data'), null);
    assert.equal(s.parseLocalDateEstrita('2026-01-31').getDate(), 31);
    // Roundtrip civil (parecer do Grok): data impossível é rejeitada na estrita…
    assert.equal(s.parseLocalDateEstrita('2026-02-31'), null);
    assert.equal(s.parseLocalDateEstrita('2026/02/31'), null, 'YYYY/MM/DD com barra também rejeita data impossível');
    assert.equal(s.parseLocalDateEstrita('2026/02/28').getDate(), 28);
    assert.equal(s.parseLocalDateEstrita('2026-02-31T03:00:00Z'), null, 'timestamp com data impossível também é rejeitado');
    assert.equal(s.parseLocalDateEstrita('31/02/2026'), null);
    assert.equal(s.parseLocalDateEstrita('2026-02-28').getDate(), 28);
    // …mas o parser legado mantém o comportamento atual (31/02 vira 03/03).
    assert.equal(s.parseLocalDate('2026-02-31').getMonth(), 2, 'legado preservado: fevereiro impossível rola para março');
    assert.equal(s.parseLocalDate('2026-01-31').getDate(), 31);
    assert.ok(!isNaN(s.parseLocalDate('').getTime()), 'compatibilidade legada preservada (outro realm do vm)');
});

test('B3: checklist do dia 31 cabe no fim do mês (23:59) e estoura o fim antigo (00:00)', () => {
    const s = criarSandbox();
    carregarFuncoesDeChecklist(s);
    const dt = s.parseLocalDateEstrita('2026-01-31');
    const fimAntigo = new Date(2026, 0, 31, 0, 0, 0, 0);
    const limiteSuperior = new Date(2026, 1, 1, 0, 0, 0, 0);
    assert.ok(dt > fimAntigo, 'prova do defeito: meio-dia do dia 31 passa do fim antigo');
    assert.ok(dt < limiteSuperior, 'correção: antes do limite superior exclusivo (dia 1 do mês seguinte)');
    assert.ok(fontePainel.includes('dt < limiteSuperiorMes'), 'fallback usa limite superior exclusivo');
    assert.ok(fontePainel.includes('chaveMesDaDataChecklist(c && c.date) === chaveMes'), 'gráfico usa a mesma chave de mês civil de Brasília dos KPIs');
    assert.ok(fontePainel.includes('mesCivilAmericaSaoPaulo(now)'), 'os 6 meses ancoram no mês civil de Brasília, não no fuso do navegador');
    assert.ok(fontePainel.includes('(em andamento)'), 'mês corrente marcado como parcial');
});

test('B5: checklist vazio é Sem Avaliação, não Liberado; interdição explícita continua valendo', () => {
    const s = criarSandbox();
    carregarFuncoesDeChecklist(s);
    assert.equal(s.normalizarStatusChecklist('', { items: {} }), 'sem_avaliacao');
    assert.equal(s.normalizarStatusChecklist('Liberado', { items: {} }), 'sem_avaliacao');
    assert.equal(s.normalizarStatusChecklist('Interditado', { items: {} }), 'interditado');
    assert.equal(s.normalizarStatusChecklist('', { items: { a: { status: 'NC' } } }), 'liberado_restricao');
    assert.equal(s.normalizarStatusChecklist('', { items: { a: { status: 'C' } } }), 'liberado');
    assert.equal(s.normalizarStatusChecklist('Liberado', { items: { a: { status: 'NA' }, b: { status: 'NA' } } }), 'sem_avaliacao', 'só N/A avaliado não é liberado');
});

test('B5 revisão Codex: empate no mesmo dia decide pelo horário; fora do cadastro não conta', () => {
    const s = criarSandbox();
    carregarFuncoesDeChecklist(s);
    const equipamentos = [
        { patrimonio: 'EQ-1', nome: 'Equip 1', categoria: 'A', empresa: 'COP' },
        { patrimonio: 'EQ-2', nome: 'Equip 2', categoria: 'A', empresa: 'COP' }
    ];
    const checklists = [
        // EQ-1: mais recente do dia (15h, liberado) vem PRIMEIRO na lista —
        // a ordem da lista não pode vencer o horário. O de 08h era interdição
        // por NC de freio; o de 07h, só N/A.
        { patrimonio: 'EQ-1', date: '2026-12-05T15:00:00-03:00', status_checklist: 'Liberado', items: { a: { status: 'C' } } },
        { patrimonio: 'EQ-1', date: '2026-12-05T08:00:00-03:00', status_checklist: '', items: { freio: { status: 'NC' } } },
        { patrimonio: 'EQ-1', date: '2026-12-05T07:00:00-03:00', status_checklist: '', items: { a: { status: 'NA' } } },
        // Patrimônio fora do cadastro filtrado: não entra no status nem na cobertura.
        { patrimonio: 'EQ-FORA', date: '2026-12-05T10:00:00-03:00', status_checklist: 'Liberado', items: { a: { status: 'C' } } },
        // EQ-2: único checklist só com N/A → realizado, sem avaliação.
        { patrimonio: 'EQ-2', date: '2026-12-04', status_checklist: 'Liberado', items: { a: { status: 'NA' } } }
    ];
    s.renderKPIs(equipamentos, checklists);
    assert.equal(s._elementos.kpiLiberados.textContent, 1, 'só o EQ-1, pelo checklist das 15h');
    assert.equal(s._elementos.kpiInterditados.textContent, 0, 'EQ-FORA não conta; interdição das 08h foi superada');
    assert.equal(s._elementos.kpiSemAvaliacao.textContent, 1, 'EQ-2 só teve N/A');
    assert.equal(s._elementos.kpiRealizados.textContent, 2);
    assert.equal(s._elementos.kpiCobertura.textContent, '100%');
});

test('B2+B5+B11+B12: cobertura, conformidade sem N/A, status por equipamento e patrimônio normalizado', () => {
    const s = criarSandbox();
    carregarFuncoesDeChecklist(s);
    const equipamentos = [
        { patrimonio: 'EQ-1', nome: 'Equip 1', categoria: 'A', empresa: 'COP' },
        { patrimonio: 'eq-2', nome: 'Equip 2', categoria: 'A', empresa: 'COP' },
        { patrimonio: 'EQ-3', nome: 'Equip 3', categoria: 'A', empresa: 'COP' },
        { patrimonio: '', nome: 'Sem patrimônio', categoria: 'A', empresa: 'COP' }
    ];
    const checklists = [
        // EQ-1: dois checklists no mês — vale o mais recente (liberado).
        { patrimonio: 'EQ-1', date: '2026-12-01', status_checklist: '', items: { a: { status: 'NC' } } },
        { patrimonio: 'EQ-1', date: '2026-12-05', status_checklist: 'Liberado', items: { a: { status: 'C' }, b: { status: 'C' }, c: { status: 'NA' } } },
        // eq-2 em minúsculas no equipamento: casa pelo patrimônio normalizado.
        { patrimonio: 'EQ-2', date: '2026-12-03', status_checklist: '', items: { a: { status: 'NC' }, b: { status: 'C' } } },
        // EQ-3: checklist vazio conta como realizado, mas Sem Avaliação.
        { patrimonio: 'EQ-3', date: '2026-12-04', status_checklist: '', items: {} },
        // Sem patrimônio: não realiza nenhum equipamento sem identificação.
        { patrimonio: '', date: '2026-12-04', status_checklist: 'Liberado', items: { a: { status: 'C' } } }
    ];
    const retorno = s.renderKPIs(equipamentos, checklists);

    assert.equal(s._elementos.kpiCobertura.textContent, '75%', '3 de 4 equipamentos verificados');
    // C=4 (2+1+1), NC=2, NA=1 → 4/(4+2)=67%; com N/A no denominador seria 57%.
    assert.equal(s._elementos.kpiConformidade.textContent, '67%');
    assert.match(s._elementos.kpiConformidadeNA.textContent, /N\/A: 1/);
    assert.equal(s._elementos.kpiLiberados.textContent, 1, 'EQ-1 conta 1 vez pelo checklist mais recente');
    assert.equal(s._elementos.kpiRestricao.textContent, 1);
    assert.equal(s._elementos.kpiSemAvaliacao.textContent, 1);
    assert.equal(s._elementos.kpiInterditados.textContent, 0);
    assert.equal(s._elementos.kpiRealizados.textContent, 3);
    assert.equal(s._elementos.kpiPendentes.textContent, 1, 'equipamento sem patrimônio fica pendente');

    const porChave = Object.fromEntries(retorno.kpis.map(k => [k.key, k]));
    assert.equal(porChave.cobertura.value, '75%');
    assert.equal(porChave.conformidade.value, '67%');
    assert.match(porChave.conformidade.label, /itens inspecionados/);
    assert.equal(porChave.semAvaliacao.value, 1);
    assert.match(porChave.liberados.label, /equipamentos/);
});

test('B1 mesclado: boot pede só os totais com sessão Auth e cache por usuário, sem select=*', () => {
    assert.ok(fonteIndex.includes('id="compPropriosQtd">—<'), 'HTML não começa mais em 0');
    assert.ok(fonteIndex.includes('id="compTotalQtd">—<'));
    assert.ok(fonteIndex.includes('id="compAClassificarQtd"'), 'badge "a classificar" presente');
    const trechoBoot = extrair(fontePainel, 'async function loadData()', 'function setStatus');
    assert.ok(trechoBoot.includes('window.carregarCardComposicaoGeral?.()'), 'loadData dispara o carregamento do card');
    assert.ok(!trechoBoot.includes('carregarEfetivoParaComposicaoGeral'), 'boot não baixa mais a tabela inteira');
    assert.ok(fonteEfetivo.includes('window.atualizarCardComposicaoGeral = atualizarCardComposicaoGeral'));
    assert.ok(fonteEfetivo.includes('window.carregarCardComposicaoGeral = carregarCardComposicaoGeral'));
    const trechoCarregar = extrair(fonteEfetivo, 'async function carregarCardComposicaoGeral', 'function atualizarCardComposicaoGeral');
    assert.ok(trechoCarregar.includes("'?select=id,status,dt_admissao,dt_demissao,estabilidade,os_obs&order=id'"), 'campos limitados à contagem e só colunas do schema real');
    assert.ok(!trechoCarregar.includes('os_obs,empresa'), 'colunas inexistentes no schema não são pedidas no select');
    const trechoRenderAll = extrair(fontePainel, 'function renderAll()', '\nfunction renderTituloPeriodo');
    assert.ok(!trechoRenderAll.includes('atualizarCardComposicaoGeral'), 'renderAll não contorna a sessão Auth do boot com dados em memória');
    assert.ok(!trechoCarregar.includes('select=*'), 'sem select=* no card (nada de CPF/RG)');
    assert.ok(trechoCarregar.includes("sessao.user.id"), 'cache separado por usuário');
    assert.ok(fontePainel.includes('token || await authTokenDashboard()'), 'supabaseFetch aceita token da sessão');

    const s = criarSandbox();
    s.colaboradorEstaAtivo = (e) => !!e && !!e.dt_admissao && !e.dt_demissao;
    s.colaboradorEhTerceiro = (e) => String(e.empresa || '').toUpperCase() === 'ARTEC';
    s.colaboradorVinculoAClassificar = (e) => String(e.empresa || '').toUpperCase() === 'DESCONHECIDA';
    const elAClassificar = s.document.getElementById('compAClassificarQtd');
    elAClassificar.parentElement = { style: {} };
    s.allEfetivo = [
        { empresa: 'COP', dt_admissao: '2026-01-01' },
        { empresa: 'COP', dt_admissao: '2026-01-01' },
        { empresa: 'COP', dt_admissao: '2026-01-01', dt_demissao: '2026-02-01' },
        { empresa: 'ARTEC', dt_admissao: '2026-01-01' },
        { empresa: 'DESCONHECIDA', dt_admissao: '2026-01-01' }
    ];
    vm.runInContext(extrair(fonteEfetivo, 'function atualizarCardComposicaoGeral', '\nfunction abrirModalNovoTerceiro'), s);
    s.atualizarCardComposicaoGeral();
    assert.equal(s._elementos.compPropriosQtd.textContent, 2);
    assert.equal(s._elementos.compTerceirosQtd.textContent, 1);
    assert.equal(s._elementos.compTotalQtd.textContent, 3, 'total exclui "a classificar"');
    assert.equal(elAClassificar.textContent, 1);
});

test('B8: empresa própria reconhecida não vira terceiro; desconhecida sem marcador é "a classificar"', () => {
    const s = criarSandbox();
    vm.runInContext(extrair(fonteEfetivo, 'function normalizarEmpresaVinculo', '\nfunction obterDadosVinculoTerceiro'), s);
    const ehT = s.colaboradorEhTerceiro;
    const aClassificar = s.colaboradorVinculoAClassificar;
    assert.equal(ehT({ empresa: 'CONSÓRCIO OPERADOR' }), false);
    assert.equal(ehT({ empresa: 'COP RAMAL DO AGRESTE' }), false);
    assert.equal(ehT({ empresa: 'COPAR' }), false);
    assert.equal(ehT({ empresa: 'COP', tipo_vinculo: 'próprio' }), false);
    assert.equal(ehT({ empresa: 'COP', estabilidade: 'PJ' }), true);
    assert.equal(ehT({ empresa: '' }), false);
    // Decisão do João (10/12/2026): empresa desconhecida, sem marcador
    // explícito, não é terceiro confirmado — fica "a classificar".
    assert.equal(aClassificar({ empresa: 'ARTEC' }), true);
    assert.equal(ehT({ empresa: 'CONSORCIOXYZ LTDA' }), true, 'prefixo CONSORCIO sem fronteira não promove a próprio');
    assert.equal(aClassificar({ empresa: 'CONSORCIOXYZ LTDA' }), true);
    assert.equal(ehT({ empresa: 'CONSORCIO FORNECEDOR LTDA' }), true, 'só nomes oficiais exatos são próprios reconhecidos');
    assert.equal(aClassificar({ empresa: 'CONSORCIO FORNECEDOR LTDA' }), true);
    // B1/os_obs: empresa só no metadado do os_obs (sem marcador explícito)
    // entra na regra 4 como "a classificar", não como próprio.
    assert.equal(ehT({ os_obs: '[EMPRESA:ARTEC] observação' }), true);
    assert.equal(aClassificar({ os_obs: '[EMPRESA:ARTEC] observação' }), true);
    assert.equal(aClassificar({ os_obs: '[VINCULO:PJ|EMPRESA:ARTEC] observação' }), false, 'marcador explícito no os_obs é terceiro confirmado');
    assert.equal(ehT({ os_obs: '[EMPRESA:COP] observação' }), false);
    assert.equal(ehT({ os_obs: '[VINCULO:|EMPRESA:ARTEC] observação' }), true, 'EMPRESA depois do | do bloco combinado é lida');
    assert.equal(aClassificar({ os_obs: '[VINCULO:|EMPRESA:ARTEC] observação' }), true, 'VINCULO vazio não é marcador explícito: fica a classificar');
    assert.ok(fonteEfetivo.includes('kpiTotal.textContent = totalConfirmados'), 'Total do painel exclui "a classificar"');
    assert.ok(fonteEfetivo.includes('empresasConfirmadas.size'), 'Empresas exclui "a classificar"');
    assert.ok(fonteEfetivo.includes("e.status === 'ATIVO' && !e.dt_demissao && !ehAClassificar(e)"), 'painel de Terceiros não soma "a classificar" como terceiro');
    assert.equal(ehT({ empresa: 'ARTEC' }), true, 'contagens legadas não reclassificam em silêncio');
    assert.equal(aClassificar({ empresa: 'ARTEC', estabilidade: 'TERCEIRO' }), false, 'marcador explícito é terceiro confirmado');
    assert.equal(aClassificar({ empresa: 'COP' }), false);
    assert.equal(aClassificar({ empresa: '' }), false);
});
