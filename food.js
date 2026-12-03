import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    getFirestore,
    collection,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    serverTimestamp,
    runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* =========================================
   1. FIREBASE
========================================= */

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

/* =========================================
   2. ESTADO DO SISTEMA
========================================= */

const $ = id => document.getElementById(id);

let usuarioAtual = null;

let produtos = [];
let categorias = [];

let pararProdutos = null;
let pararCategorias = null;
let pedidos = [];
let despesas = [];
let vendas = [];

let pararPedidos = null;
let pararDespesas = null;
let pararVendas = null;
const pageNames = {
    inicio: "Visão Geral",
    pedidos: "Ordem de Chegada",
    cardapio: "Cardápio",
    financeiro: "Financeiro",
    estoque: "Estoque",
    clientes: "Clientes",
    relatorios: "Relatórios",
    funcionarios: "Funcionários",
    configuracoes: "Configurações"
};

/* =========================================
   3. CAMINHOS DO FIREBASE
========================================= */

function caminhoColecao(nome) {
    if (!usuarioAtual) {
        throw new Error("Usuário não autenticado.");
    }

    return collection(
        db,
        "estabelecimentos",
        usuarioAtual.uid,
        nome
    );
}

function caminhoDocumento(nome, id) {
    return doc(caminhoColecao(nome), id);
}

/* =========================================
   4. FUNÇÕES AUXILIARES
========================================= */

function dinheiro(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}
function dataLocalHoje() {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function formatarData(data) {
    if (!data) return "";

    if (typeof data === "string") {
        const partes = data.split("-");
        if (partes.length === 3) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
    }

    if (data.toDate) {
        return data.toDate().toLocaleDateString("pt-BR");
    }

    return "";
}

function dataDoRegistro(registro) {
    if (registro.data) return registro.data;

    if (registro.criadoEm?.toDate) {
        const data = registro.criadoEm.toDate();
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const dia = String(data.getDate()).padStart(2, "0");

        return `${ano}-${mes}-${dia}`;
    }

    return "";
}
function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);

    if (classe) {
        elemento.className = classe;
    }

    if (texto !== undefined) {
        elemento.textContent = texto;
    }

    return elemento;
}

function mensagem(texto) {
    alert(texto);
}

function mostrarErro(erro) {
    console.error("Erro no Neo Food:", erro);

    if (erro.code === "permission-denied") {
        mensagem(
            "O Firebase bloqueou esta operação. Verifique as regras de segurança do Neo Food."
        );
        return;
    }

    if (erro.code === "unavailable") {
        mensagem(
            "Não foi possível conectar ao Firebase. Verifique sua internet."
        );
        return;
    }

    mensagem(
        "Não foi possível concluir a operação. Tente novamente."
    );
}

function fecharModal(id) {
    const modal = $(id);

    if (modal) {
        modal.classList.remove("active");
    }
}

function abrirModal(id) {
    const modal = $(id);

    if (modal) {
        modal.classList.add("active");
    }
}

function atualizarIcones() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

/* =========================================
   5. NAVEGAÇÃO
========================================= */

function abrirPagina(pageId) {
    const pagina = $(pageId);

    if (!pagina || !pagina.classList.contains("page")) {
        return;
    }

    document.querySelectorAll(".page").forEach(item => {
        item.classList.remove("active");
    });

    pagina.classList.add("active");

    document.querySelectorAll(".menu-item").forEach(item => {
        item.classList.toggle(
            "active",
            item.dataset.page === pageId
        );
    });

    const titulo = $("page-title");

    if (titulo) {
        titulo.textContent = pageNames[pageId] || "Neo Food";
    }

    history.replaceState(null, "", "#" + pageId);

    atualizarIcones();
}

document.querySelectorAll(".menu-item").forEach(item => {
    item.addEventListener("click", event => {
        event.preventDefault();
        abrirPagina(item.dataset.page);
    });
});

document.querySelectorAll(".quick-actions button").forEach(button => {
    button.addEventListener("click", () => {
        abrirPagina(button.dataset.page);
    });
});

/* =========================================
   6. CATEGORIAS
========================================= */

function atualizarCategorias() {
    const filtro = $("filtro-categoria");
    const campo = $("produto-categoria");

    [filtro, campo].forEach(select => {
        if (!select) return;

        const valorAnterior = select.value;

        select.replaceChildren();

        const primeiraOpcao = criarElemento(
            "option",
            "",
            select === filtro
                ? "Todas as categorias"
                : "Selecione uma categoria"
        );

        primeiraOpcao.value = "";
        select.appendChild(primeiraOpcao);

        categorias.forEach(categoria => {
            const opcao = criarElemento(
                "option",
                "",
                categoria.nome
            );

            opcao.value = categoria.id;
            select.appendChild(opcao);
        });

        const valorExiste = [...select.options].some(
            opcao => opcao.value === valorAnterior
        );

        if (valorExiste) {
            select.value = valorAnterior;
        }
    });

    const indicador = $("cardapio-categorias");

    if (indicador) {
        indicador.textContent = categorias.length;
    }
}

