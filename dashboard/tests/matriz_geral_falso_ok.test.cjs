const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const codigoModulo = fs.readFileSync('dashboard/modules/saude_psicossocial.js', 'utf8');
const codigoNucleo = fs.readFileSync('dashboard/dashboard.js', 'utf8');

function ramoMatrizGeral(codigo, origem) {
    const inicio = codigo.indexOf('} else if (ehMatrizGeral) {');
    const fim = codigo.indexOf('EXAMES COMPLEMENTARES ESPECÍFICOS DO CATÁLOGO', inicio);
    if (inicio < 0 || fim < 0) {
        throw new Error('Ramo da Matriz Geral não encontrado em ' + origem);
    }
    return codigo.slice(inicio, fim);
}

function extrairObterDados(codigo) {
    const inicio = codigo.indexOf('function obterDadosRecomendacaoPsicossocial()');
    const fim = codigo.indexOf('\nfunction filtrarStatusPsicossocial(', inicio);
    if (inicio < 0 || fim < 0) {
        throw new Error('obterDadosRecomendacaoPsicossocial não encontrada no módulo');
    }
    return codigo.slice(inicio, fim);
}

const GHES = Array.from({ length: 27 }, (_, i) => String(i + 1).padStart(2, '0'));

const catalogo = {
    psicossocial: {
        id: 'psicossocial',
        nomeExame: 'Avaliação Psicossocial',
        termosBusca: ['psicossocial', 'psico'],
        ghesPadrao: ['05', '06', '07', '08', '10', '25', '26'],
        periodicidadeMeses: 12
    },
    audiometria: {
        id: 'audiometria',
        nomeExame: 'Audiometria Ocupacional',
        termosBusca: ['audiometria', 'audio'],
        periodicidadeMeses: 12
    },
    matriz_geral: {
        id: 'matriz_geral',
        nomeExame: 'Matriz Geral de Exames do PCMSO',
        termosBusca: [],
        ghesPadrao: GHES,
        periodicidadeMeses: 12
    }
};

function nomeExameCorrespondeAoCatalogo(nomeItem, exameCfg) {
    if (!nomeItem || !exameCfg) return false;
    const nLower = String(nomeItem).toLowerCase().trim();
    const termos = Array.isArray(exameCfg.termosBusca) && exameCfg.termosBusca.length > 0
        ? exameCfg.termosBusca
        : [String(exameCfg.nomeExame || '').toLowerCase().slice(0, 6)];
    return termos.some(t => t && nLower.includes(String(t).toLowerCase()));
}

function ehRegistroAsoGeralPcmso(a) {
    if (!a || !a.data_exame) return false;
    const t = String(a.tipo_aso || '').toLowerCase();
    const id = String(a.id || '');
    if (t.includes('psico') || id.startsWith('ASO_PSICO_')) return false;
    return true;
}

