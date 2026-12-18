const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

console.log('🧪 Iniciando Teste da APR: Impressão Condicional, Biblioteca Ampliada e Auditoria SST...');

const painel = path.resolve(__dirname, '..');
const codigo = fs.readFileSync(path.join(painel, 'modules', 'apr_cipa.js'), 'utf8');
const html = fs.readFileSync(path.join(painel, 'index.html'), 'utf8');

// 1. Verificações estáticas em HTML e módulo
assert.match(html, /modules\/apr_cipa\.js\?v=300\.2/, 'Cache-buster de apr_cipa.js deve estar em v=300.2');
assert.ok(html.includes('dashboard.js?v=' + fs.readFileSync(require('node:path').join(__dirname, '../dashboard.js'), 'utf8').match(/var VERSAO_PAINEL = 'v([0-9.]+)'/)[1]), 'Cache-buster do núcleo deve acompanhar o marcador do painel');
assert.match(html, /id="btnAuditarAprSst"/, 'Botão Auditar APR (SST) deve existir em dashboard/index.html');
assert.match(html, /id="aprFormAuditoriaResultado"/, 'Container de diagnóstico da auditoria deve existir em dashboard/index.html');

// Ambiente isolado em memória (sem rede, sem disco, sem subprocessos)
const elementos = new Map();
const checkboxes = {
    '.aprAtivCriticaCheckbox:checked': [],
    '.aprEpiBasicoCheckbox:checked': [],
    '.aprEpiEspecificoCheckbox:checked': []
};
function campo(id) {
    if (!elementos.has(id)) {
        elementos.set(id, { id, value: '', checked: false, innerHTML: '', textContent: '', style: {}, scrollIntoView() {} });
    }
    return elementos.get(id);
}

