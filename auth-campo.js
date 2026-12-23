// ============================================
// AUTH DO APP DE CAMPO — Etapa C1 (convivência curta)
// Login novo: e-mail + senha no Supabase Auth.
// Login legado (matrícula / verificar_login) permanece só como ponte temporária.
// A sessão Auth do campo usa chave própria, isolada do painel.
// ============================================

var CHAVE_AUTH_CAMPO = 'sb-campo-auth-token';
var CHAVE_SESSAO_CAMPO = 'active_session';
var sbAuthCampo = null;
var recuperacaoSenhaAuthCampoPendente = false;
var recuperacaoSenhaAuthCampoAtiva = false;
var observacaoAuthCampoIniciada = false;
var syncCampoPausadaPorAuth = false;
var modoLoginCampoAtual = 'auth';
var promessaAuthCampoPronta = null;

function urlCampoContemRecuperacaoSenhaAuth() {
    try {
        const href = String((typeof window !== 'undefined' && window.location && window.location.href) || '');
        return /(?:^|[?#&])type=recovery(?:&|$)/.test(href);
    } catch (_) {
        return false;
    }
}

recuperacaoSenhaAuthCampoPendente = urlCampoContemRecuperacaoSenhaAuth();
recuperacaoSenhaAuthCampoAtiva = recuperacaoSenhaAuthCampoPendente;

function urlRetornoRecuperacaoSenhaAuthCampo() {
    try {
        if (typeof window !== 'undefined' && window.location && window.location.origin) {
            const path = window.location.pathname || '/';
            if (path.indexOf('/dashboard') === 0) {
                return window.location.origin + '/';
            }
            return window.location.origin + (path.endsWith('/') || path.endsWith('.html') ? path : path);
        }
    } catch (_) { /* usa o endereço oficial abaixo */ }
    return 'https://app-checklist-seguranca.vercel.app/';
}

function obterClienteAuthCampo() {
    if (sbAuthCampo) return sbAuthCampo;
    if (typeof supabase === 'undefined' || !supabase || typeof supabase.createClient !== 'function') {
        return null;
    }
    const url = (typeof getSupabaseUrl === 'function') ? getSupabaseUrl() : '';
    const key = (typeof getSupabaseKey === 'function') ? getSupabaseKey() : '';
    if (!url || !key) return null;
    sbAuthCampo = supabase.createClient(url, key, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: CHAVE_AUTH_CAMPO
        }
    });
    try {
        sbAuthCampo.auth.onAuthStateChange(function (evento) {
            if (evento === 'PASSWORD_RECOVERY') {
                recuperacaoSenhaAuthCampoAtiva = true;
                recuperacaoSenhaAuthCampoPendente = true;
                window.recuperacaoSenhaAuthCampoAtiva = true;
                window.recuperacaoSenhaAuthCampoPendente = true;
                if (typeof aplicarPausaRecuperacaoSenhaAuthCampo === 'function') {
                    aplicarPausaRecuperacaoSenhaAuthCampo();
                }
            }
            if (evento === 'TOKEN_REFRESHED') {
                syncCampoPausadaPorAuth = false;
            }
            if (evento === 'SIGNED_OUT' && !recuperacaoSenhaAuthCampoAtiva) {
                const sessao = sessaoVisualCampoAtual();
                if (sessao && sessao.auth_user_id) {
                    syncCampoPausadaPorAuth = true;
                    if (typeof atualizarAvisoSessaoAuthCampo === 'function') atualizarAvisoSessaoAuthCampo();
                }
            }
        });
        observacaoAuthCampoIniciada = true;
    } catch (_) { /* cliente Auth indisponível nesta carga */ }
    return sbAuthCampo;
}

function sessaoVisualCampoAtual() {
    try {
        const raw = localStorage.getItem(CHAVE_SESSAO_CAMPO);
        if (!raw) return null;
        const session = JSON.parse(raw);
        return (session && (session.matricula || session.nome)) ? session : null;
    } catch (_) {
        return null;
    }
}

function gravarSessaoVisualCampo(session) {
    localStorage.setItem(CHAVE_SESSAO_CAMPO, JSON.stringify(session));
}

