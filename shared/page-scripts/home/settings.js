    /* ════════════════════════════════════════════════════════════════
       PANNEAU PARAMÈTRES — index.html
    ════════════════════════════════════════════════════════════════ */

    const SETTINGS_MOTION_KEY   = 'bloxnews_reduce_motion';
    const SETTINGS_PER_PAGE_KEY = 'bloxnews_per_page';
    const SETTINGS_NEW_DAYS_KEY = 'bloxnews_new_days';

    // IDs Discord des admins autorisés à voir la section Avancé
    const SETTINGS_ADMIN_IDS = [
        '1503444854410317984', // fn_n0klip
        '775096691240992798',  // neolixx
        '965365062334308412',  // bryanbg
    ];

    function _getDiscordUser() {
        try { return JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null'); } catch { return null; }
    }

    // ── Ouvrir / Fermer ──────────────────────────────────────────
    function openSettings() {
        _settingsRefreshProfile();
        _settingsRefreshToggles();
        if (window._refreshVisitConsentControl) window._refreshVisitConsentControl();
        if (window._refreshAnnouncementDmConsentControl) window._refreshAnnouncementDmConsentControl();
        const ov = document.getElementById('settingsOverlay');
        ov.setAttribute('aria-hidden', 'false');
        ov.classList.add('is-open');
        document.body.style.overflow = 'hidden';
    }

    function closeSettings(e) {
        if (e && e.target !== document.getElementById('settingsOverlay')) return;
        const ov = document.getElementById('settingsOverlay');
        ov.setAttribute('aria-hidden', 'true');
        ov.classList.remove('is-open');
        document.body.style.overflow = '';
    }

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && document.getElementById('settingsOverlay')?.classList.contains('is-open')) {
            closeSettings(null);
        }
    });

    // ── Profil ───────────────────────────────────────────────────
    function _settingsRefreshProfile() {
        const user    = _getDiscordUser();
        const guestEl = document.getElementById('settingsGuest');
        const userEl  = document.getElementById('settingsUser');
        const adminEl = document.getElementById('settingsAdminSection');
        if (user) {
            document.getElementById('settingsAvatar').src       = _discordAvatarUrl(user);
            document.getElementById('settingsName').textContent = user.global_name || user.username;
            document.getElementById('settingsTag').textContent  = '@' + user.username;
            guestEl.classList.add('is-hidden');
            userEl.classList.remove('is-hidden');
            if (adminEl) adminEl.classList.toggle('is-hidden', !SETTINGS_ADMIN_IDS.includes(user.id));
        } else {
            guestEl.classList.remove('is-hidden');
            userEl.classList.add('is-hidden');
            if (adminEl) adminEl.classList.add('is-hidden');
        }
        window.BloxProfile?.renderSettings();
    }

    // ── Toggles — état initial ───────────────────────────────────
    function _settingsRefreshToggles() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        _settingsSetToggle('settingsThemeToggle', isDark);
        _settingsSetToggle('settingsMotionToggle', localStorage.getItem(SETTINGS_MOTION_KEY) === '1');
        _settingsSetToggle('settingsSortToggle', _sortNewest);
        const ppSel = document.getElementById('settingsPerPage');
        if (ppSel) ppSel.value = String(PER_PAGE);
        const ndSel = document.getElementById('settingsNewDays');
        if (ndSel) ndSel.value = String(NEW_DAYS);
    }

    function _settingsSetToggle(id, on) {
        const btn = document.getElementById(id);
        if (btn) btn.setAttribute('aria-checked', on ? 'true' : 'false');
    }

    // ── Thème ────────────────────────────────────────────────────
    function _settingsToggleTheme() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
            document.documentElement.removeAttribute('data-theme');
            try { localStorage.setItem('bloxsite_theme', 'light'); } catch(e) {}
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            try { localStorage.setItem('bloxsite_theme', 'dark'); } catch(e) {}
        }
        _settingsSetToggle('settingsThemeToggle', !isDark);
        const tt = document.getElementById('themeToggle');
        if (tt) tt.textContent = isDark ? 'dark_mode' : 'light_mode';
    }

    // ── Réduction des animations ─────────────────────────────────
    function _settingsToggleMotion() {
        const next = !(localStorage.getItem(SETTINGS_MOTION_KEY) === '1');
        localStorage.setItem(SETTINGS_MOTION_KEY, next ? '1' : '0');
        document.body.classList.toggle('force-reduce-motion', next);
        _settingsSetToggle('settingsMotionToggle', next);
    }

    // ── Ordre d'affichage ────────────────────────────────────────
    function _settingsToggleSort() {
        _sortNewest = !_sortNewest;
        localStorage.setItem('bloxnews_sort_newest', _sortNewest ? '1' : '0');
        _settingsSetToggle('settingsSortToggle', _sortNewest);
        currentPage = 1;
        renderPage();
    }

    // ── Bulletins par page ───────────────────────────────────────
    function _settingsChangePerPage(val) {
        const n = parseInt(val, 10);
        if (!n) return;
        localStorage.setItem(SETTINGS_PER_PAGE_KEY, String(n));
        PER_PAGE = n;
        currentPage = 1;
        renderPage();
    }

    // ── Durée badge "Nouveau" ────────────────────────────────────
    function _settingsChangeNewDays(val) {
        const n = parseInt(val, 10);
        if (!n) return;
        localStorage.setItem(SETTINGS_NEW_DAYS_KEY, String(n));
        NEW_DAYS = n;
        renderPage();
    }

    // ── Raccourcis admin (réglages locaux, aucune donnée serveur) ─
    function _settingsFeedback(btn, label) {
        if (!btn) return;
        if (!btn._label) btn._label = btn.textContent;
        btn.textContent = label;
        btn.disabled = true;
        clearTimeout(btn._resetTimer);
        btn._resetTimer = setTimeout(() => {
            btn.textContent = btn._label;
            btn.disabled = false;
        }, 1600);
    }

    function _settingsStatsRefresh(btn) {
        if (typeof statsRefreshNow !== 'function') return;
        statsRefreshNow();
        _settingsFeedback(btn, '✓ Fait');
    }

    function _settingsResetLocal(btn) {
        [SETTINGS_MOTION_KEY, SETTINGS_PER_PAGE_KEY, SETTINGS_NEW_DAYS_KEY, 'bloxnews_sort_newest']
            .forEach(key => localStorage.removeItem(key));
        document.body.classList.remove('force-reduce-motion');
        PER_PAGE = 6;
        NEW_DAYS = 7;
        _sortNewest = true;
        currentPage = 1;
        _settingsRefreshToggles();
        renderPage();
        _settingsFeedback(btn, '✓ Fait');
    }

    async function _deleteBulletinPrompt(btn) {
        const num = prompt('Numéro du bulletin à supprimer (ex: 025) :');
        if (!num) return;
        const padded = String(num).padStart(3, '0');
        if (!/^\d{3}$/.test(padded) || padded === '000') { alert('Numéro invalide.'); return; }
        const password = prompt('Mot de passe de suppression :');
        if (!password) return;
        if (!confirm(`Supprimer définitivement le bulletin #${padded} ?\n\nFichiers, carte d'accueil et entrée d'archive seront retirés.`)) return;

        try {
            if (!window.BulletinCreator || typeof window.BulletinCreator.deleteBulletin !== 'function') {
                alert('Créateur non chargé. Recharge la page.');
                return;
            }
            _settingsFeedback(btn, 'Suppression…');
            const res = await window.BulletinCreator.deleteBulletin(padded, password);
            alert('✅ Bulletin #' + padded + ' supprimé !' + (res && res.deleted ? ` (${res.deleted} fichier(s))` : '') +
                '\n\nGitHub Pages peut prendre 1–2 min pour refléter la suppression.');
            _settingsFeedback(btn, '✓ Supprimé');
            setTimeout(() => location.reload(), 1200);
        } catch (e) {
            alert('Erreur : ' + e.message);
            _settingsFeedback(btn, '✕ Échec');
        }
    }

    // ── Appliquer les préférences sauvegardées au chargement ─────
    (function _settingsApplyOnLoad() {
        if (localStorage.getItem(SETTINGS_MOTION_KEY) === '1') {
            document.body.classList.add('force-reduce-motion');
        }
    })();
    
