const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const periodo = require(path.join(__dirname, '..', '..', 'checklist-pendencias.js'));

// 2026-12-09T01:30:00.000Z = 8/12/2026 22:30 em Brasília (UTC-3, sem horário de verão).
// toISOString() nesse instante devolve 2026-12-09 — o dia seguinte, que era o defeito.
const NOITE_BRASILIA = new Date('2026-12-09T01:30:00.000Z');

test('data YYYY-MM-DD e ISO T03:00:00.000Z caem no mesmo mês em America/Sao_Paulo', () => {
    assert.equal(periodo.chaveMesDaDataChecklist('2026-11-15'), '2026-11');
    assert.equal(periodo.chaveMesDaDataChecklist('2026-11-15T03:00:00.000Z'), '2026-11');
    assert.equal(periodo.checklistContaNoMes('2026-11-15', '2026-11'), true);
    assert.equal(periodo.checklistContaNoMes('2026-11-15T03:00:00.000Z', '2026-11'), true);
    assert.equal(periodo.checklistContaNoMes('2026-12-01T03:00:00.000Z', '2026-12'), true);
    assert.equal(periodo.checklistContaNoMes('2026-12-01T03:00:00.000Z', '2026-11'), false);
});

test('data pura não recua um dia e instante antes das 00:00 de Brasília fica no mês anterior', () => {
    // new Date('2026-11-01') seria 31/10 em Brasília. A data civil tem de continuar novembro.
    assert.equal(periodo.chaveMesDaDataChecklist('2026-11-01'), '2026-11');
    assert.equal(periodo.checklistContaNoMes('2026-11-01', '2026-10'), false);
    // 2026-12-01T02:00:00.000Z = 30/11/2026 23:00 em Brasília.
    assert.equal(periodo.chaveMesDaDataChecklist('2026-12-01T02:00:00.000Z'), '2026-11');
    assert.equal(periodo.calendarioDaDataChecklist('15/11/2026').mes, 11);
});

test('calendário real: dia inexistente no mês não conta em nenhuma competência', () => {
    assert.equal(periodo.chaveMesDaDataChecklist('2026-02-31'), null);
    assert.equal(periodo.chaveMesDaDataChecklist('2026-04-31'), null);
    assert.equal(periodo.chaveMesDaDataChecklist('2026-02-29'), null, '2026 não é bissexto');
    assert.equal(periodo.chaveMesDaDataChecklist('2024-02-29'), '2024-02', '2024 é bissexto');
    assert.equal(periodo.checklistContaNoMes('2026-02-31', '2026-02'), false);
    // Timestamp ISO com data impossível na parte YYYY-MM-DD também é rejeitado
    // (antes rolava para março ao virar instante).
    assert.equal(periodo.chaveMesDaDataChecklist('2026-02-31T03:00:00Z'), null);
    assert.equal(periodo.checklistContaNoMes('2026-02-31T03:00:00Z', '2026-03'), false);
});

test('pendência do mês: equipamento ativo sem checklist na competência, nos dois formatos', () => {
    const equipamentos = [
        { patrimonio: 'A-1', ativo: true },
        { patrimonio: 'B-2', ativo: true },
        { patrimonio: 'C-3', ativo: true },
        { patrimonio: 'D-4', ativo: true },
        { patrimonio: 'E-5', ativo: false },
        { patrimonio: 'F-6', ativo: true }
    ];
    const checklists = [
        { patrimonio: 'A-1', date: '2026-11-10' },
        { patrimonio: 'B-2', date: '2026-11-10T03:00:00.000Z' },
        { patrimonio: 'C-3', date: '2026-12-01' },
        { patrimonio: 'C-3', date: '2026-12-01T03:00:00.000Z' },
        { patrimonio: 'F-6', date: '2026-12-01T02:00:00.000Z' }
    ];
    const patrimônios = periodo.equipamentosSemChecklistNoMes(equipamentos, checklists, '2026-11')
        .map(e => e.patrimonio);
    assert.deepEqual(patrimônios, ['C-3', 'D-4']);
});