async function sessaoAuthCampoConfirmada() {
    try {
        const cliente = obterClienteAuthCampo();
        if (!cliente) return false;
        const { data } = await cliente.auth.getSession();
        return !!(data && data.session && data.session.access_token && data.session.user && data.session.user.id);
    } catch (_) {
        return false;
    }
}

async function obterSessaoAuthCampo() {
    try {
        const cliente = obterClienteAuthCampo();
        if (!cliente) return null;
        const { data } = await cliente.auth.getSession();
        return (data && data.session) ? data.session : null;
    } catch (_) {
        return null;
    }
}

// JWT do usuário autenticado, quando houver sessão Auth ativa.
// Sem sessão Auth, devolve a anon key só durante a convivência C1.
async function authTokenCampo() {
    try {
        if (recuperacaoSenhaAuthCampoAtiva) {
            return (typeof getSupabaseKey === 'function') ? getSupabaseKey() : '';
        }
        const sessao = await obterSessaoAuthCampo();
        if (sessao && sessao.access_token) return sessao.access_token;
    } catch (_) { /* cai no fallback de convivência */ }
    return (typeof getSupabaseKey === 'function') ? getSupabaseKey() : '';
}

async function cabecalhosSupabaseCampo(extras) {
    const key = (typeof getSupabaseKey === 'function') ? getSupabaseKey() : '';
    const token = await authTokenCampo();
    return Object.assign({
        apikey: key,
        Authorization: 'Bearer ' + token
    }, extras || {});
}

function marcarPausaSyncPorAuthCampo(pausar) {
    syncCampoPausadaPorAuth = !!pausar;
    if (typeof atualizarAvisoSessaoAuthCampo === 'function') atualizarAvisoSessaoAuthCampo();
}

// Espera a sessão visual e, se o login foi Auth, a renovação do JWT.
// Nunca apaga a fila offline. Sem sessão válida, só pausa o envio.
async function garantirSessaoParaSincronizarCampo() {
    if (recuperacaoSenhaAuthCampoAtiva || recuperacaoSenhaAuthCampoPendente) {
        return { ok: false, motivo: 'recuperacao' };
    }
    const sessaoVisual = sessaoVisualCampoAtual();
    if (!sessaoVisual) {
        return { ok: false, motivo: 'sem_login' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, motivo: 'offline' };
    }

    const cliente = obterClienteAuthCampo();
    if (sessaoVisual.auth_user_id) {
        if (!cliente) {
            marcarPausaSyncPorAuthCampo(true);
            return { ok: false, motivo: 'auth_indisponivel', pedirRelogin: true };
        }
        let sessaoAuth = await obterSessaoAuthCampo();
        if (!sessaoAuth || !sessaoAuth.access_token) {
            try {
                const renovada = await cliente.auth.refreshSession();
                sessaoAuth = renovada && renovada.data ? renovada.data.session : null;
            } catch (_) {
                sessaoAuth = null;
            }
        }
        if (!sessaoAuth || !sessaoAuth.access_token) {
            marcarPausaSyncPorAuthCampo(true);
            return { ok: false, motivo: 'auth_expirada', pedirRelogin: true };
        }
        marcarPausaSyncPorAuthCampo(false);
        return { ok: true, modo: 'auth', token: sessaoAuth.access_token };
    }

    // Convivência C1: sessão legado ainda sincroniza, com aviso para migrar ao Auth.
    marcarPausaSyncPorAuthCampo(false);
    return { ok: true, modo: 'legado' };
}

async function inicializarAuthCampo() {
    if (promessaAuthCampoPronta) return promessaAuthCampoPronta;
    promessaAuthCampoPronta = (async () => {
        obterClienteAuthCampo();
        if (recuperacaoSenhaAuthCampoPendente || urlCampoContemRecuperacaoSenhaAuth()) {
            aplicarPausaRecuperacaoSenhaAuthCampo();
            await confirmarOuInvalidarLinkRecuperacaoCampo();
        }
        if (sessaoVisualCampoAtual() && sessaoVisualCampoAtual().auth_user_id) {
            await garantirSessaoParaSincronizarCampo();
        }
        if (typeof atualizarAvisoSessaoAuthCampo === 'function') atualizarAvisoSessaoAuthCampo();
        return true;
    })();
    return promessaAuthCampoPronta;
}

