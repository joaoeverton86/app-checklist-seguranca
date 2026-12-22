const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const modulo = fs.readFileSync('dashboard/modules/epi_estoque.js', 'utf8');
const appCampo = fs.readFileSync('app.js', 'utf8');
const compras = fs.readFileSync('dashboard/modules/ambiental_compras_hht.js', 'utf8');
const html = fs.readFileSync('dashboard/index.html', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20261222_epi_estoque_nao_negativo_categoria_compra.sql', 'utf8');

function extrairFuncoes(codigo, nomes) {
    const ctx = { console };
    vm.createContext(ctx);
    const trechos = nomes.map(nome => {
        const inicio = codigo.indexOf('function ' + nome);
        assert.ok(inicio >= 0, 'função ausente: ' + nome);
        let i = codigo.indexOf('{', inicio);
        let nivel = 0;
        for (; i < codigo.length; i++) {
            if (codigo[i] === '{') nivel++;
            else if (codigo[i] === '}') {
                nivel--;
                if (nivel === 0) return codigo.slice(inicio, i + 1);
            }
        }
        throw new Error('não fechou função ' + nome);
    });
    vm.runInContext("var MARCA_ESTOQUE_BAIXADO = '[estoque_baixado]';\nvar MARCA_ESTOQUE_BAIXADO_CAMPO = '[estoque_baixado]';\n" + trechos.join('\n'), ctx);
    return ctx;
}

const helpers = extrairFuncoes(modulo, [
    'normalizarTextoClassificacaoCompra',
    'saldoBrutoEpi',
    'saldoDisponivelEpi',
    'normalizarSaldoEstoqueEpi',
    'validarEntregaContraEstoque',
    'idsEntregasComEstoqueBaixado',
    'observacoesSemMarcaEstoque',
    'observacoesComMarcaEstoque',
    'entregaDeveMovimentarEstoque',
    'calcularEstornoExclusaoEntrega',
    'classificarCategoriaCompraEpi',
    'classificarItemPedidoCompra',
    'separarItensPedidoPorCategoria',
    'validarPedidoSemMisturaEpiFardamento',
    'identificarTipoPedidoCompra',
    'descricaoItemSolicitacaoComprasEpi',
    'tamanhoItemSolicitacaoComprasEpi',
    'compararItensSolicitacaoComprasEpi',
    'ordenarItensSolicitacaoComprasEpi',
    'aplicarOrdemAlfabeticaSolicitacaoComprasEpi'
]);

const campo = extrairFuncoes(appCampo, [
    'saldoBrutoEpiCampo',
    'saldoDisponivelEpiCampo',
    'validarEntregaContraEstoqueCampo',
    'entregaCampoDeveMovimentarEstoque',
    'deltaPendenteEstoqueCampo',
    'limparClaimEstoqueCampo',
    'reabrirClaimEstoqueCampo',
    'resolverClaimEstoqueCampo',
    'claimPendenteDaOperacaoCampo'
]);

test('claim do servidor prevalece sobre o saldo remoto', () => {
    const aplicado = campo.resolverClaimEstoqueCampo({
        pendingDelta: 0,
        pendingDeltaEmEnvio: -2,
        saldoBaseDoEnvio: 10,
        saldoPretendidoDoEnvio: 8
    }, 12, true);
    assert.equal(aplicado.pendingDelta, 0);
    assert.equal(aplicado.pendingDeltaEmEnvio, 0);

    const naoAplicado = campo.resolverClaimEstoqueCampo({
        pendingDelta: 0,
        pendingDeltaEmEnvio: -2,
        claimIdDoEnvio: 'EPISTK_1',
        saldoBaseDoEnvio: 10,
        saldoPretendidoDoEnvio: 8
    }, 8, false);
    assert.equal(naoAplicado.pendingDelta, 0);
    assert.equal(naoAplicado.pendingDeltaEmEnvio, -2);
    assert.equal(naoAplicado.claimIdDoEnvio, 'EPISTK_1');
});

test('bloqueia entrega com saldo insuficiente, zero ou item sem linha de estoque', () => {
    helpers.allEpiEstoque = [
        { epi_catalogo_id: '10', quantidade_atual: 3 },
        { epi_catalogo_id: '11', quantidade_atual: 0 },
        { epi_catalogo_id: '12', quantidade_atual: -4 }
    ];
    const insuficiente = helpers.validarEntregaContraEstoque('10', 5);
    assert.equal(insuficiente.ok, false);
    assert.match(insuficiente.mensagem, /saldo disponível atual \(3\)/);

    const zero = helpers.validarEntregaContraEstoque('11', 1);
    assert.equal(zero.ok, false);
    assert.equal(zero.saldo, 0);

    const semLinha = helpers.validarEntregaContraEstoque('158-2', 1);
    assert.equal(semLinha.ok, false);
    assert.equal(semLinha.saldo, 0);

    const negativoVisual = helpers.validarEntregaContraEstoque('12', 1);
    assert.equal(negativoVisual.ok, false);
    assert.equal(helpers.saldoDisponivelEpi('12'), 0);

    const ok = helpers.validarEntregaContraEstoque('10', 3);
    assert.equal(ok.ok, true);
});

test('estorna quantidade ao excluir entrega operacional e preserva histórico importado', () => {
    const operacional = helpers.calcularEstornoExclusaoEntrega({ quantidade: 2, origem: 'APP', estoque_baixado: true }, 4);
    assert.equal(operacional.movimenta, true);
    assert.equal(operacional.novoSaldo, 6);
    assert.equal(operacional.quantidadeEstornada, 2);

    const antigaCampo = helpers.calcularEstornoExclusaoEntrega({ id: '1710000000000', quantidade: 2, origem: 'APP' }, 4);
    assert.equal(antigaCampo.movimenta, false);
    assert.equal(antigaCampo.novoSaldo, 4);

    const antigaPainel = helpers.calcularEstornoExclusaoEntrega({ id: 'EPI_1710000000000', quantidade: 2, origem: 'APP' }, 4);
    assert.equal(antigaPainel.movimenta, false);
    assert.equal(antigaPainel.novoSaldo, 4);

    const painelMarcado = helpers.calcularEstornoExclusaoEntrega({ id: 'EPI_1710000000001', quantidade: 2, origem: 'APP', estoque_baixado: true }, 4);
    assert.equal(painelMarcado.movimenta, true);
    assert.equal(painelMarcado.novoSaldo, 6);

    const marcada = helpers.calcularEstornoExclusaoEntrega({ id: '9', quantidade: 1, origem: 'APP', observacoes: 'troca [estoque_baixado]' }, 4);
    assert.equal(marcada.movimenta, true);

    const historico = helpers.calcularEstornoExclusaoEntrega({ quantidade: 1, origem: 'IMPORT_HISTORICO', estoque_baixado: true }, 4);
    assert.equal(historico.movimenta, false);
    assert.equal(historico.novoSaldo, 4);

    const negativo = helpers.calcularEstornoExclusaoEntrega({ quantidade: 2, origem: 'APP', estoque_baixado: true }, -3);
    assert.equal(negativo.novoSaldo, -1);
});

test('classifica fardamento de eletricista RF/NR-10 como EPI e uniforme comum como Fardamento', () => {
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'CAMISA - RF - (ANTI-CHAMAS) - SUPER FARDAS - TAMANHO: G - CA: 51996',
        marca: 'SUPER FARDAS'
    }), 'EPI');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'CALÇA - RF - (ANTI-CHAMAS) - MUNDI WORK - TAMANHO: M - CA: 52032',
        marca: 'MUNDI WORK'
    }), 'EPI');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'BOTA - ELETRICISTA - BRACOL - TAMANHO: 40 - CA: 39104',
        marca: 'BRACOL'
    }), 'EPI');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'CONJ. UNIFORME ANTI-CHAMAS NR10 RISCO 2'
    }), 'EPI');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'CAMISA (OPERACIONAL) - MALHA & CIA - TAMANHO: G',
        marca: 'MALHA & CIA'
    }), 'FARDAMENTO');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'CAMISA - (ADM FEM) - AM FARDAMENTO - TAMANHO: M',
        marca: 'AM FARDAMENTO'
    }), 'FARDAMENTO');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        descricao: 'CALÇA (OPERACIONAL) - AM FARDAMENTO - TAMANHO: G',
        marca: 'AM FARDAMENTO'
    }), 'FARDAMENTO');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        id: '54',
        descricao: 'CAPA DE CHUVA - PLASTCOR - TAMANHO: G - CA: 36254',
        marca: 'PLASTCOR',
        tipo_protecao: 'corpo'
    }), 'EPI');
    assert.equal(helpers.classificarCategoriaCompraEpi({
        categoria_compra: 'FARDAMENTO',
        descricao: 'CAMISA - RF - (ANTI-CHAMAS)'
    }), 'FARDAMENTO');
});

