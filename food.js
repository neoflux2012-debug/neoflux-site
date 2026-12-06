
/* =====================================================
   NEO FOOD
   SISTEMA DE GESTÃO PARA RESTAURANTES
   MÓDULO 1 — FIREBASE E AUTENTICAÇÃO
===================================================== */

import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getAuth,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    EmailAuthProvider,
    reauthenticateWithCredential
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
    getFirestore,
    doc,
    getDoc,
    getDocs,
    collection,
    addDoc,
    serverTimestamp,
    onSnapshot,
    setDoc,
    updateDoc,
    deleteField,
    query,
    orderBy,
    limit,
    runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
/* =====================================================
   1. CONFIGURAÇÃO FIREBASE
===================================================== */

const firebaseConfig = {
    apiKey: "AIzaSyAdwwjbpyvTU5afvNzcHaBm-T-ShueHicU",
    authDomain: "neo-flux-c91c8.firebaseapp.com",
    projectId: "neo-flux-c91c8",
    storageBucket: "neo-flux-c91c8.firebasestorage.app",
    messagingSenderId: "6686219198",
    appId: "1:6686219198:web:e2f0b16808e5f3d251b7ef"
};

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);


/* =====================================================
   2. ESTADO GLOBAL
===================================================== */

const NeoFood = {
    usuario: null,
    estabelecimento: null,
    assinatura: null,
    funcionario: null,
    autenticado: false,
    carregando: false
};

const $ = id => document.getElementById(id);


/* =====================================================
   3. MENSAGENS DO SISTEMA
===================================================== */

function mostrarErro(mensagem) {
    const elemento = $("login-erro");

    if (elemento) {
        elemento.textContent = mensagem;
        elemento.style.display = "block";
    } else {
        alert(mensagem);
    }
}

function limparErro() {
    const elemento = $("login-erro");

    if (elemento) {
        elemento.textContent = "";
        elemento.style.display = "none";
    }
}

function mostrarCarregamento(ativo) {
    NeoFood.carregando = ativo;

    const botao = $("btn-login");

    if (botao) {
        botao.disabled = ativo;
        botao.textContent = ativo
            ? "Entrando..."
            : "Entrar no Neo Food";
    }
}


/* =====================================================
   4. LOGIN
===================================================== */

async function fazerLogin(email, senha) {
    limparErro();

    if (!email || !senha) {
        mostrarErro("Informe seu e-mail e sua senha.");
        return;
    }

    try {
        mostrarCarregamento(true);

        const resultado = await signInWithEmailAndPassword(
            auth,
            email.trim(),
            senha
        );

        console.log(
            "Login realizado:",
            resultado.user.uid
        );

        return resultado.user;

    } catch (erro) {
        console.error("Erro no login:", erro);

        const mensagens = {
            "auth/invalid-email":
                "O e-mail informado não é válido.",

            "auth/user-not-found":
                "Não encontramos uma conta com esse e-mail.",

            "auth/wrong-password":
                "A senha informada está incorreta.",

            "auth/invalid-credential":
                "E-mail ou senha incorretos.",

            "auth/too-many-requests":
                "Muitas tentativas. Aguarde um pouco e tente novamente.",

            "auth/network-request-failed":
                "Erro de conexão. Verifique sua internet."
        };

        mostrarErro(
            mensagens[erro.code] ||
            "Não foi possível entrar. Tente novamente."
        );

        throw erro;

    } finally {
        mostrarCarregamento(false);
    }
}


/* =====================================================
   5. SAIR DA CONTA
===================================================== */

async function sairDaConta() {
    try {
        await signOut(auth);

        NeoFood.usuario = null;
        NeoFood.estabelecimento = null;
        NeoFood.assinatura = null;
        NeoFood.funcionario = null;
        NeoFood.autenticado = false;

        console.log("Usuário saiu da conta.");

    } catch (erro) {
        console.error("Erro ao sair:", erro);
        alert("Não foi possível sair da conta.");
    }
}


/* =====================================================
   6. IDENTIFICAÇÃO DO USUÁRIO
===================================================== */

async function identificarUsuario(usuario) {
    try {
        const referencia = doc(
            db,
            "usuarios",
            usuario.uid
        );

        const resultado = await getDoc(referencia);

        if (!resultado.exists()) {
            console.warn(
                "Conta autenticada, mas cadastro não localizado."
            );

            return null;
        }

        return resultado.data();

    } catch (erro) {
        console.error(
            "Erro ao identificar usuário:",
            erro
        );

        throw erro;
    }
}


/* =====================================================
   7. MONITORAMENTO DA AUTENTICAÇÃO
===================================================== */

onAuthStateChanged(auth, async usuario => {

    NeoFood.usuario = usuario;
    NeoFood.autenticado = !!usuario;

    NeoFood.estabelecimento = null;
    NeoFood.assinatura = null;
    NeoFood.funcionario = null;

    mostrarCarregamento(false);

    if (!usuario) {
        console.log("Neo Food aguardando login.");

        document.dispatchEvent(
            new CustomEvent("neofood:desconectado")
        );

        return;
    }

    try {
        console.log(
            "Usuário reconhecido pelo Firebase:",
            usuario.uid
        );

     const cadastro = await identificarUsuario(usuario);

if (!cadastro) {
    throw new Error(
        "Seu cadastro não foi encontrado na coleção usuarios."
    );
}

NeoFood.cadastro = cadastro;
NeoFood.perfil = cadastro;

// Procura o vínculo do usuário com o estabelecimento.
const estabelecimentoVinculado =
    cadastro.estabelecimentoUid ||
    cadastro.uidEstabelecimento ||
    cadastro.estabelecimentoId ||
    cadastro.estabelecimento?.uid ||
    cadastro.estabelecimento?.id ||
    null;

// Verifica se a conta pertence ao proprietário.
const ehProprietario =
    cadastro.tipo === "proprietario" ||
    cadastro.proprietario === true ||
    cadastro.cargo === "proprietario";

// Define o UID do estabelecimento.
const uidEstabelecimento =
    estabelecimentoVinculado ||
    (ehProprietario ? usuario.uid : null);

if (!uidEstabelecimento) {
    throw new Error(
        "Esta conta ainda não está vinculada a um estabelecimento. " +
        "Verifique o campo estabelecimentoUid no cadastro do usuário."
    );
}

        // Carrega o documento principal do estabelecimento.
        const referenciaEstabelecimento = doc(
            db,
            "estabelecimentos",
            uidEstabelecimento
        );

        const snapshotEstabelecimento = await getDoc(
            referenciaEstabelecimento
        );

        if (!snapshotEstabelecimento.exists()) {
            throw new Error(
                "O estabelecimento vinculado não foi encontrado."
            );
        }

        const dadosEstabelecimento =
            snapshotEstabelecimento.data();

        NeoFood.estabelecimento = {
            uid: uidEstabelecimento,
            id: uidEstabelecimento,
            ...dadosEstabelecimento
        };

        NeoFood.assinatura =
            dadosEstabelecimento.assinatura ||
            cadastro.assinatura ||
            null;

        // Monta os dados do funcionário quando a conta não é
        // identificada como proprietário.
        if (!ehProprietario) {
            NeoFood.funcionario = {
                ...cadastro,
                uid: usuario.uid,
                estabelecimentoUid: uidEstabelecimento,
                nome:
                    cadastro.nome ||
                    usuario.displayName ||
                    usuario.email ||
                    "Funcionário"
            };
        }

        console.log(
            "Estabelecimento carregado:",
            uidEstabelecimento
        );

        console.log(
            "Cargo identificado:",
            ehProprietario
                ? "proprietario"
                : cadastro.cargo || cadastro.funcao || "não informado"
        );

        document.dispatchEvent(
            new CustomEvent("neofood:autenticado", {
                detail: {
                    usuario,
                    cadastro,
                    estabelecimento: NeoFood.estabelecimento,
                    funcionario: NeoFood.funcionario
                }
            })
        );

    } catch (erro) {
        console.error(
            "Erro ao carregar os dados da conta:",
            erro
        );

               NeoFood.estabelecimento = null;
        NeoFood.assinatura = null;
        NeoFood.funcionario = null;
        NeoFood.cadastro = null;
        NeoFood.perfil = null;

        document.dispatchEvent(
            new CustomEvent("neofood:erro-autenticacao", {
                detail: {
                    mensagem: erro.message
                }
            })
        );

        mostrarErro(erro.message);
    }
});



/* =====================================================
   8. EVENTOS DA TELA DE LOGIN
===================================================== */

const formularioLogin = $("form-login");

if (formularioLogin) {
    formularioLogin.addEventListener("submit", async evento => {
        evento.preventDefault();

        const email = $("login-email")?.value || "";
        const senha = $("login-senha")?.value || "";

        try {
            await fazerLogin(email, senha);
        } catch {
            // A mensagem já foi apresentada na tela.
        }
    });
}


/* =====================================================
   9. EVENTO DE SAIR
===================================================== */

const botaoSair = $("btn-sair");

if (botaoSair) {
    botaoSair.addEventListener("click", sairDaConta);
}


/* =====================================================
   10. INICIALIZAÇÃO
===================================================== */

console.log("Neo Food — módulo de autenticação carregado.");

export {
    auth,
    db,
    NeoFood,
    fazerLogin,
    sairDaConta
};

// ============================================
// NEO FOOD - MODULO DE PEDIDOS DO ATENDENTE
// ============================================

const NeoFoodAtendente = {
    produtos: [],
    quantidades: {},
    modalidade: null,
    dadosCliente: {},
    observacao: "",
    pedidos: [],
    mesas: [],
    pararCardapio: null,
    pararPedidos: null,
    enviandoPedido: false,
    tela: "novo"
};

// Identificação do estabelecimento
function uidEstabelecimentoAtendente() {
    return NeoFood?.estabelecimento?.uid
        || NeoFood?.usuario?.estabelecimentoUid
        || NeoFood?.usuario?.uid
        || null;
}

// Identificação do funcionário
function nomeResponsavelAtendente() {
    return NeoFood?.funcionario?.nome
        || NeoFood?.usuario?.displayName
        || NeoFood?.usuario?.email
        || "Funcionário não identificado";
}

// Caminho das coleções
function caminhoColecaoAtendente(nomeColecao) {
    const uid = uidEstabelecimentoAtendente();

    if (!uid) {
        throw new Error("Estabelecimento não identificado. Faça login novamente.");
    }

    return collection(
        db,
        "estabelecimentos",
        uid,
        nomeColecao
    );
}

// Proteção de textos
function escaparTextoAtendente(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

// Formatação de valores
function formatarMoedaAtendente(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

// ============================================
// NOVO PEDIDO
// ============================================

function iniciarNovoPedidoAtendente() {
    NeoFoodAtendente.tela = "novo";
    NeoFoodAtendente.modalidade = null;
    NeoFoodAtendente.dadosCliente = {};
    NeoFoodAtendente.quantidades = {};
    NeoFoodAtendente.observacao = "";

    renderizarModuloPedidosAtendente();
}

// Escolher modalidade
function selecionarModalidadeAtendente(modalidade) {
    if (!["delivery", "mesa", "retirada"].includes(modalidade)) {
        return;
    }

    NeoFoodAtendente.modalidade = modalidade;
    NeoFoodAtendente.dadosCliente = {};

    renderizarModuloPedidosAtendente();
}

// Ler os dados do cliente
function lerDadosFormularioPedidoAtendente() {
    const valor = id =>
        document.getElementById(id)?.value?.trim() || "";

    const modalidade = NeoFoodAtendente.modalidade;

    const dados = {
        nome: valor("nf-pedido-nome"),
        telefone: valor("nf-pedido-telefone"),
        endereco: valor("nf-pedido-endereco"),
        referencia: valor("nf-pedido-referencia"),
        mesa: valor("nf-pedido-mesa")
    };

    if (!modalidade) {
        throw new Error("Escolha delivery, comer aqui ou retirada.");
    }

    if (
        modalidade === "delivery" &&
        (!dados.nome || !dados.telefone || !dados.endereco)
    ) {
        throw new Error(
            "Para delivery, informe nome, telefone e endereço completo."
        );
    }

    if (modalidade === "mesa" && !dados.mesa) {
        throw new Error("Informe o número da mesa.");
    }

    if (modalidade === "retirada" && !dados.nome) {
        throw new Error("Informe o nome do cliente para a retirada.");
    }

    return dados;
}

// Confirmar dados do pedido
function confirmarDadosPedidoAtendente() {
    try {
        NeoFoodAtendente.dadosCliente =
            lerDadosFormularioPedidoAtendente();

        NeoFoodAtendente.tela = "cardapio";

        carregarCardapioAtendente();
        renderizarModuloPedidosAtendente();

    } catch (erro) {
        alert(erro.message);
    }
}

// ============================================
// CARDÁPIO
// ============================================

function carregarCardapioAtendente() {
    if (NeoFoodAtendente.pararCardapio) {
        NeoFoodAtendente.pararCardapio();
        NeoFoodAtendente.pararCardapio = null;
    }

    try {
        NeoFoodAtendente.pararCardapio = onSnapshot(
            caminhoColecaoAtendente("produtos"),

            snapshot => {
                NeoFoodAtendente.produtos = snapshot.docs
                    .map(docSnap => ({
                        id: docSnap.id,
                        ...docSnap.data()
                    }))
                    .filter(produto => produto.ativo !== false)
                    .sort((a, b) =>
                        String(a.nome || "").localeCompare(
                            String(b.nome || ""),
                            "pt-BR"
                        )
                    );

                const novasQuantidades = {};

                NeoFoodAtendente.produtos.forEach(produto => {
                    novasQuantidades[produto.id] =
                        NeoFoodAtendente.quantidades[produto.id] || 0;
                });

                NeoFoodAtendente.quantidades = novasQuantidades;

                if (NeoFoodAtendente.tela === "cardapio") {
                    renderizarModuloPedidosAtendente();
                }
            },

            erro => {
                console.error("Erro ao observar cardápio:", erro);

                mostrarErroModuloAtendente(
                    "Não foi possível carregar o cardápio."
                );
            }
        );

    } catch (erro) {
        console.error(erro);
        mostrarErroModuloAtendente(erro.message);
    }
}

// Aumentar ou diminuir quantidade
function alterarQuantidadeAtendente(produtoId, delta) {
    const atual =
        Number(NeoFoodAtendente.quantidades[produtoId] || 0);

    const nova = atual + delta;

    if (nova < 0) return;

    NeoFoodAtendente.quantidades[produtoId] = nova;

    renderizarModuloPedidosAtendente();
}

// Montar lista de itens
function obterItensPedidoAtendente() {
    return NeoFoodAtendente.produtos
        .map(produto => {
            const quantidade =
                Number(NeoFoodAtendente.quantidades[produto.id] || 0);

            const preco = Number(produto.preco || 0);

            return {
                produtoId: produto.id,
                nome: produto.nome || "Produto sem nome",
                quantidade,
                precoUnitario: preco,
                subtotal: quantidade * preco
            };
        })
        .filter(item => item.quantidade > 0);
}

// Calcular total
function totalPedidoAtendente() {
    return obterItensPedidoAtendente()
        .reduce((total, item) => total + item.subtotal, 0);
}

// ============================================
// AVISO DE POUCO ESTOQUE
// ============================================

async function avisarPoucoEstoqueAtendente(produtoId) {
    try {
        const produto = NeoFoodAtendente.produtos.find(
            item => item.id === produtoId
        );

        if (!produto) {
            throw new Error("Produto não encontrado.");
        }

        await addDoc(
            caminhoColecaoAtendente("avisosEstoque"),
            {
                produtoId: produto.id,
                produtoNome: produto.nome || "Produto sem nome",

                funcionarioNome: nomeResponsavelAtendente(),

                funcionarioUid:
                    NeoFood?.funcionario?.uid ||
                    NeoFood?.usuario?.uid ||
                    null,

                tipo: "pouco_estoque",
                status: "pendente",

                criadoEm: serverTimestamp()
            }
        );

        alert(
            `Aviso enviado à gerência!\n` +
            `Produto: ${produto.nome || "Produto"}\n` +
            `Enviado por: ${nomeResponsavelAtendente()}`
        );

    } catch (erro) {
        console.error("Erro ao avisar estoque:", erro);

        alert(
            erro.message ||
            "Não foi possível enviar o aviso."
        );
    }
}

// ============================================
// REGISTRAR E ENVIAR PEDIDO
// ============================================


/* =====================================================
   NEO FOOD - PARTE 14
   INTEGRACAO DO ATENDENTE COM ESTOQUE
===================================================== */

async function registrarPedidoAtendente() {
    if (NeoFoodAtendente.enviandoPedido) return;

    try {
        const uid = uidEstabelecimentoAtendente();

        if (!uid) {
            throw new Error("Estabelecimento não identificado.");
        }

        if (!NeoFood?.autenticado) {
            throw new Error("Sua sessão expirou. Entre novamente.");
        }

        const itensSelecionados = obterItensPedidoAtendente();

        if (!itensSelecionados.length) {
            throw new Error("Selecione pelo menos um produto.");
        }

        const modalidade = NeoFoodAtendente.modalidade;
        const dados = NeoFoodAtendente.dadosCliente;

        if (!modalidade || !["delivery", "mesa", "retirada"].includes(modalidade)) {
            throw new Error("Modalidade de pedido inválida.");
        }

        const observacao =
            document.getElementById("nf-pedido-observacao")
                ?.value?.trim() || "";

        NeoFoodAtendente.enviandoPedido = true;
        renderizarModuloPedidosAtendente();

        // Atualiza o cadastro de produtos antes de registrar a venda.
        const snapshotProdutos = await getDocs(
            caminhoColecaoAtendente("produtos")
        );

        const produtosAtualizados = snapshotProdutos.docs.map(documento => ({
            id: documento.id,
            ...documento.data()
        }));

        NeoFoodGerencia.produtos = produtosAtualizados;

        // Confere cada produto e utiliza o preço atual do cadastro.
        const itens = itensSelecionados.map(item => {
            const produto = produtosAtualizados.find(
                p => p.id === item.produtoId
            );

            if (!produto || produto.ativo === false) {
                throw new Error(
                    `O produto "${item.nome}" não está disponível.`
                );
            }

            const preco = Number(produto.preco || 0);
            const quantidade = Number(item.quantidade);

            if (!Number.isFinite(preco) || preco < 0) {
                throw new Error(
                    `Preço inválido no produto ${produto.nome}.`
                );
            }

            if (!Number.isFinite(quantidade) || quantidade <= 0) {
                throw new Error(
                    `Quantidade inválida no produto ${produto.nome}.`
                );
            }

            return {
                produtoId: produto.id,
                nome: produto.nome || item.nome,
                quantidade,
                preco,
                precoUnitario: preco,
                subtotal: Math.round(preco * quantidade * 100) / 100
            };
        });

        const total = itens.reduce(
            (soma, item) => soma + item.subtotal,
            0
        );

        const pedido = {
            modalidade,

            cliente: {
                nome: dados.nome || "",
                telefone: dados.telefone || "",
                endereco: dados.endereco || "",
                referencia: dados.referencia || ""
            },

            mesa: modalidade === "mesa"
                ? dados.mesa
                : "",

            itens,
            observacao,

            total: Math.round(total * 100) / 100,

            funcionarioNome: nomeResponsavelAtendente(),

            funcionarioUid:
                NeoFood?.funcionario?.uid ||
                NeoFood?.usuario?.uid ||
                null,

            status: "aguardando_preparo",

            origem: "atendente",

            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        };

        // Registra pedido e baixa os ingredientes na mesma transação.
        const resultado = await registrarVendaIntegradaGerencia(pedido);

        if (!resultado?.sucesso) {
            throw new Error(
                resultado?.erro ||
                "Não foi possível registrar o pedido e baixar o estoque."
            );
        }

        NeoFoodAtendente.quantidades = {};
        NeoFoodAtendente.observacao = "";
        NeoFoodAtendente.tela = "novo";
        NeoFoodAtendente.modalidade = null;
        NeoFoodAtendente.dadosCliente = {};

        alert(
            `Pedido enviado para a cozinha!\n` +
            `Número: ${resultado.pedidoId}`
        );

        renderizarModuloPedidosAtendente();

    } catch (erro) {
        console.error(
            "Erro ao registrar pedido integrado:",
            erro
        );

        alert(
            erro.message ||
            "Não foi possível registrar o pedido."
        );

    } finally {
        NeoFoodAtendente.enviandoPedido = false;
        renderizarModuloPedidosAtendente();
    }
}

console.log(
    "Neo Food - Parte 14: integração do Atendente com estoque carregada."
);


// ============================================
// MEUS PEDIDOS
// ============================================

function carregarMeusPedidosAtendente() {
    if (NeoFoodAtendente.pararPedidos) {
        NeoFoodAtendente.pararPedidos();
        NeoFoodAtendente.pararPedidos = null;
    }

    try {
        const uidFuncionario =
            NeoFood?.funcionario?.uid ||
            NeoFood?.usuario?.uid ||
            null;

        NeoFoodAtendente.pararPedidos = onSnapshot(
            query(
                caminhoColecaoAtendente("pedidos"),
                orderBy("criadoEm", "desc"),
                limit(100)
            ),

            snapshot => {
                NeoFoodAtendente.pedidos = snapshot.docs
                    .map(docSnap => ({
                        id: docSnap.id,
                        ...docSnap.data()
                    }))
                    .filter(pedido =>
                        !uidFuncionario ||
                        !pedido.funcionarioUid ||
                        pedido.funcionarioUid === uidFuncionario
                    );

                if (NeoFoodAtendente.tela === "meus-pedidos") {
                    renderizarModuloPedidosAtendente();
                }
            },

            erro => {
                console.error("Erro ao carregar pedidos:", erro);

                mostrarErroModuloAtendente(
                    "Não foi possível carregar seus pedidos."
                );
            }
        );

    } catch (erro) {
        console.error(erro);
        mostrarErroModuloAtendente(erro.message);
    }
}

function abrirMeusPedidosAtendente() {
    NeoFoodAtendente.tela = "meus-pedidos";

    carregarMeusPedidosAtendente();
    renderizarModuloPedidosAtendente();
}

// Descrição da modalidade
function textoModalidadeAtendente(modalidade) {
    return ({
        delivery: "Delivery",
        mesa: "Comer aqui",
        retirada: "Retirada no balcão"
    })[modalidade] || "Pedido";
}

// Descrição do status
function textoStatusPedidoAtendente(status) {
    return ({
        aguardando_preparo: "Aguardando preparo",
        recebido: "Recebido",
        preparando: "Em preparação",
        pronto: "Pronto",
        saiu_entrega: "Saiu para entrega",
        finalizado: "Finalizado",
        cancelado: "Cancelado"
    })[status] || status || "Em processamento";
}

// Mostrar erros
function mostrarErroModuloAtendente(mensagem) {
    const area = document.getElementById("neo-food-pedidos");

    if (area) {
        area.innerHTML =
            `<p class="nf-erro">${escaparTextoAtendente(mensagem)}</p>`;
    }
}

// ============================================
// RENDERIZAÇÃO DO MÓDULO
// ============================================

function renderizarModuloPedidosAtendente() {
    const area = document.getElementById("neo-food-pedidos");

    if (!area) return;

    // Tela inicial
    if (
        NeoFoodAtendente.tela === "novo" &&
        !NeoFoodAtendente.modalidade
    ) {
        area.innerHTML = `
            <section class="nf-pedidos">
                <h2>Novo pedido</h2>

                <div class="nf-acoes-pedido">
                    <button type="button"
                        data-nf-acao="modalidade"
                        data-valor="delivery">
                        Delivery
                    </button>

                    <button type="button"
                        data-nf-acao="modalidade"
                        data-valor="mesa">
                        Comer aqui
                    </button>

                    <button type="button"
                        data-nf-acao="modalidade"
                        data-valor="retirada">
                        Retirar no balcão
                    </button>
                </div>

                <button type="button"
                    data-nf-acao="meus-pedidos">
                    Meus pedidos
                </button>
            </section>
        `;

        return;
    }

    // Dados do cliente
    if (
        NeoFoodAtendente.tela === "novo" &&
        NeoFoodAtendente.modalidade
    ) {
        const m = NeoFoodAtendente.modalidade;

        const campos = m === "delivery"
            ? `
                <input id="nf-pedido-nome"
                    placeholder="Nome do cliente"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.nome)}">

                <input id="nf-pedido-telefone"
                    placeholder="Telefone"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.telefone)}">

                <input id="nf-pedido-endereco"
                    placeholder="Endereço completo"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.endereco)}">

                <input id="nf-pedido-referencia"
                    placeholder="Ponto de referência (opcional)"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.referencia)}">
            `
            : m === "mesa"
            ? `
                <input id="nf-pedido-mesa"
                    placeholder="Número da mesa"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.mesa)}">

                <input id="nf-pedido-nome"
                    placeholder="Nome do cliente (opcional)"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.nome)}">
            `
            : `
                <input id="nf-pedido-nome"
                    placeholder="Nome do cliente"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.nome)}">

                <input id="nf-pedido-telefone"
                    placeholder="Telefone (opcional)"
                    value="${escaparTextoAtendente(NeoFoodAtendente.dadosCliente.telefone)}">
            `;

        area.innerHTML = `
            <section class="nf-pedidos">

                <button type="button"
                    data-nf-acao="voltar">
                    ← Voltar
                </button>

                <h2>${textoModalidadeAtendente(m)}</h2>

                ${campos}

                <button type="button"
                    data-nf-acao="confirmar-dados">
                    Continuar para o cardápio
                </button>

            </section>
        `;

        return;
    }

    // Cardápio
    if (NeoFoodAtendente.tela === "cardapio") {
        const itens = obterItensPedidoAtendente();

        area.innerHTML = `
            <section class="nf-pedidos">

                <button type="button"
                    data-nf-acao="voltar-dados">
                    ← Dados do pedido
                </button>

                <h2>Cardápio</h2>

                <div class="nf-lista-produtos">

                    ${NeoFoodAtendente.produtos.map(produto => {
                        const nome = escaparTextoAtendente(
                            produto.nome || "Produto"
                        );

                        const imagem = escaparTextoAtendente(
                            produto.imagemUrl || ""
                        );

                        const quantidade =
                            NeoFoodAtendente.quantidades[produto.id] || 0;

                        return `
                            <article class="nf-produto">

                                ${imagem ? `
                                    <img src="${imagem}"
                                        alt="${nome}"
                                        onerror="this.style.display='none'">
                                ` : ""}

                                <h3>${nome}</h3>

                                <p>${formatarMoedaAtendente(produto.preco)}</p>

                                <div class="nf-quantidade">

                                    <button type="button"
                                        data-nf-acao="diminuir"
                                        data-id="${escaparTextoAtendente(produto.id)}">
                                        −
                                    </button>

                                    <strong>${quantidade}</strong>

                                    <button type="button"
                                        data-nf-acao="aumentar"
                                        data-id="${escaparTextoAtendente(produto.id)}">
                                        +
                                    </button>

                                </div>

                                <button type="button"
                                    class="nf-pouco-estoque"
                                    data-nf-acao="pouco-estoque"
                                    data-id="${escaparTextoAtendente(produto.id)}">
                                    Pouco no estoque
                                </button>

                            </article>
                        `;
                    }).join("")}

                </div>

                <h3>
                    Resumo:
                    ${itens.reduce(
                        (soma, item) => soma + item.quantidade,
                        0
                    )}
                    item(ns) ·
                    ${formatarMoedaAtendente(totalPedidoAtendente())}
                </h3>

                <label for="nf-pedido-observacao">
                    Observação do pedido
                </label>

                <textarea
                    id="nf-pedido-observacao"
                    placeholder="Ex.: sem maionese">
                </textarea>

                <button type="button"
                    data-nf-acao="finalizar"
                    ${NeoFoodAtendente.enviandoPedido ? "disabled" : ""}>
                    ${NeoFoodAtendente.enviandoPedido
                        ? "Enviando..."
                        : "Enviar pedido para a cozinha"}
                </button>

            </section>
        `;

        return;
    }

    // Meus pedidos
    if (NeoFoodAtendente.tela === "meus-pedidos") {
        area.innerHTML = `
            <section class="nf-pedidos">

                <button type="button"
                    data-nf-acao="novo-pedido">
                    + Novo pedido
                </button>

                <h2>Meus pedidos</h2>

                ${
                    NeoFoodAtendente.pedidos.length
                    ? NeoFoodAtendente.pedidos.map(pedido => `
                        <article class="nf-pedido-status">

                            <strong>
                                ${textoModalidadeAtendente(pedido.modalidade)}
                            </strong>

                            <span>
                                ${textoStatusPedidoAtendente(pedido.status)}
                            </span>

                            <p>
                                ${escaparTextoAtendente(
                                    pedido.cliente?.nome ||
                                    (pedido.mesa
                                        ? `Mesa ${pedido.mesa}`
                                        : "Cliente")
                                )}
                            </p>

                            <p>
                                ${formatarMoedaAtendente(pedido.total)}
                            </p>

                            <small>
                                ${(pedido.itens || []).map(item =>
                                    `${item.quantidade}x ${escaparTextoAtendente(item.nome)}`
                                ).join(", ")}
                            </small>

                        </article>
                    `).join("")
                    : "<p>Você ainda não possui pedidos.</p>"
                }

            </section>
        `;
    }
}

// ============================================
// EVENTOS DO MÓDULO
// ============================================

document.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-nf-acao]");

    if (!botao) return;

    const acao = botao.dataset.nfAcao;
    const id = botao.dataset.id;

    if (acao === "modalidade") {
        selecionarModalidadeAtendente(botao.dataset.valor);
    }

    if (acao === "confirmar-dados") {
        confirmarDadosPedidoAtendente();
    }

    if (acao === "voltar") {
        iniciarNovoPedidoAtendente();
    }

    if (acao === "voltar-dados") {
        NeoFoodAtendente.tela = "novo";
        renderizarModuloPedidosAtendente();
    }

    if (acao === "aumentar") {
        alterarQuantidadeAtendente(id, 1);
    }

    if (acao === "diminuir") {
        alterarQuantidadeAtendente(id, -1);
    }

    if (acao === "pouco-estoque") {
        avisarPoucoEstoqueAtendente(id);
    }

    if (acao === "finalizar") {
        registrarPedidoAtendente();
    }

    if (acao === "meus-pedidos") {
        abrirMeusPedidosAtendente();
    }

    if (acao === "novo-pedido") {
        iniciarNovoPedidoAtendente();
    }
});