function abrirModalCategoria() {
    const formulario = $("form-categoria");

    if (formulario) {
        formulario.reset();
    }

    abrirModal("modal-categoria");

    $("categoria-nome")?.focus();
}

async function salvarCategoria(event) {
    event.preventDefault();

    if (!usuarioAtual) {
        mensagem("Entre na sua conta para cadastrar categorias.");
        return;
    }

    const campoNome = $("categoria-nome");

    const nome = campoNome.value.trim();

    if (!nome) {
        mensagem("Informe o nome da categoria.");
        campoNome.focus();
        return;
    }

    const repetida = categorias.some(categoria =>
        categoria.nome.toLowerCase() === nome.toLowerCase()
    );

    if (repetida) {
        mensagem("Essa categoria já existe.");
        campoNome.focus();
        return;
    }

    try {
        await addDoc(caminhoColecao("categorias"), {
            nome,
            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        });

        $("form-categoria").reset();

        fecharModal("modal-categoria");

        mensagem("Categoria cadastrada com sucesso!");

    } catch (erro) {
        mostrarErro(erro);
    }
}

/* =========================================
   7. MODAL DE PRODUTO
========================================= */

function abrirModalProduto(id = null) {
    const formulario = $("form-produto");

    if (!formulario) return;

    formulario.reset();

    $("produto-id").value = "";
    $("produto-disponivel").checked = true;

    $("titulo-modal-produto").textContent = "Novo produto";

    atualizarCategorias();

    if (categorias.length === 0) {
        mensagem(
            "Antes de cadastrar um produto, cadastre uma categoria."
        );

        abrirModalCategoria();
        return;
    }

    if (id) {
        const produto = produtos.find(item => item.id === id);

        if (!produto) {
            mensagem("Produto não encontrado.");
            return;
        }

        $("titulo-modal-produto").textContent = "Editar produto";

        $("produto-id").value = produto.id;
        $("produto-nome").value = produto.nome || "";
        $("produto-descricao").value = produto.descricao || "";
        $("produto-categoria").value = produto.categoriaId || "";
        $("produto-preco").value = produto.preco || "";
        $("produto-imagem").value = produto.imagem || "";

        $("produto-disponivel").checked =
            produto.disponivel !== false;
    }

    abrirModal("modal-produto");

    $("produto-nome")?.focus();
}

/* =========================================
   8. SALVAR PRODUTO
========================================= */

async function salvarProduto(event) {
    event.preventDefault();

    if (!usuarioAtual) {
        mensagem("Entre na sua conta para cadastrar produtos.");
        return;
    }

    const id = $("produto-id").value;

    const nome = $("produto-nome").value.trim();

    const descricao = $("produto-descricao").value.trim();

    const categoriaId = $("produto-categoria").value;

    const preco = Number($("produto-preco").value);

    const imagem = $("produto-imagem").value.trim();

    const disponivel = $("produto-disponivel").checked;

    if (!nome) {
        mensagem("Informe o nome do produto.");
        return;
    }

    if (!categoriaId) {
        mensagem("Selecione uma categoria.");
        return;
    }

    if (!Number.isFinite(preco) || preco <= 0) {
        mensagem("Informe um preço válido.");
        return;
    }

    const categoria = categorias.find(
        item => item.id === categoriaId
    );

    if (!categoria) {
        mensagem("A categoria selecionada não foi encontrada.");
        return;
    }

    if (imagem) {
        try {
            const url = new URL(imagem);

            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error("Endereço inválido");
            }

        } catch {
            mensagem("Informe um endereço válido para a imagem.");
            return;
        }
    }

    const dados = {
        nome,
        descricao,
        categoriaId,
        categoriaNome: categoria.nome,
        preco,
        imagem,
        disponivel,
        atualizadoEm: serverTimestamp()
    };

    try {
        if (id) {
            await updateDoc(
                caminhoDocumento("produtos", id),
                dados
            );

            mensagem("Produto atualizado com sucesso!");

        } else {
            await addDoc(caminhoColecao("produtos"), {
                ...dados,
                criadoEm: serverTimestamp()
            });

            mensagem("Produto cadastrado com sucesso!");
        }

        $("form-produto").reset();

        fecharModal("modal-produto");

    } catch (erro) {
        mostrarErro(erro);
    }
}

/* =========================================
   9. EDITAR PRODUTO
========================================= */

function editarProduto(id) {
    abrirModalProduto(id);
}

