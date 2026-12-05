import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getAuth,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    getFirestore,
    collection,
    query,
    where,
    getDocs,
    doc,
    updateDoc,
    setDoc,
    getDoc,
    deleteDoc,
    writeBatch,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAdwwjbpyvTU5afvNzcHaBm-T-ShueHicU",
    authDomain: "neo-flux-c91c8.firebaseapp.com",
    projectId: "neo-flux-c91c8",
    storageBucket: "neo-flux-c91c8.firebasestorage.app",
    messagingSenderId: "6686219198",
    appId: "1:6686219198:web:e2f0b16808e5f3d251b7ef"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const todasAsTelas = document.querySelectorAll(".tela");
const emailAdmin = "neoflux2012@gmail.com";

let clientesAdminGlobais = [];
let modoAusenteAtivo = false;

function mostrarTela(id) {
    todasAsTelas.forEach(t => t.classList.remove("ativa"));
    document.getElementById(id)?.classList.add("ativa");
}

// ==========================================
// HELPERS
// ==========================================

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function pegarVencimento(c) {
    if (c?.vencimento) return c.vencimento;

    if (c?.vencimentoEm?.toDate) {
        return c.vencimentoEm.toDate().toISOString().split("T")[0];
    }

    return null;
}

function diasAteVencimento(vencimento) {
    if (!vencimento) return null;

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return Math.round(
        (new Date(vencimento + "T00:00:00") - hoje) / 86400000
    );
}

// ==========================================
// LOGIN E LOGOUT
// ==========================================

document.getElementById("form-admin-login")?.addEventListener("submit", async e => {
    e.preventDefault();

    try {
        await signInWithEmailAndPassword(
            auth,
            document.getElementById("admin-email").value,
            document.getElementById("admin-senha").value
        );
    } catch (e) {
        console.error(e);
        alert("Erro ao entrar. Verifique o e-mail e a senha.");
    }
});

document.getElementById("btn-admin-sair")?.addEventListener("click", async () => {
    await signOut(auth);
});

// ==========================================
// CLIENTES
// ==========================================

async function carregarClientes() {
    const tabela = document.getElementById("lista-admin-clientes");
    const upgrades = document.getElementById("lista-upgrades");

    if (!tabela || !upgrades) return;

    tabela.innerHTML = '<tr><td colspan="5">Buscando clientes...</td></tr>';
    upgrades.innerHTML = '<tr><td colspan="3">Buscando pedidos...</td></tr>';

    try {
        const snapshot = await getDocs(collection(db, "usuarios"));

        clientesAdminGlobais = snapshot.docs.map(s => ({
            ...s.data(),
            id: s.id
        }));

        renderizarTabelaAdmin();
        neoPreencherClientesRestricoes();

        upgrades.replaceChildren();

        const pendentes = clientesAdminGlobais.filter(
            c => c.statusPagamento === "upgrade_pendente"
        );

        for (const cliente of pendentes) {
            const tr = document.createElement("tr");

            const tdCliente = document.createElement("td");
            tdCliente.textContent = `${cliente.nome || "Cliente"} — ${cliente.email || ""}`;

            const tdPlano = document.createElement("td");
            tdPlano.textContent = "ELITE PREMIUM";

            const tdAcao = document.createElement("td");
            const btn = document.createElement("button");

            btn.className = "btn-acao btn-pago";
            btn.textContent = "Aprovar";

            btn.addEventListener("click", async () => {
                if (!confirm("Confirmar upgrade para Elite Premium?")) return;

                try {
                    const vencimentoAtual = pegarVencimento(cliente);

                    const hoje = new Date();
                    hoje.setHours(0, 0, 0, 0);

                    let vencimento;

                    if (
                        vencimentoAtual &&
                        new Date(vencimentoAtual + "T00:00:00") >= hoje
                    ) {
                        vencimento = vencimentoAtual;
                    } else {
                        const novaData = new Date(hoje);
                        novaData.setDate(novaData.getDate() + 30);

                        vencimento = [
                            novaData.getFullYear(),
                            String(novaData.getMonth() + 1).padStart(2, "0"),
                            String(novaData.getDate()).padStart(2, "0")
                        ].join("-");
                    }

                    const [ano, mes, dia] = vencimento.split("-").map(Number);

                    const vencimentoEm = new Date(
                        ano,
                        mes - 1,
                        dia,
                        23,
                        59,
                        59,
                        999
                    );

                    await updateDoc(doc(db, "usuarios", cliente.id), {
                        statusPagamento: "ativo",
                        assinaturaJaAtivada: true,
                        primeiraAssinaturaAtivaEm: new Date(),
                        planoPreferido: "elite_premium",
                        vencimento,
                        vencimentoEm
                    });

                    alert("Upgrade aprovado!");
                    await carregarClientes();
                } catch (e) {
                    alert("Erro: " + e.message);
                }
            });

            tdAcao.append(btn);
            tr.append(tdCliente, tdPlano, tdAcao);
            upgrades.append(tr);
        }

        if (!pendentes.length) {
            upgrades.innerHTML = '<tr><td colspan="3">Nenhum pedido de upgrade.</td></tr>';
        }

        atualizarMonitorAdmin();
        renderizarTestesGratisAdmin();
        await carregarEstadoAutopilot();

    } catch (e) {
        console.error("Erro ao carregar clientes:", e);
        tabela.innerHTML = '<tr><td colspan="5">Erro ao carregar clientes.</td></tr>';
    }
}
function formatarInfoCliente(valor) {
    if (valor == null || valor === "") return "—";

    if (typeof valor?.toDate === "function") {
        return valor.toDate().toLocaleString("pt-BR");
    }

    if (valor instanceof Date) {
        return valor.toLocaleString("pt-BR");
    }

    if (typeof valor === "object") {
        if (Array.isArray(valor)) {
            return valor.map(formatarInfoCliente).join(", ");
        }

        return Object.entries(valor)
            .map(([chave, item]) =>
                `${chave}: ${formatarInfoCliente(item)}`
            )
            .join(" | ");
    }

    if (typeof valor === "boolean") {
        return valor ? "Sim" : "Não";
    }

    return String(valor);
}

function adminMostrarMaisInformacoes(uid) {
    const cliente = clientesAdminGlobais.find(c => c.id === uid);
    if (!cliente) return;

    const camposPrivados = /senha|password|token|secret|credential|chave|api.?key/i;

    const campos = Object.entries(cliente).filter(([chave]) =>
        chave !== "id" && !camposPrivados.test(chave)
    );

    let modal = document.getElementById("modal-info-cliente-admin");

    if (!modal) {
        modal = document.createElement("div");
        modal.id = "modal-info-cliente-admin";

        modal.style.cssText = `
            position:fixed;
            inset:0;
            z-index:99999;
            display:none;
            align-items:center;
            justify-content:center;
            padding:20px;
            background:rgba(0,0,0,.72);
        `;

        modal.innerHTML = `
            <section style="
                background:#fff;
                color:#222;
                width:min(680px,100%);
                max-height:85vh;
                overflow:auto;
                border-radius:14px;
                padding:22px;
            ">
                <div style="
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    margin-bottom:16px;
                ">
                    <h2 id="titulo-info-cliente">
                        Informações do cliente
                    </h2>

                    <button
                        type="button"
                        id="fechar-info-cliente"
                    >✕</button>
                </div>

                <div
                    id="conteudo-info-cliente"
                    style="
                        display:grid;
                        grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
                        gap:10px;
                    "
                ></div>
            </section>
        `;

        document.body.append(modal);

        modal.addEventListener("click", e => {
            if (e.target === modal) {
                modal.style.display = "none";
            }
        });

        modal.querySelector("#fechar-info-cliente")
            .addEventListener("click", () => {
                modal.style.display = "none";
            });
    }

    modal.querySelector("#titulo-info-cliente").textContent =
        cliente.nome || "Informações do cliente";

    const conteudo = modal.querySelector("#conteudo-info-cliente");
    conteudo.replaceChildren();

    for (const [chave, valor] of campos) {
        const item = document.createElement("div");
        item.style.cssText =
            "background:#f5f6f8;border-radius:9px;padding:11px;min-width:0";

        const rotulo = document.createElement("strong");
        rotulo.textContent = chave
            .replace(/([A-Z])/g, " $1")
            .replace(/[_-]/g, " ")
            .replace(/^./, c => c.toUpperCase());

        const texto = document.createElement("div");
        texto.textContent = formatarInfoCliente(valor);

        item.append(rotulo, texto);
        conteudo.append(item);
    }

    modal.style.display = "flex";
}

