const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '..', '..');
const codigoAprCipa = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'apr_cipa.js'), 'utf8');

function extrairFuncao(codigo, assinatura) {
    const inicio = codigo.indexOf(assinatura);
    assert.notEqual(inicio, -1, `Função não encontrada: ${assinatura}`);
    let i = codigo.indexOf('{', inicio);
    let profundidade = 0;
    let emAspas = null;
    let escapado = false;
    for (; i < codigo.length; i++) {
        const ch = codigo[i];
        if (escapado) {
            escapado = false;
            continue;
        }
        if (emAspas) {
            if (ch === '\\') {
                escapado = true;
            } else if (ch === emAspas) {
                emAspas = null;
            }
            continue;
        }
        if (ch === "'" || ch === '"' || ch === '`') {
            emAspas = ch;
            continue;
        }
        if (ch === '{') profundidade++;
        else if (ch === '}') {
            profundidade--;
            if (profundidade === 0) return codigo.slice(inicio, i + 1);
        }
    }
    throw new Error(`Bloco não fechado para ${assinatura}`);
}

function criarContextoAta(overrides = {}) {
    let ultimoHtmlBlob = '';
    let linkClicado = null;
    let emissaoRegistrada = null;

    const NOMES_MESES = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    const elementos = {
        cipaReuniaoFormCard: { dataset: { id: 'reuniao-07' } },
        cipaReuniaoForm_tipo: { value: 'ordinaria' },
        cipaReuniaoForm_data: { value: '2026-08-12' },
        cipaReuniaoForm_horario: { value: '08:00' },
        cipaReuniaoForm_horaTermino: { value: '09:30' },
        cipaReuniaoForm_local: { value: 'Canteiro Central' },
        cipaReuniaoForm_cidadeUf: { value: 'Sertânia - PE' },
        cipaReuniaoForm_modalidade: { value: 'presencial' },
        cipaReuniaoForm_descricao: { value: '7ª Reunião ordinária' },
        cipaReuniaoForm_quaseAcidentes: { value: '0' },
        cipaReuniaoForm_acidentesTrajeto: { value: '0' },
        cipaReuniaoForm_detalhamentoAcidentes: { value: '' },
        cipaReuniaoForm_acoesAssedio: { value: '' },
        cipaReuniaoForm_relatoInspecoes: { value: '' }
    };

    const contexto = {
        NOMES_MESES,
        EMPRESA_INFO: {
            razaoSocial: 'CONSORCIO OPERADOR RAMAL DO AGRESTE',
            cnpj: '55.623.017/0001-97',
            cnaePrincipal: '71.12-0-00 - Serviços de engenharia',
            grauRisco: '1'
        },
        LOGO_COP_BASE64: 'data:image/png;base64,iVBORw0KGgo=',
        CIPA_PAPEL_LABELS: {
            presidente: 'Presidente',
            vice_presidente: 'Vice-Presidente',
            secretario: 'Secretário(a)'
        },
        CIPA_CARGO_LABELS: {
            titular_empregador: 'Titular - Empregador',
            titular_empregado: 'Titular - Empregados',
            suplente_empregador: 'Suplente - Empregador',
            suplente_empregado: 'Suplente - Empregados'
        },
        PLANO_ACAO_STATUS_LABELS: {
            concluido: '✅ Concluído',
            em_andamento: '🔄 Em Andamento',
            aberto: '🔴 Aberto'
        },
        allCipaReunioes: [{ id: 'reuniao-07', numero_ordinaria: 7, tipo: 'ordinaria', data_reuniao: '2026-08-12' }],
        allCipaMembros: [
            { matricula: 'M1', cargo: 'titular_empregador', papel: 'secretario', gestao: '2026/2027' },
            { matricula: 'M2', cargo: 'titular_empregador', papel: 'presidente', gestao: '2026/2027' },
            { matricula: 'M3', cargo: 'titular_empregado', papel: 'vice_presidente', gestao: '2026/2027' },
            { matricula: 'M4', cargo: 'suplente_empregado', papel: null, gestao: '2026/2027' },
            { matricula: 'M5', cargo: 'suplente_empregador', papel: null, gestao: '2026/2027' }
        ],
        allCipaPlanoAcao: [{
            reuniao_id: 'reuniao-07',
            descricao: 'Sinalização ausente/danificada no trecho da barragem de Ipojuca até o túnel Ipojuca 01',
            observacoes: 'Recuperar placas danificadas e instalar novas placas de sinalização no trecho especificado',
            responsavel: 'Setor de Manutenção / SST',
            prazo: '2026-08-31',
            status: 'concluido'
        }],
        cipaReuniaoPautaAtual: [
            { texto: 'Sinalização' },
            { texto: 'Acesso ao piso da 01 da EB com as bombas em funcionamento' },
            { texto: 'Acesso a linha de transmissão somente para pessoas autorizadas' },
            { texto: 'Divulgação do cronograma de treinamento - Agosto - 2026' }
        ],
        cipaReuniaoAssuntosAtual: [
            { texto: 'Recuperar e adicionar novas placas de sinalização, no trecho da barragem de Ipojuca até o túnel Ipojuca 01', resposta: '', responsavel: '' }
        ],
        cipaReuniaoParticipantesAtual: [
            { matricula: 'M1', nome: 'AMANDA FREIRE DOS SANTOS', presente: true },
            { matricula: 'M2', nome: 'JOÃO EVERTON DE SOUZA LIMEIRA', presente: true },
            { matricula: 'M3', nome: 'ALUÍSIO LAURINDO BEZERRA', presente: true },
            { matricula: 'M4', nome: 'DOUGLAS GUSTAVO PEDRO DA SILVA', presente: true },
            { matricula: 'M5', nome: 'NATAN LAURINDO DA SILVA', presente: true }
        ],
        escapeHTML: (s) => String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;'),
        parseLocalDate: (str) => {
            const [y, m, d] = String(str).split('-').map(Number);
            return new Date(y, (m || 1) - 1, d || 1);
        },
        formatSimpleDate: (str) => {
            if (!str) return '';
            const [y, m, d] = String(str).split('-');
            return `${d}/${m}/${y}`;
        },
        normalizarItensCipa: (arr) => Array.isArray(arr) ? arr : [],
        periodoDesdeUltimaReuniaoCipa: () => ({
            inicio: new Date(2026, 6, 8),
            fim: new Date(2026, 7, 12)
        }),
        calcularAcidentesPeriodo: () => ({ cpt: 0, spt: 0 }),
        garantirDocumentosControleCarregados: async () => {},
        codigoRevisaoDocumento: () => 'FOR.016.SMS R00',
        registrarEmissaoDocumento: (tipo, ref) => { emissaoRegistrada = { tipo, ref }; },
        Blob: function FakeBlob(partes, opts) {
            ultimoHtmlBlob = partes.join('');
            this.partes = partes;
            this.type = opts && opts.type;
        },
        URL: {
            createObjectURL: () => 'blob:ata-cipa-teste',
            revokeObjectURL: () => {}
        },
        setTimeout: () => 0,
        document: {
            getElementById: (id) => elementos[id] || { value: '' },
            createElement: () => ({
                click() { linkClicado = this; }
            }),
            body: {
                appendChild: () => {},
                removeChild: () => {}
            }
        },
        ...overrides
    };

    const trechos = [
        extrairFuncao(codigoAprCipa, 'function formatarDataExtensoCipa(dateStr)'),
        extrairFuncao(codigoAprCipa, 'function montarHtmlAtaCipa(dados)'),
        extrairFuncao(codigoAprCipa, 'async function gerarAtaCipa()')
    ].join('\n\n');

    vm.runInNewContext(trechos, contexto);

    return {
        contexto,
        getUltimoHtml: () => ultimoHtmlBlob,
        getLinkClicado: () => linkClicado,
        getEmissao: () => emissaoRegistrada
    };
}

