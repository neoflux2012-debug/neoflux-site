
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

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
    serverTimestamp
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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* =========================================
   2. ELEMENTOS E ESTADO
========================================= */

const $ = id => document.getElementById(id);

let usuarioAtual = null;
let produtos = [];
let categorias = [];

let pararProdutos = null;
let pararCategorias = null;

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

/*
  Cada estabelecimento possui suas próprias coleções:
  estabelecimentos/{uid}/produtos
  estabelecimentos/{uid}/categorias

  Nesta primeira versão, o UID do usuário é o ID
  do estabelecimento.
*/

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

/* =========================================
   3. NAVEGAÇÃO
========================================= */

function abrirPagina(pageId) {
    const pagina = $(pageId);

    if (!pagina || !pagina.classList.contains("page")) return;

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

    if ($("page-title")) {
        $("page-title").textContent = pageNames[pageId] || "Neo Food";
    }

    history.replaceState(null, "", "#" + pageId);

    if (window.lucide) lucide.createIcons();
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
   4. FUNÇÕES AUXILIARES
========================================= */

function gerarId() {
    return crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function dinheiro(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
}

function mensagem(texto) {
    alert(texto);
}

function mostrarErro(erro) {
    console.error("Neo Food / Firebase:", erro);

    if (erro.code === "permission-denied") {
        mensagem(
            "O Firebase bloqueou esta operação. Precisamos configurar as regras de segurança do Neo Food."
        );
    } else {
        mensagem("Não foi possível concluir a operação. Verifique sua conexão e tente novamente.");
    }
}

/* =========================================
   5. CATEGORIAS
========================================= */

function atualizarCategorias() {
    const filtro = $("filtro-categoria");
    const campo = $("produto-categoria");

    [filtro, campo].forEach(select => {
        if (!select) return;

        const valorAnterior = select.value;
        select.replaceChildren();

        const primeira = criarElemento(
            "option",
            "",
            select === filtro
                ? "Todas as categorias"
                : "Selecione uma categoria"
        );

        primeira.value = "";
        select.appendChild(primeira);

        categorias.forEach(categoria => {
            const option = criarElemento(
                "option",
                "",
                categoria.nome
            );

            option.value = categoria.id;
            select.appendChild(option);
        });

        if ([...select.options].some(option => option.value === valorAnterior)) {
            select.value = valorAnterior;
        }
    });

    $("cardapio-categorias").textContent = categorias.length;
}

async function salvarCategoria(event) {
    event.preventDefault();

    if (!usuarioAtual) return;

    const nome = $("categoria-nome").value.trim();

    if (!nome) {
        mensagem("Informe o nome da categoria.");
        return;
    }

    const repetida = categorias.some(
        categoria => categoria.nome.toLowerCase() === nome.toLowerCase()
    );

    if (repetida) {
        mensagem("Essa categoria já existe.");
        return;
    }

    try {
        await addDoc(caminhoColecao("categorias"), {
            nome,
            criadoEm: serverTimestamp(),
            atualizadoEm: serverTimestamp()
        });

        $("form-categoria").reset();
        $("modal-categoria").classList.remove("active");

        mensagem("Categoria salva na nuvem!");

    } catch (erro) {
        mostrarErro(erro);
    }
}

/* =========================================
   6. FORMULÁRIO DE PRODUTO
========================================= */

function abrirModalProduto(id = null) {
    $("form-produto").reset();
    $("produto-id").value = "";
    $("produto-disponivel").checked = true;
    $("titulo-modal-produto").textContent = "Novo produto";

    atualizarCategorias();

    if (!categorias.length) {
        mensagem("Cadastre uma categoria antes de cadastrar produtos.");
        abrirModalCategoria();
        return;
    }

    if (id) {
        const produto = produtos.find(item => item.id === id);

        if (!produto) return;

        $("titulo-modal-produto").textContent = "Editar produto";
        $("produto-id").value = produto.id;
        $("produto-nome").value = produto.nome;
        $("produto-descricao").value = produto.descricao || "";
        $("produto-categoria").value = produto.categoriaId;
        $("produto-preco").value = produto.preco;
        $("produto-imagem").value = produto.imagem || "";
        $("produto-disponivel").checked = produto.disponivel;
    }

    $("modal-produto").classList.add("active");
}

async function salvarProduto(event) {
    event.preventDefault();

    if (!usuarioAtual) return;

    const id = $("produto-id").value;
    const nome = $("produto-nome").value.trim();
    const descricao = $("produto-descricao").value.trim();
    const categoriaId = $("produto-categoria").value;
    const preco = Number($("produto-preco").value);
    const imagem = $("produto-imagem").value.trim();
    const disponivel = $("produto-disponivel").checked;

    if (!nome || !categoriaId || !Number.isFinite(preco) || preco <= 0) {
        mensagem("Preencha corretamente os campos obrigatórios.");
        return;
    }

    const categoria = categorias.find(item => item.id === categoriaId);

    if (!categoria) {
        mensagem("Categoria não encontrada.");
        return;
    }

    if (imagem) {
        try {
            const url = new URL(imagem);

            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error("URL inválida");
            }
        } catch {
            mensagem("Informe uma URL de imagem válida.");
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
                doc(caminhoColecao("produtos"), id),
                dados
            );
        } else {
            await addDoc(caminhoColecao("produtos"), {
                ...dados,
                criadoEm: serverTimestamp()
            });
        }

        $("modal-produto").classList.remove("active");
        $("form-produto").reset();

        mensagem(id
            ? "Produto atualizado na nuvem!"
            : "Produto cadastrado na nuvem!"
        );

    } catch (erro) {
        mostrarErro(erro);
    }
}

