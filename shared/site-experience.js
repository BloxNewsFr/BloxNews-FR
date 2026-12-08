(() => {
  // Android ouvre le clavier dès qu'un champ porte `autofocus`, même quand
  // l'utilisateur veut juste lire la page. On neutralise cet autofocus
  // uniquement sur Android : les autres plateformes gardent le confort de la
  // recherche pré-remplie.
  const IS_ANDROID = /Android/i.test(navigator.userAgent);
  function clearAndroidAutofocus() {
    if (!IS_ANDROID) return;
    document.querySelectorAll('[autofocus]').forEach(el => el.removeAttribute('autofocus'));
    const active = document.activeElement;
    if (active && active !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {
      active.blur();
    }
  }
  clearAndroidAutofocus();
  document.addEventListener('DOMContentLoaded', clearAndroidAutofocus, { once: true });
  window.addEventListener('load', () => setTimeout(clearAndroidAutofocus, 50), { once: true });

  const page = location.pathname.split('/').pop() || 'index.html';
  const routes = [
    { file: 'index.html', label: 'Actualités' },
    { file: 'neo_bulletin.html', label: 'Leaks' },
    { file: 'archives.html', label: 'Archives' },
  ];
  const safe = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ready = fn => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, { once:true }) : fn();

  function initSearch() {
    let searchOpener = null;
    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchOpener = document.activeElement;
        if (typeof window.openSearch === 'function') window.openSearch();
        else document.getElementById('archiveJump')?.focus();
      }
    });
    const overlay = document.getElementById('searchOverlay');
    const container = overlay?.querySelector('.search-container');
    if (!overlay || !container) {
      const query = new URLSearchParams(location.search).get('q');
      const archiveInput = document.getElementById('archiveJump');
      if (query && archiveInput) { archiveInput.value = query; archiveInput.dispatchEvent(new Event('input', { bubbles:true })); }
      return;
    }
    const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', isPt ? 'Pesquisar no site' : 'Rechercher sur le site');
    document.addEventListener('click', event => {
      if (overlay.classList.contains('is-active')) return;
      const opener = event.target.closest('[onclick*="openSearch"],#searchToggle,.search-toggle,.site-header__search');
      if (opener) searchOpener = opener;
    }, true);
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (typeof window.closeSearch === 'function') window.closeSearch();
        else overlay.classList.remove('is-active');
        searchOpener?.focus?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...overlay.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],[tabindex="0"]')].filter(el => el.offsetParent !== null);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    overlay.addEventListener('click', event => {
      if (event.target === overlay || event.target.closest('.search-close-btn')) setTimeout(() => searchOpener?.focus?.(), 0);
    });
    if (!container.querySelector('.global-search-scopes')) {
      const scopes = document.createElement('nav');
      scopes.className = 'global-search-scopes';
      scopes.setAttribute('aria-label', 'Chercher dans une section');
      scopes.innerHTML = routes.map(r => {
        const routeFile = isPt ? r.file.replace('.html', '.pt-br.html') : r.file;
        const label = isPt ? ({'index.html':'Notícias','neo_bulletin.html':'Vazamentos','archives.html':'Arquivos'}[r.file]) : r.label;
        return `<a href="./${routeFile}" data-route="${routeFile}">${label}</a>`;
      }).join('');
      container.append(scopes);
      scopes.addEventListener('click', event => {
        const link = event.target.closest('a[data-route]');
        if (!link) return;
        const target = new URL(link.dataset.route, location.href);
        const targetParams = new URLSearchParams();
        const routeQuery = document.getElementById('searchInput')?.value.trim();
        if (routeQuery) targetParams.set('q', routeQuery);
        const targetIsLeaks = /^neo_bulletin(?:\.pt-br)?\.html$/i.test(link.dataset.route);
        const targetIsHome = /^index(?:\.pt-br)?\.html$/i.test(link.dataset.route);
        const category = targetIsLeaks ? (container.querySelector('#searchCategoryFilter')?.value || new URLSearchParams(location.search).get('filterCategory')) : '';
        const fruit = targetIsLeaks ? (container.querySelector('#searchFruitFilter')?.value.trim() || new URLSearchParams(location.search).get('fruit')) : '';
        const bulletin = targetIsHome ? (container.querySelector('#searchBulletinFilter')?.value.trim() || new URLSearchParams(location.search).get('bulletin')) : '';
        if (category) targetParams.set('filterCategory', category);
        if (fruit) targetParams.set('fruit', fruit);
        if (bulletin) targetParams.set('bulletin', bulletin.replace(/^#/, ''));
        target.search = targetParams.toString();
        if (target.search) { event.preventDefault(); location.href = target.href; }
      });
    }
    let filters = container.querySelector('.global-search-filters');
    if (!filters) {
      filters = document.createElement('div');
      filters.className = 'global-search-filters';
      if (/^neo_bulletin(?:\.pt-br)?\.html$/i.test(page)) {
        const categories = [...document.querySelectorAll('.leaks-tab[data-target]')].map(tab => ({ id:tab.dataset.target, label:tab.textContent.trim() }));
        filters.innerHTML = `<label>${isPt ? 'Categoria' : 'Catégorie'}<select id="searchCategoryFilter"><option value="">${isPt ? 'Todas' : 'Toutes'}</option>${categories.map(item => `<option value="${safe(item.id)}">${safe(item.label)}</option>`).join('')}</select></label><label>${isPt ? 'Fruta' : 'Fruit'}<input id="searchFruitFilter" type="search" placeholder="${isPt ? 'Ex.: Dragon' : 'Ex. : Dragon'}"></label>`;
      } else if (/^index(?:\.pt-br)?\.html$/i.test(page)) {
        filters.innerHTML = `<label>${isPt ? 'Boletim #' : 'Bulletin n°'}<input id="searchBulletinFilter" type="search" inputmode="numeric" placeholder="${isPt ? 'Ex.: 026' : 'Ex. : 026'}"></label>`;
      } else return;
      container.append(filters);
    }
    if (!container.querySelector('.global-search-share')) {
      const share = document.createElement('div');
      share.className = 'global-search-share';
      share.innerHTML = `<button type="button" id="searchShareBtn">${isPt ? 'Copiar link dos resultados' : 'Copier le lien des résultats'}</button><span id="searchShareStatus" role="status" aria-live="polite"></span>`;
      container.append(share);
      share.querySelector('button').addEventListener('click', async () => {
        const url = makeSearchUrl(page);
        try {
          await navigator.clipboard.writeText(url.href);
          share.querySelector('#searchShareStatus').textContent = isPt ? 'Link copiado.' : 'Lien copié.';
        } catch {
          share.querySelector('#searchShareStatus').textContent = url.href;
        }
      });
    }
    const filterValues = () => ({
      category:container.querySelector('#searchCategoryFilter')?.value || '',
      fruit:container.querySelector('#searchFruitFilter')?.value.trim() || '',
      bulletin:container.querySelector('#searchBulletinFilter')?.value.trim() || '',
    });
    window.BloxSearchFilters = { get:filterValues };
    function makeSearchUrl(route) {
      const target = new URL(route || page, location.href);
      const params = new URLSearchParams();
      const q = document.getElementById('searchInput')?.value.trim();
      const values = filterValues();
      if (q) params.set('q', q);
      if (values.category) params.set('filterCategory', values.category);
      if (values.fruit) params.set('fruit', values.fruit);
      if (values.bulletin) params.set('bulletin', values.bulletin.replace(/^#/, ''));
      target.search = params.toString();
      return target;
    }
    const params = new URLSearchParams(location.search);
    if (container.querySelector('#searchCategoryFilter')) container.querySelector('#searchCategoryFilter').value = params.get('filterCategory') || '';
    if (container.querySelector('#searchFruitFilter')) container.querySelector('#searchFruitFilter').value = params.get('fruit') || '';
    if (container.querySelector('#searchBulletinFilter')) container.querySelector('#searchBulletinFilter').value = params.get('bulletin') || '';
    filters.addEventListener('input', event => {
      if (!event.target.matches('input')) return;
      const qInput = document.getElementById('searchInput');
      if (qInput) qInput.dispatchEvent(new Event('input', { bubbles:true }));
    });
    filters.addEventListener('change', event => {
      if (!event.target.matches('select')) return;
      const qInput = document.getElementById('searchInput');
      if (qInput) qInput.dispatchEvent(new Event('input', { bubbles:true }));
    });
    const current = container.querySelector(`[data-route="${CSS.escape(page)}"]`);
    current?.setAttribute('aria-current','page');
    const query = params.get('q');
    if (query || params.has('filterCategory') || params.has('fruit') || params.has('bulletin')) {
      const input = document.getElementById('searchInput');
      if (input && typeof window.executeSearch === 'function') {
        input.value = query;
        window.executeSearch();
      }
    }
    if (/^neo_bulletin(?:\.pt-br)?\.html$/i.test(page)) {
      const params = new URLSearchParams(location.search);
      const category = params.get('category'), cardId = params.get('card');
      if (category && /^cat-[a-z0-9-]+$/.test(category)) setTimeout(() => {
        document.querySelector(`.leaks-tab[data-target="${CSS.escape(category)}"]`)?.click();
        if (cardId) setTimeout(() => { const card=document.getElementById(cardId); card?.scrollIntoView({behavior:'smooth',block:'center'}); }, 450);
      }, 100);
    }
  }

  function positionPrimarySettingsBesideDiscord() {
    if (!/^(?:index|index\.pt-br|neo_bulletin|neo_bulletin\.pt-br)\.html$/i.test(page)) return;
    const settings = document.getElementById('settingsToggle');
    const discordAccount = document.getElementById('discordUserPill');
    if (settings && discordAccount) discordAccount.after(settings);
  }

  const TRANSLUCENCY_STORAGE_KEY = 'bloxsite_reduce_translucency_v1';
  function applyReducedTranslucency(enabled) {
    document.documentElement.classList.toggle('blox-reduced-translucency', enabled);
    try { localStorage.setItem(TRANSLUCENCY_STORAGE_KEY, enabled ? '1' : '0'); } catch {}
    document.querySelectorAll('[data-setting-translucency],#settingsTranslucencyToggle').forEach(toggle => {
      toggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
    });
  }
  function initTranslucencyPreference() {
    let enabled = false;
    try { enabled = localStorage.getItem(TRANSLUCENCY_STORAGE_KEY) === '1'; } catch {}
    applyReducedTranslucency(enabled);
    document.addEventListener('click', event => {
      if (!event.target.closest('#settingsTranslucencyToggle,[data-setting-translucency]')) return;
      applyReducedTranslucency(!document.documentElement.classList.contains('blox-reduced-translucency'));
    });
  }

  function initBulletinReadingSettings() {
    if (!/\/(?:\d{3}|pvp1)\/bulletin-[^/]+\.html$/i.test(location.pathname)) return;
    const headerIcons = document.querySelector('.site-header__icons');
    if (!headerIcons || document.getElementById('bulletinReadingSettings')) return;
    const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
    const labels = isPt
      ? { title:'Configurações', appearance:'Aparência', language:'Idioma', languageSub:'Escolha o idioma do site', theme:'Modo escuro', themeSub:'Alternar entre tema claro e escuro', translucency:'Reduzir efeitos translúcidos', translucencySub:'Deixar menus e botões mais opacos', creator:'Modo YouTuber', creatorSub:'Ocultar dicas e controles de idioma', close:'Fechar configurações' }
      : { title:'Paramètres', appearance:'Apparence', language:'Langue', languageSub:'Choisir la langue du site', theme:'Mode sombre', themeSub:'Basculer entre thème clair et sombre', translucency:'Réduire les effets translucides', translucencySub:'Rendre les menus et boutons plus opaques', creator:'Mode YouTubeur', creatorSub:'Masquer les astuces et les commandes de langue', close:'Fermer les paramètres' };

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'bulletin-settings-trigger material-symbols-outlined';
    trigger.textContent = 'settings';
    trigger.title = labels.title;
    trigger.setAttribute('aria-label', labels.title);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'bulletinReadingSettings');
    headerIcons.appendChild(trigger);

    const overlay = document.createElement('div');
    overlay.id = 'bulletinReadingSettings';
    overlay.className = 'settings-overlay bulletin-settings-overlay';
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `<div class="settings-panel" role="dialog" aria-modal="true" aria-label="${labels.title}">
      <div class="settings-header"><span class="settings-title">⚙️ ${labels.title}</span><button type="button" class="settings-close" aria-label="${labels.close}">×</button></div>
      <div class="settings-section"><div class="settings-section-label">${labels.appearance}</div>
        <div class="settings-row"><div class="settings-row-info"><div class="settings-row-label">${labels.language}</div><div class="settings-row-sub">${labels.languageSub}</div></div><select class="settings-select" data-setting-language aria-label="${labels.language}"><option value="fr">Français</option><option value="pt-BR">Português (Brasil)</option></select></div>
        <div class="settings-row"><div class="settings-row-info"><div class="settings-row-label">${labels.theme}</div><div class="settings-row-sub">${labels.themeSub}</div></div><button type="button" class="settings-toggle" data-setting-theme role="switch" aria-checked="false" aria-label="${labels.theme}"><span class="settings-toggle-knob"></span></button></div>
        <div class="settings-row"><div class="settings-row-info"><div class="settings-row-label">${labels.translucency}</div><div class="settings-row-sub">${labels.translucencySub}</div></div><button type="button" class="settings-toggle" data-setting-translucency role="switch" aria-checked="false" aria-label="${labels.translucency}"><span class="settings-toggle-knob"></span></button></div>
        <div class="settings-row"><div class="settings-row-info"><div class="settings-row-label">${labels.creator}</div><div class="settings-row-sub">${labels.creatorSub}</div></div><button type="button" class="settings-toggle" data-setting-creator role="switch" aria-checked="false" aria-label="${labels.creator}"><span class="settings-toggle-knob"></span></button></div>
      </div>
    </div>`;
    document.body.appendChild(overlay);
    applyReducedTranslucency(document.documentElement.classList.contains('blox-reduced-translucency'));

    const panel = overlay.querySelector('.settings-panel');
    const language = overlay.querySelector('[data-setting-language]');
    language.value = isPt ? 'pt-BR' : 'fr';
    language.addEventListener('change', () => window.BloxSitePreferences?.changeLanguage?.(language.value));
    const theme = overlay.querySelector('[data-setting-theme]');
    const syncTheme = () => theme.setAttribute('aria-checked', document.documentElement.dataset.theme === 'dark' || document.body.classList.contains('dark-mode') ? 'true' : 'false');
    syncTheme();
    theme.addEventListener('click', () => {
      document.getElementById('darkModeToggle')?.click();
      setTimeout(syncTheme, 0);
    });
    const creator = overlay.querySelector('[data-setting-creator]');
    const syncCreator = () => creator.setAttribute('aria-checked', document.documentElement.classList.contains('blox-youtuber-mode') ? 'true' : 'false');
    syncCreator();
    creator.addEventListener('click', () => {
      window.BloxSitePreferences?.toggleCreatorMode?.();
      syncCreator();
    });

    let closeTimer = 0;
    const close = () => {
      if (overlay.hidden) return;
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      trigger.setAttribute('aria-expanded', 'false');
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(() => {
        overlay.hidden = true;
        trigger.focus();
      }, 260);
    };
    trigger.addEventListener('click', () => {
      window.clearTimeout(closeTimer);
      overlay.hidden = false;
      overlay.setAttribute('aria-hidden', 'false');
      void overlay.offsetWidth;
      overlay.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      syncTheme();
      syncCreator();
    });
    overlay.querySelector('.settings-close').addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !overlay.hidden) close(); });
  }

  function initCommentTranslation() {
    const targetLanguage = /^pt-br$/i.test(document.documentElement.lang || '') ? 'pt-BR' : 'fr';
    const relayUrl = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';
    const labels = targetLanguage === 'pt-BR'
      ? { translate:'Traduzir', hide:'Ocultar tradução', translated:'Tradução DeepL', loading:'Traduzindo…', login:'Entre com o Discord para traduzir.', error:'Não foi possível traduzir agora. Tente novamente.' }
      : { translate:'Traduire', hide:'Masquer la traduction', translated:'Traduction DeepL', loading:'Traduction…', login:'Connecte-toi avec Discord pour traduire.', error:'Impossible de traduire pour le moment. Réessaie.' };
    const vocabulary = {
      fr: new Set(['le','la','les','des','une','un','est','pas','je','tu','vous','pour','avec','dans','mais','cette','ça','merci','beaucoup','comment']),
      'pt-BR': new Set(['não','você','vocês','uma','um','para','com','muito','também','está','estão','são','isso','essa','esse','obrigado','obrigada','legal']),
      en: new Set(['the','and','is','are','for','with','this','that','you','not','what','how','but','have','will','hello','thanks','very']),
    };
    const detectLanguage = text => {
      const tokens = text.toLocaleLowerCase().match(/[\p{L}']+/gu) || [];
      const scores = Object.fromEntries(Object.entries(vocabulary).map(([lang, words]) => [lang, tokens.reduce((score, token) => score + (words.has(token) ? 1 : 0), 0)]));
      const ranked = Object.entries(scores).sort((a,b) => b[1] - a[1]);
      return ranked[0][1] >= 2 && ranked[0][1] > ranked[1][1] ? ranked[0][0] : null;
    };
    const selector = '.comment-item__text,.comment-reply__text,.bulletin-comment__text';
    const dynamicCardSelector = '.news-card[data-cc-id],.secret-bulletin--firebase[data-cc-id],.msg-card[data-cc-id],.update-card[data-update-firebase]';
    const addDynamicCardTranslationButton = card => {
      if (!card || card.dataset.cardTranslationAdded) return;
      const fields = card.matches('.secret-bulletin--firebase')
        ? [card.querySelector('.bulletin-header h2'), card.querySelector('.bulletin-content')]
        : card.matches('.update-card')
          ? [card.querySelector('.update-card__title'), card.querySelector('.update-card__desc')]
        : card.matches('.msg-card')
          ? [card.querySelector('.msg-card__title')]
          : [card.querySelector('.news-card__eyebrow'), card.querySelector('.news-card__title')];
      const text = fields.filter(Boolean).map(node => node.innerText?.trim() || node.textContent?.trim() || '').filter(Boolean).join('\n\n').slice(0, 5000);
      if (!text) return;
      card.dataset.cardTranslationAdded = 'true';
      const host = card.querySelector('.bulletin-content,.msg-card__body,.news-card__content,.update-card__body') || card;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'comment-translate-button content-translate-button';
      button.textContent = 'Traduzir card';
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-label', 'Traduzir esta card para português do Brasil');
      const output = document.createElement('div');
      output.className = 'comment-translation-output';
      output.setAttribute('role', 'status');
      output.setAttribute('aria-live', 'polite');
      output.hidden = true;
      button.addEventListener('click', async () => {
        if (button.dataset.translated === 'true') {
          output.hidden = !output.hidden;
          button.setAttribute('aria-expanded', String(!output.hidden));
          button.textContent = output.hidden ? 'Mostrar tradução' : 'Ocultar tradução';
          return;
        }
        let session = null;
        try { session = JSON.parse(localStorage.getItem('bloxbulletin_discord_token') || 'null'); } catch {}
        const token = typeof session === 'string' ? session : session?.token;
        if (!token) { output.hidden = false; output.classList.add('is-error'); output.textContent = 'Entre com o Discord para traduzir.'; return; }
        button.disabled = true;
        button.textContent = 'Traduzindo…';
        output.hidden = false;
        output.classList.remove('is-error');
        output.textContent = 'Tradução DeepL en cours…';
        try {
          const response = await fetch(relayUrl, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'translateDynamicContent',text,targetLanguage:'pt-BR',discordAccessToken:token}) });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok || typeof payload.translatedText !== 'string' || !payload.translatedText.trim()) throw new Error(payload.error || 'Não foi possível traduzir agora.');
          output.textContent = '';
          const label = document.createElement('span'); label.className = 'comment-translation-label'; label.textContent = 'Tradução DeepL';
          const translated = document.createElement('span'); translated.className = 'comment-translation-text'; translated.textContent = payload.translatedText;
          output.append(label, translated);
          button.dataset.translated = 'true';
          button.textContent = 'Ocultar tradução';
          button.setAttribute('aria-expanded', 'true');
        } catch (error) { output.classList.add('is-error'); output.textContent = error.message || 'Não foi possível traduzir agora.'; button.textContent = 'Tentar novamente'; }
        finally { button.disabled = false; }
      });
      host.append(button, output);
    };
    const addTranslationButton = textNode => {
      const text = textNode.textContent.trim();
      const detectedLanguage = detectLanguage(text);
      if (!text || !detectedLanguage || detectedLanguage === targetLanguage || textNode.dataset.translationButtonAdded) return;
      textNode.dataset.translationButtonAdded = 'true';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'comment-translate-button';
      button.textContent = targetLanguage === 'pt-BR' ? 'Traduzir' : 'Traduire';
      button.setAttribute('aria-label', targetLanguage === 'pt-BR' ? 'Traduzir comentário para português' : 'Traduire le commentaire en français');
      let output = null;
      let translatedText = '';
      const ensureOutput = () => {
        if (output) return output;
        output = document.createElement('div');
        output.className = 'comment-translation-output';
        output.setAttribute('role', 'status');
        output.setAttribute('aria-live', 'polite');
        button.after(output);
        return output;
      };
      button.addEventListener('click', async () => {
        if (translatedText) {
          output.hidden = !output.hidden;
          button.textContent = output.hidden ? labels.translate : labels.hide;
          return;
        }
        const currentText = textNode.textContent.trim();
        if (!currentText) return;
        let session = null;
        try { session = JSON.parse(localStorage.getItem('bloxbulletin_discord_token') || 'null'); } catch {}
        const token = typeof session === 'string' ? session : session?.token;
        if (!token) {
          const result = ensureOutput();
          result.textContent = labels.login;
          result.classList.add('is-error');
          return;
        }
        const result = ensureOutput();
        result.classList.remove('is-error');
        result.textContent = labels.loading;
        button.disabled = true;
        button.textContent = labels.loading;
        try {
          const response = await fetch(relayUrl, {
            method:'POST', headers:{ 'Content-Type':'application/json' },
            body:JSON.stringify({ action:'translateComment', text:currentText, targetLanguage, discordAccessToken:token }),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok || typeof payload.translatedText !== 'string' || !payload.translatedText.trim()) {
            throw new Error(payload.error || labels.error);
          }
          translatedText = payload.translatedText;
          result.classList.remove('is-error');
          result.textContent = '';
          const caption = document.createElement('span');
          caption.className = 'comment-translation-label';
          caption.textContent = labels.translated;
          const translated = document.createElement('span');
          translated.className = 'comment-translation-text';
          translated.textContent = translatedText;
          result.append(caption, translated);
          button.textContent = labels.hide;
        } catch (error) {
          result.textContent = error.message || labels.error;
          result.classList.add('is-error');
          button.textContent = targetLanguage === 'pt-BR' ? 'Tentar novamente' : 'Réessayer';
          window.setTimeout(() => { if (button.isConnected && !translatedText) button.textContent = labels.translate; }, 4000);
        } finally {
          button.disabled = false;
        }
      });
      textNode.after(button);
    };
    const scan = root => {
      if (root.nodeType === Node.ELEMENT_NODE && root.matches(selector)) addTranslationButton(root);
      root.querySelectorAll?.(selector).forEach(addTranslationButton);
      if (targetLanguage === 'pt-BR') {
        if (root.nodeType === Node.ELEMENT_NODE && root.matches(dynamicCardSelector)) addDynamicCardTranslationButton(root);
        root.querySelectorAll?.(dynamicCardSelector).forEach(addDynamicCardTranslationButton);
      }
    };
    scan(document.body);
    new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE) scan(node);
    }))).observe(document.body, { childList:true, subtree:true });
  }

  const STORAGE = 'bloxsite_notifications_v1';
  function getState() { try { return JSON.parse(localStorage.getItem(STORAGE) || '{"knownByPage":{},"items":[],"seen":0}'); } catch { return {knownByPage:{},items:[],seen:0}; } }
  function saveState(s) { try { localStorage.setItem(STORAGE, JSON.stringify(s)); } catch {} }
  function collectContent() {
    const out = [];
    if (page === 'index.html') {
      document.querySelectorAll('.news-grid .news-card, .bulletin-card, .news-card, [data-num]').forEach((el, i) => {
        const title = el.querySelector('.news-card__title, h2, h3, .card-title')?.textContent.trim() || el.getAttribute('aria-label') || el.dataset.num;
        const link = el.matches('a[href]') ? el.href : el.querySelector('a[href]')?.href;
        if (title && link) out.push({ id:`news:${link}`, title, href:link, source:'Actualités' });
      });
      document.querySelectorAll('.bulletin-card a[href], a.bulletin-card[href], .news-card a[href]').forEach(a => {
        // On privilégie le titre de la carte ; le lien peut n'être qu'un bouton
        // (« Lire maintenant → ») et ne doit jamais devenir le libellé.
        const card = a.closest('.news-card, .bulletin-card, article') || a;
        const title = card.querySelector('.news-card__title, h2, h3, .card-title')?.textContent.trim() || a.textContent.trim().slice(0,90);
        if (title) out.push({id:`news:${a.href}`,title,href:a.href,source:'Actualités'});
      });
    } else if (page === 'neo_bulletin.html') {
      document.querySelectorAll('#neoTabsAndSections .category-section .news-card, #neoTabsAndSections .category-section .group-card, #neoTabsAndSections .category-section .secret-bulletin').forEach(el => {
        const title = el.querySelector('.news-card__title, .group-card__title, .bulletin-header h2, h2')?.textContent.trim();
        if (title) {
          const section=el.closest('.category-section');
          const href=`./neo_bulletin.html?category=${encodeURIComponent(section?.id || '')}&card=${encodeURIComponent(el.id || '')}`;
          out.push({ id:`leak:${el.id || el.dataset.ccId || title}`, title, href, source:'Leaks' });
        }
      });
    }
    // Déduplication : on garde la PREMIÈRE occurrence (titre de carte),
    // pas la dernière (qui peut être un bouton).
    const byId = new Map();
    out.forEach(item => { if (!byId.has(item.id)) byId.set(item.id, item); });
    return [...byId.values()];
  }
  function initNotifications() {
    const icons = document.querySelector('.site-header__icons');
    if (!icons || document.querySelector('.site-notification')) return;
    const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
    const locale = isPt ? 'pt-BR' : 'fr-FR';
    const copy = {
      title: isPt ? 'Notificações' : 'Notifications',
      eyebrow: isPt ? 'Centro de atividade' : 'Centre d’activité',
      all: isPt ? 'Todas' : 'Toutes',
      unread: isPt ? 'Não lidas' : 'Non lues',
      close: isPt ? 'Fechar' : 'Fermer',
      markAll: isPt ? 'Marcar tudo como lido' : 'Tout marquer comme lu',
      manage: isPt ? 'Preferências' : 'Préférences',
      emptyAll: isPt ? 'Nenhuma novidade por enquanto. Os novos conteúdos aparecerão aqui.' : 'Aucune nouveauté pour le moment. Les nouveaux contenus apparaîtront ici.',
      emptyUnread: isPt ? 'Tudo em dia. Você leu todas as notificações.' : 'Tu es à jour. Tu as lu toutes les notifications.',
      markRead: isPt ? 'Marcar como lida' : 'Marquer comme lue',
    };

    const widget = document.createElement('div');
    widget.className = 'site-notification';
    widget.innerHTML = `<button class="site-notification__trigger" type="button" aria-label="${copy.title}" aria-expanded="false" aria-controls="siteNotificationPanel" title="${copy.title}" style="all:unset;position:relative;cursor:pointer;display:grid;place-items:center;width:44px;height:44px;border-radius:12px;transition:background .2s;flex-shrink:0;box-sizing:border-box"><span class="material-symbols-outlined" aria-hidden="true" style="font-size:22px;line-height:1;padding:0;transform:none;display:block">notifications</span><span class="site-notification__badge" hidden></span></button>`;
    icons.prepend(widget);
    const trigger = widget.querySelector('.site-notification__trigger');

    const backdrop = document.createElement('div');
    backdrop.className = 'site-notification__backdrop';
    backdrop.hidden = true;

    const panel = document.createElement('section');
    panel.className = 'site-notification__panel';
    panel.id = 'siteNotificationPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', copy.title);
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <div class="site-notification__grab" aria-hidden="true"></div>
      <header class="site-notification__head">
        <div class="site-notification__heading">
          <span class="site-notification__eyebrow">${copy.eyebrow}</span>
          <strong class="site-notification__title">${copy.title}</strong>
        </div>
        <div class="site-notification__head-actions">
          <span class="site-notification__unread-pill" hidden></span>
          <button class="site-notification__close" type="button" aria-label="${copy.close}" title="${copy.close}">✕</button>
        </div>
      </header>
      <div class="site-notification__tabs" role="tablist" aria-label="${copy.title}">
        <button class="site-notification__tab is-active" type="button" role="tab" aria-selected="true" data-notif-filter="all">${copy.all}<span class="site-notification__tab-count" data-notif-count="all"></span></button>
        <button class="site-notification__tab" type="button" role="tab" aria-selected="false" data-notif-filter="unread">${copy.unread}<span class="site-notification__tab-count" data-notif-count="unread"></span></button>
      </div>
      <div class="site-notification__tools"></div>
      <div class="site-notification__list" role="tabpanel"></div>
      <footer class="site-notification__footer">
        <button class="site-notification__read" type="button">${copy.markAll}</button>
        <button class="site-notification__manage" type="button">${copy.manage}</button>
      </footer>`;
    document.body.append(backdrop, panel);

    let filter = 'all';
    let isOpen = false;
    const isMobile = () => window.matchMedia('(max-width: 640px)').matches;

    const isUnread = (state, item) => Number(item.created || 0) > Number(state.seen || 0) &&
      !(Array.isArray(state.readIds) && state.readIds.includes(item.id));

    function relativeTime(timestamp) {
      const diff = Math.max(0, Date.now() - Number(timestamp || 0));
      if (diff < 60_000) return isPt ? 'agora mesmo' : 'à l’instant';
      if (diff < 3_600_000) {
        const minutes = Math.round(diff / 60_000);
        return isPt ? `há ${minutes} min` : `il y a ${minutes} min`;
      }
      if (diff < 86_400_000) {
        const hours = Math.round(diff / 3_600_000);
        return isPt ? `há ${hours} h` : `il y a ${hours} h`;
      }
      return new Date(Number(timestamp)).toLocaleDateString(locale, { day: '2-digit', month: 'short' });
    }

    function itemMarkup(item, unread) {
      const icon = /leaks/i.test(item.source) ? 'local_fire_department' : 'newspaper';
      return `<a class="site-notification__item${unread ? ' is-unread' : ''}" href="${safe(item.href)}" data-notif-item="${safe(item.id)}">
        <span class="site-notification__item-icon" aria-hidden="true"><span class="material-symbols-outlined">${icon}</span></span>
        <span class="site-notification__item-content">
          <b>${safe(item.title)}</b>
          <small><span>${safe(item.source)}</span><span class="site-notification__dot" aria-hidden="true"></span>${relativeTime(item.created)}</small>
        </span>
        ${unread ? `<span class="site-notification__item-unread" aria-label="${copy.markRead}"></span>` : ''}
      </a>`;
    }

    const render = () => {
      const state = getState();
      state.readIds = Array.isArray(state.readIds) ? state.readIds.slice(-400) : [];
      const items = Array.isArray(state.items) ? state.items : [];
      const unreadItems = items.filter(item => isUnread(state, item));
      const unread = unreadItems.length;

      const badge = widget.querySelector('.site-notification__badge');
      badge.hidden = !unread;
      badge.textContent = unread > 9 ? '9+' : String(unread);
      trigger.setAttribute('aria-label', unread
        ? (isPt ? `${unread} notificações não lidas` : `${unread} notifications non lues`)
        : copy.title);
      trigger.classList.toggle('has-unread', unread > 0);

      const pill = panel.querySelector('.site-notification__unread-pill');
      pill.hidden = !unread;
      pill.textContent = isPt ? `${unread} nova${unread > 1 ? 's' : ''}` : `${unread} nouvelle${unread > 1 ? 's' : ''}`;

      panel.querySelector('[data-notif-count="all"]').textContent = items.length ? String(Math.min(items.length, 99)) : '';
      panel.querySelector('[data-notif-count="unread"]').textContent = unread ? String(Math.min(unread, 99)) : '';

      const visible = filter === 'unread' ? unreadItems : items;
      const emptyMessage = filter === 'unread' ? copy.emptyUnread : copy.emptyAll;
      const list = panel.querySelector('.site-notification__list');
      list.innerHTML = visible.length
        ? visible.slice(0, 30).map(item => itemMarkup(item, isUnread(state, item))).join('')
        : `<div class="site-notification__empty">
            <span class="site-notification__empty-icon material-symbols-outlined" aria-hidden="true">${filter === 'unread' ? 'task_alt' : 'notifications_none'}</span>
            <p>${emptyMessage}</p>
          </div>`;
      panel.querySelector('.site-notification__read').hidden = unread === 0;
      const tabs = panel.querySelectorAll('[data-notif-filter]');
      tabs.forEach(tab => {
        const active = tab.dataset.notifFilter === filter;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
    };

    function positionPanel() {
      if (isMobile()) {
        panel.style.removeProperty('--notif-top');
        panel.style.removeProperty('--notif-right');
        return;
      }
      const rect = trigger.getBoundingClientRect();
      panel.style.setProperty('--notif-top', `${Math.round(rect.bottom + 10)}px`);
      panel.style.setProperty('--notif-right', `${Math.max(12, Math.round(window.innerWidth - rect.right))}px`);
    }

    function openPanel() {
      isOpen = true;
      render();
      positionPanel();
      backdrop.hidden = false;
      panel.classList.add('is-open');
      backdrop.classList.add('is-visible');
      widget.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      panel.setAttribute('aria-hidden', 'false');
      document.body.classList.add('notif-open');
      if (!isMobile()) panel.querySelector('.site-notification__close')?.focus();
      else panel.querySelector('.site-notification__tab.is-active')?.focus({ preventScroll: true });
    }

    function closePanel({ restoreFocus = true } = {}) {
      if (!isOpen) return;
      isOpen = false;
      panel.classList.remove('is-open');
      backdrop.classList.remove('is-visible');
      widget.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      panel.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('notif-open');
      if (restoreFocus) trigger.focus({ preventScroll: true });
      setTimeout(() => { if (!isOpen) backdrop.hidden = true; }, 200);
    }

    trigger.addEventListener('click', event => {
      event.stopPropagation();
      isOpen ? closePanel() : openPanel();
    });
    panel.querySelector('.site-notification__close').addEventListener('click', () => closePanel());
    backdrop.addEventListener('click', () => closePanel());
    panel.querySelectorAll('[data-notif-filter]').forEach(tab => {
      tab.addEventListener('click', () => { filter = tab.dataset.notifFilter === 'unread' ? 'unread' : 'all'; render(); });
    });
    panel.querySelector('.site-notification__read').addEventListener('click', () => {
      const state = getState();
      state.seen = Date.now();
      state.readIds = [];
      saveState(state);
      render();
    });
    panel.querySelector('.site-notification__list').addEventListener('click', event => {
      const link = event.target.closest('[data-notif-item]');
      if (!link) return;
      const state = getState();
      state.readIds = [...new Set([...(state.readIds || []), link.dataset.notifItem])].slice(-400);
      saveState(state);
      render();
    });
    panel.querySelector('.site-notification__manage').addEventListener('click', () => {
      closePanel({ restoreFocus: false });
      const toggle = document.getElementById('settingsToggle');
      if (toggle) {
        toggle.click();
        setTimeout(() => document.getElementById('settingsAnnouncementDmToggle')?.focus(), 160);
      } else {
        location.href = 'neo_bulletin.html';
      }
    });
    document.addEventListener('click', event => {
      if (!isOpen) return;
      if (panel.contains(event.target) || trigger.contains(event.target)) return;
      closePanel({ restoreFocus: false });
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        closePanel();
      }
      if (event.key === 'Tab' && isOpen && isMobile()) {
        const focusables = [...panel.querySelectorAll('button, a[href]')].filter(el => !el.hidden && el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    window.addEventListener('resize', () => {
      if (!isOpen) return;
      if (isMobile()) closePanel({ restoreFocus: false });
      else positionPanel();
    }, { passive: true });
    window.addEventListener('scroll', () => {
      if (isOpen && !isMobile()) positionPanel();
    }, { passive: true });

    let state = getState();
    if (state.readModeVersion !== 2) {
      state.seen = 0;
      state.readModeVersion = 2;
    }
    const inventory = collectContent();
    state.knownByPage ||= {};
    const firstNeoVisit = page === 'neo_bulletin.html' && !Array.isArray(state.knownByPage[page]);
    if (firstNeoVisit) state.knownByPage[page] = null;
    else if (!Array.isArray(state.knownByPage[page])) state.knownByPage[page] = inventory.map(item => item.id);
    else {
      const known = new Set(state.knownByPage[page]);
      const fresh = inventory.filter(item => !known.has(item.id));
      state.items = [...fresh.map(item => ({...item,created:Date.now()})), ...(state.items || [])].slice(0,30);
      state.knownByPage[page] = [...new Set([...state.knownByPage[page],...inventory.map(item => item.id)])].slice(-1000);
    }
    saveState(state); render();
    const watchRoot = page === 'neo_bulletin.html' ? document.getElementById('neoTabsAndSections') : page === 'index.html' ? document.getElementById('news-grid') : null;
    const watch = () => {
      if (!watchRoot) return;
      new MutationObserver(() => {
        const current = collectContent(); const snapshot = getState(); snapshot.knownByPage ||= {}; const known = new Set(snapshot.knownByPage[page] || []);
        const fresh = current.filter(item => !known.has(item.id));
        if (fresh.length) { snapshot.items=[...fresh.map(item=>({...item,created:Date.now()})),...(snapshot.items||[])].slice(0,30); snapshot.knownByPage[page]=[...new Set([...known,...current.map(item=>item.id)])].slice(-1000); saveState(snapshot); render(); }
      }).observe(watchRoot,{childList:true,subtree:true});
    };
    if (firstNeoVisit && watchRoot) {
      setTimeout(() => { const baseline=getState(); baseline.knownByPage ||= {}; baseline.knownByPage[page]=collectContent().map(item=>item.id); saveState(baseline); watch(); }, 2200);
    } else watch();
  }

  // ── PWA : manifest + meta theme-color ──
  function initPWA() {
    const base = appBasePath();
    // Manifest
    if (!document.querySelector('link[rel="manifest"]')) {
      const l = document.createElement('link');
      l.rel = 'manifest'; l.href = base + 'manifest.json';
      document.head.appendChild(l);
    }
    // Theme color
    if (!document.querySelector('meta[name="theme-color"]')) {
      const m = document.createElement('meta');
      m.name = 'theme-color'; m.content = '#e20000';
      document.head.appendChild(m);
    }
    // Apple touch icon
    if (!document.querySelector('link[rel="apple-touch-icon"]')) {
      const a = document.createElement('link');
      a.rel = 'apple-touch-icon'; a.href = base + 'icons/icon-192x192.png';
      document.head.appendChild(a);
    }
    // iOS : métadonnées pour l’ouverture en mode application depuis
    // l’écran d’accueil (nécessaire aux notifications push sur iPhone).
    const iosMeta = [
      ['apple-mobile-web-app-capable', 'yes'],
      ['mobile-web-app-capable', 'yes'],
      ['apple-mobile-web-app-status-bar-style', 'black-translucent'],
      ['apple-mobile-web-app-title', 'BF News']
    ];
    iosMeta.forEach(([name, content]) => {
      if (document.querySelector(`meta[name="${name}"]`)) return;
      const m = document.createElement('meta');
      m.name = name; m.content = content;
      document.head.appendChild(m);
    });
  }

  // ── Notifications push FCM ──
  // Clé publique Web Push du projet Firebase.
  const VAPID_PUBLIC_KEY = 'BDxYpmLmyw5GrZByri54qulYuyS-mfvCWMkw89xluUSzCOJChVLrhm7v_S74PUgMa1QII8-k1jSSDwAJ_5ITbBo';
  const FCM_STORAGE_KEY  = 'bloxsite_fcm_token_v1';
  const FCM_REGISTERED_KEY = 'bloxsite_fcm_registered_v1';
  const PUSH_RELAY_URL = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';
  const FULL_ADMIN_IDS = ['1503444854410317984', '775096691240992798'];
  let messagingScriptsPromise = null;
  let foregroundMessageBound = false;

  const SITE_BASE_PATH = (() => {
    const src = document.currentScript && document.currentScript.src;
    if (!src) return '/';
    try { return new URL('../', src).pathname; } catch (_) { return '/'; }
  })();

  function appBasePath() {
    return SITE_BASE_PATH;
  }

  function isIOSDevice() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isStandaloneApp() {
    return (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
      navigator.standalone === true;
  }

  const IOS_INSTALL_MESSAGE = 'Sur iPhone/iPad, ajoute d’abord le site à l’écran d’accueil (Partager → Sur l’écran d’accueil), puis ouvre l’icône et active les alertes.';

  function loadClassicScript(src) {
    return new Promise((resolve, reject) => {
      const existing = [...document.scripts].find(script => script.src === src);
      if (existing?.dataset.loaded === 'true') { resolve(); return; }
      const script = existing || document.createElement('script');
      script.addEventListener('load', () => { script.dataset.loaded = 'true'; resolve(); }, { once:true });
      script.addEventListener('error', () => reject(new Error('Impossible de charger Firebase Messaging.')), { once:true });
      if (!existing) { script.src = src; script.async = true; document.head.appendChild(script); }
    });
  }

  async function loadFirebaseMessaging() {
    if (messagingScriptsPromise) return messagingScriptsPromise;
    messagingScriptsPromise = (async () => {
      if (!window.firebase) await loadClassicScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
      if (!window.firebase) throw new Error('Firebase ne s’est pas chargé.');
      if (!firebase.apps.length) firebase.initializeApp({
        apiKey: 'AIzaSyBkJsHWyoiEeqmEktUlgcED-8mBPnar_0w',
        authDomain: 'blox-bulletin-comments.firebaseapp.com',
        databaseURL: 'https://blox-bulletin-comments-default-rtdb.europe-west1.firebasedatabase.app',
        projectId: 'blox-bulletin-comments',
        storageBucket: 'blox-bulletin-comments.firebasestorage.app',
        messagingSenderId: '774633429491',
        appId: '1:774633429491:web:d1f534a0df346fbea79a86'
      });
      if (typeof firebase.messaging !== 'function') {
        await loadClassicScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');
      }
      if (typeof firebase.messaging !== 'function') throw new Error('Le module Firebase Messaging est indisponible.');
      return firebase.messaging();
    })().catch(error => { messagingScriptsPromise = null; throw error; });
    return messagingScriptsPromise;
  }

  async function initPushNotifications() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      throw new Error('Les notifications push ne sont pas prises en charge par ce navigateur.');
    }
    if (isIOSDevice() && !isStandaloneApp()) {
      throw new Error(IOS_INSTALL_MESSAGE);
    }
    if (Notification.permission !== 'granted') throw new Error('Autorise les notifications dans les réglages du navigateur.');

    try {
      // Enregistre le service worker
      const basePath = appBasePath();
      const reg = await navigator.serviceWorker.register(`${basePath}firebase-messaging-sw.js`, { scope: basePath, updateViaCache: 'none' });
      // Sur Android, getToken peut échouer si le service worker est encore en
      // cours d'installation : on attend qu'il soit actif avant de demander le jeton.
      if (navigator.serviceWorker.ready) {
        try { await navigator.serviceWorker.ready; } catch (_) {}
      }

      const messaging = window.firebaseMessaging || await loadFirebaseMessaging();
      window.firebaseMessaging = messaging;

      // Récupère le token FCM
      const token = await messaging.getToken({ vapidKey: VAPID_PUBLIC_KEY, serviceWorkerRegistration: reg });
      if (!token) throw new Error('Firebase n’a pas fourni de jeton pour cet appareil.');

      // Réenregistre le jeton à chaque activation : cela répare aussi un ancien
      // jeton resté uniquement dans le stockage local après une erreur réseau.
      localStorage.setItem(FCM_STORAGE_KEY, token);
      const discordAuth = getDiscordAuth();
      const registerResponse = await fetch(PUSH_RELAY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'registerPushToken',
            token,
            ...(discordAuth.token ? { discordAccessToken: discordAuth.token } : {}),
          })
      });
      const registerResult = await registerResponse.json().catch(() => ({}));
      if (!registerResponse.ok || !registerResult.ok) throw new Error(registerResult.error || 'Le serveur n’a pas enregistré cet appareil.');
      localStorage.setItem(FCM_REGISTERED_KEY, '1');
      document.querySelector('.site-notification .site-notif-push-btn')?.remove();

      if (!foregroundMessageBound && typeof messaging.onMessage === 'function') {
        messaging.onMessage(payload => {
          const data = payload?.data || payload?.notification || {};
          if (Notification.permission !== 'granted' || !data.title) return;
          const options = {
            body: data.body || 'Une nouveauté est disponible.',
            icon: data.icon || `${appBasePath()}icons/icon-192x192.png`,
            badge: data.badge || `${appBasePath()}icons/icon-96x96.png`,
            data: { url: data.url || `${appBasePath()}index.html` },
            tag: 'bloxnews-push'
          };
          try {
            // iOS ne permet pas `new Notification()` : on passe par le
            // service worker, qui gère aussi le clic.
            if (reg && typeof reg.showNotification === 'function') {
              reg.showNotification(data.title, options);
            } else {
              const notice = new Notification(data.title, options);
              notice.onclick = () => { window.focus(); location.href = notice.data.url; notice.close(); };
            }
          } catch (error) {
            console.warn('[PWA] Affichage de la notification impossible:', error.message);
          }
        });
        foregroundMessageBound = true;
      }
      return true;
    } catch (err) {
      console.error('[PWA] Push init failed:', err.message);
      throw err;
    }
  }

  // ── Diagnostic push réservé aux admins ──
  function getDiscordAuth() {
    try {
      const rawToken = localStorage.getItem('bloxbulletin_discord_token');
      const rawUser = localStorage.getItem('bloxbulletin_discord_user');
      let parsedToken = null;
      try { parsedToken = rawToken ? JSON.parse(rawToken) : null; } catch { parsedToken = rawToken; }
      return {
        token: typeof parsedToken === 'string' ? parsedToken : parsedToken?.token || null,
        user: rawUser ? JSON.parse(rawUser) : null
      };
    } catch {
      return { token: null, user: null };
    }
  }

  function isFullAdmin() {
    const { user } = getDiscordAuth();
    return !!(user && FULL_ADMIN_IDS.includes(String(user.id || '')));
  }

  async function pushRelayAction(action, extra = {}) {
    const { token } = getDiscordAuth();
    const response = await fetch(PUSH_RELAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, discordAccessToken: token, ...extra })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      let msg = data.error || data.message || ('HTTP ' + response.status);
      if (/Action (Git )?inconnue|Action inconnue/i.test(msg)) {
        msg = 'Worker Cloudflare pas à jour : redéploie update-relay.js.';
      }
      throw new Error(msg);
    }
    return data;
  }

  function injectPushTestButton(widget) {
    if (!isFullAdmin() || Notification.permission !== 'granted') return;
    if (!localStorage.getItem(FCM_STORAGE_KEY)) return;
    const panel = document.getElementById('siteNotificationPanel') || widget?.querySelector('.site-notification__panel');
    if (!panel || panel.querySelector('.site-notif-test-btn')) return;

    const btn = document.createElement('button');
    btn.className = 'site-notif-push-btn site-notif-test-btn';
    btn.type = 'button';
    btn.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">wifi_tethering</span><span>Tester les alertes</span><span class="site-notif-push-btn__arrow" aria-hidden="true">→</span>';
    const label = btn.querySelector('span:nth-child(2)');
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const original = label?.textContent || 'Tester les alertes';
      if (label) label.textContent = 'Test en cours…';
      try {
        const status = await pushRelayAction('pushStatus');
        if (status.fcmReady === false) {
          throw new Error(status.fcmError || 'FCM_SERVICE_ACCOUNT_JSON manquant dans Cloudflare.');
        }
        const token = localStorage.getItem(FCM_STORAGE_KEY);
        if (!token) throw new Error('Appareil non enregistré. Réactive les alertes.');
        const result = await pushRelayAction('pushTest', { token });
        if (!result.sent) throw new Error('Aucun appareil ciblé.');
        if (label) label.textContent = 'Notification de test envoyée !';
      } catch (error) {
        if (label) label.textContent = error.message || 'Échec du test';
      } finally {
        setTimeout(() => {
          if (label?.isConnected) label.textContent = original;
          btn.disabled = false;
        }, 6000);
      }
    });
    (panel.querySelector('.site-notification__tools') || panel.querySelector('.site-notification__list')).append(btn);
  }

  // Action discrète pour activer les notifications push
  function injectPushToggle(widget) {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted' && localStorage.getItem(FCM_REGISTERED_KEY) === '1') return;
    const panel = document.getElementById('siteNotificationPanel') || widget?.querySelector('.site-notification__panel');
    if (!panel) return;
    panel.querySelector('.site-notif-test-btn')?.remove();
    if (panel.querySelector('.site-notif-push-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'site-notif-push-btn';
    btn.type = 'button';
    btn.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">notifications_active</span><span>Recevoir les alertes</span><span class="site-notif-push-btn__arrow" aria-hidden="true">→</span>';
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const label = btn.querySelector('span:nth-child(2)');
      const originalLabel = label?.textContent || 'Recevoir les alertes';
      try {
        if (isIOSDevice() && !isStandaloneApp()) throw new Error(IOS_INSTALL_MESSAGE);
        const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
        if (perm !== 'granted') throw new Error('Autorisation refusée. Modifie-la dans les réglages du navigateur.');
        await initPushNotifications();
        btn.remove();
        injectPushTestButton(widget);
      } catch (error) {
        if (label) label.textContent = error.message || 'Activation impossible';
        btn.disabled = false;
        btn.setAttribute('aria-label', error.message || 'Réessayer d’activer les alertes');
        setTimeout(() => { if (label?.isConnected) label.textContent = originalLabel; }, 8000);
      }
    });
    (panel.querySelector('.site-notification__tools') || panel.querySelector('.site-notification__list')).append(btn);
    if (isIOSDevice() && !isStandaloneApp()) {
      const note = document.createElement('div');
      note.className = 'site-notif-ios-note';
      note.textContent = 'iPhone/iPad : Partager → « Sur l’écran d’accueil », puis ouvre l’icône du site pour activer les alertes.';
      btn.after(note);
    }
  }

  ready(() => {
    initPWA();
    initTranslucencyPreference();
    initSearch();
    positionPrimarySettingsBesideDiscord();
    initBulletinReadingSettings();
    initCommentTranslation();
    initNotifications();
    // Une connexion Discord après l'activation des alertes doit rattacher
    // l'appareil au compte pour recevoir les notifications du propriétaire.
    window.addEventListener('blox-discord-authenticated', () => {
      if ('Notification' in window && Notification.permission === 'granted') {
        initPushNotifications().catch(error => {
          console.warn('[PWA] Push re-registration after login failed:', error.message);
        });
      }
    });
    setTimeout(() => {
      const widget = document.querySelector('.site-notification');
      if (widget) {
        injectPushToggle(widget);
        injectPushTestButton(widget);
      }
      if ('Notification' in window && Notification.permission === 'granted') {
        initPushNotifications().then(() => {
          if (widget) injectPushTestButton(widget);
        }).catch(error => {
          console.warn('[PWA] Push re-registration failed:', error.message);
          localStorage.removeItem(FCM_REGISTERED_KEY);
          if (widget) injectPushToggle(widget);
        });
      }
    }, 500);
  });
})();