function renderizarTabelaAdmin() {
    const tbody = document.getElementById("lista-admin-clientes");
    if (!tbody) return;

    const busca = document.getElementById("admin-busca-cliente")
        ?.value.toLowerCase() || "";

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    tbody.replaceChildren();

    const filtrados = clientesAdminGlobais.filter(c =>
        (c.nome || "").toLowerCase().includes(busca) ||
        (c.email || "").toLowerCase().includes(busca)
    );

    if (!filtrados.length) {
        tbody.innerHTML = '<tr><td colspan="5">Nenhum cliente encontrado.</td></tr>';
        return;
    }

    for (const c of filtrados) {
        const venc = pegarVencimento(c);
        let vencimento = "—";
        let badgeClass = "badge-pendente";
        let badgeText = "Pendente";

        if (venc) {
            vencimento = venc.split("-").reverse().join("/");

            const data = new Date(venc + "T00:00:00");
            const dias = Math.ceil((data - hoje) / 86400000);

            if (c.statusPagamento === "suspenso") {
                badgeClass = "badge-suspenso";
                badgeText = "Suspenso";
            } else if (dias < 0) {
                badgeClass = "badge-vencido";
                badgeText = "Vencido";
            } else if (c.statusPagamento === "ativo") {
                badgeClass = "badge-ativo";
                badgeText = "Ativo";
            }
        } else if (c.statusPagamento === "suspenso") {
            badgeClass = "badge-suspenso";
            badgeText = "Suspenso";
        }

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td data-label="Cliente">
                <span class="cliente-nome">${escaparHTML(c.nome || "Sem nome")}</span>
                <span class="cliente-email">${escaparHTML(c.email || "")}</span>
            </td>
            <td data-label="Plano">
                <span class="cliente-plano">${escaparHTML((c.planoPreferido || "").toUpperCase())}</span>
            </td>
            <td data-label="Vencimento">${escaparHTML(vencimento)}</td>
            <td data-label="Status">
                <span class="badge-status ${badgeClass}">${badgeText}</span>
            </td>
            <td data-label="Ações" class="texto-centro"></td>
        `;

        const acoes = tr.lastElementChild;

        const botoes = [
    ["Mais informações", "btn-info-cliente", () => adminMostrarMaisInformacoes(c.id)],
    ["Pago", "btn-pago", () => adminConfirmarPagamento(c.id)],
    ["Suspender", "btn-suspender", () => adminSuspender(c.id)],
    ["Plano", "btn-plano", () => adminAlterarPlano(c.id)],
    ["Excluir", "btn-excluir", () => adminExcluirConta(c.id)]
];

        for (const [texto, classe, acao] of botoes) {
            const btn = document.createElement("button");
            btn.className = `btn-acao ${classe}`;
            btn.textContent = texto;
            btn.addEventListener("click", acao);
            acoes.append(btn);
        }

        tbody.append(tr);
    }
}

document.getElementById("admin-busca-cliente")
    ?.addEventListener("input", renderizarTabelaAdmin);

async function adminConfirmarPagamento(uid) {
    const cliente = clientesAdminGlobais.find(c => c.id === uid);
    if (!cliente) return;

    const novaData = new Date();
    novaData.setDate(novaData.getDate() + 30);

    const vencimento = [
        novaData.getFullYear(),
        String(novaData.getMonth() + 1).padStart(2, "0"),
        String(novaData.getDate()).padStart(2, "0")
    ].join("-");

    if (!confirm(`Confirmar pagamento de ${cliente.nome}?`)) return;

    try {
        const [ano, mes, dia] = vencimento.split("-").map(Number);

        const vencimentoEm = new Date(
            ano,
            mes - 1,
            dia,
            23,
            59,
            59,
            999
        );

        await updateDoc(doc(db, "usuarios", uid), {
            statusPagamento: "ativo",
            assinaturaJaAtivada: true,
            primeiraAssinaturaAtivaEm: new Date(),
            vencimento,
            vencimentoEm
        });

        alert("Pagamento confirmado!");
        await carregarClientes();
    } catch (e) {
        alert("Erro: " + e.message);
    }
}

async function adminSuspender(uid) {
    const cliente = clientesAdminGlobais.find(c => c.id === uid);
    if (!cliente) return;

    if (!confirm(`Suspender ${cliente.nome}?`)) return;

    try {
        await updateDoc(doc(db, "usuarios", uid), {
            statusPagamento: "suspenso"
        });

        alert("Cliente suspenso.");
        await carregarClientes();
    } catch (e) {
        alert("Erro: " + e.message);
    }
}

async function adminAlterarPlano(uid) {
    const cliente = clientesAdminGlobais.find(c => c.id === uid);
    if (!cliente) return;

    const novo = prompt(
        "Digite o plano: start, pro, elite, elite_premium, fvm_start, fvm_pro, fvm_elite ou fvm_elite_premium",
        cliente.planoPreferido || ""
    );

    if (!novo) return;

    const plano = novo.trim().toLowerCase();

    const validos = [
        "start", "pro", "elite", "elite_premium",
        "fvm_start", "fvm_pro", "fvm_elite", "fvm_elite_premium"
    ];

    if (!validos.includes(plano)) {
        alert("Plano inválido.");
        return;
    }

    try {
        await updateDoc(doc(db, "usuarios", uid), {
            planoPreferido: plano
        });

        alert("Plano alterado!");
        await carregarClientes();
    } catch (e) {
        alert("Erro: " + e.message);
    }
}

async function adminExcluirConta(uid) {
    const cliente = clientesAdminGlobais.find(c => c.id === uid);
    if (!cliente) return;

    if (!confirm(`Excluir o cadastro de ${cliente.nome}? O login do Firebase Auth não será excluído.`)) return;

    try {
        await deleteDoc(doc(db, "usuarios", uid));
        alert("Cadastro excluído do Firestore.");
        await carregarClientes();
    } catch (e) {
        alert("Erro: " + e.message);
    }
}

// ==========================================
// NEO WAVE MONITOR
// ==========================================

function atualizarMonitorAdmin() {
    let hoje = 0;
    let seteDias = 0;
    let atrasados = 0;

    for (const c of clientesAdminGlobais) {
        if (c.statusPagamento === "suspenso") continue;

        const venc = pegarVencimento(c);
        if (!venc) continue;

        const dias = diasAteVencimento(venc);

        if (dias < 0) atrasados++;
        else if (dias === 0) hoje++;
        else if (dias <= 7) seteDias++;
    }

    const set = (id, valor) => {
        const el = document.getElementById(id);
        if (el) el.textContent = valor;
    };

    set("monitor-vencem-hoje", hoje);
    set("monitor-vencem-7", seteDias);
    set("monitor-atrasados", atrasados);

    atualizarDashboardNeo();
}

document.getElementById("btn-monitor-whatsapp")
    ?.addEventListener("click", async () => {
        let lista = "Neo Wave Monitor - Cobranças\n\n";

        for (const c of clientesAdminGlobais) {
            if (c.statusPagamento === "suspenso") continue;

            const venc = pegarVencimento(c);
            if (!venc) continue;

            const dias = diasAteVencimento(venc);
            if (dias > 7) continue;

            const situacao = dias < 0
                ? `Vencido há ${Math.abs(dias)} dia(s)`
                : dias === 0
                    ? "Vence hoje"
                    : `Vence em ${dias} dia(s)`;

            lista += `${c.nome || "Cliente"} - ${situacao} - Plano ${(c.planoPreferido || "—").toUpperCase()}\n`;
        }

        try {
            await navigator.clipboard.writeText(lista);
            alert("Lista copiada!");
        } catch (e) {
            alert("Não foi possível copiar.");
        }
    });

// ==========================================
// NEO WAVE AUTOPILOT
// ==========================================

async function carregarEstadoAutopilot() {
    try {
        const snap = await getDoc(doc(db, "config_admin", "autopilot"));

        modoAusenteAtivo = snap.exists()
            ? snap.data().ativo === true
            : false;

        atualizarBotaoAusente();

    } catch (e) {
        console.error("Erro ao carregar o Neo Wave Autopilot:", e.code, e.message);
    }
}

function atualizarBotaoAusente() {
    const btn = document.getElementById("btn-toggle-ausente");
    const painel = document.getElementById("painel-despacho");

    if (!btn || !painel) return;

    if (modoAusenteAtivo) {
        btn.style.background = "#f39c12";
        btn.style.color = "#000";
        btn.textContent = "Modo Ausente ATIVO";
        painel.style.display = "block";
        gerarAcoesAutopilot();
    } else {
        btn.style.background = "#333";
        btn.style.color = "#ccc";
        btn.textContent = "Ativar Modo Ausente";
        painel.style.display = "none";
    }
}

document.getElementById("btn-toggle-ausente")
    ?.addEventListener("click", async () => {
        const novoEstado = !modoAusenteAtivo;

        try {
            await setDoc(
                doc(db, "config_admin", "autopilot"),
                {
                    ativo: novoEstado,
                    atualizadoEm: new Date()
                }
            );

            modoAusenteAtivo = novoEstado;
            atualizarBotaoAusente();

        } catch (e) {
            console.error("Erro ao salvar Autopilot:", e);
            alert("Erro ao ativar Autopilot: " + e.message);
        }
    });

function gerarAcoesAutopilot() {
    const container = document.getElementById("lista-despacho");
    const tabela = document.getElementById("tabela-vencimentos-corpo");

    if (!container || !tabela) return;

    container.replaceChildren();
    tabela.replaceChildren();

    const vencimentos = clientesAdminGlobais
        .filter(c => c.statusPagamento !== "suspenso" && pegarVencimento(c))
        .map(c => ({
            cliente: c,
            vencimento: pegarVencimento(c),
            dias: diasAteVencimento(pegarVencimento(c))
        }))
        .sort((a, b) => a.dias - b.dias);

    for (const item of vencimentos) {
        const c = item.cliente;
        const dias = item.dias;

        const tr = document.createElement("tr");

        const situacao = dias < 0
            ? `Atrasado ${Math.abs(dias)} dia(s)`
            : dias === 0
                ? "Vence hoje"
                : `Faltam ${dias} dias`;

        for (const valor of [
            c.nome || "Cliente",
            (c.planoPreferido || "—").toUpperCase(),
            item.vencimento.split("-").reverse().join("/"),
            situacao
        ]) {
            const td = document.createElement("td");
            td.textContent = valor;
            tr.append(td);
        }

        tabela.append(tr);

        if (dias > 7) continue;

        const mensagem = dias < 0
            ? `Olá, ${c.nome}! Seu plano ${(c.planoPreferido || "").toUpperCase()} na Neo Flux venceu há ${Math.abs(dias)} dia(s). Podemos ajudar com a renovação?`
            : dias === 0
                ? `Olá, ${c.nome}! Seu plano Neo Flux vence hoje. Podemos ajudar com a renovação?`
                : `Olá, ${c.nome}! Seu plano Neo Flux vence em ${dias} dia(s). Passando para lembrar da renovação!`;

        const card = document.createElement("div");
        card.className = "admin-item-despacho";

        const descricao = document.createElement("p");
        descricao.textContent = `${c.nome || "Cliente"} — ${situacao}`;

        const botao = document.createElement("button");
        botao.textContent = "Enviar WhatsApp";
        botao.className = "botao-principal";

        botao.addEventListener("click", () => {
            window.enviarCobrancaAutopilot(c.id, mensagem);
        });

        card.append(descricao, botao);
        container.append(card);
    }

    if (!container.children.length) {
        const p = document.createElement("p");
        p.textContent = "Tudo em ordem!";
        container.append(p);
    }
}

window.enviarCobrancaAutopilot = async function(uid, mensagem) {
    window.open(
        `https://wa.me/?text=${encodeURIComponent(mensagem)}`,
        "_blank",
        "noopener,noreferrer"
    );

    const hoje = new Date().toISOString().split("T")[0];

    try {
        await setDoc(
            doc(db, "historico_cobrancas", `${uid}_${hoje}`),
            {
                uid,
                data: hoje,
                enviadoEm: new Date()
            }
        );
    } catch (e) {
        console.warn("Erro ao registrar cobrança:", e);
    }
};

// ==========================================
// MARKETPLACE ADMIN
// ==========================================

const marketAdminAutorizado = () =>
    auth.currentUser?.email === emailAdmin;

function marketEl(tag, texto = "") {
    const el = document.createElement(tag);
    el.textContent = String(texto ?? "");
    return el;
}

function marketStatus(texto) {
    const el = document.getElementById("market-admin-status");
    if (el) el.textContent = texto;
}

