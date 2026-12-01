
import { db } from "./firebase-config.js";

import {
    doc,
    getDoc,
    updateDoc,
    collection,
    query,
    where,
    getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* =========================================================
   NEO WAVE — ASSISTENTE INTELIGENTE NEO FLUX
   ========================================================= */

const NEO_WAVE_VERSION = "3.0.0";

let subsiteAtualIdWave = null;
let pecasWave = [];
let tutorialIndexWave = 0;
let tutorialEtapasWave = [];
let tutorialAtivoWave = false;

/* =========================================================
   CONFIGURAÇÃO DE PLANOS
   ========================================================= */

function obterPlanoWave() {
    return String(window.planoAtualNeoWave || "start")
        .trim()
        .toLowerCase();
}

function obterRecursosWave() {
    const plano = obterPlanoWave();

    const planos = {
        start: {
            kits: false,
            relatorios: false,
            analista: false,
            contratos: false
        },

        pro: {
            kits: true,
            relatorios: true,
            analista: false,
            contratos: false
        },

        elite: {
            kits: true,
            relatorios: true,
            analista: true,
            contratos: false
        },

        elite_premium: {
            kits: true,
            relatorios: true,
            analista: true,
            contratos: true
        },

        fvm_start: {
            kits: false,
            relatorios: false,
            analista: false,
            contratos: false
        },

        fvm_pro: {
            kits: true,
            relatorios: true,
            analista: false,
            contratos: false
        },

        fvm_elite: {
            kits: true,
            relatorios: true,
            analista: true,
            contratos: false
        },

        fvm_elite_premium: {
            kits: true,
            relatorios: true,
            analista: true,
            contratos: true
        }
    };

    return planos[plano] || planos.start;
}

function recursoDisponivelWave(recurso) {
    return Boolean(obterRecursosWave()[recurso]);
}

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function elementoWave(id) {
    return document.getElementById(id);
}

function textoSeguroWave(valor) {
    return String(valor ?? "").trim();
}

function normalizarWave(valor) {
    return textoSeguroWave(valor)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function mostrarAvisoWave(mensagem) {
    if (typeof window.mostrarNotificacao === "function") {
        window.mostrarNotificacao(mensagem);
    } else {
        alert(mensagem);
    }
}

function obterSubsiteWave() {
    return (
        subsiteAtualIdWave ||
        window.subsiteAtualId ||
        window.idSubsiteAtual ||
        null
    );
}

/* =========================================================
   TUTORIAL INTERATIVO
   ========================================================= */

function montarEtapasTutorialWave() {
    const recursos = obterRecursosWave();

    const etapas = [
        {
            titulo: "Bem-vindo ao Neo Wave!",
            texto: "Olá! Sou o Neo Wave, seu assistente virtual. Vou apresentar as principais ferramentas do seu painel e ajudar você a aproveitar melhor a Neo Flux."
        },
        {
            titulo: "Painel principal",
            texto: "Aqui você acompanha as principais informações da sua operação. Utilize os atalhos para acessar os módulos disponíveis no seu plano."
        },
        {
            titulo: "Eventos e pedidos",
            texto: "Organize seus eventos, acompanhe pedidos e consulte as informações importantes da sua operação."
        },
        {
            titulo: "Catálogo e estoque",
            texto: "No catálogo você pode consultar seus produtos e acompanhar as quantidades cadastradas."
        },
        {
            titulo: "Orçamentos",
            texto: "Utilize a área de orçamento para organizar solicitações, valores e informações dos seus clientes."
        }
    ];

    if (recursos.kits) {
        etapas.push({
            titulo: "Kits",
            texto: "Seu plano permite utilizar o módulo de kits. Organize conjuntos de produtos e facilite a preparação dos pedidos."
        });
    }

    if (recursos.relatorios) {
        etapas.push({
            titulo: "Relatórios",
            texto: "Consulte os relatórios disponíveis para acompanhar o desempenho da sua operação."
        });
    }

    if (recursos.analista) {
        etapas.push({
            titulo: "Analista",
            texto: "O módulo Analista oferece recursos adicionais de análise e acompanhamento."
        });
    }

    if (recursos.contratos) {
        etapas.push({
            titulo: "Contratos",
            texto: "Você também possui acesso ao módulo de contratos, conforme os recursos disponibilizados no seu plano."
        });
    }

    etapas.push({
        titulo: "Assistente Neo Wave",
        texto: "Você pode abrir este assistente sempre que precisar. Digite uma pergunta no chat para receber orientações sobre os módulos."
    });

    etapas.push({
        titulo: "Tudo pronto!",
        texto: "Seu painel está pronto para uso. Explore os recursos disponíveis e conte comigo quando precisar!"
    });

    return etapas;
}

function fecharTutorialWave() {
    const overlay = elementoWave("neo-wave-tour-overlay");

    if (overlay) {
        overlay.remove();
    }

    document.querySelectorAll(".neo-wave-tour-destaque")
        .forEach(el => el.classList.remove("neo-wave-tour-destaque"));

    tutorialAtivoWave = false;
}

function renderizarTutorialWave() {
    if (!tutorialEtapasWave.length) return;

    let overlay = elementoWave("neo-wave-tour-overlay");

    if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "neo-wave-tour-overlay";
        document.body.appendChild(overlay);
    }

    const etapa = tutorialEtapasWave[tutorialIndexWave];
    const total = tutorialEtapasWave.length;

    overlay.innerHTML = `
        <div class="neo-wave-tour-caixa">
            <div style="font-size:28px">✨</div>
            <p class="neo-wave-tour-progresso">
                ETAPA ${tutorialIndexWave + 1} DE ${total}
            </p>
            <h3></h3>
            <p class="neo-wave-tour-texto"></p>
            <div class="neo-wave-tour-botoes">
                <button type="button" data-wave-action="sair">
                    Pular tutorial
                </button>
                <button type="button" data-wave-action="voltar">
                    Voltar
                </button>
                <button type="button"
                    class="neo-wave-tour-proximo"
                    data-wave-action="proximo">
                    ${tutorialIndexWave === total - 1 ? "Concluir" : "Próximo"}
                </button>
            </div>
        </div>
    `;

    overlay.querySelector("h3").textContent = etapa.titulo;
    overlay.querySelector(".neo-wave-tour-texto").textContent = etapa.texto;

    const voltar = overlay.querySelector('[data-wave-action="voltar"]');
    voltar.disabled = tutorialIndexWave === 0;

    overlay.querySelectorAll("[data-wave-action]").forEach(botao => {
        botao.addEventListener("click", () => {
            const acao = botao.dataset.waveAction;

            if (acao === "sair") {
                fecharTutorialWave();
                salvarTutorialConcluidoWave();
                return;
            }

            if (acao === "voltar" && tutorialIndexWave > 0) {
                tutorialIndexWave--;
                renderizarTutorialWave();
                return;
            }

            if (acao === "proximo") {
                if (tutorialIndexWave < total - 1) {
                    tutorialIndexWave++;
                    renderizarTutorialWave();
                } else {
                    fecharTutorialWave();
                    salvarTutorialConcluidoWave();
                }
            }
        });
    });
}

function chaveTutorialWave() {
    return `neowave_tutorial_v3_${obterSubsiteWave() || "geral"}`;
}

function salvarTutorialConcluidoWave() {
    try {
        localStorage.setItem(chaveTutorialWave(), "concluido");
    } catch (erro) {
        console.warn("Não foi possível salvar o tutorial:", erro);
    }
}

function iniciarTutorialNeoWave(forcar = false) {
    if (tutorialAtivoWave) return;

    try {
        if (!forcar && localStorage.getItem(chaveTutorialWave()) === "concluido") {
            return;
        }
    } catch (erro) {
        console.warn("Não foi possível verificar o tutorial:", erro);
    }

    tutorialEtapasWave = montarEtapasTutorialWave();
    tutorialIndexWave = 0;
    tutorialAtivoWave = true;

    renderizarTutorialWave();
}

window.reiniciarTutorialNeoWave = function () {
    try {
        localStorage.removeItem(chaveTutorialWave());
    } catch (erro) {
        console.warn(erro);
    }

    fecharTutorialWave();
    iniciarTutorialNeoWave(true);
};

/* =========================================================
   IDENTIFICAÇÃO DA EMPRESA
   ========================================================= */

document.addEventListener("click", event => {
    const alvo = event.target;

    if (!(alvo instanceof Element)) return;

    const botao = alvo.closest(".btn-acessar");

    if (!botao) return;

    const id = botao.dataset.id ||
        botao.getAttribute("data-id");

    if (!id) {
        console.warn("Neo Wave: botão sem data-id.");
        return;
    }

    subsiteAtualIdWave = id;
    window.subsiteAtualIdNeoWave = id;

    setTimeout(() => {
        iniciarTutorialNeoWave();
    }, 700);
});

/* =========================================================
   CHAT NEO WAVE
   ========================================================= */

function abrirChatWave() {
    const chat = elementoWave("neo-wave-chat");

    if (!chat) return;

    chat.style.display = "flex";

    const input = elementoWave("neo-wave-input");

    if (input) {
        setTimeout(() => input.focus(), 100);
    }

    if (!chat.dataset.inicializado) {
        adicionarMensagemWave(
            "Olá! 👋 Sou o Neo Wave. Como posso ajudar você hoje?",
            "bot"
        );

        chat.dataset.inicializado = "true";
    }
}

function fecharChatWave() {
    const chat = elementoWave("neo-wave-chat");

    if (chat) {
        chat.style.display = "none";
    }
}

function adicionarMensagemWave(mensagem, tipo = "bot") {
    const corpo = elementoWave("neo-wave-body");

    if (!corpo) return;

    const div = document.createElement("div");

    div.className = tipo === "user" ? "msg-user" : "msg-bot";
    div.textContent = mensagem;

    corpo.appendChild(div);
    corpo.scrollTop = corpo.scrollHeight;
}

function responderNeoWave(pergunta) {
    const texto = normalizarWave(pergunta);
    const recursos = obterRecursosWave();

    if (!texto) {
        return "Digite uma pergunta para que eu possa ajudar.";
    }

    if (/^(oi|ola|bom dia|boa tarde|boa noite|eai)/.test(texto)) {
        return "Olá! 😄 Que bom falar com você! O que deseja fazer na Neo Flux?";
    }

    if (texto.includes("quebra") || texto.includes("peca quebrada")) {
        return "Para registrar uma quebra, abra o módulo de registro de quebra, selecione a peça, informe a quantidade e confirme. O sistema atualizará o estoque após a validação.";
    }

    if (texto.includes("orcamento")) {
        return "A área de orçamentos ajuda você a organizar solicitações, valores e informações dos clientes.";
    }

    if (texto.includes("estoque") || texto.includes("catalogo")) {
        return "No catálogo você pode consultar os itens cadastrados e acompanhar as quantidades disponíveis.";
    }

    if (texto.includes("pedido") || texto.includes("festa") || texto.includes("evento")) {
        return "Você pode organizar seus pedidos e eventos pelo painel principal. Acesse o módulo correspondente para consultar os registros.";
    }

    if (texto.includes("kit")) {
        return recursos.kits
            ? "Seu plano possui acesso ao módulo de kits. Procure a área de kits no painel."
            : "O módulo de kits não está disponível no seu plano atual.";
    }

    if (texto.includes("relatorio")) {
        return recursos.relatorios
            ? "Você possui acesso aos relatórios. Consulte o módulo correspondente no painel."
            : "Os relatórios avançados não estão disponíveis no seu plano atual.";
    }

    if (texto.includes("analista")) {
        return recursos.analista
            ? "O módulo Analista está disponível no seu plano."
            : "O módulo Analista não está disponível no seu plano atual.";
    }

    if (texto.includes("contrato")) {
        return recursos.contratos
            ? "O módulo de contratos está disponível no seu plano."
            : "O módulo de contratos não está disponível no seu plano atual.";
    }

    if (texto.includes("plano")) {
        return `Seu plano atual identificado pelo assistente é: ${obterPlanoWave()}.`;
    }

    if (texto.includes("tutorial")) {
        iniciarTutorialNeoWave(true);
        return "Estou abrindo novamente o tutorial de apresentação!";
    }

    if (texto.includes("reuniao")) {
        return "Para organizar uma reunião, utilize os recursos de agenda ou anotações disponíveis no seu painel.";
    }

    if (texto.includes("ajuda") || texto.includes("comando")) {
        return "Você pode perguntar sobre estoque, catálogo, quebras, pedidos, eventos, orçamentos, kits, relatórios e os módulos do seu plano.";
    }

    if (texto.includes("obrigado") || texto.includes("obrigada")) {
        return "Por nada! 💜 Estou aqui sempre que precisar.";
    }

    return "Ainda não encontrei uma resposta específica para essa pergunta. Tente perguntar de outra forma ou consulte os módulos do painel.";
}

function enviarMensagemWave() {
    const input = elementoWave("neo-wave-input");

    if (!input) return;

    const pergunta = textoSeguroWave(input.value);

    if (!pergunta) return;

    adicionarMensagemWave(pergunta, "user");
    input.value = "";

    const resposta = responderNeoWave(pergunta);

    setTimeout(() => {
        adicionarMensagemWave(resposta, "bot");
    }, 250);
}

/* =========================================================
   BOTÕES DO CHAT
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const abrir = elementoWave("btn-neo-wave");
    const fechar = elementoWave("btn-fechar-neo-wave");
    const enviar = elementoWave("btn-neo-wave-enviar");
    const input = elementoWave("neo-wave-input");

    abrir?.addEventListener("click", abrirChatWave);
    fechar?.addEventListener("click", fecharChatWave);
    enviar?.addEventListener("click", enviarMensagemWave);

    input?.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            enviarMensagemWave();
        }
    });

    elementoWave("btn-comandos-neo-wave")?.addEventListener("click", () => {
        const modal = elementoWave("modal-comandos-neo-wave");

        if (modal) {
            modal.style.display = "flex";
        }
    });

    document.addEventListener("click", event => {
        const alvo = event.target;

        if (!(alvo instanceof Element)) return;

        if (alvo.id === "modal-comandos-neo-wave") {
            alvo.style.display = "none";
        }
    });

    console.info(`Neo Wave ${NEO_WAVE_VERSION} iniciado.`);
});

/* =========================================================
   CARREGAMENTO DO CATÁLOGO
   ========================================================= */

async function carregarPecasWave() {
    const select = elementoWave("quebra-peca-select");
    const idSubsite = obterSubsiteWave();

    if (!select) return;

    if (!idSubsite) {
        select.innerHTML = '<option value="">Selecione uma empresa primeiro</option>';
        return;
    }

    select.innerHTML = '<option value="">Carregando peças...</option>';

    try {
        const referencia = collection(db, "catalogo");

        const consulta = query(
            referencia,
            where("idSubsite", "==", idSubsite)
        );

        const resultado = await getDocs(consulta);

        pecasWave = [];

        select.innerHTML = '<option value="">Selecione uma peça</option>';

        resultado.forEach(documento => {
            const dados = documento.data();

            const peca = {
                id: documento.id,
                nome: dados.nome || dados.nomeProduto || dados.produto || "Peça sem nome",
                quantidade: Number(dados.quantidade || 0),
                idSubsite: dados.idSubsite
            };

            pecasWave.push(peca);

            const option = document.createElement("option");

            option.value = peca.id;
            option.textContent = `${peca.nome} — Estoque: ${peca.quantidade}`;

            select.appendChild(option);
        });

        if (pecasWave.length === 0) {
            select.innerHTML = '<option value="">Nenhuma peça cadastrada</option>';
        }

    } catch (erro) {
        console.error("Erro ao carregar catálogo:", erro);

        select.innerHTML = '<option value="">Erro ao carregar peças</option>';

        mostrarAvisoWave("Não foi possível carregar o catálogo. Verifique sua conexão.");
    }
}

/* =========================================================
   REGISTRO DE QUEBRA
   ========================================================= */

window.confirmarQuebra = async function () {
    const select = elementoWave("quebra-peca-select");
    const campoQuantidade = elementoWave("quebra-quantidade");

    if (!select || !campoQuantidade) {
        mostrarAvisoWave("Não foi possível localizar os campos de quebra.");
        return;
    }

    const idPeca = select.value;
    const quantidadeQuebrada = Number(campoQuantidade.value);
    const idSubsite = obterSubsiteWave();

    if (!idPeca) {
        mostrarAvisoWave("Selecione uma peça.");
        return;
    }

    if (!Number.isInteger(quantidadeQuebrada) || quantidadeQuebrada <= 0) {
        mostrarAvisoWave("Informe uma quantidade inteira maior que zero.");
        return;
    }

    if (!idSubsite) {
        mostrarAvisoWave("Não foi possível identificar a empresa atual.");
        return;
    }

    try {
        const referencia = doc(db, "catalogo", idPeca);
        const snapshot = await getDoc(referencia);

        if (!snapshot.exists()) {
            mostrarAvisoWave("A peça selecionada não foi encontrada.");
            return;
        }

        const dados = snapshot.data();

        if (dados.idSubsite !== idSubsite) {
            mostrarAvisoWave("Esta peça não pertence à empresa atual.");
            return;
        }

        const estoqueAtual = Number(dados.quantidade || 0);

        if (quantidadeQuebrada > estoqueAtual) {
            mostrarAvisoWave(
                `Estoque insuficiente. Quantidade disponível: ${estoqueAtual}.`
            );
            return;
        }

        const novoEstoque = estoqueAtual - quantidadeQuebrada;

        await updateDoc(referencia, {
            quantidade: novoEstoque
        });

        mostrarAvisoWave(
            `Quebra registrada! Novo estoque: ${novoEstoque}.`
        );

        campoQuantidade.value = "";

        const modal = elementoWave("modal-registrar-quebra");

        if (modal) {
            modal.style.display = "none";
        }

        await carregarPecasWave();

    } catch (erro) {
        console.error("Erro ao registrar quebra:", erro);

        mostrarAvisoWave(
            "Não foi possível registrar a quebra. Verifique as permissões do Firebase."
        );
    }
};

/* =========================================================
   ABERTURA DO MODAL DE QUEBRA
   ========================================================= */

document.addEventListener("click", event => {
    const alvo = event.target;

    if (!(alvo instanceof Element)) return;

    if (
        alvo.closest('[data-abrir-quebra]') ||
        alvo.closest("#btn-abrir-quebra")
    ) {
        carregarPecasWave();
    }
});

/* =========================================================
   EXPOSIÇÃO DE FUNÇÕES PARA O SISTEMA
   ========================================================= */

window.abrirNeoWave = abrirChatWave;
window.fecharNeoWave = fecharChatWave;
window.enviarMensagemNeoWave = enviarMensagemWave;
window.iniciarTutorialNeoWave = iniciarTutorialNeoWave;
window.carregarPecasNeoWave = carregarPecasWave;
window.obterSubsiteAtualNeoWave = obterSubsiteWave;
window.obterPlanoNeoWave = obterPlanoWave;
window.obterRecursosNeoWave = obterRecursosWave;

console.info("Neo Wave carregado:", NEO_WAVE_VERSION);
