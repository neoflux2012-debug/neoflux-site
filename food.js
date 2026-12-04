import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged,
    EmailAuthProvider,
    reauthenticateWithCredential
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
    runTransaction,
    getDoc,
    setDoc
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
let pedidos = [];
let despesas = [];
let vendas = [];
let ingredientes = [];
let funcionarios = [];
let usuariosPonto = [];
let registrosPonto = [];

let pararUsuariosPonto = null;
let pararRegistrosPonto = null;
let pararProdutos = null;
let pararCategorias = null;
let pararPedidos = null;
let pararDespesas = null;
let pararVendas = null;
let pararEstoque = null;
let pararFuncionarios = null;
let gerenteAutenticado = false;
const pageNames = {
    ponto: "Ponto Eletrônico",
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
   14. CADASTRO E CÁLCULO DE PEDIDOS
========================================= */

function criarLinhaItemPedido() {
    const linha = criarElemento("div", "pedido-item-linha");

    const select = criarElemento("select", "pedido-item-produto");
    select.required = true;

    const opcaoInicial = criarElemento(
        "option",
        "",
        "Selecione um produto"
    );
    opcaoInicial.value = "";
    select.appendChild(opcaoInicial);

    produtos
        .filter(produto => produto.disponivel !== false)
        .forEach(produto => {
            const opcao = criarElemento(
                "option",
                "",
                `${produto.nome} — ${dinheiro(produto.preco)}`
            );

            opcao.value = produto.id;
            select.appendChild(opcao);
        });

    const quantidade = criarElemento(
        "input",
        "pedido-item-quantidade"
    );
    quantidade.type = "number";
    quantidade.min = "1";
    quantidade.step = "1";
    quantidade.value = "1";
    quantidade.required = true;

    const remover = criarElemento(
        "button",
        "remover-item",
        "×"
    );
    remover.type = "button";
    remover.title = "Remover item";

    linha.append(select, quantidade, remover);

    return linha;
}

function atualizarItensDoPedido() {
    const area = $("pedido-itens");

    if (!area) return;

    area.replaceChildren(criarLinhaItemPedido());

    atualizarTotalPedido();
}

function abrirModalPedido() {
    if (!usuarioAtual) {
        mensagem("Entre na sua conta para registrar pedidos.");
        return;
    }

    const disponiveis = produtos.filter(
        produto => produto.disponivel !== false
    );

    if (disponiveis.length === 0) {
        mensagem("Cadastre pelo menos um produto disponível no Cardápio.");
        abrirPagina("cardapio");
        return;
    }

    $("form-pedido")?.reset();

    atualizarItensDoPedido();

    abrirModal("modal-pedido");
}

function adicionarItemPedido() {
    const area = $("pedido-itens");

    if (!area) return;

    area.appendChild(criarLinhaItemPedido());

    atualizarTotalPedido();
}

function atualizarTotalPedido() {
    const area = $("pedido-itens");

    if (!area) return;

    let total = 0;

    area.querySelectorAll(".pedido-item-linha").forEach(linha => {
        const produtoId = linha.querySelector(
            ".pedido-item-produto"
        )?.value;

        const quantidade = Number(
            linha.querySelector(".pedido-item-quantidade")?.value
        );

        const produto = produtos.find(
            item => item.id === produtoId
        );

        if (
            produto &&
            Number.isInteger(quantidade) &&
            quantidade > 0
        ) {
            total += Number(produto.preco) * quantidade;
        }
    });

    const campoTotal = $("pedido-total-preview");

    if (campoTotal) {
        campoTotal.textContent = dinheiro(total);
    }

    return total;
}

function coletarItensPedido() {
    const area = $("pedido-itens");

    if (!area) return [];

    const itens = [];

    area.querySelectorAll(".pedido-item-linha").forEach(linha => {
        const produtoId = linha.querySelector(
            ".pedido-item-produto"
        )?.value;

        const quantidade = Number(
            linha.querySelector(".pedido-item-quantidade")?.value
        );

        const produto = produtos.find(
            item => item.id === produtoId
        );

        if (
            !produto ||
            produto.disponivel === false ||
            !Number.isInteger(quantidade) ||
            quantidade < 1
        ) {
            return;
        }

        itens.push({
            produtoId: produto.id,
            nome: produto.nome,
            quantidade,
            preco: Number(produto.preco),
            subtotal: Number(produto.preco) * quantidade
        });
    });

    return itens;
}

async function salvarPedido(event) {
    event.preventDefault();

    if (!usuarioAtual) {
        mensagem("Entre na sua conta para registrar pedidos.");
        return;
    }

    const itens = coletarItensPedido();

    if (itens.length === 0) {
        mensagem("Adicione pelo menos um produto válido ao pedido.");
        return;
    }

    const total = itens.reduce(
        (soma, item) => soma + item.subtotal,
        0
    );

    const data = dataLocalHoje();

    const dadosPedido = {
        cliente: $("pedido-cliente").value.trim(),
        origem: $("pedido-origem").value,
        modalidade: $("pedido-modalidade").value,
        itens,
        total,
        observacao: $("pedido-observacao").value.trim(),
        status: "recebido",
        data,
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp()
    };

    const botaoSalvar = $("form-pedido").querySelector(
        'button[type="submit"]'
    );

    if (botaoSalvar) {
        botaoSalvar.disabled = true;
        botaoSalvar.textContent = "Salvando...";
    }

    try {
        const contadorId = `contador-pedidos-${data}`;
        const contadorRef = caminhoDocumento(
            "configuracoes",
            contadorId
        );

        const pedidoRef = doc(caminhoColecao("pedidos"));

        const senha = await runTransaction(db, async transaction => {
            const contadorSnapshot = await transaction.get(contadorRef);

            const ultimoNumero = contadorSnapshot.exists()
                ? Number(contadorSnapshot.data().ultimoNumero || 0)
                : 0;

            const proximaSenha = ultimoNumero + 1;

            transaction.set(contadorRef, {
                data,
                ultimoNumero: proximaSenha,
                atualizadoEm: serverTimestamp()
            });

            transaction.set(pedidoRef, {
                ...dadosPedido,
                senha: proximaSenha
            });

            return proximaSenha;
        });

        $("form-pedido").reset();
        fecharModal("modal-pedido");

        mensagem(`Pedido número ${senha} registrado com sucesso!`);

    } catch (erro) {
        mostrarErro(erro);

    } finally {
        if (botaoSalvar) {
            botaoSalvar.disabled = false;
            botaoSalvar.textContent = "Criar pedido";
        }
    }
}

/* =========================================
   RENDERIZAÇÃO E ANDAMENTO DOS PEDIDOS
========================================= */

function alterarStatusPedido(id, novoStatus) {
    const pedido = pedidos.find(item => item.id === id);

    if (!pedido || !usuarioAtual) return;

    const statusPermitidos = {
        recebido: "preparo",
        preparo: "feito"
    };

    if (statusPermitidos[pedido.status] !== novoStatus) {
        return;
    }

    updateDoc(caminhoDocumento("pedidos", id), {
        status: novoStatus,
        atualizadoEm: serverTimestamp()
    }).catch(mostrarErro);
}

function criarCardPedido(pedido) {
    const card = criarElemento("article", "pedido-card");

    const topo = criarElemento("div", "pedido-card-topo");

    const senha = criarElemento(
        "strong",
        "pedido-senha",
        `Senha ${pedido.senha ?? "—"}`
    );

    const cliente = criarElemento(
        "span",
        "pedido-cliente",
        pedido.cliente || "Cliente não informado"
    );

    topo.append(senha, cliente);

    const detalhes = criarElemento("div", "pedido-detalhes");

    const origem = {
        balcao: "Balcão",
        telefone: "Telefone",
        marketplace: "Marketplace"
    };

    const modalidade = {
        retirada: "Retirada",
        entrega: "Entrega"
    };

    detalhes.appendChild(
        criarElemento(
            "small",
            "",
            `${origem[pedido.origem] || pedido.origem || "Origem não informada"} • ${modalidade[pedido.modalidade] || pedido.modalidade || ""}`
        )
    );

    const listaItens = criarElemento("div", "pedido-card-itens");

    (pedido.itens || []).forEach(item => {
        listaItens.appendChild(
            criarElemento(
                "p",
                "",
                `${item.quantidade}x ${item.nome}`
            )
        );
    });

    const observacao = pedido.observacao
        ? criarElemento(
            "p",
            "pedido-observacao",
            `Obs.: ${pedido.observacao}`
        )
        : null;

    const rodape = criarElemento("div", "pedido-card-rodape");

    rodape.appendChild(
        criarElemento(
            "strong",
            "",
            dinheiro(pedido.total)
        )
    );

    if (pedido.status === "recebido") {
        const botao = criarElemento(
            "button",
            "primary-button",
            "Iniciar preparo"
        );

        botao.type = "button";
        botao.addEventListener("click", () => {
            alterarStatusPedido(pedido.id, "preparo");
        });

        rodape.appendChild(botao);
    }

    if (pedido.status === "preparo") {
        const botao = criarElemento(
            "button",
            "primary-button",
            "Marcar como feito"
        );

        botao.type = "button";
        botao.addEventListener("click", () => {
            alterarStatusPedido(pedido.id, "feito");
        });

        rodape.appendChild(botao);
    }

    card.append(topo, detalhes, listaItens);

    if (observacao) {
        card.appendChild(observacao);
    }

    card.appendChild(rodape);

    return card;
}

function renderizarPedidos() {
    const colunas = {
        recebido: $("lista-recebidos"),
        preparo: $("lista-preparo"),
        feito: $("lista-feitos")
    };

    Object.values(colunas).forEach(coluna => {
        coluna?.replaceChildren();
    });

    const busca = $("buscar-pedido")?.value
        .trim()
        .toLowerCase() || "";

    const filtro = $("filtro-pedidos")?.value || "";

    const contagens = {
        recebido: 0,
        preparo: 0,
        feito: 0
    };

    pedidos.forEach(pedido => {
        if (contagens[pedido.status] !== undefined) {
            contagens[pedido.status]++;
        }
    });

    if ($("pedidos-recebidos")) {
        $("pedidos-recebidos").textContent = contagens.recebido;
    }

    if ($("pedidos-preparo")) {
        $("pedidos-preparo").textContent = contagens.preparo;
    }

    if ($("pedidos-feitos")) {
        $("pedidos-feitos").textContent = contagens.feito;
    }

    if ($("contador-recebidos")) {
        $("contador-recebidos").textContent = contagens.recebido;
    }

    if ($("contador-preparo")) {
        $("contador-preparo").textContent = contagens.preparo;
    }

    if ($("contador-feitos")) {
        $("contador-feitos").textContent = contagens.feito;
    }

    const filtrados = [...pedidos]
        .filter(pedido => {
            const texto = [
                pedido.senha,
                pedido.cliente,
                ...(pedido.itens || []).map(item => item.nome)
            ].join(" ").toLowerCase();

            return (
                texto.includes(busca) &&
                (!filtro || pedido.status === filtro)
            );
        })
        .sort((a, b) => Number(b.senha || 0) - Number(a.senha || 0));

    filtrados.forEach(pedido => {
        const coluna = colunas[pedido.status];

        if (coluna) {
            coluna.appendChild(criarCardPedido(pedido));
        }
    });

    Object.entries(colunas).forEach(([status, coluna]) => {
        if (coluna && coluna.children.length === 0) {
            coluna.appendChild(
                criarElemento(
                    "p",
                    "pedido-vazio",
                    filtro && filtro !== status
                        ? "Pedidos ocultos pelo filtro."
                        : "Nenhum pedido nesta etapa."
                )
            );
        }
    });

    atualizarPedidosInicio();
}

function atualizarPedidosInicio() {
    const hoje = dataLocalHoje();

    const pedidosHoje = pedidos.filter(
        pedido => pedido.data === hoje
    );

    const emPreparacao = pedidosHoje.filter(
        pedido => pedido.status === "preparo"
    );

    const feitosHoje = pedidosHoje.filter(
        pedido => pedido.status === "feito"
    );

    const faturamentoHoje = feitosHoje.reduce(
        (total, pedido) => total + Number(pedido.total || 0),
        0
    );

    if ($("inicio-pedidos")) {
        $("inicio-pedidos").textContent = pedidosHoje.length;
    }

    if ($("inicio-preparacao")) {
        $("inicio-preparacao").textContent = emPreparacao.length;
    }

    if ($("inicio-faturamento")) {
        $("inicio-faturamento").textContent = dinheiro(faturamentoHoje);
    }

    const recentes = $("inicio-pedidos-recentes");

    if (!recentes) return;

    recentes.replaceChildren();

    pedidosHoje
        .slice()
        .sort((a, b) => Number(b.senha || 0) - Number(a.senha || 0))
        .slice(0, 5)
        .forEach(pedido => {
            const linha = criarElemento("div", "pedido-recente");

            linha.append(
                criarElemento("strong", "", `Senha ${pedido.senha}`),
                criarElemento(
                    "span",
                    "",
                    pedido.cliente || "Cliente não informado"
                ),
                criarElemento(
                    "small",
                    "",
                    pedido.status === "preparo"
                        ? "Em preparo"
                        : pedido.status === "feito"
                            ? "Feito"
                            : "Recebido"
                )
            );

            recentes.appendChild(linha);
        });

    if (pedidosHoje.length === 0) {
        recentes.appendChild(
            criarElemento(
                "p",
                "pedido-vazio",
                "Nenhum pedido registrado hoje."
            )
        );
    }
}

/* =========================================
   MÓDULO DE ESTOQUE
========================================= */

function abrirModalIngrediente(ingrediente = null) {
    const form = $("form-ingrediente");
    if (!form) return;

    form.reset();

    $("ingrediente-id").value = ingrediente?.id || "";
    $("ingrediente-nome").value = ingrediente?.nome || "";
    $("ingrediente-unidade").value = ingrediente?.unidade || "";
    $("ingrediente-quantidade").value =
        ingrediente?.quantidade ?? "";
    $("ingrediente-minimo").value =
        ingrediente?.minimo ?? "";
    $("ingrediente-custo").value =
        ingrediente?.custo ?? "";

    $("titulo-modal-ingrediente").textContent =
        ingrediente ? "Editar ingrediente" : "Novo ingrediente";

    abrirModal("modal-ingrediente");
}

async function salvarIngrediente(event) {
    event.preventDefault();

    if (!usuarioAtual) {
        mensagem("Faça login para cadastrar ingredientes.");
        return;
    }

    const id = $("ingrediente-id").value;

    const ingrediente = {
        nome: $("ingrediente-nome").value.trim(),
        unidade: $("ingrediente-unidade").value,
        quantidade: Number($("ingrediente-quantidade").value),
        minimo: Number($("ingrediente-minimo").value),
        custo: Number($("ingrediente-custo").value),
        atualizadoEm: serverTimestamp()
    };

    if (
        !ingrediente.nome ||
        !ingrediente.unidade ||
        !Number.isFinite(ingrediente.quantidade) ||
        !Number.isFinite(ingrediente.minimo) ||
        !Number.isFinite(ingrediente.custo) ||
        ingrediente.quantidade < 0 ||
        ingrediente.minimo < 0 ||
        ingrediente.custo < 0
    ) {
        mensagem("Confira os dados informados. Os valores não podem ser negativos.");
        return;
    }

    try {
        if (id) {
            await updateDoc(
                caminhoDocumento("estoque", id),
                ingrediente
            );
        } else {
            ingrediente.criadoEm = serverTimestamp();

            await addDoc(
                caminhoColecao("estoque"),
                ingrediente
            );
        }

        fecharModal("modal-ingrediente");
        $("form-ingrediente").reset();

        mensagem(
            id
                ? "Ingrediente atualizado com sucesso!"
                : "Ingrediente cadastrado com sucesso!"
        );

    } catch (erro) {
        mostrarErro(erro);
    }
}

function renderizarEstoque() {
    const lista = $("lista-estoque");
    if (!lista) return;

    lista.innerHTML = "";

    const busca = ($("buscar-ingrediente")?.value || "")
        .trim()
        .toLocaleLowerCase("pt-BR");

    const filtro = $("filtro-estoque")?.value || "";

    const filtrados = ingredientes.filter(item => {
        const nome = (item.nome || "").toLocaleLowerCase("pt-BR");

        const baixo = Number(item.quantidade || 0) <=
            Number(item.minimo || 0);

        const zerado = Number(item.quantidade || 0) <= 0;

        const correspondeBusca = nome.includes(busca);

        const correspondeFiltro =
            !filtro ||
            (filtro === "baixo" && baixo && !zerado) ||
            (filtro === "zerado" && zerado) ||
            (filtro === "adequado" && !baixo);

        return correspondeBusca && correspondeFiltro;
    });

    if (filtrados.length === 0) {
        const linha = criarElemento("tr");
        const celula = criarElemento(
            "td",
            "estoque-vazio",
            ingredientes.length
                ? "Nenhum ingrediente encontrado."
                : "Nenhum ingrediente cadastrado."
        );

        celula.colSpan = 6;
        linha.appendChild(celula);
        lista.appendChild(linha);
    }

    filtrados.forEach(item => {
        const quantidade = Number(item.quantidade || 0);
        const minimo = Number(item.minimo || 0);
        const custo = Number(item.custo || 0);

        const zerado = quantidade <= 0;
        const baixo = quantidade <= minimo;

        const situacao = zerado
            ? "Zerado"
            : baixo
                ? "Estoque baixo"
                : "Adequado";

        const classeSituacao = zerado
            ? "zerado"
            : baixo
                ? "baixo"
                : "adequado";

        const linha = criarElemento("tr");

        const nome = criarElemento("td");
        nome.appendChild(criarElemento("strong", "", item.nome || ""));
        nome.appendChild(
            criarElemento("small", "", item.unidade || "")
        );

        const quantidadeCelula = criarElemento(
            "td",
            "",
            `${quantidade} ${item.unidade || ""}`
        );

        const minimoCelula = criarElemento(
            "td",
            "",
            `${minimo} ${item.unidade || ""}`
        );

        const custoCelula = criarElemento(
            "td",
            "",
            dinheiro(custo)
        );

        const situacaoCelula = criarElemento("td");
        situacaoCelula.appendChild(
            criarElemento(
                "span",
                `estoque-status ${classeSituacao}`,
                situacao
            )
        );

        const acoes = criarElemento("td", "estoque-acoes");

        const editar = criarElemento("button", "secondary-button", "Editar");
        editar.type = "button";
        editar.dataset.acao = "editar";
        editar.dataset.id = item.id;

        const excluir = criarElemento("button", "secondary-button", "Excluir");
        excluir.type = "button";
        excluir.dataset.acao = "excluir";
        excluir.dataset.id = item.id;

        acoes.append(editar, excluir);

        linha.append(
            nome,
            quantidadeCelula,
            minimoCelula,
            custoCelula,
            situacaoCelula,
            acoes
        );

        lista.appendChild(linha);
    });

    atualizarResumoEstoque();
}

function atualizarResumoEstoque() {
    const total = ingredientes.length;

    const adequados = ingredientes.filter(item =>
        Number(item.quantidade || 0) > Number(item.minimo || 0)
    ).length;

    const baixos = ingredientes.filter(item => {
        const quantidade = Number(item.quantidade || 0);
        const minimo = Number(item.minimo || 0);

        return quantidade > 0 && quantidade <= minimo;
    }).length;

    const valor = ingredientes.reduce((soma, item) => {
        return soma +
            Number(item.quantidade || 0) *
            Number(item.custo || 0);
    }, 0);

    if ($("estoque-total")) {
        $("estoque-total").textContent = total;
    }

    if ($("estoque-adequado")) {
        $("estoque-adequado").textContent = adequados;
    }

    if ($("estoque-baixo")) {
        $("estoque-baixo").textContent = baixos;
    }

    if ($("estoque-valor")) {
        $("estoque-valor").textContent = dinheiro(valor);
    }
}

async function excluirIngrediente(id) {
    const ingrediente = ingredientes.find(item => item.id === id);
    if (!ingrediente) return;

    const confirmar = confirm(
        `Deseja realmente excluir "${ingrediente.nome}" do estoque?`
    );

    if (!confirmar) return;

    try {
        await deleteDoc(caminhoDocumento("estoque", id));
        mensagem("Ingrediente excluído com sucesso!");
    } catch (erro) {
        mostrarErro(erro);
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

    if (pararEstoque) {
        pararEstoque();
        pararEstoque = null;
    }

    if (pararCategorias) {
        pararCategorias();
        pararCategorias = null;
    }

    if (pararPedidos) {
        pararPedidos();
        pararPedidos = null;
    }

    desconectarPonto();
    desconectarFuncionarios();
}


function conectarCardapio() {
    desconectarCardapio();

    /* ESTOQUE */

    pararEstoque = onSnapshot(
        caminhoColecao("estoque"),

        snapshot => {
            ingredientes = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            ingredientes.sort((a, b) =>
                (a.nome || "").localeCompare(b.nome || "")
            );

            renderizarEstoque();
        },

        mostrarErro
    );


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


    /* PEDIDOS */

    pararPedidos = onSnapshot(
        caminhoColecao("pedidos"),

        snapshot => {
            pedidos = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            renderizarPedidos();
        },

        mostrarErro
    );

    // CONECTAR PONTO ELETRÔNICO
    conectarPonto();

    // CONECTAR FUNCIONÁRIOS
    conectarFuncionarios();

}
/* =========================================
   MÓDULO DE FUNCIONÁRIOS
========================================= */

function abrirModalFuncionario(id = null) {
    const form = $("form-funcionario");
    if (!form) return;

    form.reset();
    $("funcionario-id").value = "";

    const funcionario = id
        ? funcionarios.find(item => item.id === id)
        : null;

    if (id && !funcionario) {
        mensagem("Funcionário não encontrado.");
        return;
    }

    if (funcionario) {
        $("funcionario-id").value = funcionario.id;
        $("funcionario-nome").value = funcionario.nome || "";
        $("funcionario-telefone").value = funcionario.telefone || "";
        $("funcionario-cargo").value = funcionario.cargo || "";
        $("funcionario-salario").value = funcionario.salario ?? 0;
        $("funcionario-admissao").value = funcionario.dataAdmissao || "";
    }

    $("titulo-modal-funcionario").textContent =
        funcionario ? "Editar funcionário" : "Novo funcionário";

    abrirModal("modal-funcionario");
}

async function salvarFuncionario(event) {
    event.preventDefault();

    if (!usuarioAtual) {
        mensagem("Entre na sua conta para cadastrar funcionários.");
        return;
    }

    const id = $("funcionario-id").value;
    const nome = $("funcionario-nome").value.trim();
    const telefone = $("funcionario-telefone").value.trim();
    const cargo = $("funcionario-cargo").value.trim();
    const salario = Number($("funcionario-salario").value);
    const dataAdmissao = $("funcionario-admissao").value;

    if (!nome || !cargo || !dataAdmissao) {
        mensagem("Preencha nome, cargo e data de admissão.");
        return;
    }

    if (!Number.isFinite(salario) || salario < 0) {
        mensagem("Informe um salário válido.");
        return;
    }

    const duplicado = funcionarios.some(item =>
        item.id !== id &&
        (item.nome || "").trim().toLowerCase() === nome.toLowerCase()
    );

    if (duplicado) {
        mensagem("Já existe um funcionário cadastrado com esse nome.");
        return;
    }

    const dados = {
        nome,
        telefone,
        cargo,
        salario,
        dataAdmissao,
        atualizadoEm: serverTimestamp()
    };

    try {
        if (id) {
            await updateDoc(
                caminhoDocumento("funcionarios", id),
                dados
            );

            mensagem("Funcionário atualizado com sucesso!");

        } else {
            await addDoc(caminhoColecao("funcionarios"), {
                ...dados,
                ativo: true,
                criadoEm: serverTimestamp()
            });

            mensagem("Funcionário cadastrado com sucesso!");
        }

        $("form-funcionario").reset();
        fecharModal("modal-funcionario");

    } catch (erro) {
        mostrarErro(erro);
    }
}

function renderizarFuncionarios() {
    const lista = $("lista-funcionarios");
    if (!lista) return;

    lista.replaceChildren();

    const busca = $("buscar-funcionario")?.value
        .trim().toLowerCase() || "";

    const filtro = $("filtro-status-funcionario")?.value || "";

    const filtrados = funcionarios
        .filter(item => {
            const texto = `${item.nome || ""} ${item.cargo || ""} ${item.telefone || ""}`.toLowerCase();

            const ativo = item.ativo !== false;

            const combinaStatus =
                !filtro ||
                (filtro === "ativo" && ativo) ||
                (filtro === "inativo" && !ativo);

            return texto.includes(busca) && combinaStatus;
        })
        .sort((a, b) =>
            (a.nome || "").localeCompare(b.nome || "")
        );

    const ativos = funcionarios.filter(
        item => item.ativo !== false
    );

    const folha = ativos.reduce(
        (total, item) => total + Number(item.salario || 0),
        0
    );

    if ($("funcionarios-total")) {
        $("funcionarios-total").textContent = funcionarios.length;
    }

    if ($("funcionarios-ativos")) {
        $("funcionarios-ativos").textContent = ativos.length;
    }

    if ($("funcionarios-inativos")) {
        $("funcionarios-inativos").textContent =
            funcionarios.length - ativos.length;
    }

    if ($("funcionarios-folha")) {
        $("funcionarios-folha").textContent = dinheiro(folha);
    }

    if (filtrados.length === 0) {
        const linha = criarElemento("tr");

        const celula = criarElemento(
            "td",
            "estoque-vazio",
            funcionarios.length
                ? "Nenhum funcionário encontrado com esses filtros."
                : "Nenhum funcionário cadastrado."
        );

        celula.colSpan = 6;
        linha.appendChild(celula);
        lista.appendChild(linha);
        return;
    }

    filtrados.forEach(funcionario => {
        const linha = criarElemento("tr");
        const ativo = funcionario.ativo !== false;

        const nome = criarElemento(
            "td", "", funcionario.nome || "—"
        );

        const cargo = criarElemento(
            "td", "", funcionario.cargo || "—"
        );

        const telefone = criarElemento(
            "td", "", funcionario.telefone || "—"
        );

        const salario = criarElemento(
            "td", "", dinheiro(funcionario.salario)
        );

        const status = criarElemento(
            "td",
            ativo ? "status-ativo" : "status-inativo",
            ativo ? "Ativo" : "Inativo"
        );

        const acoes = criarElemento("td");

        const editar = criarElemento(
            "button", "acao-editar", "Editar"
        );

        editar.type = "button";
        editar.dataset.acao = "editar-funcionario";
        editar.dataset.id = funcionario.id;

        const alternar = criarElemento(
            "button",
            ativo ? "acao-status" : "acao-editar",
            ativo ? "Inativar" : "Reativar"
        );

        alternar.type = "button";
        alternar.dataset.acao = "alternar-funcionario";
        alternar.dataset.id = funcionario.id;

        acoes.append(editar, alternar);

        linha.append(
            nome,
            cargo,
            telefone,
            salario,
            status,
            acoes
        );

        lista.appendChild(linha);
    });

    atualizarIcones();
}

async function alternarStatusFuncionario(id) {
    const funcionario = funcionarios.find(
        item => item.id === id
    );

    if (!funcionario) return;

    const vaiAtivar = funcionario.ativo === false;

    const confirmar = confirm(
        vaiAtivar
            ? `Deseja reativar ${funcionario.nome}?`
            : `Deseja inativar ${funcionario.nome}? O cadastro e o histórico serão mantidos.`
    );

    if (!confirmar) return;

    try {
        await updateDoc(
            caminhoDocumento("funcionarios", id),
            {
                ativo: vaiAtivar,
                atualizadoEm: serverTimestamp()
            }
        );

        mensagem(
            vaiAtivar
                ? "Funcionário reativado com sucesso!"
                : "Funcionário inativado com sucesso!"
        );

    } catch (erro) {
        mostrarErro(erro);
    }
}

function desconectarFuncionarios() {
    if (pararFuncionarios) {
        pararFuncionarios();
        pararFuncionarios = null;
    }
}

function conectarFuncionarios() {
    desconectarFuncionarios();

    pararFuncionarios = onSnapshot(
        caminhoColecao("funcionarios"),

        snapshot => {
            funcionarios = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            renderizarFuncionarios();

            // Atualiza o painel do gerente em tempo real
            if (gerenteAutenticado) {
                renderizarPainelGerente();
            }
        },

        mostrarErro
    );
}
/* =========================================
   PONTO ELETRÔNICO — FIRESTORE
========================================= */

function dataHoraPonto() {
    const agora = new Date();

    const data = [
        agora.getFullYear(),
        String(agora.getMonth() + 1).padStart(2, "0"),
        String(agora.getDate()).padStart(2, "0")
    ].join("-");

    const hora = [
        String(agora.getHours()).padStart(2, "0"),
        String(agora.getMinutes()).padStart(2, "0"),
        String(agora.getSeconds()).padStart(2, "0")
    ].join(":");

    return { data, hora };
}

async function salvarUsuarioPonto(event) {
    event.preventDefault();

    if (!usuarioAtual) {
        mensagem("Entre na sua conta para cadastrar usuários.");
        return;
    }

    const campo = $("nome-usuario-ponto");
    const nome = campo.value.trim();

    if (!nome) {
        mensagem("Digite o nome do funcionário.");
        campo.focus();
        return;
    }

    const existe = usuariosPonto.some(usuario =>
        usuario.nome.toLowerCase() === nome.toLowerCase()
    );

    if (existe) {
        mensagem("Esse usuário já está cadastrado.");
        campo.focus();
        return;
    }

    try {
        await addDoc(caminhoColecao("usuariosPonto"), {
            nome,
            ativo: true,
            criadoEm: serverTimestamp()
        });

        $("form-usuario-ponto").reset();
        mensagem("Usuário cadastrado com sucesso!");

    } catch (erro) {
        mostrarErro(erro);
    }
}

function renderizarUsuariosPonto() {
    const lista = $("lista-usuarios-ponto");
    const filtro = $("filtro-usuario-ponto");

    if (!lista) return;

    lista.replaceChildren();

    if (filtro) {
        const valorAnterior = filtro.value;

        filtro.replaceChildren();

        const todos = criarElemento(
            "option",
            "",
            "Todos os funcionários"
        );

        todos.value = "";
        filtro.appendChild(todos);

        usuariosPonto.forEach(usuario => {
            const opcao = criarElemento(
                "option",
                "",
                usuario.nome
            );

            opcao.value = usuario.id;
            filtro.appendChild(opcao);
        });

        if ([...filtro.options].some(opcao => opcao.value === valorAnterior)) {
            filtro.value = valorAnterior;
        }
    }

    if ($("ponto-total-usuarios")) {
        $("ponto-total-usuarios").textContent = usuariosPonto.length;
    }

    if (usuariosPonto.length === 0) {
        const linha = criarElemento("tr");
        const celula = criarElemento(
            "td",
            "estoque-vazio",
            "Nenhum usuário cadastrado."
        );

        celula.colSpan = 3;
        linha.appendChild(celula);
        lista.appendChild(linha);
        return;
    }

    usuariosPonto.forEach(usuario => {
        const linha = criarElemento("tr");

        const nome = criarElemento("td", "", usuario.nome);

        const cadastro = criarElemento(
            "td",
            "",
            usuario.criadoEm?.toDate
                ? usuario.criadoEm.toDate().toLocaleDateString("pt-BR")
                : "—"
        );

        const acoes = criarElemento("td");
        const excluir = criarElemento(
            "button",
            "acao-excluir",
            "Excluir"
        );

        excluir.type = "button";
        excluir.dataset.acao = "excluir-usuario-ponto";
        excluir.dataset.id = usuario.id;

        acoes.appendChild(excluir);
        linha.append(nome, cadastro, acoes);
        lista.appendChild(linha);
    });

    atualizarIcones();
}

async function excluirUsuarioPonto(id) {
    const usuario = usuariosPonto.find(item => item.id === id);
    if (!usuario) return;

    const confirmar = confirm(
        `Deseja excluir o usuário "${usuario.nome}"? O histórico de ponto será mantido.`
    );

    if (!confirmar) return;

    try {
        await deleteDoc(caminhoDocumento("usuariosPonto", id));
        mensagem("Usuário excluído com sucesso!");
    } catch (erro) {
        mostrarErro(erro);
    }
}

async function registrarPonto(tipo) {
    if (!usuarioAtual) {
        mensagem("Entre na sua conta para registrar o ponto.");
        return;
    }

    if (usuariosPonto.length === 0) {
        mensagem("Cadastre um usuário antes de registrar o ponto.");
        return;
    }

    const nomeDigitado = prompt("Digite seu nome:");

    if (nomeDigitado === null) return;

    const nome = nomeDigitado.trim();

    if (!nome) {
        mensagem("Digite seu nome.");
        return;
    }

    const usuario = usuariosPonto.find(item =>
        item.nome.toLowerCase() === nome.toLowerCase()
    );

    if (!usuario) {
        mensagem("Usuário não encontrado. Confira o nome cadastrado.");
        return;
    }

    const { data, hora } = dataHoraPonto();

    const ultimoRegistro = registrosPonto
        .filter(registro =>
            registro.usuarioId === usuario.id &&
            registro.data === data
        )
        .sort((a, b) =>
            (b.hora || "").localeCompare(a.hora || "")
        )[0];

    if (ultimoRegistro && ultimoRegistro.tipo === tipo) {
        mensagem(
            tipo === "entrada"
                ? "Esse funcionário já registrou uma entrada hoje. Registre a saída antes de outra entrada."
                : "Não há uma entrada registrada para esse funcionário hoje."
        );
        return;
    }

    if (tipo === "saida" && (!ultimoRegistro || ultimoRegistro.tipo !== "entrada")) {
        mensagem("Não encontramos uma entrada em aberto para esse funcionário hoje.");
        return;
    }

    try {
        await addDoc(caminhoColecao("registrosPonto"), {
            usuarioId: usuario.id,
            usuarioNome: usuario.nome,
            tipo,
            data,
            hora,
            criadoEm: serverTimestamp()
        });

        mensagem(
            `${tipo === "entrada" ? "Entrada" : "Saída"} registrada com sucesso às ${hora}!`
        );

    } catch (erro) {
        mostrarErro(erro);
    }
}

function renderizarHistoricoPonto() {
    const lista = $("lista-historico-ponto");
    if (!lista) return;

    lista.replaceChildren();

    const usuarioFiltro = $("filtro-usuario-ponto")?.value || "";
    const dataFiltro = $("filtro-data-ponto")?.value || "";

    const filtrados = registrosPonto
        .filter(registro =>
            (!usuarioFiltro || registro.usuarioId === usuarioFiltro) &&
            (!dataFiltro || registro.data === dataFiltro)
        )
        .sort((a, b) => {
            const dataA = `${a.data || ""} ${a.hora || ""}`;
            const dataB = `${b.data || ""} ${b.hora || ""}`;
            return dataB.localeCompare(dataA);
        });

    if (filtrados.length === 0) {
        const linha = criarElemento("tr");
        const celula = criarElemento(
            "td",
            "estoque-vazio",
            "Nenhum registro encontrado."
        );

        celula.colSpan = 4;
        linha.appendChild(celula);
        lista.appendChild(linha);
    } else {
        filtrados.forEach(registro => {
            const linha = criarElemento("tr");

            const nome = criarElemento(
                "td",
                "",
                registro.usuarioNome || "Usuário"
            );

            const tipo = criarElemento(
                "td",
                "",
                registro.tipo === "entrada" ? "Entrada" : "Saída"
            );

            const data = criarElemento(
                "td",
                "",
                formatarData(registro.data)
            );

            const hora = criarElemento(
                "td",
                "",
                registro.hora || "—"
            );

            linha.append(nome, tipo, data, hora);
            lista.appendChild(linha);
        });
    }

    atualizarResumoPonto();
}

function atualizarResumoPonto() {
    const hoje = dataLocalHoje();

    const registrosHoje = registrosPonto.filter(
        registro => registro.data === hoje
    );

    const entradas = registrosHoje.filter(
        registro => registro.tipo === "entrada"
    ).length;

    const saidas = registrosHoje.filter(
        registro => registro.tipo === "saida"
    ).length;

    if ($("ponto-entradas-hoje")) {
        $("ponto-entradas-hoje").textContent = entradas;
    }

    if ($("ponto-saidas-hoje")) {
        $("ponto-saidas-hoje").textContent = saidas;
    }
}

/* CONEXÃO EM TEMPO REAL DO PONTO */

function desconectarPonto() {
    if (pararUsuariosPonto) {
        pararUsuariosPonto();
        pararUsuariosPonto = null;
    }

    if (pararRegistrosPonto) {
        pararRegistrosPonto();
        pararRegistrosPonto = null;
    }
}

function conectarPonto() {
    desconectarPonto();

    pararUsuariosPonto = onSnapshot(
        caminhoColecao("usuariosPonto"),
        snapshot => {
            usuariosPonto = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            usuariosPonto.sort((a, b) =>
                (a.nome || "").localeCompare(b.nome || "")
            );

            renderizarUsuariosPonto();
            renderizarHistoricoPonto();

            if (gerenteAutenticado) {
                renderizarPainelGerente();
            }
        },
        mostrarErro
    );

    pararRegistrosPonto = onSnapshot(
        caminhoColecao("registrosPonto"),
        snapshot => {
            registrosPonto = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            renderizarHistoricoPonto();

            if (gerenteAutenticado) {
                renderizarPainelGerente();
            }
        },
        mostrarErro
    );
}
/* =========================================
   ABA GERENTE — RELATÓRIOS E FREQUÊNCIA
========================================= */

function minutosEntreHorarios(entrada, saida) {
    if (!entrada || !saida) return 0;

    const [he, me] = entrada.split(":").map(Number);
    const [hs, ms] = saida.split(":").map(Number);

    let inicio = he * 60 + me;
    let fim = hs * 60 + ms;

    if (fim < inicio) fim += 24 * 60;

    return fim - inicio;
}

function formatarHorasGerente(minutos) {
    const horas = Math.floor(minutos / 60);
    const restante = minutos % 60;

    return `${horas}h ${String(restante).padStart(2, "0")}min`;
}

function obterPeriodoGerente() {
    const inicio = $("gerente-data-inicio")?.value || "";
    const fim = $("gerente-data-fim")?.value || "";

    return { inicio, fim };
}

function obterRegistrosGerente() {
    const { inicio, fim } = obterPeriodoGerente();
    const funcionarioId = $("gerente-filtro-funcionario")?.value || "";

    return registrosPonto
        .filter(registro => {
            const data = registro.data || "";

            const dentroDoPeriodo =
                (!inicio || data >= inicio) &&
                (!fim || data <= fim);

            const funcionarioCorreto =
                !funcionarioId ||
                registro.usuarioId === funcionarioId;

            return dentroDoPeriodo && funcionarioCorreto;
        })
        .sort((a, b) => {
            const dataA = `${a.data || ""} ${a.hora || ""}`;
            const dataB = `${b.data || ""} ${b.hora || ""}`;

            return dataB.localeCompare(dataA);
        });
}

function atualizarFiltroFuncionariosGerente() {
    const select = $("gerente-filtro-funcionario");
    if (!select) return;

    const valorAnterior = select.value;

    select.replaceChildren();

    const todos = document.createElement("option");
    todos.value = "";
    todos.textContent = "Todos os funcionários";

    select.appendChild(todos);

    usuariosPonto.forEach(usuario => {
        const opcao = document.createElement("option");

        opcao.value = usuario.id;
        opcao.textContent = usuario.nome;

        select.appendChild(opcao);
    });

    if ([...select.options].some(opcao => opcao.value === valorAnterior)) {
        select.value = valorAnterior;
    }
}

function calcularResumoGerente() {
    const registros = obterRegistrosGerente();

    const funcionariosAtivos = usuariosPonto.filter(
        usuario => usuario.ativo !== false
    );

    const presencas = new Set(
        registros
            .filter(registro => registro.tipo === "entrada")
            .map(registro => registro.usuarioId)
    );

    let totalMinutos = 0;
    let entradas = 0;
    let saidas = 0;

    const agrupados = {};

    registros.forEach(registro => {
        const id = registro.usuarioId;

        if (!agrupados[id]) {
            agrupados[id] = {
                nome: registro.usuarioNome || "Funcionário",
                dias: {}
            };
        }

        const data = registro.data;

        if (!agrupados[id].dias[data]) {
            agrupados[id].dias[data] = [];
        }

        agrupados[id].dias[data].push(registro);
    });

    Object.values(agrupados).forEach(funcionario => {
        Object.values(funcionario.dias).forEach(dia => {
            const ordenados = [...dia].sort((a, b) =>
                (a.hora || "").localeCompare(b.hora || "")
            );

            let entradaAberta = null;

            ordenados.forEach(registro => {
                if (registro.tipo === "entrada") {
                    entradas++;
                    entradaAberta = registro.hora;
                }

                if (registro.tipo === "saida") {
                    saidas++;

                    if (entradaAberta) {
                        totalMinutos += minutosEntreHorarios(
                            entradaAberta,
                            registro.hora
                        );

                        entradaAberta = null;
                    }
                }
            });
        });
    });

    return {
        presencas: presencas.size,
        totalMinutos,
        entradas,
        saidas,
        equipe: funcionariosAtivos.length
    };
}

function renderizarPainelGerente() {
    if (!gerenteAutenticado) return;

    atualizarFiltroFuncionariosGerente();

    const resumo = calcularResumoGerente();

    if ($("gerente-presencas")) {
        $("gerente-presencas").textContent = resumo.presencas;
    }

    if ($("gerente-faltas")) {
        $("gerente-faltas").textContent = "A configurar";
    }

    if ($("gerente-horas")) {
        $("gerente-horas").textContent =
            formatarHorasGerente(resumo.totalMinutos);
    }

    if ($("gerente-equipe")) {
        $("gerente-equipe").textContent = resumo.equipe;
    }

    const listaFrequencia = $("gerente-lista-frequencia");

    if (listaFrequencia) {
        listaFrequencia.replaceChildren();

        const registros = obterRegistrosGerente();
        const agrupados = {};

        registros.forEach(registro => {
            const id = registro.usuarioId;

            if (!agrupados[id]) {
                agrupados[id] = {
                    nome: registro.usuarioNome || "Funcionário",
                    entradas: 0,
                    saidas: 0,
                    minutos: 0,
                    aberto: null
                };
            }

            const item = agrupados[id];

            if (registro.tipo === "entrada") {
                item.entradas++;
                item.aberto = registro.hora;
            } else if (registro.tipo === "saida") {
                item.saidas++;

                if (item.aberto) {
                    item.minutos += minutosEntreHorarios(
                        item.aberto,
                        registro.hora
                    );

                    item.aberto = null;
                }
            }
        });

        const funcionariosRelatorio = Object.values(agrupados);

        if (!funcionariosRelatorio.length) {
            const linha = document.createElement("tr");
            linha.innerHTML =
                '<td colspan="6" class="estoque-vazio">Nenhum registro encontrado.</td>';

            listaFrequencia.appendChild(linha);
        } else {
            funcionariosRelatorio.forEach(item => {
                const linha = document.createElement("tr");

                const valores = [
                    item.nome,
                    item.entradas,
                    "A configurar",
                    item.entradas,
                    item.saidas,
                    formatarHorasGerente(item.minutos)
                ];

                valores.forEach(valor => {
                    const celula = document.createElement("td");
                    celula.textContent = valor;
                    linha.appendChild(celula);
                });

                listaFrequencia.appendChild(linha);
            });
        }
    }

    const historico = $("gerente-lista-historico");

    if (historico) {
        historico.replaceChildren();

        const registros = obterRegistrosGerente();

        if (!registros.length) {
            const linha = document.createElement("tr");

            linha.innerHTML =
                '<td colspan="4" class="estoque-vazio">Nenhum registro encontrado.</td>';

            historico.appendChild(linha);
        } else {
            registros.forEach(registro => {
                const linha = document.createElement("tr");

                const valores = [
                    registro.usuarioNome || "Funcionário",
                    formatarData(registro.data),
                    registro.tipo === "entrada" ? "Entrada" : "Saída",
                    registro.hora || "—"
                ];

                valores.forEach(valor => {
                    const celula = document.createElement("td");
                    celula.textContent = valor;
                    linha.appendChild(celula);
                });

                historico.appendChild(linha);
            });
        }
    }

    const alertas = $("gerente-alertas");

    if (alertas) {
        alertas.replaceChildren();

        const incompletos = registrosPonto.filter(
            registro => registro.tipo === "entrada" &&
                !registrosPonto.some(saida =>
                    saida.usuarioId === registro.usuarioId &&
                    saida.data === registro.data &&
                    saida.tipo === "saida" &&
                    saida.hora > registro.hora
                )
        );

        const texto = incompletos.length
            ? `${incompletos.length} entrada(s) sem saída correspondente.`
            : "Nenhum registro incompleto encontrado.";

        const paragrafo = document.createElement("p");
        paragrafo.textContent = texto;

        alertas.appendChild(paragrafo);
    }

    atualizarIcones();
}

function abrirAbaGerente() {
    if (!usuarioAtual) {
        mensagem("Faça login antes de acessar o painel.");
        return;
    }

    if (gerenteAutenticado) {
        mostrarPainelGerente();
        return;
    }

    const erro = $("erro-login-gerente");

    if (erro) {
        erro.style.display = "none";
    }

    $("form-login-gerente")?.reset();

    abrirModal("modal-login-gerente");
}

function mostrarPainelGerente() {
    fecharModal("modal-login-gerente");

    const painel = $("painel-gerente");

    if (!painel) {
        mensagem("O painel do gerente ainda não foi inserido no HTML.");
        return;
    }

    gerenteAutenticado = true;
    painel.style.display = "block";

    renderizarPainelGerente();
}

function sairAbaGerente() {
    gerenteAutenticado = false;

    if ($("painel-gerente")) {
        $("painel-gerente").style.display = "none";
    }

    fecharModal("modal-login-gerente");
}

async function autenticarGerente(event) {
    event.preventDefault();

    const senha = $("senha-gerente")?.value || "";
    const erro = $("erro-login-gerente");

    if (!usuarioAtual || !senha) return;

    try {
        const usaEmailSenha = (usuarioAtual.providerData || []).some(
            provider => provider.providerId === "password"
        );

        if (!usaEmailSenha || !usuarioAtual.email) {
            throw new Error(
                "A conta não utiliza autenticação por e-mail e senha."
            );
        }

        const credencial = EmailAuthProvider.credential(
            usuarioAtual.email,
            senha
        );

        await reauthenticateWithCredential(
            usuarioAtual,
            credencial
        );

        if (erro) erro.style.display = "none";

        mostrarPainelGerente();

    } catch (erroAutenticacao) {
        console.error("Falha no acesso do gerente:", erroAutenticacao);

        if (erro) {
            erro.textContent =
                "Senha incorreta ou não foi possível confirmar sua conta.";

            erro.style.display = "block";
        }
    }
}

/* =========================================
   15. EVENTOS DOS BOTÕES
========================================= */

/* ABA GERENTE */

$("btn-abrir-gerente")?.addEventListener(
    "click",
    abrirAbaGerente
);

$("btn-sair-gerente")?.addEventListener(
    "click",
    sairAbaGerente
);

$("form-login-gerente")?.addEventListener(
    "submit",
    autenticarGerente
);

$("gerente-filtro-funcionario")?.addEventListener(
    "change",
    renderizarPainelGerente
);

$("btn-gerente-filtrar")?.addEventListener(
    "click",
    renderizarPainelGerente
);

$("gerente-data-inicio")?.addEventListener(
    "change",
    renderizarPainelGerente
);

$("gerente-data-fim")?.addEventListener(
    "change",
    renderizarPainelGerente
);


/* FUNCIONÁRIOS */

$("btn-novo-funcionario")?.addEventListener("click", () => {
    abrirModalFuncionario();
});

$("form-funcionario")?.addEventListener(
    "submit",
    salvarFuncionario
);

$("buscar-funcionario")?.addEventListener(
    "input",
    renderizarFuncionarios
);

$("filtro-status-funcionario")?.addEventListener(
    "change",
    renderizarFuncionarios
);

$("lista-funcionarios")?.addEventListener("click", event => {
    const botao = event.target.closest("button[data-acao]");

    if (!botao) return;

    if (botao.dataset.acao === "editar-funcionario") {
        abrirModalFuncionario(botao.dataset.id);
    }

    if (botao.dataset.acao === "alternar-funcionario") {
        alternarStatusFuncionario(botao.dataset.id);
    }
});


/* PONTO ELETRÔNICO */

$("form-usuario-ponto")?.addEventListener(
    "submit",
    salvarUsuarioPonto
);

$("btn-ponto-entrada")?.addEventListener("click", () => {
    registrarPonto("entrada");
});

$("btn-ponto-saida")?.addEventListener("click", () => {
    registrarPonto("saida");
});

$("filtro-usuario-ponto")?.addEventListener("change", () => {
    renderizarHistoricoPonto();
});

$("filtro-data-ponto")?.addEventListener("change", () => {
    renderizarHistoricoPonto();
    renderizarFuncionarios();
});

$("lista-usuarios-ponto")?.addEventListener("click", event => {
    const botao = event.target.closest(
        'button[data-acao="excluir-usuario-ponto"]'
    );

    if (!botao) return;

    excluirUsuarioPonto(botao.dataset.id);
});


/* ESTOQUE */

$("btn-novo-ingrediente")?.addEventListener("click", () => {
    abrirModalIngrediente();
});

$("form-ingrediente")?.addEventListener(
    "submit",
    salvarIngrediente
);

$("buscar-ingrediente")?.addEventListener("input", () => {
    renderizarEstoque();
});

$("filtro-estoque")?.addEventListener("change", () => {
    renderizarEstoque();
});

$("lista-estoque")?.addEventListener("click", event => {
    const botao = event.target.closest("button[data-acao]");

    if (!botao) return;

    const id = botao.dataset.id;
    const acao = botao.dataset.acao;

    if (acao === "editar") {
        const ingrediente = ingredientes.find(item => item.id === id);

        if (ingrediente) {
            abrirModalIngrediente(ingrediente);
        }
    }

    if (acao === "excluir") {
        excluirIngrediente(id);
    }
});


/* PEDIDOS */

$("btn-novo-pedido")?.addEventListener("click", () => {
    abrirModalPedido();
});

$("btn-adicionar-item")?.addEventListener("click", () => {
    adicionarItemPedido();
});

$("form-pedido")?.addEventListener(
    "submit",
    salvarPedido
);

$("pedido-itens")?.addEventListener("change", event => {
    if (
        event.target.matches(".pedido-item-produto") ||
        event.target.matches(".pedido-item-quantidade")
    ) {
        atualizarTotalPedido();
    }
});

$("pedido-itens")?.addEventListener("input", event => {
    if (event.target.matches(".pedido-item-quantidade")) {
        atualizarTotalPedido();
    }
});

$("pedido-itens")?.addEventListener("click", event => {
    const botao = event.target.closest(".remover-item");

    if (!botao) return;

    const area = $("pedido-itens");
    const linhas = area.querySelectorAll(".pedido-item-linha");

    if (linhas.length === 1) {
        linhas[0].querySelector(".pedido-item-produto").value = "";
        linhas[0].querySelector(".pedido-item-quantidade").value = "1";
    } else {
        botao.closest(".pedido-item-linha").remove();
    }

    atualizarTotalPedido();
});

$("buscar-pedido")?.addEventListener("input", () => {
    renderizarPedidos();
});

$("filtro-pedidos")?.addEventListener("change", () => {
    renderizarPedidos();
});


/* PRODUTOS E CATEGORIAS */

$("btn-novo-produto")?.addEventListener("click", () => {
    abrirModalProduto();
});

$("btn-nova-categoria")?.addEventListener("click", () => {
    abrirModalCategoria();
});

$("form-produto")?.addEventListener(
    "submit",
    salvarProduto
);

$("form-categoria")?.addEventListener(
    "submit",
    salvarCategoria
);


/* BUSCA DE PRODUTOS */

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

    gerenteAutenticado = false;

    if ($("painel-gerente")) {
        $("painel-gerente").style.display = "none";
    }

    if (!user) {
        desconectarCardapio();

        produtos = [];
        categorias = [];
        pedidos = [];
        ingredientes = [];
        funcionarios = [];

        // PONTO ELETRÔNICO
        usuariosPonto = [];
        registrosPonto = [];

        renderizarEstoque();
        renderizarPedidos();
        atualizarCategorias();
        renderizarProdutos();
        atualizarEstatisticas();

        renderizarUsuariosPonto();
        renderizarHistoricoPonto();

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
