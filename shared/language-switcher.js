(function () {
    'use strict';

    var path = window.location.pathname;
    var isPt = /\.pt-br\.html$/i.test(path);
    var isHtml = /\.html?$/i.test(path);

    // GitHub Pages sert /index.html aussi via /. On rattache alors le
    // sélecteur à index.html pour que l'accueil depuis la racine fonctionne.
    if (!isHtml) {
        if (!/\/$/.test(path)) return;
        path += 'index.html';
    }

    var frPath = isPt ? path.replace(/\.pt-br\.html$/i, '.html') : path;
    var ptPath = isPt ? path : path.replace(/\.html?$/i, '.pt-br.html');
    var suffix = window.location.search + window.location.hash;
    var LANGUAGE_KEY = 'bloxnews_language';
    var LANGUAGE_PENDING_KEY = 'bloxnews_language_pending_sync';
    var CREATOR_MODE_KEY = 'bloxnews_creator_mode';
    var LANGUAGE_RELAY = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';

    var CSS = [
        '#ptbr-lang-switch{position:fixed;right:14px;bottom:14px;z-index:2147483000;display:flex;gap:2px;padding:4px;border-radius:999px;background:rgba(10,10,18,.92);border:1px solid rgba(255,255,255,.18);box-shadow:0 8px 24px rgba(0,0,0,.35);backdrop-filter:blur(10px);font:600 12px/1 Inter,system-ui,-apple-system,sans-serif}',
        '#ptbr-lang-switch a{display:block;padding:7px 10px;border-radius:999px;color:#c9cbe0;text-decoration:none;transition:background .15s,color .15s}',
        '#ptbr-lang-switch a:hover{color:#fff}',
        '#ptbr-lang-switch a.is-active{background:#fff;color:#111}',
        '#ptbr-lang-switch a.is-active:hover{color:#111}',
        '#ptbr-translation-notice{position:fixed;left:14px;bottom:14px;z-index:2147483000;max-width:min(360px,calc(100vw - 28px));padding:10px 34px 10px 12px;border-radius:12px;background:rgba(10,10,18,.94);border:1px solid rgba(255,255,255,.18);color:#fff;font:500 12px/1.45 Inter,system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);backdrop-filter:blur(10px)}',
        '#ptbr-translation-notice a{color:#9bbcff}',
        '#ptbr-translation-notice button{position:absolute;top:4px;right:4px;width:26px;height:26px;border:0;border-radius:50%;background:transparent;color:#fff;font-size:16px;line-height:1;cursor:pointer}',
        '#ptbr-translation-notice button:hover{background:rgba(255,255,255,.12)}',
        'html.blox-youtuber-mode #ptbr-lang-switch,html.blox-youtuber-mode #ptbr-translation-notice,html.blox-youtuber-mode #astuceToast{display:none!important}',
        '@media(max-width:560px){#ptbr-translation-notice{bottom:64px}}',
        '@media(max-width:768px){#ptbr-lang-switch{position:static!important;inset:auto!important;right:auto!important;bottom:auto!important;z-index:2!important;width:max-content;max-width:calc(100vw - 24px);margin:14px auto 20px!important}}'
    ].join('');

    function safeGet(key) {
        try { return window.localStorage.getItem(key); } catch (_) { return null; }
    }

    function applyCreatorMode() {
        var enabled = safeGet(CREATOR_MODE_KEY) === '1';
        document.documentElement.classList.toggle('blox-youtuber-mode', enabled);
        var toggle = document.getElementById('settingsCreatorModeToggle');
        if (toggle) toggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
    }

    function syncLanguageSelect() {
        var select = document.getElementById('settingsLanguage');
        if (select) select.value = isPt ? 'pt-BR' : 'fr';
    }

    function accessToken() {
        try {
            var stored = JSON.parse(window.localStorage.getItem('bloxbulletin_discord_token') || 'null');
            var token = typeof stored === 'string' ? stored : stored && stored.token;
            var expiresAt = stored && typeof stored === 'object' ? stored.expiresAt : Infinity;
            return token && (!expiresAt || expiresAt > Date.now()) ? token : '';
        } catch (_) { return ''; }
    }

    function relayLanguage(action, language) {
        var token = accessToken();
        if (!token) return Promise.resolve(null);
        return fetch(LANGUAGE_RELAY, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({ action: action, discordAccessToken: token, ...(language ? { language: language } : {}) })
        }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (result) {
                if (!response.ok) throw new Error(result.error || 'Impossible de synchroniser la langue.');
                return result.language || null;
            });
        });
    }

    function setLocalLanguage(language) {
        try { window.localStorage.setItem(LANGUAGE_KEY, language); } catch (_) {}
    }

    function navigateToLanguage(language) {
        var target = language === 'pt-BR' ? ptPath : frPath;
        if (target === window.location.pathname) return;
        fetch(target, { method: 'HEAD', cache: 'no-store' })
            .then(function (response) {
                if (response.ok) window.location.assign(target + suffix);
                else window.alert(language === 'pt-BR' ? 'Esta página ainda não está disponível em português.' : 'Cette page en français est introuvable.');
            })
            .catch(function () {
                window.alert(language === 'pt-BR' ? 'Não foi possível verificar a página em português.' : 'Impossible de vérifier la page en français.');
            });
    }

    function changeLanguage(language) {
        language = language === 'pt-BR' ? 'pt-BR' : 'fr';
        setLocalLanguage(language);
        if (!accessToken()) { navigateToLanguage(language); return; }
        try { window.localStorage.setItem(LANGUAGE_PENDING_KEY, language); } catch (_) {}
        // Le choix local s’applique sans attendre le réseau. La synchronisation
        // peut se terminer après le changement de page grâce à keepalive.
        syncPendingLanguage(language);
        navigateToLanguage(language);
    }

    function syncPendingLanguage(language) {
        if (!accessToken()) return Promise.resolve(false);
        var delays = [0, 500, 1400];
        function attempt(index) {
            if (index >= delays.length) return Promise.resolve(false);
            return new Promise(function (resolve) { window.setTimeout(resolve, delays[index]); })
                .then(function () { return relayLanguage('statsSetLanguage', language); })
                .then(function () {
                    try {
                        if (window.localStorage.getItem(LANGUAGE_PENDING_KEY) === language) window.localStorage.removeItem(LANGUAGE_PENDING_KEY);
                    } catch (_) {}
                    return true;
                })
                .catch(function () { return attempt(index + 1); });
        }
        return attempt(0);
    }

    function syncAccountLanguage(localPreference) {
        if (!accessToken()) return Promise.resolve(localPreference || (isPt ? 'pt-BR' : 'fr'));
        var pendingLanguage = safeGet(LANGUAGE_PENDING_KEY);
        if (pendingLanguage === 'fr' || pendingLanguage === 'pt-BR') {
            return syncPendingLanguage(pendingLanguage).then(function () {
                setLocalLanguage(pendingLanguage);
                return pendingLanguage;
            });
        }
        return relayLanguage('statsGetLanguage').then(function (savedLanguage) {
            if (savedLanguage === 'fr' || savedLanguage === 'pt-BR') {
                setLocalLanguage(savedLanguage);
                return savedLanguage;
            }
            var initialLanguage = localPreference || (isPt ? 'pt-BR' : 'fr');
            return relayLanguage('statsSetLanguage', initialLanguage).then(function () {
                setLocalLanguage(initialLanguage);
                return initialLanguage;
            });
        });
    }

    window.BloxSitePreferences = window.BloxSitePreferences || {};
    window.BloxSitePreferences.changeLanguage = changeLanguage;
    window.BloxSitePreferences.toggleCreatorMode = function () {
        var next = safeGet(CREATOR_MODE_KEY) !== '1';
        try { window.localStorage.setItem(CREATOR_MODE_KEY, next ? '1' : '0'); } catch (_) {}
        applyCreatorMode();
        var toggle = document.getElementById('settingsCreatorModeToggle');
        if (toggle) toggle.setAttribute('aria-checked', next ? 'true' : 'false');
    };

    function makeLink(label, href, active) {
        var a = document.createElement('a');
        a.href = href + suffix;
        a.textContent = label;
        if (active) {
            a.className = 'is-active';
            a.setAttribute('aria-current', 'true');
        }
        a.setAttribute('hreflang', label === 'FR' ? 'fr' : 'pt-BR');
        a.title = label === 'FR' ? 'Lire en français' : 'Ler em português';
        a.addEventListener('click', function (event) {
            event.preventDefault();
            changeLanguage(label === 'PT-BR' ? 'pt-BR' : 'fr');
        });
        return a;
    }

    function addNotice() {
        try {
            if (window.localStorage.getItem('ptbr-auto-notice-dismissed-v1') === '1') return;
        } catch (_) {}
        if (document.getElementById('ptbr-translation-notice')) return;

        var box = document.createElement('div');
        box.id = 'ptbr-translation-notice';
        box.setAttribute('role', 'status');

        var text = document.createElement('span');
        text.innerHTML = '<strong>Tradução automática</strong> — pode conter erros. ';

        var link = document.createElement('a');
        link.href = 'https://discord.gg/a6S6eugPn';
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = 'Sinalizar erro';

        var close = document.createElement('button');
        close.type = 'button';
        close.setAttribute('aria-label', 'Fechar aviso');
        close.textContent = '\u00d7';
        close.addEventListener('click', function () {
            box.remove();
            try { window.localStorage.setItem('ptbr-auto-notice-dismissed-v1', '1'); } catch (_) {}
        });

        box.appendChild(text);
        box.appendChild(link);
        box.appendChild(close);
        document.body.appendChild(box);
    }

    function mount(ptExists) {
        if (!document.body || document.getElementById('ptbr-lang-switch')) return;

        var style = document.createElement('style');
        style.id = 'ptbr-lang-switch-style';
        style.textContent = CSS;
        document.head.appendChild(style);

        var nav = document.createElement('nav');
        nav.id = 'ptbr-lang-switch';
        nav.setAttribute('aria-label', 'Idioma / Langue');
        nav.appendChild(makeLink('FR', frPath, !isPt));
        if (isPt || ptExists) nav.appendChild(makeLink('PT-BR', ptPath, isPt));
        document.body.appendChild(nav);

        if (isPt) addNotice();
    }

    function start() {
        applyCreatorMode();
        syncLanguageSelect();
        syncAccountLanguage(safeGet(LANGUAGE_KEY)).then(function (preference) {
            var currentPath = isPt ? ptPath : frPath;
            var preferredPath = preference === 'pt-BR' ? ptPath : frPath;
            var target = preference && preferredPath !== currentPath ? preferredPath : (!isPt ? ptPath : null);
            if (!target) { mount(isPt); return; }
            fetch(target, { method: 'HEAD', cache: 'no-store' })
                .then(function (response) {
                    if (preference && preferredPath !== currentPath && response.ok) {
                        window.location.replace(target + suffix);
                        return;
                    }
                    if (isPt || response.ok) mount(true);
                })
                .catch(function () { if (isPt) mount(true); });
        }).catch(function (error) {
            console.warn('[Language] Account preference sync failed:', error.message);
            var preference = safeGet(LANGUAGE_KEY);
            var currentPath = isPt ? ptPath : frPath;
            var preferredPath = preference === 'pt-BR' ? ptPath : frPath;
            var target = preference && preferredPath !== currentPath ? preferredPath : (!isPt ? ptPath : null);
            if (!target) { mount(isPt); return; }
            fetch(target, { method: 'HEAD', cache: 'no-store' })
                .then(function (response) {
                    if (preference && preferredPath !== currentPath && response.ok) window.location.replace(target + suffix);
                    else if (isPt || response.ok) mount(true);
                })
                .catch(function () { if (isPt) mount(true); });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})();