/* =========================================
   10. EXCLUIR PRODUTO
========================================= */

async function excluirProduto(id) {
    const produto = produtos.find(item => item.id === id);

    if (!produto) return;

    const confirmar = confirm(
        `Deseja realmente excluir o produto "${produto.nome}"?`
    );

    if (!confirmar) return;

    try {
        await deleteDoc(
            caminhoDocumento("produtos", id)
        );

        mensagem("Produto excluído com sucesso!");

    } catch (erro) {
        mostrarErro(erro);
    }
}

/* =========================================
   11. DISPONIBILIDADE DO PRODUTO
========================================= */

async function alternarDisponibilidade(id) {
    const produto = produtos.find(item => item.id === id);

    if (!produto) return;

    try {
        await updateDoc(
            caminhoDocumento("produtos", id),
            {
                disponivel: !produto.disponivel,
                atualizadoEm: serverTimestamp()
            }
        );

    } catch (erro) {
        mostrarErro(erro);
    }
}

/* =========================================
   12. RENDERIZAÇÃO DOS PRODUTOS
========================================= */

function renderizarProdutos() {
    const lista = $("lista-produtos");

    if (!lista) return;

    lista.replaceChildren();

    const busca = $("buscar-produto")?.value
        .trim()
        .toLowerCase() || "";

    const categoriaFiltro = $("filtro-categoria")?.value || "";

    const disponibilidade =
        $("filtro-disponibilidade")?.value || "";

    const filtrados = produtos.filter(produto => {
        const texto = (
            (produto.nome || "") + " " +
            (produto.descricao || "")
        ).toLowerCase();

        const combinaBusca = texto.includes(busca);

        const combinaCategoria =
            !categoriaFiltro ||
            produto.categoriaId === categoriaFiltro;

        const combinaDisponibilidade =
            !disponibilidade ||
            (
                disponibilidade === "disponivel" &&
                produto.disponivel !== false
            ) ||
            (
                disponibilidade === "indisponivel" &&
                produto.disponivel === false
            );

        return (
            combinaBusca &&
            combinaCategoria &&
            combinaDisponibilidade
        );
    });

    if (filtrados.length === 0) {
        const vazio = criarElemento("div", "empty-state");

        const icone = criarElemento("i");

        icone.setAttribute("data-lucide", "search");

        const texto = criarElemento(
            "p",
            "",
            produtos.length
                ? "Nenhum produto encontrado com esses filtros."
                : "Você ainda não cadastrou produtos."
        );

        vazio.append(icone, texto);

        lista.appendChild(vazio);

        atualizarIcones();
        return;
    }

    filtrados.forEach(produto => {
        const card = criarElemento("article", "produto-card");

        /* IMAGEM */

        const foto = criarElemento("div", "produto-foto");

        if (produto.imagem) {
            const img = criarElemento("img");

            img.src = produto.imagem;
            img.alt = produto.nome || "Imagem do produto";
            img.loading = "lazy";

            img.addEventListener("error", () => {
                foto.replaceChildren();

                const icone = criarElemento("i");
                icone.setAttribute("data-lucide", "image-off");

                foto.appendChild(icone);

                atualizarIcones();
            });

            foto.appendChild(img);

        } else {
            const icone = criarElemento("i");

            icone.setAttribute("data-lucide", "utensils");

            foto.appendChild(icone);
        }

        /* INFORMAÇÕES */

        const info = criarElemento("div", "produto-info");

        const categoria = categorias.find(
            item => item.id === produto.categoriaId
        );

        const nomeCategoria = categoria
            ? categoria.nome
            : "Sem categoria";

        const categoriaTexto = criarElemento(
            "small",
            "produto-categoria",
            nomeCategoria
        );

        const nome = criarElemento(
            "h4",
            "",
            produto.nome || "Produto sem nome"
        );

        const descricao = criarElemento(
            "p",
            "",
            produto.descricao || "Sem descrição"
        );

        const preco = criarElemento(
            "strong",
            "produto-preco",
            dinheiro(produto.preco)
        );

        const disponivel = produto.disponivel !== false;

        const status = criarElemento(
            "span",
            disponivel
                ? "produto-status status-disponivel"
                : "produto-status status-indisponivel",
            disponivel ? "Disponível" : "Indisponível"
        );

        info.append(
            categoriaTexto,
            nome,
            descricao,
            preco,
            status
        );

        /* AÇÕES */

        const acoes = criarElemento("div", "produto-acoes");

        const botaoEditar = criarElemento(
            "button",
            "acao-editar",
            "Editar"
        );

        botaoEditar.type = "button";

        botaoEditar.addEventListener("click", () => {
            editarProduto(produto.id);
        });

        const botaoStatus = criarElemento(
            "button",
            "acao-status",
            disponivel ? "Desativar" : "Ativar"
        );

        botaoStatus.type = "button";

        botaoStatus.addEventListener("click", () => {
            alternarDisponibilidade(produto.id);
        });

        const botaoExcluir = criarElemento(
            "button",
            "acao-excluir",
            "Excluir"
        );

        botaoExcluir.type = "button";

        botaoExcluir.addEventListener("click", () => {
            excluirProduto(produto.id);
        });

        acoes.append(
            botaoEditar,
            botaoStatus,
            botaoExcluir
        );

        card.append(
            foto,
            info,
            acoes
        );

        lista.appendChild(card);
    });

    atualizarIcones();
}