test('separa e bloqueia pedido misto de EPI e Fardamento', () => {
    const itens = [
        { descricao: 'LUVA NITRILICA - DANNY' },
        { descricao: 'CONJUNTO - FARDAMENTO OPERACIONAL - (CAMISA / CALÇA) - M' },
        { descricao: 'CONJ. UNIFORME ANTI-CHAMAS NR10 RISCO 2' }
    ];
    const separado = helpers.separarItensPedidoPorCategoria(itens);
    assert.equal(separado.epi.length, 2);
    assert.equal(separado.fardamento.length, 1);

    const misto = helpers.validarPedidoSemMisturaEpiFardamento(itens);
    assert.equal(misto.ok, false);
    assert.match(misto.mensagem, /pedidos separados/);

    const soEpi = helpers.validarPedidoSemMisturaEpiFardamento([
        { descricao: 'CAPACETE - MSA' },
        { descricao: 'CAMISA - RF - (ANTI-CHAMAS) - SUPER MALHAS' }
    ]);
    assert.equal(soEpi.ok, true);
    assert.equal(soEpi.tipo, 'EPI');

    const soFard = helpers.validarPedidoSemMisturaEpiFardamento([
        { descricao: 'CAMISA ADM - MASCULINA - G' },
        { descricao: 'CALÇA (OPERACIONAL) - MALHA & CIA' }
    ]);
    assert.equal(soFard.ok, true);
    assert.equal(soFard.tipo, 'FARDAMENTO');

    assert.equal(helpers.identificarTipoPedidoCompra({ itens: [{ descricao: 'PASTA SUSPENSA' }] }), 'GERAL');
    assert.equal(helpers.identificarTipoPedidoCompra({
        tipo_pedido: 'EPI',
        itens: [{ descricao: 'CAMISA ADM - MASCULINA - G' }]
    }), 'EPI');
});

