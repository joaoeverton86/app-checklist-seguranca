const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('dashboard/modules/treinamentos_ddsma.js', 'utf8');
function fixture() {
    const storage = new Map(), calls = [], alerts = [];
    const els = Object.fromEntries(['Nome', 'Qualificacao', 'Registro'].map(s => ['kitsForm_instrutor' + s, { value: '' }]));
    els.kitsSalvarPresetAssinatura1 = {};
    const buttons = ['instrutor_sst', 'instrutor_altura', 'eng_eletricista'].map(tipo => ({ dataset: { kitsPreset: tipo }, style: {}, setAttribute(k,v) { this[k]=v; } }));
    const ctx = vm.createContext({ window: {}, document: { getElementById: id => els[id], querySelectorAll: () => buttons },
        localStorage: { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v) },
        alert: m => alerts.push(m), supabaseUpsert: async (...args) => calls.push(args),
        supabaseFetch: async () => [], CRONOGRAMA_DEFAULTS_SESSAO: { instrutor_nome: 'SILVANO DEODATO DOS SANTOS', instrutor_registro: '0074058/MG', instrutor_qualificacao: 'TEC. SEG. TRABALHO' } });
    vm.runInContext(source.slice(source.indexOf('function kitsEstadoAssinatura1()'), source.indexOf('function restaurarRespTecnicoSstPadraoKits()')), ctx);
    return { ctx, storage, calls, els, alerts, buttons };
}
test('padrões iniciais independentes e compatibilidade legada', () => {
    const {ctx, storage} = fixture();
    for (const tipo of ['instrutor_sst','instrutor_altura']) {
        const p = ctx.obterPresetAssinatura1Salvo(tipo);
        assert.equal(p.nome, 'SILVANO DEODATO DOS SANTOS'); assert.equal(p.registro, '0074058/MG');
    }
    assert.equal(ctx.obterEngEletricistaPadraoSalvo().nome, '');
    assert.equal(ctx.obterEngEletricistaPadraoSalvo().registro, 'CREA: ');
    storage.set('cop_kits_eng_eletricista_padrao', JSON.stringify({nome:'Eng legado'}));
    assert.equal(ctx.obterEngEletricistaPadraoSalvo().nome, 'Eng legado');
});
test('salvamento contextual preserva os demais slots, espelha legado e sincroniza mock', async () => {
    const {ctx,storage,calls,els,alerts,buttons} = fixture();
    const original = { instrutor_altura: {nome:'Altura'}, eng_eletricista:{nome:'Eng'} };
    storage.set('cop_kits_assinatura1_padroes', JSON.stringify(original));
    ctx.aplicarPresetAssinatura1Kits('instrutor_sst'); els.kitsForm_instrutorNome.value='SST personalizado';
    await ctx.salvarPresetAssinatura1PadraoKits();
    let saved = JSON.parse(storage.get('cop_kits_assinatura1_padroes'));
    assert.deepEqual(saved.instrutor_altura, original.instrutor_altura); assert.deepEqual(saved.eng_eletricista, original.eng_eletricista);
    assert.equal(saved.instrutor_sst.nome, 'SST personalizado');
    assert.equal(calls[0][0], 'configuracoes_sistema'); assert.equal(calls[0][1][0].id, 'kits_assinatura1_padroes');
    assert.deepEqual(JSON.parse(calls[0][1][0].valor),saved); assert.match(alerts[0], /Instrutor SST/);
    ctx.aplicarPresetAssinatura1Kits('eng_eletricista'); els.kitsForm_instrutorNome.value='Novo engenheiro';
    await ctx.salvarEngEletricistaPadraoKits();
    saved=JSON.parse(storage.get('cop_kits_assinatura1_padroes'));
    assert.equal(saved.instrutor_sst.nome,'SST personalizado'); assert.equal(saved.instrutor_altura.nome,'Altura');
    assert.equal(JSON.parse(storage.get('cop_kits_eng_eletricista_padrao')).nome,'Novo engenheiro');
    assert.equal(buttons[2]['aria-pressed'],'true'); assert.match(els.kitsSalvarPresetAssinatura1.title,/Eletricista/);
});
test('edição manual sobrevive à troca automática, clique explícito reaplica', () => {
    const {ctx,els}=fixture();
    ctx.aplicarPresetAssinatura1Kits('instrutor_sst');
    for (const suffix of ['Nome','Qualificacao','Registro']) els['kitsForm_instrutor'+suffix].value='Manual '+suffix;
    ctx.kitsMarcarAssinatura1Editada(); ctx.aplicarPresetAssinatura1Kits('eng_eletricista',{automatico:true});
    for (const suffix of ['Nome','Qualificacao','Registro']) assert.equal(els['kitsForm_instrutor'+suffix].value,'Manual '+suffix);
    ctx.aplicarPresetAssinatura1Kits('eng_eletricista'); assert.equal(els.kitsForm_instrutorNome.value,'');
    assert.equal(ctx.kitsEstadoAssinatura1().kitsAssinatura1EditadaManualmente,false);
});
test('hidratação, falhas de rede e resposta atrasada preservam sessão', async () => {
    const {ctx,storage,els}=fixture();
    ctx.supabaseFetch=async (table,query) => {
        assert.equal(table,'configuracoes_sistema'); assert.equal(query,'?id=eq.kits_assinatura1_padroes&limit=1');
        return [{valor:JSON.stringify({instrutor_sst:{nome:'Nuvem'}})}];
    };
    await ctx.carregarPresetsAssinatura1KitsDaNuvem(); assert.equal(ctx.obterPresetAssinatura1Salvo('instrutor_sst').nome,'Nuvem');
    const before=storage.get('cop_kits_assinatura1_padroes');
    ctx.kitsEstadoAssinatura1().padroesCarregados = false;
    ctx.supabaseFetch=async () => { throw Error('offline'); };
    await ctx.carregarPresetsAssinatura1KitsDaNuvem(); assert.equal(storage.get('cop_kits_assinatura1_padroes'),before);
    let resolve; ctx.supabaseFetch=() => new Promise(r => {resolve=r;});
    const pending=ctx.carregarPresetsAssinatura1KitsDaNuvem();
    els.kitsForm_instrutorNome.value='Manual'; ctx.kitsMarcarAssinatura1Editada();
    resolve([{valor:JSON.stringify({instrutor_sst:{nome:'Resposta atrasada'}})}]); await pending;
    assert.equal(els.kitsForm_instrutorNome.value,'Manual'); assert.equal(storage.get('cop_kits_assinatura1_padroes'),before);
    ctx.supabaseUpsert=async () => {throw Error('offline');}; await ctx.salvarPresetAssinatura1PadraoKits();
    assert.equal(ctx.obterPresetAssinatura1Salvo('instrutor_sst').nome,'Manual');
});
test('troca automática bloqueada preserva perfil, destaque e slot no salvamento', async () => {
    const {ctx,els,storage,buttons}=fixture();
    ctx.aplicarPresetAssinatura1Kits('instrutor_sst');
    const title=els.kitsSalvarPresetAssinatura1.title;
    els.kitsForm_instrutorNome.value='Técnico editado';
    ctx.kitsMarcarAssinatura1Editada();
    ctx.aplicarPresetAssinatura1Kits('eng_eletricista',{automatico:true});
    assert.equal(ctx.kitsEstadoAssinatura1().kitsPresetAssinatura1Ativo,'instrutor_sst');
    assert.equal(els.kitsSalvarPresetAssinatura1.title,title);
    assert.equal(buttons[0]['aria-pressed'],'true');
    await ctx.salvarPresetAssinatura1PadraoKits();
    const saved=JSON.parse(storage.get('cop_kits_assinatura1_padroes'));
    assert.equal(saved.instrutor_sst.nome,'Técnico editado');
    assert.equal(saved.eng_eletricista,undefined);
    assert.equal(storage.has('cop_kits_eng_eletricista_padrao'),false);
    assert.equal(ctx.obterEngEletricistaPadraoSalvo().nome,'');
});