function marketData(valor) {
    return valor?.toDate
        ? valor.toDate().toLocaleString("pt-BR")
        : "—";
}

async function carregarMarketplaceAdmin() {
    if (!marketAdminAutorizado()) {
        marketStatus("Confirme o e-mail do administrador para acessar a moderação.");
        return;
    }

    const pedidos = document.getElementById("market-admin-pedidos");
    const denuncias = document.getElementById("market-admin-denuncias");
    const suspensoes = document.getElementById("market-admin-suspensoes");

    if (!pedidos || !denuncias || !suspensoes) return;

    marketStatus("Carregando dados do Marketplace...");

    try {
        const [p, d, s] = await Promise.all([
            getDocs(collection(db, "marketplaceBoosterPedidos")),
            getDocs(collection(db, "marketplaceDenuncias")),
            getDocs(collection(db, "marketplaceSuspensoes"))
        ]);

        pedidos.replaceChildren();
        denuncias.replaceChildren();
        suspensoes.replaceChildren();

        const totalPedidos = document.getElementById("market-total-pedidos");
        const totalDenuncias = document.getElementById("market-total-denuncias");
        const totalSuspensoes = document.getElementById("market-total-suspensoes");

        if (totalPedidos) {
            totalPedidos.textContent = p.docs.filter(
                x => x.data().status === "pendente"
            ).length;
        }

        if (totalDenuncias) {
            totalDenuncias.textContent = d.docs.filter(
                x => x.data().status === "pendente"
            ).length;
        }

        if (totalSuspensoes) {
            totalSuspensoes.textContent = s.docs.filter(
                x => x.data().ativo === true
            ).length;
        }

        // SOLICITAÇÕES DE BOOSTER

        const pedidosOrdenados = [...p.docs].sort(
            (a, b) =>
                (b.data().criadoEm?.toMillis?.() || 0) -
                (a.data().criadoEm?.toMillis?.() || 0)
        );

        for (const snap of pedidosOrdenados) {
            const item = snap.data();
            const card = marketEl("article");

            card.append(
                marketEl("strong", item.nomeVitrine || item.idSubsite || "Vitrine"),
                marketEl(
                    "p",
                    `${item.nomeCliente || "Cliente"} • ${item.plano || "Booster"} • ${item.status || "—"} • R$ ${((item.valorCentavos || 1000) / 100).toFixed(2)} • ${item.dias || 14} dias • Pagador: ${item.nomePagador || "—"} • Pagamento: ${item.dataPagamento || "—"} • ${marketData(item.criadoEm)}`
                )
            );

            if (item.status === "pendente") {
                const aprovar = marketEl("button", "Confirmar Pix e ativar");

                aprovar.addEventListener("click", async () => {
                    if (!marketAdminAutorizado()) return;

                    if (!confirm(`Você conferiu o Pix no banco? Ativar ${item.plano || "Booster"} por ${item.dias || 14} dias?`)) return;

                    aprovar.disabled = true;

                    try {
                        if (!item.idSubsite) {
                            throw new Error("ID da vitrine não informado.");
                        }

                        const refVitrine = doc(db, "marketplacePublicos", item.idSubsite);
                        const vitrine = await getDoc(refVitrine);

                        if (!vitrine.exists()) {
                            throw new Error("Vitrine não está publicada.");
                        }

                        const inicio = new Date();
                        const fim = new Date(inicio.getTime() + Number(item.dias || 14) * 86400000);

                        const batch = writeBatch(db);

                        batch.update(refVitrine, {
                            boosterAte: fim,
                            boosterPlano: item.plano || "Booster",
                            boosterImpressoesDia: Number(item.impressoesDia || 20),
                            boosterSelo: true,
                            boosterRainbow: true,
                            boosterAtivoEm: inicio
                        });
                        batch.update(snap.ref, {
                            status: "aprovado",
                            aprovadoEm: inicio,
                            expiraEm: fim
                        });

                        await batch.commit();
                        await carregarMarketplaceAdmin();

                    } catch (e) {
                        alert("Falha ao aprovar: " + e.message);
                        aprovar.disabled = false;
                    }
                });

                const recusar = marketEl("button", "Recusar");

                recusar.addEventListener("click", async () => {
                    if (!confirm("Recusar solicitação?")) return;

                    try {
                        await updateDoc(snap.ref, { status: "recusado" });
                        await carregarMarketplaceAdmin();
                    } catch (e) {
                        alert("Erro: " + e.message);
                    }
                });

                card.append(aprovar, recusar);
            }

            pedidos.append(card);
        }

        if (!p.size) {
            pedidos.append(marketEl("p", "Nenhuma solicitação de Booster."));
        }

        // DENÚNCIAS

        for (const snap of d.docs) {
            const item = snap.data();
            const card = marketEl("article");

            card.append(
                marketEl("strong", `Vitrine: ${item.idVitrine || "—"} • ${item.status || "—"}`),
                marketEl("p", `Motivo: ${item.motivo || "—"}`)
            );

            if (item.status === "pendente") {
                const resolver = async suspender => {
                    if (!confirm(suspender
                        ? "Suspender a vitrine pública?"
                        : "Rejeitar denúncia?"
                    )) return;

                    try {
                        const batch = writeBatch(db);

                        if (suspender) {
                            if (!item.idVitrine) {
                                throw new Error("ID da vitrine não informado.");
                            }

                            batch.set(
                                doc(db, "marketplaceSuspensoes", item.idVitrine),
                                {
                                    ativo: true,
                                    motivo: item.motivo || "",
                                    criadoEm: new Date()
                                }
                            );

                            batch.delete(doc(db, "marketplacePublicos", item.idVitrine));
                        }

                        batch.update(snap.ref, {
                            status: suspender ? "suspensa" : "rejeitada",
                            analisadoEm: new Date()
                        });

                        await batch.commit();
                        await carregarMarketplaceAdmin();

                    } catch (e) {
                        alert("Erro: " + e.message);
                    }
                };

                const suspender = marketEl("button", "Suspender vitrine");
                suspender.addEventListener("click", () => resolver(true));

                const rejeitar = marketEl("button", "Rejeitar denúncia");
                rejeitar.addEventListener("click", () => resolver(false));

                card.append(suspender, rejeitar);
            }

            denuncias.append(card);
        }

        if (!d.size) {
            denuncias.append(marketEl("p", "Nenhuma denúncia recebida."));
        }

        // VITRINES SUSPENSAS

        const suspensas = s.docs.filter(x => x.data().ativo === true);

        for (const snap of suspensas) {
            const item = snap.data();
            const card = marketEl("article");

            card.append(
                marketEl("strong", `Vitrine: ${snap.id}`),
                marketEl("p", `Motivo: ${item.motivo || "—"} • ${marketData(item.criadoEm)}`),
                marketEl("p", "Suspensão ativa. A reativação exige revisão antes de republicar.")
            );

            suspensoes.append(card);
        }

        if (!suspensas.length) {
            suspensoes.append(marketEl("p", "Nenhuma vitrine suspensa."));
        }

        marketStatus("Dados atualizados. Confira os pagamentos no banco.");

    } catch (e) {
        console.error("Erro ao carregar Marketplace:", e);
        marketStatus("Erro ao carregar Marketplace: " + e.message);
    }
}

document.getElementById("market-admin-atualizar")
    ?.addEventListener("click", carregarMarketplaceAdmin);

// ==========================================
// CONFIGURAÇÕES DE PREÇOS E PROMOÇÕES
// ==========================================

const PRECOS_PLANOS = [
    ['start', 'Start', 49.99],
    ['pro', 'Pro', 79.99],
    ['elite', 'Elite', 99.99],
    ['elite_premium', 'Elite Premium', 149.99],

    ['fvm_start', 'FVM Start', 49.99],
    ['fvm_pro', 'FVM Pro', 79.99],
    ['fvm_elite', 'FVM Elite', 99.99],
    ['fvm_elite_premium', 'FVM Elite Premium', 149.99],

    ['food_start', 'Cozinha Inicial', 49.90],
    ['food_pro', 'Cozinha Plus', 79.99],
    ['food_enterprise', 'Cozinha Premium', 149.90]
];

const PRECOS_DOC = doc(db, 'config_admin', 'precos_promocoes');
const precosAutorizado = () => auth.currentUser?.email === emailAdmin;

function campoPreco(rotulo, nome, valor, tipo = 'number', extra = '') {
    const label = document.createElement('label');
    label.textContent = rotulo;

    const input = document.createElement('input');
    input.name = nome;
    input.type = tipo;

    if (tipo === 'number') {
        input.min = '0';
        input.step = nome === 'dias' ? '1' : '0.01';
    }

    if (extra) input.placeholder = extra;
    input.value = valor ?? '';

    label.append(input);
    return label;
}

function campoSelect(rotulo, nome, opcoes, valor) {
    const label = document.createElement('label');
    label.textContent = rotulo;

    const select = document.createElement('select');
    select.name = nome;

    for (const [id, txt] of opcoes) {
        const o = document.createElement('option');
        o.value = id;
        o.textContent = txt;
        select.append(o);
    }

    select.value = valor || opcoes[0][0];
    label.append(select);
    return label;
}

