const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

// ---------- carrega as funções puras do núcleo (a partir de pcmsoDataValida) ----------
const windowMock = { allEfetivo: [
    { id: '1', nome: 'ANA', funcao: 'Servente', setor: 'Civil', status: 'Ativo' },
    { id: '2', nome: 'BIA', funcao: 'Pedreira', setor: 'Civil', status: 'Ativo' },
    { id: '3', nome: 'CAIO', funcao: 'Operador', setor: 'Operação', status: 'Ativo' },
    { id: '4', nome: '=CMD', funcao: 'X', setor: 'Y', status: 'Ativo' }
] };
const ctx = vm.createContext({
    window: windowMock, allEfetivo: windowMock.allEfetivo,
    colaboradorEstaAtivo: c => c && c.status === 'Ativo',
    formatSimpleDate: d => d || '—', escapeHTML: s => String(s || ''),
    document: { getElementById: () => null }, console, Date, Set, Map, Array, String, parseInt, isNaN
});
const core = fs.readFileSync('dashboard/dashboard.js', 'utf8');
vm.runInContext(core.slice(core.indexOf('function pcmsoDataValida')), ctx);
const calc = (regs, periodo, exame) => ctx.calcularConsultaMensalPcmso(regs, periodo, exame || '', new Set(['1', '2', '3', '4']), '2026-12-02');

// ---------- validação da origem ----------
test('origem é obrigatória e nunca é preenchida com nome genérico', () => {
    const r = ctx.psicoOrigemNormalizar({ origem: '', profissional: 'Psicóloga Responsável' });
    assert.equal(r.ok, false);
    assert.equal(r.campo, 'origem');
    assert.equal(ctx.psicoOrigemNormalizar(null).ok, false);
    assert.equal(ctx.psicoOrigemNormalizar({ origem: 'outra' }).ok, false);
});

test('Clínica exige a cidade e guarda cidade e nome; profissional é opcional', () => {
    assert.equal(ctx.psicoOrigemNormalizar({ origem: 'clinica' }).ok, false);
    const r = ctx.psicoOrigemNormalizar({ origem: 'clinica', cidade: 'Arcoverde', clinica: 'Clínica Vida' });
    assert.equal(r.ok, true);
    assert.equal(r.campos.origem, 'clinica');
    assert.equal(r.campos.clinica_cidade, 'Arcoverde');
    assert.equal(r.campos.clinica_nome, 'Clínica Vida');
    assert.equal(r.campos.local_realizacao, 'Clínica Vida — Arcoverde');
    assert.equal(ctx.psicoOrigemNormalizar({ origem: 'clinica', cidade: 'Custódia', clinica: 'Sul' }).campos.local_realizacao, 'Clínica Sul — Custódia');
    assert.equal(r.campos.profissional, '');
    assert.equal(r.responsavelTexto, r.campos.local_realizacao);
    const outra = ctx.psicoOrigemNormalizar({ origem: 'clinica', cidade: '__outra', cidadeOutra: 'Sertânia' });
    assert.equal(outra.ok, true);
    assert.equal(outra.campos.clinica_cidade, 'Sertânia');
    assert.equal(ctx.psicoOrigemNormalizar({ origem: 'clinica', cidade: '__outra', cidadeOutra: '' }).ok, false);
});

test('Psicóloga externa exige nome e CRP e formata "Nome (CRP)"', () => {
    assert.equal(ctx.psicoOrigemNormalizar({ origem: 'psicologa_externa' }).campo, 'profissional');
    assert.equal(ctx.psicoOrigemNormalizar({ origem: 'psicologa_externa', profissional: 'Joyce' }).campo, 'crp');
    const r = ctx.psicoOrigemNormalizar({ origem: 'psicologa_externa', profissional: 'Joyce Ferreira', crp: 'CRP 02/25545' });
    assert.equal(r.ok, true);
    assert.equal(r.campos.profissional, 'Joyce Ferreira (CRP 02/25545)');
    assert.equal(r.campos.crp, 'CRP 02/25545');
    assert.equal(r.campos.local_realizacao, 'Psicóloga externa');
    assert.equal(r.campos.clinica_cidade, '');
});

