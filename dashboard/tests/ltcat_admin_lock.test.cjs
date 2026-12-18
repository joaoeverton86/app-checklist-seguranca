// Validação em sandbox JS/SQL estático (sem Postgres ao vivo; @electric-sql/pglite não está disponível).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.resolve(__dirname, '../..');
const caminhoMigracao = path.join(raiz, 'supabase/migrations/20261218150000_ltcat_etapa2_admin_lock.sql');
const caminhoAntigo = path.join(raiz, 'supabase/migrations/20261218_ltcat_etapa2_admin_lock.sql');
const sql = fs.readFileSync(caminhoMigracao, 'utf8');

function extrairBlocoFuncao(nomeFuncao) {
    const inicio = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${nomeFuncao}(`);
    assert.ok(inicio !== -1, `Função ${nomeFuncao} não encontrada na migração`);
    const fim = sql.indexOf('$$;', inicio);
    assert.ok(fim !== -1, `Fim da função ${nomeFuncao} não encontrado`);
    return sql.slice(inicio, fim);
}

// ============================================================
// 1. Prefixo único da migração e remoção do arquivo antigo
// ============================================================
test('migração corretiva usa prefixo único 20261218150000 e arquivo antigo não existe', () => {
    assert.ok(fs.existsSync(caminhoMigracao), '20261218150000_ltcat_etapa2_admin_lock.sql deve existir');
    assert.equal(fs.existsSync(caminhoAntigo), false, '20261218_ltcat_etapa2_admin_lock.sql antigo não deve existir');
});

// ============================================================
// 2. Migration contém pg_advisory_xact_lock com chave de 64 bits nas duas funções
// ============================================================
test('migração corretiva contém pg_advisory_xact_lock(hashtext(\'ltcat\'), hashtext(\'acessos_admin\')) nas duas funções', () => {
    const ocorrencias = sql.match(/pg_advisory_xact_lock\(hashtext\('ltcat'\),\s*hashtext\('acessos_admin'\)\)/g);
    assert.ok(ocorrencias, 'pg_advisory_xact_lock de 64 bits não encontrado na migração');
    assert.equal(ocorrencias.length, 2,
        `Esperado 2 pg_advisory_xact_lock (conceder + revogar), encontrado ${ocorrencias.length}`);
});

// ============================================================
// 3. Rejeição de p_papel IS NULL e checagem de rebaixamento com IS DISTINCT FROM
// ============================================================
test('conceder_ltcat_acesso rejeita p_papel IS NULL (22023) e usa IS DISTINCT FROM \'administrador\'', () => {
    const bloco = extrairBlocoFuncao('conceder_ltcat_acesso');
    assert.match(
        bloco,
        /IF\s+p_usuario\s+IS\s+NULL\s+OR\s+p_papel\s+IS\s+NULL\s+OR\s+p_papel\s+NOT\s+IN\s*\('leitor','editor','administrador'\)\s+THEN\s+RAISE\s+EXCEPTION\s+'ACESSO_INVALIDO'\s+USING\s+ERRCODE\s*=\s*'22023'/i
    );
    assert.match(bloco, /IF\s+p_papel\s+IS\s+DISTINCT\s+FROM\s+'administrador'/i);
    assert.doesNotMatch(bloco, /p_papel\s*<>\s*'administrador'/i);
});

// ============================================================
// 4. Ordem estrutural em cada função: pré-validação -> lock -> revalidação -> count
// ============================================================
for (const nomeFuncao of ['conceder_ltcat_acesso', 'revogar_ltcat_acesso']) {
    test(`${nomeFuncao}: valida antes do lock, adquire lock e revalida ltcat_papel_atual() pós-lock antes de count(*)`, () => {
        const bloco = extrairBlocoFuncao(nomeFuncao);
        const posLock = bloco.indexOf("pg_advisory_xact_lock(hashtext('ltcat'), hashtext('acessos_admin'))");
        const posCount = bloco.indexOf('SELECT count(*)');
        const posPrimeiroPapel = bloco.indexOf('public.ltcat_papel_atual()');
        const posRevalidacaoPapel = bloco.indexOf('public.ltcat_papel_atual()', posLock);
        const posParamNull = bloco.indexOf('p_usuario IS NULL');

        assert.ok(posPrimeiroPapel !== -1 && posPrimeiroPapel < posLock,
            `${nomeFuncao}: ltcat_papel_atual() deve ser verificado antes do lock`);
        assert.ok(posParamNull !== -1 && posParamNull < posLock,
            `${nomeFuncao}: parâmetros inválidos (p_usuario IS NULL) devem ser barrados antes do lock`);
        assert.ok(posLock !== -1, `${nomeFuncao}: lock ausente`);
        assert.ok(posRevalidacaoPapel !== -1 && posRevalidacaoPapel > posLock,
            `${nomeFuncao}: ltcat_papel_atual() deve ser revalidado DEPOIS do lock`);
        assert.ok(posCount !== -1 && posLock < posCount && posRevalidacaoPapel < posCount,
            `${nomeFuncao}: lock e revalidação pós-lock devem ocorrer antes de SELECT count(*)`);
    });
}

// ============================================================
// 5. Migration levanta ULTIMO_ADMINISTRADOR e preserva atributos de segurança
// ============================================================
test('migração corretiva levanta ULTIMO_ADMINISTRADOR (22023) e preserva atributos de segurança', () => {
    const ocorrencias = sql.match(/ULTIMO_ADMINISTRADOR/g);
    assert.ok(ocorrencias, 'ULTIMO_ADMINISTRADOR não encontrado');
    assert.equal(ocorrencias.length, 2,
        `Esperado 2 ocorrências de ULTIMO_ADMINISTRADOR, encontrado ${ocorrencias.length}`);
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.conceder_ltcat_acesso\(uuid, text\) FROM PUBLIC, anon/);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.conceder_ltcat_acesso\(uuid, text\) TO authenticated/);
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.revogar_ltcat_acesso\(uuid\) FROM PUBLIC, anon/);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.revogar_ltcat_acesso\(uuid\) TO authenticated/);
    assert.match(sql, /SECURITY DEFINER/);
    assert.match(sql, /SET search_path = pg_catalog, public/);
    assert.match(sql, /NOTIFY pgrst, 'reload schema'/);
});

// ============================================================
// 6. Modelo de corrida JS: sem lock zera admins vs com lock mantém >= 1 admin
// ============================================================
test('sem advisory lock, duas operações simultâneas podem zerar administradores', () => {
    let adminCount = 2;
    const snapshot = adminCount;
    const operacoes = [
        { tipo: 'rebaixar', alvoAdmin: true, count: snapshot },
        { tipo: 'revogar', alvoAdmin: true, count: snapshot }
    ];
    operacoes.forEach(op => {
        if ((op.tipo === 'rebaixar' || op.tipo === 'revogar') && op.alvoAdmin && op.count > 1) {
            adminCount--;
        }
    });
    assert.equal(adminCount, 0,
        'Sem lock, duas operações simultâneas reduzem count para 0');
});

test('com advisory lock, duas operações simultâneas nunca deixam 0 administradores', async () => {
    let adminCount = 2;
    let lock = false;

    const acquireLock = async () => {
        while (lock) await new Promise(resolve => setTimeout(resolve, 0));
        lock = true;
    };
    const releaseLock = () => { lock = false; };

    const operar = async (alvoEhAdmin) => {
        await acquireLock();
        try {
            const count = adminCount;
            if (alvoEhAdmin && count <= 1) {
                return { resultado: 'ULTIMO_ADMINISTRADOR', errcode: '22023', countDepois: count };
            }
            adminCount = count - 1;
            return { resultado: 'ok', countDepois: adminCount };
        } finally {
            releaseLock();
        }
    };

    const [r1, r2] = await Promise.all([operar(true), operar(true)]);

    assert.ok(adminCount >= 1,
        `Com advisory lock, count deve ser >= 1. Valor atual: ${adminCount}`);
    const falhas = [r1, r2].filter(r => r.resultado === 'ULTIMO_ADMINISTRADOR');
    assert.equal(falhas.length, 1,
        'Exatamente uma das operações deve falhar com ULTIMO_ADMINISTRADOR');
});

// ============================================================
// 7. Revalidação pós-lock barra administrador revogado enquanto aguardava o lock
// ============================================================
test('administrador revogado enquanto aguardava o lock falha na revalidação pós-lock com ACESSO_NEGADO (42501)', async () => {
    const papeis = new Map([
        ['adminA', 'administrador'],
        ['adminB', 'administrador']
    ]);
    let lock = false;
    const acquireLock = async () => {
        while (lock) await new Promise(resolve => setTimeout(resolve, 0));
        lock = true;
    };
    const releaseLock = () => { lock = false; };

    const revogar = async (autor, alvo) => {
        if (papeis.get(autor) !== 'administrador') {
            return { erro: 'ACESSO_NEGADO', errcode: '42501' };
        }
        await acquireLock();
        try {
            if (papeis.get(autor) !== 'administrador') {
                return { erro: 'ACESSO_NEGADO', errcode: '42501' };
            }
            papeis.delete(alvo);
            return { ok: true };
        } finally {
            releaseLock();
        }
    };

    // adminA revoga adminB primeiro; adminB passou da pré-validação e esperou o lock.
    const [resA, resB] = await Promise.all([
        revogar('adminA', 'adminB'),
        revogar('adminB', 'adminA')
    ]);

    assert.deepEqual(resA, { ok: true });
    assert.deepEqual(resB, { erro: 'ACESSO_NEGADO', errcode: '42501' });
    assert.equal(papeis.get('adminA'), 'administrador');
});
