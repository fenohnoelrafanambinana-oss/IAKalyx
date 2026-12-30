/*=============== SHOW SIDEBAR ===============*/
const showSidebar = (toggleId, sidebarId, headerId, mainId) => {
    const toggle = document.getElementById(toggleId),
          sidebar = document.getElementById(sidebarId),
          header = document.getElementById(headerId),
          main = document.getElementById(mainId);
 
    if (toggle && sidebar && header && main) {
       toggle.addEventListener('click', () => {
          /* Show sidebar */
          const isOpen = sidebar.classList.toggle('show-sidebar');
          /* Add padding header */
          header.classList.toggle('left-pd');
          /* Add padding main */
          main.classList.toggle('left-pd');
          /* Update aria-expanded */
          toggle.setAttribute('aria-expanded', String(isOpen));
       });
    }
 };
 showSidebar('header-toggle', 'sidebar', 'header', 'main');
 
 /*=============== DARK LIGHT THEME ===============*/
 const themeToggleBtn = document.getElementById('theme-toggle-btn');
 const themeButton = document.getElementById('theme-button');
 const darkTheme = 'dark-theme';
 const iconDark = 'ri-sun-fill';
 const iconLight = 'ri-moon-clear-fill';
 
 const stockage = {
    lire: (cle) => {
       try {
          return localStorage.getItem(cle);
       } catch {
          return null;
       }
    },
    ecrire: (cle, valeur) => {
       try {
          localStorage.setItem(cle, valeur);
       } catch {}
    }
 };
 
 function appliquerTheme(isDark) {
    document.body.classList.toggle(darkTheme, isDark);
    if (themeButton) {
       themeButton.classList.toggle(iconDark, isDark);
       themeButton.classList.toggle(iconLight, !isDark);
    }
 }
 
 // Charger le thème sauvegardé au démarrage
 const selectedTheme = stockage.lire('selected-theme');
 if (selectedTheme === 'dark' || selectedTheme === 'light') {
    appliquerTheme(selectedTheme === 'dark');
 }
 
 // Activer / désactiver le thème au clic sur tout le bouton (icône + texte)
 if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
       const nextIsDark = !document.body.classList.contains(darkTheme);
       appliquerTheme(nextIsDark);
       stockage.ecrire('selected-theme', nextIsDark ? 'dark' : 'light');
    });
 }
 
 /*=============== CLOSE SIDEBAR ON OUTSIDE CLICK (phone / tablet) ===============*/
 document.addEventListener('click', (e) => {
    const sidebar = document.getElementById('sidebar');
    const header = document.getElementById('header');
    const main = document.getElementById('main');
    const toggle = document.getElementById('header-toggle');
 
    if (!sidebar || !toggle || !window.matchMedia('(max-width: 1149px)').matches) return;
 
    if (sidebar.classList.contains('show-sidebar') && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
       sidebar.classList.remove('show-sidebar');
       if (header) header.classList.remove('left-pd');
       if (main) main.classList.remove('left-pd');
       toggle.setAttribute('aria-expanded', 'false');
    }
 });
 /*=============== SEARCH BUTTON REOPENS COLLAPSED SIDEBAR ===============*/
(() => {
   const searchBtn = document.querySelector('.sidebar__search-btn');
   const searchInput = document.getElementById('rechercher');
   const sidebar = document.getElementById('sidebar');
   const header = document.getElementById('header');
   const main = document.getElementById('main');
   const toggle = document.getElementById('header-toggle');

   if (!searchBtn || !searchInput || !sidebar) return;

   searchBtn.addEventListener('click', () => {
      const isDesktop = window.matchMedia('(min-width: 1150px)').matches;
      const isCollapsedDesktop = isDesktop && sidebar.classList.contains('show-sidebar');

      if (isCollapsedDesktop) {
         sidebar.classList.remove('show-sidebar');
         if (header) header.classList.remove('left-pd');
         if (main) main.classList.remove('left-pd');
         if (toggle) toggle.setAttribute('aria-expanded', 'false');

         window.setTimeout(() => {
            searchInput.focus({ preventScroll: true });
         }, 220);
         return;
      }

      searchInput.focus();
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
   });
})();