function avaliar(opcoes) {
    const chamadasPsico = [];
    const asos = opcoes.asos || [];
    const ctx = {
        window: {},
        allEfetivo: [{
            id: '1001',
            nome: 'Ana Souza',
            funcao: 'Auxiliar',
            setor: 'Campo',
            status: 'Ativo',
            ghe: opcoes.ghe || '14',
            dt_admissao: opcoes.admissao || '2020-01-15',
            responsavel: ''
        }],
        allColaboradoresFerias: [{ matricula: 'outro' }],
        allAtestadosOcupacionais: [{ matricula: 'outro' }],
        allAsoExames: asos,
        exameComplementarFocoAtual: 'matriz_geral',
        DATA_IMPLANTACAO_PSICOSSOCIAL: '2026-07-01',
        CATALOGO_EXAMES_COMPLEMENTARES: catalogo,
        colaboradorEstaAtivo: (c) => String(c.status || '').toLowerCase().startsWith('ativo'),
        obterDataMutiraoPsico: () => '',
        obterGhesObrigatoriosPsicossocial: () => new Set(GHES),
        normalizarGhe: (v) => {
            const s = String(v || '').trim();
            return /^\d+$/.test(s) ? s.padStart(2, '0') : s;
        },
        addMeses: (dataStr, meses) => {
            if (!dataStr) return '';
            const [ano, mes, dia] = String(dataStr).split('-').map(Number);
            const dt = new Date(Date.UTC(ano, mes - 1 + meses, dia));
            return dt.toISOString().split('T')[0];
        },
        addDias: (dataStr, dias) => dataStr || '',
        formatSimpleDate: (d) => d || '—',
        escapeHTML: (s) => String(s || ''),
        examesGheColaborador: () => opcoes.infoGhe,
        ehRegistroAsoGeralPcmso,
        verificarExamePsicossocialRealizado: (matricula, lista) => {
            chamadasPsico.push({ matricula, quantidade: Array.isArray(lista) ? lista.length : 0 });
            return opcoes.infoPsico || { realizado: false };
        },
        periodicidadeAsoPeriodico: () => 12,
        nomeExameCorrespondeAoCatalogo,
        obterRegistroFeriasColab: () => null,
        obterRegistroAtestadoAtivo: () => null,
        obterNomeGheCompleto: (g) => `GHE ${g}`,
        console,
        Date,
        Set,
        Map,
        String,
        Number,
        parseInt,
        isNaN,
        Array
    };
    vm.createContext(ctx);
    vm.runInContext(extrairObterDados(codigoModulo), ctx);
    const lista = ctx.obterDadosRecomendacaoPsicossocial();
    assert.equal(lista.length, 1);
    return { linha: lista[0], chamadasPsico };
}

function asoGeral(extra) {
    return Object.assign({
        id: 'ASO1',
        matricula: '1001',
        tipo_aso: 'periodico',
        data_exame: '2026-06-01',
        data_vencimento: '2099-01-01',
        exames_detalhe: []
    }, extra || {});
}

function asoPsico(extra) {
    return Object.assign({
        id: 'ASO_PSICO_1',
        matricula: '1001',
        tipo_aso: 'Avaliação Psicossocial',
        data_exame: '2026-08-15',
        data_vencimento: '2099-01-01',
        exames_detalhe: []
    }, extra || {});
}

const matrizClinica = {
    grupoId: 'G14',
    exames: [{ nome: 'Avaliação clínica ocupacional', periodicidade: 12, demissional: true }]
};

const matrizClinicaPsico = {
    grupoId: 'G14',
    exames: [
        { nome: 'Avaliação clínica ocupacional', periodicidade: 12, demissional: true },
        { nome: 'Avaliação Psicossocial', periodicidade: 12, demissional: true }
    ]
};

test('as duas cópias do ramo da Matriz Geral permanecem iguais', () => {
    const modulo = ramoMatrizGeral(codigoModulo, 'saude_psicossocial.js');
    const nucleo = ramoMatrizGeral(codigoNucleo, 'dashboard.js');
    assert.equal(nucleo, modulo);
    assert.match(modulo, /asoClinicoGeral = asosGerais\[0\]/);
    assert.match(modulo, /GHE sem matriz PCMSO — mapear/);
    assert.doesNotMatch(modulo, /\{ realizado: true \}/);
    assert.doesNotMatch(modulo, /nome: 'Avaliação clínica ocupacional', periodicidade: 12, demissional: true/);
});

test('GHE sem matriz PCMSO não recebe selo de exames OK', () => {
    for (const infoGhe of [null, { grupoId: 'G14', exames: [] }]) {
        const { linha } = avaliar({
            infoGhe,
            asos: [asoGeral()]
        });
        assert.equal(linha.statusKey, 'PENDENTE');
        assert.match(linha.resumoMatrizHtml, /GHE sem matriz PCMSO — mapear/);
        assert.doesNotMatch(linha.resumoMatrizHtml, /Exames GHE OK/);
        assert.equal(linha.ultimoAsoData, '2026-06-01');
        assert.equal(linha.dataPsico, null);
    }
});