test('hoje do checklist é o dia de Brasília, não o dia UTC', () => {
    assert.equal(periodo.hojeIsoBrasilia(NOITE_BRASILIA), '2026-12-08');
    assert.equal(periodo.mesCivilAmericaSaoPaulo(NOITE_BRASILIA).chave, '2026-12');
    assert.notEqual(periodo.hojeIsoBrasilia(NOITE_BRASILIA), NOITE_BRASILIA.toISOString().split('T')[0]);
});

test('data padrão de mês passado é o último dia; mês corrente continua hoje em Brasília', () => {
    assert.equal(periodo.dataPadraoChecklist(null, NOITE_BRASILIA), '2026-12-08');
    assert.equal(periodo.dataPadraoChecklist('2026-12', NOITE_BRASILIA), '2026-12-08');
    assert.equal(periodo.dataPadraoChecklist('mes', NOITE_BRASILIA), '2026-12-08');
    // Competência já encerrada: último dia do mês, para o lançamento cair dentro dele.
    assert.equal(periodo.dataPadraoChecklist('2026-11', NOITE_BRASILIA), '2026-11-30');
    assert.equal(periodo.dataPadraoChecklist('2026-02', NOITE_BRASILIA), '2026-02-28');
    assert.equal(periodo.dataPadraoChecklist('2024-02', NOITE_BRASILIA), '2024-02-29');
});

test('seletor lista o mês corrente e meses anteriores; personalizado não vira mês', () => {
    const meses = periodo.listarMesesPendencia(NOITE_BRASILIA, 4);
    assert.equal(meses[0].chave, '2026-12');
    assert.equal(meses[0].rotulo, 'Dezembro/2026');
    assert.equal(meses[0].atual, true);
    assert.equal(meses[1].chave, '2026-11');
    assert.equal(meses[1].rotulo, 'Novembro/2026');
    assert.equal(periodo.chaveMesDoFiltro('mes', null, NOITE_BRASILIA), '2026-12');
    assert.equal(periodo.chaveMesDoFiltro('mes-ref', '2026-11', NOITE_BRASILIA), '2026-11');
    assert.equal(periodo.chaveMesDoFiltro('custom', '2026-11', NOITE_BRASILIA), null);
    assert.equal(periodo.chaveMesDoFiltro('semana', null, NOITE_BRASILIA), null);
    assert.equal(periodo.chaveMesDoFiltro('todos', null, NOITE_BRASILIA), null);
});

test('link do painel abre o app de campo com patrimônio e data do mês', () => {
    const noite = new Date('2026-12-09T01:30:00.000Z');
    assert.equal(periodo.dataLancamentoPendenciaPainel('mes-ref', '2026-11', noite), '2026-11-30');
    assert.equal(periodo.dataLancamentoPendenciaPainel('mes', null, noite), '2026-12-08');
    assert.equal(periodo.dataLancamentoPendenciaPainel('custom', null, noite), '2026-12-08');
    assert.equal(
        periodo.montarUrlChecklistCampo('/dashboard/index.html', 'CA-01', '2026-11-30'),
        '/?patrimonio=CA-01&data=2026-11-30'
    );
    assert.equal(
        periodo.montarUrlChecklistCampo('/dashboard/', 'CA-01', '2026-11-30'),
        '/?patrimonio=CA-01&data=2026-11-30'
    );
    const comEspaco = periodo.montarUrlChecklistCampo('/obra/dashboard/index.html', 'CA 01', '2026-11-30');
    assert.ok(comEspaco.startsWith('/obra/?'));
    assert.equal(periodo.lerParametrosAberturaChecklist(comEspaco.slice(comEspaco.indexOf('?'))).patrimonio, 'CA 01');
});