test('abertura de Kits retenta após falha ou vazio pré-login sem duplicar buscas nem apagar edição', async () => {
    for (const inicial of ['falha','vazio','invalido']) {
        for (const manual of [false,true]) {
            const {ctx,els}=fixture();
            // Executa o ponto real de entrada com as outras rotinas de tela simuladas.
            const init=source.slice(source.indexOf('function inicializarKitsTab()'),source.indexOf('function aplicarDefaultsSessaoKits('));
            els.kitsForm_instrutorNome.dataset={inicializado:'1'};
            Object.assign(ctx,{popularKitsResponsavelSelect(){},renderKitsEquipeList(){},renderKitsDocsIndividuaisList(){},mostrarModoKits(){},mostrarPassoKits(){},kitsModoAtual:'',kitsPassoAtual:''});
            vm.runInContext(init,ctx);
            ctx.supabaseFetch=async () => {
                if(inicial==='falha') throw Error('pré-login');
                return inicial==='vazio'?[]:[{valor:{instrutor_sst:{nome:123}}}];
            };
            await ctx.carregarPresetsAssinatura1KitsDaNuvem();
            ctx.aplicarPresetAssinatura1Kits('instrutor_sst');
            if(manual) { els.kitsForm_instrutorNome.value='Manual'; ctx.kitsMarcarAssinatura1Editada(); }
            let resolve, buscas=0;
            ctx.supabaseFetch=() => { buscas++; return new Promise(r=>{resolve=r;}); };
            ctx.inicializarKitsTab(); ctx.inicializarKitsTab();
            const pending=ctx.carregarPresetsAssinatura1KitsDaNuvem();
            assert.equal(buscas,1);
            resolve([{valor:{instrutor_sst:{nome:'Nuvem pós-login'}}}]); await pending;
            assert.equal(els.kitsForm_instrutorNome.value,manual?'Manual':'Nuvem pós-login');
            if(!manual) {
                assert.equal(ctx.obterPresetAssinatura1Salvo('instrutor_sst').nome,'Nuvem pós-login');
                ctx.inicializarKitsTab(); assert.equal(buscas,1);
            }
        }
    }
});