function montarCardPreco(id, titulo, dados, precoPadrao, booster = false) {
    const card = document.createElement("div");
    card.className = "admin-precos-item";
    card.dataset.id = id;

    const h = document.createElement("h4");
    h.textContent = titulo;
    card.append(h);

    if (booster) {
        card.append(campoPreco("Preço normal (R$)", "normal", dados.normal ?? precoPadrao));
        card.append(campoPreco("Preço promocional (R$)", "promocional", dados.promocional ?? ""));

        const label = document.createElement("label");
        label.className = "admin-precos-check";

        const check = document.createElement("input");
        check.type = "checkbox";
        check.name = "ativo";
        check.checked = dados.ativo === true;

        label.append(check, document.createTextNode("Ativar promoção"));
        card.append(label);

        card.append(campoPreco("Início da promoção", "inicio", dados.inicio || "", "date"));
        card.append(campoPreco("Fim da promoção", "fim", dados.fim || "", "date"));
        card.append(campoPreco("Duração do anúncio (dias)", "dias", dados.dias ?? 14));

        return card;
    }

    // Mensalidade
    const mensalidade = document.createElement("div");
    mensalidade.className = "neo-preco-grupo";

    const tituloMensalidade = document.createElement("h5");
    tituloMensalidade.textContent = "💜 Mensalidade";
    mensalidade.append(tituloMensalidade);

    mensalidade.append(campoPreco("Mensalidade normal (R$)", "normal", dados.normal ?? precoPadrao));
    mensalidade.append(campoPreco("Mensalidade promocional (R$)", "promocional", dados.promocional ?? ""));

    const labelMensal = document.createElement("label");
    labelMensal.className = "admin-precos-check";

    const checkMensal = document.createElement("input");
    checkMensal.type = "checkbox";
    checkMensal.name = "ativo";
    checkMensal.checked = dados.ativo === true;

    labelMensal.append(checkMensal, document.createTextNode("Ativar promoção da mensalidade"));
    mensalidade.append(labelMensal);

    mensalidade.append(campoPreco("Início da promoção", "inicio", dados.inicio || "", "date"));
    mensalidade.append(campoPreco("Fim da promoção", "fim", dados.fim || "", "date"));

    mensalidade.append(campoSelect("Condição da oferta", "aplicacao", [
        ["primeira_mensalidade", "Somente primeira mensalidade"],
        ["recorrente", "Preço recorrente para novos contratos"]
    ], dados.aplicacao));

    card.append(mensalidade);

    // Implantação
    // Food não possui taxa de implantação
if (id.startsWith("food_")) {
    const previaFood = document.createElement("div");
    previaFood.className = "neo-preco-previa";
    card.append(previaFood);

    function atualizarPreviaFood() {
        const normal = Number(card.querySelector('[name="normal"]').value);
        const promocional = card.querySelector('[name="promocional"]').value;
        const ativo = card.querySelector('[name="ativo"]').checked;
        const inicio = card.querySelector('[name="inicio"]').value;
        const fim = card.querySelector('[name="fim"]').value;
        const hoje = new Date().toLocaleDateString("en-CA");

        const emPromocao = ativo &&
            promocional !== "" &&
            Number(promocional) < normal &&
            inicio && fim &&
            hoje >= inicio && hoje <= fim;

        const moeda = valor => Number(valor).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });

        previaFood.innerHTML = `
            <h5>Prévia da oferta atual</h5>
            <p>Mensalidade:
                <strong>${emPromocao ? moeda(promocional) : moeda(normal)}</strong>
            </p>
        `;
    }

    card.querySelectorAll("input, select").forEach(campo => {
        campo.addEventListener("input", atualizarPreviaFood);
        campo.addEventListener("change", atualizarPreviaFood);
    });

    atualizarPreviaFood();
    return card;
}
    const implantacao = dados.implantacao || {};

    const grupoImplantacao = document.createElement("div");
    grupoImplantacao.className = "neo-preco-grupo";

    const tituloImplantacao = document.createElement("h5");
    tituloImplantacao.textContent = "🚀 Taxa de implantação";
    grupoImplantacao.append(tituloImplantacao);

    grupoImplantacao.append(campoPreco("Implantação normal (R$)", "implantacao_normal", implantacao.normal ?? 99.99));
    grupoImplantacao.append(campoPreco("Implantação promocional (R$)", "implantacao_promocional", implantacao.promocional ?? ""));

    const labelImplantacao = document.createElement("label");
    labelImplantacao.className = "admin-precos-check";

    const checkImplantacao = document.createElement("input");
    checkImplantacao.type = "checkbox";
    checkImplantacao.name = "implantacao_ativo";
    checkImplantacao.checked = implantacao.ativo === true;

    labelImplantacao.append(checkImplantacao, document.createTextNode("Ativar promoção da implantação"));
    grupoImplantacao.append(labelImplantacao);

    grupoImplantacao.append(campoPreco("Início da promoção", "implantacao_inicio", implantacao.inicio || "", "date"));
    grupoImplantacao.append(campoPreco("Fim da promoção", "implantacao_fim", implantacao.fim || "", "date"));

    card.append(grupoImplantacao);

    // Prévia
    const previa = document.createElement("div");
    previa.className = "neo-preco-previa";
    card.append(previa);

    function atualizarPrevia() {
        const pegar = nome => card.querySelector(`[name="${nome}"]`);

        const moeda = valor => Number(valor).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });

        const hoje = new Date().toLocaleDateString("en-CA");

        function valorAtual(prefixo) {
            const normal = Number(pegar(prefixo + "normal").value);
            const promocional = pegar(prefixo + "promocional").value;
            const ativo = pegar(prefixo + "ativo").checked;
            const inicio = pegar(prefixo + "inicio").value;
            const fim = pegar(prefixo + "fim").value;

            const emPromocao = ativo &&
                promocional !== "" &&
                Number(promocional) < normal &&
                inicio && fim &&
                hoje >= inicio && hoje <= fim;

            return {
                normal,
                promocional: emPromocao ? Number(promocional) : null,
                fim
            };
        }

        const mensal = valorAtual("");
        const impl = valorAtual("implantacao_");

        const montarLinha = (nome, valor) => {
            if (valor.promocional === null) {
                return `<p>${nome}: <strong>${moeda(valor.normal)}</strong></p>`;
            }

            return `<p>${nome}: <del>${moeda(valor.normal)}</del>
                <strong>${moeda(valor.promocional)}</strong>
                <small>até ${valor.fim.split("-").reverse().join("/")}</small></p>`;
        };

        previa.innerHTML = `
            <h5>👀 Prévia da oferta atual</h5>
            ${montarLinha("Mensalidade", mensal)}
            ${montarLinha("Implantação", impl)}
        `;
    }

    card.querySelectorAll("input, select").forEach(campo => {
        campo.addEventListener("input", atualizarPrevia);
        campo.addEventListener("change", atualizarPrevia);
    });

    atualizarPrevia();

    return card;
}

async function carregarPrecosAdmin() {
    const status = document.getElementById('precos-status');

    if (!precosAutorizado()) {
        if (status) status.textContent = 'Acesso requer administrador.';
        return;
    }

    try {
        const snap = await getDoc(PRECOS_DOC);
        const config = snap.exists() ? snap.data() : {};

        const grid = document.getElementById('precos-planos-grid');
        const boost = document.getElementById('precos-booster-grid');

        grid.replaceChildren();
        boost.replaceChildren();

        for (const [id, nome, preco] of PRECOS_PLANOS) {
            grid.append(montarCardPreco(id, nome, config.planos?.[id] || {}, preco));
        }

        boost.append(montarCardPreco('booster', 'Booster Marketplace', config.booster || {}, 10, true));

        if (status) status.textContent = 'Configurações carregadas. Valores públicos ainda não estão integrados.';

        // Reaplica família/plano após montar os cards
        document.querySelector(".neo-familia-btn.ativo")?.click();

    } catch (e) {
        console.error(e);
        if (status) status.textContent = 'Erro ao carregar: ' + e.message;
    }
}

function lerCardPreco(card) {
    if (!card) {
        throw new Error("Card de preços não encontrado.");
    }

    const pegar = nome => card.querySelector(`[name="${nome}"]`);

    function lerPromocao(prefixo = "") {
        const normal = Number(pegar(prefixo + "normal").value);
        const textoPromocional = pegar(prefixo + "promocional").value;
        const promocional = textoPromocional === "" ? null : Number(textoPromocional);

        const ativo = pegar(prefixo + "ativo").checked;
        const inicio = pegar(prefixo + "inicio").value;
        const fim = pegar(prefixo + "fim").value;

        const identificacao = card.dataset.id +
            (prefixo ? " - implantação" : " - mensalidade/Booster");

        if (!Number.isFinite(normal) || normal < 0 || normal > 100000) {
            throw new Error("Preço normal inválido: " + identificacao);
        }

        if (promocional !== null && (!Number.isFinite(promocional) || promocional < 0)) {
            throw new Error("Informe um preço promocional válido: " + identificacao);
        }

        if (ativo && (!inicio || !fim || promocional === null)) {
            throw new Error("Preencha o preço promocional e as duas datas: " + identificacao);
        }

        if (inicio && fim && fim < inicio) {
            throw new Error("A data final não pode ser anterior à inicial: " + identificacao);
        }

        return { normal, promocional, ativo, inicio, fim };
    }

    const resultado = lerPromocao();

    if (card.dataset.id === "booster") {
        const dias = Number(pegar("dias").value);

        if (!Number.isInteger(dias) || dias < 1 || dias > 365) {
            throw new Error("Duração do Booster deve ser de 1 a 365 dias.");
        }

        resultado.dias = dias;
        return resultado;
    }

    resultado.aplicacao = pegar("aplicacao").value;

// Food não possui taxa de implantação
if (card.dataset.id.startsWith("food_")) {
    return resultado;
}

resultado.implantacao = lerPromocao("implantacao_");

return resultado;
}
document.getElementById('btn-salvar-precos')?.addEventListener('click', async () => {
    const status = document.getElementById('precos-status');
    const btn = document.getElementById('btn-salvar-precos');

    if (!precosAutorizado()) {
        alert('Administrador não autorizado.');
        return;
    }

    try {
        const planos = {};

        for (const card of document.querySelectorAll('#precos-planos-grid .admin-precos-item')) {
            planos[card.dataset.id] = lerCardPreco(card);
        }

        const booster = lerCardPreco(document.querySelector('#precos-booster-grid .admin-precos-item'));

        if (!confirm(
            "Salvar mensalidades, taxas de implantação e promoções no Firebase? " +
            "Os preços públicos ainda não estão integrados."
        )) return;

        btn.disabled = true;

        await setDoc(PRECOS_DOC, {
            planos,
            booster,
            atualizadoEm: new Date(),
            atualizadoPor: auth.currentUser.uid
        });

        status.textContent = 'Configurações salvas no Firebase. Integração pública pendente.';

    } catch (e) {
        console.error(e);
        alert('Erro ao salvar: ' + e.message);
    } finally {
        btn.disabled = false;
    }
});

// ==========================================
// NEO FLUX - RESTRIÇÕES DE CONTAS
// Os dados ficam no documento usuarios/{uid}, no campo restricao.
// ==========================================
const restricaoCliente = document.getElementById('restricao-cliente');
const restricaoTipo = document.getElementById('restricao-tipo');
const restricaoDias = document.getElementById('restricao-dias');
const restricaoMotivo = document.getElementById('restricao-motivo');
const restricaoStatus = document.getElementById('restricao-status');
const restricaoRegistros = document.getElementById('restricoes-registros');

