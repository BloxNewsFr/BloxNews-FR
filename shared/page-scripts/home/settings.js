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
        _settingsApplyModeratorAccess(_getDiscordUser());
        const ov = document.getElementById('settingsOverlay');
        // Use inert attribute instead of aria-hidden to properly prevent interaction
        // while allowing the panel to be focused. This also avoids the "descendant focus" blocking.
        ov.setAttribute('inert', '');
        ov.classList.add('is-open');
        document.body.style.overflow = 'hidden';
        // Remove any focus from the document entirely
        const focused = document.activeElement;
        if (focused && focused !== ov) {
            focused.blur();
            // Try to focus the body or a safe element
            try { document.body.focus(); } catch (e) { /* ignore */ }
        }
        // Reset aria-hidden after setting inert
        ov.setAttribute('aria-hidden', 'false');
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

    // ── Onglets du panneau paramètres ────────────────────────────
    function _settingsIsAdminOrMod(user) {
        if (!user) return false;
        const access = window.BloxModerator?.access;
        return !!access?.isOwner || !!access?.isModerator || SETTINGS_ADMIN_IDS.includes(String(user.id));
    }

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
            const hasPermission = access?.permissions?.[permission] === true;
            const allowed = isOwner || (isModerator && hasPermission) || SETTINGS_ADMIN_IDS.includes(String(user?.id || ''));
            el.classList.toggle('is-hidden', !allowed);
        });
    }

    function _settingsSwitchTab(tabId) {
        const user = _getDiscordUser();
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
        });
        const target = document.querySelector(`.settings-section[data-settings-tab="${tabId}"]`);
        if (!target) return;

        target.classList.remove('is-hidden');
        target.classList.add('settings-section--active');
        
        // S'assurer que la section Avancé est visible pour les modérateurs/owners
        if (tabId === 'tab-advanced' && user) {
            _settingsApplyModeratorAccess(user);
        }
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
        const isPt = /^pt-br$/i.test(document.documentElement.lang || '') || /\.pt-br\.html$/i.test(location.pathname);
        const t = isPt ? {
            title:'Excluir boletim', subtitle:'Ação permanente • confirme os dados antes de continuar', number:'Número do boletim', numberHint:'Ex.: 025', password:'Senha de exclusão', passwordHint:'Digite a senha', warning:'Isso removerá os arquivos do boletim, o cartão da página inicial e o registro do arquivo.', cancel:'Cancelar', submit:'Excluir boletim', loading:'Excluindo…', invalid:'Digite um número de boletim válido.', missingPassword:'Digite a senha de exclusão.', missingCreator:'O gerenciador não carregou. Atualize a página.', success:'Boletim removido. As páginas do GitHub podem levar alguns minutos para atualizar.', error:'Não foi possível excluir o boletim: ', close:'Fechar'
        } : {
            title:'Supprimer un bulletin', subtitle:'Action définitive • vérifie les informations avant de continuer', number:'Numéro du bulletin', numberHint:'Ex. : 025', password:'Mot de passe de suppression', passwordHint:'Saisis le mot de passe', warning:'Les fichiers du bulletin, sa carte d’accueil et son entrée d’archive seront supprimés.', cancel:'Annuler', submit:'Supprimer le bulletin', loading:'Suppression…', invalid:'Saisis un numéro de bulletin valide.', missingPassword:'Saisis le mot de passe de suppression.', missingCreator:'Le gestionnaire n’est pas chargé. Recharge la page.', success:'Bulletin supprimé. GitHub peut prendre quelques minutes pour actualiser les pages.', error:'Impossible de supprimer le bulletin : ', close:'Fermer'
        };

        let overlay = document.getElementById('bulletinDeleteDialog');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'bulletinDeleteDialog';
            overlay.className = 'settings-overlay bulletin-delete-overlay';
            overlay.setAttribute('aria-hidden', 'true');
            overlay.innerHTML = `<form class="settings-panel bulletin-delete-panel" role="dialog" aria-modal="true" aria-labelledby="bulletinDeleteTitle">
                <header class="bulletin-delete-header"><span class="bulletin-delete-icon" aria-hidden="true">!</span><div><h2 id="bulletinDeleteTitle"></h2><p class="bulletin-delete-subtitle"></p></div><button type="button" class="bulletin-delete-close" aria-label="${t.close}">×</button></header>
                <div class="bulletin-delete-body"><label class="bulletin-delete-label" for="bulletinDeleteNumber"></label><input id="bulletinDeleteNumber" class="bulletin-delete-input" type="text" inputmode="numeric" autocomplete="off" maxlength="3"><label class="bulletin-delete-label" for="bulletinDeletePassword"></label><input id="bulletinDeletePassword" class="bulletin-delete-input" type="password" autocomplete="current-password"><p class="bulletin-delete-warning"></p><div class="bulletin-delete-status" role="status" aria-live="polite"></div></div>
                <footer class="bulletin-delete-actions"><button type="button" class="bulletin-delete-cancel"></button><button type="submit" class="bulletin-delete-submit"></button></footer>
            </form>`;
            document.body.appendChild(overlay);
        }

        const form = overlay.querySelector('form');
        const numberInput = overlay.querySelector('#bulletinDeleteNumber');
        const passwordInput = overlay.querySelector('#bulletinDeletePassword');
        const status = overlay.querySelector('.bulletin-delete-status');
        const submit = overlay.querySelector('.bulletin-delete-submit');
        const cancel = overlay.querySelector('.bulletin-delete-cancel');
        const closeButton = overlay.querySelector('.bulletin-delete-close');
        const previousOverflow = document.body.style.overflow;
        overlay.querySelector('#bulletinDeleteTitle').textContent = t.title;
        overlay.querySelector('.bulletin-delete-subtitle').textContent = t.subtitle;
        overlay.querySelector('label[for="bulletinDeleteNumber"]').textContent = t.number;
        overlay.querySelector('label[for="bulletinDeletePassword"]').textContent = t.password;
        overlay.querySelector('.bulletin-delete-warning').textContent = t.warning;
        overlay.querySelector('.bulletin-delete-cancel').textContent = t.cancel;
        submit.textContent = t.submit;
        numberInput.placeholder = t.numberHint;
        passwordInput.placeholder = t.passwordHint;
        status.textContent = '';
        submit.disabled = false;
        cancel.disabled = false;
        closeButton.disabled = false;
        overlay.setAttribute('aria-hidden', 'false');
        overlay.classList.add('is-open');
        document.body.style.overflow = 'hidden';
        numberInput.focus();

        const close = () => {
            overlay.classList.remove('is-open');
            overlay.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = previousOverflow;
            if (onEscape) document.removeEventListener('keydown', onEscape);
            btn?.focus();
        };
        cancel.onclick = close;
        closeButton.onclick = close;
        overlay.onclick = event => { if (event.target === overlay) close(); };
        const onEscape = event => {
            if (event.key === 'Escape' && overlay.classList.contains('is-open')) { close(); document.removeEventListener('keydown', onEscape); }
        };
        document.addEventListener('keydown', onEscape);
        form.onsubmit = async event => {
            event.preventDefault();
            const rawNumber = numberInput.value.trim();
            const padded = rawNumber.padStart(3, '0');
            if (!/^\d{3}$/.test(padded) || padded === '000') { status.textContent = t.invalid; status.className = 'bulletin-delete-status is-error'; numberInput.focus(); return; }
            const password = passwordInput.value;
            if (!password) { status.textContent = t.missingPassword; status.className = 'bulletin-delete-status is-error'; passwordInput.focus(); return; }
            if (!window.BulletinCreator || typeof window.BulletinCreator.deleteBulletin !== 'function') {
                status.textContent = t.missingCreator; status.className = 'bulletin-delete-status is-error'; return;
            }
            submit.disabled = true;
            cancel.disabled = true;
            closeButton.disabled = true;
            status.className = 'bulletin-delete-status is-loading';
            status.textContent = t.loading;
            try {
                const result = await window.BulletinCreator.deleteBulletin(padded, password);
                status.className = 'bulletin-delete-status is-success';
                status.textContent = t.success;
                _settingsFeedback(btn, '✓ Supprimé');
                setTimeout(() => location.reload(), 1800);
            } catch (error) {
                status.className = 'bulletin-delete-status is-error';
                status.textContent = t.error + (error?.message || 'Erreur inconnue.');
                submit.disabled = false;
                cancel.disabled = false;
                closeButton.disabled = false;
            }
        };
    }

    // ── Appliquer les préférences sauvegardées au chargement ─────
    (function _settingsApplyOnLoad() {
        if (localStorage.getItem(SETTINGS_MOTION_KEY) === '1') {
            document.body.classList.add('force-reduce-motion');
        }
    })();
    
