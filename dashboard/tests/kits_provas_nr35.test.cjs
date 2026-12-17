const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const fonte = fs.readFileSync('dashboard/modules/treinamentos_ddsma.js', 'utf8');
const htmlPainel = fs.readFileSync('dashboard/index.html', 'utf8');

function extrair(src, nome) {
    const m = src.match(new RegExp('(?:async )?function ' + nome + '\\([^]*?\\n\\}'));
    assert.ok(m, 'função não encontrada: ' + nome);
    return m[0];
}

const funcoes = [
    'questoesDaProva',
    'alternativasDaQuestao',
    'respostaCorretaDaQuestao',
    'construirFolhaProvaColaborador',
    'construirFolhaGabaritoProva',
    'incluirFolhasProva',
    'sincronizarCheckboxesProvaKit',
    'documentoKitMarcado',
    'obterDocumentosMarcadosNoKit',
    'htmlImpressaoProva',
    'gerarProvaTurma',
    'gerarGabaritoProva',
    'gerarKitCompletoIntegracao',
    'gerarKitCompletoTurmaKits',
    'aplicarDefaultsSessaoKits'
];

function escapeHTML(s) {
    return String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function formatSimpleDate(s) {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s || '');
}

function metaDe(codigo) {
    if (String(codigo).startsWith('16')) {
        return {
            tipo: 'nr35', sigla: 'NR-35', icone: '🧗', titulo: 'NR-35',
            anuenciaExigida: true, termoAnuenciaNome: 'Anuência NR-35',
            rotuloAssinatura1: 'Instrutor', ajudaAssinatura1: 'Ajuda',
            cargaInicialPadrao: 8, cargaReciclagemPadrao: 8
        };
    }
    return {
        tipo: 'geral', sigla: 'Curso', icone: '📋', titulo: 'Curso',
        anuenciaExigida: false, termoAnuenciaNome: 'Anuência',
        rotuloAssinatura1: 'Instrutor', ajudaAssinatura1: 'Ajuda',
        cargaInicialPadrao: 4, cargaReciclagemPadrao: 4
    };
}

function questao(pergunta, correta) {
    return {
        pergunta,
        alternativas: ['Cinto tipo paraquedista', 'Protetor auricular', 'Luva de raspa', 'Óculos de ampla visão'],
        correta
    };
}

function ambiente(catalogo) {
    const vm = require('node:vm');
    const els = {};
    const efeitos = { aberturas: [], emissoes: [], alertas: [] };
    function el() {
        return {
            value: 'inicial', checked: false, disabled: false,
            style: { display: '' }, innerHTML: '', textContent: '', title: '', dataset: {}
        };
    }
    const sandbox = {
        console,
        document: { getElementById: id => els[id] || (els[id] = el()) },
        allTreinamentosCatalogo: catalogo,
        allEfetivo: [
            { id: 'A1', nome: 'Ana Altura', funcao: 'Montadora' },
            { id: 'B2', nome: 'Bruno Cinto', funcao: 'Ajudante' }
        ],
        kitsCamposAutoPreenchidos: { horaInicio: true, horaTermino: true, local: true, cargaHoraria: true },
        kitsTipoCapacitacaoAtual: 'inicial',
        kitsCodigoAtual: '',
        registroDataAtual: '2026-12-17',
        registroCodigoAtual: '16',
        alert: mensagem => efeitos.alertas.push(mensagem),
        garantirDocumentosControleCarregados: async () => {},
        abrirDocumentoHtmlParaImpressao: (html, nome) => efeitos.aberturas.push({ html, nome }),
        registrarEmissaoDocumento: (tipo, ref) => efeitos.emissoes.push([tipo, ref]),
        obterMetadadosNormativosKits: codigo => metaDe(codigo),
        renderizarBotoesAtalhosKits() {},
        aplicarPresetAssinatura1Kits() {},
        carregarPresetConteudoKits() {},
        validarConteudoProgramaticoCertificado: () => true,
        construirFolhaOrdemServico: () => '<p>OS</p>',
        construirFolhaRegistroTreinamento: () => '<p>LISTA</p>',
        construirFolhaCertificado: () => '<p>CERTIFICADO</p>',
        construirFolhaAnuencia: () => '<p>ANUENCIA</p>',
        construirFolhaDeclaracaoIntegracao: () => '<p>DECLARACAO</p>',
        construirFolhaTermoRecusa: () => '<p>RECUSA</p>',
        colaboradoresDaSessaoAtual: () => ([
            { matricula: 'A1', nome: 'Ana Altura', funcao: 'Montadora' },
            { matricula: 'B2', nome: 'Bruno Cinto', funcao: 'Ajudante' }
        ]),
        contextoKits: () => sandbox._ctx,
        escapeHTML,
        formatSimpleDate,
        codigoRevisaoDocumento: () => 'PROVA.R00',
        blocoAssinatura: html => `<assinatura>${html}</assinatura>`,
        LOGO_COP_BASE64: 'data:image/png;base64,LOGO',
        DOC_INDIVIDUAL_CSS: '',
        REGISTRO_TREINAMENTO_CSS: '',
        _ctx: null
    };
    const ctx = vm.createContext(sandbox);
    vm.runInContext(funcoes.map(nome => extrair(fonte, nome)).join('\n'), ctx);
    return { ctx, els, efeitos, sandbox };
}

