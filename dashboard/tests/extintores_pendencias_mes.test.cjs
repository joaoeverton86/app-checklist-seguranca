const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(raiz, 'dashboard', 'index.html'), 'utf8');
const codigoDashboard = fs.readFileSync(path.join(raiz, 'dashboard', 'dashboard.js'), 'utf8');
const codigoPendencias = fs.readFileSync(path.join(raiz, 'checklist-pendencias.js'), 'utf8');

function extrairBlocoExtintores(codigo) {
    const inicio = codigo.indexOf('var extintorMesReferencia = null;');
    const fim = codigo.indexOf('// MAPA DE LOCALIZAÇÃO', inicio);
    assert.notEqual(inicio, -1, 'Bloco de controle mensal de extintores não encontrado em dashboard.js');
    assert.notEqual(fim, -1, 'Delimitador final do bloco de extintores não encontrado em dashboard.js');
    return codigo.slice(inicio, fim);
}

function criarElemento(id) {
    const classes = new Set();
    return {
        id,
        value: '',
        textContent: '',
        innerHTML: '',
        style: {},
        children: [],
        dataset: {},
        classList: {
            add: (c) => classes.add(c),
            remove: (c) => classes.delete(c),
            toggle: (c, force) => {
                if (force === undefined) {
                    if (classes.has(c)) classes.delete(c);
                    else classes.add(c);
                } else if (force) classes.add(c);
                else classes.delete(c);
            },
            contains: (c) => classes.has(c)
        },
        appendChild(child) {
            this.children.push(child);
            return child;
        },
        scrollIntoView() {}
    };
}

function criarAmbienteExtintores(instanteIso) {
    const elementos = new Map();
    const getEl = (id) => {
        if (!elementos.has(id)) elementos.set(id, criarElemento(id));
        return elementos.get(id);
    };

    const upserts = [];
    let respostaConfirm = true;
    let totalConfirms = 0;
    const DateReal = Date;
    const instanteFixo = new DateReal(instanteIso || '2026-12-09T14:00:00.000Z');
    function FakeDate(...args) {
        if (args.length === 0) return new DateReal(instanteFixo.getTime());
        return new DateReal(...args);
    }
    FakeDate.now = () => instanteFixo.getTime();
    FakeDate.UTC = DateReal.UTC;
    FakeDate.parse = DateReal.parse;
    FakeDate.prototype = DateReal.prototype;

    const contexto = {
        Date: FakeDate,
        allExtintores: [
            { id: 'EXT-01', tipo: 'PQS 6kg', setor: 'Canteiro', localizacao: 'Almoxarifado', ativo: true },
            { id: 'EXT-02', tipo: 'CO2 6kg', setor: 'Canteiro', localizacao: 'Subestação', ativo: true },
            { id: 'EXT-03', tipo: 'Água 10L', setor: 'Oficina', localizacao: 'Entrada', ativo: true },
            { id: 'EXT-INATIVO', tipo: 'PQS 4kg', setor: 'Depósito', localizacao: 'Antigo', ativo: false }
        ],
        allInspecoesExtintores: [
            {
                id: 'INSP_OUT',
                extintor_id: 'EXT-01',
                date: '2026-11-01T02:00:00.000Z', // 31/10/2026 23:00 em Brasília -> Outubro/2026!
                inspetor: 'Técnico A',
                status_geral: 'conforme',
                conformes: 2,
                nao_conformes: 0,
                na: 0,
                created_at: '2026-11-01T02:00:00.000Z'
            },
            {
                id: 'INSP_NOV_03',
                extintor_id: 'EXT-03',
                date: '2026-11-03',
                inspetor: 'João',
                status_geral: 'conforme',
                conformes: 2,
                nao_conformes: 0,
                na: 0,
                created_at: '2026-11-03T12:00:00.000Z'
            }
        ],
        EXTINTOR_INSPECTION_ITEMS: [
            { id: 'lacre', text: 'Lacre intacto', nr: 'NBR 12962' },
            { id: 'manometro', text: 'Manômetro na faixa verde', nr: 'NBR 12962' }
        ],
        inspecaoExtintorPainelData: {},
        chartInstances: {},
        escapeHTML: (s) => String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;'),
        parseLocalDate: (str) => {
            const [y, m, d] = String(str).slice(0, 10).split('-').map(Number);
            return new DateReal(y, (m || 1) - 1, d || 1);
        },
        formatSimpleDate: (str) => {
            if (!str) return '';
            const [y, m, d] = String(str).slice(0, 10).split('-');
            return `${d}/${m}/${y}`;
        },
        toISODateLocal: (d) => {
            const dt = d || new FakeDate();
            return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        },
        usuarioDashboardAtual: () => 'João Everton',
        bloquearEdicaoSeNaoAutorizado: () => false,
        popularExtintorTipoSelect: () => {},
        renderExtCadResumo: () => {},
        filterExtintoresCadastro: () => {},
        renderExtintorLocalizacao: () => {},
        supabaseUpsert: async (tabela, rows) => {
            upserts.push({ tabela, rows });
        },
        confirm: () => {
            totalConfirms++;
            return respostaConfirm;
        },
        console,
        document: {
            getElementById: getEl,
            createElement: (tag) => criarElemento(tag)
        }
    };

    // O painel e o validador de datas precisam compartilhar o mesmo relógio simulado.
    vm.createContext(contexto);
    vm.runInContext(codigoPendencias, contexto, { filename: 'checklist-pendencias.js' });
    vm.runInContext(extrairBlocoExtintores(codigoDashboard), contexto, { filename: 'extintores_mensal.js' });
    return {
        contexto,
        getEl,
        upserts,
        setRespostaConfirm: (v) => { respostaConfirm = v; },
        getTotalConfirms: () => totalConfirms
    };
}

