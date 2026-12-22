// Bancada temporária: painel completo, Auth/API reais somente na homologação LTCAT.
// Não altera arquivos do aplicativo nem a configuração de produção/Vercel.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const PROJETO = 'aopcnutzorzuyenzjbsk';
const URL_BANCO = `https://${PROJETO}.supabase.co`;
function preparar(raiz, chave, sdk) {
    if (!chave || chave.startsWith('sb_secret_')) throw Error('Informe somente a chave pública da homologação em LTCAT_HOMOLOGACAO_CHAVE_PUBLICA.');
    if (!chave.startsWith('sb_publishable_')) {
        let payload; try { payload = JSON.parse(Buffer.from(chave.split('.')[1], 'base64url').toString()); } catch (_) { throw Error('Chave pública inválida.'); }
        if (payload.role !== 'anon' || payload.ref !== PROJETO) throw Error('A chave deve ser pública e pertencer exclusivamente à homologação LTCAT.');
    }
    const csp = `default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src ${URL_BANCO} wss://${PROJETO}.supabase.co; frame-src 'self'; form-action 'none'; worker-src 'none'; base-uri 'self'`;
    let html = fs.readFileSync(path.join(raiz, 'dashboard/index.html'), 'utf8');
    const assets = new Set(['/dashboard/dashboard.css']);
    for (const m of html.matchAll(/<script\b[^>]*src="([^"]+)"/g)) if (!/^https?:/.test(m[1])) assets.add(new URL(m[1], 'http://localhost/dashboard/').pathname);
    // SDK real e fixado deve ser fornecido localmente; nunca faz download pelo servidor.
    if (!sdk || !fs.existsSync(sdk)) throw Error('Informe LTCAT_HOMOLOGACAO_SDK com o caminho local do SDK oficial supabase-js 2.115.0 (dist/umd/supabase.js).');
    html = html.replace(/<script\b[^>]*src="https?:[^\"]+"[^>]*><\/script>/g, '')
        .replace(/<link\b[^>]*href="https?:[^\"]+"[^>]*>/g, '')
        .replace('<head>', '<head><style>html,body{overflow-x:hidden;max-width:100%}.db-layout,.db-main,#dashboardLoginScreen,#dashboardApp,#page-ltcat{max-width:100%;min-width:0}#dashboardLoginScreen,#loginHomologacao{overflow-x:hidden}#loginHomologacao input,#loginHomologacao button,#sairHomologacao{font-size:16px;max-width:100%;box-sizing:border-box}</style><script src="/__homol/sdk.js"></script>')
        .replace('<body>', '<body><aside id="bannerHomologacaoLtcat" style="position:relative;z-index:20000;padding:12px;background:#fff3cd;color:#443800;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere">HOMOLOGAÇÃO LTCAT · banco separado · teste somente com dados fictícios · demais módulos não homologados <button type="button" id="sairHomologacao" style="font-size:16px">Sair da homologação</button></aside>')
        .replace('</body>', '<script src="/__homol/login.js"></script></body>');
    const login = scriptLogin();
    function arquivo(rota) {
        if (rota === '/__homol/sdk.js') return fs.readFileSync(sdk);
        if (rota === '/__homol/login.js') return login;
        if (!assets.has(rota)) return null;
        let conteudo = fs.readFileSync(path.join(raiz, '.' + rota), 'utf8');
        if (rota === '/dashboard/dashboard.js') {
            const url = /var SUPABASE_URL = '[^']+';/g, key = /var SUPABASE_KEY = '[^']+';/g;
            if ((conteudo.match(url) || []).length !== 1 || (conteudo.match(key) || []).length !== 1) throw Error('Configuração do núcleo mudou; bancada bloqueada para revisão.');
            conteudo = conteudo.replace(url, `var SUPABASE_URL = '${URL_BANCO}';`).replace(key, `var SUPABASE_KEY = ${JSON.stringify(chave)};`);
        }
        return conteudo;
    }
    return { html, arquivo, csp };
}
function iniciar() {
    const bancada = preparar(path.resolve(__dirname, '..'), process.env.LTCAT_HOMOLOGACAO_CHAVE_PUBLICA, process.env.LTCAT_HOMOLOGACAO_SDK);
    const argumentoPorta = process.argv.indexOf('--port');
    const porta = Number(argumentoPorta >= 0 ? process.argv[argumentoPorta + 1] : process.env.PORT || 3000);
    http.createServer((req, res) => {
        res.setHeader('Content-Security-Policy', bancada.csp); res.setHeader('Cache-Control', 'no-store');
        if (req.method !== 'GET') { res.writeHead(405).end(); return; }
        const rota = new URL(req.url, 'http://localhost').pathname;
        if (rota === '/' || rota === '/dashboard/') { res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.end(bancada.html); return; }
        if (rota === '/mobile') { res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.end('<!DOCTYPE html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;overflow-x:hidden;max-width:100%}h1,iframe{max-width:100%}iframe{width:375px;height:800px;border:0}</style></head><body><h1 style="font-size:16px;padding:12px">Homologação em 375 px</h1><iframe title="Painel LTCAT em 375 px" src="/dashboard/"></iframe></body></html>'); return; }
        try { const conteudo = bancada.arquivo(rota); if (conteudo === null) { res.writeHead(404).end(); return; } res.setHeader('Content-Type', rota.endsWith('.css') ? 'text/css' : 'application/javascript'); res.end(conteudo); }
        catch (_) { res.writeHead(503).end('Bancada bloqueada. Confira a configuração local.'); }
    }).listen(porta, process.env.LTCAT_HOMOLOGACAO_HOST || '127.0.0.1', () => console.log(`Homologação isolada preparada na porta ${porta}; somente dados fictícios.`));
}
function scriptLogin() {
    return `const CHAVE_AUTH='sb-aopcnutzorzuyenzjbsk-auth-token';
function lerSessaoAuthLocal(){try{const raw=localStorage.getItem(CHAVE_AUTH);if(!raw)return null;const json=JSON.parse(raw);const sessao=json&&json.currentSession?json.currentSession:(json&&json.session?json.session:json);if(!sessao||!sessao.access_token||!sessao.user||!sessao.user.id)return null;if(sessao.expires_at&&Number(sessao.expires_at)*1000<Date.now())return null;return sessao}catch(e){return null}}
function gravarSessaoPainel(sessao){const email=sessao.user.email?String(sessao.user.email):'';const painel={tipo:'painel_externo',origem:'homologacao-ltcat',auth_user_id:sessao.user.id,email:email,nome:email||'Conta de homologação LTCAT',role:'Homologação LTCAT',modulos:['ltcat'],modulos_edicao:['ltcat'],ver_todos:false,loginTime:Date.now()};localStorage.setItem('dashboard_session',JSON.stringify(painel))}
function alinharSessaoHomologacao(){const sessao=lerSessaoAuthLocal();if(typeof localStorage==='undefined')return sessao;if(sessao)gravarSessaoPainel(sessao);else localStorage.removeItem('dashboard_session');return sessao}
function painelLogado(){if(typeof sessaoDashboardAtual==='function')return !!sessaoDashboardAtual();try{const s=JSON.parse(localStorage.getItem('dashboard_session')||'null');return !!(s&&s.nome&&(s.matricula||s.tipo==='painel_externo'))}catch(e){return false}}
function aplicarEntrada(){const logado=painelLogado();if(typeof aplicarVisibilidadeLoginDashboard==='function')aplicarVisibilidadeLoginDashboard();else{const login=document.getElementById('dashboardLoginScreen');const app=document.getElementById('dashboardApp');if(login)login.style.display=logado?'none':'flex';if(app)app.style.display=logado?'flex':'none'}if(logado&&typeof showDbPage==='function')showDbPage('ltcat');if(logado&&typeof aplicarRestricaoModulosPainelNoMenu==='function')aplicarRestricaoModulosPainelNoMenu()}
alinharSessaoHomologacao();
if(typeof init==='function'&&document.removeEventListener)document.removeEventListener('DOMContentLoaded',init);
if(document.addEventListener)document.addEventListener('DOMContentLoaded',function(){aplicarEntrada()});
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('storage',function(e){if(!e||(e.key!==CHAVE_AUTH&&e.key!=='dashboard_session'))return;alinharSessaoHomologacao();aplicarEntrada()});
const loginOriginal=document.getElementById('dashboardLoginScreen');
loginOriginal.style.cssText='position:fixed;left:0;right:0;bottom:0;top:0;z-index:10000;display:flex;align-items:flex-start;justify-content:center;padding:12px;box-sizing:border-box;overflow:auto;background:#eef2f6';
loginOriginal.innerHTML='<form id="loginHomologacao" style="display:grid;gap:14px;box-sizing:border-box;width:100%;max-width:420px;min-width:0;margin:auto;padding:20px;background:white;color:#243449;border-radius:12px"><h2 style="margin:0">Homologação LTCAT</h2><p style="margin:0">Conta fictícia do banco separado. Não use credenciais de produção.</p><label for="homolEmail">E-mail de teste</label><input id="homolEmail" name="email" type="email" autocomplete="username" value="ltcat-editor@example.invalid" style="box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:12px;font-size:16px" required><label for="homolSenha">Senha de teste</label><input id="homolSenha" name="password" type="password" autocomplete="current-password" style="box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:12px;font-size:16px" required><button id="homolEntrar" type="submit" style="min-height:48px;font-size:16px">Entrar na homologação</button><p role="status" aria-live="polite" id="loginHomologacaoStatus" style="margin:0;overflow-wrap:anywhere"></p></form>';
// O login fixo começa abaixo da altura real do banner; recalcula quando o banner muda de altura (quebra de linha em tela estreita) para nunca cobrir o título.
const bannerHomologacao=document.getElementById('bannerHomologacaoLtcat')||(typeof document.querySelector==='function'?document.querySelector('body > aside'):null);
function alturaBannerHomologacao(){if(!bannerHomologacao)return 0;let altura=0;if(typeof bannerHomologacao.getBoundingClientRect==='function'){const r=bannerHomologacao.getBoundingClientRect();altura=(typeof r.height==='number'&&r.height>0)?r.height:(r.bottom||0);}else{altura=bannerHomologacao.offsetHeight||0;}return Math.max(0,Math.ceil(altura));}
function reservarBannerHomologacao(){loginOriginal.style.top=alturaBannerHomologacao()+'px';}
reservarBannerHomologacao();
if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){window.addEventListener('resize',reservarBannerHomologacao);window.addEventListener('orientationchange',reservarBannerHomologacao);window.addEventListener('load',reservarBannerHomologacao);}
if(typeof ResizeObserver==='function'&&bannerHomologacao)new ResizeObserver(reservarBannerHomologacao).observe(bannerHomologacao);
const formHomologacao=document.getElementById('loginHomologacao'),statusHomologacao=document.getElementById('loginHomologacaoStatus');
function mensagemEntrada(erro){if(!erro)return 'Não foi possível entrar. Confira a conta fictícia.';if(erro.code==='invalid_credentials')return 'E-mail ou senha da conta fictícia não conferem. Essa conta é diferente do seu acesso ao painel do Supabase.';if(erro.status===429)return 'Limite de tentativas atingido. Aguarde antes de tentar novamente.';return 'O serviço recusou o acesso. Confira a conta fictícia; não use a senha de produção.'}
async function entrarHomologacao(evento){evento.preventDefault();const b=formHomologacao.querySelector('button');b.disabled=true;statusHomologacao.textContent='Verificando...';try{const resultado=await sbAuth.auth.signInWithPassword({email:formHomologacao.elements.email.value,password:formHomologacao.elements.password.value});if(resultado.error||!resultado.data||!resultado.data.session){statusHomologacao.textContent=mensagemEntrada(resultado.error);return}localStorage.setItem(CHAVE_AUTH,JSON.stringify(resultado.data.session));gravarSessaoPainel(resultado.data.session);formHomologacao.elements.password.value='';statusHomologacao.textContent='';aplicarEntrada()}catch(e){statusHomologacao.textContent='Falha de conexão na homologação.'}finally{b.disabled=false}}
formHomologacao.onsubmit=entrarHomologacao;
const botaoSair=document.getElementById('sairHomologacao');if(botaoSair)botaoSair.onclick=async function(){try{await sbAuth.auth.signOut()}catch(e){}if(typeof localStorage!=='undefined'){localStorage.removeItem(CHAVE_AUTH);localStorage.removeItem('dashboard_session')}aplicarEntrada()};
sbAuth.auth.onAuthStateChange(function(evento,sessao){if(evento==='SIGNED_OUT'){localStorage.removeItem(CHAVE_AUTH);localStorage.removeItem('dashboard_session')}else if(sessao&&sessao.user&&sessao.access_token&&(evento==='SIGNED_IN'||evento==='TOKEN_REFRESHED'||evento==='INITIAL_SESSION')){localStorage.setItem(CHAVE_AUTH,JSON.stringify(sessao));gravarSessaoPainel(sessao)}setTimeout(function(){aplicarEntrada()},0)});
// Se o núcleo chamar aplicarVisibilidadeLoginDashboard (ex.: após reload), mantém o estado da bancada baseado em dashboard_session, sem voltar ao login.
globalThis.aplicarVisibilidadeLoginDashboard=function(){const logado=painelLogado();loginOriginal.style.display=logado?'none':'flex';const app=document.getElementById('dashboardApp');if(app)app.style.display=logado?'flex':'none';if(logado){if(typeof atualizarBadgeUsuarioDashboard==='function')atualizarBadgeUsuarioDashboard();if(typeof aplicarRestricaoModulosPainelNoMenu==='function')aplicarRestricaoModulosPainelNoMenu();}};`;
}
module.exports = { preparar, URL_BANCO, scriptLogin };
if (require.main === module) iniciar();
