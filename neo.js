
import {
    doc,


    
    collection,
    query,
    where,
    getDoc,
    getDocs,
    onSnapshot,
    setDoc,
    updateDoc,
    deleteDoc,
    addDoc,
    writeBatch,
    runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
    setPersistence,
    browserLocalPersistence,
    createUserWithEmailAndPassword,
    updateProfile,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    deleteUser,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { app, auth, db } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
/* ==========================================
   NEO FLUX - PREÇOS PÚBLICOS DO FIREBASE
========================================== */

const precosPublicosNeo = {};

const precosPadraoNeo = {
    start: 9.99,
    pro: 29.90,
    elite: 59.90,
    elite_premium: 99.90,
    fvm_start: 49.99,
    fvm_pro: 79.99,
    fvm_elite: 99.99,
    fvm_elite_premium: 149.99
};

function moedaNeo(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function dataLocalNeo() {
    const agora = new Date();

    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function ofertaNeo(dados, padrao) {
    const normal = Number(dados?.normal ?? padrao);

    const promocional = dados?.promocional == null
        ? null
        : Number(dados.promocional);

    const hoje = dataLocalNeo();

    const promocaoAtiva =
        dados?.ativo === true &&
        Number.isFinite(promocional) &&
        promocional >= 0 &&
        promocional < normal &&
        Boolean(dados.inicio) &&
        Boolean(dados.fim) &&
        hoje >= dados.inicio &&
        hoje <= dados.fim;

    return {
        normal,
        atual: promocaoAtiva ? promocional : normal,
        promocaoAtiva,
        fim: dados?.fim || ""
    };
}

function obterPrecoPlanoNeo(id) {
    if (!Object.prototype.hasOwnProperty.call(precosPadraoNeo, id)) {
        return null;
    }

    const dados = precosPublicosNeo[id] || {};

    return {
        mensalidade: ofertaNeo(
            dados,
            precosPadraoNeo[id]
        ),

        implantacao: ofertaNeo(
            dados.implantacao,
            99.99
        ),

        aplicacao: dados.aplicacao || "primeira_mensalidade"
    };
}

function desenharPrecoNeo(elemento, oferta) {
    if (!elemento) return;

    elemento.replaceChildren();

    if (oferta.promocaoAtiva) {
        const antigo = document.createElement("del");
        antigo.textContent = moedaNeo(oferta.normal);

        const atual = document.createElement("strong");
        atual.textContent = moedaNeo(oferta.atual);

        const validade = document.createElement("small");
        validade.textContent =
            "Oferta até " +
            oferta.fim.split("-").reverse().join("/");

        elemento.append(antigo, atual, validade);
    } else {
        elemento.textContent = moedaNeo(oferta.atual);
    }
}

function atualizarCardsPublicosNeo() {
    for (const [id, padrao] of Object.entries(precosPadraoNeo)) {
        const dados = precosPublicosNeo[id] || {};
        const mensalidade = ofertaNeo(dados, padrao);

        const seletor = id.startsWith("fvm_")
            ? `.card-fvm-sub [data-plano="${id}"]`
            : `.card-plano[data-plano="${id}"]`;

       const card = id.startsWith("fvm_")
    ? document.querySelector(
        `.card-fvm-sub:has(.btn-fvm-subplano[data-plano="${id}"])`
      )
    : document.querySelector(
        `.card-plano[data-plano="${id}"]`
      );
        if (!card) continue;

        const preco = card.querySelector(".preco");
        desenharPrecoNeo(preco, mensalidade);

        // Informação adicional de implantação
        let info = card.querySelector(".neo-info-implantacao");

        if (!info) {
            info = document.createElement("p");
            info.className = "neo-info-implantacao";
            preco?.after(info);
        }

        const implantacao = ofertaNeo(
            dados.implantacao,
            99.99
        );

        info.textContent =
            "Implantação única: " + moedaNeo(implantacao.atual);

        if (implantacao.promocaoAtiva) {
            info.textContent += " (oferta especial)";
        }
    }

    // Atualiza o preço inicial exibido no card FVM
    const fvm = document.querySelector("#card-fvm .preco");

    if (fvm) {
        const valores = Object.keys(precosPadraoNeo)
            .filter(id => id.startsWith("fvm_"))
            .map(id => ofertaNeo(
                precosPublicosNeo[id],
                precosPadraoNeo[id]
            ).atual);

        fvm.textContent = "A partir de " +
            moedaNeo(Math.min(...valores));
    }
}

async function carregarPrecosPublicosNeo() {
    try {
        const referencia = doc(
            db,
            "config_admin",
            "precos_promocoes"
        );

        const snapshot = await getDoc(referencia);

        if (!snapshot.exists()) {
            console.warn("Configuração de preços ainda não publicada.");
            return;
        }

        const planos = snapshot.data().planos || {};
      console.log("🔍 PLANOS SALVOS NO FIREBASE:", planos);
console.log("🔍 DADOS DO START:", planos.start);

        for (const id of Object.keys(precosPadraoNeo)) {
            if (planos[id]) {
                precosPublicosNeo[id] = planos[id];
            }
        }

        atualizarCardsPublicosNeo();

        console.log("💜 Preços públicos carregados do Firebase.");

    } catch (erro) {
        console.error(
            "Não foi possível carregar os preços públicos:",
            erro
        );
    }
}

atualizarCardsPublicosNeo();
carregarPrecosPublicosNeo();


console.log("Firebase conectado com sucesso! O erro do projectId sumiu!");

setPersistence(auth, browserLocalPersistence).catch((error) => {
    console.error("Erro ao configurar persistência do login:", error);
});

let subsiteAtualId = "";
Object.defineProperty(window, 'neoFluxStoreSubsiteId', { configurable:true, get:()=>subsiteAtualId });
let planoAtual = "";
const NEO_PLANO_STORAGE_KEY = 'neo_plano_selecionado';
function neoPlanoValido(valor) {
    const id = String(valor || '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(precosPadraoNeo, id) ? id : '';
}
function neoSalvarPlanoSelecionado(valor) {
    const id = neoPlanoValido(valor);
    if (!id) return '';
    planoAtual = id;
    try { localStorage.setItem(NEO_PLANO_STORAGE_KEY, id); } catch (_) {}
    return id;
}
function neoRecuperarPlanoSelecionado(...candidatos) {
    for (const candidato of candidatos) {
        const id = neoPlanoValido(candidato);
        if (id) return neoSalvarPlanoSelecionado(id);
    }
    try {
        const salvo = neoPlanoValido(localStorage.getItem(NEO_PLANO_STORAGE_KEY));
        if (salvo) return neoSalvarPlanoSelecionado(salvo);
    } catch (_) {}
    return '';
}
let festasGlobais = [];
let kitsDoSubsite = [];
let contratosSalvos = []; 

window.neoflux_planoFVM = null;

// ==========================================
// 3. REGRAS E TEXTOS
// ==========================================

const termosPlanos = {
    start: `<h3>Plano Start</h3><p>Ideal para começar. Inclui 1 subsite, 1 login por subsite e armazenamento local.</p>`,
    pro: `<h3>Plano Pro</h3><p>Para quem quer crescer. Inclui 1 subsite, até 2 logins, armazenamento em nuvem e agendamento de reuniões.</p>`,
    elite: `<h3>Plano Elite</h3><p>A experiência completa. Múltiplos subsites, múltiplos logins, nuvem completa e reuniões ilimitadas.</p>`,
    elite_premium: `<h3>Plano Elite Premium</h3><p>Todas as ferramentas do Elite + Gerador de Contratos exclusivo.</p>`,
    fvm_start: `<h3>Plano FVM Start</h3><p><strong>Faça Você Mesmo</strong> — versão de entrada. Mesmos recursos do Start (com limite de Kits).</p>`,
    fvm_pro: `<h3>Plano FVM Pro</h3><p><strong>Faça Você Mesmo</strong> — intermediário. Mesmos recursos do Pro.</p>`,
    fvm_elite: `<h3>Plano FVM Elite</h3><p><strong>Faça Você Mesmo</strong> — completo. Mesmos recursos do Elite.</p>`,
    fvm_elite_premium: `<h3>Plano FVM Elite Premium</h3><p><strong>Faça Você Mesmo</strong> — avançado. Tudo do Elite, sem contratos.</p>`
};

// Limites de subsites definidos mais abaixo em limitesPlanosBase.

// ==========================================
// PERMISSÕES E LIMITES DOS PLANOS NEOFLUX FESTAS
// ==========================================
// As permissões abaixo controlam o acesso às abas do módulo Festas.
// Start: R$ 9,99 | Pro: R$ 29,90 | Elite: R$ 59,90 | Elite Premium: R$ 99,90

const recursosPlanosBase = {
    start: { kits: true, relatorios: true, assistente: true, valores: false, contratos: false, sugestaoMensagem: false, analista: false, planilhas: false },
    pro: { kits: true, relatorios: true, assistente: true, valores: true, contratos: true, sugestaoMensagem: true, analista: false, planilhas: true },
    elite: { kits: true, relatorios: true, assistente: true, valores: true, contratos: true, sugestaoMensagem: true, analista: true, planilhas: true },
    elite_premium: { kits: true, relatorios: true, assistente: true, valores: true, contratos: true, sugestaoMensagem: true, analista: true, planilhas: true }
};

const NEO_FESTAS_PLANOS = {
    start: {
        abas: ['dashboard','pdv','estoque','kits','relatorios','marketplace','orcamentos'],
        limites: { produtos: 50, clientes: 30, locacoes: 15, kits: 10, usuarios: 1, orcamentos: 20, vitrines: 1, fornecedores: 5, veiculos: 0, funcionarios: 1, contratos: 0 }
    },
    pro: {
        abas: ['dashboard','pdv','estoque','kits','relatorios','marketplace','orcamentos','logistica','separacao','contratos','financeiro','crm','reunioes','campanhas','funcionarios'],
        limites: { produtos: 500, clientes: 500, locacoes: 150, kits: 100, usuarios: 5, orcamentos: 200, vitrines: 1, fornecedores: 30, veiculos: 3, funcionarios: 5, contratos: 5 }
    },
    elite: {
        abas: ['dashboard','pdv','estoque','kits','relatorios','marketplace','orcamentos','logistica','separacao','contratos','financeiro','crm','reunioes','campanhas','funcionarios','analista','indicadores','comissoes','metas'],
        limites: { produtos: 2500, clientes: 3000, locacoes: 700, kits: 500, usuarios: 15, orcamentos: 1000, vitrines: 1, fornecedores: 100, veiculos: 10, funcionarios: 15, contratos: 20 }
    },
    elite_premium: {
        abas: ['dashboard','pdv','estoque','kits','relatorios','marketplace','orcamentos','logistica','separacao','contratos','financeiro','crm','reunioes','campanhas','funcionarios','analista','indicadores','comissoes','metas','multiunidades','neoatendente'],
        limites: { produtos: Infinity, clientes: Infinity, locacoes: Infinity, kits: Infinity, usuarios: 30, orcamentos: Infinity, vitrines: 1, fornecedores: Infinity, veiculos: 30, funcionarios: 30, contratos: Infinity, filiais: 10 }
    }
};

function neoNormalizarPlanoFestas(plano) {
    const p = String(plano || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    const limpo = p.replace(/^festas_/, '').replace(/^neo_festas_/, '');
    return Object.prototype.hasOwnProperty.call(NEO_FESTAS_PLANOS, limpo) ? limpo : 'start';
}

function neoFestasTemAba(aba, plano = planoAtual) {
    const regras = NEO_FESTAS_PLANOS[neoNormalizarPlanoFestas(plano)];
    return !!regras && regras.abas.includes(aba);
}

function neoFestasLimite(tipo, plano = planoAtual) {
    const regras = NEO_FESTAS_PLANOS[neoNormalizarPlanoFestas(plano)];
    return regras?.limites?.[tipo] ?? 0;
}
window.neoFestasLimite = neoFestasLimite;
window.neoFestasTemAba = neoFestasTemAba;
window.neoFestasExigirLimite = neoFestasExigirLimite;

function getRecursos(plano) {
    const p = String(plano || '').trim().toLowerCase();
    const base = p.startsWith('fvm_') ? p.replace('fvm_', '') : p;
    const nome = neoNormalizarPlanoFestas(base);
    const regrasBase = recursosPlanosBase[nome] || recursosPlanosBase.start;
    const acesso = NEO_FESTAS_PLANOS[nome];
    return {
        ...regrasBase,
        maxKits: acesso?.limites?.kits ?? 0,
        maxProdutos: acesso?.limites?.produtos ?? 0,
        maxClientes: acesso?.limites?.clientes ?? 0,
        maxLocacoes: acesso?.limites?.locacoes ?? 0,
        maxOrcamentos: acesso?.limites?.orcamentos ?? 0,
        maxVitrines: 1,
        contratos: neoFestasTemAba('contratos', nome),
        valores: neoFestasTemAba('financeiro', nome),
        analista: neoFestasTemAba('analista', nome),
        logistica: neoFestasTemAba('logistica', nome),
        separacao: neoFestasTemAba('separacao', nome),
        crm: neoFestasTemAba('crm', nome),
        funcionarios: neoFestasTemAba('funcionarios', nome),
        marketplace: neoFestasTemAba('marketplace', nome)
    };
}

// Confere limites antes de criar registros. Os limites mensais são renovados
// automaticamente pela contagem do mês corrente.
async function neoFestasExigirLimite(tipo) {
    const user = auth.currentUser;
    if (!user) throw new Error('Faça login para continuar.');
    if (user.email === 'neoflux2012@gmail.com') return true;

    const plano = neoNormalizarPlanoFestas(planoAtual);
    const chaveLimite = tipo === 'equipeLogistica' ? 'funcionarios' : tipo;
    const limite = neoFestasLimite(chaveLimite, plano);
    if (limite === Infinity) return true;
    if (limite <= 0) throw new Error(`Este recurso não está disponível no plano ${nomesPlanos[plano] || plano}. Faça upgrade para continuar.`);

    const colecoes = {
        produtos: 'catalogo',
        clientes: 'clientes_campanhas',
        locacoes: 'festas',
        kits: 'kits',
        orcamentos: 'historico_orcamentos',
        veiculos: 'logisticaVeiculos',
        equipeLogistica: 'logisticaEquipe',
        contratos: 'contratos'
    };
    const colecao = colecoes[tipo];
    if (!colecao) return true;

    const snap = await getDocs(query(collection(db, colecao), where('idSubsite', '==', subsiteAtualId)));
    let total = snap.size;
    if (['locacoes','orcamentos'].includes(tipo)) {
        const agora = new Date();
        total = snap.docs.filter(d => {
            const dado = d.data() || {};
            const valor = dado.criadoEm || dado.dataCriacao || dado.data || dado.createdAt;
            const data = valor?.toDate ? valor.toDate() : new Date(valor || 0);
            return data.getFullYear() === agora.getFullYear() && data.getMonth() === agora.getMonth();
        }).length;
    }
    if (total >= limite) {
        const nomes = { produtos:'produtos', clientes:'clientes', locacoes:'locações neste mês', kits:'kits', orcamentos:'orçamentos neste mês', veiculos:'veículos', funcionarios:'funcionários', equipeLogistica:'membros da equipe logística', contratos:'contratos' };
        throw new Error(`Você atingiu o limite de ${limite} ${nomes[tipo] || tipo} do plano ${nomesPlanos[plano] || plano}. Faça upgrade para continuar.`);
    }
    return true;
}

// Aplica visibilidade aos cartões e bloqueia também a tentativa de abrir módulos
// por botões internos, sem depender apenas do CSS.
function neoAplicarPermissoesFestas(plano = planoAtual) {
    const mapa = {
        'card-dashboard':'dashboard',
        'card-dashboard-festas':'dashboard',
        'card-pdv':'pdv',
        'card-pdv-festas':'pdv',
        'card-estoque':'estoque',
        'card-estoque-festas':'estoque',
        'card-logistica':'logistica',
        'card-separacao':'separacao',
        'card-kits':'kits',
        'card-contratos-documentos':'contratos',
        'card-contratos':'contratos',
        'card-financeiro':'financeiro',
        'card-marketing-crm':'crm',
        'card-relatorios':'relatorios',
        'card-analista':'analista',
        'card-marketplace':'marketplace',
        'card-reuniao':'reunioes',
        'card-orcamento-inteligente':'orcamentos',
        'card-clientes-campanhas':'campanhas',
        'card-funcionarios-permissoes':'funcionarios',
        'card-planilhas-pro':'indicadores',
        'card-neo-atendente':'neoatendente'
    };
    Object.entries(mapa).forEach(([id, aba]) => {
        const el = document.getElementById(id);
        if (el) el.style.display = neoFestasTemAba(aba, plano) ? '' : 'none';
    });

    const regras = getRecursos(plano);
    const botoes = {
        'atalho-financeiro':'financeiro',
        'nf-equipe-abrir':'funcionarios',
        'btn-abrir-dashboard-festas':'dashboard',
        'btn-abrir-pdv-festas':'pdv',
        'btn-abrir-estoque':'estoque',
        'btn-abrir-separacao':'separacao',
        'btn-abrir-marketplace':'marketplace',
        'btn-abrir-orcamento-inteligente':'orcamentos',
        'btn-abrir-logistica':'logistica',
        'btn-abrir-contratos-documentos':'contratos',
        'btn-abrir-financeiro':'financeiro',
        'btn-abrir-marketing-crm':'crm',
        'btn-abrir-analista':'analista',
        'btn-abrir-reuniao':'reunioes',
        'btn-abrir-clientes-campanhas':'campanhas',
        'btn-abrir-funcionarios':'funcionarios',
        'btn-abrir-kits':'kits',
        'btn-relatorios':'relatorios'
    };
    Object.entries(botoes).forEach(([id, aba]) => {
        const el = document.getElementById(id);
        if (el) {
            const permitido = neoFestasTemAba(aba, plano);
            el.disabled = !permitido;
            el.setAttribute('aria-disabled', String(!permitido));
            el.title = permitido ? '' : 'Disponível em um plano superior';
        }
    });
    window.neoFestasPermissoes = { plano: neoNormalizarPlanoFestas(plano), abas: NEO_FESTAS_PLANOS[neoNormalizarPlanoFestas(plano)].abas.slice(), limites: { ...NEO_FESTAS_PLANOS[neoNormalizarPlanoFestas(plano)].limites } };
}

const limitesPlanosBase = { start: 1, pro: 1, elite: 1, elite_premium: 10 };

// ==========================================
// LIMITE DE SUBSITES POR PLANO
// ==========================================

function getLimite(plano) {
    plano = String(plano || "")
        .trim()
        .toLowerCase();

    if (plano.startsWith("fvm_")) {
        const planoBase = plano.replace("fvm_", "");

        return limitesPlanosBase[planoBase] || 1;
    }

    return limitesPlanosBase[plano] || 1;
}

// ==========================================
// NOMES DOS PLANOS
// ==========================================

const nomesPlanos = {
    start: "Start",
    pro: "Pro",
    elite: "Elite",
    elite_premium: "Elite Premium",
    fvm_start: "FVM Start",
    fvm_pro: "FVM Pro",
    fvm_elite: "FVM Elite",
    fvm_elite_premium: "FVM Elite Premium"
};


/* ==========================================
   TESTE GRÁTIS NEO FLUX — 7 DIAS, UMA ÚNICA VEZ
   ========================================== */
const NEO_TRIAL_STORAGE_KEY = 'neoFluxTesteGratisPendente';
const NEO_TRIAL_DURACAO_MS = 7 * 24 * 60 * 60 * 1000;
let neoTrialCountdownTimer = null;
const NEO_PLANOS_TESTE = ['start','pro','elite','elite_premium','fvm_start','fvm_pro','fvm_elite','fvm_elite_premium'];

// Remove qualquer intenção antiga de teste quando a pessoa escolhe contratação normal.
function neoLimparIntencaoTesteGratis() {
    try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
    modoTesteGratisPagamento = false;
    planoTesteGratisPagamento = '';
}

function neoTrialDataComoDate(valor) {
    if (!valor) return null;
    if (valor instanceof Date) return valor;
    if (typeof valor.toDate === 'function') return valor.toDate();
    if (typeof valor === 'number') return new Date(valor);
    if (typeof valor === 'string') { const d = new Date(valor); return Number.isNaN(d.getTime()) ? null : d; }
    return null;
}

async function neoCriarTesteGratis(uid, plano) {
    if (!NEO_PLANOS_TESTE.includes(plano)) throw new Error('Plano de teste inválido.');

    const user = auth.currentUser;
    if (!user || user.uid !== uid) {
        throw new Error('A sessão do usuário não corresponde à conta que vai ativar o teste.');
    }

    // Atualiza o token para que o Firestore receba as claims mais recentes,
    // inclusive email_verified após a confirmação do e-mail.
    await user.getIdToken(true);

    const ref = doc(db, 'usuarios', uid);
    return await runTransaction(db, async transaction => {
        const snap = await transaction.get(ref);
        const dados = snap.exists() ? (snap.data() || {}) : {};

        if (
            dados.statusPagamento === 'ativo' ||
            dados.planoAtivo === true ||
            dados.assinaturaAtiva === true
        ) {
            return { status: 'plano-ativo' };
        }

        const fimExistente = neoTrialDataComoDate(dados.trialEndsAt);
        if (dados.trialUsed === true || dados.trialStartedAt || dados.trialPlan) {
            if (
                dados.statusPagamento === 'trial' &&
                fimExistente &&
                fimExistente.getTime() > Date.now()
            ) {
                return { status: 'trial-ativo', dados };
            }
            return { status: 'teste-ja-utilizado' };
        }

        const inicio = new Date();
        const fim = new Date(inicio.getTime() + NEO_TRIAL_DURACAO_MS);
        const nomePerfil = String(
            dados.nome ||
            user.displayName ||
            (user.email ? user.email.split('@')[0] : '') ||
            'Cliente'
        );
        const emailPerfil = String(dados.email || user.email || '');

        const atualizacao = {
            planoPreferido: plano,
            statusPagamento: 'trial',
            trialUsed: true,
            trialStatus: 'active',
            trialPlan: plano,
            trialStartedAt: inicio,
            trialEndsAt: fim,
            trialActivatedAt: inicio,
            atualizadoEm: inicio
        };
// O teste grátis só pode ser ativado em um cadastro já existente.
if (!snap.exists()) {
    throw new Error(
        'Cadastro não encontrado. Faça seu cadastro antes de ativar o teste grátis.'
    );
}

// Atualiza somente o documento do próprio usuário.
transaction.update(ref, atualizacao);
        transaction.set(ref, atualizacao, { merge: true });

        return {
            status: 'ativado',
            dados: {
                ...dados,
                nome: nomePerfil,
                email: emailPerfil,
                planoPreferido: plano,
                statusPagamento: 'trial',
                trialUsed: true,
                trialStatus: 'active',
                trialPlan: plano,
                trialStartedAt: inicio,
                trialEndsAt: fim
            }
        };
    });
}

function neoAtualizarBannerTesteGratis(dados) {
    const banner = document.getElementById('neo-trial-banner');
    const titulo = document.getElementById('neo-trial-title');
    const countdown = document.getElementById('neo-trial-countdown');
    const fim = neoTrialDataComoDate(dados?.trialEndsAt);
    const ativo = dados?.statusPagamento === 'trial' && fim && fim.getTime() > Date.now();
    if (!banner || !titulo || !countdown) return;
    if (neoTrialCountdownTimer) { clearInterval(neoTrialCountdownTimer); neoTrialCountdownTimer = null; }
    banner.hidden = !ativo;
    if (!ativo) return;
    const plano = dados.trialPlan || dados.planoPreferido || '';
    titulo.textContent = `TESTE GRÁTIS DO PLANO ${String(nomesPlanos[plano] || plano || 'NEO FLUX').toUpperCase()}`;
    const atualizar = () => {
        const restante = fim.getTime() - Date.now();
        if (restante <= 0) {
            clearInterval(neoTrialCountdownTimer);
            neoTrialCountdownTimer = null;
            neoExpirarTesteGratis(dados).catch(error => console.error('Falha ao encerrar teste grátis:', error));
            return;
        }
        const totalSegundos = Math.floor(restante / 1000);
        const dias = Math.floor(totalSegundos / 86400);
        const horas = Math.floor((totalSegundos % 86400) / 3600);
        const minutos = Math.floor((totalSegundos % 3600) / 60);
        const segundos = totalSegundos % 60;
        const hms = `${String(horas).padStart(2,'0')}:${String(minutos).padStart(2,'0')}:${String(segundos).padStart(2,'0')}s`;
        countdown.textContent = dias > 0 ? `${dias}d ${hms}` : hms;
    };
    atualizar();
    neoTrialCountdownTimer = setInterval(atualizar, 1000);
    if (window.lucide) window.lucide.createIcons();
}

async function neoExpirarTesteGratis(dados = {}) {
    const user = auth.currentUser;
    if (!user) return;
    try {
        const ref = doc(db, 'usuarios', user.uid);
        await updateDoc(ref, { statusPagamento: 'expirado', trialStatus: 'expired', trialExpiredAt: new Date() });
    } catch (error) {
        console.warn('Não foi possível atualizar o status de expiração no Firestore:', error);
    }
    const modal = document.getElementById('neo-suite-modal');
    if (modal) modal.style.display = 'none';
    const nomeResumo = document.getElementById('resumo-nome-pagamento');
    if (nomeResumo) nomeResumo.textContent = document.getElementById('cliente-nome')?.textContent || user.displayName || 'Cliente';
    const plano = dados.trialPlan || dados.planoPreferido || planoAtual;
    const resumo = document.getElementById('resumo-plano-pagamento');
    if (resumo) resumo.textContent = nomesPlanos[plano] || plano || '—';
    const aviso = document.getElementById('neo-trial-expired-message');
    if (aviso) aviso.hidden = false;
    const banner = document.getElementById('neo-trial-banner');
    if (banner) banner.hidden = true;
    mostrarTela('tela-pagamento');
}


async function neoSolicitarTesteGratis(plano) {
    if (!NEO_PLANOS_TESTE.includes(plano)) return;
    try { localStorage.setItem('neo_plano_com_store','0'); } catch(_) {}

    try {
        localStorage.setItem(NEO_TRIAL_STORAGE_KEY, plano);
    } catch (_) {}

    const user = auth.currentUser;

    // Se ainda não estiver logado, inicia o cadastro no plano escolhido.
    if (!user) {
        modoTesteGratisPagamento = false;
        planoTesteGratisPagamento = '';
        planoAtual = plano;

        const card = document.querySelector(`.btn-teste-gratis[data-trial-plan="${plano}"]`)?.closest('.card-plano');
        const nomePlano = card?.querySelector('h3')?.textContent || nomesPlanos[plano] || plano;
        const resumo = document.getElementById('resumo-plano-conta');

        if (resumo) resumo.textContent = nomePlano;

        setEtapaCadastroNeo(1);
        mostrarTela('tela-termos');
        return;
    }


    carregar(true);

    try {
        const perfilSnap = await getDoc(doc(db, 'usuarios', user.uid));
        const dados = perfilSnap.exists() ? (perfilSnap.data() || {}) : {};

        const fimExistente = neoTrialDataComoDate(dados.trialEndsAt);
        const trialAtivo =
            dados.statusPagamento === 'trial' &&
            fimExistente &&
            fimExistente.getTime() > Date.now();

        if (
            dados.statusPagamento === 'ativo' ||
            dados.planoAtivo === true ||
            dados.assinaturaAtiva === true
        ) {
            localStorage.removeItem(NEO_TRIAL_STORAGE_KEY);
            modoTesteGratisPagamento = false;
            alert('Sua conta já possui uma assinatura ativa.');
            return;
        }

        if (trialAtivo) {
            planoAtual = dados.trialPlan || dados.planoPreferido || plano;
            await carregarDadosCliente(user.uid);
            neoAtualizarBannerTesteGratis(dados);
            mostrarTela('tela-cliente');
            return;
        }

        if (dados.trialUsed === true || dados.trialStartedAt || dados.trialPlan) {
            localStorage.removeItem(NEO_TRIAL_STORAGE_KEY);
            alert('Esta conta já utilizou o teste grátis de 7 dias.');
            return;
        }

        // Conta existente e elegível: abre o resumo gratuito para confirmação.
        // A ativação efetiva ocorre no botão da tela de pagamento, após nova validação
        // transacional no Firestore.
        modoTesteGratisPagamento = true;
        planoTesteGratisPagamento = plano;
        planoAtual = plano;
        mostrarTela('tela-pagamento');
        return;

    } catch (error) {
        console.error('Erro ao verificar teste grátis:', error);
        alert('Não foi possível verificar sua conta. Tente novamente.');
    } finally {
        carregar(false);
    }
}

/* ==========================================
   RESUMO DE PAGAMENTO - NEO FLUX
   ========================================== */

function atualizarResumoPagamento(plano) {
    if (!window.neoStoreCheckout) window.neoStoreCheckout = false;
    plano = neoRecuperarPlanoSelecionado(plano, planoAtual);
    const preco = obterPrecoPlanoNeo(plano);
    const nomeEl = document.getElementById("neo-nome-plano");
    const valorEl = document.getElementById("neo-valor-plano");
    const implantacaoEl = document.getElementById("neo-valor-implantacao");
    const totalEl = document.getElementById("neo-valor-total");
    if (!nomeEl || !valorEl || !implantacaoEl || !totalEl) return;

    const nomePlano = nomesPlanos[plano] || plano || 'Plano';
    const tituloResumo = document.getElementById('resumo-plano-pagamento');
    const caixaPix = document.querySelector('#tela-pagamento .caixa-pix');
    const instrucaoPix = document.getElementById('neo-pix-proof-instructions');
    const descricaoPagamento = document.getElementById('neo-payment-description');
    const lembretePagamento = document.getElementById('neo-payment-reminder');
    const notaTrial = document.getElementById('neo-trial-payment-note');
    const provaPagamento = document.getElementById('neo-payment-proof');
    const totalLabel = document.getElementById('neo-total-label');
    const botaoConfirmar = document.getElementById('btn-ir-para-login');

    if (modoTesteGratisPagamento) {
        const tituloGratis = `TESTE GRÁTIS — ${nomePlano}`;
        nomeEl.textContent = tituloGratis;
        valorEl.textContent = 'R$ 0,00';
        implantacaoEl.textContent = 'R$ 0,00';
        totalEl.textContent = 'Gratuito';
        if (totalLabel) totalLabel.textContent = 'Valor a pagar';
        if (provaPagamento) provaPagamento.hidden = true;
        if (tituloResumo) tituloResumo.textContent = tituloGratis;
        if (caixaPix) caixaPix.hidden = true;
        if (instrucaoPix) instrucaoPix.hidden = true;
        if (descricaoPagamento) descricaoPagamento.hidden = true;
        if (lembretePagamento) lembretePagamento.hidden = true;
        if (notaTrial) notaTrial.hidden = false;
        if (botaoConfirmar) botaoConfirmar.textContent = 'Já paguei — ativar teste grátis';
        return;
    }

    if (caixaPix) caixaPix.hidden = false;
    if (instrucaoPix) instrucaoPix.hidden = false;
    if (descricaoPagamento) descricaoPagamento.hidden = false;
    if (lembretePagamento) lembretePagamento.hidden = false;
    if (notaTrial) notaTrial.hidden = true;
    if (provaPagamento) provaPagamento.hidden = false;
    if (totalLabel) totalLabel.textContent = 'Total a transferir';
    if (botaoConfirmar) botaoConfirmar.textContent = 'Já paguei';
    nomeEl.textContent = nomePlano;
    if (tituloResumo) tituloResumo.textContent = nomePlano;

    if (!preco) {
        valorEl.textContent = 'A confirmar';
        implantacaoEl.textContent = 'A confirmar';
        totalEl.textContent = 'A confirmar';
        return;
    }
    const mensalidade = preco.mensalidade.atual;
    const implantacao = preco.implantacao.atual;
    valorEl.textContent = moedaNeo(mensalidade);
    implantacaoEl.textContent = moedaNeo(implantacao);
    const adicionalStore = localStorage.getItem('neo_plano_com_store') === '1' ? 99.99 : 0;
    const linhaStore = document.getElementById('neo-linha-store-addon'); if(linhaStore)linhaStore.hidden=adicionalStore<=0;
    if (adicionalStore > 0) {
        nomeEl.textContent = `${nomePlano} + NeoFlux Store`;
        if (tituloResumo) tituloResumo.textContent = `${nomePlano} + NeoFlux Store`;
    }
    totalEl.textContent = moedaNeo(mensalidade + implantacao + adicionalStore);
    try { neoAtualizarPixPlano(mensalidade + implantacao + adicionalStore); } catch (e) { console.warn('Não foi possível atualizar o Pix:', e); }
}

/* ==========================================
   4. CONTROLE DE TELAS E LOADING
   ========================================== */

const todasAsTelas = document.querySelectorAll('.tela');

// Controle da prévia de pagamento
let modoTestePagamento = false;
let planoTestePagamento = "";
let modoTesteGratisPagamento = false;
let planoTesteGratisPagamento = "";

// ==========================================
// MOSTRAR TELAS
// ==========================================

function mostrarTela(id) {
    if (id !== 'tela-pagamento' && window.neoStoreCheckout) {
        window.neoStoreCheckout = false;
        try { localStorage.removeItem('neo_store_checkout'); } catch(_) {}
    }

    todasAsTelas.forEach(t => {
        t.classList.remove('ativa');
    });

    const tela = document.getElementById(id);

    if (tela) {
        tela.classList.add('ativa');
    }
    if (id === 'tela-login' && typeof setEtapaLoginNeo === 'function') setEtapaLoginNeo(1);

    // Tela de pagamento: restaura a modalidade gratuita pendente antes de renderizar.
    if (id === 'tela-pagamento') {
        if (!modoTesteGratisPagamento) {
            try {
                const planoPendente = localStorage.getItem(NEO_TRIAL_STORAGE_KEY) || '';
                if (NEO_PLANOS_TESTE.includes(planoPendente)) {
                    modoTesteGratisPagamento = true;
                    planoTesteGratisPagamento = planoPendente;
                }
            } catch (_) {}
        }

        const imgQr = document.getElementById('img-qrcode');

        if (imgQr) {
            imgQr.src = `./qrcode.png?t=${Date.now()}`;
        }

        // Usa o plano de teste somente na prévia
        const planoExibido = modoTesteGratisPagamento
            ? planoTesteGratisPagamento
            : (modoTestePagamento ? planoTestePagamento : planoAtual);

        if (!window.neoStoreCheckout) atualizarResumoPagamento(planoExibido);
    }

    window.scrollTo(0, 0);
}

// ==========================================
// LOADING
// ==========================================

function carregar(ativo) {

    const overlay = document.getElementById('loading-overlay');

    if (overlay) {
        overlay.style.display = ativo ? 'flex' : 'none';
    }
}

// ==========================================
// TESTAR PAGAMENTO - ADMINISTRADOR
// ==========================================

window.testarPagamentoNeoFlux = function(plano = "pro") {

    const usuario = auth.currentUser;

    // Somente o administrador autenticado
    if (
        !usuario ||
        !usuario.emailVerified ||
        usuario.email?.toLowerCase() !== "neoflux2012@gmail.com"
    ) {
        alert("Acesso permitido somente ao administrador.");
        return;
    }

    // Planos que podem ser visualizados
    const planosPermitidos = [
        "start",
        "pro",
        "elite",
        "elite_premium",
        "fvm_start",
        "fvm_pro",
        "fvm_elite",
        "fvm_elite_premium"
    ];

    if (!planosPermitidos.includes(plano)) {
        alert("Plano inválido!");
        return;
    }

    modoTestePagamento = true;
    planoTestePagamento = plano;

    // Abre a tela sem criar cadastro
    mostrarTela("tela-pagamento");

    console.log(
        "💜 Neo Flux: prévia do pagamento",
        plano
    );
};

// ==========================================
// ENCERRAR TESTE DE PAGAMENTO
// ==========================================

window.encerrarTestePagamentoNeoFlux = function() {

    modoTestePagamento = false;
    planoTestePagamento = "";

    console.log("💜 Modo de teste encerrado.");
};

// ==========================================
// 5. NAVEGAÇÃO E CADASTRO
// ==========================================
document.getElementById('btn-comecar')?.addEventListener('click', () => {
    const selector = document.getElementById('seletor-area-negocio');
    const panel = document.getElementById('painel-planos-segmento');
    if (selector) selector.hidden = false;
    if (panel) panel.hidden = true;
    document.getElementById('titulo-escolha-plano').textContent = 'Qual é a área do seu negócio?';
    document.getElementById('subtitulo-escolha-plano').textContent = 'Selecione o segmento para ver os planos feitos para sua operação.';
    mostrarTela('tela-planos');
});

// Seleção de categoria: delegação no document para funcionar mesmo se os cards
// forem renderizados depois que este arquivo JavaScript carregar.

// Seleção de segmento e abertura dos planos
document.addEventListener('click', (event) => {
    const alvo = event.target;
    if (!alvo || typeof alvo.closest !== 'function') return;

    const card = alvo.closest('.area-negocio-card[data-area]');
    if (!card) return;

    event.preventDefault();

    const area = String(card.dataset.area || '').trim().toLowerCase();

    const selector = document.getElementById('seletor-area-negocio');
    const panel = document.getElementById('painel-planos-segmento');

    const festas = document.getElementById('planos-festas');
    const food = document.getElementById('planos-food');

    const titulo = document.getElementById('titulo-escolha-plano');
    const subtitulo = document.getElementById('subtitulo-escolha-plano');
    const selo = document.getElementById('selo-segmento');

    if (!['festas', 'restaurante', 'unhas', 'cabeleireiros', 'servicos'].includes(area)) {
        return;
    }

    if (area !== 'festas' && area !== 'restaurante') {
        alert('Os planos deste segmento serão disponibilizados em breve.');
        return;
    }

    if (area === 'festas' && !festas) {
        console.error('Elemento #planos-festas não encontrado.');
        return;
    }

    if (area === 'restaurante' && !food) {
        console.error('Elemento #planos-food não encontrado.');
        return;
    }

    if (selector) {
        selector.hidden = true;
        selector.style.display = 'none';
    }

    if (panel) {
        panel.hidden = false;
        panel.style.display = 'block';
    }

    if (festas) {
        festas.hidden = area !== 'festas';
        festas.style.display = area === 'festas' ? 'grid' : 'none';
    }

    if (food) {
        food.hidden = area !== 'restaurante';
        food.style.display = area === 'restaurante' ? 'grid' : 'none';
    }

    if (titulo) titulo.textContent = 'Escolha seu plano';

    if (subtitulo) {
        subtitulo.textContent = area === 'restaurante'
            ? 'Planos para restaurantes, lanchonetes e negócios de alimentação.'
            : 'Compare as opções para sua operação de festas.';
    }

    if (selo) {
        selo.textContent = area === 'restaurante'
            ? 'Neo Flux Food'
            : 'Locação de Festas';
    }

    if (window.lucide) window.lucide.createIcons();
});

document.getElementById('btn-voltar-areas')?.addEventListener('click', () => {
    const selector = document.getElementById('seletor-area-negocio');
    const panel = document.getElementById('painel-planos-segmento');
    if (selector) { selector.hidden = false; selector.style.display = ''; }
    if (panel) { panel.hidden = true; panel.style.display = 'none'; }
    const titulo = document.getElementById('titulo-escolha-plano');
    const subtitulo = document.getElementById('subtitulo-escolha-plano');
    if (titulo) titulo.textContent = 'Qual é a área do seu negócio?';
    if (subtitulo) subtitulo.textContent = 'Selecione o segmento para ver os planos feitos para sua operação.';
    if (window.lucide) window.lucide.createIcons();
});
document.getElementById('voltar-inicio')?.addEventListener('click', (e) => { e.preventDefault(); mostrarTela('tela-boas-vindas'); });
document.getElementById('ir-para-login')?.addEventListener('click', (e) => { e.preventDefault(); mostrarTela('tela-login'); });
document.getElementById('voltar-para-cadastro')?.addEventListener('click', (e) => { e.preventDefault(); mostrarTela('tela-boas-vindas'); });
document.getElementById('ir-para-recuperar')?.addEventListener('click', (e) => { e.preventDefault(); mostrarTela('tela-recuperar'); });
document.getElementById('voltar-login-rec')?.addEventListener('click', (e) => { e.preventDefault(); mostrarTela('tela-login'); });
document.getElementById('btn-voltar-cliente')?.addEventListener('click', () => mostrarTela('tela-cliente'));

// Pix dos planos: os dados do recebedor vêm da configuração salva pelo administrador.
const NEO_PIX_CONFIG_REF = doc(db, 'configuracoes', 'pixRecebimento');
let neoPixConfigCache = null;
async function neoCarregarConfigPix(force = false) {
  if (neoPixConfigCache && !force) return neoPixConfigCache;
  const snap = await getDoc(NEO_PIX_CONFIG_REF);
  if (!snap.exists()) throw new Error('O administrador ainda não cadastrou os dados de recebimento Pix.');
  const d = snap.data() || {};
  const config = {
    chave: String(d.chavePix || '').trim(),
    nome: String(d.nomeCompleto || '').trim(),
    banco: String(d.banco || '').trim(),
    cidade: String(d.cidade || 'BRASILIA').trim()
  };
  if (!config.chave || !config.nome) throw new Error('A configuração Pix está incompleta. Confira a chave e o nome do recebedor no painel administrativo.');
  neoPixConfigCache = config;
  return config;
}
function neoPixCampo(id, valor) { const v=String(valor); return String(id).padStart(2,'0')+String(v.length).padStart(2,'0')+v; }
function neoPixCrc16(texto) {
  let crc=0xFFFF;
  for(let i=0;i<texto.length;i++){ crc ^= texto.charCodeAt(i)<<8; for(let j=0;j<8;j++) crc=(crc&0x8000)?((crc<<1)^0x1021):(crc<<1); crc &= 0xFFFF; }
  return crc.toString(16).toUpperCase().padStart(4,'0');
}
function neoGerarPayloadPix(valor, config) {
  const merchant=neoPixCampo('00','br.gov.bcb.pix')+neoPixCampo('01',config.chave);
  const nome=config.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().slice(0,25);
  const cidade=(config.cidade || 'BRASILIA').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().slice(0,15);
  let payload=neoPixCampo('00','01')+neoPixCampo('26',merchant)+neoPixCampo('52','0000')+neoPixCampo('53','986')+neoPixCampo('54',Number(valor).toFixed(2))+neoPixCampo('58','BR')+neoPixCampo('59',nome)+neoPixCampo('60',cidade)+neoPixCampo('62',neoPixCampo('05','***'))+'6304';
  return payload+neoPixCrc16(payload);
}
async function neoAtualizarPixPlano(valor) {
  if(!Number.isFinite(Number(valor)) || Number(valor)<=0) return;
  const status=document.getElementById('neo-pix-config-status');
  const campo=document.getElementById('neo-pix-copia-cola');
  const qr=document.getElementById('img-qrcode');
  try {
    const config=await neoCarregarConfigPix(true);
    const payload=neoGerarPayloadPix(valor,config);
    if(campo) campo.value=payload;
    const key=document.querySelector('#tela-pagamento .chave-pix'); if(key) key.textContent=config.chave;
    const destinatario=document.getElementById('neo-pix-destinatario'); if(destinatario) destinatario.textContent=config.nome;
    const banco=document.getElementById('neo-pix-banco'); if(banco) banco.textContent=config.banco || 'Não informado';
    if(qr) {
      qr.innerHTML='';
      if(typeof window.QRCode === 'function') new window.QRCode(qr,{text:payload,width:240,height:240,colorDark:'#000000',colorLight:'#ffffff',correctLevel:window.QRCode.CorrectLevel?.M});
      else throw new Error('Biblioteca de QR Code não carregou. Atualize a página e tente novamente.');
    }
    if(status) status.textContent='Pix atualizado com os dados atuais do recebedor.';
  } catch(e) {
    console.error('Erro ao gerar Pix do plano:',e);
    if(campo) campo.value='';
    if(qr) qr.innerHTML='<p style="color:#b45309;padding:12px">QR Code indisponível. Confira a configuração Pix.</p>';
    if(status) status.textContent=e.message || 'Não foi possível carregar os dados Pix.';
  }
}
document.getElementById('neo-copiar-pix')?.addEventListener('click', async () => {
  const campo=document.getElementById('neo-pix-copia-cola');
  if(!campo?.value) return alert('O código Pix ainda não foi gerado. Confira os dados do recebedor e selecione o plano novamente.');
  try { await navigator.clipboard.writeText(campo.value); alert('Código Pix copiado!'); }
  catch(_) {
    campo.focus(); campo.select(); campo.setSelectionRange(0,campo.value.length);
    const ok=document.execCommand('copy');
    alert(ok ? 'Código Pix copiado!' : 'Não foi possível copiar automaticamente. Selecione o código e copie manualmente.');
  }
});
function neoDataPagamentoUI() {
  const b=document.getElementById('btn-ir-para-login');
  const form=document.getElementById('neo-confirmacao-pagamento');
  const enviado=document.getElementById('neo-pagamento-enviado');
  if(!b || modoTesteGratisPagamento) return;
  if(enviado?.dataset.enviado==='true') {
    enviado.hidden=false; form.hidden=true; b.textContent='Alterar dados'; return;
  }
  form.hidden=!form.hidden;
  b.textContent=form.hidden?'Já paguei':'Cancelar';
}
document.getElementById('neo-enviar-confirmacao')?.addEventListener('click', async () => {
  const nome=document.getElementById('neo-nome-pagador')?.value.trim();
  const data=document.getElementById('neo-data-pagamento')?.value;
  const status=document.getElementById('neo-confirmacao-status');
  const user=auth.currentUser;
  const totalTxt=document.getElementById('neo-valor-total')?.textContent||'';
  const total=Number(totalTxt.replace(/[^\d,.-]/g,'').replace(/\./g,'').replace(',','.'));
  if(!user) { alert('Entre na sua conta para enviar a confirmação.'); return; }
  if(!nome || !data) { alert('Informe o nome de quem pagou e a data do pagamento.'); return; }
  if(!Number.isFinite(total)||total<=0) { alert('Não foi possível identificar o valor do plano. Selecione o plano novamente.'); return; }
  const btn=document.getElementById('neo-enviar-confirmacao');
  if (window.neoStoreCheckout === true) {
    btn.disabled=true; if(status) status.textContent='Enviando confirmação do NeoFlux Store...';
    try {
      const perfilSnap=await getDoc(doc(db,'usuarios',user.uid));
      const perfil=perfilSnap.exists()?perfilSnap.data():{};
      const pagamentoId=localStorage.getItem('neo_store_pagamento_id')||'';
      const pagamento={uid:user.uid,email:user.email||perfil.email||'',nomeCliente:perfil.nome||user.displayName||'Cliente',plano:'NeoFlux Store',tipo:'neoflux_store',valor:99.99,nomePagador:nome,dataPagamento:data,status:'pendente',criadoEm:new Date().toISOString(),atualizadoEm:new Date().toISOString(),subsiteId:String(window.neoPlanilhasContexto?.subsiteId||window.neoFluxStoreSubsiteId||'')};
      let refPagamentoId=pagamentoId;
      if(pagamentoId) await updateDoc(doc(db,'pagamentos_planos',pagamentoId),pagamento);
      else { const refPagamento=await addDoc(collection(db,'pagamentos_planos'),pagamento); refPagamentoId=refPagamento.id; localStorage.setItem('neo_store_pagamento_id',refPagamento.id); }
      const form=document.getElementById('neo-confirmacao-pagamento'), enviado=document.getElementById('neo-pagamento-enviado');
      if(form)form.hidden=true; if(enviado){enviado.hidden=false;enviado.dataset.enviado='true';}
      const botao=document.getElementById('btn-ir-para-login');if(botao)botao.textContent='Alterar dados';
      if(status)status.textContent='Confirmação enviada. O NeoFlux Store será liberado após a aprovação da administração.';
      window.dispatchEvent(new Event('neoflux-store-payment-pending'));
      return;
    } catch(e) { console.error(e); if(status)status.textContent='Não foi possível enviar a confirmação do NeoFlux Store.'; alert('Falha ao enviar: '+e.message); return; }
    finally { btn.disabled=false; }
  }
   btn.disabled=true; if(status) status.textContent='Enviando...';
  try {
    const perfilSnap=await getDoc(doc(db,'usuarios',user.uid));
    const perfil=perfilSnap.exists()?perfilSnap.data():{};
    const plano=planoAtual || perfil.planoPreferido || localStorage.getItem('neo_plano_selecionado') || 'nao_identificado';
    const enviadoAtual=document.getElementById('neo-pagamento-enviado');
    const pagamentoExistente=enviadoAtual?.dataset.pagamentoId;
    const pixConfig=await neoCarregarConfigPix(true);
    const dadosPagamento={
      uid:user.uid, email:user.email||perfil.email||'', nomeCliente:perfil.nome||user.displayName||'Cliente',
      subsiteId:String(window.neoPlanilhasContexto?.subsiteId||window.neoFluxStoreSubsiteId||perfil.subsiteId||perfil.idSubsite||''),
      plano:String(plano), valor:Number(total.toFixed(2)), adicionalNeoFluxStore:localStorage.getItem('neo_plano_com_store')==='1', valorNeoFluxStore:localStorage.getItem('neo_plano_com_store')==='1'?99.99:0, nomePagador:nome, dataPagamento:data,
      chavePix:pixConfig.chave, destinatario:pixConfig.nome, banco:pixConfig.banco,
      status:'pendente', atualizadoEm:new Date().toISOString()
    };
    if(pagamentoExistente) await updateDoc(doc(db,'pagamentos_planos',pagamentoExistente),dadosPagamento);
    else {
      const pagamentoRef=await addDoc(collection(db,'pagamentos_planos'),{...dadosPagamento,criadoEm:new Date().toISOString()});
      if(enviadoAtual) enviadoAtual.dataset.pagamentoId=pagamentoRef.id;
    }
    const form=document.getElementById('neo-confirmacao-pagamento'), enviado=document.getElementById('neo-pagamento-enviado');
    if(form) form.hidden=true;
    if(enviado){ enviado.hidden=false; enviado.dataset.enviado='true'; }
    const botao=document.getElementById('btn-ir-para-login'); if(botao) botao.textContent='Alterar dados';
    if(status) status.textContent='Confirmação enviada.';
  } catch(e) {
    console.error('Erro ao enviar confirmação de pagamento:',e);
    if(status) status.textContent='Não foi possível enviar. Verifique sua conexão e tente novamente.';
    alert('Falha ao enviar a confirmação. Verifique as regras do Firestore para a coleção pagamentos_planos.');
  } finally { btn.disabled=false; }
});

document.getElementById('btn-ir-para-login')?.addEventListener('click', async () => {
    if (!modoTesteGratisPagamento) {
        const enviado = document.getElementById('neo-pagamento-enviado');
        if (enviado?.dataset.enviado === 'true') {
            enviado.hidden = true;
            enviado.dataset.enviado = 'false';
            const form = document.getElementById('neo-confirmacao-pagamento');
            if (form) form.hidden = false;
            const status = document.getElementById('neo-confirmacao-status');
            if (status) status.textContent = 'Altere os dados incorretos e envie novamente.';
            const botao = document.getElementById('btn-ir-para-login');
            if (botao) botao.textContent = 'Cancelar';
            return;
        }
        const form = document.getElementById('neo-confirmacao-pagamento');
        if (form) form.hidden = !form.hidden;
        const botao = document.getElementById('btn-ir-para-login');
        if (botao) botao.textContent = form && !form.hidden ? 'Cancelar' : 'Já paguei';
        return;
    }
    const user = auth.currentUser;
    const plano = planoTesteGratisPagamento || (() => { try { return localStorage.getItem(NEO_TRIAL_STORAGE_KEY) || ''; } catch (_) { return ''; } })();
    if (!user) {
        mostrarTela('tela-login');
        return;
    }
    
    if (!NEO_PLANOS_TESTE.includes(plano)) {
        alert('Não foi possível identificar o plano do teste grátis. Volte aos planos e selecione TESTE GRÁTIS novamente.');
        return;
    }
    carregar(true);
    try {
        const resultado = await neoCriarTesteGratis(user.uid, plano);
        if (resultado.status === 'trial-ativo') {
            try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
            modoTesteGratisPagamento = false;
            planoTesteGratisPagamento = '';
            const dadosAtivos = resultado.dados || {};
            planoAtual = dadosAtivos.trialPlan || dadosAtivos.planoPreferido || plano;
            await carregarDadosCliente(user.uid);
            neoAtualizarBannerTesteGratis(dadosAtivos);
            mostrarTela('tela-cliente');
            return;
        }
        if (resultado.status === 'plano-ativo') {
            try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
            modoTesteGratisPagamento = false;
            alert('Sua conta já possui um plano ativo. Nenhuma alteração foi feita.');
            return;
        }
        if (resultado.status === 'teste-ja-utilizado') {
            try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
            modoTesteGratisPagamento = false;
            alert('Este cadastro já utilizou o teste grátis de 7 dias. Cada conta pode ativá-lo apenas uma vez.');
            return;
        }
        try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
        modoTesteGratisPagamento = false;
        planoTesteGratisPagamento = '';
        const snap = await getDoc(doc(db, 'usuarios', user.uid));
        const dados = snap.exists() ? (snap.data() || {}) : (resultado.dados || {});
        planoAtual = dados.trialPlan || dados.planoPreferido || plano;
        await carregarDadosCliente(user.uid);
        neoAtualizarBannerTesteGratis(dados);
        mostrarTela('tela-cliente');
    } catch (error) {
        console.error('Falha ao ativar teste grátis pelo resumo de pagamento:', error);
        alert(error?.code === 'permission-denied'
            ? 'O Firebase bloqueou a ativação do teste grátis. É necessário ajustar as regras da coleção usuarios para permitir ao usuário autenticado ler e atualizar somente o próprio documento. O teste não foi ativado.'
            : `Não foi possível ativar o teste grátis${error?.message ? ': ' + error.message : '. Verifique a conexão e tente novamente.'}`);
    } finally {
        carregar(false);
    }
});

document.getElementById('btn-comparar-planos')?.addEventListener('click', () => { document.getElementById('modal-comparar').style.display = 'flex'; });
document.getElementById('btn-fechar-modal-comparar')?.addEventListener('click', () => { document.getElementById('modal-comparar').style.display = 'none'; });
document.getElementById('btn-fechar-modal-comparar-footer')?.addEventListener('click', () => { document.getElementById('modal-comparar').style.display = 'none'; });

document.getElementById('btn-logout')?.addEventListener('click', async () => { await signOut(auth); mostrarTela('tela-boas-vindas'); });

// Conecta os botões TESTE GRÁTIS à rotina de solicitação.
// O listener é ligado diretamente aos botões existentes no HTML.
document.querySelectorAll('.btn-teste-gratis').forEach(btn => {
    btn.addEventListener('click', (event) => {
        event.preventDefault();
        const plano = btn.dataset.trialPlan || btn.closest('.card-plano')?.dataset.plano || '';
        if (!NEO_PLANOS_TESTE.includes(plano)) {
            alert('Não foi possível identificar o plano do teste grátis. Atualize a página e tente novamente.');
            return;
        }
        neoSolicitarTesteGratis(plano);
    });
});

document.querySelectorAll('.btn-selecionar-plano').forEach(btn => {
    btn.addEventListener('click', (e) => {
        neoLimparIntencaoTesteGratis();
        modoTestePagamento = false;
        planoTestePagamento = '';
        const card = e.target.closest('.card-plano');
        planoAtual = neoSalvarPlanoSelecionado(card.getAttribute('data-plano'));
        const adicionarStore = confirm('Deseja adicionar um site NeoFlux Store 100% personalizável à sua assinatura por R$ 99,99 adicionais (30 dias)?\n\nOK = Sim, adicionar\nCancelar = Não, continuar apenas com o plano.');
        try { localStorage.setItem('neo_plano_com_store', adicionarStore ? '1' : '0'); } catch(_) {}
        const nomePlano = card.querySelector('h3')?.textContent || nomesPlanos[planoAtual] || planoAtual;
        const tituloTermos = document.getElementById('titulo-termos');
        if (tituloTermos) tituloTermos.textContent = `Termos e Condições - ${nomePlano}`;
        const textoTermos = document.getElementById('texto-termos');
        if (textoTermos) textoTermos.innerHTML = termosPlanos[planoAtual] || "";
        setEtapaCadastroNeo(1);
        
        const resumoConta = document.getElementById('resumo-plano-conta');
        if (resumoConta) resumoConta.textContent = nomesPlanos[planoAtual] || nomePlano;
        
        mostrarTela('tela-termos');
    });
});

// Os planos FVM também precisam persistir a escolha antes do cadastro/reload.
document.querySelectorAll('.btn-fvm-subplano').forEach(btn => {
    btn.addEventListener('click', () => {
        neoLimparIntencaoTesteGratis();
        modoTestePagamento = false;
        planoTestePagamento = '';
        const plano = neoSalvarPlanoSelecionado(btn.dataset.plano);
        if (!plano) return alert('Não foi possível identificar o plano selecionado. Escolha novamente.');
        window.neoflux_planoFVM = plano;
        const nomePlano = nomesPlanos[plano] || plano;
        const tituloTermos = document.getElementById('titulo-termos');
        if (tituloTermos) tituloTermos.textContent = `Termos e Condições - ${nomePlano}`;
        const textoTermos = document.getElementById('texto-termos');
        if (textoTermos) textoTermos.innerHTML = termosPlanos[plano] || '';
        const resumoConta = document.getElementById('resumo-plano-conta');
        if (resumoConta) resumoConta.textContent = nomePlano;
        setEtapaCadastroNeo(1);
        mostrarTela('tela-termos');
    });
});


// ==========================================
// CADASTRO GUIADO, DOCUMENTO FISCAL E VERIFICAÇÃO
// ==========================================
let etapaCadastroNeo = 1;

function normalizarDocumentoFiscal(valor) {
    return String(valor || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

function formatarDocumentoFiscal(valor) {
    const alnum = String(valor || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (/^\d{0,11}$/.test(alnum)) {
        return alnum
            .replace(/^(\d{3})(\d)/, '$1.$2')
            .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
            .replace(/\.(\d{3})(\d)/, '.$1-$2')
            .slice(0, 14);
    }
    if (/^\d{14}$/.test(alnum)) {
        return alnum.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    }
    return alnum.slice(0, 14);
}

function validarCPFNeo(valor) {
    const cpf = normalizarDocumentoFiscal(valor);
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    const calc = (base, pesos) => {
        const soma = [...base].reduce((total, digito, i) => total + Number(digito) * pesos[i], 0);
        const resto = (soma * 10) % 11;
        return resto === 10 ? 0 : resto;
    };
    const d1 = calc(cpf.slice(0, 9), [10,9,8,7,6,5,4,3,2]);
    if (d1 !== Number(cpf[9])) return false;
    const d2 = calc(cpf.slice(0, 10), [11,10,9,8,7,6,5,4,3,2]);
    return d2 === Number(cpf[10]);
}

function valorCNPJNeo(caractere) {
    return caractere.charCodeAt(0) - 48;
}

function validarCNPJNeo(valor) {
    const cnpj = normalizarDocumentoFiscal(valor);
    if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^([0-9A-Z])\1{13}$/.test(cnpj)) return false;
    const calcular = (base, pesos) => {
        const soma = [...base].reduce((total, caractere, i) => total + valorCNPJNeo(caractere) * pesos[i], 0);
        const resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    };
    const d1 = calcular(cnpj.slice(0, 12), [5,4,3,2,9,8,7,6,5,4,3,2]);
    if (d1 !== Number(cnpj[12])) return false;
    const d2 = calcular(cnpj.slice(0, 13), [6,5,4,3,2,9,8,7,6,5,4,3,2]);
    return d2 === Number(cnpj[13]);
}

function validarDocumentoFiscal(valor) {
    const documento = normalizarDocumentoFiscal(valor);

    if (/^\d{11}$/.test(documento)) {
        return { valido: true, tipo: 'CPF', documento };
    }

    if (/^[0-9A-Z]{14}$/.test(documento)) {
        return { valido: true, tipo: 'CNPJ', documento };
    }

    return {
        valido: false,
        tipo: documento.length > 11 ? 'CNPJ' : 'CPF',
        documento
    };
}

async function hashDocumentoFiscal(documento) {
    const bytes = new TextEncoder().encode(normalizarDocumentoFiscal(documento));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function setEtapaCadastroNeo(etapa) {
    etapaCadastroNeo = Math.max(1, Math.min(4, etapa));
    document.querySelectorAll('[data-cadastro-step]').forEach(painel => {
        const ativo = Number(painel.dataset.cadastroStep) === etapaCadastroNeo;
        painel.hidden = !ativo;
        painel.classList.toggle('is-active', ativo);
    });
    const label = document.getElementById('cadastro-etapa-label');
    const barra = document.getElementById('cadastro-progresso-barra');
    const voltar = document.getElementById('cadastro-voltar');
    const proximo = document.getElementById('cadastro-proximo');
    const finalizar = document.getElementById('cadastro-finalizar');
    if (label) label.textContent = `ETAPA ${etapaCadastroNeo} DE 4`;
    if (barra) barra.style.width = `${etapaCadastroNeo * 25}%`;
    if (voltar) voltar.hidden = etapaCadastroNeo === 1;
    if (proximo) proximo.hidden = etapaCadastroNeo === 4;
    if (finalizar) finalizar.hidden = etapaCadastroNeo !== 4;
    const erro = document.getElementById('cadastro-doc-erro');
    if (erro) { erro.hidden = true; erro.textContent = ''; }
    if (window.lucide) window.lucide.createIcons();
}

function erroDocumentoCadastro(mensagem) {
    const erro = document.getElementById('cadastro-doc-erro');
    if (erro) { erro.textContent = mensagem; erro.hidden = false; }
}

async function validarEtapaCadastroNeo(etapa) {
    if (etapa === 1) {
        const campo = document.getElementById('nome-cliente');
        if (!campo.value.trim() || campo.value.trim().length < 3) {
            campo.setCustomValidity('Informe seu nome completo.');
            campo.reportValidity();
            campo.setCustomValidity('');
            return false;
        }
    }
    if (etapa === 2) {
        const campo = document.getElementById('doc-cliente');
        const docInfo = validarDocumentoFiscal(campo.value);
        if (!docInfo.valido) {
            erroDocumentoCadastro(docInfo.tipo === 'CNPJ'
                ? 'CNPJ inválido. Confira os caracteres e os dois dígitos verificadores.'
                : 'CPF inválido. Confira os 11 dígitos e os dígitos verificadores.');
            campo.focus();
            return false;
        }
        const erro = document.getElementById('cadastro-doc-erro');
        if (erro) { erro.hidden = true; erro.textContent = ''; }
        campo.value = formatarDocumentoFiscal(docInfo.documento);
    }
    if (etapa === 3) {
        const campo = document.getElementById('email-cadastro');
        if (!campo.checkValidity()) { campo.reportValidity(); return false; }
    }
    return true;
}

document.getElementById('doc-cliente')?.addEventListener('input', event => {
    const input = event.currentTarget;
    const cursorFinal = input.selectionStart === input.value.length;
    input.value = formatarDocumentoFiscal(input.value);
    if (cursorFinal) input.setSelectionRange(input.value.length, input.value.length);
});
document.getElementById('doc-atualizar')?.addEventListener('input', event => {
    const input = event.currentTarget;
    const cursorFinal = input.selectionStart === input.value.length;
    input.value = formatarDocumentoFiscal(input.value);
    if (cursorFinal) input.setSelectionRange(input.value.length, input.value.length);
});
document.getElementById('cadastro-proximo')?.addEventListener('click', async () => {
    if (await validarEtapaCadastroNeo(etapaCadastroNeo)) setEtapaCadastroNeo(etapaCadastroNeo + 1);
});
document.getElementById('cadastro-voltar')?.addEventListener('click', () => setEtapaCadastroNeo(etapaCadastroNeo - 1));
document.getElementById('form-cadastro-wizard')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (etapaCadastroNeo < 4) {
        if (await validarEtapaCadastroNeo(etapaCadastroNeo)) setEtapaCadastroNeo(etapaCadastroNeo + 1);
        return;
    }
    const nome = document.getElementById('nome-cliente').value.trim();
    const email = document.getElementById('email-cadastro').value.trim().toLowerCase();
    const senha = document.getElementById('senha-cadastro').value;
    const confirmarSenha = document.getElementById('senha-cadastro-confirmacao').value;
    const aceite = document.getElementById('aceite-termos');
    const docInfo = validarDocumentoFiscal(document.getElementById('doc-cliente').value);
    if (nome.length < 3) { setEtapaCadastroNeo(1); alert('Informe seu nome completo.'); return; }
    if (!document.getElementById('email-cadastro').checkValidity()) { setEtapaCadastroNeo(3); alert('Informe um e-mail válido.'); return; }
    if (!docInfo.valido) { setEtapaCadastroNeo(2); erroDocumentoCadastro('Informe um CPF/CNPJ válido para continuar.'); return; }
    if (senha.length < 8) { alert('Sua senha precisa ter pelo menos 8 caracteres.'); return; }
    if (senha !== confirmarSenha) { alert('As senhas não conferem.'); return; }
    if (!aceite.checked) { aceite.reportValidity(); return; }

    carregar(true);
    let usuarioCriado = null;
    let perfilSalvo = false;
    try {
        const planoCadastro = neoRecuperarPlanoSelecionado(
            window.neoflux_planoFVM,
            planoAtual
        );
        if (!planoCadastro) {
            carregar(false);
            mostrarTela('tela-planos');
            alert('Selecione um plano antes de concluir o cadastro.');
            return;
        }

        const cred = await createUserWithEmailAndPassword(auth, email, senha);
        usuarioCriado = cred.user;
        await updateProfile(cred.user, { displayName: nome });
      

        await setDoc(doc(db, 'usuarios', cred.user.uid), {
            nome,
            email,
            documentoFiscal: docInfo.documento,
            documentoFiscalTipo: docInfo.tipo,
            cpfCnpj: docInfo.documento,
            planoPreferido: planoCadastro,
            statusPagamento: 'pendente',
            emailVerificado: false,
            termosAceitos: true,
            termosAceitosEm: new Date(),
            criadoEm: new Date()
        }, { merge: true });
        perfilSalvo = true;

       const resumoNome = document.getElementById('resumo-nome-pagamento');
if (resumoNome) resumoNome.textContent = nome;

const resumoPlano = document.getElementById('resumo-plano-pagamento');
if (resumoPlano) resumoPlano.textContent = nomesPlanos[planoCadastro] || planoCadastro;

setEtapaCadastroNeo(1);
window.location.reload();
    } catch (error) {
        console.error('Erro no cadastro Neo Flux:', error);
        const mensagem = String(error?.message || '');
        if (usuarioCriado && !perfilSalvo) {
    try {
        await deleteUser(usuarioCriado);
    } catch (rollbackError) {
        console.warn('Não foi possível desfazer a conta criada durante a falha:', rollbackError);
    }
    try {
        await signOut(auth);
    } catch (_) {}
}
        if (mensagem.includes('DOCUMENTO_DUPLICADO')) {
            setEtapaCadastroNeo(2);
            mostrarTela('tela-termos');
            erroDocumentoCadastro('Este CPF/CNPJ já está vinculado a uma conta. Confira os dados ou entre em contato com o suporte.');
        } else if (error?.code === 'auth/email-already-in-use') {
            alert('Este e-mail já possui cadastro. Entre na sua conta ou recupere sua senha.');
        } else if (error?.code === 'permission-denied') {
            alert('O Firestore bloqueou a criação do perfil. Confira as regras da coleção usuarios e tente novamente.');
        } else {
            alert('Não foi possível concluir o cadastro. ' + (error?.message || 'Confira os dados e tente novamente.'));
        }
    } finally {
        carregar(false);
    }
});

async function registrarDocumentoFiscalUsuarioNeo(documento, uid) {
    const hash = await hashDocumentoFiscal(documento);
    const ref = doc(db, 'documentos_fiscais', hash);
    await runTransaction(db, async transaction => {
        const snap = await transaction.get(ref);
        if (snap.exists()) {
            const dados = snap.data() || {};
            if (dados.uid && dados.uid !== uid) throw new Error('DOCUMENTO_DUPLICADO');
            if (!dados.uid) throw new Error('DOCUMENTO_DUPLICADO');
        }
        transaction.set(ref, {
            uid,
            criadoEm: snap.exists() ? (snap.data()?.criadoEm || new Date()) : new Date(),
            atualizadoEm: new Date()
        });
    });
    return hash;
}

document.getElementById('btn-ja-verifiquei')?.addEventListener('click', async () => {
    const status = document.getElementById('verificacao-status');
    try {
        if (!auth.currentUser) {
            mostrarTela('tela-login');
            return;
        }
        await auth.currentUser.reload();
        if (auth.currentUser.emailVerified) {
            if (status) status.textContent = 'E-mail confirmado! Abrindo sua conta…';
            window.location.reload();
        } else {
            if (status) status.textContent = 'Ainda não identificamos a confirmação. Abra o link enviado ao seu e-mail e tente novamente.';
        }
    } catch (error) {
        if (status) status.textContent = 'Não foi possível verificar agora. Confira sua conexão e tente novamente.';
    }
});
document.getElementById('btn-voltar-login-verificacao')?.addEventListener('click', async event => {
    event.preventDefault();
    try { if (auth.currentUser) await signOut(auth); } catch (_) {}
    mostrarTela('tela-login');
});
document.getElementById('btn-sair-dados')?.addEventListener('click', async () => {
    await signOut(auth);
    mostrarTela('tela-boas-vindas');
});

document.getElementById('form-atualizar-documento')?.addEventListener('submit', async event => {
    event.preventDefault();
    const user = auth.currentUser;
    const campo = document.getElementById('doc-atualizar');
    const erro = document.getElementById('doc-atualizar-erro');
    const info = validarDocumentoFiscal(campo.value);
    if (!user) { mostrarTela('tela-login'); return; }
    if (!info.valido) {
        if (erro) { erro.hidden = false; erro.textContent = info.tipo === 'CNPJ' ? 'CNPJ inválido. Confira os dígitos verificadores.' : 'CPF inválido. Confira os dígitos verificadores.'; }
        return;
    }
    carregar(true);
    try {
        const hash = await registrarDocumentoFiscalUsuarioNeo(info.documento, user.uid);
        await setDoc(doc(db, 'usuarios', user.uid), {
            documentoFiscal: info.documento,
            documentoFiscalTipo: info.tipo,
            documentoFiscalHash: hash,
            cpfCnpj: info.documento,
            dadosAtualizadosEm: new Date()
        }, { merge: true });
        if (erro) { erro.hidden = true; erro.textContent = ''; }
        document.getElementById('neo-suite-open-pdv')?.click();
    } catch (error) {
        console.error('Erro ao atualizar documento fiscal:', error);
        if (erro) {
            erro.hidden = false;
            erro.textContent = String(error?.message || '').includes('DOCUMENTO_DUPLICADO')
                ? 'Este CPF/CNPJ já está vinculado a outra conta.'
                : 'Não foi possível validar o documento. Verifique a conexão e tente novamente.';
        }
    } finally {
        carregar(false);
    }
});

let etapaLoginNeo = 1;
function setEtapaLoginNeo(etapa) {
    etapaLoginNeo = etapa === 2 ? 2 : 1;
    const emailStep = document.getElementById('login-passo-email');
    const senhaStep = document.getElementById('login-passo-senha');
    const label = document.getElementById('login-etapa-label');
    const barra = document.getElementById('login-progresso-barra');
    if (emailStep) emailStep.hidden = etapaLoginNeo !== 1;
    if (senhaStep) senhaStep.hidden = etapaLoginNeo !== 2;
    if (label) label.textContent = `ETAPA ${etapaLoginNeo} DE 2`;
    if (barra) barra.style.width = `${etapaLoginNeo * 50}%`;
    if (etapaLoginNeo === 2) document.getElementById('senha-login')?.focus();
    if (window.lucide) window.lucide.createIcons();
}
document.getElementById('login-continuar')?.addEventListener('click', () => {
    const email = document.getElementById('email-login');
    if (!email.checkValidity()) { email.reportValidity(); return; }
    setEtapaLoginNeo(2);
});
document.getElementById('login-voltar-email')?.addEventListener('click', () => setEtapaLoginNeo(1));
document.getElementById('form-login')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (etapaLoginNeo === 1) {
        const email = document.getElementById('email-login');
        if (!email.checkValidity()) { email.reportValidity(); return; }
        setEtapaLoginNeo(2);
        return;
    }
    const email = document.getElementById('email-login');
    const senha = document.getElementById('senha-login');
    if (!email.checkValidity()) { setEtapaLoginNeo(1); email.reportValidity(); return; }
    if (!senha.value) { senha.reportValidity(); return; }
    carregar(true);
    try {
       await signInWithEmailAndPassword(auth, email.value.trim().toLowerCase(), senha.value);
    } catch (error) {
        alert(error?.code === 'auth/too-many-requests'
            ? 'Muitas tentativas de login. Aguarde e tente novamente.'
            : 'E-mail ou senha incorretos.');
    } finally {
        carregar(false);
    }
});
document.getElementById('form-recuperar')?.addEventListener('submit', async event => {
    event.preventDefault();
    carregar(true);
    try {
        await sendPasswordResetEmail(auth, document.getElementById('email-recuperar').value.trim().toLowerCase());
        alert('Link de recuperação enviado! Confira também a pasta de spam.');
    } catch (error) {
        alert('Não foi possível enviar o e-mail de recuperação. Confira o endereço e tente novamente.');
    } finally {
        carregar(false);
    }
});
// ==========================================
// 6. ÁREA DO CLIENTE E SUBSITES
// ==========================================
async function carregarDadosCliente(uid) {
    carregar(true);
    try {
        const snap = await getDoc(doc(db, "usuarios", uid));
        if (snap.exists()) {
            const dados = snap.data();
            
           
// O plano efetivo vem do cadastro do usuário no Firestore.
            // Não usa localStorage como fonte de autorização.
            planoAtual = String(dados.planoAtivoId || dados.planoPreferido || dados.trialPlan || '').trim().toLowerCase();

            window.planoAtualNeoWave = planoAtual;
            document.getElementById('cliente-nome').textContent = dados.nome;
            document.getElementById('cliente-plano').textContent = (nomesPlanos[planoAtual] || planoAtual).toUpperCase();
            document.getElementById('cliente-status').textContent = dados.statusPagamento === 'trial' ? 'Teste grátis ativo' : dados.statusPagamento;
            neoAtualizarBannerTesteGratis(dados);
            
            const btnTestar = document.getElementById('btn-testar-plano');
            if (btnTestar) {
                btnTestar.style.display = (auth.currentUser?.email === "neoflux2012@gmail.com") ? 'inline-block' : 'none';
            }

            const isAdmin = auth.currentUser?.email === "neoflux2012@gmail.com";
            const limite = isAdmin ? 9999 : getLimite(planoAtual);
            
            await carregarSubsites(uid, limite);
        }
    } catch (error) { console.error(error); } finally { carregar(false); }
}

async function carregarSubsites(uid, limite) {
    const lista = document.getElementById('lista-subsites'); if(!lista) return;
    lista.innerHTML = "";
    const snap = await getDocs(query(collection(db, "subsites"), where("idDono", "==", uid)));
    
    const btnCriar = document.getElementById('btn-criar-subsite'); 
    const inputTitulo = document.getElementById('titulo-subsite');
    
    if (btnCriar && inputTitulo) {
        if (snap.size >= limite) { 
            btnCriar.disabled = true; 
            inputTitulo.disabled = true; 
            btnCriar.textContent = "Limite Atingido";
            btnCriar.style.opacity = "0.5";
        } else { 
            btnCriar.disabled = false; 
            inputTitulo.disabled = false; 
            btnCriar.textContent = "Criar";
            btnCriar.style.opacity = "1";
        }
    }
    
    snap.forEach(doc => {
        const sub = doc.data();
        const li = document.createElement('li');
        li.style.cssText = "border: 1px solid #333; padding: 15px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; background: #0a0a0a; border-radius: 8px;";
        li.innerHTML = `<strong>${sub.titulo}</strong><div style="display: flex; gap: 8px;"><button class="btn-acessar" data-id="${doc.id}" style="background: #00d2ff; padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; color: #000;">Acessar</button><button class="btn-apagar" data-id="${doc.id}" style="background: #e74c3c; padding: 6px 12px; border: none; border-radius: 4px; color: white; cursor: pointer; font-weight: bold;">X</button></div>`;
        lista.appendChild(li);
    });
    
    document.querySelectorAll('.btn-acessar').forEach(btn => btn.addEventListener('click', (e) => abrirSubsite(e.target.getAttribute('data-id'))));
    document.querySelectorAll('.btn-apagar').forEach(btn => btn.addEventListener('click', async (e) => {
        if(confirm("Tem certeza que deseja apagar este subsite? Todos os dados dele serão perdidos.")) { 
            carregar(true);
            try {
                await deleteDoc(doc(db, "subsites", e.target.getAttribute('data-id'))); 
                await carregarDadosCliente(auth.currentUser.uid); 
            } catch (err) {
                alert("Erro ao apagar: " + err.message);
            } finally {
                carregar(false);
            }
        }
    }));
}
document.getElementById('btn-criar-subsite')?.addEventListener('click', async () => {
    const titulo = document.getElementById('titulo-subsite').value.trim();
    if (!titulo) return alert("Digite um título para o subsite.");
    
    const isAdmin = auth.currentUser?.email === "neoflux2012@gmail.com";
    const limite = isAdmin ? 9999 : getLimite(planoAtual);
    
    carregar(true);
    try {
        const snap = await getDocs(query(collection(db, "subsites"), where("idDono", "==", auth.currentUser.uid)));
        
        if (snap.size >= limite) {
            return alert(`Você atingiu o limite de ${limite} subsite(s) do seu plano (${nomesPlanos[planoAtual] || planoAtual}).`);
        }

        await addDoc(collection(db, "subsites"), { 
            idDono: auth.currentUser.uid, 
            titulo: titulo, 
            criadoEm: new Date() 
        });
        
        document.getElementById('titulo-subsite').value = "";
        await carregarDadosCliente(auth.currentUser.uid);
    } catch (e) {
        alert("Erro ao criar subsite: " + e.message);
    } finally {
        carregar(false);
    }
});

async function abrirSubsite(id) {
    subsiteAtualId = String(id || '');
    window.dispatchEvent(new Event('neo:subsite-change'));
    const snap = await getDoc(doc(db, "subsites", id));
    if (!snap.exists()) throw new Error('Espaço de trabalho não encontrado.');
    const dadosSubsite = snap.data() || {};
    if (auth.currentUser?.email !== 'neoflux2012@gmail.com' && dadosSubsite.idDono !== auth.currentUser?.uid) {
        alert('Você não tem permissão para acessar este espaço de trabalho.');
        return;
    }
    window.dispatchEvent(new Event('neo:subsite-ready'));
    document.getElementById('nome-do-subsite').textContent = dadosSubsite.titulo;
    
    if (planoAtual.startsWith('fvm_')) {
        if (dadosSubsite.configFVM) {
            window.aplicarTraducaoFVM(dadosSubsite.configFVM);
        } else {
            window.abrirModalNicho(id);
        }
    } else {
        window.resetarTraducaoFVM();
    }

    const regras = getRecursos(planoAtual);
    neoAplicarPermissoesFestas(planoAtual);
    
// ==========================================
// CONTEXTO DAS PLANILHAS
// ==========================================

window.neoPlanilhasContexto = {
    subsiteId: id,
    plano: planoAtual,
    permitido: !!regras.planilhas
};

// ==========================================
// NEO SECRETÁRIO - CONTROLE DE ACESSO
// ==========================================

window.neoSecretarioContexto = {
    subsiteId: id
};

const btnSecretario = document.getElementById(
    "btn-neo-secretario"
);

const planosSecretario = [
    "elite_premium",
    "fvm_elite_premium"
];

if (btnSecretario) {
    btnSecretario.style.display =
        planosSecretario.includes(planoAtual)
            ? "block"
            : "none";
}
    const btnKits = document.getElementById('btn-abrir-kits');
    if(btnKits) { btnKits.disabled = !regras.kits; btnKits.style.background = regras.kits ? "var(--gradiente-neo)" : "#333"; }
    const btnRel = document.getElementById('btn-relatorios');
    if(btnRel) { btnRel.disabled = !regras.relatorios; btnRel.style.background = regras.relatorios ? "var(--gradiente-neo)" : "#333"; }
    const btnContratos = document.getElementById('btn-abrir-contratos');
    if(btnContratos) { btnContratos.disabled = !regras.contratos; btnContratos.style.background = regras.contratos ? "#e67e22" : "#333"; }
    const btnNeo = document.getElementById('btn-neo-wave');
    if(btnNeo) btnNeo.style.display = regras.assistente ? 'flex' : 'none';

    const cardContratos = document.getElementById('card-contratos');
    if (cardContratos) {
        cardContratos.style.display = regras.contratos ? 'block' : 'none';
    }

    const cardAnalista = document.getElementById('card-analista');
    if (cardAnalista) cardAnalista.style.display = regras.analista ? 'block' : 'none';
    
// ==========================================
// PLANILHAS - PRO OU SUPERIOR
// INCLUI OS PLANOS FVM
// ==========================================

    // Neo Atendente - exclusivo Elite Premium
    const cardNeoAtendente = document.getElementById(
        'card-neo-atendente'
    );

    const temNeoAtendente = [
        'elite_premium',
        'fvm_elite_premium'
    ].includes(planoAtual);

    if (cardNeoAtendente) {
        cardNeoAtendente.style.display =
            temNeoAtendente ? 'block' : 'none';
    }


    const datalist = document.getElementById('lista-kits-salvos');
    if(datalist) {
        datalist.innerHTML = "";
        const snapKits = await getDocs(query(collection(db, "kits"), where("idSubsite", "==", id)));
        snapKits.forEach(k => { const opt = document.createElement('option'); opt.value = k.data().nome; datalist.appendChild(opt); });
    }
    
    await carregarPecasNoSelect();
    carregarFestas(id);
    carregarContratos();
    carregarKitsDoSubsite(id); 
    mostrarTela('tela-subsite');
}

// 🔹 FUNÇÃO QUE TINHA SUMIDO
async function carregarPecasNoSelect() {
    const selectPecas = document.getElementById('festa-pecas');
    if(!selectPecas) return;
    selectPecas.innerHTML = "";
    const snapCat = await getDocs(query(collection(db, "catalogo"), where("idSubsite", "==", subsiteAtualId)));
    snapCat.forEach(c => { 
        const item = c.data(); 
        const opt = document.createElement('option'); 
        opt.value = item.nome; 
        opt.textContent = `${item.nome} (${item.categoria})`; 
        selectPecas.appendChild(opt); 
    });
}
async function carregarFestas(id) {
    const container = document.getElementById('lista-festas-criadas'); if(!container) return;
    const containerPastas = document.getElementById('lista-pastas-container');
    container.innerHTML = ""; 
    if (containerPastas) containerPastas.innerHTML = "";
    festasGlobais = [];
    
    const regras = getRecursos(planoAtual);
    
    // 1. Pega as festas do banco
    const snap = await getDocs(query(collection(db, "festas"), where("idSubsite", "==", id)));
    snap.forEach(doc => {
        const festa = doc.data(); 
        festa.id = doc.id; 
        festasGlobais.push(festa);
    });

    // 2. Pega as pastas do banco
    let pastas = [];
    const snapPastas = await getDocs(query(collection(db, "pastas"), where("idSubsite", "==", id)));
    snapPastas.forEach(doc => {
        pastas.push({ id: doc.id, ...doc.data() });
    });

    let idsFestasAgrupadas = [];
    pastas.forEach(p => { if (p.festas) idsFestasAgrupadas = idsFestasAgrupadas.concat(p.festas); });

    // 3. Desenha as Pastas
    if (containerPastas) {
        pastas.forEach(pasta => {
            const divPasta = document.createElement('div');
            divPasta.style.cssText = "background: #0a0a0a; border: 1px solid #8a2be2; border-radius: 12px; padding: 15px; margin-bottom: 20px; box-shadow: 0 4px 15px rgba(138,43,226,0.1);";
            
            const header = document.createElement('div');
            header.style.cssText = "display: flex; justify-content: space-between; align-items: center; cursor: pointer; padding-bottom: 10px;";
                       header.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    <i data-lucide="folder" style="color: #b57bff; width: 24px;"></i>
                    <h4 style="color: white; margin: 0; font-size: 1.1rem;">${pasta.nome}</h4>
                    <span style="background: rgba(138,43,226,0.2); color: #b57bff; padding: 2px 10px; border-radius: 12px; font-size: 0.75rem; font-weight: bold;">${pasta.festas ? pasta.festas.length : 0} itens</span>
                </div>
                <div style="display: flex; gap: 10px;">
                    
                    <!-- 🔹 NOVO BOTÃO: Adicionar Festa na Pasta -->
                    <button onclick="event.stopPropagation(); window.abrirModalAdicionarNaPasta('${pasta.id}', '${pasta.nome}', '${id}')" style="background: rgba(0,210,255,0.1); border: 1px solid #00d2ff; color: #00d2ff; padding: 5px 10px; border-radius: 6px; cursor: pointer; font-size: 0.75rem; display: flex; align-items: center; gap: 4px;" title="Adicionar Festas">
                        <i data-lucide="plus-circle" style="width: 14px;"></i> Add
                    </button>

                    <button onclick="event.stopPropagation(); window.apagarPasta('${pasta.id}', '${id}')" style="background: rgba(231,76,60,0.1); border: 1px solid #e74c3c; color: #e74c3c; padding: 5px 10px; border-radius: 6px; cursor: pointer; font-size: 0.75rem;"><i data-lucide="trash-2" style="width: 14px; vertical-align: middle;"></i></button>
                    
                    <button class="btn-toggle-pasta" style="background: rgba(138,43,226,0.2); border: 1px solid #8a2be2; color: white; padding: 5px 10px; border-radius: 6px; cursor: pointer; font-size: 0.75rem;"><i data-lucide="chevron-down" style="width: 14px; vertical-align: middle;"></i></button>
                </div>
            `;
            divPasta.appendChild(header);

            const conteudo = document.createElement('div');
            conteudo.style.cssText = "margin-top: 15px; display: none;";
            
            // 🔹 BARRA DE PESQUISA DA PASTA
            const barraPesquisa = document.createElement('input');
            barraPesquisa.type = 'text';
            barraPesquisa.placeholder = '🔍 Pesquisar festa nesta pasta...';
            barraPesquisa.style.cssText = "width: 100%; padding: 10px; margin-bottom: 15px; background: #000; border: 1px solid #333; color: white; border-radius: 6px; font-size: 0.85rem;";
            
            const gridFestas = document.createElement('div');
            gridFestas.style.cssText = "display: grid; grid-template-columns: repeat(auto-fit, minmax(350px, 1fr)); gap: 20px;";
            
            barraPesquisa.addEventListener('input', (e) => {
                const termo = e.target.value.toLowerCase();
                gridFestas.querySelectorAll('.card-festa').forEach(card => {
                    card.style.display = card.innerText.toLowerCase().includes(termo) ? 'block' : 'none';
                });
            });
            
            conteudo.appendChild(barraPesquisa);
            conteudo.appendChild(gridFestas);
            
            // 🔹 ADICIONA AS FESTAS NA PASTA
            if (pasta.festas) {
                pasta.festas.forEach(idFesta => {
                    const f = festasGlobais.find(x => x.id === idFesta);
                    if (f) gridFestas.appendChild(renderizarCardFesta(f, regras)); 
                });
            }
            divPasta.appendChild(conteudo);

            const btnToggle = header.querySelector('.btn-toggle-pasta');
            btnToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                const isHidden = conteudo.style.display === 'none';
                conteudo.style.display = isHidden ? 'block' : 'none';
                btnToggle.innerHTML = isHidden ? '<i data-lucide="chevron-up" style="width: 14px; vertical-align: middle;"></i>' : '<i data-lucide="chevron-down" style="width: 14px; vertical-align: middle;"></i>';
                lucide.createIcons();
            });

            containerPastas.appendChild(divPasta);
        });
    }

    // 4. Desenha as Festas que NÃO estão em pastas
    const festasNormais = festasGlobais.filter(f => !idsFestasAgrupadas.includes(f.id));
    festasNormais.forEach(festa => {
        container.appendChild(renderizarCardFesta(festa, regras));
    });

    if (typeof lucide !== 'undefined') lucide.createIcons();

    // 5. Pesquisa global (das festas soltas)
    const inputPesquisa = document.getElementById('pesquisa-festas');
    if (inputPesquisa) {
        inputPesquisa.replaceWith(inputPesquisa.cloneNode(true));
        document.getElementById('pesquisa-festas').addEventListener('input', (e) => {
            const termo = e.target.value.toLowerCase();
            container.querySelectorAll('.card-festa').forEach(card => {
                card.style.display = card.innerText.toLowerCase().includes(termo) ? 'block' : 'none';
            });
        });
    }
    await atualizarDashboardFestas(id).catch(err => console.error('Dashboard de festas:', err));
}

function valorNumericoDashboard(valor) {
    if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
    const limpo = String(valor ?? '0').replace(/R\$|\s/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
    const n = Number(limpo); return Number.isFinite(n) ? n : 0;
}
function dataDashboard(valor) {
    if (!valor) return null;
    if (typeof valor?.toDate === 'function') return valor.toDate();
    if (valor instanceof Date) return valor;
    const d = new Date(String(valor).length === 10 ? `${valor}T00:00:00` : valor);
    return Number.isNaN(d.getTime()) ? null : d;
}
function chaveDiaDashboard(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function moedaDashboard(n) { return Number(n || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function cardDashboard(titulo, valor, cor='#00d2ff', legenda='') { return `<article style="background:#111318;border:1px solid #30333b;border-radius:12px;padding:14px;min-width:0"><div style="color:#9ba3af;font-size:.78rem;margin-bottom:9px">${titulo}</div><div style="color:${cor};font-size:clamp(1.05rem,2vw,1.45rem);font-weight:800;overflow-wrap:anywhere">${valor}</div>${legenda ? `<div style="color:#777f8c;font-size:.72rem;margin-top:7px">${legenda}</div>` : ''}</article>`; }
function barraDashboard(rotulo, valor, maximo, cor='#00d2ff') { const pct=maximo>0?Math.max(2,Math.min(100,valor/maximo*100)):2; return `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:8px;color:#c4c8d0;font-size:.8rem;margin-bottom:6px"><span>${rotulo}</span><strong>${moedaDashboard(valor)}</strong></div><div style="height:7px;background:#292d35;border-radius:9px;overflow:hidden"><div style="width:${pct}%;height:100%;background:${cor};border-radius:9px"></div></div></div>`; }
async function atualizarDashboardFestas(idSubsite = subsiteAtualId) {
    const area = document.getElementById('festas-dashboard-kpis');
    const periodo = document.getElementById('festas-dashboard-grafico-periodos');
    const categorias = document.getElementById('festas-dashboard-grafico-categorias');
    const operacional = document.getElementById('festas-dashboard-operacional');
    const nota = document.getElementById('festas-dashboard-nota');
    if (!area) return;
    if (!idSubsite) {
        area.innerHTML = '<p style="color:#ffca28">Abra uma empresa/subsite para carregar os indicadores.</p>';
        return;
    }
    area.innerHTML = '<p style="color:#aab2c0">Carregando indicadores...</p>';
    try {
        // Use o ID recebido diretamente, sem depender de estado global que possa estar desatualizado.
        let festas = Array.isArray(festasGlobais) ? festasGlobais : [];
        // Se a lista global ainda não foi carregada, consulte as festas diretamente.
        if (!festas.length) {
            const snapFestas = await getDocs(query(collection(db, 'festas'), where('idSubsite', '==', idSubsite)));
            festas = snapFestas.docs.map(d => ({ id: d.id, ...d.data() }));
        }
        const snapCatalogo = await getDocs(query(collection(db, 'catalogo'), where('idSubsite', '==', idSubsite)));
        const catalogo = snapCatalogo.docs.map(d => ({ id: d.id, ...d.data() }));

        const agora = new Date();
        agora.setHours(0, 0, 0, 0);
        const hojeKey = chaveDiaDashboard(agora);
        const semanaInicio = new Date(agora);
        semanaInicio.setDate(agora.getDate() - ((agora.getDay() + 6) % 7));
        const mesInicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
        const anoInicio = new Date(agora.getFullYear(), 0, 1);
        const normalizarPecas = p => Array.isArray(p) ? p : (typeof p === 'string' && p.trim() ? p.split(',').map(x => x.trim()) : []);
        const dados = festas.filter(Boolean).map(f => ({
            ...f,
            pecas: normalizarPecas(f.pecas),
            _data: dataDashboard(f.data),
            _total: valorNumericoDashboard(f.total),
            _sinal: valorNumericoDashboard(f.sinal)
        }));
        const soma = arr => arr.reduce((a, f) => a + f._total, 0);
        const dentro = (f, a, b) => f._data && f._data >= a && f._data < b;
        const hoje = dados.filter(f => f._data && chaveDiaDashboard(f._data) === hojeKey);
        const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1);
        const semana = dados.filter(f => dentro(f, semanaInicio, amanha));
        const mes = dados.filter(f => dentro(f, mesInicio, new Date(agora.getFullYear(), agora.getMonth() + 1, 1)));
        const ano = dados.filter(f => dentro(f, anoInicio, new Date(agora.getFullYear() + 1, 0, 1)));
        const futuras = dados.filter(f => f._data && f._data >= agora && !f.itensDevolvidos && String(f.status || '').toLowerCase() !== 'cancelado');
        const atrasadas = dados.filter(f => f._data && f._data < agora && f.pecas.length && !f.itensDevolvidos);
        const total = soma(dados);
        const recebido = dados.reduce((a, f) => a + Math.min(f._sinal, f._total || f._sinal), 0);
        const pendente = dados.reduce((a, f) => a + Math.max(0, f._total - f._sinal), 0);
        const cards = [
            ['Faturamento hoje', moedaDashboard(soma(hoje)), '#00d2ff'],
            ['Faturamento semana', moedaDashboard(soma(semana)), '#36a2eb'],
            ['Faturamento mês', moedaDashboard(soma(mes)), '#b57bff'],
            ['Faturamento anual', moedaDashboard(soma(ano)), '#f39c12'],
            ['Lucro líquido estimado', 'Requer cadastro de custos', '#9ba3af'],
            ['Total recebido (sinal)', moedaDashboard(recebido), '#00c853'],
            ['Valores pendentes', moedaDashboard(pendente), '#ffca28'],
            ['Valores vencidos estimados', moedaDashboard(atrasadas.reduce((a, f) => a + Math.max(0, f._total - f._sinal), 0)), '#ff6b6b'],
            ['Contas a pagar', 'Requer módulo financeiro', '#9ba3af'],
            ['Contas a receber', moedaDashboard(pendente), '#ffca28'],
            ['Ticket médio por locação', moedaDashboard(dados.length ? total / dados.length : 0), '#00d2ff'],
            ['Taxa de conversão', 'Requer histórico de orçamentos', '#9ba3af']
        ];
        area.innerHTML = cards.map(c => cardDashboard(...c)).join('');

        if (periodo) {
            const valores = [['Hoje', soma(hoje)], ['Semana', soma(semana)], ['Mês', soma(mes)], ['Ano', soma(ano)]];
            const max = Math.max(1, ...valores.map(x => x[1]));
            periodo.innerHTML = valores.map((x, i) => barraDashboard(x[0], x[1], max, ['#00d2ff', '#36a2eb', '#b57bff', '#f39c12'][i])).join('');
        }
        if (categorias) {
            const mapaCatalogo = new Map(catalogo.map(p => [String(p.nome || '').trim().toLowerCase(), p]));
            const cats = {};
            dados.forEach(f => f.pecas.forEach(item => {
                const nome = typeof item === 'string' ? item : (item?.nome || item?.produto || '');
                const p = mapaCatalogo.get(String(nome).trim().toLowerCase());
                const cat = p?.categoria || 'Sem categoria';
                const preco = valorNumericoDashboard(p?.precoLocacao ?? p?.preco ?? 0);
                cats[cat] = (cats[cat] || 0) + preco;
            }));
            const v = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 6);
            const max = Math.max(1, ...v.map(x => x[1]));
            categorias.innerHTML = v.length ? v.map(x => barraDashboard(x[0], x[1], max, '#8a2be2')).join('') : '<p style="color:#858b98;font-size:.82rem">Nenhuma categoria encontrada nos produtos vinculados às festas.</p>';
        }
        const qtd = p => Number(p.quantidade ?? p.estoque ?? p.qtd ?? 0) || 0;
        const statusProduto = p => String(p.status || '').toLowerCase().replaceAll(' ', '_');
        const operacoes = [
            ['Locações acontecendo hoje', hoje.length, '#00d2ff'],
            ['Retiradas agendadas hoje', futuras.filter(f => { const d = dataDashboard(f.dataRetirada); return d && chaveDiaDashboard(d) === hojeKey; }).length, '#36a2eb'],
            ['Entregas pendentes', futuras.filter(f => (f.tipoEntrega === 'entrega' || f.entrega === true) && !f.entregaRealizada).length, '#b57bff'],
            ['Montagens programadas', futuras.filter(f => f.montagem === true || f.montagemStatus === 'programada').length, '#b57bff'],
            ['Desmontagens programadas', futuras.filter(f => f.desmontagem === true || f.desmontagemStatus === 'programada').length, '#36a2eb'],
            ['Devoluções previstas', futuras.filter(f => f.dataDevolucao && !f.itensDevolvidos).length, '#f39c12'],
            ['Devoluções atrasadas', atrasadas.length, '#ff6b6b'],
            ['Produtos em manutenção', catalogo.filter(p => ['manutencao', 'em_manutencao'].includes(statusProduto(p))).reduce((a, p) => a + Math.max(1, qtd(p)), 0), '#ffca28'],
            ['Produtos danificados', catalogo.filter(p => ['danificado', 'danificada'].includes(statusProduto(p))).reduce((a, p) => a + Math.max(1, qtd(p)), 0), '#ff6b6b'],
            ['Produtos disponíveis', catalogo.filter(p => !['manutencao', 'em_manutencao', 'danificado', 'danificada'].includes(statusProduto(p))).reduce((a, p) => a + qtd(p), 0), '#00c853'],
            ['Produtos reservados', futuras.reduce((a, f) => a + f.pecas.length, 0), '#00d2ff']
        ];
        if (operacional) operacional.innerHTML = operacoes.map(([n, v, c]) => `<div style="padding:10px;background:#181b22;border-radius:8px"><div style="color:#9299a6;font-size:.72rem">${n}</div><strong style="display:block;color:${c};font-size:1.15rem;margin-top:4px">${v}</strong></div>`).join('');
        if (nota) nota.textContent = `Dados carregados: ${dados.length} festa(s) e ${catalogo.length} produto(s) no catálogo. Recebido considera o campo sinal; lucro, contas a pagar e conversão dependem de cadastros próprios.`;
    } catch (erro) {
        console.error('Falha ao carregar Dashboard de Festas:', erro);
        area.innerHTML = `<div style="color:#ff8b8b;background:#2a1518;padding:12px;border-radius:8px">Não foi possível carregar os indicadores. Verifique a conexão/permissões do Firebase e consulte o Console do navegador (F12).<br><small>${String(erro?.message || erro)}</small></div>`;
        if (periodo) periodo.innerHTML = '<p style="color:#ff8b8b">Erro ao carregar dados.</p>';
        if (categorias) categorias.innerHTML = '<p style="color:#ff8b8b">Erro ao carregar dados.</p>';
        if (operacional) operacional.innerHTML = '<p style="color:#ff8b8b">Erro ao carregar dados.</p>';
        if (nota) nota.textContent = 'Falha ao consultar dados. A mensagem acima ajuda a identificar a causa.';
    }
}
// Navegação do Dashboard de Festas: abre como tela própria e permite voltar aos cartões.
(function configurarNavegacaoDashboardFestas() {
    const botaoAbrir = document.getElementById('btn-abrir-dashboard-festas');
    const botaoVoltar = document.getElementById('festas-dashboard-voltar');
    const dashboard = document.getElementById('festas-dashboard');
    const cartoes = document.getElementById('subsite-cards-grid');
    const areaLista = document.getElementById('titulo-lista-festas')?.parentElement;
    const pastas = document.getElementById('lista-pastas-container');
    const listaFestas = document.getElementById('lista-festas-criadas');
    const criarPasta = document.getElementById('btn-abrir-modal-pasta')?.parentElement;
    const elementosLista = [areaLista, pastas, listaFestas, criarPasta].filter(Boolean);
    function mostrarDashboard(abrir) {
        if (dashboard) dashboard.hidden = !abrir;
        if (cartoes) cartoes.hidden = abrir;
        elementosLista.forEach(el => el.hidden = abrir);
        if (abrir) {
            atualizarDashboardFestas(subsiteAtualId).catch(err => console.error('Dashboard de festas:', err));
            dashboard?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            cartoes?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
    botaoAbrir?.addEventListener('click', () => mostrarDashboard(true));
    botaoVoltar?.addEventListener('click', () => mostrarDashboard(false));
})();

document.getElementById('festas-dashboard-atualizar')?.addEventListener('click', async () => {
    const b = document.getElementById('festas-dashboard-atualizar');
    if (b) { b.disabled = true; b.textContent = 'Atualizando…'; }
    try {
        await carregarFestas(subsiteAtualId);
        await atualizarDashboardFestas(subsiteAtualId);
    } catch (e) {
        console.error('Atualização manual do dashboard falhou:', e);
    } finally {
        if (b) { b.disabled = false; b.textContent = '↻ Atualizar indicadores'; }
    }
});


/* =========================================================
   MÓDULO 09 — SEPARAÇÃO, CONFERÊNCIA E DEVOLUÇÃO
   Registros persistidos no Firestore por subsite.
========================================================= */
(function configurarModuloSeparacaoDevolucao(){
  const $s = id => document.getElementById(id);
  const modulo = $s('modulo-separacao');
  if (!modulo) return;
  let operacoes = [], separacaoAtual = null, devolucaoAtual = null, scannerAtivo = null, produtosModulo = new Map();
  const col = () => collection(db, 'operacoesSeparacao');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dinheiro = v => (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const festaNome = f => `${f.nome || 'Evento sem nome'}${f.data ? ' · '+String(f.data).split('-').reverse().join('/') : ''}`;
  const itensDaFesta = f => (Array.isArray(f?.pecas)?f.pecas:[]).map((p,i)=>{
    if (typeof p === 'string' || typeof p === 'number') { const id=String(p), prod=produtosModulo.get(id); return {id,nome:prod?.nome||id,quantidade:1,conferido:0,estado:'pendente',observacao:'',fotos:[]}; }
    const nome = p?.nome || p?.name || p?.produto || p?.titulo || p?.id || `Item ${i+1}`;
    return {id:String(p?.id || p?.produtoId || nome),nome:String(nome),quantidade:Math.max(1,Number(p?.quantidade || p?.qtd || 1)),conferido:0,estado:'pendente',observacao:'',fotos:[]};
  });
  function status(txt, erro=false){const el=$s('sep-status');if(el){el.textContent=txt;el.style.color=erro?'#ff9292':'#8edfff';}}
  async function carregarOperacoes(){
    if(!subsiteAtualId) { status('Aguardando identificação da unidade/empresa…',true); return; }
    try { const [snap,cat]=await Promise.all([getDocs(query(col(),where('idSubsite','==',subsiteAtualId))),getDocs(query(collection(db,'catalogo'),where('idSubsite','==',subsiteAtualId)))]); produtosModulo=new Map(cat.docs.map(d=>[d.id,{id:d.id,...d.data()}])); operacoes=snap.docs.map(d=>({id:d.id,...d.data()})); renderListas(); renderHistorico(); }
    catch(e){console.error('Módulo 9:',e);status('Não foi possível carregar as operações. Verifique as permissões do Firestore: '+(e.message||e),true);}
  }
  function preencherEventos(){
    const opts=(festasGlobais||[]).map(f=>`<option value="${esc(f.id)}">${esc(festaNome(f))}</option>`).join('');
    ['sep-evento','dev-evento'].forEach(id=>{const el=$s(id);if(el)el.innerHTML='<option value="">Selecione um evento</option>'+opts;});
  }
  function renderListas(){
    const sep=operacoes.filter(o=>o.tipo==='separacao' && !o.expedicaoLiberada);
    const dev=operacoes.filter(o=>o.tipo==='devolucao' && !o.concluida);
    $s('sep-listas').innerHTML=sep.length?sep.map(o=>`<div class="sep-record"><span><strong>${esc(o.eventoNome)}</strong><br><small>${esc(o.funcionario||'Sem responsável')} · ${o.itens?.length||0} itens</small></span><button data-open-sep="${esc(o.id)}">Abrir</button></div>`).join(''):'<p class="sep-muted">Nenhuma separação pendente.</p>';
    $s('dev-listas').innerHTML=dev.length?dev.map(o=>`<div class="sep-record"><span><strong>${esc(o.eventoNome)}</strong><br><small>${esc(o.funcionario||'Sem conferente')} · ${o.itens?.length||0} itens</small></span><button data-open-dev="${esc(o.id)}">Conferir</button></div>`).join(''):'<p class="sep-muted">Nenhuma devolução em aberto.</p>';
  }
  function renderHistorico(){
    const el=$s('sep-historico'); const rows=[...operacoes].sort((a,b)=>(b.atualizadoEm||b.criadoEm||0)-(a.atualizadoEm||a.criadoEm||0));
    el.innerHTML=rows.length?rows.map(o=>`<div class="sep-record"><span><strong>${esc(o.eventoNome)} · ${o.tipo==='separacao'?'Separação':'Devolução'}</strong><br><small>${esc(o.funcionario||'')} · ${esc(o.status||'Em andamento')} · ${o.cobrancaTotal?dinheiro(o.cobrancaTotal):'Sem cobrança registrada'}</small></span><span>${o.expedicaoLiberada?'Expedido':o.concluida?'Concluída':'Aberta'}</span>${o.tipo==='devolucao'?`<button data-open-dev="${esc(o.id)}">Gerenciar</button>`:''}</div>`).join(''):'<p class="sep-muted">Ainda não há operações registradas.</p>';
  }
  async function salvar(op){op.atualizadoEm=Date.now();await updateDoc(doc(db,'operacoesSeparacao',op.id),op);}
  function abrirModulo(abrir){modulo.hidden=!abrir;const cards=$s('subsite-cards-grid');if(cards)cards.hidden=abrir;const lista=$s('titulo-lista-festas')?.parentElement;if(lista)lista.hidden=abrir;['lista-pastas-container','lista-festas-criadas'].forEach(id=>{if($s(id))$s(id).hidden=abrir;});if(abrir){preencherEventos();carregarOperacoes();modulo.scrollIntoView({behavior:'smooth',block:'start'});}else cards?.scrollIntoView({behavior:'smooth',block:'start'});if(window.lucide)lucide.createIcons();}
  $s('btn-abrir-separacao')?.addEventListener('click',()=>abrirModulo(true));$s('separacao-voltar')?.addEventListener('click',()=>abrirModulo(false));
  document.querySelectorAll('[data-sep-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-sep-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.sep-pane').forEach(x=>x.hidden=x.id!=='sep-pane-'+b.dataset.sepTab);if(b.dataset.sepTab==='historico')renderHistorico();}));
  $s('sep-criar')?.addEventListener('click',async()=>{const id=$s('sep-evento').value,f=(festasGlobais||[]).find(x=>x.id===id);if(!f)return status('Selecione um evento válido.',true);if(!$s('sep-funcionario').value.trim())return status('Informe o funcionário responsável.',true);const itens=itensDaFesta(f);if(!itens.length)return status('Este evento não possui produtos/peças vinculados. Adicione os itens na locação antes de separar.',true);try{const data={idSubsite:subsiteAtualId,tipo:'separacao',eventoId:id,eventoNome:festaNome(f),funcionario:$s('sep-funcionario').value.trim(),dataPrevista:$s('sep-data').value,observacoes:$s('sep-observacoes').value,itens,expedicaoLiberada:false,concluida:false,status:'Separação em andamento',criadoEm:Date.now(),atualizadoEm:Date.now()};const ref=await addDoc(col(),data);data.id=ref.id;operacoes.unshift(data);renderListas();abrirSeparacao(data.id);status('Lista de separação criada e salva.');}catch(e){status('Erro ao criar lista: '+e.message,true);}});
  function abrirSeparacao(id){separacaoAtual=operacoes.find(o=>o.id===id);if(!separacaoAtual)return;$s('sep-detalhe').hidden=false;$s('sep-detalhe-titulo').textContent='Separação · '+separacaoAtual.eventoNome;$s('sep-detalhe-sub').textContent=`Responsável: ${separacaoAtual.funcionario} · ${separacaoAtual.status}`;renderItensSeparacao();$s('sep-detalhe').scrollIntoView({behavior:'smooth',block:'start'});}
  function renderItensSeparacao(){const o=separacaoAtual;if(!o)return;$s('sep-itens').innerHTML=o.itens.map((it,i)=>`<div class="sep-item"><div><strong>${esc(it.nome)}</strong><small>Solicitado: ${it.quantidade} · Conferido: ${Number(it.conferido)||0} · ${esc(it.estado)}</small>${it.observacao?`<p class="sep-muted">${esc(it.observacao)}</p>`:''}</div><div class="sep-item-controls"><label>Qtd.<input type="number" min="0" max="9999" value="${Number(it.conferido)||0}" data-sep-qty="${i}"></label><select data-sep-state="${i}"><option value="pendente" ${it.estado==='pendente'?'selected':''}>Pendente</option><option value="separado" ${it.estado==='separado'?'selected':''}>Separado</option><option value="faltante" ${it.estado==='faltante'?'selected':''}>Faltante</option><option value="substituido" ${it.estado==='substituido'?'selected':''}>Substituído</option></select><button type="button" data-sep-note="${i}">Observação</button></div></div>`).join('');}
  $s('sep-itens')?.addEventListener('change',async e=>{if(!separacaoAtual)return;const q=e.target.closest('[data-sep-qty]'),st=e.target.closest('[data-sep-state]');if(q)separacaoAtual.itens[Number(q.dataset.sepQty)].conferido=Math.max(0,Number(q.value)||0);if(st)separacaoAtual.itens[Number(st.dataset.sepState)].estado=st.value;try{await salvar(separacaoAtual);renderItensSeparacao();}catch(err){status('Falha ao salvar conferência: '+err.message,true);}});
  $s('sep-itens')?.addEventListener('click',async e=>{const b=e.target.closest('[data-sep-note]');if(!b||!separacaoAtual)return;const i=Number(b.dataset.sepNote),v=prompt('Observação, item substituto ou motivo da falta:',separacaoAtual.itens[i].observacao||'');if(v===null)return;separacaoAtual.itens[i].observacao=v;if(separacaoAtual.itens[i].estado==='pendente')separacaoAtual.itens[i].estado='substituido';try{await salvar(separacaoAtual);renderItensSeparacao();}catch(err){alert(err.message);}});
  $s('sep-imprimir')?.addEventListener('click',()=>{if(!separacaoAtual)return;const w=window.open('','_blank');if(!w)return alert('Permita pop-ups para imprimir.');w.document.write(`<html><head><title>Lista de separação</title><style>body{font:14px Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #aaa;padding:8px;text-align:left}</style></head><body><h1>Lista de separação</h1><p>${esc(separacaoAtual.eventoNome)} · Responsável: ${esc(separacaoAtual.funcionario)}</p><table><tr><th>Produto</th><th>Solicitado</th><th>Separado</th><th>Status</th><th>Conferência</th></tr>${separacaoAtual.itens.map(i=>`<tr><td>${esc(i.nome)}</td><td>${i.quantidade}</td><td>${i.conferido||0}</td><td>${esc(i.estado)}</td><td></td></tr>`).join('')}</table></body></html>`);w.document.close();w.print();});
  $s('sep-liberar')?.addEventListener('click',async()=>{if(!separacaoAtual)return;const pend=separacaoAtual.itens.filter(i=>i.estado==='pendente'||i.conferido<i.quantidade);if(pend.length&&!confirm(`${pend.length} item(ns) pendente(s), faltante(s) ou com quantidade inferior. Deseja liberar mesmo assim?`))return;try{separacaoAtual.expedicaoLiberada=true;separacaoAtual.status='Expedição liberada';separacaoAtual.liberadoEm=Date.now();await salvar(separacaoAtual);renderListas();renderHistorico();$s('sep-detalhe').hidden=true;status('Expedição liberada e registrada.');}catch(e){status('Não foi possível liberar: '+e.message,true);}});
  async function iniciarScanner(target,callback){if(!('BarcodeDetector'in window))return alert('Leitor QR nativo não disponível neste navegador. Use um leitor externo e informe o código na próxima versão.');try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});const video=document.createElement('video');video.autoplay=true;video.playsInline=true;video.srcObject=stream;const host=$s(target);host.innerHTML='';host.appendChild(video);host.hidden=false;const detector=new BarcodeDetector({formats:['qr_code']});let ativo=true;scannerAtivo={stop(){ativo=false;stream.getTracks().forEach(t=>t.stop());host.hidden=true;}};const scan=async()=>{if(!ativo)return;try{const codes=await detector.detect(video);if(codes.length){callback(codes[0].rawValue);scannerAtivo?.stop();}else requestAnimationFrame(scan);}catch(e){requestAnimationFrame(scan);}};video.onloadedmetadata=()=>{video.play();scan();};}catch(e){alert('Não foi possível acessar a câmera: '+e.message);}}
  $s('sep-ler-qr')?.addEventListener('click',()=>iniciarScanner('sep-scanner',codigo=>{if(!separacaoAtual)return;const codigoItem=String(codigo).startsWith('NEOFLUX:')?String(codigo).split(':').pop():String(codigo);const i=separacaoAtual.itens.findIndex(x=>x.id===codigoItem||x.nome.toLowerCase()===String(codigo).toLowerCase());if(i<0){alert('QR Code não corresponde a nenhum item desta lista: '+codigo);return;}separacaoAtual.itens[i].conferido=Math.min(separacaoAtual.itens[i].quantidade,(separacaoAtual.itens[i].conferido||0)+1);separacaoAtual.itens[i].estado=separacaoAtual.itens[i].conferido>=separacaoAtual.itens[i].quantidade?'separado':'pendente';salvar(separacaoAtual).then(renderItensSeparacao).catch(e=>alert(e.message));}));$s('sep-parar-qr')?.addEventListener('click',()=>scannerAtivo?.stop());
  $s('dev-iniciar')?.addEventListener('click',async()=>{const id=$s('dev-evento').value,f=(festasGlobais||[]).find(x=>x.id===id);if(!f)return $s('dev-status').textContent='Selecione um evento válido.';if(!$s('dev-funcionario').value.trim())return $s('dev-status').textContent='Informe o funcionário conferente.';const origem=operacoes.find(o=>o.tipo==='separacao'&&o.eventoId===id);const itens=origem?.itens?.map(i=>({...i,devolvido:0,condicao:'pendente',avaria:'',fotos:[]}))||itensDaFesta(f).map(i=>({...i,devolvido:0,condicao:'pendente',avaria:'',fotos:[]}));try{const data={idSubsite:subsiteAtualId,tipo:'devolucao',eventoId:id,eventoNome:festaNome(f),funcionario:$s('dev-funcionario').value.trim(),dataDevolucao:$s('dev-data').value,observacoes:$s('dev-observacoes').value,itens,danos:0,atraso:0,cobrancaTotal:0,concluida:false,status:'Conferência em andamento',criadoEm:Date.now(),atualizadoEm:Date.now()};const ref=await addDoc(col(),data);data.id=ref.id;operacoes.unshift(data);renderListas();abrirDevolucao(ref.id);$s('dev-status').textContent='Conferência iniciada e salva.';}catch(e){$s('dev-status').textContent='Erro: '+e.message;}});
  function abrirDevolucao(id){devolucaoAtual=operacoes.find(o=>o.id===id);if(!devolucaoAtual)return;$s('dev-detalhe').hidden=false;$s('dev-titulo').textContent='Devolução · '+devolucaoAtual.eventoNome;$s('dev-sub').textContent='Conferente: '+devolucaoAtual.funcionario;renderItensDevolucao();$s('dev-detalhe').scrollIntoView({behavior:'smooth',block:'start'});}
  function renderItensDevolucao(){if(!devolucaoAtual)return;$s('dev-itens').innerHTML=devolucaoAtual.itens.map((it,i)=>`<div class="sep-item"><div><strong>${esc(it.nome)}</strong><small>Esperado: ${it.quantidade} · Recebido: ${it.devolvido||0}</small><label>Condição<select class="sep-input" data-dev-cond="${i}"><option value="pendente" ${it.condicao==='pendente'?'selected':''}>Pendente</option><option value="ok" ${it.condicao==='ok'?'selected':''}>Em perfeito estado</option><option value="quebrado" ${it.condicao==='quebrado'?'selected':''}>Quebrado</option><option value="perdido" ${it.condicao==='perdido'?'selected':''}>Perdido</option><option value="sujo" ${it.condicao==='sujo'?'selected':''}>Sujo / higienização</option><option value="incompleto" ${it.condicao==='incompleto'?'selected':''}>Devolução incompleta</option><option value="avariado" ${it.condicao==='avariado'?'selected':''}>Outra avaria</option></select></label><label>Quantidade recebida<input class="sep-input" type="number" min="0" max="9999" value="${it.devolvido||0}" data-dev-qty="${i}"></label><label>Descrição da avaria / observação<textarea class="sep-input" rows="2" data-dev-note="${i}">${esc(it.avaria||'')}</textarea></label><label>Fotos da avaria<input class="sep-input" type="file" accept="image/*" capture="environment" multiple data-dev-photo="${i}"></label><small>${(it.fotos||[]).length} foto(s) anexada(s) · ${it.condicao==='sujo'?'Retornar para higienização':it.condicao==='ok'?'Apto para liberação após validação':'Aguardando decisão'} · Situação: ${esc(it.disponibilidade||'não liberado')}</small><div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:7px">${(it.fotos||[]).map((f,n)=>`<a href="${f.data}" target="_blank" rel="noopener"><img src="${f.data}" alt="Foto da avaria ${n+1}" style="width:68px;height:68px;object-fit:cover;border-radius:7px;border:1px solid #566"></a>`).join('')}</div>${devolucaoAtual.concluida&&it.condicao==='ok'&&it.disponibilidade!=='disponivel'?`<button type="button" data-dev-release="${i}">Liberar para novo aluguel</button>`:''}</div><div class="sep-item-controls"><button type="button" data-dev-save="${i}">Salvar item</button></div></div>`).join('');}
  $s('dev-itens')?.addEventListener('change',async e=>{if(!devolucaoAtual)return;const t=e.target;let i;if(t.matches('[data-dev-cond]')){i=+t.dataset.devCond;devolucaoAtual.itens[i].condicao=t.value;}else if(t.matches('[data-dev-qty]')){i=+t.dataset.devQty;devolucaoAtual.itens[i].devolvido=Math.max(0,+t.value||0);}else if(t.matches('[data-dev-note]')){i=+t.dataset.devNote;devolucaoAtual.itens[i].avaria=t.value;}else if(t.matches('[data-dev-photo]')){i=+t.dataset.devPhoto;const files=[...t.files];for(const file of files){if(file.size>150*1024){alert('Cada foto deve ter até 150 KB. Comprima a imagem antes de anexar para evitar exceder o limite do registro.');continue;}if((devolucaoAtual.itens[i].fotos||[]).reduce((n,x)=>n+(x.data?.length||0),0)>650000){alert('Limite de fotos deste item atingido.');break;}const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file);});devolucaoAtual.itens[i].fotos.push({nome:file.name,data,adicionadaEm:Date.now()});}t.value='';}else return;try{await salvar(devolucaoAtual);renderItensDevolucao();}catch(err){alert('Falha ao salvar item: '+err.message);}});
  $s('dev-itens')?.addEventListener('click',async e=>{const b=e.target.closest('[data-dev-save]');if(!b||!devolucaoAtual)return;try{await salvar(devolucaoAtual);alert('Conferência do item salva.');}catch(err){alert(err.message);}});
  $s('dev-itens')?.addEventListener('click',async e=>{const b=e.target.closest('[data-dev-release]');if(!b||!devolucaoAtual)return;const i=Number(b.dataset.devRelease),it=devolucaoAtual.itens[i],qtd=Math.max(0,Number(it.devolvido)||0);try{if(it.id&&produtosModulo.has(it.id)){await runTransaction(db,async tx=>{const ref=doc(db,'catalogo',it.id),snap=await tx.get(ref);if(!snap.exists())throw new Error('Produto não encontrado no estoque.');const p=snap.data();const circulacao=Math.max(0,Number(p.quantidadeCirculacao)||0);const disponivel=Math.max(0,Number(p.quantidade)||0);tx.update(ref,{quantidade:disponivel+qtd,quantidadeCirculacao:Math.max(0,circulacao-qtd),estadoConservacao:'bom',ultimaLiberacao:new Date()});});}it.disponibilidade='disponivel';it.liberadoNovoAluguelEm=Date.now();await salvar(devolucaoAtual);renderItensDevolucao();alert('Item liberado para novo aluguel e estoque atualizado.');}catch(err){alert('Não foi possível liberar o item: '+err.message);}});
  $s('dev-ler-qr')?.addEventListener('click',()=>iniciarScanner('dev-scanner',codigo=>{if(!devolucaoAtual)return;const codigoItem=String(codigo).startsWith('NEOFLUX:')?String(codigo).split(':').pop():String(codigo);const i=devolucaoAtual.itens.findIndex(x=>x.id===codigoItem||x.nome.toLowerCase()===String(codigo).toLowerCase());if(i<0){alert('QR Code não localizado nesta devolução: '+codigo);return;}devolucaoAtual.itens[i].devolvido=Math.min(devolucaoAtual.itens[i].quantidade,(devolucaoAtual.itens[i].devolvido||0)+1);if(devolucaoAtual.itens[i].condicao==='pendente')devolucaoAtual.itens[i].condicao='ok';salvar(devolucaoAtual).then(renderItensDevolucao).catch(e=>alert(e.message));}));$s('dev-parar-qr')?.addEventListener('click',()=>scannerAtivo?.stop());
  $s('dev-finalizar')?.addEventListener('click',async()=>{if(!devolucaoAtual)return;const pend=devolucaoAtual.itens.filter(i=>i.condicao==='pendente');if(pend.length&&!confirm(`${pend.length} item(ns) ainda sem avaliação. Concluir mesmo assim?`))return;devolucaoAtual.danos=Math.max(0,Number($s('dev-danos').value)||0);devolucaoAtual.atraso=Math.max(0,Number($s('dev-atraso').value)||0);devolucaoAtual.cobrancaDescricao=$s('dev-cobranca-desc').value;devolucaoAtual.cobrancaTotal=devolucaoAtual.danos+devolucaoAtual.atraso;devolucaoAtual.concluida=true;devolucaoAtual.status='Devolução concluída';devolucaoAtual.concluidaEm=Date.now();devolucaoAtual.itens.forEach(i=>{i.disponibilidade=i.condicao==='ok'?'aguardando_liberação':i.condicao==='sujo'?'higienizacao':i.condicao==='quebrado'||i.condicao==='avariado'?'manutencao':i.condicao==='perdido'?'perdido':'pendente';});try{await salvar(devolucaoAtual);renderListas();renderHistorico();$s('dev-detalhe').hidden=true;alert(`Devolução concluída. Cobranças registradas: ${dinheiro(devolucaoAtual.cobrancaTotal)}.\nItens em perfeito estado ficam aguardando liberação; itens sujos vão para higienização e avariados para manutenção.`);}catch(e){alert('Erro ao concluir: '+e.message);}});
  document.addEventListener('click',e=>{const a=e.target.closest('[data-open-sep]');if(a)abrirSeparacao(a.dataset.openSep);const b=e.target.closest('[data-open-dev]');if(b)abrirDevolucao(b.dataset.openDev);});
  const obs=new MutationObserver(()=>{if(!modulo.hidden&&subsiteAtualId)preencherEventos();});obs.observe(modulo,{attributes:true,attributeFilter:['hidden']});
})();

/* ==========================================
   PDV INTELIGENTE - LOCAÇÕES DE FESTAS
========================================== */
(function configurarPDVFestas(){
 const $ = id => document.getElementById(id);
 const money = n => (Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const num = v => Math.max(0, Number(String(v ?? 0).replace(',','.')) || 0);
 let produtos = [], carrinho = [], cupomAplicado = false, cupomDetalhes = null, ultimaLocacao = null, configPix = {chave:'',nome:'',cidade:''}, veiculosLogisticaPDV = [], equipeLogisticaPDV = [];
 const hojeISO = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
 const diasLocacao = () => { const a=$('pdv-retirada')?.value,b=$('pdv-devolucao')?.value;if(!a||!b)return 1;const n=Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000)+1;return Math.max(1,n); };
 const valorProduto = p => num(p.precoLocacao ?? p.preco ?? p.valorLocacao ?? p.valor ?? 0);
 const quantidadeEstoque = p => Math.max(0,Number(p.quantidade ?? p.estoque ?? p.qtd ?? 0)||0);
 function status(msg,erro=false){const el=$('pdv-status');if(el){el.textContent=msg;el.style.color=erro?'#ff8b8b':'#a9f0c0';}}
 function totalizar(){
   const dias=diasLocacao();let produtosTotal=0;
   carrinho.forEach(i=>{i.subtotal=valorProduto(i.produto)*i.quantidade*dias;produtosTotal+=i.subtotal;});
   const serv=num($('pdv-servicos')?.value),entrega=num($('pdv-entrega')?.value),mont=num($('pdv-montagem')?.value),desmont=num($('pdv-desmontagem')?.value),caucao=num($('pdv-caucao')?.value);
   const subtotal=produtosTotal+serv+entrega+mont+desmont+caucao;
   let desconto=num($('pdv-desconto')?.value);if(cupomAplicado&&cupomDetalhes){desconto+=cupomDetalhes.tipo==='percentual'?produtosTotal*(Number(cupomDetalhes.valor)||0)/100:(Number(cupomDetalhes.valor)||0);}
   desconto=Math.min(desconto,subtotal);const total=Math.max(0,subtotal-desconto);
   if($('pdv-subtotal'))$('pdv-subtotal').textContent=money(subtotal);
   if($('pdv-total-descontos'))$('pdv-total-descontos').textContent=money(desconto);
   if($('pdv-total'))$('pdv-total').textContent=money(total);
   if($('pdv-parcelamento-resultado')){const parcelas=Math.max(1,Number($('pdv-parcelas')?.value)||1);$('pdv-parcelamento-resultado').textContent=`Simulação: ${parcelas}x de ${money(total/parcelas)} (sem considerar juros da operadora). Saldo após pagamento: ${money(Math.max(0,total-num($('pdv-pago-agora')?.value)))}`;}
   atualizarPix();return {dias,produtosTotal,subtotal,desconto,total,caucao,serv,entrega,mont,desmont};
 }
 function renderCarrinho(){const el=$('pdv-carrinho');if(!el)return;if(!carrinho.length){el.innerHTML='<p class="pdv-muted">Nenhum produto adicionado.</p>';totalizar();return;}
   el.innerHTML=carrinho.map((i,idx)=>`<div class="pdv-product" style="align-items:flex-start;margin-bottom:8px"><div style="min-width:0;flex:1"><strong>${escapeHTML(i.produto.nome||'Produto')}</strong><div style="color:#9ba3af;font-size:.78rem">${money(valorProduto(i.produto))}/dia × ${i.quantidade} × ${diasLocacao()} dia(s)</div><div style="color:#00d2ff;font-weight:700">${money(valorProduto(i.produto)*i.quantidade*diasLocacao())}</div><input data-pdv-obs="${idx}" value="${escapeAttr(i.observacao||'')}" placeholder="Observação do produto" class="pdv-input" style="margin-top:6px;padding:7px;font-size:.8rem"></div><div style="display:grid;gap:5px"><div style="display:flex;align-items:center;gap:5px"><button data-pdv-qty="${idx}" data-delta="-1" type="button" class="botao-principal">−</button><strong>${i.quantidade}</strong><button data-pdv-qty="${idx}" data-delta="1" type="button" class="botao-principal">+</button></div><button data-pdv-remove="${idx}" type="button" class="botao-principal" style="background:#53252c">Remover</button></div></div>`).join('');
   el.querySelectorAll('[data-pdv-qty]').forEach(b=>b.addEventListener('click',()=>{const i=carrinho[Number(b.dataset.pdvQty)],d=Number(b.dataset.delta);if(!i)return;const max=quantidadeEstoque(i.produto)||999;if(i.quantidade+d<1)return;if(i.quantidade+d>max){status('Quantidade acima do estoque cadastrado.',true);return;}i.quantidade+=d;renderCarrinho();}));
   el.querySelectorAll('[data-pdv-remove]').forEach(b=>b.addEventListener('click',()=>{carrinho.splice(Number(b.dataset.pdvRemove),1);renderCarrinho();}));
   el.querySelectorAll('[data-pdv-obs]').forEach(inp=>inp.addEventListener('change',()=>{if(carrinho[Number(inp.dataset.pdvObs)])carrinho[Number(inp.dataset.pdvObs)].observacao=inp.value.trim();}));totalizar();
 }
 function escapeHTML(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function escapeAttr(v){return escapeHTML(v).replace(/`/g,'&#96;');}
 function disponibilidade(p){const qtd=quantidadeEstoque(p);const nome=String(p.nome||'').toLowerCase();let reservada=0;const a=$('pdv-retirada')?.value,b=$('pdv-devolucao')?.value;
   // Consulta local aos registros carregados no PDV; confirma também no servidor antes de salvar.
   const reservas=window.__pdvFestasCache||[];reservas.forEach(f=>{const fr=f.dataRetirada||f.data,fd=f.dataDevolucao||f.data;if(!fr||!fd||!a||!b)return;if(fr<=b&&fd>=a&&String(f.status||'').toLowerCase()!=='cancelado'){(f.itens||[]).forEach(i=>{if(String(i.nome||'').toLowerCase()===nome)reservada+=Number(i.quantidade)||1;});if(!(f.itens||[]).length&&(f.pecas||[]).some(x=>String(typeof x==='string'?x:x.nome||'').toLowerCase()===nome))reservada++;}});
   return Math.max(0,qtd-reservada);
 }
 function renderProdutos(){const el=$('pdv-resultados-produtos');if(!el)return;const a=$('pdv-retirada')?.value,b=$('pdv-devolucao')?.value;if(!a||!b||b<a){el.innerHTML='<p class="pdv-muted">Informe datas válidas de retirada e devolução.</p>';return;}const termo=String($('pdv-busca-produto')?.value||'').trim().toLowerCase();const lista=produtos.filter(p=>[p.nome,p.codigo,p.sku,p.codigoBarras,p.codigoDeBarras].some(v=>String(v||'').toLowerCase().includes(termo))).slice(0,40);if(!lista.length){el.innerHTML='<p class="pdv-muted">Nenhum produto encontrado no catálogo.</p>';return;}el.innerHTML=lista.map((p,idx)=>{const disp=disponibilidade(p);return `<div class="pdv-product"><div style="min-width:0;flex:1"><strong>${escapeHTML(p.nome||'Produto')}</strong><div style="color:#9ba3af;font-size:.78rem">${escapeHTML(p.codigo||p.sku||p.codigoBarras||'Sem código')} · ${escapeHTML(p.categoria||'Sem categoria')}</div><div style="color:#00d2ff;font-weight:700">${money(valorProduto(p))}/dia · disponível: ${disp}</div></div><button type="button" data-pdv-add="${idx}" class="botao-principal" ${disp<1?'disabled':''}>Adicionar</button></div>`;}).join('');el.querySelectorAll('[data-pdv-add]').forEach(btn=>btn.addEventListener('click',()=>{const p=lista[Number(btn.dataset.pdvAdd)];if(!p)return;const item=carrinho.find(i=>i.produto.id===p.id);if(item){if(item.quantidade+1>disponibilidade(p)){status('Não há unidades disponíveis para esse período.',true);return;}item.quantidade++;}else{if(disponibilidade(p)<1){status('Produto indisponível para as datas selecionadas.',true);return;}carrinho.push({produto:p,quantidade:1,observacao:''});}renderCarrinho();status('Produto adicionado ao carrinho.');}));}
 function preencherSelectPDV(id,lista,placeholder){const el=$(id);if(!el)return;const atual=el.value;el.innerHTML=`<option value="">${escapeHTML(placeholder)}</option>`+lista.map(x=>`<option value="${escapeAttr(x.id)}">${escapeHTML(x.modelo||x.nome||'')}</option>`).join('');if(lista.some(x=>x.id===atual))el.value=atual;}
 function calcularFretePDV(){const loja=$('pdv-logistica-responsavel')?.value==='loja';const box=$('pdv-logistica-loja-campos');if(box)box.hidden=!loja;if(!loja){if($('pdv-entrega'))$('pdv-entrega').value='0';if($('pdv-logistica-frete-preview'))$('pdv-logistica-frete-preview').textContent='Frete calculado: R$ 0,00';totalizar();return 0;}const veiculo=veiculosLogisticaPDV.find(v=>v.id===$('pdv-logistica-veiculo')?.value);const km=num($('pdv-logistica-km')?.value),comb=num($('pdv-logistica-combustivel')?.value),kmLitro=num(veiculo?.kmPorLitro);const viagens=$('pdv-logistica-tipo')?.value==='entrega_retirada'?2:1;const total=kmLitro>0?((km*viagens)/kmLitro)*comb:0;if($('pdv-logistica-consumo'))$('pdv-logistica-consumo').textContent=veiculo?`Consumo cadastrado: ${kmLitro>0?kmLitro.toLocaleString('pt-BR')+' km/L':'não informado. Atualize o cadastro do veículo.'}`:'Selecione um veículo para consultar o consumo médio.';if($('pdv-entrega'))$('pdv-entrega').value=total.toFixed(2);if($('pdv-logistica-frete-preview'))$('pdv-logistica-frete-preview').textContent=`Frete calculado: ${money(total)} · ${viagens} trecho(s)`;totalizar();return total;}
 async function carregarLogisticaPDV(){try{const [vs,es]=await Promise.all([getDocs(query(collection(db,'logisticaVeiculos'),where('idSubsite','==',subsiteAtualId))),getDocs(query(collection(db,'logisticaEquipe'),where('idSubsite','==',subsiteAtualId)))]);veiculosLogisticaPDV=vs.docs.map(d=>({id:d.id,...d.data()}));equipeLogisticaPDV=es.docs.map(d=>({id:d.id,...d.data()}));preencherSelectPDV('pdv-logistica-veiculo',veiculosLogisticaPDV,'Selecione o veículo');preencherSelectPDV('pdv-logistica-motorista',equipeLogisticaPDV.filter(x=>/motor|entreg/i.test(x.tipo||'')),'Selecione o motorista');preencherSelectPDV('pdv-logistica-ajudante',equipeLogisticaPDV.filter(x=>/ajud|entreg/i.test(x.tipo||'')),'Selecione o ajudante (opcional)');calcularFretePDV();}catch(e){console.warn('Não foi possível carregar veículos e equipe no PDV. Confira as regras do Firestore:',e);if($('pdv-logistica-consumo'))$('pdv-logistica-consumo').textContent='Não foi possível carregar a frota. Verifique as permissões do Firestore.';}}
 async function carregarDados(){if(!subsiteAtualId)throw new Error('Não foi possível identificar a empresa ativa. Saia e entre novamente no painel.');const [ps,fs]=await Promise.all([getDocs(query(collection(db,'catalogo'),where('idSubsite','==',subsiteAtualId))),getDocs(query(collection(db,'festas'),where('idSubsite','==',subsiteAtualId)))]);produtos=ps.docs.map(d=>({id:d.id,...d.data()}));window.__pdvFestasCache=fs.docs.map(d=>({id:d.id,...d.data()}));renderProdutos();await carregarLogisticaPDV();}
 function tlv(id,value){const v=String(value??'');return id+String(v.length).padStart(2,'0')+v;}
 function crc16(payload){let crc=0xFFFF;for(let i=0;i<payload.length;i++){crc^=payload.charCodeAt(i)<<8;for(let j=0;j<8;j++)crc=(crc&0x8000)?((crc<<1)^0x1021):(crc<<1);crc&=0xFFFF;}return crc.toString(16).toUpperCase().padStart(4,'0');}
 function montarPix(chave,nome,cidade,valor){const nomeLimpo=String(nome||'RECEBEDOR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().slice(0,25)||'RECEBEDOR';const cidadeLimpa=String(cidade||'BRASILIA').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().slice(0,15)||'BRASILIA';const gui=tlv('00','br.gov.bcb.pix')+tlv('01',chave);let payload=tlv('00','01')+tlv('26',gui)+tlv('52','0000')+tlv('53','986')+(valor>0?tlv('54',valor.toFixed(2)):'')+tlv('58','BR')+tlv('59',nomeLimpo)+tlv('60',cidadeLimpa)+tlv('62',tlv('05','***'))+'6304';return payload+crc16(payload);}
 function atualizarPix(){const metodo=$('pdv-forma-pagamento')?.value;if(metodo!=='PIX')return;const chave=String($('pdv-chave-pix')?.value||configPix.chave||'').trim();const nome=$('pdv-pix-nome')?.value||configPix.nome;const cidade=$('pdv-pix-cidade')?.value||configPix.cidade;const total=totalizarSemPix().total;const ta=$('pdv-pix-copia-cola'),qr=$('pdv-pix-qr');if(!ta||!qr)return;if(!chave){ta.value='Cadastre a chave PIX da empresa para gerar o código.';qr.innerHTML='<p class="pdv-muted">Chave PIX não cadastrada.</p>';return;}const payload=montarPix(chave,nome,cidade,total);ta.value=payload;qr.innerHTML='';if(typeof window.QRCode==='function'){const box=document.createElement('div');box.style.cssText='display:flex;justify-content:center;background:#fff;padding:8px;border-radius:8px;width:max-content;margin:0 auto';qr.appendChild(box);new window.QRCode(box,{text:payload,width:190,height:190,correctLevel:window.QRCode.CorrectLevel?.M});}else{qr.innerHTML='<p class="pdv-muted">Biblioteca de QR Code não carregou. Atualize a página.</p>'; }qr.insertAdjacentHTML('beforeend',`<p style="color:#aaa;font-size:.8rem">Valor: ${money(total)}</p>`);}
 function totalizarSemPix(){const dias=diasLocacao(),prod=carrinho.reduce((a,i)=>a+valorProduto(i.produto)*i.quantidade*dias,0),caucao=num($('pdv-caucao')?.value),subtotal=prod+num($('pdv-servicos')?.value)+num($('pdv-entrega')?.value)+num($('pdv-montagem')?.value)+num($('pdv-desmontagem')?.value)+caucao;let desconto=num($('pdv-desconto')?.value);if(cupomAplicado&&cupomDetalhes){desconto+=cupomDetalhes.tipo==='percentual'?prod*(Number(cupomDetalhes.valor)||0)/100:(Number(cupomDetalhes.valor)||0);}return {total:Math.max(0,subtotal-Math.min(subtotal,desconto))};}
 async function salvarPix(){const chave=$('pdv-chave-pix')?.value.trim(),nome=$('pdv-pix-nome')?.value.trim(),cidade=$('pdv-pix-cidade')?.value.trim();if(!chave||!nome||!cidade){status('Preencha chave PIX, nome do recebedor e cidade.',true);return;}configPix={chave,nome,cidade};try{const q=await getDocs(query(collection(db,'pdv_config'),where('idSubsite','==',subsiteAtualId)));if(q.empty)await addDoc(collection(db,'pdv_config'),{idSubsite:subsiteAtualId,chavePix:chave,nomePix:nome,cidadePix:cidade,atualizadoEm:new Date()});else await updateDoc(doc(db,'pdv_config',q.docs[0].id),{chavePix:chave,nomePix:nome,cidadePix:cidade,atualizadoEm:new Date()});status('Configuração PIX salva.');}catch(e){console.error(e);status('PIX foi configurado nesta tela, mas o Firebase bloqueou o salvamento. Confira as regras da coleção pdv_config.',true);}atualizarPix();}
 async function carregarPix(){try{const q=await getDocs(query(collection(db,'pdv_config'),where('idSubsite','==',subsiteAtualId)));if(!q.empty){const d=q.docs[0].data();configPix={chave:d.chavePix||'',nome:d.nomePix||'',cidade:d.cidadePix||''};$('pdv-chave-pix').value=configPix.chave;$('pdv-pix-nome').value=configPix.nome;$('pdv-pix-cidade').value=configPix.cidade;}}catch(e){console.warn('Configuração PIX não carregada:',e.message);}}
 function dadosRecibo(f){const v=f.total||0;return `<html><head><meta charset="utf-8"><title>Comprovante de locação</title><style>body{font:14px Arial;padding:28px;color:#111}h1{font-size:22px}table{border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}</style></head><body><h1>Comprovante de locação</h1><p><b>Cliente:</b> ${escapeHTML(f.nome)}</p><p><b>Telefone:</b> ${escapeHTML(f.telefone||'—')}</p><p><b>Retirada:</b> ${escapeHTML(f.dataRetirada)} &nbsp; <b>Devolução:</b> ${escapeHTML(f.dataDevolucao)}</p><table><thead><tr><th>Produto</th><th>Qtd.</th><th>Preço/dia</th></tr></thead><tbody>${(f.itens||[]).map(i=>`<tr><td>${escapeHTML(i.nome)}</td><td>${i.quantidade}</td><td>${money(i.precoUnitario)}</td></tr>`).join('')}</tbody></table><p>Serviços: ${money(f.servicos)} | Entrega: ${money(f.frete)} | Montagem: ${money(f.montagem)} | Desmontagem: ${money(f.desmontagem)} | Caução: ${money(f.caucao)}</p><h2>Total: ${money(v)}</h2><p>Recebido: ${money(f.sinal)} | Saldo: ${money(Math.max(0,v-f.sinal))}</p><p>Pagamento: ${escapeHTML(f.formaPagamento||'')}</p><p>Observações: ${escapeHTML(f.observacoes||'—')}</p><p>Gerado em ${new Date().toLocaleString('pt-BR')}</p><script>window.onload=()=>window.print()</script></body></html>`;}
 function abrirDocumento(f){const w=window.open('','_blank');if(!w){status('Permita pop-ups para emitir o comprovante/contrato.',true);return;}w.document.open();w.document.write(dadosRecibo(f));w.document.close();}
 async function finalizar(){let falhaCriacaoRota=false;try{if(!subsiteAtualId)throw new Error('Empresa não identificada. Atualize a página e entre novamente.');const nome=$('pdv-cliente').value.trim(),ret=$('pdv-retirada').value,dev=$('pdv-devolucao').value;if(!nome)throw new Error('Informe o nome do cliente.');if(!ret||!dev||dev<ret)throw new Error('Informe datas válidas de retirada e devolução.');if(!carrinho.length)throw new Error('Adicione pelo menos um produto ao carrinho.');const endereco=[$('pdv-endereco-rua')?.value,$('pdv-endereco-numero')?.value,$('pdv-endereco-complemento')?.value,$('pdv-endereco-bairro')?.value,$('pdv-endereco-cidade')?.value,$('pdv-endereco-cep')?.value].filter(Boolean).join(', ');const responsavel=$('pdv-logistica-responsavel')?.value||'cliente';const tipoLogistica=$('pdv-logistica-tipo')?.value||'entrega_retirada';let veiculo=null,motorista=null,ajudante=null,distancia=0,combustivelLitro=0,freteCalculado=0;if(responsavel==='loja'){if(!endereco)throw new Error('Informe o endereço completo para entrega pela loja.');veiculo=veiculosLogisticaPDV.find(v=>v.id===$('pdv-logistica-veiculo')?.value);motorista=equipeLogisticaPDV.find(x=>x.id===$('pdv-logistica-motorista')?.value);ajudante=equipeLogisticaPDV.find(x=>x.id===$('pdv-logistica-ajudante')?.value);distancia=num($('pdv-logistica-km')?.value);combustivelLitro=num($('pdv-logistica-combustivel')?.value);if(!veiculo)throw new Error('Selecione o veículo que fará a operação.');if(!(Number(veiculo.kmPorLitro)>0))throw new Error('O veículo selecionado não tem consumo km/L cadastrado. Atualize o cadastro do veículo.');if(!motorista)throw new Error('Selecione o motorista/entregador responsável.');if(!(distancia>0)||!(combustivelLitro>0))throw new Error('Informe a distância em KM e o preço do combustível por litro.');freteCalculado=calcularFretePDV();if(!(freteCalculado>0))throw new Error('Não foi possível calcular o frete. Confira consumo, distância e combustível.');}else if($('pdv-entrega'))$('pdv-entrega').value='0';const forma=$('pdv-forma-pagamento').value;if(forma==='Fiado autorizado'&&!$('pdv-fiado-autorizado').checked)throw new Error('Marque a autorização do responsável para registrar fiado.');const t=totalizar();let pago=Math.min(t.total,num($('pdv-pago-agora').value));if(forma==='Pagamento misto'){const misto=num($('pdv-misto-valor1')?.value)+num($('pdv-misto-valor2')?.value);if(misto>t.total+0.001)throw new Error('A soma dos pagamentos mistos não pode ultrapassar o total.');pago=misto;}const itens=carrinho.map(i=>({idProduto:i.produto.id,nome:i.produto.nome,quantidade:i.quantidade,precoUnitario:valorProduto(i.produto),observacao:i.observacao||''}));
   const snap=await getDocs(query(collection(db,'festas'),where('idSubsite','==',subsiteAtualId)));const atuais=snap.docs.map(d=>({id:d.id,...d.data()}));for(const item of itens){const estoque=quantidadeEstoque(carrinho.find(i=>i.produto.id===item.idProduto).produto);let reservado=0;atuais.forEach(f=>{const fd=f.dataRetirada||f.data,td=f.dataDevolucao||f.data;if(!fd||!td||fd>dev||td<ret||String(f.status||'').toLowerCase()==='cancelado')return;const fi=f.itens||[];const match=fi.filter(x=>String(x.idProduto||'')===String(item.idProduto)||String(x.nome||'').toLowerCase()===String(item.nome).toLowerCase()).reduce((a,x)=>a+(Number(x.quantidade)||1),0);if(match)reservado+=match;else if(!fi.length&&(f.pecas||[]).some(x=>String(typeof x==='string'?x:x.nome||'').toLowerCase()===String(item.nome).toLowerCase()))reservado++;});if(estoque&&reservado+item.quantidade>estoque)throw new Error(`Disponibilidade insuficiente para ${item.nome}. Estoque: ${estoque}; já reservado: ${reservado}.`);}
   const frete=t.entrega;const festa={idSubsite:subsiteAtualId,nome,telefone:$('pdv-telefone').value.trim(),cpf:$('pdv-documento').value.trim(),enderecoEntrega:endereco,enderecoEvento:endereco,data:ret,dataRetirada:ret,dataDevolucao:dev,pecas:itens.map(i=>i.nome),itens,total:Number(t.total.toFixed(2)),sinal:Number(pago.toFixed(2)),frete:Number(frete.toFixed(2)),servicos:Number(t.serv.toFixed(2)),montagem:Number(t.mont.toFixed(2)),desmontagem:Number(t.desmont.toFixed(2)),caucao:Number(t.caucao.toFixed(2)),desconto:Number(t.desconto.toFixed(2)),formaPagamento:forma,pagamentos:forma==='Pagamento misto'?[{forma:$('pdv-misto-forma1')?.value||'PIX',valor:num($('pdv-misto-valor1')?.value)},{forma:$('pdv-misto-forma2')?.value||'Dinheiro',valor:num($('pdv-misto-valor2')?.value)}]:[{forma,valor:pago}],linkPagamento:$('pdv-link-pagamento').value.trim(),parcelas:Number($('pdv-parcelas').value)||1,observacoes:$('pdv-observacoes').value.trim(),status:'agendada',origem:'pdv',entregaPor:responsavel,logisticaTipo:tipoLogistica,logisticaVeiculoId:veiculo?.id||'',logisticaVeiculo:veiculo?.modelo||'',logisticaPlaca:veiculo?.placa||'',logisticaMotoristaId:motorista?.id||'',logisticaMotoristaNome:motorista?.nome||'',logisticaAjudanteId:ajudante?.id||'',logisticaAjudanteNome:ajudante?.nome||'',logisticaDistanciaKm:distancia,logisticaCombustivelLitro:combustivelLitro,logisticaConsumoKmLitro:Number(veiculo?.kmPorLitro)||0,entregaStatus:responsavel==='loja'?'agendada':'responsabilidade_cliente',retiradaStatus:responsavel==='loja'&&tipoLogistica==='entrega_retirada'?'agendada':(responsavel==='loja'?'nao_agendada':'responsabilidade_cliente'),criadoEm:new Date(),cupom:cupomAplicado?String($('pdv-cupom').value||'').trim().toUpperCase():'',cupomId:cupomAplicado&&cupomDetalhes?cupomDetalhes.id:null};
   await neoFestasExigirLimite('locacoes');
    const refFesta=await addDoc(collection(db,'festas'),festa);festa.id=refFesta.id;
   if(responsavel==='loja'){
    const comum={idSubsite:subsiteAtualId,idFesta:refFesta.id,rotaId:refFesta.id,rotaOrigem:'pdv',rotaGeradaAutomaticamente:true,origem:'pdv',cliente:nome,endereco,regiao:$('pdv-endereco-bairro')?.value||'',veiculoId:veiculo.id,veiculoModelo:veiculo.modelo||'',veiculoPlaca:veiculo.placa||'',motoristaId:motorista.id,motoristaNome:motorista.nome||'',ajudanteId:ajudante?.id||'',ajudanteNome:ajudante?.nome||'',distancia,combustivelLitro,consumoKmLitro:Number(veiculo.kmPorLitro),taxaKm:0,taxaRegiao:0,status:'agendada',criadoEm:new Date().toISOString()};
    try{
     // IDs determinísticos impedem eventos duplicados e garantem vínculo com a venda do PDV.
     const loteLogistica=writeBatch(db);
     const eventoEntregaRef=doc(db,'logisticaEventos',`${refFesta.id}_entrega`);
     loteLogistica.set(eventoEntregaRef,{...comum,tipo:'entrega',data:ret,valorEstimado:tipoLogistica==='so_entrega'?freteCalculado:freteCalculado/2,observacoes:`Gerado automaticamente pelo PDV · Locação ${refFesta.id}`});
     if(tipoLogistica==='entrega_retirada'){
      const eventoRetiradaRef=doc(db,'logisticaEventos',`${refFesta.id}_retirada`);
      loteLogistica.set(eventoRetiradaRef,{...comum,tipo:'retirada',data:dev,valorEstimado:freteCalculado/2,observacoes:`Retirada gerada automaticamente pelo PDV · Locação ${refFesta.id}`});
     }
     await loteLogistica.commit();
    }catch(logErr){
     console.error('Locação salva, mas não foi possível criar os eventos logísticos:',logErr);
     falhaCriacaoRota=true;
    }
   }
   if(cupomAplicado&&cupomDetalhes?.id){try{const cupRef=doc(db,'cupons_festas',cupomDetalhes.id);const cupSnap=await getDoc(cupRef);if(cupSnap.exists())await updateDoc(cupRef,{usos:(Number(cupSnap.data().usos)||0)+1,atualizadoEm:new Date()});}catch(cupErr){console.warn('Locação salva, mas não foi possível atualizar o contador do cupom:',cupErr);}}ultimaLocacao=festa;window.__pdvFestasCache.push(festa);status(falhaCriacaoRota?`Locação ${refFesta.id} salva, mas a rota não foi criada. Confira as regras de criação da coleção logisticaEventos e abra Logística para tentar a sincronização automática.`:`Locação registrada com sucesso! Código: ${refFesta.id}.`,falhaCriacaoRota);if(typeof carregarFestas==='function')await carregarFestas(subsiteAtualId);renderCarrinho();$('pdv-emitir-comprovante').disabled=false;$('pdv-gerar-contrato').disabled=false;abrirDocumento(festa);
 }catch(e){console.error('Erro ao finalizar PDV:',e);status(e.message||'Não foi possível finalizar a locação.',true);}}
 function abrirPDV(abrir){const pdv=$('festas-pdv'),dash=$('festas-dashboard'),cards=$('subsite-cards-grid');const areaLista=$('titulo-lista-festas')?.parentElement;const pastas=$('lista-pastas-container'),lista=$('lista-festas-criadas'),criar=$('btn-abrir-modal-pasta')?.parentElement;const els=[areaLista,pastas,lista,criar].filter(Boolean);if(pdv)pdv.hidden=!abrir;if(abrir){mostrarEtapaPDV(0);if(dash)dash.hidden=true;els.forEach(e=>e.hidden=true);if(cards)cards.hidden=true;pdv.scrollIntoView({behavior:'smooth',block:'start'});if(!$('pdv-retirada').value)$('pdv-retirada').value=hojeISO();if(!$('pdv-devolucao').value){const d=new Date();d.setDate(d.getDate()+1);$('pdv-devolucao').value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}carregarDados().then(carregarPix).catch(e=>{console.error(e);status(e.message||'Erro ao carregar catálogo e locações.',true);});}else{if(cards)cards.hidden=false;els.forEach(e=>e.hidden=false);pdv.scrollIntoView({behavior:'smooth',block:'start'});}if(typeof lucide!=='undefined')lucide.createIcons();}
 // Navegação do PDV em três etapas: cliente/período, carrinho/valores e pagamento/finalização.
 let etapaPDV=0;
 function mostrarEtapaPDV(indice){etapaPDV=Math.max(0,Math.min(2,indice));document.querySelectorAll('#festas-pdv [data-pdv-step]').forEach((el,i)=>{el.hidden=i!==etapaPDV;});document.querySelectorAll('#pdv-wizard-progress [data-pdv-progress]').forEach((el,i)=>{el.classList.toggle('active',i===etapaPDV);el.classList.toggle('done',i<etapaPDV);});const anterior=$('pdv-etapa-anterior'),proxima=$('pdv-etapa-proxima'),ajuda=$('pdv-etapa-ajuda');if(anterior)anterior.hidden=etapaPDV===0;if(proxima)proxima.hidden=etapaPDV===2;if(ajuda)ajuda.textContent=`Etapa ${etapaPDV+1} de 3`;}
 $('pdv-etapa-proxima')?.addEventListener('click',()=>{if(etapaPDV===0){const nome=$('pdv-cliente')?.value.trim(),ret=$('pdv-retirada')?.value,dev=$('pdv-devolucao')?.value;if(!nome){status('Informe o nome do cliente antes de avançar.',true);$('pdv-cliente')?.focus();return;}if(!ret||!dev||dev<ret){status('Informe um período válido de retirada e devolução.',true);return;}if(!carrinho.length){status('Adicione pelo menos um produto antes de avançar.',true);return;}}if(etapaPDV===1&&!carrinho.length){status('Adicione pelo menos um produto ao carrinho.',true);return;}mostrarEtapaPDV(etapaPDV+1);$('festas-pdv')?.scrollIntoView({behavior:'smooth',block:'start'});});
 $('pdv-etapa-anterior')?.addEventListener('click',()=>{mostrarEtapaPDV(etapaPDV-1);$('festas-pdv')?.scrollIntoView({behavior:'smooth',block:'start'});});
 mostrarEtapaPDV(0);
 window.neoFluxAbrirPDVFestas = abrirPDV;
 $('pdv-busca-produto')?.addEventListener('input',renderProdutos);['pdv-retirada','pdv-devolucao'].forEach(id=>$(id)?.addEventListener('change',()=>{renderProdutos();renderCarrinho();}));['pdv-logistica-responsavel','pdv-logistica-tipo','pdv-logistica-veiculo','pdv-logistica-km','pdv-logistica-combustivel'].forEach(id=>$(id)?.addEventListener('change',calcularFretePDV));['pdv-logistica-km','pdv-logistica-combustivel'].forEach(id=>$(id)?.addEventListener('input',calcularFretePDV));document.querySelectorAll('.pdv-custo').forEach(el=>el.addEventListener('input',totalizar));['pdv-pago-agora','pdv-parcelas'].forEach(id=>$(id)?.addEventListener('input',totalizar));$('pdv-forma-pagamento')?.addEventListener('change',()=>{const metodo=$('pdv-forma-pagamento').value;const show=metodo==='PIX';$('pdv-pix-config').style.display=show?'block':'none';const det=$('pdv-pagamento-detalhes');if(det){if(metodo==='Pagamento misto'){det.innerHTML='<div class="pdv-duo"><div><label class="pdv-label">1ª forma</label><select id="pdv-misto-forma1" class="pdv-input"><option>PIX</option><option>Dinheiro</option><option>Cartão de crédito</option><option>Cartão de débito</option><option>Transferência</option></select><label class="pdv-label">Valor 1 (R$)</label><input id="pdv-misto-valor1" class="pdv-input" type="number" min="0" step="0.01" value="0"></div><div><label class="pdv-label">2ª forma</label><select id="pdv-misto-forma2" class="pdv-input"><option>Dinheiro</option><option>PIX</option><option>Cartão de crédito</option><option>Cartão de débito</option><option>Transferência</option></select><label class="pdv-label">Valor 2 (R$)</label><input id="pdv-misto-valor2" class="pdv-input" type="number" min="0" step="0.01" value="0"></div></div><p class="pdv-muted">A soma dos valores mistos será registrada como pagamento recebido.</p>';['pdv-misto-valor1','pdv-misto-valor2'].forEach(id=>$(id)?.addEventListener('input',()=>{const a=num($('pdv-misto-valor1')?.value),b=num($('pdv-misto-valor2')?.value);$('pdv-pago-agora').value=(a+b).toFixed(2);totalizar();}));}else{det.innerHTML=metodo==='Link de pagamento'?'<p class="pdv-muted">Cole abaixo o link gerado pelo seu provedor de pagamento. O sistema não cobra automaticamente.</p>':metodo==='Transferência'?'<p class="pdv-muted">Informe os dados da transferência nas observações, se necessário.</p>':'';}}totalizar();});
 $('pdv-aplicar-cupom')?.addEventListener('click',async()=>{const codigo=String($('pdv-cupom')?.value||'').trim().toUpperCase();if(!codigo){cupomAplicado=false;cupomDetalhes=null;totalizar();status('Digite o código do cupom.',true);return;}try{if(!subsiteAtualId)throw new Error('Empresa não identificada.');const snap=await getDocs(query(collection(db,'cupons_festas'),where('idSubsite','==',subsiteAtualId)));const docCupom=snap.docs.find(d=>String(d.data().codigo||'').trim().toUpperCase()===codigo);if(!docCupom)throw new Error('Cupom não encontrado.');const c=docCupom.data();if(c.ativo===false)throw new Error('Este cupom está desativado.');if(c.validade&&c.validade<hojeISO())throw new Error('Este cupom está vencido.');if(Number(c.limiteUsos)>0&&Number(c.usos||0)>=Number(c.limiteUsos))throw new Error('Este cupom atingiu o limite de usos.');const valor=Number(c.valor)||0;if(valor<=0)throw new Error('O cupom está sem um desconto válido.');cupomDetalhes={id:docCupom.id,codigo,tipo:c.tipo==='fixo'?'fixo':'percentual',valor};cupomAplicado=true;totalizar();status(`Cupom ${codigo} aplicado: ${cupomDetalhes.tipo==='percentual'?`${valor}%` : money(valor)} de desconto.`);}catch(e){cupomAplicado=false;cupomDetalhes=null;totalizar();status(e.message||'Não foi possível validar o cupom.',true);}});
 $('pdv-toggle-pix-config')?.addEventListener('click',()=>{$('pdv-pix-config-conteudo').hidden=!$('pdv-pix-config-conteudo').hidden;});$('pdv-toggle-pix-pagamento')?.addEventListener('click',()=>{$('pdv-pix-pagamento-conteudo').hidden=!$('pdv-pix-pagamento-conteudo').hidden;atualizarPix();});$('pdv-salvar-pix')?.addEventListener('click',salvarPix);$('pdv-copiar-pix')?.addEventListener('click',async()=>{const campo=$('pdv-pix-copia-cola');if(!campo?.value)return status('Gere o código PIX antes de copiar.',true);try{await navigator.clipboard.writeText(campo.value);status('Código PIX copiado.');}catch(e){campo.focus();campo.select();campo.setSelectionRange(0,campo.value.length);const ok=document.execCommand('copy');status(ok?'Código PIX copiado.':'Não foi possível copiar automaticamente. Selecione e copie manualmente.',!ok);}});
 $('pdv-finalizar-locacao')?.addEventListener('click',finalizar);$('pdv-emitir-comprovante')?.addEventListener('click',()=>{if(ultimaLocacao)abrirDocumento(ultimaLocacao);else status('Finalize uma locação antes de emitir o comprovante.',true);});$('pdv-gerar-contrato')?.addEventListener('click',async()=>{if(!ultimaLocacao){status('Finalize uma locação antes de gerar o contrato.',true);return;}try{await neoFestasExigirLimite('contratos');await addDoc(collection(db,'contratos'),{idSubsite:subsiteAtualId,idFesta:ultimaLocacao.id,cliente:ultimaLocacao.nome,telefone:ultimaLocacao.telefone,cpf:ultimaLocacao.cpf,dataRetirada:ultimaLocacao.dataRetirada,dataDevolucao:ultimaLocacao.dataDevolucao,itens:ultimaLocacao.itens,valorTotal:ultimaLocacao.total,observacoes:ultimaLocacao.observacoes,criadoEm:new Date(),origem:'pdv'});abrirDocumento(ultimaLocacao);status('Contrato registrado e documento aberto para impressão. Revise os termos jurídicos antes de usar como contrato definitivo.');}catch(e){console.error(e);status('Não foi possível salvar o contrato no Firebase: '+e.message,true);}});
})();

/* ==========================================
   GESTÃO DE CUPONS DO PDV DE FESTAS
========================================== */
(function configurarCuponsFestas(){
 const $=id=>document.getElementById(id);let editando=null;
 const money=n=>(Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function mensagem(t,erro=false){const el=$('cupom-festa-status');if(el){el.textContent=t;el.style.color=erro?'#ff8b8b':'#a9f0c0';}}
 function resetForm(){editando=null;$('form-cupom-festa')?.reset();if($('cupom-festa-ativo'))$('cupom-festa-ativo').checked=true;if($('cupom-festa-salvar'))$('cupom-festa-salvar').textContent='Salvar cupom';if($('cupom-festa-cancelar-edicao'))$('cupom-festa-cancelar-edicao').hidden=true;}
 async function carregar(){const lista=$('lista-cupons-festa');if(!lista)return;lista.innerHTML='<p class="pdv-muted">Carregando cupons…</p>';try{if(!subsiteAtualId)throw new Error('Não foi possível identificar a empresa ativa.');const snap=await getDocs(query(collection(db,'cupons_festas'),where('idSubsite','==',subsiteAtualId)));if(snap.empty){lista.innerHTML='<p class="pdv-muted">Nenhum cupom cadastrado ainda.</p>';return;}lista.innerHTML=snap.docs.map(d=>{const c=d.data();return `<article style="padding:12px;margin-bottom:9px;background:#191d27;border:1px solid #30333b;border-radius:9px"><div style="display:flex;gap:8px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><div><strong style="color:#00d2ff">${escape(c.codigo||'SEM CÓDIGO')}</strong><div style="color:#aab2c0;font-size:.84rem">${escape(c.descricao||'Sem descrição')}</div><div style="margin-top:5px">${c.tipo==='fixo'?money(c.valor):`${Number(c.valor)||0}%`} · ${c.ativo===false?'Inativo':'Ativo'} · Usos: ${Number(c.usos)||0}${Number(c.limiteUsos)>0?`/${Number(c.limiteUsos)}`:''}</div><div style="color:#8992a2;font-size:.78rem">Validade: ${escape(c.validade||'Sem vencimento')}</div></div><div style="display:flex;gap:6px"><button type="button" class="botao-principal" data-cupom-editar="${d.id}" style="width:auto;padding:7px 10px">Editar</button><button type="button" class="botao-principal" data-cupom-apagar="${d.id}" style="width:auto;padding:7px 10px;background:#53252c">Excluir</button></div></div></article>`;}).join('');lista.querySelectorAll('[data-cupom-editar]').forEach(b=>b.addEventListener('click',()=>editar(snap.docs.find(d=>d.id===b.dataset.cupomEditar))));lista.querySelectorAll('[data-cupom-apagar]').forEach(b=>b.addEventListener('click',async()=>{if(!confirm('Excluir este cupom?'))return;try{await deleteDoc(doc(db,'cupons_festas',b.dataset.cupomApagar));await carregar();mensagem('Cupom excluído.');}catch(e){mensagem('Não foi possível excluir o cupom: '+e.message,true);}}));}catch(e){console.error('Falha ao carregar cupons:',e);lista.innerHTML=`<p style="color:#ff8b8b">Não foi possível carregar os cupons: ${escape(e.message)}</p>`;}}
 function editar(snap){if(!snap)return;const c=snap.data();editando=snap.id;$('cupom-festa-codigo').value=c.codigo||'';$('cupom-festa-descricao').value=c.descricao||'';$('cupom-festa-tipo').value=c.tipo==='fixo'?'fixo':'percentual';$('cupom-festa-valor').value=Number(c.valor)||'';$('cupom-festa-validade').value=c.validade||'';$('cupom-festa-limite').value=Number(c.limiteUsos)>0?c.limiteUsos:'';$('cupom-festa-ativo').checked=c.ativo!==false;$('cupom-festa-salvar').textContent='Atualizar cupom';$('cupom-festa-cancelar-edicao').hidden=false;mensagem('Editando cupom '+(c.codigo||''));$('form-cupom-festa')?.scrollIntoView({behavior:'smooth',block:'start'});}
 $('form-cupom-festa')?.addEventListener('submit',async e=>{e.preventDefault();try{if(!subsiteAtualId)throw new Error('Empresa não identificada.');const codigo=String($('cupom-festa-codigo').value||'').trim().toUpperCase().replace(/\s+/g,'');const tipo=$('cupom-festa-tipo').value;const valor=Number($('cupom-festa-valor').value);if(!/^[A-Z0-9_-]{3,32}$/.test(codigo))throw new Error('Use de 3 a 32 caracteres: letras, números, hífen ou sublinhado.');if(!Number.isFinite(valor)||valor<=0)throw new Error('Informe um desconto maior que zero.');if(tipo==='percentual'&&valor>100)throw new Error('O percentual não pode passar de 100%.');const existente=await getDocs(query(collection(db,'cupons_festas'),where('idSubsite','==',subsiteAtualId)));if(existente.docs.some(d=>d.id!==editando&&String(d.data().codigo||'').toUpperCase()===codigo))throw new Error('Já existe um cupom com esse código.');const dados={idSubsite:subsiteAtualId,codigo,descricao:$('cupom-festa-descricao').value.trim(),tipo,valor,validade:$('cupom-festa-validade').value||'',limiteUsos:Number($('cupom-festa-limite').value)||0,ativo:$('cupom-festa-ativo').checked,atualizadoEm:new Date()};if(editando){await updateDoc(doc(db,'cupons_festas',editando),dados);}else{dados.usos=0;dados.criadoEm=new Date();await addDoc(collection(db,'cupons_festas'),dados);}resetForm();mensagem('Cupom salvo com sucesso.');await carregar();}catch(e){console.error(e);mensagem(e.message||'Erro ao salvar cupom.',true);}});
 $('cupom-festa-cancelar-edicao')?.addEventListener('click',resetForm);
 // Navegação da categoria Cupons, sem alterar o painel de PDV existente.
 function abrirCupons(abrir){const painel=$('festas-cupons'),pdv=$('festas-pdv'),dash=$('festas-dashboard'),cards=$('subsite-cards-grid');const areaLista=$('titulo-lista-festas')?.parentElement;const els=[areaLista,$('lista-pastas-container'),$('lista-festas-criadas'),$('btn-abrir-modal-pasta')?.parentElement].filter(Boolean);if(painel)painel.hidden=!abrir;if(abrir){if(pdv)pdv.hidden=true;if(dash)dash.hidden=true;if(cards)cards.hidden=true;els.forEach(el=>el.hidden=true);carregar();painel?.scrollIntoView({behavior:'smooth',block:'start'});}else{if(cards)cards.hidden=false;els.forEach(el=>el.hidden=false);painel?.scrollIntoView({behavior:'smooth',block:'start'});}if(typeof lucide!=='undefined')lucide.createIcons();}
 $('btn-abrir-cupons-festas')?.addEventListener('click',()=>abrirCupons(true));$('festas-cupons-voltar')?.addEventListener('click',()=>abrirCupons(false));
})();

function renderizarCardFesta(festa, regras) {
    const total = parseFloat(festa.total) || 0; 
    const sinal = parseFloat(festa.sinal) || 0;
    const falta = total - sinal;
    const valorFaltaFormatado = falta > 0 ? `R$ ${falta.toFixed(2).replace('.', ',')}` : 'Pago';

    const hoje = new Date(); hoje.setHours(0,0,0,0);
    const dataFesta = new Date(festa.data + 'T00:00:00');
    const dataPassou = dataFesta < hoje;

    const blocoValores = regras.valores ? `
        <div style="display: flex; flex-direction: column; gap: 12px;">
            <div><p style="color: #888; font-size: 0.9rem; margin: 0 0 4px 0; display: flex; align-items: center; gap: 5px;"><i data-lucide="truck" style="width: 16px;"></i> Frete</p><p style="color: #00c853; font-weight: bold; margin: 0; font-size: 1.1rem;">R$ ${festa.frete || '0,00'}</p></div>
            <div><p style="color: #888; font-size: 0.9rem; margin: 0 0 4px 0; display: flex; align-items: center; gap: 5px;"><i data-lucide="dollar-sign" style="width: 16px;"></i> Total</p><p style="color: white; font-weight: bold; margin: 0; font-size: 1.1rem;">R$ ${festa.total || '0,00'}</p></div>
            <div><p style="color: #888; font-size: 0.9rem; margin: 0 0 4px 0; display: flex; align-items: center; gap: 5px;"><i data-lucide="wallet" style="width: 16px;"></i> Sinal</p><p style="color: white; font-weight: bold; margin: 0; font-size: 1.1rem;">R$ ${festa.sinal || '0,00'}</p></div>
        </div>` : `<div><p style="color: #888; font-size: 0.8rem;">Valores disponíveis no plano Pro ou superior.</p></div>`;

    const botaoContrato = regras.contratos ? `<button onclick="window.gerarContrato('${festa.id}')" style="flex: 1; min-width: 100px; padding: 10px; background: rgba(230, 126, 34, 0.1); color: #e67e22; border: 1px solid #e67e22; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 5px;"><i data-lucide="file-text" style="width: 16px;"></i> Contrato</button>` : '';

    const pecasStr = festa.pecas && festa.pecas.length > 0 ? festa.pecas.join(", ") : "Nenhuma";
    const blocoPecas = festa.pecas && festa.pecas.length > 0 ? `<div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed #333;"><p style="color: #888; font-size: 0.8rem; margin: 0 0 4px 0;"><i data-lucide="package" style="width: 14px; vertical-align: middle;"></i> Peças:</p><p style="color: #00d2ff; font-size: 0.85rem; margin: 0;">${pecasStr}</p></div>` : '';

    let areaDevolucao = "";
    if (festa.itensDevolvidos) {
        areaDevolucao = `<div style="width: 100%; padding: 12px; background: rgba(0,200,83,0.1); border: 1px solid #00c853; color: #00c853; border-radius: 6px; text-align: center; font-weight: bold; font-size: 14px; display: flex; align-items: center; justify-content: center; gap: 8px;"><i data-lucide="check-circle" style="width: 18px;"></i> Devolução Registrada</div>`;
    } else if (dataPassou && festa.pecas && festa.pecas.length > 0) {
        areaDevolucao = `<button onclick="window.registrarDevolucao('${festa.id}')" style="width: 100%; padding: 12px; background: linear-gradient(135deg, #8a2be2, #9b59b6); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; display: flex; align-items: center; justify-content: center; gap: 8px; transition: 0.3s; box-shadow: 0 4px 10px rgba(138,43,226,0.3);"><i data-lucide="package-check" style="width: 18px;"></i> Registrar Devolução</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card-festa';
    card.style.cssText = "background: #0a0a0a; border: 1px solid #333; border-radius: 12px; padding: 20px; text-align: left; position: relative; transition: 0.3s;";
    
    card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #333; padding-bottom: 15px; margin-bottom: 15px;">
            <div style="display: flex; align-items: center; gap: 10px;">
                <div style="background: rgba(0, 210, 255, 0.1); padding: 8px; border-radius: 8px;"><i data-lucide="party-popper" style="color: #00d2ff; width: 20px; height: 20px;"></i></div>
                <div><h4 style="color: white; margin: 0; font-size: 1.1rem;">${festa.nome}</h4><small style="color: #888;">Evento #${festa.id.substring(0, 4)}</small></div>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
                <span style="background: rgba(255, 152, 0, 0.2); color: #ff9800; padding: 5px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: bold; border: 1px solid #ff9800;">PENDENTE</span>
                <button onclick="this.closest('.card-festa').classList.toggle('minimizado'); this.querySelector('i').setAttribute('data-lucide', this.closest('.card-festa').classList.contains('minimizado') ? 'chevron-down' : 'chevron-up'); lucide.createIcons();" style="background: rgba(255,255,255,0.05); border: 1px solid #333; color: #ccc; cursor: pointer; padding: 6px 8px; border-radius: 6px;"><i data-lucide="chevron-up" style="width: 18px;"></i></button>
            </div>
        </div>
        <div class="card-conteudo" style="display: block;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <div><p style="color: #888; font-size: 0.9rem; margin: 0 0 4px 0; display: flex; align-items: center; gap: 5px;"><i data-lucide="calendar" style="width: 16px;"></i> Data</p><p style="color: white; font-weight: bold; margin: 0; font-size: 1.1rem;">${festa.data.split('-').reverse().join('/')}</p></div>
                    <div><p style="color: #888; font-size: 0.9rem; margin: 0 0 4px 0; display: flex; align-items: center; gap: 5px;"><i data-lucide="credit-card" style="width: 16px;"></i> CPF</p><p style="color: white; font-weight: bold; margin: 0; font-size: 1.1rem;">${festa.cpf || '—'}</p></div>
                    <div><p style="color: #888; font-size: 0.9rem; margin: 0 0 4px 0; display: flex; align-items: center; gap: 5px;"><i data-lucide="palette" style="width: 16px;"></i> Tema</p><p style="color: #00d2ff; font-weight: bold; margin: 0; font-size: 1.1rem;">${festa.tema}</p></div>
                </div>
                ${blocoValores}
            </div>
            ${blocoPecas}
            ${regras.valores ? `<div style="text-align: right; border-top: 1px dashed #333; padding-top: 10px; margin-top: 10px; margin-bottom: 15px;"><span style="color: #888; font-size: 0.8rem;">Falta Pagar: </span><span style="color: #e74c3c; font-weight: bold; font-size: 1rem;">${valorFaltaFormatado}</span></div>` : ''}
            ${areaDevolucao ? `<div style="margin-top: 10px; margin-bottom: 15px;">${areaDevolucao}</div>` : ''}
            <div style="display: flex; gap: 8px; border-top: 1px solid #222; padding-top: 15px; margin-top: 10px; flex-wrap: wrap;">
                ${botaoContrato}
                <button onclick="window.editarFesta('${festa.id}')" style="flex: 1; min-width: 100px; padding: 10px; background: rgba(52, 152, 219, 0.1); color: #3498db; border: 1px solid #3498db; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 5px;"><i data-lucide="edit" style="width: 16px;"></i> Editar</button>
                <button onclick="window.apagarFesta('${festa.id}')" style="flex: 1; min-width: 100px; padding: 10px; background: rgba(231, 76, 60, 0.1); color: #e74c3c; border: 1px solid #e74c3c; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 5px;"><i data-lucide="trash-2" style="width: 16px;"></i> Apagar</button>
            </div>
        </div>`;
    return card;
}

if (!document.getElementById('style-card-minimizado')) {
    const style = document.createElement('style');
    style.id = 'style-card-minimizado';
    style.innerHTML = `.card-festa.minimizado .card-conteudo { display: none !important; }`;
    document.head.appendChild(style);
}

window.registrarDevolucao = async function(idFesta) {
    if (!confirm("Tem certeza que deseja registrar a devolução? O estoque das peças será reposto automaticamente.")) return;
    try {
        const festa = festasGlobais.find(f => f.id === idFesta);
        if (!festa || !festa.pecas || festa.pecas.length === 0) return alert("Esta festa não tem peças para devolver.");
        carregar(true);

        await updateDoc(doc(db, "festas", idFesta), { itensDevolvidos: true, dataDevolucao: new Date() });

        for (const nomePeca of festa.pecas) {
            const q = query(collection(db, "catalogo"), where("idSubsite", "==", subsiteAtualId), where("nome", "==", nomePeca));
            const snapCat = await getDocs(q);
            if (!snapCat.empty) {
                const pecaDoc = snapCat.docs[0];
                const qtdAtual = parseInt(pecaDoc.data().quantidade) || 0;
                const qtdUsada = parseInt(festa.pecasQtd && festa.pecasQtd[nomePeca] ? festa.pecasQtd[nomePeca] : 1);
                await updateDoc(doc(db, "catalogo", pecaDoc.id), { quantidade: qtdAtual + qtdUsada });
            }
        }
        alert("✅ Devolução registrada e estoque atualizado!");
        carregarFestas(subsiteAtualId);
    } catch (e) {
        console.error(e);
        alert("Erro ao registrar devolução: " + e.message);
    } finally {
        carregar(false);
    }
};

document.getElementById('btn-abrir-modal-pasta')?.addEventListener('click', () => {
    const modal = document.getElementById('modal-criar-pasta');
    const containerCheck = document.getElementById('lista-checkboxes-festas');
    containerCheck.innerHTML = "";
    
    festasGlobais.forEach(f => {
        const label = document.createElement('label');
        label.style.cssText = "display: flex; align-items: center; gap: 10px; cursor: pointer; color: #ccc; padding: 5px 0; font-size: 0.9rem;";
        label.innerHTML = `<input type="checkbox" value="${f.id}" class="chk-festa-pasta" style="width: 18px; height: 18px; accent-color: #8a2be2;"> ${f.nome} - ${f.data.split('-').reverse().join('/')}`;
        containerCheck.appendChild(label);
    });
    modal.style.display = 'flex';
});

// 3. A MÁGICA DO BOTÃO SALVAR (Criar Pasta OU Adicionar na Pasta)
document.getElementById('btn-salvar-pasta')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-salvar-pasta');
    const idPastaEdicao = btn.getAttribute('data-pasta-id');
    
    const selecionadas = [];
    document.querySelectorAll('.chk-festa-pasta:checked').forEach(cb => selecionadas.push(cb.value));

    // 🔹 MODO EDIÇÃO: Se o botão tem um ID de pasta guardado, estamos adicionando festas
    if (idPastaEdicao) {
        carregar(true);
        try {
            await updateDoc(doc(db, "pastas", idPastaEdicao), { festas: selecionadas });
            alert("✅ Festas atualizadas na pasta!");
            
            // Reseta o botão para o modo de criação
            btn.textContent = "Criar Pasta";
            btn.removeAttribute('data-pasta-id');
            btn.removeAttribute('data-subsite-id');
            document.querySelector('#modal-criar-pasta h2').innerHTML = `<i data-lucide="folder" style="color: #8a2be2;"></i> Criar Nova Pasta`;
            document.getElementById('nome-nova-pasta').value = "";
            
            document.getElementById('modal-criar-pasta').style.display = 'none';
            carregarFestas(subsiteAtualId);
        } catch (e) {
            alert("Erro ao atualizar pasta: " + e.message);
        } finally {
            carregar(false);
        }
        return;
    }

    // 🔹 MODO CRIAÇÃO: Se não tem ID, é uma pasta nova
    const nome = document.getElementById('nome-nova-pasta').value.trim();
    if (!nome) return alert("Digite o nome da pasta.");
    if (selecionadas.length === 0) return alert("Selecione pelo menos uma festa.");

    carregar(true);
    try {
        await addDoc(collection(db, "pastas"), {
            idSubsite: subsiteAtualId,
            nome: nome,
            festas: selecionadas,
            criadoEm: new Date()
        });
        alert("✅ Pasta criada com sucesso!");
        document.getElementById('modal-criar-pasta').style.display = 'none';
        document.getElementById('nome-nova-pasta').value = "";
        carregarFestas(subsiteAtualId);
    } catch (e) {
        alert("Erro ao criar pasta: " + e.message);
    } finally {
        carregar(false);
    }
});

// 4. RESETAR O MODAL AO CLICAR EM CANCELAR
document.getElementById('btn-cancelar-pasta')?.addEventListener('click', () => {
    document.getElementById('modal-criar-pasta').style.display = 'none';
    
    // Reseta o botão de salvar caso tenha aberto pelo modo "Adicionar"
    const btn = document.getElementById('btn-salvar-pasta');
    btn.textContent = "Criar Pasta";
    btn.removeAttribute('data-pasta-id');
    btn.removeAttribute('data-subsite-id');
    document.querySelector('#modal-criar-pasta h2').innerHTML = `<i data-lucide="folder" style="color: #8a2be2;"></i> Criar Nova Pasta`;
    document.getElementById('nome-nova-pasta').value = "";
});

window.apagarPasta = async function(idPasta, idSubsite) {
    if (confirm("Apagar esta pasta? As festas voltarão para a lista normal.")) {
        try {
            await deleteDoc(doc(db, "pastas", idPasta));
            carregarFestas(idSubsite);
        } catch (e) {
            alert("Erro ao apagar pasta: " + e.message);
        }
    }
};

window.abrirModalAdicionarNaPasta = function(idPasta, nomePasta, idSubsite) {
    // Muda o título do modal
    document.querySelector('#modal-criar-pasta h2').innerHTML = `<i data-lucide="folder-plus" style="color: #00d2ff;"></i> Adicionar na pasta: ${nomePasta}`;
    
    // Muda o botão para salvar edição
    const btnSalvar = document.getElementById('btn-salvar-pasta');
    btnSalvar.textContent = "Adicionar à Pasta";
    btnSalvar.setAttribute('data-pasta-id', idPasta);
    btnSalvar.setAttribute('data-subsite-id', idSubsite);

    // Prepara os checkboxes
    const containerCheck = document.getElementById('lista-checkboxes-festas');
    containerCheck.innerHTML = "";
    
    // Busca as festas que JÁ estão nessa pasta para deixar marcado
    getDoc(doc(db, "pastas", idPasta)).then(snapPasta => {
        const festasNaPasta = snapPasta.data().festas || [];
        
        festasGlobais.forEach(f => {
            const label = document.createElement('label');
            label.style.cssText = "display: flex; align-items: center; gap: 10px; cursor: pointer; color: #ccc; padding: 5px 0; font-size: 0.9rem;";
            
            const checked = festasNaPasta.includes(f.id) ? 'checked' : '';
            
            label.innerHTML = `<input type="checkbox" value="${f.id}" class="chk-festa-pasta" ${checked} style="width: 18px; height: 18px; accent-color: #00d2ff;"> ${f.nome} - ${f.data.split('-').reverse().join('/')}`;
            containerCheck.appendChild(label);
        });
        
        document.getElementById('modal-criar-pasta').style.display = 'flex';
        lucide.createIcons();
    });
};
// ==========================================
// 8. RESTO DO ARQUIVO (ORÇAMENTOS, KITS, ETC)
// ==========================================

window.apagarFesta = async function(id) { if(confirm("Tem certeza que deseja apagar esta festa?")) { await deleteDoc(doc(db, "festas", id)); carregarFestas(subsiteAtualId); } };

window.editarFesta = function(id) {
    const festa = festasGlobais.find(f => f.id === id); if(!festa) return;
   document.getElementById('festa-id-edicao').value = id;
document.getElementById('titulo-modal-festa').textContent = "Editar Festa";

document.getElementById('festa-nome').value = festa.nome || "";
document.getElementById('festa-cpf').value = festa.cpf || "";
document.getElementById('festa-telefone').value = festa.telefone || "";

document.getElementById('festa-data').value = festa.data || "";
document.getElementById('festa-tema').value = festa.tema || "";
document.getElementById('festa-local').value = festa.local || "";

document.getElementById('festa-obs').value = festa.obs || "";
document.getElementById('festa-total').value = festa.total || "0.00";
document.getElementById('festa-sinal').value = festa.sinal || "0.00";
document.getElementById('festa-custo').value = festa.custo || "0.00";
    const selectPecas = document.getElementById('festa-pecas');
    if (selectPecas && festa.pecas) { for (let i = 0; i < selectPecas.options.length; i++) { selectPecas.options[i].selected = festa.pecas.includes(selectPecas.options[i].value); } }
    document.getElementById('modal-agendar-festa').style.display = 'flex';
};

function calcularFrete() {
    const km = parseFloat(document.getElementById('frete-km').value) || 0; const preco = parseFloat(document.getElementById('frete-preco').value) || 0;
    const consumo = parseFloat(document.getElementById('frete-consumo').value) || 1; const multiplicador = parseFloat(document.getElementById('frete-ida-volta').value) || 2; 
    const total = (km * multiplicador / consumo) * preco;
    document.getElementById('total-frete').textContent = `R$ ${total.toFixed(2).replace('.', ',')}`;
}
['frete-km', 'frete-preco', 'frete-consumo', 'frete-ida-volta'].forEach(id => { document.getElementById(id)?.addEventListener('input', calcularFrete); });
document.getElementById('frete-ida-volta')?.addEventListener('change', calcularFrete);

// Wizard do formulário Agendar Festa: cada etapa valida apenas seus próprios campos.
(function inicializarWizardFesta(){
  const form = document.getElementById('form-agendar-festa');
  if (!form || form.dataset.wizardReady === '1') return;
  form.dataset.wizardReady = '1';
  const steps = Array.from(form.querySelectorAll('.festa-step'));
  const dots = Array.from(form.querySelectorAll('.festa-wizard-dot'));
  const prev = document.getElementById('festa-etapa-anterior');
  const next = document.getElementById('festa-etapa-proxima');
  const finish = document.getElementById('btn-salvar-festa');
  let current = 0;
  function showStep(index){
    current = Math.max(0, Math.min(index, steps.length - 1));
    steps.forEach((step,i)=>{step.hidden = i !== current;});
    dots.forEach((dot,i)=>{dot.classList.toggle('active',i===current);dot.classList.toggle('done',i<current);dot.setAttribute('aria-current',i===current?'step':'false');});
    if(prev) prev.hidden = current === 0;
    if(next) next.hidden = current === steps.length - 1;
    if(finish) finish.hidden = current !== steps.length - 1;
    const box = document.querySelector('#modal-agendar-festa > div');
    if(box) box.scrollTop = 0;
  }
  function validateCurrent(){
    const fields = Array.from(steps[current].querySelectorAll('input,select,textarea')).filter(el=>el.required && !el.disabled);
    for(const field of fields){
      if(!field.checkValidity()) { field.reportValidity(); field.focus(); return false; }
    }
    if(current===0){
      const date=document.getElementById('festa-data');
      if(date && !date.value){date.reportValidity();return false;}
    }
    return true;
  }
  next?.addEventListener('click',()=>{if(validateCurrent()) showStep(current+1);});
  prev?.addEventListener('click',()=>showStep(current-1));
  form.addEventListener('reset',()=>setTimeout(()=>showStep(0),0));
  document.getElementById('btn-agendar-festa')?.addEventListener('click',()=>showStep(0));
  document.getElementById('btn-fechar-modal-festa')?.addEventListener('click',()=>{showStep(0); const modal=document.getElementById('modal-agendar-festa'); if(modal) modal.style.display='none';});
  // Ao editar uma festa, sempre começar pela etapa de cliente/período.
  const modal=document.getElementById('modal-agendar-festa');
  if(modal && typeof MutationObserver!=='undefined') new MutationObserver(()=>{if(modal.style.display==='flex') showStep(0);}).observe(modal,{attributes:true,attributeFilter:['style']});
  showStep(0);
})();

document.getElementById('form-agendar-festa')?.addEventListener('submit', async (e) => {
    e.preventDefault(); 
    carregar(true);
    
    const idEdicao = document.getElementById('festa-id-edicao').value;
    const dataFesta = document.getElementById('festa-data').value;
    const nomeCliente = document.getElementById('festa-nome').value;

    if (!idEdicao) {
        const festasNoMesmoDia = festasGlobais.filter(f => f.data === dataFesta);
        if (festasNoMesmoDia.length > 0) {
            let nomes = festasNoMesmoDia.map(f => f.nome).join(", ");
            const continuar = confirm(`⚠️ ATENÇÃO: Já existe(m) festa(s) agendada(s) para o dia ${dataFesta.split('-').reverse().join('/')}.\n\nCliente(s): ${nomes}\n\nDeseja continuar agendando mesmo assim?`);
            if (!continuar) { carregar(false); return; }
        }
    }

    const selectPecas = document.getElementById('festa-pecas'); 
    const pecasSelecionadas = [];
    if (selectPecas) { for (let i = 0; i < selectPecas.options.length; i++) { if (selectPecas.options[i].selected) pecasSelecionadas.push(selectPecas.options[i].value); } }

    const dadosFesta = {
        idSubsite: subsiteAtualId, 
        nome: nomeCliente, 
        cpf: document.getElementById('festa-cpf').value,
        telefone: document.getElementById('festa-telefone').value, 
        data: dataFesta, 
        tema: document.getElementById('festa-tema').value,
        local: document.getElementById('festa-local').value, 
        obs: document.getElementById('festa-obs').value, 
        frete: document.getElementById('total-frete').textContent.replace('R$ ', ''),
        total: document.getElementById('festa-total').value, 
        sinal: document.getElementById('festa-sinal').value, 
        pecas: pecasSelecionadas
    };

    try {
        let acessoGerado = null;
        if (idEdicao) {
            await updateDoc(doc(db, "festas", idEdicao), dadosFesta);
        } else {
            if (typeof window.neoFluxCriarAcessoClientePortal !== 'function') throw new Error('O módulo de acesso do cliente ainda não foi carregado. Atualize a página.');
            acessoGerado = await window.neoFluxCriarAcessoClientePortal(dadosFesta);
            dadosFesta.clienteUid = acessoGerado.uid;
            await neoFestasExigirLimite('locacoes');
            await addDoc(collection(db, "festas"), dadosFesta);
        }
        try { await ccCadastrarDaFesta(dadosFesta); }
        catch (erroCliente) { console.error("Cadastro automático do cliente falhou:", erroCliente); }
        if (acessoGerado && !acessoGerado.existente) {
            alert(`Festa agendada!\n\nACESSO DO CLIENTE\nUsuário: ${acessoGerado.username}\nSenha inicial: ${acessoGerado.senha}\nPágina: ${window.location.origin}${window.location.pathname.replace(/[^/]*$/, 'cliente.html')}`);
        } else if (acessoGerado?.existente) {
            alert(`Festa agendada!\n\nEste cliente já possui acesso.\nUsuário: ${acessoGerado.username || 'já cadastrado'}\nA senha existente não pode ser recuperada aqui.`);
        } else {
            alert(idEdicao ? "Festa atualizada!" : "Festa agendada!");
        }
        document.getElementById('form-agendar-festa').reset(); 
        document.getElementById('festa-id-edicao').value = "";
        document.getElementById('titulo-modal-festa').textContent = "Agendar Nova Festa"; 
        document.getElementById('modal-agendar-festa').style.display = 'none';
        carregarFestas(subsiteAtualId);
    } catch (error) { alert("Erro ao salvar: " + error.message); } finally { carregar(false); }
});

document.getElementById('btn-abrir-catalogo')?.addEventListener('click', () => { document.getElementById('modal-catalogo').style.display = 'flex'; carregarCatalogo(); configurarAcessoQR(); });

document.getElementById('btn-abrir-kits')?.addEventListener('click', async () => {
    const regras = getRecursos(planoAtual);
    if (regras.kits && regras.maxKits < 999) {
        const snap = await getDocs(query(collection(db, "kits"), where("idSubsite", "==", subsiteAtualId)));
        if (snap.size >= regras.maxKits) {
            return alert(`Seu plano (${nomesPlanos[planoAtual]}) permite apenas ${regras.maxKits} kits. Faça upgrade para liberar mais!`);
        }
    }
    document.getElementById('modal-kits').style.display = 'flex';
});

document.getElementById('btn-agendar-festa')?.addEventListener('click', () => {
    const regras = getRecursos(planoAtual);
    document.getElementById('area-financeira-festa').style.display = regras.valores ? 'block' : 'none';
    document.getElementById('modal-agendar-festa').style.display = 'flex';
});

document.getElementById('btn-relatorios')?.addEventListener('click', () => {
    document.getElementById('modal-relatorios').style.display = 'flex';
    const tbody = document.getElementById('tabela-relatorio'); tbody.innerHTML = "";
    const hoje = new Date(); const mesAtual = hoje.getMonth(); const anoAtual = hoje.getFullYear(); let totalMes = 0;
    festasGlobais.forEach(f => {
        const dataFesta = new Date(f.data + 'T00:00:00');
        if (dataFesta.getMonth() === mesAtual && dataFesta.getFullYear() === anoAtual) {
            tbody.innerHTML += `<tr style="border-bottom: 1px solid #333;"><td style="padding: 10px;">${f.nome}</td><td style="padding: 10px;">${f.tema}</td><td style="padding: 10px;">${f.data.split('-').reverse().join('/')}</td></tr>`;
            totalMes += parseFloat(f.total) || 0;
        }
    });
    if (tbody.innerHTML === "") tbody.innerHTML = "<tr><td colspan='3' style='padding: 10px; text-align: center; color: #888;'>Nenhuma festa agendada para este mês.</td></tr>";
    document.getElementById('total-mes').textContent = `R$ ${totalMes.toFixed(2).replace('.', ',')}`;
});

document.getElementById('form-kit')?.addEventListener('submit', async (e) => {
    e.preventDefault(); carregar(true);
    const nome = document.getElementById('kit-nome').value; const modelo = document.getElementById('kit-modelo').value;
    const preco = parseFloat(document.getElementById('kit-preco').value) || 0; const fileInput = document.getElementById('kit-imagem');
    let base64Imagem = "";
    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        base64Imagem = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => { const img = new Image(); img.onload = () => { const canvas = document.createElement('canvas'); const MAX_WIDTH = 500; canvas.width = MAX_WIDTH; canvas.height = img.height * (MAX_WIDTH / img.width); canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.7)); }; img.src = ev.target.result; };
            reader.readAsDataURL(file);
        });
    }
    try {
        await neoFestasExigirLimite('kits');
        await addDoc(collection(db, "kits"), { idSubsite: subsiteAtualId, nome: nome, modelo: modelo, preco: preco, imagem: base64Imagem });
        alert("Kit salvo!"); document.getElementById('form-kit').reset(); document.getElementById('modal-kits').style.display = 'none'; abrirSubsite(subsiteAtualId); 
    } catch (error) { alert("Erro ao salvar kit: " + error.message); } finally { carregar(false); }
});
// ==========================================
// 🔹 CONTRATOS COM VARIÁVEIS E PRÉVIA EM TEMPO REAL
// ==========================================

// Importação de PDF com texto selecionável. O PDF original não é enviado ao Firestore;
// apenas o texto extraído é colocado no editor para conferência e edição.
document.getElementById('contrato-arquivo')?.addEventListener('change', async (evento) => {
    const arquivo = evento.target.files?.[0];
    const status = document.getElementById('contrato-arquivo-status');
    const campoTexto = document.getElementById('contrato-texto');
    if (!arquivo || !campoTexto) return;
    if (arquivo.type !== 'application/pdf' && !arquivo.name.toLowerCase().endsWith('.pdf')) {
        if (status) status.textContent = 'Escolha um arquivo PDF.';
        evento.target.value = '';
        return;
    }
    if (arquivo.size > 10 * 1024 * 1024) {
        if (status) status.textContent = 'PDF muito grande. Limite: 10 MB.';
        evento.target.value = '';
        return;
    }
    if (status) status.textContent = 'Lendo PDF...';
    try {
        const pdfjsLib = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
        const bytes = new Uint8Array(await arquivo.arrayBuffer());
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
        if (pdf.numPages > 30) throw new Error('Limite de 30 páginas por modelo.');
        const paginas = [];
        for (let i = 1; i <= pdf.numPages; i++) {
            const pagina = await pdf.getPage(i);
            const conteudo = await pagina.getTextContent();
            let linhas = [];
            let linha = '';
            let ultimoY = null;
            for (const item of conteudo.items) {
                if (typeof item.str !== 'string') continue;
                const y = item.transform?.[5];
                if (ultimoY !== null && y !== undefined && Math.abs(y - ultimoY) > 3) {
                    linhas.push(linha.trim()); linha = '';
                }
                linha += (linha && !linha.endsWith(' ') ? ' ' : '') + item.str;
                if (y !== undefined) ultimoY = y;
                if (item.hasEOL) { linhas.push(linha.trim()); linha = ''; ultimoY = null; }
            }
            if (linha.trim()) linhas.push(linha.trim());
            paginas.push(linhas.filter(Boolean).join('\n'));
        }
        const texto = paginas.join('\n\n').trim();
        if (!texto) throw new Error('Este PDF não contém texto selecionável. PDFs escaneados precisam de OCR.');
        campoTexto.value = texto;
        campoTexto.dispatchEvent(new Event('input', { bubbles: true }));
        if (status) status.textContent = `PDF importado (${pdf.numPages} página(s)). Revise o texto e marque os campos variáveis antes de salvar.`;
    } catch (erro) {
        console.error('Erro ao importar modelo PDF:', erro);
        if (status) status.textContent = `Não foi possível ler o PDF: ${erro.message}`;
    }
});

// Função que insere a variável no texto ao clicar no botão
document.querySelectorAll('.btn-variavel').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const variavel = e.target.getAttribute('data-variavel');
        const textarea = document.getElementById('contrato-texto');
        if (!textarea) return;
        
        const startPos = textarea.selectionStart;
        const endPos = textarea.selectionEnd;
        
        textarea.value = textarea.value.substring(0, startPos) + variavel + textarea.value.substring(endPos, textarea.value.length);
        textarea.selectionStart = textarea.selectionEnd = startPos + variavel.length;
        textarea.focus();
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
});
        
      // Atualiza a prévia em tempo real
['teste-nome', 'teste-cpf', 'teste-data', 'teste-tema', 'teste-local', 'teste-pecas', 'teste-valor', 'teste-sinal'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', atualizarPreviaContrato);
});
document.getElementById('contrato-modelo-select')?.addEventListener('change', atualizarPreviaContrato);

function atualizarPreviaContrato() {
    const selectModelo = document.getElementById('contrato-modelo-select');
    const idModelo = selectModelo?.value;
    const previaDiv = document.getElementById('previa-contrato');
    
    if (!idModelo) {
        if (previaDiv) previaDiv.textContent = "Selecione um modelo de contrato acima para ver a prévia...";
        return;
    }

    // Busca o modelo escolhido na lista de modelos salvos
    const modelo = contratosSalvos.find(c => c.id === idModelo);
    if (!modelo) return;

    // Pega os valores digitados nos campos da direita
    const nome = document.getElementById('teste-nome')?.value || '[NOME_CLIENTE]';
    const cpf = document.getElementById('teste-cpf')?.value || '[CPF]';
    const data = document.getElementById('teste-data')?.value || '[DATA]';
    const tema = document.getElementById('teste-tema')?.value || '[TEMA]';
    const local = document.getElementById('teste-local')?.value || '[LOCAL]';
    const pecas = document.getElementById('teste-pecas')?.value || '[PECAS]';
    const valor = document.getElementById('teste-valor')?.value || '[VALOR_TOTAL]';
    const sinal = document.getElementById('teste-sinal')?.value || '[SINAL]';

    // Substitui as tags no texto do modelo
    let textoFinal = (modelo.textoBase || '')
        .replace(/\[NOME_CLIENTE\]/g, nome)
        .replace(/\[CPF\]/g, cpf)
        .replace(/\[DATA\]/g, data)
        .replace(/\[TEMA\]/g, tema)
        .replace(/\[LOCAL\]/g, local)
        .replace(/\[PECAS\]/g, pecas)
        .replace(/\[VALOR_TOTAL\]/g, valor)
        .replace(/\[SINAL\]/g, sinal);

    // Mostra na prévia
    if (previaDiv) previaDiv.textContent = textoFinal;
}

// Abrir o modal
document.getElementById('btn-abrir-contratos')?.addEventListener('click', () => { 
    document.getElementById('modal-contratos').style.display = 'flex'; 
    carregarContratos(); 
});
// Salvar o modelo no banco
document.getElementById('form-contrato')?.addEventListener('submit', async (e) => {
    e.preventDefault(); 
    carregar(true);
    
    const nome = document.getElementById('contrato-nome').value; 
    const textoBase = document.getElementById('contrato-texto').value;
    const fileInputLogo = document.getElementById('contrato-logo');
    
    let base64Logo = "";

    if (fileInputLogo.files.length > 0) {
        const fileLogo = fileInputLogo.files[0];
        base64Logo = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => { const img = new Image(); img.onload = () => { const canvas = document.createElement('canvas'); const MAX_WIDTH = 400; canvas.width = MAX_WIDTH; canvas.height = img.height * (MAX_WIDTH / img.width); canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/png')); }; img.src = ev.target.result; };
            reader.readAsDataURL(fileLogo);
        });
    }
    
    try { 
        await addDoc(collection(db, "contratos"), { 
            idSubsite: subsiteAtualId, 
            nome: nome, 
            textoBase: textoBase, 
            logo: base64Logo 
        }); 
        alert("Informações salvas com sucesso!"); 
        document.getElementById('form-contrato').reset(); 
        carregarContratos(); 
    } 
    catch (error) { alert("Erro ao salvar: " + error.message); } 
    finally { carregar(false); }
});

// Carregar a lista de contratos salvos
async function carregarContratos() {
    const lista = document.getElementById('lista-contratos'); if(!lista) return;
    lista.innerHTML = "<li>Carregando...</li>";
    const snap = await getDocs(query(collection(db, "contratos"), where("idSubsite", "==", subsiteAtualId)));
    lista.innerHTML = ""; 

if (snap.empty) {
    contratosSalvos = [];

    lista.innerHTML = "<li style='color:#888;'>Nenhum modelo cadastrado.</li>";

    const selectModelo = document.getElementById('contrato-modelo-select');

    if (selectModelo) {
        selectModelo.innerHTML = '<option value="">Nenhum modelo cadastrado</option>';
    }

    return;
}

    
    contratosSalvos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  
const selectModelo = document.getElementById('contrato-modelo-select');

if (selectModelo) {
    selectModelo.innerHTML = '<option value="">Selecione um modelo...</option>';

    contratosSalvos.forEach(modelo => {
        const option = document.createElement('option');
        option.value = modelo.id;
        option.textContent = modelo.nome;
        selectModelo.appendChild(option);
    });
}

    snap.forEach(doc => { 
        const item = doc.data(); 
        const li = document.createElement('li'); 
        li.style.cssText = "background: #0a0a0a; padding: 10px; margin-bottom: 5px; border-radius: 6px; border: 1px solid #333; display: flex; justify-content: space-between; align-items: center;"; 
        
        li.innerHTML = `
            <span style="color: white; display: flex; align-items: center; gap: 5px;">
                <i data-lucide="file-text" style="width: 16px; color: #e67e22;"></i> ${item.nome}
            </span>
            <div style="display: flex; gap: 10px;">
                <button onclick="window.apagarContrato('${doc.id}')" style="background: rgba(231, 76, 60, 0.2); color: #e74c3c; border: 1px solid #e74c3c; padding: 5px 10px; border-radius: 4px; cursor: pointer;"><i data-lucide="trash-2" style="width: 14px;"></i></button>
            </div>
        `; 
        lista.appendChild(li); 
    });
    
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// Apagar modelo
window.apagarContrato = async function(id) { 
    if(confirm("Tem certeza que deseja apagar este modelo de contrato?")) { 
        await deleteDoc(doc(db, "contratos", id)); 
        carregarContratos(); 
    } 
};

// ==========================================
// 🔹 GERADOR DE CONTRATO AUTOMÁTICO (HTML2PDF)
// ==========================================
window.abrirGeradorContratoPDF = async function(idFesta) {
    carregar(true);
    try {
        // 1. Busca os dados da festa
        const docFesta = await getDoc(doc(db, "festas", idFesta));
        if (!docFesta.exists()) return alert("Festa não encontrada.");
        const festa = docFesta.data();

        // 2. Busca os modelos de contrato salvos
        const snapContratos = await getDocs(query(collection(db, "contratos"), where("idSubsite", "==", subsiteAtualId)));
        if (snapContratos.empty) return alert("Nenhum modelo cadastrado. Vá em 'Contratos' e cadastre um modelo primeiro.");

        const modelo = snapContratos.docs[0].data();
        let texto = modelo.textoBase;

        // 3. Substitui as variáveis com os dados reais da festa
        const dataFormatada = festa.data.split('-').reverse().join('/');
        const pecasStr = festa.pecas && festa.pecas.length > 0 ? festa.pecas.join(", ") : "Nenhuma";
        const total = parseFloat(festa.total) || 0;
        const sinal = parseFloat(festa.sinal) || 0;

        texto = texto
            .replace(/\[NOME_CLIENTE\]/g, festa.nome || '—')
            .replace(/\[CPF\]/g, festa.cpf || '—')
            .replace(/\[DATA\]/g, dataFormatada || '—')
            .replace(/\[TEMA\]/g, festa.tema || '—')
            .replace(/\[LOCAL\]/g, festa.local || '—')
            .replace(/\[PECAS\]/g, pecasStr)
            .replace(/\[VALOR_TOTAL\]/g, `R$ ${total.toFixed(2).replace('.', ',')}`)
            .replace(/\[SINAL\]/g, `R$ ${sinal.toFixed(2).replace('.', ',')}`);

        // 4. Monta o HTML do PDF
        const logoHtml = modelo.logo ? `<img src="${modelo.logo}" style="max-width: 150px; max-height: 100px; margin-bottom: 20px; object-fit: contain;">` : '';
        const textoFormatado = texto.replace(/\n/g, '<br>');

        const htmlContrato = `
            <div id="contrato-para-pdf" style="font-family: Arial, sans-serif; padding: 40px; color: #333; line-height: 1.6; max-width: 800px; margin: 0 auto; background: #fff;">
                <div style="text-align: center; border-bottom: 2px solid #ccc; padding-bottom: 20px; margin-bottom: 30px;">
                    ${logoHtml}
                    <h2 style="margin: 0; font-size: 22px;">CONTRATO</h2>
                </div>
                <div style="font-size: 14px; text-align: justify;">
                    ${textoFormatado}
                </div>
                <div style="margin-top: 60px; text-align: center;">
                    <div style="border-top: 1px solid #333; width: 60%; margin: 0 auto; padding-top: 5px; font-size: 12px;">Assinatura do Contratante</div>
                    <div style="border-top: 1px solid #333; width: 60%; margin: 40px auto 0 auto; padding-top: 5px; font-size: 12px;">Assinatura da Empresa</div>
                </div>
                <div style="margin-top: 30px; text-align: center; font-size: 10px; color: #888;">Gerado automaticamente pelo sistema Neo Flux.</div>
            </div>
        `;

        // 5. Cria o elemento invisível e gera o PDF
        const containerTemp = document.createElement('div');
        containerTemp.innerHTML = htmlContrato;
        document.body.appendChild(containerTemp);
        const elemento = document.getElementById('contrato-para-pdf');
        
        const opt = {
            margin:       0,
            filename:     `Contrato_${festa.nome.replace(/\s+/g, '_')}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2 },
            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        // Carrega o html2pdf dinamicamente
        if (typeof html2pdf === 'undefined') {
            const script = document.createElement('script');
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
            script.onload = () => { html2pdf().set(opt).from(elemento).save().then(() => containerTemp.remove()); };
            document.head.appendChild(script);
        } else {
            await html2pdf().set(opt).from(elemento).save();
            containerTemp.remove();
        }

    } catch (e) {
        console.error(e);
        alert("Erro ao gerar contrato: " + e.message);
    } finally {
        carregar(false);
    }
};

window.gerarContrato = window.abrirGeradorContratoPDF;

window.gerarPDFDoModal = async function() {
    const select = document.getElementById('contrato-modelo-select');
    if (!select?.value) return alert('Selecione um modelo de contrato primeiro.');

    atualizarPreviaContrato();
    const texto = document.getElementById('previa-contrato')?.textContent?.trim();
    if (!texto) return alert('O contrato está vazio.');

    const modelo = contratosSalvos.find(c => c.id === select.value);
    let pdf;
    try {
        if (!window.jspdf?.jsPDF) {
            await new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                script.onload = resolve;
                script.onerror = () => reject(new Error('Não foi possível carregar a biblioteca jsPDF.'));
                document.head.appendChild(script);
            });
        }
        pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
        const largura = 210;
        const altura = 297;
        const margem = 20;
        const larguraTexto = largura - 2 * margem;
        let y = margem;

        if (modelo?.logo) {
            try {
                const imagem = await new Promise((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = reject;
                    img.src = modelo.logo;
                });
                const proporcao = Math.min(50 / imagem.width, 25 / imagem.height);
                const w = imagem.width * proporcao;
                const h = imagem.height * proporcao;
                const formato = modelo.logo.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
                pdf.addImage(modelo.logo, formato, (largura - w) / 2, y, w, h);
                y += h + 10;
            } catch (erroLogo) {
                console.warn('Logo não pôde ser inserida:', erroLogo);
            }
        }

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(15);
        pdf.text('CONTRATO', largura / 2, y, { align: 'center' });
        y += 13;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10.5);
        const linhasOriginais = texto.replace(/\r\n?/g, '\n').split('\n');
        const passo = 5.5;
        for (const paragrafo of linhasOriginais) {
            const linhas = paragrafo.trim() ? pdf.splitTextToSize(paragrafo, larguraTexto) : [''];
            for (const linha of linhas) {
                if (y > altura - margem) {
                    pdf.addPage();
                    y = margem;
                }
                if (linha) pdf.text(linha, margem, y);
                y += passo;
            }
        }
        const nomeArquivo = (modelo?.nome || 'contrato').replace(/[^a-zA-Z0-9_-]/g, '_');
        pdf.save(nomeArquivo + '.pdf');
    } catch (erro) {
        console.error('Erro ao gerar PDF:', erro);
        alert('Não foi possível gerar o PDF: ' + erro.message);
    }
};

// (Mantém o fechamento dos modais que já existia)
document.querySelectorAll('[id^="btn-fechar-modal"]').forEach(btn => { btn.addEventListener('click', (e) => { e.target.closest('[id^="modal-"]').style.display = 'none'; }); });
document.getElementById('btn-fechar-relatorios')?.addEventListener('click', () => document.getElementById('modal-relatorios').style.display = 'none');
// ==========================================
// 🔹 MÓDULO DE REUNIÕES
// ==========================================

/* ==========================================
   CLIENTES E CAMPANHAS - NEO FLUX
========================================== */
const ccEl = id => document.getElementById(id);
let ccClientes = [];
let ccHistorico = [];
let ccFestas = [];
let ccDestinatarios = [];
let ccCampanhaAtual = "";
const ccNumeros = s => String(s || "").replace(/\D/g, "");
const ccStatus = s => { if (ccEl("cc-status")) ccEl("cc-status").textContent = s; };
const ccConsulta = nome => query(collection(db, nome), where("idSubsite", "==", subsiteAtualId));
const ccData = d => d?.toDate?.() || (d instanceof Date ? d : null);
const ccDataCurta = d => { const v=ccData(d); return v ? v.toLocaleDateString("pt-BR") : "—"; };
const ccTelefone = s => { let n=ccNumeros(s); if(n.length===11 || n.length===10) n="55"+n; return n.length>=12 && n.length<=13 ? n : ""; };
const ccTexto = (tag, value) => {const el=document.createElement(tag);el.textContent=String(value??"");return el;};
const ccBotao = (rotulo, fn) => {const b=document.createElement("button");b.type="button";b.textContent=rotulo;b.addEventListener("click",fn);return b;};
const ccAviso = (container, mensagem) => container.appendChild(ccTexto("p",mensagem));
function ccMudarAba(aba) {
  for(const nome of ["clientes","aniversarios","campanhas","historico"]) {
    ccEl("cc-aba-"+nome).hidden = nome !== aba;
  }
  document.querySelectorAll(".cc-aba").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.aba===aba)));
  ccRenderizar();
}
async function ccCarregar() {
  if (!subsiteAtualId) return;
  const id = subsiteAtualId;
  ccStatus("Carregando dados...");
  try {
    const [clientes, historico, festas] = await Promise.all([
      getDocs(ccConsulta("clientes_campanhas")),
      getDocs(ccConsulta("campanhas_historico")),
      getDocs(ccConsulta("festas"))
    ]);
    if(id!==subsiteAtualId) return;
    ccClientes=clientes.docs.map(d=>({id:d.id,...d.data()}));
    ccHistorico=historico.docs.map(d=>({id:d.id,...d.data()}));
    ccFestas=festas.docs.map(d=>({id:d.id,...d.data()}));
    ccStatus(`${ccClientes.length} cliente(s) cadastrado(s).`);
    ccRenderizar();
  } catch(e) { console.error(e);ccStatus("Não foi possível carregar: "+e.message); }
}
function ccLinha(container, titulo, detalhe, botoes=[]) {
  const linha=document.createElement("div");linha.className="cc-item";
  const info=document.createElement("div");info.append(ccTexto("strong",titulo),ccTexto("div",detalhe));
  const acoes=document.createElement("div");acoes.className="cc-acoes";botoes.forEach(b=>acoes.append(b));
  linha.append(info,acoes);container.append(linha);
}
function ccEditar(c) {
  ccEl("cc-id").value=c.id;
  ccEl("cc-nome").value=c.nome||"";
  ccEl("cc-telefone").value=c.telefone||"";
  ccEl("cc-cpf").value=c.cpf||"";
  ccEl("cc-aniversario").value=c.aniversario||"";
  ccEl("cc-consentimento").checked=c.aceitaCampanhas===true;
  ccMudarAba("clientes");ccEl("cc-nome").focus();
}
function ccLimpar() {ccEl("cc-form").reset();ccEl("cc-id").value="";}
function ccRenderizar() {
  const lista=ccEl("cc-lista");lista.replaceChildren();
  const busca=(ccEl("cc-busca").value||"").toLowerCase();
  const filtrados=ccClientes.filter(c=>`${c.nome||""} ${c.telefone||""}`.toLowerCase().includes(busca)).sort((a,b)=>(a.nome||"").localeCompare(b.nome||""));
  if(!filtrados.length) ccAviso(lista,"Nenhum cliente encontrado.");
  filtrados.forEach(c=>ccLinha(lista,c.nome,`${c.telefone} • Aniversário: ${c.aniversario ? c.aniversario.split("-").reverse().join("/") : "não informado"} • Marketing: ${c.aceitaCampanhas ? "autorizado" : "não autorizado"}`,[
    ccBotao("Editar",()=>ccEditar(c)),
    ccBotao("Excluir",async()=>{if(!confirm(`Excluir ${c.nome}?`))return;try{await deleteDoc(doc(db,"clientes_campanhas",c.id));await ccCarregar();}catch(e){alert(e.message);}})
  ]));
  const aniversarios=ccEl("cc-aniversariantes");aniversarios.replaceChildren();
  const mes=String(new Date().getMonth()+1).padStart(2,"0");
  const aniversariantes=ccClientes.filter(c=>/^\d{4}-\d{2}-\d{2}$/.test(c.aniversario||"") && c.aniversario.slice(5,7)===mes).sort((a,b)=>a.aniversario.slice(8).localeCompare(b.aniversario.slice(8)));
  if(!aniversariantes.length) ccAviso(aniversarios,"Nenhum aniversário cadastrado neste mês.");
  aniversariantes.forEach(c=>ccLinha(aniversarios,c.nome,`${c.aniversario.slice(8,10)}/${mes} • ${c.telefone}`,c.aceitaCampanhas?[ccBotao("Preparar WhatsApp",()=>ccAbrirWhatsapp(c,"Oi, {nome}! 🎉 Feliz aniversário! Que seu dia seja especial! 💜","aniversario"))]:[]));
  const historico=ccEl("cc-historico");historico.replaceChildren();
  if(!ccHistorico.length) ccAviso(historico,"Nenhum contato registrado.");
  [...ccHistorico].sort((a,b)=>(ccData(b.criadoEm)?.getTime()||0)-(ccData(a.criadoEm)?.getTime()||0)).forEach(h=>ccLinha(historico,h.nomeCliente||"Cliente",`${h.campanha||"Campanha"} • ${ccDataCurta(h.criadoEm)} • WhatsApp preparado (envio não confirmado)`));
}
async function ccSalvarCliente(e) {
  e.preventDefault();
  const id=ccEl("cc-id").value;
  const nome=ccEl("cc-nome").value.trim(), telefone=ccEl("cc-telefone").value.trim();
  const cpf=ccEl("cc-cpf").value.trim(), aniversario=ccEl("cc-aniversario").value;
  if(!nome || !ccTelefone(telefone))return alert("Informe nome e telefone válido com DDD.");
  const duplicado=ccClientes.find(c=>c.id!==id && ((cpf && ccNumeros(c.cpf)===ccNumeros(cpf)) || ccNumeros(c.telefone)===ccNumeros(telefone)));
  if(duplicado)return alert("Este CPF ou telefone já está cadastrado. Edite o cliente existente.");
  const dados={nome,telefone,cpf,aniversario,aceitaCampanhas:ccEl("cc-consentimento").checked};
  try {
    if(id)await updateDoc(doc(db,"clientes_campanhas",id),{...dados,atualizadoEm:new Date()});
    else { await neoFestasExigirLimite('clientes'); await addDoc(collection(db,"clientes_campanhas"),{...dados,idSubsite:subsiteAtualId,criadoEm:new Date()}); }
    ccLimpar();await ccCarregar();ccStatus("Cliente salvo com sucesso!");
  }catch(e){console.error(e);alert("Erro ao salvar cliente: "+e.message);}
}
async function ccCadastrarDaFesta(festa) {
  const nome=String(festa.nome||"").trim(),telefone=String(festa.telefone||"").trim(),cpf=String(festa.cpf||"").trim();
  if(!nome || !ccTelefone(telefone))return;
  const snap=await getDocs(ccConsulta("clientes_campanhas"));
  const existente=snap.docs.find(d=>{const c=d.data();return (cpf && c.cpf && ccNumeros(c.cpf)===ccNumeros(cpf)) || ccNumeros(c.telefone)===ccNumeros(telefone);});
  if(existente) {
    // Não altera aniversário nem consentimento cadastrados manualmente.
    await updateDoc(existente.ref,{nome,telefone,cpf,atualizadoEm:new Date()});
  } else {
    await neoFestasExigirLimite('clientes');
    await addDoc(collection(db,"clientes_campanhas"),{idSubsite:subsiteAtualId,nome,telefone,cpf,aniversario:"",aceitaCampanhas:false,criadoEm:new Date()});
  }
}
function ccClientesAntigos() {
  const limite=new Date();limite.setDate(limite.getDate()-90);
  return ccClientes.filter(c=>{
    const festas=ccFestas.filter(f=>(c.cpf && f.cpf && ccNumeros(c.cpf)===ccNumeros(f.cpf)) || ccNumeros(f.telefone)===ccNumeros(c.telefone));
    return festas.length>0 && festas.every(f=>/^\d{4}-\d{2}-\d{2}$/.test(f.data||"") && new Date(f.data+"T12:00:00")<limite);
  });
}
function ccPrepararCampanha() {
  const publico=ccEl("cc-publico").value;
  const mes=String(new Date().getMonth()+1).padStart(2,"0");
  const elegiveis=ccClientes.filter(c=>c.aceitaCampanhas===true && ccTelefone(c.telefone));
  ccDestinatarios=publico==="aniversario" ? elegiveis.filter(c=>/^\d{4}-\d{2}-\d{2}$/.test(c.aniversario||"") && c.aniversario.slice(5,7)===mes) : publico==="antigos" ? ccClientesAntigos().filter(c=>elegiveis.some(x=>x.id===c.id)) : elegiveis;
  ccCampanhaAtual=ccEl("cc-titulo").value.trim()||"Campanha";
  const area=ccEl("cc-destinatarios");area.replaceChildren();
  ccAviso(area,`${ccDestinatarios.length} destinatário(s) com autorização. Cada mensagem é aberta individualmente; nenhum envio automático.`);
  ccDestinatarios.forEach(c=>ccLinha(area,c.nome,c.telefone,[ccBotao("Abrir WhatsApp",()=>ccAbrirWhatsapp(c,ccEl("cc-mensagem").value,ccCampanhaAtual))]));
}
async function ccAbrirWhatsapp(cliente,modelo,campanha) {
  const numero=ccTelefone(cliente.telefone);
  if(!numero)return alert("Telefone inválido.");
  const mensagem=String(modelo||"").replaceAll("{nome}",cliente.nome||"");
  if(!mensagem.trim())return alert("Escreva a mensagem.");
  const url=`https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
  // Abrir diretamente no clique para não bloquear pop-ups.
  window.open(url,"_blank","noopener,noreferrer");
  try {
    await addDoc(collection(db,"campanhas_historico"),{idSubsite:subsiteAtualId,idCliente:cliente.id,nomeCliente:cliente.nome,campanha,criadoEm:new Date(),status:"whatsapp_aberto"});
    await ccCarregar();
  }catch(e){console.error("Histórico não salvo:",e);ccStatus("WhatsApp aberto, mas o histórico não foi salvo: "+e.message);}
}
document.getElementById("btn-abrir-clientes-campanhas")?.addEventListener("click",()=>{
  ccEl("modal-clientes-campanhas").style.display="flex";ccMudarAba("clientes");ccCarregar();
  if(typeof lucide!=="undefined")lucide.createIcons();
});
ccEl("btn-fechar-clientes-campanhas")?.addEventListener("click",()=>ccEl("modal-clientes-campanhas").style.display="none");
document.querySelectorAll(".cc-aba").forEach(b=>b.addEventListener("click",()=>ccMudarAba(b.dataset.aba)));
ccEl("cc-form")?.addEventListener("submit",ccSalvarCliente);
ccEl("cc-limpar")?.addEventListener("click",ccLimpar);
ccEl("cc-busca")?.addEventListener("input",ccRenderizar);
ccEl("cc-criar-campanha")?.addEventListener("click",ccPrepararCampanha);

const btnAbrirReuniao = document.getElementById('btn-abrir-reuniao');
const btnFecharReuniao = document.getElementById('btn-fechar-modal-reuniao');
const modalReuniao = document.getElementById('modal-reuniao');

if (btnAbrirReuniao && modalReuniao) {
    btnAbrirReuniao.addEventListener('click', () => {
        modalReuniao.style.display = 'flex';
    });
}

if (btnFecharReuniao && modalReuniao) {
    btnFecharReuniao.addEventListener('click', () => {
        modalReuniao.style.display = 'none';
    });
}

document.getElementById('form-reuniao')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    carregar(true);
    
    const nome = document.getElementById('reuniao-nome').value;
    const data = document.getElementById('reuniao-data').value;
    const hora = document.getElementById('reuniao-hora').value;
    const local = document.getElementById('reuniao-local').value;
    const obs = document.getElementById('reuniao-obs').value;

    try {
        await addDoc(collection(db, "reunioes"), {
            idSubsite: subsiteAtualId,
            nome: nome,
            data: data,
            hora: hora,
            local: local,
            obs: obs,
            criadoEm: new Date()
        });
        
        alert("✅ Reunião agendada!");
        document.getElementById('form-reuniao').reset();
        modalReuniao.style.display = 'none';
    } catch (error) {
        alert("Erro: " + error.message);
    } finally {
        carregar(false);
    }
});
// ==========================================
// 10. OBSERVADOR DE ESTADO E ADMIN
// ==========================================
let neoUnsubscribePerfilPagamento = null;
let neoLiberacaoAoVivoEmAndamento = false;
onAuthStateChanged(auth, async (user) => {
    if (neoUnsubscribePerfilPagamento) {
        neoUnsubscribePerfilPagamento();
        neoUnsubscribePerfilPagamento = null;
    }
    neoLiberacaoAoVivoEmAndamento = false;
    // Se a página estiver sendo aberta como vitrine pública, não redirecionar.
    if (new URLSearchParams(window.location.search).has("vitrine")) {
        carregar(false);
        return;
    }

    if (!user) {
        carregar(false);
        const telaAtual = document.querySelector('.tela.ativa');
        if (telaAtual && !['tela-login', 'tela-criar-conta', 'tela-recuperar', 'tela-boas-vindas', 'tela-termos', 'tela-verificacao', 'tela-dados-incompletos', 'tela-pagamento', 'tela-planos'].includes(telaAtual.id)) {
            mostrarTela('tela-boas-vindas');
        }
        return;
    }

    carregar(true);
    try {
        // Funcionário entra usando a conta do proprietário vinculada ao cadastro,
        // sem exigir uma segunda assinatura. A autorização é revalidada no Firestore.
        let sessaoFuncionario = null;
        try { sessaoFuncionario = JSON.parse(sessionStorage.getItem('neoFluxEmployeeSession') || 'null'); } catch (_) {}

        // Detecta funcionário pelo UID autenticado, mesmo se a sessão temporária
        // do navegador não estiver disponível ao abrir o index.html.
        let cadastroFuncionario = null;
        try {
            const equipeSnap = await getDocs(query(collection(db, 'funcionarios'), where('uid', '==', user.uid)));
            cadastroFuncionario = equipeSnap.docs.map(d => ({ id: d.id, ...d.data() })).find(f => Boolean(f.ownerUid));
        } catch (erroConsultaEquipe) {
            console.warn('Não foi possível verificar o vínculo de funcionário:', erroConsultaEquipe);
        }

        if (cadastroFuncionario) {
            if (cadastroFuncionario.bloqueado === true) {
                sessionStorage.removeItem('neoFluxEmployeeSession');
                await signOut(auth);
                alert('O acesso deste funcionário está bloqueado. Peça ao proprietário para revisar o cadastro.');
                mostrarTela('tela-login');
                return;
            }
            if (!Array.isArray(cadastroFuncionario.permissoes) || cadastroFuncionario.permissoes.length === 0) {
                sessionStorage.removeItem('neoFluxEmployeeSession');
                await signOut(auth);
                alert('Seu cadastro não possui permissões liberadas. Fale com o proprietário.');
                mostrarTela('tela-login');
                return;
            }
            const perfilDonoSnap = await getDoc(doc(db, 'usuarios', cadastroFuncionario.ownerUid));
            const perfilDono = perfilDonoSnap.exists() ? (perfilDonoSnap.data() || {}) : {};
            const fimTrialDono = neoTrialDataComoDate(perfilDono.trialEndsAt);
            const trialDonoAtivo = perfilDono.statusPagamento === 'trial' && fimTrialDono && fimTrialDono.getTime() > Date.now();
            const planoDonoAtivo = perfilDono.statusPagamento === 'ativo' || perfilDono.planoAtivo === true || perfilDono.assinaturaAtiva === true || trialDonoAtivo;
            if (!planoDonoAtivo) {
                sessionStorage.removeItem('neoFluxEmployeeSession');
                await signOut(auth);
                alert('A conta do proprietário não está ativa. O funcionário não precisa pagar um plano; peça ao proprietário para verificar a assinatura.');
                mostrarTela('tela-login');
                return;
            }
            // Atualiza as permissões a partir do registro confiável, não apenas do storage.
            sessaoFuncionario = { uid: user.uid, ownerUid: cadastroFuncionario.ownerUid,
                permissoes: cadastroFuncionario.permissoes, perfil: cadastroFuncionario.perfil || 'Atendente' };
            sessionStorage.setItem('neoFluxEmployeeSession', JSON.stringify(sessaoFuncionario));
            window.neoFluxEmployeeSession = sessaoFuncionario;
            await carregarDadosCliente(cadastroFuncionario.ownerUid);
            mostrarTela('tela-cliente');
            return;
        }

        const emailUsuario = String(user.email || '').trim().toLowerCase();
        const isAdmin = emailUsuario === 'neoflux2012@gmail.com';
        let dados = {};

        // O documento do administrador pode não existir na coleção usuarios.
        // Não deixar uma falha de leitura do Firestore travar a navegação após login.
        try {
            const perfilRef = doc(db, 'usuarios', user.uid);
            const snap = await getDoc(perfilRef);
            if (snap.exists()) dados = snap.data() || {};
            if (!isAdmin) {
                neoUnsubscribePerfilPagamento = onSnapshot(perfilRef, async perfilAtual => {
                    if (!perfilAtual.exists() || neoLiberacaoAoVivoEmAndamento || auth.currentUser?.uid !== user.uid) return;
                    const atualizado = perfilAtual.data() || {};
                    const planoLiberado = atualizado.statusPagamento === 'ativo' || atualizado.planoAtivo === true || atualizado.assinaturaAtiva === true;
                    const telaAtiva = document.querySelector('.tela.ativa')?.id;
                    if (!planoLiberado || !['tela-pagamento', 'tela-login', 'tela-verificacao'].includes(telaAtiva)) return;
                    neoLiberacaoAoVivoEmAndamento = true;
                    try {
                        neoLimparIntencaoTesteGratis();
                        const aviso = document.getElementById('neo-trial-expired-message');
                        if (aviso) aviso.hidden = true;
                        const banner = document.getElementById('neo-trial-banner');
                        if (banner) banner.hidden = true;
                        await carregarDadosCliente(user.uid);
                        mostrarTela('tela-cliente');
                    } catch (erroLiberacao) {
                        console.error('Falha ao abrir o sistema após aprovação do pagamento:', erroLiberacao);
                        neoLiberacaoAoVivoEmAndamento = false;
                    }
                }, erroListener => console.error('Falha ao acompanhar aprovação do plano:', erroListener));
            }
        } catch (erroFirestore) {
            console.error('Falha ao carregar perfil após login:', erroFirestore);
            if (!isAdmin) {
                alert('Você entrou, mas não foi possível carregar seu perfil. Verifique sua conexão e as regras do Firestore e tente novamente.');
                mostrarTela('tela-login');
                return;
            }
        }

        // ==========================================
        // BLOQUEIOS E ADVERTÊNCIAS ADMINISTRATIVAS
        // ==========================================
        if (!isAdmin && dados.restricao) {
            const r = dados.restricao;
            const agora = Date.now();
            const fimRestricao = r.expiraEm?.toDate ? r.expiraEm.toDate() : (r.expiraEm ? new Date(r.expiraEm) : null);
            const restricaoExpirada = fimRestricao && !Number.isNaN(fimRestricao.getTime()) && fimRestricao.getTime() <= agora;
            const restricaoAtiva = r.revogada !== true && !restricaoExpirada;
            if (restricaoAtiva && (r.tipo === 'site_permanente' || r.tipo === 'site_temporario')) {
                const tela = document.getElementById('neo-tela-banimento') || (() => {
                    const el = document.createElement('section');
                    el.id = 'neo-tela-banimento';
                    el.className = 'tela';
                    el.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#17181d;color:#f5f5f7;display:flex;align-items:flex-start;justify-content:center;padding:28px 16px;overflow:auto;font-family:Arial,sans-serif;';
                    el.innerHTML = `<div style="width:min(100%,440px)"><h2 style="font-size:24px;margin:0 0 28px">🚫 Acesso restrito</h2><p style="line-height:1.5">O acesso a esta conta foi suspenso pela administração do Neo Flux.</p><div style="background:#24252c;border-radius:12px;padding:20px;margin-top:24px"><b>Motivo:</b><p id="neo-ban-motivo" style="margin:6px 0 18px;line-height:1.5"></p><b>Tipo:</b><p id="neo-ban-tipo" style="margin:6px 0 18px"></p><b>Prazo:</b><p id="neo-ban-prazo" style="margin:6px 0 0"></p></div><p style="color:#b9bac3;font-size:13px;margin-top:22px">Se acredita que houve um engano, entre em contato com o suporte.</p><button id="neo-ban-sair" style="width:100%;padding:14px;border:0;border-radius:9px;background:#393a43;color:white;font-weight:700;margin-top:18px">Sair da conta</button></div>`;
                    document.body.appendChild(el);
                    return el;
                })();
                tela.querySelector('#neo-ban-motivo').textContent = r.motivo || 'Não informado';
                tela.querySelector('#neo-ban-tipo').textContent = r.tipo === 'site_permanente' ? 'Banimento permanente' : 'Banimento temporário';
                tela.querySelector('#neo-ban-prazo').textContent = fimRestricao ? `Até ${fimRestricao.toLocaleString('pt-BR')}` : 'Por tempo indeterminado';
                tela.querySelector('#neo-ban-sair')?.addEventListener('click', () => signOut(auth));
                mostrarTela('neo-tela-banimento');
                return;
            }
            if (restricaoAtiva && r.tipo === 'advertencia' && r.aceita !== true) {
                const overlay = document.getElementById('neo-advertencia-overlay') || document.createElement('div');
                overlay.id = 'neo-advertencia-overlay';
                overlay.style.cssText = 'position:fixed;inset:0;z-index:999998;background:#17181d;color:#f5f5f7;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif;';
                overlay.innerHTML = `<div style="width:min(100%,440px)"><h2 style="font-size:24px;margin-bottom:26px">⚠️ Advertência</h2><p style="line-height:1.5">Sua conta recebeu uma advertência por possível violação das regras da plataforma.</p><div style="background:#24252c;border-radius:12px;padding:20px;margin:22px 0"><b>Motivo:</b><p id="neo-advertencia-motivo" style="line-height:1.5;margin:8px 0 0"></p></div><p style="font-size:14px;color:#c5c5cc">Leia o motivo e confirme que está ciente para continuar usando o painel.</p><button id="neo-advertencia-aceitar" style="width:100%;padding:14px;border:0;border-radius:9px;background:#393a43;color:white;font-weight:700;margin-top:18px">Estou ciente e aceito</button></div>`;
                document.body.appendChild(overlay);
                overlay.querySelector('#neo-advertencia-motivo').textContent = r.motivo || 'Não informado';
                const aceitar = overlay.querySelector('#neo-advertencia-aceitar');
                aceitar.onclick = async () => {
                    aceitar.disabled = true;
                    aceitar.textContent = 'Salvando...';
                    try {
                        await updateDoc(doc(db,'usuarios',user.uid), { 'restricao.aceita': true, 'restricao.aceitaEm': new Date() });
                        overlay.remove();
                        dados.restricao.aceita = true;
                        window.location.reload();
                    } catch (erroAceite) {
                        console.error('Falha ao registrar aceite da advertência:', erroAceite);
                        aceitar.disabled = false;
                        aceitar.textContent = 'Tentar novamente';
                        alert('Não foi possível registrar seu aceite. Verifique as regras do Firestore e tente novamente.');
                    }
                };
                mostrarTela('tela-login');
                return;
            }
            // Restrições do Marketplace são aplicadas à interface e também ficam registradas na conta.
            if (restricaoAtiva && (r.tipo === 'market_temporario' || r.tipo === 'market_permanente')) {
                window.neoMarketplaceBloqueado = true;
                window.neoMarketplaceMotivo = r.motivo || '';
                document.querySelectorAll('[data-neo-marketplace], #btn-marketplace, #btn-abrir-marketplace, .neo-marketplace-atalho').forEach(el => { el.hidden = true; el.setAttribute('aria-hidden','true'); });
            } else {
                window.neoMarketplaceBloqueado = false;
            }
        }

        // Se a pessoa selecionou TESTE GRÁTIS antes de entrar/cadastrar,
        // abrir o resumo gratuito. A ativação só acontece ao clicar no botão da tela.
        if (!isAdmin) {
            let planoPendente = '';
            try { planoPendente = localStorage.getItem(NEO_TRIAL_STORAGE_KEY) || ''; } catch (_) {}
            if (planoPendente && NEO_PLANOS_TESTE.includes(planoPendente)) {
                const fimPendente = neoTrialDataComoDate(dados.trialEndsAt);
                const trialJaAtivo = dados.statusPagamento === 'trial' && fimPendente && fimPendente.getTime() > Date.now();
                const possuiPlanoAtivo = dados.statusPagamento === 'ativo' || dados.planoAtivo === true || dados.assinaturaAtiva === true;
                const jaUsouTeste = dados.trialUsed === true || Boolean(dados.trialStartedAt) || Boolean(dados.trialPlan);
                if (possuiPlanoAtivo || trialJaAtivo) {
                    try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
                    // Plano ativo ou teste já em andamento: não iniciar outro teste.
                } else if (jaUsouTeste) {
                    try { localStorage.removeItem(NEO_TRIAL_STORAGE_KEY); } catch (_) {}
                    alert('Este cadastro já utilizou o teste grátis de 7 dias. Cada conta pode ativá-lo apenas uma vez.');
                } else {
                    modoTesteGratisPagamento = true;
                    planoTesteGratisPagamento = planoPendente;
                    planoAtual = planoPendente;
                    const nome = document.getElementById('resumo-nome-pagamento');
                    if (nome) nome.textContent = dados.nome || user.displayName || 'Cliente';
                    const avisoExpirado = document.getElementById('neo-trial-expired-message');
                    if (avisoExpirado) avisoExpirado.hidden = true;
                    mostrarTela('tela-pagamento');
                    return;
                }
            }
        }

        const fimTeste = neoTrialDataComoDate(dados.trialEndsAt);
        const assinaturaAtivaConfirmada =
            dados.statusPagamento === 'ativo' ||
            dados.planoAtivo === true ||
            dados.assinaturaAtiva === true;
        const testeAtivo = dados.statusPagamento === 'trial' && fimTeste && fimTeste.getTime() > Date.now();
        const testeExpirado = !assinaturaAtivaConfirmada &&
            Boolean(dados.trialUsed || dados.trialStartedAt || dados.trialPlan) &&
            fimTeste && fimTeste.getTime() <= Date.now();

        // A assinatura aprovada sempre tem prioridade sobre o histórico de teste expirado.
        if (!isAdmin && assinaturaAtivaConfirmada) {
            neoLimparIntencaoTesteGratis();
            const aviso = document.getElementById('neo-trial-expired-message');
            if (aviso) aviso.hidden = true;
            const banner = document.getElementById('neo-trial-banner');
            if (banner) banner.hidden = true;
            await carregarDadosCliente(user.uid);
            mostrarTela('tela-cliente');
        } else if (!isAdmin && testeExpirado) {
            planoAtual = neoRecuperarPlanoSelecionado(dados.trialPlan, dados.planoPreferido, planoAtual);
            const nomeResumo = document.getElementById('resumo-nome-pagamento');
            if (nomeResumo) nomeResumo.textContent = dados.nome || user.displayName || 'Cliente';
            const resumoPlanoPag = document.getElementById('resumo-plano-pagamento');
            if (resumoPlanoPag) resumoPlanoPag.textContent = nomesPlanos[dados.trialPlan || dados.planoPreferido] || dados.trialPlan || dados.planoPreferido || '—';
            const aviso = document.getElementById('neo-trial-expired-message');
            if (aviso) aviso.hidden = false;
            if (dados.statusPagamento !== 'expirado') {
                try { await updateDoc(doc(db, 'usuarios', user.uid), { statusPagamento: 'expirado', trialStatus: 'expired', trialExpiredAt: new Date() }); } catch (_) {}
            }
            mostrarTela('tela-pagamento');
        } else if (!isAdmin && dados.statusPagamento !== 'ativo' && !testeAtivo) {
            const nomeResumo = document.getElementById('resumo-nome-pagamento');
            if (nomeResumo) nomeResumo.textContent = dados.nome || user.displayName || 'Cliente';
            const planoPagamento = neoRecuperarPlanoSelecionado(dados.planoPreferido, dados.plano, planoAtual);
            if (!planoPagamento) {
                // Não exibe a tela de cobrança incompleta sem saber qual plano cobrar.
                mostrarTela('tela-planos');
                alert('Não foi possível identificar o plano desta conta. Selecione o plano contratado para carregar os valores e o Pix corretos.');
                return;
            }
            const resumoPlanoPag = document.getElementById('resumo-plano-pagamento');
            if (resumoPlanoPag) resumoPlanoPag.textContent = nomesPlanos[planoPagamento] || planoPagamento;
            mostrarTela('tela-pagamento');
            alert('Sua conta está com pagamento pendente. Pague o Pix e envie o comprovante para liberar o acesso.');
        } else if (isAdmin) {
            const btnWave = document.getElementById('btn-neo-wave');
            if (btnWave) btnWave.style.display = 'none';
            mostrarTela('tela-escolha-admin');
        } else {
            const btnVoltar = document.getElementById('btn-voltar-escolha-admin');
            if (btnVoltar) btnVoltar.style.display = 'none';
            await carregarDadosCliente(user.uid);
            mostrarTela('tela-cliente');
        }
    } catch (erro) {
        console.error('Erro ao finalizar autenticação:', erro);
        alert('O login foi reconhecido, mas ocorreu um erro ao abrir o painel. Recarregue a página e tente novamente. Se persistir, verifique o console do navegador.');
    } finally {
        carregar(false);
    }
});

// ==========================================
// 🔹 ADMIN MASTER: TESTAR PLANOS FACILMENTE
// ==========================================
const ADMIN_EMAIL = "neoflux2012@gmail.com";

window.adminTestarPlano = function() {
    if (auth.currentUser?.email !== ADMIN_EMAIL) return;
    
    const planos = ['start', 'pro', 'elite', 'elite_premium', 'fvm_start', 'fvm_pro', 'fvm_elite', 'fvm_elite_premium'];
    const atual = planoAtual || 'start';
    
    const novo = prompt(`🎭 MODO TESTE (Admin Master)\n\nDigite o plano que deseja simular:\n${planos.join(', ')}\n\nPlano atual: ${atual.toUpperCase()}`, atual);
    
    if (!novo) return;
    const novoLimpo = novo.toLowerCase().trim();
    
    if (!planos.includes(novoLimpo)) return alert("Plano inválido! Digite exatamente como na lista.");
    
    planoAtual = novoLimpo;
    
    const nomeBonito = nomesPlanos[planoAtual] || planoAtual.toUpperCase();
    const clientePlano = document.getElementById('cliente-plano');
    if (clientePlano) clientePlano.textContent = nomeBonito.toUpperCase();
    
    alert(`✅ Interface atualizada para o plano: ${nomeBonito}\n\nEntre em um subsite para ver os recursos liberados!`);
    
    if (subsiteAtualId) {
        abrirSubsite(subsiteAtualId);
    }
};

window.entrarComoClienteAdmin = async function() {
    const adminUid = auth.currentUser.uid;
    carregar(true);
    try {
        await carregarDadosCliente(adminUid);
        
        const btnVoltar = document.getElementById('btn-voltar-escolha-admin');
        if (btnVoltar) btnVoltar.style.display = 'block';
        
        mostrarTela('tela-cliente');
    } catch (e) {
        alert("Erro ao carregar visão de cliente.");
    } finally {
        carregar(false);
    }
};

document.getElementById('btn-voltar-escolha-admin')?.addEventListener('click', () => {
    const btnVoltar = document.getElementById('btn-voltar-escolha-admin');
    if (btnVoltar) btnVoltar.style.display = 'none';
    mostrarTela('tela-escolha-admin');
});

document.getElementById('btn-logout-admin-escolha')?.addEventListener('click', async () => {
    await signOut(auth);
    mostrarTela('tela-boas-vindas');
});

// ==========================================
// 11. ORÇAMENTO INTELIGENTE E HISTÓRICO
// ==========================================
async function carregarKitsDoSubsite(idSubsite) {
    kitsDoSubsite = []; const select = document.getElementById('orc-kit');
    if (select) select.innerHTML = '<option value="">Carregando kits...</option>';
    try {
        const snap = await getDocs(query(collection(db, "kits"), where("idSubsite", "==", idSubsite)));
        snap.forEach(d => { kitsDoSubsite.push({ id: d.id, ...d.data() }); });
        if (select) {
            select.innerHTML = '<option value="">— Selecione um kit —</option>';
            if (kitsDoSubsite.length === 0) select.innerHTML = '<option value="">Nenhum kit cadastrado</option>';
            kitsDoSubsite.forEach(k => { const opt = document.createElement('option'); opt.value = k.id; opt.textContent = k.nome || 'Sem nome'; select.appendChild(opt); });
        }
    } catch (err) { if (select) select.innerHTML = '<option value="">Erro ao carregar kits</option>'; }
}

document.getElementById('btn-abrir-orcamento-inteligente')?.addEventListener('click', () => {
    const regras = getRecursos(planoAtual);
    if (!regras.kits) return alert("O módulo Kits está disponível a partir do plano Pro.");
    document.getElementById('orc-cliente').value = ''; document.getElementById('orc-valor').value = '';
    document.getElementById('orc-obs').value = ''; document.getElementById('orc-mensagem').value = '';
    document.getElementById('orc-preview-kit').style.display = 'none'; document.getElementById('orc-aviso-preco').style.display = 'none';
    const bloqueio = document.getElementById('orc-bloqueio-plano'); const btnGerar = document.getElementById('btn-gerar-orcamento');
    if (!regras.sugestaoMensagem) { bloqueio.style.display = 'block'; btnGerar.innerHTML = '<i data-lucide="file-text" style="width: 16px; vertical-align: middle;"></i> Gerar Orçamento (manual)'; } 
    else { bloqueio.style.display = 'none'; btnGerar.innerHTML = '<i data-lucide="sparkles" style="width: 16px; vertical-align: middle;"></i> Gerar Orçamento'; }
    carregarKitsDoSubsite(subsiteAtualId);
    document.getElementById('modal-orcamento-inteligente').style.display = 'flex';
    if (typeof lucide !== 'undefined') lucide.createIcons();
});

['btn-fechar-modal-orcamento', 'btn-fechar-modal-orcamento-footer'].forEach(id => { document.getElementById(id)?.addEventListener('click', () => { document.getElementById('modal-orcamento-inteligente').style.display = 'none'; }); });

document.getElementById('orc-kit')?.addEventListener('change', (e) => {
    const id = e.target.value; const preview = document.getElementById('orc-preview-kit'); const aviso = document.getElementById('orc-aviso-preco'); const inputValor = document.getElementById('orc-valor');
    if (!id) { preview.style.display = 'none'; aviso.style.display = 'none'; inputValor.value = ''; return; }
    const kit = kitsDoSubsite.find(k => k.id === id); if (!kit) return;
    document.getElementById('orc-preview-nome').textContent = kit.nome || '—'; document.getElementById('orc-preview-modelo').textContent = kit.modelo || 'Itens conforme cadastro';
    const precoKit = parseFloat(kit.preco) || 0; document.getElementById('orc-preview-preco').textContent = precoKit > 0 ? `R$ ${precoKit.toFixed(2).replace('.', ',')}` : 'Não cadastrado';
    preview.style.display = 'block';
    if (precoKit > 0) { inputValor.value = precoKit.toFixed(2); aviso.style.display = 'none'; } else { inputValor.value = ''; aviso.style.display = 'block'; }
});

function gerarTextoOrcamento(estilo, cliente, kit, valor, obs) {
    const nomeKit = kit.nome || 'Kit'; const itens = kit.modelo || 'Itens conforme cadastro';
    const precoFmt = valor > 0 ? `R$ ${valor.toFixed(2).replace('.', ',')}` : 'a combinar'; const obsTxt = obs ? `\nObservações: ${obs}` : '';
    if (estilo === 'carinhoso') return `Olá, ${cliente}! Tudo bem? 💜\n\nSomos da Neo Flux e preparamos seu orçamento com muito carinho!\n\n🎉 Kit: ${nomeKit}\n✨ Itens inclusos: ${itens}\n💰 Valor: ${precoFmt}${obsTxt}\n\nSerá um prazer fazer parte desse momento especial! Estamos à disposição para qualquer dúvida.`;
    if (estilo === 'direto') return `Olá, ${cliente}.\n\nKit: ${nomeKit}\nItens: ${itens}\nValor: ${precoFmt}${obsTxt}\n\nPodemos confirmar?`;
    return `Olá, ${cliente}.\n\nSegue o orçamento referente ao ${nomeKit}.\nItens inclusos: ${itens}.\nValor total: ${precoFmt}.${obsTxt}\n\nFicamos à disposição para esclarecimentos.`;
}

document.getElementById('btn-gerar-orcamento')?.addEventListener('click', async () => {
    const cliente = document.getElementById('orc-cliente').value.trim(); const idKit = document.getElementById('orc-kit').value;
    const valor = parseFloat(document.getElementById('orc-valor').value) || 0; const obs = document.getElementById('orc-obs').value.trim(); const estilo = document.getElementById('orc-estilo').value;
    if (!cliente) return alert("Informe o nome do cliente."); if (!idKit) return alert("Selecione um kit.");
    const kit = kitsDoSubsite.find(k => k.id === idKit); if (!kit) return alert("Kit não encontrado.");
    if (!valor || valor <= 0) return alert("Informe o valor do orçamento antes de gerar.");
    const regras = getRecursos(planoAtual);
    if (!regras.sugestaoMensagem) {
        const textoManual = `Olá, ${cliente}.\n\nKit: ${kit.nome || 'Kit'}\nItens: ${kit.modelo || 'Itens conforme cadastro'}\nValor: R$ ${valor.toFixed(2).replace('.', ',')}${obs ? '\nObservações: ' + obs : ''}`;
        document.getElementById('orc-mensagem').value = textoManual; document.getElementById('orc-mensagem').readOnly = false;
        salvarOrcamentoHistorico(cliente, kit.nome, valor, textoManual, estilo); return;
    }
    const texto = gerarTextoOrcamento(estilo, cliente, kit, valor, obs);
    const textarea = document.getElementById('orc-mensagem'); textarea.value = texto; textarea.readOnly = false;
    salvarOrcamentoHistorico(cliente, kit.nome, valor, texto, estilo);
});

async function salvarOrcamentoHistorico(cliente, nomeKit, valor, mensagem, estilo) {
    try { await neoFestasExigirLimite('orcamentos'); await addDoc(collection(db, "historico_orcamentos"), { idSubsite: subsiteAtualId, cliente: cliente, kit: nomeKit, valor: valor, mensagem: mensagem, estilo: estilo, criadoEm: new Date() }); } 
    catch (err) { console.error("Erro ao salvar no histórico:", err); }
}

document.getElementById('btn-copiar-orcamento')?.addEventListener('click', async () => {
    const texto = document.getElementById('orc-mensagem').value; if (!texto.trim()) return alert("Gere o orçamento antes de copiar.");
    try { await navigator.clipboard.writeText(texto); alert("✅ Mensagem copiada!"); } catch (e) { const ta = document.getElementById('orc-mensagem'); ta.select(); document.execCommand('copy'); alert("✅ Mensagem copiada!"); }
});

document.getElementById('btn-whatsapp-orcamento')?.addEventListener('click', () => {
    const texto = document.getElementById('orc-mensagem').value; if (!texto.trim()) return alert("Gere o orçamento antes de abrir o WhatsApp.");
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
});

document.getElementById('btn-abrir-historico-orcamento')?.addEventListener('click', () => { document.getElementById('modal-historico-orcamento').style.display = 'flex'; carregarHistoricoOrcamentos(); });
['btn-fechar-modal-historico', 'btn-fechar-modal-historico-footer'].forEach(id => { document.getElementById(id)?.addEventListener('click', () => { document.getElementById('modal-historico-orcamento').style.display = 'none'; }); });

async function carregarHistoricoOrcamentos() {
    const container = document.getElementById('lista-historico-orcamento'); if (!container) return;
    container.innerHTML = '<p style="color: #888; text-align: center;">Buscando histórico...</p>';
    try {
        const dataCorte = new Date(); dataCorte.setDate(dataCorte.getDate() - 30);
        const q = query(collection(db, "historico_orcamentos"), where("idSubsite", "==", subsiteAtualId));
        const snap = await getDocs(q); let orcamentos = []; let idsParaDeletar = [];
        snap.forEach(doc => {
            const data = doc.data(); const dataCriacao = data.criadoEm?.toDate ? data.criadoEm.toDate() : new Date(data.criadoEm);
            if (dataCriacao >= dataCorte) { orcamentos.push({ id: doc.id, ...data, dataFormatada: dataCriacao.toLocaleDateString('pt-BR') }); } else { idsParaDeletar.push(doc.id); }
        });
        if (idsParaDeletar.length > 0) { idsParaDeletar.forEach(async (id) => { try { await deleteDoc(doc(db, "historico_orcamentos", id)); } catch(e) {} }); }
        orcamentos.sort((a, b) => { const dA = a.criadoEm?.toDate ? a.criadoEm.toDate() : new Date(a.criadoEm); const dB = b.criadoEm?.toDate ? b.criadoEm.toDate() : new Date(b.criadoEm); return dB - dA; });
        if (orcamentos.length === 0) { container.innerHTML = '<p style="color: #888; text-align: center; padding: 20px;">Nenhum orçamento gerado nos últimos 30 dias.</p>'; return; }
        container.innerHTML = '';
        orcamentos.forEach(orc => {
            const valorFmt = parseFloat(orc.valor).toFixed(2).replace('.', ',');
            const card = document.createElement('div'); card.style.cssText = "background: #0a0a0a; border: 1px solid #333; border-radius: 8px; padding: 15px; display: flex; flex-direction: column; gap: 8px;";
            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center;"><strong style="color: white; font-size: 1rem;">${orc.cliente}</strong><span style="color: #888; font-size: 0.8rem;">${orc.dataFormatada}</span></div>
                <div style="font-size: 0.85rem; color: #ccc;">🎁 <b>Kit:</b> ${orc.kit} <br>💰 <b>Valor:</b> <span style="color: #00c853; font-weight: bold;">R$ ${valorFmt}</span></div>
                <div style="background: #121212; padding: 10px; border-radius: 6px; font-size: 0.8rem; color: #aaa; white-space: pre-wrap; max-height: 100px; overflow-y: auto; border: 1px solid #222; margin-top: 4px;">${orc.mensagem}</div>
                <div style="display: flex; gap: 8px; margin-top: 8px;">
                    <button onclick="window.copiarMensagemHistorico('${orc.id}')" style="flex: 1; padding: 8px; background: #333; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 0.8rem; font-weight: 600;">📋 Copiar</button>
                    <button onclick="window.enviarWhatsHistorico('${orc.id}')" style="flex: 1; padding: 8px; background: #25D366; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 0.8rem; font-weight: 600;">📱 WhatsApp</button>
                    <button onclick="window.apagarOrcamentoHistorico('${orc.id}')" style="padding: 8px 12px; background: rgba(231,76,60,0.2); color: #e74c3c; border: 1px solid #e74c3c; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">🗑️</button>
                </div>`;
            container.appendChild(card);
        });
        if (typeof lucide !== 'undefined') lucide.createIcons();
    } catch (err) { container.innerHTML = '<p style="color: #e74c3c; text-align: center;">Erro ao carregar o histórico.</p>'; }
}
window.copiarMensagemHistorico = async function(id) { try { const docSnap = await getDoc(doc(db, "historico_orcamentos", id)); if (docSnap.exists()) { await navigator.clipboard.writeText(docSnap.data().mensagem); alert("✅ Mensagem copiada!"); } } catch (e) { alert("Erro ao copiar."); } };
window.enviarWhatsHistorico = async function(id) { try { const docSnap = await getDoc(doc(db, "historico_orcamentos", id)); if (docSnap.exists()) { window.open(`https://wa.me/?text=${encodeURIComponent(docSnap.data().mensagem)}`, '_blank'); } } catch (e) { alert("Erro ao abrir WhatsApp."); } };
window.apagarOrcamentoHistorico = async function(id) { if (confirm("Apagar este orçamento do histórico?")) { try { await deleteDoc(doc(db, "historico_orcamentos", id)); carregarHistoricoOrcamentos(); } catch (e) { alert("Erro ao apagar."); } } };

// ==========================================
// ABRIR E FECHAR PLANILHAS INTELIGENTES
// ==========================================

function abrirPlanilhasNeo() {
    const contexto = window.neoPlanilhasContexto;

    if (!contexto?.subsiteId) {
        alert("Entre em um subsite antes de abrir as Planilhas.");
        return;
    }

    if (!contexto.permitido) {
        alert("Planilhas disponíveis a partir do Plano Pro.");
        return;
    }

    const modal = document.getElementById("modal-planilhas");

    if (!modal) {
        console.error("Modal de Planilhas não encontrado no HTML.");
        alert("A janela das Planilhas não foi encontrada.");
        return;
    }

    modal.style.display = "flex";

    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}

// Botão dentro do Neo Wave Analista
document.getElementById("btn-planilhas-analista")
    ?.addEventListener("click", abrirPlanilhasNeo);

// Botão independente, para o Plano Pro
document.getElementById("btn-abrir-planilhas")
    ?.addEventListener("click", abrirPlanilhasNeo);

// Fechar Planilhas
document.getElementById("planilhas-fechar")
    ?.addEventListener("click", () => {
        document.getElementById("modal-planilhas").style.display = "none";
    });

// ==========================================
// 12. NEO WAVE ANALISTA (DASHBOARD ELITE)
// ==========================================
let chartPicoInstance = null; let chartKitsInstance = null;

document.getElementById('btn-abrir-analista')?.addEventListener('click', async () => { 
    document.getElementById('modal-analista').style.display = 'flex'; 
    await gerarRelatorioAnalista(); 
    await carregarFestasParaRecibo();
});
['btn-fechar-modal-analista', 'btn-fechar-modal-analista-footer'].forEach(id => { document.getElementById(id)?.addEventListener('click', () => { document.getElementById('modal-analista').style.display = 'none'; }); });

async function gerarRelatorioAnalista() {
    const hoje = new Date(); const mesAtual = hoje.getMonth(); const anoAtual = hoje.getFullYear();
    let faturamentoTotal = 0; let qtdFestas = 0; let faturamentoPorDia = {}; let kitsContagem = {};

    try {
        const snap = await getDocs(query(collection(db, "festas"), where("idSubsite", "==", subsiteAtualId)));
        snap.forEach(doc => {
            const festa = doc.data(); if (!festa.data) return;
            const dataFesta = new Date(festa.data + 'T00:00:00');
            if (dataFesta.getMonth() === mesAtual && dataFesta.getFullYear() === anoAtual) {
                const valorTotal = (parseFloat(festa.total) || 0) + (parseFloat(festa.frete) || 0);
                faturamentoTotal += valorTotal; qtdFestas++;
                const dia = festa.data; if (!faturamentoPorDia[dia]) faturamentoPorDia[dia] = 0; faturamentoPorDia[dia] += valorTotal;
                const nomeKit = festa.kit || festa.tema || "Não informado"; if (!kitsContagem[nomeKit]) kitsContagem[nomeKit] = 0; kitsContagem[nomeKit]++;
            }
        });
        document.getElementById('analista-total-mes').textContent = `R$ ${faturamentoTotal.toFixed(2).replace('.', ',')}`;
        document.getElementById('analista-qtd-festas').textContent = qtdFestas;
        let kitTop = "—"; let maxVendas = 0;
        for (const [kit, qtd] of Object.entries(kitsContagem)) { if (qtd > maxVendas) { maxVendas = qtd; kitTop = kit; } }
        document.getElementById('analista-kit-top').textContent = kitTop;

        // Gráfico 1
        const ctxPico = document.getElementById('graficoPicoVendas').getContext('2d');
        if (chartPicoInstance) chartPicoInstance.destroy();
        const diasOrdenados = Object.keys(faturamentoPorDia).sort();
        const dadosPico = diasOrdenados.map(d => faturamentoPorDia[d]);
        const labelsPico = diasOrdenados.map(d => { const [ano, mes, dia] = d.split('-'); return `${dia}/${mes}`; });
        chartPicoInstance = new Chart(ctxPico, {
            type: 'line', data: { labels: labelsPico.length > 0 ? labelsPico : ['Sem dados'], datasets: [{ label: 'Faturamento (R$)', data: dadosPico.length > 0 ? dadosPico : [0], borderColor: '#00d2ff', backgroundColor: 'rgba(0, 210, 255, 0.1)', borderWidth: 3, pointBackgroundColor: '#8a2be2', pointBorderColor: '#fff', pointRadius: 5, fill: true, tension: 0.4 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(context) { return ` R$ ${context.parsed.y.toFixed(2).replace('.', ',')}`; } } } }, scales: { y: { beginAtZero: true, grid: { color: '#222' }, ticks: { color: '#888' } }, x: { grid: { display: false }, ticks: { color: '#888' } } } }
        });

        // Gráfico 2
        const ctxKits = document.getElementById('graficoKitsVendidos').getContext('2d');
        if (chartKitsInstance) chartKitsInstance.destroy();
        const kitsOrdenados = Object.entries(kitsContagem).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const labelsKits = kitsOrdenados.map(k => k[0]); const dadosKits = kitsOrdenados.map(k => k[1]);
        chartKitsInstance = new Chart(ctxKits, {
            type: 'bar', data: { labels: labelsKits.length > 0 ? labelsKits : ['Sem dados'], datasets: [{ label: 'Qtd. de Vendas', data: dadosKits.length > 0 ? dadosKits : [0], backgroundColor: '#8a2be2', borderRadius: 6, hoverBackgroundColor: '#9d4ee8' }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(context) { return ` ${context.parsed.y} venda(s)`; } } } }, scales: { y: { beginAtZero: true, grid: { color: '#222' }, ticks: { stepSize: 1, color: '#888' } }, x: { grid: { display: false }, ticks: { color: '#888' } } } }
        });
    } catch (err) { console.error("Erro ao gerar análise:", err); alert("Erro ao carregar os dados do analista."); }
}

// ==========================================
// 13. GERADOR DE RECIBO
// ==========================================
async function carregarFestasParaRecibo() {
    const select = document.getElementById('recibo-festa-select');
    if (!select) return;
    select.innerHTML = '<option value="">— Selecione uma festa —</option>';
    
    try {
        const snap = await getDocs(query(collection(db, "festas"), where("idSubsite", "==", subsiteAtualId)));
        const festas = [];
        snap.forEach(doc => festas.push({ id: doc.id, ...doc.data() }));
        festas.sort((a, b) => new Date(b.data) - new Date(a.data));
        
        festas.forEach(f => {
            const opt = document.createElement('option');
            opt.value = f.id;
            opt.textContent = `${f.nome} - ${f.data.split('-').reverse().join('/')}`;
            select.appendChild(opt);
        });
    } catch (err) { console.error("Erro ao carregar festas para recibo:", err); }
}

document.getElementById('recibo-festa-select')?.addEventListener('change', atualizarPreviewRecibo);
document.getElementById('recibo-tipo')?.addEventListener('change', atualizarPreviewRecibo);

async function atualizarPreviewRecibo() {
    const idFesta = document.getElementById('recibo-festa-select').value;
    const tipo = document.getElementById('recibo-tipo').value;
    const preview = document.getElementById('recibo-preview');
    
    if (!idFesta) { preview.style.display = 'none'; return; }

    try {
        const docSnap = await getDoc(doc(db, "festas", idFesta));
        if (!docSnap.exists()) return;
        
        const festa = docSnap.data();
        const valorTotal = (parseFloat(festa.total) || 0) + (parseFloat(festa.frete) || 0);
        const sinal = parseFloat(festa.sinal) || 0;
        
        let valorRecibo = tipo === 'sinal' ? sinal : valorTotal;
        let referente = tipo === 'sinal' ? 'Sinal / Entrada' : 'Quitação Total do Evento';

        document.getElementById('recibo-valor').textContent = `R$ ${valorRecibo.toFixed(2).replace('.', ',')}`;
        document.getElementById('recibo-cliente').textContent = festa.nome || '—';
        document.getElementById('recibo-referente').textContent = referente;
        document.getElementById('recibo-data-evento').textContent = festa.data ? festa.data.split('-').reverse().join('/') : '—';
        
        preview.style.display = 'block';
    } catch (err) { console.error("Erro ao gerar preview do recibo:", err); }
}

document.getElementById('btn-gerar-recibo')?.addEventListener('click', () => {
    const idFesta = document.getElementById('recibo-festa-select').value;
    if (!idFesta) return alert("Selecione uma festa para gerar o recibo.");
    atualizarPreviewRecibo();
});

document.getElementById('btn-imprimir-recibo')?.addEventListener('click', () => {
    const idFesta = document.getElementById('recibo-festa-select').value;
    if (!idFesta) return alert("Selecione e gere o recibo primeiro.");
    
    const preview = document.getElementById('recibo-preview');
    const conteudo = preview.innerHTML;
    
    const janela = window.open('', '_blank');
    janela.document.write(`
        <html>
        <head>
            <title>Recibo - Neo Flux</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 40px; color: #333; background: #fff; }
                h4 { color: #000; font-size: 20px; margin-bottom: 5px; }
                .recibo-header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 15px; margin-bottom: 20px; }
                .recibo-linha { margin-bottom: 10px; font-size: 14px; }
                .recibo-linha b { color: #000; }
                .recibo-valor { font-size: 18px; font-weight: bold; color: #00c853; margin: 15px 0; }
                .recibo-footer { margin-top: 30px; text-align: center; font-size: 12px; color: #666; }
                .assinatura { margin-top: 50px; border-top: 1px solid #333; width: 60%; margin-left: auto; margin-right: auto; padding-top: 5px; text-align: center; font-size: 13px; }
            </style>
        </head>
        <body>
            <div class="recibo-header">
                <h4>RECIBO DE PAGAMENTO</h4>
                <div style="font-size: 12px; color: #666;">Neo Flux - Gestão de Eventos</div>
            </div>
            ${conteudo.replace(/background: #0a0a0a;/g, 'background: #fff;').replace(/color: #ccc;/g, 'color: #333;').replace(/color: #888;/g, 'color: #666;').replace(/color: white;/g, 'color: #000;').replace(/border: 1px solid #00c853;/g, 'border: none;')}
            <div class="recibo-footer">
                Este recibo é válido como comprovante de pagamento.
            </div>
        </body>
        </html>
    `);
    janela.document.close();
    setTimeout(() => { janela.print(); }, 500);
});

// ==========================================
// 14. VERIFICAÇÃO DE ESTOQUE POR DATA
// ==========================================
async function verificarEstoquePorData() {
    const dataFesta = document.getElementById('festa-data').value;
    const selectPecas = document.getElementById('festa-pecas');
    if (!selectPecas) return;

    if (!dataFesta) {
        await carregarPecasNoSelect();
        return;
    }

    carregar(true);
    try {
        const qFestas = query(
            collection(db, "festas"), 
            where("idSubsite", "==", subsiteAtualId), 
            where("data", "==", dataFesta)
        );
        const snapFestas = await getDocs(qFestas);

        const pecasUsadas = {};
        snapFestas.forEach(doc => {
            const festa = doc.data();
            if (festa.itensDevolvidos) return; 

            if (festa.pecas && Array.isArray(festa.pecas)) {
                festa.pecas.forEach(nomePeca => {
                    const qtd = (festa.pecasQtd && festa.pecasQtd[nomePeca]) ? parseInt(festa.pecasQtd[nomePeca]) : 1;
                    if (!pecasUsadas[nomePeca]) pecasUsadas[nomePeca] = 0;
                    pecasUsadas[nomePeca] += qtd;
                });
            }
        });

        const qCatalogo = query(collection(db, "catalogo"), where("idSubsite", "==", subsiteAtualId));
        const snapCat = await getDocs(qCatalogo);

        selectPecas.innerHTML = ""; 
        snapCat.forEach(doc => {
            const item = doc.data();
            const nome = item.nome;
            const estoqueTotal = parseInt(item.quantidade) || 1;
            
            const usadaNestaData = pecasUsadas[nome] || 0;
            const disponivel = estoqueTotal - usadaNestaData;

            const opt = document.createElement("option");
            opt.value = nome;
            
            if (disponivel <= 0) {
                opt.textContent = `${nome} (❌ ESGOTADO nesta data)`;
                opt.disabled = true;
                opt.style.color = "#e74c3c";
            } else {
                opt.textContent = `${nome} (${disponivel} disp.)`;
            }
            selectPecas.appendChild(opt);
        });

    } catch (error) {
        console.error("Erro ao verificar estoque por data:", error);
    } finally {
        carregar(false);
    }
}

document.getElementById('festa-data')?.addEventListener('change', verificarEstoquePorData);

// ==========================================
// 15. MÓDULO FVM (FAÇA VOCÊ MESMO)
// ==========================================

window.abrirModalNicho = function(idSubsite) {
    subsiteAtualId = idSubsite;
    const modal = document.getElementById('modal-nicho-fvm');
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('grid-nichos-fvm').style.display = 'grid';
        document.getElementById('area-personalizar-nicho').style.display = 'none';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
};

window.selecionarNichoFVM = function(nicho) {
    const mapNomes = {
        alimentacao: { c1: 'Pedidos de Hoje', c2: 'Cardápio Digital', c3: 'Combos Fechados', c4: 'Calculadora de Vendas' },
        artesanato: { c1: 'Encomendas', c2: 'Meus Produtos', c3: 'Kits de Materiais', c4: 'Orçamentos' },
        beleza: { c1: 'Agendamentos', c2: 'Serviços', c3: 'Combos de Tratamento', c4: 'Orçamentos' },
        servicos: { c1: 'Ordens de Serviço', c2: 'Materiais', c3: 'Pacotes de Serviço', c4: 'Orçamentos' },
        moda: { c1: 'Pedidos / Encomendas', c2: 'Minhas Peças', c3: 'Combos / Looks', c4: 'Orçamentos' }
    };

    const nomes = mapNomes[nicho];
    if (!nomes) return;

    const config = { nicho: nicho, card1: nomes.c1, card2: nomes.c2, card3: nomes.c3, card4: nomes.c4 };
    
    window.aplicarTraducaoFVM(config);
    window.salvarNichoNoBanco(config);
};

window.abrirPersonalizacaoNicho = function() {
    document.getElementById('grid-nichos-fvm').style.display = 'none';
    document.getElementById('area-personalizar-nicho').style.display = 'block';
};

window.voltarGridNichos = function() {
    document.getElementById('grid-nichos-fvm').style.display = 'grid';
    document.getElementById('area-personalizar-nicho').style.display = 'none';
};

window.salvarNichoPersonalizado = async function() {
    const nomeNicho = document.getElementById('custom-nicho-nome').value.trim();
    const c1 = document.getElementById('custom-card-1').value.trim() || 'Projetos';
    const c2 = document.getElementById('custom-card-2').value.trim() || 'Catálogo';
    const c3 = document.getElementById('custom-card-3').value.trim() || 'Kits';
    const c4 = document.getElementById('custom-card-4').value.trim() || 'Orçamentos';

    if (!nomeNicho) return alert("Dê um nome ao seu nicho.");

    const config = { nicho: nomeNicho, card1: c1, card2: c2, card3: c3, card4: c4 };

    window.aplicarTraducaoFVM(config);
    await window.salvarNichoNoBanco(config);
};

window.salvarNichoNoBanco = async function(config) {
    carregar(true);
    try {
        await updateDoc(doc(db, "subsites", subsiteAtualId), { configFVM: config });
        alert("✅ Painel personalizado com sucesso!");
        document.getElementById('modal-nicho-fvm').style.display = 'none';
    } catch (e) {
        alert("Erro ao salvar a personalização: " + e.message);
    } finally {
        carregar(false);
    }
};

window.aplicarTraducaoFVM = function(config) {
    // 1. Traduzir os Cards
    if (document.getElementById('titulo-card-1')) document.getElementById('titulo-card-1').textContent = config.card1 || 'Projetos';
    if (document.getElementById('titulo-card-2')) document.getElementById('titulo-card-2').textContent = config.card2 || 'Catálogo';
    document.getElementById('titulo-card-3').textContent = config.card3 || 'Kits';
    document.getElementById('titulo-card-4').textContent = config.card4 || 'Orçamento';
    document.getElementById('titulo-lista-festas').textContent = config.card1 || 'Projetos';
    if (document.getElementById('btn-agendar-festa')) document.getElementById('btn-agendar-festa').textContent = `Novo(a) ${config.card1 || 'Projeto'}`;

    // Tradução do Card de Reunião
    const tituloReuniao = document.getElementById('titulo-card-reuniao');
    if (tituloReuniao) {
        if (config.nicho === 'alimentacao') tituloReuniao.textContent = 'Degustações';
        else if (config.nicho === 'servicos') tituloReuniao.textContent = 'Visitas Técnicas';
        else if (config.nicho === 'artesanato') tituloReuniao.textContent = 'Reuniões com Clientes';
        else tituloReuniao.textContent = 'Reuniões';
    }

    // 2. Traduzir os Modais (se não for festa)
    if (config.nicho !== 'festa') {
        document.getElementById('div-festa-cpf').style.display = 'none';
        document.getElementById('festa-cpf').required = false;
        document.getElementById('festa-cpf').value = "";

        document.getElementById('label-festa-tema').textContent = "O que ele pediu? (Descrição)";
        document.getElementById('label-festa-local').textContent = "Endereço de Entrega / Local";
        document.getElementById('label-festa-pecas').textContent = "Itens do Pedido (Selecione no Catálogo)";
        document.getElementById('btn-salvar-festa').textContent = "Salvar Pedido";

        document.getElementById('titulo-modal-kit').textContent = `Gerador de ${config.card3 || 'Combo'}`;
        document.getElementById('label-kit-nome').textContent = `Nome do ${config.card3 || 'Combo'}`;
        document.getElementById('label-kit-modelo').textContent = "O que vai incluso?";
        document.getElementById('label-orc-kit').textContent = `Selecione um(a) ${config.card3 || 'Combo'} cadastrado(a):`;

        const tituloOrc = document.getElementById('titulo-modal-orcamento');
        if (tituloOrc) tituloOrc.innerHTML = `<i data-lucide="sparkles" style="color: #8a2be2; width: 26px;"></i> ${config.card4 || 'Orçamento'}`;
        
        const textoAjudaOrc = document.getElementById('texto-ajuda-orcamento');
        if (textoAjudaOrc) textoAjudaOrc.innerHTML = `<i data-lucide="bot" style="width: 14px; vertical-align: middle; color: #8a2be2;"></i> O <strong>Neo Wave</strong> vai montar uma mensagem pronta com os dados reais do(a) ${config.card3 || 'item'} escolhido(a).`;
        const cardContratosTitulo = document.querySelector('#card-contratos h3');
        if (cardContratosTitulo) {
            if (config.nicho === 'servicos') {
                cardContratosTitulo.textContent = 'Ordens de Serviço';
            } else {
                cardContratosTitulo.textContent = 'Contratos';
            }
        }
        
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
};

window.resetarTraducaoFVM = function() {
    if (document.getElementById('titulo-card-1')) document.getElementById('titulo-card-1').textContent = 'Festas';
    if (document.getElementById('titulo-card-2')) document.getElementById('titulo-card-2').textContent = 'Catálogo';
    document.getElementById('titulo-card-3').textContent = 'Kits';
    document.getElementById('titulo-card-4').textContent = 'Orçamento Inteligente';
    document.getElementById('titulo-lista-festas').textContent = 'Próximas Festas';
    if (document.getElementById('btn-agendar-festa')) document.getElementById('btn-agendar-festa').textContent = 'Agendar Festa';

    const tituloReuniao = document.getElementById('titulo-card-reuniao');
    if (tituloReuniao) tituloReuniao.textContent = 'Reuniões';

    document.getElementById('div-festa-cpf').style.display = 'block';
    document.getElementById('festa-cpf').required = true;
    document.getElementById('label-festa-tema').textContent = "Tema (ou escolha um Kit salvo):";
    document.getElementById('label-festa-local').textContent = "Localização:";
    document.getElementById('label-festa-pecas').textContent = "Peças (Selecione no Catálogo):";
    document.getElementById('btn-salvar-festa').textContent = "Agendar";

    document.getElementById('titulo-modal-kit').textContent = "Gerador de Kit";
    document.getElementById('label-kit-nome').textContent = "Nome do Kit:";
    document.getElementById('label-kit-modelo').textContent = "Modelo do Kit:";
    document.getElementById('label-orc-kit').textContent = "Selecione um kit cadastrado:";

    const tituloOrcReset = document.getElementById('titulo-modal-orcamento');
    if (tituloOrcReset) tituloOrcReset.innerHTML = `<i data-lucide="sparkles" style="color: #8a2be2; width: 26px;"></i> Orçamento Inteligente`;
    
    const textoAjudaOrcReset = document.getElementById('texto-ajuda-orcamento');
    if (textoAjudaOrcReset) textoAjudaOrcReset.innerHTML = `<i data-lucide="bot" style="width: 14px; vertical-align: middle; color: #8a2be2;"></i> O <strong>Neo Wave</strong> vai montar uma mensagem pronta com os dados reais do kit escolhido.`;
};
// NEO FLUX MARKETPLACE - VITRINES, PESQUISA E SELETOR
(function iniciarMarketplaceCompleto(){
 const $=id=>document.getElementById(id);
 const campos={nome:'market-nome',descricao:'market-descricao',whatsapp:'market-whatsapp',cor:'market-cor',categoria:'market-categoria',logoUrl:'market-logo-url',capaUrl:'market-capa-url',segmento:'market-segmento'};
 const padrao={nome:'',descricao:'',whatsapp:'',cor:'#8a2be2',categoria:'',logoUrl:'',capaUrl:'',segmento:'neo',itens:[]};
 let itens=[],ambiente='neo',retorno='tela-subsite',perfilAberto=null;
 const fotosPendentes={logo:null,capa:null};
 const previewsLocais={logo:null,capa:null};
 const CLOUDINARY_CLOUD='ok1crp5r';
 const CLOUDINARY_PRESET='neoflux_marketplace';
 const tiposImagem=['image/jpeg','image/png','image/webp'];
 function validarImagem(file){
   if(!file)throw Error('Selecione uma imagem.');
   if(!tiposImagem.includes(file.type))throw Error('Use uma imagem JPG, PNG ou WebP.');
   if(file.size>20*1024*1024)throw Error('A imagem original deve ter no máximo 20 MB.');
 }
 async function comprimirImagem(file,tipo){
   validarImagem(file);
   const img=await createImageBitmap(file);
   try{
     const limite=tipo==='logo'?800:tipo==='capa'?1600:1400;
     const escala=Math.min(1,limite/Math.max(img.width,img.height));
     let largura=Math.max(1,Math.round(img.width*escala));
     let altura=Math.max(1,Math.round(img.height*escala));
     const formato=file.type==='image/png'?'image/webp':'image/jpeg';
     for(let tentativa=0;tentativa<6;tentativa++){
       const canvas=document.createElement('canvas');canvas.width=largura;canvas.height=altura;
       const ctx=canvas.getContext('2d');
       if(!ctx)throw Error('Seu navegador não conseguiu processar a imagem.');
       if(formato==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,largura,altura);}
       ctx.drawImage(img,0,0,largura,altura);
       const qualidade=Math.max(.5,.85-tentativa*.07);
       const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falha ao comprimir a imagem.')),formato,qualidade));
       if(blob.size<=5*1024*1024){
         const extensao=formato==='image/webp'?'webp':'jpg';
         return new File([blob],`neoflux-${Date.now()}.${extensao}`,{type:formato});
       }
       largura=Math.max(1,Math.round(largura*.8));
       altura=Math.max(1,Math.round(altura*.8));
     }
     throw Error('Não foi possível reduzir a imagem para menos de 5 MB.');
   }finally{img.close?.();}
 }
 async function enviarImagem(file,id,tipo){
   validarImagem(file);
   if(!auth.currentUser)throw Error('Faça login para enviar imagens.');
   await validarDono(id);
   const otimizada=await comprimirImagem(file,tipo);
   const form=new FormData();
   form.append('file',otimizada);
   form.append('upload_preset',CLOUDINARY_PRESET);
   const resposta=await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`,{method:'POST',body:form});
   const dados=await resposta.json().catch(()=>({}));
   if(!resposta.ok||!dados.secure_url)throw Error(dados.error?.message||'Falha ao enviar imagem ao Cloudinary.');
   return dados.secure_url;
 }
 function limparPreviews(){
   for(const k of ['logo','capa']){
     if(previewsLocais[k])URL.revokeObjectURL(previewsLocais[k]);
     previewsLocais[k]=null;fotosPendentes[k]=null;
     const campo=$(`market-${k}-file`);if(campo)campo.value='';
   }
 }
 for(const k of ['logo','capa']){
   $(`market-${k}-file`)?.addEventListener('change',e=>{
     try{
       const file=e.target.files[0];if(!file)return;
       validarImagem(file);
       if(previewsLocais[k])URL.revokeObjectURL(previewsLocais[k]);
       fotosPendentes[k]=file;
       previewsLocais[k]=URL.createObjectURL(file);
       $(`market-${k}-info`).textContent=`Selecionada: ${file.name} (será enviada ao salvar/publicar).`;
       preview();
     }catch(err){e.target.value='';alert(err.message)}
   });
 }
 const safeUrl=u=>{try{const v=new URL(u);return v.protocol==='https:'?v.href:''}catch{return ''}};
 const msg=t=>{if($('market-status'))$('market-status').textContent=t};
 const texto=(tag,valor)=>{const el=document.createElement(tag);el.textContent=valor;return el};
 const escolha=(seg)=>{ambiente=seg==='fvm'?'fvm':'neo';$('market-choice-atual').textContent=ambiente==='fvm'?'FVM Marketplace':'Neo Flux Marketplace';$('market-search-title').textContent=ambiente==='fvm'?'FVM Marketplace':'Neo Flux Marketplace';document.querySelectorAll('.market-wave').forEach(e=>e.hidden=true);};
 const formulario=()=>{const d={};Object.entries(campos).forEach(([k,id])=>d[k]=$(id).value.trim());d.whatsapp=d.whatsapp.replace(/\D/g,'');d.itens=itens.map(x=>({...x}));return d};
 const aplicar=d=>{limparPreviews();Object.entries(campos).forEach(([k,id])=>$(id).value=d[k]||padrao[k]);itens=Array.isArray(d.itens)?d.itens.slice(0,60):[];desenharItens();preview()};
 function desenharItens(){const area=$('market-itens-editor');area.replaceChildren();itens.forEach((it,i)=>{const r=document.createElement('div');r.className='market-item-linha';r.append(texto('span',`${it.tipo==='portfolio'?'Portfólio':'Anúncio'}: ${it.nome}`));const b=texto('button','Excluir');b.type='button';b.onclick=()=>{itens.splice(i,1);desenharItens();preview();msg('Alterações não salvas.')};r.append(b);area.append(r)})}
 function preview(){const d=formulario();$('market-preview-nome').textContent=d.nome||'Minha empresa';$('market-preview-descricao').textContent=d.descricao||'Seu portfólio e seus produtos aparecerão aqui.';const capa=document.querySelector('.market-preview-capa');if(capa){capa.style.backgroundImage=(previewsLocais.capa||safeUrl(d.capaUrl))?`url("${previewsLocais.capa||safeUrl(d.capaUrl)}")`:`linear-gradient(125deg,#00d2ff,${d.cor})`;capa.style.backgroundSize='cover';}const logo=$('market-preview-logo');logo.replaceChildren();if(previewsLocais.logo||safeUrl(d.logoUrl)){const img=document.createElement('img');img.src=previewsLocais.logo||safeUrl(d.logoUrl);img.alt='Logo';logo.append(img)}else logo.append(texto('span','🏬'));$('market-preview-contato').textContent=d.whatsapp?'WhatsApp configurado (prévia)':'WhatsApp (prévia)';const a=$('market-preview-itens');a.replaceChildren();itens.forEach(it=>{const c=document.createElement('div');c.className='market-mini-item';if(safeUrl(it.foto)){const im=document.createElement('img');im.src=safeUrl(it.foto);im.alt='';c.append(im)}c.append(texto('strong',it.nome));if(it.preco!==null)c.append(texto('small',`R$ ${Number(it.preco).toFixed(2)}`));a.append(c)});if(!itens.length)a.append(texto('p','Adicione seus produtos e trabalhos.'))}
 async function validarDono(id){if(!auth.currentUser||!id)throw Error('Entre na sua conta e abra um subsite.');const s=await getDoc(doc(db,'subsites',id));if(!s.exists()||s.data().idDono!==auth.currentUser.uid)throw Error('Subsite não pertence à sua conta.')}
 async function abrirEditor(){const id=subsiteAtualId;if(!id)return alert('Abra primeiro um subsite.');retorno='tela-subsite';mostrarTela('tela-marketplace');aplicar({...padrao,nome:$('nome-do-subsite').textContent});msg('Carregando...');try{await validarDono(id);const s=await getDoc(doc(db,'marketplaceRascunhos',id));if(id!==subsiteAtualId)return;if(s.exists())aplicar({...padrao,...s.data()});msg(s.exists()?'Dados carregados.':'Nova vitrine.');}catch(e){msg('Erro: '+e.message)}}
 async function salvar(publicar=false){
   const id=subsiteAtualId,d=formulario();
   if(!d.nome)return alert('Informe o nome da empresa.');
   if(d.whatsapp&&(d.whatsapp.length<10||d.whatsapp.length>15))return alert('Confira o WhatsApp.');
   if(d.itens.length>60)return alert('Limite técnico de 60 itens por vitrine.');
   if([d.logoUrl,d.capaUrl,...d.itens.map(x=>x.foto)].some(u=>u&&!safeUrl(u)))return alert('Há uma imagem com endereço inválido.');
   const b=publicar?$('market-publicar'):$('btn-market-salvar');
   b.disabled=true;$('market-publicar').disabled=true;$('btn-market-salvar').disabled=true;
   msg('Salvando imagens e dados...');
   try{
     await validarDono(id);
     for(const [tipo,chave] of [['logo','logoUrl'],['capa','capaUrl']]){
       if(fotosPendentes[tipo]){
         d[chave]=await enviarImagem(fotosPendentes[tipo],id,tipo);
         $(campos[chave]).value=d[chave];
       }
     }
     const base={...d,idSubsite:id,idDono:auth.currentUser.uid,atualizadoEm:new Date()};
     await setDoc(doc(db,'marketplaceRascunhos',id),base,{merge:true});
     if(publicar){
       await setDoc(doc(db,'marketplacePublicos',id),{...base,publicado:true},{merge:false});
       msg('Vitrine publicada! Ela já pode aparecer na pesquisa.');
     }else msg('Rascunho salvo. Para atualizar a vitrine pública, clique em Publicar.');
     limparPreviews();preview();
   }catch(e){console.error(e);msg('Erro ao salvar: '+e.message)}
   finally{b.disabled=false;$('market-publicar').disabled=false;$('btn-market-salvar').disabled=false}
 }async function despublicar(){if(!confirm('Retirar sua vitrine da pesquisa pública?'))return;try{await validarDono(subsiteAtualId);await deleteDoc(doc(db,'marketplacePublicos',subsiteAtualId));msg('Vitrine retirada do ar. Rascunho preservado.')}catch(e){msg('Erro: '+e.message)}}
 
 let categoriaMarketAtiva='Todos';
 document.querySelectorAll('[data-market-categoria]').forEach(botao=>botao.addEventListener('click',()=>{
   categoriaMarketAtiva=botao.dataset.marketCategoria;
   document.querySelectorAll('[data-market-categoria]').forEach(b=>b.classList.toggle('ativo',b===botao));
   const mais=document.getElementById('market-categoria-mais');if(mais)mais.value='';buscar();
 }));
 document.getElementById('market-categoria-mais')?.addEventListener('change',e=>{
   if(!e.target.value)return;
   categoriaMarketAtiva=e.target.value;
   document.querySelectorAll('[data-market-categoria]').forEach(b=>b.classList.remove('ativo'));buscar();
 });
 async function buscar(){
   mostrarTela('tela-market-busca');$('market-search-results').replaceChildren();$('market-search-status').textContent='Buscando vitrines...';
   try{
     const s=await getDocs(query(collection(db,'marketplacePublicos'),where('segmento','==',ambiente)));
     const termo=$('market-search-input').value.toLocaleLowerCase('pt-BR').trim();
     let lista=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>[x.nome,x.categoria,x.cidade,x.bairro,x.descricao,...(x.itens||[]).map(i=>i.nome)].join(' ').toLocaleLowerCase('pt-BR').includes(termo));
     
     if(categoriaMarketAtiva!=='Todos')lista=lista.filter(x=>(x.categoria||'').toLocaleLowerCase('pt-BR').includes(categoriaMarketAtiva.toLocaleLowerCase('pt-BR')));

     // 🔹 ORDENAÇÃO BOOSTER: patrocinados primeiro, expira sem rotina de limpeza
     const agora=Date.now();
     lista.sort((a,b)=>{
       const aBoost=(a.boosterAte?.toMillis?.()||0)>agora?1:0;
       const bBoost=(b.boosterAte?.toMillis?.()||0)>agora?1:0;
       if(aBoost!==bBoost)return bBoost-aBoost;
       return (b.boosterAte?.toMillis?.()||0)-(a.boosterAte?.toMillis?.()||0);
     });
     
     lista=lista.slice(0,80);
     $('market-search-status').textContent=`${lista.length} vitrine(s) encontrada(s).`;
     lista.forEach(x=>{
       const c=document.createElement('article');c.className='market-resultado market-vitrine-card';
       const capa=document.createElement('div');capa.className='market-card-capa';
       if(safeUrl(x.capaUrl)) capa.style.backgroundImage=`url("${safeUrl(x.capaUrl)}")`;
       c.append(capa);
       const corpo=document.createElement('div');corpo.className='market-card-corpo';
       const logo=document.createElement('div');logo.className='market-card-logo';
       if(safeUrl(x.logoUrl)){const img=document.createElement('img');img.src=safeUrl(x.logoUrl);img.alt=`Logo de ${x.nome||'empresa'}`;logo.append(img)}
       else logo.textContent='🏬';
       corpo.append(logo);
       const topo=document.createElement('div');topo.className='market-card-topo';
       topo.append(texto('h3',x.nome||'Empresa'),texto('p',x.categoria||'Empresa'));
       corpo.append(topo);
       const detalhes=texto('small',(x.boosterAte?.toMillis?.()>Date.now()?'🚀 Patrocinado · ':'')+'Sem avaliações');
       corpo.append(detalhes);
       const rodape=document.createElement('div');rodape.className='market-card-rodape';
       rodape.append(texto('span',x.cidade?[`♧ ${x.cidade}`,x.uf||x.estado].filter(Boolean).join(' - '):'Localização não informada'));
       const b=texto('button','Ver vitrine →');b.type='button';b.onclick=()=>abrirPerfil(x);rodape.append(b);corpo.append(rodape);
       c.append(corpo);
       $('market-search-results').append(c);
     });
   }catch(e){$('market-search-status').textContent='Não foi possível pesquisar: '+e.message}
 }

 // 🔹 FUNÇÃO ABRIR PERFIL (CORRIGIDA E BONITA)
 function abrirPerfil(x){
   perfilAberto=x;
   mostrarTela('tela-market-perfil');
   const a=$('market-perfil-conteudo');
   a.replaceChildren(); // Limpa

   // 1. Capa (Banner)
   const capa=document.createElement('div');
   capa.className='market-perfil-capa';
   capa.style.background = safeUrl(x.capaUrl) ? `url("${safeUrl(x.capaUrl)}") center/cover` : `linear-gradient(125deg,#00d2ff,${x.cor||'#8a2be2'})`;
   a.append(capa);

   // 2. Logo da Empresa (Sobreposto)
   const logo=document.createElement('div');
   logo.className='market-perfil-logo';
   if(safeUrl(x.logoUrl)){
       const img=document.createElement('img');
       img.src=safeUrl(x.logoUrl);
       img.alt='Logo';
       logo.append(img);
   } else {
       const span=document.createElement('span');
       span.textContent='🏬';
       logo.append(span);
   }
   a.append(logo);

   // 3. Nome e Categoria
   a.append(texto('h1',x.nome||'Empresa'));
   
   const cat = texto('p', x.categoria || 'Categoria não informada');
   cat.style.color = '#00d2ff';
   cat.style.fontWeight = 'bold';
   a.append(cat);

   // 4. Descrição
   a.append(texto('p',x.descricao||'Sem descrição.'));

   // 5. Avaliações (Placeholder)
   a.append(texto('p','Nova empresa · Sem avaliações'));

   // 6. WhatsApp
   if(x.whatsapp){
       const w=texto('a','Falar pelo WhatsApp');
       w.href=`https://wa.me/${String(x.whatsapp).replace(/\D/g,'')}`;
       w.target='_blank';
       w.rel='noopener noreferrer';
       a.append(w);
   }

   // 7. Título do Portfólio
   a.append(texto('h2','Portfólio e anúncios'));

   // 8. Grid de Itens
   const grid=document.createElement('div');
   grid.className='market-resultados';
   
   if(!x.itens || x.itens.length === 0) {
       const p = texto('p', 'Nenhum item publicado ainda.');
       p.style.padding = '20px';
       p.style.color = '#888';
       grid.append(p);
   } else {
       x.itens.forEach(it=>{
           const c=document.createElement('article');
           c.className='market-resultado';
           if(safeUrl(it.foto)){
               const img=document.createElement('img');
               img.src=safeUrl(it.foto);
               img.alt='';
               c.append(img);
           }
           const content=document.createElement('div');
           content.style.display = 'flex';
           content.style.flexDirection = 'column';
           content.style.gap = '5px';
           content.style.height = '100%';
           
           content.append(texto('h3',it.nome));
           content.append(texto('p',it.tipo==='portfolio'?'Portfólio':'Produto / Serviço'));
           
           if(it.preco!==null && it.preco!==undefined) {
               content.append(texto('strong',`R$ ${Number(it.preco).toFixed(2).replace('.', ',')}`));
           }
           
           c.append(content);
           grid.append(c);
       });
   }
   a.append(grid);

   // 9. Mostrar botão de Impulsionar apenas para o dono
   const btnBooster = document.getElementById('market-solicitar-booster');
   if(btnBooster) {
       if(auth.currentUser && auth.currentUser.uid === x.idDono) {
           btnBooster.style.display = 'inline-block';
       } else {
           btnBooster.style.display = 'none';
       }
   }
 }

async function abrirVitrinePorLink() {
  const parametros = new URLSearchParams(window.location.search);
  const id = parametros.get("vitrine");

  if (!id) return;

  try {
    const snap = await getDoc(doc(db, "marketplacePublicos", id));

    if (!snap.exists() || snap.data().publicado !== true) {
      alert("Esta vitrine não está disponível.");
      return;
    }

    const vitrine = { id: snap.id, ...snap.data() };

    retorno = "tela-boas-vindas";
    escolha(vitrine.segmento);
    abrirPerfil(vitrine);

  } catch (erro) {
    console.error("Erro ao abrir vitrine:", erro);
    alert("Não foi possível abrir esta vitrine.");
  }
}



if (new URLSearchParams(window.location.search).has("vitrine")) {
  abrirVitrinePorLink();
}

 $('btn-abrir-marketplace')?.addEventListener('click',abrirEditor);
 $('btn-market-explorar')?.addEventListener('click',()=>{retorno='tela-subsite';escolha('neo');buscar()});
 $('btn-market-publico')?.addEventListener('click',()=>{retorno='tela-boas-vindas';escolha('neo');buscar()});
 $('btn-voltar-marketplace')?.addEventListener('click',()=>mostrarTela('tela-subsite'));
 $('market-voltar-busca')?.addEventListener('click',()=>mostrarTela(retorno));
 $('market-perfil-voltar')?.addEventListener('click',buscar);
 $('market-escolher')?.addEventListener('click',()=>{$('market-wave').hidden=!$('market-wave').hidden});
 $('market-escolher-busca')?.addEventListener('click',()=>{$('market-wave-busca').hidden=!$('market-wave-busca').hidden});
 document.querySelectorAll('[data-market-choice]').forEach(b=>b.addEventListener('click',()=>{escolha(b.dataset.marketChoice);if($('tela-market-busca').classList.contains('ativa'))buscar();else $('market-segmento').value=ambiente}));
 $('market-search-button')?.addEventListener('click',buscar);
 $('market-search-input')?.addEventListener('keydown',e=>{if(e.key==='Enter')buscar()});
 $('market-item-add')?.addEventListener('click',async()=>{
   const nome=$('market-item-nome').value.trim(),file=$('market-item-foto').files[0],preco=$('market-item-preco').value;
   if(!nome)return alert('Digite o título do item.');
   if(itens.length>=60)return alert('Limite técnico atingido.');
   const botao=$('market-item-add');botao.disabled=true;
   try{
     let foto='';
     if(file){msg('Enviando foto do item...');foto=await enviarImagem(file,subsiteAtualId,'itens')}
     itens.push({tipo:$('market-item-tipo').value,nome,foto,preco:preco===''?null:Number(preco)});
     $('market-item-nome').value='';$('market-item-foto').value='';$('market-item-preco').value='';
     desenharItens();preview();msg('Item adicionado. Salve ou publique para confirmar.');
   }catch(e){console.error(e);msg('Erro ao enviar foto: '+e.message)}
   finally{botao.disabled=false}
 });$('btn-market-salvar')?.addEventListener('click',()=>salvar(false));$('market-publicar')?.addEventListener('click',()=>salvar(true));$('market-despublicar')?.addEventListener('click',despublicar);
 Object.values(campos).forEach(id=>$(id)?.addEventListener('input',()=>{preview();msg('Alterações não salvas.')}));
 $('market-denunciar')?.addEventListener('click',async()=>{if(!perfilAberto)return;if(!auth.currentUser)return alert('Entre na sua conta para enviar uma denúncia.');const motivo=prompt('Descreva o motivo da denúncia (mínimo 10 caracteres):');if(!motivo)return;if(motivo.trim().length<10)return alert('Descreva melhor a denúncia.');try{await addDoc(collection(db,'marketplaceDenuncias'),{idVitrine:perfilAberto.id,motivo:motivo.trim().slice(0,1000),idAutor:auth.currentUser?.uid||null,criadoEm:new Date(),status:'pendente'});alert('Denúncia enviada para análise.')}catch(e){alert('Erro ao denunciar: '+e.message)}});
})();

// NEO FLUX BOOSTER + MODERAÇÃO (Pix via QR existente ./qrcode.png, 14 dias)
(function iniciarBoosterModeracao(){
 const $=id=>document.getElementById(id);

 // 🔹 Abre o modal com o QR Code existente (./qrcode.png) — NÃO cria outro QR.
 async function abrirModalBooster(){
   if(!auth.currentUser)return alert('Entre na sua conta para solicitar o Booster.');
   const id=subsiteAtualId;
   if(!id)return alert('Abra seu subsite e publique uma vitrine antes de solicitar.');
   const sub=await getDoc(doc(db,'subsites',id));
   if(!sub.exists()||sub.data().idDono!==auth.currentUser.uid)return alert('Você só pode impulsionar a sua vitrine.');
   const pub=await getDoc(doc(db,'marketplacePublicos',id));
   if(!pub.exists())return alert('Publique sua vitrine primeiro.');

   const modal=document.getElementById('modal-booster-pix');
   const msg=document.getElementById('booster-status-msg');
   if(msg)msg.textContent='';
   atualizarPlanoBooster();
   const img=document.getElementById('img-qrcode-booster');
   if(img)img.src=`./qrcode.png?t=${Date.now()}`; // reutiliza o arquivo existente
   if(modal)modal.style.display='flex';
   if(typeof lucide!=='undefined')lucide.createIcons();
 }

 // 🔹 Registra a solicitação APENAS como pendente. NÃO aprova nada.
 async function registrarPagamentoBooster(){
   if(!auth.currentUser)return;
   const btn=document.getElementById('btn-booster-ja-paguei');
   const msg=document.getElementById('booster-status-msg');
   const id=subsiteAtualId;
   if(!id)return alert('Abra seu subsite novamente.');
   const nomePagamento=document.getElementById('booster-nome-pagador')?.value.trim();
   const dataPagamento=document.getElementById('booster-data-pagamento')?.value;
   if(!nomePagamento||!dataPagamento)return alert('Informe o nome usado no pagamento e a data.');
   const planos={silver:{nome:'Destaque Silver',valorCentavos:1999,dias:7,impressoesDia:20},gold:{nome:'Destaque Gold',valorCentavos:3999,dias:20,impressoesDia:90},diamond:{nome:'Destaque Platinum',valorCentavos:6999,dias:30,impressoesDia:200}};
   const plano=planos[document.getElementById('booster-plano')?.value||'silver'];
   if(!plano)return alert('Selecione um plano Booster válido.');
   if(btn)btn.disabled=true;
   if(msg)msg.textContent='Registrando solicitação...';
   try{
     // Não consultar/listar pedidos antes de criar: essa consulta exige permissão
     // de listagem na coleção e era a causa provável do erro de permissões.
     // A regra Firestore abaixo valida a propriedade da vitrine no servidor.

     const subSnap=await getDoc(doc(db,'subsites',id));
     const pubSnap=await getDoc(doc(db,'marketplacePublicos',id));
     const nomeCliente=auth.currentUser.displayName||auth.currentUser.email||'';
     const nomeVitrine=pubSnap.exists()?(pubSnap.data().nome||subSnap.data()?.titulo||''):(subSnap.data()?.titulo||'');

     const r=await addDoc(collection(db,'marketplaceBoosterPedidos'),{
       idSubsite:id,
       idDono:auth.currentUser.uid,
       nomeCliente:nomeCliente,
       nomeVitrine:nomeVitrine,
       plano:plano.nome,
       valorCentavos:plano.valorCentavos,
       dias:plano.dias,
       impressoesDia:plano.impressoesDia,
       nomePagador:nomePagamento,
       dataPagamento,
       status:'pendente',
       criadoEm:new Date()
     });
     if(msg)msg.textContent='✅ Solicitação registrada! O destaque será ativado após o administrador confirmar o Pix.';
     alert('Solicitação '+r.id+' registrada!\n\nO administrador vai conferir o Pix manualmente. Você receberá os benefícios do plano após a aprovação.');
     setTimeout(()=>{const m=document.getElementById('modal-booster-pix'); if(m)m.style.display='none';},1200);
   }catch(e){
     console.error('[Booster] Falha ao registrar solicitação:', e);
     if(msg)msg.textContent = e?.code === 'permission-denied'
       ? 'O Firebase bloqueou o envio. Confira se as regras marketplaceBoosterPedidos foram publicadas e se você é dono desta vitrine.'
       : 'Erro ao registrar solicitação: '+(e?.message||'erro desconhecido');
   }finally{
     if(btn)btn.disabled=false;
   }
 }

 function atualizarPlanoBooster(){
   const sel=document.getElementById('booster-plano'); if(!sel)return;
   const p={silver:{valor:'R$ 19,99',dias:7,imp:20},gold:{valor:'R$ 39,99',dias:20,imp:90},diamond:{valor:'R$ 69,99',dias:30,imp:200}}[sel.value||'silver'];
   const valor=document.getElementById('booster-valor');if(valor)valor.textContent=p.valor;
   const beneficios=document.getElementById('booster-beneficios');if(beneficios)beneficios.innerHTML=`<li>${p.dias} dias na vitrine Booster</li><li>Aparecer ${p.imp}x por dia</li><li>Selo Booster</li><li>Vitrine Rainbow que muda de cor</li>`;
 }
 document.getElementById('booster-plano')?.addEventListener('change',atualizarPlanoBooster);

 // 🔹 Expor globalmente (para o botão do card do subsite)
 window.abrirModalBooster = abrirModalBooster;
 window.registrarPagamentoBooster = registrarPagamentoBooster;

 // 🔹 Handlers — inclui o novo botão do card do subsite
 $('market-solicitar-booster')?.addEventListener('click',abrirModalBooster);
 $('btn-solicitar-booster-card')?.addEventListener('click',abrirModalBooster);
 document.getElementById('btn-booster-ja-paguei')?.addEventListener('click',registrarPagamentoBooster);
 document.getElementById('btn-fechar-modal-booster')?.addEventListener('click',()=>{document.getElementById('modal-booster-pix').style.display='none';});
 document.getElementById('btn-fechar-modal-booster-footer')?.addEventListener('click',()=>{document.getElementById('modal-booster-pix').style.display='none';});


})();

// =====================================================
// CATÁLOGO: CADASTRO, BAIXA MANUAL E QR (PRO+)
// Quantidade = estoque disponível. Controle QR/Manual avulso
// separado das devoluções de festas já existentes.
// =====================================================
const neoQRPlanos = new Set(['pro','elite','elite_premium','fvm_pro','fvm_elite','fvm_elite_premium']);
const neoEl = id => document.getElementById(id);
const neoInteiro = v => Number.isInteger(Number(v)) ? Number(v) : NaN;
const neoTexto = v => String(v ?? '').trim();
const neoSeguro = s => neoTexto(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let neoLeitor = null;
let neoPecaLida = null;
let neoLeituraPausada = false;
let neoOperando = false;

function configurarAcessoQR() {
    const permitido = neoQRPlanos.has(planoAtual);
    if (neoEl('neo-qr-area')) neoEl('neo-qr-area').hidden = !permitido;
    if (neoEl('neo-qr-bloqueio')) neoEl('neo-qr-bloqueio').hidden = permitido;
}

async function carregarCatalogo() {
    const lista = neoEl('lista-catalogo');
    if (!lista || !subsiteAtualId) return;
    lista.textContent = 'Carregando...';
    try {
        const snap = await getDocs(query(collection(db, 'catalogo'), where('idSubsite', '==', subsiteAtualId)));
        const itens = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        const soma = campo => itens.reduce((t,p) => t + Math.max(0, Number(p[campo]) || 0), 0);
        if (neoEl('estoque-kpi-total')) neoEl('estoque-kpi-total').textContent = itens.reduce((t,p)=>t+(Number(p.quantidadeTotal ?? p.quantidade)||0),0);
        if (neoEl('estoque-kpi-disponiveis')) neoEl('estoque-kpi-disponiveis').textContent = soma('quantidade');
        if (neoEl('estoque-kpi-reservados')) neoEl('estoque-kpi-reservados').textContent = soma('quantidadeReservada');
        if (neoEl('estoque-kpi-circulacao')) neoEl('estoque-kpi-circulacao').textContent = soma('quantidadeCirculacao');
        const termo = neoTexto(neoEl('estoque-busca')?.value).toLowerCase();
        const filtrados = itens.filter(p => [p.nome,p.sku,p.codigoBarras,p.categoria,p.subcategoria].some(v => String(v||'').toLowerCase().includes(termo)));
        lista.replaceChildren();
        if (!filtrados.length) { lista.textContent = itens.length ? 'Nenhum item corresponde à busca.' : 'Nenhuma peça cadastrada.'; return; }
        filtrados.forEach(p => {
            const li = document.createElement('li');
            li.style.cssText='padding:13px;border:1px solid #333;border-radius:10px;margin:8px 0;background:#191919;color:white;';
            const disponivel = Number(p.quantidade)||0;
            const fotos = Array.isArray(p.fotos) ? p.fotos : (p.foto ? [p.foto] : []);
            li.innerHTML = `<strong>${neoSeguro(p.nome)}</strong> <small style="color:#aaa">${neoSeguro(p.categoria||'Sem categoria')}${p.subcategoria?' / '+neoSeguro(p.subcategoria):''}</small><div style="color:#00d2ff;margin:6px 0">Disponíveis: ${disponivel} · Reservados: ${Number(p.quantidadeReservada)||0} · Em circulação: ${Number(p.quantidadeCirculacao)||0}</div><small style="color:#aaa;display:block">SKU: ${neoSeguro(p.sku||'—')} · Código de barras: ${neoSeguro(p.codigoBarras||'—')} · Estado: ${neoSeguro(p.estadoConservacao||'bom')}</small><small style="color:#aaa;display:block">Local: ${neoSeguro(p.localizacao||'Não informado')} · Fotos cadastradas: ${fotos.length} · Locações: ${(Array.isArray(p.historicoLocacoes)?p.historicoLocacoes:[]).length} · Manutenções: ${(Array.isArray(p.historicoManutencao)?p.historicoManutencao:[]).length}</small>`;
            const acoes=document.createElement('div'); acoes.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
            const btn=document.createElement('button'); btn.type='button'; btn.textContent='Selecionar para movimentação'; btn.className='botao-principal'; btn.style.cssText='width:auto;padding:8px 12px'; btn.addEventListener('click',()=>neoSelecionarPeca(p.id,p)); acoes.appendChild(btn);
            if (neoQRPlanos.has(planoAtual)) { const qr=document.createElement('button'); qr.type='button'; qr.textContent='Gerar QR do modelo'; qr.style.cssText='padding:8px 12px;background:#44216b;color:white;border:0;border-radius:6px;cursor:pointer'; qr.addEventListener('click',()=>neoMostrarQR(p.id,p.nome)); acoes.appendChild(qr); }
            const hist=document.createElement('button'); hist.type='button'; hist.textContent='Registrar manutenção'; hist.style.cssText='padding:8px 12px;background:#30333b;color:white;border:0;border-radius:6px;cursor:pointer'; hist.addEventListener('click',async()=>{const detalhe=prompt('Descreva a manutenção realizada ou necessária:');if(!detalhe)return;try{await updateDoc(doc(db,'catalogo',p.id),{historicoManutencao:[...(Array.isArray(p.historicoManutencao)?p.historicoManutencao:[]),{descricao:detalhe,data:new Date()}],estadoConservacao:'manutencao'});await carregarCatalogo();}catch(e){alert('Não foi possível registrar: '+e.message);}}); acoes.appendChild(hist);
            li.appendChild(acoes); lista.appendChild(li);
        });
    } catch(e) { console.error(e); lista.textContent='Erro ao carregar catálogo: '+e.message; }
}

function neoSelecionarPeca(id, p) {
    neoPecaLida = {id,nome:p.nome};
    neoEl('neo-peca-selecionada').textContent = `Peça: ${p.nome} | disponíveis: ${neoInteiro(p.quantidade)||0}`;
    neoEl('neo-qtd').value=1;
    neoEl('neo-card-movimento').hidden=false;
}

neoEl('btn-add-item')?.addEventListener('click',async()=>{
    const valor = id => neoTexto(neoEl(id)?.value);
    const nome=valor('cat-nome'), categoria=valor('cat-categoria');
    const qtd=neoInteiro(neoEl('cat-quantidade')?.value);
    const reservada=neoInteiro(neoEl('cat-quantidade-reservada')?.value||0);
    const circulacao=neoInteiro(neoEl('cat-quantidade-circulacao')?.value||0);
    const custo=Number(neoEl('cat-preco-custo')?.value||0), loc=Number(neoEl('cat-preco-locacao')?.value||0), rep=Number(neoEl('cat-preco-reposicao')?.value||0);
    if(!subsiteAtualId || !nome || !categoria || !Number.isInteger(qtd) || qtd<0 || !Number.isInteger(reservada) || reservada<0 || !Number.isInteger(circulacao) || circulacao<0 || reservada+circulacao>qtd || [custo,loc,rep].some(v=>!Number.isFinite(v)||v<0)) return alert('Confira nome, categoria, quantidades e valores. Reservados + em circulação não podem superar o total.');
    const fotos=valor('cat-fotos-urls').split('\n').map(v=>v.trim()).filter(v=>/^https?:\/\//i.test(v));
    const bot=neoEl('btn-add-item'); bot.disabled=true;
    try {
        await neoFestasExigirLimite('produtos');
        await addDoc(collection(db,'catalogo'),{idSubsite:subsiteAtualId,nome,descricao:valor('cat-descricao'),sku:valor('cat-sku'),codigoBarras:valor('cat-codigo-barras'),categoria,subcategoria:valor('cat-subcategoria'),fotos,custoAquisicao:custo,precoLocacao:loc,precoReposicao:rep,quantidadeTotal:qtd,quantidade:qtd-reservada-circulacao,quantidadeReservada:reservada,quantidadeCirculacao:circulacao,localizacao:valor('cat-localizacao'),estadoConservacao:valor('cat-estado')||'bom',historicoLocacoes:[],historicoManutencao:[],saidasControle:0,criadoEm:new Date()});
        ['cat-nome','cat-sku','cat-codigo-barras','cat-categoria','cat-subcategoria','cat-quantidade','cat-quantidade-reservada','cat-quantidade-circulacao','cat-preco-custo','cat-preco-locacao','cat-preco-reposicao','cat-localizacao','cat-descricao','cat-fotos-urls'].forEach(id=>{if(neoEl(id))neoEl(id).value='';});
        if(neoEl('cat-estado'))neoEl('cat-estado').value='bom';
        await carregarCatalogo(); await carregarPecasNoSelect(); alert('Item cadastrado no estoque!');
    } catch(e){alert('Erro ao cadastrar: '+e.message);} finally{bot.disabled=false;}
});

neoEl('estoque-busca')?.addEventListener('input',carregarCatalogo);
neoEl('btn-abrir-estoque')?.addEventListener('click',()=>{neoEl('modal-catalogo').style.display='flex';carregarCatalogo();configurarAcessoQR();});

neoEl('btn-fechar-modal-catalogo')?.addEventListener('click',async()=>{
    await neoPararLeitor(); neoEl('modal-catalogo').style.display='none';
});
neoEl('neo-cancelar')?.addEventListener('click',()=>{
    neoEl('neo-card-movimento').hidden=true;
    neoPecaLida=null;
    neoLeituraPausada=false;
    if(neoLeitor) neoLeitor.resume();
});
neoEl('neo-confirmar')?.addEventListener('click',async()=>{
    if(neoOperando || !neoPecaLida) return;
    const qtd=neoInteiro(neoEl('neo-qtd').value);
    const modo=neoEl('neo-modo').value;
    if(!Number.isInteger(qtd)||qtd<1) return alert('Quantidade inválida.');
    neoOperando=true; neoEl('neo-confirmar').disabled=true;
    try {
        const id=neoPecaLida.id;
        const ref=doc(db,'catalogo',id);
        await runTransaction(db,async t=>{
            const s=await t.get(ref);
            if(!s.exists() || s.data().idSubsite!==subsiteAtualId) throw Error('Peça não pertence a este catálogo.');
            const atual=neoInteiro(s.data().quantidade)||0;
            const pendentes=neoInteiro(s.data().saidasControle)||0;
            if(modo==='saida' && qtd>atual) throw Error('Estoque disponível insuficiente.');
            if(modo==='devolucao' && qtd>pendentes) throw Error('Devolução maior que as saídas registradas neste controle.');
            t.update(ref,{quantidade:atual+(modo==='saida'?-qtd:qtd),saidasControle:pendentes+(modo==='saida'?qtd:-qtd)});
        });
        neoEl('neo-card-movimento').hidden=true;
        neoPecaLida=null;
        await carregarCatalogo();
        alert('Movimentação confirmada!');
        neoLeituraPausada=false;
        if(neoLeitor) neoLeitor.resume();
    }catch(e){alert('Não foi possível movimentar: '+e.message);}
    finally {neoOperando=false;neoEl('neo-confirmar').disabled=false;}
});

function neoMostrarQR(id,nome){
    if(!neoQRPlanos.has(planoAtual)) return;
    const payload=`NEOFLUX:${subsiteAtualId}:${id}`;
    neoEl('neo-qr-titulo').textContent=`QR do modelo: ${nome}`;
    const alvo=neoEl('neo-qr-imagem'); alvo.replaceChildren();
    if(typeof QRCode==='undefined') return alert('Biblioteca de QR Code não carregou.');
    new QRCode(alvo,{text:payload,width:190,height:190,colorDark:'#000000',colorLight:'#ffffff'});
    neoEl('neo-qr-etiqueta').hidden=false;
}

async function neoPararLeitor(){
    if(neoLeitor){try{await neoLeitor.stop();}catch(e){console.warn(e);}try{neoLeitor.clear();}catch(e){} neoLeitor=null;}
    neoEl('neo-camera-box').hidden=true;
    neoLeituraPausada=false;
}
neoEl('neo-abrir-camera')?.addEventListener('click',async()=>{
    if(!neoQRPlanos.has(planoAtual)) return alert('Leitor QR disponível no Pro ou superior.');
    if(typeof Html5Qrcode==='undefined') return alert('Biblioteca de câmera indisponível.');
    if(neoLeitor) return;
    neoEl('neo-camera-box').hidden=false;
    try {
        neoLeitor=new Html5Qrcode('neo-camera');
        await neoLeitor.start({facingMode:'environment'},{fps:10,qrbox:{width:230,height:230}},async codigo=>{
            if(neoLeituraPausada) return;
            const [marca,sub,id]=codigo.split(':');
            if(marca!=='NEOFLUX'||sub!==subsiteAtualId||!id) return;
            neoLeituraPausada=true;
            try {
                neoLeitor.pause(true);
                const s=await getDoc(doc(db,'catalogo',id));
                if(!s.exists()||s.data().idSubsite!==subsiteAtualId) throw Error('Peça não encontrada.');
                neoSelecionarPeca(id,s.data());
            }catch(e){alert(e.message);neoLeituraPausada=false;if(neoLeitor)neoLeitor.resume();}
        },()=>{});
    }catch(e){alert('Não foi possível abrir a câmera: '+e.message);await neoPararLeitor();}
});
neoEl('neo-parar-camera')?.addEventListener('click',neoPararLeitor);
neoEl('neo-ajuda-geral')?.addEventListener('click',()=>alert('Ajuda Neo: use Festas para reservas, Catálogo para cadastrar peças e controlar estoque, Kits para conjuntos, e os demais cards para as funções do seu plano. No Catálogo, a baixa manual está disponível em todos os planos; o leitor QR está disponível no Pro ou superior.'));
neoEl('neo-ajuda-catalogo')?.addEventListener('click',()=>alert('Ajuda Neo — Catálogo: cadastre nome, categoria e quantidade antes de movimentar. Selecione a peça, escolha Saída ou Devolução, informe a quantidade e confirme. No Pro ou superior, gere um QR por modelo, escaneie com a câmera e confirme no mesmo card. Este controle avulso não substitui a devolução vinculada às festas.'));

document.getElementById("btn-abrir-fvm")?.addEventListener("click", () => {
    const modal = document.getElementById("modal-fvm");

    if (!modal) {
        console.error("Modal FVM não encontrado!");
        return;
    }

    modal.style.display = "flex";
    console.log(" Modal FVM aberto!");
});


/* ==========================================
   NEO FLUX - CENTRAL DE NOTIFICAÇÕES
   Área do Cliente + Subsite
========================================== */

const neoNotifBtn = document.getElementById("neo-notif-btn");
const neoNotifBtnSubsite = document.getElementById("neo-notif-btn-subsite");

const neoNotifPainel = document.getElementById("neo-notif-painel");
const neoNotifLista = document.getElementById("neo-notif-lista");
const neoNotifCount = document.getElementById("neo-notif-count");
const neoNotifCountSubsite = document.getElementById("neo-notif-count-subsite");
const neoNotifErro = document.getElementById("neo-notif-erro");

let neoNotifUsuario = null;
let neoNotifComunicados = [];
let neoNotifLidos = new Set();

// Atualiza os contadores dos dois sininhos
function neoNotifAtualizarContador() {
    const quantidade = neoNotifComunicados.filter(
        item => !neoNotifLidos.has(item.id)
    ).length;

    const texto = quantidade > 99 ? "99+" : String(quantidade);
    const ocultar = quantidade === 0;

    if (neoNotifCount) {
        neoNotifCount.textContent = texto;
        neoNotifCount.hidden = ocultar;
    }

    if (neoNotifCountSubsite) {
        neoNotifCountSubsite.textContent = texto;
        neoNotifCountSubsite.hidden = ocultar;
    }
}

// Sincroniza o estado dos botões
function neoNotifSincronizarBotoes(aberto) {
    neoNotifBtn?.setAttribute("aria-expanded", String(aberto));
    neoNotifBtnSubsite?.setAttribute("aria-expanded", String(aberto));
}

// Renderiza as notificações
function neoNotifRenderizar() {
    if (!neoNotifLista) return;

    neoNotifLista.replaceChildren();

    if (!neoNotifComunicados.length) {
        const vazio = document.createElement("p");
        vazio.textContent = "Nenhuma notificação por enquanto.";
        neoNotifLista.append(vazio);
        neoNotifAtualizarContador();
        return;
    }

    for (const item of neoNotifComunicados) {
        const lida = neoNotifLidos.has(item.id);

        const card = document.createElement("article");
        card.className = "neo-notif-item" + (lida ? "" : " nao-lida");

        const titulo = document.createElement("h4");
        titulo.textContent = item.titulo || "Comunicado";

        const mensagem = document.createElement("p");
        mensagem.textContent = item.mensagem || "";

        const data = document.createElement("small");
        const criada = item.criadoEm?.toDate?.();

        data.textContent = criada
            ? criada.toLocaleString("pt-BR")
            : "Comunicado Neo Flux";

        card.append(titulo, mensagem, data);

        if (!lida) {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "neo-notif-ler";
            botao.textContent = "✓ Marcar como lida";

            botao.addEventListener("click", async () => {
                botao.disabled = true;

                try {
                    const usuario = auth.currentUser;

                    if (!usuario || usuario.uid !== neoNotifUsuario) {
                        throw new Error("Sessão alterada.");
                    }

                    await setDoc(
                        doc(
                            db,
                            "usuarios",
                            usuario.uid,
                            "comunicadosLidos",
                            item.id
                        ),
                        { lido: true }
                    );

                    neoNotifLidos.add(item.id);
                    neoNotifRenderizar();

                } catch (erro) {
                    if (neoNotifErro) {
                        neoNotifErro.textContent =
                            "Não foi possível marcar como lida.";
                    }

                    botao.disabled = false;
                    console.error("Erro ao marcar como lida:", erro);
                }
            });

            card.append(botao);
        }

        neoNotifLista.append(card);
    }

    neoNotifAtualizarContador();
}

// Busca os comunicados no Firebase
async function neoNotifCarregar() {
    const usuario = auth.currentUser;

   if (!usuario || !neoNotifLista) {
    return;
}

    const uid = usuario.uid;

    neoNotifUsuario = uid;

    if (neoNotifErro) {
        neoNotifErro.textContent = "";
    }

    neoNotifLista.textContent = "Carregando notificações...";

    try {
        const [avisos, leituras] = await Promise.all([
            getDocs(
                query(
                    collection(db, "comunicados"),
                    where("publico", "==", "todos")
                )
            ),
            getDocs(
                collection(
                    db,
                    "usuarios",
                    uid,
                    "comunicadosLidos"
                )
            )
        ]);

        // Impede mostrar dados de uma sessão anterior
        if (auth.currentUser?.uid !== uid) return;

        neoNotifLidos = new Set(
            leituras.docs
                .filter(snap => snap.data().lido === true)
                .map(snap => snap.id)
        );

        neoNotifComunicados = avisos.docs
            .map(snap => ({
                id: snap.id,
                ...snap.data()
            }))
            .filter(item =>
                item.publico === "todos" &&
                item.criadoEm
            )
            .sort((a, b) =>
                (b.criadoEm?.toMillis?.() || 0) -
                (a.criadoEm?.toMillis?.() || 0)
            )
            .slice(0, 50);

        neoNotifRenderizar();

        if (window.lucide) {
            window.lucide.createIcons();
        }

    } catch (erro) {
        console.error("Erro nas notificações:", erro);

        if (neoNotifErro) {
            neoNotifErro.textContent =
                "Não foi possível carregar as notificações.";
        }

        neoNotifLista.textContent = "";
    }
}

// Abre ou fecha a mesma janela nas duas telas
async function neoNotifAlternarPainel() {
    if (!neoNotifPainel) return;

    const abrir = neoNotifPainel.hidden;

    neoNotifPainel.hidden = !abrir;
    neoNotifSincronizarBotoes(abrir);

    if (abrir) {
        await neoNotifCarregar();
    }
}

// Botão da Área do Cliente
neoNotifBtn?.addEventListener(
    "click",
    neoNotifAlternarPainel
);

// Botão dentro do Subsite
neoNotifBtnSubsite?.addEventListener(
    "click",
    neoNotifAlternarPainel
);

// Botão X para fechar
document.getElementById("neo-notif-fechar")
    ?.addEventListener("click", () => {
        if (!neoNotifPainel) return;

        neoNotifPainel.hidden = true;
        neoNotifSincronizarBotoes(false);
    });

// Limpa os dados ao sair da conta
onAuthStateChanged(auth, user => {
    if (!user) {
        neoNotifUsuario = null;
        neoNotifComunicados = [];
        neoNotifLidos.clear();

        if (neoNotifPainel) {
            neoNotifPainel.hidden = true;
        }

        neoNotifSincronizarBotoes(false);
        neoNotifAtualizarContador();

        if (neoNotifLista) {
            neoNotifLista.replaceChildren();
        }

    } else {
    neoNotifCarregar();
}
});

function configurarQRCodeNeoFlux(obterLinkVitrine) {
  const abrir = document.getElementById("market-qr-abrir");
  const modal = document.getElementById("neo-qr-modal");
  const fechar = document.getElementById("neo-qr-fechar");
  const area = document.getElementById("neo-qr-imagem");
  const cor = document.getElementById("neo-qr-cor");
  const baixar = document.getElementById("neo-qr-baixar");

  if (!abrir || !modal || !fechar || !area || !cor || !baixar) {
    return;
  }

  let linkAtual = "";

  function gerarQRCode() {
    if (typeof QRCode === "undefined" || !linkAtual) return;

    area.innerHTML = "";

    new QRCode(area, {
      text: linkAtual,
      width: 220,
      height: 220,
      colorDark: cor.value,
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  }

  abrir.addEventListener("click", async () => {
    linkAtual = await obterLinkVitrine();

    if (!linkAtual) {
      alert("Publique sua vitrine antes de gerar o QR Code.");
      return;
    }

    modal.hidden = false;
    gerarQRCode();
  });

  fechar.addEventListener("click", () => {
    modal.hidden = true;
  });

  modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.hidden = true;
  });

  cor.addEventListener("input", gerarQRCode);

  baixar.addEventListener("click", () => {
    const canvas = area.querySelector("canvas");
    const img = area.querySelector("img");

    if (!canvas && !img) return;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = 260;
    exportCanvas.height = 260;

    const ctx = exportCanvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 260, 260);

    const origem = canvas || img;

    if (img && !img.complete) return;

    ctx.drawImage(origem, 20, 20, 220, 220);

    const a = document.createElement("a");
    a.download = "neo-flux-qrcode.png";
    a.href = exportCanvas.toDataURL("image/png");
    a.click();
  });
}

configurarQRCodeNeoFlux(async () => {
  if (!subsiteAtualId) return "";

  const snap = await getDoc(
    doc(db, "marketplacePublicos", subsiteAtualId)
  );

  if (!snap.exists() || snap.data().publicado !== true) {
    return "";
  }

  const url = new URL(window.location.href);
  url.searchParams.set("vitrine", subsiteAtualId);
  url.hash = "";

  return url.href;
});

/* ==========================================
   NEO ATENDENTE - NAVEGAÇÃO
========================================== */

function neoAtendenteAbrirPainel(painel = "") {
    const menu = document.getElementById(
        "neo-atendente-menu"
    );

    const personalizar = document.getElementById(
        "neo-painel-personalizar"
    );

    const treinamento = document.getElementById(
        "neo-painel-treinamento"
    );

    if (!menu || !personalizar || !treinamento) return;

    menu.hidden = painel !== "";
    personalizar.hidden = painel !== "personalizar";
    treinamento.hidden = painel !== "treinamento";

    const conteudo = document.getElementById(
        "neo-treino-conteudo"
    );

    if (conteudo) {
        conteudo.hidden = true;
        conteudo.replaceChildren();
    }
}


document.getElementById("btn-abrir-neo-atendente")
    ?.addEventListener("click", async () => {

        const permitido = [
            "elite_premium",
            "fvm_elite_premium"
        ].includes(planoAtual);

        if (!permitido || !subsiteAtualId) {
            alert("Recurso exclusivo do Elite Premium.");
            return;
        }

        const botao = document.getElementById(
            "btn-abrir-neo-atendente"
        );

        if (botao) botao.disabled = true;

        try {
            // Carrega o treinamento salvo no Firestore
            await neoCarregarDaNuvem();

            // Monta a interface com os dados carregados
            neoAtendenteAbrirPainel();

            // Abre a tela
            mostrarTela("tela-neo-atendente");

            if (typeof lucide !== "undefined") {
                lucide.createIcons();
            }

        } catch (erro) {
            console.error(
                "Erro ao abrir Neo Atendente:",
                erro
            );

            alert(
                "Não foi possível carregar o treinamento. " +
                "Verifique a assinatura e as permissões do Firebase."
            );

        } finally {
            if (botao) botao.disabled = false;
        }
    });

/* ==========================================
   NEO ATENDENTE - ETAPA 2
   Protótipo local de treinamento
========================================== */

const NEO_COMANDOS_PADRAO = [
    {
        id: "horarios",
        nome: "Informar horários",
        descricao: "Responder sobre horários de atendimento."
    },
    {
        id: "precos",
        nome: "Informar preços",
        descricao: "Consultar informações cadastradas sobre valores."
    },
    {
        id: "agenda",
        nome: "Consultar disponibilidade",
        descricao: "Orientar o cliente sobre reservas e datas."
    },
    {
        id: "frete",
        nome: "Entrega e frete",
        descricao: "Explicar como funciona a entrega."
    },
    {
        id: "descontos",
        nome: "Negociação e descontos",
        descricao: "Seguir as regras comerciais cadastradas."
    },
    {
        id: "orcamento",
        nome: "Coletar dados para orçamento",
        descricao: "Perguntar data, tema, local e tipo de serviço."
    },
    {
        id: "humano",
        nome: "Transferir para humano",
        descricao: "Encaminhar quando o cliente solicitar."
    }
];

function neoDadosPadrao() {
    return {
        nome: "Neo",
        estilo: "acolhedor",
        saudacao: "Olá! Seja bem-vindo! Como posso ajudar?",
        comandos: ["humano", "orcamento"],
        regras: [],
        ensinos: [],
        permitirAnalise: false
    };
}

function neoChaveLocal() {
    const uid = auth.currentUser?.uid || "sem-usuario";
    const subsite = subsiteAtualId || "sem-subsite";

    return `neo_atendente_rascunho_${uid}_${subsite}`;
}

function neoCarregarDados() {
    const padrao = neoDadosPadrao();

    try {
        const salvo = JSON.parse(
            localStorage.getItem(neoChaveLocal()) || "null"
        );

        if (!salvo || typeof salvo !== "object") {
            return padrao;
        }

        return {
            ...padrao,
            ...salvo,
            comandos: Array.isArray(salvo.comandos)
                ? salvo.comandos
                : padrao.comandos,
            regras: Array.isArray(salvo.regras)
                ? salvo.regras
                : [],
            ensinos: Array.isArray(salvo.ensinos)
                ? salvo.ensinos
                : [],
            permitirAnalise: salvo.permitirAnalise === true
        };

    } catch (erro) {
        console.error("Erro ao ler rascunho:", erro);
        return padrao;
    }
}


function neoSalvarDados(dados) {
    try {
        localStorage.setItem(
            neoChaveLocal(),
            JSON.stringify(dados)
        );

        // Sincroniza com o Firebase
        neoEnviarParaNuvem()
            .then(sucesso => {
                if (!sucesso) {
                    console.warn(
                        "Salvo localmente, mas não sincronizado."
                    );
                }
            })
            .catch(erro => {
                console.error("Erro no Firebase:", erro);
            });

        return true;

    } catch (erro) {
        console.error("Erro ao salvar:", erro);
        alert("Não foi possível salvar neste navegador.");
        return false;
    }
}


function neoCriarElemento(tag, texto, classe = "") {
    const elemento = document.createElement(tag);

    if (texto !== undefined) {
        elemento.textContent = texto;
    }

    if (classe) {
        elemento.className = classe;
    }

    return elemento;
}

function neoCriarBotao(texto, acao, classe = "botao-principal") {
    const botao = neoCriarElemento("button", texto, classe);
    botao.type = "button";
    botao.addEventListener("click", acao);
    return botao;
}

function neoCriarCampo(tipo, placeholder = "") {
    const campo = document.createElement(tipo);
    campo.placeholder = placeholder;

    if (tipo === "textarea") {
        campo.rows = 3;
    }

    return campo;
}

function neoAbrirConteudo(tipo) {
    const area = document.getElementById("neo-treino-conteudo");

    if (!area) return;

    area.replaceChildren();
    area.hidden = false;

    const titulos = {
        comandos: "Comandos padrões",
        regras: "Regras e Ensino",
        analise: "Análise de Conversas",
        teste: "Testar Atendente"
    };

    area.append(
        neoCriarElemento("h3", titulos[tipo] || "Treinamento")
    );

    if (tipo === "comandos") neoMontarComandos(area);
    if (tipo === "regras") neoMontarRegras(area);
    if (tipo === "analise") neoMontarAnalise(area);
    if (tipo === "teste") neoMontarTeste(area);
}

/* ==========================================
   NEO ATENDENTE - FIRESTORE
========================================== */

let neoSincronizacaoPendente = false;

function neoReferenciaFirestore() {
    if (!auth.currentUser || !subsiteAtualId) {
        throw new Error("Nenhuma empresa selecionada.");
    }

    return doc(db, "neo_atendentes", subsiteAtualId);
}

function neoDadosParaFirestore(dados) {
    return {
        nome: String(dados.nome || "Neo").slice(0, 60),
        estilo: dados.estilo || "acolhedor",
        saudacao: String(dados.saudacao || "").slice(0, 1000),
        comandos: dados.comandos || [],
        regras: dados.regras || [],
        ensinos: dados.ensinos || [],
        permitirAnalise: dados.permitirAnalise === true
    };
}

async function neoCarregarDaNuvem() {
    const idInicial = subsiteAtualId;

    try {
        const referencia = neoReferenciaFirestore();
        const snapshot = await getDoc(referencia);

        if (idInicial !== subsiteAtualId) return;

        if (snapshot.exists()) {
            const dados = {
                ...neoDadosPadrao(),
                ...snapshot.data()
            };

            localStorage.setItem(
                neoChaveLocal(),
                JSON.stringify(dados)
            );

            console.log("Neo Atendente carregado da nuvem.");

        } else {
            console.log(
                "Empresa ainda não possui treinamento na nuvem."
            );
        }

    } catch (erro) {
        console.error(
            "Não foi possível carregar Neo Atendente:",
            erro
        );
        throw erro;
    }
}


let neoFilaSalvamento = Promise.resolve();

function neoEnviarParaNuvem() {
    const usuario = auth.currentUser;
    const idSubsite = subsiteAtualId;

    if (!usuario || !idSubsite) {
        return Promise.resolve(false);
    }

    // Captura os dados no momento do salvamento
    const dados = neoDadosParaFirestore(
        neoCarregarDados()
    );

    const referencia = doc(
        db,
        "neo_atendentes",
        idSubsite
    );

    // Executa os salvamentos na ordem
    const tarefa = neoFilaSalvamento
        .catch(() => {})
        .then(async () => {
            // Evita enviar dados de outra sessão
            if (
                auth.currentUser?.uid !== usuario.uid
            ) {
                return false;
            }

            try {
                await setDoc(referencia, dados);

                console.log(
                    "Neo Atendente sincronizado:",
                    idSubsite
                );

                return true;

            } catch (erro) {
                console.error(
                    "Erro ao sincronizar Neo Atendente:",
                    erro
                );

                return false;
            }
        });

    neoFilaSalvamento = tarefa;

    return tarefa;
}

/* ==========================================
   PERSONALIZAÇÃO
========================================== */

function neoPreencherPersonalizacao() {
    const dados = neoCarregarDados();

    document.getElementById("neo-nome").value = dados.nome;
    document.getElementById("neo-estilo").value = dados.estilo;
    document.getElementById("neo-saudacao").value = dados.saudacao;
}

document.getElementById("neo-ir-personalizar")
    ?.addEventListener("click", neoPreencherPersonalizacao);

document.getElementById("neo-salvar-personalizacao")
    ?.addEventListener("click", () => {

        const dados = neoCarregarDados();

        const nome = document.getElementById("neo-nome")
            .value.trim();

        const saudacao = document.getElementById("neo-saudacao")
            .value.trim();

        if (!nome || !saudacao) {
            alert("Preencha o nome e a saudação.");
            return;
        }

        dados.nome = nome;
        dados.estilo = document.getElementById("neo-estilo").value;
        dados.saudacao = saudacao;

        if (neoSalvarDados(dados)) {
            alert("Personalização salva neste navegador!");
        }
    });

/* ==========================================
   COMANDOS PADRÕES
========================================== */

function neoMontarComandos(area) {
    area.append(
        neoCriarElemento(
            "p",
            "Escolha os comportamentos que deseja habilitar."
        )
    );

    const dados = neoCarregarDados();

    NEO_COMANDOS_PADRAO.forEach(comando => {
        const label = document.createElement("label");
        label.className = "neo-comando-item";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = dados.comandos.includes(comando.id);

        const texto = document.createElement("span");

        texto.append(
            neoCriarElemento("strong", comando.nome),
            neoCriarElemento("small", comando.descricao)
        );

        checkbox.addEventListener("change", () => {
            const atual = neoCarregarDados();
            const selecionados = new Set(atual.comandos);

            if (checkbox.checked) {
                selecionados.add(comando.id);
            } else {
                selecionados.delete(comando.id);
            }

            atual.comandos = [...selecionados];
            neoSalvarDados(atual);
        });

        label.append(checkbox, texto);
        area.append(label);
    });

    area.append(
        neoCriarElemento(
            "div",
            "Os comandos serão utilizados pelo motor de atendimento quando ele estiver integrado.",
            "neo-aviso"
        )
    );
}

/* ==========================================
   REGRAS E ENSINO
========================================== */

function neoMontarRegras(area) {
    area.append(
        neoCriarElemento(
            "p",
            "Cadastre regras de comportamento e ensine respostas para perguntas frequentes."
        )
    );

    const tituloRegra = neoCriarElemento("h4", "Nova regra");
    const campoRegra = neoCriarCampo(
        "textarea",
        "Ex.: Nunca oferecer descontos sem autorização."
    );

    const listaRegras = document.createElement("div");

    const salvarRegra = neoCriarBotao("Adicionar regra", () => {
        const texto = campoRegra.value.trim();

        if (!texto) return alert("Digite uma regra.");

        const dados = neoCarregarDados();

        dados.regras.push({
            id: crypto.randomUUID(),
            texto
        });

        if (neoSalvarDados(dados)) {
            campoRegra.value = "";
            neoRenderizarRegras(listaRegras);
        }
    });

    area.append(
        tituloRegra,
        campoRegra,
        salvarRegra,
        listaRegras
    );

    neoRenderizarRegras(listaRegras);

    area.append(
        document.createElement("hr"),
        neoCriarElemento("h4", "Ensinar perguntas e respostas")
    );

    const pergunta = neoCriarCampo(
        "input",
        "Pergunta: Tem desconto?"
    );

    const resposta = neoCriarCampo(
        "textarea",
        "Resposta que o atendente deverá utilizar..."
    );

    const listaEnsinos = document.createElement("div");

    const salvarEnsino = neoCriarBotao(
        "Salvar ensinamento",
        () => {
            const p = pergunta.value.trim();
            const r = resposta.value.trim();

            if (!p || !r) {
                alert("Preencha a pergunta e a resposta.");
                return;
            }

            const dados = neoCarregarDados();

            dados.ensinos.push({
                id: crypto.randomUUID(),
                pergunta: p,
                resposta: r
            });

            if (neoSalvarDados(dados)) {
                pergunta.value = "";
                resposta.value = "";
                neoRenderizarEnsinos(listaEnsinos);
            }
        }
    );

    area.append(
        neoCriarElemento("label", "Pergunta"),
        pergunta,
        neoCriarElemento("label", "Resposta"),
        resposta,
        salvarEnsino,
        listaEnsinos
    );

    neoRenderizarEnsinos(listaEnsinos);
}

function neoRenderizarRegras(container) {
    container.replaceChildren();

    const dados = neoCarregarDados();

    dados.regras.forEach(regra => {
        const item = document.createElement("div");
        item.className = "neo-regra-item";

        const excluir = neoCriarBotao(
            "Excluir",
            () => {
                if (!confirm("Excluir esta regra?")) return;

                const atual = neoCarregarDados();
                atual.regras = atual.regras.filter(
                    r => r.id !== regra.id
                );

                if (neoSalvarDados(atual)) {
                    neoRenderizarRegras(container);
                }
            },
            "neo-btn-excluir"
        );

        item.append(
            neoCriarElemento("p", regra.texto),
            excluir
        );

        container.append(item);
    });
}

function neoRenderizarEnsinos(container) {
    container.replaceChildren();

    const dados = neoCarregarDados();

    dados.ensinos.forEach(ensino => {
        const item = document.createElement("div");
        item.className = "neo-regra-item";

        const excluir = neoCriarBotao(
            "Excluir",
            () => {
                if (!confirm("Excluir este ensinamento?")) return;

                const atual = neoCarregarDados();
                atual.ensinos = atual.ensinos.filter(
                    e => e.id !== ensino.id
                );

                if (neoSalvarDados(atual)) {
                    neoRenderizarEnsinos(container);
                }
            },
            "neo-btn-excluir"
        );

        item.append(
            neoCriarElemento("strong", ensino.pergunta),
            neoCriarElemento("p", ensino.resposta),
            excluir
        );

        container.append(item);
    });
}

/* ==========================================
   ANÁLISE DE CONVERSAS
========================================== */

function neoMontarAnalise(area) {
    const dados = neoCarregarDados();

    area.append(
        neoCriarElemento(
            "div",
            "A análise automática ainda não está conectada. Esta opção salva apenas a preferência de autorização. Nenhuma conversa será coletada nesta etapa.",
            "neo-aviso"
        )
    );

    const label = document.createElement("label");
    label.className = "neo-comando-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = dados.permitirAnalise;

    const descricao = document.createElement("span");

    descricao.append(
        neoCriarElemento(
            "strong",
            "Permitir análise de conversas"
        ),
        neoCriarElemento(
            "small",
            "Quando implementada, a análise deverá respeitar a privacidade dos clientes e gerar sugestões que precisam de aprovação."
        )
    );

    checkbox.addEventListener("change", () => {
        const atual = neoCarregarDados();
        atual.permitirAnalise = checkbox.checked;
        neoSalvarDados(atual);
    });

    label.append(checkbox, descricao);
    area.append(label);

    area.append(
        neoCriarElemento(
            "h4",
            "Sugestões de aprendizado"
        ),
        neoCriarElemento(
            "p",
            "Nenhuma sugestão disponível. O recurso será implementado junto com a integração segura."
        )
    );
}

/* ==========================================
   SIMULADOR LOCAL
========================================== */

function neoNormalizarTexto(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[?!.,;:]/g, "")
        .trim()
        .replace(/\s+/g, " ");
}

function neoRespostaSimulada(mensagem) {
    const dados = neoCarregarDados();

    const pergunta = neoNormalizarTexto(mensagem);

    const ensino = dados.ensinos.find(
        e => neoNormalizarTexto(e.pergunta) === pergunta
    );

    if (ensino) return ensino.resposta;

    if (/^(oi|ola|bom dia|boa tarde|boa noite)$/.test(pergunta)) {
        return dados.saudacao;
    }

    return "Ainda não tenho uma resposta cadastrada para essa pergunta. Você pode ensiná-la na área Regras e Ensino.";
}

function neoMontarTeste(area) {
    area.append(
        neoCriarElemento(
            "div",
            "Simulação local: usa respostas cadastradas, sem inteligência artificial ou WhatsApp.",
            "neo-aviso"
        )
    );

    const mensagens = document.createElement("div");
    mensagens.className = "neo-chat-mensagens";

    const entrada = neoCriarCampo(
        "input",
        "Digite uma mensagem como cliente..."
    );

    function adicionarMensagem(texto, classe) {
        const bolha = neoCriarElemento(
            "div",
            texto,
            `neo-chat-bolha ${classe}`
        );

        mensagens.append(bolha);
        mensagens.scrollTop = mensagens.scrollHeight;
    }

    function enviar() {
        const texto = entrada.value.trim();

        if (!texto) return;

        adicionarMensagem(texto, "neo-chat-cliente");

        adicionarMensagem(
            neoRespostaSimulada(texto),
            "neo-chat-bot"
        );

        entrada.value = "";
    }

    entrada.addEventListener("keydown", e => {
        if (e.key === "Enter") enviar();
    });

    const botao = neoCriarBotao(
        "Simular resposta",
        enviar
    );

    area.append(mensagens, entrada, botao);
}

/* ==========================================
   ABERTURA DOS TREINAMENTOS
========================================== */

document.querySelectorAll("[data-neo-treino]")
    .forEach(botao => {
        botao.addEventListener("click", () => {
            neoAbrirConteudo(botao.dataset.neoTreino);
        });
    });

console.log("Neo Atendente --- carregado.");

/* ==========================================================
   NEO FLUX UPDATE 1.0 — DASHBOARD, PDV INTELIGENTE E LOCAÇÕES
   Aditivo: mantém os módulos e handlers anteriores ativos.
   Usa as coleções existentes "festas" e "catalogo".
========================================================== */
(() => {
    const $suite = id => document.getElementById(id);
    const suiteMoney = value => (Number(value) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const suiteNum = value => {
        if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
        let raw = String(value ?? '0').trim();
        if (!raw) return 0;
        if (raw.includes(',')) raw = raw.replace(/\./g, '').replace(',', '.');
        const n = Number(raw);
        return Number.isFinite(n) ? n : 0;
    };
    const suiteDateString = value => {
        if (!value) return '';
        if (typeof value === 'string') return value.slice(0, 10);
        if (value && typeof value.toDate === 'function') return value.toDate().toISOString().slice(0, 10);
        if (value instanceof Date) return value.toISOString().slice(0, 10);
        return '';
    };
    const suiteToday = () => {
        const d = new Date();
        const offset = d.getTimezoneOffset();
        return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
    };
    const suiteDateBR = value => {
        const s = suiteDateString(value);
        if (!s) return 'Data não informada';
        const [y, m, d] = s.split('-');
        return y && m && d ? `${d}/${m}/${y}` : s;
    };
    const suiteEsc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const suiteStatusLabel = value => ({
        orcamento: 'Orçamento',
        aguardando_pagamento: 'Aguardando pagamento',
        reservado: 'Reservado',
        preparacao: 'Preparação',
        pronto: 'Pronto',
        em_locacao: 'Em locação',
        em_devolucao: 'Em devolução',
        em_conferencia: 'Em conferência',
        concluido: 'Concluído',
        cancelado: 'Cancelado',
        atrasado: 'Atrasado'
    }[value] || (value ? String(value).replaceAll('_', ' ') : 'Reservado'));
    const suiteGetStatus = rental => rental.statusLocacao || rental.status || 'reservado';
    const suiteLoad = async () => {
        if (!subsiteAtualId) throw new Error('Abra primeiro um subsite da Neo Flux.');
        const [rentalSnap, productSnap] = await Promise.all([
            getDocs(query(collection(db, 'festas'), where('idSubsite', '==', subsiteAtualId))),
            getDocs(query(collection(db, 'catalogo'), where('idSubsite', '==', subsiteAtualId)))
        ]);
        const rentals = rentalSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const products = productSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        return { rentals, products };
    };

    let suiteCurrentTab = 'dashboard';
    let suiteRentalsCache = [];
    let suiteProductsCache = [];
    let suiteCart = [];
    let suiteRevenueChart = null;

    function suiteShowTab(tab) {
        suiteCurrentTab = tab;
        const labels = { dashboard: 'Painel principal', pdv: 'PDV inteligente', rentals: 'Gestão de locações' };
        const title = $suite('neo-suite-title');
        if (title) title.textContent = labels[tab] || labels.dashboard;
        document.querySelectorAll('[data-neo-suite-tab]').forEach(button => {
            const active = button.dataset.neoSuiteTab === tab;
            button.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        ['dashboard', 'pdv', 'rentals'].forEach(name => {
            const panel = $suite(`neo-suite-panel-${name}`);
            if (panel) panel.hidden = name !== tab;
        });
        const message = $suite('neo-suite-message');
        if (message) message.textContent = '';
        if (tab === 'dashboard') suiteRefreshDashboard();
        if (tab === 'pdv') suiteInitPDV();
        if (tab === 'rentals') suiteRefreshRentals();
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    async function exigirDocumentoFiscalParaPDVNeo() {
        const user = auth.currentUser;
        if (!user) {
            mostrarTela('tela-login');
            return false;
        }
        try {
            const snap = await getDoc(doc(db, 'usuarios', user.uid));
            const dados = snap.exists() ? (snap.data() || {}) : {};
            const documento = dados.documentoFiscal || dados.cpfCnpj || dados.cnpj || dados.cpf || '';
            const info = validarDocumentoFiscal(documento);
            if (!info.valido) {
                mostrarTela('tela-dados-incompletos');
                return false;
            }
            try {
                const hash = await registrarDocumentoFiscalUsuarioNeo(info.documento, user.uid);
                await setDoc(doc(db, 'usuarios', user.uid), {
                    documentoFiscal: info.documento,
                    documentoFiscalTipo: info.tipo,
                    documentoFiscalHash: hash,
                    cpfCnpj: info.documento
                }, { merge: true });
            } catch (erroDocumento) {
                console.error('Validação do documento fiscal no PDV:', erroDocumento);
                mostrarTela('tela-dados-incompletos');
                const erro = document.getElementById('doc-atualizar-erro');
                if (erro) {
                    erro.hidden = false;
                    erro.textContent = String(erroDocumento?.message || '').includes('DOCUMENTO_DUPLICADO')
                        ? 'Este CPF/CNPJ está vinculado a outra conta. Informe o documento correto.'
                        : 'Não foi possível confirmar o documento fiscal. Confira os dados ou tente novamente.';
                }
                return false;
            }
            return true;
        } catch (erro) {
            console.error('Não foi possível verificar os dados do usuário:', erro);
            mostrarTela('tela-dados-incompletos');
            const msg = document.getElementById('doc-atualizar-erro');
            if (msg) {
                msg.hidden = false;
                msg.textContent = 'Não foi possível carregar seus dados. Verifique a conexão e tente novamente.';
            }
            return false;
        }
    }

    async function suiteOpen(tab) {
        if (tab === 'pdv' && auth.currentUser) {
            try {
                const perfilTrialSnap = await getDoc(doc(db, 'usuarios', auth.currentUser.uid));
                const perfilTrial = perfilTrialSnap.exists() ? (perfilTrialSnap.data() || {}) : {};
                const fimTrial = neoTrialDataComoDate(perfilTrial.trialEndsAt);
                if (perfilTrial.statusPagamento === 'trial' && (!fimTrial || fimTrial.getTime() <= Date.now())) {
                    await neoExpirarTesteGratis(perfilTrial);
                    return;
                }
                if (perfilTrial.trialUsed && fimTrial && fimTrial.getTime() <= Date.now() && perfilTrial.statusPagamento !== 'ativo') {
                    await neoExpirarTesteGratis(perfilTrial);
                    return;
                }
            } catch (erroTrial) {
                console.error('Não foi possível conferir o período de teste antes de abrir o PDV:', erroTrial);
                alert('Não foi possível confirmar o status do seu teste grátis. Verifique sua conexão e tente novamente.');
                return;
            }
        }
        if (tab === 'pdv' && !(await exigirDocumentoFiscalParaPDVNeo())) return;
        const modal = $suite('neo-suite-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        if (!subsiteAtualId) {
            suiteShowTab(tab);
            const msg = $suite('neo-suite-message');
            if (msg) msg.textContent = 'Selecione/abra seu subsite para carregar os dados. A tela está aberta, mas os dados dependem do subsite ativo.';
            return;
        }
        suiteShowTab(tab);
    }
    function suiteClose() {
        const modal = $suite('neo-suite-modal');
        if (modal) modal.style.display = 'none';
    }

    async function suiteRefreshDashboard() {
        const msg = $suite('neo-suite-message');
        try {
            if (msg) msg.textContent = 'Atualizando indicadores…';
            const { rentals, products } = await suiteLoad();
            const today = suiteToday();
            const nowMonth = today.slice(0, 7);
            const activeRentals = rentals.filter(r => !['cancelado', 'concluido'].includes(suiteGetStatus(r)));
            const monthly = rentals.filter(r => suiteDateString(r.data || r.dataRetirada).startsWith(nowMonth) && suiteGetStatus(r) !== 'cancelado');
            const revenue = monthly.reduce((sum, r) => sum + suiteNum(r.total), 0);
            const received = rentals.reduce((sum, r) => sum + suiteNum(r.sinal), 0);
            const pending = rentals.filter(r => suiteGetStatus(r) !== 'cancelado').reduce((sum, r) => sum + Math.max(0, suiteNum(r.total) - suiteNum(r.sinal)), 0);
            const todayCount = activeRentals.filter(r => suiteDateString(r.data || r.dataRetirada) === today).length;
            const overdue = activeRentals.filter(r => {
                const due = suiteDateString(r.dataDevolucao || r.data);
                return due && due < today && !['concluido', 'cancelado'].includes(suiteGetStatus(r));
            }).length;
            if ($suite('neo-dash-revenue')) $suite('neo-dash-revenue').textContent = suiteMoney(revenue);
            if ($suite('neo-dash-received')) $suite('neo-dash-received').textContent = suiteMoney(received);
            if ($suite('neo-dash-pending')) $suite('neo-dash-pending').textContent = suiteMoney(pending);
            if ($suite('neo-dash-today')) $suite('neo-dash-today').textContent = String(todayCount);
            if ($suite('neo-dash-overdue')) $suite('neo-dash-overdue').textContent = String(overdue);
            if ($suite('neo-dash-products')) $suite('neo-dash-products').textContent = String(products.length);

            const upcoming = $suite('neo-dash-upcoming');
            if (upcoming) {
                const list = activeRentals.filter(r => {
                    const date = suiteDateString(r.dataRetirada || r.data);
                    return date && date >= today;
                }).sort((a, b) => suiteDateString(a.dataRetirada || a.data).localeCompare(suiteDateString(b.dataRetirada || b.data))).slice(0, 8);
                upcoming.innerHTML = list.length ? list.map(r => `
                    <div class="neo-suite-row">
                      <div><strong>${suiteEsc(r.nome || 'Cliente não informado')}</strong><div class="neo-suite-muted">${suiteDateBR(r.dataRetirada || r.data)}${r.dataDevolucao ? ` — devolução ${suiteDateBR(r.dataDevolucao)}` : ''} · ${suiteEsc(r.numeroLocacao || 'Locação existente')}</div></div>
                      <span class="neo-suite-pill">${suiteEsc(suiteStatusLabel(suiteGetStatus(r)))}</span>
                    </div>`).join('') : '<div class="neo-suite-empty">Nenhuma locação futura encontrada.</div>';
            }
            const monthBox = $suite('neo-dash-months');
            if (monthBox) {
                const d = new Date();
                const monthItems = [];
                for (let offset = 5; offset >= 0; offset--) {
                    const date = new Date(d.getFullYear(), d.getMonth() - offset, 1);
                    const key = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
                    const label = date.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
                    const total = rentals.filter(r => suiteDateString(r.data || r.dataRetirada).startsWith(key) && suiteGetStatus(r) !== 'cancelado').reduce((s, r) => s + suiteNum(r.total), 0);
                    monthItems.push({ label, total });
                }
                const max = Math.max(1, ...monthItems.map(m => m.total));
                monthBox.innerHTML = monthItems.map(m => `<div><div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:5px"><span>${suiteEsc(m.label)}</span><strong>${suiteMoney(m.total)}</strong></div><div style="height:7px;border-radius:9px;background:#2b2932;overflow:hidden"><div style="height:100%;width:${Math.max(0,Math.min(100,(m.total/max)*100))}%;background:linear-gradient(90deg,#7c3aed,#22d3ee)"></div></div></div>`).join('');
            }
            const chartCanvas = $suite('neo-dash-revenue-chart');
            if (chartCanvas && typeof Chart !== 'undefined') {
                if (suiteRevenueChart) suiteRevenueChart.destroy();
                const chartContext = chartCanvas.getContext('2d');
                const gradient = chartContext.createLinearGradient(0, 0, 0, 260);
                gradient.addColorStop(0, 'rgba(124, 92, 246, .28)');
                gradient.addColorStop(1, 'rgba(124, 92, 246, .015)');
                suiteRevenueChart = new Chart(chartContext, {
                    type: 'line',
                    data: {
                        labels: monthItems.map(m => m.label.replace('.', '')),
                        datasets: [{
                            label: 'Faturamento estimado',
                            data: monthItems.map(m => m.total),
                            borderColor: '#7654e8',
                            backgroundColor: gradient,
                            borderWidth: 3,
                            fill: true,
                            tension: .35,
                            pointRadius: 4,
                            pointHoverRadius: 6,
                            pointBackgroundColor: '#fff',
                            pointBorderColor: '#7654e8',
                            pointBorderWidth: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { intersect: false, mode: 'index' },
                        plugins: {
                            legend: { display: false },
                            tooltip: { callbacks: { label: context => ` ${suiteMoney(context.parsed.y)}` } }
                        },
                        scales: {
                            x: { grid: { display: false }, ticks: { color: '#71809f', maxRotation: 0 } },
                            y: { beginAtZero: true, grid: { color: '#edf0f7' }, ticks: { color: '#71809f', callback: value => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value) } }
                        }
                    }
                });
            }
            if (msg) msg.textContent = 'Indicadores atualizados. Valores são estimativas com base nos registros existentes.';
        } catch (error) {
            console.error('Falha ao atualizar Dashboard Neo Flux:', error);
            if (msg) msg.textContent = `Não foi possível atualizar o Dashboard: ${error.message}`;
        }
    }

    function suiteRentalDateRange(rental) {
        const start = suiteDateString(rental.dataRetirada || rental.data);
        const end = suiteDateString(rental.dataDevolucao || rental.data);
        return { start, end: end || start };
    }
    function suiteProductBooked(product, rentals, start, end) {
        return rentals.reduce((sum, rental) => {
            const status = suiteGetStatus(rental);
            if (['cancelado', 'concluido'].includes(status)) return sum;
            const range = suiteRentalDateRange(rental);
            if (!range.start || !range.end || range.start > end || range.end < start) return sum;
            if (Array.isArray(rental.itensLocacao)) {
                return sum + rental.itensLocacao.reduce((s, item) => s + ((item.produtoId === product.id || (!item.produtoId && item.nome === product.nome)) ? Math.max(0, Math.floor(suiteNum(item.quantidade))) : 0), 0);
            }
            if (Array.isArray(rental.pecas)) return sum + rental.pecas.filter(name => name === product.nome).length;
            return sum;
        }, 0);
    }
    function suiteDays() {
        const start = $suite('neo-pdv-pickup')?.value;
        const end = $suite('neo-pdv-return')?.value;
        if (!start || !end || end < start) return 0;
        return Math.max(1, Math.round((new Date(`${end}T12:00:00`) - new Date(`${start}T12:00:00`)) / 86400000) || 1);
    }
    function suitePDVAvailability(product) {
        const start = $suite('neo-pdv-pickup')?.value || suiteToday();
        const end = $suite('neo-pdv-return')?.value || start;
        const stock = Math.max(0, Math.floor(suiteNum(product.quantidade)));
        const booked = suiteProductBooked(product, suiteRentalsCache, start, end);
        const inCart = suiteCart.find(item => item.produtoId === product.id)?.quantidade || 0;
        return Math.max(0, stock - booked - inCart);
    }
    function suiteRenderProducts() {
        const box = $suite('neo-pdv-products');
        if (!box) return;
        const term = ($suite('neo-pdv-search')?.value || '').trim().toLocaleLowerCase('pt-BR');
        const days = suiteDays();
        const filtered = suiteProductsCache.filter(p => !term || `${p.nome || ''} ${p.categoria || ''} ${p.sku || ''}`.toLocaleLowerCase('pt-BR').includes(term));
        if (!filtered.length) {
            box.innerHTML = '<div class="neo-suite-empty">Nenhum produto encontrado no catálogo.</div>';
            return;
        }
        box.innerHTML = filtered.map(p => {
            const available = suitePDVAvailability(p);
            const price = Math.max(0, suiteNum(p.precoLocacao));
            return `<article class="neo-suite-product">
                <h4>${suiteEsc(p.nome || 'Produto sem nome')}</h4>
                <div class="neo-suite-muted">${suiteEsc(p.categoria || 'Sem categoria')}</div>
                <strong>${suiteMoney(price)} <span class="neo-suite-muted">/ diária</span></strong>
                <div class="neo-suite-muted">${available} disponível(is) no período · ${days || 0} diária(s)</div>
                <button type="button" class="neo-suite-btn" data-neo-pdv-add="${suiteEsc(p.id)}" ${available <= 0 || days <= 0 ? 'disabled' : ''}>Adicionar ao carrinho</button>
            </article>`;
        }).join('');
        box.querySelectorAll('[data-neo-pdv-add]').forEach(button => button.addEventListener('click', () => {
            const product = suiteProductsCache.find(p => p.id === button.dataset.neoPdvAdd);
            if (!product) return;
            if (suitePDVAvailability(product) < 1) return alert('Não há unidades disponíveis deste produto para o período escolhido.');
            const existing = suiteCart.find(item => item.produtoId === product.id);
            if (existing) existing.quantidade += 1;
            else suiteCart.push({ produtoId: product.id, nome: product.nome || 'Produto', quantidade: 1, precoUnitario: Math.max(0, suiteNum(product.precoLocacao)) });
            suiteRenderCart();
            suiteRenderProducts();
        }));
    }
    function suitePDVTotals() {
        const days = suiteDays();
        const products = suiteCart.reduce((sum, item) => sum + item.quantidade * item.precoUnitario * days, 0);
        const delivery = Math.max(0, suiteNum($suite('neo-pdv-delivery')?.value));
        const assembly = Math.max(0, suiteNum($suite('neo-pdv-assembly')?.value));
        const disassembly = Math.max(0, suiteNum($suite('neo-pdv-disassembly')?.value));
        const discount = Math.max(0, suiteNum($suite('neo-pdv-discount')?.value));
        const services = delivery + assembly + disassembly;
        const total = Math.max(0, products + services - discount);
        const paid = Math.max(0, suiteNum($suite('neo-pdv-paid')?.value));
        const deposit = Math.max(0, suiteNum($suite('neo-pdv-deposit')?.value));
        return { days, products, delivery, assembly, disassembly, discount, services, total, paid, deposit, balance: Math.max(0, total - paid) };
    }
    function suiteRenderCart() {
        const box = $suite('neo-pdv-cart');
        if (box) {
            box.innerHTML = suiteCart.length ? suiteCart.map((item, index) => `
                <div class="neo-suite-row">
                  <div style="flex:1;min-width:150px"><strong>${suiteEsc(item.nome)}</strong><div class="neo-suite-muted">${suiteMoney(item.precoUnitario)} por unidade / diária</div></div>
                  <div style="display:flex;align-items:center;gap:7px"><label style="margin:0">Qtd.</label><input aria-label="Quantidade de ${suiteEsc(item.nome)}" type="number" min="1" max="999" step="1" value="${item.quantidade}" data-neo-pdv-qty="${index}" style="width:76px"><button type="button" class="neo-suite-btn secondary" data-neo-pdv-remove="${index}">Remover</button></div>
                </div>`).join('') : '<div class="neo-suite-empty">Adicione produtos do catálogo para começar.</div>';
            box.querySelectorAll('[data-neo-pdv-qty]').forEach(input => input.addEventListener('change', () => {
                const index = Number(input.dataset.neoPdvQty);
                const item = suiteCart[index];
                if (!item) return;
                const value = Math.max(1, Math.min(999, Math.floor(suiteNum(input.value) || 1)));
                const product = suiteProductsCache.find(p => p.id === item.produtoId);
                if (product) {
                    const availableWithoutCurrent = suitePDVAvailability(product) + item.quantidade;
                    if (value > availableWithoutCurrent) {
                        alert(`Quantidade acima da disponibilidade (${availableWithoutCurrent}).`);
                        input.value = String(item.quantidade);
                        return;
                    }
                }
                item.quantidade = value;
                suiteRenderCart();
                suiteRenderProducts();
            }));
            box.querySelectorAll('[data-neo-pdv-remove]').forEach(button => button.addEventListener('click', () => {
                suiteCart.splice(Number(button.dataset.neoPdvRemove), 1);
                suiteRenderCart();
                suiteRenderProducts();
            }));
        }
        const totals = suitePDVTotals();
        if ($suite('neo-pdv-days')) $suite('neo-pdv-days').textContent = `${totals.days} diária(s)`;
        if ($suite('neo-pdv-subtotal')) $suite('neo-pdv-subtotal').textContent = suiteMoney(totals.products);
        if ($suite('neo-pdv-services')) $suite('neo-pdv-services').textContent = suiteMoney(totals.services);
        if ($suite('neo-pdv-discount-total')) $suite('neo-pdv-discount-total').textContent = `− ${suiteMoney(totals.discount)}`;
        if ($suite('neo-pdv-total')) $suite('neo-pdv-total').textContent = suiteMoney(totals.total);
        if ($suite('neo-pdv-balance')) $suite('neo-pdv-balance').textContent = suiteMoney(totals.balance);
        if ($suite('neo-pdv-deposit-note')) $suite('neo-pdv-deposit-note').textContent = `Caução informativa: ${suiteMoney(totals.deposit)}. Não incluída no total da locação.`;
    }
    async function suiteInitPDV() {
        const msg = $suite('neo-suite-message');
        try {
            if (msg) msg.textContent = 'Carregando catálogo e disponibilidade…';
            const { rentals, products } = await suiteLoad();
            suiteRentalsCache = rentals;
            suiteProductsCache = products;
            if (!$suite('neo-pdv-pickup').value) $suite('neo-pdv-pickup').value = suiteToday();
            if (!$suite('neo-pdv-return').value) $suite('neo-pdv-return').value = suiteToday();
            suiteRenderProducts();
            suiteRenderCart();
            if (msg) msg.textContent = 'Catálogo carregado. A disponibilidade é uma verificação do período selecionado; confirme antes de fechar.';
        } catch (error) {
            console.error('Falha ao abrir PDV:', error);
            if (msg) msg.textContent = `Não foi possível abrir o PDV: ${error.message}`;
        }
    }

    // Cria/reutiliza o acesso do cliente usando uma segunda instância do Firebase Auth.
    // Assim, o cadastro do cliente não encerra a sessão do proprietário no painel.
    async function criarAcessoClientePortal(festa) {
        const nome = String(festa.nome || '').trim();
        const telefone = String(festa.telefone || '').replace(/\D/g, '');
        if (nome.length < 2) throw new Error('Informe o nome do cliente para gerar o acesso.');
        if (telefone.length < 10 || telefone.length > 13) throw new Error('Informe um telefone válido com DDD para gerar o acesso.');
        if (!subsiteAtualId || typeof subsiteAtualId !== 'string') throw new Error('Não foi possível identificar a empresa desta locação.');

        const existentes = await getDocs(query(
            collection(db, 'clientes_portal'),
            where('idSubsite', '==', subsiteAtualId),
            where('telefoneNormalizado', '==', telefone)
        ));
        if (!existentes.empty) {
            const perfil = existentes.docs[0].data();
            return { uid: existentes.docs[0].id, username: perfil.username || '', senha: '', existente: true };
        }

        const base = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
            .replace(/[^a-z0-9]+/g, '').slice(0, 18) || 'cliente';
        const username = `${base}${String(Math.floor(1000 + Math.random() * 9000))}`;
        const emailAlias = `${username}@clientes.neoflux.app`;
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
        let senha = '';
        const random = new Uint32Array(14);
        crypto.getRandomValues(random);
        for (const n of random) senha += chars[n % chars.length];

        const appSecundario = initializeApp(app.options, `neo-cliente-${Date.now()}-${Math.floor(Math.random()*10000)}`);
        const authSecundario = (await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')).getAuth(appSecundario);
        let credencial;
        try {
            const moduloAuth = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
            credencial = await moduloAuth.createUserWithEmailAndPassword(authSecundario, emailAlias, senha);

            let empresa = { nome: 'Área do Cliente', cor: '#ec008c', texto: 'Acompanhe aqui as informações do seu pedido.' };
            try {
                const empresaSnap = await getDoc(doc(db, 'subsites', subsiteAtualId));
                if (empresaSnap.exists()) empresa.nome = empresaSnap.data().titulo || empresa.nome;
            } catch (_) {}
            try {
                const configSnap = await getDoc(doc(db, 'portal_cliente_config', subsiteAtualId));
                if (configSnap.exists()) {
                    const cfg = configSnap.data();
                    empresa = { nome: cfg.empresa || empresa.nome, cor: cfg.cor || empresa.cor, texto: cfg.texto || empresa.texto };
                }
            } catch (_) {}

            await setDoc(doc(db, 'clientes_portal', credencial.user.uid), {
                uid: credencial.user.uid,
                idSubsite: subsiteAtualId,
                idDono: auth.currentUser?.uid || '',
                nome,
                telefone,
                telefoneNormalizado: telefone,
                username,
                emailAlias,
                empresa,
                ativo: true,
                criadoEm: new Date()
            });
            return { uid: credencial.user.uid, username, senha, existente: false };
        } catch (error) {
            if (credencial?.user) {
                try { await (await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')).deleteUser(credencial.user); } catch (_) {}
            }
            throw new Error(`Não foi possível gerar o acesso do cliente: ${error.message}`);
        } finally {
            try { await (await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')).signOut(authSecundario); } catch (_) {}
            try { await (await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js')).deleteApp(appSecundario); } catch (_) {}
        }
    }

    // Disponibiliza a mesma rotina para o formulário clássico de agendamento.
    window.neoFluxCriarAcessoClientePortal = criarAcessoClientePortal;

    async function suiteSaveRental(event) {
        event.preventDefault();
        if (!(await exigirDocumentoFiscalParaPDVNeo())) return;
        const msg = $suite('neo-suite-message');
        const submit = $suite('neo-pdv-save');
        if (!subsiteAtualId) return alert('Abra primeiro o seu subsite.');
        if (!suiteCart.length) return alert('Adicione pelo menos um produto ao carrinho.');
        const client = $suite('neo-pdv-client').value.trim();
        const pickup = $suite('neo-pdv-pickup').value;
        const ret = $suite('neo-pdv-return').value;
        if (!client) return alert('Informe o nome do cliente.');
        if (!pickup || !ret || ret < pickup) return alert('Confira as datas: a devolução não pode ser anterior à retirada.');
        const totals = suitePDVTotals();
        if (totals.discount > totals.products + totals.services) return alert('O desconto não pode ser maior que o subtotal da locação.');
        if (totals.paid > totals.total) return alert('O valor recebido não pode ultrapassar o total da locação. Registre a caução separadamente.');
        if (submit) submit.disabled = true;
        try {
            if (msg) msg.textContent = 'Conferindo estoque e salvando a locação…';
            const fresh = await suiteLoad();
            const latestRentals = fresh.rentals;
            for (const cartItem of suiteCart) {
                const product = fresh.products.find(p => p.id === cartItem.produtoId);
                if (!product) throw new Error(`O produto "${cartItem.nome}" não está mais no catálogo.`);
                const available = Math.max(0, Math.floor(suiteNum(product.quantidade)) - suiteProductBooked(product, latestRentals, pickup, ret));
                if (cartItem.quantidade > available) throw new Error(`Estoque insuficiente para "${cartItem.nome}". Disponível para o período: ${available}. Atualize a lista e ajuste o carrinho.`);
            }
            const now = new Date();
            const numero = `LOC-${now.getFullYear()}-${String(Date.now()).slice(-6)}`;
            const statusLocacao = totals.paid >= totals.total && totals.total > 0 ? 'reservado' : 'aguardando_pagamento';
            const items = suiteCart.map(item => ({
                produtoId: item.produtoId,
                nome: item.nome,
                quantidade: item.quantidade,
                precoUnitario: item.precoUnitario,
                subtotal: item.quantidade * item.precoUnitario * totals.days
            }));
            const data = {
                idSubsite: subsiteAtualId,
                numeroLocacao: numero,
                nome: client,
                telefone: $suite('neo-pdv-phone').value.trim(),
                cpf: '',
                data: pickup,
                dataRetirada: pickup,
                dataDevolucao: ret,
                tipoEvento: $suite('neo-pdv-event-type').value.trim(),
                enderecoEvento: $suite('neo-pdv-address').value.trim(),
                tema: $suite('neo-pdv-event-type').value.trim(),
                local: $suite('neo-pdv-address').value.trim(),
                pecas: items.map(item => item.nome),
                itensLocacao: items,
                total: totals.total.toFixed(2),
                sinal: totals.paid.toFixed(2),
                custo: '0.00',
                frete: totals.delivery.toFixed(2),
                taxaMontagem: totals.assembly.toFixed(2),
                taxaDesmontagem: totals.disassembly.toFixed(2),
                desconto: totals.discount.toFixed(2),
                caucao: totals.deposit.toFixed(2),
                formaPagamento: $suite('neo-pdv-payment').value,
                obs: $suite('neo-pdv-notes').value.trim(),
                statusLocacao,
                criadoEm: new Date(),
                atualizadoEm: new Date()
            };
            const acessoCliente = await criarAcessoClientePortal(data);
            data.clienteUid = acessoCliente.uid;
            const saved = await addDoc(collection(db, 'festas'), data);
            // Mantém o histórico de locações junto ao cadastro de cada item do catálogo.
            for (const item of items) {
                const produtoAtual = fresh.products.find(p => p.id === item.produtoId);
                if (!produtoAtual) continue;
                try {
                    await updateDoc(doc(db, 'catalogo', item.produtoId), {
                        historicoLocacoes: [...(Array.isArray(produtoAtual.historicoLocacoes) ? produtoAtual.historicoLocacoes : []), { locacaoId: saved.id, numeroLocacao: numero, cliente: client, dataRetirada: pickup, dataDevolucao: ret, quantidade: item.quantidade, status: statusLocacao, registradoEm: new Date() }]
                    });
                } catch (historicoError) { console.warn('Locação salva, mas o histórico do item não foi atualizado:', historicoError); }
            }
            try {
                if (typeof ccCadastrarDaFesta === 'function') await ccCadastrarDaFesta(data);
            } catch (clientError) {
                console.warn('Locação salva; cadastro auxiliar do cliente não foi concluído:', clientError);
            }
            if (msg) msg.textContent = `Locação ${numero} salva com sucesso. Acesso do cliente vinculado.`;
            const credenciais = acessoCliente.existente
                ? `\n\nEste cliente já possui acesso.\nUsuário: ${acessoCliente.username || 'já cadastrado'}\nA senha existente não pode ser recuperada aqui.`
                : `\n\nACESSO DO CLIENTE\nUsuário: ${acessoCliente.username}\nSenha inicial: ${acessoCliente.senha}\nPágina: ${window.location.origin}${window.location.pathname.replace(/[^/]*$/, 'cliente.html')}`;
            alert(`Locação salva!\nNúmero: ${numero}\nTotal: ${suiteMoney(totals.total)}\nSaldo pendente: ${suiteMoney(totals.balance)}${credenciais}`);
            suiteCart = [];
            $suite('neo-pdv-form').reset();
            $suite('neo-pdv-pickup').value = suiteToday();
            $suite('neo-pdv-return').value = suiteToday();
            $suite('neo-pdv-products').innerHTML = '';
            suiteRenderCart();
            await suiteInitPDV();
            if (typeof carregarFestas === 'function') await carregarFestas(subsiteAtualId);
        } catch (error) {
            console.error('Erro ao salvar locação no PDV:', error);
            if (msg) msg.textContent = `Não foi possível salvar a locação: ${error.message}`;
            alert(`Não foi possível salvar a locação: ${error.message}`);
        } finally {
            if (submit) submit.disabled = false;
        }
    }

    async function suiteRefreshRentals() {
        const list = $suite('neo-rentals-list');
        const msg = $suite('neo-suite-message');
        try {
            if (msg) msg.textContent = 'Carregando locações…';
            const { rentals } = await suiteLoad();
            suiteRentalsCache = rentals;
            suiteRenderRentals();
            if (msg) msg.textContent = `${rentals.length} locação(ões) encontrada(s).`;
        } catch (error) {
            console.error('Falha ao carregar locações:', error);
            if (list) list.innerHTML = `<div class="neo-suite-empty">Erro ao carregar locações: ${suiteEsc(error.message)}</div>`;
            if (msg) msg.textContent = 'Verifique a conexão e as regras de acesso do Firestore.';
        }
    }
    function suiteRenderRentals() {
        const list = $suite('neo-rentals-list');
        const msg = $suite('neo-suite-message');
        if (!list) return;
        const term = ($suite('neo-rentals-search')?.value || '').trim().toLocaleLowerCase('pt-BR');
        const statusFilter = $suite('neo-rentals-status')?.value || '';
        const rentals = suiteRentalsCache.filter(r => {
            const text = `${r.numeroLocacao || ''} ${r.nome || ''} ${r.telefone || ''} ${r.tema || ''}`.toLocaleLowerCase('pt-BR');
            return (!term || text.includes(term)) && (!statusFilter || suiteGetStatus(r) === statusFilter);
        }).sort((a, b) => suiteDateString(b.dataRetirada || b.data).localeCompare(suiteDateString(a.dataRetirada || a.data)));
        if (!rentals.length) {
            list.innerHTML = '<div class="neo-suite-empty">Nenhuma locação corresponde aos filtros.</div>';
            return;
        }
        const statuses = ['orcamento','aguardando_pagamento','reservado','preparacao','pronto','em_locacao','em_devolucao','em_conferencia','concluido','cancelado'];
        list.innerHTML = rentals.map(r => {
            const total = suiteNum(r.total);
            const paid = suiteNum(r.sinal);
            const itemText = Array.isArray(r.itensLocacao) && r.itensLocacao.length
                ? r.itensLocacao.map(i => `${i.quantidade}× ${i.nome}`).join(', ')
                : (Array.isArray(r.pecas) ? r.pecas.join(', ') : 'Itens não detalhados');
            return `<article class="neo-suite-row" style="align-items:flex-start">
              <div style="flex:1;min-width:220px">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><strong>${suiteEsc(r.numeroLocacao || `Locação ${r.id.slice(0,6)}`)}</strong><span class="neo-suite-pill">${suiteEsc(suiteStatusLabel(suiteGetStatus(r)))}</span></div>
                <div style="margin-top:5px">${suiteEsc(r.nome || 'Cliente não informado')} · ${suiteEsc(r.telefone || 'Sem telefone')}</div>
                <div class="neo-suite-muted">Retirada: ${suiteDateBR(r.dataRetirada || r.data)} · Devolução: ${suiteDateBR(r.dataDevolucao || r.data)}</div>
                <div class="neo-suite-muted">${suiteEsc(itemText)}</div>
                <div style="margin-top:7px"><strong>${suiteMoney(total)}</strong> <span class="neo-suite-muted">· Recebido ${suiteMoney(paid)} · Pendente ${suiteMoney(Math.max(0,total-paid))}</span></div>
              </div>
              <div style="min-width:180px;display:grid;gap:7px">
                <label for="neo-rental-status-${suiteEsc(r.id)}">Atualizar status</label>
                <select id="neo-rental-status-${suiteEsc(r.id)}" data-neo-rental-status="${suiteEsc(r.id)}">${statuses.map(s => `<option value="${s}" ${suiteGetStatus(r)===s?'selected':''}>${suiteEsc(suiteStatusLabel(s))}</option>`).join('')}</select>
                <button type="button" class="neo-suite-btn" data-neo-rental-save="${suiteEsc(r.id)}">Salvar status</button>
              </div>
            </article>`;
        }).join('');
        list.querySelectorAll('[data-neo-rental-save]').forEach(button => button.addEventListener('click', async () => {
            const id = button.dataset.neoRentalSave;
            const select = list.querySelector(`[data-neo-rental-status="${CSS.escape(id)}"]`);
            if (!select || !id) return;
            const newStatus = select.value;
            button.disabled = true;
            try {
                await updateDoc(doc(db, 'festas', id), { statusLocacao: newStatus, atualizadoEm: new Date() });
                const current = suiteRentalsCache.find(r => r.id === id);
                if (current) current.statusLocacao = newStatus;
                if (msg) msg.textContent = 'Status da locação atualizado.';
                suiteRenderRentals();
            } catch (error) {
                console.error('Erro ao atualizar status da locação:', error);
                alert(`Não foi possível atualizar o status: ${error.message}`);
                button.disabled = false;
            }
        }));
    }

    $suite('neo-suite-open-dashboard')?.addEventListener('click', () => suiteOpen('dashboard'));
    $suite('neo-suite-open-pdv')?.addEventListener('click', () => suiteOpen('pdv'));
    $suite('neo-suite-open-rentals')?.addEventListener('click', () => suiteOpen('rentals'));
    $suite('neo-suite-close')?.addEventListener('click', suiteClose);
    $suite('neo-suite-modal')?.addEventListener('click', event => {
        if (event.target === $suite('neo-suite-modal')) suiteClose();
    });
    document.querySelectorAll('[data-neo-suite-tab]').forEach(button => button.addEventListener('click', () => suiteShowTab(button.dataset.neoSuiteTab)));
    $suite('neo-dash-refresh')?.addEventListener('click', suiteRefreshDashboard);
    $suite('neo-pdv-form')?.addEventListener('submit', suiteSaveRental);
    $suite('neo-pdv-search')?.addEventListener('input', suiteRenderProducts);
    ['neo-pdv-pickup','neo-pdv-return'].forEach(id => $suite(id)?.addEventListener('change', async () => {
        if ($suite('neo-pdv-return').value && $suite('neo-pdv-pickup').value && $suite('neo-pdv-return').value < $suite('neo-pdv-pickup').value) {
            $suite('neo-suite-message').textContent = 'A data de devolução não pode ser anterior à retirada.';
        }
        suiteRenderProducts();
        suiteRenderCart();
    }));
    ['neo-pdv-delivery','neo-pdv-assembly','neo-pdv-disassembly','neo-pdv-discount','neo-pdv-deposit','neo-pdv-paid'].forEach(id => $suite(id)?.addEventListener('input', suiteRenderCart));
    $suite('neo-pdv-clear')?.addEventListener('click', () => {
        if (!confirm('Limpar os dados desta locação?')) return;
        suiteCart = [];
        $suite('neo-pdv-form').reset();
        $suite('neo-pdv-pickup').value = suiteToday();
        $suite('neo-pdv-return').value = suiteToday();
        suiteRenderCart();
        suiteRenderProducts();
    });
    $suite('neo-rentals-refresh')?.addEventListener('click', suiteRefreshRentals);
    $suite('neo-rentals-search')?.addEventListener('input', suiteRenderRentals);
    $suite('neo-rentals-status')?.addEventListener('change', suiteRenderRentals);

    // Permite abrir os módulos por integração futura sem alterar a API existente.
    window.neoFluxAbrirModulo = suiteOpen;
    console.log('Neo Flux Dashboard, PDV inteligente e Gestão de locações carregados.');
})();

/* =====================================================
   NEO FLUX — ENTREGAS, RETIRADAS E LOGÍSTICA
   Dados isolados por idSubsite no Firestore.
===================================================== */
(function configurarModuloLogistica(){
 const $log=id=>document.getElementById(id);
 const sec=$log('neo-logistica'),cards=$log('subsite-cards-grid');
 if(!sec||!cards)return;
 // Transforma o módulo em um painel de tela inteira e os formulários em janelas fixas.
 const header=sec.firstElementChild;
 if(header)header.classList.add('log-main-header');
 const articleGrid=sec.querySelector('div[style*="repeat(auto-fit,minmax(min(100%,280px),1fr))"]');
 const artigos=articleGrid?[...articleGrid.querySelectorAll(':scope > article.log-card')]:[];
 if(articleGrid&&artigos.length){
  const topicos=document.createElement('div');topicos.className='log-topic-grid';topicos.id='logistica-topicos';
  const descricoes=[
   'Cadastre veículos, placas, modelos e capacidade de carga.',
   'Organize motoristas, ajudantes e contatos da equipe.',
   'Programe entregas e retiradas, calcule taxas e atribua responsáveis.',
   'Consulte a agenda, acompanhe rotas e agrupe operações por região.',
   'Registre abastecimentos, quilometragem e despesas da frota.',
   'Finalize entregas com assinatura, foto e localização opcional.',
   'Consulte separadamente todas as entregas e retiradas concluídas.'
  ];
  artigos.forEach((art,i)=>{
   const titulo=art.querySelector('h3')?.textContent?.trim()||`Operação ${i+1}`;
   const topic=document.createElement('article');topic.className='log-topic-card';
   const icon=document.createElement('div');icon.textContent=['🚚','👥','📅','🧭','⛽','📦','✅'][i]||'📋';icon.style.cssText='font-size:27px;color:#00d2ff';
   const h=document.createElement('h3');h.textContent=titulo.replace(/^[^\p{L}\p{N}]+/u,'').trim();
   const p=document.createElement('p');p.textContent=descricoes[i]||'Acesse e gerencie esta área da logística.';
   const open=document.createElement('button');open.type='button';open.textContent='Abrir';
   const modal=document.createElement('div');modal.className='log-modal';modal.setAttribute('aria-hidden','true');modal.dataset.logModal=String(i);
   const dialog=document.createElement('div');dialog.className='log-modal-dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
   const modalHead=document.createElement('div');modalHead.className='log-modal-head';
   const modalTitle=document.createElement('h3');modalTitle.textContent=h.textContent;
   const closeTop=document.createElement('button');closeTop.type='button';closeTop.className='log-modal-close';closeTop.textContent='Fechar';
   modalHead.append(modalTitle,closeTop);dialog.append(modalHead,art);
   const actions=document.createElement('div');actions.className='log-modal-actions';
   const save=art.querySelector(':scope > button[id^="log-salvar-"],:scope > button#log-salvar-evento,:scope > button#log-finalizar-evento');
   if(save)actions.append(save);
   const closeBottom=document.createElement('button');closeBottom.type='button';closeBottom.className='log-modal-close';closeBottom.textContent='Fechar';actions.append(closeBottom);dialog.append(actions);modal.append(dialog);sec.append(modal);
   const fechar=()=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('logistica-modal-open');};
   const abrir=()=>{document.querySelectorAll('#neo-logistica .log-modal.open').forEach(m=>{m.classList.remove('open');m.setAttribute('aria-hidden','true')});modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('logistica-modal-open');closeTop.focus();};
   open.addEventListener('click',abrir);closeTop.addEventListener('click',fechar);closeBottom.addEventListener('click',fechar);
   modal.addEventListener('click',ev=>{if(ev.target===modal)fechar()});
   topic.append(icon,h,p,open);topicos.append(topic);
  });
  articleGrid.replaceWith(topicos);
 }
 const sair=$log('logistica-voltar');if(sair)sair.textContent='Sair';
 sec.classList.add('log-fullscreen');
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){const m=sec.querySelector('.log-modal.open');if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true');document.body.classList.remove('logistica-modal-open');}}});
 let veiculos=[],equipe=[],eventos=[],despesas=[],geo=null;
 const canvas=$log('log-assinatura-canvas'),ctx=canvas?.getContext('2d');let assinando=false,assinaturaFeita=false;
 if(ctx){ctx.strokeStyle='#111';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';}
 function pontoAssinatura(ev){const r=canvas.getBoundingClientRect();return {x:(ev.clientX-r.left)*(canvas.width/r.width),y:(ev.clientY-r.top)*(canvas.height/r.height)};}
 canvas?.addEventListener('pointerdown',ev=>{assinando=true;assinaturaFeita=true;canvas.setPointerCapture(ev.pointerId);const p=pontoAssinatura(ev);ctx.beginPath();ctx.moveTo(p.x,p.y);});
 canvas?.addEventListener('pointermove',ev=>{if(!assinando)return;const p=pontoAssinatura(ev);ctx.lineTo(p.x,p.y);ctx.stroke();});
 ['pointerup','pointercancel','lostpointercapture'].forEach(evt=>canvas?.addEventListener(evt,()=>{assinando=false;}));
 $log('log-limpar-assinatura')?.addEventListener('click',()=>{if(ctx)ctx.clearRect(0,0,canvas.width,canvas.height);assinaturaFeita=false;});
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const val=id=>String($log(id)?.value??'').trim();
 const num=id=>Math.max(0,Number(val(id))||0);
 const brl=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const dataBR=v=>{if(!v)return 'Data não informada';const d=new Date(v);return Number.isNaN(d.getTime())?v:d.toLocaleString('pt-BR');};
 const msg=t=>{if($log('log-status'))$log('log-status').textContent=t;};
 const ref=(col,id)=>doc(db,col,id);
 async function buscar(col){if(!subsiteAtualId)throw Error('Abra uma empresa/subsite antes de usar a logística.');const snap=await getDocs(query(collection(db,col),where('idSubsite','==',subsiteAtualId)));return snap.docs.map(d=>({id:d.id,...d.data()}));}
 function esconderListas(abrir){const ids=['titulo-lista-festas','lista-pastas-container','lista-festas-criadas','btn-abrir-modal-pasta'];ids.forEach(id=>{const el=$log(id);if(el)(id==='titulo-lista-festas'?el.parentElement:id==='btn-abrir-modal-pasta'?el.parentElement:el).hidden=abrir;});}
 function navegar(abrir){
  sec.hidden=!abrir;sec.style.display=abrir?'block':'none';
  cards.hidden=abrir;cards.style.display=abrir?'none':'grid';
  esconderListas(abrir);
  document.body.classList.toggle('logistica-open',abrir);
  if(abrir){
   sec.scrollTop=0;
   carregar().catch(e=>{console.error('Logística:',e);msg('Erro ao carregar logística: '+(e?.message||e));});
  }else{
   sec.querySelectorAll('.log-modal.open').forEach(m=>{m.classList.remove('open');m.setAttribute('aria-hidden','true')});
   document.body.classList.remove('logistica-modal-open');
  }
 }
 // Disponibiliza a navegação e usa delegação para continuar funcionando mesmo se o cartão for recriado.
 window.neoFluxAbrirLogistica=navegar;
 document.addEventListener('click',ev=>{
  const abrir=ev.target?.closest?.('#btn-abrir-logistica');
  if(abrir){ev.preventDefault();ev.stopPropagation();navegar(true);return;}
  const voltar=ev.target?.closest?.('#logistica-voltar');
  if(voltar){ev.preventDefault();ev.stopPropagation();navegar(false);}
 },true);
 async function sincronizarRotasPDV(festas, eventosAtuais){
  const existentes=new Set(eventosAtuais.filter(e=>e.idFesta).map(e=>`${e.idFesta}::${e.tipo}`));
  const lote=writeBatch(db);let quantidade=0;
  festas.forEach(f=>{
   if(!f.id||f.entregaPor!=='loja'||String(f.status||'').toLowerCase()==='cancelado')return;
   const tipos=['entrega'];if(f.logisticaTipo==='entrega_retirada')tipos.push('retirada');
   tipos.forEach(tipo=>{
    if(existentes.has(`${f.id}::${tipo}`))return;
    const retirada=tipo==='retirada';
    const statusOriginal=retirada?f.retiradaStatus:f.entregaStatus;
    const concluida=['entregue','retirada_concluida','concluida','concluído'].includes(String(statusOriginal||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
    const idEvento=`${f.id}_${tipo}`;
    lote.set(doc(db,'logisticaEventos',idEvento),{
     idSubsite:f.idSubsite,idFesta:f.id,rotaId:f.id,rotaOrigem:'pdv',rotaGeradaAutomaticamente:true,origem:'pdv',
     tipo,data:retirada?(f.dataDevolucao||f.data): (f.dataRetirada||f.data),cliente:f.nome||'Cliente',
     endereco:f.enderecoEntrega||f.enderecoEvento||'',regiao:f.regiaoEntrega||'',
     veiculoId:f.logisticaVeiculoId||'',veiculoModelo:f.logisticaVeiculo||'',veiculoPlaca:f.logisticaPlaca||'',
     motoristaId:f.logisticaMotoristaId||'',motoristaNome:f.logisticaMotoristaNome||'',
     ajudanteId:f.logisticaAjudanteId||'',ajudanteNome:f.logisticaAjudanteNome||'',
     distancia:Number(f.logisticaDistanciaKm)||0,combustivelLitro:Number(f.logisticaCombustivelLitro)||0,
     consumoKmLitro:Number(f.logisticaConsumoKmLitro)||0,taxaKm:0,taxaRegiao:0,
     valorEstimado:retirada?Number(f.frete||0)/2:(f.logisticaTipo==='so_entrega'?Number(f.frete||0):Number(f.frete||0)/2),
     status:concluida?'concluida':'agendada',concluidaEm:concluida?(retirada?f.retiradaConcluidaEm:f.entregueEm)||null:null,
     observacoes:`Rota sincronizada automaticamente a partir do PDV · Locação ${f.id}`,criadoEm:new Date().toISOString()
    });quantidade++;
   });
  });
  if(quantidade)await lote.commit();
  return quantidade;
 }
 async function carregar(){
  if(!subsiteAtualId){msg('Abra uma empresa/subsite para carregar os dados.');return;}
  msg('Carregando dados da logística…');
  [veiculos,equipe,eventos,despesas]=await Promise.all([buscar('logisticaVeiculos'),buscar('logisticaEquipe'),buscar('logisticaEventos'),buscar('logisticaDespesas')]);
  // Recupera automaticamente rotas de vendas do PDV que não chegaram a ser criadas anteriormente.
  let erroSincronizacaoRotas=null;
  try{
   const snapFestas=await getDocs(query(collection(db,'festas'),where('idSubsite','==',subsiteAtualId)));
   const festasPDV=snapFestas.docs.map(d=>({id:d.id,...d.data()}));
   const criadas=await sincronizarRotasPDV(festasPDV,eventos);
   if(criadas)eventos=await buscar('logisticaEventos');
  }catch(syncError){erroSincronizacaoRotas=syncError;console.warn('Não foi possível sincronizar rotas antigas do PDV:',syncError);}
  render();msg(erroSincronizacaoRotas?`Dados carregados, mas não foi possível sincronizar rotas antigas: ${erroSincronizacaoRotas.message}. Confira as permissões de festas e logisticaEventos.`:'Dados atualizados.');
 }
 function preencherSelect(id,lista,rotulo){const el=$log(id);if(!el)return;const atual=el.value;el.innerHTML=`<option value="">${rotulo}</option>`+lista.map(x=>`<option value="${safe(x.id)}">${safe(x.nome||x.modelo||x.placa||'Registro')}</option>`).join('');if(lista.some(x=>x.id===atual))el.value=atual;}
 const statusNormalizado=e=>String(e?.status||'agendada').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const eventoConcluido=e=>['concluida','concluido','entregue','entrega_concluida','retirada_concluida','finalizada','finalizado','completed'].includes(statusNormalizado(e));
 const eventoCancelado=e=>['cancelada','cancelado','canceled','cancelled'].includes(statusNormalizado(e));
 function render(){
  const pend=eventos.filter(x=>!eventoConcluido(x)&&!eventoCancelado(x)).length,ent=eventos.filter(x=>x.tipo==='entrega'&&!eventoCancelado(x)).length,ret=eventos.filter(x=>x.tipo==='retirada'&&!eventoCancelado(x)).length,total=despesas.reduce((a,x)=>a+(Number(x.combustivel)||0)+(Number(x.outros)||0),0);
  $log('logistica-kpis').innerHTML=[['Veículos',veiculos.length,'#00d2ff'],['Equipe',equipe.length,'#b57bff'],['Operações pendentes',pend,'#f39c12'],['Entregas / retiradas',`${ent} / ${ret}`,'#00d2ff'],['Despesas registradas',brl(total),'#f39c12']].map(([a,b,c])=>`<div style="background:#111318;border:1px solid #30333b;border-radius:10px;padding:12px"><small style="color:#9ba3af">${a}</small><strong style="display:block;color:${c};font-size:1.1rem;margin-top:5px">${b}</strong></div>`).join('');
  $log('log-lista-veiculos').innerHTML=veiculos.map(v=>`<div class="log-item"><strong>${safe(v.modelo)}</strong> · ${safe(v.placa)}<small>Capacidade: ${v.capacidade||0} ${safe(v.unidade||'')} · Consumo: ${Number(v.kmPorLitro)||0} km/L</small><button type="button" data-log-editar-consumo="${safe(v.id)}">Atualizar km/L</button></div>`).join('')||'<small style="color:#999">Nenhum veículo cadastrado.</small>';
  $log('log-lista-equipe').innerHTML=equipe.map(p=>`<div class="log-item"><strong>${safe(p.nome)}</strong> · ${safe(p.tipo)}<small>${safe(p.telefone||'Sem telefone')}</small></div>`).join('')||'<small style="color:#999">Nenhum integrante cadastrado.</small>';
  preencherSelect('log-veiculo-select',veiculos,'Veículo (opcional)');preencherSelect('log-despesa-veiculo',veiculos,'Selecione o veículo');preencherSelect('log-motorista-select',equipe.filter(p=>/motor/i.test(p.tipo)),'Motorista (opcional)');preencherSelect('log-ajudante-select',equipe.filter(p=>/ajud/i.test(p.tipo)),'Ajudante (opcional)');
  const filtroData=val('log-filtro-data'),filtroReg=val('log-filtro-regiao').toLowerCase(),filtroTipo=val('log-filtro-tipo');const lista=eventos.filter(e=>!eventoConcluido(e)&&!eventoCancelado(e)&&(!filtroData||String(e.data||'').slice(0,10)===filtroData)&&(!filtroReg||String(e.regiao||'').toLowerCase().includes(filtroReg))&&(!filtroTipo||e.tipo===filtroTipo)).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  const gruposRegiao=new Map();lista.forEach(e=>{const r=e.regiao||'Sem região';if(!gruposRegiao.has(r))gruposRegiao.set(r,[]);gruposRegiao.get(r).push(e);});
  $log('log-lista-eventos').innerHTML=[...gruposRegiao].map(([reg,items])=>`<section style="border:1px solid #303744;border-radius:9px;padding:10px;margin-bottom:10px"><h4 style="margin:0 0 8px;color:#00d2ff">📍 ${safe(reg)} · ${items.length} operação(ões)</h4>${items.map(e=>`<div class="log-item"><strong>${e.tipo==='entrega'?'ENTREGA':'RETIRADA'} · ${safe(e.cliente)}</strong><small>${dataBR(e.data)} · ${safe(e.endereco||'Sem endereço')}</small><small>Veículo: ${safe(veiculos.find(v=>v.id===e.veiculoId)?.modelo||'—')} · Motorista: ${safe(e.motoristaNome||'—')} · Distância: ${e.distancia||0} km · Taxa: ${brl(e.valorEstimado||0)} · Status: ${safe(e.status||'agendada')}</small>${e.observacoes?`<small>${safe(e.observacoes)}</small>`:''}<button type="button" data-log-status="${safe(e.id)}">${e.status==='em_rota'?'Marcar como pendente':'Iniciar rota'}</button><button type="button" data-log-delete="${safe(e.id)}">Excluir</button></div>`).join('')}</section>`).join('')||'<small style="color:#999">Nenhuma operação para os filtros selecionados.</small>';
  preencherSelect('log-comprovante-evento',eventos.filter(e=>!eventoConcluido(e)&&!eventoCancelado(e)),'Selecione uma operação pendente');
  $log('log-lista-despesas').innerHTML=despesas.slice().sort((a,b)=>String(b.data).localeCompare(String(a.data))).map(d=>`<div class="log-item"><strong>${safe(veiculos.find(v=>v.id===d.veiculoId)?.modelo||'Veículo')}</strong><small>${safe(d.data)} · KM: ${d.km||0} · Combustível: ${brl(d.combustivel)} · Outros: ${brl(d.outros)} · Total: ${brl((Number(d.combustivel)||0)+(Number(d.outros)||0))}</small>${safe(d.descricao||'')}</div>`).join('')||'<small style="color:#999">Nenhuma despesa registrada.</small>';
  $log('log-historico').innerHTML=eventos.filter(eventoConcluido).slice().sort((a,b)=>String(b.concluidaEm||'').localeCompare(String(a.concluidaEm||''))).map(e=>`<div class="log-item"><strong>${safe(e.tipo)} concluída — ${safe(e.cliente)}</strong><small>${dataBR(e.data)} · Recebido por: ${safe(e.assinatura||'Não informado')} · ${e.fotoUrl?`<a href="${safe(e.fotoUrl)}" target="_blank" rel="noopener" style="color:#00d2ff">Ver foto</a>`:'Sem foto'} · ${e.geo?`${e.geo.lat}, ${e.geo.lng}`:'Sem geolocalização'}</small></div>`).join('')||'<small style="color:#999">Ainda não há comprovantes concluídos.</small>';
 }
 $log('log-salvar-veiculo')?.addEventListener('click',async()=>{const modelo=val('log-veiculo-modelo'),placa=val('log-veiculo-placa').toUpperCase(),capacidade=num('log-veiculo-capacidade');const kmPorLitro=num('log-veiculo-km-litro');if(!modelo||!placa)return alert('Informe modelo e placa.');if(!(kmPorLitro>0))return alert('Informe quantos quilômetros o veículo faz por litro.');try{await neoFestasExigirLimite('veiculos');await addDoc(collection(db,'logisticaVeiculos'),{idSubsite:subsiteAtualId,modelo,placa,capacidade,unidade:val('log-veiculo-unidade'),kmPorLitro,criadoEm:new Date().toISOString()});['log-veiculo-modelo','log-veiculo-placa','log-veiculo-capacidade','log-veiculo-unidade','log-veiculo-km-litro'].forEach(id=>$log(id).value='');await carregar();}catch(e){console.error('Falha ao cadastrar veículo no Firestore:',e);alert(e.code==='permission-denied'?'O Firebase bloqueou o cadastro. Publique as regras de segurança do módulo Logística para a coleção logisticaVeiculos e confira se você é proprietário deste subsite.':'Erro ao cadastrar veículo: '+e.message);}});
 $log('log-lista-veiculos')?.addEventListener('click',async ev=>{const b=ev.target.closest('[data-log-editar-consumo]');if(!b)return;const v=veiculos.find(x=>x.id===b.dataset.logEditarConsumo);if(!v||v.idSubsite!==subsiteAtualId)return alert('Veículo não pertence a este subsite.');const valor=prompt(`Consumo médio de ${v.modelo} (${v.placa}) em km por litro:`,String(v.kmPorLitro||''));if(valor===null)return;const kmPorLitro=Number(String(valor).replace(',','.'));if(!Number.isFinite(kmPorLitro)||kmPorLitro<=0)return alert('Informe um consumo maior que zero.');try{await updateDoc(ref('logisticaVeiculos',v.id),{kmPorLitro,atualizadoEm:new Date().toISOString()});await carregar();}catch(e){alert('Não foi possível atualizar o consumo do veículo: '+e.message);}});
 $log('log-salvar-pessoa')?.addEventListener('click',async()=>{const nome=val('log-pessoa-nome'),tipo=val('log-pessoa-tipo'),telefone=val('log-pessoa-telefone');if(!nome||!tipo)return alert('Informe nome e função.');try{await neoFestasExigirLimite('equipeLogistica');await addDoc(collection(db,'logisticaEquipe'),{idSubsite:subsiteAtualId,nome,tipo,telefone,criadoEm:new Date().toISOString()});['log-pessoa-nome','log-pessoa-tipo','log-pessoa-telefone'].forEach(id=>$log(id).value='');await carregar();}catch(e){console.error('Falha ao cadastrar integrante no Firestore:',e);alert(e.code==='permission-denied'?'O Firebase bloqueou o cadastro. Publique as regras de segurança do módulo Logística e confira o acesso a este subsite.':'Erro ao cadastrar integrante: '+e.message);}});
 function calcularTaxa(){const km=num('log-distancia'),tk=num('log-taxa-km'),tr=num('log-taxa-regiao'),total=km*tk+tr;$log('log-calculo').textContent=`Custo estimado: ${brl(total)} (${km.toLocaleString('pt-BR')} km × ${brl(tk)} + ${brl(tr)} por região)`;return total;}
 ['log-distancia','log-taxa-km','log-taxa-regiao'].forEach(id=>$log(id)?.addEventListener('input',calcularTaxa));
 $log('log-salvar-evento')?.addEventListener('click',async()=>{const tipo=val('log-tipo'),data=val('log-data'),cliente=val('log-cliente'),endereco=val('log-endereco'),veiculoId=val('log-veiculo-select'),motoristaId=val('log-motorista-select'),ajudanteId=val('log-ajudante-select');if(!data||!cliente||!endereco)return alert('Informe data, cliente e endereço.');const km=num('log-distancia'),taxaKm=num('log-taxa-km'),taxaRegiao=num('log-taxa-regiao');const veiculo=veiculos.find(v=>v.id===veiculoId),motorista=equipe.find(p=>p.id===motoristaId),ajudante=equipe.find(p=>p.id===ajudanteId);try{await addDoc(collection(db,'logisticaEventos'),{idSubsite:subsiteAtualId,tipo,data,cliente,endereco,regiao:val('log-regiao'),veiculoId,motoristaId,motoristaNome:motorista?.nome||'',ajudanteId,ajudanteNome:ajudante?.nome||'',distancia:km,taxaKm,taxaRegiao,valorEstimado:calcularTaxa(),observacoes:val('log-observacoes'),status:'agendada',criadoEm:new Date().toISOString()});['log-data','log-cliente','log-endereco','log-regiao','log-distancia','log-taxa-km','log-taxa-regiao','log-observacoes'].forEach(id=>$log(id).value='');await carregar();msg('Operação agendada com sucesso.');}catch(e){alert('Erro ao agendar operação: '+e.message);}});
 $log('log-lista-eventos')?.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;try{const id=b.dataset.logStatus||b.dataset.logDelete;if(!id)return;const atual=eventos.find(x=>x.id===id);if(!atual||atual.idSubsite!==subsiteAtualId)throw Error('Operação não pertence a este subsite.');if(b.dataset.logDelete){if(!confirm('Excluir esta operação da agenda?'))return;await deleteDoc(ref('logisticaEventos',id));}else{await updateDoc(ref('logisticaEventos',id),{status:atual.status==='em_rota'?'agendada':'em_rota',atualizadoEm:new Date().toISOString()});}await carregar();}catch(e){alert('Não foi possível atualizar: '+e.message);}});
 ['log-filtro-data','log-filtro-regiao','log-filtro-tipo'].forEach(id=>$log(id)?.addEventListener('input',render));
 $log('log-localizacao')?.addEventListener('click',()=>{if(!navigator.geolocation)return alert('Geolocalização não suportada neste navegador.');$log('log-coordenadas').textContent='Obtendo localização…';navigator.geolocation.getCurrentPosition(pos=>{geo={lat:pos.coords.latitude,lng:pos.coords.longitude,precisao:pos.coords.accuracy};$log('log-coordenadas').textContent=`${geo.lat.toFixed(6)}, ${geo.lng.toFixed(6)} (±${Math.round(geo.precisao)} m)`;},err=>{$log('log-coordenadas').textContent='Não foi possível obter localização.';alert('Geolocalização indisponível: '+err.message);},{enableHighAccuracy:true,timeout:10000});});
 $log('log-finalizar-evento')?.addEventListener('click',async()=>{const id=val('log-comprovante-evento'),assinatura=val('log-assinatura'),fotoUrl=val('log-foto-url');if(!id)return alert('Selecione a operação.');if(fotoUrl&&!/^https:\/\//i.test(fotoUrl))return alert('A foto deve usar uma URL HTTPS válida.');if(assinaturaFeita&&!assinatura)return alert('Informe o nome de quem assinou. A assinatura é opcional.');const evento=eventos.find(e=>e.id===id);if(!evento||evento.idSubsite!==subsiteAtualId)return alert('Operação inválida.');try{await updateDoc(ref('logisticaEventos',id),{status:'concluida',assinatura:assinatura||'',assinaturaImagem:assinaturaFeita?canvas.toDataURL('image/png'):'',fotoUrl,geo,concluidaEm:new Date().toISOString()});if(evento.idFesta){try{await updateDoc(doc(db,'festas',evento.idFesta),evento.tipo==='entrega'?{entregaStatus:'entregue',entregueEm:new Date()}:{retiradaStatus:'retirada_concluida',retiradaConcluidaEm:new Date()});}catch(festaStatusError){console.warn('Evento concluído, mas o status da locação não foi atualizado:',festaStatusError);}}$log('log-assinatura').value='';$log('log-foto-url').value='';geo=null;if(ctx)ctx.clearRect(0,0,canvas.width,canvas.height);assinaturaFeita=false;$log('log-coordenadas').textContent='Localização não capturada';await carregar();msg('Comprovante salvo e operação concluída.');}catch(e){alert('Erro ao salvar comprovante: '+e.message);}});
 $log('log-salvar-despesa')?.addEventListener('click',async()=>{const veiculoId=val('log-despesa-veiculo'),data=val('log-despesa-data'),km=num('log-despesa-km');if(!veiculoId||!data)return alert('Selecione veículo e data.');try{await addDoc(collection(db,'logisticaDespesas'),{idSubsite:subsiteAtualId,veiculoId,data,km,combustivel:num('log-despesa-combustivel'),outros:num('log-despesa-outros'),descricao:val('log-despesa-desc'),criadoEm:new Date().toISOString()});['log-despesa-data','log-despesa-km','log-despesa-combustivel','log-despesa-outros','log-despesa-desc'].forEach(id=>$log(id).value='');await carregar();}catch(e){alert('Erro ao registrar despesa: '+e.message);}});
})();


// Integração do adicional NeoFlux Store com a tela de pagamento padrão.
window.neoStoreAbrirTelaPagamento = async function(){
  window.neoStoreCheckout = true;
  try { localStorage.setItem('neo_store_checkout','1'); } catch(_){}
  const titulo=document.getElementById('resumo-plano-pagamento'); if(titulo)titulo.textContent='NeoFlux Store — 30 dias';
  const nome=document.getElementById('neo-nome-plano'); if(nome)nome.textContent='NeoFlux Store (30 dias)';
  const valor=document.getElementById('neo-valor-plano'); if(valor)valor.textContent='R$ 99,99';
  const implantacao=document.getElementById('neo-valor-implantacao'); if(implantacao)implantacao.textContent='R$ 0,00';
  const total=document.getElementById('neo-valor-total'); if(total)total.textContent='R$ 99,99';
  const linhaStore=document.getElementById('neo-linha-store-addon');if(linhaStore)linhaStore.hidden=true;
  const desc=document.getElementById('neo-payment-description'); if(desc)desc.textContent='Pague R$ 99,99 via Pix para contratar 30 dias do NeoFlux Store.';
  const botao=document.getElementById('btn-ir-para-login'); if(botao)botao.textContent='Já paguei';
  const form=document.getElementById('neo-confirmacao-pagamento'); if(form)form.hidden=true;
  const enviado=document.getElementById('neo-pagamento-enviado'); if(enviado){enviado.hidden=true;enviado.dataset.enviado='false';}
  const status=document.getElementById('neo-confirmacao-status');if(status)status.textContent='';
  const pagamentoId=localStorage.getItem('neo_store_pagamento_id');if(pagamentoId){localStorage.removeItem('neo_store_pagamento_id');}
  if(typeof neoAtualizarPixPlano==='function') await neoAtualizarPixPlano(99.99);
  if(typeof mostrarTela==='function') mostrarTela('tela-pagamento');
};