// ---------- caixa do PCMSO marcada não é exame realizado ----------
test('Avaliação Psicossocial só marcada no ASO (sem registro próprio) não conta como realizada', () => {
    const marcadoSo = { matricula: '1', nome_colaborador: 'ANA', resultado: 'apto', data_exame: '2026-10-10',
        exames_detalhe: [{ nome: 'Avaliação Psicossocial', periodicidade: 12, data_vencimento: '2027-10-10' }] };
    const marcadoComDataDoAso = { matricula: '2', nome_colaborador: 'BIA', resultado: 'apto', data_exame: '2026-10-10',
        exames_detalhe: [{ nome: 'Avaliação Psicossocial', data_exame: '2026-10-10', periodicidade: 12, data_vencimento: '2027-10-10' }] };
    const r = calc([marcadoSo, marcadoComDataDoAso], '2026-10');
    assert.equal(r.realizados.length, 0);
    assert.equal(r.psicoSemRegistro, 2);
    // não gera "vencido/a vencer" fantasma a partir do item só marcado
    assert.equal(calc([marcadoSo], '2027-10').previstos.length, 0);
    // outros exames continuam como antes (caixa marcada com data_exame vale)
    const outro = { matricula: '1', nome_colaborador: 'ANA', exames_detalhe: [{ nome: 'Audiometria', data_exame: '2026-10-10', data_vencimento: '2027-10-10' }] };
    assert.equal(calc([outro], '2026-10').realizados.length, 1);
});

test('Avaliação Psicossocial com registro próprio conta e mostra a origem', () => {
    const clinica = { matricula: '1', nome_colaborador: 'ANA', data_exame: '2026-12-01', exames_detalhe: [{
        nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-12-01', data_exame: '2026-12-01', resultado: 'Apto',
        origem: 'clinica', clinica_cidade: 'Custódia', clinica_nome: '', local_realizacao: 'Clínica — Custódia', data_vencimento: '2027-12-01' }] };
    const psico = { matricula: '2', nome_colaborador: 'BIA', data_exame: '2026-12-01', exames_detalhe: [{
        nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-12-01', data_exame: '2026-12-01', resultado: 'Apto',
        origem: 'psicologa_externa', profissional: 'Joyce (CRP 02/25545)', crp: 'CRP 02/25545', data_vencimento: '2027-12-01' }] };
    const antigo = { matricula: '3', nome_colaborador: 'CAIO', data_exame: '2026-12-01', exames_detalhe: [{
        nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-12-01', data_exame: '2026-12-01', resultado: 'Apto',
        profissional: 'Psicóloga Responsável', data_vencimento: '2027-12-01' }] };
    const r = calc([clinica, psico, antigo], '2026-12');
    assert.equal(r.realizados.length, 3);
    const por = m => r.realizados.find(l => l.matricula === m);
    assert.equal(por('1').origem_codigo, 'clinica');
    assert.equal(por('1').origem_cidade, 'Custódia');
    assert.equal(por('2').origem_codigo, 'psicologa_externa');
    assert.equal(por('2').crp, 'CRP 02/25545');
    assert.equal(por('3').origem_codigo, 'nao_informada');
    assert.deepEqual(JSON.parse(JSON.stringify(r.resumoOrigem)), { clinica: 1, psicologa_externa: 1, nao_informada: 1, total: 3 });
});

test('mesmo exame em dois registros (dedicado + ASO geral) aproveita a origem informada', () => {
    const geral = { matricula: '1', nome_colaborador: 'ANA', data_exame: '2026-10-05', exames_detalhe: [{
        nome: 'Avaliação Psicossocial', data_avaliacao: '2026-10-06', data_exame: '2026-10-06', resultado: 'Apto', profissional: 'Psicóloga Responsável' }] };
    const dedicado = { matricula: '1', nome_colaborador: 'ANA', data_exame: '2026-10-06', exames_detalhe: [{
        nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-10-06', data_exame: '2026-10-06', resultado: 'Apto',
        origem: 'psicologa_externa', profissional: 'Joyce (CRP 02/25545)', crp: 'CRP 02/25545' }] };
    const r = calc([geral, dedicado], '2026-10');
    assert.equal(r.realizados.length, 1);
    assert.equal(r.realizados[0].origem_codigo, 'psicologa_externa');
});