function neoDataRestricao(valor) {
    if (!valor) return null;
    if (valor.toDate) return valor.toDate();
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
}
function neoPreencherClientesRestricoes() {
    if (!restricaoCliente) return;
    const atual = restricaoCliente.value;
    restricaoCliente.innerHTML = '<option value="">Selecione um cliente...</option>';
    [...clientesAdminGlobais].sort((a,b) => String(a.nome||a.email||'').localeCompare(String(b.nome||b.email||''),'pt-BR')).forEach(c => {
        const op = document.createElement('option');
        op.value = c.id;
        op.textContent = `${c.nome || 'Cliente'} — ${c.email || c.id}`;
        restricaoCliente.appendChild(op);
    });
    if (atual) restricaoCliente.value = atual;
    neoRenderizarHistoricoRestricoes();
}
function neoRenderizarHistoricoRestricoes() {
    if (!restricaoRegistros) return;
    const cliente = clientesAdminGlobais.find(c => c.id === restricaoCliente?.value);
    const r = cliente?.restricao;
    if (!cliente) { restricaoRegistros.innerHTML = '<p>Selecione um cliente.</p>'; return; }
    if (!r || !r.tipo) { restricaoRegistros.innerHTML = '<p>Nenhuma restrição registrada para este cliente.</p>'; return; }
    const fim = neoDataRestricao(r.expiraEm);
    const status = r.revogada ? 'Revogada' : (fim && fim.getTime() <= Date.now() ? 'Expirada' : 'Ativa');
    restricaoRegistros.innerHTML = `<article class="neo-restricao-item"><strong>${escaparHTML(r.titulo || r.tipo)}</strong><span>${escaparHTML(status)}</span><p>${escaparHTML(r.motivo || 'Sem motivo informado')}</p><small>Aplicada em: ${escaparHTML(neoDataRestricao(r.criadaEm)?.toLocaleString('pt-BR') || '—')}</small>${fim ? `<small>Termina em: ${escaparHTML(fim.toLocaleString('pt-BR'))}</small>` : ''}<small>Aceite da advertência: ${r.aceita ? 'Sim' : 'Não se aplica / pendente'}</small><button type="button" class="btn-acao" id="restricao-revogar">Revogar restrição</button></article>`;
    document.getElementById('restricao-revogar')?.addEventListener('click', async () => {
        if (!confirm('Revogar a restrição deste cliente?')) return;
        try {
            await updateDoc(doc(db,'usuarios',cliente.id), { restricao: { ...r, revogada: true, revogadaEm: new Date(), revogadaPor: auth.currentUser?.uid || null } });
            await carregarClientes();
            restricaoStatus.textContent = 'Restrição revogada.';
        } catch(e) { alert('Não foi possível revogar: ' + e.message); }
    });
}
restricaoCliente?.addEventListener('change', neoRenderizarHistoricoRestricoes);
document.getElementById('restricao-aplicar')?.addEventListener('click', async () => {
    const uid = restricaoCliente?.value;
    const tipo = restricaoTipo?.value;
    const motivo = restricaoMotivo?.value.trim();
    if (!uid) return alert('Selecione um cliente.');
    if (!motivo) return alert('Informe o motivo da restrição.');
    const temporario = tipo === 'market_temporario' || tipo === 'site_temporario';
    const dias = Number(restricaoDias?.value);
    if (temporario && (!Number.isInteger(dias) || dias < 1 || dias > 3650)) return alert('Informe uma duração entre 1 e 3650 dias.');
    const titulos = { advertencia:'Advertência', market_temporario:'Banimento temporário do Marketplace', market_permanente:'Banimento permanente do Marketplace', site_temporario:'Banimento temporário do site', site_permanente:'Banimento permanente do site' };
    const expiraEm = temporario ? new Date(Date.now() + dias * 86400000) : null;
    const registro = { tipo, titulo:titulos[tipo], motivo, criadaEm:new Date(), criadaPor:auth.currentUser?.uid || null, expiraEm, revogada:false, aceita:false };
    const btn = document.getElementById('restricao-aplicar');
    btn.disabled = true;
    try {
        await updateDoc(doc(db,'usuarios',uid), { restricao: registro });
        restricaoStatus.textContent = 'Restrição aplicada com sucesso.';
        restricaoMotivo.value = '';
        await carregarClientes();
        restricaoCliente.value = uid;
        neoRenderizarHistoricoRestricoes();
    } catch(e) {
        console.error(e);
        restricaoStatus.textContent = 'Erro ao aplicar: ' + e.message;
        alert('Não foi possível aplicar a restrição. Verifique as regras do Firestore: ' + e.message);
    } finally { btn.disabled = false; }
});

// ==========================================
// OBSERVADOR DE LOGIN
// ==========================================


// FOOD PDV — liberação administrativa exclusiva
async function foodAdminListar() {
    const host = document.getElementById("food-admin-list");
    if (!host) return;
    host.textContent = "Carregando contas...";
    try {
        const snap = await getDocs(collection(db, "usuarios"));
        const contas = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.food);
        host.innerHTML = contas.length ? contas.map(x => `<div class="admin-market-section" style="margin-top:10px"><strong>${escaparHTML(x.food.nomeRestaurante || x.nome || "Restaurante")}</strong><p>${escaparHTML(x.email || x.id)} · ${escaparHTML(x.food.plano || "Food")} · ${x.food.ativo ? "Ativo" : "Revogado"}</p><button type="button" class="btn-acao" data-food-load="${escaparHTML(x.id)}">Editar</button></div>`).join("") : "<p>Nenhuma conta Food liberada.</p>";
    } catch (e) { host.textContent = "Erro ao carregar: " + e.message; }
}
document.getElementById("food-admin-save")?.addEventListener("click", async () => {
    const uid = document.getElementById("food-admin-uid").value.trim();
    const status = document.getElementById("food-admin-status");
    if (!uid) { status.textContent = "Informe o UID do usuário."; return; }
    const plano = document.getElementById("food-admin-plan").value;
    const nomeRestaurante = document.getElementById("food-admin-restaurant").value.trim();
    const ativo = document.getElementById("food-admin-active").checked;
    try {
        const ref = doc(db, "usuarios", uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) { status.textContent = "Usuário não encontrado na coleção usuarios."; return; }
        await setDoc(ref, { food: { ...(snap.data().food || {}), ativo, plano, nomeRestaurante, atualizadoEm: new Date().toISOString(), liberadoPor: auth.currentUser.uid } }, { merge: true });
        status.textContent = ativo ? "Acesso Food liberado/atualizado." : "Acesso Food revogado.";
        await foodAdminListar();
    } catch (e) { status.textContent = "Falha ao salvar: " + e.message; }
});
document.getElementById("food-admin-refresh")?.addEventListener("click", foodAdminListar);
document.addEventListener("click", async e => {
    const b = e.target.closest("[data-food-load]");
    if (!b) return;
    const uid = b.dataset.foodLoad;
    try {
        const snap = await getDoc(doc(db, "usuarios", uid)), f = snap.data()?.food || {};
        document.getElementById("food-admin-uid").value = uid;
        document.getElementById("food-admin-plan").value = f.plano || "food_start";
        document.getElementById("food-admin-restaurant").value = f.nomeRestaurante || "";
        document.getElementById("food-admin-active").checked = f.ativo === true;
        document.getElementById("food-admin-status").textContent = "Conta carregada para edição.";
    } catch (err) { alert("Não foi possível carregar: " + err.message); }
});