test('saneamento bloqueia instrutor legado inativo em novos documentos e configurações, preservando histórico', async () => {
    const { ctx, storage } = fixture();
    const helpers = source.slice(source.indexOf('var CRONOGRAMA_INSTRUTOR_PADRAO_VIGENTE'), source.indexOf('function lancarPresencaDoCronograma('));
    vm.runInContext(helpers, ctx);

    // 1. Defaults vindos do banco (configuracoes_sistema.cronograma_defaults) com Maria Gessica
    const brigadaSource = fs.readFileSync('dashboard/modules/documentos_brigada.js', 'utf8');
    const cfgCode = brigadaSource.slice(brigadaSource.indexOf('var configuracoesSistemaCarregadas'), brigadaSource.indexOf('function renderConfigGeral()'));
    const cfgCtx = vm.createContext({
        EMPRESA_INFO: {},
        CRONOGRAMA_DEFAULTS_SESSAO: {
            instrutor_nome: 'SILVANO DEODATO DOS SANTOS',
            instrutor_qualificacao: 'TEC. SEG. TRABALHO',
            instrutor_registro: '0074058/MG',
            responsavel_tecnico_nome: 'JOÃO EVERTON DE SOUZA LIMEIRA',
            responsavel_tecnico_qualificacao: 'ENG. SEG. TRABALHO',
            responsavel_tecnico_registro: 'CREA: 0522078320'
        },
        ACIDENTES_MES_INICIO_CONTRATO: {},
        BRIGADA_PARAMETROS: {},
        sanitizarCronogramaDefaultsSessao: ctx.sanitizarCronogramaDefaultsSessao,
        iniciarAutoRefresh() {},
        document: { getElementById: () => null },
        localStorage: { setItem() {} },
        supabaseFetch: async () => [{
            id: 'cronograma_defaults',
            valor: {
                instrutor_nome: 'MARIA GESSICA DA SILVA ROQUE',
                instrutor_qualificacao: 'TEC. SEG. TRABALHO',
                instrutor_registro: 'MTE: 15760/PE',
                responsavel_tecnico_nome: 'ENG. RESPONSÁVEL ATUAL',
                responsavel_tecnico_registro: 'CREA: 999999'
            }
        }]
    });
    vm.runInContext(cfgCode, cfgCtx);
    await cfgCtx.carregarConfiguracoesSistema();
    assert.equal(cfgCtx.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_nome, 'SILVANO DEODATO DOS SANTOS');
    assert.equal(cfgCtx.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_registro, '0074058/MG');
    assert.equal(cfgCtx.CRONOGRAMA_DEFAULTS_SESSAO.responsavel_tecnico_nome, 'ENG. RESPONSÁVEL ATUAL');

    // 2. Preset em localStorage ou nuvem com Maria Gessica é ignorado para novos documentos
    storage.set('cop_kits_assinatura1_padroes', JSON.stringify({
        instrutor_sst: { nome: 'MARIA GESSICA DA SILVA ROQUE', qualificacao: 'TEC. SEG. TRABALHO', registro: 'MTE: 15760/PE' }
    }));
    const sst = ctx.obterPresetAssinatura1Salvo('instrutor_sst');
    assert.equal(sst.nome, 'SILVANO DEODATO DOS SANTOS');
    assert.equal(sst.registro, '0074058/MG');

    // 3. resolverInstrutorPadraoNovoDocumento (usado no Lote do Cronograma e Nova Sessão)
    ctx.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_nome = 'MARIA GÉSSICA DA SILVA ROQUE';
    ctx.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_registro = '15760/PE';
    const lotePadrao = ctx.resolverInstrutorPadraoNovoDocumento();
    assert.equal(lotePadrao.instrutor_nome, 'SILVANO DEODATO DOS SANTOS');
    assert.equal(lotePadrao.instrutor_registro, '0074058/MG');

    // 4. Novo instrutor ativo salvo no preset SST é respeitado no Lote do Cronograma
    storage.set('cop_kits_assinatura1_padroes', JSON.stringify({
        instrutor_sst: { nome: 'NOVO TÉCNICO ATIVO', qualificacao: 'TEC. SEG. TRABALHO', registro: 'MTE: 98765/PE' }
    }));
    const lotePersonalizado = ctx.resolverInstrutorPadraoNovoDocumento();
    assert.equal(lotePersonalizado.instrutor_nome, 'NOVO TÉCNICO ATIVO');
    assert.equal(lotePersonalizado.instrutor_registro, 'MTE: 98765/PE');

    // 5. Sessão histórica já gravada no banco preserva o instrutor original (base.instrutor_nome)
    const selHist = source.slice(source.indexOf("document.getElementById('registroForm_instrutorNome').value = base.instrutor_nome"), source.indexOf("document.getElementById('registroForm_respTecnicoNome').value = base.responsavel_tecnico_nome"));
    assert.match(selHist, /base\.instrutor_nome \|\| defaultsHistorico\.instrutor_nome/);
});