test('app de campo valida saldo antes de registrar entrega', () => {
    const bloqueio = campo.validarEntregaContraEstoqueCampo(2, 0);
    assert.equal(bloqueio.ok, false);
    assert.match(bloqueio.mensagem, /saldo disponível atual é 0/);
    const ok = campo.validarEntregaContraEstoqueCampo(2, 5);
    assert.equal(ok.ok, true);
    assert.equal(campo.saldoDisponivelEpiCampo({ quantidadeAtual: -8 }), 0);
    assert.equal(campo.entregaCampoDeveMovimentarEstoque({ id: 'EPI_1', origem: 'APP' }), false);
    assert.equal(campo.entregaCampoDeveMovimentarEstoque({ id: 'EPI_1', origem: 'APP', estoque_baixado: true }), true);
});

test('recupera claim de estoque pelo saldo pretendido e preserva delta pendente', () => {
    const claimAntesDoEnvio = campo.resolverClaimEstoqueCampo({
        pendingDelta: 0,
        pendingDeltaEmEnvio: -2,
        saldoBaseDoEnvio: 10,
        saldoPretendidoDoEnvio: 8,
        ultimoSaldoEnviado: 10
    }, 10);
    assert.equal(claimAntesDoEnvio.pendingDelta, -2);
    assert.equal(claimAntesDoEnvio.pendingDeltaEmEnvio, 0);
    assert.equal(claimAntesDoEnvio.pendenteSync, true);

    const claimJaAplicado = campo.resolverClaimEstoqueCampo({
        pendingDelta: 0,
        pendingDeltaEmEnvio: -2,
        saldoBaseDoEnvio: 10,
        saldoPretendidoDoEnvio: 8,
        ultimoSaldoEnviado: 10
    }, 8);
    assert.equal(claimJaAplicado.pendingDelta, 0);
    assert.equal(claimJaAplicado.pendingDeltaEmEnvio, 0);

    const claimAmbiguo = campo.resolverClaimEstoqueCampo({
        pendingDelta: 0,
        pendingDeltaEmEnvio: -2,
        saldoBaseDoEnvio: 10,
        saldoPretendidoDoEnvio: 8
    }, 12);
    assert.equal(claimAmbiguo.pendingDelta, -2);
    assert.equal(claimAmbiguo.pendingDeltaEmEnvio, 0);
    assert.equal(claimAmbiguo.pendenteSync, true);

    assert.equal(campo.deltaPendenteEstoqueCampo({ pendingDelta: -3, pendingDeltaEmEnvio: -1 }), -4);
    assert.equal(campo.claimPendenteDaOperacaoCampo(
        { claimIdDoEnvio: 'EPISTK_OLD' },
        { claimIdDoEnvio: 'EPISTK_OLD', pendingDeltaEmEnvio: -1 },
        -1
    ), false);
    assert.equal(campo.claimPendenteDaOperacaoCampo(
        { claimIdDoEnvio: 'EPISTK_OLD' },
        { claimIdDoEnvio: 'EPISTK_NEW', pendingDeltaEmEnvio: -1 },
        -2
    ), false);
    assert.equal(campo.claimPendenteDaOperacaoCampo(
        { claimIdDoEnvio: 'EPISTK_OLD' },
        { claimIdDoEnvio: 'EPISTK_NEW', pendingDeltaEmEnvio: -2 },
        -2
    ), true);

    const compensado = campo.limparClaimEstoqueCampo({
        pendingDelta: 0,
        pendingDeltaEmEnvio: 2,
        deltaCompensacaoPendente: -2
    });
    assert.equal(compensado.pendingDelta, -2);
    assert.equal(compensado.deltaCompensacaoPendente, 0);
});