// ============================================
// AUTENTICAÇÃO E LIMPEZA
// ============================================

document.addEventListener("neofood:autenticado", () => {
    renderizarModuloPedidosAtendente();
});

document.addEventListener("neofood:desconectado", () => {
    if (NeoFoodAtendente.pararCardapio) {
        NeoFoodAtendente.pararCardapio();
    }

    if (NeoFoodAtendente.pararPedidos) {
        NeoFoodAtendente.pararPedidos();
    }

    NeoFoodAtendente.pararCardapio = null;
    NeoFoodAtendente.pararPedidos = null;
    NeoFoodAtendente.produtos = [];
    NeoFoodAtendente.quantidades = {};
    NeoFoodAtendente.pedidos = [];
    NeoFoodAtendente.modalidade = null;
    NeoFoodAtendente.dadosCliente = {};
    NeoFoodAtendente.tela = "novo";
});

console.log("Neo Food - módulo de pedidos carregado.");


 // ============================================
 // NEO FOOD - MODULO DO COZINHEIRO
 // ============================================

const NeoFoodCozinha = {
    pedidos: [],
    tela: "ativos",
    carregando: false,
    pararPedidos: null,
    enviandoAviso: false
};

// Identificação do cozinheiro
function nomeCozinheiro() {
    return NeoFood?.funcionario?.nome
        || NeoFood?.usuario?.displayName
        || NeoFood?.usuario?.email
        || "Cozinheiro não identificado";
}

// Caminho das coleções
function colecaoCozinha(nome) {
    const uid = uidEstabelecimentoAtendente();

    if (!uid) {
        throw new Error("Estabelecimento não identificado.");
    }

    return collection(
        db,
        "estabelecimentos",
        uid,
        nome
    );
}

// Carregar pedidos em tempo real
function carregarPedidosCozinha() {
    if (NeoFoodCozinha.pararPedidos) {
        NeoFoodCozinha.pararPedidos();
        NeoFoodCozinha.pararPedidos = null;
    }

    try {
        NeoFoodCozinha.carregando = true;

        NeoFoodCozinha.pararPedidos = onSnapshot(
            query(
                colecaoCozinha("pedidos"),
                orderBy("criadoEm", "desc"),
                limit(150)
            ),

            snapshot => {
                NeoFoodCozinha.pedidos = snapshot.docs.map(docSnap => ({
                    id: docSnap.id,
                    ...docSnap.data()
                }));

                NeoFoodCozinha.carregando = false;

                renderizarPainelCozinha();
            },

            erro => {
                console.error("Erro ao carregar pedidos da cozinha:", erro);
                NeoFoodCozinha.carregando = false;

                mostrarErroCozinha(
                    "Não foi possível carregar os pedidos."
                );
            }
        );

    } catch (erro) {
        console.error(erro);
        NeoFoodCozinha.carregando = false;
        mostrarErroCozinha(erro.message);
    }
}

// Separar pedidos ativos e histórico
function pedidosAtivosCozinha() {
    return NeoFoodCozinha.pedidos.filter(pedido =>
        !["finalizado", "cancelado"].includes(pedido.status)
    );
}

function historicoPedidosCozinha() {
    return NeoFoodCozinha.pedidos.filter(pedido =>
        ["finalizado", "cancelado"].includes(pedido.status)
    );
}

// Atualizar status do pedido
async function atualizarStatusCozinha(pedidoId, novoStatus) {
    const statusPermitidos = [
        "preparando",
        "pronto"
    ];

    if (!statusPermitidos.includes(novoStatus)) {
        alert("Status inválido.");
        return;
    }

    try {
        const uid = uidEstabelecimentoAtendente();

        if (!uid) {
            throw new Error("Estabelecimento não identificado.");
        }

        await updateDoc(
            doc(
                db,
                "estabelecimentos",
                uid,
                "pedidos",
                pedidoId
            ),
            {
                status: novoStatus,
                atualizadoEm: serverTimestamp(),
                atualizadoPor: nomeCozinheiro()
            }
        );

    } catch (erro) {
        console.error("Erro ao atualizar pedido:", erro);
        alert("Não foi possível atualizar o pedido.");
    }
}

// Enviar aviso de ingrediente para gerência
async function enviarAvisoIngredienteCozinha() {
    if (NeoFoodCozinha.enviandoAviso) return;

    const campo = document.getElementById(
        "nf-ingrediente-aviso"
    );

    const ingrediente = campo?.value?.trim();

    if (!ingrediente) {
        alert("Digite o nome do ingrediente.");
        return;
    }

    try {
        NeoFoodCozinha.enviandoAviso = true;

        await addDoc(
            colecaoCozinha("avisosIngredientes"),
            {
                ingrediente: ingrediente,
                mensagem: `Pouco ingrediente: ${ingrediente}!`,

                funcionarioNome: nomeCozinheiro(),

                funcionarioUid:
                    NeoFood?.funcionario?.uid ||
                    NeoFood?.usuario?.uid ||
                    null,

                tipo: "pouco_ingrediente",
                status: "pendente",

                criadoEm: serverTimestamp()
            }
        );

        alert(
            `Aviso enviado à gerência!\n\nPouco ingrediente: ${ingrediente}!`
        );

        renderizarPainelCozinha();

    } catch (erro) {
        console.error("Erro ao enviar aviso de ingrediente:", erro);
        alert(
            erro.message ||
            "Não foi possível enviar o aviso."
        );

    } finally {
        NeoFoodCozinha.enviandoAviso = false;
    }
}

// Formatar horário do pedido
function horarioPedidoCozinha(timestamp) {
    if (!timestamp?.toDate) return "Horário não disponível";

    return timestamp.toDate().toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    });
}

// Mostrar erros
function mostrarErroCozinha(mensagem) {
    const area = document.getElementById("neo-food-cozinha");

    if (area) {
        area.innerHTML = `
            <p>${escaparTextoAtendente(mensagem)}</p>
        `;
    }
}

// Renderizar painel
function renderizarPainelCozinha() {
    const area = document.getElementById("neo-food-cozinha");

    // A área será criada posteriormente no HTML.
    if (!area) return;

    const ativos = pedidosAtivosCozinha();
    const historico = historicoPedidosCozinha();

    const pedidosExibidos =
        NeoFoodCozinha.tela === "historico"
            ? historico
            : ativos;

    area.innerHTML = `
        <section class="nf-cozinha">

            <h2>Painel da cozinha</h2>

            <div class="nf-cozinha-resumo">
                <div>
                    <strong>${ativos.filter(p => ["recebido", "aguardando_preparo"].includes(p.status)).length}</strong>
                    <span>Aguardando</span>
                </div>

                <div>
                    <strong>${ativos.filter(p => p.status === "preparando").length}</strong>
                    <span>Preparando</span>
                </div>

                <div>
                    <strong>${ativos.filter(p => p.status === "pronto").length}</strong>
                    <span>Prontos</span>
                </div>
            </div>

            <div class="nf-cozinha-abas">

                <button type="button"
                    data-cozinha-acao="ativos">
                    Pedidos ativos (${ativos.length})
                </button>

                <button type="button"
                    data-cozinha-acao="historico">
                    Histórico (${historico.length})
                </button>

            </div>

            <div class="nf-cozinha-pedidos">

                ${
                    pedidosExibidos.length
                    ? pedidosExibidos.map(pedido => `
                        <article class="nf-cozinha-pedido">

                            <h3>
                                Pedido ${escaparTextoAtendente(pedido.id.slice(0, 7))}
                            </h3>

                            <strong>
                                ${textoModalidadeAtendente(pedido.modalidade)}
                            </strong>

                            <p>
                                Cliente:
                                ${escaparTextoAtendente(
                                    pedido.cliente?.nome ||
                                    (pedido.mesa
                                        ? `Mesa ${pedido.mesa}`
                                        : "Não informado")
                                )}
                            </p>

                            <p>
                                Atendente:
                                ${escaparTextoAtendente(
                                    pedido.funcionarioNome || "Não informado"
                                )}
                            </p>

                            <p>
                                Recebido:
                                ${horarioPedidoCozinha(pedido.criadoEm)}
                            </p>

                            <h4>Itens do pedido</h4>

                            <ul>
                                ${(pedido.itens || []).map(item => `
                                    <li>
                                        <strong>${Number(item.quantidade || 0)}x</strong>
                                        ${escaparTextoAtendente(item.nome)}
                                    </li>
                                `).join("")}
                            </ul>

                            ${
                                pedido.observacao
                                ? `
                                    <p class="nf-cozinha-observacao">
                                        <strong>Observação:</strong>
                                        ${escaparTextoAtendente(pedido.observacao)}
                                    </p>
                                `
                                : ""
                            }

                            <p>
                                Status:
                                <strong>
                                    ${textoStatusPedidoAtendente(pedido.status)}
                                </strong>
                            </p>

                            ${
                                pedido.status === "recebido" ||
                                pedido.status === "aguardando_preparo"
                                ? `
                                    <button type="button"
                                        data-cozinha-acao="preparar"
                                        data-id="${escaparTextoAtendente(pedido.id)}">
                                        Iniciar preparo
                                    </button>
                                `
                                : ""
                            }

                            ${
                                pedido.status === "preparando"
                                ? `
                                    <button type="button"
                                        data-cozinha-acao="pronto"
                                        data-id="${escaparTextoAtendente(pedido.id)}">
                                        Marcar como pronto
                                    </button>
                                `
                                : ""
                            }

                        </article>
                    `).join("")
                    : "<p>Nenhum pedido nesta seção.</p>"
                }

            </div>

            <hr>

            <section class="nf-cozinha-ingredientes">

                <h3>Avisar gerência: pouco ingrediente</h3>

                <p>
                    Informe qual ingrediente está acabando.
                </p>

                <input
                    id="nf-ingrediente-aviso"
                    type="text"
                    placeholder="Ex.: Maionese">

                <button type="button"
                    data-cozinha-acao="avisar-ingrediente"
                    ${NeoFoodCozinha.enviandoAviso ? "disabled" : ""}>
                    Enviar aviso à gerência
                </button>

            </section>

        </section>
    `;
}

// Eventos do painel da cozinha
document.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-cozinha-acao]");

    if (!botao) return;

    const acao = botao.dataset.cozinhaAcao;
    const id = botao.dataset.id;

    if (acao === "ativos") {
        NeoFoodCozinha.tela = "ativos";
        renderizarPainelCozinha();
    }

    if (acao === "historico") {
        NeoFoodCozinha.tela = "historico";
        renderizarPainelCozinha();
    }

    if (acao === "preparar" && id) {
        atualizarStatusCozinha(id, "preparando");
    }

    if (acao === "pronto" && id) {
        atualizarStatusCozinha(id, "pronto");
    }

    if (acao === "avisar-ingrediente") {
        enviarAvisoIngredienteCozinha();
    }
});

// Iniciar painel quando autenticar
document.addEventListener("neofood:autenticado", () => {
    carregarPedidosCozinha();
});

// Encerrar observação ao sair
document.addEventListener("neofood:desconectado", () => {
    if (NeoFoodCozinha.pararPedidos) {
        NeoFoodCozinha.pararPedidos();
        NeoFoodCozinha.pararPedidos = null;
    }

    NeoFoodCozinha.pedidos = [];
    NeoFoodCozinha.tela = "ativos";
});

console.log("Neo Food - módulo da cozinha carregado.");


 // ============================================
 // NEO FOOD - MODULO DO GARCOM
 // ============================================

const NeoFoodGarcom = {
    mesas: [],
    pedidos: [],
    tela: "mesas",
    mesaSelecionada: null,
    carregando: false,
    pararMesas: null,
    pararPedidos: null,
    processando: false
};

// ============================================
// IDENTIFICACAO
// ============================================

function nomeGarcom() {
    return NeoFood?.funcionario?.nome
        || NeoFood?.usuario?.displayName
        || NeoFood?.usuario?.email
        || "Garçom não identificado";
}

function uidGarcom() {
    return NeoFood?.funcionario?.uid
        || NeoFood?.usuario?.uid
        || null;
}

// ============================================
// CARREGAR MESAS E PEDIDOS
// ============================================

function carregarPainelGarcom() {
    encerrarObservacoesGarcom();

    try {
        NeoFoodGarcom.carregando = true;

        NeoFoodGarcom.pararMesas = onSnapshot(
            caminhoColecaoAtendente("mesas"),

            snapshot => {
                NeoFoodGarcom.mesas = snapshot.docs.map(docSnap => ({
                    id: docSnap.id,
                    ...docSnap.data()
                }));

                renderizarPainelGarcom();
            },

            erro => {
                console.error("Erro ao carregar mesas:", erro);
                mostrarErroGarcom("Não foi possível carregar as mesas.");
            }
        );

        NeoFoodGarcom.pararPedidos = onSnapshot(
            query(
                caminhoColecaoAtendente("pedidos"),
                orderBy("criadoEm", "desc"),
                limit(150)
            ),

            snapshot => {
                NeoFoodGarcom.pedidos = snapshot.docs.map(docSnap => ({
                    id: docSnap.id,
                    ...docSnap.data()
                }));

                NeoFoodGarcom.carregando = false;
                renderizarPainelGarcom();
            },

            erro => {
                console.error("Erro ao carregar pedidos:", erro);
                mostrarErroGarcom("Não foi possível carregar os pedidos.");
            }
        );

    } catch (erro) {
        console.error(erro);
        mostrarErroGarcom(erro.message);
    }
}

function encerrarObservacoesGarcom() {
    if (NeoFoodGarcom.pararMesas) {
        NeoFoodGarcom.pararMesas();
        NeoFoodGarcom.pararMesas = null;
    }

    if (NeoFoodGarcom.pararPedidos) {
        NeoFoodGarcom.pararPedidos();
        NeoFoodGarcom.pararPedidos = null;
    }
}

// ============================================
// FUNCOES DE MESAS E COMANDAS
// ============================================

function numeroMesaGarcom(mesa) {
    return String(mesa.numero ?? mesa.nome ?? mesa.id);
}

function pedidosDaMesaGarcom(mesa) {
    const numero = numeroMesaGarcom(mesa);

    return NeoFoodGarcom.pedidos.filter(pedido =>
        pedido.modalidade === "mesa" &&
        String(pedido.mesa) === numero &&
        !["finalizado", "cancelado"].includes(pedido.status)
    );
}

function mesaEstaOcupadaGarcom(mesa) {
    return mesa.status === "ocupada" ||
        pedidosDaMesaGarcom(mesa).length > 0;
}

function mesaSelecionadaGarcom() {
    return NeoFoodGarcom.mesas.find(
        mesa => mesa.id === NeoFoodGarcom.mesaSelecionada
    );
}

function abrirMesaGarcom(mesaId) {
    const mesa = NeoFoodGarcom.mesas.find(
        item => item.id === mesaId
    );

    if (!mesa) {
        alert("Mesa não encontrada.");
        return;
    }

    NeoFoodGarcom.mesaSelecionada = mesaId;
    NeoFoodGarcom.tela = "comanda";

    renderizarPainelGarcom();
}

// ============================================
// ABRIR COMANDA
// ============================================

async function iniciarAtendimentoMesaGarcom() {
    if (NeoFoodGarcom.processando) return;

    const mesa = mesaSelecionadaGarcom();

    if (!mesa) {
        alert("Selecione uma mesa.");
        return;
    }

    const numero = numeroMesaGarcom(mesa);

    try {
        NeoFoodGarcom.processando = true;

        const pedidos = pedidosDaMesaGarcom(mesa);

        if (pedidos.length === 0) {
            await updateDoc(
                doc(
                    db,
                    "estabelecimentos",
                    uidEstabelecimentoAtendente(),
                    "mesas",
                    mesa.id
                ),
                {
                    status: "ocupada",
                    garcomNome: nomeGarcom(),
                    garcomUid: uidGarcom(),
                    ocupadaEm: serverTimestamp()
                }
            );

            alert(`Mesa ${numero} aberta para atendimento.`);
        }

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível abrir a mesa.");
    } finally {
        NeoFoodGarcom.processando = false;
        renderizarPainelGarcom();
    }
}

// ============================================
// ADICIONAR PRODUTOS A COMANDA
// ============================================

async function adicionarProdutoComandaGarcom(produtoId) {
    if (NeoFoodGarcom.processando) return;

    const mesa = mesaSelecionadaGarcom();

    if (!mesa) {
        alert("Selecione uma mesa.");
        return;
    }

    const produto = NeoFoodAtendente.produtos.find(
        item => item.id === produtoId
    );

    if (!produto) {
        alert("Produto não encontrado no cardápio.");
        return;
    }

    const campo = document.getElementById(
        "nf-garcom-quantidade"
    );

    const quantidade = Number(campo?.value || 1);

    if (!Number.isInteger(quantidade) || quantidade < 1) {
        alert("Informe uma quantidade válida.");
        return;
    }

    try {
        NeoFoodGarcom.processando = true;

        const numero = numeroMesaGarcom(mesa);
        const pedidos = pedidosDaMesaGarcom(mesa);

        const itensExistentes = pedidos.flatMap(
            pedido => pedido.itens || []
        );

        const novoItem = {
            produtoId: produto.id,
            nome: produto.nome || "Produto",
            quantidade,
            precoUnitario: Number(produto.preco || 0),
            subtotal: quantidade * Number(produto.preco || 0)
        };

        const itensAtualizados = [...itensExistentes];

        const existente = itensAtualizados.find(
            item => item.produtoId === produto.id
        );

        if (existente) {
            existente.quantidade += quantidade;
            existente.subtotal =
                existente.quantidade * existente.precoUnitario;
        } else {
            itensAtualizados.push(novoItem);
        }

        const total = itensAtualizados.reduce(
            (soma, item) => soma + item.subtotal,
            0
        );

        if (pedidos.length > 0) {
            const pedidoPrincipal = pedidos[0];

            await updateDoc(
                doc(
                    db,
                    "estabelecimentos",
                    uidEstabelecimentoAtendente(),
                    "pedidos",
                    pedidoPrincipal.id
                ),
                {
                    itens: itensAtualizados,
                    total,
                    atualizadoEm: serverTimestamp(),
                    atualizadoPor: nomeGarcom()
                }
            );

        } else {
            await addDoc(
                caminhoColecaoAtendente("pedidos"),
                {
                    modalidade: "mesa",
                    mesa: numero,

                    cliente: {
                        nome: "",
                        telefone: "",
                        endereco: ""
                    },

                    itens: [novoItem],
                    total: novoItem.subtotal,

                    observacao: "",

                    funcionarioNome: nomeGarcom(),
                    funcionarioUid: uidGarcom(),

                    status: "recebido",

                    criadoEm: serverTimestamp(),
                    atualizadoEm: serverTimestamp()
                }
            );

            await updateDoc(
                doc(
                    db,
                    "estabelecimentos",
                    uidEstabelecimentoAtendente(),
                    "mesas",
                    mesa.id
                ),
                {
                    status: "ocupada",
                    garcomNome: nomeGarcom(),
                    garcomUid: uidGarcom(),
                    ocupadaEm: serverTimestamp()
                }
            );
        }

        alert("Produto adicionado à comanda!");

    } catch (erro) {
        console.error("Erro ao adicionar produto:", erro);
        alert("Não foi possível adicionar o produto.");
    } finally {
        NeoFoodGarcom.processando = false;
        renderizarPainelGarcom();
    }
}

// ============================================
// OBSERVACOES DA MESA
// ============================================

async function salvarObservacaoMesaGarcom() {
    const mesa = mesaSelecionadaGarcom();

    if (!mesa) return;

    const campo = document.getElementById(
        "nf-garcom-observacao"
    );

    const observacao = campo?.value?.trim() || "";

    if (!observacao) {
        alert("Escreva uma observação.");
        return;
    }

    try {
        await updateDoc(
            doc(
                db,
                "estabelecimentos",
                uidEstabelecimentoAtendente(),
                "mesas",
                mesa.id
            ),
            {
                observacao,
                observacaoAtualizadaPor: nomeGarcom(),
                observacaoAtualizadaEm: serverTimestamp()
            }
        );

        alert("Observação salva!");

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível salvar a observação.");
    }
}

// ============================================
// TRANSFERIR COMANDA
// ============================================

async function transferirMesaGarcom() {
    const mesaOrigem = mesaSelecionadaGarcom();

    if (!mesaOrigem) return;

    const numeroDestino = prompt(
        "Digite o número da mesa de destino:"
    );

    if (!numeroDestino) return;

    const destino = NeoFoodGarcom.mesas.find(
        mesa => numeroMesaGarcom(mesa) === numeroDestino.trim()
    );

    if (!destino) {
        alert("Mesa de destino não encontrada.");
        return;
    }

    if (destino.id === mesaOrigem.id) {
        alert("Escolha uma mesa diferente.");
        return;
    }

    if (mesaEstaOcupadaGarcom(destino)) {
        alert("A mesa de destino já está ocupada.");
        return;
    }

    const pedidos = pedidosDaMesaGarcom(mesaOrigem);

    if (!pedidos.length) {
        alert("Não existe comanda ativa nesta mesa.");
        return;
    }

    if (!confirm(
        `Transferir a comanda da mesa ${numeroMesaGarcom(mesaOrigem)} para a mesa ${numeroMesaGarcom(destino)}?`
    )) return;

    try {
        for (const pedido of pedidos) {
            await updateDoc(
                doc(
                    db,
                    "estabelecimentos",
                    uidEstabelecimentoAtendente(),
                    "pedidos",
                    pedido.id
                ),
                {
                    mesa: numeroMesaGarcom(destino),
                    mesaAnterior: numeroMesaGarcom(mesaOrigem),
                    atualizadoEm: serverTimestamp(),
                    transferidoPor: nomeGarcom()
                }
            );
        }

        await updateDoc(
            doc(
                db,
                "estabelecimentos",
                uidEstabelecimentoAtendente(),
                "mesas",
                mesaOrigem.id
            ),
            {
                status: "livre",
                garcomNome: "",
                garcomUid: null
            }
        );

        await updateDoc(
            doc(
                db,
                "estabelecimentos",
                uidEstabelecimentoAtendente(),
                "mesas",
                destino.id
            ),
            {
                status: "ocupada",
                garcomNome: nomeGarcom(),
                garcomUid: uidGarcom(),
                ocupadaEm: serverTimestamp()
            }
        );

        NeoFoodGarcom.mesaSelecionada = destino.id;

        alert("Comanda transferida com sucesso!");

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível transferir a comanda.");
    }

    renderizarPainelGarcom();
}

// ============================================
// MARCAR PEDIDO COMO ENTREGUE NA MESA
// ============================================

async function entregarPedidoMesaGarcom(pedidoId) {
    try {
        await updateDoc(
            doc(
                db,
                "estabelecimentos",
                uidEstabelecimentoAtendente(),
                "pedidos",
                pedidoId
            ),
            {
                status: "entregue",
                entreguePor: nomeGarcom(),
                entregueEm: serverTimestamp(),
                atualizadoEm: serverTimestamp()
            }
        );

        alert("Pedido marcado como entregue à mesa!");

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível atualizar o pedido.");
    }
}

// ============================================
// AJUDA DA GERENCIA
// ============================================

async function solicitarAjudaGerenciaGarcom() {
    const motivo = prompt(
        "Descreva o que precisa de ajuda da gerência:"
    );

    if (!motivo?.trim()) return;

    const mesa = mesaSelecionadaGarcom();

    try {
        await addDoc(
            caminhoColecaoAtendente("solicitacoesGerencia"),
            {
                tipo: "ajuda_garcom",
                mensagem: motivo.trim(),

                mesa: mesa
                    ? numeroMesaGarcom(mesa)
                    : null,

                funcionarioNome: nomeGarcom(),
                funcionarioUid: uidGarcom(),

                status: "pendente",

                criadoEm: serverTimestamp()
            }
        );

        alert("Solicitação enviada à gerência!");

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível enviar a solicitação.");
    }
}

// ============================================
// DIVIDIR CONTA
// ============================================

function dividirContaGarcom(total) {
    const pessoas = Number(
        prompt("Em quantas pessoas deseja dividir a conta?")
    );

    if (!Number.isInteger(pessoas) || pessoas < 2) {
        alert("Informe pelo menos duas pessoas.");
        return;
    }

    const valorPessoa = total / pessoas;

    alert(
        `Total: ${formatarMoedaAtendente(total)}\n` +
        `Pessoas: ${pessoas}\n` +
        `Valor por pessoa: ${formatarMoedaAtendente(valorPessoa)}`
    );
}

// ============================================
// FECHAR CONTA
// ============================================


