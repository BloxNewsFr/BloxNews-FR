    /* ════════════════════════════════════════════════════════════════
       PANNEAU PARAMÈTRES
    ════════════════════════════════════════════════════════════════ */

    // IDs Discord des admins autorisés à voir la section Avancé
    const SETTINGS_ADMIN_IDS = [
        '1503444854410317984', // fn_n0klip
        '775096691240992798',  // neolixx
        '965365062334308412',  // bryanbg
    ];

    const SETTINGS_MOTION_KEY = 'bloxnews_reduce_motion';
    const SETTINGS_IDS_KEY    = 'bloxnews_show_ids';

    // ── Ouvrir / Fermer ──────────────────────────────────────────
    function openSettings() {
        _settingsRefreshProfile();
        _settingsRefreshToggles();
        const ov = document.getElementById('settingsOverlay');
        if (!ov) return;
        ov.setAttribute('aria-hidden', 'false');
        ov.classList.add('is-open');
        document.body.style.overflow = 'hidden';
    }

    function closeSettings(e) {
        const ov = document.getElementById('settingsOverlay');
        if (!ov) return;
        if (e && e.target !== ov) return;
        ov.setAttribute('aria-hidden', 'true');
        ov.classList.remove('is-open');
        document.body.style.overflow = '';
    }

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeSettings(null);
    });

    // ── Profil ───────────────────────────────────────────────────
    function _settingsRefreshProfile() {
        let user = null;
        try { user = JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null'); } catch(e) {}
        const guestEl = document.getElementById('settingsGuest');
        const userEl  = document.getElementById('settingsUser');
        const adminEl = document.getElementById('settingsAdminSection');

        if (user) {
            document.getElementById('settingsAvatar').src = _discordAvatarUrl(user);
            document.getElementById('settingsName').textContent = user.global_name || user.username;
            document.getElementById('settingsTag').textContent = '@' + user.username;
            guestEl.classList.add('is-hidden');
            userEl.classList.remove('is-hidden');
            adminEl.classList.toggle('is-hidden', !SETTINGS_ADMIN_IDS.includes(user.id));
        } else {
            guestEl.classList.remove('is-hidden');
            userEl.classList.add('is-hidden');
            adminEl.classList.add('is-hidden');
        }
    }

    // ── Toggles — état initial ───────────────────────────────────
    function _settingsRefreshToggles() {
        // Thème
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        _settingsSetToggle('settingsThemeToggle', isDark);

        // Motion
        const reduceMotion = localStorage.getItem(SETTINGS_MOTION_KEY) === '1';
        _settingsSetToggle('settingsMotionToggle', reduceMotion);

        // IDs Firebase
        const showIds = localStorage.getItem(SETTINGS_IDS_KEY) === '1';
        _settingsSetToggle('settingsIdsToggle', showIds);
    }

    function _settingsSetToggle(id, on) {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
    }

    // ── Thème ────────────────────────────────────────────────────
    function _settingsToggleTheme() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const next = isDark ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next === 'dark' ? 'dark' : '');
        if (next === 'light') document.documentElement.removeAttribute('data-theme');
        try { localStorage.setItem('bloxsite_theme', next === 'dark' ? 'dark' : 'light'); } catch(e) {}
        _settingsSetToggle('settingsThemeToggle', next === 'dark');
        // Sync le themeToggle existant dans la navbar
        const tt = document.getElementById('themeToggle');
        if (tt) tt.textContent = next === 'dark' ? 'light_mode' : 'dark_mode';
    }

    // ── Réduction des animations ─────────────────────────────────
    function _settingsToggleMotion() {
        const current = localStorage.getItem(SETTINGS_MOTION_KEY) === '1';
        const next = !current;
        localStorage.setItem(SETTINGS_MOTION_KEY, next ? '1' : '0');
        document.body.classList.toggle('force-reduce-motion', next);
        _settingsSetToggle('settingsMotionToggle', next);
    }

    // ── Afficher IDs Firebase ────────────────────────────────────
    function _settingsToggleIds() {
        const current = localStorage.getItem(SETTINGS_IDS_KEY) === '1';
        const next = !current;
        localStorage.setItem(SETTINGS_IDS_KEY, next ? '1' : '0');
        document.body.classList.toggle('show-firebase-ids', next);
        _settingsSetToggle('settingsIdsToggle', next);
    }

    // ── Appliquer les préférences sauvegardées au chargement ─────
    (function _settingsApplyOnLoad() {
        if (localStorage.getItem(SETTINGS_MOTION_KEY) === '1') {
            document.body.classList.add('force-reduce-motion');
        }
        if (localStorage.getItem(SETTINGS_IDS_KEY) === '1') {
            document.body.classList.add('show-firebase-ids');
        }
    })();
    