test('gravação, exclusão, migration e telas cobrem as travas pedidas', () => {
    assert.match(modulo, /validarEntregaContraEstoque/);
    assert.match(modulo, /calcularEstornoExclusaoEntrega/);
    assert.match(modulo, /O saldo de estoque não pode ficar negativo/);
    assert.match(modulo, /imprimirSugestaoComprasEpi/);
    assert.match(modulo, /gerarRequisicoesSeparadasDoEstoque/);
    assert.match(compras, /validarPedidoSemMisturaEpiFardamento/);
    assert.match(compras, /tipo_pedido/);
    assert.match(appCampo, /validarEntregaContraEstoqueCampo/);
    assert.match(appCampo, /aplicarDeltaEstoqueEpiCampo/);
    assert.match(modulo, /estoque_baixado/);
    assert.match(modulo, /resolution=ignore-duplicates/);
    assert.match(migration, /estoque_baixado/);
    assert.doesNotMatch(migration, /id LIKE 'EPI_%'/);
    assert.match(appCampo, /pendingDeltaEmEnvio/);
    assert.match(appCampo, /saldoPretendidoDoEnvio/);
    assert.match(appCampo, /claimIdDoEnvio/);
    assert.match(appCampo, /aplicar_delta_estoque_epi/);
    assert.match(appCampo, /PGRST202\|PGRST205/);
    assert.match(appCampo, /envioAbsolutoSemClaim: atual\?\.envioAbsolutoSemClaim === true/);
    assert.match(appCampo, /saldoReenvio/);
    assert.match(appCampo, /compensarDeltaEstoqueEpiCampo/);
    assert.match(appCampo, /claimPendenteDaOperacaoCampo/);
    assert.match(appCampo, /deltaCompensacaoPendente/);
    assert.match(appCampo, /Number\.isFinite\(saldoConfirmado\)/);
    assert.match(migration, /aplicar_delta_estoque_epi/);
    assert.match(migration, /epi_estoque_claims/);
    assert.match(modulo, /restauracao: true/);
    assert.match(html, /epiCatForm_categoriaCompra/);
    assert.match(html, /compraForm_tipoPedido/);
    assert.match(migration, /CHECK \(quantidade_atual >= 0\)/);
    assert.match(migration, /ON CONFLICT \(epi_catalogo_id\) DO NOTHING/);
    assert.match(migration, /categoria_compra/);
    assert.match(migration, /tipo_pedido/);
});

