/** LTCAT — etapas 1 e 2: cadastro, conferência, medição informada e governança.
 * Não altera GHEs, efetivo, PGR ou conclusões legadas. Sem laudo assinado nem enquadramento automático.
 * Dado vazio é "não informado" e não significa ausência de exposição.
 */
(function (window) {
    'use strict';
    const STATUS_ETAPA1 = ['Rascunho', 'Em conferência', 'Revisão técnica', 'Arquivado'];
    const STATUS = [...STATUS_ETAPA1, 'Aprovado', 'Substituído'];
    const MATRIZ = Object.freeze({
        'Rascunho': ['Em conferência', 'Revisão técnica', 'Arquivado'],
        'Em conferência': ['Rascunho', 'Revisão técnica', 'Arquivado'],
        'Revisão técnica': ['Rascunho', 'Em conferência', 'Aprovado', 'Arquivado'],
        'Aprovado': ['Substituído', 'Arquivado'],
        'Arquivado': ['Rascunho'],
        'Substituído': []
    });
    const PARAMETROS = ['NHO', 'NHO-01', 'NHO-06', 'NR-15', 'NR-09', 'ACGIH'];
    const GRUPOS = { fisico: 'Físico', quimico: 'Químico', biologico: 'Biológico', ergonomico: 'Ergonômico', acidente: 'Acidente', psicossocial: 'Psicossocial' };
    const CAMPOS = {
        documento: [
            ['codigo', 'Código do documento'], ['revisao', 'Revisão'],
            ['data_avaliacao', 'Data da avaliação', 'date'], ['data_elaboracao', 'Data da elaboração', 'date'],
            ['data_emissao', 'Data da emissão', 'date'], ['revisao_programada', 'Revisão programada (opcional)', 'date'],
            ['responsavel_tecnico', 'Responsável técnico'], ['registro_profissional', 'Registro profissional'],
            ['abrangencia', 'Abrangência e locais avaliados', 'textarea'],
            ['empresa_razao', 'Razão social da empresa'], ['empresa_cnpj', 'CNPJ da empresa'],
            ['empresa_cnae', 'CNAE da empresa'], ['empresa_grau_risco', 'Grau de risco do estabelecimento'],
            ['responsaveis_empresa', 'Responsáveis pela empresa'],
            ['tipo_avaliacao', 'Tipo de avaliação'],
            ['conclusao_aposentadoria', 'Conclusão — Aposentadoria (sem cálculo automático)'],
            ['conclusao_gfip', 'Conclusão — GFIP'],
            ['conclusao_fae', 'Conclusão — FAE'],
            ['conclusao_periculosidade', 'Conclusão — Periculosidade'],
            ['conclusao_insalubridade', 'Conclusão — Insalubridade'],
            ['importacao_hash', 'Hash de importação'], ['origem_pagina', 'Página de origem da importação'], ['origem_item', 'Item de origem da importação']
        ],
        exposicao: [
            ['local', 'Ambiente / frente de serviço'], ['funcao', 'Função / atividade'],
            ['descricao', 'Descrição real da atividade', 'textarea'], ['agente', 'Agente / fator identificado'],
            ['fonte', 'Fonte geradora'], ['via', 'Via de exposição'], ['frequencia', 'Frequência e duração'],
            ['data_avaliacao', 'Data da avaliação', 'date'], ['tipo_avaliacao', 'Tipo de avaliação'],
            ['metodologia', 'Metodologia / procedimento'],
            ['resultado', 'Resultado informado (sem cálculo automático)'], ['unidade', 'Unidade / parâmetro avaliado'],
            ['criterio', 'Critério e referência utilizados', 'textarea'], ['controles', 'Medidas de controle e evidências', 'textarea'],
            ['unidade_local', 'Unidade local'], ['ambiente_descricao', 'Descrição do ambiente'],
            ['codigo_agente_origem', 'Código do agente (origem SGG)'],
            ['cargos_funcoes_json', 'Cargos e funções expostos', 'textarea'],
            ['epi_eficaz', 'EPI eficaz'], ['epc_eficaz', 'EPC eficaz'],
            ['cas_utilizados', 'Números CAS utilizados'], ['danos_saude', 'Danos à saúde (sem cálculo automático)'],
            ['importacao_hash', 'Hash de importação'], ['origem_pagina', 'Página de origem da importação'], ['origem_item', 'Item de origem da importação']
        ],
        pendencia: [
            ['descricao', 'O que precisa ser conferido', 'textarea'], ['responsavel', 'Responsável'],
            ['prazo', 'Prazo', 'date'], ['criterio', 'Critério para concluir a conferência', 'textarea'],
            ['evidencia', 'Evidência / resultado da conferência', 'textarea']
        ]
    };
    const SECOES = {
        documento: [
            ['Identificação', ['codigo', 'revisao']],
            ['Datas', ['data_avaliacao', 'data_elaboracao', 'data_emissao', 'revisao_programada']],
            ['Responsabilidade técnica', ['responsavel_tecnico', 'registro_profissional']],
            ['Dados da empresa', ['empresa_razao', 'empresa_cnpj', 'empresa_cnae', 'empresa_grau_risco', 'responsaveis_empresa']],
            ['Abrangência', ['abrangencia']],
            ['Avaliação e conclusão', ['tipo_avaliacao', 'conclusao_aposentadoria', 'conclusao_gfip', 'conclusao_fae', 'conclusao_periculosidade', 'conclusao_insalubridade']],
            ['Origem da importação', ['importacao_hash', 'origem_pagina', 'origem_item']]
        ],
        exposicao: [
            ['Ambiente e atividade', ['local', 'funcao', 'descricao', 'ambiente_descricao']],
            ['Agente e trajetória', ['agente', 'fonte', 'via', 'frequencia', 'codigo_agente_origem']],
            ['Avaliação informada', ['data_avaliacao', 'metodologia', 'resultado', 'unidade', 'criterio', 'controles', 'tipo_avaliacao']],
            ['Controles e danos', ['epi_eficaz', 'epc_eficaz', 'cas_utilizados', 'danos_saude', 'cargos_funcoes_json', 'unidade_local']],
            ['Origem da importação', ['importacao_hash', 'origem_pagina', 'origem_item']]
        ],
        pendencia: [['Conferência', ['descricao', 'responsavel', 'prazo', 'criterio', 'evidencia']]]
    };
    const MEDICAO = [
        ['medicao_valor', 'Valor numérico'], ['medicao_unidade', 'Unidade'], ['medicao_parametro', 'Parâmetro / critério'],
        ['medicao_tecnica', 'Técnica'], ['medicao_instrumento', 'Instrumento'], ['medicao_serie', 'Número de série'],
        ['medicao_certificado', 'Certificado de calibração'], ['medicao_validade', 'Validade da calibração', 'date'],
        ['nivel_acao', 'Nível de ação (informado)'], ['limite_tolerancia', 'Limite de tolerância (informado)']
    ];
    const ROTULOS = Object.assign({}, {
        titulo: 'Título', status: 'Situação', prioridade: 'Prioridade', ghe_id: 'GHE', documento_id: 'Documento vinculado', substitui_id: 'Substitui',
        agente_id: 'Agente da lista', grupo_agente: 'Grupo do agente',
        origem: 'Documento / referência de origem', pagina: 'Página de origem', link: 'Link', observacoes: 'Observações e justificativas',
        conferida: 'Conferência concluída',
        empresa_razao: 'Razão social', empresa_cnpj: 'CNPJ', empresa_cnae: 'CNAE', empresa_grau_risco: 'Grau de risco',
        responsaveis_empresa: 'Responsáveis pela empresa', tipo_avaliacao: 'Tipo de avaliação',
        conclusao_aposentadoria: 'Conclusão — Aposentadoria', conclusao_gfip: 'Conclusão — GFIP',
        conclusao_fae: 'Conclusão — FAE', conclusao_periculosidade: 'Conclusão — Periculosidade', conclusao_insalubridade: 'Conclusão — Insalubridade',
        unidade_local: 'Unidade local', ambiente_descricao: 'Descrição do ambiente', codigo_agente_origem: 'Código do agente (origem)',
        cargos_funcoes_json: 'Cargos e funções', epi_eficaz: 'EPI eficaz', epc_eficaz: 'EPC eficaz',
        cas_utilizados: 'Números CAS', danos_saude: 'Danos à saúde',
        importacao_hash: 'Hash de importação', origem_pagina: 'Página de origem (importação)', origem_item: 'Item de origem (importação)',
        nivel_acao: 'Nível de ação', limite_tolerancia: 'Limite de tolerância'
    });
    const IGNORAR_DIFF = new Set(['id', 'versao', 'criado_em', 'atualizado_em', 'criado_por', 'atualizado_por', 'dados']);
    const CAMPOS_COLUNA_FASE2 = [
        'empresa_razao', 'empresa_cnpj', 'empresa_cnae', 'empresa_grau_risco',
        'unidade_local', 'responsaveis_empresa', 'tipo_avaliacao',
        'codigo_agente_origem', 'ambiente_descricao', 'cargos_funcoes_json',
        'epi_eficaz', 'epc_eficaz', 'cas_utilizados', 'danos_saude',
        'conclusao_aposentadoria', 'conclusao_gfip', 'conclusao_fae',
        'conclusao_periculosidade', 'conclusao_insalubridade',
        'importacao_hash', 'origem_pagina', 'origem_item',
        'nivel_acao', 'limite_tolerancia'
    ];
    const SET_FASE2 = new Set(CAMPOS_COLUNA_FASE2);
    const AGENTES_FASE2_IDS = Object.freeze([
        'acidente-altura', 'acidente-choque-eletrico', 'fisico-vibracao-mb',
        'quimico-oleo-diesel', 'acidente-imersao', 'quimico-particulados', 'psicossocial-fator'
    ]);
    const MAPA_MEDICAO = [
        ['unidade', 'medicao_unidade'],
        ['parametro', 'medicao_parametro'],
        ['tecnica', 'medicao_tecnica'],
        ['instrumento', 'medicao_instrumento'],
        ['numero_serie', 'medicao_serie'],
        ['certificado', 'medicao_certificado'],
        ['validade_calibracao', 'medicao_validade'],
        ['nivel_acao', 'nivel_acao'],
        ['limite_tolerancia', 'limite_tolerancia']
    ];
    MEDICAO.forEach(([k, label]) => { ROTULOS[k] = label; });
    Object.keys(CAMPOS).forEach(tipo => CAMPOS[tipo].forEach(([k, label]) => { ROTULOS[k] = label.replace(/\s*\(opcional\)\s*$/i, ''); }));
    function texto(v) { return typeof v === 'string' ? v.trim() : ''; }
    function escapar(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
    function linkSeguro(v) { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; } catch (_) { return ''; } }
    function dataValida(v) { try { return /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v; } catch (_) { return false; } }
    function valorMedicao(v) { const t = texto(v); return !t || /^(não informado|nao informado|nao_informado)$/i.test(t) ? '' : t; }
    function medicaoRotulo(v) { const t = valorMedicao(v); return t || 'não informado'; }
    function rotuloCampo(k) { return ROTULOS[k] || k; }
    function transicao(de, para, justificativa) {
        if (!STATUS.includes(para)) return ['Selecione uma situação válida.'];
        const j = texto(justificativa);
        if (!de) {
            if (para === 'Aprovado' || para === 'Substituído') return ['Um registro novo não pode nascer aprovado ou substituído.'];
            if (para === 'Revisão técnica' && !j) return ['Informe a justificativa para enviar à revisão técnica.'];
            return [];
        }
        if (de === para) return [];
        if (!(MATRIZ[de] || []).includes(para)) return ['Transição de situação não permitida: ' + de + ' → ' + para + '.'];
        if ((para === 'Revisão técnica' || de === 'Revisão técnica' || de === 'Aprovado') && !j) return ['Informe a justificativa desta mudança de situação.'];
        return [];
    }
    function validar(r, anterior) {
        const erros = [];
        if (!r || !['documento', 'exposicao', 'pendencia'].includes(r.tipo)) return ['Tipo de registro inválido.'];
        if (!texto(r.titulo) || r.titulo.length > 200) erros.push('Informe um título de até 200 caracteres.');
        if (!STATUS.includes(r.status)) erros.push('Selecione uma situação válida.');
        if (!['Baixa', 'Média', 'Alta'].includes(r.prioridade)) erros.push('Selecione uma prioridade válida.');
        const d = r.dados || {};
        Object.keys(d).forEach(k => {
            if (typeof d[k] !== 'string' || d[k].length > 12000) erros.push('Campo inválido ou muito longo: ' + k);
            if ((k.startsWith('data_') || ['prazo', 'revisao_programada', 'medicao_validade'].includes(k)) && d[k] && !dataValida(d[k])) erros.push('Data inválida: ' + k);
        });
        if (d.link && !linkSeguro(d.link)) erros.push('Use um link HTTP ou HTTPS sem credenciais.');
        if (d.pagina && (!/^\d+$/.test(d.pagina) || Number(d.pagina) < 1)) erros.push('A página de origem deve ser um número positivo.');
        if (d.data_elaboracao && d.data_emissao && d.data_emissao < d.data_elaboracao) erros.push('A emissão não pode anteceder a elaboração.');
        if (d.tipo_avaliacao && !['qualitativa','quantitativa'].includes(d.tipo_avaliacao)) erros.push('O tipo de avaliação deve ser qualitativa ou quantitativa.');
        if (d.epi_eficaz && !['sim','nao','na'].includes(d.epi_eficaz)) erros.push('EPI eficaz deve ser sim, não ou na.');
        if (d.epc_eficaz && !['sim','nao','na'].includes(d.epc_eficaz)) erros.push('EPC eficaz deve ser sim, não ou na.');
        if (r.tipo === 'pendencia' && d.conferida === 'Sim' && (!texto(d.evidencia) || !texto(d.criterio))) erros.push('Para concluir a conferência, informe critério e evidência.');
        const medido = valorMedicao(d.medicao_valor);
        if (medido && !/^-?\d+([.,]\d+)?$/.test(medido)) erros.push('O valor da medição precisa ser numérico. Deixe em branco para não informado.');
        if (texto(d.medicao_parametro) && !PARAMETROS.includes(d.medicao_parametro)) erros.push('Escolha um parâmetro da lista ou deixe como não informado.');
        if (texto(d.medicao_unidade).length > 40 || texto(d.medicao_tecnica).length > 200 || texto(d.medicao_instrumento).length > 200 || texto(d.medicao_serie).length > 120 || texto(d.medicao_certificado).length > 120 || texto(d.nivel_acao).length > 200 || texto(d.limite_tolerancia).length > 200) erros.push('Há texto de medição longo demais.');
        if (texto(d.cargos_funcoes_json)) {
            try {
                const parsed = JSON.parse(d.cargos_funcoes_json);
                if (!parsed || typeof parsed !== 'object') {
                    erros.push('Cargos e funções deve ser um JSON válido (lista ou objeto) ou ficar em branco.');
                } else if (cargosFuncoesTemQuantidadeInvalida(parsed)) {
                    erros.push('A quantidade exposta em cargos e funções deve ser um número inteiro maior ou igual a zero, ou ficar em branco.');
                }
            } catch (_) {
                erros.push('Cargos e funções deve ser um JSON válido (lista ou objeto) ou ficar em branco.');
            }
        }
        if (anterior && STATUS.includes(r.status)) erros.push(...transicao(anterior.novo || !anterior.status ? null : anterior.status, r.status, r.justificativa));
        return erros;
    }
    function pendencias(r) {
        const d = r.dados || {};
        const campos = r.tipo === 'documento' ? ['codigo', 'revisao', 'data_avaliacao', 'data_elaboracao', 'responsavel_tecnico', 'registro_profissional', 'abrangencia', 'link']
            : r.tipo === 'exposicao' ? ['local', 'funcao', 'descricao', 'agente', 'fonte', 'via', 'frequencia', 'data_avaliacao', 'metodologia', 'controles', 'origem', 'pagina']
                : ['responsavel', 'prazo', 'criterio'];
        return campos.filter(k => !texto(d[k]) && !(k === 'agente' && texto(r.agente_id)));
    }
    function hoje() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    function somarDias(iso, dias) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); }
    function aberto(r) { return r && r.status !== 'Arquivado' && r.status !== 'Substituído'; }
    function atrasada(r, data) { return r.tipo === 'pendencia' && aberto(r) && r.dados?.conferida !== 'Sim' && !!r.dados?.prazo && r.dados.prazo < data; }
    function inconsistenciasDatas(r) {
        const d = r.dados || {}, lista = [];
        if (texto(d.data_elaboracao) && texto(d.data_emissao) && d.data_emissao < d.data_elaboracao) lista.push('emissão anterior à elaboração');
        if (texto(d.revisao_programada) && texto(d.data_emissao) && d.revisao_programada < d.data_emissao) lista.push('revisão programada anterior à emissão');
        return lista;
    }
    function alertas(rows, data) {
        const saida = [], limite = somarDias(data, 30);
        (rows || []).forEach(r => {
            if (!aberto(r)) return;
            const d = r.dados || {};
            if (r.tipo === 'documento' && texto(d.revisao_programada)) {
                if (d.revisao_programada < data) saida.push({ id: r.id, tipo: 'revisao_vencida', titulo: 'Revisão programada vencida', detalhe: r.titulo });
                else if (d.revisao_programada <= limite) saida.push({ id: r.id, tipo: 'revisao_proxima', titulo: 'Revisão programada próxima', detalhe: r.titulo });
            }
            if (atrasada(r, data)) saida.push({ id: r.id, tipo: 'pendencia_atrasada', titulo: 'Pendência atrasada', detalhe: r.titulo });
            if (r.tipo === 'pendencia' && d.conferida !== 'Sim' && !texto(d.evidencia) && (atrasada(r, data) || r.status !== 'Rascunho')) saida.push({ id: r.id, tipo: 'sem_evidencia', titulo: 'Pendência sem evidência', detalhe: r.titulo });
            const datas = inconsistenciasDatas(r);
            if (datas.length) saida.push({ id: r.id, tipo: 'datas', titulo: 'Datas incoerentes', detalhe: r.titulo + ': ' + datas.join('; ') });
            if (r.tipo === 'exposicao' && !valorMedicao(d.medicao_valor)) {
                const tipoAv = texto(d.tipo_avaliacao !== undefined ? d.tipo_avaliacao : r.tipo_avaliacao);
                if (tipoAv !== 'qualitativa') saida.push({ id: r.id, tipo: 'medicao', titulo: 'Medição não informada', detalhe: r.titulo + ' — não significa ausência de exposição' });
            }
            if (texto(d.medicao_validade) && d.medicao_validade < data) saida.push({ id: r.id, tipo: 'calibracao_vencida', titulo: 'Calibração vencida', detalhe: r.titulo });
            if (texto(d.medicao_validade) && texto(d.data_avaliacao) && d.medicao_validade < d.data_avaliacao) saida.push({ id: r.id, tipo: 'calibracao_anterior', titulo: 'Calibração anterior à avaliação', detalhe: r.titulo });
            const faltam = pendencias(r);
            if (faltam.length) saida.push({ id: r.id, tipo: 'nao_informado', titulo: 'Campos críticos não informados', detalhe: r.titulo + ': ' + faltam.map(rotuloCampo).join(', ') });
        });
        return saida;
    }
    function porGheAgente(rows, ghes, agentes) {
        const nomes = new Map((ghes || []).map(g => [String(g.id), g.nome || g.setor || String(g.id)]));
        const nomesAgentes = Array.isArray(agentes) && agentes.length
            ? new Map(agentes.filter(a => a && a.id).map(a => [String(a.id), texto(a.nome) || String(a.id)]))
            : null;
        const mapa = new Map();
        (rows || []).filter(r => r.tipo === 'exposicao' && aberto(r)).forEach(r => {
            const gheId = r.ghe_id || '';
            const agTexto = texto(r.dados?.agente);
            const agId = texto(r.agente_id);
            const agente = agTexto || (agId && nomesAgentes ? (nomesAgentes.get(agId) || agId) : agId);
            const chave = (gheId || 'não informado') + '|' + (agente || 'não informado');
            if (!mapa.has(chave)) mapa.set(chave, { ghe: gheId ? (nomes.get(String(gheId)) || gheId) : 'não informado', agente: agente || 'não informado', quantidade: 0, semMedicao: 0, qualitativas: 0 });
            const item = mapa.get(chave);
            item.quantidade += 1;
            const tipoAv = texto(r.dados?.tipo_avaliacao !== undefined ? r.dados.tipo_avaliacao : r.tipo_avaliacao);
            if (tipoAv === 'qualitativa') item.qualitativas += 1;
            else if (!valorMedicao(r.dados?.medicao_valor)) item.semMedicao += 1;
        });
        return [...mapa.values()];
    }
    function mesclarMedicoes(rows, medicoes) {
        if (!Array.isArray(rows) || !Array.isArray(medicoes) || !medicoes.length) return rows || [];
        const porRegistro = new Map();
        medicoes.forEach(m => { if (m && m.registro_id != null) porRegistro.set(String(m.registro_id), m); });
        rows.forEach(r => {
            if (!r || r.tipo !== 'exposicao' || r.id == null) return;
            const m = porRegistro.get(String(r.id));
            if (!m) return;
            r.dados = r.dados && typeof r.dados === 'object' ? r.dados : {};
            if (m.valor_informado === true && m.valor_numerico != null) {
                r.dados.medicao_valor = String(m.valor_numerico);
            } else if (m.valor_informado === false && m.valor_numerico == null) {
                r.dados.medicao_valor = '';
            }
            MAPA_MEDICAO.forEach(([col, destino]) => {
                if (m[col] != null) r.dados[destino] = String(m[col]);
            });
        });
        return rows;
    }
    function detectarFase2(etapa2, rows, agentes, medicoes) {
        if (!etapa2) return false;
        if (Array.isArray(rows) && rows.length > 0 && rows[0] && typeof rows[0] === 'object' && 'criado_em' in rows[0]) {
            return 'tipo_avaliacao' in rows[0] || 'importacao_hash' in rows[0];
        }
        if (Array.isArray(medicoes) && medicoes.length > 0 && medicoes[0] && typeof medicoes[0] === 'object' && 'valor_informado' in medicoes[0]) {
            return 'nivel_acao' in medicoes[0] || 'limite_tolerancia' in medicoes[0];
        }
        if (Array.isArray(agentes) && agentes.length > 0) {
            if (agentes.some(a => a && AGENTES_FASE2_IDS.includes(a.id))) return true;
            if (agentes.length >= 20) return false;
        }
        return true;
    }
    function ehQuantidadeCargoOuVazia(v) {
        if (v === null || v === undefined || v === '') return true;
        if (typeof v === 'number') return Number.isInteger(v) && v >= 0;
        if (typeof v === 'string') {
            const t = v.trim();
            return !t || /^\d+$/.test(t);
        }
        return false;
    }
    function normalizarQuantidadeCargo(v) {
        if (v === null || v === undefined || typeof v === 'boolean') return null;
        if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null;
        if (typeof v === 'string') {
            const t = v.trim();
            if (!t) return null;
            return /^\d+$/.test(t) ? Number(t) : null;
        }
        return null;
    }
    function quantidadeInformadaCargo(item) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return undefined;
        if (item.quantidade !== undefined) return item.quantidade;
        if (item.qtd !== undefined) return item.qtd;
        return undefined;
    }
    function cargosFuncoesTemQuantidadeInvalida(parsed) {
        const invalida = v => v !== undefined && !ehQuantidadeCargoOuVazia(v);
        if (Array.isArray(parsed)) {
            return parsed.some(item => invalida(quantidadeInformadaCargo(item)));
        }
        if (!parsed || typeof parsed !== 'object') return false;
        const chaves = Object.keys(parsed);
        if (!chaves.length) return false;
        const temChaveCargo = ('cargo' in parsed || 'funcao' in parsed || 'nome' in parsed)
            && chaves.every(k => ['cargo', 'funcao', 'nome', 'quantidade', 'qtd'].includes(k));
        if (temChaveCargo) return invalida(quantidadeInformadaCargo(parsed));
        if (!pareceMapaQuantidades(parsed)) return false;
        return chaves.some(k => !ehQuantidadeCargoOuVazia(parsed[k]));
    }
    function pareceMapaQuantidades(parsed) {
        const entradas = Object.entries(parsed || {});
        if (!entradas.length) return false;
        if (!entradas.every(([k, v]) => texto(k) && (v === null || v === undefined || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean'))) {
            return false;
        }
        return entradas.some(([, v]) => {
            if (v === null || v === undefined || v === '') return true;
            if (typeof v === 'number') return Number.isFinite(v);
            return typeof v === 'string' && /^-?\d+([.,]\d+)?$/.test(v.trim());
        });
    }
    function normalizarCargosFuncoes(valor) {
        if (valor === null || valor === undefined) return [];
        let parsed = valor;
        if (typeof valor === 'string') {
            const t = valor.trim();
            if (!t) return [];
            try { parsed = JSON.parse(t); } catch (_) { return null; }
        }
        if (!parsed || typeof parsed !== 'object') return null;
        if (Array.isArray(parsed)) {
            const lista = [];
            for (const item of parsed) {
                if (typeof item === 'string') {
                    const c = texto(item);
                    if (c) lista.push({ cargo: c, quantidade: null });
                } else if (item && typeof item === 'object' && !Array.isArray(item)) {
                    const chaves = Object.keys(item);
                    if (!chaves.every(k => ['cargo', 'funcao', 'nome', 'quantidade', 'qtd'].includes(k))) return null;
                    const rawNome = item.cargo !== undefined ? item.cargo : item.funcao !== undefined ? item.funcao : item.nome;
                    if (typeof rawNome !== 'string' || !texto(rawNome)) return null;
                    const rawQtd = item.quantidade !== undefined ? item.quantidade : item.qtd;
                    if (!ehQuantidadeCargoOuVazia(rawQtd)) return null;
                    lista.push({ cargo: texto(rawNome), quantidade: normalizarQuantidadeCargo(rawQtd) });
                } else {
                    return null;
                }
            }
            return lista;
        }
        const chaves = Object.keys(parsed);
        if (!chaves.length) return [];
        const temChaveCargo = ('cargo' in parsed || 'funcao' in parsed || 'nome' in parsed)
            && chaves.every(k => ['cargo', 'funcao', 'nome', 'quantidade', 'qtd'].includes(k));
        if (temChaveCargo) {
            const rawNome = parsed.cargo !== undefined ? parsed.cargo : parsed.funcao !== undefined ? parsed.funcao : parsed.nome;
            const rawQtd = parsed.quantidade !== undefined ? parsed.quantidade : parsed.qtd;
            if (typeof rawNome === 'string' && texto(rawNome) && ehQuantidadeCargoOuVazia(rawQtd)) {
                return [{ cargo: texto(rawNome), quantidade: normalizarQuantidadeCargo(rawQtd) }];
            }
        }
        const entradas = Object.entries(parsed);
        if (entradas.every(([k, v]) => texto(k) && ehQuantidadeCargoOuVazia(v))) {
            return entradas.map(([k, v]) => ({ cargo: texto(k), quantidade: normalizarQuantidadeCargo(v) }));
        }
        return null;
    }
    function serializarCargosFuncoes(lista) {
        if (!Array.isArray(lista)) return '';
        const limpos = [];
        lista.forEach(item => {
            if (typeof item === 'string') {
                const c = texto(item);
                if (c) limpos.push({ cargo: c, quantidade: null });
                return;
            }
            if (!item || typeof item !== 'object') return;
            const rawNome = item.cargo !== undefined ? item.cargo : item.funcao !== undefined ? item.funcao : item.nome;
            const c = texto(rawNome);
            if (!c) return;
            const rawQtd = item.quantidade !== undefined ? item.quantidade : item.qtd;
            limpos.push({ cargo: c, quantidade: normalizarQuantidadeCargo(rawQtd) });
        });
        return limpos.length ? JSON.stringify(limpos) : '';
    }
    function vinculos(row, rows) {
        const idDoc = row.tipo === 'documento' ? row.id : row.documento_id;
        const documento = row.tipo === 'documento' ? row : (rows || []).find(r => r.id === row.documento_id && r.tipo === 'documento') || null;
        return {
            documento,
            exposicoes: (rows || []).filter(r => r.tipo === 'exposicao' && r.documento_id && r.documento_id === idDoc && r.id !== row.id),
            pendencias: (rows || []).filter(r => r.tipo === 'pendencia' && r.documento_id && r.documento_id === idDoc && r.id !== row.id)
        };
    }
    function textoDiff(v) { return v == null || typeof v === 'object' ? '' : String(v).trim(); }
    function diffSnapshot(anterior, atual) {
        const a = anterior || {}, b = atual || {}, mudancas = [];
        new Set([...Object.keys(a), ...Object.keys(b)].filter(k => !IGNORAR_DIFF.has(k))).forEach(k => {
            const antes = textoDiff(a[k]), depois = textoDiff(b[k]);
            if (antes !== depois) mudancas.push({ campo: rotuloCampo(k), antes: antes || 'não informado', depois: depois || 'não informado' });
        });
        const da = a.dados && typeof a.dados === 'object' ? a.dados : {};
        const db = b.dados && typeof b.dados === 'object' ? b.dados : {};
        new Set([...Object.keys(da), ...Object.keys(db)]).forEach(k => {
            const antes = textoDiff(da[k]), depois = textoDiff(db[k]);
            if (antes !== depois) mudancas.push({ campo: rotuloCampo(k), antes: antes || 'não informado', depois: depois || 'não informado' });
        });
        return mudancas;
    }
    function autorLegivel(id) { const t = texto(id); return !t ? 'não informado' : (t.length > 8 ? t.slice(0, 8) + '…' : t); }
    function formatarQuando(valor) {
        const data = new Date(valor);
        if (!valor || Number.isNaN(data.getTime())) return 'data não informada';
        return data.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    }
    function htmlHistorico(eventos) {
        const lista = (Array.isArray(eventos) ? eventos : []).filter(x => x && x.snapshot);
        if (!lista.length) return 'Nenhum evento encontrado.';
        const ordem = [...lista].sort((a, b) => a.versao - b.versao);
        return ordem.map((evento, i) => {
            const mudancas = diffSnapshot(i ? ordem[i - 1].snapshot : null, evento.snapshot);
            const itens = mudancas.map(m => `<li>${escapar(m.campo)}: ${escapar(m.antes)} → ${escapar(m.depois)}</li>`).join('');
            const just = texto(evento.justificativa) ? `<p>Justificativa: ${escapar(evento.justificativa)}</p>` : '';
            return `<article style="margin:14px 0"><header><strong>Versão ${escapar(evento.versao)}</strong> · ${escapar(formatarQuando(evento.em))} · alterado por ${escapar(autorLegivel(evento.autor))}</header>${i ? '' : '<p>Registro criado.</p>'}${just}<ul>${itens || '<li>Nenhuma mudança de conteúdo além da versão.</li>'}</ul></article>`;
        }).reverse().join('');
    }
    function htmlVinculoLista(titulo, lista) {
        return `<section class="ltcat-secao"><h3>${escapar(titulo)}</h3>${lista.length ? lista.map(item => `<button type="button" data-navegar="${escapar(item.id)}">${escapar(item.titulo)} · ${escapar(item.status)}${item.versao ? ' · versão ' + escapar(item.versao) : ''}</button>`).join('') : '<p>Nenhum vínculo. Não informado não significa ausência de exposição.</p>'}</section>`;
    }
    function htmlDetalhe(row, rows) {
        if (!row) return '';
        const v = vinculos(row, rows || []);
        if (row.tipo === 'documento') return htmlVinculoLista('Exposições vinculadas', v.exposicoes) + htmlVinculoLista('Pendências vinculadas', v.pendencias);
        if (!v.documento) return '<p>Documento vinculado: não informado.</p>';
        return htmlVinculoLista('Documento vinculado', [v.documento]) + (row.tipo === 'exposicao' ? htmlVinculoLista('Pendências do mesmo documento', v.pendencias) : htmlVinculoLista('Exposições do mesmo documento', v.exposicoes));
    }
    function podeAdministrar(acesso) { return acesso?.papel === 'administrador'; }
    function htmlAcessos(lista) {
        const linhas = (Array.isArray(lista) ? lista : []).map(item => `<li>${escapar(item.usuario_id)} · ${escapar(item.papel)} <button type="button" data-revogar="${escapar(item.usuario_id)}">Revogar</button></li>`).join('');
        return `<p>O primeiro administrador entra pelo procedimento SQL documentado. Esta tela só altera acessos depois disso. Papéis: leitor, editor e administrador.</p><form data-conceder><label style="display:block;font-size:16px">UID da conta Auth<input name="usuario" style="display:block;width:100%;font-size:16px;padding:10px;box-sizing:border-box" autocomplete="off"></label><label style="display:block;font-size:16px">Papel<select name="papel" style="display:block;width:100%;font-size:16px;padding:10px"><option value="leitor">Leitor</option><option value="editor">Editor</option><option value="administrador">Administrador</option></select></label><button type="submit">Conceder acesso</button><p data-erro-acesso role="alert"></p></form><ul>${linhas || '<li>Nenhum acesso listado.</li>'}</ul>`;
    }
    function painelComMatricula() { try { return !!(window.localStorage && window.localStorage.getItem('active_session')); } catch (_) { return false; } }
    function mensagemSemSessao() {
        return painelComMatricula()
            ? 'O painel está aberto com a matrícula, mas não há sessão do Supabase Auth. O LTCAT só consulta o banco com essa sessão, disponível para contas com e-mail. Quem não tem e-mail continua no restante do painel; esta tela não encerra o login da matrícula.'
            : 'Entre com seu e-mail e senha para acessar o LTCAT.';
    }
    window.LtcatCore = Object.freeze({ validar, pendencias, linkSeguro, atrasada, transicao, alertas, diffSnapshot, htmlHistorico, htmlDetalhe, htmlAcessos, vinculos, medicaoRotulo, porGheAgente, mesclarMedicoes, detectarFase2, normalizarCargosFuncoes, serializarCargosFuncoes, podeAdministrar, MATRIZ, PARAMETROS, gerarHash, pilotoG08G27, pilotoComPendencias, prepararPreviaImportacao, htmlDossie, CAMPOS, SECOES, MEDICAO, ROTULOS, CAMPOS_COLUNA_FASE2 });
    const state = { tipo: 'documento', rows: [], ghes: [], agentes: [], consulta: '', filtro: '', filtroDoc: '', filtroGhe: '', geracao: 0, uid: null, acesso: null, carregado: false, erro: '', aviso: '', etapa2: false, fase2: false, medicoesCarregadas: true };
    let root, dialog, ocupado = false, editor = null, authSubscription = null;
    function limpar() {
        ocupado = false;
        state.consulta = ''; state.filtro = ''; state.filtroDoc = ''; state.filtroGhe = ''; state.tipo = 'documento'; state.erro = ''; state.aviso = '';
        state.geracao++; state.rows = []; state.ghes = []; state.agentes = []; state.uid = null; state.acesso = null; state.carregado = false; state.etapa2 = false; state.fase2 = false; state.medicoesCarregadas = true;
        if (dialog?.open) dialog.close(); editor = null;
    }
    async function sessao() {
        const res = await window.sbAuth?.auth?.getSession();
        const s = res?.data?.session;
        if (res?.error || !s?.user?.id || !s.access_token) throw Error(mensagemSemSessao());
        return s;
    }
    async function contexto() {
        const geracao = state.geracao, s = await sessao();
        if (geracao !== state.geracao || (state.uid && s.user.id !== state.uid)) throw Error('A sessão mudou. Reabra o módulo.');
        return { uid: s.user.id, token: s.access_token, geracao };
    }
    async function requisicao(c, caminho, body) {
        if (c.geracao !== state.geracao) throw Error('A sessão mudou. Reabra o módulo.');
        let res;
        try { res = await fetch(window.SUPABASE_URL + '/rest/v1/' + caminho, {
            method: body === undefined ? 'GET' : 'POST',
            headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
            ...(body === undefined ? {} : { body: JSON.stringify(body) })
        });
        } catch (_) {
            const erro = Error(body === undefined ? 'Falha de conexão. Tente recarregar.' : 'A resposta da gravação não chegou. Feche e recarregue antes de tentar novamente para evitar duplicidade.');
            erro.ambigua = body !== undefined; throw erro;
        }
        if (c.geracao !== state.geracao) throw Error('A sessão mudou durante a operação. Reabra o módulo.');
        if (!res.ok) {
            let e = {}; try { e = await res.json(); } catch (_) { /* Resposta não JSON. */ }
            const mensagem = e.message || '';
            if (res.status === 409 || e.code === '40001') throw Error('Outra sessão alterou este registro. Feche e recarregue antes de editar.');
            if (e.code === 'P0002') throw Error('Registro não encontrado. Feche e recarregue a lista antes de continuar.');
            if (/ULTIMO_ADMINISTRADOR/.test(mensagem)) throw Error('Mantenha pelo menos um administrador do LTCAT.');
            if (/JUSTIFICATIVA_OBRIGATORIA/.test(mensagem)) throw Error('Informe a justificativa desta mudança de situação.');
            if (/TRANSICAO_NEGADA|STATUS_INICIAL_INVALIDO|STATUS_INVALIDO/.test(mensagem)) throw Error('Esta mudança de situação não é permitida.');
            if (/MEDICAO_INVALIDA|PARAMETRO_INVALIDO/.test(mensagem)) throw Error('A medição está inválida. O valor, quando existir, precisa ser numérico. Em branco significa não informado.');
            if (/CARGOS_FUNCOES_INVALIDO/.test(mensagem)) throw Error('Cargos e funções deve ser um JSON válido (lista ou objeto) ou ficar em branco.');
            if (/CAMPO_INVALIDO/.test(mensagem)) throw Error('O banco rejeitou um campo não suportado pela migração atual. Recarregue o módulo ou ative a migração da Fase 2.');
            if (e.code === '23505' || /ltcat_registros_importacao_hash/.test(mensagem)) throw Error('Já existe um registro com o mesmo hash de importação.');
            if (/AGENTE_/.test(mensagem)) throw Error('Escolha um agente da lista controlada ou mantenha o texto já gravado.');
            if (body !== undefined && (res.status >= 500 || res.status === 408)) {
                const erro = Error('Gravação não confirmada. Feche e recarregue para conferir os registros antes de tentar novamente.');
                erro.ambigua = true; throw erro;
            }
            if (/ACESSO_NEGADO/.test(mensagem) || res.status === 401 || res.status === 403) throw Error('Sessão sem permissão para esta operação. Solicite a liberação do módulo LTCAT.');
            if (e.code === 'PGRST202' || e.code === '42P01' || res.status === 404) throw Error('O banco LTCAT ainda não foi ativado. A migração deve ser homologada antes do uso.');
            if (e.code === '42703') { const erro = Error('Consulta incompatível com a migração atual.'); erro.codigo = '42703'; throw erro; }
            throw Error('Não foi possível concluir a operação. Confira a conexão e tente recarregar.');
        }
        try { return await res.json(); } catch (_) { const e = Error('Resposta não confirmada. Feche e recarregue antes de tentar novamente.'); e.ambigua = body !== undefined; throw e; }
    }
    async function paginar(c, tabela, select, ordem, filtro = '') {
        const rows = [];
        for (let offset = 0; ; offset += 500) {
            const page = await requisicao(c, tabela + '?select=' + select + '&order=' + ordem + '&limit=500&offset=' + offset + filtro);
            if (!Array.isArray(page)) throw Error('Resposta de consulta inválida.');
            rows.push(...page); if (page.length < 500) return rows;
        }
    }
    async function lerAcesso(c) {
        try { return await requisicao(c, 'ltcat_acessos?select=pode_editar,papel&usuario_id=eq.' + encodeURIComponent(c.uid)); }
        catch (e) { if (e.codigo !== '42703') throw e; return requisicao(c, 'ltcat_acessos?select=pode_editar&usuario_id=eq.' + encodeURIComponent(c.uid)); }
    }
    async function carregar() {
        if (ocupado) return;
        ocupado = true; const geracao = state.geracao;
        state.erro = ''; state.carregado = false; render();
        try {
            const c = await contexto(); state.uid = c.uid;
            const acesso = await lerAcesso(c);
            if (!Array.isArray(acesso) || acesso.length !== 1) throw Error('Seu usuário ainda não possui liberação específica para LTCAT.');
            const rows = await paginar(c, 'ltcat_registros', '*', 'id.asc');
            if (geracao !== state.geracao) return;
            let ghes = [], agentes = [], aviso = '', etapa2 = false;
            try { ghes = await paginar(c, 'ghe_catalogo', 'id,nome', 'id.asc'); }
            catch (_) { aviso = 'Catálogo de GHE indisponível. Os registros existentes foram preservados; tente recarregar para criar vínculos.'; }
            if (geracao !== state.geracao) return;
            try { agentes = await paginar(c, 'ltcat_agentes', 'id,grupo,nome', 'nome.asc', '&ativo=eq.true'); etapa2 = true; }
            catch (e) {
                if (geracao !== state.geracao) return;
                if (e.ambigua) throw e;
                aviso = [aviso, 'A estrutura da etapa 2 ainda não está ativa neste banco. O cadastro da etapa 1 continua disponível.'].filter(Boolean).join(' ');
            }
            if (geracao !== state.geracao) return;
            let medicoes = [];
            let medicoesCarregadas = true;
            if (etapa2 && rows.some(r => r && r.tipo === 'exposicao')) {
                try { medicoes = await paginar(c, 'ltcat_medicoes', '*', 'registro_id.asc'); }
                catch (e) {
                    if (geracao !== state.geracao) return;
                    if (e.ambigua) throw e;
                    medicoes = [];
                    medicoesCarregadas = false;
                    aviso = [aviso, 'Não foi possível carregar as medições técnicas gravadas. Os demais registros foram mantidos. Recarregue o módulo antes de salvar uma exposição já existente: a gravação substituiria o JSON do registro e poderia apagar medições preservadas em dados ou na tabela.'].filter(Boolean).join(' ');
                }
            }
            if (geracao !== state.geracao) return;
            const fase2 = detectarFase2(etapa2, rows, agentes, medicoes);
            rows.forEach(hidratarDados);
            mesclarMedicoes(rows, medicoes);
            if (etapa2 && !fase2) {
                aviso = [aviso, 'A migração da Fase 2 ainda não está ativa neste banco. Campos estendidos e importação em lote ficam ocultos para evitar erro ao salvar.'].filter(Boolean).join(' ');
            }
            state.acesso = acesso[0]; state.rows = rows; state.ghes = ghes; state.agentes = agentes; state.etapa2 = etapa2; state.fase2 = fase2; state.medicoesCarregadas = medicoesCarregadas; state.aviso = aviso; state.carregado = true;
        } catch (e) { if (geracao === state.geracao) { state.rows = []; state.acesso = null; state.erro = e.message; } }
        finally { if (geracao === state.geracao) { ocupado = false; render(); } }
    }
    function botao(acao, rotulo, extras = '') { return `<button type="button" class="db-filter-btn" data-ltcat="${acao}" ${extras}>${rotulo}</button>`; }
    function render() {
        if (!root) return;
        const listaAlertas = state.carregado ? alertas(state.rows, hoje()) : [];
        const visiveis = listaAlertas.slice(0, 30);
        const grupos = state.carregado ? porGheAgente(state.rows, state.ghes, state.agentes) : [];
        const opcoesStatus = state.etapa2 ? STATUS : STATUS_ETAPA1;
        const docsFiltro = state.rows.filter(r => r.tipo === 'documento');
        const ghesOpcoes = state.ghes.map(g => [String(g.id), String(g.id) + ' — ' + (g.nome || g.setor || '')]);
        const ghesIds = new Set(ghesOpcoes.map(([id]) => id));
        state.rows.forEach(r => {
            const id = texto(r.ghe_id);
            if (id && !ghesIds.has(id)) { ghesIds.add(id); ghesOpcoes.push([id, id]); }
        });
        const acoesTopo = [botao('guia', 'Como começar'), botao('recarregar', 'Recarregar', ocupado ? 'disabled' : '')];
        if (podeAdministrar(state.acesso)) acoesTopo.push(botao('acessos', 'Administrar acessos', ocupado ? 'disabled' : ''));
        if (state.acesso?.pode_editar) {
            acoesTopo.push(botao('novo', 'Novo registro', ocupado ? 'disabled' : ''));
            if (state.fase2) acoesTopo.push(botao('importar', 'Importar lote (prévia)', ocupado ? 'disabled' : ''));
        }
        if (state.rows.some(r => r.tipo === 'documento')) acoesTopo.push(botao('imprimir-dossie', 'Imprimir dossiê'));
        root.innerHTML = `<style>
#page-ltcat{max-width:100%;overflow-x:clip;box-sizing:border-box}#page-ltcat *,dialog.ltcat-dialog,dialog.ltcat-dialog *{box-sizing:border-box}#page-ltcat .ltcat-flex{display:flex;gap:12px;flex-wrap:wrap;align-items:center;min-width:0;max-width:100%}#page-ltcat .ltcat-card{padding:16px;margin:16px 0;border:1px solid var(--border);border-radius:10px;background:var(--bg-card,white);max-width:100%;min-width:0}#page-ltcat .ltcat-metric{flex:1 1 100%;min-width:0;padding:16px;border:1px solid var(--border);border-radius:8px}#page-ltcat .ltcat-metric b{display:block;font-size:26px;margin-top:8px}#page-ltcat .ltcat-item{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;border-bottom:1px solid var(--border);min-width:0}#page-ltcat .ltcat-item strong,#page-ltcat .ltcat-item span{overflow-wrap:anywhere}#page-ltcat input,#page-ltcat select,#page-ltcat textarea,#page-ltcat button,dialog.ltcat-dialog input,dialog.ltcat-dialog select,dialog.ltcat-dialog textarea,dialog.ltcat-dialog button{font-size:16px;max-width:100%}#page-ltcat [data-ltcat-busca],#page-ltcat [data-ltcat-filtro],#page-ltcat [data-ltcat-filtro-doc],#page-ltcat [data-ltcat-filtro-ghe]{flex:1 1 100%;min-width:0;width:100%;padding:10px;border:1px solid var(--border);border-radius:6px}#page-ltcat .ltcat-error{color:var(--danger,#b91c1c)}dialog.ltcat-dialog{width:min(820px,calc(100vw - 16px));max-width:100%;max-height:92vh;border:1px solid #cbd5e1;border-radius:12px;padding:16px;overflow:auto;overflow-x:hidden;color:#243449;background:white}dialog.ltcat-dialog .ltcat-secao{border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin:12px 0;min-width:0}dialog.ltcat-dialog .ltcat-secao h3{font-size:16px;margin:0 0 8px}dialog.ltcat-dialog .ltcat-atalhos{display:flex;flex-wrap:wrap;gap:8px;max-width:100%}dialog.ltcat-dialog .ltcat-a-conferir{border-color:#b45309;background:#fffbeb}
</style><div class="ltcat-flex"><h2 style="margin-right:auto">LTCAT · Central de gestão</h2>${acoesTopo.join('')}</div>
<div class="ltcat-card">Registros preparatórios para conferência técnica. Não constituem laudo assinado, aprovação de enquadramento ou envio ao eSocial. Campo vazio permanece como não informado e não indica ausência de exposição.</div>
${state.erro ? `<p role="alert" class="ltcat-error">${escapar(state.erro)}</p>` : ''}${state.aviso ? `<p role="status">${escapar(state.aviso)}</p>` : ''}
${!state.carregado ? (ocupado ? '<p role="status">Carregando registros...</p>' : '') : `
<section class="ltcat-card" aria-label="Alertas de gestão"><h3>Alertas</h3>${visiveis.length ? visiveis.map(a => `<button type="button" data-ltcat="editar" data-id="${escapar(a.id)}">${escapar(a.titulo)} — ${escapar(a.detalhe)}</button>`).join('') : '<p>Nenhum alerta nesta seleção.</p>'}${listaAlertas.length > visiveis.length ? `<p>Mais ${listaAlertas.length - visiveis.length} alertas. Use a busca para localizar o registro.</p>` : ''}</section>
<section class="ltcat-card" aria-label="Exposições por GHE e agente"><h3>Exposições por GHE e agente</h3>${grupos.length ? grupos.map(g => `<article class="ltcat-item"><strong>${escapar(g.ghe)}</strong><span>${escapar(g.agente)}</span><span>${g.quantidade} exposição(ões)</span><span>${g.semMedicao} medição(ões) não informada(s)</span>${g.qualitativas > 0 ? `<span>${g.qualitativas} qualitativa(s)</span>` : ''}</article>`).join('') : '<p>Nenhuma exposição em aberto. GHE ou agente vazio aparece como não informado.</p>'}</section>
<div class="ltcat-flex">${[['Documentos', state.rows.filter(r => r.tipo === 'documento' && aberto(r)).length], ['Exposições', state.rows.filter(r => r.tipo === 'exposicao' && aberto(r)).length], ['Pendências abertas', state.rows.filter(r => r.tipo === 'pendencia' && r.dados.conferida !== 'Sim' && aberto(r)).length], ['Pendências atrasadas', state.rows.filter(r => atrasada(r, hoje())).length]].map(([label, n]) => `<div class="ltcat-metric">${label}<b>${n}</b></div>`).join('')}</div>
<div class="ltcat-card"><div class="ltcat-flex">${Object.keys({ documento: 'Documentos', exposicao: 'Exposições', pendencia: 'Pendências' }).map(t => botao('aba', { documento: 'Documentos', exposicao: 'Exposições', pendencia: 'Pendências' }[t], `data-tipo="${t}" aria-pressed="${state.tipo === t}"`)).join('')}<span>${state.acesso.pode_editar ? 'Edição liberada' : 'Somente leitura'}</span></div>
<div class="ltcat-flex" style="margin:16px 0"><input aria-label="Buscar registros LTCAT" data-ltcat-busca placeholder="Buscar título, agente, GHE, local, função, código ou responsável" value="${escapar(state.consulta)}"><select aria-label="Filtrar situação" data-ltcat-filtro><option value="">Todas as situações</option>${opcoesStatus.map(s => `<option ${s === state.filtro ? 'selected' : ''}>${s}</option>`).join('')}</select><select aria-label="Filtrar documento" data-ltcat-filtro-doc><option value="">Todos os documentos</option>${docsFiltro.map(d => `<option value="${escapar(d.id)}" ${d.id === state.filtroDoc ? 'selected' : ''}>${escapar(d.titulo)}</option>`).join('')}</select><select aria-label="Filtrar GHE" data-ltcat-filtro-ghe><option value="">Todos os GHEs</option><option value="__sem_ghe__" ${state.filtroGhe === '__sem_ghe__' ? 'selected' : ''}>Sem GHE vinculado</option>${ghesOpcoes.map(([id, label]) => `<option value="${escapar(id)}" ${id === state.filtroGhe ? 'selected' : ''}>${escapar(label)}</option>`).join('')}</select></div><div data-ltcat-lista></div></div>`}`;
        root.onclick = evento;
        root.querySelector('[data-ltcat-busca]')?.addEventListener('input', e => { state.consulta = e.target.value; lista(); });
        root.querySelector('[data-ltcat-filtro]')?.addEventListener('change', e => { state.filtro = e.target.value; lista(); });
        root.querySelector('[data-ltcat-filtro-doc]')?.addEventListener('change', e => { state.filtroDoc = e.target.value; lista(); });
        root.querySelector('[data-ltcat-filtro-ghe]')?.addEventListener('change', e => { state.filtroGhe = e.target.value; lista(); });
        lista();
    }
    function lista() {
        const el = root?.querySelector('[data-ltcat-lista]'); if (!el) return;
        const mapaAgentes = new Map((state.agentes || []).filter(a => a && a.id).map(a => [String(a.id), a.nome || '']));
        const mapaGhes = new Map((state.ghes || []).filter(g => g && g.id != null).map(g => [String(g.id), g.nome || g.setor || '']));
        const termo = texto(state.consulta).toLocaleLowerCase('pt-BR');
        const rows = state.rows.filter(r => {
            if (r.tipo !== state.tipo) return false;
            if (state.filtro && r.status !== state.filtro) return false;
            if (state.filtroDoc) {
                const okDoc = r.tipo === 'documento' ? r.id === state.filtroDoc : r.documento_id === state.filtroDoc;
                if (!okDoc) return false;
            }
            if (state.filtroGhe === '__sem_ghe__') {
                if (texto(r.ghe_id)) return false;
            } else if (state.filtroGhe && String(r.ghe_id || '') !== state.filtroGhe) {
                return false;
            }
            if (!termo) return true;
            const d = r.dados || {};
            const gheId = texto(r.ghe_id);
            const agId = texto(r.agente_id);
            return [
                r.titulo, d.agente, agId, agId ? mapaAgentes.get(agId) : '',
                d.local, d.funcao, d.codigo, d.responsavel, d.responsavel_tecnico,
                gheId, gheId ? mapaGhes.get(gheId) : ''
            ].join(' ').toLocaleLowerCase('pt-BR').includes(termo);
        });
        el.innerHTML = rows.length ? `<div>${rows.map(r => `<article class="ltcat-item"><strong>${escapar(r.titulo)}</strong><span>Versão ${escapar(r.versao)}</span><span>${escapar(r.status)}</span><span>${escapar(r.prioridade)}</span><span>${r.tipo === 'pendencia' && r.dados.conferida === 'Sim' ? 'Conferência concluída' : pendencias(r).length + ' campos a conferir'}${atrasada(r, hoje()) ? ' · Atrasada' : ''}</span>${botao('editar', state.acesso?.pode_editar ? 'Abrir / editar' : 'Consultar', `data-id="${escapar(r.id)}"`)} ${botao('historico', 'Histórico', `data-id="${escapar(r.id)}"`)}${r.tipo === 'documento' ? ' ' + botao('imprimir-doc', 'Imprimir dossiê', `data-id="${escapar(r.id)}"`) : ''}</article>`).join('')}</div>` : '<p>Nenhum registro nesta seleção. Use Novo registro para começar.</p>';
    }
    function evento(e) {
        const b = e.target.closest('[data-ltcat]'); if (!b || b.disabled) return;
        const acao = b.dataset.ltcat;
        if (acao === 'recarregar') carregar();
        if (acao === 'aba') { state.tipo = b.dataset.tipo; render(); }
        if (acao === 'novo') editar(null);
        if (acao === 'editar') editar(state.rows.find(r => r.id === b.dataset.id));
        if (acao === 'historico') historico(b.dataset.id);
        if (acao === 'guia') guia();
        if (acao === 'acessos') telaAcessos();
        if (acao === 'importar') importarDialog();
        if (acao === 'imprimir-dossie') imprimirDossie();
        if (acao === 'imprimir-doc') imprimirDossie(b.dataset.id);
    }
    function sincronizarCargosDialog() {
        const wrap = dialog?.querySelector?.('[data-cargos-editor]');
        if (!wrap) return;
        const hidden = wrap.querySelector?.('input[name="cargos_funcoes_json"]');
        const linhasEls = wrap.querySelectorAll?.('[data-cargo-linha]');
        if (!hidden || !linhasEls) return;
        const avisoLegado = wrap.querySelector?.('[data-cargo-aviso-legado]');
        if (avisoLegado && !linhasEls.length) return;
        if (avisoLegado) avisoLegado.remove?.();
        const itens = [...linhasEls].map(linha => {
            const nome = texto(linha.querySelector?.('[data-cargo-nome]')?.value);
            const qtdRaw = linha.querySelector?.('[data-cargo-qtd]')?.value;
            const qtdTxt = typeof qtdRaw === 'string' ? qtdRaw.trim() : '';
            if (!nome) return null;
            if (qtdTxt === '') return { cargo: nome, quantidade: null };
            return { cargo: nome, quantidade: /^\d+$/.test(qtdTxt) ? Number(qtdTxt) : qtdTxt };
        }).filter(Boolean);
        hidden.value = itens.length ? JSON.stringify(itens) : '';
        if (editor) editor.dirty = true;
    }
    function inputDialog(e) {
        if (e?.target?.closest?.('[data-cargos-editor]')) sincronizarCargosDialog();
    }
    function abrirDialog(titulo, html) {
        if (!dialog) {
            dialog = document.createElement('dialog'); dialog.className = 'ltcat-dialog';
            document.body.appendChild(dialog);
            dialog.addEventListener('cancel', ev => { ev.preventDefault(); fechar(); });
            dialog.addEventListener('click', cliqueDialog);
            dialog.addEventListener('input', inputDialog);
        }
        if (dialog.open && !fechar()) return false;
        dialog.innerHTML = `<h2 style="font-size:22px;margin-top:0">${escapar(titulo)}</h2>${html}`;
        dialog.querySelectorAll('[data-fechar]').forEach(b => { b.onclick = fechar; });
        dialog.showModal(); return true;
    }
    function cliqueDialog(e) {
        const btnImp = e.target.closest('[data-ltcat="imprimir-doc"]');
        if (btnImp && !btnImp.disabled) {
            imprimirDossie(btnImp.dataset.id);
            return;
        }
        const btnAddCargo = e.target.closest('[data-cargo-adicionar]');
        if (btnAddCargo && !btnAddCargo.disabled) {
            const listaEl = dialog?.querySelector?.('[data-cargos-lista]');
            if (listaEl) {
                const avisoLegado = dialog?.querySelector?.('[data-cargo-aviso-legado]');
                if (avisoLegado) avisoLegado.remove?.();
                if (typeof listaEl.insertAdjacentHTML === 'function') {
                    listaEl.insertAdjacentHTML('beforeend', htmlLinhaCargo());
                } else if (document.createElement) {
                    const temp = document.createElement('div');
                    temp.innerHTML = htmlLinhaCargo();
                    if (temp.firstElementChild && listaEl.appendChild) listaEl.appendChild(temp.firstElementChild);
                }
                sincronizarCargosDialog();
            }
            return;
        }
        const btnRemCargo = e.target.closest('[data-cargo-remover]');
        if (btnRemCargo && !btnRemCargo.disabled) {
            const avisoLegado = dialog?.querySelector?.('[data-cargo-aviso-legado]');
            if (avisoLegado) avisoLegado.remove?.();
            const linha = btnRemCargo.closest?.('[data-cargo-linha]');
            if (linha && typeof linha.remove === 'function') linha.remove();
            sincronizarCargosDialog();
            return;
        }
        const foco = e.target.closest('[data-foco]');
        if (foco) {
            const nome = foco.dataset.foco || '';
            if (!/^[a-z0-9_]+$/i.test(nome)) return;
            const campoAlvo = nome === 'cargos_funcoes_json'
                ? (dialog.querySelector('[data-cargo-nome]') || dialog.querySelector(`[name="${nome}"]`))
                : dialog.querySelector(`[name="${nome}"]`);
            if (campoAlvo && campoAlvo.focus) { campoAlvo.focus(); if (campoAlvo.scrollIntoView) campoAlvo.scrollIntoView({ block: 'center' }); }
            return;
        }
        const navegar = e.target.closest('[data-navegar]');
        if (!navegar) return;
        const row = state.rows.find(r => r.id === navegar.dataset.navegar);
        if (row && fechar()) editar(row);
    }
    function fechar() {
        if (ocupado) return false;
        if (editor && editor.dirty && !window.confirm('Descartar as alterações não salvas deste registro?')) return false;
        dialog?.close(); editor = null; return true;
    }
    function campo(key, label, tipo = 'text', value = '', conferir = false) {
        const classe = conferir ? 'ltcat-a-conferir' : '';
        const estilo = 'display:block;width:100%;max-width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;font-size:16px';
        const controle = tipo === 'textarea'
            ? `<textarea rows="3" name="${key}" class="${classe}" style="${estilo}" maxlength="12000">${escapar(value)}</textarea>`
            : `<input type="${tipo}" name="${key}" class="${classe}" style="${estilo}" value="${escapar(value)}" ${tipo === 'date' || tipo === 'number' ? '' : 'maxlength="12000"'}>`;
        return `<label style="display:block;font-size:16px;margin:14px 0;max-width:100%">${escapar(label)}${controle}</label>`;
    }
    function select(key, label, options, value, conferir = false) {
        return `<label style="display:block;margin:14px 0;font-size:16px;max-width:100%">${escapar(label)}<select name="${escapar(key)}" class="${conferir ? 'ltcat-a-conferir' : ''}" style="display:block;width:100%;max-width:100%;padding:10px;font-size:16px;box-sizing:border-box">${options.map(([v, l]) => `<option value="${escapar(v)}" ${String(v) === String(value || '') ? 'selected' : ''}>${escapar(l)}</option>`).join('')}</select></label>`;
    }
    function htmlAgente(r) {
        const grupos = {};
        state.agentes.forEach(a => { (grupos[a.grupo] ||= []).push(a); });
        const gruposHtml = Object.keys(GRUPOS).filter(g => grupos[g]).map(g => `<optgroup label="${escapar(GRUPOS[g])}">${grupos[g].map(a => `<option value="${escapar(a.id)}" ${a.id === r.agente_id ? 'selected' : ''}>${escapar(a.nome)}</option>`).join('')}</optgroup>`).join('');
        const legado = texto(r.dados?.agente) && !r.agente_id ? `<p>Texto já gravado, preservado até a escolha na lista: ${escapar(r.dados.agente)}</p>` : '';
        const vazio = !state.agentes.length ? '<p>Catálogo de agentes vazio. O agente permanece não informado.</p>' : '';
        return `<label style="display:block;font-size:16px;margin:14px 0">Agente da lista controlada<select name="agente_id" class="${!r.agente_id && !texto(r.dados?.agente) ? 'ltcat-a-conferir' : ''}" style="display:block;width:100%;font-size:16px;padding:10px;box-sizing:border-box"><option value="">Não informado</option>${gruposHtml}</select></label>${legado}${vazio}<p>Não informado não significa ausência de exposição.</p>`;
    }
    function htmlLinhaCargo(item = { cargo: '', quantidade: null }) {
        const qtd = item && item.quantidade !== null && item.quantidade !== undefined && item.quantidade !== '' ? String(item.quantidade) : '';
        const estiloInput = 'padding:10px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;font-size:16px';
        return `<div data-cargo-linha style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0"><label style="flex:2 1 200px;font-size:16px;min-width:0">Cargo / função<input type="text" data-cargo-nome value="${escapar(item?.cargo || '')}" placeholder="Ex.: Operador de máquinas" style="display:block;width:100%;${estiloInput}" maxlength="300"></label><label style="flex:1 1 140px;font-size:16px;min-width:0">Quantidade exposta<input type="number" min="0" step="1" data-cargo-qtd value="${escapar(qtd)}" placeholder="Não informado" style="display:block;width:100%;${estiloInput}"></label><button type="button" class="db-filter-btn" data-cargo-remover>Remover</button></div>`;
    }
    function htmlCargosFuncoes(valorBruto) {
        const txt = texto(valorBruto);
        const normalizado = normalizarCargosFuncoes(txt);
        const legadoIncompativel = !!(txt && normalizado === null);
        const linhas = legadoIncompativel ? '' : (normalizado.length ? normalizado.map(htmlLinhaCargo).join('') : htmlLinhaCargo());
        const valorHidden = legadoIncompativel ? txt : serializarCargosFuncoes(normalizado);
        const avisoLegado = legadoIncompativel
            ? '<p data-cargo-aviso-legado style="color:#b45309;margin:6px 0">Formato JSON legado preservado sem conversão automática. Ele será mantido ao salvar, a menos que você adicione cargos/funções abaixo.</p>'
            : '';
        return `<div data-cargos-editor style="margin:14px 0"><div style="font-size:16px;margin-bottom:4px">Cargos e funções expostos</div><p style="margin:4px 0 8px;font-size:14px;color:#475569">Quantidade em branco permanece como não informado (nunca é convertida em zero).</p>${avisoLegado}<input type="hidden" name="cargos_funcoes_json" value="${escapar(valorHidden)}"><div data-cargos-lista>${linhas}</div><button type="button" class="db-filter-btn" data-cargo-adicionar>+ Adicionar cargo/função</button></div>`;
    }
    function htmlMedicao(r) {
        const dados = r && r.dados ? r.dados : {};
        if (r && r.id && state.medicoesCarregadas === false) {
            return `<section class="ltcat-secao"><h3>Medição técnica</h3><p role="alert">As medições gravadas não puderam ser carregadas. Recarregue o módulo antes de salvar esta exposição. A gravação agora substituiria o JSON do registro e poderia apagar medições já existentes.</p></section>`;
        }
        const camposMed = state.fase2 === false ? MEDICAO.filter(([k]) => !SET_FASE2.has(k)) : MEDICAO;
        const blocos = camposMed.map(([k, label, t]) => {
            if (k === 'medicao_parametro') return select('medicao_parametro', label, [['', 'Não informado'], ...PARAMETROS.map(p => [p, p])], dados.medicao_parametro || '');
            if (k === 'nivel_acao') return campo(k, label, 'text', dados[k] || '');
            if (k === 'limite_tolerancia') return campo(k, label, 'text', dados[k] || '');
            return campo(k, label, t || 'text', dados[k] || '', k === 'medicao_valor' && !valorMedicao(dados[k]));
        }).join('');
        return `<section class="ltcat-secao"><h3>Medição técnica</h3><p>Valor em branco, unidade em branco ou parâmetro vazio ficam como não informado. Isso não afirma ausência de exposição nem gera conclusão.${state.fase2 === false ? '' : ' Nível de ação e limite de tolerância são informados sem cálculo automático.'}</p>${blocos}</section>`;
    }
    function htmlFormulario(r) {
        const pode = state.acesso?.pode_editar === true;
        const faltam = new Set(pendencias(r));
        const ghes = state.ghes.map(g => [String(g.id), String(g.id) + ' — ' + (g.nome || g.setor || '')]);
        if (r.ghe_id && !ghes.some(([id]) => id === r.ghe_id)) ghes.push([r.ghe_id, r.ghe_id + ' (vínculo preservado; indisponível no catálogo)']);
        const docs = state.rows.filter(x => x.tipo === 'documento').map(d => [d.id, d.titulo]);
        if (r.documento_id && !docs.some(([id]) => id === r.documento_id)) docs.push([r.documento_id, 'Documento vinculado indisponível']);
        const situacoes = state.etapa2 ? [...STATUS] : [...STATUS_ETAPA1];
        if (r.status && !situacoes.includes(r.status)) situacoes.push(r.status);
        const atalhos = [...faltam].map(k => `<button type="button" data-foco="${escapar(k === 'agente' && state.etapa2 ? 'agente_id' : k)}">${escapar(rotuloCampo(k))}</button>`).join('');
        const secoes = SECOES[r.tipo].map(([titulo, chaves]) => {
            const chavesVisiveis = state.fase2 === false ? chaves.filter(k => !SET_FASE2.has(k)) : chaves;
            if (!chavesVisiveis.length) return '';
            return `<section class="ltcat-secao"><h3>${escapar(titulo)}</h3>${chavesVisiveis.map(k => {
                if (k === 'agente' && state.etapa2) return htmlAgente(r);
                if (k === 'cargos_funcoes_json') return htmlCargosFuncoes(r.dados[k] || '');
                const cfg = (CAMPOS[r.tipo].find(c => c[0] === k) || [k, k]);
                if (k === 'tipo_avaliacao') return select(k, cfg[1], [['', 'Não informado'], ['qualitativa', 'Qualitativa'], ['quantitativa', 'Quantitativa']], r.dados[k] || '');
                if (k === 'epi_eficaz') return select(k, cfg[1], [['', 'Não informado'], ['sim', 'Sim'], ['nao', 'Não'], ['na', 'Não aplicável']], r.dados[k] || '');
                if (k === 'epc_eficaz') return select(k, cfg[1], [['', 'Não informado'], ['sim', 'Sim'], ['nao', 'Não'], ['na', 'Não aplicável']], r.dados[k] || '');
                return campo(k, cfg[1], cfg[2] || 'text', r.dados[k] || '', faltam.has(k));
            }).join('')}</section>`;
        }).join('');
        const mesmos = state.rows.filter(x => x.tipo === r.tipo && x.id !== r.id).map(x => [x.id, x.titulo]);
        const btnImprimirDoc = r.id && r.tipo === 'documento' ? ` <button type="button" class="db-filter-btn" data-ltcat="imprimir-doc" data-id="${escapar(r.id)}">Imprimir dossiê</button>` : '';
        return `<form data-ltcat-form>${atalhos ? `<nav class="ltcat-atalhos" aria-label="Campos a conferir"><p>Campos a conferir</p>${atalhos}</nav>` : ''}${htmlDetalhe(r, state.rows)}<fieldset ${pode ? '' : 'disabled'} style="border:0;padding:0;min-width:0"><p>Dados não preenchidos permanecem como não informados. Nenhum enquadramento será calculado.</p><section class="ltcat-secao"><h3>Registro</h3>${campo('titulo', 'Título *', 'text', r.titulo, !texto(r.titulo))}${select('status', 'Situação documental', situacoes.map(s => [s, s]), r.status)}${select('prioridade', 'Prioridade', ['Baixa', 'Média', 'Alta'].map(s => [s, s]), r.prioridade)}${select('ghe_id', 'GHE do catálogo (opcional, somente vínculo)', [['', 'Não vinculado'], ...ghes], r.ghe_id || '')}${r.tipo !== 'documento' ? select('documento_id', 'Documento LTCAT relacionado (opcional)', [['', 'Não vinculado'], ...docs], r.documento_id || '') : ''}${state.etapa2 ? select('substitui_id', 'Substitui o registro (opcional)', [['', 'Não informado'], ...mesmos], r.substitui_id || '') : ''}<p>Justificativa obrigatória ao entrar ou sair de Revisão técnica e ao sair de uma versão aprovada.</p>${campo('justificativa', 'Justificativa da mudança de situação', 'textarea', '')}</section>${secoes}${r.tipo === 'exposicao' && state.etapa2 ? htmlMedicao(r) : ''}${r.tipo === 'pendencia' ? select('conferida', 'Conferência concluída?', [['Não', 'Não'], ['Sim', 'Sim — com critério e evidência']], r.dados.conferida || 'Não') : ''}<section class="ltcat-secao"><h3>Origem e observações</h3>${campo('origem', 'Documento / referência de origem', 'text', r.dados.origem || '', faltam.has('origem'))}${campo('pagina', 'Página de origem (opcional)', 'number', r.dados.pagina || '', faltam.has('pagina'))}${campo('link', 'Link do documento ou evidência (opcional)', 'url', r.dados.link || '', faltam.has('link'))}${campo('observacoes', 'Observações e justificativas', 'textarea', r.dados.observacoes || '')}</section><div role="alert" data-erro style="color:#b91c1c"></div>${pode ? '<button type="submit" class="db-filter-btn">Salvar registro</button>' : ''}</fieldset>${btnImprimirDoc} <button type="button" data-fechar class="db-filter-btn">Fechar / cancelar</button></form>`;
    }
    function hidratarDados(r) {
        if (!r || typeof r !== 'object') return r;
        r.dados = r.dados || {};
        CAMPOS_COLUNA_FASE2.forEach(k => {
            if (r.dados[k] == null && r[k] != null) {
                r.dados[k] = typeof r[k] === 'object' ? JSON.stringify(r[k]) : String(r[k]);
            } else if (typeof r.dados[k] === 'object' && r.dados[k] !== null) {
                r.dados[k] = JSON.stringify(r.dados[k]);
            }
        });
        return r;
    }
    function editar(row) {
        if (ocupado || !row && !state.acesso?.pode_editar) return;
        if (!row && ocupado) return;
        const r = hidratarDados(row ? JSON.parse(JSON.stringify(row)) : { tipo: state.tipo, titulo: '', status: 'Rascunho', prioridade: 'Média', ghe_id: '', documento_id: '', dados: {} });
        if (!abrirDialog(row ? 'Consultar / editar ' + { documento: 'documento', exposicao: 'exposição', pendencia: 'pendência' }[r.tipo] : 'Novo registro LTCAT', htmlFormulario(r))) return;
        editor = { row: r, dirty: false, geracao: state.geracao };
        dialog.querySelector('form').addEventListener('input', () => { if (editor) editor.dirty = true; });
        const link = linkSeguro(r.dados.link);
        if (link) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Abrir documento / evidência'; dialog.querySelector('form').prepend(a); }
        dialog.querySelector('form').onsubmit = salvar;
    }
    async function salvar(e) {
        e.preventDefault(); if (ocupado || !editor || editor.ambigua || !state.acesso?.pode_editar) return;
        const edit = editor, f = new FormData(e.target), old = edit.row;
        const dados = {};
        const chaves = [...CAMPOS[old.tipo].map(c => c[0]), 'origem', 'pagina', 'link', 'observacoes', ...(old.tipo === 'pendencia' ? ['conferida'] : [])];
        const bloquearSalvarExposicao = !!(state.etapa2 && old.tipo === 'exposicao' && old.id && state.medicoesCarregadas === false);
        if (bloquearSalvarExposicao) {
            const msgBloqueio = dialog.querySelector('[data-erro]');
            if (msgBloqueio) msgBloqueio.textContent = 'As medições técnicas não foram carregadas. Recarregue o módulo antes de salvar esta exposição, para não apagar valores já gravados.';
            return;
        }
        if (state.etapa2 && old.tipo === 'exposicao') chaves.push('medicao_valor', 'medicao_unidade', 'medicao_parametro', 'medicao_tecnica', 'medicao_instrumento', 'medicao_serie', 'medicao_certificado', 'medicao_validade', 'nivel_acao', 'limite_tolerancia');
        const ocultarFase2 = state.fase2 === false && typeof CAMPOS_COLUNA_FASE2 !== 'undefined' ? CAMPOS_COLUNA_FASE2 : null;
        chaves.forEach(k => {
            if (ocultarFase2 && ocultarFase2.includes(k)) return;
            dados[k] = texto(f.get(k));
        });
        if (state.etapa2 && old.tipo === 'exposicao') {
            if (texto(f.get('agente_id')) || texto(old.agente_id)) dados.agente = '';
            else dados.agente = texto(old.dados && old.dados.agente);
        }
        const r = { tipo: old.tipo, titulo: texto(f.get('titulo')), status: f.get('status'), prioridade: f.get('prioridade'), ghe_id: f.get('ghe_id') || null, documento_id: f.get('documento_id') || null, substitui_id: f.get('substitui_id') || null, agente_id: texto(f.get('agente_id')) || null, justificativa: texto(f.get('justificativa')), dados };
        const msg = dialog.querySelector('[data-erro]'); const erros = validar(r, old.id ? old : { novo: true });
        if (erros.length) { msg.textContent = erros.join(' '); return; }
        ocupado = true; e.target.querySelectorAll('button').forEach(b => { b.disabled = true; }); msg.textContent = 'Salvando...';
        let confirmado = false;
        try {
            const c = await contexto();
            if (edit.geracao !== c.geracao) throw Error('Sessão alterada. Reabra o módulo.');
            const result = await requisicao(c, 'rpc/salvar_ltcat_registro', { p_id: old.id || null, p_versao: old.id ? old.versao : null, p_registro: r });
            if (!result?.id || !Number.isInteger(result.versao)) { const erro = Error('Resposta de gravação não confirmada. Feche e recarregue antes de tentar novamente.'); erro.ambigua = true; throw erro; }
            confirmado = true;
            if (edit !== editor || c.geracao !== state.geracao) return;
            const regSalvo = typeof hidratarDados === 'function' ? hidratarDados(result) : result;
            state.rows = [regSalvo, ...state.rows.filter(x => x.id !== regSalvo.id)]; editor = null; dialog.close();
        } catch (err) { if (edit === editor) { edit.ambigua = !!err.ambigua; msg.textContent = confirmado ? 'Registro gravado. Recarregue para confirmar a lista.' : err.message; } }
        finally {
            if (edit.geracao === state.geracao) {
                ocupado = false;
                if (edit === editor && dialog?.open) e.target.querySelectorAll('button').forEach(b => { b.disabled = b.type === 'submit' && edit.ambigua; });
                else if (confirmado) render();
            }
        }
    }
    async function historico(id) {
        const g = state.geracao;
        if (!abrirDialog('Histórico do registro', '<p data-historico>Carregando...</p><button type="button" data-fechar>Fechar</button>')) return;
        const alvo = dialog.querySelector('[data-historico]');
        try {
            const c = await contexto(); const h = await paginar(c, 'ltcat_historico', '*', 'id.asc', '&registro_id=eq.' + encodeURIComponent(id));
            if (g !== state.geracao || !alvo.isConnected) return;
            const eventos = h.filter(x => x.registro_id === id).sort((a, b) => b.versao - a.versao);
            alvo.innerHTML = htmlHistorico(eventos);
        } catch (err) { if (g === state.geracao && alvo.isConnected) alvo.textContent = err.message; }
    }
    async function telaAcessos() {
        if (!podeAdministrar(state.acesso) || ocupado) return;
        if (!abrirDialog('Acessos do LTCAT', '<p data-acessos>Carregando...</p><button type="button" data-fechar>Fechar</button>')) return;
        const alvo = dialog.querySelector('[data-acessos]');
        try {
            const c = await contexto();
            const lista = await requisicao(c, 'rpc/listar_ltcat_acessos', {});
            if (!alvo.isConnected) return;
            alvo.innerHTML = htmlAcessos(lista);
            const form = alvo.querySelector('[data-conceder]');
            form.onsubmit = async ev => {
                ev.preventDefault();
                const erro = alvo.querySelector('[data-erro-acesso]');
                const uid = texto(new FormData(form).get('usuario'));
                const papel = new FormData(form).get('papel');
                if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid)) { erro.textContent = 'Informe o UID completo da conta Auth.'; return; }
                try {
                    const ctx = await contexto();
                    await requisicao(ctx, 'rpc/conceder_ltcat_acesso', { p_usuario: uid, p_papel: papel });
                    dialog.close(); await telaAcessos();
                } catch (err) { erro.textContent = err.message; }
            };
            alvo.querySelectorAll('[data-revogar]').forEach(b => { b.onclick = async () => {
                const erro = alvo.querySelector('[data-erro-acesso]');
                try {
                    const ctx = await contexto();
                    await requisicao(ctx, 'rpc/revogar_ltcat_acesso', { p_usuario: b.dataset.revogar });
                    dialog.close(); await telaAcessos();
                } catch (err) { erro.textContent = err.message; }
            }; });
        } catch (err) { if (alvo.isConnected) alvo.textContent = err.message; }
    }
    function guia() {
        abrirDialog('Como começar o LTCAT', `<ol style="line-height:1.9;font-size:16px"><li>Em Documentos, preencha identificação, datas e referência. A revisão programada alimenta os alertas.</li><li>Em Exposições, vincule o GHE existente e escolha o agente na lista, quando a etapa 2 estiver ativa.</li><li>Medição sem valor fica como não informado. Isso não significa ausência de exposição.</li><li>Em Pendências, descreva a dúvida, o responsável, o prazo, o critério e a evidência.</li><li>Use os atalhos dos campos a conferir para ir direto ao ponto.</li><li>A situação Aprovado ou Substituído exige a migração da etapa 2 e justificativa ao sair de uma versão aprovada ou ao passar por Revisão técnica.</li><li>O histórico mostra o que mudou, quem alterou, quando e a versão. Não exibe o JSON cru.</li><li>Use Importar lote para carregar dados saneados (sem CPF nem texto genérico SGG) via prévia dry-run. Sempre grava como Rascunho.</li><li>Tipo de avaliação qualitativa suprime o alerta de medição não informada, pois não requer medição quantitativa.</li></ol><p>Upload, importação de PDF e laudo assinado continuam fora desta entrega.</p><button type="button" data-fechar>Entendi</button>`);
    }

    // ── Importador assistido (prévia / dry-run) ──────────────────────

    function gerarHash(str) {
        const s = String(str == null ? '' : str);
        let h1 = 5381, h2 = 2166136261;
        for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            h1 = ((h1 << 5) + h1 + c) >>> 0;
            h2 = Math.imul(h2 ^ c, 16777619) >>> 0;
        }
        return 'imp_' + h1.toString(36) + '_' + h2.toString(36);
    }

    function pilotoG08G27(opcoes) {
        const base = {
            documento: {
                tipo: 'documento',
                titulo: 'LTCAT — G08 e G27 (piloto saneado)',
                status: 'Rascunho',
                prioridade: 'Média',
                dados: {
                    empresa_razao: 'Consórcio COP',
                    empresa_cnae: '00.000-0',
                    empresa_grau_risco: 'Grau 1',
                    tipo_avaliacao: 'quantitativa',
                    responsavel_tecnico: 'Responsável técnico',
                    registro_profissional: 'XXXXXX/D',
                    origem_pagina: '1',
                    origem_item: 'piloto-doc',
                    importacao_hash: gerarHash('piloto-g08-g27-doc')
                }
            },
            exposicoes: [
                {
                    tipo: 'exposicao',
                    titulo: 'Exposição G08 — Ruído ocupacional',
                    ghe_id: 'G08',
                    agente_id: 'fisico-ruido',
                    dados: {
                        local: 'Área de máquinas',
                        funcao: 'Operador de máquinas',
                        descricao: 'Atividade contínua em área com fontes de ruído',
                        fonte: 'Máquinas industriais',
                        via: 'Auditiva',
                        frequencia: '8h/dia',
                        data_avaliacao: hoje(),
                        tipo_avaliacao: 'quantitativa',
                        metodologia: 'Medição com dosímetro',
                        resultado: '101,33 dB(A)',
                        unidade: 'dB(A)',
                        criterio: 'NHO-01',
                        controles: 'EPI (protetor auricular)',
                        epi_eficaz: 'sim',
                        epc_eficaz: 'sim',
                        medicao_valor: '101.33',
                        medicao_unidade: 'dB(A)',
                        medicao_parametro: 'NHO-01',
                        medicao_tecnica: 'Dosimetria',
                        medicao_instrumento: 'Inlite DOSEMAX',
                        medicao_serie: '22051301601B',
                        medicao_certificado: '',
                        medicao_validade: '',
                        nivel_acao: '',
                        limite_tolerancia: '85 dB(A)',
                        origem_pagina: 'G08-01',
                        origem_item: 'item-1',
                        importacao_hash: gerarHash('piloto-g08-ruido')
                    }
                },
                {
                    tipo: 'exposicao',
                    titulo: 'Exposição G27 — Vibração de corpo inteiro',
                    ghe_id: 'G27',
                    agente_id: 'fisico-vibracao',
                    dados: {
                        local: 'Área de veículos',
                        funcao: 'Motorista profissional',
                        descricao: 'Operação de veículos em terreno irregular',
                        fonte: 'Veículos sobre piso irregular',
                        via: 'Corpo inteiro',
                        frequencia: '4h/dia',
                        data_avaliacao: hoje(),
                        tipo_avaliacao: 'qualitativa',
                        metodologia: 'Avaliação qualitativa',
                        resultado: '',
                        unidade: '',
                        criterio: 'NR-15',
                        controles: 'Suspensão do assento',
                        epi_eficaz: 'na',
                        epc_eficaz: 'sim',
                        medicao_valor: '',
                        medicao_unidade: '',
                        medicao_parametro: '',
                        medicao_tecnica: '',
                        medicao_instrumento: '',
                        medicao_serie: '',
                        medicao_certificado: '',
                        medicao_validade: '',
                        nivel_acao: '',
                        limite_tolerancia: '',
                        origem_pagina: 'G27-03',
                        origem_item: 'item-2',
                        importacao_hash: gerarHash('piloto-g27-vibracao')
                    }
                }
            ]
        };
        if (opcoes && opcoes.incluirPendencias) {
            base.pendencias = [
                {
                    tipo: 'pendencia',
                    titulo: 'Conferir certificado de calibração do dosímetro (G08)',
                    prioridade: 'Alta',
                    ghe_id: 'G08',
                    dados: {
                        descricao: 'Verificar número e validade do certificado de calibração do dosímetro utilizado na avaliação de ruído.',
                        responsavel: 'Engenharia de Segurança',
                        prazo: somarDias(hoje(), 15),
                        criterio: 'Certificado vigente emitido por laboratório acreditado na data da avaliação.',
                        evidencia: '',
                        conferida: 'Não',
                        origem_pagina: 'G08-01',
                        origem_item: 'pend-1',
                        importacao_hash: gerarHash('piloto-g08-pendencia-calibracao')
                    }
                },
                {
                    tipo: 'pendencia',
                    titulo: 'Confirmar avaliação quantitativa de vibração VCI (G27)',
                    prioridade: 'Média',
                    ghe_id: 'G27',
                    dados: {
                        descricao: 'Programar medição quantitativa de vibração de corpo inteiro com acelerômetro triaxial.',
                        responsavel: 'Higiene Ocupacional',
                        prazo: somarDias(hoje(), 30),
                        criterio: 'Relatório técnico de ensaio conforme NHO-09.',
                        evidencia: '',
                        conferida: 'Não',
                        origem_pagina: 'G27-03',
                        origem_item: 'pend-2',
                        importacao_hash: gerarHash('piloto-g27-pendencia-vci')
                    }
                }
            ];
        }
        return base;
    }

    function pilotoComPendencias() {
        return pilotoG08G27({ incluirPendencias: true });
    }

    function prepararPreviaImportacao(payload, rowsExistentes, agentes, gheCatalogo) {
        const erros = [];
        const duplicatas = [];
        const itens = [];
        if (!payload || typeof payload !== 'object' || !payload.documento || payload.documento.tipo !== 'documento') {
            return { ok: false, erros: ['O objeto deve conter um documento com tipo = "documento".'], duplicatas, itens, documento: null, exposicoes: [], pendencias: [] };
        }
        if (payload.exposicoes !== undefined && !Array.isArray(payload.exposicoes)) {
            return { ok: false, erros: ['O campo exposicoes deve ser uma lista.'], duplicatas, itens, documento: null, exposicoes: [], pendencias: [] };
        }
        if (payload.pendencias !== undefined && !Array.isArray(payload.pendencias)) {
            return { ok: false, erros: ['O campo pendencias deve ser uma lista.'], duplicatas, itens, documento: null, exposicoes: [], pendencias: [] };
        }
        const hashesExistentes = new Set();
        (rowsExistentes || []).forEach(r => {
            const hCol = texto(r && r.importacao_hash);
            const hDados = texto(r && r.dados && r.dados.importacao_hash);
            if (hCol) hashesExistentes.add(hCol);
            if (hDados) hashesExistentes.add(hDados);
        });
        const hashesNoLote = new Set();
        const catalogoAgentes = Array.isArray(agentes) ? agentes : [];
        const catalogoGhes = Array.isArray(gheCatalogo) ? gheCatalogo : [];

        const docOrigem = payload.documento;
        const docDadosOrigem = docOrigem.dados && typeof docOrigem.dados === 'object' ? docOrigem.dados : {};
        const docHash = texto(docDadosOrigem.importacao_hash) || texto(docOrigem.importacao_hash) || gerarHash('doc|' + texto(docOrigem.titulo) + '|' + JSON.stringify(docDadosOrigem));
        if (hashesExistentes.has(docHash)) {
            const msg = 'Duplicidade: já existe registro com o mesmo importacao_hash (' + docHash + ').';
            erros.push(msg);
            duplicatas.push({ label: 'Documento', hash: docHash, motivo: 'existente' });
        }
        hashesNoLote.add(docHash);

        const chavesDoc = [...CAMPOS.documento.map(c => c[0]), 'origem', 'pagina', 'link', 'observacoes'];
        const dadosDoc = {};
        chavesDoc.forEach(k => {
            const v = docDadosOrigem[k];
            dadosDoc[k] = typeof v === 'object' && v !== null ? JSON.stringify(v) : texto(v);
        });
        dadosDoc.importacao_hash = docHash;
        const gheIdDoc = texto(docOrigem.ghe_id);
        if (gheIdDoc && !catalogoGhes.some(g => g && String(g.id) === gheIdDoc)) {
            erros.push('Documento: ghe_id fora do catálogo de GHEs (' + gheIdDoc + ').');
        }
        const rDoc = {
            tipo: 'documento',
            titulo: texto(docOrigem.titulo),
            status: 'Rascunho',
            prioridade: ['Baixa', 'Média', 'Alta'].includes(docOrigem.prioridade) ? docOrigem.prioridade : 'Média',
            ghe_id: gheIdDoc || null,
            documento_id: null,
            agente_id: null,
            justificativa: 'Importação via prévia Fase 2',
            dados: dadosDoc
        };
        const errosDoc = validar(rDoc, { novo: true });
        errosDoc.forEach(m => erros.push('Documento: ' + m));
        itens.push({ label: 'Documento', titulo: rDoc.titulo, pagina: dadosDoc.origem_pagina || '-', item: dadosDoc.origem_item || '-', hash: docHash });

        const chavesExp = [...CAMPOS.exposicao.map(c => c[0]), 'origem', 'pagina', 'link', 'observacoes', 'medicao_valor', 'medicao_unidade', 'medicao_parametro', 'medicao_tecnica', 'medicao_instrumento', 'medicao_serie', 'medicao_certificado', 'medicao_validade', 'nivel_acao', 'limite_tolerancia'];
        const rExps = [];
        (payload.exposicoes || []).forEach((exp, i) => {
            const label = 'Exposição ' + (i + 1);
            if (!exp || typeof exp !== 'object' || (exp.tipo && exp.tipo !== 'exposicao')) {
                erros.push(label + ': tipo inválido (esperado "exposicao").');
                return;
            }
            const expDadosOrigem = exp.dados && typeof exp.dados === 'object' ? exp.dados : {};
            const expHash = texto(expDadosOrigem.importacao_hash) || texto(exp.importacao_hash) || gerarHash('exp|' + i + '|' + docHash + '|' + texto(exp.titulo) + '|' + texto(exp.ghe_id) + '|' + texto(exp.agente_id) + '|' + JSON.stringify(expDadosOrigem));
            if (hashesExistentes.has(expHash)) {
                erros.push('Duplicidade em ' + label + ': já existe registro com o mesmo importacao_hash (' + expHash + ').');
                duplicatas.push({ label, hash: expHash, motivo: 'existente' });
            } else if (hashesNoLote.has(expHash)) {
                erros.push('Duplicidade no lote em ' + label + ': importacao_hash repetido (' + expHash + ').');
                duplicatas.push({ label, hash: expHash, motivo: 'lote' });
            }
            hashesNoLote.add(expHash);

            let agenteId = texto(exp.agente_id);
            const agenteTexto = texto(expDadosOrigem.agente);
            if (!agenteId && agenteTexto && catalogoAgentes.length) {
                const alvoNorm = agenteTexto.toLocaleLowerCase('pt-BR');
                const encontrado = catalogoAgentes.find(a => a.id === agenteTexto || texto(a.nome).toLocaleLowerCase('pt-BR') === alvoNorm);
                if (encontrado) agenteId = encontrado.id;
            }
            if (agenteId && !catalogoAgentes.some(a => a && a.id === agenteId)) {
                erros.push(label + ': agente_id fora da lista controlada (' + agenteId + ').');
            }
            if (!agenteId && agenteTexto) {
                erros.push(label + ': informe agente_id da lista controlada (agente em texto livre não é aceito pelo banco).');
            }
            const gheId = texto(exp.ghe_id);
            if (gheId && !catalogoGhes.some(g => g && String(g.id) === gheId)) {
                erros.push(label + ': ghe_id fora do catálogo de GHEs (' + gheId + ').');
            }

            const dadosExp = {};
            chavesExp.forEach(k => {
                const v = expDadosOrigem[k];
                dadosExp[k] = typeof v === 'object' && v !== null ? JSON.stringify(v) : texto(v);
            });
            dadosExp.importacao_hash = expHash;
            if (agenteId) dadosExp.agente = '';

            const rExp = {
                tipo: 'exposicao',
                titulo: texto(exp.titulo),
                status: 'Rascunho',
                prioridade: ['Baixa', 'Média', 'Alta'].includes(exp.prioridade) ? exp.prioridade : 'Média',
                ghe_id: gheId || null,
                documento_id: null,
                agente_id: agenteId || null,
                justificativa: 'Importação via prévia Fase 2',
                dados: dadosExp
            };
            const errosExp = validar(rExp, { novo: true });
            errosExp.forEach(m => erros.push(label + ': ' + m));
            rExps.push(rExp);
            itens.push({ label, titulo: rExp.titulo, pagina: dadosExp.origem_pagina || '-', item: dadosExp.origem_item || '-', hash: expHash });
        });

        const chavesPend = [...CAMPOS.pendencia.map(c => c[0]), 'origem', 'pagina', 'link', 'observacoes', 'conferida', 'importacao_hash', 'origem_pagina', 'origem_item'];
        const rPends = [];
        (payload.pendencias || []).forEach((pend, i) => {
            const label = 'Pendência ' + (i + 1);
            if (!pend || typeof pend !== 'object' || (pend.tipo && pend.tipo !== 'pendencia')) {
                erros.push(label + ': tipo inválido (esperado "pendencia").');
                return;
            }
            const pendDadosOrigem = pend.dados && typeof pend.dados === 'object' ? pend.dados : {};
            const pendHash = texto(pendDadosOrigem.importacao_hash) || texto(pend.importacao_hash) || gerarHash('pend|' + i + '|' + docHash + '|' + texto(pend.titulo) + '|' + texto(pend.ghe_id) + '|' + JSON.stringify(pendDadosOrigem));
            if (hashesExistentes.has(pendHash)) {
                erros.push('Duplicidade em ' + label + ': já existe registro com o mesmo importacao_hash (' + pendHash + ').');
                duplicatas.push({ label, hash: pendHash, motivo: 'existente' });
            } else if (hashesNoLote.has(pendHash)) {
                erros.push('Duplicidade no lote em ' + label + ': importacao_hash repetido (' + pendHash + ').');
                duplicatas.push({ label, hash: pendHash, motivo: 'lote' });
            }
            hashesNoLote.add(pendHash);

            const gheId = texto(pend.ghe_id);
            if (gheId && !catalogoGhes.some(g => g && String(g.id) === gheId)) {
                erros.push(label + ': ghe_id fora do catálogo de GHEs (' + gheId + ').');
            }

            const dadosPend = {};
            chavesPend.forEach(k => {
                const v = pendDadosOrigem[k];
                dadosPend[k] = typeof v === 'object' && v !== null ? JSON.stringify(v) : texto(v);
            });
            if (!dadosPend.conferida) dadosPend.conferida = 'Não';
            dadosPend.importacao_hash = pendHash;

            const rPend = {
                tipo: 'pendencia',
                titulo: texto(pend.titulo),
                status: 'Rascunho',
                prioridade: ['Baixa', 'Média', 'Alta'].includes(pend.prioridade) ? pend.prioridade : 'Média',
                ghe_id: gheId || null,
                documento_id: null,
                agente_id: null,
                justificativa: 'Importação via prévia Fase 2',
                dados: dadosPend
            };
            const errosPend = validar(rPend, { novo: true });
            errosPend.forEach(m => erros.push(label + ': ' + m));
            rPends.push(rPend);
            itens.push({ label, titulo: rPend.titulo, pagina: dadosPend.origem_pagina || '-', item: dadosPend.origem_item || '-', hash: pendHash });
        });

        return { ok: erros.length === 0, erros, duplicatas, itens, documento: rDoc, exposicoes: rExps, pendencias: rPends };
    }

    function importarDialog() {
        if (ocupado || !state.acesso?.pode_editar || state.fase2 === false) return;
        const html = `<p>Cole abaixo um JSON estruturado com um objeto contendo <code>documento</code> e opcionalmente <code>exposicoes</code> e <code>pendencias</code> (listas). O registro é sempre gravado como <strong>Rascunho</strong>.</p>
            <textarea id="ltcat-import-json" rows="12" style="display:block;width:100%;box-sizing:border-box;font-size:13px;font-family:monospace" placeholder='{"documento":{"tipo":"documento","titulo":"...","dados":{...}},"exposicoes":[{"tipo":"exposicao","titulo":"...","agente_id":"fisico-ruido","dados":{...}}],"pendencias":[{"tipo":"pendencia","titulo":"...","dados":{...}}]}'></textarea>
            <div class="ltcat-flex" style="margin-top:12px">
                <button type="button" data-ltcat="importar-piloto">Carregar piloto saneado (G08 e G27)</button>
                <button type="button" data-ltcat="importar-piloto-pendencias">Carregar piloto + pendências</button>
                <button type="button" data-ltcat="importar-previa">Executar prévia</button>
                <button type="button" data-ltcat="importar-gravar" disabled style="opacity:0.5">Gravar registros</button>
            </div>
            <p id="ltcat-import-resultado" style="margin-top:12px"></p>
            <button type="button" data-fechar class="db-filter-btn">Fechar</button>`;
        if (!abrirDialog('Importar lote (prévia)', html)) return;
        const campoJson = dialog.querySelector('#ltcat-import-json');
        const alvo = dialog.querySelector('#ltcat-import-resultado');
        const btnPrevia = dialog.querySelector('[data-ltcat="importar-previa"]');
        const btnGravar = dialog.querySelector('[data-ltcat="importar-gravar"]');
        const btnPiloto = dialog.querySelector('[data-ltcat="importar-piloto"]');
        const btnPilotoPend = dialog.querySelector('[data-ltcat="importar-piloto-pendencias"]');
        let previewData = null;
        let enviando = false;

        function atualizarBotaoGravar() {
            const pode = !enviando && !!(previewData && previewData.ok);
            btnGravar.disabled = !pode;
            btnGravar.style.opacity = pode ? '1' : '0.5';
        }
        function bloquearEdicao(bloqueado) {
            if (campoJson) { campoJson.disabled = !!bloqueado; campoJson.readOnly = !!bloqueado; }
            btnPrevia.disabled = !!bloqueado;
            btnPiloto.disabled = !!bloqueado;
            if (btnPilotoPend) btnPilotoPend.disabled = !!bloqueado;
        }
        function invalidarPrevia() {
            if (enviando) return;
            previewData = null;
            atualizarBotaoGravar();
        }
        function hashDoRegistro(r) {
            return texto(r && r.importacao_hash) || texto(r && r.dados && r.dados.importacao_hash);
        }
        campoJson?.addEventListener?.('input', invalidarPrevia);
        btnPiloto.onclick = () => {
            if (enviando) return;
            campoJson.value = JSON.stringify(pilotoG08G27(), null, 2);
            invalidarPrevia();
        };
        if (btnPilotoPend) {
            btnPilotoPend.onclick = () => {
                if (enviando) return;
                campoJson.value = JSON.stringify(pilotoComPendencias(), null, 2);
                invalidarPrevia();
            };
        }
        btnPrevia.onclick = async () => {
            if (enviando) return;
            invalidarPrevia();
            let payload;
            try { payload = JSON.parse(campoJson.value); }
            catch (_) { alvo.innerHTML = '<span style="color:#b91c1c">JSON inválido.</span>'; return; }
            const previa = prepararPreviaImportacao(payload, state.rows, state.agentes, state.ghes);
            if (!previa.ok) {
                alvo.innerHTML = '<span style="color:#b91c1c">' + previa.erros.map(escapar).join('<br>') + '</span>';
                return;
            }
            alvo.innerHTML = '<strong>Prévia (' + previa.itens.length + ' registro(s)):</strong><br><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="text-align:left;border:1px solid #e2e8f0;padding:4px">Tipo</th><th style="text-align:left;border:1px solid #e2e8f0;padding:4px">Título</th><th style="text-align:left;border:1px solid #e2e8f0;padding:4px">Página</th><th style="text-align:left;border:1px solid #e2e8f0;padding:4px">Item</th><th style="text-align:left;border:1px solid #e2e8f0;padding:4px">Hash</th></tr></thead><tbody>' + previa.itens.map(p => '<tr><td style="border:1px solid #e2e8f0;padding:4px">' + escapar(p.label) + '</td><td style="border:1px solid #e2e8f0;padding:4px">' + escapar(p.titulo) + '</td><td style="border:1px solid #e2e8f0;padding:4px">' + escapar(p.pagina) + '</td><td style="border:1px solid #e2e8f0;padding:4px">' + escapar(p.item) + '</td><td style="border:1px solid #e2e8f0;padding:4px">' + escapar(p.hash) + '</td></tr>').join('') + '</tbody></table>';
            previewData = previa;
            atualizarBotaoGravar();
        };
        btnGravar.onclick = async () => {
            if (enviando || !previewData || !previewData.ok || !state.acesso?.pode_editar) return;
            enviando = true;
            // Cópia imutável: alterações externas na prévia durante o envio não afetam este lote.
            const lote = JSON.parse(JSON.stringify({ documento: previewData.documento, exposicoes: previewData.exposicoes || [], pendencias: previewData.pendencias || [] }));
            btnGravar.disabled = true; btnGravar.style.opacity = '0.5'; btnGravar.textContent = 'Gravando...';
            bloquearEdicao(true);
            let gravados = 0, reutilizados = 0;
            try {
                const c = await contexto();
                // Retomada segura: relê a lista atual para reaproveitar registros já gravados pelo hash.
                const existentes = await paginar(c, 'ltcat_registros', '*', 'id.asc');
                const porHash = new Map();
                (Array.isArray(existentes) ? existentes : []).forEach(r => {
                    const h = hashDoRegistro(r);
                    if (!h) return;
                    if (!porHash.has(h)) porHash.set(h, []);
                    porHash.get(h).push(r);
                });
                const descreverConflitoExposicao = (exp, expHash, conflito) => {
                    const motivo = conflito.tipo !== 'exposicao'
                        ? 'registro do tipo "' + (conflito.tipo || 'desconhecido') + '"'
                        : 'exposição vinculada a outro documento (' + (conflito.documento_id || 'sem documento') + ')';
                    return 'Conflito de vínculo/hash na exposição "' + (exp.titulo || expHash) + '" (' + expHash + '): ' + motivo + '.';
                };
                const descreverConflitoPendencia = (pend, pendHash, conflito) => {
                    const motivo = conflito.tipo !== 'pendencia'
                        ? 'registro do tipo "' + (conflito.tipo || 'desconhecido') + '"'
                        : 'pendência vinculada a outro documento (' + (conflito.documento_id || 'sem documento') + ')';
                    return 'Conflito de vínculo/hash na pendência "' + (pend.titulo || pendHash) + '" (' + pendHash + '): ' + motivo + '.';
                };
                const docHash = texto(lote.documento?.dados?.importacao_hash);
                const docsComHash = docHash ? (porHash.get(docHash) || []) : [];
                const docConflito = docsComHash.find(r => r.tipo !== 'documento' || !r.id);
                if (docConflito) {
                    throw new Error('Conflito de importacao_hash no documento (' + docHash + '): já existe registro do tipo "' + (docConflito.tipo || 'desconhecido') + '".');
                }
                if (docsComHash.length > 1) {
                    throw new Error('Conflito de importacao_hash no documento (' + docHash + '): múltiplos registros encontrados.');
                }
                let docId = docsComHash[0]?.id || null;
                // Valida conflitos de tipo/vínculo das exposições e pendências antes de gravar novos registros.
                for (const exp of lote.exposicoes) {
                    const expHash = texto(exp?.dados?.importacao_hash);
                    const expsComHash = expHash ? (porHash.get(expHash) || []) : [];
                    const expConflito = expsComHash.find(r => r.tipo !== 'exposicao' || !docId || r.documento_id !== docId);
                    if (expConflito) throw new Error(descreverConflitoExposicao(exp, expHash, expConflito));
                }
                for (const pend of lote.pendencias) {
                    const pendHash = texto(pend?.dados?.importacao_hash);
                    const pendsComHash = pendHash ? (porHash.get(pendHash) || []) : [];
                    const pendConflito = pendsComHash.find(r => r.tipo !== 'pendencia' || !docId || r.documento_id !== docId);
                    if (pendConflito) throw new Error(descreverConflitoPendencia(pend, pendHash, pendConflito));
                }
                if (docId) {
                    reutilizados++;
                } else {
                    const resultDoc = await requisicao(c, 'rpc/salvar_ltcat_registro', { p_id: null, p_versao: null, p_registro: lote.documento });
                    if (!resultDoc?.id) throw new Error('Falha ao gravar documento da importação.');
                    docId = resultDoc.id;
                    gravados++;
                    if (docHash) porHash.set(docHash, [{ id: docId, tipo: 'documento', importacao_hash: docHash }]);
                }
                for (const exp of lote.exposicoes) {
                    const expHash = texto(exp?.dados?.importacao_hash);
                    const expsComHash = expHash ? (porHash.get(expHash) || []) : [];
                    if (expsComHash.length) {
                        const expConflito = expsComHash.find(r => r.tipo !== 'exposicao' || r.documento_id !== docId);
                        if (expConflito) throw new Error(descreverConflitoExposicao(exp, expHash, expConflito));
                        reutilizados++;
                        continue;
                    }
                    const rExp = { ...exp, documento_id: docId };
                    const resultExp = await requisicao(c, 'rpc/salvar_ltcat_registro', { p_id: null, p_versao: null, p_registro: rExp });
                    if (!resultExp?.id) throw new Error('Falha ao gravar exposição da importação: ' + exp.titulo);
                    gravados++;
                    if (expHash) porHash.set(expHash, [{ id: resultExp.id, tipo: 'exposicao', documento_id: docId, importacao_hash: expHash }]);
                }
                for (const pend of lote.pendencias) {
                    const pendHash = texto(pend?.dados?.importacao_hash);
                    const pendsComHash = pendHash ? (porHash.get(pendHash) || []) : [];
                    if (pendsComHash.length) {
                        const pendConflito = pendsComHash.find(r => r.tipo !== 'pendencia' || r.documento_id !== docId);
                        if (pendConflito) throw new Error(descreverConflitoPendencia(pend, pendHash, pendConflito));
                        reutilizados++;
                        continue;
                    }
                    const rPend = { ...pend, documento_id: docId };
                    const resultPend = await requisicao(c, 'rpc/salvar_ltcat_registro', { p_id: null, p_versao: null, p_registro: rPend });
                    if (!resultPend?.id) throw new Error('Falha ao gravar pendência da importação: ' + pend.titulo);
                    gravados++;
                    if (pendHash) porHash.set(pendHash, [{ id: resultPend.id, tipo: 'pendencia', documento_id: docId, importacao_hash: pendHash }]);
                }
                const resumo = 'Importação concluída: ' + gravados + ' registro(s) gravado(s)' + (reutilizados ? ' e ' + reutilizados + ' já existente(s) reutilizado(s)' : '') + ' como Rascunho.';
                alvo.innerHTML = '<strong style="color:#15803d">' + escapar(resumo) + '</strong>';
                btnGravar.textContent = 'Concluído';
                previewData = null;
                state.carregado = false; render(); await carregar();
            } catch (err) { alvo.innerHTML = '<span style="color:#b91c1c">Erro: ' + escapar(err.message) + '</span>'; btnGravar.textContent = 'Gravar registros'; }
            finally {
                enviando = false;
                bloquearEdicao(false);
                if (btnGravar.textContent === 'Concluído') { btnGravar.disabled = true; btnGravar.style.opacity = '1'; }
                else atualizarBotaoGravar();
            }
        };
    }

    // ── Impressão consolidada (Dossiê Técnico A4) ─────────────────────

    function rotuloSimNaoNa(v) {
        const t = texto(v).toLowerCase();
        if (t === 'sim') return 'Sim';
        if (t === 'nao' || t === 'não') return 'Não';
        if (t === 'na') return 'Não aplicável';
        return texto(v) || 'não informado';
    }

    function rotuloTipoAvaliacao(v) {
        const t = texto(v).toLowerCase();
        if (t === 'quantitativa') return 'Quantitativa';
        if (t === 'qualitativa') return 'Qualitativa';
        return texto(v) || 'não informado';
    }

    function formatarCargosFuncoesDossie(valor) {
        const txt = texto(valor);
        if (!txt) return 'não informado';
        const lista = normalizarCargosFuncoes(txt);
        if (Array.isArray(lista)) {
            if (!lista.length) return 'não informado';
            return lista.map(item => item.cargo + ' (quantidade: ' + (item.quantidade === null ? 'não informado' : String(item.quantidade)) + ')').join('; ');
        }
        try {
            const obj = JSON.parse(txt);
            if (obj && typeof obj === 'object') {
                const partes = Object.entries(obj).map(([k, v]) => k + ': ' + (v == null || v === '' ? 'não informado' : typeof v === 'object' ? 'estrutura legada' : String(v)));
                return partes.length ? partes.join('; ') : 'não informado';
            }
        } catch (_) { /* texto inválido */ }
        return 'formato legado a conferir';
    }

    function htmlDossie(docs, rows, ghes, agentes, agora) {
        const listaDocs = Array.isArray(docs) ? docs : [];
        const listaRows = Array.isArray(rows) ? rows : [];
        const instante = texto(agora) || new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date());
        const mapaGhes = new Map((Array.isArray(ghes) ? ghes : []).filter(g => g && g.id != null).map(g => [String(g.id), texto(g.nome || g.setor)]));
        const mapaAgentes = new Map((Array.isArray(agentes) ? agentes : []).filter(a => a && a.id).map(a => [String(a.id), a]));
        const nomeGheLegivel = idBruto => {
            const id = texto(idBruto);
            if (!id) return 'não informado';
            const nome = mapaGhes.get(id);
            if (!nome) return id;
            return nome.startsWith(id) ? nome : id + ' — ' + nome;
        };
        const nomeAgenteLegivel = ex => {
            const agId = texto(ex && ex.agente_id);
            const ag = agId ? mapaAgentes.get(agId) : null;
            const grupoCod = texto(ag?.grupo) || texto(ex?.grupo_agente) || texto(ex?.dados?.grupo_agente);
            const grupoNome = grupoCod ? (GRUPOS[grupoCod] || grupoCod) : '';
            const nomeBase = texto(ag?.nome) || texto(ex?.dados?.agente) || agId;
            if (!nomeBase) return 'não informado';
            return grupoNome ? nomeBase + ' (' + grupoNome + ')' : nomeBase;
        };
        const lerCampo = (reg, k) => texto(reg?.dados?.[k] !== undefined ? reg.dados[k] : reg?.[k]);

        const secoes = listaDocs.map((doc, idx) => {
            const exps = listaRows.filter(r => r && r.tipo === 'exposicao' && r.documento_id === doc.id);
            const expsHtml = exps.length ? exps.map(ex => {
                const vMed = valorMedicao(lerCampo(ex, 'medicao_valor'));
                const uMed = lerCampo(ex, 'medicao_unidade');
                const medRotulo = vMed ? (vMed + (uMed ? ' ' + uMed : '')) : 'não informado';
                const resInf = lerCampo(ex, 'resultado');
                const resUnid = lerCampo(ex, 'unidade');
                const resRotulo = resInf ? (resInf + (resUnid ? ' (' + resUnid + ')' : '')) : 'não informado';
                const codAgOrigem = lerCampo(ex, 'codigo_agente_origem');
                const origemRef = lerCampo(ex, 'origem') || lerCampo(ex, 'origem_item') || 'não informado';
                const paginaRef = lerCampo(ex, 'pagina') || lerCampo(ex, 'origem_pagina') || 'não informado';
                const hashEx = lerCampo(ex, 'importacao_hash');
                return `<article class="ltcat-dossie-card"><h3>${escapar(ex.titulo)}</h3>` +
                    `<p><strong>Situação:</strong> ${escapar(ex.status || 'não informado')} · <strong>Versão:</strong> ${escapar(ex.versao || 1)} · <strong>Tipo de avaliação:</strong> ${escapar(rotuloTipoAvaliacao(lerCampo(ex, 'tipo_avaliacao')))}</p>` +
                    `<p><strong>GHE:</strong> ${escapar(nomeGheLegivel(ex.ghe_id))} · <strong>Agente / Grupo:</strong> ${escapar(nomeAgenteLegivel(ex))}${codAgOrigem ? ' · <strong>Código de origem:</strong> ' + escapar(codAgOrigem) : ''}</p>` +
                    `<p><strong>Ambiente / frente:</strong> ${escapar(lerCampo(ex, 'local') || 'não informado')} · <strong>Unidade local:</strong> ${escapar(lerCampo(ex, 'unidade_local') || 'não informado')} · <strong>Descrição do ambiente:</strong> ${escapar(lerCampo(ex, 'ambiente_descricao') || 'não informado')}</p>` +
                    `<p><strong>Função:</strong> ${escapar(lerCampo(ex, 'funcao') || 'não informado')} · <strong>Descrição da atividade:</strong> ${escapar(lerCampo(ex, 'descricao') || 'não informado')}</p>` +
                    `<p><strong>Cargos e funções expostos:</strong> ${escapar(formatarCargosFuncoesDossie(lerCampo(ex, 'cargos_funcoes_json')))}</p>` +
                    `<p><strong>Fonte:</strong> ${escapar(lerCampo(ex, 'fonte') || 'não informado')} · <strong>Via:</strong> ${escapar(lerCampo(ex, 'via') || 'não informado')} · <strong>Frequência:</strong> ${escapar(lerCampo(ex, 'frequencia') || 'não informado')} · <strong>Data da avaliação:</strong> ${escapar(lerCampo(ex, 'data_avaliacao') || 'não informado')}</p>` +
                    `<p><strong>Metodologia:</strong> ${escapar(lerCampo(ex, 'metodologia') || 'não informado')} · <strong>Critério:</strong> ${escapar(lerCampo(ex, 'criterio') || 'não informado')} · <strong>Resultado informado:</strong> ${escapar(resRotulo)}</p>` +
                    `<p><strong>Medição:</strong> ${escapar(medRotulo)} · <strong>Parâmetro:</strong> ${escapar(lerCampo(ex, 'medicao_parametro') || 'não informado')} · <strong>Técnica:</strong> ${escapar(lerCampo(ex, 'medicao_tecnica') || 'não informado')} · <strong>Instrumento:</strong> ${escapar(lerCampo(ex, 'medicao_instrumento') || 'não informado')} · <strong>Série:</strong> ${escapar(lerCampo(ex, 'medicao_serie') || 'não informado')} · <strong>Certificado:</strong> ${escapar(lerCampo(ex, 'medicao_certificado') || 'não informado')} · <strong>Validade da calibração:</strong> ${escapar(lerCampo(ex, 'medicao_validade') || 'não informado')}</p>` +
                    `<p><strong>Nível de ação:</strong> ${escapar(lerCampo(ex, 'nivel_acao') || 'não informado')} · <strong>Limite de tolerância:</strong> ${escapar(lerCampo(ex, 'limite_tolerancia') || 'não informado')}</p>` +
                    `<p><strong>EPI eficaz:</strong> ${escapar(rotuloSimNaoNa(lerCampo(ex, 'epi_eficaz')))} · <strong>EPC eficaz:</strong> ${escapar(rotuloSimNaoNa(lerCampo(ex, 'epc_eficaz')))} · <strong>Controles:</strong> ${escapar(lerCampo(ex, 'controles') || 'não informado')}</p>` +
                    `<p><strong>Danos à saúde:</strong> ${escapar(lerCampo(ex, 'danos_saude') || 'não informado')} · <strong>Números CAS:</strong> ${escapar(lerCampo(ex, 'cas_utilizados') || 'não informado')}</p>` +
                    `<p><strong>Origem:</strong> ${escapar(origemRef)} · <strong>Página:</strong> ${escapar(paginaRef)}${hashEx ? ' · <small>Hash: ' + escapar(hashEx) + '</small>' : ''}</p>` +
                    `</article>`;
            }).join('') : '<p>Nenhuma exposição vinculada.</p>';

            const pends = listaRows.filter(r => r && r.tipo === 'pendencia' && r.documento_id === doc.id);
            const pendsHtml = pends.length ? pends.map(p => {
                const dp = p.dados || {};
                const conferida = dp.conferida === 'Sim' ? 'Sim' : 'Não';
                return `<article class="ltcat-dossie-card"><h3>${escapar(p.titulo)}</h3>` +
                    `<p><strong>Situação:</strong> ${escapar(p.status || 'não informado')} · <strong>Prioridade:</strong> ${escapar(p.prioridade || 'não informado')} · <strong>Conferência concluída:</strong> ${escapar(conferida)}${p.ghe_id ? ' · <strong>GHE:</strong> ' + escapar(nomeGheLegivel(p.ghe_id)) : ''}</p>` +
                    `<p><strong>Responsável:</strong> ${escapar(texto(dp.responsavel) || 'não informado')} · <strong>Prazo:</strong> ${escapar(texto(dp.prazo) || 'não informado')}</p>` +
                    `<p><strong>Descrição:</strong> ${escapar(texto(dp.descricao) || 'não informado')}</p>` +
                    `<p><strong>Critério:</strong> ${escapar(texto(dp.criterio) || 'não informado')}</p>` +
                    `<p><strong>Evidência:</strong> ${escapar(texto(dp.evidencia) || 'não informado')}</p>` +
                    `</article>`;
            }).join('') : '<p>Nenhuma pendência vinculada.</p>';

            const conclusoes = [
                ['Aposentadoria', lerCampo(doc, 'conclusao_aposentadoria')],
                ['GFIP', lerCampo(doc, 'conclusao_gfip')],
                ['FAE', lerCampo(doc, 'conclusao_fae')],
                ['Periculosidade', lerCampo(doc, 'conclusao_periculosidade')],
                ['Insalubridade', lerCampo(doc, 'conclusao_insalubridade')]
            ].filter(([, v]) => !!v);
            const conclusoesHtml = conclusoes.length
                ? '<p><strong>Conclusões:</strong> ' + conclusoes.map(([rotulo, v]) => escapar(rotulo) + ': ' + escapar(v)).join('; ') + '</p>'
                : '';

            return `<section class="ltcat-doc-secao" style="page-break-before:${idx ? 'always' : 'auto'};margin:20px 0">` +
                `<div class="ltcat-aviso-institucional">DOSSIÊ PREPARATÓRIO DE CONFERÊNCIA TÉCNICA — Não constitui laudo LTCAT assinado, enquadramento legal automático ou envio ao eSocial. Campos não exibidos ou marcados como não informado não indicam ausência de exposição.</div>` +
                `<h1 style="font-size:20px;margin:12px 0 6px">${escapar(doc.titulo)}</h1>` +
                `<p><strong>Situação:</strong> ${escapar(doc.status)} · <strong>Prioridade:</strong> ${escapar(doc.prioridade)} · <strong>Versão:</strong> ${escapar(doc.versao || 1)} · <strong>Gerado em:</strong> ${escapar(instante)}</p>` +
                `<p><strong>Código:</strong> ${escapar(lerCampo(doc, 'codigo') || 'não informado')} · <strong>Revisão:</strong> ${escapar(lerCampo(doc, 'revisao') || 'não informado')}${doc.ghe_id ? ' · <strong>GHE:</strong> ' + escapar(nomeGheLegivel(doc.ghe_id)) : ''}</p>` +
                `<p><strong>Datas — Avaliação:</strong> ${escapar(lerCampo(doc, 'data_avaliacao') || 'não informado')} · <strong>Elaboração:</strong> ${escapar(lerCampo(doc, 'data_elaboracao') || 'não informado')} · <strong>Emissão:</strong> ${escapar(lerCampo(doc, 'data_emissao') || 'não informado')} · <strong>Revisão programada:</strong> ${escapar(lerCampo(doc, 'revisao_programada') || 'não informado')}</p>` +
                `<p><strong>Responsável técnico:</strong> ${escapar(lerCampo(doc, 'responsavel_tecnico') || 'não informado')} · <strong>Registro profissional:</strong> ${escapar(lerCampo(doc, 'registro_profissional') || 'não informado')}</p>` +
                `<p><strong>Abrangência:</strong> ${escapar(lerCampo(doc, 'abrangencia') || 'não informado')}</p>` +
                `<p><strong>Empresa:</strong> ${escapar(lerCampo(doc, 'empresa_razao') || 'não informado')} · <strong>CNPJ:</strong> ${escapar(lerCampo(doc, 'empresa_cnpj') || 'não informado')} · <strong>CNAE:</strong> ${escapar(lerCampo(doc, 'empresa_cnae') || 'não informado')} · <strong>Grau de risco:</strong> ${escapar(lerCampo(doc, 'empresa_grau_risco') || 'não informado')}</p>` +
                `<p><strong>Responsáveis pela empresa:</strong> ${escapar(lerCampo(doc, 'responsaveis_empresa') || 'não informado')} · <strong>Tipo de avaliação:</strong> ${escapar(rotuloTipoAvaliacao(lerCampo(doc, 'tipo_avaliacao')))}</p>` +
                conclusoesHtml +
                `<h2>Exposições (${exps.length})</h2>${expsHtml}` +
                `<h2>Pendências (${pends.length})</h2>${pendsHtml}` +
                `</section>`;
        }).join('');

        return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Dossiê LTCAT — ' + escapar(listaDocs.map(d => d.titulo).join(', ')) + '</title><style>@page{size:A4;margin:14mm}body{font-family:system-ui,-apple-system,sans-serif;max-width:900px;margin:0 auto;padding:16px;color:#1a1a2e;font-size:13px;line-height:1.45}.ltcat-doc-secao+.ltcat-doc-secao{page-break-before:always;break-before:page}.ltcat-aviso-institucional{padding:10px 12px;border:2px solid #92400e;background:#fffbeb;color:#78350f;border-radius:6px;font-weight:700;margin-bottom:12px}.ltcat-dossie-card{margin:10px 0;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;page-break-inside:avoid;break-inside:avoid}.ltcat-dossie-card h3{font-size:15px;margin:0 0 6px}.ltcat-dossie-card p{margin:4px 0}h2{font-size:17px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin:16px 0 8px}</style></head><body>' + secoes + '</body></html>';
    }

    function imprimirDossie(docIdEspecifico) {
        if (!state.rows.length) return;
        const idAlvo = texto(docIdEspecifico) || texto(state.filtroDoc);
        const docs = idAlvo
            ? state.rows.filter(r => r.tipo === 'documento' && r.id === idAlvo)
            : state.rows.filter(r => r.tipo === 'documento' && aberto(r));
        if (!docs.length) {
            alert(idAlvo ? 'Documento LTCAT selecionado não encontrado para impressão.' : 'Nenhum documento LTCAT em aberto para imprimir.');
            return;
        }
        const agora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date());
        const html = htmlDossie(docs, state.rows, state.ghes, state.agentes, agora);
        if (typeof abrirDocumentoHtmlParaImpressao === 'function') abrirDocumentoHtmlParaImpressao(html, 'Dossie_LTCAT_' + agora.replace(/[\/\s:]/g, '-'));
    }
    window.renderLtcatPanel = async function () {
        root = document.getElementById('page-ltcat'); if (!root) return;
        if (!authSubscription && window.sbAuth?.auth?.onAuthStateChange) {
            authSubscription = window.sbAuth.auth.onAuthStateChange((event, session) => {
                const uid = session?.user?.id || null;
                if (event === 'SIGNED_OUT' || uid !== state.uid) {
                    limpar(); state.uid = uid;
                    if (!uid) state.erro = mensagemSemSessao();
                    render();
                    const geracao = state.geracao;
                    if (uid) Promise.resolve().then(() => { if (geracao === state.geracao) return carregar(); });
                }
            });
        }
        await carregar();
    };
})(window);