function aplicarPausaRecuperacaoSenhaAuthCampo() {
    recuperacaoSenhaAuthCampoAtiva = true;
    recuperacaoSenhaAuthCampoPendente = true;
    window.recuperacaoSenhaAuthCampoAtiva = true;
    window.recuperacaoSenhaAuthCampoPendente = true;
    try {
        if (typeof showPage === 'function') showPage('pageDefinirSenhaAuthCampo');
    } catch (_) { /* tela ainda não montada */ }
}

function limparUrlRecuperacaoSenhaAuthCampo() {
    try {
        if (typeof history !== 'undefined' && history.replaceState && window.location) {
            history.replaceState(null, '', window.location.pathname + window.location.search);
        }
    } catch (_) { /* ignora limpeza de hash */ }
}

async function confirmarOuInvalidarLinkRecuperacaoCampo() {
    await new Promise(resolve => setTimeout(resolve, 400));
    if (await sessaoAuthCampoConfirmada()) return true;
    const status = document.getElementById('definirSenhaAuthCampoStatus');
    if (status) {
        status.style.display = 'block';
        status.style.color = '#ff7675';
        status.textContent = 'Este link de senha é inválido ou já foi usado. Volte ao login e peça um novo link.';
    }
    return false;
}

async function cancelarDefinicaoSenhaAuthCampo() {
    recuperacaoSenhaAuthCampoAtiva = false;
    recuperacaoSenhaAuthCampoPendente = false;
    window.recuperacaoSenhaAuthCampoAtiva = false;
    window.recuperacaoSenhaAuthCampoPendente = false;
    limparUrlRecuperacaoSenhaAuthCampo();
    try {
        const cliente = obterClienteAuthCampo();
        if (cliente) await cliente.auth.signOut({ scope: 'local' });
    } catch (_) { /* sessão de recuperação já encerrada */ }
    if (sessaoVisualCampoAtual()) {
        if (typeof seguirParaHomeOuChecklistDoPainel === 'function') {
            await seguirParaHomeOuChecklistDoPainel();
            return;
        }
    }
    if (typeof showPage === 'function') showPage('pageLogin');
}

function mostrarErroLoginCampo(errorDiv, texto) {
    if (!errorDiv) return;
    errorDiv.style.color = '#ff7675';
    errorDiv.textContent = texto;
    errorDiv.style.display = 'block';
}

function alternarModoLoginCampo(modo) {
    modoLoginCampoAtual = (modo === 'legado') ? 'legado' : 'auth';
    window.modoLoginCampoAtual = modoLoginCampoAtual;
    const blocoAuth = document.getElementById('loginCampoBlocoAuth');
    const blocoLegado = document.getElementById('loginCampoBlocoLegado');
    const linkLegado = document.getElementById('loginCampoLinkLegado');
    const linkAuth = document.getElementById('loginCampoLinkAuth');
    if (blocoAuth) blocoAuth.style.display = modoLoginCampoAtual === 'auth' ? 'flex' : 'none';
    if (blocoLegado) blocoLegado.style.display = modoLoginCampoAtual === 'legado' ? 'flex' : 'none';
    if (linkLegado) linkLegado.style.display = modoLoginCampoAtual === 'auth' ? 'inline' : 'none';
    if (linkAuth) linkAuth.style.display = modoLoginCampoAtual === 'legado' ? 'inline' : 'none';
}

async function buscarColaboradorPorEmailCampo(email) {
    const emailLimpo = String(email || '').trim().toLowerCase();
    if (!emailLimpo) return null;
    if (typeof buscarColaboradorOnline === 'function' && typeof navigator !== 'undefined' && navigator.onLine) {
        const online = await buscarColaboradorOnline(emailLimpo);
        if (online) return online;
    }
    try {
        if (typeof getAllFromIndexedDB === 'function') {
            const lista = await getAllFromIndexedDB('colaboradores');
            return (lista || []).find(c => String(c.email || '').trim().toLowerCase() === emailLimpo) || null;
        }
    } catch (_) { /* cache local indisponível */ }
    return null;
}

