const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const espree = require('espree');

const raiz = path.resolve(__dirname, '..', '..');
const fonte = fs.readFileSync(path.join(raiz, 'dashboard', 'dashboard.js'), 'utf8');
const fonteModuloAcervo = fs.readFileSync(path.join(raiz, 'dashboard', 'modules', 'ambiental_compras_hht.js'), 'utf8');
const ast = espree.parse(fonte, { ecmaVersion: 2022, range: true });

const nomes = [
    'enfileirarOperacaoAuthPainel',
    'limparSessoesApiAnexos',
    'fetchApiAnexos',
    'resolverEmailLoginPainel',
    'sincronizarSessaoAuthPainel',
    'abrirLoginComEmailParaAnexos',
    'realizarLoginPainelExterno',
    'recusarLoginPainelAuth',
    'montarSessaoColaboradorPainel',
    'montarSessaoPainelExterno',
    'escolherColaboradorLoginPainel',
    'colaboradorInternoEhAdminPainel',
    'realizarLogoutDashboard'
];

// Garante unicidade das declarações dos novos helpers no núcleo
for (const nomeUnico of ['resolverEmailLoginPainel', 'sincronizarSessaoAuthPainel', 'abrirLoginComEmailParaAnexos']) {
    const ocorrencias = ast.body.filter((node) => node.type === 'FunctionDeclaration' && node.id.name === nomeUnico);
    assert.equal(ocorrencias.length, 1, `Deve haver exatamente 1 declaração de ${nomeUnico} em dashboard.js`);
}

const funcoes = nomes.map((nome) => {
    const n = ast.body.find((node) => node.type === 'FunctionDeclaration' && node.id.name === nome);
    assert.ok(n, `Função não encontrada em dashboard.js: ${nome}`);
    return fonte.slice(...n.range);
}).join('\n\n');

function criarSandbox(opcoes = {}) {
    const estado = {
        uid: 'UID-1',
        authOk: true,
        chamadasFetch: [],
        signInChamadas: [],
        signOutChamadas: 0,
        storageRemovidos: [],
        storageGravados: new Map(),
        visibilidadeChamada: 0,
        initChamado: 0,
        elementos: {
            dbLoginPainelExternoForm: { style: { display: 'none' } },
            dbLoginExternoEmail: { value: '' },
            dbLoginExternoSenha: { value: 'velha', focado: false, focus() { this.focado = true; } },
            dbLoginExternoError: { style: { display: 'none' }, textContent: '' },
            dbLoginExternoBtn: { disabled: false, textContent: '' }
        }
    };

    const ctx = vm.createContext({
        Map,
        Headers,
        Response,
        Date,
        Promise,
        setTimeout,
        console: { warn() {}, error() {} },
        SUPABASE_URL: 'https://supabase.fixture.invalid',
        SUPABASE_KEY: 'fixture-key',
        authTokenDashboard: async () => 'fixture-token',
        sessoesApiAnexos: new Map(),
        sessaoApiAnexosUid: null,
        versaoSessaoApiAnexos: 0,
        promessaSincronizacaoAuthPainel: opcoes.promessaInicial || null,
        ultimoErroSincronizacaoAuthPainel: opcoes.erroInicial || null,
        geracaoAuthPainel: opcoes.geracaoInicial || 0,
        modoAuthPainelAtual: opcoes.modoInicial || 'idle',
        filaOperacoesAuthPainel: Promise.resolve(),
        TIMEOUT_ESPERA_AUTH_ANEXOS_MS: opcoes.timeoutMs || 8000,
        window: opcoes.protocolo ? { location: { protocol: opcoes.protocolo } } : undefined,
        sbAuth: {
            auth: {
                getUser: async () => ({
                    data: { user: estado.authOk ? { id: estado.uid } : null },
                    error: estado.authOk ? null : { name: 'AuthSessionMissingError' }
                }),
                getSession: async () => ({
                    data: { session: estado.authOk ? { access_token: 'tok-' + estado.uid, user: { id: estado.uid } } : null }
                }),
                signInWithPassword: async ({ email, password }) => {
                    estado.signInChamadas.push({ email, password });
                    if (typeof opcoes.onSignIn === 'function') return opcoes.onSignIn({ email, password, estado });
                    estado.authOk = true;
                    return { data: { user: { id: estado.uid, email } }, error: null };
                },
                signOut: async () => {
                    estado.signOutChamadas++;
                    estado.authOk = false;
                }
            }
        },
        fetch: async (url, init) => {
            estado.chamadasFetch.push({ url, init });
            if (typeof opcoes.onFetch === 'function') return opcoes.onFetch(url, init, estado);
            return Response.json({ ok: true, itens: [] });
        },
        sessaoDashboardAtual: () => ('sessaoPainel' in opcoes ? opcoes.sessaoPainel : { email: 'joao@empresa.com.br', nome: 'João', auth_user_id: 'UID-1' }),
        CHAVE_SESSAO_PAINEL: 'dashboard_session',
        gravarSessaoDashboard: (session) => estado.storageGravados.set('dashboard_session', JSON.stringify(session)),
        limparSessaoDashboard: () => estado.storageRemovidos.push('dashboard_session'),
        localStorage: {
            removeItem: (k) => estado.storageRemovidos.push(k),
            setItem: (k, v) => estado.storageGravados.set(k, v),
            getItem: (k) => estado.storageGravados.has(k) ? estado.storageGravados.get(k) : null
        },
        supabaseFetch: async (tabela, query) => {
            if (typeof opcoes.onSupabaseFetch === 'function') return opcoes.onSupabaseFetch(tabela, query, estado);
            return [];
        },
        init: () => { estado.initChamado++; },
        pararAutoRefresh: () => {},
        aplicarVisibilidadeLoginDashboard: () => { estado.visibilidadeChamada++; },
        confirm: () => true,
        document: {
            getElementById: (id) => estado.elementos[id] || null
        }
    });

    vm.runInContext(funcoes, ctx);
    return { ctx, estado };
}

