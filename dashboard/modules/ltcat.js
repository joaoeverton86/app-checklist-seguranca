/** LTCAT — etapa 1: cadastros em conferência, referências e pendências.
 * Não altera GHEs, efetivo, PGR ou conclusões legadas. Sem emissão de laudo oficial.
 */
(function (window) {
    'use strict';
    const TIPOS = { documento: 'Documentos', exposicao: 'Exposições', pendencia: 'Pendências' };
    const STATUS = ['Rascunho', 'Em conferência', 'Revisão técnica', 'Arquivado'];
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
    function texto(v) { return typeof v === 'string' ? v.trim() : ''; }
    function escapar(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
    function linkSeguro(v) { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; } catch (_) { return ''; } }
    function dataValida(v) { try { return /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v; } catch (_) { return false; } }
    function validar(r) {
        const erros = [];
        if (!r || !TIPOS[r.tipo]) return ['Tipo de registro inválido.'];
        if (!texto(r.titulo) || r.titulo.length > 200) erros.push('Informe um título de até 200 caracteres.');
        if (!STATUS.includes(r.status)) erros.push('Selecione uma situação válida.');
        if (!['Baixa', 'Média', 'Alta'].includes(r.prioridade)) erros.push('Selecione uma prioridade válida.');
        const d = r.dados || {};
        Object.keys(d).forEach(k => {
            if (typeof d[k] !== 'string' || d[k].length > 12000) erros.push('Campo inválido ou muito longo: ' + k);
            if ((k.startsWith('data_') || ['prazo', 'revisao_programada'].includes(k)) && d[k] && !dataValida(d[k])) erros.push('Data inválida: ' + k);
        });
        if (d.link && !linkSeguro(d.link)) erros.push('Use um link HTTP ou HTTPS sem credenciais.');
        if (d.pagina && (!/^\d+$/.test(d.pagina) || Number(d.pagina) < 1)) erros.push('A página de origem deve ser um número positivo.');
        if (d.data_elaboracao && d.data_emissao && d.data_emissao < d.data_elaboracao) erros.push('A emissão não pode anteceder a elaboração.');
        if (r.tipo === 'pendencia' && d.conferida === 'Sim' && (!texto(d.evidencia) || !texto(d.criterio))) erros.push('Para concluir a conferência, informe critério e evidência.');
        return erros;
    }
    function pendencias(r) {
        const d = r.dados || {};
        const campos = r.tipo === 'documento' ? ['codigo', 'revisao', 'data_avaliacao', 'data_elaboracao', 'responsavel_tecnico', 'registro_profissional', 'abrangencia', 'link']
            : r.tipo === 'exposicao' ? ['local', 'funcao', 'descricao', 'agente', 'fonte', 'via', 'frequencia', 'data_avaliacao', 'metodologia', 'controles', 'origem', 'pagina']
                : ['responsavel', 'prazo', 'criterio'];
        return campos.filter(k => !texto(d[k]));
    }
    function hoje() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    function atrasada(r, data) { return r.tipo === 'pendencia' && r.status !== 'Arquivado' && r.dados?.conferida !== 'Sim' && !!r.dados?.prazo && r.dados.prazo < data; }
    window.LtcatCore = Object.freeze({ validar, pendencias, linkSeguro, atrasada });
    const state = { tipo: 'documento', rows: [], ghes: [], consulta: '', filtro: '', geracao: 0, uid: null, acesso: null, carregado: false, erro: '', aviso: '' };
    let root, dialog, ocupado = false, editor = null, authSubscription = null;
    function limpar() {
        ocupado = false; // Operações de gerações anteriores não bloqueiam a nova sessão.
        state.consulta = ''; state.filtro = ''; state.tipo = 'documento'; state.erro = ''; state.aviso = '';
        state.geracao++; state.rows = []; state.ghes = []; state.uid = null; state.acesso = null; state.carregado = false;
        if (dialog?.open) dialog.close(); editor = null;
    }
    async function sessao() {
        const res = await window.sbAuth?.auth?.getSession();
        const s = res?.data?.session;
        if (res?.error || !s?.user?.id || !s.access_token) throw Error('Entre com seu e-mail e senha para acessar o LTCAT.');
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
            if (res.status === 409 || e.code === '40001') throw Error('Outra sessão alterou este registro. Feche e recarregue antes de editar.');
            if (e.code === 'P0002') throw Error('Registro não encontrado. Feche e recarregue a lista antes de continuar.');
            // Proxies podem devolver erro mesmo depois de o banco confirmar a transação.
            if (body !== undefined && (res.status >= 500 || res.status === 408)) {
                const erro = Error('Gravação não confirmada. Feche e recarregue para conferir os registros antes de tentar novamente.');
                erro.ambigua = true; throw erro;
            }
            if (res.status === 401 || res.status === 403) throw Error('Sessão sem permissão para esta operação. Solicite a liberação do módulo LTCAT.');
            if (e.code === 'PGRST202' || e.code === '42P01' || res.status === 404) throw Error('O banco LTCAT ainda não foi ativado. A migração deve ser homologada antes do uso.');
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
    async function carregar() {
        if (ocupado) return;
        ocupado = true; const geracao = state.geracao;
        state.erro = ''; state.carregado = false; render();
        try {
            const c = await contexto(); state.uid = c.uid;
            const acesso = await requisicao(c, 'ltcat_acessos?select=pode_editar&usuario_id=eq.' + encodeURIComponent(c.uid));
            if (!Array.isArray(acesso) || acesso.length !== 1) throw Error('Seu usuário ainda não possui liberação específica para LTCAT.');
            const rows = await paginar(c, 'ltcat_registros', '*', 'id.asc');
            // Consulta de leitura: nenhum catálogo legado é gravado pelo módulo.
            let ghes = [], aviso = '';
            try { ghes = await paginar(c, 'ghe_catalogo', 'id,nome', 'id.asc'); }
            catch (_) { aviso = 'Catálogo de GHE indisponível. Os registros existentes foram preservados; tente recarregar para criar vínculos.'; }
            if (geracao !== state.geracao) return;
            state.acesso = acesso[0]; state.rows = rows; state.ghes = ghes; state.aviso = aviso; state.carregado = true;
        } catch (e) { if (geracao === state.geracao) { state.rows = []; state.acesso = null; state.erro = e.message; } }
        finally { if (geracao === state.geracao) { ocupado = false; render(); } }
    }
    function botao(acao, rotulo, extras = '') { return `<button type="button" class="db-filter-btn" data-ltcat="${acao}" ${extras}>${rotulo}</button>`; }
    function render() {
        if (!root) return;
        root.innerHTML = `<style>
#page-ltcat .ltcat-flex{display:flex;gap:12px;flex-wrap:wrap;align-items:center}#page-ltcat .ltcat-card{padding:20px;margin:16px 0;border:1px solid var(--border);border-radius:10px;background:var(--bg-card,white)}#page-ltcat .ltcat-metric{flex:1;min-width:160px;padding:16px;border:1px solid var(--border);border-radius:8px}#page-ltcat .ltcat-metric b{display:block;font-size:26px;margin-top:8px}#page-ltcat td,#page-ltcat th{padding:12px;text-align:left;border-bottom:1px solid var(--border);font-size:14px}#page-ltcat input,#page-ltcat select{padding:10px;border:1px solid var(--border);border-radius:6px;font-size:14px}#page-ltcat .ltcat-error{color:var(--danger,#b91c1c)}#page-ltcat button{font-size:14px}
</style><div class="ltcat-flex"><h2 style="margin-right:auto">LTCAT · Cadastro e conferência</h2>${botao('guia', 'Como começar')}${botao('recarregar', 'Recarregar', ocupado ? 'disabled' : '')}${botao('novo', 'Novo registro', !state.carregado || !state.acesso?.pode_editar || ocupado ? 'disabled' : '')}</div>
<div class="ltcat-card">Etapa 1: registre fontes, exposições e pendências para revisão técnica. Os registros são preparatórios e não constituem laudo assinado, aprovação de enquadramento ou envio ao eSocial.</div>
${state.erro ? `<p role="alert" class="ltcat-error">${escapar(state.erro)}</p>` : ''}${state.aviso ? `<p role="status">${escapar(state.aviso)}</p>` : ''}
${!state.carregado ? (ocupado ? '<p role="status">Carregando registros...</p>' : '') : `
<div class="ltcat-flex">${[['Documentos', state.rows.filter(r => r.tipo === 'documento' && r.status !== 'Arquivado').length], ['Exposições', state.rows.filter(r => r.tipo === 'exposicao' && r.status !== 'Arquivado').length], ['Pendências abertas', state.rows.filter(r => r.tipo === 'pendencia' && r.dados.conferida !== 'Sim' && r.status !== 'Arquivado').length], ['Pendências atrasadas', state.rows.filter(r => atrasada(r, hoje())).length]].map(([label, n]) => `<div class="ltcat-metric">${label}<b>${n}</b></div>`).join('')}</div>
<div class="ltcat-card"><div class="ltcat-flex">${Object.keys(TIPOS).map(t => botao('aba', TIPOS[t], `data-tipo="${t}" aria-pressed="${state.tipo === t}"`)).join('')}<span>${state.acesso.pode_editar ? 'Edição liberada' : 'Somente leitura'}</span></div>
<div class="ltcat-flex" style="margin:16px 0"><input aria-label="Buscar registros LTCAT" data-ltcat-busca placeholder="Buscar título, agente ou local" value="${escapar(state.consulta)}"><select aria-label="Filtrar situação" data-ltcat-filtro><option value="">Todas as situações</option>${STATUS.map(s => `<option ${s === state.filtro ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div data-ltcat-lista></div></div>`}`;
        root.onclick = evento;
        root.querySelector('[data-ltcat-busca]')?.addEventListener('input', e => { state.consulta = e.target.value; lista(); });
        root.querySelector('[data-ltcat-filtro]')?.addEventListener('change', e => { state.filtro = e.target.value; lista(); });
        lista();
    }
    function lista() {
        const el = root?.querySelector('[data-ltcat-lista]'); if (!el) return;
        const rows = state.rows.filter(r => r.tipo === state.tipo && (!state.filtro || r.status === state.filtro) && [r.titulo, r.dados?.agente, r.dados?.local].join(' ').toLocaleLowerCase('pt-BR').includes(state.consulta.toLocaleLowerCase('pt-BR')));
        el.innerHTML = rows.length ? `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th>Registro</th><th>Situação</th><th>Prioridade</th><th>Conferência</th><th>Ações</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapar(r.titulo)}<br><small>Versão ${r.versao}</small></td><td>${escapar(r.status)}</td><td>${escapar(r.prioridade)}</td><td>${r.tipo === 'pendencia' && r.dados.conferida === 'Sim' ? 'Conferência concluída' : pendencias(r).length + ' campos a conferir'}${atrasada(r, hoje()) ? ' · Atrasada' : ''}</td><td>${botao('editar', state.acesso?.pode_editar ? 'Abrir / editar' : 'Consultar', `data-id="${escapar(r.id)}"`)} ${botao('historico', 'Histórico', `data-id="${escapar(r.id)}"`)}</td></tr>`).join('')}</tbody></table></div>` : '<p>Nenhum registro nesta seleção. Use Novo registro para começar.</p>';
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
    }
    function abrirDialog(titulo, html) {
        if (!dialog) {
            dialog = document.createElement('dialog'); dialog.style.cssText = 'width:min(820px,94vw);max-height:92vh;border:1px solid #cbd5e1;border-radius:12px;padding:24px;overflow:auto;color:#243449;background:white';
            document.body.appendChild(dialog);
            dialog.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
        }
        if (dialog.open && !fechar()) return false;
        dialog.innerHTML = `<h2 style="font-size:22px;margin-top:0">${escapar(titulo)}</h2>${html}`;
        dialog.querySelectorAll('[data-fechar]').forEach(b => b.onclick = fechar);
        dialog.showModal(); return true;
    }
    function fechar() {
        if (ocupado) return false;
        if (editor && editor.dirty && !window.confirm('Descartar as alterações não salvas deste registro?')) return false;
        dialog?.close(); editor = null; return true;
    }
    function campo(key, label, tipo = 'text', value = '') {
        return `<label style="display:block;font-size:14px;margin:14px 0">${escapar(label)}${tipo === 'textarea' ? `<textarea rows="3"` : `<input type="${tipo}"`} name="${key}" style="display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:6px;font:inherit" ${tipo !== 'textarea' ? `value="${escapar(value)}"` : ''} ${tipo === 'date' ? '' : 'maxlength="12000"'}>${tipo === 'textarea' ? escapar(value) + '</textarea>' : ''}</label>`;
    }
    function select(key, label, options, value) { return `<label style="display:block;margin:14px 0;font-size:14px">${label}<select name="${key}" style="display:block;width:100%;padding:10px;font:inherit">${options.map(([v, l]) => `<option value="${escapar(v)}" ${v === value ? 'selected' : ''}>${escapar(l)}</option>`).join('')}</select></label>`; }
    function camposTipo(tipo, dados) {
        return CAMPOS[tipo].map(([k, label, t]) => campo(k, label, t, dados[k] || '')).join('')
            + (tipo === 'pendencia' ? select('conferida', 'Conferência concluída?', [['Não', 'Não'], ['Sim', 'Sim — com critério e evidência']], dados.conferida || 'Não') : '')
            + campo('origem', 'Documento / referência de origem', 'text', dados.origem || '') + campo('pagina', 'Página de origem (opcional)', 'number', dados.pagina || '')
            + campo('link', 'Link do documento ou evidência (opcional)', 'url', dados.link || '') + campo('observacoes', 'Observações e justificativas', 'textarea', dados.observacoes || '');
    }
    function editar(row) {
        if (ocupado) return;
        const r = row ? JSON.parse(JSON.stringify(row)) : { tipo: state.tipo, titulo: '', status: 'Rascunho', prioridade: 'Média', ghe_id: '', documento_id: '', dados: {} };
        const pode = state.acesso?.pode_editar === true;
        const docs = state.rows.filter(x => x.tipo === 'documento');
        const ghes = state.ghes.map(g => [String(g.id), String(g.id) + ' — ' + (g.nome || g.setor || '')]);
        if (r.ghe_id && !ghes.some(([id]) => id === r.ghe_id)) ghes.push([r.ghe_id, r.ghe_id + ' (vínculo preservado; indisponível no catálogo)']);
        const docOpts = docs.map(d => [d.id, d.titulo]);
        if (r.documento_id && !docOpts.some(([id]) => id === r.documento_id)) docOpts.push([r.documento_id, 'Documento vinculado indisponível']);
        if (!abrirDialog(row ? 'Consultar / editar ' + TIPOS[r.tipo].toLowerCase() : 'Novo registro LTCAT', `<form data-ltcat-form><fieldset ${pode ? '' : 'disabled'} style="border:0;padding:0"><p>Dados não preenchidos permanecem como não informados. Nenhum enquadramento será calculado.</p>${campo('titulo', 'Título *', 'text', r.titulo)}${select('status', 'Situação documental', STATUS.map(s => [s, s]), r.status)}${select('prioridade', 'Prioridade', ['Baixa', 'Média', 'Alta'].map(s => [s, s]), r.prioridade)}${select('ghe_id', 'GHE do catálogo (opcional, somente vínculo)', [['', 'Não vinculado'], ...ghes], r.ghe_id || '')}${r.tipo !== 'documento' ? select('documento_id', 'Documento LTCAT relacionado (opcional)', [['', 'Não vinculado'], ...docOpts], r.documento_id || '') : ''}${camposTipo(r.tipo, r.dados)}<div role="alert" data-erro style="color:#b91c1c"></div>${pode ? '<button type="submit" class="db-filter-btn">Salvar registro</button>' : ''}</fieldset><button type="button" data-fechar class="db-filter-btn">Fechar / cancelar</button></form>`)) return;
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
        [...CAMPOS[old.tipo].map(c => c[0]), 'origem', 'pagina', 'link', 'observacoes', ...(old.tipo === 'pendencia' ? ['conferida'] : [])].forEach(k => { dados[k] = texto(f.get(k)); });
        const r = { tipo: old.tipo, titulo: texto(f.get('titulo')), status: f.get('status'), prioridade: f.get('prioridade'), ghe_id: f.get('ghe_id') || null, documento_id: f.get('documento_id') || null, dados };
        const msg = dialog.querySelector('[data-erro]'); const erros = validar(r);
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
            alvo.innerHTML = eventos.length ? eventos.map(x => `<details style="margin:14px 0"><summary>Versão ${x.versao} · ${escapar(new Date(x.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }))}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px">${escapar(JSON.stringify(x.snapshot, null, 2))}</pre></details>`).join('') : 'Nenhum evento encontrado.';
        } catch (err) { if (g === state.geracao && alvo.isConnected) alvo.textContent = err.message; }
    }
    function guia() {
        abrirDialog('Como começar o LTCAT', `<ol style="line-height:1.9;font-size:16px"><li>Em Documentos, registre a identificação, as datas e o link do arquivo de referência.</li><li>Em Exposições, registre atividades e agentes, vinculando o GHE existente quando disponível.</li><li>Informe documento e página de origem para permitir a conferência.</li><li>Em Pendências, descreva a dúvida, o responsável, o prazo e o critério de resolução.</li><li>Confira os registros e suas versões no histórico.</li></ol><p>Esta etapa usa links para documentos. Upload, importação automática de PDF, medições estruturadas e emissão de laudo assinado serão tratados em etapas posteriores.</p><button type="button" data-fechar>Entendi</button>`);
    }
    window.renderLtcatPanel = async function () {
        root = document.getElementById('page-ltcat'); if (!root) return;
        if (!authSubscription && window.sbAuth?.auth?.onAuthStateChange) {
            authSubscription = window.sbAuth.auth.onAuthStateChange((event, session) => {
                const uid = session?.user?.id || null;
                if (event === 'SIGNED_OUT' || uid !== state.uid) {
                    limpar(); state.uid = uid;
                    if (!uid) state.erro = 'Entre com seu e-mail e senha para acessar o LTCAT.';
                    render();
                    const geracao = state.geracao;
                    // Sai do callback do Auth antes de getSession, evitando espera circular no SDK.
                    if (uid) Promise.resolve().then(() => { if (geracao === state.geracao) return carregar(); });
                }
            });
        }
        await carregar();
    };
})(window);
