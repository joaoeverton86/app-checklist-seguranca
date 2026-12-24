const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '../..');
const appSrc = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');
const dashSrc = fs.readFileSync(path.join(raiz, 'dashboard/dashboard.js'), 'utf8');
const epiSrc = fs.readFileSync(path.join(raiz, 'dashboard/modules/epi_estoque.js'), 'utf8');
const treinSrc = fs.readFileSync(path.join(raiz, 'dashboard/modules/treinamentos_ddsma.js'), 'utf8');
const placarSrc = fs.readFileSync(path.join(raiz, 'dashboard/placar_lideres.js'), 'utf8');
const ergoSrc = fs.readFileSync(path.join(raiz, 'dashboard/modules/ergonomia_periculosidade_pgr.js'), 'utf8');

function extrairBloco(src, inicio, fim) {
    const i = src.indexOf(inicio);
    assert.ok(i >= 0, `Marcador inicial não encontrado: ${inicio}`);
    const j = src.indexOf(fim, i + inicio.length);
    assert.ok(j > i, `Marcador final não encontrado: ${fim}`);
    return src.slice(i, j);
}

test('app.js: nunca mais grava fotoBase64/fotoBlob em checklistData e sanitiza items no envio', () => {
    assert.doesNotMatch(appSrc, /checklistData\[itemId\]\.fotoBase64\s*=/);
    assert.doesNotMatch(appSrc, /checklistData\[itemId\]\.fotoBlob\s*=/);

    const bloco = extrairBloco(
        appSrc,
        'const CHECKLISTS_CAMPO_SELECT_LEVE =',
        '// FILA DE SINCRONIZAÇÃO OFFLINE'
    );
    const ctx = {
        window: {},
        navigator: { onLine: true },
        isSupabaseConfigured: () => true,
        recalcularStatsChecklist: () => ({ conformes: 1, naoConformes: 1, na: 0, total: 2 }),
        saveToIndexedDB: async () => {},
        supabaseFetch: async () => ({ success: true, data: [] })
    };
    vm.createContext(ctx);
    vm.runInContext(
        bloco + '\nthis.exported = { CHECKLISTS_CAMPO_SELECT_LEVE, CHECKLISTS_CAMPO_SELECT_DETALHE, EPI_ENTREGAS_CAMPO_SELECT_LEVE, sanitizarItemsChecklistParaNuvem, mesclarChecklistLeveComLocal, garantirDetalheChecklistCampo };',
        ctx
    );

    const {
        CHECKLISTS_CAMPO_SELECT_LEVE,
        EPI_ENTREGAS_CAMPO_SELECT_LEVE,
        sanitizarItemsChecklistParaNuvem
    } = ctx.exported;

    assert.equal(CHECKLISTS_CAMPO_SELECT_LEVE.includes('items'), false);
    assert.equal(CHECKLISTS_CAMPO_SELECT_LEVE.includes('signature'), false);
    assert.equal(EPI_ENTREGAS_CAMPO_SELECT_LEVE.includes('assinatura'), false);
    assert.equal(EPI_ENTREGAS_CAMPO_SELECT_LEVE.includes('estoque_baixado'), false);

    const limpo = sanitizarItemsChecklistParaNuvem({
        _form: 'padrao',
        item_1: {
            status: 'NC',
            observation: 'Cabo gasto',
            fotoLocalId: 'foto_123',
            fotoUrl: 'https://exemplo/nc-fotos/foto_123.jpg',
            fotoBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
            fotoBlob: { size: 42000 }
        }
    });

    assert.equal(limpo._form, 'padrao');
    assert.equal(limpo.item_1.fotoLocalId, 'foto_123');
    assert.equal(limpo.item_1.fotoUrl, 'https://exemplo/nc-fotos/foto_123.jpg');
    assert.equal('fotoBase64' in limpo.item_1, false);
    assert.equal('fotoBlob' in limpo.item_1, false);
});