// Painel de confirmações de pagamento Pix dos planos.
async function carregarPagamentosPlanosAdmin() {
  const lista=document.getElementById('neo-admin-pagamentos-lista');
  const status=document.getElementById('neo-admin-pagamentos-status');
  if(!lista) return;
  lista.textContent='Carregando pagamentos...';
  try {
    const snap=await getDocs(collection(db,'pagamentos_planos'));
    const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.criadoEm||'').localeCompare(String(a.criadoEm||'')));
    const pendentes=rows.filter(p=>p.status==='pendente');
    lista.replaceChildren();
    if(!pendentes.length){lista.textContent='Nenhum pagamento pendente de aprovação.'; if(status)status.textContent=`${rows.length} registro(s) no total.`;return;}
    for(const p of pendentes){
      const card=document.createElement('article');
      card.style.cssText='padding:16px;margin:12px 0;border:1px solid #343b4b;border-radius:12px;background:#171a23';
      const info=document.createElement('div');
      info.style.cssText='line-height:1.8;overflow-wrap:anywhere';
      const valor=Number(p.valor||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
      info.textContent=`Cliente: ${p.nomeCliente||'—'} | E-mail: ${p.email||'—'} | Plano: ${p.plano||'—'} | Valor: ${valor} | Nome de quem pagou: ${p.nomePagador||'—'} | Data: ${p.dataPagamento||'—'} | UID: ${p.uid||'—'}`;
      const actions=document.createElement('div'); actions.style.cssText='display:flex;gap:10px;flex-wrap:wrap;margin-top:12px';
      const approve=document.createElement('button'); approve.type='button'; approve.textContent='Aprovar pagamento'; approve.className='botao-principal';
      const reject=document.createElement('button'); reject.type='button'; reject.textContent='Recusar'; reject.className='botao-principal'; reject.style.background='#6b2633';
      approve.addEventListener('click',async()=>{
        if(!confirm(`Confirmar que recebeu ${valor} e ativar o plano ${p.plano}?`))return;
        approve.disabled=true;
        try{
          if (p.tipo === 'neoflux_store') {
            const userSnap=await getDoc(doc(db,'usuarios',p.uid));
            if(!userSnap.exists()) throw new Error('Cadastro do cliente não encontrado.');
            const userData=userSnap.data()||{};
            let subsiteId=String(p.subsiteId||userData.subsiteId||userData.idSubsite||'');
            if(!subsiteId){const subs=await getDocs(query(collection(db,'subsites'),where('idDono','==',p.uid)));if(!subs.empty)subsiteId=subs.docs[0].id;}
            let slug='';
            if(subsiteId){const cfg=await getDoc(doc(db,'neofluxStoreConfig',subsiteId));if(cfg.exists())slug=String(cfg.data().slug||'');if(!slug)slug='loja-'+subsiteId;}
            const inicio=new Date();
            const vence=new Date(inicio.getTime()+30*24*60*60*1000);
            await setDoc(doc(db,'neoflux_store_assinaturas',p.uid),{uid:p.uid,email:p.email||userData.email||'',nomeCliente:p.nomeCliente||userData.nome||'Cliente',status:'ativo',bloqueadoPermanentemente:false,subsiteId,slug,siteUrl:slug?`./store.html?loja=${encodeURIComponent(slug)}`:'',inicioEm:inicio.toISOString(),venceEm:vence.toISOString(),diasContratados:30,valor:99.99,pagamentoId:p.id,aprovadoEm:inicio.toISOString(),aprovadoPor:auth.currentUser?.email||''},{merge:true});
            if(subsiteId){await setDoc(doc(db,'neofluxStoreConfig',subsiteId),{assinaturaStoreAtiva:true,assinaturaStoreVenceEm:vence.toISOString(),bloqueadoPermanentemente:false},{merge:true});}
            await updateDoc(doc(db,'pagamentos_planos',p.id),{status:'aprovado',aprovadoEm:inicio.toISOString(),aprovadoPor:auth.currentUser?.email||''});
            alert('Pagamento do NeoFlux Store aprovado. O site foi ativado por 30 dias.');
            await carregarPagamentosPlanosAdmin();
            await carregarGestaoNeoFluxStoreAdmin();
            return;
          }
          const hoje=new Date(); hoje.setHours(0,0,0,0);
          const atualSnap=await getDoc(doc(db,'usuarios',p.uid));
          if(!atualSnap.exists()) throw new Error('Não foi encontrado o cadastro do cliente.');
          const atual=atualSnap.data();
          let vencimento=atual.vencimento;
          if(!vencimento || new Date(vencimento+'T00:00:00')<hoje){
            const nova=new Date(hoje); nova.setDate(nova.getDate()+30);
            vencimento=[nova.getFullYear(),String(nova.getMonth()+1).padStart(2,'0'),String(nova.getDate()).padStart(2,'0')].join('-');
          }
          const [ano,mes,dia]=vencimento.split('-').map(Number);
          await updateDoc(doc(db,'usuarios',p.uid),{statusPagamento:'ativo',assinaturaJaAtivada:true,primeiraAssinaturaAtivaEm:new Date(),planoPreferido:String(p.plano||'start'),vencimento,vencimentoEm:new Date(ano,mes-1,dia,23,59,59,999)});
          if (p.adicionalNeoFluxStore === true) {
            const inicioStore=new Date(), venceStore=new Date(inicioStore.getTime()+30*24*60*60*1000);
            let sidStore=String(p.subsiteId||atual.subsiteId||atual.idSubsite||'');
            if(!sidStore){const subsStore=await getDocs(query(collection(db,'subsites'),where('idDono','==',p.uid)));if(!subsStore.empty)sidStore=subsStore.docs[0].id;}
            let slugStore='';
            if(sidStore){const cfgStore=await getDoc(doc(db,'neofluxStoreConfig',sidStore));if(cfgStore.exists())slugStore=String(cfgStore.data().slug||'');if(!slugStore)slugStore='loja-'+sidStore;}
            await setDoc(doc(db,'neoflux_store_assinaturas',p.uid),{uid:p.uid,email:p.email||atual.email||'',nomeCliente:p.nomeCliente||atual.nome||'Cliente',status:'ativo',bloqueadoPermanentemente:false,subsiteId:sidStore,slug:slugStore,siteUrl:slugStore?`./store.html?loja=${encodeURIComponent(slugStore)}`:'',inicioEm:inicioStore.toISOString(),venceEm:venceStore.toISOString(),diasContratados:30,valor:99.99,pagamentoId:p.id,aprovadoEm:inicioStore.toISOString(),aprovadoPor:auth.currentUser?.email||''},{merge:true});
            if(sidStore){await setDoc(doc(db,'neofluxStoreConfig',sidStore),{assinaturaStoreAtiva:true,assinaturaStoreVenceEm:venceStore.toISOString(),bloqueadoPermanentemente:false},{merge:true});}
          }
          await updateDoc(doc(db,'pagamentos_planos',p.id),{status:'aprovado',aprovadoEm:new Date().toISOString(),aprovadoPor:auth.currentUser?.email||''});
          alert('Pagamento aprovado e plano ativado.'); await carregarPagamentosPlanosAdmin();
        }catch(e){console.error(e);alert('Não foi possível aprovar: '+e.message);approve.disabled=false;}
      });
      reject.addEventListener('click',async()=>{
        const motivo=prompt('Motivo da recusa (opcional):',''); if(motivo===null)return;
        reject.disabled=true;
        try{await updateDoc(doc(db,'pagamentos_planos',p.id),{status:'recusado',motivoRecusa:motivo,recusadoEm:new Date().toISOString(),recusadoPor:auth.currentUser?.email||''});await carregarPagamentosPlanosAdmin();}
        catch(e){alert('Não foi possível recusar: '+e.message);reject.disabled=false;}
      });
      actions.append(approve,reject);card.append(info,actions);lista.append(card);
    }
    if(status)status.textContent=`${pendentes.length} pagamento(s) aguardando aprovação.`;
  } catch(e) {
    console.error('Erro ao carregar pagamentos de planos:',e);
    lista.textContent='Erro ao carregar pagamentos. Verifique as regras do Firestore.';
    if(status)status.textContent=e.message;
  }
}
document.getElementById('neo-admin-atualizar-pagamentos')?.addEventListener('click',carregarPagamentosPlanosAdmin);
document.getElementById('neo-store-admin-atualizar')?.addEventListener('click',carregarGestaoNeoFluxStoreAdmin);

// Gestão administrativa das assinaturas NeoFlux Store.
async function carregarGestaoNeoFluxStoreAdmin(){
 const box=document.getElementById('neo-store-admin-lista'); if(!box)return;
 box.textContent='Carregando sites...';
 try{
  const snap=await getDocs(collection(db,'neoflux_store_assinaturas'));
  const rows=snap.docs.map(d=>({id:d.id,...d.data()}));
  const paySnap=await getDocs(collection(db,'pagamentos_planos'));
  const pendentes=paySnap.docs.map(d=>({id:d.id,...d.data()})).filter(p=>p.tipo==='neoflux_store'&&p.status==='pendente').map(p=>({...p,status:'pendente',uid:p.uid}));
  pendentes.forEach(p=>{const idx=rows.findIndex(x=>(x.uid||x.id)===p.uid);if(idx>=0)rows[idx]={...rows[idx],status:'pendente',pendingPaymentId:p.id};else rows.push(p);});
  rows.sort((a,b)=>String(a.nomeCliente||'').localeCompare(String(b.nomeCliente||''),'pt-BR'));
  box.replaceChildren();
  if(!rows.length){box.textContent='Nenhum site contratado até o momento.';return;}
  for(const item of rows){
   const card=document.createElement('article');card.style.cssText='padding:16px;margin:12px 0;border:1px solid #343b4b;border-radius:12px;background:#171a23;color:#fff';
   const fim=item.venceEm?new Date(item.venceEm):null;const restante=fim&&!Number.isNaN(fim.getTime())?Math.max(0,Math.ceil((fim-Date.now())/86400000)):null;
   const estado=item.bloqueadoPermanentemente?'BLOQUEADO PERMANENTEMENTE':item.status==='ativo'&&restante>0?'ATIVO':item.status==='pendente'?'PENDENTE':'VENCIDO / INATIVO';
   const info=document.createElement('div');info.style.lineHeight='1.8';info.textContent=`Cliente: ${item.nomeCliente||'—'} | E-mail: ${item.email||'—'} | UID: ${item.uid||item.id} | Status: ${estado} | Vencimento: ${fim&&!Number.isNaN(fim.getTime())?fim.toLocaleString('pt-BR'):'—'} | Tempo restante: ${restante===null?'—':restante+' dia(s)'} | Subsite: ${item.subsiteId||'—'}`;
   const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:12px';
   if(item.status==='pendente'){const pending=document.createElement('strong');pending.textContent='Pagamento pendente de aprovação — confira em Pagamentos de planos';pending.style.color='#ffc66d';actions.append(pending);}
   if(item.slug||item.siteUrl){const open=document.createElement('button');open.className='botao-principal';open.textContent='Abrir site';open.addEventListener('click',()=>window.open(item.siteUrl||`./store.html?loja=${encodeURIComponent(item.slug)}`,'_blank','noopener'));actions.append(open);}
   if(item.status!=='pendente' && !item.bloqueadoPermanentemente){const block=document.createElement('button');block.className='botao-principal';block.style.background='#8b2635';block.textContent='Bloquear permanentemente';block.addEventListener('click',async()=>{const motivo=prompt('Motivo do bloqueio permanente (obrigatório):');if(!motivo||!motivo.trim())return alert('Informe o motivo do bloqueio.');if(!confirm(`Bloquear permanentemente o site de ${item.nomeCliente||item.email}? O site ficará fora do ar.`))return;try{await updateDoc(doc(db,'neoflux_store_assinaturas',item.id),{status:'bloqueado',bloqueadoPermanentemente:true,motivoBloqueio:motivo.trim(),bloqueadoEm:new Date().toISOString(),bloqueadoPor:auth.currentUser?.email||''});if(item.subsiteId){await setDoc(doc(db,'neofluxStoreConfig',item.subsiteId),{assinaturaStoreAtiva:false,bloqueadoPermanentemente:true,publicada:false},{merge:true});}await carregarGestaoNeoFluxStoreAdmin();}catch(e){alert('Não foi possível bloquear: '+e.message);}});actions.append(block);}
   else {const tag=document.createElement('strong');tag.textContent='Bloqueio permanente aplicado';tag.style.color='#ff8b8b';actions.append(tag);}
   card.append(info,actions);box.append(card);
  }
 }catch(e){console.error(e);box.textContent='Não foi possível carregar a gestão do NeoFlux Store. Verifique as regras do Firestore.';}
}




// ==========================================
// CONFIGURAÇÃO SEGURA DO RECEBIMENTO PIX
// ==========================================
const PIX_ADMIN_CONFIG_REF = doc(db, 'configuracoes', 'pixRecebimento');
const PIX_ADMIN_SECURITY_REF = doc(db, 'configuracoes', 'pixSeguranca');