/* =========================================
   13. INDICADORES DO CARDÁPIO
========================================= */

function atualizarEstatisticas() {
    const total = produtos.length;

    const disponiveis = produtos.filter(
        item => item.disponivel !== false
    ).length;

    const indisponiveis = total - disponiveis;

    if ($("cardapio-total")) {
        $("cardapio-total").textContent = total;
    }

    if ($("cardapio-disponiveis")) {
        $("cardapio-disponiveis").textContent = disponiveis;
    }

    if ($("cardapio-indisponiveis")) {
        $("cardapio-indisponiveis").textContent = indisponiveis;
    }

    if ($("cardapio-categorias")) {
        $("cardapio-categorias").textContent = categorias.length;
    }

    if ($("inicio-produtos")) {
        $("inicio-produtos").textContent = total;
    }
}

/* =========================================
   14. CONEXÃO EM TEMPO REAL
========================================= */

function desconectarCardapio() {
    if (pararProdutos) {
        pararProdutos();
        pararProdutos = null;
    }

    if (pararCategorias) {
        pararCategorias();
        pararCategorias = null;
    }
}

function conectarCardapio() {
    desconectarCardapio();

    /* CATEGORIAS */

    pararCategorias = onSnapshot(
        caminhoColecao("categorias"),

        snapshot => {
            categorias = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            categorias.sort((a, b) =>
                (a.nome || "").localeCompare(b.nome || "")
            );

            atualizarCategorias();
            renderizarProdutos();
            atualizarEstatisticas();
        },

        mostrarErro
    );

    /* PRODUTOS */

    pararProdutos = onSnapshot(
        caminhoColecao("produtos"),

        snapshot => {
            produtos = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            produtos.sort((a, b) =>
                (a.nome || "").localeCompare(b.nome || "")
            );

            renderizarProdutos();
            atualizarEstatisticas();
        },

        mostrarErro
    );
}

/* =========================================
   15. EVENTOS DOS BOTÕES
========================================= */

$("btn-novo-produto")?.addEventListener("click", () => {
    abrirModalProduto();
});

$("btn-nova-categoria")?.addEventListener("click", () => {
    abrirModalCategoria();
});

$("form-produto")?.addEventListener("submit", salvarProduto);

$("form-categoria")?.addEventListener("submit", salvarCategoria);

/* BUSCA */

$("buscar-produto")?.addEventListener("input", () => {
    renderizarProdutos();
});

/* FILTRO DE CATEGORIA */

$("filtro-categoria")?.addEventListener("change", () => {
    renderizarProdutos();
});

/* FILTRO DE DISPONIBILIDADE */

$("filtro-disponibilidade")?.addEventListener("change", () => {
    renderizarProdutos();
});

/* =========================================
   16. FECHAR MODAIS
========================================= */

document.querySelectorAll("[data-fechar]").forEach(button => {
    button.addEventListener("click", () => {
        fecharModal(button.dataset.fechar);
    });
});

document.querySelectorAll(".modal-overlay").forEach(modal => {
    modal.addEventListener("click", event => {
        if (event.target === modal) {
            modal.classList.remove("active");
        }
    });
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        document.querySelectorAll(".modal-overlay").forEach(modal => {
            modal.classList.remove("active");
        });
    }
});

/* =========================================
   17. AUTENTICAÇÃO
========================================= */

onAuthStateChanged(auth, user => {
    usuarioAtual = user;

    if (!user) {
        desconectarCardapio();

        produtos = [];
        categorias = [];

        atualizarCategorias();
        renderizarProdutos();
        atualizarEstatisticas();

        console.log("Neo Food aguardando autenticação.");

        return;
    }

    console.log(
        "Neo Food autenticado. UID:",
        user.uid
    );

    conectarCardapio();
});

/* =========================================
   18. INICIALIZAÇÃO
========================================= */

const paginaInicial = location.hash.replace("#", "");

const paginaValida =
    $(paginaInicial) &&
    $(paginaInicial).classList.contains("page");

abrirPagina(
    paginaValida ? paginaInicial : "inicio"
);

atualizarIcones();

console.log("Neo Food iniciado.");
