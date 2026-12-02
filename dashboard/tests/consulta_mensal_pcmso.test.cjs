const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

// Mock para o contexto do dashboard
const windowMock = {
    allEfetivo: [
        { id: '1001', nome: 'João da Silva', funcao: 'Pedreiro', setor: 'Obras', status: 'Ativo' },
        { id: '1002', nome: 'Maria Santos', funcao: 'Eletricista', setor: 'Manutenção', status: 'Ativo' },
        { id: '1003', nome: 'Carlos Souza', funcao: 'Operador', setor: 'Logística', status: 'Demitido' }
    ]
};

const ctx = vm.createContext({
    window: windowMock,
    allEfetivo: windowMock.allEfetivo,
    colaboradorEstaAtivo: (colab) => colab && colab.status === 'Ativo',
    formatSimpleDate: (d) => d || '—',
    escapeHTML: (str) => String(str || ''),
    document: {
        getElementById: () => null
    },
    console,
    Date,
    Set,
    Map,
    Array,
    String,
    parseInt,
    isNaN
});

// Extrai do dashboard.js apenas as funções de Consulta Mensal PCMSO
const code = fs.readFileSync('dashboard/dashboard.js', 'utf8');
const pcmsoStartIndex = code.indexOf('function pcmsoDataValida');
if (pcmsoStartIndex === -1) {
    throw new Error('Funções de Consulta Mensal PCMSO não encontradas no dashboard.js');
}
const pcmsoCode = code.slice(pcmsoStartIndex);
vm.runInContext(pcmsoCode, ctx);

const calcular = ctx.calcularConsultaMensalPcmso;
const formatarMesAno = ctx.formatarMesAnoPcmso;

test('formatarMesAnoPcmso converte YYYY-MM para Nome do Mês de YYYY', () => {
    assert.equal(formatarMesAno('2026-11'), 'Novembro de 2026');
    assert.equal(formatarMesAno('2026-01'), 'Janeiro de 2026');
});

test('calcularConsultaMensalPcmso separa realizados, vencidos e previstos', () => {
    const registros = [
        {
            matricula: '1001',
            nome_colaborador: 'João da Silva',
            status: 'Concluído',
            exames_detalhe: [
                { nome: 'Audiometria', data_exame: '2026-11-05', data_vencimento: '2027-11-05' }
            ]
        },
        {
            matricula: '1002',
            nome_colaborador: 'Maria Santos',
            status: 'Concluído',
            exames_detalhe: [
                { nome: 'Acuidade Visual', data_exame: '2025-11-10', data_vencimento: '2026-11-05' } // vencido antes de hoje (2026-11-11)
            ]
        },
        {
            matricula: '1001',
            nome_colaborador: 'João da Silva',
            status: 'Concluído',
            exames_detalhe: [
                { nome: 'Raio-X de Tórax', data_exame: '2025-11-20', data_vencimento: '2026-11-25' } // a vencer após hoje (2026-11-11)
            ]
        },
        {
            // Colaborador demitido: realizado no mês deve ser contabilizado no histórico
            matricula: '1003',
            nome_colaborador: 'Carlos Souza',
            status: 'Concluído',
            exames_detalhe: [
                { nome: 'Hemograma Completo', data_exame: '2026-11-02', data_vencimento: '2027-11-02' }
            ]
        }
    ];

    const matriculasAtivas = new Set(['1001', '1002']);
    const hoje = '2026-11-11';
    const periodo = '2026-11';

    const res = calcular(registros, periodo, '', matriculasAtivas, hoje);

    // 2 exames realizados em 2026-11 (João Audiometria e Carlos Hemograma)
    assert.equal(res.realizados.length, 2);
    assert.equal(res.pessoas, 2);

    // 1 exame vencido em 2026-11 (Maria Acuidade Visual venceu em 2026-11-05 < 2026-11-11)
    assert.equal(res.vencidos.length, 1);
    assert.equal(res.vencidos[0].matricula, '1002');
    assert.equal(res.vencidos[0].tipo, 'vencido');
    assert.equal(res.pessoasVencidas, 1);

    // 1 exame a vencer em 2026-11 (João Raio-X vence em 2026-11-25 >= 2026-11-11)
    assert.equal(res.previstos.length, 1);
    assert.equal(res.previstos[0].matricula, '1001');
    assert.equal(res.previstos[0].tipo, 'previsto');
    assert.equal(res.pessoasPrevistas, 1);

    // Total de exames monitorados no mês
    assert.equal(res.totalExames, 4);

    // Verifica enriquecimento cadastral (função e setor obtidos de allEfetivo)
    const joaoAudiometria = res.realizados.find(r => r.matricula === '1001');
    assert.equal(joaoAudiometria.funcao, 'Pedreiro');
    assert.equal(joaoAudiometria.setor, 'Obras');
    assert.equal(joaoAudiometria.ativo, true);

    const carlosHemograma = res.realizados.find(r => r.matricula === '1003');
    assert.equal(carlosHemograma.ativo, false);
});

test('calcularConsultaMensalPcmso filtra por tipo de exame específico', () => {
    const registros = [
        {
            matricula: '1001',
            nome_colaborador: 'João da Silva',
            status: 'Concluído',
            exames_detalhe: [
                { nome: 'Audiometria', data_exame: '2026-11-05', data_vencimento: '2027-11-05' },
                { nome: 'Espirometria', data_exame: '2026-11-05', data_vencimento: '2027-11-05' }
            ]
        }
    ];

    const matriculasAtivas = new Set(['1001']);
    const res = calcular(registros, '2026-11', 'audiometria', matriculasAtivas, '2026-11-11');

    assert.equal(res.realizados.length, 1);
    assert.equal(res.realizados[0].exame, 'Audiometria');
});