test('app.js: pull leve preserva items/assinaturas locais (offline) e busca detalhe sob demanda com sanitização', async () => {
    const bloco = extrairBloco(
        appSrc,
        'const CHECKLISTS_CAMPO_SELECT_LEVE =',
        '// FILA DE SINCRONIZAÇÃO OFFLINE'
    );
    const chamadas = [];
    const salvos = [];
    const ctx = {
        window: {},
        navigator: { onLine: true },
        isSupabaseConfigured: () => true,
        recalcularStatsChecklist: (c) => ({
            conformes: Object.values(c.items || {}).filter(v => v && v.status === 'C').length,
            naoConformes: Object.values(c.items || {}).filter(v => v && v.status === 'NC').length,
            na: 0,
            total: Object.keys(c.items || {}).length
        }),
        saveToIndexedDB: async (store, item) => { salvos.push({ store, item }); },
        supabaseFetch: async (table, opts) => {
            chamadas.push({ table, query: opts.query });
            return {
                success: true,
                data: [{
                    id: 'chk-remoto',
                    items: {
                        i1: { status: 'C' },
                        i2: { status: 'NC', fotoUrl: 'https://x/f.jpg', fotoBase64: 'data:image/jpeg;base64,AAA' }
                    },
                    signature: 'data:image/png;base64,SIG1',
                    signature_responsavel: 'data:image/png;base64,SIG2'
                }]
            };
        }
    };
    vm.createContext(ctx);
    vm.runInContext(
        bloco + '\nthis.exported = { mesclarChecklistLeveComLocal, garantirDetalheChecklistCampo };',
        ctx
    );

    const { mesclarChecklistLeveComLocal, garantirDetalheChecklistCampo } = ctx.exported;

    // 1. Merge preserva detalhe e assinaturas locais quando pull leve chega sem eles
    const localCompleto = {
        id: 'chk-local',
        items: { freio: { status: 'C' } },
        signature: 'data:image/png;base64,LOCAL1',
        signatureResponsavel: 'data:image/png;base64,LOCAL2',
        _detalheCarregado: true
    };
    const remotoLeve = {
        id: 'chk-local',
        operador: 'João Atualizado',
        items: {},
        signature: null,
        signatureResponsavel: null,
        _detalheCarregado: false
    };
    const mesclado = mesclarChecklistLeveComLocal(remotoLeve, localCompleto);
    assert.equal(mesclado.operador, 'João Atualizado');
    assert.deepEqual(JSON.parse(JSON.stringify(mesclado.items)), { freio: { status: 'C' } });
    assert.equal(mesclado.signature, 'data:image/png;base64,LOCAL1');
    assert.equal(mesclado.signatureResponsavel, 'data:image/png;base64,LOCAL2');
    assert.equal(mesclado._detalheCarregado, true);

    // 2. Detalhe sob demanda baixa apenas 1 linha, remove fotoBase64 e marca _detalheCarregado
    const cabecalhoRemoto = { id: 'chk-remoto', items: {}, signature: null, signatureResponsavel: null, _detalheCarregado: false };
    const hidratado = await garantirDetalheChecklistCampo(cabecalhoRemoto);
    assert.equal(chamadas.length, 1);
    assert.match(chamadas[0].query, /id=eq\.chk-remoto/);
    assert.match(chamadas[0].query, /select=id,items,signature,signature_responsavel/);
    assert.equal(hidratado._detalheCarregado, true);
    assert.equal(hidratado.signature, 'data:image/png;base64,SIG1');
    assert.equal(hidratado.signatureResponsavel, 'data:image/png;base64,SIG2');
    assert.equal('fotoBase64' in hidratado.items.i2, false);
    assert.equal(hidratado.items.i2.fotoUrl, 'https://x/f.jpg');
    assert.equal(salvos.length, 1);

    // 3. Segunda chamada não refaz requisição (já está local)
    await garantirDetalheChecklistCampo(hidratado);
    assert.equal(chamadas.length, 1);
});

