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
        .replace('<head>', '<head><script src="/__homol/sdk.js"></script>')
        .replace('<body>', '<body><aside style="position:relative;z-index:20000;padding:12px;background:#fff3cd;color:#443800">HOMOLOGAÇÃO LTCAT · banco separado · teste somente com dados fictícios · demais módulos não homologados</aside>')
        .replace('</body>', '<script src="/__homol/login.js"></script></body>');
    const login = `const loginOriginal=document.getElementById('dashboardLoginScreen');
loginOriginal.style.cssText='position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;overflow:auto;background:#eef2f6';
loginOriginal.innerHTML='<form id="loginHomologacao" style="display:grid;gap:14px;box-sizing:border-box;width:100%;max-width:420px;min-width:0;padding:20px;background:white;color:#243449;border-radius:12px"><h2 style="margin:0">Homologação LTCAT</h2><p style="margin:0">Conta fictícia do banco separado. Não use credenciais de produção.</p><label for="homolEmail">E-mail de teste</label><input id="homolEmail" name="email" type="email" autocomplete="username" value="ltcat-editor@example.invalid" style="box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:12px;font-size:16px" required><label for="homolSenha">Senha de teste</label><input id="homolSenha" name="password" type="password" autocomplete="current-password" style="box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:12px;font-size:16px" required><button id="homolEntrar" type="submit" style="min-height:48px;font-size:16px">Entrar na homologação</button><p role="status" aria-live="polite" id="loginHomologacaoStatus" style="margin:0;overflow-wrap:anywhere"></p></form>';
const formHomologacao=document.getElementById('loginHomologacao'),statusHomologacao=document.getElementById('loginHomologacaoStatus');let uidHomologacao=null;
async function exibirHomologacao(){const {data,error}=await sbAuth.auth.getSession();if(error){statusHomologacao.textContent='Não foi possível consultar a sessão.';return}const uid=data.session?.user?.id;loginOriginal.style.display=uid?'none':'flex';document.getElementById('dashboardApp').style.display=uid?'flex':'none';if(uid&&uid!==uidHomologacao){uidHomologacao=uid;showDbPage('ltcat')}if(!uid)uidHomologacao=null;}
formHomologacao.onsubmit=async e=>{e.preventDefault();const b=formHomologacao.querySelector('button');b.disabled=true;statusHomologacao.textContent='Verificando...';try{const {error}=await sbAuth.auth.signInWithPassword({email:formHomologacao.elements.email.value,password:formHomologacao.elements.password.value});statusHomologacao.textContent=error?(error.code==='invalid_credentials'?'E-mail ou senha da conta fictícia não conferem. Essa conta é diferente do seu acesso ao painel do Supabase.':error.status===429?'Limite de tentativas atingido. Aguarde antes de tentar novamente.':'O serviço recusou o acesso. Confira a conta fictícia; não use a senha de produção.'):'';if(!error){formHomologacao.elements.password.value='';await exibirHomologacao()}}catch(_){statusHomologacao.textContent='Falha de conexão na homologação.'}finally{b.disabled=false}};
sbAuth.auth.onAuthStateChange(()=>setTimeout(()=>{exibirHomologacao().catch(()=>{statusHomologacao.textContent='Falha ao atualizar a sessão.'})},0));exibirHomologacao().catch(()=>{statusHomologacao.textContent='Falha ao consultar a sessão.'});`;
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
        if (rota === '/mobile') { res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.end('<h1>Homologação em 375 px</h1><iframe title="Painel LTCAT em 375 px" style="width:375px;height:800px" src="/dashboard/"></iframe>'); return; }
        try { const conteudo = bancada.arquivo(rota); if (conteudo === null) { res.writeHead(404).end(); return; } res.setHeader('Content-Type', rota.endsWith('.css') ? 'text/css' : 'application/javascript'); res.end(conteudo); }
        catch (_) { res.writeHead(503).end('Bancada bloqueada. Confira a configuração local.'); }
    }).listen(porta, process.env.LTCAT_HOMOLOGACAO_HOST || '127.0.0.1', () => console.log(`Homologação isolada preparada na porta ${porta}; somente dados fictícios.`));
}
module.exports = { preparar, URL_BANCO };
if (require.main === module) iniciar();
