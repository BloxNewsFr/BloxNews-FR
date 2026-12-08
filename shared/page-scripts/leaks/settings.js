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
        if (window._refreshVisitConsentControl) window._refreshVisitConsentControl();
        if (window._refreshAnnouncementDmConsentControl) window._refreshAnnouncementDmConsentControl();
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

    // ── Onglets du panneau paramètres ────────────────────────────
    const _SETTINGS_ADMIN_IDS = [
        '1503444854410317984', // fn_n0klip
        '775096691240992798',  // neolixx
        '965365062334308412',  // bryanbg
    ];

    function _settingsIsAdminOrMod(user) {
        if (!user) return false;
        const access = window.BloxModerator?.access;
        return !!access?.isOwner || !!access?.isModerator || _SETTINGS_ADMIN_IDS.includes(String(user.id));
    }

    function _settingsSwitchTab(tabId) {
        const user = (() => { try { return JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null'); } catch(e) { return null; } })();
        const allowed = _settingsIsAdminOrMod(user);

        // onglet Avancé réservé aux admin/modo
        if (tabId === 'tab-advanced' && !allowed) return;

        // Désactiver tous les onglets
        document.querySelectorAll('.settings-tabs button[role="tab"]').forEach(btn => {
            btn.setAttribute('aria-selected', 'false');
        });
        const activeBtn = document.querySelector(`.settings-tabs button[data-settings-tab="${tabId}"]`);
        if (activeBtn) activeBtn.setAttribute('aria-selected', 'true');

        // Masquer toutes les sections d'onglet, puis afficher la cible
        document.querySelectorAll('.settings-section[data-settings-tab]').forEach(sec => {
            sec.classList.remove('settings-section--active');
            if (sec.id === 'settingsAdminSection') sec.classList.add('is-hidden');
        });
        const target = document.querySelector(`.settings-section[data-settings-tab="${tabId}"]`);
        if (!target) return;

        target.classList.remove('is-hidden');
        target.classList.add('settings-section--active');
    }

    // Binding des clics sur les onglets (capture pour intercepter avant d'autres handlers)
    document.addEventListener('click', e => {
        const tabBtn = e.target.closest('.settings-tabs button[role="tab"]');
        if (!tabBtn) return;
        e.preventDefault();
        e.stopPropagation();
        const tabId = tabBtn.getAttribute('data-settings-tab');
        if (tabId) _settingsSwitchTab(tabId);
    }, true);

    // ── Profil ───────────────────────────────────────────────────
    function _settingsApplyModeratorAccess(user) {
        const adminEl = document.getElementById('settingsAdminSection');
        if (!adminEl) return;
        const access = window.BloxModerator?.access;
        const isOwner = !!user && (!!access?.isOwner || SETTINGS_ADMIN_IDS.includes(String(user.id)));
        const isModerator = !!user && !!access?.isModerator;
        const isPt = /^pt-br$/i.test(document.documentElement.lang || '');

        adminEl.classList.toggle('is-hidden', !(isOwner || isModerator));
        const badge = adminEl.querySelector('.settings-admin-badge');
        if (badge) badge.textContent = isOwner ? 'Admin' : (isPt ? 'Moderador' : 'Modérateur');

        adminEl.querySelectorAll('.settings-owner-only').forEach(el => {
            el.classList.toggle('is-hidden', !isOwner);
        });
        adminEl.querySelectorAll('.settings-moderator-only').forEach(el => {
            el.classList.toggle('is-hidden', !isModerator || isOwner);
        });
        adminEl.querySelectorAll('[data-mod-permission]').forEach(el => {
            const permission = el.dataset.modPermission;
            // Allow access if: owner, or moderator with the permission, or admin ID
            const hasPermission = access?.permissions?.[permission] === true;
            const isModerator = window.BloxModerator?.access?.isModerator;
            const allowed = isOwner || (isModerator && hasPermission) || SETTINGS_ADMIN_IDS.includes(String(user?.id || ''));
            el.classList.toggle('is-hidden', !allowed);
        });

        const deleteLabel = document.querySelector('#settingsRowDeleteMode .settings-row-label');
        const deleteSub = document.querySelector('#settingsRowDeleteMode .settings-row-sub');
        if (deleteLabel) deleteLabel.textContent = isOwner
            ? (isPt ? 'Modo de exclusão' : 'Mode suppression')
            : (isPt ? 'Pedir uma exclusão' : 'Demander une suppression');
        if (deleteSub) deleteSub.textContent = isOwner
            ? (isPt ? 'Mostra o gerenciador de exclusão de cards' : 'Affiche le gestionnaire de suppression des cards')
            : (isPt ? 'A exclusão será enviada ao proprietário para confirmação' : 'La suppression sera envoyée au propriétaire pour confirmation');
    }

    function _settingsRefreshProfile() {
        let user = null;
        try { user = JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null'); } catch(e) {}
        const guestEl = document.getElementById('settingsGuest');
        const userEl  = document.getElementById('settingsUser');

        if (user) {
            document.getElementById('settingsAvatar').src = _discordAvatarUrl(user);
            document.getElementById('settingsName').textContent = user.global_name || user.username;
            document.getElementById('settingsTag').textContent = '@' + user.username;
            guestEl.classList.add('is-hidden');
            userEl.classList.remove('is-hidden');
        } else {
            guestEl.classList.remove('is-hidden');
            userEl.classList.add('is-hidden');
        }
        _settingsApplyModeratorAccess(user);
        window.BloxProfile?.renderSettings();
    }

    window.addEventListener('blox-moderator-access', () => _settingsRefreshProfile());
    window.addEventListener('blox-discord-authenticated', () => setTimeout(_settingsRefreshProfile, 250));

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

    // ── Raccourcis admin (raccourcis vers les outils existants) ──
    function _settingsFeedback(btn, label) {
        if (!btn) return;
        if (!btn._label) btn._label = btn.textContent;
        btn.textContent = label;
        btn.disabled = true;
        clearTimeout(btn._resetTimer);
        btn._resetTimer = setTimeout(() => {
            btn.textContent = btn._label;
            btn.disabled = false;
        }, 1800);
    }

    function _settingsOpenEditMode() {
        if (typeof toggleEditMode !== 'function') return;
        closeSettings(null);
        setTimeout(() => { if (!_editMode) toggleEditMode(); }, 250);
    }

    function _settingsOpenNewCard() {
        if (typeof _cmdNew !== 'function') return;
        closeSettings(null);
        setTimeout(() => _cmdNew(), 250);
    }

    function _settingsResetEdits(btn) {
        if (typeof callUpdateRelay !== 'function') return;
        _settingsFeedback(btn, '…');
        callUpdateRelay('resetContentEdits').then(() => {
            try { localStorage.removeItem(EDIT_KEY); } catch(e) {}
            if (typeof applyStoredEdits === 'function') applyStoredEdits();
            _settingsFeedback(btn, '✓ Réinitialisé');
            if (typeof _ncmShowToast === 'function') _ncmShowToast('✓ Modifications', 'Toutes les modifications ont été réinitialisées.');
        }).catch(err => {
            _settingsFeedback(btn, '⚠ Refusé');
            if (typeof _ncmShowToast === 'function') _ncmShowToast('⚠️ Refusé', (err && err.message) || 'Le relais a refusé la requête.');
        });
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
    