test('abertura do checklist rejeita data futura, data inválida, inativo e patrimônio ausente', () => {
    const noite = new Date('2026-12-09T01:30:00.000Z');
    assert.equal(periodo.validarDataChecklistCampo('2026-11-30', noite).ok, true);
    assert.equal(periodo.validarDataChecklistCampo('2026-12-08', noite).ok, true);
    assert.equal(periodo.validarDataChecklistCampo('2026-12-09', noite).ok, false);
    assert.equal(periodo.validarDataChecklistCampo('09/12/2026', noite).ok, false);
    assert.equal(periodo.validarDataChecklistCampo('2026-02-31', noite).ok, false);
    const cadastros = [
        { id: 'CA-01', patrimonio: 'CA-01', ativo: true, tipo: 'maquinas' },
        { id: 'INATIVO', patrimonio: 'INATIVO', ativo: false, tipo: 'maquinas' },
        { id: 'COLAB', patrimonio: 'COLAB', ativo: true, tipo: 'colaborador' }
    ];
    const ok = periodo.validarAberturaChecklistCampo({ patrimonio: 'ca-01', data: '2026-11-30' }, cadastros, noite);
    assert.equal(ok.ok, true);
    assert.equal(ok.patrimonio, 'CA-01');
    assert.equal(ok.data, '2026-11-30');
    assert.equal(periodo.validarAberturaChecklistCampo({ patrimonio: 'CA-01', data: '2026-12-09' }, cadastros, noite).ok, false);
    assert.equal(periodo.validarAberturaChecklistCampo({ patrimonio: 'NAO-EXISTE', data: '2026-11-30' }, cadastros, noite).ok, false);
    assert.equal(periodo.validarAberturaChecklistCampo({ patrimonio: 'INATIVO', data: '2026-11-30' }, cadastros, noite).ok, false);
    assert.equal(periodo.validarAberturaChecklistCampo({ patrimonio: 'COLAB', data: '2026-11-30' }, cadastros, noite).ok, false);
    assert.equal(periodo.validarAberturaChecklistCampo({ patrimonio: 'CA-01' }, cadastros, noite).ok, false);
});

test('painel e app de campo ligam o seletor e não usam UTC na data do checklist', () => {
    const raiz = path.join(__dirname, '..', '..');
    const app = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');
    const painel = fs.readFileSync(path.join(raiz, 'dashboard', 'dashboard.js'), 'utf8');
    const indexCampo = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
    const indexPainel = fs.readFileSync(path.join(raiz, 'dashboard', 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');

    assert.equal(app.includes("getElementById('checklistDate').value = new Date().toISOString()"), false);
    assert.equal(app.includes("|| new Date().toISOString().split('T')[0]"), false);
    assert.equal(app.includes('dataPadraoChecklist'), true);
    assert.equal(app.includes('function setReportMesReferencia'), true);
    assert.equal(app.includes('function checklistsNoPeriodoSelecionado'), true);
    assert.equal(painel.includes('function setReportMesReferencia'), true);
    assert.equal(painel.includes('function checklistsNoPeriodoSelecionado'), true);
    assert.equal(indexCampo.includes('id="filtroMesPendencia"'), true);
    assert.equal(indexCampo.includes('checklist-pendencias.js?v='), true);
    assert.equal(indexCampo.includes("setReportFilter('custom')"), true);
    assert.equal(indexPainel.includes('id="filtroMesPendencia"'), true);
    assert.equal(indexPainel.includes('checklist-pendencias.js?v='), true);
    assert.equal(indexPainel.includes("setReportFilter('custom')"), true);
    assert.equal(sw.includes('./checklist-pendencias.js'), true);
    assert.equal(painel.includes('function hrefLancamentoChecklistPendente'), true);
    assert.equal(painel.includes('db-list-item-link'), true);
    assert.equal(app.includes('function guardarAberturaChecklistDaUrl'), true);
    assert.equal(app.includes('function abrirChecklistGuardadoDoPainel'), true);
    assert.equal(app.includes('seguirParaHomeOuChecklistDoPainel'), true);
});