async function executar() {
    // 1. HTML do painel declara seletor de mês, listas de pendentes/inspecionados e botão próximo pendente
    assert.match(html, /id="filtroMesExtintores"/, 'HTML deve ter seletor de mês para extintores');
    assert.match(html, /onchange="setExtintorMesReferencia\(this\.value\)"/, 'Seletor de mês deve acionar setExtintorMesReferencia');
    assert.match(html, /id="listExtintorPendentesMes"/, 'Visão Geral deve listar extintores pendentes no mês');
    assert.match(html, /id="listExtintorInspecionadosMes"/, 'Visão Geral deve listar extintores inspecionados no mês');
    assert.match(html, /id="inspExtListaMes"/, 'Subaba Inspeção deve exibir lista clicável de pendentes/inspecionados do mês');
    assert.match(html, /id="inspExtBtnProximoPendente"/, 'Subaba Inspeção deve oferecer atalho para o próximo pendente');

    // 2. Cálculo mensal respeita fuso de Brasília e ignora extintor inativo
    {
        const { contexto } = criarAmbienteExtintores('2026-12-09T14:00:00.000Z');
        const nov = contexto.calcularStatusExtintoresNoMes(contexto.allExtintores, contexto.allInspecoesExtintores, '2026-11');
        assert.equal(nov.ativos.length, 3, 'Apenas 3 extintores ativos devem ser considerados');
        assert.equal(nov.inspecionados.length, 1, 'Apenas EXT-03 foi inspecionado em novembro (INSP_OUT caiu em 31/10 em Brasília)');
        assert.equal(nov.inspecionados[0].extintor.id, 'EXT-03');
        assert.deepEqual(Array.from(nov.pendentes.map(e => e.id)), ['EXT-01', 'EXT-02']);

        const out = contexto.calcularStatusExtintoresNoMes(contexto.allExtintores, contexto.allInspecoesExtintores, '2026-10');
        assert.equal(out.inspecionados.length, 1, 'INSP_OUT (2026-11-01T02:00Z) deve contar em Outubro/2026 no fuso de Brasília');
        assert.equal(out.inspecionados[0].extintor.id, 'EXT-01');
    }

    // 3. Fluxo completo: selecionar Novembro/2026, clicar no pendente, lançar retroativo em 03/11/2026 e ir para o próximo mantendo a data
    {
        const { contexto, getEl, upserts } = criarAmbienteExtintores('2026-12-09T14:00:00.000Z');
        contexto.setExtintorMesReferencia('2026-11');

        assert.equal(getEl('kpiExtintoresInspecionados').textContent, 1);
        assert.equal(getEl('kpiExtintoresPendentes').textContent, 2);
        assert.ok(getEl('listExtintorPendentesMes').innerHTML.includes('EXT-01'), 'Lista de pendentes deve exibir EXT-01');
        assert.ok(getEl('listExtintorInspecionadosMes').innerHTML.includes('EXT-03'), 'Lista de inspecionados deve exibir EXT-03');
        assert.ok(getEl('inspExtAvisoCompetencia').textContent.includes('Novembro/2026'), 'Aviso de lançamento retroativo deve aparecer para mês anterior');

        // Clique em EXT-01 pendente
        contexto.abrirInspecaoExtintorPendente('EXT-01', '2026-11');
        assert.equal(getEl('inspExt_extintorId').value, 'EXT-01');
        assert.equal(getEl('inspExt_data').value, '2026-11-30', 'Mês anterior sem data preenchida sugere o último dia do mês');

        // Usuário informa a data exata da inspeção manual de novembro: 03/11/2026
        getEl('inspExt_data').value = '2026-11-03';
        getEl('inspExt_inspetor').value = 'João Everton';
        contexto.setStatusExtintorInspecaoPainel('lacre', 'c');
        contexto.setStatusExtintorInspecaoPainel('manometro', 'c');
        await contexto.salvarInspecaoExtintorPainel();

        assert.equal(upserts.length, 1);
        assert.equal(upserts[0].tabela, 'inspecoes_extintores');
        assert.equal(upserts[0].rows[0].extintor_id, 'EXT-01');
        assert.equal(upserts[0].rows[0].date, '2026-11-03');
        assert.equal(getEl('kpiExtintoresInspecionados').textContent, 2, 'KPI de inspecionados de novembro deve subir para 2');
        assert.equal(getEl('kpiExtintoresPendentes').textContent, 1, 'KPI de pendentes de novembro deve cair para 1');
        assert.ok(getEl('inspExtStatus').textContent.includes('03/11/2026'));

        // Clicar em "Próximo Pendente" abre EXT-02 preservando a data retroativa 2026-11-03!
        contexto.abrirProximoExtintorPendentePainel();
        assert.equal(getEl('inspExt_extintorId').value, 'EXT-02');
        assert.equal(getEl('inspExt_data').value, '2026-11-03', 'Data retroativa do mesmo mês deve ser preservada para agilizar lançamentos em sequência');
    }

    // 4. Data futura é recusada sem gravar no Supabase
    {
        const { contexto, getEl, upserts } = criarAmbienteExtintores('2026-12-09T14:00:00.000Z');
        contexto.abrirInspecaoExtintorPendente('EXT-01', '2026-12');
        getEl('inspExt_data').value = '2026-12-10';
        getEl('inspExt_inspetor').value = 'João Everton';
        contexto.setStatusExtintorInspecaoPainel('lacre', 'c');
        contexto.setStatusExtintorInspecaoPainel('manometro', 'c');
        await contexto.salvarInspecaoExtintorPainel();

        assert.equal(upserts.length, 0, 'Não deve enviar inspeção com data futura ao Supabase');
        assert.ok(getEl('inspExtStatus').textContent.includes('futura'), 'Deve informar erro de data futura');
    }

    // Às 23h59 de novembro em Brasília, já é dezembro em UTC.
    {
        const { contexto } = criarAmbienteExtintores('2026-12-01T02:59:00.000Z');
        assert.equal(contexto.validarDataInspecaoExtintor('2026-11-30').ok, true);
        assert.equal(contexto.validarDataInspecaoExtintor('2026-12-01').ok, false);
        const meiaNoite = criarAmbienteExtintores('2026-12-01T03:00:00.000Z');
        assert.equal(meiaNoite.contexto.validarDataInspecaoExtintor('2026-12-01').ok, true);
    }

    // 5. Regressão Codex: ordenação civil no fuso Brasília (ISO UTC vs YYYY-MM-DD) e desempate por created_at só no mesmo dia civil
    {
        const { contexto } = criarAmbienteExtintores('2026-12-09T14:00:00.000Z');
        const ext = [{ id: 'X', tipo: 'PQS', setor: 'A', ativo: true }];
        const inspecoes = [
            { id: 'antiga', extintor_id: 'X', date: '2026-11-20T01:00:00.000Z', created_at: '2026-12-09T12:00:00.000Z', status_geral: 'nao_conforme' },
            { id: 'nova', extintor_id: 'X', date: '2026-11-20', created_at: '2026-11-20T12:00:00.000Z', status_geral: 'conforme' }
        ];
        const res = contexto.calcularStatusExtintoresNoMes(ext, inspecoes, '2026-11');
        assert.equal(res.inspecionados.length, 1);
        assert.equal(res.inspecionados[0].inspecao.id, 'nova', '20/11 deve vencer 19/11 em Brasília (2026-11-20T01:00Z), mesmo com created_at posterior');
        assert.equal(res.conformes, 1);
        assert.equal(res.naoConformes, 0);

        // Desempate por created_at apenas quando o dia civil em Brasília é o mesmo
        const mesmoDia = [
            { id: 'primeira', extintor_id: 'X', date: '2026-11-20T04:00:00.000Z', created_at: '2026-11-20T10:00:00.000Z', status_geral: 'nao_conforme' },
            { id: 'segunda', extintor_id: 'X', date: '2026-11-20', created_at: '2026-11-20T15:00:00.000Z', status_geral: 'conforme' }
        ];
        const resMesmoDia = contexto.calcularStatusExtintoresNoMes(ext, mesmoDia, '2026-11');
        assert.equal(resMesmoDia.inspecionados[0].inspecao.id, 'segunda', 'No mesmo dia civil (20/11), created_at mais recente vence');
    }

    // 6. Proteção de rascunho preenchido: cancelar preserva respostas e seleção; confirmar limpa e navega
    {
        const { contexto, getEl, setRespostaConfirm, getTotalConfirms } = criarAmbienteExtintores('2026-12-09T14:00:00.000Z');
        contexto.setExtintorMesReferencia('2026-11');
        contexto.abrirInspecaoExtintorPendente('EXT-01', '2026-11');
        contexto.setStatusExtintorInspecaoPainel('lacre', 'c');

        // Regressão Codex: reabrir o mesmo extintor no mesmo mês ou disparar onchange para o mesmo ID preserva o rascunho sem pedir confirmação
        setRespostaConfirm(false);
        contexto.abrirInspecaoExtintorPendente('EXT-01', '2026-11');
        assert.equal(getTotalConfirms(), 0, 'Reabrir o mesmo extintor no mesmo mês não deve pedir confirmação');
        assert.equal(contexto.inspecaoExtintorPainelData.lacre.status, 'c', 'Reabrir o mesmo extintor no mesmo mês deve preservar o rascunho');
        contexto.onSelectExtintorInspecaoPainel();
        assert.equal(getTotalConfirms(), 0, 'onchange para o mesmo ID não deve pedir confirmação');
        assert.equal(contexto.inspecaoExtintorPainelData.lacre.status, 'c', 'onchange para o mesmo ID não deve limpar respostas silenciosamente');

        // Cancelar troca de extintor
        setRespostaConfirm(false);
        contexto.abrirProximoExtintorPendentePainel();
        assert.equal(getTotalConfirms(), 1, 'Deve pedir confirmação ao sair com rascunho preenchido');
        assert.equal(getEl('inspExt_extintorId').value, 'EXT-01', 'Cancelar deve manter EXT-01 selecionado');
        assert.equal(contexto.inspecaoExtintorPainelData.lacre.status, 'c', 'Cancelar deve preservar o rascunho');

        // Cancelar troca de mês
        contexto.setExtintorMesReferencia('2026-12');
        assert.equal(getTotalConfirms(), 2, 'Deve pedir confirmação ao trocar de mês com rascunho');
        assert.equal(contexto.obterChaveMesExtintores(), '2026-11', 'Cancelar troca de mês deve manter Novembro/2026');
        assert.equal(contexto.inspecaoExtintorPainelData.lacre.status, 'c', 'Cancelar troca de mês deve preservar o rascunho');

        // Confirmar troca de extintor descarta rascunho e abre EXT-02
        setRespostaConfirm(true);
        contexto.abrirProximoExtintorPendentePainel();
        assert.equal(getTotalConfirms(), 3);
        assert.equal(getEl('inspExt_extintorId').value, 'EXT-02', 'Confirmar deve abrir EXT-02');
        assert.equal(Object.keys(contexto.inspecaoExtintorPainelData).length, 0, 'Confirmar deve iniciar formulário limpo para EXT-02');
    }

    console.log('OK: seletor de mês, pendências clicáveis, ordenação civil Brasília e proteção de rascunho de extintores validados.');
}

executar().catch((err) => {
    console.error(err);
    process.exit(1);
});