async function concluirLoginVisualCampo(colab, extras) {
    const userRole = (typeof normalizarNivelAcesso === 'function')
        ? normalizarNivelAcesso(colab.nivelAcesso || colab.nivel_acesso)
        : (colab.nivelAcesso || 'Tecnico');
    const session = Object.assign({
        matricula: colab.matricula || colab.id,
        role: userRole,
        nome: colab.nome,
        email: colab.email || '',
        loginTime: Date.now()
    }, extras || {});
    gravarSessaoVisualCampo(session);
    marcarPausaSyncPorAuthCampo(false);
    if (typeof updateNavigationForRole === 'function') updateNavigationForRole(userRole);
    if (typeof updateWelcomeBanner === 'function') updateWelcomeBanner();
    if (typeof atualizarAvisoSessaoAuthCampo === 'function') atualizarAvisoSessaoAuthCampo();
    if (typeof showToast === 'function') showToast('Bem-vindo, ' + (colab.nome || 'usuário') + '!');
    if (typeof seguirParaHomeOuChecklistDoPainel === 'function') {
        await seguirParaHomeOuChecklistDoPainel();
    }
    if (typeof dispararSyncAposLoginCampo === 'function') {
        dispararSyncAposLoginCampo();
    }
    return session;
}

async function realizarLoginAuthCampo() {
    const emailInput = document.getElementById('loginEmail');
    const senhaInput = document.getElementById('loginSenhaAuth');
    const errorDiv = document.getElementById('loginError');
    const email = String(emailInput && emailInput.value || '').trim().toLowerCase();
    const senha = String(senhaInput && senhaInput.value || '');
    if (errorDiv) {
        errorDiv.style.display = 'none';
        errorDiv.style.color = '#ff7675';
    }
    if (!email || !senha) {
        mostrarErroLoginCampo(errorDiv, '❌ Informe o e-mail e a senha.');
        return false;
    }
    if (!email.includes('@')) {
        mostrarErroLoginCampo(errorDiv, '❌ Use o e-mail cadastrado. A matrícula fica só no acesso temporário.');
        return false;
    }
    const cliente = obterClienteAuthCampo();
    if (!cliente) {
        mostrarErroLoginCampo(errorDiv, '❌ Autenticação indisponível neste aparelho. Use o acesso temporário ou reconecte.');
        return false;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        mostrarErroLoginCampo(errorDiv, '❌ Sem internet. Reconecte para entrar com e-mail e senha, ou use o acesso temporário offline.');
        return false;
    }
    if (typeof showToast === 'function') showToast('Verificando e-mail e senha...');
    const { data, error } = await cliente.auth.signInWithPassword({ email: email, password: senha });
    if (senhaInput) senhaInput.value = '';
    if (error || !data || !data.user || !data.session || !data.session.access_token) {
        mostrarErroLoginCampo(errorDiv, '❌ E-mail ou senha incorretos. Se ainda não definiu a senha Auth, use "Definir ou recuperar senha".');
        return false;
    }
    const colab = await buscarColaboradorPorEmailCampo(data.user.email || email);
    if (!colab) {
        try { await cliente.auth.signOut({ scope: 'local' }); } catch (_) { /* sessão recusada */ }
        mostrarErroLoginCampo(errorDiv, '❌ Conta autenticada, mas sem cadastro no app de campo. Fale com o administrador.');
        return false;
    }
    if (colab.ativo === false || colab.ativo === 'Não') {
        try { await cliente.auth.signOut({ scope: 'local' }); } catch (_) { /* colaborador inativo */ }
        mostrarErroLoginCampo(errorDiv, '❌ Este colaborador está inativo/desmobilizado.');
        return false;
    }
    if (emailInput) emailInput.value = '';
    await concluirLoginVisualCampo(colab, {
        email: data.user.email || email,
        auth_user_id: data.user.id,
        auth_modo: 'email'
    });
    return true;
}