function pessoas() {
    return [
        { matricula: 'A1', nome: 'Ana Altura', funcao: 'Montadora' },
        { matricula: 'B2', nome: 'Bruno Cinto', funcao: 'Ajudante' }
    ];
}

function contexto(codigo, lista) {
    return {
        colaboradores: lista,
        codigo,
        data: '2026-12-17',
        campos: { tipo_capacitacao: 'inicial' }
    };
}

function marcarGabarito(els) {
    els.kitsDocCheck_gabarito.checked = true;
    els.kitsDocCheck_gabarito.disabled = false;
}

const nr35 = {
    id: '16',
    nome: 'NR-35 Trabalho em Altura',
    questoes: [questao('Qual EPI prende o trabalhador na altura?', 0), questao('Quando inspecionar o talabarte <antes> do uso?', 1)]
};
const nr35SemBanco = { id: '16-sem', nome: 'NR-35 sem avaliação cadastrada', questoes: [] };
const cursoComBanco = {
    id: '42',
    nome: 'Primeiros Socorros',
    questoes: [questao('Qual o primeiro passo diante de um mal-estar?', 1)]
};
const cursoSemBanco = { id: '7', nome: 'Integração administrativa' };

test('a aba Kits mostra Prova de Eficácia e Gabarito do instrutor', () => {
    const kits = htmlPainel.slice(htmlPainel.indexOf('id="treinSubtab-kits"'), htmlPainel.indexOf('id="treinSubtab-equipes"'));
    assert.match(kits, /id="kitsDocCheck_prova"/);
    assert.match(kits, /📝 Prova de Eficácia/);
    assert.match(kits, /id="kitsDocCheck_gabarito"/);
    assert.match(kits, /🔑 Gabarito \(Uso do Instrutor\)/);
    assert.match(kits, /id="kitsProvaAviso"/);
    assert.ok(kits.indexOf('id="treinSubtab-kits"') < kits.indexOf('id="kitsDocCheck_gabarito"'));
});

test('NR-35 e qualquer curso com cat.questoes marcam a prova e deixam o gabarito desligado', () => {
    const { ctx, els } = ambiente([nr35, nr35SemBanco, cursoComBanco, cursoSemBanco]);
    ctx.aplicarDefaultsSessaoKits('16');
    assert.equal(els.kitsDocCheck_prova.checked, true);
    assert.equal(els.kitsDocCheck_prova.disabled, false);
    assert.equal(els.kitsDocCheck_gabarito.checked, false);
    assert.equal(els.kitsDocCheck_gabarito.disabled, false);
    assert.equal(els.kitsProvaAviso.style.display, 'none');
    assert.equal(els.btnKitsProvaTurma.style.display, 'inline-block');

    ctx.aplicarDefaultsSessaoKits('42');
    assert.equal(els.kitsDocCheck_prova.checked, true);
    assert.equal(els.kitsDocCheck_prova.disabled, false);
    assert.equal(els.kitsDocCheck_gabarito.checked, false);

    ctx.aplicarDefaultsSessaoKits('16-sem');
    assert.equal(els.kitsDocCheck_prova.checked, false);
    assert.equal(els.kitsDocCheck_prova.disabled, true);
    assert.equal(els.kitsDocCheck_gabarito.checked, false);
    assert.equal(els.kitsDocCheck_gabarito.disabled, true);
    assert.equal(els.kitsProvaAviso.style.display, 'block');
    assert.match(els.kitsProvaAviso.textContent, /Sem questões cadastradas no Catálogo/);
    assert.equal(els.btnKitsProvaTurma.style.display, 'none');
    assert.equal(els.btnKitsGabarito.style.display, 'none');
});

