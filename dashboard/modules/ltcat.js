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
            ['abrangencia', 'Abrangência e locais avaliados', 'textarea']
        ],
        exposicao: [
            ['local', 'Ambiente / frente de serviço'], ['funcao', 'Função / atividade'],
            ['descricao', 'Descrição real da atividade', 'textarea'], ['agente', 'Agente / fator identificado'],
            ['fonte', 'Fonte geradora'], ['via', 'Via de exposição'], ['frequencia', 'Frequência e duração'],
            ['data_avaliacao', 'Data da avaliação', 'date'], ['metodologia', 'Metodologia / procedimento'],
            ['resultado', 'Resultado informado (sem cálculo automático)'], ['unidade', 'Unidade / parâmetro avaliado'],
            ['criterio', 'Critério e referência utilizados', 'textarea'], ['controles', 'Medidas de controle e evidências', 'textarea']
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
            ['Abrangência', ['abrangencia']]
        ],
        exposicao: [
            ['Ambiente e atividade', ['local', 'funcao', 'descricao']],
            ['Agente e trajetória', ['agente', 'fonte', 'via', 'frequencia']],
            ['Avaliação informada', ['data_avaliacao', 'metodologia', 'resultado', 'unidade', 'criterio', 'controles']]
        ],
        pendencia: [['Conferência', ['descricao', 'responsavel', 'prazo', 'criterio', 'evidencia']]]
    };
    const MEDICAO = [
        ['medicao_valor', 'Valor numérico'], ['medicao_unidade', 'Unidade'], ['medicao_parametro', 'Parâmetro / critério'],
        ['medicao_tecnica', 'Técnica'], ['medicao_instrumento', 'Instrumento'], ['medicao_serie', 'Número de série'],
        ['medicao_certificado', 'Certificado de calibração'], ['medicao_validade', 'Validade da calibração', 'date']
    ];
    const ROTULOS = { titulo: 'Título', status: 'Situação', prioridade: 'Prioridade', ghe_id: 'GHE', documento_id: 'Documento vinculado', substitui_id: 'Substitui', agente_id: 'Agente da lista', grupo_agente: 'Grupo do agente', origem: 'Documento / referência de origem', pagina: 'Página de origem', link: 'Link', observacoes: 'Observações e justificativas', conferida: 'Conferência concluída' };
    const IGNORAR_DIFF = new Set(['id', 'versao', 'criado_em', 'atualizado_em', 'criado_por', 'atualizado_por', 'dados']);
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
        if (r.tipo === 'pendencia' && d.conferida === 'Sim' && (!texto(d.evidencia) || !texto(d.criterio))) erros.push('Para concluir a conferência, informe critério e evidência.');
        const medido = valorMedicao(d.medicao_valor);
        if (medido && !/^-?\d+([.,]\d+)?$/.test(medido)) erros.push('O valor da medição precisa ser numérico. Deixe em branco para não informado.');
        if (texto(d.medicao_parametro) && !PARAMETROS.includes(d.medicao_parametro)) erros.push('Escolha um parâmetro da lista ou deixe como não informado.');
        if (texto(d.medicao_unidade).length > 40 || texto(d.medicao_tecnica).length > 200 || texto(d.medicao_instrumento).length > 200 || texto(d.medicao_serie).length > 120 || texto(d.medicao_certificado).length > 120) erros.push('Há texto de medição longo demais.');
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
            if (r.tipo === 'exposicao' && !valorMedicao(d.medicao_valor)) saida.push({ id: r.id, tipo: 'medicao', titulo: 'Medição não informada', detalhe: r.titulo + ' — não significa ausência de exposição' });
            if (texto(d.medicao_validade) && d.medicao_validade < data) saida.push({ id: r.id, tipo: 'calibracao_vencida', titulo: 'Calibração vencida', detalhe: r.titulo });
            if (texto(d.medicao_validade) && texto(d.data_avaliacao) && d.medicao_validade < d.data_avaliacao) saida.push({ id: r.id, tipo: 'calibracao_anterior', titulo: 'Calibração anterior à avaliação', detalhe: r.titulo });
            const faltam = pendencias(r);
            if (faltam.length) saida.push({ id: r.id, tipo: 'nao_informado', titulo: 'Campos críticos não informados', detalhe: r.titulo + ': ' + faltam.map(rotuloCampo).join(', ') });
        });
        return saida;
    }
    function porGheAgente(rows, ghes) {
        const nomes = new Map((ghes || []).map(g => [String(g.id), g.nome || g.setor || String(g.id)]));
        const mapa = new Map();
        (rows || []).filter(r => r.tipo === 'exposicao' && aberto(r)).forEach(r => {
            const gheId = r.ghe_id || '';
            const agente = texto(r.dados?.agente) || texto(r.agente_id);
            const chave = (gheId || 'não informado') + '|' + (agente || 'não informado');
            if (!mapa.has(chave)) mapa.set(chave, { ghe: gheId ? (nomes.get(String(gheId)) || gheId) : 'não informado', agente: agente || 'não informado', quantidade: 0, semMedicao: 0 });
            const item = mapa.get(chave);
            item.quantidade += 1;
            if (!valorMedicao(r.dados?.medicao_valor)) item.semMedicao += 1;
        });
        return [...mapa.values()];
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
    window.LtcatCore = Object.freeze({ validar, pendencias, linkSeguro, atrasada, transicao, alertas, diffSnapshot, htmlHistorico, htmlDetalhe, htmlAcessos, vinculos, medicaoRotulo, porGheAgente, podeAdministrar, MATRIZ, PARAMETROS });
    const state = { tipo: 'documento', rows: [], ghes: [], agentes: [], consulta: '', filtro: '', geracao: 0, uid: null, acesso: null, carregado: false, erro: '', aviso: '', etapa2: false };
    let root, dialog, ocupado = false, editor = null, authSubscription = null;
    function limpar() {
        ocupado = false;
        state.consulta = ''; state.filtro = ''; state.tipo = 'documento'; state.erro = ''; state.aviso = '';
        state.geracao++; state.rows = []; state.ghes = []; state.agentes = []; state.uid = null; state.acesso = null; state.carregado = false; state.etapa2 = false;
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
            state.acesso = acesso[0]; state.rows = rows; state.ghes = ghes; state.agentes = agentes; state.etapa2 = etapa2; state.aviso = aviso; state.carregado = true;
        } catch (e) { if (geracao === state.geracao) { state.rows = []; state.acesso = null; state.erro = e.message; } }
        finally { if (geracao === state.geracao) { ocupado = false; render(); } }
    }
    function botao(acao, rotulo, extras = '') { return `<button type="button" class="db-filter-btn" data-ltcat="${acao}" ${extras}>${rotulo}</button>`; }
    function render() {
        if (!root) return;
        const listaAlertas = state.carregado ? alertas(state.rows, hoje()) : [];
        const visiveis = listaAlertas.slice(0, 30);
        const grupos = state.carregado ? porGheAgente(state.rows, state.ghes) : [];
        const opcoesStatus = state.etapa2 ? STATUS : STATUS_ETAPA1;
        root.innerHTML = `<style>
#page-ltcat{max-width:100%;overflow-x:clip;box-sizing:border-box}#page-ltcat *,dialog.ltcat-dialog,dialog.ltcat-dialog *{box-sizing:border-box}#page-ltcat .ltcat-flex{display:flex;gap:12px;flex-wrap:wrap;align-items:center;min-width:0;max-width:100%}#page-ltcat .ltcat-card{padding:16px;margin:16px 0;border:1px solid var(--border);border-radius:10px;background:var(--bg-card,white);max-width:100%;min-width:0}#page-ltcat .ltcat-metric{flex:1 1 100%;min-width:0;padding:16px;border:1px solid var(--border);border-radius:8px}#page-ltcat .ltcat-metric b{display:block;font-size:26px;margin-top:8px}#page-ltcat .ltcat-item{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;border-bottom:1px solid var(--border);min-width:0}#page-ltcat .ltcat-item strong,#page-ltcat .ltcat-item span{overflow-wrap:anywhere}#page-ltcat input,#page-ltcat select,#page-ltcat textarea,#page-ltcat button,dialog.ltcat-dialog input,dialog.ltcat-dialog select,dialog.ltcat-dialog textarea,dialog.ltcat-dialog button{font-size:16px;max-width:100%}#page-ltcat [data-ltcat-busca],#page-ltcat [data-ltcat-filtro]{flex:1 1 100%;min-width:0;width:100%;padding:10px;border:1px solid var(--border);border-radius:6px}#page-ltcat .ltcat-error{color:var(--danger,#b91c1c)}dialog.ltcat-dialog{width:min(820px,calc(100vw - 16px));max-width:100%;max-height:92vh;border:1px solid #cbd5e1;border-radius:12px;padding:16px;overflow:auto;overflow-x:hidden;color:#243449;background:white}dialog.ltcat-dialog .ltcat-secao{border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin:12px 0;min-width:0}dialog.ltcat-dialog .ltcat-secao h3{font-size:16px;margin:0 0 8px}dialog.ltcat-dialog .ltcat-atalhos{display:flex;flex-wrap:wrap;gap:8px;max-width:100%}dialog.ltcat-dialog .ltcat-a-conferir{border-color:#b45309;background:#fffbeb}
</style><div class="ltcat-flex"><h2 style="margin-right:auto">LTCAT · Central de gestão</h2>${botao('guia', 'Como começar')}${botao('recarregar', 'Recarregar', ocupado ? 'disabled' : '')}${podeAdministrar(state.acesso) ? botao('acessos', 'Administrar acessos', ocupado ? 'disabled' : '') : ''}${botao('novo', 'Novo registro', !state.carregado || !state.acesso?.pode_editar || ocupado ? 'disabled' : '')}</div>
<div class="ltcat-card">Registros preparatórios para conferência técnica. Não constituem laudo assinado, aprovação de enquadramento ou envio ao eSocial. Campo vazio permanece como não informado e não indica ausência de exposição.</div>
${state.erro ? `<p role="alert" class="ltcat-error">${escapar(state.erro)}</p>` : ''}${state.aviso ? `<p role="status">${escapar(state.aviso)}</p>` : ''}
${!state.carregado ? (ocupado ? '<p role="status">Carregando registros...</p>' : '') : `
<section class="ltcat-card" aria-label="Alertas de gestão"><h3>Alertas</h3>${visiveis.length ? visiveis.map(a => `<button type="button" data-ltcat="editar" data-id="${escapar(a.id)}">${escapar(a.titulo)} — ${escapar(a.detalhe)}</button>`).join('') : '<p>Nenhum alerta nesta seleção.</p>'}${listaAlertas.length > visiveis.length ? `<p>Mais ${listaAlertas.length - visiveis.length} alertas. Use a busca para localizar o registro.</p>` : ''}</section>
<section class="ltcat-card" aria-label="Exposições por GHE e agente"><h3>Exposições por GHE e agente</h3>${grupos.length ? grupos.map(g => `<article class="ltcat-item"><strong>${escapar(g.ghe)}</strong><span>${escapar(g.agente)}</span><span>${g.quantidade} exposição(ões)</span><span>${g.semMedicao} medição(ões) não informada(s)</span></article>`).join('') : '<p>Nenhuma exposição em aberto. GHE ou agente vazio aparece como não informado.</p>'}</section>
<div class="ltcat-flex">${[['Documentos', state.rows.filter(r => r.tipo === 'documento' && aberto(r)).length], ['Exposições', state.rows.filter(r => r.tipo === 'exposicao' && aberto(r)).length], ['Pendências abertas', state.rows.filter(r => r.tipo === 'pendencia' && r.dados.conferida !== 'Sim' && aberto(r)).length], ['Pendências atrasadas', state.rows.filter(r => atrasada(r, hoje())).length]].map(([label, n]) => `<div class="ltcat-metric">${label}<b>${n}</b></div>`).join('')}</div>
<div class="ltcat-card"><div class="ltcat-flex">${Object.keys({ documento: 'Documentos', exposicao: 'Exposições', pendencia: 'Pendências' }).map(t => botao('aba', { documento: 'Documentos', exposicao: 'Exposições', pendencia: 'Pendências' }[t], `data-tipo="${t}" aria-pressed="${state.tipo === t}"`)).join('')}<span>${state.acesso.pode_editar ? 'Edição liberada' : 'Somente leitura'}</span></div>
<div class="ltcat-flex" style="margin:16px 0"><input aria-label="Buscar registros LTCAT" data-ltcat-busca placeholder="Buscar título, agente ou local" value="${escapar(state.consulta)}"><select aria-label="Filtrar situação" data-ltcat-filtro><option value="">Todas as situações</option>${opcoesStatus.map(s => `<option ${s === state.filtro ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div data-ltcat-lista></div></div>`}`;
        root.onclick = evento;
        root.querySelector('[data-ltcat-busca]')?.addEventListener('input', e => { state.consulta = e.target.value; lista(); });
        root.querySelector('[data-ltcat-filtro]')?.addEventListener('change', e => { state.filtro = e.target.value; lista(); });
        lista();
    }
    function lista() {
        const el = root?.querySelector('[data-ltcat-lista]'); if (!el) return;
        const rows = state.rows.filter(r => r.tipo === state.tipo && (!state.filtro || r.status === state.filtro) && [r.titulo, r.dados?.agente, r.dados?.local].join(' ').toLocaleLowerCase('pt-BR').includes(state.consulta.toLocaleLowerCase('pt-BR')));
        el.innerHTML = rows.length ? `<div>${rows.map(r => `<article class="ltcat-item"><strong>${escapar(r.titulo)}</strong><span>Versão ${escapar(r.versao)}</span><span>${escapar(r.status)}</span><span>${escapar(r.prioridade)}</span><span>${r.tipo === 'pendencia' && r.dados.conferida === 'Sim' ? 'Conferência concluída' : pendencias(r).length + ' campos a conferir'}${atrasada(r, hoje()) ? ' · Atrasada' : ''}</span>${botao('editar', state.acesso?.pode_editar ? 'Abrir / editar' : 'Consultar', `data-id="${escapar(r.id)}"`)} ${botao('historico', 'Histórico', `data-id="${escapar(r.id)}"`)}</article>`).join('')}</div>` : '<p>Nenhum registro nesta seleção. Use Novo registro para começar.</p>';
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
    }
    function abrirDialog(titulo, html) {
        if (!dialog) {
            dialog = document.createElement('dialog'); dialog.className = 'ltcat-dialog';
            document.body.appendChild(dialog);
            dialog.addEventListener('cancel', ev => { ev.preventDefault(); fechar(); });
            dialog.addEventListener('click', cliqueDialog);
        }
        if (dialog.open && !fechar()) return false;
        dialog.innerHTML = `<h2 style="font-size:22px;margin-top:0">${escapar(titulo)}</h2>${html}`;
        dialog.querySelectorAll('[data-fechar]').forEach(b => { b.onclick = fechar; });
        dialog.showModal(); return true;
    }
    function cliqueDialog(e) {
        const foco = e.target.closest('[data-foco]');
        if (foco) {
            const nome = foco.dataset.foco || '';
            if (!/^[a-z0-9_]+$/i.test(nome)) return;
            const campoAlvo = dialog.querySelector(`[name="${nome}"]`);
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
    function htmlMedicao(dados) {
        const blocos = MEDICAO.map(([k, label, t]) => k === 'medicao_parametro'
            ? select('medicao_parametro', label, [['', 'Não informado'], ...PARAMETROS.map(p => [p, p])], dados.medicao_parametro || '')
            : campo(k, label, t || 'text', dados[k] || '', k === 'medicao_valor' && !valorMedicao(dados[k]))).join('');
        return `<section class="ltcat-secao"><h3>Medição técnica</h3><p>Valor em branco, unidade em branco ou parâmetro vazio ficam como não informado. Isso não afirma ausência de exposição nem gera conclusão.</p>${blocos}</section>`;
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
        const secoes = SECOES[r.tipo].map(([titulo, chaves]) => `<section class="ltcat-secao"><h3>${escapar(titulo)}</h3>${chaves.map(k => k === 'agente' && state.etapa2 ? htmlAgente(r) : campo(k, (CAMPOS[r.tipo].find(c => c[0] === k) || [k, k])[1], (CAMPOS[r.tipo].find(c => c[0] === k) || [])[2] || 'text', r.dados[k] || '', faltam.has(k))).join('')}</section>`).join('');
        const mesmos = state.rows.filter(x => x.tipo === r.tipo && x.id !== r.id).map(x => [x.id, x.titulo]);
        return `<form data-ltcat-form>${atalhos ? `<nav class="ltcat-atalhos" aria-label="Campos a conferir"><p>Campos a conferir</p>${atalhos}</nav>` : ''}${htmlDetalhe(r, state.rows)}<fieldset ${pode ? '' : 'disabled'} style="border:0;padding:0;min-width:0"><p>Dados não preenchidos permanecem como não informados. Nenhum enquadramento será calculado.</p><section class="ltcat-secao"><h3>Registro</h3>${campo('titulo', 'Título *', 'text', r.titulo, !texto(r.titulo))}${select('status', 'Situação documental', situacoes.map(s => [s, s]), r.status)}${select('prioridade', 'Prioridade', ['Baixa', 'Média', 'Alta'].map(s => [s, s]), r.prioridade)}${select('ghe_id', 'GHE do catálogo (opcional, somente vínculo)', [['', 'Não vinculado'], ...ghes], r.ghe_id || '')}${r.tipo !== 'documento' ? select('documento_id', 'Documento LTCAT relacionado (opcional)', [['', 'Não vinculado'], ...docs], r.documento_id || '') : ''}${state.etapa2 ? select('substitui_id', 'Substitui o registro (opcional)', [['', 'Não informado'], ...mesmos], r.substitui_id || '') : ''}<p>Justificativa obrigatória ao entrar ou sair de Revisão técnica e ao sair de uma versão aprovada.</p>${campo('justificativa', 'Justificativa da mudança de situação', 'textarea', '')}</section>${secoes}${r.tipo === 'exposicao' && state.etapa2 ? htmlMedicao(r.dados) : ''}${r.tipo === 'pendencia' ? select('conferida', 'Conferência concluída?', [['Não', 'Não'], ['Sim', 'Sim — com critério e evidência']], r.dados.conferida || 'Não') : ''}<section class="ltcat-secao"><h3>Origem e observações</h3>${campo('origem', 'Documento / referência de origem', 'text', r.dados.origem || '', faltam.has('origem'))}${campo('pagina', 'Página de origem (opcional)', 'number', r.dados.pagina || '', faltam.has('pagina'))}${campo('link', 'Link do documento ou evidência (opcional)', 'url', r.dados.link || '', faltam.has('link'))}${campo('observacoes', 'Observações e justificativas', 'textarea', r.dados.observacoes || '')}</section><div role="alert" data-erro style="color:#b91c1c"></div>${pode ? '<button type="submit" class="db-filter-btn">Salvar registro</button>' : ''}</fieldset><button type="button" data-fechar class="db-filter-btn">Fechar / cancelar</button></form>`;
    }
    function editar(row) {
        if (ocupado || !row && !state.acesso?.pode_editar) return;
        if (!row && ocupado) return;
        const r = row ? JSON.parse(JSON.stringify(row)) : { tipo: state.tipo, titulo: '', status: 'Rascunho', prioridade: 'Média', ghe_id: '', documento_id: '', dados: {} };
        r.dados = r.dados || {};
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
        if (state.etapa2 && old.tipo === 'exposicao') chaves.push('medicao_valor', 'medicao_unidade', 'medicao_parametro', 'medicao_tecnica', 'medicao_instrumento', 'medicao_serie', 'medicao_certificado', 'medicao_validade');
        chaves.forEach(k => { dados[k] = texto(f.get(k)); });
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
            state.rows = [result, ...state.rows.filter(x => x.id !== result.id)]; editor = null; dialog.close();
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
        abrirDialog('Como começar o LTCAT', `<ol style="line-height:1.9;font-size:16px"><li>Em Documentos, preencha identificação, datas e referência. A revisão programada alimenta os alertas.</li><li>Em Exposições, vincule o GHE existente e escolha o agente na lista, quando a etapa 2 estiver ativa.</li><li>Medição sem valor fica como não informado. Isso não significa ausência de exposição.</li><li>Em Pendências, descreva a dúvida, o responsável, o prazo, o critério e a evidência.</li><li>Use os atalhos dos campos a conferir para ir direto ao ponto.</li><li>A situação Aprovado ou Substituído exige a migração da etapa 2 e justificativa ao sair de uma versão aprovada ou ao passar por Revisão técnica.</li><li>O histórico mostra o que mudou, quem alterou, quando e a versão. Não exibe o JSON cru.</li></ol><p>Upload, importação de PDF e laudo assinado continuam fora desta entrega.</p><button type="button" data-fechar>Entendi</button>`);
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
