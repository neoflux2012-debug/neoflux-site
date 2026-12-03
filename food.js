
document.addEventListener("DOMContentLoaded", () => {

    // Inicializa os ícones Lucide
    if (window.lucide) {
        lucide.createIcons();
    }

    // Elementos principais
    const menuItems = document.querySelectorAll(".menu-item");
    const quickButtons = document.querySelectorAll(".quick-actions button");
    const pages = document.querySelectorAll(".page");
    const pageTitle = document.getElementById("page-title");

    // Nomes das páginas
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

    // Função para abrir uma página
    function abrirPagina(pageId) {

        const pagina = document.getElementById(pageId);

        // Impede abrir páginas inexistentes
        if (!pagina || !pagina.classList.contains("page")) {
            return;
        }

        // Esconde todas as páginas
        pages.forEach(page => {
            page.classList.remove("active");
        });

        // Mostra a página selecionada
        pagina.classList.add("active");

        // Atualiza o menu lateral
        menuItems.forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.page === pageId
            );
        });

        // Atualiza o título
        if (pageTitle) {
            pageTitle.textContent = pageNames[pageId] || "Neo Food";
        }

        // Atualiza a URL sem recarregar a página
        history.replaceState(null, "", `#${pageId}`);

        // Volta ao topo
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    // Cliques no menu lateral
    menuItems.forEach(item => {

        item.addEventListener("click", event => {
            event.preventDefault();

            const pageId = item.dataset.page;
            abrirPagina(pageId);
        });

    });

    // Cliques nos botões de acesso rápido
    quickButtons.forEach(button => {

        button.addEventListener("click", () => {

            const pageId = button.dataset.page;
            abrirPagina(pageId);

        });

    });

    // Abre a página indicada na URL, se existir
    const paginaInicial = window.location.hash.replace("#", "");

    if (paginaInicial && document.getElementById(paginaInicial)) {
        abrirPagina(paginaInicial);
    } else {
        abrirPagina("inicio");
    }

    console.log("Neo Food iniciado com sucesso!");

});