test('curso sem banco desmarca a prova e o kit segue com os outros documentos', async () => {
    const { ctx, els, efeitos, sandbox } = ambiente([cursoSemBanco]);
    ctx.kitsCodigoAtual = '7';
    ctx.aplicarDefaultsSessaoKits('7');
    assert.equal(ctx.obterDocumentosMarcadosNoKit().prova, false);
    assert.equal(ctx.obterDocumentosMarcadosNoKit().gabarito, false);
    assert.equal(els.kitsDocCheck_lista.checked, true);

    sandbox._ctx = contexto('7', pessoas());
    await ctx.gerarKitCompletoIntegracao('A1', sandbox._ctx);
    await ctx.gerarKitCompletoTurmaKits();
    assert.equal(efeitos.aberturas.length, 2);
    assert.equal(efeitos.alertas.length, 0);
    for (const abertura of efeitos.aberturas) {
        assert.match(abertura.html, /LISTA/);
        assert.doesNotMatch(abertura.html, /PROVA DE EFICÁCIA/);
        assert.doesNotMatch(abertura.html, /GABARITO/);
    }
    assert.equal(efeitos.emissoes.some(item => item[0] === 'prova_eficacia'), false);
});

test('prova marcada sem questões não fabrica folha e não impede a lista', async () => {
    const { ctx, efeitos, sandbox } = ambiente([cursoSemBanco]);
    ctx.obterDocumentosMarcadosNoKit = () => ({
        lista: true, certificado: false, anuencia: false, os: false,
        declaracao: false, recusa: false, prova: true, gabarito: true
    });
    sandbox._ctx = contexto('7', [pessoas()[0]]);
    await ctx.gerarKitCompletoIntegracao('A1', sandbox._ctx);
    await ctx.gerarKitCompletoTurmaKits();
    assert.equal(efeitos.alertas.length, 0);
    assert.equal(efeitos.aberturas.length, 2);
    for (const abertura of efeitos.aberturas) {
        assert.match(abertura.html, /LISTA/);
        assert.doesNotMatch(abertura.html, /PROVA DE EFICÁCIA/);
        assert.doesNotMatch(abertura.html, /GABARITO — PROVA/);
    }
    assert.equal(ctx.construirFolhaProvaColaborador(pessoas()[0], cursoSemBanco, '2026-12-17', 'PROVA.R00'), '');
    assert.equal(ctx.construirFolhaGabaritoProva(cursoSemBanco, '2026-12-17'), '');
});

test('checkbox desabilitado não entra no kit mesmo se estiver marcado', () => {
    const { ctx } = ambiente([nr35]);
    const prova = ctx.document.getElementById('kitsDocCheck_prova');
    const gabarito = ctx.document.getElementById('kitsDocCheck_gabarito');
    prova.checked = true;
    prova.disabled = true;
    gabarito.checked = true;
    gabarito.disabled = true;
    const docs = ctx.obterDocumentosMarcadosNoKit();
    assert.equal(docs.prova, false);
    assert.equal(docs.gabarito, false);
});

test('kit individual e kit da turma incluem uma prova por pessoa e um gabarito só no fim', async () => {
    const { ctx, els, efeitos, sandbox } = ambiente([nr35]);
    ctx.aplicarDefaultsSessaoKits('16');
    assert.equal(ctx.obterDocumentosMarcadosNoKit().prova, true);
    assert.equal(ctx.obterDocumentosMarcadosNoKit().gabarito, false);

    const individual = contexto('16', pessoas());
    await ctx.gerarKitCompletoIntegracao('A1', individual);
    assert.match(efeitos.aberturas[0].html, /Ana Altura/);
    assert.match(efeitos.aberturas[0].html, /Qual EPI prende o trabalhador na altura\?/);
    assert.match(efeitos.aberturas[0].html, /talabarte &lt;antes&gt;/);
    assert.equal((efeitos.aberturas[0].html.match(/PROVA DE EFICÁCIA DO TREINAMENTO/g) || []).length, 1);
    assert.doesNotMatch(efeitos.aberturas[0].html, /GABARITO — PROVA DE EFICÁCIA/);
    assert.deepEqual(efeitos.emissoes.filter(item => item[0] === 'prova_eficacia'), [
        ['prova_eficacia', 'NR-35 Trabalho em Altura — 17/12/2026']
    ]);

    marcarGabarito(els);
    sandbox._ctx = contexto('16', pessoas());
    await ctx.gerarKitCompletoTurmaKits();
    const turma = efeitos.aberturas[1].html;
    assert.equal((turma.match(/PROVA DE EFICÁCIA DO TREINAMENTO/g) || []).length, 2);
    assert.equal((turma.match(/GABARITO — PROVA DE EFICÁCIA/g) || []).length, 1);
    assert.ok(turma.lastIndexOf('PROVA DE EFICÁCIA DO TREINAMENTO') < turma.indexOf('GABARITO — PROVA DE EFICÁCIA'));
    assert.match(turma, /Ana Altura/);
    assert.match(turma, /Bruno Cinto/);
    assert.match(turma, /não distribuir ao colaborador/);
    assert.match(turma, /A\) Cinto tipo paraquedista/);
    const emissoesProva = efeitos.emissoes.filter(item => item[0] === 'prova_eficacia');
    assert.equal(emissoesProva.filter(item => item[1].startsWith('Gabarito —')).length, 1);
});