async function executar() {
    // 1. Geração completa da Ata nº 07/2026 — estrutura A4 Retrato e prevenção de cortes
    {
        const { contexto, getUltimoHtml, getLinkClicado, getEmissao } = criarContextoAta();
        await contexto.gerarAtaCipa();
        const html = getUltimoHtml();

        assert.ok(html.includes('@page { size: A4 portrait;'), 'Deve fixar orientação A4 portrait no @page');
        assert.ok(html.includes('print-color-adjust: exact;'), 'Deve preservar cores de fundo na impressão');
        assert.ok(html.includes('<table class="ata-layout">'), 'Deve usar tabela estrutural com cabeçalho repetível');
        assert.ok(html.includes('table.ata-layout > thead { display: table-header-group; }'), 'Cabeçalho oficial deve repetir em todas as páginas');
        assert.ok(html.includes('break-inside: avoid;'), 'Deve proteger blocos indivisíveis contra quebra no meio');
        assert.ok(html.includes('page-break-inside: avoid;'), 'Deve incluir fallback page-break-inside para compatibilidade');
        assert.ok(!html.includes('.folha { max-width: 1000px; margin: 0 auto; border: 2px solid #000; }'), 'Não deve envolver todo o documento em borda externa única rasgada entre páginas');

        // Seção 4.1 sem <br>\n duplicado
        assert.ok(html.includes('<ul class="lista-acidentes">'), 'Seção 4.1 deve usar lista limpa para indicadores de acidentes');
        assert.ok(!html.includes('foram registrados:<br>'), 'Seção 4.1 não deve misturar <br> com pre-line');

        // Seção 7 (Encerramento + Assinaturas) protegida junta para 5 assinantes
        assert.match(html, /<section class="secao-box nao-quebrar">\s*<div class="secao-titulo">7\. ENCERRAMENTO E ASSINATURAS<\/div>/, 'Seção 7 deve manter fecho e assinaturas unidos para até 12 assinantes');
        assert.ok(html.includes('FOR.016.SMS R00'), 'Deve exibir código de controle do documento');
        assert.ok(html.includes('ATA DE REUNIÃO ORDINÁRIA Nº 07/2026'), 'Deve exibir título da reunião');
        assert.ok(html.includes('Sertânia - PE, 12 DE AGOSTO DE 2026.'), 'Deve exibir data por extenso no fecho');

        // Sem window.open; usa Blob + <a> target=_blank
        assert.equal(getLinkClicado().target, '_blank');
        assert.equal(getLinkClicado().rel, 'noopener');
        assert.equal(getEmissao().tipo, 'ata_cipa');
    }

    // 2. Com mais de 12 assinantes, Seção 7 libera quebra entre fileiras de assinatura sem cortar cada bloco individual
    {
        const muitos = Array.from({ length: 14 }, (_, i) => ({
            matricula: `E${i + 1}`,
            nome: `PARTICIPANTE ${i + 1}`,
            presente: true
        }));
        const { contexto, getUltimoHtml } = criarContextoAta({
            cipaReuniaoParticipantesAtual: muitos
        });
        await contexto.gerarAtaCipa();
        const html = getUltimoHtml();

        assert.match(html, /<section class="secao-box">\s*<div class="secao-titulo">7\. ENCERRAMENTO E ASSINATURAS<\/div>/, 'Com > 12 assinantes, seção 7 deve permitir quebra limpa entre linhas de assinatura');
        assert.match(html, /\.assinatura-item\s*\{[^}]*break-inside:\s*avoid;[^}]*page-break-inside:\s*avoid;[^}]*\}/, 'Cada bloco .assinatura-item deve declarar break-inside: avoid e page-break-inside: avoid');
    }

    // 3. Detalhamento de acidentes (4.1) preserva quebras de linha digitadas no textarea
    {
        const { contexto, getUltimoHtml } = criarContextoAta();
        contexto.document.getElementById('cipaReuniaoForm_detalhamentoAcidentes').value = 'Linha 1 da análise\nLinha 2 da análise';
        await contexto.gerarAtaCipa();
        const html = getUltimoHtml();

        assert.match(html, /\.texto-multilinha\s*\{[^}]*white-space:\s*pre-line;[^}]*\}/, 'Classe .texto-multilinha deve preservar quebras de linha com white-space: pre-line');
        assert.ok(html.includes('<span class="texto-multilinha">Linha 1 da análise\nLinha 2 da análise</span>'), 'Detalhamento da seção 4.1 deve manter quebras de linha dentro de .texto-multilinha');
    }

    // 4. Escape HTML preserva segurança contra injeção em campos livres
    {
        const { contexto, getUltimoHtml } = criarContextoAta({
            cipaReuniaoPautaAtual: [{ texto: '<script>alert(1)</script> & Pauta' }]
        });
        await contexto.gerarAtaCipa();
        const html = getUltimoHtml();

        assert.ok(!html.includes('<script>alert(1)</script>'), 'Não deve renderizar script cru na ata');
        assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Pauta'), 'Deve escapar HTML corretamente');
    }

    console.log('OK: layout, paginação A4 Retrato, cabeçalho repetível e assinaturas da Ata da CIPA validados.');
}

executar().catch((err) => {
    console.error(err);
    process.exit(1);
});