test('dashboard.js: checklists usa select leve + busca incremental no refresh + detalhe sob demanda com cache', async () => {
    const bloco = extrairBloco(
        dashSrc,
        'var CHECKLISTS_PAINEL_SELECT_LEVE =',
        'async function loadData()'
    );
    const chamadas = [];
    const cacheSetCalls = [];
    const ctx = {
        window: {},
        allChecklists: [],
        dashCacheSet: async (k, v) => { cacheSetCalls.push({ k, len: v.length }); },
        supabaseFetchCacheado: async (t, q) => {
            chamadas.push({ modo: 'cacheado', t, q });
            return [
                { id: 'c1', date: '2026-12-01', created_at: '2026-12-01T10:00:00Z', conformes: 5, nao_conformes: 1, na: 0, total: 6 }
            ];
        },
        supabaseFetch: async (t, q) => {
            chamadas.push({ modo: 'direto', t, q });
            if (q.includes('created_at=gt.')) {
                return [
                    { id: 'c2', date: '2026-12-23', created_at: '2026-12-23T12:00:00Z', conformes: 4, nao_conformes: 0, na: 0, total: 4 }
                ];
            }
            return [{
                id: 'c1',
                items: { i1: { status: 'NC', fotoUrl: 'https://x/a.jpg', fotoBase64: 'data:image/jpeg;base64,OLD' } },
                signature: 'data:image/png;base64,S1',
                signature_responsavel: 'data:image/png;base64,S2'
            }];
        }
    };
    vm.createContext(ctx);
    vm.runInContext(bloco, ctx);

    // 1. Primeira carga usa supabaseFetchCacheado com colunas leves (sem items/signature)
    ctx.allChecklists = await ctx.carregarChecklistsPainel(false);
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].modo, 'cacheado');
    assert.equal(chamadas[0].q.includes('items'), false);
    assert.equal(chamadas[0].q.includes('signature'), false);

    // 2. Atualização automática seguinte faz busca incremental por created_at=gt.
    ctx.allChecklists = await ctx.carregarChecklistsPainel(false);
    assert.equal(chamadas.length, 2);
    assert.equal(chamadas[1].modo, 'direto');
    assert.match(chamadas[1].q, /created_at=gt\.2026-12-01T10%3A00%3A00Z/);
    assert.equal(ctx.allChecklists.length, 2);
    assert.equal(cacheSetCalls.length, 1);

    // 3. Detalhe sob demanda baixa 1 checklist, remove fotoBase64 e cacheia em memória
    const det = await ctx.garantirDetalheChecklistPainel('c1');
    assert.equal(chamadas.length, 3);
    assert.match(chamadas[2].q, /id=eq\.c1/);
    assert.equal(det._detalheCarregado, true);
    assert.equal(det.signature, 'data:image/png;base64,S1');
    assert.equal('fotoBase64' in det.items.i1, false);
    assert.equal(det.items.i1.fotoUrl, 'https://x/a.jpg');

    await ctx.garantirDetalheChecklistPainel('c1');
    assert.equal(chamadas.length, 3);
});

test('dashboard.js: visibilitychange respeita REFRESH_INTERVAL_MS e PDF garante detalhe sob demanda', () => {
    assert.match(dashSrc, /decorrido >= REFRESH_INTERVAL_MS/);
    assert.match(dashSrc, /await garantirDetalheChecklistPainel\(c\)/);
    assert.doesNotMatch(placarSrc, /supabaseFetch\('checklists',\s*'\?select=\*'\)/);
    assert.doesNotMatch(ergoSrc, /supabaseFetch\('checklists',\s*'\?select=\*'\)/);
});