test('ordena a sugestão de compras em pt-BR, ignorando acento, caixa e com número natural', () => {
    const itens = [
        { catalogoId: '1', cat: { descricao: 'LUVA DE VAQUETA - CANO CURTO - VALCAN - TAMANHO: G - CA: 16475', tamanho: 'G', ca: '16475' } },
        { catalogoId: '2', cat: { descricao: 'BOTA - FUJIWARA - TAMANHO: 42 - CA: 42330', tamanho: '42', ca: '42330' } },
        { catalogoId: '3', cat: { descricao: 'ÓCULOS (ESCURO) - FÊNIX - TAMANHO: ÚNICO - CA: 9722', tamanho: 'ÚNICO', ca: '9722' } },
        { catalogoId: '4', cat: { descricao: 'LUVA DE VAQUETA - CABRITOS - TAMANHO:9 - CA:41166', tamanho: '9', ca: '41166' } },
        { catalogoId: '5', cat: { descricao: 'AVENTAL - VALCAN - TAMANHO: G - CA: 47851', tamanho: 'G', ca: '47851' } },
        { catalogoId: '6', cat: { descricao: 'CALÇA (OPERACIONAL) - AM FARDAMENTO - TAMANHO: G', tamanho: 'G' } },
        { catalogoId: '7', cat: { descricao: 'BOTA - ELETRICISTA - BRACOL - TAMANHO: 42 - CA: 39104', tamanho: '42', ca: '39104' } },
        { catalogoId: '8', cat: { descricao: 'bota - fujiwara - tamanho: 9 - ca: 42330', tamanho: '9', ca: '42330' } },
        { catalogoId: '9', descricao: 'oculos incolor - fenix - tamanho: unico' }
    ];

    const ordenados = helpers.ordenarItensSolicitacaoComprasEpi(itens);
    assert.deepEqual([...ordenados.map(i => i.catalogoId)], ['5', '7', '8', '2', '6', '4', '1', '3', '9']);

    const soTamanho = helpers.ordenarItensSolicitacaoComprasEpi([
        { catalogoId: '42', cat: { descricao: 'BOTA PVC', tamanho: '42', ca: '100' } },
        { catalogoId: '9', cat: { descricao: 'BOTA PVC', tamanho: '9', ca: '100' } },
        { catalogoId: '10', cat: { descricao: 'BOTA PVC', tamanho: '10', ca: '100' } }
    ]);
    assert.deepEqual([...soTamanho.map(i => i.catalogoId)], ['9', '10', '42']);

    const empate = helpers.ordenarItensSolicitacaoComprasEpi([
        { catalogoId: 'b', cat: { descricao: 'CAPACETE MSA', tamanho: 'U', ca: '200' } },
        { catalogoId: 'a', cat: { descricao: 'CAPACETE MSA', tamanho: 'U', ca: '100' } },
        { catalogoId: 'c', cat: { descricao: 'CAPACETE MSA', tamanho: 'U', ca: '100' } }
    ]);
    assert.deepEqual([...empate.map(i => i.catalogoId)], ['a', 'c', 'b']);
});