async function pixAdminHashPin(pin, salt) {
    const material = new TextEncoder().encode(`NEOFLUX_PIX_ADMIN_V1|${salt}|${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', material);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function pixAdminMostrarPinPrimeiroCadastro(primeiroCadastro) {
    const wrap = document.getElementById('pix-admin-pin-confirm-wrap');
    const instrucao = document.getElementById('pix-admin-pin-instrucao');
    const pin = document.getElementById('pix-admin-pin');
    if (wrap) wrap.style.display = primeiroCadastro ? 'block' : 'none';
    if (instrucao) instrucao.textContent = primeiroCadastro
        ? 'Esta é a primeira alteração. Crie um código de 6 dígitos e confirme-o. Guarde-o: ele será exigido em todas as próximas alterações.'
        : 'Informe o código de 6 dígitos cadastrado na primeira alteração para autorizar esta mudança.';
    if (pin) pin.autocomplete = primeiroCadastro ? 'new-password' : 'current-password';
}

async function carregarConfiguracaoPixAdmin() {
    const status = document.getElementById('pix-admin-status');
    try {
        const [pixSnap, securitySnap] = await Promise.all([
            getDoc(PIX_ADMIN_CONFIG_REF),
            getDoc(PIX_ADMIN_SECURITY_REF)
        ]);
        if (pixSnap.exists()) {
            const dados = pixSnap.data() || {};
            const chave = document.getElementById('pix-admin-chave');
            const nome = document.getElementById('pix-admin-nome');
            const banco = document.getElementById('pix-admin-banco');
            if (chave) chave.value = dados.chavePix || '';
            if (nome) nome.value = dados.nomeCompleto || '';
            if (banco) banco.value = dados.banco || '';
        }
        pixAdminMostrarPinPrimeiroCadastro(!securitySnap.exists());
        if (status) status.textContent = securitySnap.exists()
            ? 'Dados carregados. As alterações exigem o código de 6 dígitos.'
            : 'Primeiro acesso: cadastre os dados Pix e crie seu código de 6 dígitos.';
    } catch (err) {
        console.error('Erro ao carregar configuração Pix administrativa:', err);
        if (status) status.textContent = 'Não foi possível carregar a configuração. Confira as regras do Firestore.';
    }
}

async function salvarConfiguracaoPixAdmin() {
    const status = document.getElementById('pix-admin-status');
    const botao = document.getElementById('pix-admin-salvar');
    const chavePix = document.getElementById('pix-admin-chave')?.value.trim() || '';
    const nomeCompleto = document.getElementById('pix-admin-nome')?.value.trim() || '';
    const banco = document.getElementById('pix-admin-banco')?.value.trim() || '';
    const pin = document.getElementById('pix-admin-pin')?.value || '';
    const pinConfirm = document.getElementById('pix-admin-pin-confirm')?.value || '';
    const user = auth.currentUser;

    if (!user || user.email !== emailAdmin) {
        if (status) status.textContent = 'Apenas o administrador autorizado pode alterar os dados Pix.';
        return;
    }
    if (!chavePix || !nomeCompleto || !banco) {
        if (status) status.textContent = 'Preencha a chave Pix, o nome completo e o banco do destinatário.';
        return;
    }
    if (!/^\d{6}$/.test(pin)) {
        if (status) status.textContent = 'O código de segurança deve conter exatamente 6 números.';
        return;
    }

    if (botao) botao.disabled = true;
    if (status) status.textContent = 'Validando autorização e salvando...';

    try {
        const securitySnap = await getDoc(PIX_ADMIN_SECURITY_REF);
        let securityData;
        if (!securitySnap.exists()) {
            if (pin !== pinConfirm) throw new Error('A confirmação do código de 6 dígitos não confere.');
            const saltBytes = crypto.getRandomValues(new Uint8Array(16));
            const salt = Array.from(saltBytes).map(b => b.toString(16).padStart(2, '0')).join('');
            securityData = {
                salt,
                pinHash: await pixAdminHashPin(pin, salt),
                createdAt: serverTimestamp(),
                createdBy: user.uid
            };
        } else {
            securityData = securitySnap.data() || {};
            if (!securityData.salt || !securityData.pinHash) throw new Error('Configuração de segurança inválida. Solicite suporte técnico.');
            const tentativa = await pixAdminHashPin(pin, securityData.salt);
            if (tentativa !== securityData.pinHash) throw new Error('Código de 6 dígitos incorreto. Nenhuma informação foi alterada.');
        }

        // Grava o recebedor e, no primeiro acesso, o hash do PIN na mesma operação atômica.
        const batch = writeBatch(db);
        batch.set(PIX_ADMIN_CONFIG_REF, {
            chavePix,
            nomeCompleto,
            banco,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid
        }, { merge: true });
        if (!securitySnap.exists()) batch.set(PIX_ADMIN_SECURITY_REF, securityData);
        await batch.commit();

        const pinInput = document.getElementById('pix-admin-pin');
        const confirmInput = document.getElementById('pix-admin-pin-confirm');
        if (pinInput) pinInput.value = '';
        if (confirmInput) confirmInput.value = '';
        pixAdminMostrarPinPrimeiroCadastro(false);
        if (status) status.textContent = 'Dados Pix atualizados com sucesso. Os próximos pagamentos usarão o destinatário cadastrado.';
    } catch (err) {
        console.error('Erro ao salvar dados Pix:', err);
        if (status) status.textContent = err.message || 'Não foi possível salvar os dados Pix.';
    } finally {
        if (botao) botao.disabled = false;
    }
}

document.getElementById('pix-admin-salvar')?.addEventListener('click', salvarConfiguracaoPixAdmin);

onAuthStateChanged(auth, user => {
    if (user && user.email === emailAdmin) {
        mostrarTela("tela-admin-painel");
        const pixSection = document.getElementById("admin-pix-config");
        if (pixSection) pixSection.hidden = false;
        carregarClientes();
        carregarPagamentosPlanosAdmin();
        carregarGestaoNeoFluxStoreAdmin();
        carregarMarketplaceAdmin();
        carregarPrecosAdmin();
        foodAdminListar();
        carregarConfiguracaoPixAdmin();
    } else if (user) {
        const pixSection = document.getElementById("admin-pix-config");
        if (pixSection) pixSection.hidden = true;
        mostrarTela("tela-admin-login");
        signOut(auth);
        alert("Acesso negado. Você não é o administrador.");
    } else {
        const pixSection = document.getElementById("admin-pix-config");
        if (pixSection) pixSection.hidden = true;
        mostrarTela("tela-admin-login");
    }
});

// ==========================================
// NEO FLUX ADMIN 2.0 - MENU LATERAL
// ==========================================

function iniciarNavegacaoAdmin() {
    const conteudo = document.querySelector(".neo-admin-conteudo");
    const botoes = document.querySelectorAll("[data-admin-aba]");

    if (!conteudo || !botoes.length) return;

    const grupos = {
        inicio: [".admin-header", ".neo-dashboard-inicio"],
        planos: ["#admin-precos-painel"],
        clientes: [".caixa-termos"],
        restricoes: ["#neo-restricoes-admin"],
        comunicados: ["#neo-comunicados-admin"],
        teste: ["#neo-teste-admin"],
        wave: [".admin-card-monitor", ".admin-card-autopilot"],
        marketplace: [".admin-marketplace:not(#admin-precos-painel):not(#admin-food-painel)"],
        food: ["#admin-food-painel"]
    };

    const secoes = [];

    for (const [aba, seletores] of Object.entries(grupos)) {
        for (const seletor of seletores) {
            conteudo.querySelectorAll(seletor).forEach(elemento => {
                elemento.dataset.adminSecao = aba;
                secoes.push(elemento);
            });
        }
    }

    function abrirAba(aba) {
        botoes.forEach(botao => {
            const ativo = botao.dataset.adminAba === aba;
            botao.classList.toggle("ativo", ativo);
            botao.setAttribute("aria-pressed", String(ativo));
        });

        secoes.forEach(secao => {
            secao.classList.toggle(
                "neo-secao-ativa",
                secao.dataset.adminSecao === aba
            );
        });
    }

    botoes.forEach(botao => {
        botao.addEventListener("click", () => {
            abrirAba(botao.dataset.adminAba);
        });
    });

    abrirAba("inicio");
}

iniciarNavegacaoAdmin();

// ==========================================
// NEO FLUX - INDICADORES DO DASHBOARD
// ==========================================

function atualizarDashboardNeo() {
    const clientes = clientesAdminGlobais;

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const ativos = clientes.filter(c => {
        if (c.statusPagamento !== "ativo") return false;
        const venc = pegarVencimento(c);
        return venc && new Date(venc + "T00:00:00") >= hoje;
    });

    const vencemHoje = clientes.filter(c => {
        if (c.statusPagamento === "suspenso") return false;
        const venc = pegarVencimento(c);
        return venc && diasAteVencimento(venc) === 0;
    });

    const atrasados = clientes.filter(c => {
        if (c.statusPagamento === "suspenso") return false;
        const venc = pegarVencimento(c);
        return venc && diasAteVencimento(venc) < 0;
    });

    const atualizar = (id, valor) => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = valor;
    };

    atualizar("neo-total-clientes", clientes.length);
    atualizar("neo-clientes-ativos", ativos.length);
    atualizar("neo-vencem-hoje", vencemHoje.length);
    atualizar("neo-atrasados", atrasados.length);
}

// Atalhos da tela inicial
document.querySelectorAll("[data-admin-atalho]").forEach(botao => {
    botao.addEventListener("click", () => {
        document.querySelector(
            `[data-admin-aba="${botao.dataset.adminAtalho}"]`
        )?.click();
    });
});

// ==========================================
// NEO FLUX ADMIN 2.0 - SELETOR DE PLANOS
// ==========================================

function iniciarEditorInteligente() {
    const grid = document.getElementById("precos-planos-grid");
    const lista = document.getElementById("neo-editor-lista");
    const titulo = document.getElementById("neo-editor-titulo");

    if (!grid || !lista || !titulo) return;

    let familiaAtual = "neo";
    let planoAtual = "start";

    const familias = {
        neo: {
            start: { id: "start", nome: "Start" },
            pro: { id: "pro", nome: "Pro" },
            elite: { id: "elite", nome: "Elite" },
            elite_premium: { id: "elite_premium", nome: "Elite Premium" }
        },
        fvm: {
            start: { id: "fvm_start", nome: "FVM Start" },
            pro: { id: "fvm_pro", nome: "FVM Pro" },
            elite: { id: "fvm_elite", nome: "FVM Elite" },
            elite_premium: { id: "fvm_elite_premium", nome: "FVM Elite Premium" }
        },
        food: {
            inicial: { id: "food_start", nome: "Cozinha Inicial" },
            plus: { id: "food_pro", nome: "Cozinha Plus" },
            premium: { id: "food_enterprise", nome: "Cozinha Premium" }
        }
    };

    function selecionarPlano(id) {
        planoAtual = id;
        const plano = familias[familiaAtual][id];

        grid.querySelectorAll(".admin-precos-item").forEach(card => {
            card.classList.toggle(
                "neo-plano-visivel",
                card.dataset.id === plano.id
            );
        });

        titulo.textContent = plano.nome;

        lista.querySelectorAll(".neo-plano-btn").forEach(botao => {
            botao.classList.toggle("ativo", botao.dataset.plano === id);
        });
    }

    function montarLista() {
        lista.replaceChildren();

        Object.entries(familias[familiaAtual]).forEach(([id, plano]) => {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "neo-plano-btn";
            botao.dataset.plano = id;
            botao.textContent = plano.nome;

            botao.addEventListener("click", () => selecionarPlano(id));
            lista.append(botao);
        });

        selecionarPlano(planoAtual);
    }

    document.querySelectorAll(".neo-familia-btn").forEach(botao => {
        botao.addEventListener("click", () => {
            familiaAtual = botao.dataset.familia;
            planoAtual = Object.keys(familias[familiaAtual])[0];

            document.querySelectorAll(".neo-familia-btn").forEach(b => {
                b.classList.toggle("ativo", b === botao);
            });

            montarLista();
        });
    });

    montarLista();

    const observador = new MutationObserver(() => {
        selecionarPlano(planoAtual);
    });

    observador.observe(grid, { childList: true });
}

iniciarEditorInteligente();


// ==========================================
// TESTE GRÁTIS ELITE - MONITOR ADMIN
// ==========================================

function neoTesteData(valor) {
    if (valor instanceof Date) return valor;
    if (typeof valor === "string") { const d = new Date(valor); return Number.isNaN(d.getTime()) ? null : d; }
    if (typeof valor === "number") return new Date(valor);
    if (valor?.toDate) return valor.toDate();
    return null;
}

function neoTesteDias(data) {
    return Math.max(0, Math.ceil((new Date(data).getTime() - Date.now()) / 86400000));
}

function neoTesteFormatar(data) {
    return data ? data.toLocaleString("pt-BR") : "—";
}

function neoTesteSituacao(c) {
    const t = c.testeGratis || {};
    const inicio = neoTesteData(c.trialStartedAt || t.inicio);
    const fim = neoTesteData(c.trialEndsAt || t.fim);
    if (c.trialUsed !== true && t.utilizado !== true) return null;
    if (!inicio || !fim) return null;
    const dias = neoTesteDias(fim);
    const convertido = t.convertido === true || c.statusPagamento === 'ativo';
    const suspenso = c.trialAdminSuspended === true;
    return { inicio, fim, dias, status: convertido ? 'convertido' : suspenso ? 'suspenso' : fim.getTime() <= Date.now() ? 'encerrado' : dias <= 3 ? 'proximo' : 'ativo' };
}

async function neoAcaoTesteGratisAdmin(uid, acao) {
    if (auth.currentUser?.email !== emailAdmin) return alert('Acesso administrativo negado.');
    const ref = doc(db, 'usuarios', uid);
    try {
        const snap = await getDoc(ref);
        if (!snap.exists()) throw new Error('Usuário não encontrado.');
        const dados = snap.data();
        const fimAtual = neoTesteData(dados.trialEndsAt);
        const patch = { trialAdminUpdatedAt: new Date(), trialAdminUpdatedBy: auth.currentUser.email };
        if (acao === 'suspender') {
            if (!confirm('Suspender este teste grátis agora? O usuário será levado à tela de pagamento.')) return;
            patch.trialAdminSuspended = true;
            patch.trialStatus = 'suspended';
            patch.statusPagamento = 'expirado';
            patch.trialExpiredAt = new Date();
        } else if (acao === 'reativar') {
            if (!confirm('Remover a suspensão? O teste continuará com o prazo atualmente registrado.')) return;
            patch.trialAdminSuspended = false;
            const aindaValido = Boolean(fimAtual && fimAtual.getTime() > Date.now());
            patch.trialStatus = aindaValido ? 'active' : 'expired';
            patch.statusPagamento = aindaValido ? 'trial' : 'expirado';
        } else {
            if (!fimAtual) throw new Error('Data final do teste não encontrada.');
            const raw = prompt(acao === 'adicionar' ? 'Quantas horas deseja adicionar?' : 'Quantas horas deseja reduzir?', '24');
            if (raw === null) return;
            const horas = Number(raw);
            if (!Number.isFinite(horas) || horas <= 0 || horas > 720) throw new Error('Informe de 1 a 720 horas.');
            const novoFim = new Date(fimAtual.getTime() + (acao === 'adicionar' ? 1 : -1) * horas * 3600000);
            patch.trialEndsAt = novoFim;
            if (novoFim.getTime() <= Date.now()) {
                patch.statusPagamento = 'expirado'; patch.trialStatus = 'expired'; patch.trialExpiredAt = new Date();
            } else if (dados.trialAdminSuspended !== true) {
                patch.statusPagamento = 'trial'; patch.trialStatus = 'active';
            }
        }
        await updateDoc(ref, patch);
        await carregarClientes();
        alert('Teste grátis atualizado.');
    } catch (e) {
        console.error('Erro ao administrar teste grátis:', e);
        alert('Não foi possível atualizar o teste: ' + (e.message || e));
    }
}

function renderizarTestesGratisAdmin() {
    const tbody = document.getElementById('neo-teste-lista');
    if (!tbody) return;
    const busca = (document.getElementById('neo-teste-busca')?.value || '').toLowerCase();
    const filtro = document.getElementById('neo-teste-filtro')?.value || 'todos';
    const registros = clientesAdminGlobais.map(c => ({ c, teste: neoTesteSituacao(c) })).filter(x => x.teste);
    const contar = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = n; };
    contar('neo-teste-ativos', registros.filter(x => ['ativo','proximo'].includes(x.teste.status)).length);
    contar('neo-teste-proximos', registros.filter(x => x.teste.status === 'proximo').length);
    contar('neo-teste-encerrados', registros.filter(x => ['encerrado','suspenso'].includes(x.teste.status)).length);
    contar('neo-teste-convertidos', registros.filter(x => x.teste.status === 'convertido').length);
    const visiveis = registros.filter(({c,teste}) => (filtro === 'todos' || teste.status === filtro) && `${c.nome || ''} ${c.email || ''}`.toLowerCase().includes(busca)).sort((a,b) => a.teste.fim - b.teste.fim);
    tbody.replaceChildren();
    for (const {c,teste} of visiveis) {
        const tr = document.createElement('tr');
        const status = { ativo:'Em teste', proximo:'Terminando', suspenso:'Suspenso', encerrado:'Encerrado', convertido:'Convertido' }[teste.status];
        const vals = [`${c.nome || 'Sem nome'} — ${c.email || ''}`, String(c.trialPlan || c.planoPreferido || '—').toUpperCase(), neoTesteFormatar(teste.inicio), neoTesteFormatar(teste.fim), `${teste.dias} dia(s)`, status];
        vals.forEach(v => { const td=document.createElement('td'); td.textContent=v; tr.append(td); });
        const td=document.createElement('td');
        const addButton=(label,action)=>{ const b=document.createElement('button'); b.type='button'; b.className='botao-principal'; b.textContent=label; b.style.cssText='margin:3px;padding:7px 9px;font-size:12px'; b.addEventListener('click',()=>neoAcaoTesteGratisAdmin(c.id,action)); td.append(b); };
        if (!['convertido','encerrado'].includes(teste.status)) {
            addButton(c.trialAdminSuspended ? 'Retirar suspensão' : 'Suspender', c.trialAdminSuspended ? 'reativar' : 'suspender');
            addButton('+ horas','adicionar'); addButton('- horas','reduzir');
        }
        tr.append(td); tbody.append(tr);
    }
    if (!visiveis.length) { const tr=document.createElement('tr'); const td=document.createElement('td'); td.colSpan=7; td.textContent=registros.length ? 'Nenhum teste corresponde aos filtros.' : 'Nenhum teste grátis utilizado até agora.'; tr.append(td); tbody.append(tr); }
    const aviso=document.getElementById('neo-teste-aviso');
    if (aviso) aviso.textContent='Ajustes administrativos são registrados no perfil do usuário. O teste nunca poderá ser ativado novamente após trialUsed=true.';
}

document.getElementById('neo-teste-busca')?.addEventListener('input', renderizarTestesGratisAdmin);
document.getElementById('neo-teste-filtro')?.addEventListener('change', renderizarTestesGratisAdmin);

// ==========================================
// NEO FLUX - COMUNICADOS GERAIS
// ==========================================

async function publicarComunicadoNeo(titulo, mensagem) {
    if (auth.currentUser?.email !== emailAdmin) {
        throw new Error("Administrador não autorizado.");
    }

    titulo = titulo.trim();
    mensagem = mensagem.trim();

    if (!titulo || !mensagem) {
        throw new Error("Preencha o título e a mensagem.");
    }

    if (titulo.length > 100 || mensagem.length > 2000) {
        throw new Error("O comunicado ultrapassou o limite de caracteres.");
    }

    await addDoc(collection(db, "comunicados"), {
        titulo,
        mensagem,
        tipo: "atualizacao",
        publico: "todos",
        criadoEm: serverTimestamp(),
        criadoPor: auth.currentUser.uid
    });
}

// ==========================================
// FORM DE COMUNICADOS (listener)
// ==========================================

document.getElementById("neo-form-comunicado")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const status = document.getElementById("neo-comunicado-status");
    const btn = e.target.querySelector("button[type=submit]");

    try {
        btn.disabled = true;
        if (status) status.textContent = "Publicando...";

        await publicarComunicadoNeo(
            document.getElementById("neo-comunicado-titulo").value,
            document.getElementById("neo-comunicado-mensagem").value
        );

        if (status) {
            status.textContent = "✅ Comunicado publicado!";
            status.style.color = "#00c853";
        }

        e.target.reset();

    } catch (err) {
        if (status) {
            status.textContent = "❌ " + err.message;
            status.style.color = "#e74c3c";
        }
    } finally {
        btn.disabled = false;
    }
});

// ==========================================
// RENDERIZA ÍCONES CRIADOS DINAMICAMENTE
// ==========================================

if (window.lucide) {
    window.lucide.createIcons();
}

const lucideObserver = new MutationObserver((mutacoes) => {

    const encontrouIcone = mutacoes.some(mutacao =>
        [...mutacao.addedNodes].some(no =>
            no.nodeType === 1 &&
            (
                no.matches?.("[data-lucide]") ||
                no.querySelector?.("[data-lucide]")
            )
        )
    );

    if (!encontrouIcone) return;

    // Evita que a própria criação dos ícones
    // dispare o observador novamente.
    lucideObserver.disconnect();

    if (window.lucide) {
        window.lucide.createIcons();
    }

    lucideObserver.observe(document.body, {
        childList: true,
        subtree: true
    });
});

lucideObserver.observe(document.body, {
    childList: true,
    subtree: true
});