async function fecharContaGarcom() {
    if (NeoFoodGarcom.processando) return;

    const mesa = mesaSelecionadaGarcom();

    if (!mesa) {
        alert("Selecione uma mesa.");
        return;
    }

    const pedidos = pedidosDaMesaGarcom(mesa);

    if (!pedidos.length) {
        alert("Não existe comanda aberta nesta mesa.");
        return;
    }

    const formas = {
        "1": "dinheiro",
        "2": "pix",
        "3": "cartao_credito",
        "4": "cartao_debito",
        "5": "outro"
    };

    const forma = prompt(
        "Forma de pagamento:\n" +
        "1 - Dinheiro\n" +
        "2 - Pix\n" +
        "3 - Cartão de crédito\n" +
        "4 - Cartão de débito\n" +
        "5 - Outro"
    );

    if (forma === null) return;

    if (!formas[forma]) {
        alert("Forma de pagamento inválida.");
        return;
    }

    const total = pedidos.reduce(
        (soma, pedido) => soma + Number(pedido.total || 0),
        0
    );

    if (!Number.isFinite(total) || total <= 0) {
        alert("O total da comanda está inválido.");
        return;
    }

    if (!confirm(
        `Confirmar fechamento da mesa ${numeroMesaGarcom(mesa)}?\n` +
        `Total: ${formatarMoedaAtendente(total)}`
    )) return;

    NeoFoodGarcom.processando = true;
    renderizarPainelGarcom();

    try {
        const uid = uidEstabelecimentoAtendente();

        if (!uid) {
            throw new Error("Estabelecimento não identificado.");
        }

        const referenciaMesa = doc(
            db,
            "estabelecimentos",
            uid,
            "mesas",
            mesa.id
        );

        const referenciaCaixa = doc(
            db,
            "estabelecimentos",
            uid,
            "caixa",
            "caixaAtual"
        );

        const referenciaMovimento = doc(
            collection(
                db,
                "estabelecimentos",
                uid,
                "movimentacoesCaixa"
            )
        );

        const referenciasPedidos = pedidos.map(pedido =>
            doc(
                db,
                "estabelecimentos",
                uid,
                "pedidos",
                pedido.id
            )
        );

        await runTransaction(db, async transacao => {
            // Todas as leituras acontecem antes das gravações.
            const snapshotMesa = await transacao.get(referenciaMesa);
            const snapshotCaixa = await transacao.get(referenciaCaixa);

            const snapshotsPedidos = [];

            for (const referencia of referenciasPedidos) {
                snapshotsPedidos.push(
                    await transacao.get(referencia)
                );
            }

            if (!snapshotMesa.exists()) {
                throw new Error("A mesa não foi encontrada.");
            }

            if (
                !snapshotCaixa.exists() ||
                snapshotCaixa.data().status !== "aberto"
            ) {
                throw new Error(
                    "Não existe um caixa aberto. Abra o caixa antes de fechar a conta."
                );
            }

            let totalConfirmado = 0;

            snapshotsPedidos.forEach((snapshot, indice) => {
                if (!snapshot.exists()) {
                    throw new Error("Um dos pedidos não foi encontrado.");
                }

                const pedidoAtual = snapshot.data();

                if (
                    ["finalizado", "cancelado"].includes(
                        pedidoAtual.status
                    )
                ) {
                    throw new Error(
                        "Um dos pedidos já foi finalizado ou cancelado."
                    );
                }

                if (pedidoAtual.pagamentoStatus === "pago") {
                    throw new Error(
                        "Um dos pedidos já está marcado como pago."
                    );
                }

                totalConfirmado += Number(pedidoAtual.total || 0);
            });

            if (
                !Number.isFinite(totalConfirmado) ||
                totalConfirmado <= 0
            ) {
                throw new Error("O total dos pedidos está inválido.");
            }

            const caixa = snapshotCaixa.data();

            // Finaliza todos os pedidos.
            referenciasPedidos.forEach((referencia, indice) => {
                const pedidoAtual = snapshotsPedidos[indice].data();

                transacao.update(referencia, {
                    status: "finalizado",
                    pagamentoStatus: "pago",
                    formaPagamento: formas[forma],
                    valorPago: Number(pedidoAtual.total || 0),
                    fechadoPor: nomeGarcom(),
                    fechadoPorUid: uidGarcom(),
                    fechadoEm: serverTimestamp(),
                    atualizadoEm: serverTimestamp()
                });
            });

            // Registra a entrada no caixa.
            transacao.update(referenciaCaixa, {
                totalEntradas:
                    Number(caixa.totalEntradas || 0) +
                    totalConfirmado,
                atualizadoEm: serverTimestamp()
            });

            // Registra o movimento financeiro.
            transacao.set(referenciaMovimento, {
                tipo: "venda",
                origem: "comanda_mesa",
                mesa: numeroMesaGarcom(mesa),
                pedidosIds: pedidos.map(pedido => pedido.id),
                valor: totalConfirmado,
                formaPagamento: formas[forma],
                descricao: `Pagamento da mesa ${numeroMesaGarcom(mesa)}`,
                funcionarioUid: uidGarcom(),
                funcionarioNome: nomeGarcom(),
                criadoEm: serverTimestamp()
            });

            // Libera a mesa somente depois de confirmar tudo.
            transacao.update(referenciaMesa, {
                status: "livre",
                garcomNome: "",
                garcomUid: null,
                observacao: "",
                liberadaEm: serverTimestamp()
            });
        });

        NeoFoodGarcom.mesaSelecionada = null;
        NeoFoodGarcom.tela = "mesas";

        alert("Conta fechada, pagamento registrado e mesa liberada!");

    } catch (erro) {
        console.error("Erro ao fechar conta:", erro);
        alert(erro.message || "Não foi possível fechar a conta.");
    } finally {
        NeoFoodGarcom.processando = false;
        renderizarPainelGarcom();
    }
}


// ============================================
// FECHAMENTO PELO CAIXA
// ============================================

async function fecharContaCaixaGarcom(mesaId) {
    const mesaAnterior = NeoFoodGarcom.mesaSelecionada;

    NeoFoodGarcom.mesaSelecionada = mesaId;

    await fecharContaGarcom();

    if (!NeoFoodGarcom.mesaSelecionada) {
        return;
    }

    NeoFoodGarcom.mesaSelecionada = mesaAnterior;
}

// ============================================
// RENDERIZACAO
// ============================================

function mostrarErroGarcom(mensagem) {
    const area = document.getElementById("neo-food-garcom");

    if (area) {
        area.innerHTML =
            `<p>${escaparTextoAtendente(mensagem)}</p>`;
    }
}

function renderizarPainelGarcom() {
    const area = document.getElementById("neo-food-garcom");

    if (!area) return;

    const ocupadas = NeoFoodGarcom.mesas.filter(
        mesa => mesaEstaOcupadaGarcom(mesa)
    );

    const livres = NeoFoodGarcom.mesas.filter(
        mesa => !mesaEstaOcupadaGarcom(mesa)
    );

    // Tela de mesas
    if (NeoFoodGarcom.tela === "mesas") {
        area.innerHTML = `
            <section class="nf-garcom">

                <h2>Painel do garçom</h2>

                <div class="nf-garcom-resumo">
                    <p>Mesas livres: ${livres.length}</p>
                    <p>Mesas ocupadas: ${ocupadas.length}</p>
                </div>

                <div class="nf-garcom-mesas">

                    ${NeoFoodGarcom.mesas.map(mesa => `
                        <article class="nf-garcom-mesa">

                            <h3>
                                Mesa ${escaparTextoAtendente(
                                    numeroMesaGarcom(mesa)
                                )}
                            </h3>

                            <strong>
                                ${mesaEstaOcupadaGarcom(mesa)
                                    ? "Ocupada"
                                    : "Livre"}
                            </strong>

                            <button type="button"
                                data-garcom-acao="abrir"
                                data-id="${escaparTextoAtendente(mesa.id)}">
                                ${mesaEstaOcupadaGarcom(mesa)
                                    ? "Ver comanda"
                                    : "Atender mesa"}
                            </button>

                            ${
                                mesaEstaOcupadaGarcom(mesa)
                                ? `
                                    <button type="button"
                                        data-garcom-acao="fechar-caixa"
                                        data-id="${escaparTextoAtendente(mesa.id)}">
                                        Fechar conta
                                    </button>
                                `
                                : ""
                            }

                        </article>
                    `).join("")}

                </div>

            </section>
        `;

        return;
    }

    // Tela da comanda
    if (NeoFoodGarcom.tela === "comanda") {
        const mesa = mesaSelecionadaGarcom();

        if (!mesa) {
            NeoFoodGarcom.tela = "mesas";
            renderizarPainelGarcom();
            return;
        }

        const pedidos = pedidosDaMesaGarcom(mesa);

        const itens = pedidos.flatMap(
            pedido => pedido.itens || []
        );

        const total = pedidos.reduce(
            (soma, pedido) => soma + Number(pedido.total || 0),
            0
        );

        area.innerHTML = `
            <section class="nf-garcom-comanda">

                <button type="button"
                    data-garcom-acao="voltar">
                    ← Voltar às mesas
                </button>

                <h2>Mesa ${escaparTextoAtendente(numeroMesaGarcom(mesa))}</h2>

                ${
                    pedidos.length
                    ? `
                        <h3>Comanda atual</h3>

                        ${pedidos.map(pedido => `
                            <article class="nf-garcom-pedido">

                                <strong>
                                    Pedido ${escaparTextoAtendente(pedido.id.slice(0, 7))}
                                </strong>

                                <p>
                                    Status:
                                    ${textoStatusPedidoAtendente(pedido.status)}
                                </p>

                                ${(pedido.itens || []).map(item => `
                                    <p>
                                        ${item.quantidade}x
                                        ${escaparTextoAtendente(item.nome)}
                                        — ${formatarMoedaAtendente(item.subtotal)}
                                    </p>
                                `).join("")}

                                ${
                                    pedido.observacao
                                    ? `<p>Observação: ${escaparTextoAtendente(pedido.observacao)}</p>`
                                    : ""
                                }

                                ${
                                    pedido.status === "pronto"
                                    ? `
                                        <button type="button"
                                            data-garcom-acao="entregar"
                                            data-id="${escaparTextoAtendente(pedido.id)}">
                                            Marcar como entregue à mesa
                                        </button>
                                    `
                                    : ""
                                }

                            </article>
                        `).join("")}

                        <h3>Total: ${formatarMoedaAtendente(total)}</h3>
                    `
                    : `
                        <p>Mesa livre. Inicie um atendimento adicionando produtos.</p>
                        <button type="button"
                            data-garcom-acao="iniciar">
                            Abrir atendimento
                        </button>
                    `
                }

                <hr>

                <h3>Adicionar produto</h3>

                <select id="nf-garcom-produto">
                    <option value="">Escolha um produto</option>

                    ${NeoFoodAtendente.produtos.map(produto => `
                        <option value="${escaparTextoAtendente(produto.id)}">
                            ${escaparTextoAtendente(produto.nome)}
                            — ${formatarMoedaAtendente(produto.preco)}
                        </option>
                    `).join("")}
                </select>

                <input id="nf-garcom-quantidade"
                    type="number"
                    min="1"
                    value="1">

                <button type="button"
                    data-garcom-acao="adicionar">
                    Adicionar à comanda
                </button>

                <hr>

                <h3>Observações da mesa</h3>

                <textarea id="nf-garcom-observacao"
                    placeholder="Ex.: cliente prefere atendimento sem gelo">${escaparTextoAtendente(mesa.observacao || "")}</textarea>

                <button type="button"
                    data-garcom-acao="observacao">
                    Salvar observação
                </button>

                <hr>

                <button type="button"
                    data-garcom-acao="transferir">
                    Transferir mesa
                </button>

                <button type="button"
                    data-garcom-acao="ajuda">
                    Solicitar ajuda da gerência
                </button>

                <button type="button"
                    data-garcom-acao="dividir">
                    Dividir conta
                </button>

                <button type="button"
                    data-garcom-acao="fechar">
                    Fechar conta
                </button>

            </section>
        `;
    }
}

// ============================================
// EVENTOS DO GARCOM
// ============================================

document.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-garcom-acao]");

    if (!botao) return;

    const acao = botao.dataset.garcomAcao;
    const id = botao.dataset.id;

    if (acao === "abrir") {
        abrirMesaGarcom(id);
    }

    if (acao === "voltar") {
        NeoFoodGarcom.tela = "mesas";
        NeoFoodGarcom.mesaSelecionada = null;
        renderizarPainelGarcom();
    }

    if (acao === "iniciar") {
        iniciarAtendimentoMesaGarcom();
    }

    if (acao === "adicionar") {
        const produtoId = document.getElementById(
            "nf-garcom-produto"
        )?.value;

        if (!produtoId) {
            alert("Escolha um produto.");
            return;
        }

        adicionarProdutoComandaGarcom(produtoId);
    }

    if (acao === "observacao") {
        salvarObservacaoMesaGarcom();
    }

    if (acao === "transferir") {
        transferirMesaGarcom();
    }

    if (acao === "ajuda") {
        solicitarAjudaGerenciaGarcom();
    }

    if (acao === "dividir") {
        const total = pedidosDaMesaGarcom(
            mesaSelecionadaGarcom()
        ).reduce(
            (soma, pedido) => soma + Number(pedido.total || 0),
            0
        );

        dividirContaGarcom(total);
    }

    if (acao === "entregar") {
        entregarPedidoMesaGarcom(id);
    }

    if (acao === "fechar") {
        fecharContaGarcom();
    }

    if (acao === "fechar-caixa") {
        fecharContaCaixaGarcom(id);
    }
});

// ============================================
// AUTENTICACAO E SAIDA
// ============================================

document.addEventListener("neofood:autenticado", () => {
    carregarPainelGarcom();
});

document.addEventListener("neofood:desconectado", () => {
    encerrarObservacoesGarcom();

    NeoFoodGarcom.mesas = [];
    NeoFoodGarcom.pedidos = [];
    NeoFoodGarcom.mesaSelecionada = null;
    NeoFoodGarcom.tela = "mesas";
});

console.log("Neo Food - módulo do garçom carregado.");

 // ============================================
 // NEO FOOD - MÓDULO REGISTRAR PONTO
 // ============================================

const NeoFoodPonto = {
    processando: false
};