test('mantém a ordem alfabética ao separar EPI e Fardamento e nos fluxos da solicitação', () => {
    helpers.epiItensSolicitacaoCompras = [
        { catalogoId: 'f2', cat: { descricao: 'CALÇA (OPERACIONAL) - AM FARDAMENTO - TAMANHO: G' } },
        { catalogoId: 'e2', cat: { descricao: 'LUVA DE VAQUETA - CABRITOS - TAMANHO:9 - CA:41166' } },
        { catalogoId: 'f1', cat: { descricao: 'CAMISA (OPERACIONAL) - MALHA & CIA - TAMANHO: G' } },
        { catalogoId: 'e1', cat: { descricao: 'BOTA - ELETRICISTA - BRACOL - TAMANHO: 42 - CA: 39104' } },
        { catalogoId: 'e3', cat: { descricao: 'CAMISA - RF - (ANTI-CHAMAS) - SUPER FARDAS - TAMANHO: G - CA: 51996' } }
    ];
    helpers.aplicarOrdemAlfabeticaSolicitacaoComprasEpi();
    assert.deepEqual(
        [...helpers.epiItensSolicitacaoCompras.map(i => i.catalogoId)],
        ['e1', 'f2', 'e3', 'f1', 'e2']
    );

    const itensEpi = helpers.epiItensSolicitacaoCompras.filter(m => helpers.classificarCategoriaCompraEpi(m.cat) !== 'FARDAMENTO');
    const itensFardamento = helpers.epiItensSolicitacaoCompras.filter(m => helpers.classificarCategoriaCompraEpi(m.cat) === 'FARDAMENTO');
    assert.deepEqual([...itensEpi.map(i => i.catalogoId)], ['e1', 'e3', 'e2']);
    assert.deepEqual([...itensFardamento.map(i => i.catalogoId)], ['f2', 'f1']);

    const separado = helpers.separarItensPedidoPorCategoria(helpers.epiItensSolicitacaoCompras.map(i => i.cat));
    assert.deepEqual([...separado.epi.map(i => i.descricao)], [...itensEpi.map(i => i.cat.descricao)]);
    assert.deepEqual([...separado.fardamento.map(i => i.descricao)], [...itensFardamento.map(i => i.cat.descricao)]);

    assert.match(modulo, /function abrirEpiSugestaoComprasModal\(\) \{[\s\S]*aplicarOrdemAlfabeticaSolicitacaoComprasEpi\(\);/);
    assert.match(modulo, /function confirmarAdicionarItemCompras\(\) \{[\s\S]*epiItensSolicitacaoCompras\.push\(m\);[\s\S]*aplicarOrdemAlfabeticaSolicitacaoComprasEpi\(\);/);
    assert.match(modulo, /function renderEpiTabelaItensCompras\(\) \{[\s\S]*aplicarOrdemAlfabeticaSolicitacaoComprasEpi\(\);/);
    assert.match(modulo, /function imprimirSugestaoComprasEpi\(\) \{[\s\S]*aplicarOrdemAlfabeticaSolicitacaoComprasEpi\(\);/);
    assert.match(modulo, /async function gerarRequisicoesSeparadasDoEstoque\(\) \{[\s\S]*aplicarOrdemAlfabeticaSolicitacaoComprasEpi\(\);/);
    assert.doesNotMatch(modulo, /coberturaDias - b\.coberturaDias/);
    assert.doesNotMatch(modulo, /epiItensSolicitacaoCompras\.unshift\(m\)/);
});