test('outros exames não ganham origem', () => {
    const r = calc([{ matricula: '1', nome_colaborador: 'ANA', exames_detalhe: [{ nome: 'Audiometria', data_exame: '2026-12-01' }] }], '2026-12');
    assert.equal(r.realizados[0].origem_codigo, 'na');
    assert.equal(r.resumoOrigem.total, 0);
});

// ---------- filtro e exportação ----------
const base = () => calc([
    { matricula: '1', nome_colaborador: 'ANA', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_exame: '2026-12-01', resultado: 'Apto', origem: 'clinica', clinica_cidade: 'Arcoverde' }, { nome: 'Audiometria', data_exame: '2026-12-01' }] },
    { matricula: '2', nome_colaborador: 'BIA', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_exame: '2026-12-01', resultado: 'Apto', origem: 'psicologa_externa', profissional: 'Joyce (CRP 1)', crp: 'CRP 1' }] },
    { matricula: '3', nome_colaborador: 'CAIO', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_exame: '2026-12-01', resultado: 'Apto' }] }
], '2026-12');

test('filtro por origem combina com status e busca', () => {
    const r = base();
    const f = (o) => Array.from(ctx.filtrarLinhasConsultaMensalPcmso(r, o), l => l.matricula + ':' + l.exame);
    assert.equal(f({ status: 'todos' }).length, 4);
    assert.deepEqual(f({ origem: 'clinica' }), ['1:Avaliação Psicossocial']);
    assert.deepEqual(f({ origem: 'psicologa_externa' }), ['2:Avaliação Psicossocial']);
    assert.deepEqual(f({ origem: 'nao_informada' }), ['3:Avaliação Psicossocial']);
    assert.deepEqual(f({ busca: 'joyce' }), ['2:Avaliação Psicossocial']);
    assert.deepEqual(f({ busca: 'arcoverde' }), ['1:Avaliação Psicossocial']);
});

test('exportação CSV traz origem, cidade, profissional e protege contra fórmulas', () => {
    const r = base();
    const t = ctx.montarTabelaExportacaoConsultaMensalPcmso(ctx.filtrarLinhasConsultaMensalPcmso(r, { origem: 'clinica' }));
    const h = t.headers;
    assert.ok(h.includes('Origem') && h.includes('Local / Clínica') && h.includes('Cidade da clínica') && h.includes('Profissional') && h.includes('CRP'));
    const linha = t.rows[0];
    assert.equal(linha[h.indexOf('Origem')], 'Clínica');
    assert.equal(linha[h.indexOf('Cidade da clínica')], 'Arcoverde');
    assert.equal(linha[h.indexOf('Local / Clínica')], 'Arcoverde');
    assert.equal(linha[h.indexOf('Data do evento')], '01/12/2026');
    assert.equal(ctx.pcmsoCelulaSegura('=1+1'), "'=1+1");
    assert.equal(ctx.pcmsoCelulaSegura('Texto normal'), 'Texto normal');
    assert.equal(ctx.pcmsoCelulaSegura(null), '');
});

// ---------- fonte: formulários e HTML ----------
const modulo = fs.readFileSync('dashboard/modules/saude_psicossocial.js', 'utf8');
const html = fs.readFileSync('dashboard/index.html', 'utf8');
function corpo(codigo, nome) {
    const i = codigo.indexOf('function ' + nome + '(');
    assert.ok(i >= 0, nome + ' não encontrada');
    const j = codigo.indexOf('\nfunction ', i + 10);
    const k = codigo.indexOf('\nasync function ', i + 10);
    const fim = [j, k].filter(x => x > 0).sort((a, b) => a - b)[0] || codigo.length;
    return codigo.slice(i, fim);
}

