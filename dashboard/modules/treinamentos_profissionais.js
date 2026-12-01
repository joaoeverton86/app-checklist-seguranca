// ============================================
// MÓDULO: CADASTRO DE INSTRUTORES E RESPONSÁVEIS DE TREINAMENTOS
// Persiste em configuracoes_sistema (id: 'treinamentos_profissionais_config')
// com espelho em localStorage e sincronização automática dos padrões ativos
// para Lote do Cronograma, Nova Sessão (Registro), Kits/Documentos e Brigada.
// Cadastros antigos são preservados como Inativo (Histórico) e nunca excluídos.
// ============================================
(function (global) {
    'use strict';

    const STORAGE_KEY_PROF = 'cop_treinamentos_profissionais_config';
    const CONFIG_ID_NUVEM = 'treinamentos_profissionais_config';
    const PAPEIS_LABELS = {
        instrutor_sst: 'Instrutor SST (Téc. Seg. Trabalho)',
        instrutor_altura: 'Instrutor Altura (NR-35)',
        eng_eletricista: 'Eng. Eletricista / Instrutor (NR-10)',
        responsavel_tecnico: 'Responsável Técnico SST (Eng. Seg.)',
        outro: 'Outro Profissional / Instrutor'
    };
    const SLOTS_PADRAO = ['instrutor_sst', 'instrutor_altura', 'eng_eletricista', 'responsavel_tecnico'];

    const estado = {
        carregadoNuvem: false,
        promessaCarga: null,
        editandoId: null,
        filtroStatus: 'todos',
        dados: null
    };

    function esc(texto) {
        if (typeof global.escapeHTML === 'function') return global.escapeHTML(texto);
        return String(texto == null ? '' : texto)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function ehLegadoInativo(nome, registro) {
        if (typeof global.ehInstrutorLegadoInativo === 'function') {
            return global.ehInstrutorLegadoInativo(nome, registro);
        }
        const n = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
        const r = String(registro || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
        return n.includes('MARIA GESSICA') || n.includes('GESSICA DA SILVA ROQUE') || /(?:^|\D)15760(?:\D|$)/.test(r);
    }

    function gerarIdProfissional() {
        return 'prof_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    }

    function normalizarProfissional(item) {
        if (!item || typeof item !== 'object') return null;
        const nome = String(item.nome || '').trim();
        if (!nome) return null;
        const qualificacao = String(item.qualificacao || '').trim();
        const registro = String(item.registro || '').trim();
        const papel = PAPEIS_LABELS[item.papel] ? item.papel : 'instrutor_sst';
        const legado = ehLegadoInativo(nome, registro);
        return {
            id: String(item.id || gerarIdProfissional()),
            nome,
            qualificacao,
            registro,
            papel,
            ativo: legado ? false : (item.ativo !== false),
            observacao: String(item.observacao || '').trim(),
            criado_em: item.criado_em || new Date().toISOString(),
            atualizado_em: item.atualizado_em || new Date().toISOString()
        };
    }

    function construirConfigInicial() {
        const defaults = typeof global.sanitizarCronogramaDefaultsSessao === 'function'
            ? global.sanitizarCronogramaDefaultsSessao(global.CRONOGRAMA_DEFAULTS_SESSAO || {})
            : { ...(global.CRONOGRAMA_DEFAULTS_SESSAO || {}) };

        let kitsLocal = {};
        try {
            const rawKits = global.localStorage?.getItem('cop_kits_assinatura1_padroes');
            if (rawKits) {
                const parsed = JSON.parse(rawKits);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) kitsLocal = parsed;
            }
        } catch (e) { /* ignora JSON inválido */ }

        const profissionais = [];
        const padroes = {
            instrutor_sst: '',
            instrutor_altura: '',
            eng_eletricista: '',
            responsavel_tecnico: ''
        };

        const addOuReusar = (nome, qualificacao, registro, papel, obs) => {
            const n = String(nome || '').trim();
            if (!n || ehLegadoInativo(n, registro)) return '';
            const existente = profissionais.find(p =>
                p.nome.toUpperCase() === n.toUpperCase() &&
                p.registro.toUpperCase() === String(registro || '').trim().toUpperCase()
            );
            if (existente) return existente.id;
            const novo = normalizarProfissional({
                id: gerarIdProfissional(),
                nome: n,
                qualificacao: String(qualificacao || '').trim(),
                registro: String(registro || '').trim(),
                papel,
                ativo: true,
                observacao: obs || ''
            });
            if (!novo) return '';
            profissionais.push(novo);
            return novo.id;
        };

        const sstLocal = kitsLocal.instrutor_sst && !ehLegadoInativo(kitsLocal.instrutor_sst.nome, kitsLocal.instrutor_sst.registro)
            ? kitsLocal.instrutor_sst : null;
        const idSst = addOuReusar(
            sstLocal?.nome || defaults.instrutor_nome || '',
            sstLocal?.qualificacao || defaults.instrutor_qualificacao || 'TEC. SEG. TRABALHO',
            sstLocal?.registro || defaults.instrutor_registro || '',
            'instrutor_sst',
            'Importado do padrão inicial — edite se necessário'
        );
        padroes.instrutor_sst = idSst;

        const altLocal = kitsLocal.instrutor_altura && !ehLegadoInativo(kitsLocal.instrutor_altura.nome, kitsLocal.instrutor_altura.registro)
            ? kitsLocal.instrutor_altura : null;
        padroes.instrutor_altura = altLocal?.nome
            ? addOuReusar(altLocal.nome, altLocal.qualificacao || 'INSTRUTOR DE TRABALHO EM ALTURA (NR-35)', altLocal.registro || '', 'instrutor_altura', '')
            : idSst;

        const engLocal = kitsLocal.eng_eletricista && !ehLegadoInativo(kitsLocal.eng_eletricista.nome, kitsLocal.eng_eletricista.registro)
            ? kitsLocal.eng_eletricista : null;
        if (engLocal?.nome) {
            padroes.eng_eletricista = addOuReusar(
                engLocal.nome,
                engLocal.qualificacao || 'ENGENHEIRO ELETRICISTA',
                engLocal.registro || 'CREA: ',
                'eng_eletricista',
                ''
            );
        }

        if (defaults.responsavel_tecnico_nome) {
            padroes.responsavel_tecnico = addOuReusar(
                defaults.responsavel_tecnico_nome,
                defaults.responsavel_tecnico_qualificacao || 'ENG. SEG. TRABALHO',
                defaults.responsavel_tecnico_registro || 'CREA: 0522078320',
                'responsavel_tecnico',
                'Responsável Técnico SST'
            );
        }

        return { versao: 1, profissionais, padroes };
    }

    function normalizarConfigCompleta(raw) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return construirConfigInicial();
        const listaBruta = Array.isArray(raw.profissionais) ? raw.profissionais : [];
        const vistos = new Set();
        const profissionais = [];
        for (const item of listaBruta) {
            const p = normalizarProfissional(item);
            if (!p || vistos.has(p.id)) continue;
            vistos.add(p.id);
            profissionais.push(p);
        }
        const ativosIds = new Set(profissionais.filter(p => p.ativo).map(p => p.id));
        const padroesBrutos = (raw.padroes && typeof raw.padroes === 'object') ? raw.padroes : {};
        const padroes = {};
        for (const slot of SLOTS_PADRAO) {
            const id = typeof padroesBrutos[slot] === 'string' ? padroesBrutos[slot] : '';
            padroes[slot] = ativosIds.has(id) ? id : '';
        }
        return { versao: 1, profissionais, padroes };
    }

    function obterConfigLocal() {
        if (estado.dados) return estado.dados;
        try {
            const salvo = global.localStorage?.getItem(STORAGE_KEY_PROF);
            if (salvo) {
                estado.dados = normalizarConfigCompleta(JSON.parse(salvo));
                return estado.dados;
            }
        } catch (e) { /* fallback */ }
        estado.dados = construirConfigInicial();
        return estado.dados;
    }

    function buscarProfissionalAtivoPorId(cfg, id) {
        if (!id) return null;
        return (cfg.profissionais || []).find(p => p.id === id && p.ativo && !ehLegadoInativo(p.nome, p.registro)) || null;
    }

    function obterPadroesTreinProfissionaisAtivos() {
        const cfg = obterConfigLocal();
        return {
            instrutor_sst: buscarProfissionalAtivoPorId(cfg, cfg.padroes?.instrutor_sst),
            instrutor_altura: buscarProfissionalAtivoPorId(cfg, cfg.padroes?.instrutor_altura),
            eng_eletricista: buscarProfissionalAtivoPorId(cfg, cfg.padroes?.eng_eletricista),
            responsavel_tecnico: buscarProfissionalAtivoPorId(cfg, cfg.padroes?.responsavel_tecnico)
        };
    }

    function sincronizarPadroesEmMemoriaELocal() {
        const cfg = obterConfigLocal();
        try {
            global.localStorage?.setItem(STORAGE_KEY_PROF, JSON.stringify(cfg));
        } catch (e) { /* ignora erro de quota */ }

        const ativos = obterPadroesTreinProfissionaisAtivos();

        if (global.CRONOGRAMA_DEFAULTS_SESSAO && typeof global.CRONOGRAMA_DEFAULTS_SESSAO === 'object') {
            if (ativos.instrutor_sst) {
                global.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_nome = ativos.instrutor_sst.nome;
                global.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_qualificacao = ativos.instrutor_sst.qualificacao;
                global.CRONOGRAMA_DEFAULTS_SESSAO.instrutor_registro = ativos.instrutor_sst.registro;
            }
            if (ativos.responsavel_tecnico) {
                global.CRONOGRAMA_DEFAULTS_SESSAO.responsavel_tecnico_nome = ativos.responsavel_tecnico.nome;
                global.CRONOGRAMA_DEFAULTS_SESSAO.responsavel_tecnico_qualificacao = ativos.responsavel_tecnico.qualificacao;
                global.CRONOGRAMA_DEFAULTS_SESSAO.responsavel_tecnico_registro = ativos.responsavel_tecnico.registro;
            }
        }

        // Mantém os padrões da 1ª assinatura de Kits sincronizados com os profissionais ativos escolhidos
        try {
            const kitsAtual = JSON.parse(global.localStorage?.getItem('cop_kits_assinatura1_padroes') || '{}') || {};
            const proximoKits = (typeof kitsAtual === 'object' && !Array.isArray(kitsAtual)) ? { ...kitsAtual } : {};
            if (ativos.instrutor_sst) {
                proximoKits.instrutor_sst = {
                    nome: ativos.instrutor_sst.nome,
                    qualificacao: ativos.instrutor_sst.qualificacao,
                    registro: ativos.instrutor_sst.registro
                };
            }
            if (ativos.instrutor_altura) {
                proximoKits.instrutor_altura = {
                    nome: ativos.instrutor_altura.nome,
                    qualificacao: ativos.instrutor_altura.qualificacao || 'INSTRUTOR DE TRABALHO EM ALTURA (NR-35)',
                    registro: ativos.instrutor_altura.registro
                };
            }
            if (ativos.eng_eletricista) {
                proximoKits.eng_eletricista = {
                    nome: ativos.eng_eletricista.nome,
                    qualificacao: ativos.eng_eletricista.qualificacao || 'ENGENHEIRO ELETRICISTA',
                    registro: ativos.eng_eletricista.registro || 'CREA: '
                };
                global.localStorage?.setItem('cop_kits_eng_eletricista_padrao', JSON.stringify(proximoKits.eng_eletricista));
            }
            global.localStorage?.setItem('cop_kits_assinatura1_padroes', JSON.stringify(proximoKits));
            return proximoKits;
        } catch (e) {
            return null;
        }
    }

    async function persistirTreinProfissionaisNaNuvem(statusEl) {
        const cfg = obterConfigLocal();
        const proximoKits = sincronizarPadroesEmMemoriaELocal();
        if (typeof global.supabaseUpsert !== 'function') {
            if (statusEl) {
                statusEl.textContent = '✅ Salvo localmente neste navegador (modo offline).';
                statusEl.style.color = 'var(--success)';
            }
            return true;
        }

        const agora = new Date().toISOString();
        const autor = typeof global.usuarioDashboardAtual === 'function' ? (global.usuarioDashboardAtual() || 'painel') : 'painel';
        const registros = [{
            id: CONFIG_ID_NUVEM,
            valor: cfg,
            descricao: 'Cadastro de instrutores e responsáveis técnicos de treinamentos (ativos e histórico).',
            atualizado_em: agora,
            atualizado_por: autor
        }];

        const ativos = obterPadroesTreinProfissionaisAtivos();
        if (ativos.instrutor_sst || ativos.responsavel_tecnico) {
            const defaultsAtual = { ...(global.CRONOGRAMA_DEFAULTS_SESSAO || {}) };
            registros.push({
                id: 'cronograma_defaults',
                valor: defaultsAtual,
                descricao: 'Instrutor e responsável técnico padrão do cronograma de treinamentos.',
                atualizado_em: agora,
                atualizado_por: autor
            });
        }
        if (proximoKits && Object.keys(proximoKits).length > 0) {
            registros.push({
                id: 'kits_assinatura1_padroes',
                valor: JSON.stringify(proximoKits),
                descricao: 'Padrões independentes da primeira assinatura dos kits de treinamentos.',
                atualizado_em: agora,
                atualizado_por: autor
            });
        }

        try {
            await global.supabaseUpsert('configuracoes_sistema', registros);
            if (statusEl) {
                statusEl.textContent = '✅ Salvo na nuvem e aplicado para todos os novos documentos (Lote, Registro, Kits e Brigada).';
                statusEl.style.color = 'var(--success)';
            }
            return true;
        } catch (e) {
            console.error('Erro ao salvar cadastro de profissionais de treinamentos na nuvem:', e);
            if (statusEl) {
                statusEl.textContent = '⚠️ Salvo neste navegador, mas falhou ao sincronizar com a nuvem: ' + (e.message || e);
                statusEl.style.color = 'var(--warning, #b45309)';
            }
            return false;
        }
    }

    function hidratarTreinProfissionaisDeObjeto(valorRemoto) {
        if (!valorRemoto) return false;
        let obj = valorRemoto;
        if (typeof obj === 'string') {
            try { obj = JSON.parse(obj); } catch (e) { return false; }
        }
        if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !Array.isArray(obj.profissionais)) return false;
        estado.dados = normalizarConfigCompleta(obj);
        estado.carregadoNuvem = true;
        sincronizarPadroesEmMemoriaELocal();
        if (global.document?.getElementById('treinSubtab-config')?.style?.display !== 'none') {
            renderTreinConfigProfissionais();
        }
        return true;
    }

    async function carregarTreinProfissionaisDaNuvem() {
        if (estado.carregadoNuvem || typeof global.supabaseFetch !== 'function') return obterConfigLocal();
        if (estado.promessaCarga) return estado.promessaCarga;
        estado.promessaCarga = (async () => {
            try {
                const rows = await global.supabaseFetch('configuracoes_sistema', '?id=eq.' + CONFIG_ID_NUVEM + '&limit=1');
                if (rows && rows[0] && rows[0].valor) {
                    hidratarTreinProfissionaisDeObjeto(rows[0].valor);
                }
            } catch (e) {
                /* Mantém configuração local disponível offline */
            }
            return obterConfigLocal();
        })();
        try { return await estado.promessaCarga; }
        finally { estado.promessaCarga = null; }
    }

    function renderSelectsPadroes(cfg) {
        const ativos = (cfg.profissionais || [])
            .filter(p => p.ativo)
            .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

        const mapaSelects = {
            instrutor_sst: 'treinCfgPadrao_instrutor_sst',
            instrutor_altura: 'treinCfgPadrao_instrutor_altura',
            eng_eletricista: 'treinCfgPadrao_eng_eletricista',
            responsavel_tecnico: 'treinCfgPadrao_responsavel_tecnico'
        };

        for (const [slot, elId] of Object.entries(mapaSelects)) {
            const sel = global.document?.getElementById(elId);
            if (!sel) continue;
            const selecionado = cfg.padroes?.[slot] || '';
            const opcoes = ['<option value="">— Nenhum selecionado —</option>'];
            ativos.forEach(p => {
                const detalhe = [p.qualificacao, p.registro].filter(Boolean).join(' — ');
                const label = detalhe ? `${p.nome} (${detalhe})` : p.nome;
                opcoes.push(`<option value="${esc(p.id)}"${p.id === selecionado ? ' selected' : ''}>${esc(label)}</option>`);
            });
            sel.innerHTML = opcoes.join('');
            sel.value = selecionado;
        }
    }

    function selosPadraoDoProfissional(cfg, profId) {
        const nomes = {
            instrutor_sst: 'Padrão SST',
            instrutor_altura: 'Padrão NR-35',
            eng_eletricista: 'Padrão NR-10',
            responsavel_tecnico: 'Padrão Resp. Técnico'
        };
        return SLOTS_PADRAO
            .filter(slot => cfg.padroes?.[slot] === profId)
            .map(slot => `<span style="display:inline-block; font-size:10.5px; font-weight:700; padding:2px 7px; border-radius:999px; background:#dbeafe; color:#1d4ed8; margin-right:4px; margin-top:3px;">★ ${esc(nomes[slot])}</span>`)
            .join('');
    }

    function renderTreinConfigProfissionais() {
        const cfg = obterConfigLocal();
        renderSelectsPadroes(cfg);

        const listaEl = global.document?.getElementById('treinCfgProfissionaisLista');
        const contEl = global.document?.getElementById('treinCfgProfissionaisContagem');
        if (!listaEl) return;

        const filtro = estado.filtroStatus || 'todos';
        const todos = cfg.profissionais || [];
        const ativosCount = todos.filter(p => p.ativo).length;
        const inativosCount = todos.length - ativosCount;
        if (contEl) {
            contEl.textContent = `${todos.length} cadastrado(s) — ${ativosCount} ativo(s), ${inativosCount} no histórico (inativo)`;
        }

        const filtrados = todos
            .filter(p => filtro === 'todos' ? true : (filtro === 'ativos' ? p.ativo : !p.ativo))
            .sort((a, b) => {
                if (a.ativo !== b.ativo) return a.ativo ? -1 : 1;
                return a.nome.localeCompare(b.nome, 'pt-BR');
            });

        if (filtrados.length === 0) {
            listaEl.innerHTML = '<div class="db-list-empty">Nenhum profissional encontrado neste filtro. Use o formulário acima para cadastrar.</div>';
            return;
        }

        listaEl.innerHTML = filtrados.map(p => {
            const badgeStatus = p.ativo
                ? '<span style="font-size:10.5px; font-weight:700; padding:2px 8px; border-radius:999px; background:#dcfce7; color:#166534;">Ativo</span>'
                : '<span style="font-size:10.5px; font-weight:700; padding:2px 8px; border-radius:999px; background:#e2e8f0; color:#475569;">Inativo (Histórico)</span>';
            const selos = p.ativo ? selosPadraoDoProfissional(cfg, p.id) : '';
            const bloqueadoAtivar = !p.ativo && ehLegadoInativo(p.nome, p.registro);
            const btnToggle = bloqueadoAtivar
                ? '<span style="font-size:11px; color:var(--text-light);">Histórico bloqueado p/ novos docs</span>'
                : `<button type="button" class="db-clear-btn" style="padding:4px 9px; font-size:11.5px;" onclick="alternarStatusProfissionalTrein('${esc(p.id)}')">${p.ativo ? '⏸️ Inativar' : '▶️ Reativar'}</button>`;

            return `
                <div class="db-list-item" style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; ${p.ativo ? '' : 'opacity:0.78;'}">
                    <div style="flex:1; min-width:240px;">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <strong style="font-size:13px; color:var(--text);">${esc(p.nome)}</strong>
                            ${badgeStatus}
                        </div>
                        <div style="font-size:12px; color:var(--text-light); margin-top:3px;">
                            ${esc(p.qualificacao || 'Sem qualificação')} ${p.registro ? '— ' + esc(p.registro) : ''}
                            • <span>${esc(PAPEIS_LABELS[p.papel] || p.papel)}</span>
                        </div>
                        ${p.observacao ? `<div style="font-size:11.5px; color:var(--text-light); margin-top:2px;">📝 ${esc(p.observacao)}</div>` : ''}
                        ${selos ? `<div style="margin-top:4px;">${selos}</div>` : ''}
                    </div>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        <button type="button" class="db-clear-btn" style="padding:4px 9px; font-size:11.5px;" onclick="editarProfissionalTrein('${esc(p.id)}')">✏️ Editar</button>
                        ${btnToggle}
                    </div>
                </div>`;
        }).join('');
    }

    function limparFormProfissionalTrein() {
        estado.editandoId = null;
        const ids = ['treinCfgProfNome', 'treinCfgProfQualificacao', 'treinCfgProfRegistro', 'treinCfgProfObs'];
        ids.forEach(id => {
            const el = global.document?.getElementById(id);
            if (el) el.value = '';
        });
        const papelEl = global.document?.getElementById('treinCfgProfPapel');
        if (papelEl) papelEl.value = 'instrutor_sst';
        const ativoEl = global.document?.getElementById('treinCfgProfAtivo');
        if (ativoEl) ativoEl.value = 'true';
        const tituloEl = global.document?.getElementById('treinCfgFormTitulo');
        if (tituloEl) tituloEl.textContent = '➕ Cadastrar Novo Profissional (Instrutor / Responsável Técnico)';
        const btnCancelar = global.document?.getElementById('treinCfgBtnCancelarEdicao');
        if (btnCancelar) btnCancelar.style.display = 'none';
    }

    function editarProfissionalTrein(id) {
        const cfg = obterConfigLocal();
        const p = (cfg.profissionais || []).find(item => item.id === id);
        if (!p) return;
        estado.editandoId = p.id;
        const set = (elId, val) => { const el = global.document?.getElementById(elId); if (el) el.value = val; };
        set('treinCfgProfNome', p.nome);
        set('treinCfgProfQualificacao', p.qualificacao);
        set('treinCfgProfRegistro', p.registro);
        set('treinCfgProfPapel', p.papel);
        set('treinCfgProfObs', p.observacao || '');
        set('treinCfgProfAtivo', p.ativo ? 'true' : 'false');
        const tituloEl = global.document?.getElementById('treinCfgFormTitulo');
        if (tituloEl) tituloEl.textContent = '✏️ Editando Cadastro: ' + p.nome;
        const btnCancelar = global.document?.getElementById('treinCfgBtnCancelarEdicao');
        if (btnCancelar) btnCancelar.style.display = 'inline-block';
        global.document?.getElementById('treinCfgProfNome')?.focus();
    }

    async function salvarProfissionalTrein() {
        const statusEl = global.document?.getElementById('treinCfgProfStatus');
        const get = elId => (global.document?.getElementById(elId)?.value || '').trim();
        const nome = get('treinCfgProfNome');
        const qualificacao = get('treinCfgProfQualificacao');
        const registro = get('treinCfgProfRegistro');
        const papel = get('treinCfgProfPapel') || 'instrutor_sst';
        const observacao = get('treinCfgProfObs');
        const ativoDesejado = get('treinCfgProfAtivo') !== 'false';

        if (!nome) {
            if (statusEl) {
                statusEl.textContent = '❌ Informe o nome completo do profissional.';
                statusEl.style.color = 'var(--danger)';
            }
            return false;
        }

        const legado = ehLegadoInativo(nome, registro);
        const ativoFinal = legado ? false : ativoDesejado;
        const cfg = obterConfigLocal();
        const agora = new Date().toISOString();

        if (estado.editandoId) {
            const idx = cfg.profissionais.findIndex(p => p.id === estado.editandoId);
            if (idx >= 0) {
                cfg.profissionais[idx] = {
                    ...cfg.profissionais[idx],
                    nome,
                    qualificacao,
                    registro,
                    papel: PAPEIS_LABELS[papel] ? papel : 'instrutor_sst',
                    observacao,
                    ativo: ativoFinal,
                    atualizado_em: agora
                };
                if (!ativoFinal) {
                    SLOTS_PADRAO.forEach(slot => {
                        if (cfg.padroes[slot] === estado.editandoId) cfg.padroes[slot] = '';
                    });
                }
            }
        } else {
            const novo = normalizarProfissional({
                id: gerarIdProfissional(),
                nome,
                qualificacao,
                registro,
                papel,
                observacao,
                ativo: ativoFinal,
                criado_em: agora,
                atualizado_em: agora
            });
            if (novo) {
                cfg.profissionais.push(novo);
                if (ativoFinal && SLOTS_PADRAO.includes(novo.papel) && !cfg.padroes[novo.papel]) {
                    cfg.padroes[novo.papel] = novo.id;
                }
            }
        }

        limparFormProfissionalTrein();
        renderTreinConfigProfissionais();
        if (statusEl) {
            statusEl.textContent = legado
                ? '⏳ Salvando como Inativo (Histórico — profissional desligado não entra em novos documentos)...'
                : '⏳ Salvando cadastro...';
            statusEl.style.color = 'var(--text-light)';
        }
        return persistirTreinProfissionaisNaNuvem(statusEl);
    }

    async function alternarStatusProfissionalTrein(id) {
        const cfg = obterConfigLocal();
        const p = cfg.profissionais.find(item => item.id === id);
        if (!p) return false;
        if (!p.ativo && ehLegadoInativo(p.nome, p.registro)) return false;

        p.ativo = !p.ativo;
        p.atualizado_em = new Date().toISOString();
        if (!p.ativo) {
            SLOTS_PADRAO.forEach(slot => {
                if (cfg.padroes[slot] === p.id) cfg.padroes[slot] = '';
            });
        }
        renderTreinConfigProfissionais();
        const statusEl = global.document?.getElementById('treinCfgProfStatus');
        return persistirTreinProfissionaisNaNuvem(statusEl);
    }

    async function salvarPadroesTreinProfissionais() {
        const cfg = obterConfigLocal();
        const statusEl = global.document?.getElementById('treinCfgPadroesStatus');
        const ativosIds = new Set(cfg.profissionais.filter(p => p.ativo).map(p => p.id));

        for (const slot of SLOTS_PADRAO) {
            const sel = global.document?.getElementById('treinCfgPadrao_' + slot);
            const valor = sel ? String(sel.value || '') : (cfg.padroes[slot] || '');
            cfg.padroes[slot] = ativosIds.has(valor) ? valor : '';
        }

        renderTreinConfigProfissionais();
        if (statusEl) {
            statusEl.textContent = '⏳ Salvando padrões para novos documentos...';
            statusEl.style.color = 'var(--text-light)';
        }
        const ok = await persistirTreinProfissionaisNaNuvem(statusEl);
        if (typeof global.aplicarPresetAssinatura1Kits === 'function' && global.kitsEstadoAssinatura1) {
            const tipoAtivo = global.kitsEstadoAssinatura1().kitsPresetAssinatura1Ativo || 'instrutor_sst';
            global.aplicarPresetAssinatura1Kits(tipoAtivo, { automatico: true });
        }
        return ok;
    }

    function filtrarProfissionaisTreinStatus(status) {
        estado.filtroStatus = status || 'todos';
        renderTreinConfigProfissionais();
    }

    function inicializarTreinConfigTab() {
        renderTreinConfigProfissionais();
        carregarTreinProfissionaisDaNuvem().then(() => renderTreinConfigProfissionais());
    }

    // Exporta no escopo global para integração com o dashboard e testes
    global.obterPadroesTreinProfissionaisAtivos = obterPadroesTreinProfissionaisAtivos;
    global.hidratarTreinProfissionaisDeObjeto = hidratarTreinProfissionaisDeObjeto;
    global.carregarTreinProfissionaisDaNuvem = carregarTreinProfissionaisDaNuvem;
    global.inicializarTreinConfigTab = inicializarTreinConfigTab;
    global.renderTreinConfigProfissionais = renderTreinConfigProfissionais;
    global.salvarProfissionalTrein = salvarProfissionalTrein;
    global.editarProfissionalTrein = editarProfissionalTrein;
    global.limparFormProfissionalTrein = limparFormProfissionalTrein;
    global.alternarStatusProfissionalTrein = alternarStatusProfissionalTrein;
    global.salvarPadroesTreinProfissionais = salvarPadroesTreinProfissionais;
    global.filtrarProfissionaisTreinStatus = filtrarProfissionaisTreinStatus;
})(typeof window !== 'undefined' ? window : globalThis);