const impressoes = [];
const sandbox = {
    console,
    confirm: () => true,
    alert() {},
    setTimeout: () => 0,
    clearTimeout() {},
    Blob: class BlobMock {
        constructor(partes) {
            this.html = partes.join('');
            impressoes.push({ docHtml: this.html });
        }
    },
    URL: {
        createObjectURL: () => 'blob:mock-apr',
        revokeObjectURL() {}
    },
    registrarEmissaoDocumento() {},
    LOGO_COP_BASE64: 'data:image/png;base64,TESTE',
    codigoRevisaoDocumento: () => 'FOR.M.ST-01',
    formatSimpleDate: d => d || '',
    equipeDaFrente: () => [],
    avulsosDoRegistroApr: () => [],
    linhasAssinaturaExecutantesApr: () => '<tr><td colspan="5">Assinaturas</td></tr>',
    escapeHTML: valor => String(valor == null ? '' : valor)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;'),
    document: {
        getElementById: id => campo(id),
        querySelectorAll: sel => checkboxes[sel] || [],
        createElement: () => ({ click() {}, style: {} }),
        body: { appendChild() {}, removeChild() {} }
    }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(codigo, sandbox, { filename: 'apr_cipa.js' });

// 2. Impressão condicional de risco_novo_identificado (vazio, espaços, texto e multilinha)
sandbox.allAprRegistros = [
    { id: 'A1', titulo: 'Sem risco novo', riscos: [{ passo_tarefa: 'Etapa 1', evento_risco: 'Corte', medidas_prevencao: 'Luva', p_puro: 2, s_puro: 2, p_residual: 2, s_residual: 2, responsavel: 'Enc' }], risco_novo_identificado: null },
    { id: 'A2', titulo: 'Só espaços', riscos: [{ passo_tarefa: 'Etapa 1', evento_risco: 'Corte', medidas_prevencao: 'Luva', p_puro: 2, s_puro: 2, p_residual: 2, s_residual: 2, responsavel: 'Enc' }], risco_novo_identificado: '   \n\t  \r\n  ' },
    { id: 'A3', titulo: 'Com risco novo', riscos: [{ passo_tarefa: 'Etapa 1', evento_risco: 'Corte', medidas_prevencao: 'Luva', p_puro: 2, s_puro: 2, p_residual: 2, s_residual: 2, responsavel: 'Enc' }], risco_novo_identificado: 'Fio exposto na lateral' },
    { id: 'A4', titulo: 'Multilinha', riscos: [{ passo_tarefa: 'Etapa 1', evento_risco: 'Corte', medidas_prevencao: 'Luva', p_puro: 2, s_puro: 2, p_residual: 2, s_residual: 2, responsavel: 'Enc' }], risco_novo_identificado: 'L1\nL2\nL3\nL4\nL5\nL6\nL7' }
];

['A1', 'A2', 'A3', 'A4'].forEach(id => sandbox.imprimirApr(id));
assert.equal(impressoes.length, 4, 'Deve chamar abrirDocumentoHtmlParaImpressao nas 4 impressões');

// A1 (null) e A2 (espaços/quebras): nem título nem faixa devem ser renderizados; demais folhas preservadas
for (const idx of [0, 1]) {
    const doc = impressoes[idx].docHtml;
    assert.doesNotMatch(doc, /NOVO RISCO IDENTIFICADO PELO RESPONSÁVEL DA FRENTE — AGUARDANDO REVISÃO/, 'Não deve imprimir título de novo risco quando vazio/espaços');
    assert.doesNotMatch(doc, /class="faixa-risco-novo"/, 'Não deve imprimir área .faixa-risco-novo quando vazio/espaços');
    assert.match(doc, /EQUIPAMENTOS DE PROTEÇÃO E CONTROLES ESPECIAIS/, 'Demais folhas devem permanecer intactas');
}

// A3 (texto simples): título e faixa juntos com altura mínima 6*32=192px
assert.match(impressoes[2].docHtml, /NOVO RISCO IDENTIFICADO PELO RESPONSÁVEL DA FRENTE — AGUARDANDO REVISÃO/);
assert.match(impressoes[2].docHtml, /class="faixa-risco-novo" style="min-height:192px;">Fio exposto na lateral<\/div>/);

// A4 (multilinha 7 linhas): título e faixa com altura expandida 7*32=224px e quebras preservadas
assert.match(impressoes[3].docHtml, /NOVO RISCO IDENTIFICADO PELO RESPONSÁVEL DA FRENTE — AGUARDANDO REVISÃO/);
assert.match(impressoes[3].docHtml, /class="faixa-risco-novo" style="min-height:224px;">L1\nL2\nL3\nL4\nL5\nL6\nL7<\/div>/);

// 3. Biblioteca ampliada: 8 temas obrigatórios, CONAMA 307 A/B/C/D, sem exigências fabricadas e P/S sempre vazios
const chavesEsperadas = [
    'gerador_gasolina',
    'ferramentas_rotativas',
    'ferramentas_manuais',
    'escavacao_fundacao',
    'alvenaria_reboco_cobertura',
    'animais_peconhentos',
    'intemperies_chuva_raios',
    'limpeza_residuos_desmobilizacao'
];
const chavesBib = sandbox.BIBLIOTECA_RISCOS_OBRA.map(c => c.chave);
chavesEsperadas.forEach(ch => {
    assert.ok(chavesBib.includes(ch), `Biblioteca deve conter o tema ${ch}`);
});

const textoBibCompleto = JSON.stringify(sandbox.BIBLIOTECA_RISCOS_OBRA);
assert.doesNotMatch(textoBibCompleto, /extintor.*6\s*kg|6\s*kg.*extintor/i, 'Não transformar extintor 6kg em exigência universal');
assert.doesNotMatch(textoBibCompleto, /regra\s*30\/30|30\/30/i, 'Não transformar regra 30/30 em exigência universal');
assert.doesNotMatch(textoBibCompleto, /CONAMA\s*307[^"]*Classe\s*I\b/i, 'CONAMA 307 usa Classes A/B/C/D, não Classe I');
assert.match(textoBibCompleto, /CONAMA 307[\s\S]*Classe A[\s\S]*Classe B[\s\S]*Classe C[\s\S]*Classe D/, 'CONAMA 307 deve listar Classes A, B, C e D');

// Ferramentas rotativas distingue equipamentos (incluindo serra circular de bancada)
const catRotativas = sandbox.BIBLIOTECA_RISCOS_OBRA.find(c => c.chave === 'ferramentas_rotativas');
assert.ok(catRotativas.riscos.length >= 4, 'Ferramentas rotativas deve distinguir esmerilhadeira/lixadeira, serra mármore, furadeira/martelete e serra circular de bancada');
assert.match(JSON.stringify(catRotativas), /esmerilhadeira/i);
assert.match(JSON.stringify(catRotativas), /serra m[aá]rmore/i);
assert.match(JSON.stringify(catRotativas), /furadeira|martelete/i);
assert.match(JSON.stringify(catRotativas), /serra circular de bancada/i);
assert.match(JSON.stringify(catRotativas), /empurrador/i);
assert.match(JSON.stringify(catRotativas), /manual do fabricante/i);

// P/S puro e residual vazios na definição e após inserção + sem duplicação na reinserção
sandbox.BIBLIOTECA_RISCOS_OBRA.forEach(cat => {
    cat.riscos.forEach(r => {
        assert.equal(r.p_puro, '', `p_puro vazio na biblioteca (${cat.chave})`);
        assert.equal(r.s_puro, '', `s_puro vazio na biblioteca (${cat.chave})`);
        assert.equal(r.p_residual, '', `p_residual vazio na biblioteca (${cat.chave})`);
        assert.equal(r.s_residual, '', `s_residual vazio na biblioteca (${cat.chave})`);
    });
});

sandbox.aprRiscosForm = [{ passo_tarefa: '', perigo_fonte: '', evento_risco: '', danos_provaveis: '', p_puro: '', s_puro: '', medidas_prevencao: '', p_residual: '', s_residual: '', responsavel: '' }];
const idxGerador = sandbox.BIBLIOTECA_RISCOS_OBRA.findIndex(c => c.chave === 'gerador_gasolina');
const resIns1 = sandbox.inserirPacoteRiscosDaBiblioteca(idxGerador);
assert.equal(resIns1.inseridos, 2);
assert.equal(resIns1.ignoradosDuplicados, 0);
assert.equal(sandbox.aprRiscosForm.length, 2);
sandbox.aprRiscosForm.forEach(r => {
    assert.equal(r.p_puro, '');
    assert.equal(r.s_puro, '');
    assert.equal(r.p_residual, '');
    assert.equal(r.s_residual, '');
});

// Reinserção do mesmo pacote não duplica
const resIns2 = sandbox.inserirPacoteRiscosDaBiblioteca(idxGerador);
assert.equal(resIns2.inseridos, 0);
assert.equal(resIns2.ignoradosDuplicados, 2);
assert.equal(sandbox.aprRiscosForm.length, 2);

// 4. Auditoria contextual (SST): P/S preservado, puro === residual permitido, falsos positivos bloqueados e inserção voluntária
const etapaIgualdade = {
    passo_tarefa: 'Corte de bloco',
    perigo_fonte: 'Poeira',
    evento_risco: 'Irritação',
    danos_provaveis: 'Irritação leve nos olhos',
    p_puro: '2',
    s_puro: '2',
    medidas_prevencao: 'Óculos de proteção e corte a úmido',
    p_residual: '2',
    s_residual: '2',
    responsavel: 'Encarregado'
};

// Falsos positivos: "água potável / hidratação", "sem trabalho em altura", "altura do peito"
const diagFalsoPositivo = sandbox.auditarAprContextual({
    titulo: 'Organização de depósito interno',
    descricao_atividade: 'Conferência na altura do peito, sem trabalho em altura, com água potável para hidratação.',
    local_especifico: 'Sala administrativa',
    setor_unidade: 'ADM',
    pt_numero: '',
    atividades_criticas: [],
    epis_basicos: ['Óculos de Proteção'],
    epi_luva_tipo: '',
    epis_especificos: [],
    epi_extintor_tipo: '',
    riscos: [etapaIgualdade]
});
assert.equal(diagFalsoPositivo.alertas.length, 0, 'Igualdade puro=residual e termos benignos (água potável / sem trabalho em altura / altura do peito) não devem gerar alertas falsos');
assert.equal(etapaIgualdade.p_puro, '2');
assert.equal(etapaIgualdade.p_residual, '2');

// Cenário positivo rico: dano fatal com S=2, cimento sem luva impermeável/óculos, margem de canal sem colete, gerador/fagulhas sem extintor, andaime sem NR-35/cinto/PT
const etapaDanoIncompativel = {
    passo_tarefa: 'Reboco em andaime de 3m próximo à margem do canal com água usando gerador a gasolina',
    perigo_fonte: 'Cimento, queda de altura, afogamento e vapores de gasolina',
    evento_risco: 'Queda de altura e contato com argamassa',
    danos_provaveis: 'Óbito por queda ou afogamento',
    p_puro: '3',
    s_puro: '2',
    medidas_prevencao: 'Sinalização básica',
    p_residual: '3',
    s_residual: '2',
    responsavel: ''
};
const diagPositivo = sandbox.auditarAprContextual({
    titulo: 'Reboco externo em canal do Ramal do Agreste',
    descricao_atividade: 'Aplicação de argamassa de cimento em andaime próximo à margem do canal com água usando gerador a gasolina',
    local_especifico: 'Campo / área aberta',
    setor_unidade: 'MANUTENÇÃO CIVIL',
    pt_numero: '',
    atividades_criticas: [],
    epis_basicos: [],
    epi_luva_tipo: '',
    epis_especificos: [],
    epi_extintor_tipo: '',
    riscos: [etapaDanoIncompativel]
});
const categoriasAlertadas = diagPositivo.alertas.map(a => a.categoria);
assert.ok(categoriasAlertadas.some(c => /Completude/.test(c)), 'Deve alertar responsável vazio na etapa');
assert.ok(categoriasAlertadas.some(c => /Danos × Severidade \(S\)/.test(c)), 'Deve alertar dano fatal com S_puro < 4');
assert.ok(categoriasAlertadas.some(c => /Cimento\/Argamassa/.test(c)), 'Deve alertar cimento/argamassa sem luva impermeável/óculos');
assert.ok(categoriasAlertadas.some(c => /Afogamento/.test(c)), 'Deve alertar margem de canal com água sem colete salva-vidas');
assert.ok(categoriasAlertadas.some(c => /Combate a Incêndio/.test(c)), 'Deve alertar gerador/gasolina sem extintor');
assert.ok(categoriasAlertadas.some(c => /Altura \(NR-35\)/.test(c)), 'Deve alertar andaime sem NR-35 marcada');
assert.ok(categoriasAlertadas.some(c => /Proteção contra Quedas/.test(c)), 'Deve alertar ausência de cinto/linha de vida');
assert.ok(categoriasAlertadas.some(c => /Permissão de Trabalho/.test(c)), 'Deve orientar sobre PT em altura distinguindo NR-35 não rotineira de regra interna');
diagPositivo.alertas.forEach(a => {
    assert.ok(String(a.motivo || '').trim().length > 0, 'Todo alerta deve informar motivo');
    assert.ok(String(a.trecho || '').trim().length > 0, 'Todo alerta deve informar trecho avaliado');
});

// Garantir que auditoria NUNCA alterou P/S da etapa
assert.equal(etapaDanoIncompativel.p_puro, '3');
assert.equal(etapaDanoIncompativel.s_puro, '2');
assert.equal(etapaDanoIncompativel.p_residual, '3');
assert.equal(etapaDanoIncompativel.s_residual, '2');

// Inserção voluntária de transversal pela auditoria + reavaliação automática
campo('aprForm_titulo').value = 'Manutenção em campo no Ramal do Agreste';
campo('aprForm_descricaoAtividade').value = 'Limpeza de área aberta em terreno com vegetação';
campo('aprForm_local').value = 'Área externa';
campo('aprForm_setor').value = 'MANUTENÇÃO CIVIL';
sandbox.aprRiscosForm = [etapaIgualdade];
const antesAudit = sandbox.acionarAuditoriaAprSst();
assert.ok(antesAudit.recomendacoesTransversais.some(r => r.chave === 'animais_peconhentos'), 'Deve sugerir animais peçonhentos em área de campo/vegetação');
assert.match(campo('aprFormAuditoriaResultado').innerHTML, /inserirRiscoTransversalDaAuditoria\('animais_peconhentos'\)/);

const insTransv = sandbox.inserirRiscoTransversalDaAuditoria('animais_peconhentos');
assert.equal(insTransv.inseridos, 1);
const aposAudit = sandbox.auditarAprContextual();
assert.ok(!aposAudit.recomendacoesTransversais.some(r => r.chave === 'animais_peconhentos'), 'Após inserção voluntária e reavaliação, sugestão já coberta deve sumir');
const novaEtapaPeconhento = sandbox.aprRiscosForm.at(-1);
assert.equal(novaEtapaPeconhento.p_puro, '');
assert.equal(novaEtapaPeconhento.s_puro, '');
assert.equal(novaEtapaPeconhento.p_residual, '');
assert.equal(novaEtapaPeconhento.s_residual, '');

// 5. Regressões da revisão Codex:
// 5.1 Negações em medidas_prevencao ("Sem extintor", "Sem colete", "Não possui detector", "Sem linha de vida", "Sem luvas impermeáveis")
// NÃO devem ser aceitas como controle afirmativo
const diagNegacoes = sandbox.auditarAprContextual({
    riscos: [
        { passo_tarefa: 'Abastecer gerador a gasolina', medidas_prevencao: 'Sem extintor no local' },
        { passo_tarefa: 'Reboco com argamassa de cimento', medidas_prevencao: 'Sem luvas impermeáveis e sem óculos' },
        { passo_tarefa: 'Inspeção na margem do canal com água', medidas_prevencao: 'Sem colete salva-vidas disponível' },
        { passo_tarefa: 'Montagem em andaime de 3m', medidas_prevencao: 'Não possui linha de vida nem cinto tipo paraquedista' },
        { passo_tarefa: 'Entrada em espaço confinado (poço de visita)', medidas_prevencao: 'Ausência de detector de gases calibrado' }
    ]
});
assert.ok(diagNegacoes.alertas.some(a => /Combate a Incêndio/.test(a.categoria) && a.etapa === 1), '"Sem extintor no local" deve disparar alerta de Combate a Incêndio na etapa 1');
assert.ok(diagNegacoes.alertas.some(a => /Cimento\/Argamassa/.test(a.categoria) && a.etapa === 2), '"Sem luvas impermeáveis" deve disparar alerta na etapa 2');
assert.ok(diagNegacoes.alertas.some(a => /Afogamento/.test(a.categoria) && a.etapa === 3), '"Sem colete salva-vidas" deve disparar alerta na etapa 3');
assert.ok(diagNegacoes.alertas.some(a => /Proteção contra Quedas/.test(a.categoria) && a.etapa === 4), '"Não possui linha de vida" deve disparar alerta na etapa 4');
assert.ok(diagNegacoes.alertas.some(a => /Detector de Gases/.test(a.categoria) && a.etapa === 5), '"Ausência de detector de gases" deve disparar alerta na etapa 5');

// 5.2 Controle citado em OUTRA etapa não deve suprimir alerta de uma etapa desprotegida
const diagIsolamentoEtapas = sandbox.auditarAprContextual({
    riscos: [
        { passo_tarefa: 'Solda na oficina', medidas_prevencao: 'Manter extintor ABC pressurizado no posto de solda' },
        { passo_tarefa: 'Abastecer gerador a gasolina', medidas_prevencao: 'Aguardar motor esfriar' }
    ]
});
assert.ok(!diagIsolamentoEtapas.alertas.some(a => /Combate a Incêndio/.test(a.categoria) && a.etapa === 1), 'Etapa 1 com extintor afirmativo não deve alertar');
assert.ok(diagIsolamentoEtapas.alertas.some(a => /Combate a Incêndio/.test(a.categoria) && a.etapa === 2), 'Etapa 2 sem extintor deve alertar mesmo com extintor citado na etapa 1');

// 5.3 Infraestruturas hidráulicas (canaletas, bueiros, EBs, captação de água) disparam transversais pertinentes sem falsos positivos
const diagCanaletas = sandbox.auditarAprContextual({
    riscos: [{ passo_tarefa: 'Desobstrução de canaletas e bueiros' }]
});
const chavesCanaletas = diagCanaletas.recomendacoesTransversais.map(r => r.chave);
assert.ok(chavesCanaletas.includes('animais_peconhentos'), 'Canaletas/bueiros deve sugerir animais peçonhentos');
assert.ok(chavesCanaletas.includes('intemperies_chuva_raios'), 'Canaletas/bueiros deve sugerir intempéries');
assert.ok(chavesCanaletas.includes('limpeza_residuos_desmobilizacao'), 'Desobstrução de canaletas/bueiros deve sugerir limpeza/resíduos');

const diagEbCaptacao = sandbox.auditarAprContextual({
    riscos: [{ passo_tarefa: 'Manutenção na EB-02 e estrutura de captação de água' }]
});
const chavesEb = diagEbCaptacao.recomendacoesTransversais.map(r => r.chave);
assert.ok(chavesEb.includes('animais_peconhentos'), 'EB-02 / captação de água deve sugerir animais peçonhentos');
assert.ok(chavesEb.includes('intemperies_chuva_raios'), 'EB-02 / captação de água deve sugerir intempéries');

// Falso positivo: "captação de recursos" em escritório não deve sugerir animais peçonhentos nem intempéries
const diagCaptacaoEscritorio = sandbox.auditarAprContextual({
    titulo: 'Reunião administrativa para captação de recursos',
    local_especifico: 'Sala administrativa',
    riscos: [{ passo_tarefa: 'Análise de planilhas', perigo_fonte: 'Postura', evento_risco: 'Fadiga', danos_provaveis: 'Desconforto leve', medidas_prevencao: 'Pausas', p_puro: '1', s_puro: '1', p_residual: '1', s_residual: '1', responsavel: 'Gestor' }]
});
assert.equal(diagCaptacaoEscritorio.recomendacoesTransversais.length, 0, '"Captação de recursos" em escritório não deve disparar transversais de campo');

console.log('✅ Todos os cenários de APR (impressão condicional, biblioteca ampliada e auditoria SST) passaram!');
