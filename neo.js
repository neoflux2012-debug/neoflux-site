
/* =========================================================
   NEO FLUX — CORREÇÕES DE COMPATIBILIDADE E ACABAMENTO
   ========================================================= */

/* Cabeçalho */
.nf-site-header {
    position: relative !important;
    z-index: 1000 !important;
    box-sizing: border-box;
}

.nf-site-header * {
    box-sizing: border-box;
}

.nf-brand {
    flex-shrink: 0;
}

.nf-main-nav {
    min-width: 0;
}

.nf-main-nav a {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
    transition: color .2s ease;
}

/* Botão de alternância de tema */
.nf-header-actions .nf-theme-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 9px 12px;
    border: 1px solid rgba(154,177,220,.22);
    border-radius: 10px;
    background: rgba(255,255,255,.045);
    color: #dceaff;
    font-size: .78rem;
    font-weight: 650;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: background .2s ease, border-color .2s ease, color .2s ease;
}

.nf-header-actions .nf-theme-toggle:hover {
    background: rgba(0,210,255,.10);
    border-color: rgba(0,210,255,.48);
    color: #8ceaff;
}

.nf-theme-toggle span:first-child {
    font-size: 1.05rem;
}

/* Botões do cabeçalho */
.nf-header-actions .nf-login-link,
.nf-header-actions .nf-header-cta {
    min-height: 40px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
}

/* Evita que elementos internos ultrapassem a largura */
.nf-home,
.nf-home * {
    min-width: 0;
}

.nf-home img,
.nf-home svg {
    max-width: 100%;
}

/* Navegação por âncoras */
.nf-home [id] {
    scroll-margin-top: 30px;
}

html {
    scroll-padding-top: 25px;
}

/* Evita que o botão de tema fique espremido */
.nf-header-actions {
    flex-shrink: 0;
    flex-wrap: wrap;
}

/* Acessibilidade */
.nf-site-header button:focus-visible,
.nf-site-header a:focus-visible,
.nf-home button:focus-visible,
.nf-home a:focus-visible,
.nf-home summary:focus-visible {
    outline: 2px solid #00d2ff;
    outline-offset: 4px;
}

/* Responsividade do cabeçalho */
@media (max-width: 760px) {
    .nf-site-header {
        align-items: center !important;
    }

    .nf-header-actions {
        gap: 6px;
    }

    .nf-header-actions .nf-theme-toggle {
        min-height: 36px;
        padding: 8px;
        font-size: .68rem;
    }

    .nf-header-actions .nf-login-link,
    .nf-header-actions .nf-header-cta {
        min-height: 36px;
        padding: 8px 10px;
        font-size: .68rem;
    }
}

@media (max-width: 430px) {
    .nf-header-actions {
        gap: 5px;
    }

    .nf-header-actions .nf-theme-toggle {
        gap: 5px;
        padding: 7px;
    }

    .nf-header-actions .nf-theme-toggle span:last-child {
        font-size: .62rem;
    }

    .nf-brand .logo {
        width: 85px !important;
    }
}

/* Reduz animações para usuários que preferem menos movimento */
@media (prefers-reduced-motion: reduce) {
    html {
        scroll-behavior: auto;
    }

    *,
    *::before,
    *::after {
        animation-duration: .01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: .01ms !important;
    }
}
