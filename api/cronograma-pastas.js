import { createHash } from 'node:crypto';
import { autenticarAnexos, exigirModulo } from '../lib/autorizacao-anexos.js';

const MIME = 'application/vnd.google-apps.folder';
const FOTOS_ROOT_OFICIAL_ID = '1qBwKmcprl_-NfCWgvD9-F4ibNZURf9j5';
const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
const MESES_TITULO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const CATEGORIA_POR_FONTE = {
    treinamentos: { nome: '01_Treinamentos', aliases: ['01_Treinamentos', '01 - Treinamentos', 'Treinamentos'] },
    ddsma: { nome: '02_DDSMA', aliases: ['02_DDSMA', '02 - DDSMA', 'DDSMA', 'DDS'] }
};

const hash = valor => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
const normalizar = nome => String(nome || '').normalize('NFC').toLocaleUpperCase('pt-BR').replace(/\s+[—–-]\s+/g, ' - ').replace(/\s+/g, ' ').trim();
const normalizarSemAcento = nome => normalizar(nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const falha = (status, mensagem) => Object.assign(new Error(mensagem), { status });

// Normaliza tanto "06.10.2026 — Tema" quanto "2026-10-06 - Tema" (montarEstruturaPastaFotos)
// para a mesma chave canônica "2026-10-06 - TEMA", evitando duplicar pastas entre os dois fluxos.
function chaveCanonicaTemaPasta(nome) {
    const norm = normalizar(nome);
    const mBr = norm.match(/^(\d{2})[./-](\d{2})[./-](\d{4})\s*-\s*(.+)$/);
    if (mBr) return `${mBr[3]}-${mBr[2]}-${mBr[1]} - ${mBr[4].trim()}`;
    const mIso = norm.match(/^(\d{4})-(\d{2})-(\d{2})\s*-\s*(.+)$/);
    if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]} - ${mIso[4].trim()}`;
    return norm;
}

function nomesMesEquivalentes(ano, mes) {
    const num = String(mes + 1).padStart(2, '0');
    const padrao = `${num}_${MESES[mes]}_${ano}`;
    const alternativas = [
        padrao,
        `${ano}-${num} - ${MESES_TITULO[mes]}`,
        `${ano}-${num} - ${MESES[mes]}`,
        `${num} - ${MESES_TITULO[mes]}`,
        `${num} - ${MESES[mes]}`,
        `${num}_${MESES[mes]}`
    ];
    return {
        padrao,
        chaves: new Set(alternativas.map(normalizarSemAcento))
    };
}

function nomesCategoriaEquivalentes(fonte) {
    const cfg = CATEGORIA_POR_FONTE[fonte];
    return {
        padrao: cfg.nome,
        chaves: new Set(cfg.aliases.map(normalizarSemAcento))
    };
}

function filtrarPorChaves(lista, chaves) {
    return (lista || []).filter(f => chaves.has(normalizarSemAcento(f.name)));
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });
    try {
        const { mes, ano, fonte, pastaId = '', confirmar = false, assinatura } = req.body || {};
        const pastaIdLimpo = typeof pastaId === 'string' ? pastaId.trim() : '';
        if (
            !Number.isInteger(mes) || mes < 0 || mes > 11 ||
            !Number.isInteger(ano) || ano < 2000 || ano > 2100 ||
            !['ddsma', 'treinamentos'].includes(fonte) ||
            (pastaIdLimpo && !/^[\w-]{10,150}$/.test(pastaIdLimpo)) ||
            typeof confirmar !== 'boolean'
        ) {
            throw falha(400, 'Informe competência, calendário e destino válidos.');
        }

        const acesso = await autenticarAnexos(req);
        if (acesso.saude) throw falha(403, 'Perfil restrito ao módulo de saúde.');
        try { exigirModulo(acesso, 'relatoriosms', true); }
        catch (err) {
            if (err.status !== 403) throw err;
            exigirModulo(acesso, fonte, true);
        }

        const authorization = req.headers.authorization || '';
        const apikey = process.env.SUPABASE_ANON_KEY || req.headers.apikey;
        if (!authorization.startsWith('Bearer ') || !apikey) throw falha(401, 'Entre com uma conta autenticada para preparar pastas.');
        const base = process.env.SUPABASE_URL || 'https://qqtcwxvbjmybyzubocgd.supabase.co';
        async function banco(caminho, opcoes = {}) {
            const r = await fetch(base + caminho, { ...opcoes, redirect: 'error', headers: { apikey, Authorization: authorization, 'Content-Type': 'application/json', ...opcoes.headers }, signal: AbortSignal.timeout(15000) });
            if (!r.ok) throw falha(r.status === 401 || r.status === 403 ? r.status : 502, 'Não foi possível consultar ou reservar a pasta no sistema.');
            return r.status === 204 ? null : r.json();
        }

        const prefixo = `${ano}-${String(mes + 1).padStart(2, '0')}`;
        const inicio = prefixo + '-01';
        const fim = prefixo + '-' + new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
        const tabela = fonte === 'ddsma' ? 'dds_temas_cronograma' : 'treinamentos_cronograma';
        const dataCampo = fonte === 'ddsma' ? 'data' : 'data_prevista';
        const rows = await banco(`/rest/v1/${tabela}?select=*&${dataCampo}=gte.${inicio}&${dataCampo}=lte.${fim}&order=${dataCampo}.asc&limit=201`);
        if (rows.length > 200) throw falha(400, 'Há mais de 200 eventos no mês. Divida a preparação antes de prosseguir.');
        const catalogo = fonte === 'treinamentos' ? await banco('/rest/v1/treinamentos_catalogo?select=id,nome&limit=1000') : [];
        const grupos = new Map();
        for (const row of rows) {
            if (['cancelado', 'cancelada'].includes(String(row.status || '').toLowerCase())) continue;
            const dia = String(row[dataCampo] || '').slice(0, 10);
            const tema = String(fonte === 'ddsma' ? row.tema || '' : catalogo.find(c => String(c.id) === String(row.treinamento_cod))?.nome || '').trim();
            if (!tema || tema.length > 200 || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || new Date(dia + 'T12:00:00Z').toISOString().slice(0, 10) !== dia) {
                throw falha(400, 'Há evento com tema ou data inválida. Corrija o cronograma antes de gerar as pastas.');
            }
            const nome = dia.split('-').reverse().join('.') + ' — ' + tema;
            const chave = normalizar(nome);
            if (!grupos.has(chave)) grupos.set(chave, { nome, data: dia, tema, eventos: [] });
            grupos.get(chave).eventos.push(String(row.id));
        }
        const plano = [...grupos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        plano.forEach(item => item.eventos.sort());

        if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REFRESH_TOKEN) {
            throw falha(503, 'A integração de escrita com o Drive não está configurada.');
        }
        const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            redirect: 'error',
            body: new URLSearchParams({
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET,
                refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
                grant_type: 'refresh_token'
            }),
            signal: AbortSignal.timeout(15000)
        });
        const token = await tokenResp.json();
        if (!tokenResp.ok || !token.access_token) {
            throw falha(503, 'Reconecte a integração com o Google Drive para permitir a criação de pastas.');
        }

        async function drive(caminho, parametros = {}, opcoes = {}) {
            const url = new URL('https://www.googleapis.com/drive/v3/' + caminho);
            for (const [k, v] of Object.entries(parametros)) url.searchParams.set(k, v);
            const r = await fetch(url, { ...opcoes, redirect: 'error', headers: { Authorization: 'Bearer ' + token.access_token, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000) });
            if (!r.ok) throw falha(r.status === 409 ? 409 : 502, 'Não foi possível consultar ou criar a pasta no Drive.');
            return r.json();
        }
        const listar = async q => {
            const itens = []; let pageToken;
            do {
                const r = await drive('files', { q, fields: 'files(id,name,parents,mimeType,trashed),nextPageToken', pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(pageToken ? { pageToken } : {}) });
                itens.push(...(r.files || [])); pageToken = r.nextPageToken;
                if (itens.length > 2000) throw falha(400, 'Pasta com muitos itens para esta operação.');
            } while (pageToken);
            return itens;
        };

        const raizEnv = typeof process.env.GOOGLE_DRIVE_FOTOS_ROOT_ID === 'string' ? process.env.GOOGLE_DRIVE_FOTOS_ROOT_ID.trim() : '';
        const modoAutomatico = !pastaIdLimpo || pastaIdLimpo === FOTOS_ROOT_OFICIAL_ID;
        if (modoAutomatico && raizEnv && raizEnv !== FOTOS_ROOT_OFICIAL_ID) {
            throw falha(409, 'A variável GOOGLE_DRIVE_FOTOS_ROOT_ID no servidor aponta para outra pasta diferente da raiz oficial de Fotos & Evidências. Alinhe a configuração antes de prosseguir.');
        }
        const raiz = modoAutomatico ? FOTOS_ROOT_OFICIAL_ID : (raizEnv || FOTOS_ROOT_OFICIAL_ID);

        async function consultarReservaPasta(paiId, nomePasta) {
            const id = 'drivepasta_' + hash([paiId, normalizar(nomePasta)]);
            const caminho = '/rest/v1/configuracoes_sistema?id=eq.' + id + '&select=valor';
            const reservas = await banco(caminho);
            return reservas[0]?.valor || null;
        }

        async function garantirPastaComReserva(paiId, nomePasta) {
            const id = 'drivepasta_' + hash([paiId, normalizar(nomePasta)]);
            const caminho = '/rest/v1/configuracoes_sistema?id=eq.' + id + '&select=valor';
            let reservas = await banco(caminho);
            if (!reservas.length) {
                const gerado = await drive('files/generateIds', { count: '1', space: 'drive', type: 'files' });
                const valor = { driveId: gerado.ids[0], pastaId: paiId, nome: nomePasta };
                const gravar = await fetch(base + '/rest/v1/configuracoes_sistema', {
                    method: 'POST',
                    redirect: 'error',
                    headers: { apikey, Authorization: authorization, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id, valor, descricao: 'Reserva de pasta do cronograma no Drive', atualizado_em: new Date().toISOString() }),
                    signal: AbortSignal.timeout(15000)
                });
                if (!gravar.ok && gravar.status !== 409) throw falha(403, 'Não foi possível reservar a pasta. Confira sua permissão de gravação.');
                reservas = await banco(caminho);
            }
            const reserva = reservas[0]?.valor;
            if (!/^[\w-]{10,150}$/.test(reserva?.driveId || '') || reserva.pastaId !== paiId || normalizar(reserva.nome) !== normalizar(nomePasta)) {
                throw falha(409, 'Reserva de pasta inconsistente. Solicite conferência administrativa.');
            }
            let situacao = 'criada';
            try {
                await drive('files', { supportsAllDrives: 'true', fields: 'id' }, { method: 'POST', body: JSON.stringify({ id: reserva.driveId, name: nomePasta, mimeType: MIME, parents: [paiId] }) });
            } catch (err) {
                const encontrada = await drive('files/' + reserva.driveId, { fields: 'id,name,parents,trashed,mimeType', supportsAllDrives: 'true' });
                if (encontrada.trashed || encontrada.mimeType !== MIME || !encontrada.parents?.includes(paiId) || normalizar(encontrada.name) !== normalizar(nomePasta)) throw err;
                situacao = 'existente';
            }
            return { id: reserva.driveId, situacao };
        }

        const mesInfo = nomesMesEquivalentes(ano, mes);
        const catInfo = nomesCategoriaEquivalentes(fonte);

        if (!modoAutomatico) {
            // Fluxo legado preservado: destino explícito na pasta mensal dentro da raiz oficial.
            const versaoLegada = hash([pastaIdLimpo, fonte, mes, ano, plano]);
            if (confirmar && assinatura !== versaoLegada) throw falha(409, 'O cronograma mudou. Gere e confira uma nova prévia.');

            const destino = await drive('files/' + pastaIdLimpo, { fields: 'id,name,mimeType,parents,trashed', supportsAllDrives: 'true' });
            if (destino.mimeType !== MIME || destino.trashed || !mesInfo.chaves.has(normalizarSemAcento(destino.name))) {
                throw falha(400, `Escolha a pasta do mês ${mesInfo.padrao} ou use a raiz oficial de Fotos & Evidências.`);
            }
            let atual = destino; let dentro = false;
            for (let i = 0; i < 12; i++) {
                if (atual.id === raiz || (atual.parents || []).includes(raiz)) { dentro = true; break; }
                if (!atual.parents?.length) break;
                atual = await drive('files/' + atual.parents[0], { fields: 'id,parents', supportsAllDrives: 'true' });
            }
            if (!dentro) throw falha(403, 'A pasta está fora do acervo oficial de fotos.');

            const existentes = await listar(`'${pastaIdLimpo}' in parents and mimeType='${MIME}' and trashed=false`);
            const resultados = [];
            for (const item of plano) {
                const chaveItem = chaveCanonicaTemaPasta(item.nome);
                const iguais = existentes.filter(f => chaveCanonicaTemaPasta(f.name) === chaveItem);
                if (iguais.length > 1) throw falha(409, 'Há pastas duplicadas para ' + item.nome + '. Confira no Drive antes de continuar.');
                resultados.push({ ...item, id: iguais[0]?.id || null, situacao: iguais.length ? 'existente' : 'criar' });
            }
            if (!confirmar) return res.status(200).json({ assinatura: versaoLegada, modo: 'pasta_mensal', pasta: destino.name, caminho: destino.name, estrutura: [], itens: resultados });

            for (const item of resultados) {
                if (item.id) continue;
                const criada = await garantirPastaComReserva(pastaIdLimpo, item.nome);
                item.id = criada.id;
                item.situacao = criada.situacao;
            }
            return res.status(200).json({ assinatura: versaoLegada, modo: 'pasta_mensal', pasta: destino.name, caminho: destino.name, estrutura: [], itens: resultados });
        }

        // Modo automático a partir da raiz oficial: Raiz / Ano / Mês / Categoria / Data — Tema
        const pastaRaiz = await drive('files/' + raiz, { fields: 'id,name,mimeType,trashed', supportsAllDrives: 'true' });
        if (pastaRaiz.mimeType !== MIME || pastaRaiz.trashed) {
            throw falha(403, 'A pasta raiz oficial de fotos não está acessível ou está na lixeira.');
        }

        const nomeAno = String(ano);
        const filhosRaiz = await listar(`'${raiz}' in parents and mimeType='${MIME}' and trashed=false`);
        const anosIguais = filhosRaiz.filter(f => normalizar(f.name) === normalizar(nomeAno));
        if (anosIguais.length > 1) throw falha(409, `Há pastas duplicadas para o ano ${nomeAno}. Confira no Drive antes de continuar.`);
        const pastaAno = anosIguais[0] || null;

        let pastaMes = null;
        if (pastaAno) {
            const filhosAno = await listar(`'${pastaAno.id}' in parents and mimeType='${MIME}' and trashed=false`);
            const mesesIguais = filtrarPorChaves(filhosAno, mesInfo.chaves);
            if (mesesIguais.length > 1) throw falha(409, `Há pastas duplicadas para o mês ${mesInfo.padrao}. Confira no Drive antes de continuar.`);
            pastaMes = mesesIguais[0] || null;
        }

        let pastaCat = null;
        if (pastaMes) {
            const filhosMes = await listar(`'${pastaMes.id}' in parents and mimeType='${MIME}' and trashed=false`);
            const catsIguais = filtrarPorChaves(filhosMes, catInfo.chaves);
            if (catsIguais.length > 1) throw falha(409, `Há pastas duplicadas para a categoria ${catInfo.padrao}. Confira no Drive antes de continuar.`);
            pastaCat = catsIguais[0] || null;
        }

        const estrutura = [
            { nivel: 'ano', nome: pastaAno?.name || nomeAno, id: pastaAno?.id || null, situacao: pastaAno ? 'existente' : 'criar' },
            { nivel: 'mes', nome: pastaMes?.name || mesInfo.padrao, id: pastaMes?.id || null, situacao: pastaMes ? 'existente' : 'criar' },
            { nivel: 'categoria', nome: pastaCat?.name || catInfo.padrao, id: pastaCat?.id || null, situacao: pastaCat ? 'existente' : 'criar' }
        ];

        // Vincula a assinatura à estrutura resolvida (nome + ID pré-existente), reconhecendo níveis
        // já criados por reserva própria para permitir retentativa segura em falha parcial.
        const assinaturaEstrutura = [];
        let paiAssinaturaId = raiz;
        for (const nivel of estrutura) {
            let idExterno = nivel.id;
            if (nivel.id && paiAssinaturaId) {
                const reservaPropria = await consultarReservaPasta(paiAssinaturaId, nivel.nome);
                if (reservaPropria && reservaPropria.driveId === nivel.id) idExterno = null;
            }
            assinaturaEstrutura.push({ nivel: nivel.nivel, nome: normalizar(nivel.nome), idExterno });
            paiAssinaturaId = nivel.id;
        }

        const versaoAuto = hash(['automatico', raiz, fonte, mes, ano, assinaturaEstrutura, plano]);
        if (confirmar && assinatura !== versaoAuto) {
            throw falha(409, 'O cronograma ou a estrutura de pastas mudou. Gere e confira uma nova prévia.');
        }

        const existentesTema = pastaCat
            ? await listar(`'${pastaCat.id}' in parents and mimeType='${MIME}' and trashed=false`)
            : [];
        const resultados = [];
        for (const item of plano) {
            const chaveItem = chaveCanonicaTemaPasta(item.nome);
            const iguais = existentesTema.filter(f => chaveCanonicaTemaPasta(f.name) === chaveItem);
            if (iguais.length > 1) throw falha(409, 'Há pastas duplicadas para ' + item.nome + '. Confira no Drive antes de continuar.');
            resultados.push({ ...item, id: iguais[0]?.id || null, situacao: iguais.length ? 'existente' : 'criar' });
        }

        const caminho = [pastaRaiz.name || 'SST - Fotos & Evidências', ...estrutura.map(e => e.nome)].join(' / ');
        if (!confirmar) {
            return res.status(200).json({
                assinatura: versaoAuto,
                modo: 'automatico',
                raizId: raiz,
                pasta: estrutura[2].nome,
                caminho,
                estrutura,
                itens: resultados
            });
        }

        // Confirmação: cria/reutiliza níveis estruturais faltantes (Ano -> Mês -> Categoria) e depois cada tema
        if (resultados.length > 0) {
            let paiAtualId = raiz;
            for (const nivel of estrutura) {
                if (!nivel.id) {
                    const criada = await garantirPastaComReserva(paiAtualId, nivel.nome);
                    nivel.id = criada.id;
                    nivel.situacao = criada.situacao;
                }
                paiAtualId = nivel.id;
            }

            for (const item of resultados) {
                if (item.id) continue;
                const criada = await garantirPastaComReserva(paiAtualId, item.nome);
                item.id = criada.id;
                item.situacao = criada.situacao;
            }
        }

        return res.status(200).json({
            assinatura: versaoAuto,
            modo: 'automatico',
            raizId: raiz,
            pasta: estrutura[2].nome,
            caminho,
            estrutura,
            itens: resultados
        });
    } catch (err) {
        return res.status(err.status || 502).json({ erro: err.message && err.status ? err.message : 'Falha na preparação. Algumas pastas podem ter sido criadas; consulte a prévia novamente para continuar com segurança.' });
    }
}