test('Segunda fonte: epi_entregas, treinamentos_realizados, treinamentos_status e dds_realizados sem select=* na carga geral', () => {
    assert.doesNotMatch(epiSrc, /supabaseFetchCacheado\('epi_entregas',\s*'\?select=\*'\)/);
    assert.match(epiSrc, /EPI_ENTREGAS_SELECT_LEVE/);
    assert.doesNotMatch(epiSrc, /EPI_ENTREGAS_SELECT_LEVE\s*=\s*'[^']*assinatura/);
    assert.doesNotMatch(epiSrc, /EPI_ENTREGAS_SELECT_LEVE\s*=\s*'[^']*estoque_baixado/);
    assert.match(epiSrc, /select=id,assinatura&matricula=eq\./);

    assert.doesNotMatch(treinSrc, /supabaseFetchCacheado\('treinamentos_realizados',\s*'\?select=\*'\)/);
    assert.doesNotMatch(treinSrc, /supabaseFetchCacheado\('treinamentos_status',\s*'\?select=\*'\)/);
    assert.doesNotMatch(treinSrc, /supabaseFetchCacheado\('dds_realizados',\s*'\?select=\*'\)/);
    assert.doesNotMatch(treinSrc, /supabaseFetch\('treinamentos_status',\s*'\?select=\*'\)/);
    assert.match(treinSrc, /TREINAMENTOS_REALIZADOS_SELECT_LEVE/);
    assert.doesNotMatch(treinSrc, /TREINAMENTOS_REALIZADOS_SELECT_LEVE\s*=\s*'[^']*instrutor_nome/);
});

test('Bugbot #1 e #5: checklist leve envia apenas PATCH de cabeçalho sem apagar items/assinaturas e reinspeção vai para fila', async () => {
    const bloco = extrairBloco(
        appSrc,
        'const CHECKLISTS_CAMPO_SELECT_LEVE =',
        '// FILA DE SINCRONIZAÇÃO OFFLINE'
    );
    const requisicoes = [];
    const ctx = {
        window: {},
        navigator: { onLine: true },
        isSupabaseConfigured: () => true,
        normalizarStatusChecklist: (s) => s || 'liberado',
        converterParaSupabase: (_store, item) => ({ id: item.id, items: item.items, signature: item.signature }),
        supabaseFetch: async (table, opts) => {
            requisicoes.push({ table, method: opts.method, query: opts.query, body: opts.body });
            return { success: true, data: [] };
        }
    };
    vm.createContext(ctx);
    vm.runInContext(
        bloco + '\nthis.exported = { enviarChecklistParaSupabaseSeguro };',
        ctx
    );

    const { enviarChecklistParaSupabaseSeguro } = ctx.exported;

    // Checklist leve: só PATCH com cabeçalho, sem items/signature/signature_responsavel
    const leve = {
        id: 'chk-leve-1',
        date: '2026-12-20',
        patrimonio: 'EQ-01',
        nome: 'Escavadeira Renomeada',
        operador: 'Carlos',
        statusChecklist: 'reinspecionado',
        items: {},
        signature: null,
        signatureResponsavel: null,
        _detalheCarregado: false
    };
    const rLeve = await enviarChecklistParaSupabaseSeguro(leve);
    assert.equal(rLeve.apenasCabecalho, true);
    assert.equal(requisicoes[0].method, 'PATCH');
    assert.match(requisicoes[0].query, /id=eq\.chk-leve-1/);
    assert.equal('items' in requisicoes[0].body, false);
    assert.equal('signature' in requisicoes[0].body, false);
    assert.equal('signature_responsavel' in requisicoes[0].body, false);
    assert.equal(requisicoes[0].body.status_checklist, 'reinspecionado');
    assert.equal(requisicoes[0].body.operador, 'Carlos');

    // Checklist completo: POST normal
    const completo = {
        id: 'chk-full-1',
        items: { a: { status: 'C' } },
        signature: 'data:image/png;base64,OK',
        _detalheCarregado: true
    };
    const rFull = await enviarChecklistParaSupabaseSeguro(completo);
    assert.equal(rFull.apenasCabecalho, false);
    assert.equal(requisicoes[1].method, 'POST');
});

