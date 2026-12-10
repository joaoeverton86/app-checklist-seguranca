const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const sw = fs.readFileSync(path.join(__dirname, '..', '..', 'sw.js'), 'utf8');
assert.match(sw, /cache-v225/);
assert.match(sw, /pathname\.startsWith\('\/api\/'\)/);

const handlers = {};
let buscasRede = 0;
const contexto = {
    URL,
    Promise,
    self: {
        addEventListener: (nome, fn) => { handlers[nome] = fn; },
        skipWaiting() {},
        clients: { claim() {} }
    },
    caches: {
        open: async () => ({ addAll: async () => {}, add: async () => {}, put: async () => {} }),
        match: async () => ({ origem: 'cache-da-raiz' }),
        keys: async () => []
    },
    fetch: async () => {
        buscasRede++;
        return { status: 200, clone() { return this; } };
    }
};
vm.createContext(contexto);
vm.runInContext(sw, contexto);

function disparar(url) {
    let resposta;
    handlers.fetch({
        request: { url, mode: 'cors' },
        respondWith(p) { resposta = p; }
    });
    return resposta;
}

assert.equal(
    disparar('https://app.local/api/anexos-drive-listar?categoria=treinamentos'),
    undefined,
    'a listagem da raiz não pode ser interceptada'
);
assert.equal(
    disparar('https://app.local/api/anexos-drive-listar?categoria=treinamentos&pastaId=1filho'),
    undefined,
    'abrir outra pasta não pode reutilizar a listagem em cache'
);
assert.equal(buscasRede, 0, 'a API segue direto para a rede, fora do service worker');

let campo;
handlers.fetch({
    request: { url: 'https://app.local/app.js?v=1', mode: 'same-origin' },
    respondWith(p) { campo = p; }
});
assert.ok(campo, 'o cache offline do aplicativo de campo continua ativo');

console.log('service worker não cacheia a API do Acervo');