async function tentarAtualizarSessaoAuthAposLoginLegado(loginVal, senha, colab) {
    const email = String((colab && colab.email) || (String(loginVal || '').includes('@') ? loginVal : '') || '').trim().toLowerCase();
    if (!email || !senha) return false;
    const cliente = obterClienteAuthCampo();
    if (!cliente || (typeof navigator !== 'undefined' && navigator.onLine === false)) return false;
    try {
        const { data, error } = await cliente.auth.signInWithPassword({ email: email, password: senha });
        if (error || !data || !data.session || !data.user) return false;
        const sessao = sessaoVisualCampoAtual() || {};
        sessao.email = data.user.email || email;
        sessao.auth_user_id = data.user.id;
        sessao.auth_modo = 'email';
        gravarSessaoVisualCampo(sessao);
        marcarPausaSyncPorAuthCampo(false);
        return true;
    } catch (_) {
        return false;
    }
}

async function solicitarRecuperacaoSenhaAuthCampo() {
    const emailInput = document.getElementById('recoverEmailAuth');
    const status = document.getElementById('recoverError');
    const email = String(emailInput && emailInput.value || '').trim().toLowerCase();
    if (status) status.style.display = 'block';
    if (!email || !email.includes('@')) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'Informe o e-mail da conta para receber o link de definição ou redefinição de senha.';
        }
        return;
    }
    const cliente = obterClienteAuthCampo();
    if (!cliente) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'Autenticação indisponível neste aparelho. Tente novamente com internet.';
        }
        return;
    }
    try {
        const { error } = await cliente.auth.resetPasswordForEmail(email, {
            redirectTo: urlRetornoRecuperacaoSenhaAuthCampo()
        });
        if (error) throw error;
        if (status) {
            status.style.color = '#2ecc71';
            status.textContent = 'Se existir uma conta com este e-mail, você receberá um link para definir ou redefinir a senha. Confira também a caixa de spam.';
        }
    } catch (_) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'Não foi possível enviar o link agora. Tente novamente em instantes.';
        }
    }
}

async function salvarNovaSenhaAuthCampo() {
    const senha = String(document.getElementById('definirSenhaAuthCampoNova')?.value || '');
    const confirma = String(document.getElementById('definirSenhaAuthCampoConfirma')?.value || '');
    const status = document.getElementById('definirSenhaAuthCampoStatus');
    if (status) status.style.display = 'block';
    if (senha.length < 6) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'A senha deve ter pelo menos 6 caracteres.';
        }
        return;
    }
    if (senha !== confirma) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'As senhas não conferem.';
        }
        return;
    }
    const cliente = obterClienteAuthCampo();
    if (!cliente) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'Abra novamente o link do e-mail para definir a senha.';
        }
        return;
    }
    try {
        const { error } = await cliente.auth.updateUser({ password: senha });
        if (error) throw error;
        recuperacaoSenhaAuthCampoAtiva = false;
        recuperacaoSenhaAuthCampoPendente = false;
        window.recuperacaoSenhaAuthCampoAtiva = false;
        window.recuperacaoSenhaAuthCampoPendente = false;
        limparUrlRecuperacaoSenhaAuthCampo();
        const emailLogin = document.getElementById('loginEmail');
        try {
            const { data } = await cliente.auth.getUser();
            if (emailLogin && data && data.user && data.user.email) emailLogin.value = data.user.email;
        } catch (_) { /* e-mail será digitado de novo no login */ }
        try { await cliente.auth.signOut({ scope: 'local' }); } catch (_) { /* entra de novo com a senha nova */ }
        try { localStorage.removeItem(CHAVE_SESSAO_CAMPO); } catch (_) { /* storage indisponível */ }
        if (typeof updateNavigationForRole === 'function') updateNavigationForRole(null);
        if (typeof updateWelcomeBanner === 'function') updateWelcomeBanner();
        if (typeof atualizarAvisoSessaoAuthCampo === 'function') atualizarAvisoSessaoAuthCampo();
        if (status) {
            status.style.color = '#2ecc71';
            status.textContent = 'Senha definida. Entre com o e-mail e a nova senha.';
        }
        if (typeof showPage === 'function') showPage('pageLogin');
        const loginError = document.getElementById('loginError');
        if (loginError) {
            loginError.style.display = 'block';
            loginError.style.color = '#2ecc71';
            loginError.textContent = 'Senha definida. Entre com o e-mail e a nova senha.';
        }
    } catch (_) {
        if (status) {
            status.style.color = '#ff7675';
            status.textContent = 'Não foi possível salvar a nova senha. Abra novamente o link do e-mail e tente outra vez.';
        }
    }
}

