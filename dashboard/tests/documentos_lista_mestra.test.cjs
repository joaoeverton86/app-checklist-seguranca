const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('dashboard/modules/documentos_brigada.js', 'utf8');
const html = fs.readFileSync('dashboard/index.html', 'utf8');
const inicio = source.indexOf('var allDocumentosControle = [];');
const fim = source.indexOf('// ---- Helpers reutilizados pelos geradores');
assert.ok(inicio >= 0 && fim > inicio, 'bloco da lista mestra precisa existir no módulo');
const bloco = source.slice(inicio, fim);

function escapeHTML(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function criarElemento(id, extras = {}) {
    return {
        id,
        value: '',
        textContent: '',
        innerHTML: '',
        style: {},
        dataset: {},
        classList: {
            _set: new Set(),
            add(c) { this._set.add(c); },
            remove(c) { this._set.delete(c); },
            toggle(c, on) { if (on) this._set.add(c); else this._set.delete(c); },
            contains(c) { return this._set.has(c); }
        },
        focus() {},
        scrollIntoView() {},
        ...extras
    };
}

function fixture(docs) {
    const ids = [
        'documentosLista', 'documentosListaContagem', 'documentosFiltroAreaChips',
        'documentosFiltroFormulario', 'documentosOrdenacao', 'documentosFiltroBusca',
        'documentoFormCard', 'documentoFormOverlay', 'documentoFormStatus', 'documentoFormTitle',
        'docForm_nome', 'docForm_codigo', 'docForm_status', 'docForm_modulo',
        'docForm_elaboradoPor', 'docForm_aprovadoPor', 'docForm_observacoes',
        'docForm_revisaoAtualLabel', 'docForm_classificacao', 'docForm_area',
        'docForm_formulario', 'docForm_numero', 'revForm_revisao', 'revForm_data',
        'revForm_descricao', 'revForm_responsavel', 'documentoHistoricoRevisoes',
        'documentosSubtab-lista', 'documentosSubtab-emissoes',
        'documentosSubtabBtn-lista', 'documentosSubtabBtn-emissoes',
        'emissoesFiltroDocumento', 'documentosEmissoesLista'
    ];
    const els = Object.fromEntries(ids.map(id => [id, criarElemento(id)]));
    els.documentoFormCard.style.display = 'none';
    els.documentoFormOverlay.style.display = 'none';
    const calls = [];
    const ctx = vm.createContext({
        window: {},
        document: {
            getElementById: id => els[id] || null,
            addEventListener() {},
            body: criarElemento('body')
        },
        escapeHTML,
        formatSimpleDate: d => d || '',
        bloquearEdicaoSeNaoAutorizado: () => false,
        supabaseFetch: async () => [],
        supabaseUpsert: async (...args) => { calls.push(args); return true; },
        console
    });
    vm.runInContext(bloco, ctx);
    ctx.allDocumentosControle = docs.map(d => ({ ...d }));
    ctx.allDocumentosRevisoes = [];
    ctx.allDocumentosEmissoes = [];
    return { ctx, els, calls };
}

const amostra = [
    { id: 'DOC_APR', nome: 'APR modelo', codigo: 'APR.001', area: 'Seguranca', formulario: 'APR', numero: 1, status: 'vigente', revisao_atual: 'R00', modulo_relacionado: 'APR', gerador_vinculado: 'apr' },
    { id: 'DOC_FOR16', nome: 'Checklist SMS', codigo: 'FOR.016.SMS', area: 'Seguranca', formulario: 'FOR.SMS', numero: 16, status: 'vigente', revisao_atual: 'R01', modulo_relacionado: 'SMS' },
    { id: 'DOC_CIPA', nome: 'Ata CIPA', codigo: 'CIPA.001', area: 'Seguranca', formulario: 'CIPA', numero: 1, status: 'em_elaboracao', revisao_atual: 'R00' },
    { id: 'DOC_ASO', nome: 'ASO admissional', codigo: 'ASO.001', area: 'Saude', formulario: 'ASO', numero: 1, status: 'vigente', revisao_atual: 'R02' },
    { id: 'DOC_PSI', nome: 'Avaliação psicossocial', codigo: 'AVAL.PSI.001', area: 'Social', formulario: 'AVAL.PSI', numero: 1, status: 'vigente', revisao_atual: 'R00' }
];

test('HTML da lista mestra traz tabela, filtros e editor em modal', () => {
    const pagina = html.slice(html.indexOf('id="page-documentos"'), html.indexOf('id="page-acervodrive"'));
    for (const trecho of [
        'id="documentosFiltroBusca"',
        'id="documentosFiltroFormulario"',
        'id="documentosFiltroAreaChips"',
        'id="documentosOrdenacao"',
        'id="documentoFormOverlay"',
        'id="docForm_area"',
        'id="docForm_formulario"',
        'id="docForm_numero"',
        'id="docForm_codigo"',
        'id="documentoHistoricoRevisoes"',
        'id="documentosEmissoesLista"'
    ]) assert.ok(pagina.includes(trecho), trecho);
    assert.match(pagina, /placeholder="Nome, código, formulário ou número"/);
    assert.doesNotMatch(pagina, /id="documentosLista" class="db-list"/);
});

test('renderização da tabela mostra colunas de código, área, formulário, número e status', () => {
    const { ctx, els } = fixture(amostra);
    ctx.renderListaMestraDocumentos();
    const tabela = els.documentosLista.innerHTML;
    assert.match(tabela, /<table class="db-table db-doc-tabela">/);
    for (const coluna of ['Documento / Nome', 'Código', 'Área / Setor', 'Formulário', 'Número', 'Status', 'Revisão', 'Ações']) {
        assert.match(tabela, new RegExp(coluna.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.match(tabela, /APR modelo/);
    assert.match(tabela, /FOR\.016\.SMS/);
    assert.match(tabela, /Segurança/);
    assert.match(tabela, /Saúde/);
    assert.match(tabela, /FOR\.SMS/);
    assert.match(tabela, />16</);
    assert.match(tabela, /abrirFormDocumento/);
    assert.match(tabela, /abrirEmissoesDocumento/);
    assert.equal(els.documentosListaContagem.textContent, '5 documentos');
});

test('filtros por área, formulário, número e busca livre', () => {
    const { ctx, els } = fixture(amostra);
    ctx.renderFiltrosListaMestraDocumentos();
    assert.match(els.documentosFiltroAreaChips.innerHTML, /Todas/);
    assert.match(els.documentosFiltroAreaChips.innerHTML, /Segurança/);
    assert.match(els.documentosFiltroFormulario.innerHTML, /FOR\.SMS/);
    assert.match(els.documentosFiltroFormulario.innerHTML, /AVAL\.PSI/);

    ctx.filtrarAreaListaMestraDocumentos('Saude');
    assert.match(els.documentosLista.innerHTML, /ASO admissional/);
    assert.doesNotMatch(els.documentosLista.innerHTML, /APR modelo/);
    assert.equal(els.documentosListaContagem.textContent, '1 de 5 documentos');

    ctx.filtrarAreaListaMestraDocumentos('');
    els.documentosFiltroFormulario.value = 'CIPA';
    ctx.filtrarListaMestraDocumentos();
    assert.match(els.documentosLista.innerHTML, /Ata CIPA/);
    assert.doesNotMatch(els.documentosLista.innerHTML, /Checklist SMS/);

    els.documentosFiltroFormulario.value = '';
    els.documentosFiltroBusca.value = '16';
    ctx.filtrarListaMestraDocumentos();
    assert.match(els.documentosLista.innerHTML, /Checklist SMS/);
    assert.doesNotMatch(els.documentosLista.innerHTML, /APR modelo/);

    els.documentosFiltroBusca.value = 'FOR.SMS';
    ctx.filtrarListaMestraDocumentos();
    assert.match(els.documentosLista.innerHTML, /FOR\.016\.SMS/);
    assert.doesNotMatch(els.documentosLista.innerHTML, /CIPA\.001/);

    els.documentosFiltroBusca.value = 'psicossocial';
    ctx.filtrarListaMestraDocumentos();
    assert.match(els.documentosLista.innerHTML, /Avaliação psicossocial/);
    assert.doesNotMatch(els.documentosLista.innerHTML, /ASO admissional/);
});

test('ordenação por formulário/número, código e área permanece previsível', () => {
    const { ctx } = fixture(amostra);
    ctx.documentosOrdenacao = 'formulario_numero';
    assert.deepEqual(ctx.documentosListaFiltradaOrdenada().map(d => d.id), ['DOC_APR', 'DOC_ASO', 'DOC_PSI', 'DOC_CIPA', 'DOC_FOR16']);
    ctx.documentosOrdenacao = 'codigo';
    assert.deepEqual(ctx.documentosListaFiltradaOrdenada().map(d => d.codigo), ['APR.001', 'ASO.001', 'AVAL.PSI.001', 'CIPA.001', 'FOR.016.SMS']);
    ctx.documentosOrdenacao = 'numero';
    assert.equal(ctx.documentosListaFiltradaOrdenada()[0].numero, 1);
    assert.equal(ctx.documentosListaFiltradaOrdenada().at(-1).numero, 16);
});

test('editor abre no modal, preenche classificação e monta payload de documentos_controle', async () => {
    const { ctx, els, calls } = fixture(amostra);
    ctx.abrirFormDocumento('DOC_APR');
    assert.equal(els.documentoFormOverlay.style.display, 'flex');
    assert.equal(els.documentoFormCard.style.display, 'block');
    assert.equal(els.docForm_codigo.value, 'APR.001');
    assert.equal(els.docForm_area.value, 'Seguranca');
    assert.equal(els.docForm_formulario.value, 'APR');
    assert.equal(els.docForm_numero.value, '1');
    assert.equal(els.docForm_nome.value, 'APR modelo');

    els.docForm_codigo.value = 'FOR.APR.001';
    els.docForm_formulario.value = 'FOR.APR';
    els.docForm_area.value = 'Seguranca';
    els.docForm_numero.value = '1';
    els.docForm_nome.value = 'APR modelo';
    els.docForm_status.value = 'vigente';
    els.docForm_modulo.value = 'APR';
    els.docForm_elaboradoPor.value = 'SST';
    els.docForm_aprovadoPor.value = 'Gerência';
    els.docForm_observacoes.value = 'Padrão ajustado';
    await ctx.salvarDocumento();

    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'documentos_controle');
    const payload = calls[0][1][0];
    assert.equal(payload.id, 'DOC_APR');
    assert.equal(payload.codigo, 'FOR.APR.001');
    assert.equal(payload.formulario, 'FOR.APR');
    assert.equal(payload.area, 'Seguranca');
    assert.equal(payload.numero, 1);
    assert.equal(payload.nome, 'APR modelo');
    assert.equal(payload.gerador_vinculado, 'apr');
    assert.equal(payload.modulo_relacionado, 'APR');
    assert.equal(ctx.allDocumentosControle.find(d => d.id === 'DOC_APR').formulario, 'FOR.APR');
    assert.match(els.documentosLista.innerHTML, /FOR\.APR/);
    assert.equal(els.documentoFormOverlay.style.display, 'flex');
});

test('payload defensivo omite classificação quando o ambiente antigo não tem as colunas', () => {
    const legado = [{ id: 'DOC_OLD', nome: 'Legado', codigo: 'FOR.001', status: 'vigente', revisao_atual: 'R00' }];
    const { ctx } = fixture(legado);
    assert.equal(ctx.documentosControleTemClassificacao(), false);
    const payload = ctx.montarPayloadDocumentoControle(legado[0], {
        nome: 'Legado', codigo: 'FOR.001', status: 'vigente', area: 'Seguranca', formulario: 'FOR', numero: 1
    });
    assert.equal(payload.codigo, 'FOR.001');
    assert.equal('area' in payload, false);
    assert.equal('formulario' in payload, false);
    assert.equal('numero' in payload, false);
});

test('emissão e revisão da lista mestra continuam apontando para as tabelas originais', () => {
    assert.match(bloco, /supabaseUpsert\('documentos_revisoes'/);
    assert.match(bloco, /supabaseFetch\('documentos_emissoes'/);
    assert.match(source, /function codigoRevisaoDocumento\(id\)/);
    assert.match(source, /function registrarEmissaoDocumento\(documentoId, referencia\)/);
    assert.match(source, /supabaseUpsert\('documentos_emissoes'/);
});

test('filtro de área volta para Todas quando a área selecionada deixa de existir', async () => {
    const { ctx, els } = fixture(amostra);
    ctx.filtrarAreaListaMestraDocumentos('Social');
    assert.match(els.documentosLista.innerHTML, /Avaliação psicossocial/);
    ctx.abrirFormDocumento('DOC_PSI');
    els.docForm_nome.value = 'Avaliação psicossocial';
    els.docForm_codigo.value = 'AVAL.PSI.001';
    els.docForm_status.value = 'vigente';
    els.docForm_area.value = 'Seguranca';
    els.docForm_formulario.value = 'AVAL.PSI';
    els.docForm_numero.value = '1';
    await ctx.salvarDocumento();
    assert.equal(ctx.documentosFiltroArea, '');
    assert.match(els.documentosFiltroAreaChips.innerHTML, /Todas/);
    assert.doesNotMatch(els.documentosFiltroAreaChips.innerHTML, /Social/);
    assert.match(els.documentosLista.innerHTML, /APR modelo/);
    assert.match(els.documentosLista.innerHTML, /Avaliação psicossocial/);
});

test('sair de Documentos fecha o modal e libera a rolagem da página', () => {
    const { ctx, els } = fixture(amostra);
    const paginas = [];
    ctx.showDbPage = pageId => { paginas.push(pageId); };
    ctx.instalarFechamentoEditorDocumentosNaNavegacao();
    ctx.abrirFormDocumento('DOC_APR');
    assert.equal(els.documentoFormOverlay.style.display, 'flex');
    assert.equal(ctx.document.body.classList.contains('db-doc-modal-aberto'), true);
    ctx.showDbPage('checklists');
    assert.deepEqual(paginas, ['checklists']);
    assert.equal(els.documentoFormOverlay.style.display, 'none');
    assert.equal(els.documentoFormCard.style.display, 'none');
    assert.equal(ctx.document.body.classList.contains('db-doc-modal-aberto'), false);
});