test('gerarProvaTurma e gerarGabaritoProva continuam usando as folhas do catálogo', async () => {
    const { ctx, efeitos } = ambiente([nr35, cursoSemBanco]);
    const folha = ctx.construirFolhaProvaColaborador(pessoas()[0], nr35, '2026-12-17', 'PROVA.R00');
    await ctx.gerarProvaTurma();
    assert.equal(efeitos.aberturas.length, 1);
    assert.ok(efeitos.aberturas[0].html.includes(folha));
    assert.match(efeitos.aberturas[0].html, /Bruno Cinto/);
    assert.deepEqual(efeitos.emissoes[0], ['prova_eficacia', 'NR-35 Trabalho em Altura — 17/12/2026']);

    await ctx.gerarGabaritoProva();
    const gabarito = ctx.construirFolhaGabaritoProva(nr35, '2026-12-17');
    assert.ok(efeitos.aberturas[1].html.includes(gabarito));
    assert.match(efeitos.aberturas[1].html, /GABARITO — PROVA DE EFICÁCIA/);
    assert.match(efeitos.aberturas[1].nome, /^Gabarito_/);

    ctx.registroCodigoAtual = '7';
    await ctx.gerarProvaTurma();
    await ctx.gerarGabaritoProva();
    assert.equal(efeitos.aberturas.length, 2);
    assert.equal(efeitos.alertas.length, 0);

    ctx.registroCodigoAtual = '16';
    ctx.colaboradoresDaSessaoAtual = () => [];
    await ctx.gerarProvaTurma();
    assert.equal(efeitos.aberturas.length, 2);
    assert.match(efeitos.alertas[0], /Nenhum colaborador/);
});

test('questão incompleta no início não desloca a numeração da prova nem do gabarito', () => {
    const { ctx } = ambiente([]);
    const cat = {
        id: '16',
        nome: 'NR-35 Trabalho em Altura',
        questoes: [
            { pergunta: '', alternativas: [] },
            { pergunta: '   ', alternativas: ['   '] },
            questao('Qual EPI prende o trabalhador na altura?', 0)
        ]
    };
    const prova = ctx.construirFolhaProvaColaborador(pessoas()[0], cat, '2026-12-17', 'PROVA.R00');
    const gabarito = ctx.construirFolhaGabaritoProva(cat, '2026-12-17');
    assert.match(prova, /1\. Qual EPI prende o trabalhador na altura\?/);
    assert.match(gabarito, /1\. Qual EPI prende o trabalhador na altura\?/);
    assert.equal((prova.match(/bloco-titulo/g) || []).length, 1);
    assert.equal((gabarito.match(/bloco-titulo/g) || []).length, 1);
    assert.doesNotMatch(prova, /2\./);
    assert.doesNotMatch(gabarito, /2\./);
});

test('correta nula ou vazia não vira alternativa A no gabarito', () => {
    const { ctx } = ambiente([]);
    for (const correta of [null, '']) {
        const cat = {
            id: '16',
            nome: 'NR-35 Trabalho em Altura',
            questoes: [questao('Qual EPI prende o trabalhador na altura?', correta)]
        };
        const gabarito = ctx.construirFolhaGabaritoProva(cat, '2026-12-17');
        assert.match(gabarito, /não informada no catálogo/);
        assert.doesNotMatch(gabarito, /A\)/);
        assert.equal(ctx.respostaCorretaDaQuestao(cat.questoes[0]), 'não informada no catálogo');
    }
    assert.match(ctx.respostaCorretaDaQuestao(questao('Qual EPI prende o trabalhador na altura?', 0)), /^A\) /);
});

test('prova de dez questões mantém identificação em cada parte e assinaturas só ao final', () => {
    const { ctx } = ambiente([]);
    const cat = {
        nome: 'NR-35',
        carga_horaria: 8,
        questoes: Array.from({ length: 10 }, (_, i) => questao('Pergunta ' + (i + 1), 0))
    };
    const prova = ctx.construirFolhaProvaColaborador(pessoas()[0], cat, '2026-12-17', 'PROVA.R00');
    const partes = prova.split('<table class="prova-tabela">').slice(1);
    assert.equal(partes.length, 2);
    partes.forEach((parte, i) => {
        assert.ok(parte.includes('Parte ' + (i + 1) + ' de 2'));
        assert.match(parte, /Ana Altura/);
        assert.match(parte, /PROVA.R00/);
        assert.equal((parte.match(/bloco-titulo/g) || []).length, 5);
    });
    assert.match(partes[0], /Carga horária:<\/b> 8 h/);
    assert.doesNotMatch(partes[0], /Assinatura/);
    assert.match(partes[1], /6\. Pergunta 6[\s\S]*10\. Pergunta 10[\s\S]*Assinatura do colaborador/);
});