test('pcmsoUltimoDiaDoMes e rotulo do período não deslocam o fuso', () => {
    assert.equal(ctx.pcmsoUltimoDiaDoMes('2026-10'), '2026-10-31');
    assert.equal(ctx.pcmsoUltimoDiaDoMes('2026-02'), '2026-02-28');
    assert.equal(ctx.pcmsoUltimoDiaDoMes('2024-02'), '2024-02-29');
    assert.equal(ctx.pcmsoRotuloPeriodo('2026-10-01', '2026-12-31'), 'Período: 01/10/2026 a 31/12/2026');
});

test('pcmsoPeriodoNormalizar aceita mês YYYY-MM e intervalo de datas', () => {
    const mes = ctx.pcmsoPeriodoNormalizar('2026-10', '2026-12-02');
    assert.equal(mes.ok, true);
    assert.equal(mes.modo, 'mes');
    assert.equal(mes.inicio, '2026-10-01');
    assert.equal(mes.fim, '2026-10-31');
    assert.equal(mes.labelPeriodo, 'Período: 01/10/2026 a 31/12/2026'.replace('01/10/2026 a 31/12/2026', '01/10/2026 a 31/10/2026'));
    const faixa = ctx.pcmsoPeriodoNormalizar({ inicio: '2026-10-01', fim: '2026-12-31' }, '2026-12-02');
    assert.equal(faixa.ok, true);
    assert.equal(faixa.modo, 'intervalo');
    assert.equal(faixa.labelPeriodo, 'Período: 01/10/2026 a 31/12/2026');
    assert.equal(faixa.arquivo, '2026-10-01_a_2026-12-31');
});

test('pcmsoPeriodoNormalizar rejeita data inicial posterior à final e datas inválidas', () => {
    const invertido = ctx.pcmsoPeriodoNormalizar({ inicio: '2026-12-31', fim: '2026-10-01' }, '2026-12-02');
    assert.equal(invertido.ok, false);
    assert.match(invertido.erro, /inicial não pode ser posterior/i);
    const vazio = ctx.pcmsoPeriodoNormalizar({ inicio: '', fim: '' }, '2026-12-02');
    assert.equal(vazio.ok, false);
    const invalida = ctx.pcmsoPeriodoNormalizar({ inicio: '2026-02-30', fim: '2026-03-01' }, '2026-12-02');
    assert.equal(invalida.ok, false);
});

test('consulta em intervalo atravessa meses e inclui as datas das pontas', () => {
    const registros = [
        { matricula: '1001', nome_colaborador: 'João da Silva', exames_detalhe: [
            { nome: 'Audiometria', data_exame: '2026-09-30', data_vencimento: '2027-09-30' },
            { nome: 'Audiometria', data_exame: '2026-10-01', data_vencimento: '2027-10-01' },
            { nome: 'Audiometria', data_exame: '2026-11-15', data_vencimento: '2027-11-15' },
            { nome: 'Audiometria', data_exame: '2026-12-31', data_vencimento: '2027-12-31' },
            { nome: 'Audiometria', data_exame: '2027-01-01', data_vencimento: '2028-01-01' }
        ] }
    ];
    const res = calcular(registros, { inicio: '2026-10-01', fim: '2026-12-31' }, '', new Set(['1001']), '2026-12-02');
    assert.equal(res.erro, '');
    assert.equal(res.realizados.length, 3);
    assert.deepEqual(Array.from(res.realizados.map(r => r.data)).sort(), ['2026-10-01', '2026-11-15', '2026-12-31']);
    assert.equal(res.periodoInfo.labelPeriodo, 'Período: 01/10/2026 a 31/12/2026');
    const soMes = calcular(registros, '2026-10', '', new Set(['1001']), '2026-12-02');
    assert.equal(soMes.realizados.length, 1);
    assert.equal(soMes.realizados[0].data, '2026-10-01');
});

test('intervalo inválido não apura exames e devolve a mensagem de erro', () => {
    const registros = [
        { matricula: '1001', nome_colaborador: 'João da Silva', exames_detalhe: [
            { nome: 'Audiometria', data_exame: '2026-10-06', data_vencimento: '2027-10-06' }
        ] }
    ];
    const res = calcular(registros, { inicio: '2026-12-01', fim: '2026-10-01' }, '', new Set(['1001']), '2026-12-02');
    assert.equal(res.ok === undefined || res.periodoInfo.ok === false, true);
    assert.equal(res.realizados.length, 0);
    assert.match(res.erro, /inicial não pode ser posterior/i);
});

test('presets de período usam a data local informada', () => {
    const p = ctx.pcmsoPresetsPeriodo('2026-12-02');
    assert.equal(p.este_mes.inicio, '2026-12-01');
    assert.equal(p.este_mes.fim, '2026-12-31');
    assert.equal(p.ultimos_3_meses.inicio, '2026-10-01');
    assert.equal(p.ultimos_3_meses.fim, '2026-12-02');
    assert.equal(p.ano_ate_hoje.inicio, '2026-01-01');
    assert.equal(p.ano_ate_hoje.fim, '2026-12-02');
    // Fevereiro - 2 meses não pode virar mês 0 (if (!mes) era verdadeiro).
    assert.equal(ctx.pcmsoSomarMeses('2026-02', -2), '2025-12');
    const fev = ctx.pcmsoPresetsPeriodo('2026-02-10');
    assert.equal(fev.ultimos_3_meses.inicio, '2025-12-01');
    assert.equal(fev.ultimos_3_meses.fim, '2026-02-10');
});