test('módulo efetivo ambiental_compras_hht.js mantém tratamento de file:// e botão de login por e-mail', () => {
    assert.match(fonteModuloAcervo, /window\.location\.protocol === 'file:'/, 'Módulo efetivo do Acervo deve detectar file://');
    assert.match(fonteModuloAcervo, /abrirLoginComEmailParaAnexos\(\)/, 'Módulo efetivo do Acervo deve oferecer botão de login por e-mail');
    assert.match(fonteModuloAcervo, /https:\/\/app-checklist-seguranca\.vercel\.app\/dashboard\//, 'Módulo efetivo do Acervo deve apontar para o endereço oficial');
});

test('fetchApiAnexos orienta abrir endereço oficial quando aberto via file://', async () => {
    const { ctx, estado } = criarSandbox({ protocolo: 'file:' });
    await assert.rejects(
        () => ctx.fetchApiAnexos('/api/anexos-drive-listar?categoria=treinamentos'),
        (err) => err.bloquearFallback === true && /file:\/\//.test(err.message) && /app-checklist-seguranca\.vercel\.app\/dashboard\//.test(err.message)
    );
    assert.equal(estado.chamadasFetch.length, 0);
});

test('fetchApiAnexos aguarda promessa de sincronização Auth em andamento antes de negar acesso', async () => {
    let liberar;
    const promessa = new Promise((resolve) => { liberar = resolve; });
    const { ctx, estado } = criarSandbox({ promessaInicial: promessa });
    estado.authOk = false;

    const chamada = ctx.fetchApiAnexos('/api/anexos-drive-listar?categoria=treinamentos');
    setTimeout(() => {
        estado.authOk = true;
        liberar({ ok: true, uid: 'UID-1' });
    }, 10);

    const resp = await chamada;
    assert.equal(resp.status, 200);
    assert.equal(estado.chamadasFetch.length, 1);
    assert.equal(estado.chamadasFetch[0].init.headers.get('Authorization'), 'Bearer tok-UID-1');
});

test('fetchApiAnexos aborta se logout ocorrer durante espera de sincronização Auth', async () => {
    let liberar;
    const promessa = new Promise((resolve) => { liberar = resolve; });
    const { ctx, estado } = criarSandbox({ promessaInicial: promessa });
    estado.authOk = false;

    const chamada = ctx.fetchApiAnexos('/api/anexos-drive-listar?categoria=treinamentos');
    await ctx.realizarLogoutDashboard();
    estado.authOk = true;
    liberar({ ok: true, uid: 'UID-1' });

    await assert.rejects(
        () => chamada,
        (err) => err.bloquearFallback === true && /sessão mudou/i.test(err.message)
    );
    assert.equal(estado.chamadasFetch.length, 0);
});

test('fetchApiAnexos limita espera de sincronização travada pelo timeout configurado', async () => {
    const promessaTravada = new Promise(() => {});
    const { ctx, estado } = criarSandbox({ promessaInicial: promessaTravada, timeoutMs: 25 });
    estado.authOk = false;

    const inicio = Date.now();
    await assert.rejects(
        () => ctx.fetchApiAnexos('/api/anexos-drive-listar?categoria=treinamentos'),
        (err) => err.bloquearFallback === true
    );
    assert.ok(Date.now() - inicio < 1000, 'Não deve ficar preso indefinidamente em sincronização travada');
    assert.equal(estado.chamadasFetch.length, 0);
});

test('logout durante sincronizarSessaoAuthPainel em voo invalida operação e desfaz sessão tardia', async () => {
    let resolverSignIn;
    const { ctx, estado } = criarSandbox({
        geracaoInicial: 1,
        modoInicial: 'login',
        onSignIn: ({ estado: st }) => new Promise((resolve) => {
            resolverSignIn = () => {
                st.authOk = true;
                resolve({ error: null });
            };
        })
    });

    const promessa = ctx.sincronizarSessaoAuthPainel({ email: 'joao@cop.com', loginVal: '86', senha: '123', geracaoEsperada: 1 });
    while (!resolverSignIn) await new Promise((r) => setImmediate(r));
    const logoutPromessa = ctx.realizarLogoutDashboard();
    resolverSignIn();

    const [res] = await Promise.all([promessa, logoutPromessa]);
    assert.equal(res.ok, false);
    assert.equal(res.cancelada, true);
    assert.equal(estado.authOk, false, 'Sessão antiga não pode permanecer ativa após logout');
    assert.ok(estado.signOutChamadas >= 1, 'Deve finalizar desconectado após logout serializado');
});

test('signIn antigo bem-sucedido não sobrescreve conta nova na fila serializada de Auth', async () => {
    let resolverContaAntiga;
    const { ctx, estado } = criarSandbox({
        geracaoInicial: 1,
        modoInicial: 'login',
        onSignIn: ({ email, estado: st }) => {
            if (email === 'antiga@cop.com') {
                return new Promise((resolve) => {
                    resolverContaAntiga = () => {
                        st.uid = 'UID-ANTIGA';
                        st.authOk = true;
                        resolve({ error: null });
                    };
                });
            }
            st.uid = 'UID-NOVA';
            st.authOk = true;
            return Promise.resolve({ error: null });
        }
    });

    const promAntiga = ctx.sincronizarSessaoAuthPainel({ email: 'antiga@cop.com', loginVal: '1', senha: '123', geracaoEsperada: 1 });
    while (!resolverContaAntiga) await new Promise((r) => setImmediate(r));

    // Conta nova entra enquanto signIn da conta antiga ainda está em voo
    ctx.geracaoAuthPainel = 2;
    ctx.modoAuthPainelAtual = 'login';
    const promNova = ctx.sincronizarSessaoAuthPainel({ email: 'nova@cop.com', loginVal: '2', senha: '456', geracaoEsperada: 2 });

    // Conta antiga resolve com sucesso tardiamente
    resolverContaAntiga();

    const [resAntiga, resNova] = await Promise.all([promAntiga, promNova]);
    assert.equal(resAntiga.ok, false);
    assert.equal(resAntiga.cancelada, true);
    assert.equal(resNova.ok, true);
    assert.equal(resNova.uid, 'UID-NOVA');
    assert.equal(estado.uid, 'UID-NOVA', 'Estado final do cliente Auth deve permanecer na conta nova, nunca sobrescrito pela antiga');
});

test('fetchApiAnexos recusa operação quando UID do cliente Auth diverge do auth_user_id da sessão do painel', async () => {
    const { ctx, estado } = criarSandbox({
        sessaoPainel: { email: 'nova@cop.com', nome: 'Nova', auth_user_id: 'UID-NOVA' }
    });
    estado.uid = 'UID-ANTIGA';
    estado.authOk = true;

    await assert.rejects(
        () => ctx.fetchApiAnexos('/api/anexos-drive-listar?categoria=treinamentos'),
        (err) => err.bloquearFallback === true && /identidade da sessão do painel/i.test(err.message)
    );
    assert.equal(estado.chamadasFetch.length, 0);
});

test('fetchApiAnexos recusa operação quando o painel está sem sessão ou sem auth_user_id confirmado', async () => {
    for (const sessaoPainel of [null, { email: 'joao@cop.com', nome: 'João' }]) {
        const { ctx, estado } = criarSandbox({ sessaoPainel });
        estado.uid = 'UID-1';
        estado.authOk = true;

        await assert.rejects(
            () => ctx.fetchApiAnexos('/api/anexos-drive-listar?categoria=treinamentos'),
            (err) => err.bloquearFallback === true && /identidade da sessão do painel/i.test(err.message)
        );
        assert.equal(estado.chamadasFetch.length, 0);
    }
});

test('realizarLoginPainelExterno não restaura dashboard_session se logout ocorrer durante consulta de perfil', async () => {
    let resolverPerfil;
    const { ctx, estado } = criarSandbox({
        onSupabaseFetch: (tabela) => {
            if (tabela === 'colaboradores_checklist') {
                return new Promise((resolve) => {
                    resolverPerfil = () => resolve([]);
                });
            }
            return [{
                nome: 'João',
                email: 'joao@cop.com',
                ativo: true,
                perfil_id: 'admin',
                painel_perfis: { nome: 'Admin', ativo: true, ver_todos: true, modulos: [], modulos_edicao: [] }
            }];
        }
    });
    estado.elementos.dbLoginExternoEmail.value = 'joao@cop.com';
    estado.elementos.dbLoginExternoSenha.value = 'segredo';

    const promLogin = ctx.realizarLoginPainelExterno();
    while (!resolverPerfil) await new Promise((r) => setImmediate(r));

    await ctx.realizarLogoutDashboard();
    resolverPerfil();
    await promLogin;

    assert.equal(estado.storageGravados.has('dashboard_session'), false, 'Não deve gravar dashboard_session após logout durante consulta de perfil');
    assert.equal(estado.storageGravados.has('active_session'), false, 'Não deve gravar a sessão do app de campo');
    assert.equal(estado.initChamado, 0, 'Não deve chamar init após logout durante login externo');
});

test('realizarLoginPainelExterno com perfil recusado não executa signOut se outra conta já entrou na nova geração', async () => {
    let resolverPerfil;
    const { ctx, estado } = criarSandbox({
        onSupabaseFetch: (tabela) => {
            if (tabela !== 'colaboradores_checklist') return [];
            return new Promise((resolve) => {
                resolverPerfil = () => resolve([]);
            });
        }
    });
    estado.elementos.dbLoginExternoEmail.value = 'recusado@cop.com';
    estado.elementos.dbLoginExternoSenha.value = 'segredo';

    const promLogin = ctx.realizarLoginPainelExterno();
    while (!resolverPerfil) await new Promise((r) => setImmediate(r));

    // Outra conta assumiu antes de a consulta de perfil recusado terminar
    ctx.geracaoAuthPainel++;
    estado.uid = 'UID-CONTA-NOVA';
    estado.authOk = true;

    resolverPerfil();
    await promLogin;

    assert.equal(estado.signOutChamadas, 0, 'Perfil recusado antigo não pode chamar signOut e derrubar a conta seguinte');
    assert.equal(estado.authOk, true);
});

test('troca de conta durante sincronizarSessaoAuthPainel impede sobrescrita pela segunda tentativa', async () => {
    let resolverAtivacao;
    const { ctx, estado } = criarSandbox({
        geracaoInicial: 1,
        modoInicial: 'login',
        onSignIn: () => ({ error: { message: 'Invalid login credentials' } }),
        onFetch: () => new Promise((resolve) => {
            resolverAtivacao = () => resolve(Response.json({ success: true, email: 'antiga@cop.com' }));
        })
    });

    const promessa = ctx.sincronizarSessaoAuthPainel({ email: 'antiga@cop.com', loginVal: '86', senha: '123', geracaoEsperada: 1 });
    while (!resolverAtivacao) await new Promise((r) => setImmediate(r));

    // Nova conta entrou e incrementou a geração
    ctx.geracaoAuthPainel = 2;
    ctx.modoAuthPainelAtual = 'login';
    resolverAtivacao();

    const res = await promessa;
    assert.equal(res.ok, false);
    assert.equal(res.cancelada, true);
    assert.equal(estado.signInChamadas.length, 1, 'Não deve disparar segundo signInWithPassword após troca de conta');
});

test('resolverEmailLoginPainel aplica fallback colaborador -> painel_usuarios -> login digitado', () => {
    const { ctx } = criarSandbox();
    assert.equal(ctx.resolverEmailLoginPainel({ email: 'Colab@COP.com ' }, { email: 'outro@cop.com' }, '123'), 'colab@cop.com');
    assert.equal(ctx.resolverEmailLoginPainel({ email: '' }, { email: 'Painel@COP.com' }, '123'), 'painel@cop.com');
    assert.equal(ctx.resolverEmailLoginPainel({}, null, 'Digitado@COP.com'), 'digitado@cop.com');
    assert.equal(ctx.resolverEmailLoginPainel({}, null, '86'), '');
});

test('sincronizarSessaoAuthPainel ativa conta via Edge Function quando primeiro signIn falha e confirma sessão', async () => {
    let tentativas = 0;
    const { ctx, estado } = criarSandbox({
        geracaoInicial: 1,
        modoInicial: 'login',
        onSignIn: ({ estado: st }) => {
            tentativas++;
            if (tentativas === 1) {
                st.authOk = false;
                return { error: { message: 'Invalid login credentials' } };
            }
            st.authOk = true;
            return { error: null };
        },
        onFetch: (url) => {
            assert.ok(url.endsWith('/functions/v1/ativar-conta-auth'));
            return Response.json({ success: true, email: 'oficial@cop.com' });
        }
    });

    const res = await ctx.sincronizarSessaoAuthPainel({ email: 'colab@cop.com', loginVal: '86', senha: 'segredo', geracaoEsperada: 1 });
    assert.equal(res.ok, true);
    assert.equal(res.uid, 'UID-1');
    assert.equal(estado.signInChamadas.length, 2);
    assert.equal(estado.signInChamadas[1].email, 'oficial@cop.com');
});

test('abrirLoginComEmailParaAnexos limpa sessão, abre formulário por e-mail e pré-preenche e-mail da conta', async () => {
    const { ctx, estado } = criarSandbox();
    await ctx.abrirLoginComEmailParaAnexos();
    assert.equal(estado.signOutChamadas, 1);
    assert.deepEqual(estado.storageRemovidos, ['dashboard_session']);
    assert.equal(estado.visibilidadeChamada, 1);
    assert.equal(estado.elementos.dbLoginPainelExternoForm.style.display, 'flex');
    assert.equal(estado.elementos.dbLoginExternoEmail.value, 'joao@empresa.com.br');
    assert.equal(estado.elementos.dbLoginExternoSenha.value, '');
    assert.equal(estado.elementos.dbLoginExternoSenha.focado, true);
});