test('formulários da psicossocial exigem origem e não usam mais o nome genérico', () => {
    const rapido = corpo(modulo, 'salvarRegistroPsicoRapido');
    assert.ok(rapido.includes("lerCamposOrigemPsico('modalPsicoOrigem'"));
    assert.ok(!rapido.includes("|| 'Psicóloga Responsável'"));
    assert.ok(!rapido.includes("? 'Psicóloga Responsável'"));
    const lote = corpo(modulo, 'salvarBaixaLoteMutirao');
    assert.ok(lote.includes("lerCamposOrigemPsico('baixaLote')"));
    assert.ok(!lote.includes("|| 'Psicóloga Responsável'"));
    const sinal = corpo(modulo, 'confirmarSinalizarPsicoEmDia');
    assert.ok(sinal.includes("lerCamposOrigemPsico('sinPsico'"));
    assert.ok(!sinal.includes("`Psicóloga Responsável"));
    const aso = corpo(modulo, 'salvarAso');
    assert.ok(aso.includes("lerCamposOrigemPsico('asoPsico')"));
    const abrir = corpo(modulo, 'abrirModalPsicossocial');
    assert.ok(abrir.includes("exameCfg.id === 'psicossocial' ? ''"));
});

test('HTML tem os pontos de montagem da origem e os novos recursos', () => {
    for (const id of ['modalPsico_origemBox', 'baixaLote_origemBox', 'sinPsico_origemBox']) assert.ok(html.includes('id="' + id + '"'), id);
    // Profissional livre da baixa em lote só aparece para os demais exames complementares.
    assert.ok(html.includes('id="baixaLote_profissionalBox" style="display:none;'));
    assert.ok(html.includes('saude_psicossocial.js?v=303.7') && html.includes('dashboard.js?v=' + fs.readFileSync(require('node:path').join(__dirname, '../dashboard.js'), 'utf8').match(/var VERSAO_PAINEL = 'v([0-9.]+)'/)[1]));
    assert.ok(core.includes('exportarConsultaMensalPcmsoExcel()') && core.includes('id="pcmsoOrigem"'));
    assert.ok(core.includes('id="pcmsoDataInicio"') && core.includes('id="pcmsoDataFim"') && core.includes('definirModoPeriodoConsultaMensalPcmso'));
});

// ---------- componente: leitura dos campos com DOM simulado ----------
test('lerCamposOrigemPsico lê os campos pelo prefixo e valida', () => {
    const els = {};
    const ctx2 = vm.createContext({
        document: { getElementById: id => els[id] || null }, console,
        psicoOrigemNormalizar: ctx.psicoOrigemNormalizar,
        escapeHTML: s => String(s)
    });
    vm.runInContext(corpo(modulo, 'lerCamposOrigemPsico'), ctx2);
    els.t_origem = { value: '', focus() { els.focado = 't_origem'; } };
    let r = ctx2.lerCamposOrigemPsico('t');
    assert.equal(r.ok, false);
    assert.equal(els.focado, 't_origem');
    els.t_origem.value = 'clinica'; els.t_cidade = { value: 'Custódia' }; els.t_clinica = { value: 'Clínica Sul' };
    r = ctx2.lerCamposOrigemPsico('t');
    assert.equal(r.ok, true);
    assert.equal(r.campos.clinica_cidade, 'Custódia');
    els.t_origem.value = 'psicologa_externa';
    r = ctx2.lerCamposOrigemPsico('t', { profissional: 'Joyce', crp: 'CRP 1' });
    assert.equal(r.ok, true);
    assert.equal(r.campos.profissional, 'Joyce (CRP 1)');
});

