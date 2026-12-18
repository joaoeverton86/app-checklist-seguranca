const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { preparar, URL_BANCO } = require('../homologacao-ltcat.cjs');
const raiz = path.resolve(__dirname, '../..');
const chave = payload => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify(payload)).toString('base64url') + '.assinatura-ficticia';
const publica = chave({ role: 'anon', ref: 'aopcnutzorzuyenzjbsk' });
// Caminho local somente para validar o contrato de arquivos, sem executar SDK neste teste.
const arquivoLocal = __filename;
test('bancada exige chave pública e recusa segredo ou chave legada de produção', () => {
    for (const valor of ['', 'sb_secret_ficticia', chave({ role: 'service_role', ref: 'aopcnutzorzuyenzjbsk' }), chave({ role: 'anon', ref: 'qqtcwxvbjmybyzubocgd' })]) {
        assert.throws(() => preparar(raiz, valor, arquivoLocal));
    }
    assert.throws(() => preparar(raiz, publica, '/caminho-inexistente/sdk.js'));
});
test('núcleo servido usa exclusivamente homologação e fonte original permanece intacta', () => {
    const original = fs.readFileSync(path.join(raiz, 'dashboard/dashboard.js'), 'utf8');
    const b = preparar(raiz, publica, arquivoLocal), servido = b.arquivo('/dashboard/dashboard.js');
    assert.ok(servido.includes(URL_BANCO)); assert.ok(servido.includes(publica));
    assert.ok(!servido.includes('qqtcwxvbjmybyzubocgd'));
    assert.equal(fs.readFileSync(path.join(raiz, 'dashboard/dashboard.js'), 'utf8'), original);
});
test('CSP bloqueia conexões de produção, APIs locais, workers e envio de formulário', () => {
    const b = preparar(raiz, publica, arquivoLocal);
    const conexoes = b.csp.split(';').find(x => x.trim().startsWith('connect-src'));
    assert.equal(conexoes.trim(), `connect-src ${URL_BANCO} wss://aopcnutzorzuyenzjbsk.supabase.co`);
    assert.match(b.csp, /form-action 'none'/); assert.match(b.csp, /worker-src 'none'/);
    for (const rota of ['/.git/config', '/.env', '/api/anexos-upload', '/app.js', '/scripts/homologacao-ltcat.cjs', '/../package.json']) assert.equal(b.arquivo(rota), null);
});
test('painel mantém ordem de scripts locais com SDK real, login Auth e navegação pelo menu', () => {
    const b = preparar(raiz, publica, arquivoLocal);
    assert.ok(b.html.indexOf('/__homol/sdk.js') < b.html.indexOf('src="dashboard.js?'));
    assert.ok(b.html.indexOf('src="dashboard.js?') < b.html.indexOf('src="modules/epi_estoque.js?'));
    assert.match(b.html, /id="navLtcat"/); assert.match(b.html, /__homol\/login.js/);
    assert.doesNotMatch(b.html, /<script[^>]+src="https?:/);
    assert.match(b.arquivo('/__homol/login.js'), /signInWithPassword/);
    assert.match(b.arquivo('/__homol/login.js'), /showDbPage\('ltcat'\)/);
});
