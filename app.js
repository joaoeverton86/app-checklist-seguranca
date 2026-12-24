// ============================================
// APP.JS - Checklist Segurança do Trabalho
// ============================================

const APP_VERSION = 'v303.66';

function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}

function formatSimpleDate(dateStr) {
    if (!dateStr) return '—';
    if (dateStr.includes('T')) {
        try {
            return new Date(dateStr).toLocaleDateString('pt-BR');
        } catch (e) {
            dateStr = dateStr.split('T')[0];
        }
    }
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
}

function getNCDescription(text, itemId) {
    if (!text) return 'Irregularidade';
    if (itemId === 'item_interdicao') return 'Interdição Urgente';
    
    let ncText = text.trim();
    
    // Check specific IDs
    let idLower = (itemId || '').toLowerCase();
    if (idLower.indexOf('extintor') !== -1) return 'Extintor vencido, descarregado ou irregular';
    if (idLower.indexOf('treinamento') !== -1) return 'Operador sem treinamento ou qualificação válida';
    if (idLower.indexOf('cinto') !== -1) return 'Cinto de segurança ausente ou danificado';
    if (idLower.indexOf('habilitacao') !== -1) return 'Habilitação do condutor vencida ou ausente';
    if (idLower.indexOf('doc') !== -1) return 'Documentação irregular ou vencida';
    if (idLower.indexOf('limpador') !== -1) return 'Limpador de para-brisa inoperante ou palheta danificada';
    if (idLower.indexOf('retrovisor') !== -1) return 'Retrovisores quebrados, ausentes ou irregulares';
    if (idLower.indexOf('buzina') !== -1) return 'Buzina inoperante';
    if (idLower.indexOf('luzes') !== -1) return 'Luzes inoperantes (faróis, ré, setas ou freio queimados)';
    if (idLower.indexOf('farol') !== -1 && idLower.indexOf('protetor') === -1) return 'Faróis ou lanternas inoperantes/queimados';
    if (idLower.indexOf('freio') !== -1 && idLower.indexOf('oleo') === -1) return 'Falha ou irregularidade no sistema de freios';
    if (idLower.indexOf('pneus') !== -1) return 'Pneus carecas, danificados ou com pressão inadequada';
    if (idLower.indexOf('sinal_sonoro') !== -1) return 'Sinal sonoro de ré inoperante';
    if (idLower.indexOf('vazamento') !== -1) return 'Presença de vazamento(s)';

    // Common text pattern replacements
    if (/Ausência de vazamento/i.test(ncText)) return ncText.replace(/Ausência de vazamento/i, 'Presença de vazamento');
    if (/Ausência de vazamentos/i.test(ncText)) return ncText.replace(/Ausência de vazamentos/i, 'Presença de vazamentos');
    if (/Sem vazamento/i.test(ncText)) return ncText.replace(/Sem vazamento/i, 'Presença de vazamento');
    
    if (/funcionando/i.test(ncText)) {
        return ncText.replace(/funcionando normalmente/i, 'inoperante')
                     .replace(/funcionando de forma correta/i, 'inoperante')
                     .replace(/funcionando/i, 'inoperante');
    }
    if (/em funcionamento/i.test(ncText)) return ncText.replace(/em funcionamento/i, 'inoperante');
    
    if (/em bom estado/i.test(ncText)) return ncText.replace(/em bom estado/i, 'em mau estado/danificado');
    if (/em perfeitas condições/i.test(ncText)) return ncText.replace(/em perfeitas condições/i, 'irregular/com defeito');
    if (/em ordem/i.test(ncText)) return ncText.replace(/em ordem/i, 'irregular');
    if (/aprovado/i.test(ncText)) return ncText.replace(/aprovado/i, 'reprovado/irregular');
    if (/em dia/i.test(ncText)) return ncText.replace(/em dia/i, 'vencido/irregular');
    if (/adequado/i.test(ncText)) return ncText.replace(/adequado/i, 'inadequado');
    if (/adequados/i.test(ncText)) return ncText.replace(/adequados/i, 'inadequados');
    if (/limpo e organizado/i.test(ncText)) return ncText.replace(/limpo e organizado/i, 'sujo/desorganizado');
    if (/visível/i.test(ncText)) return ncText.replace(/visível/i, 'ausente ou ilegível');
    if (/desobstruídas/i.test(ncText)) return ncText.replace(/desobstruídas/i, 'obstruídas');

    if (/Condição de/i.test(ncText)) return ncText.replace(/Condição de/i, 'Irregularidade na condição de');
    if (/Condição dos/i.test(ncText)) return ncText.replace(/Condição dos/i, 'Irregularidade na condição dos');
    if (/Condições do/i.test(ncText)) return ncText.replace(/Condições do/i, 'Irregularidade nas condições do');
    if (/Condições dos/i.test(ncText)) return ncText.replace(/Condições dos/i, 'Irregularidade nas condições dos');

    return 'Irregularidade: ' + ncText;
}

function toggleIssueDetails(element) {
    const details = element.querySelector('.issue-details');
    const chevron = element.querySelector('.chevron-icon');
    if (!details || !chevron) return;
    
    if (details.style.display === 'none') {
        details.style.display = 'block';
        chevron.style.transform = 'rotate(180deg)';
    } else {
        details.style.display = 'none';
        chevron.style.transform = 'rotate(0deg)';
    }
}

function parseLocalDate(dateStr) {
    if (!dateStr) return new Date();
    if (typeof dateStr !== 'string') {
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? new Date() : d;
    }

    const str = dateStr.trim();
    if (str.includes('T')) {
        const d = new Date(str);
        if (!isNaN(d.getTime())) return d;
    }

    // Formato BR: DD/MM/YYYY ou DD/MM/YYYY HH:mm
    if (str.includes('/')) {
        const parts = str.split(' ')[0].split('/');
        if (parts.length === 3) {
            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const year = parseInt(parts[2], 10);
            const d = new Date(year, month, day);
            if (!isNaN(d.getTime())) return d;
        }
    }

    // Formato ISO: YYYY-MM-DD
    if (str.includes('-')) {
        const parts = str.split('T')[0].split('-');
        if (parts.length === 3) {
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const day = parseInt(parts[2], 10);
            const d = new Date(year, month, day);
            if (!isNaN(d.getTime())) return d;
        }
    }

    const d = new Date(str);
    return isNaN(d.getTime()) ? new Date() : d;
}

function normalizarStatusChecklist(val, checklist) {
    let str = String(val || '').toLowerCase().trim();

    if (str.includes('reinspecionad') || str.includes('resolvido')) {
        return 'reinspecionado';
    }
    if (str.includes('interditad') || str.includes('interdicao') || str.includes('interdição')) {
        return 'interditado';
    }
    if (str.includes('restri') || str.includes('restrica')) {
        return 'liberado_restricao';
    }
    if (str.includes('liberad') || str.includes('conforme') || str.includes('ok')) {
        return 'liberado';
    }

    if (checklist) {
        const stats = recalcularStatsChecklist(checklist);
        if (stats.naoConformes > 0) {
            if (checklist.items) {
                const hasHighRiskNC = Object.entries(checklist.items).some(([k, v]) => {
                    if (k === '_form' || !v || v.status !== 'NC') return false;
                    const eqItem = checklist.equipment?.items?.find(i => i.id === k);
                    return eqItem?.risk === 'high' || k.includes('interdicao') || k.includes('freio') || k.includes('cinto');
                });
                if (hasHighRiskNC) return 'interditado';
            }
            return 'liberado_restricao';
        }
        return 'liberado';
    }

    return 'liberado';
}

let currentPage = 'pageHome';
let currentChecklist = null;
let currentEquipment = null;
let currentCadastro = null;
let checklistData = {};
let signaturePad = null;
let itensComFalhaAnterior = [];
let currentReinspectionOriginalId = null;
let syncIntervalId = null;
// Numa conexão de campo instável (sinal fraco, não totalmente caída), navigator.onLine
// continua true e vários pontos do app disparam sincronizarComSupabase() de forma
// independente (intervalo de 5min, evento 'online', navegação de página) - sem essa
// trava, uma sincronização já em andamento (travada esperando resposta de uma rede
// lenta) ganhava uma segunda rodada concorrente por cima, competindo pela mesma banda
// já ruim e disputando o mesmo IndexedDB. Encontrado ao investigar relatos recorrentes
// de "dados não sobem" especificamente em internet instável.
let syncEmAndamento = false;
// Sincronização completa (sincronizarComSupabase) baixa 9 tabelas inteiras via
// "?select=*" - correto na primeira vez, mas caro em egress quando repetido sem
// necessidade. Além do intervalo periódico, várias telas (Gestão, Relatórios,
// Histórico, Extintores) disparam essa mesma sincronização completa de novo TODA vez
// que são abertas - um técnico navegando rápido entre elas (ou o app reabrindo sozinho
// no celular ao voltar do segundo plano, o que dispara 'online'/'offline' de novo)
// podia rodar isso várias vezes por minuto, cada vez puxando as 9 tabelas inteiras de
// novo. Encontrado ao investigar o aviso do Supabase de quota de egress excedida.
// Essa trava limita a sincronização AUTOMÁTICA a no máximo uma vez a cada
// SYNC_MIN_INTERVAL_MS - "forcar=true" (usado só no botão explícito de "tentar de
// novo" após uma falha) ignora essa trava de propósito, já que aí é o próprio usuário
// pedindo uma tentativa imediata.
let ultimoSyncCompletoEm = 0;
const SYNC_MIN_INTERVAL_MS = 3 * 60 * 1000;

function clearReinspectionState() {
    itensComFalhaAnterior = [];
    currentReinspectionOriginalId = null;
    const banner = document.getElementById('reinspectionBanner');
    if (banner) banner.style.display = 'none';
}

async function initDynamicEquipmentTypes() {
    try {
        const dbItems = await getAllFromIndexedDB('checklist_items');
        if (dbItems && dbItems.length > 0) {
            const dynamicTypes = {
                maquinas: [],
                veiculos: []
            };
            const eqpMap = {};
            
            // Sort by order
            dbItems.sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
            
            dbItems.forEach(item => {
                if (item.ativo === false || item.ativo === 'Não') return;
                
                const cat = item.categoriaEquipamento || 'maquinas';
                const eqpId = item.idEquipamento;
                const eqpName = item.nomeEquipamento;
                const eqpIcon = item.iconeEquipamento || '📦';
                
                if (!eqpMap[eqpId]) {
                    eqpMap[eqpId] = {
                        id: eqpId,
                        name: eqpName,
                        icon: eqpIcon,
                        nr: item.nr || 'NR-12',
                        items: []
                    };
                    if (dynamicTypes[cat]) {
                        dynamicTypes[cat].push(eqpMap[eqpId]);
                    } else {
                        dynamicTypes.maquinas.push(eqpMap[eqpId]);
                    }
                }
                
                eqpMap[eqpId].items.push({
                    id: item.id,
                    text: item.textoItem,
                    nr: item.nr || '',
                    risk: item.risco || 'medium',
                    section: item.secao || undefined
                });
            });
            
            // Mutate global EQUIPMENT_TYPES object
            for (const key in EQUIPMENT_TYPES) {
                delete EQUIPMENT_TYPES[key];
            }
            Object.assign(EQUIPMENT_TYPES, dynamicTypes);
            
            // Rebuild ITEM_NAMES mapping dynamically
            const dynamicItemNames = {};
            dbItems.forEach(item => {
                dynamicItemNames[item.id] = item.textoItem;
            });
            Object.assign(ITEM_NAMES, dynamicItemNames);
        }
    } catch (e) {
        console.error('Erro ao inicializar itens dinâmicos do checklist:', e);
    }
}

// ============================================
// INICIALIZAÇÃO
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
    guardarAberturaChecklistDaUrl();
    const savedVersion = localStorage.getItem('app_version');
    if (savedVersion && savedVersion !== APP_VERSION) {
        localStorage.setItem('app_version', APP_VERSION);
        // Espera desregistrar o Service Worker E limpar o cache ANTES de recarregar
        // (antes rodavam em paralelo sem se esperar, o que podia recarregar a página
        // enquanto o SW antigo ainda estava sendo desregistrado, servindo conteúdo
        // desatualizado de novo e causando recarregamentos em cadeia).
        const swUnregisterPromise = ('serviceWorker' in navigator)
            ? navigator.serviceWorker.getRegistrations().then(regs => Promise.all(regs.map(r => r.unregister())))
            : Promise.resolve();
        const cachesClearPromise = caches.keys().then(names => Promise.all(names.map(n => caches.delete(n))));
        Promise.all([swUnregisterPromise, cachesClearPromise]).then(() => {
            window.location.reload(true);
        });
        return;
    }
    localStorage.setItem('app_version', APP_VERSION);
    
    await initApp();
    if (typeof window.inicializarAuthCampo === 'function') {
        try { await window.inicializarAuthCampo(); } catch (authInitErr) {
            console.error('Erro ao iniciar autenticação do campo:', authInitErr);
        }
    }
    // Protegido por try/catch: um erro em qualquer chamada aqui não pode impedir a
    // restauração da sessão logo abaixo (já aconteceu antes com iniciarSyncPeriodica).
    try {
        initSignaturePad();
        initConnectionStatus();
        initDateDefaults();
        initCadastroSelects();
        loadRecentChecklists();
        renderDeadlineAlerts();
        loadTopRisks();
        renderEquipmentGrids();
        iniciarSyncPeriodica();
    } catch (initErr) {
        console.error('Erro ao inicializar componentes da página:', initErr);
    }

    cleanDuplicateCadastros();
    updatePendingBadge();

    const sessionStr = localStorage.getItem('active_session');
    if (window.recuperacaoSenhaAuthCampoPendente || window.recuperacaoSenhaAuthCampoAtiva) {
        if (typeof window.aplicarPausaRecuperacaoSenhaAuthCampo === 'function') {
            window.aplicarPausaRecuperacaoSenhaAuthCampo();
        }
    } else if (sessionStr) {
        try {
            const session = JSON.parse(sessionStr);
            if (!session || !session.auth_user_id) {
                localStorage.removeItem('active_session');
                showPage('pageLogin');
            } else {
                updateNavigationForRole(session.role);
                updateWelcomeBanner();
                if (typeof window.atualizarAvisoSessaoAuthCampo === 'function') window.atualizarAvisoSessaoAuthCampo();
                await seguirParaHomeOuChecklistDoPainel();
                verificarEAtualizarPapelSessao();
            }
        } catch (e) {
            console.error('Erro ao restaurar sessão:', e);
            localStorage.removeItem('active_session');
            showPage('pageLogin');
        }
    } else {
        showPage('pageLogin');
    }

    // A sincronização inicial espera a sessão. Sem login, o app não consulta o banco como anônimo.
    if (navigator.onLine && isSupabaseConfigured() && localStorage.getItem('active_session')
        && !(window.recuperacaoSenhaAuthCampoPendente || window.recuperacaoSenhaAuthCampoAtiva)) {
        setTimeout(function() {
            const iniciar = (typeof window.dispararSyncAposLoginCampo === 'function')
                ? window.dispararSyncAposLoginCampo
                : function () {
                    sincronizarComSupabase().then(() => {
                        renderEquipmentGrids();
                        if (currentPage === 'pageCadastro') switchGestaoTab(gestaoTab);
                        refreshHomePageContent();
                        updatePendingBadge();
                    });
                };
            iniciar();
        }, 500);
    }

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(reg => {
                reg.update();
                console.log('SW registrado e checando atualizações');

                // Se já existe uma nova versão aguardando ativação
                if (reg.waiting) {
                    newWorkerWaiting = reg.waiting;
                    const loginPage = document.getElementById('pageLogin');
                    if (loginPage && loginPage.classList.contains('active')) {
                        newWorkerWaiting.postMessage({ type: 'SKIP_WAITING' });
                    } else {
                        exibirBannerAtualizacao();
                    }
                }

                // Detecta quando um novo Service Worker é baixado em segundo plano
                reg.addEventListener('updatefound', () => {
                    const installingWorker = reg.installing;
                    if (!installingWorker) return;
                    installingWorker.addEventListener('statechange', () => {
                        if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            newWorkerWaiting = installingWorker;
                            const loginPage = document.getElementById('pageLogin');
                            if (loginPage && loginPage.classList.contains('active')) {
                                newWorkerWaiting.postMessage({ type: 'SKIP_WAITING' });
                            } else {
                                exibirBannerAtualizacao();
                            }
                        }
                    });
                });
            })
            .catch(err => console.log('SW erro:', err));
            
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!refreshing) {
                refreshing = true;
                window.location.reload(true);
            }
        });
    }
});

let newWorkerWaiting = null;

function exibirBannerAtualizacao() {
    const banner = document.getElementById('pwaUpdateBanner');
    if (banner) {
        banner.style.display = 'flex';
    }
}

function aplicarAtualizacaoApp() {
    const btn = document.getElementById('pwaUpdateBtn');
    if (btn) {
        btn.textContent = 'Atualizando...';
        btn.disabled = true;
    }
    if (newWorkerWaiting) {
        newWorkerWaiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
        limparCacheSeguro();
    }
}

async function limparCacheSeguro() {
    if (typeof showToast === 'function') showToast('Verificando atualizações e limpando cache seguro...');
    try {
        if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            for (const r of regs) {
                await r.update();
            }
        }
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map(k => caches.delete(k)));
        localStorage.setItem('app_version', APP_VERSION);
        if (typeof showToast === 'function') showToast('Cache atualizado! Recarregando...');
        setTimeout(() => {
            window.location.reload(true);
        }, 600);
    } catch (e) {
        console.error('Erro na limpeza segura de cache:', e);
        window.location.reload(true);
    }
}

async function initApp() {
    console.log('App Checklist Segurança inicializado - ' + APP_VERSION);
    const verEl = document.getElementById('loginVersion');
    if (verEl) verEl.textContent = 'Versão ' + APP_VERSION;
    await initDynamicEquipmentTypes();
    await limparChecklistsDeJunhoLocais();
    if (navigator.onLine) {
        atualizarCadastrosCache().catch(() => {});
    }
}

async function limparChecklistsDeJunhoLocais() {
    try {
        const checklists = await getAllFromIndexedDB('checklists');
        for (const c of checklists) {
            if (c.date && String(c.date).startsWith('2026-06')) {
                await deleteFromIndexedDB('checklists', c.id);
                const numId = Number(c.id);
                if (!isNaN(numId)) {
                    await deleteFromIndexedDB('checklists', numId);
                }
                console.log('⚡ [Auto-Clean] Checklist de teste de junho excluído localmente:', c.id);
            }
        }
    } catch (e) {
        console.error('Erro no auto-clean de junho:', e);
    }
}

async function cleanDuplicateCadastros() {
    try {
        // 1. Limpar duplicados em cadastros
        const cadastros = await getAllFromIndexedDB('cadastros');
        const cadastrosByPatrimonio = {};
        for (const item of cadastros) {
            const normalizedId = String(item.id || item.patrimonio || '').trim().toUpperCase();
            if (!normalizedId) continue;
            if (!cadastrosByPatrimonio[normalizedId]) {
                cadastrosByPatrimonio[normalizedId] = [];
            }
            cadastrosByPatrimonio[normalizedId].push(item);
        }
        for (const [patrimonio, list] of Object.entries(cadastrosByPatrimonio)) {
            if (list.length > 1) {
                let best = list[0];
                for (let i = 1; i < list.length; i++) {
                    const current = list[i];
                    const bestTs = best.timestamp ? new Date(best.timestamp).getTime() : 0;
                    const currTs = current.timestamp ? new Date(current.timestamp).getTime() : 0;
                    if (currTs > bestTs) {
                        best = current;
                    }
                }
                for (const item of list) {
                    if (item.id !== best.id) {
                        await deleteFromIndexedDB('cadastros', item.id);
                    }
                }
                if (best.id !== patrimonio || best.patrimonio !== patrimonio) {
                    await deleteFromIndexedDB('cadastros', best.id);
                    best.id = patrimonio;
                    best.patrimonio = patrimonio;
                    await saveToIndexedDB('cadastros', best, true);
                }
            } else {
                const item = list[0];
                if (item.id !== patrimonio || item.patrimonio !== patrimonio) {
                    await deleteFromIndexedDB('cadastros', item.id);
                    item.id = patrimonio;
                    item.patrimonio = patrimonio;
                    await saveToIndexedDB('cadastros', item, true);
                }
            }
        }

        // 2. Limpar duplicados em colaboradores
        const colaboradores = await getAllFromIndexedDB('colaboradores');
        const colabsByMatricula = {};
        for (const item of colaboradores) {
            const normalizedId = String(item.id || item.matricula || '').trim().toUpperCase();
            if (!normalizedId) continue;
            if (!colabsByMatricula[normalizedId]) {
                colabsByMatricula[normalizedId] = [];
            }
            colabsByMatricula[normalizedId].push(item);
        }
        for (const [matricula, list] of Object.entries(colabsByMatricula)) {
            if (list.length > 1) {
                let best = list[0];
                for (let i = 1; i < list.length; i++) {
                    const current = list[i];
                    const bestHasSenha = !!best.senha;
                    const currHasSenha = !!current.senha;
                    if (currHasSenha && !bestHasSenha) {
                        best = current;
                    } else if (currHasSenha === bestHasSenha) {
                        const bestTs = best.timestamp ? new Date(best.timestamp).getTime() : 0;
                        const currTs = current.timestamp ? new Date(current.timestamp).getTime() : 0;
                        if (currTs > bestTs) {
                            best = current;
                        }
                    }
                }
                for (const item of list) {
                    if (item.id !== best.id) {
                        await deleteFromIndexedDB('colaboradores', item.id);
                    }
                }
                if (best.id !== matricula || best.matricula !== matricula) {
                    await deleteFromIndexedDB('colaboradores', best.id);
                    best.id = matricula;
                    best.matricula = matricula;
                    await saveToIndexedDB('colaboradores', best, true);
                }
                console.log('Duplicados de colaboradores limpos para matrícula:', matricula, 'Senha mantida:', !!best.senha);
            } else {
                const item = list[0];
                if (item.id !== matricula || item.matricula !== matricula) {
                    await deleteFromIndexedDB('colaboradores', item.id);
                    item.id = matricula;
                    item.matricula = matricula;
                    await saveToIndexedDB('colaboradores', item, true);
                }
            }
        }
    } catch (e) {
        console.error('Erro ao limpar duplicados:', e);
    }
}

function initDateDefaults() {
    const today = dataHojeChecklist();
    const dateInput = document.getElementById('checklistDate');
    if (dateInput) dateInput.value = today;
    sincronizarSeletorMesPendencia();

    const issueDate = document.getElementById('issueDate');
    if (issueDate) {
        const now = new Date();
        issueDate.value = now.toISOString().slice(0, 16);
    }
}

function initConnectionStatus() {
    updateConnectionStatus();
    window.addEventListener('online', () => {
        updateConnectionStatus();
    });
    window.addEventListener('offline', updateConnectionStatus);
}

function updateConnectionStatus() {
    const status = document.getElementById('connectionStatus');
    if (navigator.onLine) {
        if (status) status.className = 'connection-status online';
        if (isSupabaseConfigured()) {
            const seguirSync = function () {
                if (typeof sincronizarFilaPendente === 'function') {
                    sincronizarFilaPendente().then(() => {
                        sincronizarComSupabase().then(updatePendingBadge);
                        if (typeof sincronizarEpiEntregasIncremental === 'function') sincronizarEpiEntregasIncremental();
                        if (typeof sincronizarTreinamentosStatusIncremental === 'function') sincronizarTreinamentosStatusIncremental();
                    });
                } else {
                    sincronizarComSupabase().then(updatePendingBadge);
                }
            };
            if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
                window.garantirSessaoParaSincronizarCampo().then(function (gate) {
                    if (gate && gate.ok) seguirSync();
                    else updatePendingBadge();
                }).catch(function () { updatePendingBadge(); });
            } else {
                seguirSync();
            }
        } else {
            updatePendingBadge();
        }
    } else {
        if (status) status.className = 'connection-status offline';
        updatePendingBadge();
    }
}

async function getSyncStatus() {
    let queueCount = 0;
    try {
        const queueItems = await getAllFromIndexedDB('sync_queue');
        if (Array.isArray(queueItems)) {
            queueCount = queueItems.length;
        }
    } catch (e) {
        queueCount = 0;
    }

    const stores = ['cadastros', 'colaboradores', 'checklists', 'issues', 'checklist_items', 'extintores', 'inspecoes_extintores', 'epi_entregas'];
    let pendentesStores = 0;
    let checklistsPendentes = 0;
    for (const store of stores) {
        try {
            const items = await getAllFromIndexedDB(store);
            if (Array.isArray(items)) {
                const pend = items.filter(i => !i.supabase_synced).length;
                pendentesStores += pend;
                if (store === 'checklists') checklistsPendentes = pend;
            }
        } catch (e) {}
    }
    const pendentes = Math.max(queueCount, pendentesStores);
    return { pendentes, queueCount, checklistsPendentes: Math.max(queueCount, checklistsPendentes) };
}

async function updatePendingBadge() {
    const status = await getSyncStatus();
    const count = status.pendentes;
    const countChecklists = status.checklistsPendentes;
    
    const text = document.getElementById('connectionText');
    if (text) {
        if (navigator.onLine) {
            if (count > 0) {
                text.textContent = `● Conectado - Sincronizando (${count} pendente(s))...`;
                text.style.color = 'var(--warning)';
                text.style.cursor = 'pointer';
                text.onclick = () => {
                    if (typeof sincronizarFilaPendente === 'function') {
                        sincronizarFilaPendente().then(updatePendingBadge);
                    } else {
                        sincronizarComSupabase(true).then(updatePendingBadge);
                    }
                };
            } else if (localStorage.getItem('last_sync_had_errors') === 'true') {
                let falhas = [];
                try { falhas = JSON.parse(localStorage.getItem('last_sync_errors') || '[]'); } catch (e) { falhas = []; }
                const resumo = falhas.length > 0 ? falhas[0].etapa : 'etapa desconhecida';
                text.textContent = `⚠️ Falha ao sincronizar (${resumo}) - toque para tentar de novo`;
                text.style.color = 'var(--warning)';
                text.style.cursor = 'pointer';
                text.onclick = () => {
                    const detalhe = falhas.length > 0
                        ? falhas.map(f => `• ${f.etapa}: ${f.erro}`).join('\n')
                        : 'Nenhum detalhe registrado.';
                    alert(`Falha(s) na última sincronização:\n\n${detalhe}\n\nTentando sincronizar de novo agora...`);
                    if (typeof sincronizarFilaPendente === 'function') {
                        sincronizarFilaPendente().then(() => sincronizarComSupabase(true)).then(updatePendingBadge);
                    } else {
                        sincronizarComSupabase(true).then(updatePendingBadge);
                    }
                };
            } else {
                text.textContent = '● Conectado';
                text.style.color = 'var(--success)';
                text.style.cursor = '';
                text.onclick = null;
            }
        } else {
            text.textContent = countChecklists > 0 
                ? `● Modo Offline: ${countChecklists} checklist(s) pendente(s)` 
                : '● Modo Offline (Pronto para operar)';
            text.style.color = 'var(--danger)';
            text.style.cursor = '';
            text.onclick = null;
        }
    }
    
    const navConfig = document.getElementById('navConfig');
    if (navConfig) {
        navConfig.style.position = 'relative';
        let badge = navConfig.querySelector('.nav-badge');
        if (count > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'nav-badge';
                badge.style.position = 'absolute';
                badge.style.top = '2px';
                badge.style.right = '12px';
                badge.style.background = 'var(--danger)';
                badge.style.color = 'white';
                badge.style.fontSize = '9px';
                badge.style.fontWeight = 'bold';
                badge.style.borderRadius = '50%';
                badge.style.width = '14px';
                badge.style.height = '14px';
                badge.style.display = 'flex';
                badge.style.alignItems = 'center';
                badge.style.justifyContent = 'center';
                navConfig.appendChild(badge);
            }
            badge.textContent = count;
            badge.style.display = 'flex';
        } else if (badge) {
            badge.style.display = 'none';
        }
    }
}

// ============================================
// NAVEGAÇÃO
// ============================================

function showPage(pageId) {
    // Autocadastro público saiu da C1. Contas novas passam pelo administrador.
    if (pageId === 'pageSignUp') {
        showPage('pageLogin');
        return;
    }

    // Router guard
    const sessionStr = localStorage.getItem('active_session');
    const publicPages = ['pageLogin', 'pageForgotPassword', 'pageDefinirSenhaAuthCampo'];
    if (!sessionStr && !publicPages.includes(pageId)) {
        showPage('pageLogin');
        return;
    }
    
    // Role-based authorization guard
    if (sessionStr) {
        const session = JSON.parse(sessionStr);
        if (session.role === 'Tecnico') {
            const forbiddenPages = ['pageCadastro', 'pageGerenciarItens', 'pageNovoEquipamento', 'pageNovoColaborador', 'pageNovoExtintor'];
            if (forbiddenPages.includes(pageId)) {
                showToast('🚫 Acesso restrito a administradores.');
                showPage('pageHome');
                return;
            }
        }
    }

    // Salvar dados do formulário antes de sair
    if (currentPage === 'pageChecklistForm') {
        saveFormData();
    }
    
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');
    
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const navMap = {
        'pageHome': 'navHome',
        'pageCadastro': 'navCadastro',
        'pageNewChecklist': 'navNew',
        'pageChecklistForm': 'navNew',
        'pageReportIssue': 'navNew',
        'pageReports': 'navReports',
        'pageHistory': 'navHome',
        'pageChecklistDetail': 'navHome',
        'pageConfig': 'navConfig',
        'pageNovoEquipamento': 'navConfig',
        'pageNovoColaborador': 'navConfig',
        'pageGerenciarItens': 'navConfig',
        'pageInterdicao': 'navHome',
        'pageLogin': 'navHome',
        'pageExtintores': 'navHome',
        'pageNovoExtintor': 'navHome',
        'pageInspecaoExtintor': 'navHome',
        'pageExtintorDetail': 'navHome',
        'pageTreinamentosVerificacao': 'navHome',
        'pageTreinamentosColaborador': 'navHome',
        'pageEpiVerificacao': 'navHome',
        'pageEpiColaborador': 'navHome',
        'pageEpiEntregaForm': 'navHome'
    };
    if (navMap[pageId] && document.getElementById(navMap[pageId])) {
        document.getElementById(navMap[pageId]).classList.add('active');
    }
    
    // Ocultar/exibir header, nav inferior e status de conexão se for login
    const header = document.querySelector('.header');
    const bottomNav = document.querySelector('.bottom-nav');
    const connectionStatus = document.getElementById('connectionStatus');
    
    if (pageId === 'pageLogin' || pageId === 'pageSignUp' || pageId === 'pageForgotPassword') {
        document.body.classList.remove('has-bottom-nav');
        if (header) header.style.display = 'none';
        if (bottomNav) bottomNav.style.display = 'none';
        if (connectionStatus) connectionStatus.style.display = 'none';
    } else {
        document.body.classList.add('has-bottom-nav');
        if (header) header.style.display = 'flex';
        if (bottomNav) bottomNav.style.display = 'flex';
        if (connectionStatus) connectionStatus.style.display = 'flex';
        // Assegurar que o botão de logout esteja visível
        if (sessionStr) {
            const session = JSON.parse(sessionStr);
            updateNavigationForRole(session.role);
        }
    }
    
    // Atualizar header
    const headerTitle = document.getElementById('headerTitle');
    const headerSubtitle = document.getElementById('headerSubtitle');
    const backBtn = document.getElementById('backBtn');
    
    const titles = {
        'pageHome': ['Checklist Segurança', 'PISF RAMAL DO AGRESTE'],
        'pageCadastro': ['Gestão de Cadastros', 'Visualizar e gerenciar cadastros'],
        'pageNewChecklist': ['Novo Checklist', 'Selecione o tipo de equipamento'],
        'pageChecklistForm': ['Preencher Checklist', currentEquipment?.name || ''],
        'pageReportIssue': ['Reportar Problema', 'Para operadores e motoristas'],
        'pageReports': ['Relatórios', 'Análise de conformidades'],
        'pageHistory': ['Histórico', 'Checklists realizados'],
        'pageChecklistDetail': ['Detalhes do Checklist', ''],
        'pageConfig': ['Configurações', 'Cadastros e sincronização'],
        'pageNovoEquipamento': ['Novo Equipamento', 'Cadastrar equipamento/veículo'],
        'pageNovoColaborador': ['Novo Colaborador', 'Cadastrar colaborador'],
        'pageGerenciarItens': ['Gerenciar Itens', 'Itens de verificação'],
        'pageInterdicao': ['Interdição Rápida', 'Bloqueio imediato de equipamento'],
        'pageExtintores': ['Extintores', 'Cadastro de extintores de incêndio'],
        'pageNovoExtintor': ['Novo Extintor', 'Cadastrar extintor'],
        'pageInspecaoExtintor': ['Inspeção de Extintor', currentExtintor?.id || ''],
        'pageExtintorDetail': ['Histórico do Extintor', ''],
        'pageTreinamentosVerificacao': ['Treinamentos', 'Situação de validade por colaborador'],
        'pageTreinamentosColaborador': ['Situação de Treinamentos', ''],
        'pageEpiVerificacao': ['EPI', 'Entrega de EPI por colaborador'],
        'pageEpiColaborador': ['Entrega de EPI', ''],
        'pageEpiEntregaForm': ['Nova Entrega de EPI', '']
    };
    
    if (titles[pageId]) {
        headerTitle.textContent = titles[pageId][0];
        headerSubtitle.textContent = titles[pageId][1];
    }
    
    backBtn.style.display = pageId !== 'pageHome' ? 'block' : 'none';
    
    if (pageId === 'pageNewChecklist') {
        resetAllCategorySteps();
    }

    if (pageId === 'pageChecklistForm') {
        setTimeout(() => initSignaturePad(), 50);
        atualizarCoresDoMesApp(document.getElementById('checklistDate')?.value);
    }
    
    currentPage = pageId;
    
    // Carregar dados da página
    if (pageId === 'pageHome') {
        atualizarCoresDoMesApp();
        loadRecentChecklists();
        renderDeadlineAlerts();
        loadTopRisks();
        renderExtintorAlerts();
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase().then(refreshHomePageContent);
        }
    } else if (pageId === 'pageCadastro') {
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase().then(() => switchGestaoTab(gestaoTab));
        } else {
            switchGestaoTab(gestaoTab);
        }
    } else if (pageId === 'pageNewChecklist') {
        atualizarCoresDoMesApp();
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase().then(() => renderEquipmentGrids());
        }
    } else if (pageId === 'pageReports') {
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase().then(() => loadReports());
        } else {
            loadReports();
        }
    } else if (pageId === 'pageHistory') {
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase().then(() => loadHistory());
        } else {
            loadHistory();
        }
    } else if (pageId === 'pageConfig') {
        loadConfigPage();
    } else if (pageId === 'pageGerenciarItens') {
        loadItemGerenciaSelect();
    } else if (pageId === 'pageInterdicao') {
        loadInterdicaoEquipments();
        setTimeout(() => initInterdicaoSignatures(), 50);
    } else if (pageId === 'pageExtintores') {
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase().then(() => loadExtintores(extintorSearchQuery));
        } else {
            loadExtintores(extintorSearchQuery);
        }
    } else if (pageId === 'pageTreinamentosVerificacao') {
        const searchInput = document.getElementById('treinamentosColabSearch');
        if (searchInput) searchInput.value = '';
        filterTreinamentosColaboradores('');
        sincronizarTreinamentosStatusIncremental();
    } else if (pageId === 'pageEpiVerificacao') {
        const searchInput = document.getElementById('epiColabSearch');
        if (searchInput) searchInput.value = '';
        filterEpiColaboradores('');
        sincronizarEpiEntregasIncremental();
        sincronizarEpiEstoqueCampo();
    } else if (pageId === 'pageEpiEntregaForm') {
        setTimeout(() => initEpiEntregaSignature(), 50);
    }
}

function goToConfigSection(secao) {
    const secaoMap = {
        'equipamento': 'pageNovoEquipamento',
        'colaborador': 'pageNovoColaborador',
        'itens': 'pageGerenciarItens'
    };
    const paginaAlvo = secaoMap[secao];
    if (paginaAlvo) {
        showPage(paginaAlvo);
        if (secao === 'itens') loadItemGerenciaSelect();
    }
}

function goBack() {
    if (currentPage === 'pageChecklistForm') {
        showExitConfirmModal();
    } else if (currentPage === 'pageChecklistDetail') {
        showPage('pageHistory');
    } else if (currentPage === 'pageNovoEquipamento' || currentPage === 'pageNovoColaborador' || currentPage === 'pageGerenciarItens') {
        showPage('pageCadastro');
    } else {
        showPage('pageHome');
    }
}

function showExitConfirmModal() {
    const html = `
        <div style="text-align: center; padding: 10px 0;">
            <div style="font-size: 32px; margin-bottom: 12px;">⚠️</div>
            <h3 style="font-size: 16px; font-weight: 700; margin-bottom: 8px; color: var(--text);">Deseja salvar o checklist antes de sair?</h3>
            <p style="font-size: 12px; color: var(--text-light); margin-bottom: 20px;">Escolha se prefere salvar suas alterações ou descartar o rascunho atual.</p>
            
            <div style="display: flex; flex-direction: column; gap: 8px;">
                <button class="save-btn" style="background: var(--success); margin: 0; padding: 12px;" onclick="closeModal(); saveChecklist();">
                    💾 Sim, salvar e sair
                </button>
                <button class="save-btn" style="background: var(--danger); margin: 0; padding: 12px;" onclick="closeModal(); showPage('pageNewChecklist');">
                    🗑️ Sair sem salvar
                </button>
                <button class="save-btn" style="background: #f1f5f9; color: var(--text); margin: 0; padding: 12px; border: 1px solid var(--border);" onclick="closeModal();">
                    ❌ Cancelar (permanecer)
                </button>
            </div>
        </div>
    `;
    showModal(html);
}

// ============================================
// RENDERIZAÇÃO DOS EQUIPAMENTOS
// ============================================

function renderEquipmentGrids() {
    // Nova interface com busca - não precisa mais renderizar grids
}

let currentSuggestions = {};
let selectedCategory = null;

async function showSuggestions(category) {
    const suggestions = document.getElementById('suggestions' + capitalize(category));
    
    const tipos = EQUIPMENT_TYPES[category] || [];
    
    currentSuggestions[category] = { tipos, cadastros: [] };
    selectedCategory = category;
    
    renderSuggestions(category, '', tipos);
    suggestions.classList.add('show');
}

async function filterEquipment(category, query) {
    const suggestions = document.getElementById('suggestions' + capitalize(category));
    
    const tipos = EQUIPMENT_TYPES[category] || [];
    
    if (!query.trim()) {
        currentSuggestions[category] = { tipos, cadastros: [] };
        renderSuggestions(category, '', tipos);
        suggestions.classList.add('show');
        return;
    }
    
    const queryLower = query.toLowerCase();
    
    const tiposFiltrados = tipos.filter(item => 
        item.name.toLowerCase().includes(queryLower) ||
        item.nr.toLowerCase().includes(queryLower)
    );
    
    currentSuggestions[category] = { tipos: tiposFiltrados, cadastros: [] };
    renderSuggestions(category, query, tiposFiltrados);
    suggestions.classList.add('show');
}

function renderSuggestions(category, query, tipos) {
    const suggestions = document.getElementById('suggestions' + capitalize(category));
    let html = '';
    
    if (tipos.length > 0) {
        tipos.forEach(item => {
            html += `
                <div class="suggestion-item" onclick="selectCategoryType('${category}', '${item.id}')">
                    <div class="item-info">
                        <div class="item-name">${item.name}</div>
                        <div class="item-nr">${item.nr} • ${item.items.length} itens</div>
                    </div>
                    <span style="color: var(--text-light); font-size: 18px;">›</span>
                </div>
            `;
        });
    }
    
    if (!html) {
        html = '<div class="no-results">Nenhum tipo de equipamento encontrado</div>';
    }
    
    suggestions.innerHTML = html;
}

function startChecklistWithCadastro(category, equipmentId, patrimonio) {
    startChecklist(category, equipmentId);
    
    setTimeout(async () => {
        const select = document.getElementById('checklistPatrimonio');
        if (select) {
            select.value = patrimonio || '';
            await fillFromCadastro();
        }
    }, 100);
}

function selectEquipment(category, equipmentId) {
    startChecklist(category, equipmentId);
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Fechar sugestões ao clicar fora
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        document.querySelectorAll('.suggestions-list').forEach(el => el.classList.remove('show'));
    }
});

// ============================================
// CADASTRO
// ============================================

function initCadastroSelects() {
    const tipoSelect = document.getElementById('cadastroTipo');
    const categoriaSelect = document.getElementById('cadastroCategoria');
    
    if (tipoSelect) {
        tipoSelect.addEventListener('change', () => {
            const tipo = tipoSelect.value;
            updateCategoriaOptions(tipo);
        });
    }
}

function updateCategoriaOptions(tipo) {
    const categoriaSelect = document.getElementById('cadastroCategoria');
    if (!categoriaSelect) return;
    
    categoriaSelect.innerHTML = '<option value="">Selecione...</option>';
    
    if (!tipo || !EQUIPMENT_TYPES[tipo]) return;
    
    EQUIPMENT_TYPES[tipo].forEach(eq => {
        const option = document.createElement('option');
        option.value = eq.id;
        option.textContent = `${eq.name} (${eq.nr})`;
        categoriaSelect.appendChild(option);
    });
}

async function saveCadastro() {
    const tipo = document.getElementById('cadastroTipo').value;
    const categoria = document.getElementById('cadastroCategoria').value;
    const nome = document.getElementById('cadastroNome').value.trim();
    const patrimonio = document.getElementById('cadastroPatrimonio').value.trim();
    const placa = document.getElementById('cadastroPlaca')?.value.trim() || '';
    const empresa = document.getElementById('cadastroEmpresa').value.trim();
    const obs = document.getElementById('cadastroObs').value.trim();
    
    if (!tipo || !categoria || !nome || !patrimonio) {
        showToast('Preencha todos os campos obrigatórios');
        return;
    }
    
    const patrimonioNorm = patrimonio.trim().toUpperCase();
    
    const existing = await getFromIndexedDB('cadastros', patrimonioNorm);
    if (existing && existing.ativo !== false) {
        showToast('⚠️ Já existe equipamento com patrimônio "' + patrimonioNorm + '"');
        return;
    }
    
    if (existing && existing.ativo === false) {
        if (!confirm('Já existiu um item com patrimônio "' + patrimonioNorm + '" (desativado). Deseja reativar?')) {
            return;
        }
        existing.ativo = true;
        existing.nome = nome;
        existing.empresa = empresa;
        existing.placa = placa;
        existing.obs = obs;
        existing.equipment = EQUIPMENT_TYPES[tipo].find(e => e.id === categoria) || null;
        await saveToIndexedDB('cadastros', existing);
        showToast('Equipamento reativado!');
        
        document.getElementById('cadastroTipo').value = '';
        document.getElementById('cadastroCategoria').innerHTML = '<option value="">Selecione o tipo primeiro...</option>';
        document.getElementById('cadastroNome').value = '';
        document.getElementById('cadastroPatrimonio').value = '';
        if (document.getElementById('cadastroPlaca')) document.getElementById('cadastroPlaca').value = '';
        document.getElementById('cadastroEmpresa').value = '';
        document.getElementById('cadastroObs').value = '';
        
        setTimeout(() => showPage('pageCadastro'), 800);
        return;
    }
    
    const equipment = EQUIPMENT_TYPES[tipo].find(e => e.id === categoria);
    
    const cadastro = {
        id: patrimonioNorm,
        tipo,
        categoria,
        nome,
        patrimonio: patrimonioNorm,
        placa,
        empresa,
        obs,
        equipment: equipment ? { id: equipment.id, name: equipment.name, icon: equipment.icon, nr: equipment.nr } : null,
        timestamp: new Date().toISOString(),
        ativo: true,
        synced: false
    };
    
    await saveToIndexedDB('cadastros', cadastro);
    registrarAuditoria('create', 'cadastros', cadastro.id, `${cadastro.patrimonio} (${cadastro.nome})`);

    document.getElementById('cadastroTipo').value = '';
    document.getElementById('cadastroCategoria').innerHTML = '<option value="">Selecione o tipo primeiro...</option>';
    document.getElementById('cadastroNome').value = '';
    document.getElementById('cadastroPatrimonio').value = '';
    if (document.getElementById('cadastroPlaca')) document.getElementById('cadastroPlaca').value = '';
    document.getElementById('cadastroEmpresa').value = '';
    document.getElementById('cadastroObs').value = '';

    showToast('Equipamento cadastrado!');
    setTimeout(() => showPage('pageCadastro'), 800);
}

async function saveColaborador() {
    const nome = document.getElementById('colabNome').value.trim();
    const funcao = document.getElementById('colabFuncao').value;
    const setor = document.getElementById('colabSetor').value;
    const empresa = document.getElementById('colabEmpresa').value.trim();
    const matricula = document.getElementById('colabMatricula').value.trim();
    const email = document.getElementById('colabEmail').value.trim().toLowerCase();
    const aso = document.getElementById('colabASO').value;
    const nivelAcesso = document.getElementById('colabNivelAcesso').value || 'Tecnico';
    
    const matriculaNorm = matricula ? matricula.trim().toUpperCase() : '';
    
    if (!nome || !funcao || !matriculaNorm || !email) {
        showToast('Preencha todos os campos obrigatórios (Nome, Função, Matrícula e E-mail)');
        return;
    }

    if (!email.includes('@') || !email.includes('.')) {
        showToast('❌ Insira um e-mail válido!');
        return;
    }
    
    if (matriculaNorm) {
        const existing = await getFromIndexedDB('colaboradores', matriculaNorm);
        if (existing && existing.ativo !== false) {
            showToast('⚠️ Já existe colaborador com matrícula "' + matriculaNorm + '"');
            return;
        }
        if (existing && existing.ativo === false) {
            if (!confirm('Já existiu um colaborador com matrícula "' + matriculaNorm + '" (desativado). Deseja reativar?')) {
                return;
            }
            existing.ativo = true;
            existing.nome = nome;
            existing.funcao = funcao;
            existing.setor = setor;
            existing.empresa = empresa;
            existing.email = email;
            existing.aso = aso;
            existing.senha = ''; // Senha zerada até o usuário criar
            existing.nivelAcesso = nivelAcesso;
            await saveToIndexedDB('colaboradores', existing);
            showToast('Colaborador reativado!');

            if (normalizarNivelAcesso(nivelAcesso) === 'Admin') {
                const rpcRes = await alterarNivelAcessoOnlineSupabase(existing.id, nivelAcesso);
                if (!rpcRes.success) {
                    showToast('⚠️ Nível de acesso salvo localmente, mas não foi possível sincronizar com o servidor: ' + (rpcRes.error || 'sem conexão'));
                }
            }

            document.getElementById('colabNome').value = '';
            document.getElementById('colabFuncao').value = '';
            document.getElementById('colabSetor').value = '';
            document.getElementById('colabEmpresa').value = '';
            document.getElementById('colabMatricula').value = '';
            document.getElementById('colabEmail').value = '';
            document.getElementById('colabASO').value = '';
            document.getElementById('colabNivelAcesso').value = 'Tecnico';
            
            setTimeout(() => showPage('pageCadastro'), 800);
            return;
        }
    }
    
    const colaborador = {
        id: matriculaNorm || Date.now().toString(),
        nome,
        funcao,
        setor,
        empresa,
        matricula: matriculaNorm,
        email,
        aso,
        senha: '', // Em branco até o usuário se cadastrar
        nivelAcesso: nivelAcesso,
        timestamp: new Date().toISOString(),
        ativo: true,
        synced: false
    };
    
    try {
        await saveToIndexedDB('colaboradores', colaborador);
        showToast('Colaborador cadastrado!');
        registrarAuditoria('create', 'colaboradores_checklist', colaborador.id, `${colaborador.nome} (Mat. ${colaborador.matricula})`, `Nível: ${nivelAcesso}`);
    } catch (err) {
        console.error('Erro ao cadastrar colaborador no IndexedDB:', err);
        showToast('❌ Erro ao salvar localmente: ' + err.message);
        return;
    }

    if (normalizarNivelAcesso(nivelAcesso) === 'Admin') {
        // Garante que a linha já existe no Supabase antes de tentar promover via RPC
        if (navigator.onLine && isSupabaseConfigured()) {
            await sincronizarItemIndividualSupabase('colaboradores', colaborador);
        }
        const rpcRes = await alterarNivelAcessoOnlineSupabase(colaborador.id, nivelAcesso);
        if (!rpcRes.success) {
            showToast('⚠️ Nível de acesso salvo localmente, mas não foi possível sincronizar com o servidor: ' + (rpcRes.error || 'sem conexão'));
        }
    }

    document.getElementById('colabNome').value = '';
    document.getElementById('colabFuncao').value = '';
    document.getElementById('colabSetor').value = '';
    document.getElementById('colabEmpresa').value = '';
    document.getElementById('colabMatricula').value = '';
    document.getElementById('colabEmail').value = '';
    document.getElementById('colabASO').value = '';
    document.getElementById('colabNivelAcesso').value = 'Tecnico';
    
    setTimeout(() => showPage('pageCadastro'), 800);
}

let gestaoTab = 'equipamentos';

function switchGestaoTab(tab) {
    if (tab === 'itens') {
        showPage('pageGerenciarItens');
        return;
    }
    
    gestaoTab = tab;
    
    document.getElementById('tabEquipamentos').className = tab === 'equipamentos' ? 'status-btn c selected' : 'status-btn na';
    document.getElementById('tabColaboradores').className = tab === 'colaboradores' ? 'status-btn nc selected' : 'status-btn na';
    
    const tabItens = document.getElementById('tabItens');
    if (tabItens) {
        tabItens.className = 'status-btn na';
    }
    
    const btnNovo = document.getElementById('btnNovoCadastro');
    if (btnNovo) {
        if (tab === 'equipamentos') {
            btnNovo.textContent = '+ Novo Equipamento';
        } else if (tab === 'colaboradores') {
            btnNovo.textContent = '+ Novo Colaborador';
        }
    }
    
    document.getElementById('gestaoSearch').value = '';
    loadGestao();
}

function openNovoCadastro() {
    if (gestaoTab === 'equipamentos') {
        loadEmpresaDatalist();
        // Clear equipment form fields
        document.getElementById('cadastroTipo').value = '';
        document.getElementById('cadastroCategoria').innerHTML = '<option value="">Selecione o tipo primeiro...</option>';
        document.getElementById('cadastroNome').value = '';
        document.getElementById('cadastroPatrimonio').value = '';
        document.getElementById('cadastroEmpresa').value = '';
        if (document.getElementById('cadastroSetor')) document.getElementById('cadastroSetor').value = '';
        document.getElementById('cadastroObs').value = '';
        
        // Reset Save Button to default
        const btn = document.querySelector('#pageNovoEquipamento .save-btn');
        if (btn) {
            btn.textContent = 'Cadastrar Equipamento';
            btn.setAttribute('onclick', 'saveCadastro()');
        }
        
        showPage('pageNovoEquipamento');
    } else {
        // Clear collaborator form fields
        document.getElementById('colabNome').value = '';
        document.getElementById('colabFuncao').value = '';
        document.getElementById('colabSetor').value = '';
        document.getElementById('colabEmpresa').value = '';
        document.getElementById('colabMatricula').value = '';
        document.getElementById('colabASO').value = '';
        
        // Reset Save Button to default
        const btn = document.getElementById('btnSaveColaborador');
        if (btn) {
            btn.textContent = 'Cadastrar Colaborador';
            btn.setAttribute('onclick', 'saveColaborador()');
        }
        
        showPage('pageNovoColaborador');
    }
}

async function loadGestao(search = '') {
    const container = document.getElementById('gestaoList');
    const countEl = document.getElementById('gestaoCount');
    const query = search.toLowerCase().trim();

    if (gestaoTab === 'equipamentos') {
        const cadastros = await getAllFromIndexedDB('cadastros');
        let items = [...cadastros];
        items.sort((a, b) => {
            const aAtivo = a.ativo !== false;
            const bAtivo = b.ativo !== false;
            if (aAtivo === bAtivo) return 0;
            return aAtivo ? -1 : 1;
        });

        if (query) {
            items = items.filter(c =>
                (c.patrimonio && c.patrimonio.toLowerCase().includes(query)) ||
                (c.nome && c.nome.toLowerCase().includes(query)) ||
                (c.empresa && c.empresa.toLowerCase().includes(query)) ||
                (c.placa && c.placa.toLowerCase().includes(query))
            );
        }

        countEl.textContent = `${items.length} equipamento(s)`;

        if (items.length === 0) {
            container.innerHTML = `<div class="empty-state"><div class="icon">🚜</div><div class="text">${query ? 'Nenhum resultado para "' + query + '"' : 'Nenhum equipamento cadastrado'}</div></div>`;
            return;
        }

        container.innerHTML = items.map(c => {
            const isAtivo = c.ativo !== false;
            const statusBadge = isAtivo ?
                (c.ultimoChecklist ?
                    `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #d5f5e3; color: #1e8449; font-weight: 600;">🟢 Mobilizado (Verificado)</span>` :
                    `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fadbd8; color: #c0392b; font-weight: 600;">🟢 Mobilizado (Pendente)</span>`) :
                `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #f2f3f4; color: #7f8c8d; font-weight: 600;">🔴 Desmobilizado</span>`;
                
            const opacityStyle = isAtivo ? '' : 'opacity: 0.65; background: #f8f9f9;';
            const pendingBadge = !c.supabase_synced
                ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fff3cd; color: #9a7d0a; font-weight: 600; margin-left: 4px;" title="Ainda não sincronizado com o servidor">⏳ Pendente</span>`
                : '';

            return `
                <div class="history-item" style="flex-wrap: wrap; ${opacityStyle}">
                    <div class="history-info">
                        <div class="history-title">${escapeHTML(c.patrimonio)}${c.placa ? ' [' + escapeHTML(c.placa) + ']' : ''}</div>
                        <div class="history-date">${escapeHTML(c.nome || '')}</div>
                        <div class="history-date">${escapeHTML(c.empresa || '')}</div>
                        <div style="margin-top: 4px;">${statusBadge}${pendingBadge}</div>
                    </div>
                    <div style="display: flex; gap: 4px; align-items: center;">
                        <button onclick="editCadastro('${c.id}')" title="Editar" style="background: var(--primary); color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">✏️</button>
                        <button onclick="deleteCadastroPermanente('${c.id}')" title="Excluir Definitivamente" style="background: var(--danger); color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🗑️</button>
                    </div>
                </div>`;
        }).join('');
    } else {
        const colaboradores = await getAllFromIndexedDB('colaboradores');
        let items = [...colaboradores];
        items.sort((a, b) => {
            const aAtivo = a.ativo !== false;
            const bAtivo = b.ativo !== false;
            if (aAtivo === bAtivo) return 0;
            return aAtivo ? -1 : 1;
        });

        if (query) {
            items = items.filter(c =>
                (c.nome && c.nome.toLowerCase().includes(query)) ||
                (c.empresa && c.empresa.toLowerCase().includes(query)) ||
                (c.matricula && c.matricula.toLowerCase().includes(query))
            );
        }

        countEl.textContent = `${items.length} colaborador(es)`;

        if (items.length === 0) {
            container.innerHTML = `<div class="empty-state"><div class="icon">👥</div><div class="text">${query ? 'Nenhum resultado para "' + query + '"' : 'Nenhum colaborador cadastrado'}</div></div>`;
            return;
        }

        const funcaoIcon = (f) => {
            if (!f) return '👤';
            const lower = f.toLowerCase();
            if (lower.includes('motorista')) return '🚛';
            if (lower.includes('operador')) return '🚜';
            if (lower.includes('mecân') || lower.includes('mecan')) return '🔧';
            if (lower.includes('elétr') || lower.includes('eletro')) return '⚡';
            if (lower.includes('pedreiro')) return '🔨';
            if (lower.includes('servente')) return '👷';
            if (lower.includes('engenheiro')) return '👷‍♂️';
            if (lower.includes('técnico') || lower.includes('tecnico') || lower.includes('tec.')) return '🦺';
            if (lower.includes('vigia')) return '🛡️';
            if (lower.includes('secret')) return '📋';
            if (lower.includes('admin') || lower.includes('aux. admin')) return '📁';
            if (lower.includes('leiturista')) return '📊';
            if (lower.includes('topograf')) return '📐';
            if (lower.includes('enfermeiro')) return '🏥';
            if (lower.includes('assistente social')) return '🤝';
            if (lower.includes('informática')) return '💻';
            if (lower.includes('almoxarifado')) return '📦';
            if (lower.includes('encarreg') || lower.includes('enc.')) return '👷';
            return '👤';
        };

        container.innerHTML = items.map(c => {
            const isAtivo = c.ativo !== false;
            const icon = funcaoIcon(c.funcao);
            const statusBadge = isAtivo ?
                `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #d5f5e3; color: #1e8449; font-weight: 600;">🟢 Ativo</span>` :
                `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #f2f3f4; color: #7f8c8d; font-weight: 600;">🔴 Inativo</span>`;
            const opacityStyle = isAtivo ? '' : 'opacity: 0.65; background: #f8f9f9;';
            const pendingBadge = !c.supabase_synced
                ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fff3cd; color: #9a7d0a; font-weight: 600; margin-left: 4px;" title="Ainda não sincronizado com o servidor">⏳ Pendente</span>`
                : '';

            return `
                <div class="history-item" style="flex-wrap: wrap; ${opacityStyle}">
                    <div class="history-info">
                        <div class="history-title">${icon} ${escapeHTML(c.nome)}</div>
                        <div class="history-date" style="font-weight: 550; color: var(--primary);">${escapeHTML(c.funcao || '')}</div>
                        <div class="history-date">Matrícula: ${escapeHTML(c.matricula || 'N/A')} • Nível: ${escapeHTML(c.nivelAcesso || 'Tecnico')}</div>
                        <div style="margin-top: 4px;">${statusBadge}${pendingBadge}</div>
                    </div>
                    <div style="display: flex; gap: 4px; align-items: center;">
                        ${c.matricula ? `<button onclick="verTreinamentosColaborador('${escapeHTML(c.matricula)}')" title="Ver Treinamentos" style="background: #1e8449; color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🎓</button>
                        <button onclick="abrirColaboradorEpi('${escapeHTML(c.matricula)}')" title="Ver Entregas de EPI" style="background: #b45309; color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🦺</button>
                        <button onclick="gerarQRColaborador('${escapeHTML(c.matricula)}')" title="Gerar QR Code" style="background: #6b21a8; color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🏷️</button>` : ''}
                        <button onclick="editColaborador('${c.id}')" title="Editar" style="background: var(--primary); color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">✏️</button>
                        <button onclick="deleteColaboradorPermanente('${c.id}')" title="Excluir Definitivamente" style="background: var(--danger); color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🗑️</button>
                    </div>
                </div>`;
        }).join('');
    }
}

function filterGestao(query) {
    loadGestao(query);
}

async function editCadastro(id) {
    const cadastro = await getFromIndexedDB('cadastros', id);
    if (!cadastro) return;

    loadEmpresaDatalist();
    showPage('pageNovoEquipamento');

    setTimeout(() => {
        document.getElementById('cadastroTipo').value = cadastro.tipo || '';
        updateCategoriaOptions(cadastro.tipo);
        setTimeout(() => {
            document.getElementById('cadastroCategoria').value = cadastro.categoria || '';
        }, 50);
        document.getElementById('cadastroNome').value = cadastro.nome || '';
        document.getElementById('cadastroPatrimonio').value = cadastro.patrimonio || '';
        if (document.getElementById('cadastroPlaca')) document.getElementById('cadastroPlaca').value = cadastro.placa || '';
        document.getElementById('cadastroEmpresa').value = cadastro.empresa || '';
        document.getElementById('cadastroObs').value = cadastro.obs || '';

        const statusGroup = document.getElementById('groupCadastroStatus');
        if (statusGroup) statusGroup.style.display = 'block';
        const statusSelect = document.getElementById('cadastroStatus');
        if (statusSelect) {
            statusSelect.value = cadastro.ativo !== false ? 'ativo' : 'inativo';
        }

        const btn = document.querySelector('#pageNovoEquipamento .save-btn');
        if (btn) {
            btn.textContent = 'Atualizar Equipamento';
            btn.setAttribute('onclick', `saveCadastroEdit('${id}')`);
        }
    }, 100);
}

async function saveCadastroEdit(id) {
    const oldCadastro = await getFromIndexedDB('cadastros', id);
    if (!oldCadastro) return;

    const newPatrimonio = document.getElementById('cadastroPatrimonio').value.trim().toUpperCase();
    if (!newPatrimonio) {
        showToast('Preencha o patrimônio');
        return;
    }

    if (newPatrimonio !== id.toUpperCase()) {
        const existing = await getFromIndexedDB('cadastros', newPatrimonio);
        if (existing && existing.ativo !== false) {
            showToast('⚠️ Já existe um equipamento com patrimônio "' + newPatrimonio + '"');
            return;
        }
        await deleteFromIndexedDB('cadastros', id);
        if (isSupabaseConfigured()) {
            await supabaseFetch('cadastros', { method: 'DELETE', query: '?id=eq.' + encodeURIComponent(id) });
            await registrarExclusaoRemota('cadastros', id);
            registrarAuditoria('update', 'cadastros', newPatrimonio, `Patrimônio renomeado de "${id}" para "${newPatrimonio}"`);
        }
    }

    const statusVal = document.getElementById('cadastroStatus') ? document.getElementById('cadastroStatus').value : 'ativo';
    const isAtivo = statusVal === 'ativo';

    const cadastro = {
        ...oldCadastro,
        id: newPatrimonio,
        patrimonio: newPatrimonio,
        tipo: document.getElementById('cadastroTipo')?.value || oldCadastro.tipo || '',
        categoria: document.getElementById('cadastroCategoria')?.value || oldCadastro.categoria || '',
        nome: document.getElementById('cadastroNome').value.trim(),
        placa: document.getElementById('cadastroPlaca')?.value.trim() || '',
        empresa: document.getElementById('cadastroEmpresa').value.trim(),
        obs: document.getElementById('cadastroObs').value.trim(),
        ativo: isAtivo,
        synced: false
    };

    await saveToIndexedDB('cadastros', cadastro);
    registrarAuditoria('update', 'cadastros', cadastro.id, `${cadastro.patrimonio} (${cadastro.nome})`);

    // Se o nome, o patrimônio ou a empresa mudou, atualizar os checklists históricos
    // correspondentes - sem isso, um checklist antigo fica preso pra sempre com o texto
    // de empresa que existia quando foi criado, mesmo depois do cadastro ser corrigido
    // (foi exatamente essa lacuna que fez "AR LOCAÇOES" e "AR-LOCAÇOES" aparecerem como
    // duas empresas diferentes nos rankings de não conformidade).
    const oldNome = oldCadastro.nome;
    const oldPatr = oldCadastro.patrimonio;
    const oldEmpresa = oldCadastro.empresa || '';
    const newNome = cadastro.nome;
    const newPatr = cadastro.patrimonio;
    const newEmpresa = cadastro.empresa || '';

    if (oldNome !== newNome || oldPatr !== newPatr || oldEmpresa !== newEmpresa) {
        try {
            const checklists = await getAllFromIndexedDB('checklists');
            for (const c of checklists) {
                const matchPatr = (c.patrimonio && (c.patrimonio.toUpperCase() === oldPatr.toUpperCase() || c.patrimonio.toUpperCase() === newPatr.toUpperCase()));
                const matchPlaca = (c.patrimonio && (
                    (oldCadastro.placa && c.patrimonio.toUpperCase() === oldCadastro.placa.toUpperCase()) ||
                    (cadastro.placa && c.patrimonio.toUpperCase() === cadastro.placa.toUpperCase()) ||
                    (oldCadastro.setor && c.patrimonio.toUpperCase() === oldCadastro.setor.toUpperCase())
                ));

                if (matchPatr || matchPlaca) {
                    let changed = false;
                    if (c.nome !== newNome) {
                        c.nome = newNome;
                        changed = true;
                    }
                    if (c.patrimonio !== newPatr) {
                        c.patrimonio = newPatr;
                        changed = true;
                    }
                    if ((c.empresa || '') === oldEmpresa && oldEmpresa !== newEmpresa) {
                        c.empresa = newEmpresa;
                        changed = true;
                    }
                    if (c.equipment && c.equipment.name !== newNome) {
                        c.equipment.name = newNome;
                        changed = true;
                    }

                    if (changed) {
                        c.synced = false;
                        await saveToIndexedDB('checklists', c);
                        if (isSupabaseConfigured()) {
                            sincronizarItemIndividualSupabase('checklists', c);
                        }
                    }
                }
            }
        } catch (e) {
            console.error('Erro ao atualizar checklists vinculados:', e);
        }
    }

    if (isSupabaseConfigured()) {
        await sincronizarItemIndividualSupabase('cadastros', cadastro);
    }

    showToast(isAtivo ? 'Equipamento atualizado com sucesso!' : 'Equipamento desmobilizado!');

    const btn = document.querySelector('#pageNovoEquipamento .save-btn');
    if (btn) {
        btn.textContent = 'Cadastrar Equipamento';
        btn.setAttribute('onclick', 'saveCadastro()');
    }

    const statusGroup = document.getElementById('groupCadastroStatus');
    if (statusGroup) statusGroup.style.display = 'none';
    const statusSelect = document.getElementById('cadastroStatus');
    if (statusSelect) statusSelect.value = 'ativo';

    document.getElementById('cadastroTipo').value = '';
    document.getElementById('cadastroCategoria').innerHTML = '<option value="">Selecione o tipo primeiro...</option>';
    document.getElementById('cadastroNome').value = '';
    document.getElementById('cadastroPatrimonio').value = '';
    if (document.getElementById('cadastroPlaca')) document.getElementById('cadastroPlaca').value = '';
    document.getElementById('cadastroEmpresa').value = '';
    document.getElementById('cadastroObs').value = '';

    showPage('pageCadastro');
}

async function editColaborador(id) {
    const colab = await getFromIndexedDB('colaboradores', id);
    if (!colab) return;

    showPage('pageNovoColaborador');

    setTimeout(() => {
        document.getElementById('colabNome').value = colab.nome || '';
        document.getElementById('colabFuncao').value = colab.funcao || '';
        document.getElementById('colabSetor').value = colab.setor || '';
        document.getElementById('colabEmpresa').value = colab.empresa || '';
        document.getElementById('colabMatricula').value = colab.matricula || '';
        document.getElementById('colabEmail').value = colab.email || '';
        document.getElementById('colabASO').value = colab.aso || '';
        document.getElementById('colabNivelAcesso').value = colab.nivelAcesso || 'Tecnico';

        const btn = document.getElementById('btnSaveColaborador');
        if (btn) {
            btn.textContent = 'Atualizar Colaborador';
            btn.setAttribute('onclick', `saveColaboradorEdit('${id}')`);
        }
    }, 100);
}

async function saveColaboradorEdit(id) {
    const oldColab = await getFromIndexedDB('colaboradores', id);
    if (!oldColab) return;

    const newMatricula = document.getElementById('colabMatricula').value.trim().toUpperCase();
    const newEmail = document.getElementById('colabEmail').value.trim().toLowerCase();
    
    if (!newMatricula || !newEmail) {
        showToast('Preencha a matrícula e o e-mail');
        return;
    }

    if (!newEmail.includes('@') || !newEmail.includes('.')) {
        showToast('❌ Insira um e-mail válido!');
        return;
    }

    const idNorm = id.toUpperCase();
    if (newMatricula !== idNorm) {
        const existing = await getFromIndexedDB('colaboradores', newMatricula);
        if (existing && existing.ativo !== false) {
            showToast('⚠️ Já existe um colaborador com matrícula "' + newMatricula + '"');
            return;
        }
        await deleteFromIndexedDB('colaboradores', id);
    }

    const newNivelAcesso = document.getElementById('colabNivelAcesso').value || 'Tecnico';

    const colab = {
        ...oldColab,
        id: newMatricula,
        matricula: newMatricula,
        email: newEmail,
        nome: document.getElementById('colabNome').value.trim(),
        funcao: document.getElementById('colabFuncao').value,
        setor: document.getElementById('colabSetor').value,
        empresa: document.getElementById('colabEmpresa').value.trim(),
        aso: document.getElementById('colabASO').value,
        nivelAcesso: newNivelAcesso,
        ativo: true,
        synced: false
    };

    try {
        await saveToIndexedDB('colaboradores', colab);
        showToast('Colaborador atualizado!');
        registrarAuditoria('update', 'colaboradores_checklist', colab.id, `${colab.nome} (Mat. ${colab.matricula})`);
    } catch (err) {
        console.error('Erro ao atualizar colaborador no IndexedDB:', err);
        showToast('❌ Erro ao salvar localmente: ' + err.message);
        return;
    }

    if (normalizarNivelAcesso(newNivelAcesso) !== normalizarNivelAcesso(oldColab.nivelAcesso)) {
        const rpcRes = await alterarNivelAcessoOnlineSupabase(colab.id, newNivelAcesso);
        if (!rpcRes.success) {
            showToast('⚠️ Nível de acesso salvo localmente, mas não foi possível sincronizar com o servidor: ' + (rpcRes.error || 'sem conexão'));
        } else {
            registrarAuditoria('update', 'colaboradores_checklist', colab.id, `${colab.nome} (Mat. ${colab.matricula})`, `Nível de acesso alterado de "${oldColab.nivelAcesso || 'Tecnico'}" para "${newNivelAcesso}"`);
        }
    }

    const btn = document.getElementById('btnSaveColaborador');
    if (btn) {
        btn.textContent = 'Cadastrar Colaborador';
        btn.setAttribute('onclick', 'saveColaborador()');
    }

    document.getElementById('colabNome').value = '';
    document.getElementById('colabFuncao').value = '';
    document.getElementById('colabSetor').value = '';
    document.getElementById('colabEmpresa').value = '';
    document.getElementById('colabMatricula').value = '';
    document.getElementById('colabEmail').value = '';
    document.getElementById('colabASO').value = '';
    document.getElementById('colabNivelAcesso').value = 'Tecnico';
}

async function deleteCadastro(id) {
    return deleteCadastroPermanente(id);
}

async function deleteCadastroPermanente(id) {
    const cadastro = await getFromIndexedDB('cadastros', id);
    const label = cadastro ? `${cadastro.patrimonio || ''} ${cadastro.nome ? '(' + cadastro.nome + ')' : ''}` : id;

    if (!confirm(`Tem certeza que deseja EXCLUIR DEFINITIVAMENTE o equipamento "${label.trim()}" do banco de dados e do aplicativo?`)) return;

    if (isSupabaseConfigured()) {
        if (!navigator.onLine) {
            showToast('⚠️ Você está offline. Conecte-se à internet para excluir definitivamente (evita que o item volte na próxima sincronização).');
            return;
        }
        const delRes = await supabaseFetch('cadastros', {
            method: 'DELETE',
            query: '?id=eq.' + encodeURIComponent(id)
        });
        if (!delRes.success) {
            console.error('Erro ao excluir cadastro do Supabase:', delRes.error);
            showToast('❌ Não foi possível excluir no servidor (' + (delRes.error || 'erro desconhecido') + '). O item não foi removido para evitar que volte sozinho.');
            return;
        }
        console.log('⚡ [Supabase] Cadastro excluído definitivamente:', id);
        await registrarExclusaoRemota('cadastros', id);
        await registrarAuditoria('delete', 'cadastros', id, label.trim());
    }

    await deleteFromIndexedDB('cadastros', id);
    showToast('Equipamento excluído com sucesso');
    loadGestao();
}

async function deleteColaborador(id) {
    return deleteColaboradorPermanente(id);
}

async function deleteColaboradorPermanente(id) {
    const colab = await getFromIndexedDB('colaboradores', id);
    const label = colab ? `${colab.nome || ''} (Matrícula: ${colab.matricula || id})` : id;

    if (!confirm(`Tem certeza que deseja EXCLUIR DEFINITIVAMENTE o colaborador "${label.trim()}" do banco de dados e do aplicativo?`)) return;

    if (isSupabaseConfigured()) {
        if (!navigator.onLine) {
            showToast('⚠️ Você está offline. Conecte-se à internet para excluir definitivamente (evita que o item volte na próxima sincronização).');
            return;
        }
        const delRes = await supabaseFetch('colaboradores_checklist', {
            method: 'DELETE',
            query: '?id=eq.' + encodeURIComponent(id)
        });
        if (!delRes.success) {
            console.error('Erro ao excluir colaborador do Supabase:', delRes.error);
            showToast('❌ Não foi possível excluir no servidor (' + (delRes.error || 'erro desconhecido') + '). O item não foi removido para evitar que volte sozinho.');
            return;
        }
        console.log('⚡ [Supabase] Colaborador excluído definitivamente:', id);
        await registrarExclusaoRemota('colaboradores_checklist', id);
        await registrarAuditoria('delete', 'colaboradores_checklist', id, label.trim());
    }

    await deleteFromIndexedDB('colaboradores', id);
    showToast('Colaborador excluído com sucesso');
    loadGestao();
}

// ============================================
// CADASTROS CACHE (ARQUITETURA OFFLINE)
// ============================================

async function atualizarCadastrosCache() {
    try {
        const cadastros = await getAllFromIndexedDB('cadastros');
        if (Array.isArray(cadastros) && cadastros.length > 0) {
            for (const item of cadastros) {
                await saveToIndexedDB('cadastros_cache', item, true);
            }
            console.log(`📦 [Offline Cache] ${cadastros.length} equipamentos/veículos atualizados em cadastros_cache`);
        }
    } catch (err) {
        console.warn('Erro ao atualizar cadastros_cache:', err);
    }
}

async function getCadastrosByTipo(tipo) {
    let cadastros = [];
    if (!navigator.onLine) {
        try {
            cadastros = await getAllFromIndexedDB('cadastros_cache');
        } catch (e) {
            cadastros = [];
        }
        if (!cadastros || cadastros.length === 0) {
            cadastros = await getAllFromIndexedDB('cadastros');
        }
    } else {
        cadastros = await getAllFromIndexedDB('cadastros');
        if (!cadastros || cadastros.length === 0) {
            try {
                cadastros = await getAllFromIndexedDB('cadastros_cache');
            } catch (e) {
                cadastros = [];
            }
        } else {
            atualizarCadastrosCache().catch(() => {});
        }
    }
    return (cadastros || []).filter(c => c && c.tipo && c.tipo.toLowerCase() === (tipo || '').toLowerCase() && c.ativo !== false);
}

async function getAllCadastros() {
    if (!navigator.onLine) {
        try {
            const cached = await getAllFromIndexedDB('cadastros_cache');
            if (Array.isArray(cached) && cached.length > 0) return cached;
        } catch (e) {}
    }
    const cadastros = await getAllFromIndexedDB('cadastros');
    if (navigator.onLine && Array.isArray(cadastros) && cadastros.length > 0) {
        atualizarCadastrosCache().catch(() => {});
    }
    return cadastros;
}

async function getAllColaboradores() {
    return await getAllFromIndexedDB('colaboradores');
}

// ============================================
// MÓDULO DE EXTINTORES (Fase 1 - cadastro)
// Funções isoladas de propósito: não reaproveitam a lógica de cadastros/checklists
// de equipamento (só a infraestrutura genérica: saveToIndexedDB, supabaseFetch etc).
// ============================================

let extintorSearchQuery = '';

function populateExtintorTipoSelect(selectedId) {
    const select = document.getElementById('extintorTipo');
    if (!select) return;
    select.innerHTML = '<option value="">Selecione...</option>' +
        EXTINTOR_TIPOS.map(t => `<option value="${t.id}">${escapeHTML(t.label)}</option>`).join('');
    if (selectedId) select.value = selectedId;
}

function openNovoExtintor() {
    populateExtintorTipoSelect();
    document.getElementById('extintorId').value = '';
    document.getElementById('extintorCapacidade').value = '';
    document.getElementById('extintorSetor').value = '';
    document.getElementById('extintorLocalizacao').value = '';
    document.getElementById('extintorFabricacao').value = '';
    document.getElementById('extintorUltimaRecarga').value = '';
    document.getElementById('extintorProximaRecarga').value = '';
    document.getElementById('extintorProximoTesteHidrostatico').value = '';
    document.getElementById('extintorObs').value = '';
    document.getElementById('groupExtintorStatus').style.display = 'none';

    const btn = document.querySelector('#pageNovoExtintor .save-btn');
    if (btn) {
        btn.textContent = 'Cadastrar Extintor';
        btn.setAttribute('onclick', 'saveExtintor()');
    }
    showPage('pageNovoExtintor');
}

async function saveExtintor() {
    const id = document.getElementById('extintorId').value.trim().toUpperCase();
    const tipo = document.getElementById('extintorTipo').value;

    if (!id || !tipo) {
        showToast('Preencha o ID e o Tipo do extintor');
        return;
    }

    const existing = await getFromIndexedDB('extintores', id);
    if (existing && existing.ativo !== false) {
        showToast('⚠️ Já existe um extintor com ID "' + id + '"');
        return;
    }

    const extintor = {
        id,
        tipo,
        capacidade: document.getElementById('extintorCapacidade').value.trim(),
        setor: document.getElementById('extintorSetor').value.trim(),
        localizacao: document.getElementById('extintorLocalizacao').value.trim(),
        fabricacao: document.getElementById('extintorFabricacao').value,
        ultimaRecarga: document.getElementById('extintorUltimaRecarga').value,
        proximaRecarga: document.getElementById('extintorProximaRecarga').value,
        proximoTesteHidrostatico: document.getElementById('extintorProximoTesteHidrostatico').value,
        obs: document.getElementById('extintorObs').value.trim(),
        timestamp: new Date().toISOString(),
        ativo: true,
        synced: false
    };

    await saveToIndexedDB('extintores', extintor);
    registrarAuditoria('create', 'extintores', extintor.id, `${extintor.id} (${extintor.tipo})`);

    showToast('Extintor cadastrado!');
    setTimeout(() => showPage('pageExtintores'), 800);
}

async function editExtintor(id) {
    const extintor = await getFromIndexedDB('extintores', id);
    if (!extintor) return;

    showPage('pageNovoExtintor');

    setTimeout(() => {
        populateExtintorTipoSelect(extintor.tipo);
        document.getElementById('extintorId').value = extintor.id || '';
        document.getElementById('extintorCapacidade').value = extintor.capacidade || '';
        document.getElementById('extintorSetor').value = extintor.setor || '';
        document.getElementById('extintorLocalizacao').value = extintor.localizacao || '';
        document.getElementById('extintorFabricacao').value = extintor.fabricacao || '';
        document.getElementById('extintorUltimaRecarga').value = extintor.ultimaRecarga || '';
        document.getElementById('extintorProximaRecarga').value = extintor.proximaRecarga || '';
        document.getElementById('extintorProximoTesteHidrostatico').value = extintor.proximoTesteHidrostatico || '';
        document.getElementById('extintorObs').value = extintor.obs || '';

        const statusGroup = document.getElementById('groupExtintorStatus');
        statusGroup.style.display = 'block';
        document.getElementById('extintorStatus').value = extintor.ativo !== false ? 'ativo' : 'inativo';

        const btn = document.querySelector('#pageNovoExtintor .save-btn');
        if (btn) {
            btn.textContent = 'Atualizar Extintor';
            btn.setAttribute('onclick', `saveExtintorEdit('${id}')`);
        }
    }, 50);
}

async function saveExtintorEdit(id) {
    const oldExtintor = await getFromIndexedDB('extintores', id);
    if (!oldExtintor) return;

    const newId = document.getElementById('extintorId').value.trim().toUpperCase();
    if (!newId) {
        showToast('Preencha o ID do extintor');
        return;
    }

    if (newId !== id.toUpperCase()) {
        const existing = await getFromIndexedDB('extintores', newId);
        if (existing && existing.ativo !== false) {
            showToast('⚠️ Já existe um extintor com ID "' + newId + '"');
            return;
        }
        await deleteFromIndexedDB('extintores', id);
        if (isSupabaseConfigured()) {
            await supabaseFetch('extintores', { method: 'DELETE', query: '?id=eq.' + encodeURIComponent(id) });
            await registrarExclusaoRemota('extintores', id);
        }
    }

    const statusVal = document.getElementById('extintorStatus').value || 'ativo';

    const extintor = {
        ...oldExtintor,
        id: newId,
        tipo: document.getElementById('extintorTipo').value,
        capacidade: document.getElementById('extintorCapacidade').value.trim(),
        setor: document.getElementById('extintorSetor').value.trim(),
        localizacao: document.getElementById('extintorLocalizacao').value.trim(),
        fabricacao: document.getElementById('extintorFabricacao').value,
        ultimaRecarga: document.getElementById('extintorUltimaRecarga').value,
        proximaRecarga: document.getElementById('extintorProximaRecarga').value,
        proximoTesteHidrostatico: document.getElementById('extintorProximoTesteHidrostatico').value,
        obs: document.getElementById('extintorObs').value.trim(),
        ativo: statusVal === 'ativo',
        synced: false
    };

    await saveToIndexedDB('extintores', extintor);
    registrarAuditoria('update', 'extintores', extintor.id, `${extintor.id} (${extintor.tipo})`);

    showToast('Extintor atualizado!');
    setTimeout(() => showPage('pageExtintores'), 800);
}

async function deleteExtintorPermanente(id) {
    const extintor = await getFromIndexedDB('extintores', id);
    const label = extintor ? `${extintor.id} (${extintor.tipo || ''})` : id;

    if (!confirm(`Tem certeza que deseja EXCLUIR DEFINITIVAMENTE o extintor "${label}"?`)) return;

    if (isSupabaseConfigured()) {
        if (!navigator.onLine) {
            showToast('⚠️ Você está offline. Conecte-se à internet para excluir definitivamente.');
            return;
        }
        const delRes = await supabaseFetch('extintores', {
            method: 'DELETE',
            query: '?id=eq.' + encodeURIComponent(id)
        });
        if (!delRes.success) {
            showToast('❌ Não foi possível excluir no servidor (' + (delRes.error || 'erro desconhecido') + ').');
            return;
        }
        await registrarExclusaoRemota('extintores', id);
        await registrarAuditoria('delete', 'extintores', id, label);
    }

    await deleteFromIndexedDB('extintores', id);
    showToast('Extintor excluído com sucesso');
    loadExtintores();
}

function filterExtintores(query) {
    extintorSearchQuery = query || '';
    loadExtintores(extintorSearchQuery);
}

async function loadExtintores(search = '') {
    const container = document.getElementById('extintorList');
    const countEl = document.getElementById('extintorCount');
    const query = (search || '').toLowerCase().trim();

    atualizarPendentesMesExtintores();

    const extintores = await getAllFromIndexedDB('extintores');
    let items = [...extintores];
    items.sort((a, b) => {
        const aAtivo = a.ativo !== false;
        const bAtivo = b.ativo !== false;
        if (aAtivo === bAtivo) return 0;
        return aAtivo ? -1 : 1;
    });

    if (query) {
        items = items.filter(e =>
            (e.id && e.id.toLowerCase().includes(query)) ||
            (e.tipo && e.tipo.toLowerCase().includes(query)) ||
            (e.setor && e.setor.toLowerCase().includes(query))
        );
    }

    countEl.textContent = `${items.length} extintor(es)`;

    if (items.length === 0) {
        container.innerHTML = `<div class="empty-state"><div class="icon">🧯</div><div class="text">${query ? 'Nenhum resultado para "' + escapeHTML(query) + '"' : 'Nenhum extintor cadastrado'}</div></div>`;
        return;
    }

    container.innerHTML = items.map(e => {
        const isAtivo = e.ativo !== false;
        const tipoLabel = (EXTINTOR_TIPOS.find(t => t.id === e.tipo) || {}).label || e.tipo || '';
        const statusBadge = isAtivo
            ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #d5f5e3; color: #1e8449; font-weight: 600;">🟢 Ativo</span>`
            : `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #f2f3f4; color: #7f8c8d; font-weight: 600;">🔴 Inativo</span>`;
        const opacityStyle = isAtivo ? '' : 'opacity: 0.65; background: #f8f9f9;';
        const pendingBadge = !e.supabase_synced
            ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fff3cd; color: #9a7d0a; font-weight: 600; margin-left: 4px;" title="Ainda não sincronizado com o servidor">⏳ Pendente</span>`
            : '';

        return `
            <div class="history-item" style="flex-wrap: wrap; ${opacityStyle}">
                <div class="history-info">
                    <div class="history-title">🧯 ${escapeHTML(e.id)}</div>
                    <div class="history-date">${escapeHTML(tipoLabel)}${e.capacidade ? ' • ' + escapeHTML(e.capacidade) : ''}</div>
                    <div class="history-date">${escapeHTML(e.setor || '')}</div>
                    <div style="margin-top: 4px;">${statusBadge}${pendingBadge}</div>
                </div>
                <div style="display: flex; gap: 4px; align-items: center; flex-wrap: wrap;">
                    <button onclick="startInspecaoExtintor('${e.id}')" title="Inspecionar" style="background: #1e8449; color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🔍</button>
                    <button onclick="abrirExtintorDetail('${e.id}')" title="Histórico" style="background: #2980b9; color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">📋</button>
                    <button onclick="gerarQRExtintor('${e.id}')" title="Gerar QR Code" style="background: #6b21a8; color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🏷️</button>
                    <button onclick="editExtintor('${e.id}')" title="Editar" style="background: var(--primary); color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">✏️</button>
                    <button onclick="deleteExtintorPermanente('${e.id}')" title="Excluir Definitivamente" style="background: var(--danger); color: white; border: none; border-radius: 6px; padding: 6px 8px; font-size: 11px; cursor: pointer;">🗑️</button>
                </div>
            </div>`;
    }).join('');
}

function gerarQRExtintor(id) {
    try {
        const qr = qrcode(0, 'M');
        qr.addData(id);
        qr.make();
        const imgTag = qr.createImgTag(6, 4);
        showModal(`
            <h3 style="margin-top:0;">🏷️ QR Code - ${escapeHTML(id)}</h3>
            <div style="text-align:center; padding: 16px; background: white; border-radius: 8px;">${imgTag}</div>
            <button class="save-btn" style="margin-top: 12px;" onclick="baixarQRExtintor('${id}')">Baixar Imagem</button>
        `);
    } catch (err) {
        showToast('Erro ao gerar QR Code: ' + err.message);
    }
}

async function gerarQRColaborador(matricula) {
    if (!matricula) {
        showToast('Colaborador sem matrícula cadastrada — não é possível gerar QR Code.');
        return;
    }
    try {
        const colaboradores = await getAllFromIndexedDB('colaboradores');
        const colaborador = colaboradores.find(c => c.matricula === matricula);
        const qr = qrcode(0, 'M');
        qr.addData(matricula);
        qr.make();
        const imgTag = qr.createImgTag(6, 4);
        showModal(`
            <h3 style="margin-top:0;">🏷️ QR Code - ${escapeHTML(colaborador?.nome || matricula)}</h3>
            <div style="text-align:center; padding: 16px; background: white; border-radius: 8px;">${imgTag}</div>
            <button class="save-btn" style="margin-top: 12px;" onclick="baixarQRExtintor('${escapeHTML(matricula)}')">Baixar Imagem</button>
        `);
    } catch (err) {
        showToast('Erro ao gerar QR Code: ' + err.message);
    }
}

function baixarQRExtintor(id) {
    const img = document.querySelector('#modalContent img');
    if (!img) return;
    const link = document.createElement('a');
    link.download = id + '.png';
    link.href = img.src;
    link.click();
}

// ============================================
// MÓDULO DE EXTINTORES (Fase 2 - inspeção mensal via QR Code)
// Funções isoladas de propósito: não reaproveitam startChecklist/renderChecklistItems/
// setStatus/saveChecklist (essas têm regras de interdição de veículo que não se aplicam
// aqui), só a infraestrutura genérica (saveToIndexedDB, supabaseFetch etc).
// ============================================

let currentExtintor = null;
let inspecaoExtintorData = {};

async function startInspecaoExtintor(extintorId) {
    const extintor = await getFromIndexedDB('extintores', extintorId);
    if (!extintor || extintor.ativo === false) {
        showToast('Extintor "' + extintorId + '" não encontrado ou inativo.');
        return;
    }

    currentExtintor = extintor;
    inspecaoExtintorData = {};

    const tipoLabel = (EXTINTOR_TIPOS.find(t => t.id === extintor.tipo) || {}).label || extintor.tipo || '';
    document.getElementById('inspecaoExtintorInfo').textContent = `${extintor.id} — ${tipoLabel}${extintor.setor ? ' • ' + extintor.setor : ''}`;
    document.getElementById('inspecaoExtintorDate').value = new Date().toISOString().split('T')[0];

    const sessionStr = localStorage.getItem('active_session');
    const session = sessionStr ? JSON.parse(sessionStr) : null;
    document.getElementById('inspecaoExtintorInspetor').value = session?.nome || '';
    document.getElementById('inspecaoExtintorObs').value = '';

    renderInspecaoExtintorItems();
    showPage('pageInspecaoExtintor');
}

function renderInspecaoExtintorItems() {
    const container = document.getElementById('inspecaoExtintorItems');
    let html = '';

    EXTINTOR_INSPECTION_ITEMS.forEach((item, index) => {
        const riskClass = item.risk === 'high' ? 'badge-risk-high' :
                         item.risk === 'medium' ? 'badge-risk-medium' : 'badge-risk-low';
        const riskText = item.risk === 'high' ? 'RISCO ALTO' :
                        item.risk === 'medium' ? 'RISCO MÉDIO' : 'RISCO BAIXO';

        html += `
            <div class="checklist-item" id="item-ext-${item.id}">
                <div class="item-header">
                    <span class="item-text">${index + 1} - ${escapeHTML(item.text)}</span>
                </div>
                <div class="item-meta">
                    <span class="badge badge-nr">${escapeHTML(item.nr)}</span>
                    <span class="badge ${riskClass}">${riskText}</span>
                </div>
                <div class="status-buttons">
                    <button class="status-btn c" onclick="setStatusExtintor('${item.id}', 'C', this)">✓ Conforme</button>
                    <button class="status-btn nc" onclick="setStatusExtintor('${item.id}', 'NC', this)">✗ Não Conforme</button>
                    <button class="status-btn na" onclick="setStatusExtintor('${item.id}', 'NA', this)">— N/A</button>
                </div>
                <div class="item-observation" id="obs-ext-${item.id}">
                    <textarea placeholder="Observação sobre este item..."
                              onchange="setObservationExtintor('${item.id}', this.value)"></textarea>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function setStatusExtintor(itemId, status, btn) {
    const item = btn.closest('.checklist-item');
    item.querySelectorAll('.status-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');

    const obsDiv = document.getElementById(`obs-ext-${itemId}`);
    if (status === 'NC') {
        obsDiv.classList.add('show');
    } else {
        obsDiv.classList.remove('show');
    }

    if (!inspecaoExtintorData[itemId]) inspecaoExtintorData[itemId] = {};
    inspecaoExtintorData[itemId].status = status;

    updateProgressExtintor();
}

function setObservationExtintor(itemId, value) {
    if (!inspecaoExtintorData[itemId]) inspecaoExtintorData[itemId] = {};
    inspecaoExtintorData[itemId].observation = value;
}

function updateProgressExtintor() {
    const total = EXTINTOR_INSPECTION_ITEMS.length;
    const filled = Object.keys(inspecaoExtintorData).filter(k => inspecaoExtintorData[k].status).length;
    const pct = Math.round((filled / total) * 100);
    document.getElementById('progressFillExtintor').style.width = `${pct}%`;
}

async function saveInspecaoExtintor() {
    if (!currentExtintor) return;

    const inspetor = document.getElementById('inspecaoExtintorInspetor').value.trim();
    const date = document.getElementById('inspecaoExtintorDate').value;

    if (!inspetor) {
        showToast('Preencha o nome do inspetor');
        return;
    }

    const totalItens = EXTINTOR_INSPECTION_ITEMS.length;
    const preenchidos = Object.keys(inspecaoExtintorData).filter(k => inspecaoExtintorData[k].status).length;
    if (preenchidos < totalItens) {
        showToast('Preencha todos os ' + totalItens + ' itens de verificação');
        return;
    }

    let conformes = 0, naoConformes = 0, na = 0;
    Object.values(inspecaoExtintorData).forEach(v => {
        if (v.status === 'C') conformes++;
        else if (v.status === 'NC') naoConformes++;
        else if (v.status === 'NA') na++;
    });

    const inspecao = {
        id: Date.now().toString(),
        extintorId: currentExtintor.id,
        date,
        inspetor,
        statusGeral: naoConformes > 0 ? 'nao_conforme' : 'conforme',
        stats: { conformes, naoConformes, na, total: totalItens },
        items: inspecaoExtintorData,
        observacoes: document.getElementById('inspecaoExtintorObs').value.trim(),
        timestamp: new Date().toISOString(),
        synced: false
    };

    await saveToIndexedDB('inspecoes_extintores', inspecao);
    registrarAuditoria('create', 'inspecoes_extintores', inspecao.id, `Inspeção de ${currentExtintor.id} (${inspecao.statusGeral})`);

    showToast(naoConformes > 0 ? '⚠️ Inspeção salva com não conformidades!' : '✅ Inspeção salva - extintor conforme!');
    setTimeout(() => showPage('pageExtintores'), 1000);
}

async function iniciarInspecaoPorQRExtintor(id) {
    const extintor = await getFromIndexedDB('extintores', id.trim().toUpperCase());
    if (extintor && extintor.ativo !== false) {
        startInspecaoExtintor(extintor.id);
    } else {
        showToast('Extintor "' + id + '" não cadastrado no app.');
    }
}

async function abrirExtintorDetail(id) {
    const extintor = await getFromIndexedDB('extintores', id);
    if (!extintor) return;

    const todasInspecoes = await getAllFromIndexedDB('inspecoes_extintores');
    const inspecoes = todasInspecoes
        .filter(i => i.extintorId === id)
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    const tipoLabel = (EXTINTOR_TIPOS.find(t => t.id === extintor.tipo) || {}).label || extintor.tipo || '';

    let html = `
        <div class="card">
            <div class="card-title">🧯 ${escapeHTML(extintor.id)}</div>
            <div style="font-size: 13px; color: var(--text-light); line-height: 1.6;">
                <div><strong>Tipo:</strong> ${escapeHTML(tipoLabel)}</div>
                ${extintor.capacidade ? `<div><strong>Capacidade:</strong> ${escapeHTML(extintor.capacidade)}</div>` : ''}
                ${extintor.setor ? `<div><strong>Setor:</strong> ${escapeHTML(extintor.setor)}</div>` : ''}
                ${extintor.localizacao ? `<div><strong>Localização:</strong> ${escapeHTML(extintor.localizacao)}</div>` : ''}
                ${extintor.proximaRecarga ? `<div><strong>Próxima Recarga:</strong> ${formatSimpleDate(extintor.proximaRecarga)}</div>` : ''}
            </div>
            <button class="save-btn" style="margin-top: 12px;" onclick="startInspecaoExtintor('${extintor.id}')">🧯 Nova Inspeção</button>
        </div>

        <div class="section-title">Histórico de Inspeções (${inspecoes.length})</div>
    `;

    if (inspecoes.length === 0) {
        html += `<div class="empty-state"><div class="icon">📋</div><div class="text">Nenhuma inspeção registrada ainda</div></div>`;
    } else {
        html += inspecoes.map(i => {
            const isConforme = i.statusGeral !== 'nao_conforme';
            const badge = isConforme
                ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #d5f5e3; color: #1e8449; font-weight: 600;">✅ Conforme</span>`
                : `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fadbd8; color: #c0392b; font-weight: 600;">⚠️ Não Conforme</span>`;
            return `
                <div class="history-item" style="flex-wrap: wrap;">
                    <div class="history-info">
                        <div class="history-title">${formatSimpleDate(i.date)}</div>
                        <div class="history-date">Inspetor: ${escapeHTML(i.inspetor || '')}</div>
                        <div class="history-date">${i.stats?.conformes || 0} conforme(s), ${i.stats?.naoConformes || 0} não conforme(s), ${i.stats?.na || 0} N/A</div>
                        <div style="margin-top: 4px;">${badge}</div>
                    </div>
                </div>`;
        }).join('');
    }

    document.getElementById('extintorDetailContent').innerHTML = html;
    showPage('pageExtintorDetail');
}

// ============================================
// MÓDULO DE EXTINTORES (Fase 3 - painel de vencimento)
// Espelha renderDeadlineAlerts() (app.js), mas como card separado lendo
// extintores/proximaRecarga em vez de checklists/prazoAdequacao - por pedido,
// os dois domínios não se misturam mesmo na tela de alertas.
// ============================================

async function renderExtintorAlerts() {
    const container = document.getElementById('extintorAlertsList');
    const card = document.getElementById('extintorAlertsCard');
    if (!container || !card) return;

    try {
        const extintores = await getAllFromIndexedDB('extintores');
        const ativos = extintores.filter(e => e.ativo !== false);

        if (ativos.length === 0) {
            card.style.display = 'none';
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const alerts = [];
        ativos.forEach(extintor => {
            if (!extintor.proximaRecarga) return;
            const deadline = parseLocalDate(extintor.proximaRecarga);
            deadline.setHours(0, 0, 0, 0);
            const diffDays = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays <= 3) {
                alerts.push({ extintor, diffDays });
            }
        });

        if (alerts.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 15px 0;">
                    <div class="icon" style="font-size: 24px; margin-bottom: 5px;">✅</div>
                    <div class="text" style="font-size: 13px; color: var(--text-light);">Nenhum extintor com recarga vencida ou próxima</div>
                </div>`;
            card.style.display = 'block';
            return;
        }

        alerts.sort((a, b) => a.diffDays - b.diffDays);

        container.innerHTML = alerts.map(({ extintor, diffDays }) => {
            const tipoLabel = (EXTINTOR_TIPOS.find(t => t.id === extintor.tipo) || {}).label || extintor.tipo || '';
            const color = diffDays < 0 ? '#e74c3c' : (diffDays === 0 ? '#e74c3c' : (diffDays === 1 ? '#f39c12' : '#3498db'));
            const bg = diffDays < 0 ? '#fdf2f2' : (diffDays === 0 ? '#fdf2f2' : (diffDays === 1 ? '#fef9e7' : '#ebf5fb'));
            const border = diffDays < 0 ? '#f5b7b1' : (diffDays === 0 ? '#f5b7b1' : (diffDays === 1 ? '#f9e79f' : '#a9cce3'));
            const icon = diffDays < 0 ? '🚫' : (diffDays === 0 ? '🔴' : (diffDays === 1 ? '🟡' : '🔵'));

            let messageText = '';
            if (diffDays < 0) {
                messageText = `⚠️ <strong>Recarga Vencida!</strong> Venceu há ${Math.abs(diffDays)} dia(s).`;
            } else if (diffDays === 0) {
                messageText = `🔴 <strong>Vence Hoje!</strong>`;
            } else if (diffDays === 1) {
                messageText = `🟡 <strong>Vence Amanhã!</strong>`;
            } else {
                messageText = `🔵 <strong>Vence em breve:</strong> Restam ${diffDays} dias.`;
            }

            return `
                <div style="padding: 14px; background: ${bg}; border-left: 5px solid ${color}; border-top: 1px solid ${border}; border-right: 1px solid ${border}; border-bottom: 1px solid ${border}; border-radius: 8px; font-size: 13px; color: #2c3e50; line-height: 1.5; display: flex; align-items: flex-start; gap: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                    <div style="font-size: 18px; line-height: 1; padding-top: 2px;">${icon}</div>
                    <div style="flex: 1;">
                        <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; margin-bottom: 4px;">
                            <span style="font-weight: 700; color: #2c3e50; font-size: 14px;">${escapeHTML(extintor.id)} (${escapeHTML(tipoLabel)})</span>
                            <span style="font-size: 11px; background: rgba(255,255,255,0.7); padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.05); font-weight: 500;">Recarga: ${formatSimpleDate(extintor.proximaRecarga)}</span>
                        </div>
                        <div style="font-size: 12px; color: #34495e; margin-bottom: 4px;">${messageText}</div>
                        <div style="font-size: 11px; color: #95a5a6; margin-top: 4px;">Setor: ${escapeHTML(extintor.setor || '—')}</div>
                    </div>
                </div>
            `;
        }).join('');

        card.style.display = 'block';
    } catch (e) {
        console.error('Erro ao renderizar alertas de extintores:', e);
        card.style.display = 'none';
    }
}

async function atualizarPendentesMesExtintores() {
    const el = document.getElementById('extintorPendentesMes');
    if (!el) return;

    const extintores = await getAllFromIndexedDB('extintores');
    const ativos = extintores.filter(e => e.ativo !== false);

    if (ativos.length === 0) {
        el.style.display = 'none';
        return;
    }

    const inspecoes = await getAllFromIndexedDB('inspecoes_extintores');
    const now = new Date();
    const anoMes = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');

    const inspecionadosEsteMes = new Set(
        inspecoes
            .filter(i => (i.date || '').startsWith(anoMes))
            .map(i => i.extintorId)
    );

    const pendentes = ativos.filter(e => !inspecionadosEsteMes.has(e.id));

    if (pendentes.length === 0) {
        el.style.display = 'block';
        el.innerHTML = `<div style="padding: 10px 12px; background: #d5f5e3; border-radius: 8px; color: #1e8449; font-size: 12px; font-weight: 600;">✅ Todos os extintores foram inspecionados este mês!</div>`;
    } else {
        el.style.display = 'block';
        el.innerHTML = `<div style="padding: 10px 12px; background: #fff3cd; border-radius: 8px; color: #9a7d0a; font-size: 12px; font-weight: 600;">⏳ ${pendentes.length} extintor(es) pendente(s) de inspeção este mês</div>`;
    }
}

// ============================================
// ITENS CUSTOMIZADOS POR TIPO DE EQUIPAMENTO
// ============================================

function getEffectiveItems(equipment) {
    if (!equipment) return [];
    const baseItems = equipment.items || [];

    // Prioriza a configuração sincronizada do Supabase (gerida pelo Painel Gerencial -
    // checklist_item_settings, atualizada por sincronizarChecklistItemSettings()) sobre
    // o custom_type_settings antigo, local a este aparelho - que fica só como fallback
    // pros tipos de equipamento que a fonte compartilhada ainda não cobre (ou antes da
    // primeira sincronização num aparelho novo).
    const syncedSettings = JSON.parse(localStorage.getItem('checklist_item_settings_synced') || '{}');
    const localSettings = JSON.parse(localStorage.getItem('custom_type_settings') || '{}');
    const typeSettings = syncedSettings[equipment.id] || localSettings[equipment.id] || {};

    const disabled = typeSettings.disabledItems || [];
    const custom = typeSettings.customItems || [];
    
    const filtered = baseItems.filter(item => !disabled.includes(item.id));
    const customItems = custom.map(item => ({
        id: item.id,
        text: item.text,
        nr: item.nr || equipment.nr || '',
        risk: item.risk || 'medium'
    }));
    return [...filtered, ...customItems];
}

// ============================================
// CHECKLIST
// ============================================

function startChecklist(category, equipmentId) {
    const equipment = EQUIPMENT_TYPES[category].find(e => e.id === equipmentId);
    if (!equipment) return;

    currentEquipment = equipment;
    currentCadastro = null;
    checklistData = {};
    clearReinspectionState();
    
    // Inicializar dados do formulário
    document.getElementById('checklistDate').value = dataHojeChecklist();
    document.getElementById('checklistPatrimonio').value = '';
    const nomeInput = document.getElementById('checklistNome');
    const empresaInput = document.getElementById('checklistEmpresa');
    nomeInput.value = equipment.name;
    empresaInput.value = '';
    lockEquipmentFields(false);
    document.getElementById('checklistOperador').value = '';
    document.getElementById('checklistObservacoes').value = '';
    document.getElementById('checklistSSTSelect').value = '';
    document.getElementById('checklistResponsavelSelect').value = '';
    
    // Carregar cadastros deste tipo
    loadCadastroSelect(category);
    loadResponsavelSelect();
    loadEmpresaDatalist();

    clearSignature();
    clearSignatureResponsavel();
    renderChecklistItems(equipment, currentCadastro);
    atualizarCoresDoMesApp(document.getElementById('checklistDate')?.value);
    showPage('pageChecklistForm');
}

async function loadCadastroSelect(category) {
    const cadastros = await getCadastrosByTipo(category);
    const select = document.getElementById('checklistPatrimonio');
    
    select.innerHTML = '<option value="">Selecione um equipamento cadastrado...</option>';
    
    const seen = new Set();
    const cadastrosUnicos = [];
    cadastros.forEach(c => {
        const key = (c.patrimonio || '').trim().toUpperCase();
        if (key && !seen.has(key)) {
            seen.add(key);
            cadastrosUnicos.push(c);
        }
    });

    cadastrosUnicos.forEach(c => {
        const option = document.createElement('option');
        option.value = c.patrimonio;
        option.textContent = `${c.patrimonio}${c.placa ? ' [' + c.placa + ']' : ''} - ${c.nome} (${c.empresa || 'Sem empresa'})`;
        option.dataset.nome = c.nome || '';
        option.dataset.empresa = c.empresa || '';
        select.appendChild(option);
    });
    
    if (cadastrosUnicos.length === 0) {
        select.innerHTML = '<option value="">Nenhum equipamento cadastrado para este tipo</option>';
    }
}

function lockEquipmentFields(lock) {
    const nomeInput = document.getElementById('checklistNome');
    const empresaInput = document.getElementById('checklistEmpresa');
    if (!nomeInput || !empresaInput) return;
    
    if (lock) {
        nomeInput.disabled = true;
        empresaInput.disabled = true;
        nomeInput.style.backgroundColor = '#f1f5f9';
        empresaInput.style.backgroundColor = '#f1f5f9';
    } else {
        nomeInput.disabled = false;
        empresaInput.disabled = false;
        nomeInput.style.backgroundColor = '';
        empresaInput.style.backgroundColor = '';
    }
}

async function fillFromCadastro() {
    const select = document.getElementById('checklistPatrimonio');
    const option = select.options[select.selectedIndex];
    const nomeInput = document.getElementById('checklistNome');
    const empresaInput = document.getElementById('checklistEmpresa');

    if (!select.value) {
        nomeInput.value = currentEquipment?.name || '';
        empresaInput.value = '';
        lockEquipmentFields(false);
        currentCadastro = null;
        renderChecklistItems(currentEquipment);
        return;
    }

    nomeInput.value = option.dataset.nome || currentEquipment?.name || '';
    empresaInput.value = option.dataset.empresa || '';
    lockEquipmentFields(true);

    const cadastro = await getFromIndexedDB('cadastros', select.value);
    if (cadastro) {
        currentCadastro = cadastro;
        renderChecklistItems(currentEquipment, cadastro);
    }
}

function renderChecklistItems(equipment, cadastro) {
    const container = document.getElementById('checklistItems');
    let currentSection = null;
    const items = getEffectiveItems(equipment);

    let html = '';
    items.forEach((item, index) => {
        // Seção (apenas para veículos)
        if (item.section && item.section !== currentSection) {
            currentSection = item.section;
            html += `<div class="section-title" style="font-size: 14px; margin-top: 16px; color: ${currentSection === 'INTERDIÇÃO' ? 'var(--danger)' : 'var(--warning)'}">
                ${currentSection === 'INTERDIÇÃO' ? '🚫 ITENS DE INTERDIÇÃO' : '🔧 ITENS DE CORREÇÃO'}
            </div>`;
        }
        
        const riskClass = item.risk === 'high' ? 'badge-risk-high' : 
                         item.risk === 'medium' ? 'badge-risk-medium' : 'badge-risk-low';
        const riskText = item.risk === 'high' ? 'RISCO ALTO' : 
                        item.risk === 'medium' ? 'RISCO MÉDIO' : 'RISCO BAIXO';
        
        const isReinspectFailure = itensComFalhaAnterior.includes(String(item.id));
        const itemStyle = isReinspectFailure ? 
            `border-left: 5px solid var(--warning); background: #fffcf4; border-top: 1px solid #f9e79f; border-right: 1px solid #f9e79f; border-bottom: 1px solid #f9e79f;` : 
            '';
        const failureBadge = isReinspectFailure ? 
            `<span class="badge" style="background: #fff9e6; color: #b78a00; border: 1px solid #ffe8a1; font-weight: 700; font-size: 10px; margin-left: 6px;">⚠️ FALHA ANTERIOR</span>` : 
            '';

        html += `
            <div class="checklist-item" id="item-${item.id}" style="${itemStyle}">
                <div class="item-header">
                    <span class="item-text">${index + 1} - ${item.text} ${failureBadge}</span>
                </div>
                <div class="item-meta">
                    <span class="badge badge-nr">${item.nr}</span>
                    <span class="badge ${riskClass}">${riskText}</span>
                </div>
                <div class="status-buttons">
                    <button class="status-btn c" onclick="setStatus('${item.id}', 'C', this)">✓ Conforme</button>
                    <button class="status-btn nc" onclick="setStatus('${item.id}', 'NC', this)">✗ Não Conforme</button>
                    <button class="status-btn na" onclick="setStatus('${item.id}', 'NA', this)">— N/A</button>
                </div>
                <div class="item-observation" id="obs-${item.id}">
                    <textarea placeholder="Observação sobre este item..."
                              onchange="setObservation('${item.id}', this.value)"></textarea>
                </div>
                <div class="item-foto" style="margin-top: 8px;">
                    <input type="file" accept="image/*" capture="environment" id="fotoInputCamera-${item.id}" style="display:none" onchange="onFotoItemSelecionada('${item.id}', this)">
                    <input type="file" accept="image/*" id="fotoInputGaleria-${item.id}" style="display:none" onchange="onFotoItemSelecionada('${item.id}', this)">
                    <button type="button" onclick="capturarFotoItem('${item.id}', 'camera')" style="background: #f0f0f5; border: 1px solid var(--border); color: var(--text); padding: 6px 10px; border-radius: 6px; font-size: 11.5px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; vertical-align: middle;">
                        📷 Câmera
                    </button>
                    <button type="button" onclick="capturarFotoItem('${item.id}', 'galeria')" style="background: #f0f0f5; border: 1px solid var(--border); color: var(--text); padding: 6px 10px; border-radius: 6px; font-size: 11.5px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; vertical-align: middle; margin-left: 6px;">
                        🖼️ Galeria
                    </button>
                    <span id="fotoPreview-${item.id}" style="display: inline-block; vertical-align: middle;"></span>
                </div>
            </div>
        `;
    });
    
    html += `
        <div style="margin-top: 24px; padding: 16px; background: #f8f9fa; border: 2px dashed #27ae60; border-radius: 12px; text-align: center;">
            <p style="margin: 0 0 10px; font-size: 12px; color: var(--text-light); font-weight: 600;">Sentiu falta de algum item neste checklist? (ex: Ar-Condicionado, Cinto de Segurança...)</p>
            <button type="button" onclick="abrirModalAdicionarItemCustomChecklist()" style="background: #27ae60; color: white; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 3px 8px rgba(39, 174, 96, 0.25);">
                ➕ Adicionar Item Extra a este Checklist
            </button>
        </div>
    `;

    container.innerHTML = html;
}

function abrirModalAdicionarItemCustomChecklist() {
    const html = `
        <div style="padding: 4px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                <h3 style="margin: 0; font-size: 16px; color: var(--primary);">➕ Adicionar Item Extra ao Checklist</h3>
                <button onclick="closeModal()" style="background: none; border: none; font-size: 20px; cursor: pointer;">✕</button>
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" style="font-size: 12px; font-weight: bold;">Nome do Item de Verificação *</label>
                <input type="text" id="customItemText" class="form-input" placeholder="Ex: Ar-Condicionado, Condições do Estepe..." style="width: 100%; padding: 8px; border-radius: 6px;">
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
                <div>
                    <label class="form-label" style="font-size: 12px; font-weight: bold;">Norma / NR</label>
                    <input type="text" id="customItemNR" class="form-input" value="NR-12" style="width: 100%; padding: 8px; border-radius: 6px;">
                </div>
                <div>
                    <label class="form-label" style="font-size: 12px; font-weight: bold;">Grau de Risco</label>
                    <select id="customItemRisk" class="form-select" style="width: 100%; padding: 8px; border-radius: 6px;">
                        <option value="medium">RISCO MÉDIO</option>
                        <option value="high">RISCO ALTO</option>
                        <option value="low">RISCO BAIXO</option>
                    </select>
                </div>
            </div>

            <div style="margin-bottom: 14px; font-size: 12px;">
                <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
                    <input type="checkbox" id="customItemSavePermanently" checked>
                    <strong>Salvar este item para este modelo de equipamento</strong>
                </label>
            </div>

            <div style="display: flex; gap: 8px; margin-top: 14px;">
                <button onclick="confirmarAdicionarItemCustomChecklist()" class="save-btn" style="flex: 1; padding: 10px; font-weight: bold; background: #27ae60;">
                    Adicionar ao Checklist
                </button>
                <button onclick="closeModal()" class="save-btn" style="background: #95a5a6; padding: 10px;">
                    Cancelar
                </button>
            </div>
        </div>
    `;
    showModal(html);
}

async function confirmarAdicionarItemCustomChecklist() {
    const textInput = document.getElementById('customItemText');
    const nrInput = document.getElementById('customItemNR');
    const riskInput = document.getElementById('customItemRisk');
    const permInput = document.getElementById('customItemSavePermanently');

    const text = textInput ? textInput.value.trim() : '';
    if (!text) {
        showToast('⚠️ Digite o nome do item de verificação');
        return;
    }

    const nr = nrInput ? nrInput.value.trim() || 'NR-12' : 'NR-12';
    const risk = riskInput ? riskInput.value : 'medium';
    const savePermanently = permInput ? permInput.checked : false;

    const newItemId = 'custom_' + Date.now();
    const newItem = {
        id: newItemId,
        text: text,
        nr: nr,
        risk: risk,
        custom: true
    };

    if (currentEquipment) {
        if (!currentEquipment.items) currentEquipment.items = [];
        currentEquipment.items.push(newItem);

        if (savePermanently && currentEquipment.id) {
            try {
                if (typeof saveCustomItem === 'function') {
                    const category = currentEquipment.category || currentEquipment.tipo || 'veiculos';
                    await saveCustomItem(category, currentEquipment.id, newItem);
                }
            } catch (e) {
                console.error('Erro ao salvar item customizado permanentemente:', e);
            }
        }
    }

    closeModal();
    renderChecklistItems(currentEquipment, currentCadastro);
    showToast(`✅ Item "${text}" adicionado ao checklist!`);
}

function setStatus(itemId, status, btn) {
    // Atualizar UI
    const item = btn.closest('.checklist-item');
    item.querySelectorAll('.status-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    
    // Mostrar/esconder observação
    const obsDiv = document.getElementById(`obs-${itemId}`);
    if (status === 'NC') {
        obsDiv.classList.add('show');
    } else {
        obsDiv.classList.remove('show');
    }
    
    // Salvar dados
    if (!checklistData[itemId]) checklistData[itemId] = {};
    checklistData[itemId].status = status;
    
    // Auto-interdição se item de interdição for marcado como NC
    if (status === 'NC' && currentEquipment) {
        const items = getEffectiveItems(currentEquipment);
        const currentItem = items.find(i => String(i.id) === String(itemId));
        if (currentItem && currentItem.section === 'INTERDIÇÃO') {
            const btnInterditar = document.querySelector("button[onclick*=\"'interditado'\"]");
            if (btnInterditar) {
                setStatusChecklist('interditado', btnInterditar);
            }
        }
    }
    
    updateProgress();
}

function setObservation(itemId, value) {
    if (!checklistData[itemId]) checklistData[itemId] = {};
    checklistData[itemId].observation = value;
}

// ============================================
// FOTOS DE EVIDÊNCIA DOS ITENS DE CHECKLIST
// ============================================
// Fluxo: a foto é comprimida e guardada como Blob no IndexedDB local (funciona 100%
// offline). Se houver internet, o envio ao Supabase Storage já é tentado na hora;
// senão fica pendente e sincronizarFotosPendentes() tenta de novo no próximo sync.
// O checklist guarda só uma referência leve (fotoLocalId e, depois, fotoUrl) — nunca
// a imagem inteira — para o sync de dados continuar rápido e leve.

function comprimirFotoParaBlob(file, maxWidth = 1280, quality = 0.7) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const reader = new FileReader();
        reader.onload = (e) => { img.src = e.target.result; };
        reader.onerror = () => reject(new Error('Falha ao ler a imagem'));
        img.onload = () => {
            let { width, height } = img;
            if (width > maxWidth) {
                height = Math.round(height * (maxWidth / width));
                width = maxWidth;
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            canvas.toBlob(blob => {
                if (blob) resolve(blob); else reject(new Error('Falha ao comprimir a imagem'));
            }, 'image/jpeg', quality);
        };
        img.onerror = () => reject(new Error('Arquivo de imagem inválido'));
        reader.readAsDataURL(file);
    });
}

function capturarFotoItem(itemId, origem) {
    const inputId = origem === 'camera' ? 'fotoInputCamera-' : 'fotoInputGaleria-';
    const input = document.getElementById(inputId + itemId);
    if (input) input.click();
}

async function onFotoItemSelecionada(itemId, inputEl) {
    const file = inputEl.files && inputEl.files[0];
    inputEl.value = '';
    if (!file) return;

    showToast('📷 Processando foto...');
    try {
        const blob = await comprimirFotoParaBlob(file);
        
        // Gerar DataURL base64 para resiliência offline máxima
        const base64 = await new Promise(res => {
            const reader = new FileReader();
            reader.onload = e => res(e.target.result);
            reader.onerror = () => res(null);
            reader.readAsDataURL(blob);
        });

        const fotoId = 'foto_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        await saveToIndexedDB('fotos', { 
            id: fotoId, 
            blob: blob, 
            base64: base64, 
            uploaded: false, 
            createdAt: new Date().toISOString() 
        }, true);

        if (!checklistData[itemId]) checklistData[itemId] = {};
        checklistData[itemId].fotoLocalId = fotoId;
        delete checklistData[itemId].fotoBlob;
        delete checklistData[itemId].fotoBase64;
        delete checklistData[itemId].fotoUrl;

        renderFotoPreviewItem(itemId, blob);
        showToast('📷 Foto anexada!');

        // Upload silencioso em background apenas se online (sem bloquear o formulário em caso de falha)
        if (navigator.onLine && isSupabaseConfigured()) {
            uploadFotoParaSupabase(fotoId, blob).then(publicUrl => {
                if (publicUrl && checklistData[itemId] && checklistData[itemId].fotoLocalId === fotoId) {
                    checklistData[itemId].fotoUrl = publicUrl;
                }
            }).catch(uploadErr => {
                console.log('Upload de foto ficará pendente para a fila de sincronização:', uploadErr);
            });
        }
    } catch (e) {
        console.error('Erro ao processar foto:', e);
        showToast('❌ Não foi possível processar a foto.');
    }
}

function renderFotoPreviewItem(itemId, blobOrUrl) {
    const container = document.getElementById('fotoPreview-' + itemId);
    if (!container) return;
    const src = blobOrUrl instanceof Blob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
    container.innerHTML = `
        <div style="position: relative; display: inline-block; margin-left: 8px; vertical-align: middle;">
            <img src="${escapeHTML(src)}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 8px; border: 1px solid var(--border); cursor: pointer;" onclick="ampliarFoto('${escapeHTML(src)}')">
            <button type="button" onclick="removerFotoItem('${itemId}')" title="Remover foto" style="position: absolute; top: -6px; right: -6px; background: var(--danger); color: white; border: none; border-radius: 50%; width: 18px; height: 18px; font-size: 10px; cursor: pointer; line-height: 1;">✕</button>
        </div>`;
}

function removerFotoItem(itemId) {
    if (checklistData[itemId]) {
        delete checklistData[itemId].fotoLocalId;
        delete checklistData[itemId].fotoUrl;
        delete checklistData[itemId].fotoBase64;
        delete checklistData[itemId].fotoBlob;
    }
    const container = document.getElementById('fotoPreview-' + itemId);
    if (container) container.innerHTML = '';
}

function ampliarFoto(src) {
    showModal(`<div style="text-align:center;"><img src="${escapeHTML(src)}" style="max-width:100%; border-radius: 8px;"></div>`);
}

async function uploadFotoParaSupabase(fotoId, blob) {
    if (!isSupabaseConfigured()) return null;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return null;
    }
    const url = getSupabaseUrl();
    const path = fotoId + '.jpg';
    try {
        const headersAuth = (typeof window.cabecalhosSupabaseCampo === 'function')
            ? await window.cabecalhosSupabaseCampo({
                'Content-Type': 'image/jpeg',
                'x-upsert': 'true'
            })
            : {
                'apikey': getSupabaseKey(),
                'Authorization': `Bearer ${(typeof window.authTokenCampo === 'function' ? await window.authTokenCampo() : '')}`,
                'Content-Type': 'image/jpeg',
                'x-upsert': 'true'
            };
        const res = await fetch(`${url}/storage/v1/object/nc-fotos/${path}`, {
            method: 'POST',
            headers: headersAuth,
            body: blob
        });
        if (!res.ok) {
            console.error('Erro ao enviar foto:', await res.text());
            return null;
        }
        const publicUrl = `${url}/storage/v1/object/public/nc-fotos/${path}`;
        const foto = await getFromIndexedDB('fotos', fotoId);
        if (foto) {
            foto.uploaded = true;
            foto.url = publicUrl;
            await saveToIndexedDB('fotos', foto, true);
        }
        return publicUrl;
    } catch (e) {
        console.error('Erro ao enviar foto para o Supabase Storage:', e);
        return null;
    }
}

async function sincronizarFotosPendentes() {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }
    try {
        const checklists = await getAllFromIndexedDB('checklists');
        for (const checklist of checklists) {
            if (!checklist.items) continue;
            let mudou = false;
            for (const [itemId, data] of Object.entries(checklist.items)) {
                if (itemId === '_form' || !data || !data.fotoLocalId || data.fotoUrl) continue;
                const foto = await getFromIndexedDB('fotos', data.fotoLocalId);
                if (!foto || !foto.blob) continue;
                const publicUrl = await uploadFotoParaSupabase(data.fotoLocalId, foto.blob);
                if (publicUrl) {
                    data.fotoUrl = publicUrl;
                    mudou = true;
                }
            }
            if (mudou) {
                await saveToIndexedDB('checklists', checklist, true);
                await sincronizarItemIndividualSupabase('checklists', checklist);
            }
        }
    } catch (e) {
        console.warn('Erro ao sincronizar fotos pendentes:', e);
    }
}

// ============================================
// BLINDAGEM DE EGRESS — CHECKLISTS (CAMPO)
// ============================================
const CHECKLISTS_CAMPO_SELECT_LEVE = 'id,date,patrimonio,nome,empresa,operador,observacoes,responsavel,sst,status_checklist,prazo_adequacao,conformes,nao_conformes,na,total,equipment,drive_file_url,drive_synced_at,origem,created_at';
const CHECKLISTS_CAMPO_SELECT_DETALHE = 'id,items,signature,signature_responsavel';
const CHECKLISTS_CAMPO_REVALIDACAO_LEVE_MS = 60 * 60 * 1000;
const EPI_ENTREGAS_CAMPO_SELECT_LEVE = 'id,matricula,nome,funcao,setor,epi_catalogo_id,quantidade,data_entrega,tipo_entrega,motivo_reposicao,entregue_por,observacoes,origem,created_at';

function checklistEhApenasCabecalhoLeve(c) {
    return !!(c && c._detalheCarregado === false);
}

function converterCabecalhoChecklistParaPatch(item) {
    return {
        date: item.date || '',
        patrimonio: String(item.patrimonio || '').toUpperCase(),
        nome: item.nome || item.equipment?.name || '',
        empresa: item.empresa || '',
        operador: item.operador || '',
        observacoes: item.observacoes || '',
        responsavel: item.responsavel || '',
        sst: item.sst || '',
        status_checklist: normalizarStatusChecklist(item.statusChecklist, item),
        prazo_adequacao: item.prazoAdequacao || ''
    };
}

async function enviarChecklistParaSupabaseSeguro(checklist) {
    if (checklistEhApenasCabecalhoLeve(checklist)) {
        const res = await supabaseFetch('checklists', {
            method: 'PATCH',
            query: '?id=eq.' + encodeURIComponent(String(checklist.id).trim()),
            body: converterCabecalhoChecklistParaPatch(checklist)
        });
        return { res, apenasCabecalho: true };
    }
    const spObj = converterParaSupabase('checklists', checklist);
    const res = await supabaseFetch('checklists', {
        method: 'POST',
        query: '?on_conflict=id',
        prefer: 'resolution=merge-duplicates',
        body: spObj
    });
    return { res, apenasCabecalho: false };
}

function sanitizarItemsChecklistParaNuvem(items) {
    if (!items || typeof items !== 'object' || Array.isArray(items)) return {};
    const limpo = {};
    for (const [k, v] of Object.entries(items)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
            const copia = {};
            for (const [prop, val] of Object.entries(v)) {
                if (prop === 'fotoBase64' || prop === 'fotoBlob') continue;
                copia[prop] = val;
            }
            limpo[k] = copia;
        } else {
            limpo[k] = v;
        }
    }
    return limpo;
}

function mesclarChecklistLeveComLocal(remoto, local) {
    if (!local) return remoto;
    const localTemDetalhe = local._detalheCarregado === true
        || !!local.signature
        || !!local.signatureResponsavel
        || (local.items && typeof local.items === 'object' && Object.keys(local.items).some(k => k !== '_form' && !k.startsWith('nc_import_')));
    const localTemNcs = local.items && typeof local.items === 'object' && Object.keys(local.items).length > 0;
    return {
        ...remoto,
        items: localTemDetalhe
            ? sanitizarItemsChecklistParaNuvem(local.items)
            : (localTemNcs ? sanitizarItemsChecklistParaNuvem(local.items) : (remoto.items || {})),
        signature: local.signature || remoto.signature || null,
        signatureResponsavel: local.signatureResponsavel || remoto.signatureResponsavel || null,
        _detalheCarregado: localTemDetalhe || remoto._detalheCarregado === true
    };
}

async function garantirDetalheChecklistCampo(checklist) {
    if (!checklist || !checklist.id) return checklist;
    const jaTemLocal = checklist._detalheCarregado === true
        || checklist.synced === false
        || checklist.supabase_synced === false
        || !!checklist.signature
        || !!checklist.signatureResponsavel
        || (checklist.items && typeof checklist.items === 'object' && Object.keys(checklist.items).some(k => k !== '_form' && !k.startsWith('nc_import_')));
    if (jaTemLocal) {
        if (checklist.items) checklist.items = sanitizarItemsChecklistParaNuvem(checklist.items);
        return checklist;
    }
    if (!isSupabaseConfigured() || !navigator.onLine) return checklist;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return checklist;
    }
    try {
        const res = await supabaseFetch('checklists', {
            query: '?id=eq.' + encodeURIComponent(String(checklist.id).trim()) + '&select=' + CHECKLISTS_CAMPO_SELECT_DETALHE + '&limit=1'
        });
        if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
            const det = res.data[0];
            checklist.items = sanitizarItemsChecklistParaNuvem(det.items || checklist.items || {});
            checklist.signature = det.signature || checklist.signature || null;
            checklist.signatureResponsavel = det.signature_responsavel || checklist.signatureResponsavel || null;
            checklist._detalheCarregado = true;
            checklist.stats = recalcularStatsChecklist(checklist);
            await saveToIndexedDB('checklists', checklist, true);
        }
    } catch (e) {
        console.warn('Aviso ao carregar detalhe sob demanda do checklist:', e);
    }
    return checklist;
}

// ============================================
// FILA DE SINCRONIZAÇÃO OFFLINE (SYNC QUEUE)
// ============================================

async function enfileirarChecklistParaSync(checklist) {
    if (!checklist || !checklist.id) return;
    try {
        const fotosPendentes = [];
        if (checklist.items) {
            for (const [k, v] of Object.entries(checklist.items)) {
                if (k === '_form' || !v || !v.fotoLocalId || v.fotoUrl) continue;
                const fotoObj = await getFromIndexedDB('fotos', v.fotoLocalId);
                fotosPendentes.push({
                    itemId: k,
                    fotoLocalId: v.fotoLocalId,
                    blob: fotoObj?.blob || v.fotoBlob || null,
                    base64: fotoObj?.base64 || v.fotoBase64 || null
                });
            }
        }

        const checklistLimpo = {
            ...checklist,
            items: sanitizarItemsChecklistParaNuvem(checklist.items)
        };

        const queueItem = {
            id: String(checklist.id).trim(),
            tipo: 'checklist',
            data: checklistLimpo,
            fotosPendentes: fotosPendentes,
            criadoEm: new Date().toISOString(),
            tentativas: 0,
            status: 'pendente'
        };

        await saveToIndexedDB('sync_queue', queueItem, true);
        console.log(`📥 [SyncQueue] Checklist ${checklist.id} enfileirado para sincronização offline.`);
    } catch (e) {
        console.error('Erro ao enfileirar checklist para sincronização:', e);
    }
}

async function enfileirarIssueParaSync(issue) {
    if (!issue || !issue.id) return;
    try {
        const queueItem = {
            id: String(issue.id).trim(),
            tipo: 'issue',
            data: issue,
            criadoEm: new Date().toISOString(),
            tentativas: 0,
            status: 'pendente'
        };
        await saveToIndexedDB('sync_queue', queueItem, true);
        console.log(`📥 [SyncQueue] Relato de problema ${issue.id} enfileirado para sincronização offline.`);
    } catch (e) {
        console.error('Erro ao enfileirar relato para sincronização:', e);
    }
}

let filaSyncEmAndamento = false;

async function sincronizarFilaPendente() {
    if (!isSupabaseConfigured() || !navigator.onLine) {
        updatePendingBadge();
        return;
    }
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) {
            // Sem sessão válida: pausa o envio e preserva a fila no IndexedDB.
            updatePendingBadge();
            return;
        }
    }
    if (filaSyncEmAndamento) {
        console.log('⏳ Fila pendente já em processamento - adiando ciclo concorrente.');
        return;
    }
    filaSyncEmAndamento = true;

    try {
        console.log('⚡ [SyncQueue] Verificando itens pendentes na fila...');
        
        let queue = [];
        try {
            queue = await getAllFromIndexedDB('sync_queue');
        } catch (e) {
            queue = [];
        }

        // Se a fila estiver vazia no IndexedDB, varre os checklists para auto-recuperar qualquer um com supabase_synced=false
        if (!queue || queue.length === 0) {
            try {
                const checklists = await getAllFromIndexedDB('checklists');
                const pendentes = checklists.filter(c => !c.supabase_synced);
                for (const c of pendentes) {
                    await enfileirarChecklistParaSync(c);
                }
                queue = await getAllFromIndexedDB('sync_queue');
            } catch (e) {
                console.warn('Erro ao verificar checklists legados para fila:', e);
            }
        }

        if (!queue || queue.length === 0) {
            console.log('✅ [SyncQueue] Nenhum item pendente na fila.');
            return;
        }

        console.log(`⚡ [SyncQueue] Processando ${queue.length} item(ns) pendente(s)...`);

        for (const item of queue) {
            try {
                if (item.tipo === 'checklist') {
                    const checklist = item.data;
                    let fotosAtualizadas = false;

                    // 1. Enviar fotos pendentes para o bucket nc-fotos no Supabase Storage
                    if (checklist.items) {
                        for (const [itemId, val] of Object.entries(checklist.items)) {
                            if (itemId === '_form' || !val || !val.fotoLocalId || val.fotoUrl) continue;
                            
                            let blobParaUpload = null;
                            const fotoStore = await getFromIndexedDB('fotos', val.fotoLocalId);
                            if (fotoStore && fotoStore.blob) {
                                blobParaUpload = fotoStore.blob;
                            } else if (fotoStore && fotoStore.base64) {
                                try {
                                    const bRes = await fetch(fotoStore.base64);
                                    blobParaUpload = await bRes.blob();
                                } catch (be) {}
                            } else if (item.fotosPendentes) {
                                const fRef = item.fotosPendentes.find(f => f.fotoLocalId === val.fotoLocalId);
                                if (fRef && fRef.blob) blobParaUpload = fRef.blob;
                                else if (fRef && fRef.base64) {
                                    try {
                                        const bRes = await fetch(fRef.base64);
                                        blobParaUpload = await bRes.blob();
                                    } catch (be) {}
                                }
                            }

                            if (blobParaUpload) {
                                const publicUrl = await uploadFotoParaSupabase(val.fotoLocalId, blobParaUpload);
                                if (publicUrl) {
                                    val.fotoUrl = publicUrl;
                                    fotosAtualizadas = true;
                                    console.log(`📷 [SyncQueue] Foto enviada para Storage: ${publicUrl}`);
                                }
                            }
                        }
                    }

                    if (fotosAtualizadas) {
                        await saveToIndexedDB('checklists', checklist, true);
                    }

                    // 2. Inserir ou atualizar cabeçalho leve do checklist em public.checklists
                    const { res: resChecklist, apenasCabecalho } = await enviarChecklistParaSupabaseSeguro(checklist);

                    if (!resChecklist.success) {
                        console.warn(`❌ [SyncQueue] Erro ao sincronizar checklist ${item.id} no Supabase:`, resChecklist.error);
                        item.tentativas = (item.tentativas || 0) + 1;
                        item.ultimoErro = resChecklist.error;
                        await saveToIndexedDB('sync_queue', item, true);
                        continue; // Mantém na fila para próxima tentativa
                    }

                    // 3. Inserir Não Conformidades em public.nao_conformidades (somente quando o detalhe completo está presente)
                    if (!apenasCabecalho && checklist.items) {
                        const ncRows = [];
                        const nomesVistos = new Set();
                        for (const [k, v] of Object.entries(checklist.items)) {
                            if (k === '_form' || !v || v.status !== 'NC') continue;
                            const itemNome = String(ITEM_NAMES[k] || v.customText || k).trim();
                            if (!itemNome || itemNome.startsWith('nc_import_') || nomesVistos.has(itemNome.toUpperCase())) continue;
                            nomesVistos.add(itemNome.toUpperCase());
                            let obsTexto = v.observation || '';
                            if (v.fotoUrl && !obsTexto.includes(v.fotoUrl)) {
                                obsTexto = obsTexto ? `${obsTexto} [Foto: ${v.fotoUrl}]` : `[Foto: ${v.fotoUrl}]`;
                            }
                            ncRows.push({
                                checklist_id: String(checklist.id).trim(),
                                date: checklist.date || '',
                                patrimonio: (checklist.patrimonio || '').toUpperCase(),
                                item_text: itemNome,
                                nr: v.nr || '',
                                risco: v.risk || 'high',
                                observacao: obsTexto
                            });
                        }
                        await supabaseFetch('nao_conformidades', {
                            method: 'DELETE',
                            query: '?checklist_id=eq.' + encodeURIComponent(String(checklist.id).trim())
                        });
                        if (ncRows.length > 0) {
                            await supabaseFetch('nao_conformidades', {
                                method: 'POST',
                                body: ncRows
                            });
                        }
                    }

                    // 4. Gravação confirmada com sucesso: marcar localmente e remover da sync_queue
                    checklist.synced = true;
                    checklist.supabase_synced = true;
                    await saveToIndexedDB('checklists', checklist, true);
                    await deleteFromIndexedDB('sync_queue', item.id);
                    console.log(`✅ [SyncQueue] Checklist ${item.id} sincronizado com sucesso e removido da fila.`);
                } else if (item.tipo === 'issue') {
                    const issue = item.data;
                    const spObj = converterParaSupabase('issues', issue);
                    const resIssue = await supabaseFetch('relatos', {
                        method: 'POST',
                        query: '?on_conflict=id',
                        prefer: 'resolution=merge-duplicates',
                        body: spObj
                    });
                    if (resIssue.success) {
                        issue.synced = true;
                        issue.supabase_synced = true;
                        await saveToIndexedDB('issues', issue, true);
                        await deleteFromIndexedDB('sync_queue', item.id);
                        console.log(`✅ [SyncQueue] Relato ${item.id} sincronizado com sucesso e removido da fila.`);
                    } else {
                        item.tentativas = (item.tentativas || 0) + 1;
                        await saveToIndexedDB('sync_queue', item, true);
                    }
                }
            } catch (errItem) {
                console.error(`Erro ao processar item ${item.id} da fila:`, errItem);
            }
        }
    } catch (err) {
        console.error('Erro na execução de sincronizarFilaPendente:', err);
    } finally {
        filaSyncEmAndamento = false;
        updatePendingBadge();
    }
}

function updateProgress() {
    if (!currentEquipment) return;
    const items = getEffectiveItems(currentEquipment);
    const total = items.length;
    const filled = Object.keys(checklistData).filter(k => checklistData[k].status).length;
    const pct = Math.round((filled / total) * 100);
    document.getElementById('progressFill').style.width = `${pct}%`;
}

let currentStatusChecklist = null;

function setStatusChecklist(status, btn) {
    // Atualizar UI
    btn.closest('.status-buttons').querySelectorAll('.status-btn').forEach(b => {
        b.classList.remove('selected');
        b.style.background = 'white';
    });
    btn.classList.add('selected');
    btn.style.background = status === 'interditado' ? '#fadbd8' : 
                           status === 'liberado_restricao' ? '#fdebd0' : '#d5f5e3';
    
    currentStatusChecklist = status;
    
    // Mostrar prazo se interditado ou com restrição
    const prazoDiv = document.getElementById('prazoAdequacao');
    if (status === 'interditado' || status === 'liberado_restricao') {
        prazoDiv.style.display = 'block';
    } else {
        prazoDiv.style.display = 'none';
    }
}

function saveFormData() {
    checklistData._form = {
        date: document.getElementById('checklistDate').value,
        patrimonio: document.getElementById('checklistPatrimonio').value,
        nome: document.getElementById('checklistNome').value,
        empresa: document.getElementById('checklistEmpresa').value,
        operador: document.getElementById('checklistOperador').value,
        observacoes: document.getElementById('checklistObservacoes').value,
        responsavel: document.getElementById('checklistResponsavelSelect').value,
        sst: document.getElementById('checklistSSTSelect').value
    };
}

// ============================================
// ASSINATURA
// ============================================

function initSignaturePad() {
    setupCanvas('signatureCanvas');
    setupCanvas('signatureCanvasResponsavel');
}

function setupCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (canvas.dataset.canvasSetup === 'true') return;
    // Sem essa guarda, toda vez que a página do checklist reabre (ex: sair e voltar,
    // reinspeção) initSignaturePad() rodava de novo e empilhava um novo conjunto de
    // listeners de desenho/resize em cima dos antigos, sem nunca remover os velhos.
    canvas.dataset.canvasSetup = 'true';

    const ctx = canvas.getContext('2d');
    let drawing = false;
    let lastX = 0;
    let lastY = 0;

    function resizeCanvas() {
        const rect = canvas.getBoundingClientRect();
        const newWidth = Math.round(rect.width);
        const newHeight = Math.round(rect.height);

        if ((canvas.width === newWidth && canvas.height === newHeight) || newWidth === 0 || newHeight === 0) {
            return;
        }

        // Backup síncrono via canvas offscreen (drawImage), não via toDataURL()+Image
        // assíncrono. O jeito antigo tinha uma janela de corrida real: no celular, fechar
        // o teclado ao tocar em "Salvar" dispara resize, canvas.width=novo já LIMPA o
        // desenho na hora, e só depois (assíncrono, no onload da Image) a assinatura
        // voltava - se getSignatureImage() rodasse nesse intervalo, capturava um canvas
        // em branco mesmo a pessoa tendo assinado de verdade.
        let backupCanvas = null;
        if (canvas.width > 0 && canvas.height > 0) {
            backupCanvas = document.createElement('canvas');
            backupCanvas.width = canvas.width;
            backupCanvas.height = canvas.height;
            backupCanvas.getContext('2d').drawImage(canvas, 0, 0);
        }

        canvas.width = newWidth;
        canvas.height = newHeight;

        if (backupCanvas) {
            ctx.drawImage(backupCanvas, 0, 0, backupCanvas.width, backupCanvas.height, 0, 0, newWidth, newHeight);
        }
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    function getPos(e) {
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches ? e.touches[0] : e;
        return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    }

    function startDraw(e) {
        e.preventDefault();
        drawing = true;
        const pos = getPos(e);
        lastX = pos.x;
        lastY = pos.y;
    }

    function draw(e) {
        if (!drawing) return;
        e.preventDefault();
        const pos = getPos(e);
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
        lastX = pos.x;
        lastY = pos.y;
    }

    function stopDraw() { drawing = false; }

    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDraw);
    canvas.addEventListener('mouseleave', stopDraw);
    canvas.addEventListener('touchstart', startDraw);
    canvas.addEventListener('touchmove', draw);
    canvas.addEventListener('touchend', stopDraw);
}

function clearSignature() {
    const canvas = document.getElementById('signatureCanvas');
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

function clearSignatureResponsavel() {
    const canvas = document.getElementById('signatureCanvasResponsavel');
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

function getSignatureImage() {
    return getSignatureCanvasImage('signatureCanvas');
}

function getSignatureResponsavelImage() {
    return getSignatureCanvasImage('signatureCanvasResponsavel');
}

function clearSignatureCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function getSignatureCanvasImage(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    try {
        const buffer = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        const isBlank = !buffer.some(color => color !== 0);
        return isBlank ? null : canvas.toDataURL();
    } catch(e) {
        return canvas.toDataURL();
    }
}

async function loadInterdicaoEquipments() {
    const cadastros = await getAllFromIndexedDB('cadastros');
    const ativos = cadastros.filter(c => c.ativo !== false && c.tipo !== 'colaborador');
    const select = document.getElementById('interdicaoPatrimonio');
    if (select) {
        select.innerHTML = '<option value="">Selecione o equipamento...</option>';
        ativos.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.patrimonio;
            opt.textContent = `${c.patrimonio} - ${c.nome}`;
            select.appendChild(opt);
        });
    }
}

function initInterdicaoSignatures() {
    setupCanvas('signatureCanvasInterdicaoSST');
    setupCanvas('signatureCanvasInterdicaoResp');
}

async function salvarInterdicaoUrgente() {
    const patrimonio = document.getElementById('interdicaoPatrimonio').value;
    const motivo = document.getElementById('interdicaoMotivo').value;
    const descricao = document.getElementById('interdicaoDescricao').value.trim();
    const sst = document.getElementById('interdicaoSST').value.trim();
    const responsavel = document.getElementById('interdicaoResponsavel').value.trim();
    
    if (!patrimonio || !motivo || !descricao || !sst) {
        showToast('Preencha todos os campos obrigatórios (*)');
        return;
    }
    
    const sigSST = getSignatureCanvasImage('signatureCanvasInterdicaoSST');
    if (!sigSST) {
        showToast('A assinatura do Técnico (SST) é obrigatória!');
        return;
    }
    
    const sigResp = getSignatureCanvasImage('signatureCanvasInterdicaoResp');
    
    const cadastros = await getAllFromIndexedDB('cadastros');
    const cadastro = cadastros.find(c => c.patrimonio === patrimonio);
    if (!cadastro) {
        showToast('Equipamento não encontrado!');
        return;
    }
    
    const checklist = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        date: dataHojeChecklist(),
        patrimonio: patrimonio,
        nome: cadastro.nome,
        empresa: cadastro.empresa || '',
        operador: 'N/A - Interdição Urgente',
        sst: sst,
        responsavel: responsavel || 'Não Informado',
        observacoes: `[INTERDIÇÃO RÁPIDA] Motivo: ${motivo}. Detalhe: ${descricao}`,
        statusChecklist: 'interditado',
        prazoAdequacao: '',
        equipment: cadastro.equipment || { id: cadastro.categoria, name: cadastro.nome, nr: '' },
        items: {
            "item_interdicao": { status: 'NC', observation: motivo + ' - ' + descricao }
        },
        stats: { conformes: 0, naoConformes: 1, na: 0, total: 1 },
        signature: sigSST,
        signatureResponsavel: sigResp,
        _detalheCarregado: true,
        synced: false
    };
    
    await saveToIndexedDB('checklists', checklist);
    await enfileirarChecklistParaSync(checklist);
    await updateCadastroLastChecklist(patrimonio);
    
    if (!navigator.onLine) {
        showToast('🚫 Interdição registrada no modo offline! Sincronização pendente.');
    } else {
        showToast('🚫 Equipamento interditado com sucesso!');
        if (isSupabaseConfigured()) {
            sincronizarFilaPendente().catch(err => console.log('Sincronização em background:', err));
        }
    }
    updatePendingBadge();
    
    // Reset values
    document.getElementById('interdicaoPatrimonio').value = '';
    document.getElementById('interdicaoMotivo').value = '';
    document.getElementById('interdicaoDescricao').value = '';
    document.getElementById('interdicaoSST').value = '';
    document.getElementById('interdicaoResponsavel').value = '';
    clearSignatureCanvas('signatureCanvasInterdicaoSST');
    clearSignatureCanvas('signatureCanvasInterdicaoResp');
    
    setTimeout(() => {
        showPage('pageHome');
        if (isSupabaseConfigured() && navigator.onLine) {
            sincronizarComSupabase();
        }
    }, 1200);
}

// Usa colaboradores_efetivo (cadastro de RH completo, ~185 pessoas), não "colaboradores"
// (só quem já criou login no app, um subconjunto bem menor) - mesma correção já aplicada
// em Treinamentos e EPI e pelo mesmo motivo: Encarregado/Responsável, TST/Engenheiro e
// operador/motorista são só quem ASSINA o checklist, não precisam ter login no app.
async function loadResponsavelSelect() {
    const colaboradores = await getAllFromIndexedDB('colaboradores_efetivo');
    const ativos = colaboradores.filter(c => c.status === 'ATIVO');

    const listResp = document.getElementById('listaResponsaveis');
    if (listResp) {
        listResp.innerHTML = '';
        ativos.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.nome;
            opt.textContent = `${c.funcao || ''} - ${c.setor || ''}`;
            listResp.appendChild(opt);
        });
    }

    const listSST = document.getElementById('listaSST');
    if (listSST) {
        listSST.innerHTML = '';
        ativos.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.nome;
            opt.textContent = `${c.funcao || ''} - ${c.setor || ''}`;
            listSST.appendChild(opt);
        });
    }

    const listOperadores = document.getElementById('listaOperadores');
    if (listOperadores) {
        listOperadores.innerHTML = '';
        ativos.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.nome;
            opt.textContent = `${c.funcao || ''} - ${c.setor || ''}`;
            listOperadores.appendChild(opt);
        });
    }
}

// Sugere empresas já cadastradas ao digitar, pra evitar variações do mesmo nome
// (ex: "AR LOCAÇOES" vs "AR-LOCAÇOES" digitados em cadastros diferentes, que
// faziam a mesma empresa aparecer duplicada nos rankings de não conformidade).
async function loadEmpresaDatalist() {
    const list = document.getElementById('listaEmpresas');
    if (!list) return;
    const cadastros = await getAllFromIndexedDB('cadastros');
    const empresas = Array.from(new Set(
        cadastros.map(c => (c.empresa || '').trim()).filter(Boolean)
    )).sort();
    list.innerHTML = empresas.map(e => `<option value="${escapeHTML(e)}">`).join('');
}

// Removidos selecionadores antigos de SST/Responsável

// ============================================
// SALVAR CHECKLIST
// ============================================

async function saveChecklist() {
    saveFormData();
    
    const formData = checklistData._form || {};
    
    // Validações
    const patrimonioSelect = document.getElementById('checklistPatrimonio');
    if (!patrimonioSelect.value || patrimonioSelect.value === '') {
        showToast('Selecione um equipamento cadastrado');
        patrimonioSelect.focus();
        return;
    }

    const operadorVal = (document.getElementById('checklistOperador').value || '').trim();
    if (!operadorVal) {
        showToast('⚠️ Por favor, informe o Operador/Responsável pelo equipamento.');
        document.getElementById('checklistOperador').focus();
        return;
    }
    
    // Verificar se pelo menos 1 item foi preenchido
    const items = Object.keys(checklistData).filter(k => k !== '_form');
    if (items.length === 0) {
        showToast('Preencha pelo menos 1 item de verificação');
        return;
    }
    
    // Verificar se status foi selecionado
    if (!currentStatusChecklist) {
        showToast('Selecione o status do equipamento');
        return;
    }
    
        // Calcular estatísticas
    let conformes = 0, naoConformes = 0, na = 0;
    let hasInterdictionNC = false;
    const effectiveItems = getEffectiveItems(currentEquipment);
    items.forEach(k => {
        if (checklistData[k].status === 'C') conformes++;
        else if (checklistData[k].status === 'NC') {
            naoConformes++;
            const effItem = effectiveItems.find(i => String(i.id) === String(k));
            if (effItem && effItem.section === 'INTERDIÇÃO') {
                hasInterdictionNC = true;
            }
        }
        else if (checklistData[k].status === 'NA') na++;
        const effItem = effectiveItems.find(i => String(i.id) === String(k));
        if (effItem) checklistData[k].customText = effItem.text;
    });
    
    // Status Final: a decisão de qual status final aplicar é sempre do técnico
    // (currentStatusChecklist, escolhido nos botões da tela) - o sistema não sobrescreve
    // mais isso automaticamente. Antes, marcar qualquer item da seção INTERDIÇÃO como NC
    // forçava 'interditado' mesmo se o técnico tivesse escolhido "Liberado com Restrição"
    // de propósito, sem nenhum aviso - achado real reportado por usuário (equipamento
    // liberado com restrição salvo como Interditado). Mantemos só um alerta de
    // confirmação chamando atenção pro item crítico, mas quem decide é sempre o técnico.
    let statusFinal = currentStatusChecklist;
    if (naoConformes === 0) {
        statusFinal = 'liberado';
    } else if (hasInterdictionNC && statusFinal !== 'interditado') {
        const confirmarMesmoAssim = confirm(
            '⚠️ Atenção: pelo menos um item marcado como Não Conforme pertence à seção INTERDIÇÃO (item crítico de segurança).\n\n' +
            `Você selecionou o status "${statusFinal === 'liberado_restricao' ? 'Liberado com Restrição' : statusFinal}".\n\n` +
            'Confirma que deseja manter esse status mesmo assim?'
        );
        if (!confirmarMesmoAssim) {
            showToast('Revise o status antes de salvar.');
            return;
        }
    }

    const prazo = document.getElementById('checklistPrazo')?.value || null;
    const dateVal = formData.date || (document.getElementById('checklistDate')?.value) || dataHojeChecklist();
    
    const checklist = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        date: dateVal,
        patrimonio: formData.patrimonio || '',
        nome: formData.nome || currentEquipment?.name || '',
        empresa: formData.empresa || '',
        operador: operadorVal,
        observacoes: formData.observacoes || '',
        responsavel: formData.responsavel || '',
        sst: formData.sst || '',
        statusChecklist: statusFinal,
        prazoAdequacao: prazo,
        equipment: {
            id: currentEquipment?.id || '',
            name: currentEquipment?.name || '',
            icon: currentEquipment?.icon || '📦',
            nr: currentEquipment?.nr || ''
        },
        items: sanitizarItemsChecklistParaNuvem(checklistData),
        stats: { conformes, naoConformes, na, total: items.length },
        signature: getSignatureImage(),
        signatureResponsavel: getSignatureResponsavelImage(),
        _detalheCarregado: true,
        synced: false
    };
    
    // Salvar no IndexedDB (store local) com skipSync=true pois o envio ocorre pela sync_queue logo abaixo (após subir as fotos)
    await saveToIndexedDB('checklists', checklist, true);
    
    // Enfileirar na fila de sincronização offline blindada (sync_queue)
    await enfileirarChecklistParaSync(checklist);
    
    // Se for uma reinspeção concluída, atualizar o status do checklist original para "reinspecionado"
    if (currentReinspectionOriginalId) {
        try {
            let originalChecklist = await getFromIndexedDB('checklists', currentReinspectionOriginalId);
            if (originalChecklist) {
                originalChecklist = await garantirDetalheChecklistCampo(originalChecklist);
                originalChecklist.statusChecklist = 'reinspecionado';
                originalChecklist.synced = false;
                originalChecklist.supabase_synced = false;
                await saveToIndexedDB('checklists', originalChecklist, true);
                await enfileirarChecklistParaSync(originalChecklist);
            }
        } catch (e) {
            console.error('Erro ao atualizar status do checklist original:', e);
        }
        currentReinspectionOriginalId = null; // Limpar estado
    }
    
    if (isSupabaseConfigured() && navigator.onLine) {
        sincronizarFilaPendente().catch(err => console.log('Sincronização em background:', err));
    }

    // Atualizar último checklist no cadastro
    updateCadastroLastChecklist(formData.patrimonio);
    
    const corFinalCheck = getCorDoMes(dateVal);
    const avisoFita = (statusFinal === 'liberado' || statusFinal === 'liberado_restricao')
        ? ' • Identificação: fita ' + corFinalCheck.cor
        : '';
        
    if (!navigator.onLine) {
        showToast('✅ Modo Offline: Checklist salvo com sucesso no aparelho!' + avisoFita);
    } else {
        showToast('✅ Checklist salvo com sucesso!' + avisoFita);
    }

    updatePendingBadge();
    
    // Voltar para home e recarregar histórico
    setTimeout(() => {
        currentStatusChecklist = null;
        loadHistory();
        showPage('pageHome');
    }, 1000);
}

async function updateCadastroLastChecklist(patrimonio) {
    const cadastro = await getFromIndexedDB('cadastros', patrimonio);
    if (cadastro) {
        cadastro.ultimoChecklist = new Date().toISOString();
        await saveToIndexedDB('cadastros', cadastro);
    }
}

// ============================================
// RELATO DE PROBLEMAS
// ============================================

function saveIssue() {
    const date = document.getElementById('issueDate').value;
    const type = document.getElementById('issueType').value;
    const identificacao = document.getElementById('issueIdentificacao').value;
    const description = document.getElementById('issueDescription').value;
    const reporter = document.getElementById('issueReporter').value;
    const role = document.getElementById('issueRole').value;
    
    if (!type || !description || !reporter) {
        showToast('Preencha todos os campos obrigatórios');
        return;
    }
    
    const issue = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        date,
        type,
        identificacao,
        description,
        reporter,
        role,
        status: 'aberto',
        synced: false
    };
    
    saveToIndexedDB('issues', issue, true);
    enfileirarIssueParaSync(issue);
    
    if (!navigator.onLine) {
        showToast('⚠️ Modo Offline: Problema reportado e salvo localmente!');
    } else {
        showToast('Problema reportado com sucesso!');
        if (isSupabaseConfigured()) {
            sincronizarFilaPendente().catch(() => {});
        }
    }
    updatePendingBadge();
    
    // Limpar formulário
    document.getElementById('issueType').value = '';
    document.getElementById('issueIdentificacao').value = '';
    document.getElementById('issueDescription').value = '';
    document.getElementById('issueReporter').value = '';
    document.getElementById('issueRole').value = '';
    
    setTimeout(() => showPage('pageHome'), 1000);
}

// ============================================
// INDEXEDDB
// ============================================

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ChecklistSeguranca', 11);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('checklists')) {
                db.createObjectStore('checklists', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('issues')) {
                db.createObjectStore('issues', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('cadastros')) {
                db.createObjectStore('cadastros', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('colaboradores')) {
                db.createObjectStore('colaboradores', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('checklist_items')) {
                db.createObjectStore('checklist_items', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('fotos')) {
                // Fotos de evidência de item de checklist. Guardadas como Blob (bem mais
                // leve que base64) até serem enviadas ao Supabase Storage.
                db.createObjectStore('fotos', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('extintores')) {
                // Módulo de extintores (Fase 1) - isolado de cadastros/checklists por pedido.
                db.createObjectStore('extintores', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('inspecoes_extintores')) {
                // Módulo de extintores (Fase 2) - inspeções mensais via QR Code.
                db.createObjectStore('inspecoes_extintores', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('treinamentos_status')) {
                // Módulo de treinamentos (Fase 2) - só "status atual" por colaborador+
                // treinamento (id = matricula_cod), nunca o histórico completo. Sincroniza
                // de forma incremental (sincronizarTreinamentosStatusIncremental), não pelo
                // motor padrão - é só leitura, o app de campo nunca escreve aqui.
                db.createObjectStore('treinamentos_status', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('epi_catalogo')) {
                // Módulo de EPI - catálogo (tabela pequena, sincroniza pelo motor padrão).
                db.createObjectStore('epi_catalogo', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('epi_entregas')) {
                // Módulo de EPI - log de entregas. Grande e só cresce (6.500+ linhas já
                // importadas), então sincroniza de forma incremental (mesmo padrão de
                // treinamentos_status), mas ao contrário daquela, aqui o app de campo
                // GRAVA localmente (nova entrega) - ver sincronizarEpiEntregasIncremental.
                db.createObjectStore('epi_entregas', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('epi_estoque')) {
                // Saldo atual por item do catálogo. Tabela pequena (~180 linhas) usada
                // para travar entrega sem saldo no campo, inclusive offline após o sync.
                db.createObjectStore('epi_estoque', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('colaboradores_efetivo')) {
                // Cadastro de RH completo (177+ colaboradores) - ao contrário de
                // "colaboradores" (só quem tem login no app), cobre qualquer matrícula
                // real. Só as colunas necessárias pra identificar um colaborador na
                // entrega de EPI (nome/função/setor/status), não o cadastro inteiro
                // (CPF, nascimento etc. ficam só no painel, não no celular do técnico).
                db.createObjectStore('colaboradores_efetivo', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('cadastros_cache')) {
                // Cache local de equipamentos/veículos para consulta rápida e 100% blindada offline
                db.createObjectStore('cadastros_cache', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('sync_queue')) {
                // Fila de sincronização offline: inspeções, checklists e relatos pendentes
                db.createObjectStore('sync_queue', { keyPath: 'id' });
            }
        };
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
    });
}

async function saveToIndexedDB(storeName, data, skipSync = false) {
    const db = await openDB();
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(data);
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => {
            resolve();
            if (!skipSync && navigator.onLine) {
                if (isSupabaseConfigured()) {
                    sincronizarItemIndividualSupabase(storeName, data);
                }
            }
        };
        tx.onerror = (e) => reject(e.target.error);
    });
}

async function getAllFromIndexedDB(storeName) {
    const db = await openDB();
    const tx = db.transaction(storeName, 'readonly');
    const request = tx.objectStore(storeName).getAll();
    return new Promise((resolve, reject) => {
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
    });
}

async function getFromIndexedDB(storeName, id) {
    if (id === undefined || id === null) return null;
    const db = await openDB();
    
    // 1. Tentar busca com o ID exatamente como recebido
    let res = await new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(id);
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
    });

    // 2. Se for string numérica, tentar busca como Number
    if (!res && typeof id === 'string' && id.trim() !== '' && !isNaN(Number(id))) {
        res = await new Promise((resolve) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).get(Number(id));
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = () => resolve(null);
        });
    }

    // 3. Se for number, tentar busca como String
    if (!res && typeof id === 'number') {
        res = await new Promise((resolve) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).get(String(id));
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = () => resolve(null);
        });
    }

    // 4. Se ainda não achou, varredura flexível em todos os registros do store
    if (!res) {
        const all = await getAllFromIndexedDB(storeName);
        const targetStr = String(id).trim().toUpperCase();
        res = all.find(item => String(item.id || '').trim().toUpperCase() === targetStr) || null;
    }

    return res;
}

async function deleteFromIndexedDB(storeName, id) {
    if (id === undefined || id === null) return;
    const db = await openDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    
    store.delete(id);
    if (typeof id === 'string' && !isNaN(Number(id))) {
        store.delete(Number(id));
    } else if (typeof id === 'number') {
        store.delete(String(id));
    }
    
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = (e) => reject(e.target.error);
    });
}

// ============================================
// GERENCIAMENTO DE ITENS POR CADASTRO
// ============================================

let itemGerenciaTypeId = null;
let itemGerenciaTypeCategory = null;
let itemGerenciaDisabled = [];
let itemGerenciaCustom = [];

async function loadItemGerenciaSelect() {
    const select = document.getElementById('itemGerenciaSelect');
    if (!select) return;
    
    select.innerHTML = '<option value="">Selecione um tipo de equipamento...</option>';
    
    for (const [categoriaKey, items] of Object.entries(EQUIPMENT_TYPES)) {
        const optgroup = document.createElement('optgroup');
        optgroup.label = categoriaKey === 'maquinas' ? 'Máquinas e Equipamentos' :
                         categoriaKey === 'veiculos' ? 'Veículos' : 'Ferramentas';
        
        items.forEach(eq => {
            const opt = document.createElement('option');
            opt.value = eq.id;
            opt.textContent = `${eq.name} (${eq.nr})`;
            opt.dataset.categoria = categoriaKey;
            optgroup.appendChild(opt);
        });
        
        select.appendChild(optgroup);
    }
}

async function loadItemGerenciaItems() {
    const select = document.getElementById('itemGerenciaSelect');
    const content = document.getElementById('itemGerenciaContent');
    if (!select.value) {
        content.style.display = 'none';
        itemGerenciaTypeId = null;
        return;
    }
    
    const selectedOption = select.options[select.selectedIndex];
    const optgroupLabel = selectedOption.parentNode.label;
    const categoriaKey = optgroupLabel === 'Veículos' ? 'veiculos' :
                         optgroupLabel === 'Ferramentas' ? 'ferramentas' : 'maquinas';
    
    const typeId = select.value;
    const equipment = EQUIPMENT_TYPES[categoriaKey]?.find(e => e.id === typeId);
    
    if (!equipment) {
        content.style.display = 'none';
        itemGerenciaTypeId = null;
        return;
    }
    
    itemGerenciaTypeId = typeId;
    itemGerenciaTypeCategory = categoriaKey;
    
    const settings = JSON.parse(localStorage.getItem('custom_type_settings') || '{}');
    const typeSettings = settings[typeId] || {};
    
    itemGerenciaDisabled = [...(typeSettings.disabledItems || [])];
    itemGerenciaCustom = [...(typeSettings.customItems || [])];
    
    content.style.display = 'block';
    renderItemGerenciaLists();
}

function renderItemGerenciaLists() {
    if (!itemGerenciaTypeId) return;
    const equipment = EQUIPMENT_TYPES[itemGerenciaTypeCategory]?.find(e => e.id === itemGerenciaTypeId);
    if (!equipment) return;

    const baseContainer = document.getElementById('itemGerenciaBase');
    const customContainer = document.getElementById('itemGerenciaCustom');

    baseContainer.innerHTML = equipment.items.map(item => {
        const disabled = itemGerenciaDisabled.includes(item.id);
        return `
            <div style="display: flex; align-items: center; padding: 10px; background: ${disabled ? '#f5f5f5' : 'white'}; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 6px; opacity: ${disabled ? '0.5' : '1'};">
                <label style="display: flex; align-items: center; gap: 10px; flex: 1; cursor: pointer;">
                    <input type="checkbox" ${!disabled ? 'checked' : ''} onchange="toggleBaseItem('${item.id}', this.checked)" style="width: 18px; height: 18px;">
                    <div>
                        <div style="font-size: 13px; font-weight: 500;">${item.text}</div>
                        <div style="font-size: 11px; color: var(--text-light);">${item.nr} • ${item.risk === 'high' ? 'Risco Alto' : item.risk === 'medium' ? 'Risco Médio' : 'Risco Baixo'}</div>
                    </div>
                </label>
            </div>`;
    }).join('');

    if (itemGerenciaCustom.length === 0) {
        customContainer.innerHTML = '<div style="font-size: 12px; color: var(--text-light); padding: 8px;">Nenhum item customizado</div>';
    } else {
        customContainer.innerHTML = itemGerenciaCustom.map((item, idx) => `
            <div style="display: flex; align-items: center; padding: 10px; background: white; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 6px;">
                <div style="flex: 1;">
                    <div style="font-size: 13px; font-weight: 500;">${item.text}</div>
                    <div style="font-size: 11px; color: var(--text-light);">${item.nr} • ${item.risk === 'high' ? 'Risco Alto' : item.risk === 'medium' ? 'Risco Médio' : 'Risco Baixo'}</div>
                </div>
                <button onclick="removeCustomItem(${idx})" style="background: var(--danger); color: white; border: none; border-radius: 6px; padding: 6px 10px; font-size: 11px; cursor: pointer;">Remover</button>
            </div>`).join('');
    }
}

function toggleBaseItem(itemId, enabled) {
    if (enabled) {
        itemGerenciaDisabled = itemGerenciaDisabled.filter(id => id !== itemId);
    } else {
        if (!itemGerenciaDisabled.includes(itemId)) {
            itemGerenciaDisabled.push(itemId);
        }
    }
    renderItemGerenciaLists();
}

function addCustomItem() {
    const text = document.getElementById('newItemText').value.trim();
    const nr = document.getElementById('newItemNr').value.trim();
    const risk = document.getElementById('newItemRisk').value;
    if (!text) { showToast('Digite a descrição do item'); return; }
    itemGerenciaCustom.push({ id: 'custom_' + Date.now(), text, nr: nr || '', risk });
    document.getElementById('newItemText').value = '';
    document.getElementById('newItemNr').value = '';
    renderItemGerenciaLists();
    showToast('Item adicionado');
}

function removeCustomItem(index) {
    itemGerenciaCustom.splice(index, 1);
    renderItemGerenciaLists();
}

// Persiste um item adicionado durante o preenchimento de um checklist ("Adicionar Item
// Extra") para que ele passe a aparecer em TODOS os futuros checklists desse tipo de
// equipamento. Usa o mesmo mecanismo (custom_type_settings no localStorage) já usado
// pela tela "Gerenciar Itens" — getEffectiveItems() lê daqui na hora de montar o checklist.
async function saveCustomItem(category, equipmentId, item) {
    if (!equipmentId) return;
    const settings = JSON.parse(localStorage.getItem('custom_type_settings') || '{}');
    if (!settings[equipmentId]) settings[equipmentId] = { disabledItems: [], customItems: [] };
    if (!settings[equipmentId].customItems) settings[equipmentId].customItems = [];
    settings[equipmentId].customItems.push({
        id: item.id,
        text: item.text,
        nr: item.nr || '',
        risk: item.risk || 'medium'
    });
    localStorage.setItem('custom_type_settings', JSON.stringify(settings));
}

async function saveItemGerencia() {
    if (!itemGerenciaTypeId) return;

    const settings = JSON.parse(localStorage.getItem('custom_type_settings') || '{}');
    settings[itemGerenciaTypeId] = {
        disabledItems: itemGerenciaDisabled,
        customItems: itemGerenciaCustom
    };
    localStorage.setItem('custom_type_settings', JSON.stringify(settings));

    // Também grava na fonte compartilhada (Supabase), pra essa edição feita direto no
    // aparelho não ficar presa localmente nem ser silenciosamente sobrescrita pelo
    // próximo sync puxando a versão do Painel Gerencial. Atualiza o cache sincronizado
    // na hora também, pra getEffectiveItems() já refletir sem esperar o próximo ciclo.
    if (isSupabaseConfigured() && navigator.onLine) {
        try {
            await supabaseFetch('checklist_item_settings', {
                method: 'POST',
                query: '?on_conflict=id',
                prefer: 'resolution=merge-duplicates',
                body: {
                    id: itemGerenciaTypeId,
                    categoria: itemGerenciaTypeCategory,
                    disabled_items: itemGerenciaDisabled,
                    custom_items: itemGerenciaCustom,
                    updated_at: new Date().toISOString()
                }
            });
            const synced = JSON.parse(localStorage.getItem('checklist_item_settings_synced') || '{}');
            synced[itemGerenciaTypeId] = { disabledItems: itemGerenciaDisabled, customItems: itemGerenciaCustom };
            localStorage.setItem('checklist_item_settings_synced', JSON.stringify(synced));
        } catch (err) {
            console.error('Erro ao sincronizar itens de checklist com o Supabase:', err);
            showToast('Salvo neste aparelho, mas não foi possível sincronizar agora.');
            return;
        }
    }

    showToast('Itens do tipo de equipamento atualizados!');
}

// ============================================
// CONEXÃO & SINCRONIZAÇÃO COM SUPABASE (POSTGRESQL)
// ============================================

const DEFAULT_SUPABASE_URL = 'https://qqtcwxvbjmybyzubocgd.supabase.co';
const DEFAULT_SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxdGN3eHZiam15Ynl6dWJvY2dkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ1ODczNDUsImV4cCI6MjEwMDE2MzM0NX0.T6Nm-lUD2I_mRULsEXCDQBkJe2cEpl6_z7hUNR30yTk';

function cleanSupabaseUrl(url) {
    if (!url) return '';
    let cleaned = url.trim();
    cleaned = cleaned.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    return cleaned;
}

function getSupabaseUrl() {
    const stored = localStorage.getItem('supabase_url');
    return cleanSupabaseUrl(stored || DEFAULT_SUPABASE_URL);
}

function getSupabaseKey() {
    return (localStorage.getItem('supabase_key') || DEFAULT_SUPABASE_KEY).trim();
}

function isSupabaseConfigured() {
    return !!(getSupabaseUrl() && getSupabaseKey());
}

function setSupabaseConfig(url, key) {
    localStorage.setItem('supabase_url', cleanSupabaseUrl(url));
    localStorage.setItem('supabase_key', (key || '').trim());
}

// Sem timeout, um fetch numa conexão de campo instável (sinal fraco que nem chega a
// cair de vez) pode ficar pendurado por minutos sem erro nem resposta - travando toda a
// fila sequencial de tabelas de sincronizarComSupabase() atrás dele. AbortController
// força uma falha rápida e recuperável (cai no catch normal, registra em "falhas" e
// segue pra próxima tabela) em vez de travar o app inteiro esperando uma rede que não
// vai responder a tempo.
const SUPABASE_FETCH_TIMEOUT_MS = 20000;

async function fetchComTimeout(endpoint, fetchOptions) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SUPABASE_FETCH_TIMEOUT_MS);
    try {
        return await fetch(endpoint, { ...fetchOptions, signal: controller.signal });
    } catch (err) {
        if (err.name === 'AbortError') {
            throw new Error(`Tempo esgotado (${SUPABASE_FETCH_TIMEOUT_MS / 1000}s) - conexão instável`);
        }
        throw err;
    } finally {
        clearTimeout(timeoutId);
    }
}

async function supabaseFetch(table, options = {}) {
    const url = getSupabaseUrl();
    const key = getSupabaseKey();
    if (!url || !key) return { success: false, error: 'Supabase não configurado' };

    const method = options.method || 'GET';
    const endpoint = `${url}/rest/v1/${table}${options.query || ''}`;
    const token = (typeof window.authTokenCampo === 'function') ? await window.authTokenCampo() : '';
    const headers = {
        'apikey': key,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Prefer': options.prefer || 'return=representation'
    };

    try {
        if (method === 'GET') {
            // Pagina automaticamente via Range/Content-Range. O PostgREST corta em 1000
            // linhas por padrão - sem isso, qualquer tabela/view que passe desse tamanho
            // (ex: a view treinamentos_status, com dezenas de milhares de linhas) ficaria
            // com sincronização incompleta em silêncio, sem erro nenhum - mesmo bug já
            // encontrado e corrigido no Painel Gerencial. Tabelas pequenas (a maioria hoje)
            // seguem fazendo exatamente 1 requisição, sem custo extra.
            const PAGE_SIZE = 1000;
            let allRows = [];
            let offset = 0;
            while (true) {
                const response = await fetchComTimeout(endpoint, {
                    method: 'GET',
                    headers: { ...headers, 'Range': `${offset}-${offset + PAGE_SIZE - 1}` }
                });
                if (!response.ok) {
                    const errText = await response.text();
                    throw new Error(`HTTP ${response.status}: ${errText}`);
                }
                const text = await response.text();
                const page = text ? JSON.parse(text) : [];
                allRows = allRows.concat(page);
                const contentRange = response.headers.get('content-range');
                const total = contentRange && contentRange.includes('/') ? parseInt(contentRange.split('/')[1], 10) : null;
                offset += PAGE_SIZE;
                if (page.length < PAGE_SIZE || (total !== null && allRows.length >= total)) break;
            }
            return { success: true, data: allRows };
        }

        const fetchOptions = { method, headers };
        if (options.body) {
            fetchOptions.body = JSON.stringify(options.body);
        }
        const response = await fetchComTimeout(endpoint, fetchOptions);
        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`HTTP ${response.status}: ${errText}`);
        }
        // Prefer sem "return=representation" (ex: resolution=merge-duplicates puro) faz o
        // PostgREST responder 204 com corpo vazio - response.json() lança exceção nesse caso
        // e o caller nunca via "success: true", mesmo a escrita tendo funcionado no banco.
        const text = await response.text();
        const data = text ? JSON.parse(text) : null;
        return { success: true, data: data };
    } catch (err) {
        console.error(`Erro na requisição Supabase (${table}):`, err.message);
        return { success: false, error: err.message };
    }
}

// ============================================
// AUXILIARES DE SINCRONIZAÇÃO & NÃO CONFORMIDADES
// ============================================

// Log de auditoria: quem criou/editou/excluiu um equipamento, colaborador ou checklist.
// Melhor esforço: só registra se estiver online (não fica pendente igual outros dados,
// pra não complicar o modelo de sync por algo que é só um registro de histórico).
async function registrarAuditoria(action, tableName, recordId, recordLabel, details) {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    try {
        const sessionStr = localStorage.getItem('active_session');
        const session = sessionStr ? JSON.parse(sessionStr) : null;
        await supabaseFetch('audit_log', {
            method: 'POST',
            body: {
                actor_matricula: session?.matricula || null,
                actor_nome: session?.nome || null,
                action: action,
                table_name: tableName,
                record_id: recordId !== undefined && recordId !== null ? String(recordId) : null,
                record_label: recordLabel || null,
                details: details || null
            }
        });
    } catch (e) {
        console.warn('Erro ao registrar auditoria:', e);
    }
}

async function abrirLogAuditoria() {
    if (!isSupabaseConfigured()) {
        showToast('Configure o Supabase para ver o log de auditoria.');
        return;
    }
    if (!navigator.onLine) {
        showToast('⚠️ Log de auditoria exige conexão com a internet.');
        return;
    }

    showModal('<div style="text-align:center; padding: 30px;">Carregando log de auditoria...</div>');

    const res = await supabaseFetch('audit_log', { query: '?select=*&order=created_at.desc&limit=100' });
    if (!res.success || !Array.isArray(res.data)) {
        showModal('<div style="padding:20px; text-align:center;">❌ Erro ao carregar o log de auditoria.</div>');
        return;
    }

    const actionLabels = { create: '🟢 Criou', update: '🟡 Editou', delete: '🔴 Excluiu' };
    const tableLabels = { cadastros: 'Equipamento', colaboradores_checklist: 'Colaborador', checklists: 'Checklist' };

    const itemsHtml = res.data.length === 0
        ? '<div class="empty-state"><div class="icon">📜</div><div class="text">Nenhum registro de auditoria ainda</div></div>'
        : res.data.map(entry => `
            <div style="padding: 10px 4px; border-bottom: 1px solid var(--border); font-size: 12.5px;">
                <div style="font-weight: 600;">${actionLabels[entry.action] || escapeHTML(entry.action)} ${tableLabels[entry.table_name] || escapeHTML(entry.table_name)}</div>
                <div style="color: var(--text); margin-top: 2px;">${escapeHTML(entry.record_label || entry.record_id || '')}</div>
                ${entry.details ? `<div style="color: var(--text-light); font-style: italic; margin-top: 2px;">${escapeHTML(entry.details)}</div>` : ''}
                <div style="color: var(--text-light); font-size: 11px; margin-top: 4px;">
                    ${escapeHTML(entry.actor_nome || 'Desconhecido')} (${escapeHTML(entry.actor_matricula || '-')}) • ${entry.created_at ? new Date(entry.created_at).toLocaleString('pt-BR') : ''}
                </div>
            </div>
        `).join('');

    showModal(`
        <div style="padding: 4px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 16px; color: var(--primary);">📜 Log de Auditoria</h3>
                <button onclick="closeModal()" style="background: none; border: none; font-size: 20px; cursor: pointer;">✕</button>
            </div>
            <p style="font-size: 11.5px; color: var(--text-light); margin: 0 0 10px;">Últimos ${res.data.length} registros (equipamentos, colaboradores e checklists)</p>
            <div style="max-height: 60vh; overflow-y: auto;">${itemsHtml}</div>
        </div>
    `);
}

// Registra uma exclusão definitiva como "lápide" (tombstone) no Supabase, para que
// TODOS os outros aparelhos removam sua cópia local na próxima sincronização e nunca
// a reenviem de volta. Sem isso, um aparelho que ainda tem o registro em cache local
// (nunca soube da exclusão) acaba "ressuscitando" o item ao sincronizar.
async function registrarExclusaoRemota(tableName, recordId) {
    if (!isSupabaseConfigured() || recordId === undefined || recordId === null) return;
    try {
        await supabaseFetch('deleted_records', {
            method: 'POST',
            body: { record_id: String(recordId), table_name: tableName }
        });
    } catch (e) {
        console.error('Erro ao registrar exclusão remota (tombstone):', e);
    }
}

// Aplica as lápides baixadas do Supabase: remove do IndexedDB local qualquer registro
// que já foi excluído definitivamente em outro aparelho, antes que o passo de envio
// da sincronização tenha chance de reenviá-lo por engano.
async function aplicarExclusoesRemotas(storeByTable) {
    if (!isSupabaseConfigured()) return;
    try {
        const res = await supabaseFetch('deleted_records', { query: '?select=record_id,table_name' });
        if (!res.success || !Array.isArray(res.data)) return;
        for (const row of res.data) {
            const store = storeByTable[row.table_name];
            if (store && row.record_id) {
                await deleteFromIndexedDB(store, row.record_id);
            }
        }
    } catch (e) {
        console.error('Erro ao aplicar exclusões remotas (tombstones):', e);
    }
}

function hashCode(str) {
    let hash = 0;
    if (!str || str.length === 0) return hash;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0;
    }
    return hash;
}

async function sincronizarNaoConformidadesComChecklists(ncRows) {
    if (!Array.isArray(ncRows) || ncRows.length === 0) return;
    
    const checklists = await getAllFromIndexedDB('checklists');
    if (checklists.length === 0) return;

    const checklistMap = {};
    checklists.forEach(c => {
        if (c.id) checklistMap[String(c.id).trim()] = c;
    });

    let count = 0;
    for (const row of ncRows) {
        const idChecklist = String(row['ID Checklist'] || row['ID_Checklist'] || row['ID'] || '').trim();
        const itemText = String(row['Item'] || '').trim();
        const obs = String(row['Observação'] || row['Observacao'] || '').trim();
        const risco = String(row['Risco'] || 'high').trim().toLowerCase();

        if (!itemText || !idChecklist) continue;

        // IMPORTANTE: o vínculo deve ser feito só pelo ID exato do checklist.
        // Um equipamento pode ter vários checklists (inspeções e reinspeções) com o
        // mesmo patrimônio, então um fallback por patrimônio pode colar a não conformidade
        // no checklist errado (ex: no checklist original em vez da reinspeção correta).
        const target = checklistMap[idChecklist];

        if (target) {
            if (!target.items || typeof target.items !== 'object') {
                target.items = {};
            }
            if (itemText.startsWith('nc_import_')) continue;

            // Verifica se o checklist já possui esse item registrado originalmente (evita duplicar com nc_import_...)
            const itemUpper = itemText.toUpperCase();
            const existingKey = Object.keys(target.items).find(k => {
                if (k === '_form' || k.startsWith('nc_import_')) return false;
                const v = target.items[k];
                const nome = String(ITEM_NAMES[k] || v?.customText || k).trim().toUpperCase();
                return nome === itemUpper;
            });

            if (existingKey) {
                if (obs && !target.items[existingKey].observation) {
                    target.items[existingKey].observation = obs;
                }
                const dupImportKey = 'nc_import_' + Math.abs(hashCode(itemText));
                if (target.items[dupImportKey]) {
                    delete target.items[dupImportKey];
                }
            } else {
                const itemId = 'nc_import_' + Math.abs(hashCode(itemText));
                target.items[itemId] = {
                    status: 'NC',
                    observation: obs,
                    customText: itemText,
                    risk: risco
                };
            }

            const stats = recalcularStatsChecklist(target);
            target.stats = stats;
            target.statusChecklist = normalizarStatusChecklist(target.statusChecklist, target);

            await saveToIndexedDB('checklists', target, true);
            count++;
        }
    }
    console.log(`✅ ${count} Não Conformidades vinculadas aos checklists locais.`);
}

function iniciarSyncPeriodica() {
    if (syncIntervalId) clearInterval(syncIntervalId);
    syncIntervalId = setInterval(function() {
        if (navigator.onLine) {
            if (isSupabaseConfigured()) {
                const seguir = function () {
                    sincronizarComSupabase().then(() => {
                        if (currentPage === 'pageCadastro') loadGestao();
                        else if (currentPage === 'pageReports') loadReports();
                        else if (currentPage === 'pageHistory') loadHistory();
                        refreshHomePageContent();
                        updatePendingBadge();
                    });
                    // Fora do motor padrão de propósito: treinamentos_status é uma view
                    // só-leitura (o app de campo nunca escreve nela) e grande demais (dezenas
                    // de milhares de linhas de histórico por trás) pra baixar por inteiro a
                    // cada ciclo, então sincroniza de forma incremental - ver função abaixo.
                    sincronizarTreinamentosStatusIncremental();
                    // Mesmo raciocínio pra epi_entregas (6.500+ linhas e só cresce), com a
                    // diferença de que essa aqui também reenvia entregas locais pendentes.
                    sincronizarEpiEntregasIncremental();
                    sincronizarEpiEstoqueCampo();
                };
                if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
                    window.garantirSessaoParaSincronizarCampo().then(function (gate) {
                        if (gate && gate.ok) seguir();
                    }).catch(function () { /* sessão ainda não confirmada */ });
                } else {
                    seguir();
                }
            }
        }
    }, 15 * 60 * 1000);
    // 15min (era 5min) - reduz o consumo de egress do plano gratuito do Supabase. O
    // ciclo automático é só pra pegar mudanças feitas em OUTRO aparelho enquanto este
    // fica parado na Home; qualquer ação neste próprio aparelho (salvar um checklist,
    // abrir Gestão/Relatórios/Histórico, reconectar à internet) já dispara sua própria
    // sincronização imediata por fora deste intervalo.
}

// Gerenciamento de itens de checklist por tipo de equipamento - fonte compartilhada
// (antes só existia no localStorage deste aparelho, sob a chave custom_type_settings;
// uma mudança feita ali nunca chegava a outro celular nem ao Painel Gerencial). Agora
// o Painel escreve em checklist_item_settings no Supabase e este aparelho só lê -
// tabela pequena (uma linha por tipo de equipamento), então um pull completo a cada
// ciclo de sync é suficiente, sem precisar do esquema incremental usado em
// treinamentos_status. getEffectiveItems() lê o resultado (checklist_item_settings_synced)
// com prioridade sobre o custom_type_settings antigo, que fica só como fallback pros
// tipos que a fonte compartilhada ainda não cobre.
async function sincronizarChecklistItemSettings() {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    try {
        const res = await supabaseFetch('checklist_item_settings', { query: '?select=*' });
        if (!res.success || !Array.isArray(res.data)) return;
        const map = {};
        res.data.forEach(row => {
            map[row.id] = {
                disabledItems: row.disabled_items || [],
                customItems: row.custom_items || []
            };
        });
        localStorage.setItem('checklist_item_settings_synced', JSON.stringify(map));
    } catch (err) {
        console.error('Erro ao sincronizar itens de checklist:', err);
    }
}

// Módulo de Treinamentos (Fase 2) - sincronização incremental, só leitura. Guarda a
// data/hora do registro mais recente já visto em localStorage e só busca o que mudou
// desde então, em vez de baixar a view inteira (~11 mil+ linhas mesmo só com
// colaboradores ativos) a cada ciclo, como o motor padrão faria com as outras tabelas.
async function sincronizarTreinamentosStatusIncremental() {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }
    try {
        const lastSync = localStorage.getItem('last_sync_treinamentos_status');
        let query = '?select=id,matricula,nome,funcao,setor,status_colaborador,treinamento_cod,treinamento_nome,carga_horaria,data_treinamento,meses_validade,data_proxima_reciclagem,created_at';
        if (lastSync) {
            query += '&created_at=gt.' + encodeURIComponent(lastSync);
        }

        const res = await supabaseFetch('treinamentos_status', { query });
        if (!res.success || !Array.isArray(res.data)) return;

        let maxCreatedAt = lastSync || null;
        for (const row of res.data) {
            const appObj = {
                id: row.id,
                matricula: row.matricula,
                nome: row.nome,
                funcao: row.funcao,
                setor: row.setor,
                statusColaborador: row.status_colaborador,
                treinamentoCod: row.treinamento_cod,
                treinamentoNome: row.treinamento_nome,
                cargaHoraria: row.carga_horaria,
                dataTreinamento: row.data_treinamento,
                mesesValidade: row.meses_validade,
                dataProximaReciclagem: row.data_proxima_reciclagem,
                createdAt: row.created_at,
                synced: true,
                supabase_synced: true
            };
            await saveToIndexedDB('treinamentos_status', appObj, true);
            if (row.created_at && (!maxCreatedAt || row.created_at > maxCreatedAt)) {
                maxCreatedAt = row.created_at;
            }
        }

        if (maxCreatedAt) {
            localStorage.setItem('last_sync_treinamentos_status', maxCreatedAt);
        }
        if (res.data.length > 0) {
            console.log(`⚡ [Treinamentos] Sincronização incremental: ${res.data.length} registro(s) atualizado(s).`);
        }
    } catch (e) {
        console.error('Erro na sincronização incremental de treinamentos:', e);
    }
}

// Módulo de EPI - sincronização incremental, mesmo raciocínio de
// sincronizarTreinamentosStatusIncremental (tabela grande, só busca o que mudou desde o
// último ciclo). Diferença: ao contrário de treinamentos_status (só leitura),
// epi_entregas recebe gravação local (nova entrega feita offline) - por isso primeiro
// reenvia qualquer entrega local ainda não confirmada no servidor (criada offline, ou
// cujo push instantâneo em saveToIndexedDB falhou por algum motivo), só depois faz o
// pull incremental do que mudou em outros aparelhos.
async function sincronizarEpiEntregasIncremental() {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }
    try {
        const locais = await getAllFromIndexedDB('epi_entregas');
        for (const local of locais) {
            if (!local.supabase_synced) {
                const spObj = converterParaSupabase('epi_entregas', local);
                let upsertRes = await supabaseFetch('epi_entregas', {
                    method: 'POST',
                    query: '?on_conflict=id',
                    prefer: 'resolution=merge-duplicates',
                    body: spObj
                });
                if (!upsertRes.success && /estoque_baixado/i.test(String(upsertRes.error || ''))) {
                    const semFlag = { ...spObj };
                    delete semFlag.estoque_baixado;
                    upsertRes = await supabaseFetch('epi_entregas', {
                        method: 'POST',
                        query: '?on_conflict=id',
                        prefer: 'resolution=merge-duplicates',
                        body: semFlag
                    });
                }
                if (upsertRes.success) {
                    local.synced = true;
                    local.supabase_synced = true;
                    await saveToIndexedDB('epi_entregas', local, true);
                }
            }
        }

        const lastSync = localStorage.getItem('last_sync_epi_entregas');
        let query = '?select=' + EPI_ENTREGAS_CAMPO_SELECT_LEVE;
        if (lastSync) {
            query += '&created_at=gt.' + encodeURIComponent(lastSync);
        }

        const res = await supabaseFetch('epi_entregas', { query });
        if (!res.success || !Array.isArray(res.data)) return;

        let maxCreatedAt = lastSync || null;
        for (const row of res.data) {
            const appObj = converterParaAppFromSupabase('epi_entregas', row);
            const localAtual = locais.find(l => String(l.id) === String(appObj.id));
            if (localAtual && (localAtual.estoqueBaixado || localAtual.estoque_baixado)) appObj.estoqueBaixado = true;
            if (localAtual && localAtual.assinatura && !appObj.assinatura) appObj.assinatura = localAtual.assinatura;
            await saveToIndexedDB('epi_entregas', appObj, true);
            if (row.created_at && (!maxCreatedAt || row.created_at > maxCreatedAt)) {
                maxCreatedAt = row.created_at;
            }
        }

        if (maxCreatedAt) {
            localStorage.setItem('last_sync_epi_entregas', maxCreatedAt);
        }
        if (res.data.length > 0) {
            console.log(`⚡ [EPI] Sincronização incremental: ${res.data.length} registro(s) atualizado(s).`);
        }
        await sincronizarEpiEstoqueCampo();
    } catch (e) {
        console.error('Erro na sincronização incremental de entregas de EPI:', e);
    }
}

function saldoBrutoEpiCampo(registro) {
    if (!registro) return 0;
    const n = Number(registro.quantidadeAtual ?? registro.quantidade_atual);
    return Number.isFinite(n) ? n : 0;
}

function saldoDisponivelEpiCampo(registro) {
    const n = saldoBrutoEpiCampo(registro);
    return n < 0 ? 0 : n;
}

var MARCA_ESTOQUE_BAIXADO_CAMPO = '[estoque_baixado]';

function observacoesSemMarcaEstoqueCampo(texto) {
    return String(texto || '').replace(/\s*\[estoque_baixado\]\s*/g, ' ').trim();
}

function observacoesComMarcaEstoqueCampo(texto) {
    const limpo = observacoesSemMarcaEstoqueCampo(texto);
    return limpo ? `${limpo} ${MARCA_ESTOQUE_BAIXADO_CAMPO}` : MARCA_ESTOQUE_BAIXADO_CAMPO;
}

function entregaCampoDeveMovimentarEstoque(entrega) {
    if (!entrega) return false;
    if (String(entrega.origem || 'APP') === 'IMPORT_HISTORICO') return false;
    if (entrega.estoqueBaixado === true || entrega.estoque_baixado === true) return true;
    if (String(entrega.observacoes || '').includes(MARCA_ESTOQUE_BAIXADO_CAMPO)) return true;
    return false;
}

function deltaPendenteEstoqueCampo(local) {
    return (Number(local?.pendingDelta) || 0) + (Number(local?.pendingDeltaEmEnvio) || 0);
}

function gerarClaimIdEstoqueCampo() {
    return 'EPISTK_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
}

function limparClaimEstoqueCampo(local) {
    const compensacao = Number(local?.deltaCompensacaoPendente) || 0;
    const pendingDelta = (Number(local?.pendingDelta) || 0) + compensacao;
    return {
        ...local,
        pendingDelta,
        pendingDeltaEmEnvio: 0,
        deltaCompensacaoPendente: 0,
        saldoPretendidoDoEnvio: null,
        saldoBaseDoEnvio: null,
        claimIdDoEnvio: null,
        envioAbsolutoSemClaim: false,
        pendenteSync: pendingDelta !== 0
    };
}

function reabrirClaimEstoqueCampo(local) {
    const emEnvio = Number(local?.pendingDeltaEmEnvio) || 0;
    const compensacao = Number(local?.deltaCompensacaoPendente) || 0;
    const pendingDelta = (Number(local?.pendingDelta) || 0) + emEnvio + compensacao;
    return {
        ...local,
        pendingDelta,
        pendingDeltaEmEnvio: 0,
        deltaCompensacaoPendente: 0,
        saldoPretendidoDoEnvio: null,
        saldoBaseDoEnvio: null,
        claimIdDoEnvio: null,
        envioAbsolutoSemClaim: false,
        pendenteSync: pendingDelta !== 0
    };
}

function resolverClaimEstoqueCampo(local, saldoRemoto, aplicadoServidor) {
    const emEnvio = Number(local?.pendingDeltaEmEnvio) || 0;
    if (!emEnvio) return limparClaimEstoqueCampo(local || {});
    if (aplicadoServidor === true) return limparClaimEstoqueCampo(local);
    if (aplicadoServidor === false) {
        return {
            ...local,
            pendenteSync: true
        };
    }
    const pretendido = local?.saldoPretendidoDoEnvio;
    const base = local?.saldoBaseDoEnvio;
    if (base != null && Number(saldoRemoto) === Number(base) && (pretendido == null || Number(pretendido) !== Number(base))) {
        return reabrirClaimEstoqueCampo(local);
    }
    if (pretendido != null && Number(saldoRemoto) === Number(pretendido) && (base == null || Number(saldoRemoto) !== Number(base))) {
        return limparClaimEstoqueCampo(local);
    }
    if (Number(local?.deltaCompensacaoPendente)) {
        return {
            ...local,
            pendenteSync: true
        };
    }
    return reabrirClaimEstoqueCampo(local);
}

function validarEntregaContraEstoqueCampo(quantidade, saldoAtual) {
    const qtd = Number(quantidade);
    const saldo = saldoDisponivelEpiCampo({ quantidadeAtual: saldoAtual });
    if (!Number.isFinite(qtd) || qtd <= 0) {
        return { ok: false, saldo, mensagem: 'Informe uma quantidade válida maior que zero.' };
    }
    if (saldo <= 0) {
        return { ok: false, saldo: 0, mensagem: 'Não é possível registrar a entrega: o saldo disponível atual é 0. Sincronize o estoque ou peça reposição ao almoxarifado.' };
    }
    if (qtd > saldo) {
        return { ok: false, saldo, mensagem: `Não é possível registrar a entrega: a quantidade solicitada (${qtd}) é maior que o saldo disponível atual (${saldo}).` };
    }
    return { ok: true, saldo, mensagem: '' };
}

async function obterRegistroEstoqueEpiCampo(catalogoId) {
    const lista = await getAllFromIndexedDB('epi_estoque');
    return (lista || []).find(x => x && (x.id === catalogoId || x.epiCatalogoId === catalogoId)) || null;
}

async function lerSaldoServidorEpiCampo(catalogoId) {
    const res = await supabaseFetch('epi_estoque', {
        query: '?epi_catalogo_id=eq.' + encodeURIComponent(catalogoId) + '&select=*'
    });
    if (!res.success) throw new Error(res.error || 'Falha ao ler o estoque no servidor.');
    return Array.isArray(res.data) && res.data[0] ? res.data[0] : null;
}

async function gravarSaldoAbsolutoServidorEpiCampo(catalogoId, saldo, quantidadeMinima) {
    const res = await supabaseFetch('epi_estoque', {
        method: 'POST',
        query: '?on_conflict=epi_catalogo_id',
        prefer: 'resolution=merge-duplicates',
        body: {
            epi_catalogo_id: catalogoId,
            quantidade_atual: saldo,
            quantidade_minima: Number(quantidadeMinima) || 0
        }
    });
    if (!res.success) throw new Error(res.error || 'Falha ao atualizar o estoque no servidor.');
}

function erroIndicaRecursoEstoqueAusente(erro) {
    return /PGRST202|PGRST205|Could not find the (function|table|relation)/i.test(String(erro || ''));
}

async function consultarClaimEstoqueCampo(claimId) {
    if (!claimId) return null;
    const res = await supabaseFetch('epi_estoque_claims', {
        query: '?claim_id=eq.' + encodeURIComponent(claimId) + '&select=claim_id'
    });
    if (!res.success) {
        if (erroIndicaRecursoEstoqueAusente(res.error)) return null;
        throw new Error(res.error || 'Falha ao consultar o claim de estoque.');
    }
    return Array.isArray(res.data) && res.data.length > 0;
}

async function aplicarDeltaServidorEpiCampo(catalogoId, delta, claimId, quantidadeMinima, saldoAbsolutoFallback) {
    if (claimId) {
        const rpc = await supabaseFetch('rpc/aplicar_delta_estoque_epi', {
            method: 'POST',
            body: {
                p_epi_catalogo_id: catalogoId,
                p_delta: Number(delta) || 0,
                p_claim_id: claimId,
                p_quantidade_minima: Number(quantidadeMinima) || 0
            }
        });
        if (rpc.success) {
            const linha = Array.isArray(rpc.data) ? rpc.data[0] : rpc.data;
            const saldoRpc = linha && (linha.quantidade_atual ?? linha.aplicar_delta_estoque_epi);
            return {
                via: 'rpc',
                saldo: Number.isFinite(Number(saldoRpc)) ? Number(saldoRpc) : Number(saldoAbsolutoFallback)
            };
        }
        if (!erroIndicaRecursoEstoqueAusente(rpc.error)) {
            throw new Error(rpc.error || 'Falha ao aplicar o delta de estoque no servidor.');
        }
    }
    return { via: 'absoluto-pendente', saldo: Number(saldoAbsolutoFallback) };
}

async function gravarFallbackAbsolutoEstoqueCampo(catalogoId, local, saldoAbsolutoFallback, quantidadeMinima) {
    if (local) {
        local.envioAbsolutoSemClaim = true;
        await saveToIndexedDB('epi_estoque', local, true);
    }
    await gravarSaldoAbsolutoServidorEpiCampo(catalogoId, saldoAbsolutoFallback, quantidadeMinima);
    return { via: 'absoluto', saldo: Number(saldoAbsolutoFallback) };
}

var sincronizacaoEstoqueEpiCampoEmAndamento = null;

async function sincronizarEpiEstoqueCampo() {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }
    if (sincronizacaoEstoqueEpiCampoEmAndamento) return sincronizacaoEstoqueEpiCampoEmAndamento;
    sincronizacaoEstoqueEpiCampoEmAndamento = (async () => {
    try {
        const locais = await getAllFromIndexedDB('epi_estoque');
        for (const local of locais || []) {
            const catalogoId = local?.epiCatalogoId || local?.id;
            if (!catalogoId) continue;
            if (Number(local.pendingDeltaEmEnvio)) {
                const remotoClaim = await lerSaldoServidorEpiCampo(catalogoId);
                const saldoClaim = remotoClaim ? saldoBrutoEpiCampo({ quantidadeAtual: remotoClaim.quantidade_atual }) : 0;
                const aplicadoServidor = local.envioAbsolutoSemClaim
                    ? null
                    : await consultarClaimEstoqueCampo(local.claimIdDoEnvio);
                Object.assign(local, resolverClaimEstoqueCampo(local, saldoClaim, aplicadoServidor));
                await saveToIndexedDB('epi_estoque', local, true);
            }
            if (Number(local.pendingDeltaEmEnvio) && local.claimIdDoEnvio) {
                try {
                    let reenvio = await aplicarDeltaServidorEpiCampo(
                        catalogoId,
                        Number(local.pendingDeltaEmEnvio) || 0,
                        local.claimIdDoEnvio,
                        local.quantidadeMinima,
                        local.saldoPretendidoDoEnvio
                    );
                    if (reenvio.via === 'absoluto-pendente') {
                        const remotoAtual = await lerSaldoServidorEpiCampo(catalogoId);
                        const saldoAtual = remotoAtual ? saldoBrutoEpiCampo({ quantidadeAtual: remotoAtual.quantidade_atual }) : 0;
                        if (local.saldoPretendidoDoEnvio != null && saldoAtual === Number(local.saldoPretendidoDoEnvio)
                            && (local.saldoBaseDoEnvio == null || saldoAtual !== Number(local.saldoBaseDoEnvio))) {
                            reenvio = { via: 'absoluto', saldo: saldoAtual };
                        } else {
                            const saldoReenvio = saldoAtual + (Number(local.pendingDeltaEmEnvio) || 0);
                            if (saldoReenvio < 0) throw new Error('O saldo de estoque não pode ficar negativo.');
                            reenvio = await gravarFallbackAbsolutoEstoqueCampo(
                                catalogoId,
                                local,
                                saldoReenvio,
                                local.quantidadeMinima
                            );
                        }
                    }
                    local.ultimoSaldoEnviado = reenvio.saldo;
                    Object.assign(local, limparClaimEstoqueCampo(local));
                    await saveToIndexedDB('epi_estoque', local, true);
                } catch (errReenvio) {
                    throw errReenvio;
                }
            }
            if (Number(local.pendingDeltaEmEnvio)) continue;
            const delta = Number(local?.pendingDelta) || 0;
            if (!local.pendenteSync && delta === 0) continue;
            const remoto = await lerSaldoServidorEpiCampo(catalogoId);
            const saldoRemoto = remoto ? saldoBrutoEpiCampo({ quantidadeAtual: remoto.quantidade_atual }) : 0;
            const novoSaldo = saldoRemoto + delta;
            if (novoSaldo < 0) {
                local.quantidadeAtual = saldoRemoto + delta;
                local.quantidadeMinima = Number(local.quantidadeMinima ?? remoto?.quantidade_minima) || 0;
                await saveToIndexedDB('epi_estoque', local, true);
                console.warn('Estoque remoto insuficiente para aplicar delta pendente de', catalogoId);
                continue;
            }
            local.pendingDelta = 0;
            local.pendingDeltaEmEnvio = delta;
            local.saldoBaseDoEnvio = saldoRemoto;
            local.saldoPretendidoDoEnvio = novoSaldo;
            local.claimIdDoEnvio = local.claimIdDoEnvio || gerarClaimIdEstoqueCampo();
            local.pendenteSync = true;
            await saveToIndexedDB('epi_estoque', local, true);
            try {
                let envio = await aplicarDeltaServidorEpiCampo(
                    catalogoId,
                    delta,
                    local.claimIdDoEnvio,
                    local.quantidadeMinima ?? remoto?.quantidade_minima,
                    novoSaldo
                );
                if (envio.via === 'absoluto-pendente') {
                    envio = await gravarFallbackAbsolutoEstoqueCampo(
                        catalogoId,
                        local,
                        novoSaldo,
                        local.quantidadeMinima ?? remoto?.quantidade_minima
                    );
                }
                local.ultimoSaldoEnviado = envio.saldo;
                await saveToIndexedDB('epi_estoque', local, true);
            } catch (errEnvio) {
                throw errEnvio;
            }
            const atual = await obterRegistroEstoqueEpiCampo(catalogoId);
            if (atual) {
                const saldoConfirmado = Number(local.ultimoSaldoEnviado);
                atual.quantidadeAtual = (Number.isFinite(saldoConfirmado) ? saldoConfirmado : novoSaldo) + (Number(atual.pendingDelta) || 0);
                Object.assign(atual, limparClaimEstoqueCampo(atual));
                atual.supabase_synced = !atual.pendenteSync;
                await saveToIndexedDB('epi_estoque', atual, true);
            }
        }
        const res = await supabaseFetch('epi_estoque', { query: '?select=*' });
        if (!res.success || !Array.isArray(res.data)) return;
        for (const row of res.data) {
            const local = await obterRegistroEstoqueEpiCampo(row.epi_catalogo_id);
            const deltaPendente = Number(local?.pendingDelta) || 0;
            const emEnvio = Number(local?.pendingDeltaEmEnvio) || 0;
            if (local && (local.pendenteSync || deltaPendente || emEnvio)) {
                local.quantidadeAtual = saldoBrutoEpiCampo({ quantidadeAtual: row.quantidade_atual }) + deltaPendente + emEnvio + (Number(local.deltaCompensacaoPendente) || 0);
                local.quantidadeMinima = Number(row.quantidade_minima) || local.quantidadeMinima || 0;
                await saveToIndexedDB('epi_estoque', local, true);
                continue;
            }
            await saveToIndexedDB('epi_estoque', {
                id: row.epi_catalogo_id,
                epiCatalogoId: row.epi_catalogo_id,
                quantidadeAtual: saldoBrutoEpiCampo({ quantidadeAtual: row.quantidade_atual }),
                quantidadeMinima: Number(row.quantidade_minima) || 0,
                pendingDelta: 0,
                pendingDeltaEmEnvio: 0,
                saldoPretendidoDoEnvio: null,
                saldoBaseDoEnvio: null,
                claimIdDoEnvio: null,
                updatedAt: row.updated_at || null,
                pendenteSync: false,
                supabase_synced: true
            }, true);
        }
    } catch (e) {
        console.error('Erro na sincronização de estoque de EPI:', e);
    }
    })();
    try {
        await sincronizacaoEstoqueEpiCampoEmAndamento;
    } finally {
        sincronizacaoEstoqueEpiCampoEmAndamento = null;
    }
}

async function aplicarDeltaEstoqueEpiCampo(catalogoId, delta, quantidadeMinima) {
    const atual = await obterRegistroEstoqueEpiCampo(catalogoId);
    const minimo = quantidadeMinima != null ? Number(quantidadeMinima) || 0 : (Number(atual?.quantidadeMinima) || 0);
    if (isSupabaseConfigured() && navigator.onLine) {
        if (atual && (deltaPendenteEstoqueCampo(atual) || atual.pendenteSync)) {
            await sincronizarEpiEstoqueCampo();
        }
        let depoisSync = await obterRegistroEstoqueEpiCampo(catalogoId);
        if (depoisSync && Number(depoisSync.pendingDeltaEmEnvio)) {
            const remotoClaim = await lerSaldoServidorEpiCampo(catalogoId);
            const saldoClaim = remotoClaim ? saldoBrutoEpiCampo({ quantidadeAtual: remotoClaim.quantidade_atual }) : 0;
            const aplicadoServidor = depoisSync.envioAbsolutoSemClaim
                ? null
                : await consultarClaimEstoqueCampo(depoisSync.claimIdDoEnvio);
            depoisSync = resolverClaimEstoqueCampo(depoisSync, saldoClaim, aplicadoServidor);
            await saveToIndexedDB('epi_estoque', depoisSync, true);
        }
        if (depoisSync && (Number(depoisSync.pendingDeltaEmEnvio) || Number(depoisSync.pendingDelta) || depoisSync.pendenteSync)) {
            throw new Error('Ainda há baixa de estoque pendente de confirmação. Sincronize e tente novamente.');
        }
        const remoto = await lerSaldoServidorEpiCampo(catalogoId);
        const saldoRemoto = remoto ? saldoBrutoEpiCampo({ quantidadeAtual: remoto.quantidade_atual }) : saldoBrutoEpiCampo(depoisSync || atual);
        const novoSaldo = saldoRemoto + Number(delta);
        if (novoSaldo < 0) throw new Error('O saldo de estoque não pode ficar negativo.');
        const claimId = gerarClaimIdEstoqueCampo();
        const claimLocal = {
            id: catalogoId,
            epiCatalogoId: catalogoId,
            quantidadeAtual: saldoBrutoEpiCampo(depoisSync || atual),
            quantidadeMinima: minimo || Number(remoto?.quantidade_minima) || 0,
            pendingDelta: 0,
            pendingDeltaEmEnvio: Number(delta),
            saldoBaseDoEnvio: saldoRemoto,
            saldoPretendidoDoEnvio: novoSaldo,
            claimIdDoEnvio: claimId,
            envioAbsolutoSemClaim: false,
            pendenteSync: true,
            supabase_synced: false
        };
        await saveToIndexedDB('epi_estoque', claimLocal, true);
        let envio;
        try {
            envio = await aplicarDeltaServidorEpiCampo(catalogoId, delta, claimId, minimo || remoto?.quantidade_minima, novoSaldo);
            if (envio.via === 'absoluto-pendente') {
                envio = await gravarFallbackAbsolutoEstoqueCampo(catalogoId, claimLocal, novoSaldo, minimo || remoto?.quantidade_minima);
            }
        } catch (errEnvio) {
            const aplicado = claimLocal.envioAbsolutoSemClaim ? null : await consultarClaimEstoqueCampo(claimId).catch(() => null);
            if (aplicado === true) {
                const remotoConfirmado = await lerSaldoServidorEpiCampo(catalogoId).catch(() => null);
                envio = {
                    via: 'rpc',
                    saldo: remotoConfirmado ? saldoBrutoEpiCampo({ quantidadeAtual: remotoConfirmado.quantidade_atual }) : novoSaldo
                };
            } else if (aplicado === false) {
                const anterior = depoisSync || atual || {
                    id: catalogoId,
                    epiCatalogoId: catalogoId,
                    quantidadeAtual: saldoRemoto,
                    quantidadeMinima: minimo
                };
                await saveToIndexedDB('epi_estoque', {
                    ...anterior,
                    pendingDelta: 0,
                    pendingDeltaEmEnvio: 0,
                    claimIdDoEnvio: null,
                    saldoPretendidoDoEnvio: null,
                    saldoBaseDoEnvio: null,
                    envioAbsolutoSemClaim: false,
                    pendenteSync: false
                }, true);
                throw errEnvio;
            } else {
                throw errEnvio;
            }
        }
        const registro = {
            id: catalogoId,
            epiCatalogoId: catalogoId,
            quantidadeAtual: envio.saldo,
            quantidadeMinima: minimo || Number(remoto?.quantidade_minima) || 0,
            pendingDelta: 0,
            pendingDeltaEmEnvio: 0,
            saldoPretendidoDoEnvio: null,
            saldoBaseDoEnvio: null,
            claimIdDoEnvio: null,
            ultimoSaldoEnviado: envio.saldo,
            updatedAt: new Date().toISOString(),
            pendenteSync: false,
            supabase_synced: true
        };
        await saveToIndexedDB('epi_estoque', registro, true);
        return registro;
    }
    const novoLocal = saldoBrutoEpiCampo(atual) + Number(delta);
    if (novoLocal < 0) throw new Error('O saldo de estoque não pode ficar negativo.');
    const registro = {
        id: catalogoId,
        epiCatalogoId: catalogoId,
        quantidadeAtual: novoLocal,
        quantidadeMinima: minimo,
        pendingDelta: (Number(atual?.pendingDelta) || 0) + Number(delta),
        pendingDeltaEmEnvio: Number(atual?.pendingDeltaEmEnvio) || 0,
        saldoPretendidoDoEnvio: atual?.saldoPretendidoDoEnvio ?? null,
        saldoBaseDoEnvio: atual?.saldoBaseDoEnvio ?? null,
        claimIdDoEnvio: atual?.claimIdDoEnvio ?? null,
        envioAbsolutoSemClaim: atual?.envioAbsolutoSemClaim === true,
        updatedAt: new Date().toISOString(),
        pendenteSync: true,
        supabase_synced: false
    };
    await saveToIndexedDB('epi_estoque', registro, true);
    return registro;
}

async function compensarDeltaEstoqueEpiCampo(catalogoId, delta, quantidadeMinima) {
    const atual = await obterRegistroEstoqueEpiCampo(catalogoId);
    if (atual && Number(atual.pendingDeltaEmEnvio)) {
        const saldoProjetado = saldoBrutoEpiCampo(atual)
            + (Number(atual.pendingDeltaEmEnvio) || 0)
            + (Number(atual.pendingDelta) || 0)
            + (Number(atual.deltaCompensacaoPendente) || 0)
            + Number(delta);
        if (saldoProjetado < 0) throw new Error('O saldo de estoque não pode ficar negativo.');
        const registro = {
            ...atual,
            quantidadeAtual: saldoProjetado,
            deltaCompensacaoPendente: (Number(atual.deltaCompensacaoPendente) || 0) + Number(delta),
            pendenteSync: true,
            supabase_synced: false,
            updatedAt: new Date().toISOString()
        };
        await saveToIndexedDB('epi_estoque', registro, true);
        return registro;
    }
    return aplicarDeltaEstoqueEpiCampo(catalogoId, delta, quantidadeMinima);
}

function claimPendenteDaOperacaoCampo(estoqueAntes, estoqueDepois, deltaEsperado) {
    return !!(estoqueDepois && Number(estoqueDepois.pendingDeltaEmEnvio) === Number(deltaEsperado)
        && estoqueDepois.claimIdDoEnvio
        && estoqueDepois.claimIdDoEnvio !== estoqueAntes?.claimIdDoEnvio);
}

// Mesmo raciocínio de sincronizarTreinamentosStatusIncremental/sincronizarEpiEntregasIncremental
// (tabela grande e só cresce - 14k+ linhas). Diferente das outras duas, essa continua sendo
// chamada de DENTRO de sincronizarComSupabase() (não separada num ciclo próprio), porque o
// merge de não conformidades nos checklists locais precisa ficar atualizado a cada sync normal,
// não só ao entrar numa tela de verificação específica - só o PAYLOAD virou incremental (era
// `?select=*` sem filtro nenhum, rodando a cada 3 minutos em ~9 pontos do app, puxando a tabela
// inteira toda vez - identificado como o maior consumidor de egress do plano gratuito).
// sincronizarNaoConformidadesComChecklists() não precisa mudar: ela já escreve em
// target.items[itemId] sem nunca resetar o checklist local, então processar só as linhas novas
// desde o último ciclo é seguro e não perde NCs já mescladas antes.
async function sincronizarNaoConformidadesIncremental() {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }
    try {
        const lastSync = localStorage.getItem('last_sync_nao_conformidades');
        let query = '?select=*';
        if (lastSync) {
            query += '&created_at=gt.' + encodeURIComponent(lastSync);
        }

        const res = await supabaseFetch('nao_conformidades', { query });
        if (!res.success || !Array.isArray(res.data)) return;

        let maxCreatedAt = lastSync || null;
        if (res.data.length > 0) {
            const spNcRows = res.data.map(r => ({
                'ID Checklist': r.checklist_id,
                'Patrimônio': r.patrimonio,
                'Item': r.item_text,
                'NR': r.nr,
                'Risco': r.risco,
                'Observação': r.observacao
            }));
            await sincronizarNaoConformidadesComChecklists(spNcRows);

            for (const row of res.data) {
                if (row.created_at && (!maxCreatedAt || row.created_at > maxCreatedAt)) {
                    maxCreatedAt = row.created_at;
                }
            }
        }

        if (maxCreatedAt) {
            localStorage.setItem('last_sync_nao_conformidades', maxCreatedAt);
        }
        if (res.data.length > 0) {
            console.log(`⚡ [NC] Sincronização incremental: ${res.data.length} registro(s) mesclado(s).`);
        }
    } catch (e) {
        console.error('Erro na sincronização incremental de não conformidades:', e);
    }
}

// ============================================
// MÓDULO DE TREINAMENTOS (Fase 2 - verificação offline em campo)
// Só leitura: cruza a store treinamentos_status (sincronizada de forma incremental,
// ver função acima) com colaboradores. Nenhuma função aqui grava dado nenhum -
// requisito explícito, o app de campo não edita treinamentos.
// ============================================

async function filterTreinamentosColaboradores(query) {
    const container = document.getElementById('treinamentosColabList');
    const q = (query || '').toLowerCase().trim();

    if (q.length < 2) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">👥</div>
                <div class="text">Escaneie o QR Code ou digite para buscar um colaborador</div>
            </div>`;
        return;
    }

    // Busca em colaboradores_efetivo (cadastro de RH completo, ~185 pessoas), não em
    // "colaboradores" (só quem já criou login no app, um subconjunto bem menor) - mesma
    // correção já aplicada em EPI e pelo mesmo motivo: um técnico precisa conseguir
    // verificar a situação de treinamento de QUALQUER colaborador real, não só de quem
    // tem conta. Achado testando ao vivo: buscar por nome de alguém sem conta (mas com
    // treinamento real vencido) dava "Nenhum colaborador encontrado", mesmo escanear o
    // QR dessa mesma pessoa funcionando perfeitamente.
    const colaboradoresEfetivo = await getAllFromIndexedDB('colaboradores_efetivo');
    const items = colaboradoresEfetivo.filter(c =>
        c.status === 'ATIVO' && c.id &&
        ((c.nome && c.nome.toLowerCase().includes(q)) || c.id.toLowerCase().includes(q))
    ).slice(0, 30);

    if (items.length === 0) {
        container.innerHTML = `<div class="empty-state"><div class="icon">🔍</div><div class="text">Nenhum colaborador encontrado para "${escapeHTML(query)}"</div></div>`;
        return;
    }

    container.innerHTML = items.map(c => `
        <div class="history-item" style="flex-wrap: wrap; cursor: pointer;" onclick="verTreinamentosColaborador('${escapeHTML(c.id)}')">
            <div class="history-info">
                <div class="history-title">${escapeHTML(c.nome || '')}</div>
                <div class="history-date">${escapeHTML(c.funcao || '')}</div>
                <div class="history-date">Matrícula: ${escapeHTML(c.id)}</div>
            </div>
            <div style="font-size: 20px;">🎓</div>
        </div>`).join('');
}

async function verTreinamentosColaborador(matricula) {
    if (!matricula) return;

    // Mesmo motivo do filtro acima: colaboradores_efetivo cobre todo mundo, "colaboradores"
    // só quem tem conta - usado aqui como fonte primária de nome/função/setor (o fallback
    // pro primeiro registro de treinamentos_status logo abaixo continua existindo pra
    // quando nem colaboradores_efetivo tem a pessoa, ex: terceiro/visitante já treinado).
    const colaboradoresEfetivo = await getAllFromIndexedDB('colaboradores_efetivo');
    const colaborador = colaboradoresEfetivo.find(c => c.id === matricula);

    const todosStatus = await getAllFromIndexedDB('treinamentos_status');
    const registros = todosStatus.filter(t => t.matricula === matricula);

    if (!colaborador && registros.length === 0) {
        showToast(`Nenhum colaborador ou treinamento encontrado para a matrícula "${matricula}".`);
        return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const buckets = registros.map(t => {
        let diffDays = null;
        if (t.dataProximaReciclagem) {
            const deadline = parseLocalDate(t.dataProximaReciclagem);
            deadline.setHours(0, 0, 0, 0);
            diffDays = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        }
        let status;
        if (diffDays === null) status = 'sem_validade';
        else if (diffDays < 0) status = 'vencido';
        else if (diffDays <= 30) status = 'vencendo';
        else status = 'valido';
        return { ...t, diffDays, status };
    });

    const ordem = { vencido: 0, vencendo: 1, sem_validade: 2, valido: 3 };
    buckets.sort((a, b) => {
        if (ordem[a.status] !== ordem[b.status]) return ordem[a.status] - ordem[b.status];
        return (a.diffDays ?? 9999) - (b.diffDays ?? 9999);
    });

    const counts = { vencido: 0, vencendo: 0, valido: 0, sem_validade: 0 };
    buckets.forEach(b => counts[b.status]++);

    const nome = colaborador?.nome || registros[0]?.nome || matricula;
    const funcao = colaborador?.funcao || registros[0]?.funcao || '';
    const setor = colaborador?.setor || registros[0]?.setor || '';

    let html = `
        <div class="card">
            <div class="card-title">🎓 ${escapeHTML(nome)}</div>
            <div style="font-size: 13px; color: var(--text-light); line-height: 1.6;">
                ${funcao ? `<div><strong>Função:</strong> ${escapeHTML(funcao)}</div>` : ''}
                ${setor ? `<div><strong>Setor:</strong> ${escapeHTML(setor)}</div>` : ''}
                <div><strong>Matrícula:</strong> ${escapeHTML(matricula)}</div>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px;">
                <span style="font-size: 11px; padding: 4px 10px; border-radius: 8px; background: #fdf2f2; color: #c0392b; font-weight: 700;">🔴 ${counts.vencido} vencido(s)</span>
                <span style="font-size: 11px; padding: 4px 10px; border-radius: 8px; background: #fef9e7; color: #9a7d0a; font-weight: 700;">🟡 ${counts.vencendo} vencendo</span>
                <span style="font-size: 11px; padding: 4px 10px; border-radius: 8px; background: #d5f5e3; color: #1e8449; font-weight: 700;">🟢 ${counts.valido} válido(s)</span>
                ${counts.sem_validade > 0 ? `<span style="font-size: 11px; padding: 4px 10px; border-radius: 8px; background: #ebf5fb; color: #2980b9; font-weight: 700;">🔵 ${counts.sem_validade} sem validade</span>` : ''}
            </div>
        </div>

        <div class="section-title">Treinamentos (${buckets.length})</div>
    `;

    if (buckets.length === 0) {
        html += `<div class="empty-state"><div class="icon">📋</div><div class="text">Nenhum treinamento registrado para este colaborador${!navigator.onLine ? ' (verifique se os dados já foram sincronizados)' : ''}</div></div>`;
    } else {
        html += buckets.map(b => {
            const color = b.status === 'vencido' ? '#e74c3c' : b.status === 'vencendo' ? '#f39c12' : b.status === 'sem_validade' ? '#3498db' : '#1e8449';
            const bg = b.status === 'vencido' ? '#fdf2f2' : b.status === 'vencendo' ? '#fef9e7' : b.status === 'sem_validade' ? '#ebf5fb' : '#f4fcf8';
            const icon = b.status === 'vencido' ? '🔴' : b.status === 'vencendo' ? '🟡' : b.status === 'sem_validade' ? '🔵' : '🟢';
            let statusText;
            if (b.status === 'vencido') statusText = `Venceu há ${Math.abs(b.diffDays)} dia(s)`;
            else if (b.status === 'vencendo') statusText = b.diffDays === 0 ? 'Vence hoje' : `Vence em ${b.diffDays} dia(s)`;
            else if (b.status === 'sem_validade') statusText = 'Sem validade / não recicla';
            else statusText = `Válido (${b.diffDays} dias restantes)`;

            return `
                <div style="padding: 12px; background: ${bg}; border-left: 4px solid ${color}; border-radius: 8px; margin-bottom: 8px; font-size: 13px;">
                    <div style="display: flex; justify-content: space-between; gap: 8px; align-items: baseline; flex-wrap: wrap;">
                        <span style="font-weight: 700; color: #2c3e50;">${icon} ${escapeHTML(b.treinamentoNome || b.treinamentoCod || '')}</span>
                    </div>
                    <div style="font-size: 12px; color: #34495e; margin-top: 2px;">${statusText}</div>
                    <div style="font-size: 11px; color: #95a5a6; margin-top: 2px;">Última realização: ${b.dataTreinamento ? formatSimpleDate(b.dataTreinamento) : '—'}${b.dataProximaReciclagem ? ' • Válido até: ' + formatSimpleDate(b.dataProximaReciclagem) : ''}</div>
                </div>`;
        }).join('');
    }

    document.getElementById('treinamentosColaboradorContent').innerHTML = html;
    showPage('pageTreinamentosColaborador');
}

// ============================================
// MÓDULO DE EPI (NR-06) - entrega em campo via QR, offline-first. Mesmo padrão de
// verTreinamentosColaborador/filterTreinamentosColaboradores, mas usa
// colaboradores_efetivo (cadastro de RH completo) em vez de "colaboradores" (só quem
// tem login no app) - um técnico precisa conseguir entregar EPI pra qualquer
// colaborador real, não só pra quem já criou conta.
// ============================================

let currentColaboradorEpi = null;
let epiEntregaSelectedItem = null;

async function filterEpiColaboradores(query) {
    const container = document.getElementById('epiColabList');
    const q = (query || '').toLowerCase().trim();
    if (q.length < 2) {
        container.innerHTML = `<div class="empty-state"><div class="icon">👥</div><div class="text">Escaneie o QR Code ou digite para buscar um colaborador</div></div>`;
        return;
    }
    const colaboradores = await getAllFromIndexedDB('colaboradores_efetivo');
    const items = colaboradores.filter(c =>
        c.status === 'ATIVO' && c.id &&
        ((c.nome && c.nome.toLowerCase().includes(q)) || c.id.toLowerCase().includes(q))
    ).slice(0, 30);
    if (items.length === 0) {
        container.innerHTML = `<div class="empty-state"><div class="icon">🔍</div><div class="text">Nenhum colaborador encontrado${!navigator.onLine ? ' (verifique se os dados já foram sincronizados)' : ''}</div></div>`;
        return;
    }
    container.innerHTML = items.map(c => `
        <div class="history-item" style="flex-wrap: wrap; cursor: pointer;" onclick="abrirColaboradorEpi('${escapeHTML(c.id)}')">
            <div class="history-info">
                <div class="history-title">${escapeHTML(c.nome || '')}</div>
                <div class="history-date">${escapeHTML(c.funcao || '')}</div>
                <div class="history-date">Matrícula: ${escapeHTML(c.id)}</div>
            </div>
            <div style="font-size: 20px;">🦺</div>
        </div>`).join('');
}

async function abrirColaboradorEpi(matricula) {
    if (!matricula) return;

    const colaboradoresEfetivo = await getAllFromIndexedDB('colaboradores_efetivo');
    const colaborador = colaboradoresEfetivo.find(c => c.id === matricula);

    const todasEntregas = await getAllFromIndexedDB('epi_entregas');
    const entregas = todasEntregas
        .filter(e => e.matricula === matricula)
        .sort((a, b) => (b.dataEntrega || '').localeCompare(a.dataEntrega || ''));

    if (!colaborador && entregas.length === 0) {
        showToast(`Nenhum colaborador ou entrega de EPI encontrado para a matrícula "${matricula}".`);
        return;
    }

    const catalogo = await getAllFromIndexedDB('epi_catalogo');
    const catalogoPorId = new Map(catalogo.map(c => [c.id, c]));

    currentColaboradorEpi = {
        matricula,
        nome: colaborador?.nome || entregas[0]?.nome || matricula,
        funcao: colaborador?.funcao || entregas[0]?.funcao || '',
        setor: colaborador?.setor || entregas[0]?.setor || ''
    };

    let html = `
        <div class="card">
            <div class="card-title">🦺 ${escapeHTML(currentColaboradorEpi.nome)}</div>
            <div style="font-size: 13px; color: var(--text-light); line-height: 1.6;">
                ${currentColaboradorEpi.funcao ? `<div><strong>Função:</strong> ${escapeHTML(currentColaboradorEpi.funcao)}</div>` : ''}
                ${currentColaboradorEpi.setor ? `<div><strong>Setor:</strong> ${escapeHTML(currentColaboradorEpi.setor)}</div>` : ''}
                <div><strong>Matrícula:</strong> ${escapeHTML(matricula)}</div>
            </div>
        </div>

        <button onclick="abrirNovaEntregaEpi()" style="width: 100%; padding: 12px; background: var(--primary); color: white; border: none; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; margin: 12px 0;">
            📝 Nova Entrega de EPI
        </button>

        <div class="section-title">Histórico de Entregas (${entregas.length})</div>
    `;

    if (entregas.length === 0) {
        html += `<div class="empty-state"><div class="icon">🦺</div><div class="text">Nenhuma entrega registrada para este colaborador${!navigator.onLine ? ' (verifique se os dados já foram sincronizados)' : ''}</div></div>`;
    } else {
        html += entregas.slice(0, 50).map(e => {
            const cat = catalogoPorId.get(e.epiCatalogoId);
            const descricao = cat?.descricao || e.epiCatalogoId || 'Item removido do catálogo';
            // Só entregas lançadas pelo próprio app podem ser excluídas por um técnico -
            // o histórico importado da planilha oficial (origem IMPORT_HISTORICO) só se
            // corrige pelo painel, não a partir de um celular.
            const podeExcluir = e.origem !== 'IMPORT_HISTORICO';
            return `
                <div style="padding: 12px; background: #f4fcf8; border-left: 4px solid #1e8449; border-radius: 8px; margin-bottom: 8px; font-size: 13px; display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                    <div>
                        <div style="font-weight: 700; color: #2c3e50;">${escapeHTML(descricao)}${e.quantidade > 1 ? ' — ' + e.quantidade + ' un.' : ''}</div>
                        <div style="font-size: 12px; color: #34495e; margin-top: 2px;">${e.dataEntrega ? formatSimpleDate(e.dataEntrega) : '—'}${e.tipoEntrega ? ' • ' + capitalize(e.tipoEntrega) : ''}${!e.supabase_synced ? ' • ⏳ pendente de sincronização' : ''}</div>
                    </div>
                    ${podeExcluir ? `<button onclick="excluirEntregaEpi('${escapeHTML(e.id)}')" title="Excluir" style="background: none; border: none; color: var(--danger); font-size: 16px; cursor: pointer; flex-shrink: 0; padding: 2px;">🗑️</button>` : ''}
                </div>`;
        }).join('');
        if (entregas.length > 50) {
            html += `<div class="empty-state" style="padding: 12px;"><div class="text">Mostrando as 50 mais recentes de ${entregas.length}</div></div>`;
        }
    }

    document.getElementById('epiColaboradorContent').innerHTML = html;
    showPage('pageEpiColaborador');
}

function abrirNovaEntregaEpi() {
    if (!currentColaboradorEpi) return;
    epiEntregaSelectedItem = null;
    document.getElementById('epiEntregaColabHeader').textContent = `Para: ${currentColaboradorEpi.nome} — Matrícula ${currentColaboradorEpi.matricula}`;
    document.getElementById('epiEntregaItemSearch').value = '';
    document.getElementById('epiEntregaItemList').innerHTML = '';
    document.getElementById('epiEntregaItemSelecionado').innerHTML = '';
    document.getElementById('epiEntregaQuantidade').value = 1;
    document.getElementById('epiEntregaTipo').value = 'inicial';
    document.getElementById('epiEntregaMotivo').value = '';
    document.getElementById('epiEntregaObs').value = '';
    showPage('pageEpiEntregaForm');
}

async function filterEpiCatalogoMobile(query) {
    const container = document.getElementById('epiEntregaItemList');
    const q = (query || '').toLowerCase().trim();
    if (q.length < 2) { container.innerHTML = ''; return; }
    const catalogo = await getAllFromIndexedDB('epi_catalogo');
    const items = catalogo.filter(c => c.ativo !== false && c.descricao && c.descricao.toLowerCase().includes(q)).slice(0, 30);
    if (items.length === 0) {
        container.innerHTML = `<div class="empty-state" style="padding: 12px;"><div class="text">Nenhum item encontrado${!navigator.onLine ? ' (verifique se os dados já foram sincronizados)' : ''}</div></div>`;
        return;
    }
    container.innerHTML = items.map(c => `
        <div class="history-item" style="cursor: pointer;" onclick="selecionarItemEpiForm('${escapeHTML(c.id)}')">
            <div class="history-info">
                <div class="history-title">${escapeHTML(c.descricao)}</div>
                ${c.ca ? `<div class="history-date">CA ${escapeHTML(c.ca)}</div>` : ''}
            </div>
        </div>`).join('');
}

async function selecionarItemEpiForm(catalogoId) {
    const catalogo = await getAllFromIndexedDB('epi_catalogo');
    const item = catalogo.find(c => c.id === catalogoId);
    if (!item) return;
    epiEntregaSelectedItem = item;
    if (navigator.onLine) {
        try { await sincronizarEpiEstoqueCampo(); } catch (_) { /* usa o saldo local se a atualização falhar */ }
    }
    const estoque = await obterRegistroEstoqueEpiCampo(catalogoId);
    const saldo = saldoDisponivelEpiCampo(estoque);
    document.getElementById('epiEntregaItemSearch').value = '';
    document.getElementById('epiEntregaItemList').innerHTML = '';
    document.getElementById('epiEntregaItemSelecionado').innerHTML = `
        <div style="padding: 10px 12px; background: #f4fcf8; border-left: 4px solid #1e8449; border-radius: 8px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <div><strong>${escapeHTML(item.descricao)}</strong>${item.ca ? ' — CA ' + escapeHTML(item.ca) : ''}<div style="margin-top:4px; color:${saldo > 0 ? '#1e8449' : '#c0392b'}; font-weight:600;">Saldo disponível: ${saldo}</div></div>
            <button onclick="limparItemEpiForm()" style="background: none; border: none; color: var(--danger); font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;">Trocar</button>
        </div>`;
}

function limparItemEpiForm() {
    epiEntregaSelectedItem = null;
    document.getElementById('epiEntregaItemSelecionado').innerHTML = '';
    document.getElementById('epiEntregaItemSearch').focus();
}

function initEpiEntregaSignature() {
    setupCanvas('signatureCanvasEpi');
}

async function salvarEntregaEpi() {
    if (!currentColaboradorEpi) return;
    if (!epiEntregaSelectedItem) {
        showToast('Selecione um item do catálogo primeiro.');
        return;
    }

    const quantidade = parseInt(document.getElementById('epiEntregaQuantidade').value, 10) || 1;
    if (navigator.onLine) {
        try { await sincronizarEpiEstoqueCampo(); } catch (_) { /* valida com o saldo local se o pull falhar */ }
    }
    const estoqueAtual = await obterRegistroEstoqueEpiCampo(epiEntregaSelectedItem.id);
    const validacao = validarEntregaContraEstoqueCampo(quantidade, saldoDisponivelEpiCampo(estoqueAtual));
    if (!validacao.ok) {
        showToast('❌ ' + validacao.mensagem);
        return;
    }
    const dataEntrega = new Date().toISOString().split('T')[0];
    const tipoEntrega = document.getElementById('epiEntregaTipo').value;
    const motivoReposicao = document.getElementById('epiEntregaMotivo').value || null;
    const observacoes = document.getElementById('epiEntregaObs').value.trim() || null;
    const assinatura = getSignatureCanvasImage('signatureCanvasEpi');

    const sessionStr = localStorage.getItem('active_session');
    const session = sessionStr ? JSON.parse(sessionStr) : null;

    const entrega = {
        id: Date.now().toString(),
        matricula: currentColaboradorEpi.matricula,
        nome: currentColaboradorEpi.nome,
        funcao: currentColaboradorEpi.funcao,
        setor: currentColaboradorEpi.setor,
        epiCatalogoId: epiEntregaSelectedItem.id,
        quantidade,
        dataEntrega,
        tipoEntrega,
        motivoReposicao,
        entreguePor: session?.nome || null,
        assinatura,
        observacoes: observacoesComMarcaEstoqueCampo(observacoes),
        origem: 'APP',
        timestamp: new Date().toISOString(),
        synced: false,
        estoqueBaixado: true
    };

    const estoqueAntesBaixa = await obterRegistroEstoqueEpiCampo(epiEntregaSelectedItem.id);
    try {
        await aplicarDeltaEstoqueEpiCampo(epiEntregaSelectedItem.id, -quantidade, estoqueAtual?.quantidadeMinima);
    } catch (errEstoque) {
        const estoqueAposFalha = await obterRegistroEstoqueEpiCampo(epiEntregaSelectedItem.id);
        if (!claimPendenteDaOperacaoCampo(estoqueAntesBaixa, estoqueAposFalha, -quantidade)) {
            showToast('❌ Entrega não registrada: ' + (errEstoque.message || 'falha ao descontar o estoque.'));
            return;
        }
    }
    try {
        await saveToIndexedDB('epi_entregas', entrega);
    } catch (errEntrega) {
        try {
            await compensarDeltaEstoqueEpiCampo(epiEntregaSelectedItem.id, quantidade, estoqueAtual?.quantidadeMinima);
        } catch (errCompensa) {
            showToast('❌ Entrega não registrada e o estoque não pôde ser devolvido: ' + (errCompensa.message || 'falha ao compensar.'));
            return;
        }
        showToast('❌ Entrega não registrada: ' + (errEntrega.message || 'falha ao gravar a entrega.'));
        return;
    }
    registrarAuditoria('create', 'epi_entregas', entrega.id, `Entrega de ${epiEntregaSelectedItem.descricao} para ${currentColaboradorEpi.nome}`);

    showToast('✅ Entrega registrada!');
    setTimeout(() => abrirColaboradorEpi(currentColaboradorEpi.matricula), 1000);
}

// Corrige um lançamento errado direto em campo (mesmo padrão de deleteChecklist: exige
// estar online pra excluir - evita que o item "volte" sozinho na próxima sincronização
// por não existir uma lápide/tombstone ainda gravada quando offline).
async function excluirEntregaEpi(id) {
    if (!confirm('Excluir esta entrega de EPI? Essa ação não pode ser desfeita.')) return;

    const entregaLocal = await getFromIndexedDB('epi_entregas', id);
    const deveEstornar = entregaCampoDeveMovimentarEstoque(entregaLocal) && entregaLocal?.epiCatalogoId;
    const qtdEstorno = Number(entregaLocal?.quantidade) || 1;
    if (deveEstornar) {
        const estoqueAntesEstorno = await obterRegistroEstoqueEpiCampo(entregaLocal.epiCatalogoId);
        try {
            await aplicarDeltaEstoqueEpiCampo(entregaLocal.epiCatalogoId, qtdEstorno);
        } catch (errEstorno) {
            const estoqueAposFalha = await obterRegistroEstoqueEpiCampo(entregaLocal.epiCatalogoId);
            if (!claimPendenteDaOperacaoCampo(estoqueAntesEstorno, estoqueAposFalha, qtdEstorno)) {
                showToast('❌ Não foi possível estornar o estoque: ' + (errEstorno.message || 'erro desconhecido'));
                return;
            }
        }
    }
    if (isSupabaseConfigured()) {
        if (!navigator.onLine) {
            if (deveEstornar) {
                try {
                    await compensarDeltaEstoqueEpiCampo(entregaLocal.epiCatalogoId, -qtdEstorno);
                } catch (errCompensa) {
                    showToast('❌ Não foi possível desfazer o estorno: ' + (errCompensa.message || 'falha ao compensar.'));
                    return;
                }
            }
            showToast('⚠️ Você está offline. Conecte-se à internet para excluir (evita que o item volte na próxima sincronização).');
            return;
        }
        const delRes = await supabaseFetch('epi_entregas', {
            method: 'DELETE',
            query: '?id=eq.' + encodeURIComponent(id)
        });
        if (!delRes.success) {
            if (deveEstornar) {
                try {
                    await compensarDeltaEstoqueEpiCampo(entregaLocal.epiCatalogoId, -qtdEstorno);
                } catch (errCompensa) {
                    showToast('❌ A exclusão falhou e o estoque não pôde ser devolvido: ' + (errCompensa.message || 'falha ao compensar.'));
                    return;
                }
            }
            showToast('❌ Não foi possível excluir no servidor (' + (delRes.error || 'erro desconhecido') + ').');
            return;
        }
        await registrarExclusaoRemota('epi_entregas', id);
        await registrarAuditoria('delete', 'epi_entregas', id, 'Entrega de EPI excluída em campo');
    }

    await deleteFromIndexedDB('epi_entregas', id);
    showToast('✅ Entrega excluída.');
    if (currentColaboradorEpi) {
        abrirColaboradorEpi(currentColaboradorEpi.matricula);
    }
}

// ============================================
// HISTÓRICO
// ============================================

let historyChecklistsCache = [];

async function loadHistory() {
    const checklists = await getAllFromIndexedDB('checklists');
    historyChecklistsCache = checklists;
    
    const selectYear = document.getElementById('historyFilterYear');
    if (selectYear) {
        const uniqueYears = new Set();
        checklists.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        checklists.forEach(c => {
            const parsed = parseLocalDate(c.date);
            if (!isNaN(parsed.getTime())) {
                uniqueYears.add(parsed.getFullYear().toString());
            }
        });
        
        selectYear.innerHTML = '<option value="">Todos os Anos</option>';
        uniqueYears.forEach(y => {
            const opt = document.createElement('option');
            opt.value = y;
            opt.textContent = y;
            selectYear.appendChild(opt);
        });
    }
    
    // Reset inputs
    const searchInput = document.getElementById('historySearch');
    if (searchInput) searchInput.value = '';
    const selectStatus = document.getElementById('historyFilterStatus');
    if (selectStatus) selectStatus.value = '';
    const selectMonth = document.getElementById('historyFilterMonth');
    if (selectMonth) selectMonth.value = '';
    if (selectYear) selectYear.value = '';
    
    renderHistoryFiltered();
}

function filterHistoryByPatrimonio(patrimonio) {
    showPage('pageHistory');
    setTimeout(() => {
        const searchEl = document.getElementById('historySearch');
        if (searchEl) searchEl.value = patrimonio;
        renderHistoryFiltered();
    }, 80);
}

function renderHistoryFiltered() {
    const container = document.getElementById('historyList');
    if (!container) return;
    
    const search = (document.getElementById('historySearch')?.value || '').trim();
    const selectedYear = document.getElementById('historyFilterYear')?.value || '';
    const selectedMonth = document.getElementById('historyFilterMonth')?.value || '';
    const status = document.getElementById('historyFilterStatus')?.value || '';
    
    const mesesNomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
                        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
                        
    function getChecklistMonthYearKey(dateStr) {
        if (!dateStr) return 'Desconhecido';
        const parsed = parseLocalDate(dateStr);
        if (isNaN(parsed.getTime())) return 'Desconhecido';
        return `${mesesNomes[parsed.getMonth()]} ${parsed.getFullYear()}`;
    }
    
    const checklists = [...historyChecklistsCache];
    checklists.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    const filtered = checklists.filter(c => {
        const parsedDate = parseLocalDate(c.date);
        const term = search.toLowerCase();
        
        const matchSearch = !term || 
            (c.patrimonio || '').toLowerCase().includes(term) ||
            (c.nome || '').toLowerCase().includes(term) ||
            (c.operador || '').toLowerCase().includes(term) ||
            (c.empresa || '').toLowerCase().includes(term);
            
        const matchYear = !selectedYear || (!isNaN(parsedDate.getTime()) && parsedDate.getFullYear().toString() === selectedYear);
        const matchMonth = !selectedMonth || (!isNaN(parsedDate.getTime()) && parsedDate.getMonth().toString() === selectedMonth);
        
        let matchStatus = true;
        const stats = recalcularStatsChecklist(c);
        c.stats = stats;
        const normStatus = normalizarStatusChecklist(c.statusChecklist, c);

        if (status === 'conforme') {
            matchStatus = stats.naoConformes === 0 && normStatus !== 'interditado';
        } else if (status === 'NC') {
            matchStatus = stats.naoConformes > 0;
        } else if (status === 'interditado') {
            matchStatus = normStatus === 'interditado';
        }
        
        return matchSearch && matchYear && matchMonth && matchStatus;
    });
    
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">🔍</div>
                <div class="text">Nenhum checklist correspondente aos filtros</div>
            </div>`;
        return;
    }
    
    const groups = {};
    const groupKeys = [];
    filtered.forEach(c => {
        const key = getChecklistMonthYearKey(c.date);
        if (!groups[key]) {
            groups[key] = [];
            groupKeys.push(key);
        }
        groups[key].push(c);
    });
    
    container.innerHTML = groupKeys.map(key => {
        const itemsHtml = groups[key].map(c => {
            const normStatus = normalizarStatusChecklist(c.statusChecklist, c);
            const statusClass = c.stats.naoConformes > 0 ? 'status-alert' : 'status-ok';
            let statusText = 'Conforme';
            let badgeClass = statusClass;
            
            if (normStatus === 'reinspecionado') {
                statusText = 'Reinspecionado';
                badgeClass = 'status-reinspecionado';
            } else if (c.statusChecklist === 'interditado') {
                statusText = 'Interditado';
                badgeClass = 'status-alert';
            } else if (c.stats.naoConformes > 0) {
                statusText = `${c.stats.naoConformes} NC`;
            }
            
            const date = formatSimpleDate(c.date);
            const pendingBadge = !c.supabase_synced
                ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fff3cd; color: #9a7d0a; font-weight: 600; margin-left: 6px;" title="Ainda não sincronizado com o servidor">⏳ Pendente</span>`
                : '';
            const corMesItem = getCorDoMes(c.date);
            const corTagItem = `<span title="Cor da inspeção: ${corMesItem.cor}" style="display:inline-flex; align-items:center; gap:3px; font-size:10px; font-weight:800; padding:1px 6px; border-radius:10px; background:${corMesItem.bg}; color:${corMesItem.fg}; border:1px solid ${corMesItem.border}; margin-left:6px; vertical-align:middle;">🏷️ ${corMesItem.cor}</span>`;
            return `
                <div class="history-item" onclick="viewChecklist('${c.id}')" style="margin-bottom: 8px;">
                    <div class="history-info">
                        <div class="history-title">${escapeHTML(c.patrimonio || 'Sem patrimônio')}${corTagItem}${pendingBadge}</div>
                        <div class="history-date">${escapeHTML(c.nome || '')}</div>
                        <div class="history-date">${date} • ${escapeHTML(c.empresa || '')}</div>
                    </div>
                    <span class="history-status ${badgeClass}">${statusText}</span>
                </div>`;
        }).join('');
        
        return `
            <div class="history-month-group" style="margin-bottom: 16px;">
                <div style="font-size: 13px; font-weight: 600; color: var(--primary); margin: 12px 4px 8px; display: flex; align-items: center; gap: 6px;">
                    <span>📅</span> ${key}
                    <span style="font-size: 11px; background: rgba(26,82,118,0.1); padding: 2px 6px; border-radius: 12px; color: var(--primary);">${groups[key].length}</span>
                </div>
                ${itemsHtml}
            </div>`;
    }).join('');
}

function recalcularStatsChecklist(checklist) {
    if (!checklist) return { conformes: 0, naoConformes: 0, na: 0, total: 0 };
    
    let conformes = 0;
    let naoConformes = 0;
    let na = 0;

    const statsExistente = checklist.stats ? {
        conformes: parseInt(checklist.stats.conformes) || 0,
        naoConformes: parseInt(checklist.stats.naoConformes) || 0,
        na: parseInt(checklist.stats.na) || 0
    } : null;
    const totalExistente = statsExistente ? (statsExistente.conformes + statsExistente.naoConformes + statsExistente.na) : 0;

    if (checklist._detalheCarregado === false && totalExistente > 0) {
        return {
            conformes: statsExistente.conformes,
            naoConformes: statsExistente.naoConformes,
            na: statsExistente.na,
            total: totalExistente
        };
    }

    if (checklist.items && typeof checklist.items === 'object') {
        const keys = Object.keys(checklist.items).filter(k => k !== '_form');
        const apenasNcImport = keys.length > 0 && keys.every(k => k.startsWith('nc_import_'));
        if (keys.length > 0 && !(apenasNcImport && totalExistente > keys.length)) {
            keys.forEach(k => {
                const item = checklist.items[k];
                if (item && item.status) {
                    if (item.status === 'C') conformes++;
                    else if (item.status === 'NC') naoConformes++;
                    else if (item.status === 'NA') na++;
                }
            });
            return { conformes, naoConformes, na, total: conformes + naoConformes + na };
        }
    }

    if (statsExistente) {
        return {
            conformes: statsExistente.conformes,
            naoConformes: statsExistente.naoConformes,
            na: statsExistente.na,
            total: totalExistente
        };
    }

    return { conformes: 0, naoConformes: 0, na: 0, total: 0 };
}

async function viewChecklist(id) {
    let checklist = await getFromIndexedDB('checklists', id);
    if (!checklist) {
        const numId = Number(id);
        if (!isNaN(numId)) {
            checklist = await getFromIndexedDB('checklists', numId);
        }
    }
    if (!checklist) return;

    checklist = await garantirDetalheChecklistCampo(checklist);
    checklist.stats = recalcularStatsChecklist(checklist);

    const container = document.getElementById('checklistDetailContent');
    const date = formatSimpleDate(checklist.date);
    
    let itemsHtml = '';
    let hasNC = false;
    for (const [itemId, data] of Object.entries(checklist.items || {})) {
        if (itemId === '_form') continue;
        const item = checklist.equipment?.items?.find(i => i.id === itemId);
        const itemText = item?.text || ITEM_NAMES[itemId] || data.customText || itemId;
        const statusColor = data.status === 'C' ? 'var(--success)' :
                           data.status === 'NC' ? 'var(--danger)' : 'var(--text-light)';
        const statusText = data.status === 'C' ? '✓ Conforme' :
                          data.status === 'NC' ? '✗ Não Conforme' : '— N/A';
        
        if (data.status === 'NC') hasNC = true;
        
        const isResolved = data.resolved;
        const resolvedInfo = isResolved ?
            `<div style="font-size: 10px; color: var(--success); margin-top: 2px;">✓ Resolvido ${data.resolvedAt ? 'em ' + new Date(data.resolvedAt).toLocaleDateString('pt-BR') : ''} ${data.resolvedBy ? 'por ' + escapeHTML(data.resolvedBy) : ''}</div>` : '';

        let fotoHtml = '';
        if (data.fotoUrl) {
            fotoHtml = `<div style="margin-top:6px;"><img src="${escapeHTML(data.fotoUrl)}" style="width:90px;height:90px;object-fit:cover;border-radius:8px;border:1px solid var(--border);cursor:pointer;" onclick="ampliarFoto('${escapeHTML(data.fotoUrl)}')"></div>`;
        } else if (data.fotoLocalId) {
            const fotoLocal = await getFromIndexedDB('fotos', data.fotoLocalId);
            if (fotoLocal && fotoLocal.blob) {
                const localUrl = URL.createObjectURL(fotoLocal.blob);
                fotoHtml = `<div style="margin-top:6px;"><img src="${escapeHTML(localUrl)}" style="width:90px;height:90px;object-fit:cover;border-radius:8px;border:1px solid var(--border);cursor:pointer;" onclick="ampliarFoto('${escapeHTML(localUrl)}')"><span style="font-size:10px;color:var(--text-light);display:block;">⏳ Aguardando envio</span></div>`;
            }
        }

        itemsHtml += `
            <div class="checklist-item" style="margin-bottom: 8px;">
                <div style="font-size: 13px; font-weight: 500;">${itemText}</div>
                ${data.observation ? `<div style="font-size: 11px; color: var(--text-light); margin-top: 4px;">Obs: ${escapeHTML(data.observation)}</div>` : ''}
                ${fotoHtml}
                ${resolvedInfo}
                ${data.resolutionNote ? `<div style="font-size: 11px; color: var(--success); margin-top: 2px;">Resolução: ${escapeHTML(data.resolutionNote)}</div>` : ''}
                <div class="status-buttons" style="margin-top: 8px;">
                    <button class="status-btn c ${data.status === 'C' ? 'selected' : ''}" 
                            onclick="updateChecklistItem('${checklist.id}', '${itemId}', 'C', this)">✓ Conforme</button>
                    <button class="status-btn nc ${data.status === 'NC' ? 'selected' : ''}" 
                            onclick="updateChecklistItem('${checklist.id}', '${itemId}', 'NC', this)">✗ Não Conforme</button>
                    <button class="status-btn na ${data.status === 'NA' ? 'selected' : ''}" 
                            onclick="updateChecklistItem('${checklist.id}', '${itemId}', 'NA', this)">— N/A</button>
                </div>
                <div id="resolveObs-${itemId}" style="margin-top: 8px; display: none;">
                    <input type="text" placeholder="Observação da resolução..." 
                           id="resolveObsInput-${itemId}"
                           style="width: 100%; padding: 8px; border: 1px solid var(--border); border-radius: 6px; font-size: 12px;">
                    <input type="text" placeholder="Quem resolveu..." 
                           id="resolveByInput-${itemId}"
                           style="width: 100%; padding: 8px; border: 1px solid var(--border); border-radius: 6px; font-size: 12px; margin-top: 6px;">
                </div>
            </div>`;
    }
    
    const hasDeadline = checklist.statusChecklist === 'liberado_restricao' || checklist.statusChecklist === 'interditado';
    const deadlineHtml = hasDeadline ? `
        <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--border); display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <strong>Prazo Adequação:</strong>
            <input type="date" id="detailPrazoAdequacao" value="${checklist.prazoAdequacao || ''}"
                   onchange="updateChecklistPrazo('${checklist.id}', this.value)"
                   style="padding: 4px 8px; border: 1px solid var(--border); border-radius: 6px; font-size: 12px; color: var(--text); font-family: inherit;">
        </div>` : '';

    let icon = checklist.equipment?.icon || '📦';
    if (typeof icon === 'object' || String(icon).includes('[object') || !icon) {
        icon = obterIconeFallback(checklist.equipment?.id);
    }

    const corDetMes = getCorDoMes(checklist.date);
    const corDetTag = `<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:12px; font-size:11px; font-weight:700; background:${corDetMes.bg}; color:${corDetMes.fg}; border:1px solid ${corDetMes.border}; margin-left:6px; vertical-align:middle;">🏷️ Cor do Mês: ${corDetMes.cor}</span>`;

    container.innerHTML = `
        <div class="card">
            <div class="card-title"><span class="icon">${icon}</span> ${escapeHTML(checklist.nome)}</div>
            <div style="font-size: 13px; color: var(--text-light);">
                <div>📅 ${date} • ${corDetTag}</div>
                <div>📋 Patrimônio: ${escapeHTML(checklist.patrimonio)}</div>
                <div>🏢 ${escapeHTML(checklist.empresa || '—')}</div>

                <!-- Operador / Responsável Editável -->
                <div style="margin-top: 8px; padding: 8px; background: var(--bg); border-radius: 8px; border: 1px solid var(--border);">
                    <label style="display: block; font-size: 11px; font-weight: 700; color: var(--text-light); margin-bottom: 4px;">OPERADOR / RESPONSÁVEL:</label>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <input type="text" id="editDetailOperador_${checklist.id}" value="${escapeHTML(checklist.operador || '')}" placeholder="Digite o operador/responsável..." style="flex: 1; padding: 6px 10px; border: 1px solid var(--border); border-radius: 6px; font-size: 12.5px; font-weight: 600; color: var(--text); background: white;">
                        <button onclick="salvarOperadorChecklist('${checklist.id}')" style="background: #27ae60; color: white; border: none; padding: 6px 12px; border-radius: 6px; font-size: 11.5px; font-weight: 700; cursor: pointer; white-space: nowrap; display: flex; align-items: center; gap: 4px;">
                            💾 Salvar
                        </button>
                    </div>
                </div>

                <div style="margin-top: 10px;">
                    <span style="color: var(--success);">✓ ${checklist.stats.conformes} Conformes</span> • 
                    <span style="color: var(--danger);">✗ ${checklist.stats.naoConformes} Não Conformes</span> • 
                    <span style="color: var(--text-light);">— ${checklist.stats.na} N/A</span>
                </div>
                ${deadlineHtml}
            </div>
        </div>
        
        ${checklist.observacoes ? `
            <div class="card">
                <div class="card-title">📝 Observações</div>
                <p style="font-size: 13px;">${escapeHTML(checklist.observacoes)}</p>
            </div>` : ''}

        <div class="card">
            <div class="card-title"><span class="icon">🚦</span> Status do Equipamento</div>
            <p style="font-size: 11px; color: var(--text-light); margin-bottom: 12px;">
                Decisão final é sempre sua - mude quando quiser, mesmo depois de resolver ou reabrir itens.
            </p>
            <div class="status-buttons" style="flex-direction: column;">
                <button class="status-btn ${checklist.statusChecklist === 'interditado' ? 'selected' : ''}" style="text-align: left; padding: 14px;" onclick="setStatusChecklistDetalhe('${checklist.id}', 'interditado', this)">
                    <span style="color: var(--danger); font-size: 16px;">🚫</span>
                    <div>
                        <div style="font-weight: 700; color: var(--danger);">INTERDITADO</div>
                        <div style="font-size: 11px; color: var(--text-light);">Não pode operar até correção</div>
                    </div>
                </button>
                <button class="status-btn ${checklist.statusChecklist === 'liberado_restricao' ? 'selected' : ''}" style="text-align: left; padding: 14px;" onclick="setStatusChecklistDetalhe('${checklist.id}', 'liberado_restricao', this)">
                    <span style="color: var(--warning); font-size: 16px;">⚠️</span>
                    <div>
                        <div style="font-weight: 700; color: var(--warning);">LIBERADO COM RESTRIÇÃO</div>
                        <div style="font-size: 11px; color: var(--text-light);">Pode operar com limitações</div>
                    </div>
                </button>
                <button class="status-btn ${checklist.statusChecklist === 'liberado' ? 'selected' : ''}" style="text-align: left; padding: 14px;" onclick="setStatusChecklistDetalhe('${checklist.id}', 'liberado', this)">
                    <span style="color: var(--success); font-size: 16px;">✅</span>
                    <div>
                        <div style="font-weight: 700; color: var(--success);">LIBERADO</div>
                        <div style="font-size: 11px; color: var(--text-light);">Todos os itens conformes</div>
                    </div>
                </button>
            </div>
        </div>

        <div class="card">
            <div class="card-title">📋 Itens Verificados</div>
            ${checklist._detalheCarregado === false ? `<div style="background: #fef9e7; border: 1px solid #f9e79f; color: #7d6608; border-radius: 8px; padding: 8px 10px; font-size: 11.5px; margin-bottom: 10px;">📡 Sem conexão: exibindo resumo e não conformidades já sincronizadas. Os itens completos e assinaturas serão carregados automaticamente ao reconectar.</div>` : ''}
            <p style="font-size: 11px; color: var(--text-light); margin-bottom: 10px;">Altere o status dos itens para acompanhar a resolução</p>
            ${itemsHtml}
        </div>
        
        ${checklist.signature ? `
            <div class="card">
                <div class="card-title">✍️ Responsável de Segurança do Trabalho</div>
                ${checklist.sst ? `<div style="font-size: 13px; font-weight: 600; margin-bottom: 8px;">${escapeHTML(checklist.sst)}</div>` : ''}
                <img src="${escapeHTML(checklist.signature)}" style="width: 100%; border: 1px solid var(--border); border-radius: 8px;">
            </div>` : ''}

        ${checklist.signatureResponsavel ? `
            <div class="card">
                <div class="card-title">✍️ Encarregado / Responsável</div>
                ${checklist.responsavel ? `<div style="font-size: 13px; font-weight: 600; margin-bottom: 8px;">${escapeHTML(checklist.responsavel)}</div>` : ''}
                <img src="${escapeHTML(checklist.signatureResponsavel)}" style="width: 100%; border: 1px solid var(--border); border-radius: 8px;">
            </div>` : ''}
        
        <div style="display: flex; gap: 10px; margin-top: 16px; flex-wrap: wrap;">
            <button class="save-btn" style="background: var(--danger); flex: 1; min-width: 80px;" onclick="deleteChecklist('${checklist.id}')">
                🗑️ Excluir
            </button>
            <button class="save-btn" style="background: var(--warning); flex: 1.2; min-width: 120px;" onclick="reinspecionarChecklist('${checklist.id}')">
                🔄 Reinspecionar
            </button>
            <button class="save-btn" style="background: var(--primary); flex: 1; min-width: 80px;" onclick="exportChecklist('${checklist.id}')">
                📥 Exportar
            </button>
        </div>
    `;
    
    showPage('pageChecklistDetail');
}

async function salvarOperadorChecklist(id) {
    const input = document.getElementById(`editDetailOperador_${id}`);
    if (!input) return;
    const newOperador = input.value.trim();
    if (!newOperador) {
        showToast('⚠️ Informe o nome do operador/responsável');
        return;
    }

    let checklist = await getFromIndexedDB('checklists', id);
    if (!checklist && !isNaN(Number(id))) {
        checklist = await getFromIndexedDB('checklists', Number(id));
    }
    if (!checklist) {
        showToast('Checklist não encontrado');
        return;
    }

    checklist.operador = newOperador;
    checklist.synced = false;

    await saveToIndexedDB('checklists', checklist);

    if (navigator.onLine && isSupabaseConfigured()) {
        sincronizarItemIndividualSupabase('checklists', checklist);
    }

    showToast('✅ Operador/Responsável salvo com sucesso!');
    viewChecklist(id);
}


function encontrarCategoriaDoEquipamento(equipment) {
    if (!equipment) return '';
    for (const [catKey, list] of Object.entries(EQUIPMENT_TYPES)) {
        if (list.some(e => e.id === equipment.id)) {
            return catKey;
        }
    }
    return '';
}

function encontrarEquipamentoParaChecklist(checklist) {
    if (!checklist) return null;

    // 1. Tentar por ID do equipamento direto (busca global)
    if (checklist.equipment && checklist.equipment.id) {
        const eqId = checklist.equipment.id;
        for (const [catKey, list] of Object.entries(EQUIPMENT_TYPES)) {
            if (!Array.isArray(list)) continue;
            const found = list.find(e => e.id === eqId);
            if (found) return found;
        }
    }

    // 2. Tentar por equipment.tipo e equipment.id
    if (checklist.equipment && checklist.equipment.tipo && checklist.equipment.id) {
        const cat = checklist.equipment.tipo;
        const eqId = checklist.equipment.id;
        if (EQUIPMENT_TYPES[cat]) {
            const found = EQUIPMENT_TYPES[cat].find(e => e.id === eqId);
            if (found) return found;
        }
    }

    // 3. Tentar por equipment.category e equipment.id
    if (checklist.equipment && checklist.equipment.category && checklist.equipment.id) {
        const cat = checklist.equipment.category;
        const eqId = checklist.equipment.id;
        if (EQUIPMENT_TYPES[cat]) {
            const found = EQUIPMENT_TYPES[cat].find(e => e.id === eqId);
            if (found) return found;
        }
    }

    const targetName = String(checklist.nome || checklist.equipment?.name || '').trim().toUpperCase();

    // 3. Mapeamento explícito de apelidos / sinônimos comuns
    const sinonimos = {
        'PATROL': 'motoniveladora',
        'PATROLA': 'motoniveladora',
        'MOTONIVELADORA': 'motoniveladora',
        'CAÇAMBA': 'caminhao_basculante',
        'CACAMBA': 'caminhao_basculante',
        'CAMINHÃO CAÇAMBA': 'caminhao_basculante',
        'CAMINHAO CACAMBA': 'caminhao_basculante',
        'COMBOIO': 'caminhao_comboio',
        'CAMINHÃO COMBOIO': 'caminhao_comboio',
        'CAMINHAO COMBOIO': 'caminhao_comboio',
        'MUNCK': 'caminhao_munck',
        'CAMINHÃO MUNCK': 'caminhao_munck',
        'PIPA': 'caminhao_pipa',
        'CAMINHÃO PIPA': 'caminhao_pipa',
        'PRANCHA': 'caminhao_prancha',
        'CAMINHÃO PRANCHA': 'caminhao_prancha',
        'RETRO': 'retroescavadeira',
        'RETROESCAVADEIRA': 'retroescavadeira',
        'ESCAVADEIRA': 'escavadeira_hidraulica',
        'TRATOR DE ESTEIRA': 'trator_esteira',
        'TRATOR ESTEIRA': 'trator_esteira',
        'TRATOR AGRÍCOLA': 'trator_agricola',
        'TRATOR AGRICOLA': 'trator_agricola',
        'CARREGADEIRA': 'pa_carregadeira',
        'PÁ CARREGADEIRA': 'pa_carregadeira',
        'PA CARREGADEIRA': 'pa_carregadeira',
        'COMPACTADOR': 'rolo_compactador',
        'ROLO': 'rolo_compactador'
    };

    for (const [key, mappedId] of Object.entries(sinonimos)) {
        if (targetName === key || targetName.includes(key)) {
            for (const [catKey, list] of Object.entries(EQUIPMENT_TYPES)) {
                if (!Array.isArray(list)) continue;
                const found = list.find(e => e.id === mappedId);
                if (found) return found;
            }
        }
    }

    // 4. Procurar em todos os EQUIPMENT_TYPES por id ou nome exatos
    for (const [catKey, list] of Object.entries(EQUIPMENT_TYPES)) {
        if (!Array.isArray(list)) continue;
        for (const eq of list) {
            const eqName = String(eq.name || '').trim().toUpperCase();
            const eqId = String(eq.id || '').trim().toUpperCase();

            if (targetName && (eqName === targetName || eqId === targetName)) {
                return eq;
            }
        }
    }

    // 5. Correspondência por palavra-chave parcial
    if (targetName) {
        for (const [catKey, list] of Object.entries(EQUIPMENT_TYPES)) {
            if (!Array.isArray(list)) continue;
            for (const eq of list) {
                const eqName = String(eq.name || '').trim().toUpperCase();
                const eqId = String(eq.id || '').trim().toUpperCase();

                if (targetName.includes(eqName) || eqName.includes(targetName)) {
                    return eq;
                }
            }
        }
    }

    // 6. Fallback garantido: retornar o primeiro equipamento da primeira categoria
    const firstCat = Object.keys(EQUIPMENT_TYPES)[0];
    if (firstCat && EQUIPMENT_TYPES[firstCat] && EQUIPMENT_TYPES[firstCat].length > 0) {
        return EQUIPMENT_TYPES[firstCat][0];
    }

    return {
        id: 'generico',
        name: checklist.nome || 'Equipamento',
        category: 'geral',
        tipo: 'geral',
        icon: '🚜',
        nr: 'NR-12',
        items: []
    };
}


async function aplicarStatusSalvosDOM() {
    for (const [itemId, itemData] of Object.entries(checklistData)) {
        const itemContainer = document.getElementById(`item-${itemId}`);
        if (itemContainer) {
            const btnClass = itemData.status ? itemData.status.toLowerCase() : '';
            if (btnClass) {
                const btn = itemContainer.querySelector(`.status-btn.${btnClass}`);
                if (btn) {
                    itemContainer.querySelectorAll('.status-btn').forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');

                    const obsDiv = document.getElementById(`obs-${itemId}`);
                    if (obsDiv) {
                        if (itemData.status === 'NC') {
                            obsDiv.classList.add('show');
                        } else {
                            obsDiv.classList.remove('show');
                        }
                    }
                }
            }

            const obsTextarea = itemContainer.querySelector(`.item-observation textarea`);
            if (obsTextarea) {
                obsTextarea.value = itemData.observation || '';
            }

            if (itemData.fotoUrl) {
                renderFotoPreviewItem(itemId, itemData.fotoUrl);
            } else if (itemData.fotoLocalId) {
                const foto = await getFromIndexedDB('fotos', itemData.fotoLocalId);
                if (foto && foto.blob) renderFotoPreviewItem(itemId, foto.blob);
            }
        }
    }
    updateProgress();
}

async function reinspecionarChecklist(id) {
    let original = await getFromIndexedDB('checklists', id);
    if (!original) {
        const numId = Number(id);
        if (!isNaN(numId)) {
            original = await getFromIndexedDB('checklists', numId);
        }
    }
    if (!original) {
        showToast('Checklist não encontrado.');
        return;
    }

    original = await garantirDetalheChecklistCampo(original);
    currentReinspectionOriginalId = original.id;
    
    let equipment = encontrarEquipamentoParaChecklist(original);
    if (!equipment && original.patrimonio) {
        // Tentar obter pelo cadastro do patrimônio de forma assíncrona
        const cadastro = await getFromIndexedDB('cadastros', original.patrimonio);
        if (cadastro && cadastro.categoria) {
            for (const [catKey, list] of Object.entries(EQUIPMENT_TYPES)) {
                if (Array.isArray(list)) {
                    const found = list.find(e => e.id === cadastro.categoria);
                    if (found) {
                        equipment = found;
                        break;
                    }
                }
            }
        }
    }
    
    if (!equipment) {
        showToast('Erro: Não foi possível determinar o tipo do equipamento.');
        return;
    }
    
    currentEquipment = equipment;
    currentCadastro = null;
    
    showPage('pageNewChecklist');

    document.getElementById('checklistDate').value = dataHojeChecklist();
    
    const nomeInput = document.getElementById('checklistNome');
    const empresaInput = document.getElementById('checklistEmpresa');
    if (nomeInput) nomeInput.value = original.nome || equipment.name || '';
    if (empresaInput) empresaInput.value = original.empresa || '';
    
    const opInput = document.getElementById('checklistOperador');
    if (opInput) opInput.value = original.operador || '';
    
    const obsInput = document.getElementById('checklistObservacoes');
    if (obsInput) obsInput.value = `Reinspeção baseada no checklist #${original.id}. ` + (original.observacoes || '');
    
    const sstInput = document.getElementById('checklistSSTSelect');
    if (sstInput) sstInput.value = original.sst || '';
    
    const respInput = document.getElementById('checklistResponsavelSelect');
    if (respInput) respInput.value = original.responsavel || '';
    
    lockEquipmentFields(!!original.patrimonio);
    
    const category = encontrarCategoriaDoEquipamento(equipment) || equipment.category || original.equipment?.tipo || original.equipment?.category || '';
    if (category && typeof loadCadastroSelect === 'function') {
        await loadCadastroSelect(category);
    }
    if (typeof loadResponsavelSelect === 'function') {
        await loadResponsavelSelect();
    }
    
    // Selecionar patrimônio e carregar o cadastro ANTES de renderizar
    const selectPatrimonio = document.getElementById('checklistPatrimonio');
    if (selectPatrimonio && original.patrimonio) {
        selectPatrimonio.value = original.patrimonio;
        const cadastro = await getFromIndexedDB('cadastros', original.patrimonio);
        if (cadastro) {
            currentCadastro = cadastro;
        }
    }
    
    itensComFalhaAnterior = [];
    if (original.items) {
        for (const [itemId, itemData] of Object.entries(original.items)) {
            if (itemData && itemData.status === 'NC') {
                let resolvedId = itemId;
                if (itemId.startsWith('nc_import_') && itemData.customText) {
                    const targetText = String(itemData.customText).trim().toUpperCase();
                    const allEqItems = equipment.items || [];
                    const matchedItem = allEqItems.find(eqItem => {
                        const ncDesc = getNCDescription(eqItem.text, eqItem.id).trim().toUpperCase();
                        const normalDesc = String(eqItem.text).trim().toUpperCase();
                        return ncDesc === targetText || normalDesc === targetText;
                    });
                    if (matchedItem) {
                        resolvedId = matchedItem.id;
                    }
                }
                itensComFalhaAnterior.push(resolvedId);
            }
        }
    }
    
    // Update reinspection banner visibility
    const banner = document.getElementById('reinspectionBanner');
    if (banner) {
        banner.style.display = itensComFalhaAnterior.length > 0 ? 'flex' : 'none';
        const bannerDetail = document.getElementById('reinspectionBannerDetail');
        if (bannerDetail) {
            bannerDetail.textContent = `Esta reinspeção é baseada no checklist #${original.id}. Os itens com não conformidades anteriores foram destacados com bordas e selos amarelos.`;
        }
    }
    
    // Copiar todas as respostas da inspeção anterior (Conforme e Não Conforme)
    checklistData = {};
    if (original.items) {
        for (const [itemId, itemData] of Object.entries(original.items)) {
            if (itemId === '_form') continue;
            
            let resolvedId = itemId;
            if (itemId.startsWith('nc_import_') && itemData.customText) {
                const targetText = String(itemData.customText).trim().toUpperCase();
                const allEqItems = equipment.items || [];
                const matchedItem = allEqItems.find(eqItem => {
                    const ncDesc = getNCDescription(eqItem.text, eqItem.id).trim().toUpperCase();
                    const normalDesc = String(eqItem.text).trim().toUpperCase();
                    return ncDesc === targetText || normalDesc === targetText;
                });
                if (matchedItem) {
                    resolvedId = matchedItem.id;
                    console.log(`Reinspeção: Mapeou item importado "${itemId}" para o item do formulário "${resolvedId}"`);
                }
            }
            
            checklistData[resolvedId] = {
                status: itemData.status,
                observation: itemData.observation || ''
            };
        }
    }
    
    clearSignature();
    clearSignatureResponsavel();
    
    renderChecklistItems(equipment, currentCadastro);
    
    // Aplicar status salvos nos botões e observações do DOM
    setTimeout(() => {
        aplicarStatusSalvosDOM();
        
        // Também pre-selecionar o status do checklist (Ex: Interditado, etc.) no formulário
        if (original.statusChecklist) {
            currentStatusChecklist = original.statusChecklist;
            const btnStatus = document.querySelector(`button[onclick*="'${original.statusChecklist}'"]`);
            if (btnStatus) {
                setStatusChecklist(original.statusChecklist, btnStatus);
            }
        } else {
            currentStatusChecklist = null;
        }
    }, 80);
    
    showPage('pageChecklistForm');
    showToast('Reinspeção iniciada! Dados anteriores carregados.');
}

async function quickResolveReinspection(mode) {
    if (!currentEquipment) return;
    
    const items = getEffectiveItems(currentEquipment);
    let resolvedCount = 0;
    
    items.forEach(item => {
        const itemId = item.id;
        let shouldResolve = false;
        
        if (mode === 'all') {
            shouldResolve = true;
        } else if (mode === 'nc_only') {
            if (itensComFalhaAnterior.includes(String(itemId))) {
                shouldResolve = true;
            }
        }
        
        if (shouldResolve) {
            checklistData[itemId] = {
                status: 'C',
                observation: ''
            };
            resolvedCount++;
        }
    });
    
    // Atualizar DOM
    aplicarStatusSalvosDOM();
    
    // Auto-definir o status do checklist como "Liberado" se não sobrou nenhuma NC
    let temNC = false;
    for (const [id, data] of Object.entries(checklistData)) {
        if (data.status === 'NC') {
            temNC = true;
            break;
        }
    }
    
    const statusVal = temNC ? 'interditado' : 'liberado';
    const btnStatus = document.querySelector(`button[onclick*="'${statusVal}'"]`);
    if (btnStatus) {
        setStatusChecklist(statusVal, btnStatus);
    }
    
    showToast(`🔄 Reinspeção: ${resolvedCount} item(ns) marcado(s) como Conforme.`);
}

let pendingItemUpdate = null;

async function updateChecklistItem(checklistId, itemId, newStatus, btn) {
    const checklist = await getFromIndexedDB('checklists', checklistId);
    if (!checklist || !checklist.items[itemId]) return;
    
    const oldStatus = checklist.items[itemId].status;
    checklist.items[itemId].status = newStatus;
    
    const wasNC = oldStatus === 'NC';
    const isNC = newStatus === 'NC';
    const justResolved = wasNC && !isNC;
    
    if (justResolved) {
        checklist.items[itemId].resolved = true;
        checklist.items[itemId].resolvedAt = new Date().toISOString();
        
        const resolveObs = document.getElementById(`resolveObsInput-${itemId}`);
        const resolveBy = document.getElementById(`resolveByInput-${itemId}`);
        if (resolveObs) checklist.items[itemId].resolutionNote = resolveObs.value || '';
        if (resolveBy) checklist.items[itemId].resolvedBy = resolveBy.value || '';
    }
    
    if (isNC) {
        checklist.items[itemId].resolved = false;
        checklist.items[itemId].resolvedAt = null;
        checklist.items[itemId].resolutionNote = null;
        checklist.items[itemId].resolvedBy = null;
    }
    
    let conformes = 0, naoConformes = 0, na = 0;
    for (const [k, v] of Object.entries(checklist.items)) {
        if (k === '_form') continue;
        if (v.status === 'C') conformes++;
        else if (v.status === 'NC') naoConformes++;
        else if (v.status === 'NA') na++;
    }
    checklist.stats = { conformes, naoConformes, na, total: conformes + naoConformes + na };

    // Só auto-ajusta pro caso sem ambiguidade (nenhum item mais em NC = liberado). Com
    // NC > 0, o status final fica como o técnico deixou da última vez - não recalcula
    // mais a partir do risco dos itens (isso forçava 'interditado' silenciosamente
    // mesmo quando o próprio técnico já tinha escolhido "Liberado com Restrição" no
    // seletor abaixo, sem nenhum aviso - mesmo problema já corrigido no envio inicial
    // do checklist, reportado por usuário via captura de tela). Pra reclassificar com
    // NC > 0, o técnico usa o seletor "Status do Equipamento" na tela de detalhe.
    if (naoConformes === 0) {
        checklist.statusChecklist = 'liberado';
    }

    await saveToIndexedDB('checklists', checklist);

    if (justResolved) {
        showToast('Item marcado como resolvido!');
    } else {
        showToast('Status atualizado!');
    }

    viewChecklist(checklistId);
}

async function setStatusChecklistDetalhe(checklistId, newStatus, btn) {
    let checklist = await getFromIndexedDB('checklists', checklistId);
    if (!checklist) {
        const numId = Number(checklistId);
        if (!isNaN(numId)) checklist = await getFromIndexedDB('checklists', numId);
    }
    if (!checklist) return;

    if (newStatus !== 'interditado') {
        const hasHighRiskNC = Object.entries(checklist.items).some(([k, v]) => {
            if (k === '_form' || !v || v.status !== 'NC') return false;
            const eqItem = checklist.equipment?.items?.find(i => i.id === k);
            return eqItem?.section === 'INTERDIÇÃO' || eqItem?.risk === 'high';
        });
        if (hasHighRiskNC) {
            const statusLabel = newStatus === 'liberado_restricao' ? 'Liberado com Restrição' : 'Liberado';
            const confirmarMesmoAssim = confirm(
                '⚠️ Atenção: pelo menos um item marcado como Não Conforme pertence à seção INTERDIÇÃO (item crítico de segurança).\n\n' +
                `Você selecionou o status "${statusLabel}".\n\n` +
                'Confirma que deseja manter esse status mesmo assim?'
            );
            if (!confirmarMesmoAssim) return;
        }
    }

    checklist.statusChecklist = newStatus;
    checklist.synced = false;
    await saveToIndexedDB('checklists', checklist);

    if (navigator.onLine && isSupabaseConfigured()) {
        sincronizarItemIndividualSupabase('checklists', checklist);
    }

    showToast('✅ Status do equipamento atualizado!');
    viewChecklist(checklistId);
}

async function updateChecklistPrazo(checklistId, newPrazo) {
    let checklist = await getFromIndexedDB('checklists', checklistId);
    if (!checklist) {
        const numId = Number(checklistId);
        if (!isNaN(numId)) {
            checklist = await getFromIndexedDB('checklists', numId);
        }
    }
    if (!checklist) return;

    checklist.prazoAdequacao = newPrazo || null;
    checklist.synced = false;

    await saveToIndexedDB('checklists', checklist);
    showToast('Prazo de adequação atualizado!');
    viewChecklist(checklistId);
}

async function deleteChecklist(id) {
    if (!confirm('Tem certeza que deseja excluir este checklist?')) return;

    const checklistParaLog = await getFromIndexedDB('checklists', id);
    const labelChecklist = checklistParaLog ? `${checklistParaLog.patrimonio || ''} - ${formatSimpleDate(checklistParaLog.date)}` : id;

    // Deletar no Supabase se estiver configurado
    if (isSupabaseConfigured()) {
        if (!navigator.onLine) {
            showToast('⚠️ Você está offline. Conecte-se à internet para excluir definitivamente (evita que o item volte na próxima sincronização).');
            return;
        }
        const delRes = await supabaseFetch('checklists', {
            method: 'DELETE',
            query: '?id=eq.' + encodeURIComponent(id)
        });
        if (!delRes.success) {
            console.error('Erro ao deletar checklist no Supabase:', delRes.error);
            showToast('❌ Não foi possível excluir no servidor (' + (delRes.error || 'erro desconhecido') + '). O item não foi removido para evitar que volte sozinho.');
            return;
        }
        await supabaseFetch('nao_conformidades', {
            method: 'DELETE',
            query: '?checklist_id=eq.' + encodeURIComponent(id)
        });
        await registrarExclusaoRemota('checklists', id);
        await registrarAuditoria('delete', 'checklists', id, labelChecklist);
        console.log('⚡ [Supabase] Checklist excluído definitivamente:', id);
    }


    await deleteFromIndexedDB('checklists', id);
    const numId = Number(id);
    if (!isNaN(numId)) {
        await deleteFromIndexedDB('checklists', numId);
    }
    
    // Remover do cache local para atualização imediata
    historyChecklistsCache = historyChecklistsCache.filter(c => String(c.id) !== String(id));
    
    showToast('Checklist excluído definitivamente');
    renderHistoryFiltered();
    showPage('pageHistory');
}

// ============================================
// DASHBOARD - GRÁFICOS
// ============================================

let chartInstances = {};

function destroyCharts() {
    Object.values(chartInstances).forEach(c => { if (c) c.destroy(); });
    chartInstances = {};
}

async function renderDashboardCharts() {
    destroyCharts();
    ['chartCardStatus', 'chartCardTipo', 'chartCardMeses', 'chartCardItens'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
    if (typeof Chart === 'undefined') return;

    const checklists = await getAllFromIndexedDB('checklists');
    const cadastros = await getAllFromIndexedDB('cadastros');

    const selectedCategoria = document.getElementById('reportFilterCategoria')?.value || '';
    const selectedPatrimonio = document.getElementById('reportFilterPatrimonio')?.value || '';

    // Map patrimonio -> categoria
    const cadastroByPatr = {};
    cadastros.forEach(c => {
        if (c.patrimonio) {
            cadastroByPatr[c.patrimonio.toUpperCase()] = c;
        }
    });

    // Helper function to apply filters to a list of checklists
    function filterChecklistArray(arr) {
        let result = arr;
        if (selectedCategoria) {
            result = result.filter(c => {
                const cad = c.patrimonio ? cadastroByPatr[c.patrimonio.toUpperCase()] : null;
                return cad && cad.categoria === selectedCategoria;
            });
        }
        if (selectedPatrimonio) {
            result = result.filter(c => c.patrimonio === selectedPatrimonio);
        }
        return result;
    }
    
    let checklistsMes = checklistsNoPeriodoSelecionado(checklists);
    checklistsMes = filterChecklistArray(checklistsMes);
    
    if (checklistsMes.length === 0) return;

    const colors = { success: '#27ae60', danger: '#e74c3c', gray: '#95a5a6', primary: '#1a5276', primaryLight: '#2980b9' };

    let totalC = 0, totalNC = 0, totalNA = 0;
    checklistsMes.forEach(c => { totalC += c.stats.conformes; totalNC += c.stats.naoConformes; totalNA += c.stats.na; });

    if (totalC + totalNC + totalNA > 0) {
        document.getElementById('chartCardStatus').style.display = 'block';
        chartInstances.status = new Chart(document.getElementById('chartConformidade'), {
            type: 'doughnut',
            data: { labels: ['Conformes', 'Não Conformes', 'N/A'], datasets: [{ data: [totalC, totalNC, totalNA], backgroundColor: [colors.success, colors.danger, colors.gray], borderWidth: 2, borderColor: '#fff' }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { padding: 12, font: { size: 12 } } } }, cutout: '55%' }
        });
    }

    const typeCounts = {};
    checklistsMes.forEach(c => { const t = c.equipment?.name || 'Desconhecido'; typeCounts[t] = (typeCounts[t] || 0) + 1; });
    const typeSorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
    if (typeSorted.length > 0) {
        document.getElementById('chartCardTipo').style.display = 'block';
        chartInstances.tipo = new Chart(document.getElementById('chartPorTipo'), {
            type: 'bar',
            data: { labels: typeSorted.map(t => t[0]), datasets: [{ label: 'Checklists', data: typeSorted.map(t => t[1]), backgroundColor: colors.primaryLight, borderRadius: 6, barThickness: 20 }] },
            options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } }, y: { ticks: { font: { size: 11 } } } } }
        });
    }

    const meses = [], contagens = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        meses.push(d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));
        const ini = new Date(d.getFullYear(), d.getMonth(), 1);
        const fim = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        
        let sublist = checklists.filter(c => { const dt = parseLocalDate(c.date); return dt >= ini && dt <= fim; });
        sublist = filterChecklistArray(sublist);
        contagens.push(sublist.length);
    }
    document.getElementById('chartCardMeses').style.display = 'block';
    chartInstances.meses = new Chart(document.getElementById('chartPorMes'), {
        type: 'line',
        data: { labels: meses, datasets: [{ label: 'Checklists', data: contagens, borderColor: colors.primary, backgroundColor: 'rgba(26,82,118,0.1)', fill: true, tension: 0.3, pointRadius: 5, pointBackgroundColor: colors.primary }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });

    const itemCounts = {};
    checklistsMes.forEach(c => { for (const [itemId, data] of Object.entries(c.items || {})) { if (itemId === '_form') continue; if (data.status === 'NC') { const n = ITEM_NAMES[itemId] || data.customText || itemId; itemCounts[n] = (itemCounts[n] || 0) + 1; } } });
    const itemsSorted = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (itemsSorted.length > 0) {
        document.getElementById('chartCardItens').style.display = 'block';
        chartInstances.itens = new Chart(document.getElementById('chartItensNC'), {
            type: 'bar',
            data: { labels: itemsSorted.map(i => i[0]), datasets: [{ label: 'Ocorrências', data: itemsSorted.map(i => i[1]), backgroundColor: itemsSorted.map((_, idx) => `rgba(231, 76, 60, ${1 - idx * 0.07})`), borderRadius: 6, barThickness: 18 }] },
            options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } }, y: { ticks: { font: { size: 10 } } } } }
        });
    }
}

let reportFilter = 'mes';
let reportFilterCustomFrom = null;
let reportFilterCustomTo = null;
let reportMesReferencia = null;

// Hoje no calendário de Brasília. Não usa toISOString(): depois das 21h o UTC já é o dia seguinte.
function dataHojeChecklist(instante) {
    if (typeof hojeIsoBrasilia === 'function') return hojeIsoBrasilia(instante || new Date());
    const n = instante || new Date();
    const p = (v) => String(v).padStart(2, '0');
    return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
}

function sincronizarSeletorMesPendencia() {
    if (typeof preencherSeletorMesPendencia !== 'function') return;
    preencherSeletorMesPendencia(document.getElementById('filtroMesPendencia'), {
        filtro: reportFilter,
        mesReferencia: reportMesReferencia
    });
}

function setReportMesReferencia(chave) {
    const hoje = (typeof mesCivilAmericaSaoPaulo === 'function')
        ? mesCivilAmericaSaoPaulo(new Date()).chave
        : null;
    if (!chave || (hoje && chave === hoje)) {
        reportMesReferencia = null;
        setReportFilter('mes');
        return;
    }
    reportMesReferencia = chave;
    setReportFilter('mes-ref');
}

function checklistsNoPeriodoSelecionado(checklists) {
    const chave = (typeof chaveMesDoFiltro === 'function')
        ? chaveMesDoFiltro(reportFilter, reportMesReferencia, new Date())
        : null;
    if (chave && typeof checklistContaNoMes === 'function') {
        return (checklists || []).filter(c => checklistContaNoMes(c && c.date, chave));
    }
    const { inicio, fim } = getDateRange();
    return (checklists || []).filter(c => {
        const d = parseLocalDate(c && c.date);
        return d >= inicio && d <= fim;
    });
}

function setReportFilter(filter) {
    reportFilter = filter;
    if (filter !== 'mes-ref') reportMesReferencia = null;
    ['filterMes', 'filterSemana', 'filterTodos', 'filterCustom'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.className = 'status-btn na';
    });
    const activeMap = { mes: 'filterMes', semana: 'filterSemana', todos: 'filterTodos', custom: 'filterCustom' };
    const activeEl = document.getElementById(activeMap[filter]);
    if (activeEl) activeEl.className = 'status-btn c selected';

    const customDiv = document.getElementById('customDateFilter');
    if (customDiv) customDiv.style.display = filter === 'custom' ? 'block' : 'none';

    sincronizarSeletorMesPendencia();

    if (filter !== 'custom') {
        loadReports();
    }
}

function applyCustomDateFilter() {
    const from = document.getElementById('filterDateFrom').value;
    const to = document.getElementById('filterDateTo').value;
    if (from && to) {
        reportFilterCustomFrom = from;
        reportFilterCustomTo = to;
        loadReports();
    }
}

function applyReportPatrimonioFilter() {
    loadReports();
}

function clearReportFilters() {
    const selectCategoria = document.getElementById('reportFilterCategoria');
    const selectPatrimonio = document.getElementById('reportFilterPatrimonio');

    if (selectCategoria) selectCategoria.value = "";
    if (selectPatrimonio) selectPatrimonio.value = "";
    
    setReportFilter('mes');
}

function getDateRange() {
    const now = new Date();
    const fimAjustado = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 23, 59, 59, 999);
    if (reportFilter === 'semana') {
        const inicio = new Date(now);
        inicio.setDate(now.getDate() - 7);
        inicio.setHours(0, 0, 0, 0);
        return { inicio, fim: fimAjustado };
    }
    if (reportFilter === 'custom' && reportFilterCustomFrom && reportFilterCustomTo) {
        const inicio = new Date(reportFilterCustomFrom + 'T00:00:00');
        const fim = new Date(reportFilterCustomTo + 'T23:59:59');
        return { inicio, fim };
    }
    if (reportFilter === 'todos') {
        return { inicio: new Date(2000, 0, 1), fim: fimAjustado };
    }
    if (reportFilter === 'mes-ref' && reportMesReferencia) {
        const partes = String(reportMesReferencia).split('-');
        const ano = parseInt(partes[0], 10);
        const mes = parseInt(partes[1], 10);
        if (ano && mes >= 1 && mes <= 12) {
            return {
                inicio: new Date(ano, mes - 1, 1, 0, 0, 0, 0),
                fim: new Date(ano, mes, 0, 23, 59, 59, 999)
            };
        }
    }
    const civil = (typeof mesCivilAmericaSaoPaulo === 'function') ? mesCivilAmericaSaoPaulo(now) : null;
    if (civil) {
        return {
            inicio: new Date(civil.ano, civil.mes - 1, 1, 0, 0, 0, 0),
            fim: new Date(civil.ano, civil.mes, 0, 23, 59, 59, 999)
        };
    }
    return { inicio: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0), fim: fimAjustado };
}

// ============================================
// RELATÓRIOS
// ============================================

// ============================================
// DETALHES DO STATUS
// ============================================

async function showStatusDetails(status) {
    const checklists = await getAllFromIndexedDB('checklists');
    const targetStatus = normalizarStatusChecklist(status);
    
    let checklistsMes = checklistsNoPeriodoSelecionado(checklists).filter(c => {
        return normalizarStatusChecklist(c.statusChecklist, c) === targetStatus;
    });

    // Se o filtro de data retornou 0 mas existem registros no banco, buscar TODOS do status
    if (checklistsMes.length === 0) {
        checklistsMes = checklists.filter(c => normalizarStatusChecklist(c.statusChecklist, c) === targetStatus);
    }
    
    const statusLabels = {
        interditado: { title: '🚫 Interditados', color: 'var(--danger)', bg: '#fadbd8' },
        liberado_restricao: { title: '⚠️ Liberados com Restrição', color: 'var(--warning)', bg: '#fdebd0' },
        liberado: { title: '✅ Liberados', color: 'var(--success)', bg: '#d5f5e3' }
    };
    
    const info = statusLabels[targetStatus] || statusLabels.interditado;
    
    let html = `
        <div style="background: ${info.bg}; padding: 16px; border-radius: 12px; margin-bottom: 16px;">
            <h3 style="color: ${info.color}; margin: 0;">${info.title}</h3>
            <p style="color: var(--text-light); margin: 4px 0 0;">${checklistsMes.length} checklist(s) encontrado(s)</p>
        </div>
    `;
    
    if (checklistsMes.length === 0) {
        html += `<div class="empty-state"><div class="icon">✅</div><div class="text">Nenhum checklist com este status</div></div>`;
    } else {
        checklistsMes.forEach(c => {
            const data = formatSimpleDate(c.date);
            
            // Itens não conformes
            let itensNC = [];
            for (const [itemId, itemData] of Object.entries(c.items || {})) {
                if (itemId === '_form') continue;
                if (itemData.status === 'NC') {
                    const itemNome = ITEM_NAMES[itemId] || itemData.customText || itemId;
                    itensNC.push({ nome: getNCDescription(itemNome, itemId), obs: itemData.observation || '' });
                }
            }
            
            html += `
                <div style="background: white; border: 1px solid var(--border); border-radius: 10px; padding: 14px; margin-bottom: 10px;">
                    <div style="display: flex; justify-content: space-between; align-items: start;">
                        <div>
                            <div style="font-weight: 600; font-size: 14px;">${c.equipment?.icon || '📦'} ${c.patrimonio}</div>
                            <div style="font-size: 12px; color: var(--text-light);">${c.nome} • ${data}</div>
                            <div style="font-size: 11px; color: var(--text-light);">${c.empresa || ''}</div>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 11px;">
                                <span style="color: var(--success);">✓ ${c.stats.conformes}</span>
                                <span style="color: var(--danger); margin-left: 4px;">✗ ${c.stats.naoConformes}</span>
                            </div>
                        </div>
                    </div>
            `;
            
            if (itensNC.length > 0 && status !== 'liberado') {
                html += `<div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border);">`;
                html += `<div style="font-size: 11px; font-weight: 600; color: var(--danger); margin-bottom: 6px;">Itens Não Conformes:</div>`;
                itensNC.forEach(item => {
                    html += `<div style="font-size: 12px; margin-bottom: 4px;">
                        <span style="color: var(--danger);">✗</span> ${item.nome}
                        ${item.obs ? `<div style="font-size: 10px; color: var(--text-light); margin-left: 16px;">Obs: ${item.obs}</div>` : ''}
                    </div>`;
                });
                html += `</div>`;
            }
            
            if (c.observacoes) {
                html += `<div style="margin-top: 8px; font-size: 11px; color: var(--text-light);">
                    <strong>Obs:</strong> ${c.observacoes}
                </div>`;
            }
            
            html += `</div>`;
        });
    }
    
    html += `<button class="save-btn" style="background: var(--primary); margin-top: 16px;" onclick="closeModal()">Fechar</button>`;
    
    showModal(html);
}

// ============================================
// SISTEMÁTICA DE IDENTIFICAÇÃO CHECK LIST - COR DO MÊS
// Consórcio Operador do PISF Ramal do Agreste - Obra: Ramal do Agreste
// Ciclo de 4 cores trimestral: VERDE, BRANCO, AZUL, AMARELO
// ============================================

const TABELA_CORES_MES = [
    { mes: 1, nome: 'Janeiro', cor: 'VERDE', bg: '#10b981', fg: '#ffffff', border: '#059669' },
    { mes: 2, nome: 'Fevereiro', cor: 'BRANCO', bg: '#ffffff', fg: '#1e293b', border: '#94a3b8' },
    { mes: 3, nome: 'Março', cor: 'AZUL', bg: '#0284c7', fg: '#ffffff', border: '#0369a1' },
    { mes: 4, nome: 'Abril', cor: 'AMARELO', bg: '#facc15', fg: '#713f12', border: '#ca8a04' },
    { mes: 5, nome: 'Maio', cor: 'VERDE', bg: '#10b981', fg: '#ffffff', border: '#059669' },
    { mes: 6, nome: 'Junho', cor: 'BRANCO', bg: '#ffffff', fg: '#1e293b', border: '#94a3b8' },
    { mes: 7, nome: 'Julho', cor: 'AZUL', bg: '#0284c7', fg: '#ffffff', border: '#0369a1' },
    { mes: 8, nome: 'Agosto', cor: 'AMARELO', bg: '#facc15', fg: '#713f12', border: '#ca8a04' },
    { mes: 9, nome: 'Setembro', cor: 'VERDE', bg: '#10b981', fg: '#ffffff', border: '#059669' },
    { mes: 10, nome: 'Outubro', cor: 'BRANCO', bg: '#ffffff', fg: '#1e293b', border: '#94a3b8' },
    { mes: 11, nome: 'Novembro', cor: 'AZUL', bg: '#0284c7', fg: '#ffffff', border: '#0369a1' },
    { mes: 12, nome: 'Dezembro', cor: 'AMARELO', bg: '#facc15', fg: '#713f12', border: '#ca8a04' }
];

function getCorDoMes(dataOuMes) {
    let mesNum = null;
    if (dataOuMes instanceof Date && !isNaN(dataOuMes.getTime())) {
        mesNum = dataOuMes.getMonth() + 1;
    } else if (typeof dataOuMes === 'number') {
        mesNum = dataOuMes;
    } else if (typeof dataOuMes === 'string' && dataOuMes.trim()) {
        const str = dataOuMes.trim();
        const partes = str.split('T')[0].split('-');
        if (partes.length >= 2 && !isNaN(parseInt(partes[1], 10))) {
            mesNum = parseInt(partes[1], 10);
        } else {
            const d = new Date(str);
            if (!isNaN(d.getTime())) mesNum = d.getMonth() + 1;
        }
    }
    if (!mesNum || mesNum < 1 || mesNum > 12) {
        mesNum = (new Date()).getMonth() + 1;
    }
    return TABELA_CORES_MES[mesNum - 1] || TABELA_CORES_MES[0];
}

function atualizarCoresDoMesApp(dataReferencia) {
    const info = getCorDoMes(dataReferencia || new Date());

    // 1. Home
    const homeNome = document.getElementById('homeCorMesNome');
    const homeBadge = document.getElementById('homeCorBadge');
    const homeIcone = document.getElementById('homeCorIcone');
    const homeBanner = document.getElementById('homeCorDoMesBanner');
    if (homeNome) homeNome.textContent = info.nome.toUpperCase();
    if (homeBadge) {
        homeBadge.textContent = info.cor;
        homeBadge.style.background = info.bg;
        homeBadge.style.color = info.fg;
        homeBadge.style.borderColor = info.border;
    }
    if (homeIcone) {
        homeIcone.style.background = info.bg;
        homeIcone.style.color = info.fg;
        homeIcone.style.border = '2px solid ' + info.border;
    }
    if (homeBanner) {
        homeBanner.style.borderLeft = '5px solid ' + (info.bg === '#ffffff' ? '#94a3b8' : info.bg);
    }

    // 2. Novo Checklist
    const newNome = document.getElementById('newChecklistMesNome');
    const newBadge = document.getElementById('newChecklistCorBadge');
    const newIcone = document.getElementById('newChecklistCorIcone');
    const newBanner = document.getElementById('newChecklistCorDoMesBanner');
    if (newNome) newNome.textContent = info.nome.toUpperCase();
    if (newBadge) {
        newBadge.textContent = info.cor;
        newBadge.style.background = info.bg;
        newBadge.style.color = info.fg;
        newBadge.style.borderColor = info.border;
    }
    if (newIcone) {
        newIcone.style.background = info.bg;
        newIcone.style.color = info.fg;
        newIcone.style.border = '2px solid ' + info.border;
    }
    if (newBanner) {
        newBanner.style.borderLeft = '5px solid ' + (info.bg === '#ffffff' ? '#94a3b8' : info.bg);
    }

    // 3. Formulário de Checklist
    const formNome = document.getElementById('formCorDoMesNomeMes');
    const formBadge = document.getElementById('formCorDoMesBadge');
    const formBanner = document.getElementById('formCorDoMesBanner');
    if (formNome) formNome.textContent = info.nome.toUpperCase();
    if (formBadge) {
        formBadge.textContent = info.cor;
        formBadge.style.background = info.bg;
        formBadge.style.color = info.fg;
        formBadge.style.borderColor = info.border;
    }
    if (formBanner) {
        formBanner.style.borderLeft = '5px solid ' + (info.bg === '#ffffff' ? '#94a3b8' : info.bg);
    }
}

function abrirModalCalendarioCores() {
    const mesAtual = (new Date()).getMonth() + 1;
    const cardsHtml = TABELA_CORES_MES.map(function(m) {
        const isAtual = m.mes === mesAtual;
        return '<div style="display:flex; align-items:center; justify-content:space-between; padding:9px 12px; border-radius:8px; border:' + (isAtual ? '2px solid var(--primary, #1e3c72)' : '1px solid var(--border)') + '; background:' + (isAtual ? 'rgba(30,60,114,0.06)' : '#ffffff') + '; margin-bottom:6px;">' +
            '<div style="display:flex; align-items:center; gap:8px;">' +
                '<span style="font-weight:700; font-size:12.5px; color:var(--text);">' + m.nome.toUpperCase() + '</span>' +
                (isAtual ? '<span style="font-size:9.5px; font-weight:800; background:var(--primary, #1e3c72); color:white; padding:2px 6px; border-radius:8px;">MÊS ATUAL</span>' : '') +
            '</div>' +
            '<div style="display:flex; align-items:center; gap:6px;">' +
                '<span style="font-size:11px; color:var(--text-light);">•</span>' +
                '<span style="display:inline-flex; align-items:center; justify-content:center; min-width:80px; padding:3px 10px; border-radius:12px; font-size:11.5px; font-weight:800; background:' + m.bg + '; color:' + m.fg + '; border:1px solid ' + m.border + '; box-shadow:0 1px 2px rgba(0,0,0,0.06);">' +
                    m.cor +
                '</span>' +
            '</div>' +
        '</div>';
    }).join('');

    const html = '<div style="padding: 16px;">' +
        '<div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 10px; margin-bottom: 12px;">' +
            '<div>' +
                '<div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-light); font-weight: 700;">Consórcio Operador do PISF • Ramal do Agreste</div>' +
                '<div style="font-size: 15px; font-weight: 800; color: var(--text); margin-top: 2px;">Sistemática de Identificação Check List</div>' +
                '<div style="font-size: 11px; color: var(--text-light);">Cor do Mês — Obra: Ramal do Agreste</div>' +
            '</div>' +
            '<button type="button" onclick="closeModal()" style="background: none; border: none; font-size: 20px; cursor: pointer; color: var(--text-light); line-height: 1;">✕</button>' +
        '</div>' +
        '<div style="font-size: 11.5px; color: var(--text-light); background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; margin-bottom: 12px; line-height: 1.45;">' +
            '🏷️ <strong>Regra de Identificação:</strong> Todo equipamento, veículo ou ferramenta liberado em checklist deve receber a fita plástica/lacre correspondente à cor vigente no mês da inspeção.' +
        '</div>' +
        '<div style="max-height: 52vh; overflow-y: auto; padding-right: 2px;">' +
            cardsHtml +
        '</div>' +
        '<div style="margin-top: 14px; text-align: center;">' +
            '<button type="button" class="save-btn" onclick="closeModal()" style="margin: 0; padding: 10px 24px; font-size: 13px;">Entendido</button>' +
        '</div>' +
    '</div>';
    showModal(html);
}

function showModal(html) {
    const overlay = document.getElementById('modalOverlay');
    const content = document.getElementById('modalContent');
    content.innerHTML = html;
    overlay.classList.add('show');
}

function closeModal() {
    document.getElementById('modalOverlay').classList.remove('show');
}

// Fechar modal ao clicar fora
document.addEventListener('click', (e) => {
    if (e.target.id === 'modalOverlay') {
        closeModal();
    }
});

async function loadReports() {
    // Atualizar título com mês/ano atual
    const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
                   'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const agora = new Date();
    const tituloEl = document.getElementById('reportTitle');
    if (tituloEl) {
        if (reportFilter === 'semana') {
            tituloEl.textContent = `📊 Painel - Última Semana`;
        } else if (reportFilter === 'todos') {
            tituloEl.textContent = `📊 Painel - Todos os Dados`;
        } else if (reportFilter === 'custom') {
            tituloEl.textContent = `📊 Painel - Período Personalizado`;
        } else if (reportFilter === 'mes-ref' && reportMesReferencia) {
            const partes = String(reportMesReferencia).split('-');
            const ano = parseInt(partes[0], 10);
            const mes = parseInt(partes[1], 10);
            tituloEl.textContent = `📊 Painel do Mês - ${meses[mes - 1] || ''} ${ano}`;
        } else {
            const civil = (typeof mesCivilAmericaSaoPaulo === 'function') ? mesCivilAmericaSaoPaulo(agora) : null;
            if (civil) tituloEl.textContent = `📊 Painel do Mês - ${meses[civil.mes - 1]} ${civil.ano}`;
            else tituloEl.textContent = `📊 Painel do Mês - ${meses[agora.getMonth()]} ${agora.getFullYear()}`;
        }
    }
    sincronizarSeletorMesPendencia();
    const checklists = await getAllFromIndexedDB('checklists');
    const issues = await getAllFromIndexedDB('issues');
    const cadastros = await getAllFromIndexedDB('cadastros');
    
    const equipamentosAtivos = cadastros.filter(c => c.ativo !== false && c.tipo !== 'colaborador');
    
    const selectCategoria = document.getElementById('reportFilterCategoria');
    const selectPatrimonio = document.getElementById('reportFilterPatrimonio');

    // Popular Categoria Select
    if (selectCategoria) {
        const valAnterior = selectCategoria.value;
        selectCategoria.innerHTML = '<option value="">Todas as Categorias...</option>';
        
        const categorias = new Set();
        equipamentosAtivos.forEach(c => {
            if (c.categoria) categorias.add(c.categoria.trim());
        });
        const sortedCategorias = Array.from(categorias).sort();
        sortedCategorias.forEach(catId => {
            const opt = document.createElement('option');
            opt.value = catId;
            
            let catName = catId;
            for (const [tipo, list] of Object.entries(EQUIPMENT_TYPES)) {
                const found = list.find(e => e.id === catId);
                if (found) {
                    catName = found.name;
                    break;
                }
            }
            opt.textContent = catName;
            selectCategoria.appendChild(opt);
        });
        selectCategoria.value = valAnterior;
        if (selectCategoria.value !== valAnterior) selectCategoria.value = "";
    }
    
    const selectedCategoria = selectCategoria ? selectCategoria.value : '';

    // Popular Patrimonio Select (filtrado por Categoria se selecionada)
    let filteredEquipsForSelect = [...equipamentosAtivos];
    if (selectedCategoria) {
        filteredEquipsForSelect = filteredEquipsForSelect.filter(c => c.categoria === selectedCategoria);
    }
    
    if (selectPatrimonio) {
        const valAnterior = selectPatrimonio.value;
        selectPatrimonio.innerHTML = '<option value="">Todos os Equipamentos...</option>';
        const sortedEquips = [...filteredEquipsForSelect].sort((a, b) => (a.patrimonio || '').localeCompare(b.patrimonio || ''));
        sortedEquips.forEach(eq => {
            const opt = document.createElement('option');
            opt.value = eq.patrimonio;
            opt.textContent = `${eq.patrimonio}${eq.placa ? ' [' + eq.placa + ']' : ''} - ${eq.nome}`;
            selectPatrimonio.appendChild(opt);
        });
        selectPatrimonio.value = valAnterior;
        if (selectPatrimonio.value !== valAnterior) selectPatrimonio.value = "";
    }
    
    const selectedPatrimonio = selectPatrimonio ? selectPatrimonio.value : '';
    
    const checklistsMes = checklistsNoPeriodoSelecionado(checklists);
    
    // Filtrar equipamentos ativos para cálculos de pendentes/realizados
    let filteredEquips = [...equipamentosAtivos];
    if (selectedCategoria) {
        filteredEquips = filteredEquips.filter(e => e.categoria === selectedCategoria);
    }
    if (selectedPatrimonio) {
        filteredEquips = filteredEquips.filter(e => e.patrimonio === selectedPatrimonio);
    }
    
    // Equipamentos verificados
    const patrimoniosVerificados = new Set(checklistsMes.map(c => c.patrimonio));
    
    let pendentes = filteredEquips.filter(e => !patrimoniosVerificados.has(e.patrimonio));
    let realizados = filteredEquips.filter(e => patrimoniosVerificados.has(e.patrimonio));
    
    // Map patrimonio -> setor e categoria
    const cadastroByPatr = {};
    cadastros.forEach(c => {
        if (c.patrimonio) {
            cadastroByPatr[c.patrimonio.toUpperCase()] = c;
        }
    });
    
    // Filtrar checklists do período
    let checklistsFiltrados = checklistsMes;
    if (selectedCategoria) {
        checklistsFiltrados = checklistsFiltrados.filter(c => {
            const cad = c.patrimonio ? cadastroByPatr[c.patrimonio.toUpperCase()] : null;
            return cad && cad.categoria === selectedCategoria;
        });
    }
    if (selectedPatrimonio) {
        checklistsFiltrados = checklistsFiltrados.filter(c => c.patrimonio === selectedPatrimonio);
    }
    
    // Totais
    let totalC = 0, totalNC = 0;
    const itemCounts = {};
    const typeCounts = {};
    const statusCounts = { interditado: 0, liberado_restricao: 0, liberado: 0 };
    const equipCounts = {}; // NC por patrimônio (equipamento específico)
    const empresaCounts = {}; // NC por empresa/subcontratada

    checklistsFiltrados.forEach(c => {
        const stats = recalcularStatsChecklist(c);
        c.stats = stats;

        totalC += stats.conformes;
        totalNC += stats.naoConformes;

        // Contar por tipo
        const type = c.equipment?.name || c.nome || 'Desconhecido';
        typeCounts[type] = (typeCounts[type] || 0) + 1;

        // Contar status de interdição
        const stNorm = normalizarStatusChecklist(c.statusChecklist, c);
        statusCounts[stNorm] = (statusCounts[stNorm] || 0) + 1;

        // Contar não conformidades por item
        for (const [itemId, data] of Object.entries(c.items || {})) {
            if (itemId === '_form') continue;
            if (data.status === 'NC') {
                const itemNameRaw = ITEM_NAMES[itemId] || data.customText || itemId;
                const itemName = getNCDescription(itemNameRaw, itemId);
                itemCounts[itemName] = (itemCounts[itemName] || 0) + 1;
            }
        }

        // Ranking por equipamento e por empresa (para priorizar manutenção)
        if (stats.naoConformes > 0) {
            const patrKey = (c.patrimonio || 'Sem patrimônio').toUpperCase();
            if (!equipCounts[patrKey]) {
                equipCounts[patrKey] = { count: 0, nome: c.nome || '', empresa: c.empresa || '' };
            }
            equipCounts[patrKey].count += stats.naoConformes;

            const empresaKey = (c.empresa || 'Sem empresa').trim() || 'Sem empresa';
            empresaCounts[empresaKey] = (empresaCounts[empresaKey] || 0) + stats.naoConformes;
        }
    });
    
    // Atualizar resumo
    document.getElementById('totalEquipamentos').textContent = filteredEquips.length;
    document.getElementById('totalRealizados').textContent = realizados.length;
    document.getElementById('totalPendentes').textContent = pendentes.length;
    
    // Status do mês
    document.getElementById('statusInterditados').textContent = statusCounts.interditado || 0;
    document.getElementById('statusRestricao').textContent = statusCounts.liberado_restricao || 0;
    document.getElementById('statusLiberados').textContent = statusCounts.liberado || 0;
    
    // Pendentes - lista
    const pendentesContainer = document.getElementById('pendentesList');
    if (pendentes.length === 0 && filteredEquips.length > 0) {
        const rotuloPeriodo = (reportFilter === 'mes-ref' && reportMesReferencia && typeof rotuloMesChave === 'function')
            ? ('em ' + rotuloMesChave(reportMesReferencia))
            : (reportFilter === 'semana' ? 'na última semana'
                : (reportFilter === 'todos' ? 'em todo o período'
                    : (reportFilter === 'custom' ? 'no período personalizado' : 'neste mês')));
        pendentesContainer.innerHTML = `<div style="padding: 12px; background: #d5f5e3; border-radius: 8px; text-align: center; color: #1e8449; font-weight: 600;">✓ Todos os equipamentos filtrados foram verificados ${rotuloPeriodo}!</div>`;
    } else if (pendentes.length === 0) {
        pendentesContainer.innerHTML = `<div class="empty-state"><div class="text">Nenhum equipamento cadastrado corresponde ao filtro</div></div>`;
    } else {
        pendentesContainer.innerHTML = pendentes.map(p => `
            <div class="risk-list-item" style="border-left-color: var(--warning); cursor: pointer; transition: transform 0.2s;" 
                 data-patrimonio="${p.patrimonio}"
                 onclick="startChecklistFromPending(this.dataset.patrimonio)"
                 onmousedown="this.style.transform='scale(0.97)'" onmouseup="this.style.transform='scale(1)'">
                <div class="risk-info">
                    <div class="risk-item-name" style="font-size: 13px;">${p.patrimonio}</div>
                    <div class="risk-count" style="font-size: 12px;">${p.nome || ''}</div>
                    <div class="risk-count">${p.empresa || ''}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="background: var(--warning); color: white; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700;">PENDENTE</span>
                    <span style="color: var(--text-light); font-size: 18px;">›</span>
                </div>
            </div>
        `).join('');
    }
    
    // Itens com mais NC
    const sorted = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const riskContainer = document.getElementById('riskReportList');
    
    if (sorted.length === 0) {
        riskContainer.innerHTML = `
            <div class="empty-state">
                <div class="icon">✅</div>
                <div class="text">Nenhuma não conformidade registrada</div>
            </div>`;
    } else {
        riskContainer.innerHTML = sorted.map(([name, count]) => `
            <div class="risk-list-item">
                <div class="risk-info">
                    <div class="risk-item-name">${name}</div>
                    <div class="risk-count">${count} ocorrência${count > 1 ? 's' : ''}</div>
                </div>
                <span class="risk-badge">${count}</span>
            </div>
        `).join('');
    }

    // Ranking de equipamentos com mais NC (priorizar manutenção)
    const equipContainer = document.getElementById('equipRankingList');
    const equipSorted = Object.entries(equipCounts).sort((a, b) => b[1].count - a[1].count).slice(0, 10);
    if (equipSorted.length === 0) {
        equipContainer.innerHTML = `
            <div class="empty-state">
                <div class="icon">✅</div>
                <div class="text">Nenhuma não conformidade registrada</div>
            </div>`;
    } else {
        equipContainer.innerHTML = equipSorted.map(([patrimonio, info]) => `
            <div class="risk-list-item" style="cursor: pointer;" onclick="filterHistoryByPatrimonio('${escapeHTML(patrimonio)}')">
                <div class="risk-info">
                    <div class="risk-item-name">${escapeHTML(patrimonio)} ${info.nome ? '- ' + escapeHTML(info.nome) : ''}</div>
                    <div class="risk-count">${escapeHTML(info.empresa || 'Sem empresa')} • ${info.count} não conformidade${info.count > 1 ? 's' : ''}</div>
                </div>
                <span class="risk-badge">${info.count}</span>
            </div>
        `).join('');
    }

    // Ranking de empresas/subcontratadas com mais NC
    const empresaContainer = document.getElementById('empresaRankingList');
    const empresaSorted = Object.entries(empresaCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (empresaSorted.length === 0) {
        empresaContainer.innerHTML = `
            <div class="empty-state">
                <div class="icon">✅</div>
                <div class="text">Nenhuma não conformidade registrada</div>
            </div>`;
    } else {
        empresaContainer.innerHTML = empresaSorted.map(([empresa, count]) => `
            <div class="risk-list-item">
                <div class="risk-info">
                    <div class="risk-item-name">${escapeHTML(empresa)}</div>
                    <div class="risk-count">${count} não conformidade${count > 1 ? 's' : ''}</div>
                </div>
                <span class="risk-badge">${count}</span>
            </div>
        `).join('');
    }

    // Checklists por tipo
    const typeContainer = document.getElementById('typeReportList');
    const typeSorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
    typeContainer.innerHTML = typeSorted.map(([type, count]) => `
        <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--border);">
            <span style="font-size: 13px;">${type}</span>
            <span style="font-size: 13px; font-weight: 600;">${count}</span>
        </div>
    `).join('') || '<div class="empty-state"><div class="text">Nenhum registro</div></div>';
    
    // Relatos de problemas
    const issuesContainer = document.getElementById('issuesReportList');
    if (issues.length === 0) {
        issuesContainer.innerHTML = `
            <div class="empty-state">
                <div class="icon">✅</div>
                <div class="text">Nenhum relato de problema</div>
            </div>`;
    } else {
        issuesContainer.innerHTML = issues.slice(0, 50).map(i => {
            const statusVal = String(i.status || 'aberto').toLowerCase().trim();
            const isResolvido = statusVal === 'resolvido' || statusVal === 'encerrado';
            const isEmAndamento = statusVal === 'em_andamento' || statusVal === 'em andamento';
            
            const borderColor = isResolvido ? 'var(--success)' : isEmAndamento ? '#f39c12' : 'var(--danger)';
            const statusBadgeHtml = isResolvido ?
                `<span style="font-size: 10px; padding: 2px 8px; border-radius: 8px; background: #d5f5e3; color: #1e8449; font-weight: 700;">🟢 Encerrado</span>` :
                isEmAndamento ?
                `<span style="font-size: 10px; padding: 2px 8px; border-radius: 8px; background: #fef9e7; color: #d4ac0d; font-weight: 700;">🟡 Em Andamento</span>` :
                `<span style="font-size: 10px; padding: 2px 8px; border-radius: 8px; background: #fadbd8; color: #c0392b; font-weight: 700;">🔴 Aberto</span>`;

            return `
            <div class="risk-list-item" onclick="toggleIssueDetails(this)" style="cursor: pointer; display: block; border-left-color: ${borderColor}; margin-bottom: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: start; width: 100%;">
                    <div class="risk-info" style="overflow: hidden; flex: 1;">
                        <div class="risk-item-name" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: calc(100vw - 120px); font-weight: 600;">${CATEGORY_ICONS[i.type] || '📦'} ${escapeHTML(i.description)}</div>
                        <div class="risk-count" style="margin-top: 2px;">${escapeHTML(i.reporter || 'Anônimo')} • ${formatSimpleDate(i.date)}</div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px; margin-left: 8px;">
                        ${statusBadgeHtml}
                        <div class="chevron-icon" style="font-size: 11px; color: var(--text-light); transition: transform 0.2s;">▼</div>
                    </div>
                </div>
                
                <!-- Detalhes expandidos -->
                <div class="issue-details" style="display: none; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 13px;">
                    <p style="margin: 0 0 6px; font-weight: 600; color: var(--text);">Descrição Completa:</p>
                    <p style="margin: 0 0 12px; color: var(--text-light); line-height: 1.45; white-space: pre-wrap; font-size: 12.5px; background: #fdfdfd; padding: 8px; border-radius: 6px; border: 1px solid #eee;">${escapeHTML(i.description)}</p>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 11.5px; background: var(--bg); padding: 10px; border-radius: 8px; border: 1px solid var(--border); margin-bottom: 12px;">
                        <div><strong>Tipo:</strong> ${escapeHTML(i.type || 'N/A')}</div>
                        <div><strong>Identificação:</strong> ${escapeHTML(i.identificacao || 'N/A')}</div>
                        <div><strong>Relatado por:</strong> ${escapeHTML(i.reporter || 'N/A')}</div>
                        <div><strong>Cargo/Função:</strong> ${escapeHTML(i.role || 'N/A')}</div>
                        <div><strong>Data Registro:</strong> ${formatSimpleDate(i.date)}</div>
                        <div><strong>Status Atual:</strong> ${statusBadgeHtml}</div>
                    </div>

                    <!-- Alteração de Status em Tempo Real -->
                    <div style="background: #f8f9fa; padding: 10px; border-radius: 8px; border: 1px solid var(--border); margin-bottom: 10px;">
                        <label style="display: block; font-size: 11px; font-weight: 700; color: var(--text-light); margin-bottom: 6px;">ALTERAR STATUS DO RELATO:</label>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            <select id="select_status_${i.id}" onclick="event.stopPropagation()" style="flex: 1; padding: 8px; border-radius: 6px; border: 1px solid var(--border); font-weight: 600; font-size: 12px; background: white; cursor: pointer;">
                                <option value="aberto" ${statusVal === 'aberto' || statusVal === 'pendente' ? 'selected' : ''}>🔴 Aberto (Pendente)</option>
                                <option value="em_andamento" ${isEmAndamento ? 'selected' : ''}>🟡 Em Andamento (Em Tratamento)</option>
                                <option value="resolvido" ${isResolvido ? 'selected' : ''}>🟢 Encerrado (Resolvido)</option>
                            </select>
                            <button onclick="updateIssueStatus('${i.id}', document.getElementById('select_status_${i.id}').value, event)" style="background: #27ae60; color: white; border: none; border-radius: 6px; padding: 8px 14px; font-weight: 700; font-size: 12px; cursor: pointer; white-space: nowrap; display: flex; align-items: center; gap: 4px;">
                                💾 Salvar Status
                            </button>
                        </div>
                    </div>

                    <!-- Botões de Ação: Editar e Excluir -->
                    <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px;">
                        <button onclick="editIssueModal('${i.id}', event)" style="background: var(--primary); color: white; border: none; border-radius: 6px; padding: 8px 12px; font-size: 11.5px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                            ✏️ Editar
                        </button>
                        <button onclick="deleteIssuePermanente('${i.id}', event)" style="background: var(--danger); color: white; border: none; border-radius: 6px; padding: 8px 12px; font-size: 11.5px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                            🗑️ Excluir
                        </button>
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    renderDashboardCharts();
}

async function updateIssueStatus(id, newStatus, event) {
    if (event) event.stopPropagation();
    const issue = await getFromIndexedDB('issues', id);
    if (!issue) {
        showToast('❌ Erro: Relato não encontrado no banco local');
        return;
    }

    issue.status = newStatus;
    issue.synced = false;

    await saveToIndexedDB('issues', issue);

    if (navigator.onLine && isSupabaseConfigured()) {
        sincronizarItemIndividualSupabase('issues', issue);
    }

    const statusLabels = {
        'aberto': '🔴 Aberto (Pendente)',
        'em_andamento': '🟡 Em Andamento',
        'resolvido': '🟢 Encerrado (Resolvido)'
    };

    showToast(`✅ Status alterado para ${statusLabels[newStatus] || newStatus}`);
    loadReports();
}

async function editIssueModal(id, event) {
    if (event) event.stopPropagation();
    const issue = await getFromIndexedDB('issues', id);
    if (!issue) {
        showToast('Relato não encontrado');
        return;
    }

    const statusVal = String(issue.status || 'aberto').toLowerCase().trim();

    const html = `
        <div style="padding: 4px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                <h3 style="margin: 0; font-size: 16px; color: var(--primary);">✏️ Editar Relato de Problema</h3>
                <button onclick="closeModal()" style="background: none; border: none; font-size: 20px; cursor: pointer;">✕</button>
            </div>
            
            <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" style="font-size: 12px; font-weight: bold;">Tipo de Relato</label>
                <select id="editIssueType" class="form-select" style="width: 100%; padding: 8px; border-radius: 6px;">
                    <option value="infraestrutura" ${issue.type === 'infraestrutura' ? 'selected' : ''}>🧱 Infraestrutura / Acessos</option>
                    <option value="equipamento" ${issue.type === 'equipamento' ? 'selected' : ''}>🚜 Equipamento / Veículo</option>
                    <option value="epi" ${issue.type === 'epi' ? 'selected' : ''}>🦺 EPI / EPC</option>
                    <option value="comportamental" ${issue.type === 'comportamental' ? 'selected' : ''}>⚠️ Atóxico / Comportamental</option>
                    <option value="outro" ${issue.type === 'outro' ? 'selected' : ''}>📦 Outros</option>
                </select>
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" style="font-size: 12px; font-weight: bold;">Identificação / Local</label>
                <input type="text" id="editIssueIdentificacao" class="form-input" style="width: 100%; padding: 8px; border-radius: 6px;" value="${issue.identificacao || ''}">
            </div>

            <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" style="font-size: 12px; font-weight: bold;">Descrição do Problema *</label>
                <textarea id="editIssueDescription" class="form-textarea" style="width: 100%; padding: 8px; border-radius: 6px; min-height: 80px;">${issue.description || ''}</textarea>
            </div>

            <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label" style="font-size: 12px; font-weight: bold;">Status da Ocorrência</label>
                <select id="editIssueStatus" class="form-select" style="width: 100%; padding: 8px; border-radius: 6px; font-weight: bold;">
                    <option value="aberto" ${statusVal === 'aberto' || statusVal === 'pendente' ? 'selected' : ''}>🔴 Aberto (Pendente)</option>
                    <option value="em_andamento" ${statusVal === 'em_andamento' || statusVal === 'em andamento' ? 'selected' : ''}>🟡 Em Andamento (Em Tratamento)</option>
                    <option value="resolvido" ${statusVal === 'resolvido' || statusVal === 'encerrado' ? 'selected' : ''}>🟢 Encerrado (Resolvido)</option>
                </select>
            </div>

            <div style="display: flex; gap: 8px; margin-top: 16px;">
                <button onclick="saveIssueEdit('${id}')" class="save-btn" style="flex: 1; padding: 10px; font-weight: bold;">Salvar Alterações</button>
                <button onclick="closeModal()" class="save-btn" style="background: #95a5a6; padding: 10px;">Cancelar</button>
            </div>
        </div>
    `;

    showModal(html);
}

async function saveIssueEdit(id) {
    const issue = await getFromIndexedDB('issues', id);
    if (!issue) return;

    const newType = document.getElementById('editIssueType').value;
    const newIdentificacao = document.getElementById('editIssueIdentificacao').value.trim();
    const newDesc = document.getElementById('editIssueDescription').value.trim();
    const newStatus = document.getElementById('editIssueStatus').value;

    if (!newDesc) {
        showToast('Preencha a descrição do problema');
        return;
    }

    issue.type = newType;
    issue.identificacao = newIdentificacao;
    issue.description = newDesc;
    issue.status = newStatus;
    issue.synced = false;

    await saveToIndexedDB('issues', issue);

    if (navigator.onLine && isSupabaseConfigured()) {
        sincronizarItemIndividualSupabase('issues', issue);
    }

    closeModal();
    showToast('Relato de problema atualizado!');
    loadReports();
}

async function deleteIssuePermanente(id, event) {
    if (event) event.stopPropagation();
    const issue = await getFromIndexedDB('issues', id);
    const descText = issue ? `"${issue.description || ''}"` : id;

    if (!confirm(`Tem certeza que deseja EXCLUIR DEFINITIVAMENTE o relato ${descText} da planilha Google e do aplicativo?`)) return;



    await deleteFromIndexedDB('issues', id);
    showToast('Relato de problema excluído com sucesso');
    loadReports();
}

// ============================================
// HOME - DADOS RECENTES
// ============================================

async function loadRecentChecklists() {
    const checklists = await getAllFromIndexedDB('checklists');
    const container = document.getElementById('recentChecklists');
    
    if (checklists.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">📝</div>
                <div class="text">Nenhum checklist realizado</div>
            </div>`;
        return;
    }
    
    const recent = checklists
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 5);
    
    container.innerHTML = recent.map(c => {
        const date = formatSimpleDate(c.date);
        const statusClass = c.stats.naoConformes > 0 ? 'status-alert' : 'status-ok';
        const statusText = c.stats.naoConformes > 0 ?
            `${c.stats.naoConformes} NC` : 'OK';
        const pendingBadge = !c.supabase_synced
            ? `<span style="font-size: 10px; padding: 2px 6px; border-radius: 8px; background: #fff3cd; color: #9a7d0a; font-weight: 600; margin-left: 6px;" title="Ainda não sincronizado com o servidor">⏳ Pendente</span>`
            : '';

        return `
            <div class="history-item" onclick="viewChecklist('${c.id}')">
                <div class="history-info">
                    <div class="history-title">${escapeHTML(c.patrimonio || 'Sem patrimônio')}${pendingBadge}</div>
                    <div class="history-date">${escapeHTML(c.nome || '')}</div>
                    <div class="history-date">${date}</div>
                </div>
                <span class="history-status ${statusClass}">${statusText}</span>
            </div>`;
    }).join('');
}

// Home (alertas de prazo, checklists recentes, itens de risco, extintores vencendo) só lê
// do IndexedDB local - sem isso, uma sincronização que termina DEPOIS do primeiro render
// (o normal, já que o sync roda em paralelo/atrasado) nunca aparece na tela até a próxima
// navegação manual pra Home, e mesmo essa releitura corre contra o próximo ciclo de sync.
// Chamado depois de qualquer sincronização (inicial, periódica, ou ao entrar na página)
// sempre que Home é a página atual - sem isso o card de alertas fica preso num estado
// "às vezes 2 itens, às vezes vazio" dependendo só de timing.
function refreshHomePageContent() {
    if (currentPage !== 'pageHome') return;
    loadRecentChecklists();
    renderDeadlineAlerts();
    loadTopRisks();
    renderExtintorAlerts();
}

async function renderDeadlineAlerts() {
    const container = document.getElementById('deadlineAlertsList');
    const card = document.getElementById('deadlineAlertsCard');
    if (!container || !card) return;
    
    try {
        const checklists = await getAllFromIndexedDB('checklists');
        card.style.display = 'block'; // Always keep the card visible to prove the feature is loaded
        
        if (!checklists || checklists.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 15px 0;">
                    <div class="icon" style="font-size: 24px; margin-bottom: 5px;">✅</div>
                    <div class="text" style="font-size: 13px; color: var(--text-light);">Nenhum equipamento interditado ou com prazo pendente</div>
                </div>`;
            return;
        }
        
        // Group checklists by patrimonio and get the latest one for each
        const latestByPatrimonio = {};
        checklists.forEach(record => {
            const patr = String(record.patrimonio || '').trim().toUpperCase();
            if (!patr) return;
            
            const currentRecord = latestByPatrimonio[patr];
            const recordTime = record.timestamp ? new Date(record.timestamp).getTime() : 0;
            const currentTime = currentRecord && currentRecord.timestamp ? new Date(currentRecord.timestamp).getTime() : 0;
            
            if (!currentRecord || recordTime > currentTime) {
                latestByPatrimonio[patr] = record;
            }
        });
        
        const alerts = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        Object.values(latestByPatrimonio).forEach(record => {
            if ((record.statusChecklist === 'interditado' || record.statusChecklist === 'liberado_restricao') && record.prazoAdequacao) {
                const deadline = parseLocalDate(record.prazoAdequacao);
                deadline.setHours(0, 0, 0, 0);
                
                const diffTime = deadline.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                
                // Show alerts for expired (< 0), today (0), tomorrow (1), and next 3 days
                if (diffDays <= 3) {
                    alerts.push({
                        record,
                        diffDays
                    });
                }
            }
        });
        
        if (alerts.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 15px 0;">
                    <div class="icon" style="font-size: 24px; margin-bottom: 5px;">✅</div>
                    <div class="text" style="font-size: 13px; color: var(--text-light);">Nenhum equipamento interditado ou com prazo pendente</div>
                </div>`;
            return;
        }
        
        // Sort alerts: expired first, then today, then tomorrow, then upcoming
        alerts.sort((a, b) => a.diffDays - b.diffDays);
        
        container.innerHTML = alerts.map(({ record, diffDays }) => {
            // Find NC items
            const itemsNC = [];
            if (record.items) {
                for (const [itemId, itemData] of Object.entries(record.items)) {
                    if (itemData.status === 'NC') {
                        const desc = getNCDescription(ITEM_NAMES[itemId] || itemId, itemId);
                        itemsNC.push(desc);
                    }
                }
            }
            const itemsText = itemsNC.length > 0 ? itemsNC.join(', ') : 'itens gerais';
            
            const color = diffDays < 0 ? '#e74c3c' : (diffDays === 0 ? '#e74c3c' : (diffDays === 1 ? '#f39c12' : '#3498db'));
            const bg = diffDays < 0 ? '#fdf2f2' : (diffDays === 0 ? '#fdf2f2' : (diffDays === 1 ? '#fef9e7' : '#ebf5fb'));
            const border = diffDays < 0 ? '#f5b7b1' : (diffDays === 0 ? '#f5b7b1' : (diffDays === 1 ? '#f9e79f' : '#a9cce3'));
            const icon = diffDays < 0 ? '🚫' : (diffDays === 0 ? '🔴' : (diffDays === 1 ? '🟡' : '🔵'));
            
            let messageText = '';
            if (diffDays < 0) {
                messageText = `⚠️ <strong>Prazo Expirado!</strong> O período de correção expirou há ${Math.abs(diffDays)} dia(s).`;
            } else if (diffDays === 0) {
                messageText = `🔴 <strong>Expira Hoje!</strong> Hoje é o último dia para adequação.`;
            } else if (diffDays === 1) {
                messageText = `🟡 <strong>Expira Amanhã!</strong> Amanhã é o último dia para adequação.`;
            } else {
                messageText = `🔵 <strong>Prazo Próximo:</strong> Restam ${diffDays} dias para adequação.`;
            }
            
            return `
                <div style="padding: 14px; background: ${bg}; border-left: 5px solid ${color}; border-top: 1px solid ${border}; border-right: 1px solid ${border}; border-bottom: 1px solid ${border}; border-radius: 8px; font-size: 13px; color: #2c3e50; line-height: 1.5; display: flex; align-items: flex-start; gap: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                    <div style="font-size: 18px; line-height: 1; padding-top: 2px;">${icon}</div>
                    <div style="flex: 1;">
                        <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; margin-bottom: 4px;">
                            <span style="font-weight: 700; color: #2c3e50; font-size: 14px;">${record.nome} (${record.patrimonio})</span>
                            <span style="font-size: 11px; background: rgba(255,255,255,0.7); padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.05); font-weight: 500;">Prazo: ${formatSimpleDate(record.prazoAdequacao)}</span>
                        </div>
                        <div style="font-size: 12px; color: #34495e; margin-bottom: 4px;">${messageText}</div>
                        <div style="font-size: 11px; color: #7f8c8d; background: rgba(255,255,255,0.5); padding: 6px; border-radius: 4px; border: 1px dotted rgba(0,0,0,0.08);">
                            <strong>Itens Pendentes:</strong> ${itemsText}
                        </div>
                        <div style="font-size: 11px; color: #95a5a6; margin-top: 4px; display: flex; justify-content: space-between;">
                            <span>TST: ${record.sst || '—'}</span>
                            <span>Encarregado: ${record.responsavel || '—'}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        card.style.display = 'block';
    } catch (e) {
        console.error('Erro ao renderizar lembretes de prazos:', e);
        card.style.display = 'none';
    }
}

async function loadTopRisks() {
    const checklists = await getAllFromIndexedDB('checklists');
    const container = document.getElementById('topRisks');
    
    const itemCounts = {};
    checklists.forEach(c => {
        for (const [itemId, data] of Object.entries(c.items || {})) {
            if (itemId === '_form') continue;
            if (data.status === 'NC') {
                const itemNameRaw = ITEM_NAMES[itemId] || data.customText || itemId;
                const itemName = getNCDescription(itemNameRaw, itemId);
                itemCounts[itemName] = (itemCounts[itemName] || 0) + 1;
            }
        }
    });
    
    const sorted = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    
    if (sorted.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">✅</div>
                <div class="text">Nenhum registro de não conformidade</div>
            </div>`;
        return;
    }
    
    container.innerHTML = sorted.map(([name, count]) => `
        <div class="risk-list-item">
            <div class="risk-info">
                <div class="risk-item-name">${name}</div>
                <div class="risk-count">${count} ocorrência${count > 1 ? 's' : ''}</div>
            </div>
            <span class="risk-badge">${count}</span>
        </div>
    `).join('');
}

// ============================================
// EXPORTAÇÃO
// ============================================

async function exportToCSV() {
    const checklists = await getAllFromIndexedDB('checklists');
    const issues = await getAllFromIndexedDB('issues');
    
    if (checklists.length === 0 && issues.length === 0) {
        showToast('Nenhum dado para exportar');
        return;
    }
    
    // Exportar checklists
    if (checklists.length > 0) {
        let csv = 'Data;Patrimônio;Equipamento;Empresa;Operador;Conformes;Não Conformes;N/A\n';
        checklists.forEach(c => {
            csv += `${c.date};${c.patrimonio};${c.nome};${c.empresa};${c.operador};${c.stats.conformes};${c.stats.naoConformes};${c.stats.na}\n`;
        });
        
        // Exportar itens NC
        csv += '\n\nItens Não Conformes\n';
        csv += 'Data;Patrimônio;Item;Observação\n';
        checklists.forEach(c => {
            for (const [itemId, data] of Object.entries(c.items || {})) {
                if (itemId === '_form') continue;
                if (data.status === 'NC') {
                    const itemNameRaw = ITEM_NAMES[itemId] || data.customText || itemId;
                    const itemName = getNCDescription(itemNameRaw, itemId);
                    csv += `${c.date};${c.patrimonio};${itemName};${data.observation || ''}\n`;
                }
            }
        });
        
        downloadFile(csv, 'checklists.csv');
    }
    
    // Exportar relatos
    if (issues.length > 0) {
        let csv = 'Data;Tipo;Identificação;Descrição;Reportado por;Cargo;Status\n';
        issues.forEach(i => {
            csv += `${i.date};${i.type};${i.identificacao};${i.description};${i.reporter};${i.role};${i.status}\n`;
        });
        downloadFile(csv, 'relatos_problemas.csv');
    }
    
    showToast('Dados exportados com sucesso!');
}

function blobParaDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

async function obterFotoDataUrlParaPDF(data) {
    try {
        if (data.fotoUrl) {
            const res = await fetch(data.fotoUrl);
            if (res.ok) return await blobParaDataUrl(await res.blob());
        }
        if (data.fotoLocalId) {
            const foto = await getFromIndexedDB('fotos', data.fotoLocalId);
            if (foto && foto.blob) return await blobParaDataUrl(foto.blob);
        }
    } catch (e) {
        console.warn('Não foi possível carregar a foto do item para o PDF:', e);
    }
    return null;
}

async function exportChecklist(id) {
    let c = await getFromIndexedDB('checklists', id);
    if (!c) return;
    c = await garantirDetalheChecklistCampo(c);
    
    const cad = c.patrimonio ? await getFromIndexedDB('cadastros', c.patrimonio) : null;
    const placa = cad ? cad.placa : '';

    if (typeof jspdf === 'undefined' && typeof window.jspdf === 'undefined') {
        showToast('Biblioteca PDF não carregada. Tente novamente.');
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 15;

    // Header Accent Bar
    doc.setFillColor(79, 70, 229); // Indigo 600
    doc.rect(15, y, pageWidth - 30, 12, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.text('CHECKLIST DE SEGURANÇA DO TRABALHO', pageWidth / 2, y + 7.5, { align: 'center' });
    y += 17;

    // Helper to draw bold key with normal value
    function drawField(label, value, x, yVal) {
        doc.setFont(undefined, 'bold');
        doc.text(label, x, yVal);
        const labelWidth = doc.getTextWidth(label);
        doc.setFont(undefined, 'normal');
        doc.text(String(value || ''), x + labelWidth + 2, yVal);
    }

    // Metadata Box
    doc.setFillColor(248, 250, 252); // Slate 50
    doc.setDrawColor(226, 232, 240); // Slate 200
    doc.rect(15, y, pageWidth - 30, 48, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42); // Slate 900

    let innerY = y + 7;
    drawField('Data: ', formatSimpleDate(c.date), 20, innerY);
    drawField('Equipamento: ', c.nome, 20, innerY + 6);
    drawField('Patrimônio: ', c.patrimonio, 20, innerY + 12);
    drawField('Empresa: ', c.empresa, 20, innerY + 18);
    drawField('Placa: ', placa || 'N/A', 20, innerY + 24);

    const col2X = pageWidth / 2 + 10;
    drawField('Operador: ', c.operador, col2X, innerY);
    drawField('Encarregado: ', c.responsavel, col2X, innerY + 6);
    drawField('Resp. SST: ', c.sst || 'N/A', col2X, innerY + 12);

    // Draw status badge
    doc.setFont(undefined, 'bold');
    doc.text('Status:', col2X, innerY + 18);
    const statusText = c.statusChecklist || 'Pendente';
    let statusColor = [100, 116, 139]; // grey
    if (statusText === 'Liberado') {
        statusColor = [16, 185, 129]; // green
    } else if (statusText === 'Liberado com Restrição') {
        statusColor = [245, 158, 11]; // orange
    } else if (statusText === 'Interditado') {
        statusColor = [239, 68, 68]; // red
    }
    doc.setFillColor(...statusColor);
    const labelWidth = doc.getTextWidth('Status:');
    doc.rect(col2X + labelWidth + 3, innerY + 14.5, 45, 5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.5);
    doc.text(statusText, col2X + labelWidth + 25.5, innerY + 18, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    drawField('Resumo: ', `C: ${c.stats.conformes} | NC: ${c.stats.naoConformes} | N/A: ${c.stats.na}`, col2X, innerY + 24);

    y += 56;

    // Items table header
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(15, y, pageWidth - 30, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.setFontSize(9);
    doc.text('ITEM DE VERIFICAÇÃO', 18, y + 5.5);
    doc.text('STATUS', pageWidth - 18, y + 5.5, { align: 'right' });
    y += 8;

    doc.setTextColor(15, 23, 42);
    let isAlternate = false;

    for (const [itemId, data] of Object.entries(c.items || {})) {
        if (itemId === '_form') continue;

        const fotoDataUrl = (data.fotoUrl || data.fotoLocalId) ? await obterFotoDataUrlParaPDF(data) : null;

        const itemName = ITEM_NAMES[itemId] || data.customText || itemId;
        const itemLines = doc.splitTextToSize(itemName, pageWidth - 70);
        let rowHeight = itemLines.length * 4.5 + 4;

        if (data.observation) {
            rowHeight += 5;
        }
        if (data.resolved) {
            rowHeight += 4;
        }
        if (fotoDataUrl) {
            rowHeight += 26;
        }

        if (y + rowHeight > 275) {
            doc.addPage();
            y = 15;
            // Draw table header on new page
            doc.setFillColor(15, 23, 42); // Slate 900
            doc.rect(15, y, pageWidth - 30, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont(undefined, 'bold');
            doc.setFontSize(9);
            doc.text('ITEM DE VERIFICAÇÃO', 18, y + 5.5);
            doc.text('STATUS', pageWidth - 18, y + 5.5, { align: 'right' });
            y += 8;
        }

        // Row background
        if (isAlternate) {
            doc.setFillColor(248, 250, 252); // Slate 50
            doc.rect(15, y, pageWidth - 30, rowHeight, 'F');
        }
        isAlternate = !isAlternate;

        // Row border bottom
        doc.setDrawColor(241, 245, 249); // Slate 100
        doc.line(15, y + rowHeight, pageWidth - 15, y + rowHeight);

        // Print item name
        doc.setTextColor(15, 23, 42);
        doc.setFont(undefined, 'normal');
        doc.setFontSize(9);
        doc.text(itemLines, 18, y + 4.5);

        // Print Status Badge
        const status = data.status === 'C' ? 'Conforme' : data.status === 'NC' ? 'Não Conforme' : 'N/A';
        const badgeColor = data.status === 'C' ? [16, 185, 129] : data.status === 'NC' ? [239, 68, 68] : [100, 116, 139];
        
        doc.setFillColor(...badgeColor);
        doc.rect(pageWidth - 45, y + 1.5, 30, 5.5, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont(undefined, 'bold');
        doc.setFontSize(7.5);
        doc.text(status, pageWidth - 30, y + 5.2, { align: 'center' });

        let innerYItem = y + itemLines.length * 4.5 + 4.5;
        if (data.observation) {
            doc.setTextColor(100, 116, 139);
            doc.setFont(undefined, 'italic');
            doc.setFontSize(8);
            doc.text(`Obs: ${data.observation}`, 22, innerYItem);
            innerYItem += 5;
        }

        if (data.resolved) {
            doc.setTextColor(16, 185, 129);
            doc.setFont(undefined, 'bold');
            doc.setFontSize(8);
            const resText = `✓ Resolvido${data.resolvedAt ? ' em ' + new Date(data.resolvedAt).toLocaleDateString('pt-BR') : ''}${data.resolvedBy ? ' por ' + data.resolvedBy : ''}`;
            doc.text(resText, 22, innerYItem);
            innerYItem += 4;
        }

        if (fotoDataUrl) {
            try {
                doc.addImage(fotoDataUrl, 'JPEG', 22, innerYItem, 24, 24);
            } catch (e) {
                console.warn('Não foi possível inserir a foto do item no PDF:', e);
            }
        }

        y += rowHeight;
    }

    if (c.observacoes) {
        y += 8;
        if (y > 260) { doc.addPage(); y = 15; }
        doc.setFillColor(254, 243, 199); // Amber 100
        doc.setDrawColor(252, 211, 77); // Amber 300
        doc.rect(15, y, pageWidth - 30, 18, 'FD');
        doc.setTextColor(180, 83, 9); // Amber 800
        doc.setFont(undefined, 'bold');
        doc.setFontSize(9);
        doc.text('Observações Gerais:', 18, y + 5);
        doc.setTextColor(15, 23, 42);
        doc.setFont(undefined, 'normal');
        doc.setFontSize(8.5);
        const obsLines = doc.splitTextToSize(c.observacoes, pageWidth - 36);
        doc.text(obsLines, 18, y + 10);
        y += 22;
    }

    // Side-by-side signatures
    y += 10;
    if (y > 240) { doc.addPage(); y = 15; }

    const colWidth = (pageWidth - 40) / 2;

    // Left Column: Resp. SST
    doc.setFont(undefined, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Resp. Segurança do Trabalho:', 15, y);
    doc.setFont(undefined, 'normal');
    if (c.sst) {
        doc.text(c.sst, 15, y + 5);
    }
    if (c.signature) {
        try {
            doc.addImage(c.signature, 'PNG', 15, y + 8, 60, 22);
        } catch (e) {
            doc.setDrawColor(200);
            doc.rect(15, y + 8, 60, 22);
            doc.text('Assinatura Digital', 45, y + 20, { align: 'center' });
        }
    } else {
        doc.setDrawColor(203, 213, 225);
        doc.line(15, y + 25, 15 + colWidth - 10, y + 25);
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text('(Sem assinatura registrada)', 15, y + 29);
    }

    // Right Column: Operator/Supervisor/Encarregado
    doc.setFont(undefined, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Encarregado / Responsável:', 15 + colWidth + 10, y);
    doc.setFont(undefined, 'normal');
    if (c.responsavel) {
        doc.text(c.responsavel, 15 + colWidth + 10, y + 5);
    }
    if (c.signatureResponsavel) {
        try {
            doc.addImage(c.signatureResponsavel, 'PNG', 15 + colWidth + 10, y + 8, 60, 22);
        } catch (e) {
            doc.setDrawColor(200);
            doc.rect(15 + colWidth + 10, y + 8, 60, 22);
            doc.text('Assinatura Digital', 15 + colWidth + 40, y + 20, { align: 'center' });
        }
    } else {
        doc.setDrawColor(203, 213, 225);
        doc.line(15 + colWidth + 10, y + 25, pageWidth - 15, y + 25);
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text('(Sem assinatura registrada)', 15 + colWidth + 10, y + 29);
    }

    // Footers and Page Numbers on all pages
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setDrawColor(226, 232, 240); // Slate 200
        doc.line(15, 285, pageWidth - 15, 285);
        
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.setFont(undefined, 'normal');
        doc.text('App Checklist de Segurança - Emissão via Dispositivo Móvel (Offline)', 15, 290);
        doc.text(`Página ${i} de ${pageCount}`, pageWidth - 15, 290, { align: 'right' });
    }

    doc.save(`checklist_${c.patrimonio || 'item'}_${c.date}.pdf`);
    showToast('PDF exportado!');
}

function downloadFile(content, filename) {
    const blob = new Blob(['\ufeff' + content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
}

// ============================================
// CONFIGURAÇÕES
// ============================================

function loadConfigPage() {
    const versionEl = document.getElementById('versionDisplay');
    if (versionEl) versionEl.textContent = APP_VERSION;

    // Configurações Supabase
    const spUrl = getSupabaseUrl();
    const spKey = getSupabaseKey();
    const spUrlInput = document.getElementById('supabaseUrlInput');
    const spKeyInput = document.getElementById('supabaseKeyInput');
    if (spUrlInput) spUrlInput.value = spUrl;
    if (spKeyInput) spKeyInput.value = spKey;

    const spStatusCard = document.getElementById('supabaseStatusCard');
    const spStatusText = document.getElementById('supabaseStatusText');
    const spStatusDetail = document.getElementById('supabaseStatusDetail');

    if (spStatusCard && spStatusText) {
        if (isSupabaseConfigured()) {
            spStatusCard.style.background = '#d1fae5';
            spStatusText.textContent = '⚡ Supabase Configurado & Ativo';
            spStatusText.style.color = '#065f46';
            const lastSpSync = localStorage.getItem('last_supabase_sync');
            const lastSpStr = lastSpSync ? new Date(lastSpSync).toLocaleString('pt-BR') : 'Nunca';
            if (spStatusDetail) spStatusDetail.textContent = `Banco PostgreSQL Ativo | Última Sync: ${lastSpStr}`;
        } else {
            spStatusCard.style.background = '#fef3c7';
            spStatusText.textContent = '⚠️ Supabase Pendente de Configuração';
            spStatusText.style.color = '#92400e';
            if (spStatusDetail) spStatusDetail.textContent = 'Insira a URL e a Anon Key do seu projeto Supabase acima.';
        }
    }



    const btnEqp = document.querySelector('#pageConfig .save-btn[onclick^="saveCadastro"]');
    if (btnEqp && !btnEqp.getAttribute('onclick').includes('Edit')) {
        btnEqp.textContent = '💾 Cadastrar Equipamento';
        btnEqp.setAttribute('onclick', 'saveCadastro()');
    }
    const btnColab = document.querySelector('#pageConfig .save-btn[onclick^="saveColaborador"]');
    if (btnColab && !btnColab.getAttribute('onclick').includes('Edit')) {
        btnColab.textContent = '💾 Cadastrar Colaborador';
        btnColab.setAttribute('onclick', 'saveColaborador()');
    }
}

async function saveSupabaseConfig() {
    const url = document.getElementById('supabaseUrlInput')?.value.trim();
    const key = document.getElementById('supabaseKeyInput')?.value.trim();
    if (!url || !key) {
        showToast('Preencha a URL e a Anon Key do Supabase');
        return;
    }
    setSupabaseConfig(url, key);
    showToast('Configuração do Supabase salva com sucesso!');
    loadConfigPage();
}

async function testSupabaseConnection() {
    if (!isSupabaseConfigured()) {
        showToast('Configure a URL e a Key do Supabase primeiro');
        return;
    }
    showToast('Testando conexão com o Supabase...');
    const res = await supabaseFetch('cadastros', { query: '?select=count' });
    if (res.success) {
        showToast('✅ Conexão com Supabase estabelecida com sucesso!');
    } else {
        showToast('❌ Erro na conexão Supabase: ' + res.error);
    }
}

function converterParaSupabase(store, item) {
    if (store === 'cadastros') {
        return {
            id: String(item.id || item.patrimonio || '').trim().toUpperCase(),
            tipo: item.tipo || '',
            categoria: item.categoria || '',
            nome: item.nome || '',
            patrimonio: String(item.patrimonio || item.id || '').toUpperCase(),
            empresa: item.empresa || '',
            placa: item.placa || '',
            obs: item.obs || '',
            ativo: item.ativo !== false
        };
    }
    if (store === 'colaboradores') {
        // ATENÇÃO: 'senha' e 'nivel_acesso' propositalmente NÃO são incluídos aqui.
        // Essas colunas foram bloqueadas para escrita direta via API (anon key) no Supabase
        // e só podem ser alteradas pelas RPCs seguras cadastrar_conta / alterar_nivel_acesso.
        return {
            id: String(item.id || item.matricula || '').trim().toUpperCase(),
            nome: item.nome || '',
            funcao: item.funcao || '',
            setor: item.setor || '',
            empresa: item.empresa || '',
            matricula: String(item.matricula || item.id || ''),
            validade_aso: item.validadeAso || '',
            ativo: item.ativo !== false,
            email: item.email || ''
        };
    }
    if (store === 'checklists') {
        const stats = recalcularStatsChecklist(item);
        const normStatus = normalizarStatusChecklist(item.statusChecklist, item);
        return {
            id: String(item.id).trim(),
            date: item.date || '',
            patrimonio: String(item.patrimonio || '').toUpperCase(),
            nome: item.nome || item.equipment?.name || '',
            empresa: item.empresa || '',
            operador: item.operador || '',
            observacoes: item.observacoes || '',
            // Mesmo raciocínio do comentário da assinatura logo abaixo: sem essas colunas
            // (checklists.responsavel/sst, adicionadas via migration), o nome do
            // Encarregado/Responsável e do TST/Engenheiro nunca chegava ao Supabase, e a
            // sincronização de volta apagava esses campos até do próprio celular que
            // preencheu o checklist.
            responsavel: item.responsavel || '',
            sst: item.sst || '',
            status_checklist: normStatus,
            prazo_adequacao: item.prazoAdequacao || '',
            conformes: stats.conformes,
            nao_conformes: stats.naoConformes,
            na: stats.na,
            total: stats.total,
            equipment: item.equipment || null,
            items: sanitizarItemsChecklistParaNuvem(item.items),
            // Sem essas duas colunas, a assinatura desenhada em campo (salva certinho no
            // IndexedDB local) nunca chegava ao Supabase - e como o lado "puxar" da
            // sincronização sobrescreve o registro local por inteiro (saveToIndexedDB usa
            // put(), não merge), a assinatura acabava sumindo até do próprio celular assim
            // que a primeira sincronização de volta acontecia. Ver checklists.signature /
            // checklists.signature_responsavel no supabase_schema.sql.
            signature: item.signature || null,
            signature_responsavel: item.signatureResponsavel || null
        };
    }
    if (store === 'relatos' || store === 'issues') {
        return {
            id: String(item.id).trim(),
            date: item.date || new Date().toISOString(),
            tipo: item.type || item.tipo || '',
            identificacao: item.identificacao || '',
            description: item.description || '',
            reporter: item.reporter || '',
            role: item.role || '',
            status: item.status || 'aberto'
        };
    }
    if (store === 'checklist_items') {
        return {
            id: String(item.id).trim(),
            id_equipamento: item.idEquipamento || '',
            nome_equipamento: item.nomeEquipamento || '',
            icone_equipamento: item.iconeEquipamento || '',
            categoria_equipamento: item.categoriaEquipamento || '',
            texto_item: item.textoItem || '',
            nr: item.nr || '',
            risco: item.risco || 'medium',
            secao: item.secao || '',
            ordem: item.ordem !== undefined ? Number(item.ordem) : 0,
            ativo: item.ativo !== false ? 'Sim' : 'Não'
        };
    }
    if (store === 'extintores') {
        return {
            id: String(item.id || '').trim().toUpperCase(),
            tipo: item.tipo || '',
            capacidade: item.capacidade || '',
            setor: item.setor || '',
            localizacao: item.localizacao || '',
            fabricacao: item.fabricacao || '',
            ultima_recarga: item.ultimaRecarga || '',
            proxima_recarga: item.proximaRecarga || '',
            proximo_teste_hidrostatico: item.proximoTesteHidrostatico || '',
            obs: item.obs || '',
            ativo: item.ativo !== false
        };
    }
    if (store === 'inspecoes_extintores') {
        return {
            id: String(item.id).trim(),
            extintor_id: item.extintorId || '',
            date: item.date || '',
            inspetor: item.inspetor || '',
            status_geral: item.statusGeral || 'conforme',
            conformes: item.stats?.conformes || 0,
            nao_conformes: item.stats?.naoConformes || 0,
            na: item.stats?.na || 0,
            total: item.stats?.total || 0,
            items: item.items || {},
            observacoes: item.observacoes || ''
        };
    }
    if (store === 'epi_catalogo') {
        return {
            id: String(item.id).trim(),
            tipo_protecao: item.tipoProtecao || null,
            descricao: item.descricao || '',
            marca: item.marca || null,
            tamanho: item.tamanho || null,
            ca: item.ca || null,
            ativo: item.ativo !== false
        };
    }
    if (store === 'epi_entregas') {
        return {
            id: String(item.id).trim(),
            matricula: item.matricula || '',
            nome: item.nome || null,
            funcao: item.funcao || null,
            setor: item.setor || null,
            epi_catalogo_id: item.epiCatalogoId || null,
            quantidade: item.quantidade || 1,
            data_entrega: item.dataEntrega || '',
            tipo_entrega: item.tipoEntrega || null,
            motivo_reposicao: item.motivoReposicao || null,
            entregue_por: item.entreguePor || null,
            assinatura: item.assinatura || null,
            observacoes: item.observacoes || null,
            origem: item.origem || 'APP',
            estoque_baixado: item.estoqueBaixado === true || item.estoque_baixado === true
        };
    }
    if (store === 'colaboradores_efetivo') {
        return {
            id: String(item.id).trim(),
            nome: item.nome || null,
            funcao: item.funcao || null,
            setor: item.setor || null,
            status: item.status || null
        };
    }
    return item;
}

function converterParaAppFromSupabase(table, row) {
    if (table === 'cadastros') {
        return {
            id: row.id,
            tipo: row.tipo,
            categoria: row.categoria,
            nome: row.nome,
            patrimonio: row.patrimonio,
            placa: row.placa || '',
            empresa: row.empresa,
            obs: row.obs,
            ativo: row.ativo,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'colaboradores' || table === 'colaboradores_checklist') {
        return {
            id: row.id,
            nome: row.nome,
            funcao: row.funcao,
            setor: row.setor,
            empresa: row.empresa,
            matricula: row.matricula,
            validadeAso: row.validade_aso,
            ativo: row.ativo,
            senha: row.senha,
            nivelAcesso: row.nivel_acesso,
            email: row.email,
            auth_user_id: row.auth_user_id || null,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'checklists') {
        const stats = {
            conformes: parseInt(row.conformes) || 0,
            naoConformes: parseInt(row.nao_conformes) || 0,
            na: parseInt(row.na) || 0,
            total: parseInt(row.total) || 0
        };
        const veioDetalhe = row.items !== undefined || row.signature !== undefined || row.signature_responsavel !== undefined;
        const itemsSanitizados = row.items ? sanitizarItemsChecklistParaNuvem(row.items) : {};
        const normStatus = normalizarStatusChecklist(row.status_checklist, { items: itemsSanitizados, stats });
        return {
            id: row.id,
            date: row.date,
            patrimonio: row.patrimonio,
            nome: row.nome,
            empresa: row.empresa,
            operador: row.operador,
            observacoes: row.observacoes,
            responsavel: row.responsavel || '',
            sst: row.sst || '',
            statusChecklist: normStatus,
            prazoAdequacao: row.prazo_adequacao,
            stats: stats,
            equipment: row.equipment,
            items: itemsSanitizados,
            timestamp: row.created_at || row.date,
            signature: row.signature || null,
            signatureResponsavel: row.signature_responsavel || null,
            _detalheCarregado: veioDetalhe,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'checklist_items') {
        return {
            id: row.id,
            idEquipamento: row.id_equipamento || '',
            nomeEquipamento: row.nome_equipamento || '',
            iconeEquipamento: row.icone_equipamento || '',
            categoriaEquipamento: row.categoria_equipamento || '',
            textoItem: row.texto_item || '',
            nr: row.nr || '',
            risco: row.risco || 'medium',
            secao: row.secao || '',
            ordem: row.ordem !== undefined ? Number(row.ordem) : 0,
            ativo: row.ativo !== 'Não',
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'relatos') {
        return {
            id: row.id,
            date: row.date,
            type: row.tipo,
            identificacao: row.identificacao,
            description: row.description,
            reporter: row.reporter,
            role: row.role,
            status: row.status,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'extintores') {
        return {
            id: row.id,
            tipo: row.tipo,
            capacidade: row.capacidade,
            setor: row.setor,
            localizacao: row.localizacao,
            fabricacao: row.fabricacao,
            ultimaRecarga: row.ultima_recarga,
            proximaRecarga: row.proxima_recarga,
            proximoTesteHidrostatico: row.proximo_teste_hidrostatico,
            obs: row.obs,
            ativo: row.ativo,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'inspecoes_extintores') {
        return {
            id: row.id,
            extintorId: row.extintor_id,
            date: row.date,
            inspetor: row.inspetor,
            statusGeral: row.status_geral,
            stats: {
                conformes: parseInt(row.conformes) || 0,
                naoConformes: parseInt(row.nao_conformes) || 0,
                na: parseInt(row.na) || 0,
                total: parseInt(row.total) || 0
            },
            items: row.items || {},
            observacoes: row.observacoes,
            timestamp: row.created_at || row.date,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'epi_catalogo') {
        return {
            id: row.id,
            tipoProtecao: row.tipo_protecao,
            descricao: row.descricao,
            marca: row.marca,
            tamanho: row.tamanho,
            ca: row.ca,
            ativo: row.ativo !== false,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'epi_entregas') {
        return {
            id: row.id,
            matricula: row.matricula,
            nome: row.nome,
            funcao: row.funcao,
            setor: row.setor,
            epiCatalogoId: row.epi_catalogo_id,
            quantidade: row.quantidade,
            dataEntrega: row.data_entrega,
            tipoEntrega: row.tipo_entrega,
            motivoReposicao: row.motivo_reposicao,
            entreguePor: row.entregue_por,
            assinatura: row.assinatura,
            observacoes: row.observacoes,
            origem: row.origem,
            estoqueBaixado: row.estoque_baixado === true,
            timestamp: row.created_at || row.data_entrega,
            synced: true,
            supabase_synced: true
        };
    }
    if (table === 'colaboradores_efetivo') {
        return {
            id: row.id,
            nome: row.nome,
            funcao: row.funcao,
            setor: row.setor,
            status: row.status,
            synced: true,
            supabase_synced: true
        };
    }
    return row;
}

async function sincronizarItemIndividualSupabase(storeName, data) {
    if (!isSupabaseConfigured() || !data) return;
    try {
        const tableMap = {
            'cadastros': 'cadastros',
            'colaboradores': 'colaboradores_checklist',
            'checklists': 'checklists',
            'issues': 'relatos',
            'checklist_items': 'checklist_items',
            'extintores': 'extintores',
            'inspecoes_extintores': 'inspecoes_extintores',
            'epi_entregas': 'epi_entregas'
        };
        const table = tableMap[storeName];
        if (!table) return;

        let res;
        let apenasCabecalhoChecklist = false;
        if (storeName === 'checklists') {
            const envio = await enviarChecklistParaSupabaseSeguro(data);
            res = envio.res;
            apenasCabecalhoChecklist = envio.apenasCabecalho;
        } else {
            const spObj = converterParaSupabase(storeName, data);
            res = await supabaseFetch(table, {
                method: 'POST',
                query: '?on_conflict=id',
                prefer: 'resolution=merge-duplicates',
                body: spObj
            });
            if (!res.success && storeName === 'epi_entregas' && /estoque_baixado/i.test(String(res.error || ''))) {
                const semFlag = { ...spObj };
                delete semFlag.estoque_baixado;
                res = await supabaseFetch(table, {
                    method: 'POST',
                    query: '?on_conflict=id',
                    prefer: 'resolution=merge-duplicates',
                    body: semFlag
                });
            }
        }

        if (res.success) {
            data.synced = true;
            data.supabase_synced = true;
            // Sem isso, a confirmação de sucesso só existia na memória e nunca voltava
            // pro IndexedDB - o item ficava marcado "pendente" pra sempre (mesmo já
            // salvo certinho no Supabase) até uma sincronização completa por acaso
            // corrigir sozinha ao puxar o registro de volta do servidor.
            await saveToIndexedDB(storeName, data, true);
            console.log(`⚡ [Supabase] ${storeName} sincronizado com sucesso:`, data.id);

            if (storeName === 'checklists' && !apenasCabecalhoChecklist && data.items) {
                const ncRows = [];
                const nomesVistos = new Set();
                for (const [k, v] of Object.entries(data.items)) {
                    if (k === '_form' || !v || v.status !== 'NC') continue;
                    const itemNome = String(ITEM_NAMES[k] || v.customText || k).trim();
                    if (!itemNome || itemNome.startsWith('nc_import_') || nomesVistos.has(itemNome.toUpperCase())) continue;
                    nomesVistos.add(itemNome.toUpperCase());
                    let obsTexto = v.observation || '';
                    if (v.fotoUrl && !obsTexto.includes(v.fotoUrl)) {
                        obsTexto = obsTexto ? `${obsTexto} [Foto: ${v.fotoUrl}]` : `[Foto: ${v.fotoUrl}]`;
                    }
                    ncRows.push({
                        checklist_id: String(data.id).trim(),
                        date: data.date || '',
                        patrimonio: (data.patrimonio || '').toUpperCase(),
                        item_text: itemNome,
                        nr: v.nr || '',
                        risco: v.risk || 'high',
                        observacao: obsTexto
                    });
                }
                await supabaseFetch('nao_conformidades', {
                    method: 'DELETE',
                    query: '?checklist_id=eq.' + encodeURIComponent(String(data.id).trim())
                });
                if (ncRows.length > 0) {
                    await supabaseFetch('nao_conformidades', {
                        method: 'POST',
                        body: ncRows
                    });
                }
            }
        }
    } catch (err) {
        console.error(`Erro ao sincronizar ${storeName} com Supabase:`, err.message);
    }
}

async function sincronizarSenhasPendentes() {
    try {
        const colaboradoresLocais = await getAllFromIndexedDB('colaboradores');
        for (const c of colaboradoresLocais) {
            if (!c.senhaPendenteSync || !c.senha) continue;
            const rpcRes = await cadastrarContaOnlineSupabase({
                nome: c.nome, email: c.email, matricula: c.matricula || c.id,
                funcao: c.funcao, setor: c.setor, senha: c.senha
            });
            if (rpcRes.success) {
                c.senhaPendenteSync = false;
                await saveToIndexedDB('colaboradores', c, true);
            }
        }
    } catch (e) {
        console.warn('Erro ao reenviar senhas pendentes de cadastro:', e);
    }
}

async function sincronizarChecklistsIncremental(forcarCompletoLeve = false, falhas = null) {
    if (!isSupabaseConfigured() || !navigator.onLine) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }

    const locaisAntes = await getAllFromIndexedDB('checklists');
    const localPorId = new Map();
    for (const item of locaisAntes) {
        if (item && item.id != null) localPorId.set(String(item.id).trim(), item);
    }

    const lastSyncSalvo = localStorage.getItem('last_sync_checklists');
    const lastFullLightMs = Number(localStorage.getItem('last_full_light_checklists_sync') || 0);
    const precisaRevalidarLeve = forcarCompletoLeve
        || !lastFullLightMs
        || (Date.now() - lastFullLightMs) >= CHECKLISTS_CAMPO_REVALIDACAO_LEVE_MS
        || locaisAntes.length === 0;
    const usarIncremental = !precisaRevalidarLeve && !!lastSyncSalvo;
    let query = '?select=' + CHECKLISTS_CAMPO_SELECT_LEVE;
    if (usarIncremental) {
        query += '&created_at=gt.' + encodeURIComponent(lastSyncSalvo);
    }

    const res = await supabaseFetch('checklists', { query });
    if (res.success && Array.isArray(res.data)) {
        let maxCreatedAt = usarIncremental ? lastSyncSalvo : null;
        for (const row of res.data) {
            const appObj = converterParaAppFromSupabase('checklists', row);
            if (appObj && appObj.id) {
                const idKey = String(appObj.id).trim();
                const local = localPorId.get(idKey) || await getFromIndexedDB('checklists', appObj.id);
                if (!local || local.supabase_synced !== false) {
                    const mesclado = mesclarChecklistLeveComLocal(appObj, local);
                    await saveToIndexedDB('checklists', mesclado, true);
                    localPorId.set(idKey, mesclado);
                }
            }
            if (row.created_at && (!maxCreatedAt || row.created_at > maxCreatedAt)) {
                maxCreatedAt = row.created_at;
            }
        }
        if (maxCreatedAt) {
            localStorage.setItem('last_sync_checklists', maxCreatedAt);
        }
        if (!usarIncremental) {
            localStorage.setItem('last_full_light_checklists_sync', String(Date.now()));
        }
    } else if (!res.success && Array.isArray(falhas)) {
        falhas.push({ etapa: 'download tabela "checklists"', erro: res.error || 'requisição sem sucesso' });
    }

    const locais = await getAllFromIndexedDB('checklists');
    for (const local of locais) {
        if (!local.supabase_synced) {
            const { res: upsertRes, apenasCabecalho } = await enviarChecklistParaSupabaseSeguro(local);
            if (upsertRes.success) {
                local.synced = true;
                local.supabase_synced = true;
                await saveToIndexedDB('checklists', local, true);

                if (!apenasCabecalho && local.items) {
                    const ncRows = [];
                    const nomesVistos = new Set();
                    for (const [k, v] of Object.entries(local.items)) {
                        if (k === '_form' || !v || v.status !== 'NC') continue;
                        const itemNome = String(ITEM_NAMES[k] || v.customText || k).trim();
                        if (!itemNome || itemNome.startsWith('nc_import_') || nomesVistos.has(itemNome.toUpperCase())) continue;
                        nomesVistos.add(itemNome.toUpperCase());
                        let obsTexto = v.observation || '';
                        if (v.fotoUrl && !obsTexto.includes(v.fotoUrl)) {
                            obsTexto = obsTexto ? `${obsTexto} [Foto: ${v.fotoUrl}]` : `[Foto: ${v.fotoUrl}]`;
                        }
                        ncRows.push({
                            checklist_id: String(local.id).trim(),
                            date: local.date || '',
                            patrimonio: (local.patrimonio || '').toUpperCase(),
                            item_text: itemNome,
                            nr: v.nr || '',
                            risco: v.risk || 'high',
                            observacao: obsTexto
                        });
                    }
                    await supabaseFetch('nao_conformidades', {
                        method: 'DELETE',
                        query: '?checklist_id=eq.' + encodeURIComponent(String(local.id).trim())
                    });
                    if (ncRows.length > 0) {
                        await supabaseFetch('nao_conformidades', {
                            method: 'POST',
                            body: ncRows
                        });
                    }
                }
            } else if (Array.isArray(falhas)) {
                falhas.push({ etapa: `upload tabela "checklists" (registro ${local.id})`, erro: upsertRes.error || 'requisição sem sucesso' });
            }
        }
    }
}

async function sincronizarComSupabase(forcar = false) {
    if (!isSupabaseConfigured()) return;
    if (typeof window.garantirSessaoParaSincronizarCampo === 'function') {
        const gate = await window.garantirSessaoParaSincronizarCampo();
        if (!gate || !gate.ok) return;
    }
    if (syncEmAndamento) {
        console.log('⏳ Sincronização já em andamento - ignorando chamada concorrente.');
        return;
    }
    if (!forcar && (Date.now() - ultimoSyncCompletoEm) < SYNC_MIN_INTERVAL_MS) {
        console.log('⏳ Sincronização completa recente - pulando pra economizar egress (use "toque para ver detalhes" pra forçar agora).');
        return;
    }
    syncEmAndamento = true;
    // Detalhe de QUAL etapa falhou (não só "falhou algo") - sem isso não dá pra
    // diagnosticar remotamente um relato como "aparece falha com frequência", já que o
    // console do celular do usuário não é visível daqui. Guardado em localStorage pra
    // sobreviver ao fechamento do app e poder ser lido na próxima conversa.
    const falhas = [];
    try {
        console.log('⚡ Iniciando sincronização com Supabase...');

        try { await sincronizarFilaPendente(); } catch (e) { falhas.push({ etapa: 'fila pendente', erro: e.message }); }
        try { await sincronizarSenhasPendentes(); } catch (e) { falhas.push({ etapa: 'senhas pendentes', erro: e.message }); }
        try { await sincronizarFotosPendentes(); } catch (e) { falhas.push({ etapa: 'fotos pendentes', erro: e.message }); }
        try { await sincronizarChecklistItemSettings(); } catch (e) { falhas.push({ etapa: 'configurações de itens', erro: e.message }); }

        const tablesMap = [
            { table: 'cadastros', store: 'cadastros' },
            { table: 'colaboradores_checklist', store: 'colaboradores' },
            { table: 'relatos', store: 'issues' },
            { table: 'checklist_items', store: 'checklist_items' },
            { table: 'extintores', store: 'extintores' },
            { table: 'inspecoes_extintores', store: 'inspecoes_extintores' },
            { table: 'epi_catalogo', store: 'epi_catalogo' },
            { table: 'colaboradores_efetivo', store: 'colaboradores_efetivo' }
            // checklists, epi_entregas e treinamentos_status de propósito FORA daqui:
            // sincronizam de forma incremental e sem baixar fotos/assinaturas em base64
            // (ver sincronizarChecklistsIncremental, sincronizarEpiEntregasIncremental e
            // sincronizarTreinamentosStatusIncremental).
        ];

        // Remove localmente qualquer registro já excluído definitivamente em outro
        // aparelho, ANTES do passo de envio abaixo, para não reenviá-lo por engano.
        const storeByTable = { checklists: 'checklists' };
        tablesMap.forEach(({ table, store }) => { storeByTable[table] = store; });
        await aplicarExclusoesRemotas(storeByTable);

        for (const { table, store } of tablesMap) {
            try {
                // A coluna 'senha' foi bloqueada para SELECT direto via API (anon key) por segurança,
                // então para colaboradores_checklist listamos as colunas explicitamente sem ela.
                // colaboradores_efetivo também só traz as colunas necessárias pra identificar
                // alguém na entrega de EPI - CPF/nascimento/tamanhos de uniforme ficam só no
                // painel, não precisam estar em cache num celular que pode ser perdido/roubado.
                const selectQuery = table === 'colaboradores_checklist'
                    ? '?select=id,nome,funcao,setor,empresa,matricula,validade_aso,ativo,nivel_acesso,email,created_at'
                    : table === 'colaboradores_efetivo'
                    ? '?select=id,nome,funcao,setor,status'
                    : '?select=*';
                const res = await supabaseFetch(table, { query: selectQuery });
                if (res.success && Array.isArray(res.data)) {
                    for (const row of res.data) {
                        const appObj = converterParaAppFromSupabase(table, row);
                        if (appObj && appObj.id) {
                            if (store === 'colaboradores' && !appObj.senha) {
                                // Preserva o hash de senha já em cache local (necessário para login offline),
                                // já que o servidor não retorna mais essa coluna.
                                const local = await getFromIndexedDB('colaboradores', appObj.id);
                                if (local && local.senha) appObj.senha = local.senha;
                            }
                            await saveToIndexedDB(store, appObj, true);
                        }
                    }
                } else if (!res.success) {
                    falhas.push({ etapa: `download tabela "${table}"`, erro: res.error || 'requisição sem sucesso' });
                }

                const locais = await getAllFromIndexedDB(store);
                for (const local of locais) {
                    if (!local.supabase_synced) {
                        const spObj = converterParaSupabase(store, local);
                        const upsertRes = await supabaseFetch(table, {
                            method: 'POST',
                            query: '?on_conflict=id',
                            prefer: 'resolution=merge-duplicates',
                            body: spObj
                        });
                        if (upsertRes.success) {
                            local.synced = true;
                            local.supabase_synced = true;
                            await saveToIndexedDB(store, local, true);
                        } else {
                            falhas.push({ etapa: `upload tabela "${table}" (registro ${local.id})`, erro: upsertRes.error || 'requisição sem sucesso' });
                        }
                    }
                }
            } catch (tableErr) {
                console.error(`Erro ao sincronizar tabela "${table}":`, tableErr.message);
                falhas.push({ etapa: `tabela "${table}"`, erro: tableErr.message });
            }
        }

        // Sincronização incremental e leve de checklists (sem items/assinaturas em base64)
        try {
            await sincronizarChecklistsIncremental(forcar, falhas);
        } catch (chkErr) {
            console.error('Erro ao sincronizar checklists incrementalmente:', chkErr.message);
            falhas.push({ etapa: 'tabela "checklists"', erro: chkErr.message });
        }

        // Atualizar silenciosamente o cache local de equipamentos (cadastros_cache) para uso 100% offline
        try {
            await atualizarCadastrosCache();
        } catch (cacheErr) {
            console.warn('Erro ao atualizar cadastros_cache:', cacheErr);
        }

        // Baixar não conformidades do Supabase (só o que mudou desde o último ciclo) e
        // mesclar aos checklists locais - ver sincronizarNaoConformidadesIncremental().
        try {
            await sincronizarNaoConformidadesIncremental();
        } catch (ncErr) {
            console.log('Erro ao mesclar não conformidades do Supabase:', ncErr.message);
            falhas.push({ etapa: 'mesclar não conformidades', erro: ncErr.message });
        }

        localStorage.setItem('last_supabase_sync', new Date().toISOString());
        localStorage.setItem('last_sync_had_errors', falhas.length > 0 ? 'true' : 'false');
        localStorage.setItem('last_sync_errors', JSON.stringify(falhas));
        console.log(falhas.length > 0 ? `⚠️ Sincronização Supabase concluída com falhas parciais: ${JSON.stringify(falhas)}` : '✅ Sincronização Supabase concluída com sucesso!');
        // Só marca "acabei de sincronizar" numa rodada que chegou até aqui (mesmo com
        // falhas parciais em alguma tabela) - se a função inteira explodir (catch abaixo),
        // NÃO marca, pra deixar uma nova tentativa automática acontecer mais cedo em vez
        // de esperar o intervalo mínimo inteiro depois de uma falha catastrófica.
        ultimoSyncCompletoEm = Date.now();
    } catch (err) {
        console.error('Erro ao sincronizar com Supabase:', err.message);
        falhas.push({ etapa: 'sincronização geral', erro: err.message });
        localStorage.setItem('last_sync_had_errors', 'true');
        localStorage.setItem('last_sync_errors', JSON.stringify(falhas));
    } finally {
        syncEmAndamento = false;
    }
}

async function migrarDadosLocaisParaSupabase() {
    if (!isSupabaseConfigured()) {
        showToast('Configure a URL e a Anon Key do Supabase primeiro');
        return;
    }

    if (!confirm('Isso reenvia TODOS os dados guardados neste aparelho para o Supabase, mesmo os que você já excluiu pelo app (se ainda estiverem em cache local, eles voltam). Use apenas para migração/recuperação. Deseja continuar?')) {
        return;
    }

    showToast('🚀 Migrando todos os dados locais para o Supabase...');

    try {
        const stores = [
            { store: 'cadastros', table: 'cadastros' },
            { store: 'colaboradores', table: 'colaboradores_checklist' },
            { store: 'checklists', table: 'checklists' },
            { store: 'issues', table: 'relatos' },
            { store: 'checklist_items', table: 'checklist_items' },
            { store: 'extintores', table: 'extintores' },
            { store: 'inspecoes_extintores', table: 'inspecoes_extintores' },
            { store: 'epi_entregas', table: 'epi_entregas' }
        ];

        let totalEnviados = 0;

        for (const { store, table } of stores) {
            const itens = await getAllFromIndexedDB(store);
            if (!itens || itens.length === 0) continue;

            const payload = itens.map(i => converterParaSupabase(store, i)).filter(i => i && i.id);
            if (payload.length === 0) continue;

            const res = await supabaseFetch(table, {
                method: 'POST',
                query: '?on_conflict=id',
                prefer: 'resolution=merge-duplicates',
                body: payload
            });

            if (res.success) {
                totalEnviados += payload.length;
                for (const item of itens) {
                    item.synced = true;
                    await saveToIndexedDB(store, item, true);
                }
            }
        }

        showToast(`✅ Migração concluída! ${totalEnviados} registro(s) enviados ao Supabase.`);
        loadConfigPage();
    } catch (err) {
        showToast('❌ Erro na migração: ' + err.message);
    }
}









async function clearAllData() {
    if (!confirm('Tem certeza? Isso vai apagar TODOS os dados do app (checklists, cadastros, relatos).')) return;
    if (!confirm('Esta ação é IRREVERSÍVEL. Confirma?')) return;
    
    const stores = ['checklists', 'issues', 'cadastros', 'colaboradores'];
    for (const store of stores) {
        const items = await getAllFromIndexedDB(store);
        for (const item of items) {
            await deleteFromIndexedDB(store, item.id);
        }
    }
    
    showToast('Todos os dados foram apagados!');
    loadConfigPage();
}



// ============================================
// UTILITÁRIOS
// ============================================

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// ============================================
// SERVICE WORKER - OFFLINE
// ============================================

// Sincronizar dados pendentes quando voltar online
window.addEventListener('online', async () => {
    console.log('⚡ Online - Sincronizando dados pendentes com Supabase...');
    if (isSupabaseConfigured()) {
        await sincronizarComSupabase();
        showToast('🔄 Conexão restabelecida! Sincronização Supabase concluída.');
    }
    updateConnectionStatus();
});

// ============================================
// FLUXO SIMPLIFICADO DE EQUIPAMENTOS
// ============================================

let selectedCategoryTypes = {};

function selectCategoryType(category, typeId) {
    const equipment = EQUIPMENT_TYPES[category].find(e => e.id === typeId);
    if (!equipment) return;
    
    selectedCategoryTypes[category] = equipment;
    
    document.getElementById('typeSearch' + capitalize(category)).style.display = 'none';
    
    const step2 = document.getElementById('cadastroSearch' + capitalize(category));
    step2.style.display = 'block';
    
    document.getElementById('selectedType' + capitalize(category)).textContent = 
        `${equipment.name} (${equipment.nr})`;
    
    loadCadastroSuggestions(category);
    
    document.querySelectorAll('.suggestions-list').forEach(el => el.classList.remove('show'));
}

function resetCategoryStep(category) {
    selectedCategoryTypes[category] = null;
    
    document.getElementById('cadastroSearch' + capitalize(category)).style.display = 'none';
    
    const step1 = document.getElementById('typeSearch' + capitalize(category));
    step1.style.display = 'block';
    
    document.getElementById('search' + capitalize(category)).value = '';
    document.getElementById('cadastroInput' + capitalize(category)).value = '';
}

function resetAllCategorySteps() {
    ['maquinas', 'veiculos', 'ferramentas'].forEach(cat => {
        resetCategoryStep(cat);
    });
}

async function loadCadastroSuggestions(category) {
    const equipment = selectedCategoryTypes[category];
    const cadastros = await getCadastrosByTipo(category);
    const container = document.getElementById('cadastroList' + capitalize(category));
    
    const filtrados = cadastros.filter(c => {
        if (!equipment) return true;
        if (!c.categoria) return true;
        const cat = c.categoria.toLowerCase();
        const eqId = equipment.id.toLowerCase();
        if ((cat === 'retroescavadeira' && eqId === 'escavadeira') || (cat === 'escavadeira' && eqId === 'retroescavadeira')) {
            return false;
        }
        return cat === eqId || cat.includes(eqId) || eqId.includes(cat);
    });
    
    if (filtrados.length === 0) {
        container.innerHTML = '<div style="font-size: 12px; color: var(--text-light); text-align: center; padding: 12px;">Nenhum equipamento cadastrado para este tipo</div>';
        return;
    }
    
    const seen = new Set();
    const filtradosUnicos = [];
    filtrados.forEach(c => {
        const key = (c.patrimonio || '').trim().toUpperCase();
        if (key && !seen.has(key)) {
            seen.add(key);
            filtradosUnicos.push(c);
        }
    });

    container.innerHTML = filtradosUnicos.map(c => `
        <div class="suggestion-item" onclick="selectCadastroFromSearch('${category}', '${c.patrimonio}')" 
             style="border: 1px solid var(--border); border-radius: 8px; margin-bottom: 6px;">
            <div class="item-info">
                <div class="item-name" style="font-size: 13px;">${c.patrimonio} - ${c.nome}</div>
                <div class="item-nr" style="font-size: 11px;">${c.empresa || 'Sem empresa'} ${c.placa ? '• Placa: ' + c.placa : ''}</div>
            </div>
            <span style="color: var(--text-light); font-size: 18px;">›</span>
        </div>
    `).join('');
}

async function filterCadastros(category, query) {
    const equipment = selectedCategoryTypes[category];
    const cadastros = await getCadastrosByTipo(category);
    const container = document.getElementById('cadastroList' + capitalize(category));
    
    const filtradosBase = cadastros.filter(c => {
        if (!equipment) return true;
        if (!c.categoria) return true;
        const cat = c.categoria.toLowerCase();
        const eqId = equipment.id.toLowerCase();
        if ((cat === 'retroescavadeira' && eqId === 'escavadeira') || (cat === 'escavadeira' && eqId === 'retroescavadeira')) {
            return false;
        }
        return cat === eqId || cat.includes(eqId) || eqId.includes(cat);
    });
    
    if (!query.trim()) {
        loadCadastroSuggestions(category);
        return;
    }
    
    const queryLower = query.toLowerCase();
    const filtered = filtradosBase.filter(item => 
        (item.patrimonio && item.patrimonio.toLowerCase().includes(queryLower)) ||
        (item.nome && item.nome.toLowerCase().includes(queryLower)) ||
        (item.empresa && item.empresa.toLowerCase().includes(queryLower)) ||
        (item.placa && item.placa.toLowerCase().includes(queryLower))
    );
    
    if (filtered.length === 0) {
        container.innerHTML = `<div style="font-size: 12px; color: var(--text-light); text-align: center; padding: 12px;">
            Nenhum resultado para "${query}"<br>
            <span style="font-size: 11px;">Clique em "Iniciar Checklist" para usar este patrimônio</span>
        </div>`;
        return;
    }
    
    const seen = new Set();
    const filteredUnique = [];
    filtered.forEach(c => {
        const key = (c.patrimonio || '').trim().toUpperCase();
        if (key && !seen.has(key)) {
            seen.add(key);
            filteredUnique.push(c);
        }
    });

    container.innerHTML = filteredUnique.map(c => `
        <div class="suggestion-item" onclick="selectCadastroFromSearch('${category}', '${c.patrimonio}')" 
             style="border: 1px solid var(--border); border-radius: 8px; margin-bottom: 6px;">
            <div class="item-info">
                <div class="item-name" style="font-size: 13px;">${c.patrimonio} - ${c.nome}</div>
                <div class="item-nr" style="font-size: 11px;">${c.empresa || 'Sem empresa'} ${c.placa ? '• Placa: ' + c.placa : ''}</div>
            </div>
            <span style="color: var(--text-light); font-size: 18px;">›</span>
        </div>
    `).join('');
}

function selectCadastroFromSearch(category, patrimonio) {
    const equipment = selectedCategoryTypes[category];
    if (!equipment) return;
    
    startChecklist(category, equipment.id);
    
    setTimeout(async () => {
        const select = document.getElementById('checklistPatrimonio');
        if (select) {
            select.value = patrimonio || '';
            await fillFromCadastro();
        }
    }, 100);
}

function startChecklistWithTypeInput(category) {
    const equipment = selectedCategoryTypes[category];
    if (!equipment) return;
    
    startChecklist(category, equipment.id);
}

var CHAVE_ABERTURA_CHECKLIST = 'checklist_campo_abertura';

function guardarAberturaChecklistDaUrl() {
    if (typeof lerParametrosAberturaChecklist !== 'function') return;
    const pedido = lerParametrosAberturaChecklist(window.location.search);
    if (!pedido) return;
    try {
        sessionStorage.setItem(CHAVE_ABERTURA_CHECKLIST, JSON.stringify(pedido));
    } catch (e) {}
    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
}

async function abrirChecklistGuardadoDoPainel() {
    let bruto = null;
    try { bruto = sessionStorage.getItem(CHAVE_ABERTURA_CHECKLIST); } catch (e) { return false; }
    if (!bruto) return false;
    if (!localStorage.getItem('active_session')) return false;

    let pedido = null;
    try { pedido = JSON.parse(bruto); } catch (e) {
        try { sessionStorage.removeItem(CHAVE_ABERTURA_CHECKLIST); } catch (err) {}
        return false;
    }

    let cadastros = [];
    try { cadastros = await getAllFromIndexedDB('cadastros'); } catch (e) { cadastros = []; }
    const alvo = String(pedido.patrimonio || '').trim().toUpperCase();
    const jaTem = (cadastros || []).some(c => String((c && (c.patrimonio || c.id)) || '').trim().toUpperCase() === alvo);
    if (!jaTem && navigator.onLine && typeof isSupabaseConfigured === 'function' && isSupabaseConfigured()) {
        try { await sincronizarComSupabase(true); } catch (e) {}
        try { cadastros = await getAllFromIndexedDB('cadastros'); } catch (e) {}
    }

    const resultado = (typeof validarAberturaChecklistCampo === 'function')
        ? validarAberturaChecklistCampo(pedido, cadastros, new Date())
        : { ok: false, mensagem: 'Não foi possível validar o checklist.' };
    try { sessionStorage.removeItem(CHAVE_ABERTURA_CHECKLIST); } catch (e) {}
    if (!resultado.ok) {
        showToast(resultado.mensagem || 'Não foi possível abrir o checklist.');
        return false;
    }
    return await startChecklistFromPending(resultado.patrimonio, resultado.data);
}

async function seguirParaHomeOuChecklistDoPainel() {
    try {
        const abriu = await abrirChecklistGuardadoDoPainel();
        if (abriu) return;
    } catch (e) {
        console.error('Erro ao abrir checklist vindo do painel:', e);
        try { sessionStorage.removeItem(CHAVE_ABERTURA_CHECKLIST); } catch (err) {}
        showToast('Não foi possível abrir o checklist indicado pelo painel.');
    }
    showPage('pageHome');
}

async function startChecklistFromPending(patrimonio, dataExplicita) {
    const cadastro = await getFromIndexedDB('cadastros', patrimonio);
    if (!cadastro) {
        showToast('Equipamento não encontrado');
        return false;
    }
    
    const tipo = cadastro.tipo;
    const categoria = cadastro.categoria;
    
    if (!tipo || !EQUIPMENT_TYPES[tipo]) {
        showToast('Tipo de equipamento inválido');
        return false;
    }
    
    const equipment = EQUIPMENT_TYPES[tipo].find(e => e.id === categoria);
    if (!equipment) {
        showToast('Categoria de equipamento não encontrada');
        return false;
    }
    
    currentEquipment = equipment;
    currentCadastro = cadastro;
    checklistData = {};
    clearReinspectionState();

    // Data vinda do painel (já validada) tem prioridade. Sem ela: mês passado = último
    // dia daquele mês; mês corrente = hoje em Brasília. O campo segue editável.
    let dataCampo = '';
    if (dataExplicita && typeof validarDataChecklistCampo === 'function') {
        const validada = validarDataChecklistCampo(dataExplicita, new Date());
        if (validada.ok) dataCampo = validada.iso;
    }
    document.getElementById('checklistDate').value = dataCampo || dataPadraoChecklist(
        chaveMesDoFiltro(reportFilter, reportMesReferencia, new Date()),
        new Date()
    );
    document.getElementById('checklistPatrimonio').value = cadastro.patrimonio || '';
    document.getElementById('checklistNome').value = cadastro.nome || equipment.name;
    document.getElementById('checklistEmpresa').value = cadastro.empresa || '';
    lockEquipmentFields(true);
    document.getElementById('checklistOperador').value = '';
    document.getElementById('checklistObservacoes').value = '';

    loadCadastroSelect(tipo);
    loadResponsavelSelect();
    clearSignature();
    clearSignatureResponsavel();
    renderChecklistItems(equipment, cadastro);
    
    setTimeout(() => {
        document.getElementById('checklistPatrimonio').value = cadastro.patrimonio || '';
    }, 50);
    
    currentStatusChecklist = null;
    document.querySelectorAll('#pageChecklistForm .status-btn').forEach(b => {
        b.classList.remove('selected');
        b.style.background = 'white';
    });
    document.getElementById('prazoAdequacao').style.display = 'none';
    
    showPage('pageChecklistForm');
    return true;
}

// ============================================
// QR CODE SCANNER (Camera API nativa + fallback imagem)
// ============================================

let currentQRCategory = null;
let qrStream = null;
let qrAnimFrame = null;

function openQRScanner(category) {
    currentQRCategory = category;
    const overlay = document.getElementById('qrModalOverlay');
    overlay.classList.add('show');
    
    const statusEl = document.getElementById('qr-status');
    const readerEl = document.getElementById('qr-reader');
    readerEl.innerHTML = '<video id="qr-video" style="display: none; width: 100%; border-radius: 8px;" playsinline autoplay muted></video>';
    
    const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    
    if (hasMediaDevices) {
        statusEl.textContent = 'Solicitando acesso à câmera...';
        navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: { ideal: 'environment' } } 
        }).then(stream => {
            qrStream = stream;
            const videoEl = document.getElementById('qr-video');
            videoEl.srcObject = stream;
            videoEl.style.display = 'block';
            videoEl.play();
            statusEl.textContent = 'Aponte para o QR Code';
            startQRDecode(videoEl);
        }).catch(err => {
            showQRFallback(statusEl, readerEl);
        });
    } else {
        showQRFallback(statusEl, readerEl);
    }
}

function showQRFallback(statusEl, readerEl) {
    statusEl.innerHTML = 'Câmera não disponível.<br>Selecione uma imagem com QR Code:';
    readerEl.innerHTML = `
        <div style="text-align: center; padding: 16px;">
            <input type="file" id="qrFileInput" accept="image/*" capture="environment" 
                   onchange="scanQRFromImage(this)" 
                   style="display: none;">
            <button onclick="document.getElementById('qrFileInput').click()" 
                    style="background: var(--primary); color: white; border: none; border-radius: 8px; padding: 12px 24px; font-size: 14px; cursor: pointer; width: 100%;">
                📷 Tirar Foto ou Escolher da Galeria
            </button>
        </div>
    `;
}

function scanQRFromImage(input) {
    if (!input.files || !input.files[0]) return;
    
    const file = input.files[0];
    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    document.getElementById('qr-status').textContent = 'Analisando imagem...';
    
    img.onload = function() {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        
        if (typeof jsQR !== 'undefined') {
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            if (code) {
                onQRScanSuccess(code.data);
                return;
            }
        }
        
        document.getElementById('qr-status').textContent = 'QR Code não encontrado na imagem. Tente outra foto.';
    };
    
    img.src = URL.createObjectURL(file);
}

function startQRDecode(videoEl) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    function decode() {
        if (!qrStream || videoEl.readyState < 2) {
            qrAnimFrame = requestAnimationFrame(decode);
            return;
        }
        
        canvas.width = videoEl.videoWidth;
        canvas.height = videoEl.videoHeight;
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        
        if (typeof jsQR !== 'undefined') {
            const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
            if (code) {
                onQRScanSuccess(code.data);
                return;
            }
        }
        
        qrAnimFrame = requestAnimationFrame(decode);
    }
    
    qrAnimFrame = requestAnimationFrame(decode);
}

function onQRScanSuccess(decodedText) {
    stopQRScanner();
    closeQRScanner();
    
    if (currentQRCategory === 'checklist') {
        selectPatrimonioByQR(decodedText);
    } else if (currentQRCategory === 'global') {
        iniciarChecklistPorQRGlobal(decodedText);
    } else if (currentQRCategory === 'extintor') {
        iniciarInspecaoPorQRExtintor(decodedText);
    } else if (currentQRCategory === 'colaborador-treinamento') {
        verTreinamentosColaborador(decodedText.trim());
    } else if (currentQRCategory === 'colaborador-epi') {
        abrirColaboradorEpi(decodedText.trim());
    } else {
        const input = document.getElementById('cadastroInput' + capitalize(currentQRCategory));
        if (input) {
            input.value = decodedText;
            filterCadastros(currentQRCategory, decodedText);
        }
        searchAndSelectCadastro(currentQRCategory, decodedText);
    }
}

async function iniciarChecklistPorQRGlobal(patrimonio) {
    const cadastros = await getAllFromIndexedDB('cadastros');
    const cadastro = cadastros.find(c => c.patrimonio && c.patrimonio.toLowerCase() === patrimonio.toLowerCase() && c.ativo !== false);
    
    if (cadastro) {
        const tipo = cadastro.tipo;
        const categoria = cadastro.categoria;
        
        if (tipo && categoria) {
            showToast('Equipamento: ' + (cadastro.nome || cadastro.patrimonio));
            startChecklist(tipo, categoria);
            await loadCadastroSelect(tipo);
            const selectPatr = document.getElementById('checklistPatrimonio');
            if (selectPatr) {
                selectPatr.value = cadastro.patrimonio || '';
                await fillFromCadastro();
            }
            showPage('pageChecklistForm');
        } else {
            showToast('Erro: Cadastro com tipo ou categoria incompletos.');
        }
    } else {
        showToast('Equipamento "' + patrimonio + '" não cadastrado no app.');
    }
}

async function selectPatrimonioByQR(patrimonio) {
    const select = document.getElementById('checklistPatrimonio');
    const options = Array.from(select.options);
    const match = options.find(o => o.value.toLowerCase() === patrimonio.toLowerCase());
    
    if (match) {
        select.value = match.value;
        fillFromCadastro();
        showToast('Equipamento encontrado: ' + match.textContent);
    } else {
        showToast('Equipamento "' + patrimonio + '" não encontrado nos cadastrados');
    }
}

function stopQRScanner() {
    if (qrAnimFrame) {
        cancelAnimationFrame(qrAnimFrame);
        qrAnimFrame = null;
    }
    if (qrStream) {
        qrStream.getTracks().forEach(t => t.stop());
        qrStream = null;
    }
}

function closeQRScanner() {
    stopQRScanner();
    document.getElementById('qrModalOverlay').classList.remove('show');
}

async function searchAndSelectCadastro(category, query) {
    const cadastros = await getCadastrosByTipo(category);
    const match = cadastros.find(c => 
        c.patrimonio && c.patrimonio.toLowerCase() === query.toLowerCase()
    );
    
    if (match) {
        selectCadastroFromSearch(category, match.patrimonio);
    }
}

document.addEventListener('click', (e) => {
    if (e.target.id === 'qrModalOverlay') {
        closeQRScanner();
    }
});

// ============================================
// AUTENTICAÇÃO E PERMISSÕES (LOGIN)
// ============================================

function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
        return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';
    var words = [];
    var asciiLength = ascii[lengthProperty];
    var hash = sha256Fallback.h = sha256Fallback.h || [];
    var k = sha256Fallback.k = sha256Fallback.k || [];
    var primeCounter = k[lengthProperty];
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
        if (!isComposite[candidate]) {
            for (i = 0; i < 313; i += candidate) {
                isComposite[i] = 1;
            }
            hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
            k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
        }
    }
    ascii += '\x80';
    while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
        j = ascii.charCodeAt(i);
        if (j >> 8) return '';
        words[i >> 2] |= j << ((3 - i) % 4 * 8);
    }
    words[words[lengthProperty]] = ((asciiLength * 8) / maxWord) | 0;
    words[words[lengthProperty]] = (asciiLength * 8);
    var h0 = hash[0], h1 = hash[1], h2 = hash[2], h3 = hash[3],
        h4 = hash[4], h5 = hash[5], h6 = hash[6], h7 = hash[7];
    for (i = 0; i < words[lengthProperty]; i += 16) {
        var w = words.slice(i, i + 16);
        var olda = h0, oldb = h1, oldc = h2, oldd = h3, olde = h4, oldf = h5, oldg = h6, oldh = h7;
        for (j = 0; j < 64; j++) {
            if (j >= 16) {
                var w15 = w[j - 15], w2 = w[j - 2];
                w[j] = (
                    (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                    w[j - 7] +
                    (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10)) +
                    w[j - 16]
                ) | 0;
            }
            var ch = (olde & oldf) ^ (~olde & oldg);
            var maj = (olda & oldb) ^ (olda & oldc) ^ (oldb & oldc);
            var temp1 = (oldh + (rightRotate(olde, 6) ^ rightRotate(olde, 11) ^ rightRotate(olde, 25)) + ch + k[j] + w[j]) | 0;
            var temp2 = ((rightRotate(olda, 2) ^ rightRotate(olda, 13) ^ rightRotate(olda, 22)) + maj) | 0;
            oldh = oldg;
            oldg = oldf;
            oldf = olde;
            olde = (oldd + temp1) | 0;
            oldd = oldc;
            oldc = oldb;
            oldb = olda;
            olda = (temp1 + temp2) | 0;
        }
        h0 = (h0 + olda) | 0;
        h1 = (h1 + oldb) | 0;
        h2 = (h2 + oldc) | 0;
        h3 = (h3 + oldd) | 0;
        h4 = (h4 + olde) | 0;
        h5 = (h5 + oldf) | 0;
        h6 = (h6 + oldg) | 0;
        h7 = (h7 + oldh) | 0;
    }
    var h = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (i = 0; i < 8; i++) {
        var word = h[i];
        result += ((word >>> 24) & 255).toString(16).padStart(2, '0') +
                  ((word >>> 16) & 255).toString(16).padStart(2, '0') +
                  ((word >>> 8) & 255).toString(16).padStart(2, '0') +
                  (word & 255).toString(16).padStart(2, '0');
    }
    return result;
}

async function sha256(message) {
    if (!message) return '';
    try {
        if (window.crypto && window.crypto.subtle) {
            const msgBuffer = new TextEncoder().encode(message);
            const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
            return hashHex;
        }
    } catch (e) {
        console.warn('Subtle crypto error, falling back to JS implementation:', e);
    }
    return sha256Fallback(message);
}

// A partir daqui o app usa bcrypt (via bcryptjs, carregado como qualquer outra lib de
// terceiro já usada no projeto - jsQR/Chart.js/jspdf) em vez de SHA-256 puro pra senha:
// SHA-256 sozinho é rápido demais (uma GPU decente testa bilhões de combinações por
// segundo) e sem sal, então duas contas com a mesma senha geram o mesmo hash e um vazamento
// de banco vira um ataque de força bruta trivial. bcrypt tem sal por linha (embutido no
// próprio hash) e um custo computacional ajustável de propósito, exatamente pra tornar
// esse tipo de ataque caro mesmo com hardware moderno.
//
// A conta em si nunca teve um passo de re-hash automático pra todo mundo de uma vez -
// não dá pra converter um hash SHA-256 existente pra bcrypt sem saber a senha em texto
// puro. O login do campo passou a ser só e-mail e senha no Supabase Auth.
function bcryptDisponivel() {
    return typeof dcodeIO !== 'undefined' && !!dcodeIO.bcrypt;
}

function hashSenhaBcrypt(senha) {
    return dcodeIO.bcrypt.hashSync(senha, 10);
}

// Compara uma senha digitada contra o hash cacheado localmente (login offline, sem
// round-trip pro servidor). Detecta o formato pelo mesmo prefixo "$2" usado no RPC -
// um aparelho que não fica online desde antes desta migração ainda pode ter um hash
// SHA-256 legado cacheado, então o fallback continua necessário aqui também até o
// próximo login online migrar esse cache específico.
async function compararSenhaComHash(senhaDigitada, hashArmazenado) {
    if (!hashArmazenado) return false;
    if (hashArmazenado.startsWith('$2')) {
        return bcryptDisponivel() && dcodeIO.bcrypt.compareSync(senhaDigitada, hashArmazenado);
    }
    return (await sha256(senhaDigitada)) === hashArmazenado;
}

async function cadastrarContaOnlineSupabase(payload) {
    if (!isSupabaseConfigured() || !navigator.onLine) return { success: false, offline: true };
    const token = (typeof window.authTokenCampo === 'function') ? await window.authTokenCampo() : '';
    if (!token) return { success: false, error: 'Entre com e-mail e senha para sincronizar o cadastro.' };
    const url = getSupabaseUrl() + '/rest/v1/rpc/cadastrar_conta';
    const key = getSupabaseKey();
    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'apikey': key,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_nome: payload.nome,
                p_email: payload.email,
                p_matricula: payload.matricula,
                p_funcao: payload.funcao,
                p_setor: payload.setor,
                p_senha: payload.senha
            })
        });
        if (res.status === 200) return { success: true };
        const errBody = await res.json().catch(() => ({}));
        return { success: false, error: errBody.message || `HTTP ${res.status}` };
    } catch (e) {
        console.error('Erro ao cadastrar conta online via RPC:', e);
        return { success: false, error: e.message };
    }
}

async function alterarNivelAcessoOnlineSupabase(targetId, novoNivel) {
    if (!isSupabaseConfigured() || !navigator.onLine) return { success: false, offline: true };
    const sessionStr = localStorage.getItem('active_session');
    if (!sessionStr) return { success: false, error: 'Sessão não encontrada' };
    const session = JSON.parse(sessionStr);
    if (!session || String(session.role || '') !== 'Admin') {
        return { success: false, error: 'Somente administrador autenticado pode alterar o nível de acesso.' };
    }
    const token = (typeof window.authTokenCampo === 'function') ? await window.authTokenCampo() : '';
    if (!token) return { success: false, error: 'Sessão de e-mail expirada. Entre de novo para alterar o nível de acesso.' };

    const url = getSupabaseUrl() + '/rest/v1/colaboradores_checklist?id=eq.' + encodeURIComponent(String(targetId || '').trim());
    const key = getSupabaseKey();
    try {
        const res = await fetch(url, {
            method: 'PATCH',
            headers: {
                'apikey': key,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({ nivel_acesso: novoNivel })
        });
        if (!res.ok) return { success: false, error: `HTTP ${res.status}` };
        const linhas = await res.json().catch(() => null);
        if (!Array.isArray(linhas) || linhas.length === 0) {
            return { success: false, error: 'O nível de acesso não foi atualizado no servidor.' };
        }
        return { success: true };
    } catch (e) {
        console.error('Erro ao alterar nível de acesso com a sessão Auth:', e);
        return { success: false, error: e.message };
    }
}

async function buscarColaboradorOnline(loginVal, authUserId, estadoConsulta) {
    if (!isSupabaseConfigured()) return null;
    const loginUpper = String(loginVal || '').toUpperCase();
    const loginLower = String(loginVal || '').toLowerCase();
    const marcar = (chave) => { if (estadoConsulta) estadoConsulta[chave] = true; };
    try {
        if (authUserId) {
            const resUid = await supabaseFetch('colaboradores_checklist', {
                query: `?select=id,nome,funcao,setor,empresa,matricula,validade_aso,ativo,nivel_acesso,email,created_at,auth_user_id&auth_user_id=eq.${encodeURIComponent(authUserId)}`
            });
            if (resUid.success && Array.isArray(resUid.data) && resUid.data.length === 1) {
                const appUid = converterParaAppFromSupabase('colaboradores_checklist', resUid.data[0]);
                if (appUid && appUid.id) {
                    if (!appUid.senha) {
                        const localUid = await getFromIndexedDB('colaboradores', appUid.id);
                        if (localUid && localUid.senha) appUid.senha = localUid.senha;
                    }
                    await saveToIndexedDB('colaboradores', appUid, true);
                    marcar('concluida');
                    return appUid;
                }
            }
            if (resUid.success && Array.isArray(resUid.data) && resUid.data.length > 1) {
                marcar('concluida');
                marcar('recusado');
                return null;
            }
        }
        const res = await supabaseFetch('colaboradores_checklist', {
            // 'senha' foi bloqueada para SELECT direto via API por segurança; selecionamos as demais colunas.
            query: `?select=id,nome,funcao,setor,empresa,matricula,validade_aso,ativo,nivel_acesso,email,created_at,auth_user_id&or=(matricula.eq.${encodeURIComponent(loginUpper)},email.ilike.${encodeURIComponent(String(loginLower).replace(/%/g, '\\%').replace(/_/g, '\\_'))})`
        });
        if (!res.success) return null;
        marcar('concluida');
        if (Array.isArray(res.data) && res.data.length > 0) {
            const emailBusca = String(loginVal || '').trim().toLowerCase();
            const row = res.data.find(r => String(r.email || '').trim().toLowerCase() === emailBusca)
                || (res.data.length === 1 ? res.data[0] : null);
            if (!row) return null;
            if (authUserId && row.auth_user_id && String(row.auth_user_id) !== String(authUserId)) {
                marcar('recusado');
                return null;
            }
            const appObj = converterParaAppFromSupabase('colaboradores_checklist', row);
            if (appObj && appObj.id) {
                if (!appObj.senha) {
                    // Preserva o hash de senha já em cache local (necessário para login offline)
                    const local = await getFromIndexedDB('colaboradores', appObj.id);
                    if (local && local.senha) appObj.senha = local.senha;
                }
                await saveToIndexedDB('colaboradores', appObj, true);
                return appObj;
            }
        }
    } catch (e) {
        console.error('Erro ao buscar colaborador online:', e);
    }
    return null;
}

async function realizarLogin() {
    if (typeof window.realizarLoginAuthCampo === 'function') {
        await window.realizarLoginAuthCampo();
        return;
    }
    const errorDiv = document.getElementById('loginError');
    if (errorDiv) {
        errorDiv.style.color = '#ff7675';
        errorDiv.textContent = '❌ Autenticação indisponível neste aparelho. Reconecte e tente de novo.';
        errorDiv.style.display = 'block';
    }
}

async function realizarCadastroConta() {
    showSignUpError('❌ O autocadastro foi desativado. Peça ao administrador para liberar o acesso.');
    showPage('pageLogin');
    return;
    const nome = document.getElementById('signUpNome').value.trim();
    const email = document.getElementById('signUpEmail').value.trim();
    const matricula = document.getElementById('signUpMatricula').value.trim();
    const funcao = document.getElementById('signUpFuncao').value.trim();
    const setor = document.getElementById('signUpSetor').value.trim() || 'Geral';
    const senha = document.getElementById('signUpSenha').value;
    const senhaConfirm = document.getElementById('signUpSenhaConfirm').value;
    const errorEl = document.getElementById('signUpError');
    
    if (errorEl) errorEl.style.display = 'none';

    if (!nome || !email || !matricula || !funcao || !senha) {
        showSignUpError('❌ Por favor, preencha todos os campos obrigatórios (*).');
        return;
    }

    if (senha !== senhaConfirm) {
        showSignUpError('❌ As senhas não conferem.');
        return;
    }

    if (senha.length < 4) {
        showSignUpError('❌ A senha deve conter pelo menos 4 caracteres.');
        return;
    }

    if (!email.includes('@') || !email.includes('.')) {
        showSignUpError('❌ Por favor, insira um e-mail válido.');
        return;
    }

    const matriculaNorm = matricula.toUpperCase();
    const emailNorm = email.toLowerCase();

    try {
        const colaboradores = await getAllFromIndexedDB('colaboradores');
        let colabObj = null;
        
        const dupMatricula = colaboradores.find(c => String(c.matricula || '').trim().toUpperCase() === matriculaNorm);
        if (dupMatricula && dupMatricula.ativo !== false && dupMatricula.ativo !== 'Não') {
            if (dupMatricula.senha) {
                showSignUpError('⚠️ Já existe um colaborador ativo com esta Matrícula.');
                return;
            }
            // Se já existe mas não tem senha, a gente atualiza os campos e ativa a senha
            colabObj = {
                ...dupMatricula,
                nome: nome,
                email: emailNorm,
                funcao: funcao.toUpperCase(),
                setor: setor.toUpperCase(),
                senha: '', // Será preenchido abaixo com o hash
                synced: false,
                timestamp: new Date().toISOString()
            };
        }

        const dupEmail = colaboradores.find(c => String(c.email || '').trim().toLowerCase() === emailNorm);
        if (dupEmail && dupEmail.id !== matriculaNorm && dupEmail.ativo !== false && dupEmail.ativo !== 'Não') {
            showSignUpError('⚠️ Já existe um colaborador ativo com este E-mail.');
            return;
        }

        // Hash calculado aqui no aparelho (bcrypt, não SHA-256) porque o cadastro precisa
        // funcionar mesmo offline - sem round-trip pro servidor não tem como pedir pro
        // Postgres calcular o hash na hora, então o mesmo valor serve tanto pro login
        // offline imediato quanto pro envio posterior via cadastrarContaOnlineSupabase
        // (que reconhece um hash bcrypt já pronto e grava sem recalcular).
        if (!bcryptDisponivel()) {
            showSignUpError('❌ Não foi possível preparar o cadastro (biblioteca de segurança não carregada). Verifique sua conexão e tente novamente.');
            return;
        }
        const hash = hashSenhaBcrypt(senha);

        if (colabObj) {
            colabObj.senha = hash;
        } else {
            colabObj = {
                id: matriculaNorm,
                nome: nome,
                email: emailNorm,
                matricula: matriculaNorm,
                funcao: funcao.toUpperCase(),
                setor: setor.toUpperCase(),
                empresa: '',
                aso: '',
                senha: hash,
                nivelAcesso: 'Tecnico',
                ativo: true,
                synced: false,
                timestamp: new Date().toISOString()
            };
        }

        // A senha é sincronizada via RPC segura (cadastrar_conta), não pelo sync genérico
        // (a coluna 'senha' foi bloqueada para escrita direta via API por segurança).
        const rpcRes = await cadastrarContaOnlineSupabase({
            nome: colabObj.nome,
            email: colabObj.email,
            matricula: colabObj.matricula,
            funcao: colabObj.funcao,
            setor: colabObj.setor,
            senha: colabObj.senha
        });
        if (!rpcRes.success) {
            console.warn('Falha ao sincronizar senha do cadastro via RPC, será tentado novamente ao reconectar:', rpcRes.error);
            colabObj.senhaPendenteSync = true;
        }
        await saveToIndexedDB('colaboradores', colabObj);
        showToast('🎉 Conta criada com sucesso! Faça login.');

        // Limpar inputs
        document.getElementById('signUpNome').value = '';
        document.getElementById('signUpEmail').value = '';
        document.getElementById('signUpMatricula').value = '';
        document.getElementById('signUpFuncao').value = '';
        document.getElementById('signUpSetor').value = '';
        document.getElementById('signUpSenha').value = '';
        document.getElementById('signUpSenhaConfirm').value = '';

        // Sincronizar demais campos (nome, email, funcao...) em background
        sincronizarItemIndividualSupabase('colaboradores', colabObj).catch(err => console.error('Erro no sync do cadastro:', err));

        // Redirecionar para login
        setTimeout(() => {
            showPage('pageLogin');
        }, 1000);

    } catch (err) {
        console.error('Erro ao realizar cadastro:', err);
        showSignUpError('❌ Erro interno ao cadastrar. Tente novamente.');
    }
}

function showSignUpError(msg) {
    const errorEl = document.getElementById('signUpError');
    if (errorEl) {
        errorEl.textContent = msg;
        errorEl.style.display = 'block';
    }
}

async function chamarEdgeFunction(nome, payload) {
    const url = `${getSupabaseUrl()}/functions/v1/${nome}`;
    const res = await fetch(url, {
        method: 'POST',
        headers: Object.assign(
            { 'Content-Type': 'application/json' },
            (typeof window.cabecalhosSupabaseCampo === 'function')
                ? await window.cabecalhosSupabaseCampo()
                : { 'apikey': getSupabaseKey(), 'Authorization': `Bearer ${(typeof window.authTokenCampo === 'function' ? await window.authTokenCampo() : '')}` }
        ),
        body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, ...data };
}

async function solicitarCodigoRecuperacao() {
    const matricula = document.getElementById('recoverMatricula').value.trim();
    const errorEl = document.getElementById('recoverError');

    if (errorEl) errorEl.style.display = 'none';

    if (!matricula) {
        showRecoverError('❌ Preencha a Matrícula ou E-mail.');
        return;
    }

    if (!navigator.onLine) {
        showRecoverError('⚠️ Você está offline. A recuperação exige conexão com a internet.');
        return;
    }

    if (!isSupabaseConfigured()) {
        showRecoverError('❌ Supabase não configurado. Entre em contato com o suporte.');
        return;
    }

    showToast('Enviando código...');

    try {
        const res = await chamarEdgeFunction('solicitar-recuperacao-senha', { login: matricula });

        if (res.ok && res.success) {
            showToast('✅ Se os dados estiverem corretos, um código chegará no seu e-mail em instantes.');
            document.getElementById('recoverStep1').style.display = 'none';
            document.getElementById('recoverStep2').style.display = 'flex';
        } else {
            showRecoverError('❌ ' + (res.error || 'Falha ao solicitar o código.'));
        }
    } catch (err) {
        console.error('Erro na solicitação de recuperação:', err);
        showRecoverError('❌ Falha na conexão com o servidor.');
    }
}

async function redefinirSenhaComCodigo() {
    const matricula = document.getElementById('recoverMatricula').value.trim();
    const code = document.getElementById('recoverCode').value.trim();
    const newSenha = document.getElementById('recoverNewSenha').value;
    const newSenhaConfirm = document.getElementById('recoverNewSenhaConfirm').value;

    if (!matricula || !code || !newSenha) {
        showRecoverError('❌ Preencha todos os campos.');
        return;
    }

    if (newSenha !== newSenhaConfirm) {
        showRecoverError('❌ As senhas não conferem.');
        return;
    }

    if (newSenha.length < 4) {
        showRecoverError('❌ A senha deve ter pelo menos 4 caracteres.');
        return;
    }

    if (!navigator.onLine) {
        showRecoverError('⚠️ Você está offline. A redefinição exige conexão com a internet.');
        return;
    }

    if (!isSupabaseConfigured()) {
        showRecoverError('❌ Supabase não configurado.');
        return;
    }

    showToast('Redefinindo senha...');

    try {
        // Senha em texto puro (protegida pelo HTTPS da chamada) - é a Edge Function, com a
        // chave service_role, quem calcula o hash bcrypt de verdade no servidor.
        const res = await chamarEdgeFunction('confirmar-recuperacao-senha', {
            login: matricula,
            otp: code,
            nova_senha: newSenha
        });

        if (res.ok && res.success) {
            // Atualiza o hash em cache local (se esse aparelho já tinha esse colaborador
            // salvo) pra permitir login offline com a senha nova sem precisar de outro
            // login online primeiro só pra sincronizar o hash de volta.
            if (res.novo_hash) {
                try {
                    const matriculaUpper = matricula.toUpperCase();
                    const matriculaLower = matricula.toLowerCase();
                    const colaboradoresLocais = await getAllFromIndexedDB('colaboradores');
                    const local = colaboradoresLocais.find(c =>
                        String(c.matricula || c.id || '').trim().toUpperCase() === matriculaUpper ||
                        String(c.email || '').trim().toLowerCase() === matriculaLower);
                    if (local) {
                        local.senha = res.novo_hash;
                        await saveToIndexedDB('colaboradores', local, true);
                    }
                } catch (cacheErr) {
                    console.warn('Não foi possível atualizar o hash local após redefinir senha:', cacheErr);
                }
            }
            showToast('✅ Senha redefinida com sucesso!');
            setTimeout(() => {
                cancelarRecuperacao();
                showPage('pageLogin');
            }, 1500);
        } else {
            showRecoverError('❌ ' + (res.error || 'Não foi possível redefinir a senha.'));
        }
    } catch (err) {
        console.error('Erro na redefinição de senha:', err);
        showRecoverError('❌ Falha ao conectar ao servidor.');
    }
}

function showRecoverError(msg) {
    const errorEl = document.getElementById('recoverError');
    if (errorEl) {
        errorEl.textContent = msg;
        errorEl.style.display = 'block';
    }
}

function cancelarRecuperacao() {
    document.getElementById('recoverMatricula').value = '';
    document.getElementById('recoverCode').value = '';
    document.getElementById('recoverNewSenha').value = '';
    document.getElementById('recoverNewSenhaConfirm').value = '';
    
    document.getElementById('recoverStep1').style.display = 'flex';
    document.getElementById('recoverStep2').style.display = 'none';
    
    const errorEl = document.getElementById('recoverError');
    if (errorEl) errorEl.style.display = 'none';
    
    showPage('pageLogin');
}

async function realizarLogout() {
    if (confirm('Deseja realmente sair da sua conta?')) {
        localStorage.removeItem('active_session');
        if (typeof window.encerrarSessaoAuthCampo === 'function') {
            await window.encerrarSessaoAuthCampo();
        }
        updateNavigationForRole(null);
        updateWelcomeBanner();
        if (typeof window.atualizarAvisoSessaoAuthCampo === 'function') window.atualizarAvisoSessaoAuthCampo();
        showPage('pageLogin');
        showToast('Sessão encerrada.');
    }
}

function toggleLoginPassword() {
    const input = document.getElementById('loginSenhaAuth');
    if (input) input.type = input.type === 'password' ? 'text' : 'password';
}

function normalizarNivelAcesso(val) {
    if (!val) return 'Tecnico';
    const str = String(val).trim().toLowerCase();
    if (str.includes('admin')) return 'Admin';
    return 'Tecnico';
}

function updateNavigationForRole(role) {
    const navCadastro = document.getElementById('navCadastro');
    const navConfig = document.getElementById('navConfig');
    const btnHomeCadastro = document.getElementById('btnHomeCadastro');
    const btnNovoExtintor = document.getElementById('btnNovoExtintor');
    const logoutBtn = document.getElementById('logoutBtn');

    const normRole = normalizarNivelAcesso(role);

    if (normRole === 'Admin') {
        if (navCadastro) navCadastro.style.display = 'inline-flex';
        if (navConfig) navConfig.style.display = 'inline-flex';
        if (btnHomeCadastro) btnHomeCadastro.style.display = 'flex';
        if (btnNovoExtintor) btnNovoExtintor.style.display = 'inline-flex';
    } else if (role) {
        if (navCadastro) navCadastro.style.display = 'none';
        if (navConfig) navConfig.style.display = 'none';
        if (btnHomeCadastro) btnHomeCadastro.style.display = 'none';
        if (btnNovoExtintor) btnNovoExtintor.style.display = 'none';
    } else {
        // Ninguém logado (ou deslogando)
        if (navCadastro) navCadastro.style.display = 'none';
        if (navConfig) navConfig.style.display = 'none';
        if (btnHomeCadastro) btnHomeCadastro.style.display = 'none';
        if (btnNovoExtintor) btnNovoExtintor.style.display = 'none';
    }
    
    // Exibir/ocultar botão de logout no header
    if (logoutBtn) {
        logoutBtn.style.display = role ? 'flex' : 'none';
    }
}

function updateWelcomeBanner() {
    const sessionStr = localStorage.getItem('active_session');
    const welcomeBanner = document.getElementById('welcomeBanner');
    const welcomeUser = document.getElementById('welcomeUser');
    const welcomeRoleBadge = document.getElementById('welcomeRoleBadge');
    
    if (sessionStr) {
        try {
            const session = JSON.parse(sessionStr);
            const normRole = normalizarNivelAcesso(session.role);
            if (welcomeUser) welcomeUser.textContent = session.nome || 'Usuário';
            if (welcomeRoleBadge) {
                welcomeRoleBadge.textContent = normRole === 'Admin' ? 'ADMINISTRADOR' : 'TÉCNICO';
                welcomeRoleBadge.style.background = normRole === 'Admin' ? 'rgba(231, 76, 60, 0.25)' : 'rgba(255, 255, 255, 0.2)';
                welcomeRoleBadge.style.color = normRole === 'Admin' ? '#ff7675' : 'white';
            }
            if (welcomeBanner) welcomeBanner.style.display = 'flex';
        } catch (e) {
            if (welcomeBanner) welcomeBanner.style.display = 'none';
        }
    } else {
        if (welcomeBanner) welcomeBanner.style.display = 'none';
    }
}

async function forcarAtualizacaoAcessoSessao() {
    showToast('🔄 Verificando permissões no Supabase...');
    if (!navigator.onLine || !isSupabaseConfigured()) {
        showToast('⚠️ Você está offline ou o Supabase não está configurado.');
        return;
    }

    try {
        const sessionStr = localStorage.getItem('active_session');
        if (!sessionStr) return;
        const session = JSON.parse(sessionStr);
        const matricula = session.matricula || session.id;
        if (matricula) {
            const onlineColab = await buscarColaboradorOnline(matricula);
            if (onlineColab) {
                await saveToIndexedDB('colaboradores', onlineColab, true);
                await verificarEAtualizarPapelSessao();
                const updatedSessionStr = localStorage.getItem('active_session');
                const updatedSession = JSON.parse(updatedSessionStr);
                const roleNorm = normalizarNivelAcesso(updatedSession.role);
                showToast(`✅ Permissões atualizadas! Seu nível atual: ${roleNorm === 'Admin' ? 'ADMINISTRADOR' : 'TÉCNICO'}`);
            } else {
                showToast('❌ Colaborador não encontrado no Supabase.');
            }
        }
    } catch (e) {
        console.error('Erro ao forçar atualização de acesso:', e);
        showToast('❌ Falha ao conectar ao Supabase.');
    }
}

async function verificarEAtualizarPapelSessao() {
    const sessionStr = localStorage.getItem('active_session');
    if (!sessionStr) return;
    try {
        const session = JSON.parse(sessionStr);
        const sessMat = String(session.matricula || '').trim().toUpperCase();
        const sessNome = String(session.nome || '').trim().toUpperCase();

        // Tentar baixar colaborador mais recente do Supabase antes da verificação
        if (navigator.onLine && isSupabaseConfigured()) {
            try {
                const matricula = session.matricula || session.id;
                if (matricula) {
                    const onlineColab = await buscarColaboradorOnline(matricula);
                    if (onlineColab) {
                        await saveToIndexedDB('colaboradores', onlineColab, true);
                    }
                }
            } catch (netErr) {
                console.warn('Erro ao checar papel online no Supabase:', netErr);
            }
        }

        const colaboradores = await getAllFromIndexedDB('colaboradores');
        let colab = colaboradores.find(c => String(c.matricula || c.id || '').trim().toUpperCase() === sessMat);
        if (!colab && sessNome) {
            colab = colaboradores.find(c => String(c.nome || '').trim().toUpperCase() === sessNome);
        }

        if (colab) {
            const targetRole = normalizarNivelAcesso(colab.nivelAcesso);
            const currentRole = normalizarNivelAcesso(session.role);
            
            let changed = false;
            if (targetRole !== currentRole) {
                console.log('Atualizando papel da sessão de', session.role, 'para', targetRole);
                session.role = targetRole;
                changed = true;
            }
            if (colab.nome && colab.nome !== session.nome) {
                session.nome = colab.nome;
                changed = true;
            }
            if (changed || targetRole === 'Admin') {
                session.role = targetRole;
                localStorage.setItem('active_session', JSON.stringify(session));
                updateNavigationForRole(session.role);
                updateWelcomeBanner();
                if (changed) {
                    showToast('🔑 Seu nível de acesso foi atualizado para ' + (targetRole === 'Admin' ? 'ADMINISTRADOR' : 'TÉCNICO') + '!');
                }
            }
        }
    } catch (e) {
        console.error('Erro ao verificar papel da sessao:', e);
    }
}

function obterIconeFallback(idEquipamento) {
    const norm = String(idEquipamento || '').trim().toLowerCase();
    const fallbacks = {
        'trator_esteira': '🚜',
        'trator_esteiras': '🚜',
        'trator_agricola': '🌾',
        'trator_agrícola': '🌾',
        'trator_pneu': '🌾',
        'escavadeira': '⛏️',
        'escavadeira_hidraulica': '⛏️',
        'escavadeira_hidráulica': '⛏️',
        'retroescavadeira': '🏗️',
        'retro': '🏗️',
        'rolo': '⚙️',
        'rolo_compactador': '⚙️',
        'gerador': '⚡',
        'betoneira': '🪣',
        'betoneira_eletrica': '🪣',
        'betoneira_elétrica': '🪣',
        'embarcacao': '🚢',
        'embarcação': '🚢',
        'minicarregadeira': '🔧',
        'mini_carregadeira': '🔧',
        'bobcat': '🔧',
        'bomba': '💧',
        'bomba_estacionaria': '💧',
        'bomba_estacionária': '💧',
        'motoniveladora': '🚜',
        'patrol': '🚜',
        'pcarregadeira': '🚛',
        'pa_carregadeira': '🚛',
        'pá_carregadeira': '🚛',
        'plataforma': '🪜',
        'plataforma_elevatoria': '🪜',
        'plataforma_elevatória': '🪜',
        'sondagem': '🔩',
        'equipamento_sondagem': '🔩',
        'veiculos_leves': '🚗',
        'veículos_leves': '🚗',
        'van': '🚐',
        'ambulancia': '🚑',
        'ambulância': '🚑',
        'onibus': '🚌',
        'ônibus': '🚌',
        'caminhao_cabinado': '🚛',
        'caminhão_cabinado': '🚛',
        'caminhao_munk': '🚛',
        'caminhão_munk': '🚛',
        'caminhao_munck': '🚛',
        'caminhão_munck': '🚛',
        'caminhao_comboio': '🚛',
        'caminhão_comboio': '🚛',
        'caminhao_pipa': '🚛',
        'caminhão_pipa': '🚛',
        'caminhao_basculante': '🚛',
        'caminhão_basculante': '🚛'
    };
    return fallbacks[norm] || '📦';
}