/* NeoFlux theme toggle - preferência persistente no navegador */
(() => {
  const KEY = 'neoflux-theme';
  const pageDefault = location.pathname.endsWith('/food.html') ? 'light' : 'dark';
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (_) {}
  const valid = value => value === 'light' || value === 'dark';
  const apply = theme => {
    const selected = valid(theme) ? theme : pageDefault;
    document.documentElement.dataset.theme = selected;
    const button = document.getElementById('neo-theme-toggle');
    if (button) {
      const light = selected === 'light';
      button.innerHTML = light
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42m-9.88 9.88-1.42 1.42"/><circle cx="12" cy="12" r="4"/></svg><span class="theme-label">Modo claro</span>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/></svg><span class="theme-label">Modo escuro</span>';
      button.setAttribute('aria-label', light ? 'Ativar modo escuro' : 'Ativar modo claro');
      button.title = light ? 'Ativar modo escuro' : 'Ativar modo claro';
    }
  };
  const mount = () => {
    if (!document.body || document.getElementById('neo-theme-toggle')) return;
    const button = document.createElement('button');
    button.id = 'neo-theme-toggle';
    button.type = 'button';
    button.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (_) {}
    });
    document.body.appendChild(button);
    apply(document.documentElement.dataset.theme || saved || pageDefault);
  };
  apply(valid(saved) ? saved : pageDefault);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