/* =========================================
   7. EDITAR, EXCLUIR E DISPONIBILIDADE
========================================= */

function editarProduto(id) {
    abrirModalProduto(id);
}

async function excluirProduto(id) {
    const produto = produtos.find(item => item.id === id);

    if (!produto) return;

    if (!confirm(`Deseja excluir "${produto.nome}"?`)) return;

    try {
        await deleteDoc(
            doc(caminhoColecao("produtos"), id)
        );

        mensagem("Produto excluído da nuvem!");

    } catch (erro) {
        mostrarErro(erro);
    }
}

async function alternarDisponibilidade(id) {
    const produto = produtos.find(item => item.id === id);

    if (!produto) return;

    try {
        await updateDoc(
            doc(caminhoColecao("produtos"), id),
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
   8. RENDERIZAÇÃO DOS PRODUTOS
========================================= */

function renderizarProdutos() {
    const lista = $("lista-produtos");
    if (!lista) return;

    lista.replaceChildren();

    const busca = $("buscar-produto").value.trim().toLowerCase();
    const categoriaFiltro = $("filtro-categoria").value;
    const disponibilidade = $("filtro-disponibilidade").value;

    const filtrados = produtos.filter(produto => {
        const texto = (
            produto.nome + " " + (produto.descricao || "")
        ).toLowerCase();

        const combinaBusca = texto.includes(busca);
        const combinaCategoria =
            !categoriaFiltro || produto.categoriaId === categoriaFiltro;

        const combinaDisponibilidade =
            !disponibilidade ||
            (disponibilidade === "disponivel" && produto.disponivel) ||
            (disponibilidade === "indisponivel" && !produto.disponivel);

        return combinaBusca && combinaCategoria && combinaDisponibilidade;
    });

    if (!filtrados.length) {
        const vazio = criarElemento("div", "empty-state");
        const icon = criarElemento("i");
        icon.setAttribute("data-lucide", "search");

        vazio.append(
            icon,
            criarElemento("p", "", "Nenhum produto encontrado.")
        );

        lista.appendChild(vazio);
    }

    filtrados.forEach(produto => {
        const card = criarElemento("article", "produto-card");
        const foto = criarElemento("div", "produto-foto");

        if (produto.imagem) {
            const img = criarElemento("img");
            img.src = produto.imagem;
            img.alt = produto.nome;
            img.loading = "lazy";

            img.addEventListener("error", () => {
                foto.replaceChildren();

                const icon = criarElemento("i");
                icon.setAttribute("data-lucide", "image-off");
                foto.appendChild(icon);

                if (window.lucide) lucide.createIcons();
            });

            foto.appendChild(img);
        } else {
            const icon = criarElemento("i");
            icon.setAttribute("data-lucide", "utensils");
            foto.appendChild(icon);
        }

        const info = criarElemento("div", "produto-info");

        const categoria = categorias.find(
            item => item.id === produto.categoriaId
        );

        info.append(
            criarElemento(
                "small",
                "produto-categoria",
                categoria ? categoria.nome : "Sem categoria"
            ),
            criarElemento("h4", "", produto.nome),
            criarElemento(
                "p",
                "",
                produto.descricao || "Sem descrição"
            ),
            criarElemento(
                "strong",
                "produto-preco",
                dinheiro(produto.preco)
            ),
            criarElemento(
                "span",
                produto.disponivel
                    ? "produto-status disponivel"
                    : "produto-status indisponivel",
                produto.disponivel ? "Disponível" : "Indisponível"
            )
        );

        const acoes = criarElemento("div", "produto-acoes");

        const editar = criarElemento("button", "acao-editar", "Editar");
        editar.type = "button";
        editar.addEventListener("click", () => editarProduto(produto.id));

        const status = criarElemento(
            "button",
            "acao-status",
            produto.disponivel ? "Desativar" : "Ativar"
        );
        status.type = "button";
        status.addEventListener("click", () => {
            alternarDisponibilidade(produto.id);
        });

        const excluir = criarElemento("button", "acao-excluir", "Excluir");
        excluir.type = "button";
        excluir.addEventListener("click", () => excluirProduto(produto.id));

        acoes.append(editar, status, excluir);
        card.append(foto, info, acoes);
        lista.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
}

/* =========================================
   9. INDICADORES
========================================= */

function atualizarEstatisticas() {
    $("cardapio-total").textContent = produtos.length;

    $("cardapio-disponiveis").textContent =
        produtos.filter(item => item.disponivel).length;

    $("cardapio-indisponiveis").textContent =
        produtos.filter(item => !item.disponivel).length;

    $("cardapio-categorias").textContent = categorias.length;
    $("inicio-produtos").textContent = produtos.length;
}

/* =========================================
   10. ATUALIZAÇÃO EM TEMPO REAL
========================================= */

function conectarCardapio() {
    if (pararProdutos) pararProdutos();
    if (pararCategorias) pararCategorias();

    pararCategorias = onSnapshot(
        caminhoColecao("categorias"),
        snapshot => {
            categorias = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            categorias.sort((a, b) => a.nome.localeCompare(b.nome));

            atualizarCategorias();
            renderizarProdutos();
            atualizarEstatisticas();

        },
        mostrarErro
    );

    pararProdutos = onSnapshot(
        caminhoColecao("produtos"),
        snapshot => {
            produtos = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            produtos.sort((a, b) => a.nome.localeCompare(b.nome));

            renderizarProdutos();
            atualizarEstatisticas();

        },
        mostrarErro
    );
}

/* =========================================
   11. EVENTOS
========================================= */

$("btn-novo-produto").addEventListener("click", () => {
    abrirModalProduto();
});

$("btn-nova-categoria").addEventListener("click", () => {
    $("categoria-nome").value = "";
    $("modal-categoria").classList.add("active");
});

$("form-produto").addEventListener("submit", salvarProduto);
$("form-categoria").addEventListener("submit", salvarCategoria);

$("buscar-produto").addEventListener("input", renderizarProdutos);
$("filtro-categoria").addEventListener("change", renderizarProdutos);
$("filtro-disponibilidade").addEventListener("change", renderizarProdutos);

document.querySelectorAll("[data-fechar]").forEach(button => {
    button.addEventListener("click", () => {
        $(button.dataset.fechar).classList.remove("active");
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
   12. AUTENTICAÇÃO
========================================= */

onAuthStateChanged(auth, user => {
    usuarioAtual = user;

    if (!user) {
        if (pararProdutos) pararProdutos();
        if (pararCategorias) pararCategorias();

        produtos = [];
        categorias = [];

        renderizarProdutos();
        atualizarEstatisticas();

        mensagem(
            "Você precisa entrar com sua conta para acessar o Neo Food."
        );

        return;
    }

    console.log("Neo Food autenticado:", user.uid);

    conectarCardapio();
});

/* =========================================
   13. INICIALIZAÇÃO
========================================= */

const paginaInicial = location.hash.replace("#", "");

abrirPagina(
    $(paginaInicial) && $(paginaInicial).classList.contains("page")
        ? paginaInicial
        : "inicio"
);

if (window.lucide) lucide.createIcons();

console.log("Neo Food iniciado. Firebase conectado.");