test('Bugbot #4 e #6: recalcularStatsChecklist preserva stats quando items só tem nc_import_* ou detalhe não carregado e exibe aviso offline', () => {
    const blocoStats = extrairBloco(
        appSrc,
        'function recalcularStatsChecklist(checklist)',
        'async function viewChecklist(id)'
    );
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(blocoStats + '\nthis.exported = { recalcularStatsChecklist };', ctx);
    const { recalcularStatsChecklist } = ctx.exported;

    // Checklist leve com NCs importadas mescladas não pode zerar conformes e N/A
    const statsLeve = recalcularStatsChecklist({
        _detalheCarregado: false,
        stats: { conformes: 18, naoConformes: 2, na: 3, total: 23 },
        items: {
            nc_import_1: { status: 'NC', customText: 'Freio' },
            nc_import_2: { status: 'NC', customText: 'Cinto' }
        }
    });
    assert.equal(statsLeve.conformes, 18);
    assert.equal(statsLeve.naoConformes, 2);
    assert.equal(statsLeve.na, 3);
    assert.equal(statsLeve.total, 23);

    // Checklist completo continua recalculando pelos items reais
    const statsCompleto = recalcularStatsChecklist({
        _detalheCarregado: true,
        stats: { conformes: 0, naoConformes: 0, na: 0, total: 0 },
        items: { a: { status: 'C' }, b: { status: 'NC' }, c: { status: 'NA' } }
    });
    assert.equal(statsCompleto.conformes, 1);
    assert.equal(statsCompleto.naoConformes, 1);
    assert.equal(statsCompleto.na, 1);
    assert.equal(statsCompleto.total, 3);

    // Banner offline no detalhe e revalidação periódica no campo
    assert.match(appSrc, /Sem conexão: exibindo resumo e não conformidades já sincronizadas/);
    assert.match(appSrc, /last_full_light_checklists_sync/);
});

test('Bugbot #3: carregarChecklistsPainel revalida cabeçalhos leves ao expirar CACHE_TTL_MS capturando edições e exclusões', async () => {
    const bloco = extrairBloco(
        dashSrc,
        'var CHECKLISTS_PAINEL_SELECT_LEVE =',
        'async function loadData()'
    );
    const chamadas = [];
    let ciclo = 0;
    const ctx = {
        window: {},
        CACHE_TTL_MS: 60 * 60 * 1000,
        allChecklists: [],
        dashCacheSet: async () => {},
        supabaseFetchCacheado: async (t, q, forcar) => {
            ciclo++;
            chamadas.push({ modo: 'cacheado', forcar, q });
            if (ciclo === 1) {
                return [
                    { id: 'c1', status_checklist: 'liberado', created_at: '2026-12-01T10:00:00Z' },
                    { id: 'c2', status_checklist: 'interditado', created_at: '2026-12-02T10:00:00Z' }
                ];
            }
            // Após expirar TTL: c1 foi editado para reinspecionado e c2 foi excluído
            return [
                { id: 'c1', status_checklist: 'reinspecionado', drive_file_url: 'https://drive/ok', created_at: '2026-12-01T10:00:00Z' }
            ];
        },
        supabaseFetch: async (t, q) => {
            chamadas.push({ modo: 'direto', q });
            return [];
        }
    };
    vm.createContext(ctx);
    vm.runInContext(bloco, ctx);

    // 1. Boot: pull leve cacheado
    ctx.allChecklists = await ctx.carregarChecklistsPainel(false);
    assert.equal(ctx.allChecklists.length, 2);

    // Simula detalhe já carregado em c1
    ctx.allChecklists[0].items = { i1: { status: 'C' } };
    ctx.allChecklists[0]._detalheCarregado = true;

    // 2. Dentro dos 60 min: incremental leve
    ctx.allChecklists = await ctx.carregarChecklistsPainel(false);
    assert.equal(chamadas[1].modo, 'direto');
    assert.match(chamadas[1].q, /created_at=gt\./);

    // 3. Simula expiração dos 60 min -> força revalidação leve completa
    ctx._ultimoPullCompletoLeveChecklistsEm = Date.now() - (61 * 60 * 1000);
    ctx.allChecklists = await ctx.carregarChecklistsPainel(false);
    assert.equal(chamadas[2].modo, 'cacheado');
    assert.equal(chamadas[2].forcar, true);
    assert.equal(ctx.allChecklists.length, 1);
    assert.equal(ctx.allChecklists[0].status_checklist, 'reinspecionado');
    assert.equal(ctx.allChecklists[0].drive_file_url, 'https://drive/ok');
    assert.equal(ctx.allChecklists[0]._detalheCarregado, true);
});