// Data local no formato AAAA-MM-DD
function dataLocalPonto() {
    const agora = new Date();

    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

// Cria um identificador seguro a partir do nome
function identificadorFuncionarioPonto(nome) {
    return nome
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

// Solicita o nome do funcionário
function perguntarNomeFuncionarioPonto() {
    const nome = prompt("Digite seu nome para registrar o ponto:");

    if (nome === null) return null;

    const nomeLimpo = nome.trim();

    if (nomeLimpo.length < 2) {
        alert("Digite um nome válido.");
        return null;
    }

    return nomeLimpo;
}

// Referência do registro diário
function referenciaRegistroPonto(nome) {
    if (!NeoFood.usuario) {
        throw new Error("Você precisa estar conectado.");
    }

    const data = dataLocalPonto();
    const identificador = identificadorFuncionarioPonto(nome);

    const id = `${data}_${identificador}`;

    return doc(
        db,
        "estabelecimentos",
        NeoFood.usuario.uid,
        "registrosPonto",
        id
    );
}

// REGISTRAR ENTRADA
async function registrarEntradaPonto() {
    if (NeoFoodPonto.processando) return;

    if (!NeoFood.usuario) {
        alert("Faça login para registrar seu ponto.");
        return;
    }

    const nome = perguntarNomeFuncionarioPonto();

    if (!nome) return;

    NeoFoodPonto.processando = true;

    try {
        const referencia = referenciaRegistroPonto(nome);
        const registro = await getDoc(referencia);

        if (registro.exists()) {
            const dados = registro.data();

            if (dados.entradaEm && !dados.saidaEm) {
                alert("Você já registrou sua entrada e ainda não registrou a saída.");
                return;
            }

            if (dados.entradaEm && dados.saidaEm) {
                alert("Já existe um registro completo para esse funcionário hoje.");
                return;
            }
        }

        await setDoc(referencia, {
            funcionarioNome: nome,
            funcionarioUid: NeoFood.funcionario?.uid || null,

            data: dataLocalPonto(),

            entradaEm: serverTimestamp(),
            saidaEm: null,

            status: "em_andamento",

            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        });

        alert(`Entrada registrada com sucesso!\n\nFuncionário: ${nome}`);

    } catch (erro) {
        console.error("Erro ao registrar entrada:", erro);
        alert("Não foi possível registrar sua entrada. Tente novamente.");

    } finally {
        NeoFoodPonto.processando = false;
    }
}

// REGISTRAR SAÍDA
async function registrarSaidaPonto() {
    if (NeoFoodPonto.processando) return;

    if (!NeoFood.usuario) {
        alert("Faça login para registrar seu ponto.");
        return;
    }

    const nome = perguntarNomeFuncionarioPonto();

    if (!nome) return;

    NeoFoodPonto.processando = true;

    try {
        const referencia = referenciaRegistroPonto(nome);
        const registro = await getDoc(referencia);

        if (!registro.exists()) {
            alert("Não encontramos uma entrada registrada para esse funcionário hoje.");
            return;
        }

        const dados = registro.data();

        if (!dados.entradaEm) {
            alert("É necessário registrar a entrada primeiro.");
            return;
        }

        if (dados.saidaEm) {
            alert("A saída já foi registrada hoje.");
            return;
        }

        await updateDoc(referencia, {
            saidaEm: serverTimestamp(),
            status: "concluido",
            atualizadoEm: serverTimestamp()
        });

        alert(`Saída registrada com sucesso!\n\nFuncionário: ${nome}`);

    } catch (erro) {
        console.error("Erro ao registrar saída:", erro);
        alert("Não foi possível registrar sua saída. Tente novamente.");

    } finally {
        NeoFoodPonto.processando = false;
    }
}

// CLIQUES DOS BOTÕES DE PONTO
document.addEventListener("click", evento => {
    const entrada = evento.target.closest("#btn-registrar-entrada");
    const saida = evento.target.closest("#btn-registrar-saida");

    if (entrada) {
        registrarEntradaPonto();
    }

    if (saida) {
        registrarSaidaPonto();
    }
});

console.log("Módulo Registrar Ponto carregado.");

// ======================================================
// NEO FOOD - MODULO GERENCIA / CHEFIA
// PARTE 1 - CENTRAL, PRODUTOS, SKU, QR CODE,
// INGREDIENTES, ESTOQUE E FUNCIONARIOS
// ======================================================

const NeoFoodGerencia = {

    produtos: [],
    ingredientes: [],
    funcionarios: [],
    pedidos: [],
    avisosEstoque: [],
    avisosIngredientes: [],

    carregando: false,
    inicializado: false,

    observadores: [],

    resumo: {
        totalProdutos: 0,
        totalIngredientes: 0,
        totalFuncionarios: 0,
        totalPedidos: 0,
        avisosPendentes: 0
    }
};


// ======================================================
// 1. IDENTIFICACAO DO ESTABELECIMENTO
// ======================================================

function uidEstabelecimentoGerencia() {

    return NeoFood?.estabelecimento?.uid
        || NeoFood?.usuario?.estabelecimentoUid
        || NeoFood?.usuario?.uid
        || null;
}


function caminhoGerencia(nomeColecao) {

    const uid = uidEstabelecimentoGerencia();

    if (!uid) {
        throw new Error(
            "Estabelecimento não identificado. Faça login novamente."
        );
    }

    return collection(
        db,
        "estabelecimentos",
        uid,
        nomeColecao
    );
}


function nomeResponsavelGerencia() {

    return NeoFood?.funcionario?.nome
        || NeoFood?.usuario?.displayName
        || NeoFood?.usuario?.email
        || "Gerência";
}


function uidResponsavelGerencia() {

    return NeoFood?.funcionario?.uid
        || NeoFood?.usuario?.uid
        || null;
}


// ======================================================
// 2. FUNCOES AUXILIARES
// ======================================================

function moedaGerencia(valor) {

    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}


function validarNumeroGerencia(valor, nomeCampo) {

    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero < 0) {
        throw new Error(
            `${nomeCampo} precisa ser um número válido.`
        );
    }

    return numero;
}


function normalizarTextoGerencia(valor) {

    return String(valor || "").trim();
}


// ======================================================
// 3. GERACAO DE SKU UNICO
// ======================================================

async function gerarSkuGerencia() {

    const uid = uidEstabelecimentoGerencia();

    if (!uid) {
        throw new Error("Estabelecimento não identificado.");
    }

    const referenciaContador = doc(
        db,
        "estabelecimentos",
        uid,
        "configuracoes",
        "contadores"
    );

    const proximoNumero = await runTransaction(
        db,
        async (transacao) => {

            const snapshot = await transacao.get(
                referenciaContador
            );

            const numeroAtual = snapshot.exists()
                ? Number(snapshot.data().ultimoSku || 0)
                : 0;

            const novoNumero = numeroAtual + 1;

            transacao.set(
                referenciaContador,
                {
                    ultimoSku: novoNumero,
                    atualizadoEm: serverTimestamp()
                },
                { merge: true }
            );

            return novoNumero;
        }
    );

    return `NF-${String(proximoNumero).padStart(6, "0")}`;
}


// ======================================================
// 4. CADASTRO DE PRODUTOS
// ======================================================

async function cadastrarProdutoGerencia(dados) {

    try {

        const nome = normalizarTextoGerencia(dados.nome);

        if (!nome) {
            throw new Error("Informe o nome do produto.");
        }

        const preco = validarNumeroGerencia(
            dados.preco,
            "Preço"
        );

        const sku = await gerarSkuGerencia();

        const referenciaProduto = await addDoc(
            caminhoGerencia("produtos"),
            {
                nome,
                descricao: normalizarTextoGerencia(
                    dados.descricao
                ),

                categoria: normalizarTextoGerencia(
                    dados.categoria
                ),

                preco,

                sku,

                // O QR Code será gerado na etapa da interface.
                // Este conteúdo identifica o produto.
                qrCode: `NEOFOOD|${uidEstabelecimentoGerencia()}|${sku}`,

                ativo: true,

                controlaEstoque: Boolean(
                    dados.controlaEstoque
                ),

                fichaTecnica: Array.isArray(
                    dados.fichaTecnica
                )
                    ? dados.fichaTecnica
                    : [],

                criadoPor: uidResponsavelGerencia(),
                criadoEm: serverTimestamp(),
                atualizadoEm: serverTimestamp()
            }
        );

        // O ID do documento também fica registrado.
        await updateDoc(
            referenciaProduto,
            {
                produtoId: referenciaProduto.id
            }
        );

        console.log(
            "Produto cadastrado:",
            sku,
            referenciaProduto.id
        );

        return {
            sucesso: true,
            id: referenciaProduto.id,
            sku
        };

    } catch (erro) {

        console.error(
            "Erro ao cadastrar produto:",
            erro
        );

        throw erro;
    }
}


// ======================================================
// 5. ATUALIZAR PRODUTO
// ======================================================

async function atualizarProdutoGerencia(
    produtoId,
    alteracoes
) {

    if (!produtoId) {
        throw new Error("Produto não identificado.");
    }

    const permitidos = [
        "nome",
        "descricao",
        "categoria",
        "preco",
        "ativo",
        "controlaEstoque",
        "fichaTecnica"
    ];

    const dados = {};

    for (const campo of permitidos) {

        if (alteracoes[campo] !== undefined) {
            dados[campo] = alteracoes[campo];
        }
    }

    if (dados.preco !== undefined) {
        dados.preco = validarNumeroGerencia(
            dados.preco,
            "Preço"
        );
    }

    dados.atualizadoEm = serverTimestamp();

    await updateDoc(
        doc(
            db,
            "estabelecimentos",
            uidEstabelecimentoGerencia(),
            "produtos",
            produtoId
        ),
        dados
    );

    return true;
}


// ======================================================
// 6. CADASTRO DE INGREDIENTES
// ======================================================

async function cadastrarIngredienteGerencia(dados) {

    const nome = normalizarTextoGerencia(dados.nome);

    if (!nome) {
        throw new Error("Informe o nome do ingrediente.");
    }

    const unidadesPermitidas = [
        "un",
        "g",
        "kg",
        "ml",
        "l"
    ];

    const unidade = normalizarTextoGerencia(
        dados.unidade
    ).toLowerCase();

    if (!unidadesPermitidas.includes(unidade)) {
        throw new Error("Unidade de medida inválida.");
    }

    const quantidade = validarNumeroGerencia(
        dados.quantidade,
        "Quantidade"
    );

    const estoqueMinimo = validarNumeroGerencia(
        dados.estoqueMinimo,
        "Estoque mínimo"
    );

    const resultado = await addDoc(
        caminhoGerencia("ingredientes"),
        {
            nome,
            unidade,
            quantidade,
            estoqueMinimo,

            custoUnitario: validarNumeroGerencia(
                dados.custoUnitario || 0,
                "Custo unitário"
            ),

            ativo: true,

            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 7. ENTRADA DE ESTOQUE
// ======================================================

async function registrarEntradaEstoqueGerencia(
    ingredienteId,
    quantidade,
    motivo = "Compra"
) {

    const valor = validarNumeroGerencia(
        quantidade,
        "Quantidade"
    );

    if (valor <= 0) {
        throw new Error("A quantidade precisa ser maior que zero.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaIngrediente = doc(
        db,
        "estabelecimentos",
        uid,
        "ingredientes",
        ingredienteId
    );

    const referenciaMovimentacao = doc(
        collection(
            db,
            "estabelecimentos",
            uid,
            "movimentacoesEstoque"
        )
    );

    await runTransaction(db, async (transacao) => {

        const snapshot = await transacao.get(
            referenciaIngrediente
        );

        if (!snapshot.exists()) {
            throw new Error("Ingrediente não encontrado.");
        }

        const ingrediente = snapshot.data();

        const quantidadeAtual = Number(
            ingrediente.quantidade || 0
        );

        transacao.update(
            referenciaIngrediente,
            {
                quantidade: quantidadeAtual + valor,
                atualizadoEm: serverTimestamp()
            }
        );

        transacao.set(
            referenciaMovimentacao,
            {
                ingredienteId,
                ingredienteNome: ingrediente.nome,

                tipo: "entrada",
                quantidade: valor,
                unidade: ingrediente.unidade,

                motivo,

                funcionarioUid: uidResponsavelGerencia(),
                funcionarioNome: nomeResponsavelGerencia(),

                criadoEm: serverTimestamp()
            }
        );
    });

    return true;
}


// ======================================================
// 8. SAIDA MANUAL DE ESTOQUE
// ======================================================

async function registrarSaidaEstoqueGerencia(
    ingredienteId,
    quantidade,
    motivo
) {

    const valor = validarNumeroGerencia(
        quantidade,
        "Quantidade"
    );

    if (valor <= 0) {
        throw new Error("A quantidade precisa ser maior que zero.");
    }

    if (!normalizarTextoGerencia(motivo)) {
        throw new Error("Informe o motivo da saída.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaIngrediente = doc(
        db,
        "estabelecimentos",
        uid,
        "ingredientes",
        ingredienteId
    );

    const referenciaMovimentacao = doc(
        collection(
            db,
            "estabelecimentos",
            uid,
            "movimentacoesEstoque"
        )
    );

    await runTransaction(db, async (transacao) => {

        const snapshot = await transacao.get(
            referenciaIngrediente
        );

        if (!snapshot.exists()) {
            throw new Error("Ingrediente não encontrado.");
        }

        const ingrediente = snapshot.data();

        const quantidadeAtual = Number(
            ingrediente.quantidade || 0
        );

        if (quantidadeAtual < valor) {
            throw new Error("Estoque insuficiente.");
        }

        transacao.update(
            referenciaIngrediente,
            {
                quantidade: quantidadeAtual - valor,
                atualizadoEm: serverTimestamp()
            }
        );

        transacao.set(
            referenciaMovimentacao,
            {
                ingredienteId,
                ingredienteNome: ingrediente.nome,

                tipo: "saida_manual",
                quantidade: valor,
                unidade: ingrediente.unidade,

                motivo,

                funcionarioUid: uidResponsavelGerencia(),
                funcionarioNome: nomeResponsavelGerencia(),

                criadoEm: serverTimestamp()
            }
        );
    });

    return true;
}


// ======================================================
// 9. CADASTRO DE FICHA TECNICA
// ======================================================

async function salvarFichaTecnicaGerencia(
    produtoId,
    ingredientes
) {

    if (!produtoId) {
        throw new Error("Produto não identificado.");
    }

    if (!Array.isArray(ingredientes) || !ingredientes.length) {
        throw new Error("Adicione pelo menos um ingrediente.");
    }

    const fichaTecnica = ingredientes.map(item => {

        const quantidade = validarNumeroGerencia(
            item.quantidade,
            "Quantidade do ingrediente"
        );

        if (!item.ingredienteId || quantidade <= 0) {
            throw new Error("Confira os ingredientes da receita.");
        }

        return {
            ingredienteId: item.ingredienteId,
            quantidade
        };
    });

    await updateDoc(
        doc(
            db,
            "estabelecimentos",
            uidEstabelecimentoGerencia(),
            "produtos",
            produtoId
        ),
        {
            controlaEstoque: true,
            fichaTecnica,
            atualizadoEm: serverTimestamp()
        }
    );

    return true;
}


// ======================================================
// 10. FUNCIONARIOS - DESATIVAR SEM APAGAR HISTORICO
// ======================================================

async function desativarFuncionarioGerencia(
    funcionarioId,
    motivo = "Desligamento"
) {

    if (!funcionarioId) {
        throw new Error("Funcionário não identificado.");
    }

    const referencia = doc(
        db,
        "estabelecimentos",
        uidEstabelecimentoGerencia(),
        "funcionarios",
        funcionarioId
    );

    await updateDoc(
        referencia,
        {
            ativo: false,
            desligadoEm: serverTimestamp(),
            desligadoPor: uidResponsavelGerencia(),
            motivoDesligamento: motivo,
            atualizadoEm: serverTimestamp()
        }
    );

    return true;
}


// ======================================================
// 11. OBSERVAR DADOS DA GERENCIA
// ======================================================

function pararObservadoresGerencia() {

    NeoFoodGerencia.observadores.forEach(
        parar => parar()
    );

    NeoFoodGerencia.observadores = [];
}


function carregarDadosGerencia() {

    if (!uidEstabelecimentoGerencia()) {
        console.warn(
            "Gerência aguardando identificação do estabelecimento."
        );

        return;
    }

    pararObservadoresGerencia();

    const colecoes = [
        "produtos",
        "ingredientes",
        "funcionarios",
        "pedidos",
        "avisosEstoque",
        "avisosIngredientes"
    ];

    colecoes.forEach(nomeColecao => {

        const parar = onSnapshot(
            caminhoGerencia(nomeColecao),

            snapshot => {

                const dados = snapshot.docs.map(documento => ({
                    id: documento.id,
                    ...documento.data()
                }));

                NeoFoodGerencia[nomeColecao] = dados;

                atualizarResumoGerencia();

                console.log(
                    `Gerência: ${nomeColecao} atualizados.`
                );

            },

            erro => {

                console.error(
                    `Erro ao carregar ${nomeColecao}:`,
                    erro
                );
            }
        );

        NeoFoodGerencia.observadores.push(parar);
    });

    NeoFoodGerencia.inicializado = true;
}


// ======================================================
// 12. RESUMO DA CENTRAL
// ======================================================

function atualizarResumoGerencia() {

    NeoFoodGerencia.resumo = {

        totalProdutos:
            NeoFoodGerencia.produtos.length,

        totalIngredientes:
            NeoFoodGerencia.ingredientes.length,

        totalFuncionarios:
            NeoFoodGerencia.funcionarios.filter(
                funcionario => funcionario.ativo !== false
            ).length,

        totalPedidos:
            NeoFoodGerencia.pedidos.length,

        avisosPendentes: [

            ...NeoFoodGerencia.avisosEstoque,
            ...NeoFoodGerencia.avisosIngredientes

        ].filter(aviso => aviso.status === "pendente").length
    };

    document.dispatchEvent(
        new CustomEvent("neofood:gerencia-atualizada", {
            detail: NeoFoodGerencia.resumo
        })
    );
}


// ======================================================
// 13. INICIAR E ENCERRAR GERENCIA
// ======================================================

function iniciarGerenciaNeoFood() {

    if (!uidEstabelecimentoGerencia()) {
        return;
    }

    carregarDadosGerencia();

    console.log(
        "Neo Food - Central da Gerência inicializada."
    );
}


function encerrarGerenciaNeoFood() {

    pararObservadoresGerencia();

    NeoFoodGerencia.produtos = [];
    NeoFoodGerencia.ingredientes = [];
    NeoFoodGerencia.funcionarios = [];
    NeoFoodGerencia.pedidos = [];
    NeoFoodGerencia.avisosEstoque = [];
    NeoFoodGerencia.avisosIngredientes = [];

    NeoFoodGerencia.inicializado = false;

    atualizarResumoGerencia();
}


// ======================================================
// EVENTOS DE AUTENTICACAO
// ======================================================

document.addEventListener(
    "neofood:autenticado",
    iniciarGerenciaNeoFood
);

document.addEventListener(
    "neofood:desconectado",
    encerrarGerenciaNeoFood
);

console.log(
    "Neo Food - JavaScript da Gerência carregado."
);

// ======================================================
// NEO FOOD - GERENCIA
// PARTE 2 - FUNCIONARIOS, PONTO E FINANCEIRO
// ======================================================


// ======================================================
// 14. CADASTRAR FUNCIONARIO
// ======================================================

async function cadastrarFuncionarioGerencia(dados) {

    const nome = normalizarTextoGerencia(dados.nome);

    if (!nome) {
        throw new Error("Informe o nome do funcionário.");
    }

    const cargos = Array.isArray(dados.cargos)
        ? dados.cargos
        : [dados.cargo].filter(Boolean);

    if (!cargos.length) {
        throw new Error("Selecione pelo menos um cargo.");
    }

    const resultado = await addDoc(
        caminhoGerencia("funcionarios"),
        {
            nome,
            telefone: normalizarTextoGerencia(dados.telefone),
            email: normalizarTextoGerencia(dados.email),
            cargos,
            ativo: true,

            dataAdmissao: dados.dataAdmissao || null,

            salario: validarNumeroGerencia(
                dados.salario || 0,
                "Salário"
            ),

            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 15. REGISTRAR PONTO DO FUNCIONARIO
// ======================================================

async function registrarPontoGerencia(
    funcionarioId,
    tipo,
    observacao = ""
) {

    const tiposPermitidos = [
        "entrada",
        "saida_intervalo",
        "volta_intervalo",
        "saida"
    ];

    if (!tiposPermitidos.includes(tipo)) {
        throw new Error("Tipo de registro inválido.");
    }

    const funcionario = NeoFoodGerencia.funcionarios.find(
        item => item.id === funcionarioId
    );

    if (!funcionario || funcionario.ativo === false) {
        throw new Error("Funcionário não encontrado ou inativo.");
    }

    const resultado = await addDoc(
        caminhoGerencia("registrosPonto"),
        {
            funcionarioId,
            funcionarioNome: funcionario.nome,

            tipo,

            observacao: normalizarTextoGerencia(observacao),

            registradoPor: uidResponsavelGerencia(),
            registradoPorNome: nomeResponsavelGerencia(),

            dataHora: serverTimestamp(),
            criadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 16. REGISTRAR OCORRENCIA DO FUNCIONARIO
// ======================================================

async function registrarOcorrenciaGerencia(dados) {

    if (!dados.funcionarioId) {
        throw new Error("Selecione o funcionário.");
    }

    const tiposPermitidos = [
        "atraso",
        "falta",
        "advertencia",
        "elogio",
        "solicitacao",
        "observacao"
    ];

    if (!tiposPermitidos.includes(dados.tipo)) {
        throw new Error("Tipo de ocorrência inválido.");
    }

    const descricao = normalizarTextoGerencia(
        dados.descricao
    );

    if (!descricao) {
        throw new Error("Informe a descrição da ocorrência.");
    }

    const funcionario = NeoFoodGerencia.funcionarios.find(
        item => item.id === dados.funcionarioId
    );

    if (!funcionario) {
        throw new Error("Funcionário não encontrado.");
    }

    const resultado = await addDoc(
        caminhoGerencia("ocorrenciasFuncionarios"),
        {
            funcionarioId: funcionario.id,
            funcionarioNome: funcionario.nome,

            tipo: dados.tipo,
            descricao,

            dataReferencia: dados.dataReferencia || null,

            registradoPor: uidResponsavelGerencia(),
            registradoPorNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 17. CADASTRAR ESCALA DE TRABALHO
// ======================================================

async function salvarEscalaGerencia(dados) {

    if (!dados.funcionarioId) {
        throw new Error("Selecione o funcionário.");
    }

    if (!dados.diaSemana) {
        throw new Error("Informe o dia da semana.");
    }

    const funcionario = NeoFoodGerencia.funcionarios.find(
        item => item.id === dados.funcionarioId
    );

    if (!funcionario) {
        throw new Error("Funcionário não encontrado.");
    }

    const resultado = await addDoc(
        caminhoGerencia("escalas"),
        {
            funcionarioId: funcionario.id,
            funcionarioNome: funcionario.nome,

            diaSemana: dados.diaSemana,

            entrada: dados.entrada || "",
            saidaIntervalo: dados.saidaIntervalo || "",
            voltaIntervalo: dados.voltaIntervalo || "",
            saida: dados.saida || "",

            ativo: true,

            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 18. HISTORICO INDIVIDUAL DO FUNCIONARIO
// ======================================================

async function carregarHistoricoFuncionarioGerencia(
    funcionarioId
) {

    if (!funcionarioId) {
        throw new Error("Funcionário não identificado.");
    }

    const colecoes = [
        "registrosPonto",
        "ocorrenciasFuncionarios",
        "escalas"
    ];

    const historico = {};

    for (const nomeColecao of colecoes) {

        const referencia = query(
            caminhoGerencia(nomeColecao),
            orderBy("criadoEm", "desc"),
            limit(300)
        );

        const resultado = await getDocs(referencia);

        historico[nomeColecao] = resultado.docs
            .map(item => ({
                id: item.id,
                ...item.data()
            }))
            .filter(item => item.funcionarioId === funcionarioId);
    }

    return historico;
}


// ======================================================
// 19. FINANCEIRO - REGISTRAR RECEITA
// ======================================================

async function registrarReceitaGerencia(dados) {

    const descricao = normalizarTextoGerencia(
        dados.descricao
    );

    if (!descricao) {
        throw new Error("Informe a descrição da receita.");
    }

    const valor = validarNumeroGerencia(
        dados.valor,
        "Valor"
    );

    if (valor <= 0) {
        throw new Error("O valor precisa ser maior que zero.");
    }

    const resultado = await addDoc(
        caminhoGerencia("financeiro"),
        {
            tipo: "receita",
            descricao,
            categoria: dados.categoria || "Outras receitas",

            valor,

            formaPagamento: dados.formaPagamento || "Não informado",

            dataReferencia: dados.dataReferencia || null,

            status: "confirmado",

            registradoPor: uidResponsavelGerencia(),
            registradoPorNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 20. FINANCEIRO - REGISTRAR DESPESA
// ======================================================

async function registrarDespesaGerencia(dados) {

    const descricao = normalizarTextoGerencia(
        dados.descricao
    );

    if (!descricao) {
        throw new Error("Informe a descrição da despesa.");
    }

    const valor = validarNumeroGerencia(
        dados.valor,
        "Valor"
    );

    if (valor <= 0) {
        throw new Error("O valor precisa ser maior que zero.");
    }

    const resultado = await addDoc(
        caminhoGerencia("financeiro"),
        {
            tipo: "despesa",
            descricao,
            categoria: dados.categoria || "Outras despesas",

            valor,

            fornecedor: dados.fornecedor || "",

            dataVencimento: dados.dataVencimento || null,
            dataReferencia: dados.dataReferencia || null,

            status: dados.status || "pago",

            registradoPor: uidResponsavelGerencia(),
            registradoPorNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 21. CONTAS A PAGAR E A RECEBER
// ======================================================

async function cadastrarContaGerencia(dados) {

    const tipos = ["pagar", "receber"];

    if (!tipos.includes(dados.tipo)) {
        throw new Error("Tipo de conta inválido.");
    }

    const descricao = normalizarTextoGerencia(
        dados.descricao
    );

    if (!descricao) {
        throw new Error("Informe a descrição da conta.");
    }

    const valor = validarNumeroGerencia(
        dados.valor,
        "Valor"
    );

    if (valor <= 0) {
        throw new Error("O valor precisa ser maior que zero.");
    }

    const resultado = await addDoc(
        caminhoGerencia("contasFinanceiras"),
        {
            tipo: dados.tipo,
            descricao,
            valor,

            pessoa: dados.pessoa || "",

            vencimento: dados.vencimento || null,

            status: "pendente",

            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 22. BAIXAR CONTA COMO PAGA OU RECEBIDA
// ======================================================

async function baixarContaGerencia(
    contaId,
    formaPagamento
) {

    if (!contaId) {
        throw new Error("Conta não identificada.");
    }

    const referencia = doc(
        db,
        "estabelecimentos",
        uidEstabelecimentoGerencia(),
        "contasFinanceiras",
        contaId
    );

    await runTransaction(db, async (transacao) => {

        const snapshot = await transacao.get(referencia);

        if (!snapshot.exists()) {
            throw new Error("Conta não encontrada.");
        }

        const conta = snapshot.data();

        if (conta.status !== "pendente") {
            throw new Error("Esta conta já foi baixada.");
        }

        transacao.update(referencia, {

            status: "baixado",

            formaPagamento: formaPagamento || "Não informado",

            baixadoPor: uidResponsavelGerencia(),

            baixadoPorNome: nomeResponsavelGerencia(),

            baixadoEm: serverTimestamp(),

            atualizadoEm: serverTimestamp()
        });
    });

    return true;
}


// ======================================================
// 23. RELATORIO FINANCEIRO
// ======================================================

async function gerarResumoFinanceiroGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("financeiro"),
            orderBy("criadoEm", "desc"),
            limit(1000)
        )
    );

    const lancamentos = resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));

    const receitas = lancamentos
        .filter(item =>
            item.tipo === "receita" &&
            item.status === "confirmado"
        )
        .reduce((total, item) =>
            total + Number(item.valor || 0), 0
        );

    const despesas = lancamentos
        .filter(item =>
            item.tipo === "despesa" &&
            item.status === "pago"
        )
        .reduce((total, item) =>
            total + Number(item.valor || 0), 0
        );

    return {
        receitas,
        despesas,
        saldo: receitas - despesas,
        quantidadeLancamentos: lancamentos.length
    };
}


// ======================================================
// 24. ALERTA DE GERENCIA
// ======================================================

async function enviarAvisoGerencia(
    titulo,
    mensagem,
    tipo = "informativo"
) {

    if (!normalizarTextoGerencia(titulo)) {
        throw new Error("Informe o título do aviso.");
    }

    if (!normalizarTextoGerencia(mensagem)) {
        throw new Error("Informe a mensagem.");
    }

    const resultado = await addDoc(
        caminhoGerencia("avisosInternos"),
        {
            titulo: normalizarTextoGerencia(titulo),
            mensagem: normalizarTextoGerencia(mensagem),

            tipo,

            status: "ativo",

            criadoPor: uidResponsavelGerencia(),
            criadoPorNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// FIM DA PARTE 2
// ======================================================

console.log("Neo Food - Gerência Parte 2 carregada.");


// ======================================================
// NEO FOOD - GERENCIA
// PARTE 3 - FORNECEDORES, COMPRAS, RELATORIOS,
// MESAS, CONFIGURACOES E AUDITORIA
// ======================================================


// ======================================================
// 25. CADASTRAR FORNECEDOR
// ======================================================

async function cadastrarFornecedorGerencia(dados) {

    const nome = normalizarTextoGerencia(dados.nome);

    if (!nome) {
        throw new Error("Informe o nome do fornecedor.");
    }

    const resultado = await addDoc(
        caminhoGerencia("fornecedores"),
        {
            nome,
            telefone: dados.telefone || "",
            email: dados.email || "",
            documento: dados.documento || "",
            endereco: dados.endereco || "",
            contato: dados.contato || "",
            observacoes: dados.observacoes || "",
            ativo: true,
            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        }
    );

    await registrarAuditoriaGerencia(
        "fornecedor_cadastrado",
        `Fornecedor ${nome} cadastrado.`
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 26. ATUALIZAR FORNECEDOR
// ======================================================

async function atualizarFornecedorGerencia(
    fornecedorId,
    dados
) {

    if (!fornecedorId) {
        throw new Error("Fornecedor não identificado.");
    }

    const camposPermitidos = [
        "nome",
        "telefone",
        "email",
        "documento",
        "endereco",
        "contato",
        "observacoes",
        "ativo"
    ];

    const alteracoes = {};

    camposPermitidos.forEach(campo => {
        if (dados[campo] !== undefined) {
            alteracoes[campo] = dados[campo];
        }
    });

    alteracoes.atualizadoEm = serverTimestamp();

    await updateDoc(
        doc(
            db,
            "estabelecimentos",
            uidEstabelecimentoGerencia(),
            "fornecedores",
            fornecedorId
        ),
        alteracoes
    );

    await registrarAuditoriaGerencia(
        "fornecedor_atualizado",
        `Fornecedor ${fornecedorId} atualizado.`
    );

    return true;
}


// ======================================================
// 27. REGISTRAR COMPRA
// ======================================================

async function registrarCompraGerencia(dados) {

    if (!dados.fornecedorId) {
        throw new Error("Selecione o fornecedor.");
    }

    if (!Array.isArray(dados.itens) || !dados.itens.length) {
        throw new Error("Adicione os itens da compra.");
    }

    const itens = dados.itens.map(item => {

        const quantidade = validarNumeroGerencia(
            item.quantidade,
            "Quantidade"
        );

        const custoUnitario = validarNumeroGerencia(
            item.custoUnitario,
            "Custo unitário"
        );

        if (!item.ingredienteId || quantidade <= 0) {
            throw new Error("Confira os itens da compra.");
        }

        return {
            ingredienteId: item.ingredienteId,
            quantidade,
            custoUnitario,
            validade: item.validade || null,
            lote: item.lote || ""
        };
    });

    const total = itens.reduce(
        (soma, item) =>
            soma + item.quantidade * item.custoUnitario,
        0
    );

    const resultado = await addDoc(
        caminhoGerencia("compras"),
        {
            fornecedorId: dados.fornecedorId,
            fornecedorNome: dados.fornecedorNome || "",
            itens,
            total,
            status: "aguardando_recebimento",
            dataCompra: dados.dataCompra || null,
            observacoes: dados.observacoes || "",
            registradoPor: uidResponsavelGerencia(),
            registradoPorNome: nomeResponsavelGerencia(),
            criadoEm: serverTimestamp()
        }
    );

    await registrarAuditoriaGerencia(
        "compra_registrada",
        `Compra ${resultado.id} registrada. Total: ${moedaGerencia(total)}`
    );

    return {
        sucesso: true,
        id: resultado.id,
        total
    };
}


// ======================================================
// 28. RECEBER COMPRA E DAR ENTRADA NO ESTOQUE
// ======================================================

async function receberCompraGerencia(compraId) {

    if (!compraId) {
        throw new Error("Compra não identificada.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaCompra = doc(
        db,
        "estabelecimentos",
        uid,
        "compras",
        compraId
    );

    await runTransaction(db, async transacao => {

        const compraSnapshot = await transacao.get(
            referenciaCompra
        );

        if (!compraSnapshot.exists()) {
            throw new Error("Compra não encontrada.");
        }

        const compra = compraSnapshot.data();

        if (compra.status !== "aguardando_recebimento") {
            throw new Error("Esta compra já foi recebida ou cancelada.");
        }

        const referencias = compra.itens.map(item => ({
            item,
            referencia: doc(
                db,
                "estabelecimentos",
                uid,
                "ingredientes",
                item.ingredienteId
            )
        }));

        const snapshots = [];

        for (const registro of referencias) {
            snapshots.push({
                ...registro,
                snapshot: await transacao.get(registro.referencia)
            });
        }

        for (const registro of snapshots) {

            if (!registro.snapshot.exists()) {
                throw new Error(
                    `Ingrediente ${registro.item.ingredienteId} não encontrado.`
                );
            }

            const ingrediente = registro.snapshot.data();
            const item = registro.item;

            const quantidadeAtual = Number(
                ingrediente.quantidade || 0
            );

            const novoCusto = Number(item.custoUnitario || 0);

            transacao.update(
                registro.referencia,
                {
                    quantidade: quantidadeAtual + item.quantidade,
                    custoUnitario: novoCusto,
                    atualizadoEm: serverTimestamp()
                }
            );
        }

        transacao.update(
            referenciaCompra,
            {
                status: "recebida",
                recebidaEm: serverTimestamp(),
                recebidaPor: uidResponsavelGerencia(),
                recebidaPorNome: nomeResponsavelGerencia()
            }
        );

        const referenciaMovimentacao = doc(
            collection(
                db,
                "estabelecimentos",
                uid,
                "movimentacoesEstoque"
            )
        );

        transacao.set(
            referenciaMovimentacao,
            {
                tipo: "recebimento_compra",
                compraId,
                itens: compra.itens,
                total: compra.total || 0,
                funcionarioUid: uidResponsavelGerencia(),
                funcionarioNome: nomeResponsavelGerencia(),
                criadoEm: serverTimestamp()
            }
        );
    });

    await registrarAuditoriaGerencia(
        "compra_recebida",
        `Compra ${compraId} recebida e estoque atualizado.`
    );

    return true;
}


// ======================================================
// 29. REGISTRAR PERDA OU DESPERDICIO
// ======================================================

async function registrarPerdaGerencia(dados) {

    const quantidade = validarNumeroGerencia(
        dados.quantidade,
        "Quantidade"
    );

    if (!dados.ingredienteId || quantidade <= 0) {
        throw new Error("Confira o ingrediente e a quantidade.");
    }

    if (!normalizarTextoGerencia(dados.motivo)) {
        throw new Error("Informe o motivo da perda.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaIngrediente = doc(
        db,
        "estabelecimentos",
        uid,
        "ingredientes",
        dados.ingredienteId
    );

    const referenciaMovimentacao = doc(
        collection(
            db,
            "estabelecimentos",
            uid,
            "movimentacoesEstoque"
        )
    );

    await runTransaction(db, async transacao => {

        const snapshot = await transacao.get(
            referenciaIngrediente
        );

        if (!snapshot.exists()) {
            throw new Error("Ingrediente não encontrado.");
        }

        const ingrediente = snapshot.data();
        const estoqueAtual = Number(ingrediente.quantidade || 0);

        if (estoqueAtual < quantidade) {
            throw new Error("Estoque insuficiente para registrar a perda.");
        }

        transacao.update(
            referenciaIngrediente,
            {
                quantidade: estoqueAtual - quantidade,
                atualizadoEm: serverTimestamp()
            }
        );

        transacao.set(
            referenciaMovimentacao,
            {
                tipo: "perda",
                ingredienteId: dados.ingredienteId,
                ingredienteNome: ingrediente.nome,
                quantidade,
                unidade: ingrediente.unidade,
                motivo: dados.motivo,
                funcionarioUid: uidResponsavelGerencia(),
                funcionarioNome: nomeResponsavelGerencia(),
                criadoEm: serverTimestamp()
            }
        );
    });

    await registrarAuditoriaGerencia(
        "perda_estoque",
        `Perda registrada: ${quantidade} de ${dados.ingredienteId}.`
    );

    return true;
}


// ======================================================
// 30. REGISTRAR VALIDADE E LOTE
// ======================================================

async function registrarLoteGerencia(dados) {

    if (!dados.ingredienteId) {
        throw new Error("Selecione o ingrediente.");
    }

    if (!dados.validade) {
        throw new Error("Informe a data de validade.");
    }

    const resultado = await addDoc(
        caminhoGerencia("lotesEstoque"),
        {
            ingredienteId: dados.ingredienteId,
            quantidade: validarNumeroGerencia(
                dados.quantidade,
                "Quantidade"
            ),
            lote: dados.lote || "",
            validade: dados.validade,
            fornecedorId: dados.fornecedorId || "",
            criadoEm: serverTimestamp()
        }
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// 31. CONSULTAR PRODUTOS PROXIMOS DO VENCIMENTO
// ======================================================

async function consultarValidadesGerencia() {

    const resultado = await getDocs(
        caminhoGerencia("lotesEstoque")
    );

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return resultado.docs
        .map(item => ({
            id: item.id,
            ...item.data()
        }))
        .filter(item => {

            if (!item.validade) return false;

            const validade = new Date(
                `${item.validade}T00:00:00`
            );

            const dias = Math.ceil(
                (validade - hoje) / 86400000
            );

            return dias <= 30;
        })
        .sort((a, b) =>
            String(a.validade).localeCompare(String(b.validade))
        );
}


// ======================================================
// 32. RELATORIO DE VENDAS POR PRODUTO
// ======================================================

async function gerarRelatorioProdutosGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("pedidos"),
            orderBy("criadoEm", "desc"),
            limit(1000)
        )
    );

    const pedidos = resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));

    const vendas = {};

    pedidos
        .filter(pedido =>
            !["cancelado"].includes(pedido.status)
        )
        .forEach(pedido => {

            (pedido.itens || []).forEach(item => {

                const id = item.produtoId || item.id || item.nome;

                if (!vendas[id]) {
                    vendas[id] = {
                        produtoId: id,
                        nome: item.nome || "Produto",
                        quantidade: 0,
                        faturamento: 0
                    };
                }

                vendas[id].quantidade += Number(
                    item.quantidade || 0
                );

                vendas[id].faturamento += Number(
                    item.subtotal || (
                        Number(item.preco || 0) *
                        Number(item.quantidade || 0)
                    )
                );
            });
        });

    return Object.values(vendas).sort(
        (a, b) => b.quantidade - a.quantidade
    );
}


// ======================================================
// 33. RELATORIO DE VENDAS POR FUNCIONARIO
// ======================================================

async function gerarRelatorioFuncionariosGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("pedidos"),
            orderBy("criadoEm", "desc"),
            limit(1000)
        )
    );

    const pedidos = resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));

    const resumo = {};

    pedidos
        .filter(pedido =>
            !["cancelado"].includes(pedido.status)
        )
        .forEach(pedido => {

            const id = pedido.funcionarioUid || "sem-identificacao";

            if (!resumo[id]) {
                resumo[id] = {
                    funcionarioUid: id,
                    nome: pedido.funcionarioNome || "Não identificado",
                    quantidadePedidos: 0,
                    totalVendido: 0
                };
            }

            resumo[id].quantidadePedidos++;

            resumo[id].totalVendido += Number(
                pedido.total || 0
            );
        });

    return Object.values(resumo).sort(
        (a, b) => b.totalVendido - a.totalVendido
    );
}


// ======================================================
// 34. RELATORIO DE CONSUMO DE INGREDIENTES
// ======================================================

async function gerarRelatorioConsumoGerencia() {

    const pedidosSnapshot = await getDocs(
        query(
            caminhoGerencia("pedidos"),
            orderBy("criadoEm", "desc"),
            limit(1000)
        )
    );

    const consumo = {};

    pedidosSnapshot.docs.forEach(documento => {

        const pedido = documento.data();

        if (pedido.status === "cancelado") return;

        (pedido.itens || []).forEach(item => {

            const produto = NeoFoodGerencia.produtos.find(
                produto => produto.id === item.produtoId
            );

            if (!produto) return;

            (produto.fichaTecnica || []).forEach(receita => {

                const quantidade =
                    Number(receita.quantidade || 0) *
                    Number(item.quantidade || 0);

                const id = receita.ingredienteId;

                consumo[id] = (consumo[id] || 0) + quantidade;
            });
        });
    });

    return Object.entries(consumo).map(
        ([ingredienteId, quantidade]) => {

            const ingrediente = NeoFoodGerencia.ingredientes.find(
                item => item.id === ingredienteId
            );

            return {
                ingredienteId,
                nome: ingrediente?.nome || "Ingrediente",
                unidade: ingrediente?.unidade || "",
                quantidade
            };
        }
    );
}


// ======================================================
// 35. CADASTRAR E ATUALIZAR MESAS
// ======================================================

async function cadastrarMesaGerencia(numero, capacidade) {

    const identificacao = normalizarTextoGerencia(numero);

    if (!identificacao) {
        throw new Error("Informe o número ou nome da mesa.");
    }

    const resultado = await addDoc(
        caminhoGerencia("mesas"),
        {
            numero: identificacao,
            capacidade: validarNumeroGerencia(
                capacidade || 0,
                "Capacidade"
            ),
            status: "livre",
            observacao: "",
            ativa: true,
            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        }
    );

    await registrarAuditoriaGerencia(
        "mesa_cadastrada",
        `Mesa ${identificacao} cadastrada.`
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


async function atualizarMesaGerencia(mesaId, dados) {

    if (!mesaId) {
        throw new Error("Mesa não identificada.");
    }

    const permitidos = [
        "numero",
        "capacidade",
        "ativa",
        "observacao"
    ];

    const alteracoes = {};

    permitidos.forEach(campo => {
        if (dados[campo] !== undefined) {
            alteracoes[campo] = dados[campo];
        }
    });

    alteracoes.atualizadoEm = serverTimestamp();

    await updateDoc(
        doc(
            db,
            "estabelecimentos",
            uidEstabelecimentoGerencia(),
            "mesas",
            mesaId
        ),
        alteracoes
    );

    await registrarAuditoriaGerencia(
        "mesa_atualizada",
        `Mesa ${mesaId} atualizada.`
    );

    return true;
}


// ======================================================
// 36. CONFIGURACOES DO RESTAURANTE
// ======================================================

async function salvarConfiguracoesGerencia(dados) {

    const referencia = doc(
        db,
        "estabelecimentos",
        uidEstabelecimentoGerencia(),
        "configuracoes",
        "restaurante"
    );

    const permitidos = [
        "nome",
        "telefone",
        "email",
        "endereco",
        "logoUrl",
        "horarioFuncionamento",
        "taxaEntrega",
        "taxaServico",
        "formasPagamento"
    ];

    const configuracoes = {};

    permitidos.forEach(campo => {

        if (dados[campo] !== undefined) {
            configuracoes[campo] = dados[campo];
        }
    });

    configuracoes.atualizadoEm = serverTimestamp();

    await setDoc(
        referencia,
        configuracoes,
        { merge: true }
    );

    await registrarAuditoriaGerencia(
        "configuracoes_atualizadas",
        "Configurações do restaurante atualizadas."
    );

    return true;
}


// ======================================================
// 37. AUDITORIA DO SISTEMA
// ======================================================

async function registrarAuditoriaGerencia(
    acao,
    descricao
) {

    return await addDoc(
        caminhoGerencia("auditoria"),
        {
            acao,
            descricao,

            funcionarioUid: uidResponsavelGerencia(),
            funcionarioNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()
        }
    );
}


// ======================================================
// 38. HISTORICO DE AUDITORIA
// ======================================================

async function carregarAuditoriaGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("auditoria"),
            orderBy("criadoEm", "desc"),
            limit(300)
        )
    );

    return resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));
}


// ======================================================
// 39. CONSULTAR AVISOS PENDENTES
// ======================================================

async function consultarAvisosGerencia() {

    const nomes = [
        "avisosEstoque",
        "avisosIngredientes",
        "solicitacoesGerencia"
    ];

    const avisos = [];

    for (const nome of nomes) {

        const resultado = await getDocs(
            caminhoGerencia(nome)
        );

        resultado.docs.forEach(documento => {

            const dados = documento.data();

            if (dados.status === "pendente") {
                avisos.push({
                    id: documento.id,
                    colecao: nome,
                    ...dados
                });
            }
        });
    }

    return avisos;
}


// ======================================================
// 40. RESOLVER AVISO
// ======================================================

async function resolverAvisoGerencia(
    nomeColecao,
    avisoId,
    observacao = ""
) {

    const colecoesPermitidas = [
        "avisosEstoque",
        "avisosIngredientes",
        "solicitacoesGerencia"
    ];

    if (!colecoesPermitidas.includes(nomeColecao)) {
        throw new Error("Coleção de aviso inválida.");
    }

    await updateDoc(
        doc(
            db,
            "estabelecimentos",
            uidEstabelecimentoGerencia(),
            nomeColecao,
            avisoId
        ),
        {
            status: "resolvido",
            resolvidoPor: uidResponsavelGerencia(),
            resolvidoPorNome: nomeResponsavelGerencia(),
            observacaoResolucao: observacao,
            resolvidoEm: serverTimestamp()
        }
    );

    await registrarAuditoriaGerencia(
        "aviso_resolvido",
        `Aviso ${avisoId} resolvido.`
    );

    return true;
}


// ======================================================
// 41. FINALIZACAO DA PARTE 3
// ======================================================

console.log(
    "Neo Food - Gerência Parte 3 carregada."
);

// ======================================================
// NEO FOOD - GERENCIA
// PARTE 4 - CONTROLE DE CAIXA
// ABERTURA, SUPRIMENTO, SANGRIA E FECHAMENTO
// ======================================================


// ======================================================
// 42. REFERENCIA DO CAIXA ATUAL
// ======================================================

function referenciaCaixaAtualGerencia() {

    return doc(
        db,
        "estabelecimentos",
        uidEstabelecimentoGerencia(),
        "caixa",
        "caixaAtual"
    );
}


// ======================================================
// 43. ABRIR CAIXA
// ======================================================

async function abrirCaixaGerencia(valorInicial, observacao = "") {

    const valor = validarNumeroGerencia(
        valorInicial,
        "Valor inicial"
    );

    const referencia = referenciaCaixaAtualGerencia();

    await runTransaction(db, async transacao => {

        const snapshot = await transacao.get(referencia);

        if (snapshot.exists() && snapshot.data().status === "aberto") {
            throw new Error("Já existe um caixa aberto.");
        }

        transacao.set(referencia, {

            status: "aberto",
            valorInicial: valor,

            totalEntradas: 0,
            totalSaidas: 0,

            observacao,

            abertoPor: uidResponsavelGerencia(),
            abertoPorNome: nomeResponsavelGerencia(),

            abertoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()

        });
    });

    await registrarAuditoriaGerencia(
        "caixa_aberto",
        `Caixa aberto com ${moedaGerencia(valor)}.`
    );

    return true;
}


// ======================================================
// 44. REGISTRAR MOVIMENTACAO DO CAIXA
// ======================================================

async function movimentarCaixaGerencia(
    tipo,
    valor,
    descricao,
    formaPagamento = "dinheiro"
) {

    const tiposPermitidos = [
        "suprimento",
        "sangria"
    ];

    if (!tiposPermitidos.includes(tipo)) {
        throw new Error("Tipo de movimentação inválido.");
    }

    const quantia = validarNumeroGerencia(
        valor,
        "Valor"
    );

    if (quantia <= 0) {
        throw new Error("O valor precisa ser maior que zero.");
    }

    if (!normalizarTextoGerencia(descricao)) {
        throw new Error("Informe a descrição.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaCaixa = referenciaCaixaAtualGerencia();

    const referenciaMovimento = doc(
        collection(
            db,
            "estabelecimentos",
            uid,
            "movimentacoesCaixa"
        )
    );

    await runTransaction(db, async transacao => {

        const snapshot = await transacao.get(referenciaCaixa);

        if (!snapshot.exists() || snapshot.data().status !== "aberto") {
            throw new Error("Não existe um caixa aberto.");
        }

        const caixa = snapshot.data();

        if (tipo === "sangria") {

            const saldoDisponivel =
                Number(caixa.valorInicial || 0) +
                Number(caixa.totalEntradas || 0) -
                Number(caixa.totalSaidas || 0);

            if (saldoDisponivel < quantia) {
                throw new Error("Saldo insuficiente para esta sangria.");
            }
        }

        const campo = tipo === "suprimento"
            ? "totalEntradas"
            : "totalSaidas";

        transacao.update(referenciaCaixa, {

            [campo]: Number(caixa[campo] || 0) + quantia,

            atualizadoEm: serverTimestamp()

        });

        transacao.set(referenciaMovimento, {

            tipo,
            valor: quantia,
            descricao,
            formaPagamento,

            funcionarioUid: uidResponsavelGerencia(),
            funcionarioNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()

        });
    });

    await registrarAuditoriaGerencia(
        `caixa_${tipo}`,
        `${tipo}: ${moedaGerencia(quantia)} - ${descricao}`
    );

    return true;
}


// ======================================================
// 45. CONSULTAR CAIXA ATUAL
// ======================================================

async function consultarCaixaGerencia() {

    const snapshot = await getDoc(
        referenciaCaixaAtualGerencia()
    );

    if (!snapshot.exists()) {
        return null;
    }

    const caixa = snapshot.data();

    return {

        ...caixa,

        saldoCalculado:
            Number(caixa.valorInicial || 0) +
            Number(caixa.totalEntradas || 0) -
            Number(caixa.totalSaidas || 0)

    };
}


// ======================================================
// 46. FECHAR CAIXA
// ======================================================

async function fecharCaixaGerencia(valorContado, observacao = "") {

    const valor = validarNumeroGerencia(
        valorContado,
        "Valor contado"
    );

    const referencia = referenciaCaixaAtualGerencia();

    let fechamento = null;

    await runTransaction(db, async transacao => {

        const snapshot = await transacao.get(referencia);

        if (!snapshot.exists() || snapshot.data().status !== "aberto") {
            throw new Error("Não existe um caixa aberto.");
        }

        const caixa = snapshot.data();

        const saldoEsperado =
            Number(caixa.valorInicial || 0) +
            Number(caixa.totalEntradas || 0) -
            Number(caixa.totalSaidas || 0);

        fechamento = {

            status: "fechado",

            valorEsperado: saldoEsperado,
            valorContado: valor,

            diferenca: valor - saldoEsperado,

            observacao,

            fechadoPor: uidResponsavelGerencia(),
            fechadoPorNome: nomeResponsavelGerencia(),

            fechadoEm: serverTimestamp()

        };

        transacao.update(referencia, fechamento);

        const referenciaHistorico = doc(
            collection(
                db,
                "estabelecimentos",
                uidEstabelecimentoGerencia(),
                "historicoCaixa"
            )
        );

        transacao.set(referenciaHistorico, {

            ...caixa,
            ...fechamento

        });
    });

    await registrarAuditoriaGerencia(
        "caixa_fechado",
        `Caixa fechado. Esperado: ${moedaGerencia(fechamento.valorEsperado)}. Contado: ${moedaGerencia(valor)}. Diferença: ${moedaGerencia(fechamento.diferenca)}.`
    );

    return fechamento;
}


// ======================================================
// 47. HISTORICO DE CAIXAS
// ======================================================

async function carregarHistoricoCaixaGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("historicoCaixa"),
            orderBy("fechadoEm", "desc"),
            limit(300)
        )
    );

    return resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));
}


// ======================================================
// 48. HISTORICO DE MOVIMENTACOES
// ======================================================

async function carregarMovimentacoesCaixaGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("movimentacoesCaixa"),
            orderBy("criadoEm", "desc"),
            limit(500)
        )
    );

    return resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));
}


// ======================================================
// FIM DA PARTE 4
// ======================================================

console.log("Neo Food - Controle de caixa carregado.");


// ======================================================
// NEO FOOD - INTERFACE FUNCIONAL DO CAIXA
// ======================================================

let historicoCaixaTela = [];
let movimentacoesCaixaTela = [];
let processandoCaixaTela = false;

function escaparHTMLCaixa(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function dataCaixaTela(valor) {
    if (!valor) return "Data não informada";

    const data = valor.toDate
        ? valor.toDate()
        : new Date(valor);

    if (Number.isNaN(data.getTime())) {
        return "Data não informada";
    }

    return data.toLocaleString("pt-BR");
}

async function atualizarPainelCaixaNeoFood() {
    const area = document.getElementById("neo-food-caixa");

    if (!area) return;

    area.innerHTML = `
        <div class="mensagem-vazia">
            <i data-lucide="loader-circle"></i>
            <p>Carregando informações do caixa...</p>
        </div>
    `;

    lucide?.createIcons?.();

    try {
        const [caixa, historico, movimentacoes] = await Promise.all([
            consultarCaixaGerencia(),
            carregarHistoricoCaixaGerencia(),
            carregarMovimentacoesCaixaGerencia()
        ]);

        historicoCaixaTela = historico || [];
        movimentacoesCaixaTela = movimentacoes || [];

        renderizarPainelCaixaNeoFood(caixa);

    } catch (erro) {
        console.error("Erro ao carregar caixa:", erro);

        area.innerHTML = `
            <div class="mensagem-vazia">
                <i data-lucide="alert-circle"></i>
                <h3>Não foi possível carregar o caixa</h3>
                <p>${escaparHTMLCaixa(erro.message)}</p>
                <button type="button" data-caixa-acao="atualizar">
                    Tentar novamente
                </button>
            </div>
        `;

        lucide?.createIcons?.();
    }
}


function renderizarPainelCaixaNeoFood(caixa) {
    const area = document.getElementById("neo-food-caixa");

    if (!area) return;

    const aberto = caixa?.status === "aberto";

    const inicial = Number(caixa?.valorInicial || 0);
    const entradas = Number(caixa?.totalEntradas || 0);
    const saidas = Number(caixa?.totalSaidas || 0);
    const saldo = inicial + entradas - saidas;

    const formatar = valor => moedaGerencia(valor);

    const movimentosHTML = movimentacoesCaixaTela.length
        ? movimentacoesCaixaTela.map(item => `
            <tr>
                <td>${escaparHTMLCaixa(dataCaixaTela(item.criadoEm))}</td>
                <td>${escaparHTMLCaixa(item.tipo)}</td>
                <td>${escaparHTMLCaixa(item.descricao)}</td>
                <td>${escaparHTMLCaixa(item.funcionarioNome)}</td>
                <td>${formatar(item.valor)}</td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5">Nenhuma movimentação registrada.</td>
            </tr>
        `;

    const historicoHTML = historicoCaixaTela.length
        ? historicoCaixaTela.map(item => `
            <tr>
                <td>${escaparHTMLCaixa(dataCaixaTela(item.fechadoEm))}</td>
                <td>${formatar(item.valorInicial)}</td>
                <td>${formatar(item.valorEsperado)}</td>
                <td>${formatar(item.valorContado)}</td>
                <td>${formatar(item.diferenca)}</td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5">Nenhum fechamento registrado.</td>
            </tr>
        `;

    area.innerHTML = `
        <div class="caixa-painel">

            <div class="caixa-status">
                <div>
                    <span class="etiqueta-modulo">SITUAÇÃO DO CAIXA</span>
                    <h3>
                        ${aberto ? "Caixa aberto" : "Caixa fechado"}
                    </h3>
                </div>

                <span class="caixa-badge ${aberto ? "aberto" : "fechado"}">
                    <i data-lucide="${aberto ? "check-circle" : "lock"}"></i>
                    ${aberto ? "Em operação" : "Encerrado"}
                </span>
            </div>

            <div class="grade-indicadores">

                <article class="card-indicador">
                    <i data-lucide="wallet" class="indicador-icone"></i>
                    <div>
                        <p>Saldo disponível</p>
                        <strong>${formatar(saldo)}</strong>
                    </div>
                </article>

                <article class="card-indicador">
                    <i data-lucide="trending-up" class="indicador-icone"></i>
                    <div>
                        <p>Total de entradas</p>
                        <strong>${formatar(entradas)}</strong>
                    </div>
                </article>

                <article class="card-indicador">
                    <i data-lucide="trending-down" class="indicador-icone"></i>
                    <div>
                        <p>Total de saídas</p>
                        <strong>${formatar(saidas)}</strong>
                    </div>
                </article>

            </div>

            ${
                aberto
                ? `
                    <div class="caixa-formularios">

                        <form id="form-caixa-movimento">
                            <h3>
                                <i data-lucide="arrow-left-right"></i>
                                Nova movimentação
                            </h3>

                            <label for="caixa-tipo">Tipo de movimentação</label>
                            <select id="caixa-tipo" required>
                                <option value="suprimento">Suprimento (entrada)</option>
                                <option value="sangria">Sangria (saída)</option>
                            </select>

                            <label for="caixa-valor">Valor (R$)</label>
                            <input id="caixa-valor" type="number"
                                min="0.01" step="0.01" required>

                            <label for="caixa-descricao">Descrição</label>
                            <input id="caixa-descricao" type="text"
                                maxlength="200" required>

                            <label for="caixa-forma-pagamento">Forma de pagamento</label>
                            <select id="caixa-forma-pagamento">
                                <option value="dinheiro">Dinheiro</option>
                                <option value="pix">Pix</option>
                                <option value="cartao">Cartão</option>
                                <option value="outro">Outro</option>
                            </select>

                            <button type="submit">
                                <i data-lucide="plus-circle"></i>
                                Registrar movimentação
                            </button>
                        </form>

                        <form id="form-caixa-fechamento">
                            <h3>
                                <i data-lucide="lock"></i>
                                Fechar caixa
                            </h3>

                            <p>Saldo esperado: <strong>${formatar(saldo)}</strong></p>

                            <label for="caixa-valor-contado">Valor contado (R$)</label>
                            <input id="caixa-valor-contado" type="number"
                                min="0" step="0.01" required>

                            <label for="caixa-observacao-fechamento">Observação</label>
                            <input id="caixa-observacao-fechamento"
                                type="text" maxlength="300">

                            <button type="submit" class="btn-caixa-fechar">
                                <i data-lucide="lock-keyhole"></i>
                                Confirmar fechamento
                            </button>
                        </form>

                    </div>
                `
                : `
                    <form id="form-caixa-abertura" class="caixa-abertura">
                        <h3>
                            <i data-lucide="unlock"></i>
                            Abrir novo caixa
                        </h3>

                        <p>Informe o valor disponível no início da operação.</p>

                        <label for="caixa-valor-inicial">Valor inicial (R$)</label>
                        <input id="caixa-valor-inicial" type="number"
                            min="0" step="0.01" required>

                        <label for="caixa-observacao-abertura">Observação</label>
                        <input id="caixa-observacao-abertura"
                            type="text" maxlength="300">

                        <button type="submit">
                            <i data-lucide="unlock"></i>
                            Abrir caixa
                        </button>
                    </form>
                `
            }

            <div class="caixa-tabela">
                <h3>
                    <i data-lucide="history"></i>
                    Movimentações recentes
                </h3>

                <div class="tabela-responsiva">
                    <table>
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Tipo</th>
                                <th>Descrição</th>
                                <th>Responsável</th>
                                <th>Valor</th>
                            </tr>
                        </thead>
                        <tbody>${movimentosHTML}</tbody>
                    </table>
                </div>
            </div>

            <div class="caixa-tabela">
                <h3>
                    <i data-lucide="archive"></i>
                    Histórico de fechamentos
                </h3>

                <div class="tabela-responsiva">
                    <table>
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Valor inicial</th>
                                <th>Esperado</th>
                                <th>Contado</th>
                                <th>Diferença</th>
                            </tr>
                        </thead>
                        <tbody>${historicoHTML}</tbody>
                    </table>
                </div>
            </div>

        </div>
    `;

    const saldoTopo = document.getElementById("caixa-saldo");
    const entradasTopo = document.getElementById("caixa-entradas");
    const saidasTopo = document.getElementById("caixa-saidas");

    if (saldoTopo) saldoTopo.textContent = formatar(saldo);
    if (entradasTopo) entradasTopo.textContent = formatar(entradas);
    if (saidasTopo) saidasTopo.textContent = formatar(saidas);

    lucide?.createIcons?.();
}


// ======================================================
// EVENTOS DOS FORMULÁRIOS DO CAIXA
// ======================================================

document.addEventListener("submit", async evento => {
    const formulario = evento.target;

    if (![
        "form-caixa-abertura",
        "form-caixa-movimento",
        "form-caixa-fechamento"
    ].includes(formulario.id)) return;

    evento.preventDefault();

    if (processandoCaixaTela) return;

    processandoCaixaTela = true;

    const botao = formulario.querySelector(
        'button[type="submit"]'
    );

    if (botao) botao.disabled = true;

    try {
        if (formulario.id === "form-caixa-abertura") {
            const valor = document.getElementById(
                "caixa-valor-inicial"
            ).value;

            const observacao = document.getElementById(
                "caixa-observacao-abertura"
            ).value.trim();

            await abrirCaixaGerencia(valor, observacao);

            alert("Caixa aberto com sucesso!");
        }

        if (formulario.id === "form-caixa-movimento") {
            const tipo = document.getElementById("caixa-tipo").value;
            const valor = document.getElementById("caixa-valor").value;
            const descricao = document.getElementById("caixa-descricao").value.trim();
            const forma = document.getElementById("caixa-forma-pagamento").value;

            await movimentarCaixaGerencia(
                tipo,
                valor,
                descricao,
                forma
            );

            alert("Movimentação registrada com sucesso!");
        }

        if (formulario.id === "form-caixa-fechamento") {
            const valor = document.getElementById(
                "caixa-valor-contado"
            ).value;

            const observacao = document.getElementById(
                "caixa-observacao-fechamento"
            ).value.trim();

            if (!confirm("Confirma o fechamento deste caixa?")) {
                return;
            }

            const resultado = await fecharCaixaGerencia(
                valor,
                observacao
            );

            alert(
                "Caixa fechado!\n" +
                "Valor esperado: " + moedaGerencia(resultado.valorEsperado) + "\n" +
                "Valor contado: " + moedaGerencia(resultado.valorContado) + "\n" +
                "Diferença: " + moedaGerencia(resultado.diferenca)
            );
        }

        await atualizarPainelCaixaNeoFood();

    } catch (erro) {
        console.error("Erro na operação do caixa:", erro);
        alert(erro.message || "Não foi possível concluir a operação.");

    } finally {
        processandoCaixaTela = false;
    }
});


// Atualizar painel manualmente
document.addEventListener("click", evento => {
    const botao = evento.target.closest(
        '[data-caixa-acao="atualizar"]'
    );

    if (botao) atualizarPainelCaixaNeoFood();
});


// Inicializar após autenticação
document.addEventListener(
    "neofood:autenticado",
    atualizarPainelCaixaNeoFood
);

document.addEventListener(
    "neofood:desconectado",
    () => {
        historicoCaixaTela = [];
        movimentacoesCaixaTela = [];
    }
);

console.log("Neo Food - Interface funcional do Caixa carregada.");


/* =====================================================
   NEO FOOD - MODULO ESTOQUE
   CADASTRO, ENTRADAS, SAIDAS E ALERTAS
===================================================== */

let processandoEstoqueTela = false;

function escaparHTMLEstoque(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

function formatarQuantidadeEstoque(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        maximumFractionDigits: 3
    });
}

function classificarEstoqueIngrediente(ingrediente) {
    const quantidade = Number(ingrediente.quantidade || 0);
    const minimo = Number(ingrediente.estoqueMinimo || 0);

    if (quantidade <= 0) return "zerado";
    if (quantidade <= minimo) return "baixo";
    return "normal";
}

function atualizarPainelEstoqueNeoFood() {
    const area = document.getElementById("neo-food-estoque");

    if (!area) return;

    renderizarPainelEstoqueNeoFood();
}

function renderizarPainelEstoqueNeoFood() {
    const area = document.getElementById("neo-food-estoque");

    if (!area) return;

    const ingredientes = NeoFoodGerencia.ingredientes || [];
    const produtos = NeoFoodGerencia.produtos || [];

    const ativos = ingredientes.filter(item => item.ativo !== false);

    const estoqueBaixo = ativos.filter(item =>
        classificarEstoqueIngrediente(item) === "baixo"
    );

    const estoqueZerado = ativos.filter(item =>
        classificarEstoqueIngrediente(item) === "zerado"
    );

    area.innerHTML = `
        <div class="estoque-painel">

            <div class="estoque-cabecalho">
                <div>
                    <h2>Controle de estoque</h2>
                    <p>Acompanhe ingredientes, entradas e saídas.</p>
                </div>

                <button type="button"
                    class="botao-secundario"
                    data-estoque-acao="atualizar">
                    <i data-lucide="refresh-cw"></i>
                    Atualizar
                </button>
            </div>

            <div class="estoque-indicadores">

                <article class="estoque-indicador">
                    <i data-lucide="package"></i>
                    <span>Ingredientes cadastrados</span>
                    <strong>${ativos.length}</strong>
                </article>

                <article class="estoque-indicador">
                    <i data-lucide="alert-triangle"></i>
                    <span>Estoque baixo</span>
                    <strong>${estoqueBaixo.length}</strong>
                </article>

                <article class="estoque-indicador">
                    <i data-lucide="package-x"></i>
                    <span>Estoque zerado</span>
                    <strong>${estoqueZerado.length}</strong>
                </article>

                <article class="estoque-indicador">
                    <i data-lucide="utensils"></i>
                    <span>Produtos cadastrados</span>
                    <strong>${produtos.filter(item => item.ativo !== false).length}</strong>
                </article>

            </div>

            <div class="estoque-bloco">

                <div class="estoque-titulo">
                    <div>
                        <h3>Cadastrar ingrediente</h3>
                        <p>Adicione um novo item ao estoque.</p>
                    </div>
                    <i data-lucide="plus-circle"></i>
                </div>

                <form id="form-cadastrar-ingrediente" class="estoque-formulario">

                    <label>
                        Nome do ingrediente
                        <input name="nome" type="text"
                            placeholder="Ex.: Carne bovina"
                            required>
                    </label>

                    <label>
                        Unidade
                        <select name="unidade" required>
                            <option value="kg">Quilograma (kg)</option>
                            <option value="g">Grama (g)</option>
                            <option value="l">Litro (l)</option>
                            <option value="ml">Mililitro (ml)</option>
                            <option value="un">Unidade (un)</option>
                        </select>
                    </label>

                    <label>
                        Quantidade inicial
                        <input name="quantidade" type="number"
                            min="0" step="0.001" value="0" required>
                    </label>

                    <label>
                        Estoque mínimo
                        <input name="estoqueMinimo" type="number"
                            min="0" step="0.001" value="0" required>
                    </label>

                    <label>
                        Custo unitário (R$)
                        <input name="custoUnitario" type="number"
                            min="0" step="0.01" value="0">
                    </label>

                    <button type="submit" class="botao-primario">
                        <i data-lucide="save"></i>
                        Cadastrar ingrediente
                    </button>

                </form>

            </div>

            <div class="estoque-bloco">

                <div class="estoque-titulo">
                    <div>
                        <h3>Ingredientes cadastrados</h3>
                        <p>Consulte o saldo e faça movimentações.</p>
                    </div>
                    <i data-lucide="clipboard-list"></i>
                </div>

                ${
                    ativos.length
                    ? `
                        <div class="estoque-lista">

                            ${ativos.map(ingrediente => {
                                const situacao = classificarEstoqueIngrediente(ingrediente);

                                const status = situacao === "zerado"
                                    ? "Sem estoque"
                                    : situacao === "baixo"
                                        ? "Estoque baixo"
                                        : "Estoque normal";

                                return `
                                    <article class="estoque-item">

                                        <div class="estoque-item-info">
                                            <strong>${escaparHTMLEstoque(ingrediente.nome)}</strong>
                                            <span>
                                                Mínimo:
                                                ${formatarQuantidadeEstoque(ingrediente.estoqueMinimo)}
                                                ${escaparHTMLEstoque(ingrediente.unidade)}
                                            </span>
                                        </div>

                                        <div class="estoque-item-saldo">
                                            <strong>
                                                ${formatarQuantidadeEstoque(ingrediente.quantidade)}
                                                ${escaparHTMLEstoque(ingrediente.unidade)}
                                            </strong>
                                            <span class="estoque-status ${situacao}">
                                                ${status}
                                            </span>
                                        </div>

                                        <form class="estoque-movimento"
                                            data-estoque-form="movimento"
                                            data-ingrediente-id="${escaparHTMLEstoque(ingrediente.id)}">

                                            <input name="quantidade"
                                                type="number"
                                                min="0.001"
                                                step="0.001"
                                                placeholder="Quantidade"
                                                required>

                                            <input name="motivo"
                                                type="text"
                                                placeholder="Motivo da movimentação"
                                                required>

                                            <button type="submit"
                                                data-tipo="entrada"
                                                title="Registrar entrada">
                                                <i data-lucide="plus"></i>
                                                Entrada
                                            </button>

                                            <button type="submit"
                                                data-tipo="saida"
                                                title="Registrar saída">
                                                <i data-lucide="minus"></i>
                                                Saída
                                            </button>

                                        </form>

                                    </article>
                                `;
                            }).join("")}

                        </div>
                    `
                    : `
                        <div class="estoque-vazio">
                            <i data-lucide="package-open"></i>
                            <p>Nenhum ingrediente cadastrado ainda.</p>
                        </div>
                    `
                }

            </div>

            <div class="estoque-bloco">
                <div class="estoque-titulo">
                    <div>
                        <h3>Produtos com controle de estoque</h3>
                        <p>Produtos que possuem ficha técnica cadastrada.</p>
                    </div>
                    <i data-lucide="chef-hat"></i>
                </div>

                ${
                    produtos.filter(item =>
                        item.ativo !== false && item.controlaEstoque
                    ).length
                    ? `
                        <div class="estoque-produtos">
                            ${produtos
                                .filter(item => item.ativo !== false && item.controlaEstoque)
                                .map(produto => `
                                    <div class="estoque-produto">
                                        <div>
                                            <strong>${escaparHTMLEstoque(produto.nome)}</strong>
                                            <span>
                                                ${(produto.fichaTecnica || []).length}
                                                ingrediente(s) na ficha técnica
                                            </span>
                                        </div>
                                        <span class="estoque-status normal">Controlado</span>
                                    </div>
                                `).join("")}
                        </div>
                    `
                    : `
                        <div class="estoque-vazio">
                            <i data-lucide="clipboard-list"></i>
                            <p>Nenhum produto com controle de estoque configurado.</p>
                        </div>
                    `
                }
            </div>

        </div>
    `;

    window.lucide?.createIcons?.();
}


// CADASTRO DE INGREDIENTE
document.addEventListener("submit", async evento => {
    const formulario = evento.target.closest("#form-cadastrar-ingrediente");

    if (formulario) {
        evento.preventDefault();

        if (processandoEstoqueTela) return;

        const dados = Object.fromEntries(new FormData(formulario));

        try {
            processandoEstoqueTela = true;

            await cadastrarIngredienteGerencia(dados);

            alert("Ingrediente cadastrado com sucesso!");
            formulario.reset();

            atualizarPainelEstoqueNeoFood();

        } catch (erro) {
            console.error("Erro ao cadastrar ingrediente:", erro);
            alert(erro.message || "Não foi possível cadastrar o ingrediente.");

        } finally {
            processandoEstoqueTela = false;
        }

        return;
    }

    // ENTRADA OU SAÍDA DE ESTOQUE
    const movimento = evento.target.closest(
        '[data-estoque-form="movimento"]'
    );

    if (!movimento) return;

    evento.preventDefault();

    if (processandoEstoqueTela) return;

    const botao = evento.submitter;
    const tipo = botao?.dataset.tipo;

    if (!["entrada", "saida"].includes(tipo)) return;

    const ingredienteId = movimento.dataset.ingredienteId;
    const dados = Object.fromEntries(new FormData(movimento));

    try {
        processandoEstoqueTela = true;

        if (tipo === "entrada") {
            await registrarEntradaEstoqueGerencia(
                ingredienteId,
                dados.quantidade,
                dados.motivo
            );
        } else {
            await registrarSaidaEstoqueGerencia(
                ingredienteId,
                dados.quantidade,
                dados.motivo
            );
        }

        alert(
            tipo === "entrada"
                ? "Entrada registrada com sucesso!"
                : "Saída registrada com sucesso!"
        );

        atualizarPainelEstoqueNeoFood();

    } catch (erro) {
        console.error("Erro na movimentação do estoque:", erro);
        alert(erro.message || "Não foi possível registrar a movimentação.");

    } finally {
        processandoEstoqueTela = false;
    }
});


// BOTÃO ATUALIZAR
document.addEventListener("click", evento => {
    const botao = evento.target.closest(
        '[data-estoque-acao="atualizar"]'
    );

    if (botao) {
        atualizarPainelEstoqueNeoFood();
    }
});


// ATUALIZAÇÃO AUTOMÁTICA QUANDO O FIREBASE MUDAR
document.addEventListener("neofood:gerencia-atualizada", () => {
    atualizarPainelEstoqueNeoFood();
});

document.addEventListener("neofood:autenticado", () => {
    atualizarPainelEstoqueNeoFood();
});

document.addEventListener("neofood:desconectado", () => {
    const area = document.getElementById("neo-food-estoque");

    if (area) area.innerHTML = "";

    processandoEstoqueTela = false;
});

console.log("Neo Food - módulo de Estoque carregado.");

// ESTOQUE AUTOMATICO INTEGRADO AOS PEDIDOS



// ======================================================
// 49. CALCULAR INGREDIENTES NECESSARIOS
// ======================================================

function calcularConsumoPedidoGerencia(itens, produtos) {

    const consumo = {};

    for (const item of itens || []) {

        const produtoId = item.produtoId || item.id;

        const produto = produtos.find(
            p => p.id === produtoId
        );

        if (!produto) {
            throw new Error(
                `Produto não encontrado: ${item.nome || produtoId}`
            );
        }

        if (!produto.controlaEstoque) continue;

        if (!Array.isArray(produto.fichaTecnica) ||
            !produto.fichaTecnica.length) {

            throw new Error(
                `O produto ${produto.nome} precisa de uma ficha técnica.`
            );
        }

        const quantidadeVendida = Number(item.quantidade || 0);

        if (!Number.isFinite(quantidadeVendida) ||
            quantidadeVendida <= 0) {

            throw new Error(
                `Quantidade inválida no produto ${produto.nome}.`
            );
        }

        for (const receita of produto.fichaTecnica) {

            const ingredienteId = receita.ingredienteId;
            const quantidadeReceita = Number(receita.quantidade || 0);

            if (!ingredienteId ||
                !Number.isFinite(quantidadeReceita) ||
                quantidadeReceita <= 0) {

                throw new Error(
                    `Ficha técnica inválida do produto ${produto.nome}.`
                );
            }

            consumo[ingredienteId] =
                (consumo[ingredienteId] || 0) +
                quantidadeReceita * quantidadeVendida;
        }
    }

    return Object.entries(consumo).map(
        ([ingredienteId, quantidade]) => ({
            ingredienteId,
            quantidade
        })
    );
}


// ======================================================
// 50. REGISTRAR PEDIDO E BAIXAR ESTOQUE NA MESMA TRANSACAO
// ======================================================

// IMPORTANTE:
// operationId deve ser criado uma única vez para cada tentativa
// lógica de venda e reutilizado caso a operação seja repetida.
// Não gere um novo operationId ao tentar novamente o mesmo pedido.

async function registrarPedidoComBaixaEstoqueGerencia(
    pedido,
    operationId
) {

    if (!pedido || !Array.isArray(pedido.itens) ||
        !pedido.itens.length) {

        throw new Error("O pedido precisa ter produtos.");
    }

    if (!operationId) {
        throw new Error("Identificador único da operação não informado.");
    }

    const uid = uidEstabelecimentoGerencia();

    if (!uid) {
        throw new Error("Estabelecimento não identificado.");
    }

    const referenciaPedido = doc(
        db,
        "estabelecimentos",
        uid,
        "pedidos",
        operationId
    );

    const produtos = NeoFoodGerencia.produtos;

    const consumo = calcularConsumoPedidoGerencia(
        pedido.itens,
        produtos
    );

    const referenciasIngredientes = consumo.map(item => ({
        ...item,
        referencia: doc(
            db,
            "estabelecimentos",
            uid,
            "ingredientes",
            item.ingredienteId
        )
    }));

    const referenciasMovimentos = referenciasIngredientes.map(
        () => doc(
            collection(
                db,
                "estabelecimentos",
                uid,
                "movimentacoesEstoque"
            )
        )
    );

    let pedidoJaExistia = false;

    await runTransaction(db, async transacao => {

        // Todas as leituras acontecem antes das gravações.

        const pedidoSnapshot = await transacao.get(
            referenciaPedido
        );

        if (pedidoSnapshot.exists()) {
            pedidoJaExistia = true;
            return;
        }

        const snapshotsIngredientes = [];

        for (const registro of referenciasIngredientes) {

            const snapshot = await transacao.get(
                registro.referencia
            );

            if (!snapshot.exists()) {
                throw new Error(
                    `Ingrediente não encontrado: ${registro.ingredienteId}`
                );
            }

            snapshotsIngredientes.push({
                registro,
                snapshot
            });
        }

        // Conferência de estoque antes de qualquer gravação.

        for (const registro of snapshotsIngredientes) {

            const ingrediente = registro.snapshot.data();

            const atual = Number(ingrediente.quantidade || 0);

            if (atual < registro.registro.quantidade) {

                throw new Error(
                    `Estoque insuficiente de ${ingrediente.nome}. ` +
                    `Disponível: ${atual}; necessário: ${registro.registro.quantidade}.`
                );
            }
        }

        // Grava o pedido.

        transacao.set(referenciaPedido, {
            ...pedido,

            pedidoId: operationId,

           estoqueBaixado: true,

consumoEstoque: consumo,

estoqueEstornado: false,

estoqueBaixadoEm: serverTimestamp(),

            estoqueBaixadoPor: uidResponsavelGerencia(),

            criadoEm: pedido.criadoEm || serverTimestamp(),

            atualizadoEm: serverTimestamp()
        });

        // Atualiza os ingredientes e cria o histórico.

        snapshotsIngredientes.forEach((registro, indice) => {

            const ingrediente = registro.snapshot.data();

            const quantidade = registro.registro.quantidade;

            const estoqueAtual = Number(
                ingrediente.quantidade || 0
            );

            transacao.update(
                registro.registro.referencia,
                {
                    quantidade: estoqueAtual - quantidade,
                    atualizadoEm: serverTimestamp()
                }
            );

            transacao.set(
                referenciasMovimentos[indice],
                {
                    tipo: "saida_venda",

                    pedidoId: operationId,

                    ingredienteId: registro.registro.ingredienteId,

                    ingredienteNome: ingrediente.nome,

                    quantidade,

                    unidade: ingrediente.unidade,

                    funcionarioUid: uidResponsavelGerencia(),

                    funcionarioNome: nomeResponsavelGerencia(),

                    criadoEm: serverTimestamp()
                }
            );
        });
    });

    if (pedidoJaExistia) {
        return {
            sucesso: true,
            duplicado: true,
            id: operationId
        };
    }

    return {
        sucesso: true,
        duplicado: false,
        id: operationId,
        ingredientesBaixados: consumo.length
    };
}


// ======================================================
// 51. CONSULTAR ESTOQUE ABAIXO DO MINIMO
// ======================================================

function consultarEstoqueBaixoGerencia() {

    return NeoFoodGerencia.ingredientes.filter(
        ingrediente => {

            const atual = Number(
                ingrediente.quantidade || 0
            );

            const minimo = Number(
                ingrediente.estoqueMinimo || 0
            );

            return atual <= minimo;
        }
    );
}


// ======================================================
// 52. CONSULTAR ESTOQUE DE UM INGREDIENTE
// ======================================================

function consultarIngredienteGerencia(ingredienteId) {

    return NeoFoodGerencia.ingredientes.find(
        ingrediente => ingrediente.id === ingredienteId
    ) || null;
}


// ======================================================
// 53. CONFERIR FICHAS TECNICAS INCOMPLETAS
// ======================================================

function verificarFichasTecnicasGerencia() {

    return NeoFoodGerencia.produtos
        .filter(produto => produto.ativo !== false)
        .filter(produto =>
            produto.controlaEstoque &&
            (
                !Array.isArray(produto.fichaTecnica) ||
                produto.fichaTecnica.length === 0
            )
        )
        .map(produto => ({
            produtoId: produto.id,
            nome: produto.nome,
            problema: "Ficha técnica não cadastrada"
        }));
}


// ======================================================
// 54. RESUMO DE ESTOQUE
// ======================================================

function gerarResumoEstoqueGerencia() {

    const ingredientes = NeoFoodGerencia.ingredientes;

    const baixo = consultarEstoqueBaixoGerencia();

    const fichasIncompletas =
        verificarFichasTecnicasGerencia();

    return {

        totalIngredientes: ingredientes.length,

        ingredientesComEstoqueBaixo: baixo.length,

        fichasTecnicasIncompletas:
            fichasIncompletas.length,

        quantidadeTotalCadastrada:
            ingredientes.reduce(
                (total, item) =>
                    total + Number(item.quantidade || 0),
                0
            ),

        estoqueBaixo: baixo,

        produtosSemFicha: fichasIncompletas
    };
}


// ======================================================
// FIM DA PARTE 5
// ======================================================

console.log(
    "Neo Food - Estoque automático preparado."
);

// ======================================================
// NEO FOOD - PARTE 6
// CANCELAMENTO, ESTORNO E DEVOLUCAO DE ESTOQUE
// ======================================================


// ======================================================
// 55. CANCELAR PEDIDO E ESTORNAR INGREDIENTES
// ======================================================

async function cancelarPedidoGerencia(
    pedidoId,
    motivo
) {

    if (!pedidoId) {
        throw new Error("Pedido não identificado.");
    }

    if (!normalizarTextoGerencia(motivo)) {
        throw new Error("Informe o motivo do cancelamento.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaPedido = doc(
        db,
        "estabelecimentos",
        uid,
        "pedidos",
        pedidoId
    );

    const referenciaAuditoria = doc(
        collection(
            db,
            "estabelecimentos",
            uid,
            "auditoria"
        )
    );

    let resultadoCancelamento = null;

    await runTransaction(db, async transacao => {

        // PRIMEIRO: LEITURAS

        const pedidoSnapshot = await transacao.get(
            referenciaPedido
        );

        if (!pedidoSnapshot.exists()) {
            throw new Error("Pedido não encontrado.");
        }

        const pedido = pedidoSnapshot.data();

        if (pedido.status === "cancelado") {
            resultadoCancelamento = {
                jaCancelado: true
            };
            return;
        }

        if (pedido.status === "finalizado") {
            throw new Error(
                "Pedido finalizado. Utilize o procedimento de estorno."
            );
        }

        const consumo = Array.isArray(pedido.consumoEstoque)
            ? pedido.consumoEstoque
            : [];

        const deveEstornar =
            pedido.estoqueBaixado === true &&
            pedido.estoqueEstornado !== true;

        const referencias = [];

        if (deveEstornar) {

            for (const item of consumo) {

                const referenciaIngrediente = doc(
                    db,
                    "estabelecimentos",
                    uid,
                    "ingredientes",
                    item.ingredienteId
                );

                const snapshotIngrediente = await transacao.get(
                    referenciaIngrediente
                );

                if (!snapshotIngrediente.exists()) {
                    throw new Error(
                        `Ingrediente ${item.ingredienteId} não encontrado para estorno.`
                    );
                }

                referencias.push({
                    item,
                    referenciaIngrediente,
                    snapshotIngrediente,

                    referenciaMovimento: doc(
                        collection(
                            db,
                            "estabelecimentos",
                            uid,
                            "movimentacoesEstoque"
                        )
                    )
                });
            }
        }

        // DEPOIS: GRAVAÇÕES

        transacao.update(referenciaPedido, {

            status: "cancelado",

            motivoCancelamento: motivo,

            canceladoPor: uidResponsavelGerencia(),

            canceladoPorNome: nomeResponsavelGerencia(),

            canceladoEm: serverTimestamp(),

            estoqueEstornado: deveEstornar,

            atualizadoEm: serverTimestamp()

        });

        for (const registro of referencias) {

            const ingrediente = registro.snapshotIngrediente.data();

            const quantidade = Number(
                registro.item.quantidade || 0
            );

            if (!Number.isFinite(quantidade) || quantidade <= 0) {
                throw new Error("Quantidade de estorno inválida.");
            }

            const estoqueAtual = Number(
                ingrediente.quantidade || 0
            );

            transacao.update(
                registro.referenciaIngrediente,
                {
                    quantidade: estoqueAtual + quantidade,
                    atualizadoEm: serverTimestamp()
                }
            );

            transacao.set(
                registro.referenciaMovimento,
                {
                    tipo: "estorno_cancelamento",

                    pedidoId,

                    ingredienteId: registro.item.ingredienteId,

                    ingredienteNome: ingrediente.nome,

                    quantidade,

                    unidade: ingrediente.unidade,

                    motivo,

                    funcionarioUid: uidResponsavelGerencia(),

                    funcionarioNome: nomeResponsavelGerencia(),

                    criadoEm: serverTimestamp()
                }
            );
        }

        transacao.set(referenciaAuditoria, {

            acao: "pedido_cancelado",

            descricao: `Pedido ${pedidoId} cancelado. Motivo: ${motivo}`,

            funcionarioUid: uidResponsavelGerencia(),

            funcionarioNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()

        });

        resultadoCancelamento = {
            jaCancelado: false,
            estoqueEstornado: deveEstornar
        };
    });

    return {
        sucesso: true,
        ...resultadoCancelamento
    };
}


// ======================================================
// 56. ESTORNAR PAGAMENTO DE PEDIDO
// ======================================================

// Este procedimento registra o estorno financeiro.
// Ele NÃO realiza reembolso no banco, cartão ou Pix.
// O reembolso externo precisa ser realizado no provedor
// de pagamento correspondente.

async function registrarEstornoPagamentoGerencia(
    pedidoId,
    valor,
    motivo,
    formaPagamento
) {

    const quantia = validarNumeroGerencia(
        valor,
        "Valor do estorno"
    );

    if (!pedidoId || quantia <= 0) {
        throw new Error("Confira o pedido e o valor.");
    }

    if (!normalizarTextoGerencia(motivo)) {
        throw new Error("Informe o motivo do estorno.");
    }

    const uid = uidEstabelecimentoGerencia();

    const referenciaPedido = doc(
        db,
        "estabelecimentos",
        uid,
        "pedidos",
        pedidoId
    );

    const referenciaEstorno = doc(
        collection(
            db,
            "estabelecimentos",
            uid,
            "estornos"
        )
    );

    let idEstorno = null;

    await runTransaction(db, async transacao => {

        const pedidoSnapshot = await transacao.get(
            referenciaPedido
        );

        if (!pedidoSnapshot.exists()) {
            throw new Error("Pedido não encontrado.");
        }

        const pedido = pedidoSnapshot.data();

        const totalPedido = Number(pedido.total || 0);

        const estornadoAnteriormente = Number(
            pedido.totalEstornado || 0
        );

        const saldoEstornavel =
            totalPedido - estornadoAnteriormente;

        if (quantia > saldoEstornavel) {
            throw new Error(
                "O valor do estorno ultrapassa o saldo disponível."
            );
        }

        idEstorno = referenciaEstorno.id;

        transacao.set(referenciaEstorno, {

            pedidoId,

            valor: quantia,

            motivo,

            formaPagamento: formaPagamento || "Não informado",

            status: "registrado",

            registradoPor: uidResponsavelGerencia(),

            registradoPorNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()

        });

        transacao.update(referenciaPedido, {

            totalEstornado: estornadoAnteriormente + quantia,

            pagamentoStatus:
                estornadoAnteriormente + quantia >= totalPedido
                    ? "estornado"
                    : "estorno_parcial",

            atualizadoEm: serverTimestamp()

        });
    });

    await registrarAuditoriaGerencia(
        "estorno_pagamento",
        `Estorno de ${moedaGerencia(quantia)} no pedido ${pedidoId}.`
    );

    return {
        sucesso: true,
        id: idEstorno,
        valor: quantia
    };
}


// ======================================================
// 57. CONSULTAR ESTORNOS
// ======================================================

async function consultarEstornosGerencia() {

    const resultado = await getDocs(
        query(
            caminhoGerencia("estornos"),
            orderBy("criadoEm", "desc"),
            limit(300)
        )
    );

    return resultado.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));
}


// ======================================================
// 58. REGISTRAR DEVOLUCAO DE PRODUTO
// ======================================================

// A devolução comercial não devolve automaticamente
// ingredientes ao estoque.
// Somente o cancelamento de um pedido ainda não finalizado
// pode realizar o estorno automático da receita consumida.

async function registrarDevolucaoGerencia(dados) {

    if (!dados.pedidoId) {
        throw new Error("Informe o pedido.");
    }

    if (!normalizarTextoGerencia(dados.motivo)) {
        throw new Error("Informe o motivo da devolução.");
    }

    const resultado = await addDoc(
        caminhoGerencia("devolucoes"),
        {
            pedidoId: dados.pedidoId,

            produtoId: dados.produtoId || "",

            produtoNome: dados.produtoNome || "",

            quantidade: validarNumeroGerencia(
                dados.quantidade,
                "Quantidade"
            ),

            motivo: dados.motivo,

            situacaoProduto:
                dados.situacaoProduto || "nao_informado",

            status: "registrada",

            registradoPor: uidResponsavelGerencia(),

            registradoPorNome: nomeResponsavelGerencia(),

            criadoEm: serverTimestamp()
        }
    );

    await registrarAuditoriaGerencia(
        "devolucao_registrada",
        `Devolução registrada para o pedido ${dados.pedidoId}.`
    );

    return {
        sucesso: true,
        id: resultado.id
    };
}


// ======================================================
// FIM DA PARTE 6
// ======================================================

console.log(
    "Neo Food - Cancelamentos e estornos carregados."
);

// ============================================
// NEO FOOD - PARTE 7
// QR CODE: GERAR, IMPRIMIR E LER
// ============================================

const NeoFoodQRCode = {
    stream: null,
    lendo: false,
    animationFrame: null
};

// Carrega a biblioteca de QR Code
async function carregarBibliotecaQRCode() {
    if (window.QRCode) return true;

    return new Promise((resolve, reject) => {
        const script = document.createElement("script");

        script.src =
            "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";

        script.onload = () => resolve(true);
        script.onerror = () =>
            reject(new Error("Não foi possível carregar a biblioteca de QR Code."));

        document.head.appendChild(script);
    });
}

// Monta o conteúdo do QR Code de um produto
function montarConteudoQRCodeProduto(produto) {
    const uid = uidEstabelecimentoGerencia();

    if (!uid || !produto?.sku) {
        throw new Error("Estabelecimento ou SKU do produto não identificado.");
    }

    return `NEOFOOD|${uid}|${produto.sku}`;
}

// Gera o QR Code visual
async function gerarQRCodeProduto(produto, elemento) {
    try {
        if (!produto || !elemento) {
            throw new Error("Produto ou área do QR Code não informado.");
        }

        await carregarBibliotecaQRCode();

        const conteudo = montarConteudoQRCodeProduto(produto);

        elemento.innerHTML = "";

        new QRCode(elemento, {
            text: conteudo,
            width: 220,
            height: 220,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });

        return conteudo;

    } catch (erro) {
        console.error("Erro ao gerar QR Code:", erro);
        throw erro;
    }
}

// Imprime etiquetas com QR Code dos produtos
async function imprimirEtiquetasQRCode(produtos) {
    try {
        if (!Array.isArray(produtos) || produtos.length === 0) {
            throw new Error("Selecione pelo menos um produto.");
        }

        await carregarBibliotecaQRCode();

        const janela = window.open("", "_blank");

        if (!janela) {
            throw new Error("Permita a abertura de janelas para imprimir.");
        }

        const etiquetas = produtos.map(produto => {
            const conteudo = montarConteudoQRCodeProduto(produto);

            return `
                <div class="etiqueta">
                    <strong>${escaparTextoAtendente(produto.nome)}</strong>
                    <div class="qr" data-qr="${encodeURIComponent(conteudo)}"></div>
                    <small>${escaparTextoAtendente(produto.sku)}</small>
                </div>
            `;
        }).join("");

        janela.document.write(`
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
                <meta charset="UTF-8">
                <title>Etiquetas Neo Food</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        display: flex;
                        flex-wrap: wrap;
                        gap: 12px;
                    }

                    .etiqueta {
                        width: 180px;
                        min-height: 230px;
                        border: 1px solid #ccc;
                        padding: 10px;
                        box-sizing: border-box;
                        text-align: center;
                        page-break-inside: avoid;
                    }

                    .qr {
                        display: flex;
                        justify-content: center;
                        margin: 10px auto;
                    }

                    .qr img {
                        width: 140px;
                        height: 140px;
                    }

                    @media print {
                        .etiqueta {
                            border: 1px solid #999;
                        }
                    }
                </style>
            </head>
            <body>
                ${etiquetas}

                <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>

                <script>
                    document.querySelectorAll(".qr").forEach(elemento => {
                        new QRCode(elemento, {
                            text: decodeURIComponent(elemento.dataset.qr),
                            width: 140,
                            height: 140
                        });
                    });

                    window.onload = () => {
                        setTimeout(() => window.print(), 500);
                    };
                <\/script>
            </body>
            </html>
        `);

        janela.document.close();

    } catch (erro) {
        console.error("Erro ao imprimir etiquetas:", erro);
        alert(erro.message);
    }
}

// Interpreta o conteúdo lido pela câmera
function interpretarQRCodeNeoFood(conteudo) {
    if (typeof conteudo !== "string") {
        throw new Error("Código QR inválido.");
    }

    const partes = conteudo.trim().split("|");

    if (partes.length !== 3 || partes[0] !== "NEOFOOD") {
        throw new Error("Este QR Code não pertence ao Neo Food.");
    }

    return {
        estabelecimentoUid: partes[1],
        sku: partes[2]
    };
}

// Procura produto pelo SKU
async function buscarProdutoPorQRCode(conteudo) {
    const dados = interpretarQRCodeNeoFood(conteudo);
    const uidAtual = uidEstabelecimentoGerencia();

    if (dados.estabelecimentoUid !== uidAtual) {
        throw new Error("Este produto pertence a outro estabelecimento.");
    }

    let produto = NeoFoodGerencia.produtos.find(
        item => item.sku === dados.sku
    );

    if (produto) return produto;

    const consulta = query(
        caminhoGerencia("produtos")
    );

    const resultado = await getDocs(consulta);

    produto = resultado.docs
        .map(documento => ({
            id: documento.id,
            ...documento.data()
        }))
        .find(item => item.sku === dados.sku);

    if (!produto) {
        throw new Error("Produto não encontrado.");
    }

    return produto;
}

// Inicia a leitura pela câmera
async function iniciarLeitorQRCode(elementoVideo, aoLer) {
    try {
        if (!elementoVideo) {
            throw new Error("Área da câmera não encontrada.");
        }

        if (!("BarcodeDetector" in window)) {
            throw new Error(
                "Seu navegador não oferece leitura de QR Code pela câmera. Use um navegador compatível."
            );
        }

        const detector = new BarcodeDetector({
            formats: ["qr_code"]
        });

        NeoFoodQRCode.stream =
            await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "environment"
                },
                audio: false
            });

        elementoVideo.srcObject = NeoFoodQRCode.stream;
        await elementoVideo.play();

        NeoFoodQRCode.lendo = true;

        async function analisarFrame() {
            if (!NeoFoodQRCode.lendo) return;

            try {
                const codigos = await detector.detect(elementoVideo);

                if (codigos.length > 0) {
                    const conteudo = codigos[0].rawValue;

                    pararLeitorQRCode();

                    if (typeof aoLer === "function") {
                        await aoLer(conteudo);
                    }

                    return;
                }
            } catch (erro) {
                console.warn("Erro ao analisar QR Code:", erro);
            }

            if (NeoFoodQRCode.lendo) {
                NeoFoodQRCode.animationFrame =
                    requestAnimationFrame(analisarFrame);
            }
        }

        analisarFrame();

    } catch (erro) {
        pararLeitorQRCode();
        console.error("Erro no leitor QR Code:", erro);
        throw erro;
    }
}

// Para a câmera
function pararLeitorQRCode() {
    NeoFoodQRCode.lendo = false;

    if (NeoFoodQRCode.animationFrame) {
        cancelAnimationFrame(NeoFoodQRCode.animationFrame);
        NeoFoodQRCode.animationFrame = null;
    }

    if (NeoFoodQRCode.stream) {
        NeoFoodQRCode.stream.getTracks().forEach(track => track.stop());
        NeoFoodQRCode.stream = null;
    }
}

// Lê QR Code e retorna os dados do produto
async function processarLeituraQRCode(conteudo) {
    try {
        const produto = await buscarProdutoPorQRCode(conteudo);

        console.log("Produto identificado:", produto);

        document.dispatchEvent(
            new CustomEvent("neofood:produto-identificado", {
                detail: { produto }
            })
        );

        return produto;

    } catch (erro) {
        console.error("Falha na leitura:", erro);
        alert(erro.message);
        return null;
    }
}

// ============================================
// NEO FOOD - PARTE 8
// INTEGRAÇÃO DE VENDAS COM ESTOQUE
// ============================================

// Padroniza os itens antes de registrar a venda
function prepararItensVendaGerencia(itens) {
    if (!Array.isArray(itens) || itens.length === 0) {
        throw new Error("O pedido precisa ter pelo menos um item.");
    }

    return itens.map(item => {
        const produtoId = item.produtoId || item.id;
        const quantidade = Number(
            item.quantidade ?? item.qtd ?? 1
        );

        if (!produtoId) {
            throw new Error(
                `Não foi possível identificar o produto: ${item.nome || "Item sem nome"}.`
            );
        }

        if (!Number.isFinite(quantidade) || quantidade <= 0) {
            throw new Error(
                `Quantidade inválida para ${item.nome || "um produto"}.`
            );
        }

        return {
            ...item,
            produtoId,
            quantidade,
            nome: item.nome || item.nomeProduto || "Produto",
            preco: Number(item.preco ?? item.valor ?? 0),
            subtotal: Number(
                item.subtotal ??
                (Number(item.preco ?? item.valor ?? 0) * quantidade)
            )
        };
    });
}

// Confere se os produtos existem e estão ativos
function validarProdutosVendaGerencia(itens) {
    for (const item of itens) {
        const produto = NeoFoodGerencia.produtos.find(
            produto => produto.id === item.produtoId
        );

        if (!produto) {
            throw new Error(
                `Produto não encontrado no cadastro: ${item.nome}.`
            );
        }

        if (produto.ativo === false) {
            throw new Error(
                `O produto ${item.nome} está desativado.`
            );
        }
    }

    return true;
}

// Registra uma venda com baixa de estoque em uma única operação
async function registrarVendaIntegradaGerencia(pedido) {
    try {
        const uid = uidEstabelecimentoGerencia();

        if (!uid) {
            throw new Error("Estabelecimento não identificado.");
        }

        if (!pedido || typeof pedido !== "object") {
            throw new Error("Dados do pedido inválidos.");
        }

        const itens = prepararItensVendaGerencia(pedido.itens);

        validarProdutosVendaGerencia(itens);

        // Gera um ID único antes da operação.
        // Esse mesmo ID evita criar pedidos duplicados em uma repetição.
        const referenciaPedido = doc(
            caminhoGerencia("pedidos")
        );

        const pedidoFinal = {
            ...pedido,
            itens,
            estabelecimentoUid: uid,
            status: pedido.status || "aguardando_preparo",
            criadoEm: pedido.criadoEm || serverTimestamp(),
            atualizadoEm: serverTimestamp()
        };

        await registrarPedidoComBaixaEstoqueGerencia(
            pedidoFinal,
            referenciaPedido.id
        );

        return {
            sucesso: true,
            pedidoId: referenciaPedido.id,
            pedido: pedidoFinal
        };

    } catch (erro) {
        console.error("Erro ao registrar venda integrada:", erro);

        return {
            sucesso: false,
            erro: erro.message
        };
    }
}

// Confere se um pedido já teve baixa de estoque
async function consultarBaixaEstoquePedidoGerencia(pedidoId) {
    try {
        if (!pedidoId) {
            throw new Error("ID do pedido não informado.");
        }

        const referencia = doc(
            caminhoGerencia("pedidos"),
            pedidoId
        );

        const resultado = await getDoc(referencia);

        if (!resultado.exists()) {
            return {
                existe: false,
                estoqueBaixado: false
            };
        }

        const pedido = resultado.data();

        return {
            existe: true,
            estoqueBaixado: pedido.estoqueBaixado === true,
            estoqueEstornado: pedido.estoqueEstornado === true,
            status: pedido.status
        };

    } catch (erro) {
        console.error("Erro ao consultar baixa:", erro);
        throw erro;
    }
}

// Registra uma venda adicional como um novo pedido vinculado
// à mesma mesa ou comanda.
// A integração do Garçom será conectada a esta função na revisão final.
async function registrarVendaAdicionalMesaGerencia(
    pedidoOriginal,
    itensAdicionais
) {
    if (!pedidoOriginal) {
        throw new Error("Pedido original não informado.");
    }

    const itens = prepararItensVendaGerencia(itensAdicionais);

    const pedidoAdicional = {
        modalidade: "mesa",
        mesa: pedidoOriginal.mesa || null,
        mesaId: pedidoOriginal.mesaId || null,
        cliente: pedidoOriginal.cliente || null,
        itens,
        observacao: "Itens adicionais da comanda",
        status: "aguardando_preparo",
        pedidoOrigemId: pedidoOriginal.id || null,
        funcionarioUid:
            NeoFood?.funcionario?.uid ||
            NeoFood?.usuario?.uid ||
            null,
        funcionarioNome:
            NeoFood?.funcionario?.nome ||
            NeoFood?.usuario?.nome ||
            "Funcionário"
    };

    return await registrarVendaIntegradaGerencia(
        pedidoAdicional
    );
}

// ============================================
// NEO FOOD - PARTE 9
// PERMISSÕES, CARGOS E PLANOS
// ============================================


const NeoFoodPermissoes = {
    permissoesPadrao: {
        proprietario: [
            "gerencia",
            "atendente",
            "cozinha",
            "garcom",
            "caixa",
            "financeiro",
            "estoque",
            "funcionarios",
            "relatorios",
            "configuracoes"
        ],

        gerente: [
            "gerencia",
            "atendente",
            "cozinha",
            "garcom",
            "caixa",
            "financeiro",
            "estoque",
            "funcionarios",
            "relatorios"
        ],

        atendente: ["atendente"],
        cozinheiro: ["cozinha"],
        garcom: ["garcom"],
        caixa: ["caixa", "atendente"],
        estoquista: ["estoque"]
    },

    planos: {
        start: [
            "atendente",
            "cozinha",
            "caixa",
            "relatorios"
        ],

        pro: [
            "atendente",
            "cozinha",
            "garcom",
            "caixa",
            "estoque",
            "funcionarios",
            "relatorios"
        ],

        elite: [
            "gerencia",
            "atendente",
            "cozinha",
            "garcom",
            "caixa",
            "financeiro",
            "estoque",
            "funcionarios",
            "relatorios",
            "configuracoes"
        ]
    }
};

// Normaliza textos para comparar cargos e planos
function normalizarTextoNeoFood(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

// Obtém o cargo do usuário
function obterCargoNeoFood() {
    const usuario = obterUsuarioNeoFood();

    if (!usuario) return null;

    if (
        usuario.tipo === "proprietario" ||
        usuario.proprietario === true
    ) {
        return "proprietario";
    }

    const cargos = Array.isArray(usuario.cargos)
        ? usuario.cargos
        : [usuario.cargo || usuario.funcao || ""];

    const cargosNormalizados = cargos.map(cargo =>
        normalizarTextoNeoFood(cargo)
    );

    const equivalencias = {
        dono: "proprietario",
        proprietario: "proprietario",
        administrador: "gerente",
        chef: "cozinheiro",
        garcom: "garcom",
        atendente: "atendente",
        cozinheiro: "cozinheiro",
        caixa: "caixa",
        estoquista: "estoquista",
        gerente: "gerente"
    };

    for (const cargo of cargosNormalizados) {
        if (equivalencias[cargo]) {
            return equivalencias[cargo];
        }
    }

    return null;
}

    return null;
}

// Verifica se o usuário é proprietário
function usuarioEhProprietarioNeoFood() {
    return obterCargoNeoFood() === "proprietario";
}

// Verifica se o módulo está disponível no plano
function moduloLiberadoNoPlanoNeoFood(modulo) {
    const plano = String(obterPlanoNeoFood())
        .toLowerCase()
        .trim();

    const modulos = NeoFoodPermissoes.planos[plano];

    if (!modulos) return false;

    return modulos.includes(modulo);
}

// Verifica se o usuário tem permissão para acessar um módulo
function usuarioPodeAcessarModuloNeoFood(modulo) {
    const usuario = obterUsuarioNeoFood();

    if (!usuario) return false;

    if (usuario.ativo === false) return false;

    const cargo = obterCargoNeoFood();

    if (!cargo) return false;

    const permissoesPersonalizadas = Array.isArray(
        usuario.permissoes
    )
        ? usuario.permissoes
        : null;

    const permissoesCargo =
        NeoFoodPermissoes.permissoesPadrao[cargo] || [];

    const temPermissao = permissoesPersonalizadas
        ? permissoesPersonalizadas.includes(modulo)
        : permissoesCargo.includes(modulo);

    if (!temPermissao) return false;

    // O proprietário tem acesso aos módulos permitidos
    // pelo plano contratado.
    return moduloLiberadoNoPlanoNeoFood(modulo);
}

// Exige permissão antes de executar uma ação
function exigirPermissaoNeoFood(modulo) {
    if (!usuarioPodeAcessarModuloNeoFood(modulo)) {
        throw new Error(
            "Você não tem permissão para realizar esta ação ou o módulo não está disponível no seu plano."
        );
    }

    return true;
}

// Salva permissões personalizadas de um funcionário

// Normaliza textos para comparar cargos e planos
function normalizarTextoNeoFood(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "_");
}

// Obtém o cargo do usuário
function obterCargoNeoFood() {
    const usuario = obterUsuarioNeoFood();

    if (!usuario) return null;

    if (
        usuario.tipo === "proprietario" ||
        usuario.proprietario === true ||
        normalizarTextoNeoFood(usuario.cargo) === "proprietario"
    ) {
        return "proprietario";
    }

    const cargos = Array.isArray(usuario.cargos)
        ? usuario.cargos
        : [usuario.cargo || usuario.funcao || ""];

    const equivalencias = {
        dono: "proprietario",
        proprietario: "proprietario",
        administrador: "gerente",
        admin: "gerente",
        chef: "cozinheiro",
        garcom: "garcom",
        atendente: "atendente",
        cozinheiro: "cozinheiro",
        caixa: "caixa",
        estoquista: "estoquista",
        estoque: "estoquista",
        gerente: "gerente"
    };

    for (const cargo of cargos) {
        const cargoNormalizado = normalizarTextoNeoFood(cargo);

        if (equivalencias[cargoNormalizado]) {
            return equivalencias[cargoNormalizado];
        }
    }

    return null;
}

// Verifica se o usuário é proprietário
function usuarioEhProprietarioNeoFood() {
    return obterCargoNeoFood() === "proprietario";
}


// ============================================
// NORMALIZAÇÃO, CARGOS, PLANOS E PERMISSÕES
// ============================================

// Normaliza textos para comparar cargos e planos
function normalizarTextoNeoFood(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "_");
}

// Obtém o cargo do usuário
function obterCargoNeoFood() {
    const usuario = obterUsuarioNeoFood();

    if (!usuario) return null;

    if (
        usuario.tipo === "proprietario" ||
        usuario.proprietario === true ||
        normalizarTextoNeoFood(usuario.cargo) === "proprietario"
    ) {
        return "proprietario";
    }

    const cargos = Array.isArray(usuario.cargos)
        ? usuario.cargos
        : [usuario.cargo || usuario.funcao || ""];

    const equivalencias = {
        dono: "proprietario",
        proprietario: "proprietario",
        administrador: "gerente",
        admin: "gerente",
        chef: "cozinheiro",
        garcom: "garcom",
        atendente: "atendente",
        cozinheiro: "cozinheiro",
        caixa: "caixa",
        estoquista: "estoquista",
        estoque: "estoquista",
        gerente: "gerente"
    };

    for (const cargo of cargos) {
        const cargoNormalizado = normalizarTextoNeoFood(cargo);

        if (equivalencias[cargoNormalizado]) {
            return equivalencias[cargoNormalizado];
        }
    }

    return null;
}

// Verifica se o usuário é proprietário
function usuarioEhProprietarioNeoFood() {
    return obterCargoNeoFood() === "proprietario";
}

// Obtém o plano atual do estabelecimento
function obterPlanoNeoFood() {
    const plano =
        NeoFood?.estabelecimento?.plano ||
        NeoFood?.estabelecimento?.assinatura?.plano ||
        NeoFood?.assinatura?.plano ||
        NeoFood?.cadastro?.plano ||
        "basico";

    return normalizarTextoNeoFood(plano);
}

// Verifica se o módulo está disponível no plano
function moduloLiberadoNoPlanoNeoFood(modulo) {
    const plano = obterPlanoNeoFood();
    const modulos = NeoFoodPermissoes.planos[plano];

    if (!modulos) return false;

    return modulos.includes(
        normalizarTextoNeoFood(modulo)
    );
}

// Verifica se o estabelecimento está ativo
function estabelecimentoNeoFoodEstaAtivo() {
    const estabelecimento = NeoFood?.estabelecimento;

    if (!estabelecimento) return false;

    const pagamentoStatus = normalizarTextoNeoFood(
        estabelecimento.pagamentoStatus
    );

    return estabelecimento.ativo !== false &&
        estabelecimento.bloqueado !== true &&
        !["atrasado", "cancelado", "suspenso"].includes(
            pagamentoStatus
        );
}

// Verifica se o usuário tem permissão para acessar um módulo
function usuarioPodeAcessarModuloNeoFood(modulo) {
    const usuario = obterUsuarioNeoFood();

    if (!usuario || usuario.ativo === false) return false;

    if (!estabelecimentoNeoFoodEstaAtivo()) return false;

    const cargo = obterCargoNeoFood();

    if (!cargo) return false;

    const moduloNormalizado = normalizarTextoNeoFood(modulo);

    const permissoesPersonalizadas = Array.isArray(
        usuario.permissoes
    )
        ? usuario.permissoes.map(normalizarTextoNeoFood)
        : null;

    const permissoesCargo =
        NeoFoodPermissoes.permissoesPadrao[cargo] || [];

    const temPermissao = permissoesPersonalizadas
        ? permissoesPersonalizadas.includes(moduloNormalizado)
        : permissoesCargo.includes(moduloNormalizado);

    if (!temPermissao) return false;

    return moduloLiberadoNoPlanoNeoFood(moduloNormalizado);
}

// Exige permissão antes de executar uma ação
function exigirPermissaoNeoFood(modulo) {
    if (!usuarioPodeAcessarModuloNeoFood(modulo)) {
        throw new Error(
            "Você não tem permissão para realizar esta ação ou o módulo não está disponível no plano contratado."
        );
    }

    return true;
}

// Verifica se o estabelecimento pode utilizar o sistema
function verificarAcessoEstabelecimentoNeoFood() {
    if (!estabelecimentoNeoFoodEstaAtivo()) {
        throw new Error(
            "O acesso ao estabelecimento está suspenso. Verifique a situação da assinatura."
        );
    }

    return true;
}

// Verifica acesso completo antes de abrir um módulo
function validarAcessoModuloNeoFood(modulo) {
    verificarAcessoEstabelecimentoNeoFood();
    exigirPermissaoNeoFood(modulo);

    return true;
}

// ============================================
// NEO FOOD - PARTE 10
// RELATORIOS GERENCIAIS AVANCADOS
// ============================================

// Converte datas do Firestore e datas comuns
function converterDataRelatorioNeoFood(valor) {
    if (!valor) return null;

    if (valor.toDate && typeof valor.toDate === "function") {
        return valor.toDate();
    }

    if (valor instanceof Date) {
        return valor;
    }

    const data = new Date(valor);

    return Number.isNaN(data.getTime()) ? null : data;
}

// Retorna a data de criação do pedido
function dataPedidoRelatorioNeoFood(pedido) {
    return converterDataRelatorioNeoFood(
        pedido.criadoEm || pedido.data || pedido.dataPedido
    );
}

// Verifica se o pedido entra no faturamento
function pedidoContaNoFaturamentoNeoFood(pedido) {
    const status = String(pedido.status || "").toLowerCase();

    const statusIgnorados = [
        "cancelado",
        "cancelada",
        "estornado",
        "rejeitado"
    ];

    return !statusIgnorados.includes(status);
}

// Filtra pedidos por período
function filtrarPedidosPeriodoNeoFood(dataInicial, dataFinal) {
    const inicio = converterDataRelatorioNeoFood(dataInicial);
    const fim = converterDataRelatorioNeoFood(dataFinal);

    if (!inicio || !fim) {
        throw new Error("Informe um período válido.");
    }

    inicio.setHours(0, 0, 0, 0);
    fim.setHours(23, 59, 59, 999);

    if (inicio > fim) {
        throw new Error("A data inicial não pode ser posterior à final.");
    }

    return NeoFoodGerencia.pedidos.filter(pedido => {
        const data = dataPedidoRelatorioNeoFood(pedido);

        return data &&
            data >= inicio &&
            data <= fim &&
            pedidoContaNoFaturamentoNeoFood(pedido);
    });
}

// Resumo de faturamento
function gerarRelatorioFaturamentoNeoFood(dataInicial, dataFinal) {
    const pedidos = filtrarPedidosPeriodoNeoFood(
        dataInicial,
        dataFinal
    );

    const faturamento = pedidos.reduce(
        (total, pedido) => total + Number(pedido.total || 0),
        0
    );

    const ticketMedio = pedidos.length
        ? faturamento / pedidos.length
        : 0;

    return {
        quantidadePedidos: pedidos.length,
        faturamento,
        ticketMedio,
        pedidos
    };
}

// Produtos mais vendidos
function gerarRelatorioProdutosVendidosNeoFood(
    dataInicial,
    dataFinal
) {
    const pedidos = filtrarPedidosPeriodoNeoFood(
        dataInicial,
        dataFinal
    );

    const produtos = {};

    pedidos.forEach(pedido => {
        (pedido.itens || []).forEach(item => {
            const id = item.produtoId || item.id || item.nome;

            if (!produtos[id]) {
                produtos[id] = {
                    produtoId: id,
                    nome: item.nome || item.nomeProduto || "Produto",
                    quantidade: 0,
                    faturamento: 0
                };
            }

            const quantidade = Number(
                item.quantidade || item.qtd || 1
            );

            produtos[id].quantidade += quantidade;

            produtos[id].faturamento += Number(
                item.subtotal ??
                (Number(item.preco || item.valor || 0) * quantidade)
            );
        });
    });

    return Object.values(produtos).sort(
        (a, b) => b.quantidade - a.quantidade
    );
}

// Horários de pico
function gerarRelatorioHorariosPicoNeoFood(
    dataInicial,
    dataFinal
) {
    const pedidos = filtrarPedidosPeriodoNeoFood(
        dataInicial,
        dataFinal
    );

    const horarios = {};

    pedidos.forEach(pedido => {
        const data = dataPedidoRelatorioNeoFood(pedido);

        if (!data) return;

        const hora = `${String(data.getHours()).padStart(2, "0")}:00`;

        if (!horarios[hora]) {
            horarios[hora] = {
                horario: hora,
                pedidos: 0,
                faturamento: 0
            };
        }

        horarios[hora].pedidos++;
        horarios[hora].faturamento += Number(pedido.total || 0);
    });

    return Object.values(horarios).sort(
        (a, b) => b.pedidos - a.pedidos
    );
}

// Desempenho por funcionário
function gerarRelatorioFuncionariosNeoFood(
    dataInicial,
    dataFinal
) {
    const pedidos = filtrarPedidosPeriodoNeoFood(
        dataInicial,
        dataFinal
    );

    const funcionarios = {};

    pedidos.forEach(pedido => {
        const id = pedido.funcionarioUid ||
            pedido.atendenteUid ||
            pedido.garcomUid ||
            "nao_identificado";

        const nome = pedido.funcionarioNome ||
            pedido.atendenteNome ||
            pedido.garcomNome ||
            "Não identificado";

        if (!funcionarios[id]) {
            funcionarios[id] = {
                funcionarioId: id,
                nome,
                pedidos: 0,
                faturamento: 0
            };
        }

        funcionarios[id].pedidos++;
        funcionarios[id].faturamento += Number(pedido.total || 0);
    });

    return Object.values(funcionarios).sort(
        (a, b) => b.faturamento - a.faturamento
    );
}

// Comparação entre dois períodos
function compararFaturamentoNeoFood(
    periodoAtual,
    periodoAnterior
) {
    const atual = gerarRelatorioFaturamentoNeoFood(
        periodoAtual.inicio,
        periodoAtual.fim
    );

    const anterior = gerarRelatorioFaturamentoNeoFood(
        periodoAnterior.inicio,
        periodoAnterior.fim
    );

    const diferenca = atual.faturamento - anterior.faturamento;

    const percentual = anterior.faturamento > 0
        ? (diferenca / anterior.faturamento) * 100
        : null;

    return {
        faturamentoAtual: atual.faturamento,
        faturamentoAnterior: anterior.faturamento,
        diferenca,
        percentual,
        pedidosAtuais: atual.quantidadePedidos,
        pedidosAnteriores: anterior.quantidadePedidos
    };
}

// Exporta relatório para CSV
function exportarRelatorioCSVNeoFood(nomeArquivo, linhas) {
    if (!Array.isArray(linhas) || linhas.length === 0) {
        throw new Error("Não existem dados para exportar.");
    }

    const colunas = Object.keys(linhas[0]);

    const escaparCSV = valor => {
        const texto = String(valor ?? "").replace(/"/g, '""');
        return `"${texto}"`;
    };

    const conteudo = [
        colunas.map(escaparCSV).join(";"),
        ...linhas.map(linha =>
            colunas.map(coluna =>
                escaparCSV(linha[coluna])
            ).join(";")
        )
    ].join("\n");

    const arquivo = new Blob(
        ["\uFEFF" + conteudo],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(arquivo);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${nomeArquivo || "relatorio-neo-food"}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

// Relatório consolidado
function gerarRelatorioCompletoNeoFood(dataInicial, dataFinal) {
    return {
        faturamento: gerarRelatorioFaturamentoNeoFood(
            dataInicial,
            dataFinal
        ),

        produtos: gerarRelatorioProdutosVendidosNeoFood(
            dataInicial,
            dataFinal
        ),

        horarios: gerarRelatorioHorariosPicoNeoFood(
            dataInicial,
            dataFinal
        ),

        funcionarios: gerarRelatorioFuncionariosNeoFood(
            dataInicial,
            dataFinal
        )
    };
}

// ============================================
// NEO FOOD - PARTE 11
// SEGURANCA E VALIDACOES
// ============================================

// Identifica o estabelecimento da sessão atual
function obterUidSeguroNeoFood() {
    const uid =
        NeoFood?.estabelecimento?.uid ||
        NeoFood?.usuario?.estabelecimentoUid ||
        NeoFood?.funcionario?.estabelecimentoUid ||
        null;

    if (!uid || typeof uid !== "string") {
        throw new Error("Estabelecimento não identificado.");
    }

    return uid;
}

// Confere se a sessão está autenticada
function validarSessaoNeoFood() {
    const usuario = obterUsuarioNeoFood();

    if (!usuario) {
        throw new Error("Você precisa estar autenticado.");
    }

    if (usuario.ativo === false) {
        throw new Error("Seu acesso está desativado.");
    }

    obterUidSeguroNeoFood();

    return true;
}

// Confere se um documento pertence ao estabelecimento atual
function validarPropriedadeDocumentoNeoFood(dados) {
    const uidAtual = obterUidSeguroNeoFood();

    if (!dados || typeof dados !== "object") {
        throw new Error("Dados do documento inválidos.");
    }

    const uidDocumento =
        dados.estabelecimentoUid ||
        dados.proprietarioUid ||
        null;

    if (uidDocumento && uidDocumento !== uidAtual) {
        throw new Error(
            "Acesso negado: este registro pertence a outro estabelecimento."
        );
    }

    return true;
}

// Valida valores monetários
function validarValorMonetarioNeoFood(valor, campo = "Valor") {
    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero < 0) {
        throw new Error(`${campo} inválido.`);
    }

    return Math.round((numero + Number.EPSILON) * 100) / 100;
}

// Valida quantidades
function validarQuantidadeNeoFood(valor, campo = "Quantidade") {
    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero <= 0) {
        throw new Error(`${campo} precisa ser maior que zero.`);
    }

    return numero;
}

// Valida textos recebidos dos formulários
function validarTextoNeoFood(
    valor,
    campo = "Campo",
    tamanhoMaximo = 150
) {
    if (typeof valor !== "string") {
        throw new Error(`${campo} inválido.`);
    }

    const texto = valor.trim();

    if (!texto) {
        throw new Error(`${campo} é obrigatório.`);
    }

    if (texto.length > tamanhoMaximo) {
        throw new Error(
            `${campo} deve ter no máximo ${tamanhoMaximo} caracteres.`
        );
    }

    return texto;
}

// Valida identificadores de documentos
function validarIdDocumentoNeoFood(id, campo = "Identificador") {
    if (
        typeof id !== "string" ||
        !id.trim() ||
        id.length > 150 ||
        id.includes("/")
    ) {
        throw new Error(`${campo} inválido.`);
    }

    return id.trim();
}

// Confere se o funcionário está ativo no cadastro
async function validarFuncionarioAtivoNeoFood(funcionarioId) {
    validarSessaoNeoFood();

    const id = validarIdDocumentoNeoFood(
        funcionarioId,
        "Funcionário"
    );

    const referencia = doc(
        caminhoGerencia("funcionarios"),
        id
    );

    const resultado = await getDoc(referencia);

    if (!resultado.exists()) {
        throw new Error("Funcionário não encontrado.");
    }

    const funcionario = resultado.data();

    if (funcionario.ativo === false) {
        throw new Error("Este funcionário está desativado.");
    }

    validarPropriedadeDocumentoNeoFood(funcionario);

    return {
        id,
        ...funcionario
    };
}

// Confere se o produto está ativo e pertence à loja
async function validarProdutoAtivoNeoFood(produtoId) {
    validarSessaoNeoFood();

    const id = validarIdDocumentoNeoFood(
        produtoId,
        "Produto"
    );

    const referencia = doc(
        caminhoGerencia("produtos"),
        id
    );

    const resultado = await getDoc(referencia);

    if (!resultado.exists()) {
        throw new Error("Produto não encontrado.");
    }

    const produto = resultado.data();

    if (produto.ativo === false) {
        throw new Error("Este produto está desativado.");
    }

    validarPropriedadeDocumentoNeoFood(produto);

    return {
        id,
        ...produto
    };
}

// Valida os itens de um pedido antes de registrar
function validarPedidoSeguroNeoFood(pedido) {
    if (!pedido || typeof pedido !== "object") {
        throw new Error("Pedido inválido.");
    }

    if (!Array.isArray(pedido.itens) || !pedido.itens.length) {
        throw new Error("O pedido precisa conter itens.");
    }

    const modalidadesPermitidas = [
        "mesa",
        "retirada",
        "delivery"
    ];

    if (
        pedido.modalidade &&
        !modalidadesPermitidas.includes(pedido.modalidade)
    ) {
        throw new Error("Modalidade de pedido inválida.");
    }

    const itens = prepararItensVendaGerencia(pedido.itens);

    const totalCalculado = itens.reduce(
        (soma, item) => soma + item.subtotal,
        0
    );

    const totalInformado = validarValorMonetarioNeoFood(
        pedido.total ?? totalCalculado,
        "Total do pedido"
    );

    if (Math.abs(totalInformado - totalCalculado) > 0.01) {
        throw new Error(
            "O total do pedido não corresponde à soma dos itens."
        );
    }

    return {
        ...pedido,
        itens,
        total: totalCalculado
    };
}

// Registra tentativa de ação negada no console
function registrarAcessoNegadoNeoFood(acao, motivo) {
    console.warn("Acesso negado no Neo Food:", {
        acao,
        motivo,
        data: new Date().toISOString()
    });
}

// Executa uma função somente após validar o módulo
async function executarComPermissaoNeoFood(modulo, callback) {
    try {
        validarSessaoNeoFood();
        validarAcessoModuloNeoFood(modulo);

        if (typeof callback !== "function") {
            throw new Error("Ação inválida.");
        }

        return await callback();

    } catch (erro) {
        registrarAcessoNegadoNeoFood(modulo, erro.message);
        throw erro;
    }
}

// Evita alterações em registros de outro estabelecimento
function validarUidDoPedidoNeoFood(pedido) {
    const uidAtual = obterUidSeguroNeoFood();

    if (
        pedido?.estabelecimentoUid &&
        pedido.estabelecimentoUid !== uidAtual
    ) {
        throw new Error(
            "Este pedido não pertence ao estabelecimento atual."
        );
    }

    return true;
}


// ======================================================
// 1. IDENTIFICAR O ESTABELECIMENTO
// ======================================================

function uidQRCodeNeoFood() {
    return obterUidSeguroNeoFood();
}


// ======================================================
// 2. CARREGAR BIBLIOTECA DE QR CODE
// ======================================================

async function carregarBibliotecaQRCodeNeoFood() {

    if (window.QRCode) {
        NeoFoodQRCode.bibliotecaCarregada = true;
        return true;
    }

    if (NeoFoodQRCode.carregandoBiblioteca) {
        return NeoFoodQRCode.carregandoBiblioteca;
    }

    NeoFoodQRCode.carregandoBiblioteca = new Promise(
        (resolve, reject) => {

            const script = document.createElement("script");

            script.src =
                "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";

            script.onload = () => {

                if (window.QRCode) {
                    NeoFoodQRCode.bibliotecaCarregada = true;
                    resolve(true);
                } else {
                    reject(
                        new Error("A biblioteca QR Code não foi carregada.")
                    );
                }
            };

            script.onerror = () => {
                reject(
                    new Error("Não foi possível carregar a biblioteca QR Code.")
                );
            };

            document.head.appendChild(script);
        }
    );

    try {
        return await NeoFoodQRCode.carregandoBiblioteca;

    } catch (erro) {
        NeoFoodQRCode.carregandoBiblioteca = null;
        throw erro;
    }
}


// ======================================================
// 3. GERAR CONTEÚDO DO QR CODE
// ======================================================

function montarConteudoQRCodeProdutoNeoFood(produto) {

    if (!produto || !produto.sku) {
        throw new Error("Produto sem SKU cadastrado.");
    }

    return [
        "NEOFOOD",
        uidQRCodeNeoFood(),
        produto.sku
    ].join("|");
}


// ======================================================
// 4. GERAR QR CODE VISUAL
// ======================================================

async function gerarQRCodeProdutoNeoFood(produtoId) {

    try {
        validarSessaoNeoFood();
        validarAcessoModuloNeoFood("produtos");

        const produto = NeoFoodGerencia.produtos.find(
            item => item.id === produtoId
        );

        if (!produto) {
            throw new Error("Produto não encontrado.");
        }

        const conteudo = montarConteudoQRCodeProdutoNeoFood(produto);

        await carregarBibliotecaQRCodeNeoFood();

        const area = document.getElementById(
            "nf-gerencia-qrcode"
        );

        if (!area) {
            throw new Error(
                "Área do QR Code ainda não foi criada no HTML."
            );
        }

        area.innerHTML = "";

        const titulo = document.createElement("h3");
        titulo.textContent = produto.nome;

        const codigo = document.createElement("p");
        codigo.textContent = `SKU: ${produto.sku}`;

        const desenho = document.createElement("div");
        desenho.id = "nf-qrcode-gerado";

        area.appendChild(titulo);
        area.appendChild(codigo);
        area.appendChild(desenho);

        new QRCode(desenho, {
            text: conteudo,
            width: 220,
            height: 220,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });

        NeoFoodQRCode.ultimoCodigo = {
            produtoId: produto.id,
            nome: produto.nome,
            sku: produto.sku,
            conteudo
        };

        return true;

    } catch (erro) {
        console.error("Erro ao gerar QR Code:", erro);
        alert(erro.message);
        return false;
    }
}


// ======================================================
// 5. IMPRIMIR ETIQUETA DO PRODUTO
// ======================================================

function imprimirEtiquetaQRCodeNeoFood() {

    const dados = NeoFoodQRCode.ultimoCodigo;

    if (!dados) {
        alert("Gere o QR Code do produto primeiro.");
        return;
    }

    const desenho = document.getElementById(
        "nf-qrcode-gerado"
    );

    if (!desenho) {
        alert("QR Code não encontrado.");
        return;
    }

    const imagem =
        desenho.querySelector("img")?.src ||
        desenho.querySelector("canvas")?.toDataURL("image/png");

    if (!imagem) {
        alert("Não foi possível obter a imagem do QR Code.");
        return;
    }

    const janela = window.open("", "_blank");

    if (!janela) {
        alert("Permita a abertura de janelas para imprimir a etiqueta.");
        return;
    }

    const documento = janela.document;

    documento.open();

    documento.write(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
            <meta charset="UTF-8">
            <title>Etiqueta Neo Food</title>

            <style>
                body {
                    font-family: Arial, sans-serif;
                    text-align: center;
                    padding: 20px;
                }

                .etiqueta {
                    width: 280px;
                    border: 1px solid #ddd;
                    padding: 15px;
                    margin: auto;
                    border-radius: 8px;
                }

                img {
                    width: 180px;
                    height: 180px;
                }

                h2 {
                    font-size: 18px;
                }

                p {
                    font-size: 13px;
                }

                @media print {
                    body {
                        padding: 0;
                    }

                    .etiqueta {
                        border: none;
                    }
                }
            </style>
        </head>

        <body>
            <div class="etiqueta">
                <h2>${escaparTextoAtendente(dados.nome)}</h2>

                <img src="${imagem}" alt="QR Code do produto">

                <p>SKU: ${escaparTextoAtendente(dados.sku)}</p>
                <small>Neo Food</small>
            </div>

            <script>
                window.onload = function() {
                    window.print();
                };
            <\/script>
        </body>
        </html>
    `);

    documento.close();
}


// ======================================================
// 6. INTERPRETAR QR CODE
// ======================================================

function interpretarQRCodeNeoFood(conteudo) {

    if (typeof conteudo !== "string") {
        throw new Error("Código QR inválido.");
    }

    const partes = conteudo.trim().split("|");

    if (
        partes.length !== 3 ||
        partes[0] !== "NEOFOOD"
    ) {
        throw new Error("Este QR Code não pertence ao Neo Food.");
    }

    const uid = partes[1];
    const sku = partes[2];

    if (!uid || !sku) {
        throw new Error("QR Code incompleto.");
    }

    if (uid !== uidQRCodeNeoFood()) {
        throw new Error(
            "Este produto pertence a outro estabelecimento."
        );
    }

    return {
        uid,
        sku
    };
}


// ======================================================
// 7. LOCALIZAR PRODUTO PELO SKU
// ======================================================

async function localizarProdutoPorQRCodeNeoFood(conteudo) {

    try {
        validarSessaoNeoFood();
        validarAcessoModuloNeoFood("produtos");

        const codigo = interpretarQRCodeNeoFood(conteudo);

        let produto = NeoFoodGerencia.produtos.find(
            item => item.sku === codigo.sku
        );

        if (!produto) {

            const resultado = await getDocs(
                caminhoGerencia("produtos")
            );

            produto = resultado.docs
                .map(documento => ({
                    id: documento.id,
                    ...documento.data()
                }))
                .find(item => item.sku === codigo.sku);
        }

        if (!produto) {
            throw new Error("Produto não encontrado pelo SKU.");
        }

        if (produto.ativo === false) {
            throw new Error("Este produto está desativado.");
        }

        return produto;

    } catch (erro) {
        console.error("Erro ao localizar QR Code:", erro);
        throw erro;
    }
}


// ======================================================
// 8. PROCESSAR LEITURA DO QR CODE
// ======================================================

async function processarLeituraQRCodeNeoFood(conteudo) {

    try {
        const produto = await localizarProdutoPorQRCodeNeoFood(
            conteudo
        );

        const area = document.getElementById(
            "nf-resultado-qrcode"
        );

        if (area) {

            area.textContent =
                `Produto encontrado: ${produto.nome} | SKU: ${produto.sku}`;
        }

        document.dispatchEvent(
            new CustomEvent("neofood:qrcode-lido", {
                detail: {
                    produtoId: produto.id,
                    produto
                }
            })
        );

        return produto;

    } catch (erro) {

        const area = document.getElementById(
            "nf-resultado-qrcode"
        );

        if (area) {
            area.textContent = erro.message;
        }

        throw erro;
    }
}


// ======================================================
// 9. INICIAR LEITOR PELA CÂMERA
// ======================================================

async function iniciarLeitorQRCodeNeoFood() {

    try {
        validarSessaoNeoFood();
        validarAcessoModuloNeoFood("produtos");

        if (!("BarcodeDetector" in window)) {
            throw new Error(
                "Seu navegador não oferece leitor QR nativo. " +
                "Use um navegador compatível ou a leitura manual."
            );
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error(
                "A câmera precisa de uma conexão segura HTTPS."
            );
        }

        await pararLeitorQRCodeNeoFood();

        const video = document.getElementById(
            "nf-camera-qrcode"
        );

        if (!video) {
            throw new Error(
                "O elemento de vídeo ainda não foi criado no HTML."
            );
        }

        NeoFoodQRCode.detector = new BarcodeDetector({
            formats: ["qr_code"]
        });

        NeoFoodQRCode.stream =
            await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "environment"
                },
                audio: false
            });

        video.srcObject = NeoFoodQRCode.stream;

        await video.play();

        NeoFoodQRCode.lendo = true;

        const ler = async () => {

            if (!NeoFoodQRCode.lendo) return;

            try {
                const codigos =
                    await NeoFoodQRCode.detector.detect(video);

                if (codigos.length) {

                    const conteudo = codigos[0].rawValue;

                    if (
                        conteudo &&
                        conteudo !== NeoFoodQRCode.ultimoCodigoLido
                    ) {

                        NeoFoodQRCode.ultimoCodigoLido = conteudo;

                        await processarLeituraQRCodeNeoFood(
                            conteudo
                        );

                        await pararLeitorQRCodeNeoFood();
                        return;
                    }
                }

            } catch (erro) {
                console.error("Erro durante leitura QR:", erro);
            }

            if (NeoFoodQRCode.lendo) {
                requestAnimationFrame(ler);
            }
        };

        requestAnimationFrame(ler);

        return true;

    } catch (erro) {
        console.error("Erro ao iniciar leitor:", erro);
        alert(erro.message);
        await pararLeitorQRCodeNeoFood();
        return false;
    }
}


// ======================================================
// 10. PARAR LEITOR E CÂMERA
// ======================================================

async function pararLeitorQRCodeNeoFood() {

    NeoFoodQRCode.lendo = false;

    if (NeoFoodQRCode.stream) {

        NeoFoodQRCode.stream
            .getTracks()
            .forEach(trilha => trilha.stop());

        NeoFoodQRCode.stream = null;
    }

    const video = document.getElementById(
        "nf-camera-qrcode"
    );

    if (video) {
        video.pause();
        video.srcObject = null;
    }

    return true;
}


// ======================================================
// 11. LEITURA MANUAL DO CÓDIGO
// ======================================================

async function lerQRCodeManualNeoFood() {

    const campo = document.getElementById(
        "nf-codigo-manual"
    );

    const conteudo = campo?.value?.trim();

    if (!conteudo) {
        alert("Informe o conteúdo do QR Code.");
        return;
    }

    try {
        await processarLeituraQRCodeNeoFood(conteudo);

        if (campo) {
            campo.value = "";
        }

    } catch (erro) {
        alert(erro.message);
    }
}


// ======================================================
// 12. EVENTOS DO MÓDULO QR CODE
// ======================================================

document.addEventListener("click", evento => {

    const botao = evento.target.closest(
        "[data-qrcode-acao]"
    );

    if (!botao) return;

    const acao = botao.dataset.qrcodeAcao;
    const produtoId = botao.dataset.produtoId;

    if (acao === "gerar" && produtoId) {
        gerarQRCodeProdutoNeoFood(produtoId);
    }

    if (acao === "imprimir") {
        imprimirEtiquetaQRCodeNeoFood();
    }

    if (acao === "iniciar-leitor") {
        iniciarLeitorQRCodeNeoFood();
    }

    if (acao === "parar-leitor") {
        pararLeitorQRCodeNeoFood();
    }

    if (acao === "ler-manual") {
        lerQRCodeManualNeoFood();
    }
});


// ======================================================
// 13. ENCERRAR CÂMERA AO SAIR DA CONTA
// ======================================================

document.addEventListener("neofood:desconectado", () => {
    pararLeitorQRCodeNeoFood();

    NeoFoodQRCode.ultimoCodigo = null;
    NeoFoodQRCode.ultimoCodigoLido = null;
});

console.log("Neo Food - Parte 12 QR Code carregada.");

// ======================================================
// NEO FOOD - PARTE 13
// DIAGNOSTICO E INTEGRIDADE DO SISTEMA
// ======================================================

const NeoFoodDiagnostico = {
    ultimaVerificacao: null,
    ultimoResultado: null,
    verificando: false
};

// ------------------------------------------------------
// 1. VALIDAR ESTADO DA AUTENTICACAO
// ------------------------------------------------------

function diagnosticarAutenticacaoNeoFood() {
    const usuario = NeoFood?.usuario;

    return {
        ok: !!usuario && !!usuario.uid,
        uid: usuario?.uid || null,
        email: usuario?.email || null,
        emailVerificado: usuario?.emailVerified === true,
        mensagem: usuario
            ? "Usuário autenticado."
            : "Nenhum usuário autenticado."
    };
}

// ------------------------------------------------------
// 2. VALIDAR ESTABELECIMENTO
// ------------------------------------------------------

function diagnosticarEstabelecimentoNeoFood() {
    const estabelecimento = NeoFood?.estabelecimento;

    if (!estabelecimento) {
        return {
            ok: false,
            uid: null,
            mensagem: "Estabelecimento não carregado."
        };
    }

    const uid = estabelecimento.uid ||
        estabelecimento.estabelecimentoUid ||
        null;

    return {
        ok: !!uid,
        uid,
        ativo: estabelecimento.ativo !== false,
        bloqueado: estabelecimento.bloqueado === true,
        mensagem: uid
            ? "Estabelecimento identificado."
            : "O estabelecimento não possui UID identificado."
    };
}

// ------------------------------------------------------
// 3. VALIDAR CARREGAMENTO DA GERENCIA
// ------------------------------------------------------

function diagnosticarGerenciaNeoFood() {
    const gerencia = window.NeoFoodGerencia ||
        (typeof NeoFoodGerencia !== "undefined"
            ? NeoFoodGerencia
            : null);

    if (!gerencia) {
        return {
            ok: false,
            mensagem: "Estado da Gerência não encontrado."
        };
    }

    const colecoes = [
        "produtos",
        "ingredientes",
        "funcionarios",
        "pedidos"
    ];

    const verificacoes = {};

    colecoes.forEach(nome => {
        verificacoes[nome] = Array.isArray(gerencia[nome]);
    });

    const ok = Object.values(verificacoes).every(Boolean);

    return {
        ok,
        colecoes: verificacoes,
        carregando: gerencia.carregando === true,
        inicializado: gerencia.inicializado === true,
        mensagem: ok
            ? "Estrutura da Gerência disponível."
            : "Uma ou mais coleções da Gerência estão inválidas."
    };
}

// ------------------------------------------------------
// 4. VALIDAR PERMISSOES DO USUARIO
// ------------------------------------------------------

function diagnosticarPermissoesNeoFood() {
    try {
        if (typeof obterUsuarioNeoFood !== "function") {
            return {
                ok: false,
                mensagem: "Função de identificação do usuário indisponível."
            };
        }

        const usuario = obterUsuarioNeoFood();

        if (!usuario) {
            return {
                ok: false,
                mensagem: "Usuário não identificado."
            };
        }

        const cargos = Array.isArray(usuario.cargos)
            ? usuario.cargos
            : usuario.cargo
                ? [usuario.cargo]
                : [];

        return {
            ok: true,
            cargos,
            ativo: usuario.ativo !== false,
            mensagem: "Dados básicos de permissão disponíveis."
        };

    } catch (erro) {
        return {
            ok: false,
            mensagem: erro.message
        };
    }
}

// ------------------------------------------------------
// 5. EXECUTAR DIAGNOSTICO COMPLETO
// ------------------------------------------------------

async function executarDiagnosticoNeoFood() {
    if (NeoFoodDiagnostico.verificando) {
        throw new Error("O diagnóstico já está em andamento.");
    }

    NeoFoodDiagnostico.verificando = true;

    try {
        const autenticacao =
            diagnosticarAutenticacaoNeoFood();

        const estabelecimento =
            diagnosticarEstabelecimentoNeoFood();

        const gerencia =
            diagnosticarGerenciaNeoFood();

        const permissoes =
            diagnosticarPermissoesNeoFood();

        const verificacoes = {
            autenticacao,
            estabelecimento,
            gerencia,
            permissoes
        };

        const aprovado = Object.values(verificacoes)
            .every(item => item.ok === true);

        const resultado = {
            aprovado,
            verificacoes,
            verificadoEm: new Date().toISOString(),
            mensagem: aprovado
                ? "Diagnóstico concluído sem falhas estruturais."
                : "Foram encontrados pontos que precisam de atenção."
        };

        NeoFoodDiagnostico.ultimaVerificacao =
            resultado.verificadoEm;

        NeoFoodDiagnostico.ultimoResultado = resultado;

        console.table({
            autenticacao: autenticacao.ok,
            estabelecimento: estabelecimento.ok,
            gerencia: gerencia.ok,
            permissoes: permissoes.ok
        });

        console.log(
            "Diagnóstico Neo Food:",
            resultado
        );

        document.dispatchEvent(
            new CustomEvent("neofood:diagnostico-concluido", {
                detail: resultado
            })
        );

        return resultado;

    } catch (erro) {
        console.error(
            "Erro no diagnóstico Neo Food:",
            erro
        );

        throw erro;

    } finally {
        NeoFoodDiagnostico.verificando = false;
    }
}

// ------------------------------------------------------
// 6. EXIGIR SESSAO VALIDA ANTES DE EXECUTAR UMA ACAO
// ------------------------------------------------------

function exigirSessaoOperacionalNeoFood() {
    if (!NeoFood?.autenticado || !NeoFood?.usuario?.uid) {
        throw new Error(
            "Sua sessão expirou. Entre novamente no sistema."
        );
    }

    if (!NeoFood?.estabelecimento) {
        throw new Error(
            "O estabelecimento ainda não foi carregado."
        );
    }

    if (
        NeoFood.estabelecimento.ativo === false ||
        NeoFood.estabelecimento.bloqueado === true
    ) {
        throw new Error(
            "O estabelecimento está bloqueado ou inativo."
        );
    }

    return true;
}

// ------------------------------------------------------
// 7. VALIDAR DADOS DE UMA OPERACAO FINANCEIRA
// ------------------------------------------------------

function validarOperacaoFinanceiraNeoFood(dados) {
    if (!dados || typeof dados !== "object") {
        throw new Error("Dados financeiros inválidos.");
    }

    const valor = Number(dados.valor);

    if (!Number.isFinite(valor) || valor <= 0) {
        throw new Error("Informe um valor financeiro válido.");
    }

    const descricao = String(dados.descricao || "").trim();

    if (descricao.length < 2) {
        throw new Error("Informe uma descrição para a operação.");
    }

    return {
        valor: Math.round(valor * 100) / 100,
        descricao
    };
}

// ------------------------------------------------------
// 8. VALIDAR ITENS DE UM PEDIDO
// ------------------------------------------------------

function validarItensPedidoNeoFood(itens) {
    if (!Array.isArray(itens) || !itens.length) {
        throw new Error("Adicione pelo menos um produto ao pedido.");
    }

    return itens.map((item, indice) => {
        const nome = String(
            item.nome || item.nomeProduto || ""
        ).trim();

        const quantidade = Number(
            item.quantidade ?? item.qtd ?? 0
        );

        const preco = Number(
            item.preco ?? item.valor ?? 0
        );

        if (!nome) {
            throw new Error(
                `O item ${indice + 1} não possui nome.`
            );
        }

        if (!Number.isFinite(quantidade) || quantidade <= 0) {
            throw new Error(
                `Quantidade inválida no item ${nome}.`
            );
        }

        if (!Number.isFinite(preco) || preco < 0) {
            throw new Error(
                `Preço inválido no item ${nome}.`
            );
        }

        return {
            ...item,
            nome,
            quantidade,
            preco,
            subtotal: Math.round(
                quantidade * preco * 100
            ) / 100
        };
    });
}

// ------------------------------------------------------
// 9. CALCULAR TOTAL CONFERINDO OS ITENS
// ------------------------------------------------------

function calcularTotalSeguroPedidoNeoFood(itens) {
    const itensValidados = validarItensPedidoNeoFood(itens);

    const total = itensValidados.reduce(
        (soma, item) => soma + item.subtotal,
        0
    );

    return {
        itens: itensValidados,
        total: Math.round(total * 100) / 100
    };
}

// ------------------------------------------------------
// 10. REGISTRAR ERRO OPERACIONAL
// ------------------------------------------------------

function registrarErroOperacionalNeoFood(
    modulo,
    erro,
    detalhes = {}
) {
    const registro = {
        modulo: String(modulo || "geral"),
        mensagem: String(
            erro?.message || erro || "Erro não identificado."
        ),
        codigo: erro?.code || null,
        usuarioUid: NeoFood?.usuario?.uid || null,
        estabelecimentoUid:
            NeoFood?.estabelecimento?.uid || null,
        detalhes,
        criadoEm: new Date().toISOString()
    };

    console.error(
        "Falha operacional Neo Food:",
        registro
    );

    document.dispatchEvent(
        new CustomEvent("neofood:erro-operacional", {
            detail: registro
        })
    );

    return registro;
}

// ------------------------------------------------------
// 11. DISPONIBILIZAR DIAGNOSTICO NO CONSOLE
// ------------------------------------------------------

window.executarDiagnosticoNeoFood =
    executarDiagnosticoNeoFood;

window.diagnosticarAutenticacaoNeoFood =
    diagnosticarAutenticacaoNeoFood;

window.diagnosticarEstabelecimentoNeoFood =
    diagnosticarEstabelecimentoNeoFood;

window.diagnosticarGerenciaNeoFood =
    diagnosticarGerenciaNeoFood;

window.diagnosticarPermissoesNeoFood =
    diagnosticarPermissoesNeoFood;

// ------------------------------------------------------
// FIM DA PARTE 13
// ------------------------------------------------------

console.log(
    "Neo Food - Parte 13: diagnóstico e integridade carregados."
);
 
/* =====================================================
   NEO FOOD - PARTE 15
   GARCOM: ADICIONAR PRODUTOS COM BAIXA DE ESTOQUE
===================================================== */

async function adicionarProdutoComandaGarcom(produtoId) {
    if (NeoFoodGarcom.processando) return;

    const mesa = mesaSelecionadaGarcom();

    if (!mesa) {
        alert("Selecione uma mesa.");
        return;
    }

    const produto = NeoFoodAtendente.produtos.find(
        item => item.id === produtoId
    );

    if (!produto || produto.ativo === false) {
        alert("Produto não encontrado ou indisponível.");
        return;
    }

    const campo = document.getElementById(
        "nf-garcom-quantidade"
    );

    const quantidade = Number(campo?.value || 1);

    if (!Number.isInteger(quantidade) || quantidade < 1) {
        alert("Informe uma quantidade válida.");
        return;
    }

    try {
        NeoFoodGarcom.processando = true;
        renderizarPainelGarcom();

        const uid = uidEstabelecimentoAtendente();

        if (!uid) {
            throw new Error("Estabelecimento não identificado.");
        }

        // Atualiza os produtos da Gerência para validar a venda.
        const snapshotProdutos = await getDocs(
            caminhoColecaoAtendente("produtos")
        );

        NeoFoodGerencia.produtos = snapshotProdutos.docs.map(
            documento => ({
                id: documento.id,
                ...documento.data()
            })
        );

        const produtoAtualizado = NeoFoodGerencia.produtos.find(
            item => item.id === produtoId
        );

        if (!produtoAtualizado || produtoAtualizado.ativo === false) {
            throw new Error("Este produto não está mais disponível.");
        }

        const preco = Number(produtoAtualizado.preco || 0);

        if (!Number.isFinite(preco) || preco < 0) {
            throw new Error("O preço do produto é inválido.");
        }

        const novoItem = {
            produtoId: produtoAtualizado.id,
            nome: produtoAtualizado.nome || "Produto",
            quantidade,
            preco,
            precoUnitario: preco,
            subtotal: Math.round(preco * quantidade * 100) / 100
        };

        const pedidos = pedidosDaMesaGarcom(mesa);

        let resultado;

        if (pedidos.length > 0) {
            // Cria uma venda adicional independente.
            // Não altera nem baixa novamente os pedidos anteriores.
            resultado = await registrarVendaAdicionalMesaGerencia(
                pedidos[0],
                [novoItem]
            );

        } else {
            // Primeira venda da mesa.
            resultado = await registrarVendaIntegradaGerencia({
                modalidade: "mesa",
                mesa: numeroMesaGarcom(mesa),
                mesaId: mesa.id,

                cliente: {
                    nome: "",
                    telefone: "",
                    endereco: ""
                },

                itens: [novoItem],
                total: novoItem.subtotal,

                observacao: "",

                funcionarioNome: nomeGarcom(),
                funcionarioUid: uidGarcom(),

                status: "aguardando_preparo",
                origem: "garcom"
            });
        }

        if (!resultado?.sucesso) {
            throw new Error(
                resultado?.erro ||
                "Não foi possível registrar a venda."
            );
        }

        // Marca a mesa como ocupada depois que a venda foi registrada.
        if (pedidos.length === 0) {
            await updateDoc(
                doc(
                    db,
                    "estabelecimentos",
                    uid,
                    "mesas",
                    mesa.id
                ),
                {
                    status: "ocupada",
                    garcomNome: nomeGarcom(),
                    garcomUid: uidGarcom(),
                    ocupadaEm: serverTimestamp()
                }
            );
        }

        alert(
            `Produto adicionado à comanda!\n` +
            `Pedido: ${resultado.pedidoId}`
        );

    } catch (erro) {
        console.error(
            "Erro ao adicionar produto à comanda:",
            erro
        );

        alert(
            erro.message ||
            "Não foi possível adicionar o produto."
        );

    } finally {
        NeoFoodGarcom.processando = false;
        renderizarPainelGarcom();
    }
}

console.log(
    "Neo Food - Parte 15: vendas adicionais do Garçom integradas ao estoque."
);