test('cadastro de profissionais em Treinamentos preserva histórico, permite editar nome e aplica padrões ativos nos novos documentos', async () => {
    const profSource = fs.readFileSync('dashboard/modules/treinamentos_profissionais.js', 'utf8');
    const storage = new Map();
    const upserts = [];
    const els = {};
    for (const id of [
        'treinCfgProfNome', 'treinCfgProfQualificacao', 'treinCfgProfRegistro',
        'treinCfgProfPapel', 'treinCfgProfObs', 'treinCfgProfAtivo',
        'treinCfgFormTitulo', 'treinCfgBtnCancelarEdicao', 'treinCfgProfStatus',
        'treinCfgPadroesStatus', 'treinCfgProfissionaisLista', 'treinCfgProfissionaisContagem',
        'treinCfgPadrao_instrutor_sst', 'treinCfgPadrao_instrutor_altura',
        'treinCfgPadrao_eng_eletricista', 'treinCfgPadrao_responsavel_tecnico'
    ]) {
        els[id] = { value: '', textContent: '', innerHTML: '', style: {}, focus() {} };
    }
    const ctx = vm.createContext({
        window: {},
        document: { getElementById: id => els[id] || null },
        localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
        supabaseUpsert: async (table, rows) => { upserts.push({ table, rows }); },
        supabaseFetch: async () => [],
        usuarioDashboardAtual: () => 'joao',
        CRONOGRAMA_DEFAULTS_SESSAO: {
            instrutor_nome: 'SILVANO DEODATO DOS SANTOS',
            instrutor_qualificacao: 'TEC. SEG. TRABALHO',
            instrutor_registro: '0074058/MG',
            responsavel_tecnico_nome: 'JOÃO EVERTON DE SOUZA LIMEIRA',
            responsavel_tecnico_qualificacao: 'ENG. SEG. TRABALHO',
            responsavel_tecnico_registro: 'CREA: 0522078320'
        }
    });
    ctx.window = ctx;
    vm.runInContext(profSource, ctx);

    // 1. Cadastra técnico com nome exato informado pelo usuário
    els.treinCfgProfNome.value = 'SILVANO DEODATO CORREIA';
    els.treinCfgProfQualificacao.value = 'TEC. SEG. TRABALHO';
    els.treinCfgProfRegistro.value = 'MTE: 0074058/MG';
    els.treinCfgProfPapel.value = 'instrutor_sst';
    els.treinCfgProfAtivo.value = 'true';
    await ctx.salvarProfissionalTrein();

    const salvo1 = JSON.parse(storage.get('cop_treinamentos_profissionais_config'));
    const novoProf = salvo1.profissionais.find(p => p.nome === 'SILVANO DEODATO CORREIA');
    assert.ok(novoProf && novoProf.ativo === true);

    // 2. Define como padrão de Instrutor SST e salva padrões
    els.treinCfgPadrao_instrutor_sst.value = novoProf.id;
    await ctx.salvarPadroesTreinProfissionais();
    assert.equal(ctx.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_nome, 'SILVANO DEODATO CORREIA');
    assert.equal(ctx.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_registro, 'MTE: 0074058/MG');
    const kitsSalvo = JSON.parse(storage.get('cop_kits_assinatura1_padroes'));
    assert.equal(kitsSalvo.instrutor_sst.nome, 'SILVANO DEODATO CORREIA');
    assert.ok(upserts.some(u => u.rows.some(r => r.id === 'treinamentos_profissionais_config')));
    assert.ok(upserts.some(u => u.rows.some(r => r.id === 'cronograma_defaults')));

    // 3. Tentar cadastrar Maria Gessica como ativa força status Inativo (Histórico) e nunca entra como padrão
    els.treinCfgProfNome.value = 'MARIA GESSICA DA SILVA ROQUE';
    els.treinCfgProfQualificacao.value = 'TEC. SEG. TRABALHO';
    els.treinCfgProfRegistro.value = 'MTE: 15760/PE';
    els.treinCfgProfPapel.value = 'instrutor_sst';
    els.treinCfgProfAtivo.value = 'true';
    await ctx.salvarProfissionalTrein();
    const salvo2 = JSON.parse(storage.get('cop_treinamentos_profissionais_config'));
    const maria = salvo2.profissionais.find(p => /MARIA GESSICA/i.test(p.nome));
    assert.ok(maria, 'Cadastro histórico deve ser preservado');
    assert.equal(maria.ativo, false, 'Maria Gessica não pode ficar ativa para novos documentos');

    // 4. Inativar profissional ativo preserva cadastro no histórico e remove dos padrões de novos documentos
    await ctx.alternarStatusProfissionalTrein(novoProf.id);
    const salvo3 = JSON.parse(storage.get('cop_treinamentos_profissionais_config'));
    const inativado = salvo3.profissionais.find(p => p.id === novoProf.id);
    assert.ok(inativado && inativado.ativo === false);
    assert.equal(salvo3.padroes.instrutor_sst, '');
});