async function encerrarSessaoAuthCampo() {
    const cliente = obterClienteAuthCampo();
    if (!cliente) return;
    try {
        await cliente.auth.signOut({ scope: 'local' });
    } catch (_) { /* sessão local já encerrada ou expirada */ }
}

function atualizarAvisoSessaoAuthCampo() {
    const aviso = document.getElementById('avisoConvivenciaAuthCampo');
    const avisoExp = document.getElementById('avisoSessaoAuthExpiradaCampo');
    const sessao = sessaoVisualCampoAtual();
    if (avisoExp) {
        avisoExp.style.display = (sessao && syncCampoPausadaPorAuth) ? 'block' : 'none';
    }
    if (!aviso) return;
    if (!sessao || recuperacaoSenhaAuthCampoAtiva) {
        aviso.style.display = 'none';
        return;
    }
    if (sessao.auth_user_id && !syncCampoPausadaPorAuth) {
        aviso.style.display = 'none';
        return;
    }
    aviso.style.display = 'block';
}

function dispararSyncAposLoginCampo() {
    if (typeof navigator === 'undefined' || !navigator.onLine) return;
    if (typeof isSupabaseConfigured === 'function' && !isSupabaseConfigured()) return;
    Promise.resolve()
        .then(() => garantirSessaoParaSincronizarCampo())
        .then((gate) => {
            if (!gate || !gate.ok) return null;
            if (typeof sincronizarComSupabase === 'function') {
                return sincronizarComSupabase(true).then(() => {
                    if (typeof renderEquipmentGrids === 'function') renderEquipmentGrids();
                    if (typeof refreshHomePageContent === 'function') refreshHomePageContent();
                    if (typeof updatePendingBadge === 'function') updatePendingBadge();
                });
            }
            return null;
        })
        .then(() => {
            if (typeof sincronizarTreinamentosStatusIncremental === 'function') sincronizarTreinamentosStatusIncremental();
            if (typeof sincronizarEpiEntregasIncremental === 'function') sincronizarEpiEntregasIncremental();
            if (typeof sincronizarEpiEstoqueCampo === 'function') sincronizarEpiEstoqueCampo();
        })
        .catch(() => null);
}

window.CHAVE_AUTH_CAMPO = CHAVE_AUTH_CAMPO;
window.recuperacaoSenhaAuthCampoPendente = recuperacaoSenhaAuthCampoPendente;
window.recuperacaoSenhaAuthCampoAtiva = recuperacaoSenhaAuthCampoAtiva;
window.modoLoginCampoAtual = modoLoginCampoAtual;
window.inicializarAuthCampo = inicializarAuthCampo;
window.authTokenCampo = authTokenCampo;
window.cabecalhosSupabaseCampo = cabecalhosSupabaseCampo;
window.garantirSessaoParaSincronizarCampo = garantirSessaoParaSincronizarCampo;
window.realizarLoginAuthCampo = realizarLoginAuthCampo;
window.tentarAtualizarSessaoAuthAposLoginLegado = tentarAtualizarSessaoAuthAposLoginLegado;
window.solicitarRecuperacaoSenhaAuthCampo = solicitarRecuperacaoSenhaAuthCampo;
window.salvarNovaSenhaAuthCampo = salvarNovaSenhaAuthCampo;
window.encerrarSessaoAuthCampo = encerrarSessaoAuthCampo;
window.atualizarAvisoSessaoAuthCampo = atualizarAvisoSessaoAuthCampo;
window.alternarModoLoginCampo = alternarModoLoginCampo;
window.aplicarPausaRecuperacaoSenhaAuthCampo = aplicarPausaRecuperacaoSenhaAuthCampo;
window.cancelarDefinicaoSenhaAuthCampo = cancelarDefinicaoSenhaAuthCampo;
window.confirmarOuInvalidarLinkRecuperacaoCampo = confirmarOuInvalidarLinkRecuperacaoCampo;
window.dispararSyncAposLoginCampo = dispararSyncAposLoginCampo;
window.sessaoAuthCampoConfirmada = sessaoAuthCampoConfirmada;
window.urlRetornoRecuperacaoSenhaAuthCampo = urlRetornoRecuperacaoSenhaAuthCampo;