// ---------- salvarAso: não perde nem sobrescreve avaliação psicossocial já registrada ----------
function rodarSalvarAso({ original, psicoMarcado, campos = {}, confirmar = true }) {
    const mod = fs.readFileSync('dashboard/modules/saude_psicossocial.js', 'utf8').replace(/\r\n/g, '\n');
    const trecho = s => { const i = mod.indexOf(s); const j = mod.indexOf('\n}\n', i); return mod.slice(i, j + 3); };
    const els = {
        asoFormStatus: { textContent: '', style: {} },
        asoForm_dataExame: { value: '2026-12-02' }, asoForm_tipo: { value: 'periodico' },
        asoForm_dataVencimento: { value: '' }, asoForm_resultado: { value: 'apto' },
        asoForm_medico: { value: 'Dr X' }, asoForm_obs: { value: '' },
        asoFormCard: { dataset: original ? { editId: original.id } : {}, style: {} },
        asoPsico_data: { value: campos.data === undefined ? '2026-12-01' : campos.data },
        asoPsico_resultado: { value: 'Apto' },
        asoPsico_origem: { value: campos.origem || '' }, asoPsico_cidade: { value: campos.cidade || '' },
        asoPsico_cidadeOutra: { value: '' }, asoPsico_clinica: { value: '' },
        asoPsico_profissional: { value: campos.profissional || '' }, asoPsico_crp: { value: campos.crp || '' }
    };
    const checkboxes = [
        { dataset: { nome: 'Audiometria', periodicidade: '12' }, checked: true },
        { dataset: { nome: 'Avaliação Psicossocial', periodicidade: '12' }, checked: psicoMarcado }
    ];
    const salvos = [];
    const c = vm.createContext({
        document: {
            getElementById: id => els[id] || null,
            querySelectorAll: () => checkboxes,
            querySelector: () => ({})
        },
        window: {}, confirm: () => confirmar, console, Date, Set, Map, Array, String, parseInt, isNaN, Promise, setTimeout: () => 0,
        allAsoExames: original ? [original] : [],
        buscarColaboradorPorInput: () => ({ matricula: '1', colab: { nome: 'ANA', funcao: 'F', setor: 'S' } }),
        supabaseUpsert: async (t, rows) => { salvos.push(...rows); },
        fecharFormAso: () => {}, showSaudeSubtab: () => {}, addMeses: (d, m) => { const [a, mm, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(a, mm - 1 + m, dd)); return t.toISOString().slice(0, 10); }
    });
    vm.runInContext(core.slice(core.indexOf('function pcmsoDataValida')), c);
    vm.runInContext(trecho('function lerCamposOrigemPsico') + '\n' + mod.slice(mod.indexOf('async function salvarAso'), mod.indexOf('async function excluirAsoAtual')), c);
    return vm.runInContext('salvarAso()', c).then(() => ({ salvos, status: els.asoFormStatus.textContent }));
}
const registroReal = {
    id: 'ASO_1', matricula: '1', tipo_aso: 'periodico', data_exame: '2026-12-01',
    exames_detalhe: [
        { nome: 'Audiometria', data_exame: '2026-12-01' },
        { nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-12-01', data_exame: '2026-12-01', resultado: 'Apto', profissional: 'Joyce (CRP 02/25545)', obs: 'parecer importante' }
    ]
};

test('salvarAso: psicossocial marcada sem origem não salva', async () => {
    const r = await rodarSalvarAso({ original: null, psicoMarcado: true });
    assert.equal(r.salvos.length, 0);
    assert.match(r.status, /origem/i);
});

test('salvarAso: exige a data da avaliação (não usa a data do ASO)', async () => {
    const r = await rodarSalvarAso({ original: null, psicoMarcado: true, campos: { origem: 'clinica', cidade: 'Arcoverde', data: '' } });
    assert.equal(r.salvos.length, 0);
    assert.match(r.status, /data da avalia/i);
});

test('salvarAso: edição preserva obs e demais campos do item já registrado', async () => {
    const r = await rodarSalvarAso({ original: registroReal, psicoMarcado: true, campos: { origem: 'psicologa_externa', profissional: 'Joyce', crp: 'CRP 02/25545' } });
    const item = r.salvos[0].exames_detalhe.find(e => /psico/i.test(e.nome));
    assert.equal(item.obs, 'parecer importante');
    assert.equal(item.origem, 'psicologa_externa');
    assert.equal(item.data_avaliacao, '2026-12-01');
});

test('salvarAso: registro antigo sem origem e origem em branco não trava nem reescreve o item', async () => {
    const r = await rodarSalvarAso({ original: registroReal, psicoMarcado: true });
    assert.equal(r.salvos.length, 1);
    assert.deepEqual(r.salvos[0].exames_detalhe.find(e => /psico/i.test(e.nome)), registroReal.exames_detalhe[1]);
});

test('salvarAso: desmarcar avaliação já registrada pede confirmação e cancela se recusado', async () => {
    const recusado = await rodarSalvarAso({ original: registroReal, psicoMarcado: false, confirmar: false });
    assert.equal(recusado.salvos.length, 0);
    const aceito = await rodarSalvarAso({ original: registroReal, psicoMarcado: false, confirmar: true });
    assert.equal(aceito.salvos[0].exames_detalhe.some(e => /psico/i.test(e.nome)), false);
});

test('salvarAso: item antigo apenas marcado é preservado ao desmarcar, sem pedir confirmação', async () => {
    const marcado = { ...registroReal, exames_detalhe: [{ nome: 'Avaliação Psicossocial', periodicidade: 12 }] };
    const r = await rodarSalvarAso({ original: marcado, psicoMarcado: false, confirmar: false });
    assert.equal(r.salvos.length, 1);
    assert.equal(r.salvos[0].exames_detalhe.filter(e => /psico/i.test(e.nome)).length, 1);
});

test('consulta mensal: origem completada depois também chega às linhas de vencidos/a vencer', () => {
    const r = calc([
        { id: 'ASO_G', matricula: '1', nome_colaborador: 'ANA', data_exame: '2026-11-01', tipo_aso: 'periodico', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-11-01', data_vencimento: '2026-12-15', resultado: 'Apto' }] },
        { id: 'ASO_PSICO_1', matricula: '1', nome_colaborador: 'ANA', data_exame: '2026-11-01', tipo_aso: 'AVALIAÇÃO PSICOSSOCIAL', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-11-01', data_vencimento: '2026-12-15', resultado: 'Apto', origem: 'clinica', clinica_cidade: 'Custódia' }] }
    ], '2026-12');
    const linha = [...r.previstos, ...r.vencidos].find(l => /psico/i.test(l.exame));
    assert.ok(linha, 'linha de vencimento esperada');
    assert.equal(linha.origem_codigo, 'clinica');
});

test('salvarAso: registro antigo sem origem não perde em silêncio mudança de data/resultado', async () => {
    const r = await rodarSalvarAso({ original: registroReal, psicoMarcado: true, campos: { data: '2026-12-02' } });
    assert.equal(r.salvos.length, 0);
    assert.match(r.status, /alterar a data ou o resultado/);
});

test('baixa em lote: copia o item só para ASO clínico e localiza a psicossocial pelo nome', () => {
    const mod = fs.readFileSync('dashboard/modules/saude_psicossocial.js', 'utf8');
    assert.ok(mod.includes('a.id !== idAsoPsico && ehRegistroAsoGeralPcmso(a)'));
    assert.ok(/ehPsicoLote\s*\?\s*psicoNomeEhPsicossocial\(e\.nome\)/.test(mod));
});

test('consulta mensal em intervalo reúne as avaliações da psicóloga em mais de um mês', () => {
    const regs = [
        { matricula: '1', nome_colaborador: 'ANA', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-10-06', resultado: 'Apto', origem: 'psicologa_externa', profissional: 'Joyce Maria Soares Ferreira', crp: 'CRP 02/25545' }] },
        { matricula: '2', nome_colaborador: 'BIA', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-10-27', resultado: 'Apto', origem: 'psicologa_externa', profissional: 'Joyce Maria Soares Ferreira', crp: 'CRP 02/25545' }] },
        { matricula: '3', nome_colaborador: 'CAIO', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-12-01', resultado: 'Apto', origem: 'psicologa_externa', profissional: 'Joyce Maria Soares Ferreira', crp: 'CRP 02/25545' }] },
        { matricula: '4', nome_colaborador: 'DANI', exames_detalhe: [{ nome: 'Avaliação Psicossocial', tipo: 'psicossocial', data_avaliacao: '2026-09-23', resultado: 'Apto', origem: 'clinica', clinica_cidade: 'Arcoverde' }] }
    ];
    const r = ctx.calcularConsultaMensalPcmso(regs, { inicio: '2026-10-01', fim: '2026-12-31' }, 'avaliacao psicossocial', new Set(['1','2','3','4']), '2026-12-02');
    assert.equal(r.realizados.length, 3);
    assert.equal(r.resumoOrigem.psicologa_externa, 3);
    const filtradas = ctx.filtrarLinhasConsultaMensalPcmso(r, { origem: 'psicologa_externa' });
    assert.equal(filtradas.length, 3);
    const tabela = ctx.montarTabelaExportacaoConsultaMensalPcmso(filtradas);
    assert.ok(tabela.rows.length === 3);
});