test('exame psicossocial da lista do GHE exige evidência mesmo fora de ghesPadrao', () => {
    const semEvidencia = avaliar({
        ghe: '14',
        admissao: '2026-08-01',
        infoGhe: matrizClinicaPsico,
        asos: [asoGeral()],
        infoPsico: { realizado: false }
    });
    assert.equal(semEvidencia.chamadasPsico.length, 1);
    assert.equal(semEvidencia.linha.statusKey, 'PENDENTE');
    assert.match(semEvidencia.linha.resumoMatrizHtml, /Falta: Avaliação Psicossocial/);
    assert.doesNotMatch(semEvidencia.linha.resumoMatrizHtml, /Exames GHE OK/);

    const transicao = avaliar({
        ghe: '14',
        admissao: '2020-01-15',
        infoGhe: matrizClinicaPsico,
        asos: [asoGeral({ data_exame: '2026-05-01', tipo_aso: 'Admissional' })],
        infoPsico: { realizado: false }
    });
    assert.equal(transicao.chamadasPsico.length, 1);
    assert.equal(transicao.linha.statusKey, 'EM_DIA');
    assert.match(transicao.linha.resumoMatrizHtml, /REGULAR \(Admissão Pré-Julho\/2026\)/);
    assert.match(transicao.linha.resumoMatrizHtml, /2\/2 Exames GHE OK/);

    const periodicoPosMarco = avaliar({
        ghe: '14',
        admissao: '2020-01-15',
        infoGhe: matrizClinicaPsico,
        asos: [asoGeral({ data_exame: '2026-09-01', tipo_aso: 'periodico' })],
        infoPsico: { realizado: false }
    });
    assert.equal(periodicoPosMarco.linha.statusKey, 'PENDENTE');
    assert.match(periodicoPosMarco.linha.resumoMatrizHtml, /Falta: Avaliação Psicossocial/);

    const comEvidencia = avaliar({
        ghe: '14',
        admissao: '2026-08-01',
        infoGhe: matrizClinicaPsico,
        asos: [asoGeral()],
        infoPsico: { realizado: true, dataExame: '2026-08-20', dataVencimento: '2099-01-01' }
    });
    assert.equal(comEvidencia.chamadasPsico.length, 1);
    assert.equal(comEvidencia.linha.statusKey, 'EM_DIA');
    assert.match(comEvidencia.linha.resumoMatrizHtml, /2\/2 Exames GHE OK/);
});

test('avaliação clínica da Matriz Geral ignora registro só de psicossocial', () => {
    const soPsico = avaliar({
        infoGhe: matrizClinica,
        asos: [asoPsico()]
    });
    assert.equal(soPsico.chamadasPsico.length, 0);
    assert.equal(soPsico.linha.statusKey, 'PENDENTE');
    assert.equal(soPsico.linha.ultimoAsoData, '2026-08-15');
    assert.match(soPsico.linha.resumoMatrizHtml, /PENDENTE \(Sem ASO\)/);
    assert.match(soPsico.linha.resumoMatrizHtml, /Falta: Avaliação clínica ocupacional/);
    assert.doesNotMatch(soPsico.linha.resumoMatrizHtml, /Exames GHE OK/);
    // Revisão do Cursor: ASO só de psicossocial não pode preencher data nem 'Realizada: SIM'.
    assert.equal(soPsico.linha.dataPsico, null);
    assert.equal(soPsico.linha.temPsico, false);

    const comAsoGeral = avaliar({
        infoGhe: matrizClinica,
        asos: [asoGeral(), asoPsico()]
    });
    assert.equal(comAsoGeral.linha.statusKey, 'EM_DIA');
    assert.match(comAsoGeral.linha.resumoMatrizHtml, /1\/1 Exames GHE OK/);
});

test('exame complementar da matriz continua contando só com registro no ASO geral', () => {
    const { linha, chamadasPsico } = avaliar({
        infoGhe: {
            grupoId: 'G14',
            exames: [
                { nome: 'Avaliação clínica ocupacional', periodicidade: 12, demissional: true },
                { nome: 'Audiometria', periodicidade: 12, demissional: true }
            ]
        },
        asos: [asoGeral({
            exames_detalhe: [{
                nome: 'Audiometria Ocupacional',
                data_exame: '2026-06-01',
                data_vencimento: '2099-01-01'
            }]
        })]
    });
    assert.equal(chamadasPsico.length, 0);
    assert.equal(linha.statusKey, 'EM_DIA');
    assert.match(linha.resumoMatrizHtml, /2\/2 Exames GHE OK/);
});