test('HTML usa novos recursos e handlers, núcleo mantém funções alinhadas', () => {
    const html=fs.readFileSync('dashboard/index.html','utf8');
    for (const recurso of ['dashboard.js?v=' + fs.readFileSync(require('node:path').join(__dirname, '../dashboard.js'), 'utf8').match(/var VERSAO_PAINEL = 'v([0-9.]+)'/)[1],'treinamentos_ddsma.js?v=303.19','treinamentos_profissionais.js?v=1','documentos_brigada.js?v=295.5','ergonomia_periculosidade_pgr.js?v=296.1']) assert.ok(html.includes(recurso));
    assert.ok(html.includes('id="treinSubtabBtn-config"') && html.includes('id="treinSubtab-config"'));
    const assinatura=html.slice(html.indexOf('id="kitsLabelAssinatura1"'),html.indexOf('id="kitsForm_instrutorRegistro"')+350);
    assert.doesNotMatch(assinatura,/Maria Gessica/i); assert.equal(html.split('oninput="kitsMarcarAssinatura1Editada()"').length-1,3);
    const core=fs.readFileSync('dashboard/dashboard.js','utf8');
    const extract=s=>s.slice(s.indexOf('function kitsEstadoAssinatura1()'),s.indexOf('function restaurarRespTecnicoSstPadraoKits()'));
    assert.equal(extract(core),extract(source));
});
