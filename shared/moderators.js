/* ═══════════════════════════════════════════════════════════════════
   MODÉRATION — accès, permissions, demandes de suppression
   ─────────────────────────────────────────────────────────────────
   Le Worker Cloudflare reste la seule source de vérité :
   - il vérifie l'identité Discord et les permissions ;
   - il crée les demandes de suppression ;
   - il prévient le propriétaire (push + MP Discord) ;
   - il applique la suppression après confirmation.
   Ce module ne fait qu'afficher l'interface correspondante.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const RELAY_URL = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';
    const PERMISSION_ORDER = ['editCards', 'createCards', 'deleteCards', 'moderateComments', 'manageUpdates', 'viewStats'];
    const LABELS = {
        fr: {
            editCards: 'Modifier les cards existantes',
            createCards: 'Créer et publier de nouvelles cards',
            deleteCards: 'Demander la suppression de cards (validation du propriétaire)',
            moderateComments: 'Modérer les commentaires (épingler, supprimer)',
            manageUpdates: 'Créer, modifier et demander la suppression des updates',
            viewStats: 'Consulter les statistiques du site',
        },
        pt: {
            editCards: 'Editar os cards existentes',
            createCards: 'Criar e publicar novos cards',
            deleteCards: 'Pedir a exclusão de cards (validação do proprietário)',
            moderateComments: 'Moderar os comentários (fixar, excluir)',
            manageUpdates: 'Criar, editar e pedir a exclusão das updates',
            viewStats: 'Consultar as estatísticas do site',
        },
    };

    const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
    const t = {
        moderation: isPt ? 'Moderação' : 'Modération',
        managers: isPt ? 'Moderadores' : 'Modérateurs',
        requests: isPt ? 'Pedidos de exclusão' : 'Demandes de suppression',
        myRequests: isPt ? 'Meus pedidos' : 'Mes demandes',
        add: isPt ? 'Adicionar um moderador' : 'Ajouter un modérateur',
        edit: isPt ? 'Editar' : 'Modifier',
        remove: isPt ? 'Remover' : 'Retirer',
        save: isPt ? 'Salvar' : 'Enregistrer',
        cancel: isPt ? 'Cancelar' : 'Annuler',
        close: isPt ? 'Fechar' : 'Fermer',
        noManagers: isPt ? 'Nenhum moderador nomeado por enquanto.' : 'Aucun modérateur nommé pour le moment.',
        noRequests: isPt ? 'Nenhum pedido pendente. Tudo em dia.' : 'Aucune demande en attente. Tout est à jour.',
        noMyRequests: isPt ? 'Você ainda não enviou nenhum pedido.' : 'Tu n’as encore envoyé aucune demande.',
        pending: isPt ? 'Pendente' : 'En attente',
        approved: isPt ? 'Aprovado' : 'Approuvée',
        rejected: isPt ? 'Recusado' : 'Refusée',
        approve: isPt ? 'Aprovar' : 'Approuver',
        reject: isPt ? 'Recusar' : 'Refuser',
        discordId: isPt ? 'ID Discord' : 'ID Discord',
        displayName: isPt ? 'Nome exibido (opcional)' : 'Nom affiché (optionnel)',
        permissions: isPt ? 'Permissões' : 'Permissions',
        reason: isPt ? 'Motivo (opcional)' : 'Motif (optionnel)',
        requestTitle: isPt ? 'Pedir a exclusão' : 'Demander la suppression',
        requestSent: isPt ? 'Pedido enviado ao proprietário.' : 'Demande envoyée au propriétaire.',
        requestError: isPt ? 'Não foi possível enviar o pedido.' : 'Impossible d’envoyer la demande.',
        ownerOnly: isPt ? 'Reservado ao proprietário do site.' : 'Réservé au propriétaire du site.',
        loading: isPt ? 'Carregando…' : 'Chargement…',
        error: isPt ? 'Erro' : 'Erreur',
        target: isPt ? 'Alvo' : 'Cible',
        requestedBy: isPt ? 'Pedido por' : 'Demandé par',
        resolvedBy: isPt ? 'Tratado por' : 'Traité par',
        addedBy: isPt ? 'Adicionado por' : 'Ajouté par',
        confirmRemove: isPt ? 'Remover este moderador?' : 'Retirer ce modérateur ?',
        permissionsRequired: isPt ? 'Selecione pelo menos uma permissão.' : 'Sélectionne au moins une permission.',
        idRequired: isPt ? 'Informe um ID Discord válido.' : 'Saisis un ID Discord valide.',
    };

    const state = {
        access: null,
        ready: null,
        managerMode: 'list',
        editingId: null,
        moderators: [],
        requests: { pending: [], resolved: [] },
    };

    function auth() {
        try {
            const session = JSON.parse(localStorage.getItem('bloxbulletin_discord_token') || 'null');
            const user = JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null');
            return { token: typeof session === 'string' ? session : session?.token, user };
        } catch (_) {
            return { token: null, user: null };
        }
    }

    async function relay(action, payload = {}) {
        if (typeof window.callUpdateRelay === 'function') {
            return window.callUpdateRelay(action, payload);
        }
        const { token } = auth();
        if (!token) throw new Error(isPt ? 'Conecte-se com o Discord.' : 'Connecte-toi avec Discord.');
        const response = await fetch(RELAY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, discordAccessToken: token, ...payload }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result?.ok === false) {
            throw new Error(result?.error || `Relais indisponible (${response.status}).`);
        }
        return result;
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
        })[ch]);
    }

    function initials(name) {
        const clean = String(name || '?').trim();
        return clean ? clean[0].toUpperCase() : '?';
    }

    function avatar(record, size = 40) {
        const src = record?.avatar && /^https:\/\//.test(record.avatar) ? record.avatar : '';
        if (src) return `<img class="mod-avatar" src="${escapeHtml(src)}" width="${size}" height="${size}" alt="">`;
        return `<span class="mod-avatar mod-avatar--fallback" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px">${escapeHtml(initials(record?.username))}</span>`;
    }

    function permissionsOf(record) {
        return record?.permissions && typeof record.permissions === 'object' ? record.permissions : {};
    }

    function labels() {
        return isPt ? LABELS.pt : LABELS.fr;
    }

    function permissionChips(permissions, compact = false) {
        const map = labels();
        return PERMISSION_ORDER
            .filter(key => permissions?.[key] === true)
            .map(key => `<span class="mod-chip${compact ? ' mod-chip--compact' : ''}">${escapeHtml(map[key])}</span>`)
            .join('');
    }

    function dateLabel(timestamp) {
        if (!timestamp) return '';
        try {
            return new Date(Number(timestamp)).toLocaleString(isPt ? 'pt-BR' : 'fr-FR', {
                day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
            });
        } catch (_) { return ''; }
    }

    function statusLabel(status) {
        if (status === 'approved') return t.approved;
        if (status === 'rejected') return t.rejected;
        return t.pending;
    }

    function showToast(message, isError = false) {
        let toast = document.getElementById('bloxModToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'bloxModToast';
            toast.className = 'mod-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.toggle('is-error', isError);
        toast.classList.add('is-visible');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => toast.classList.remove('is-visible'), 4200);
    }

    function ensureOverlay() {
        let overlay = document.getElementById('bloxModOverlay');
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.id = 'bloxModOverlay';
        overlay.className = 'mod-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML = `
            <div class="mod-panel" role="dialog" aria-modal="true" aria-labelledby="bloxModTitle">
                <header class="mod-head">
                    <div class="mod-head__text">
                        <span class="mod-eyebrow" id="bloxModEyebrow">${t.moderation}</span>
                        <h2 class="mod-title" id="bloxModTitle">${t.moderation}</h2>
                    </div>
                    <button class="mod-close" type="button" aria-label="${t.close}" data-mod-action="close">✕</button>
                </header>
                <div class="mod-body" id="bloxModBody"></div>
            </div>`;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', event => {
            if (event.target === overlay) closePanel();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && overlay.classList.contains('is-open')) closePanel();
        });
        return overlay;
    }

    function openPanel(title, html) {
        const overlay = ensureOverlay();
        overlay.querySelector('#bloxModTitle').textContent = title;
        overlay.querySelector('#bloxModBody').innerHTML = html;
        overlay.setAttribute('aria-hidden', 'false');
        overlay.classList.add('is-open');
        document.body.classList.add('mod-panel-open');
    }

    function closePanel() {
        const overlay = document.getElementById('bloxModOverlay');
        if (!overlay) return;
        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('mod-panel-open');
    }

    function renderManager() {
        const owner = state.access?.isOwner;
        if (!owner) { showToast(t.ownerOnly, true); return; }
        const editing = state.editingId
            ? state.moderators.find(item => item.id === state.editingId)
            : null;
        const formOpen = state.managerMode === 'form';
        const current = editing || {};
        const permissions = permissionsOf(current);
        const map = labels();

        const rows = state.moderators.length ? state.moderators.map(record => `
            <article class="mod-person" data-mod-id="${escapeHtml(record.id)}">
                ${avatar(record, 42)}
                <div class="mod-person__main">
                    <div class="mod-person__top">
                        <strong>${escapeHtml(record.username)}</strong>
                        <span class="mod-id">${escapeHtml(record.id)}</span>
                    </div>
                    <div class="mod-chips">${permissionChips(permissionsOf(record), true) || `<span class="mod-muted">${isPt ? 'Sem permissões' : 'Aucune permission'}</span>`}</div>
                </div>
                <div class="mod-person__actions">
                    <button type="button" class="mod-btn mod-btn--ghost" data-mod-action="edit" data-id="${escapeHtml(record.id)}">${t.edit}</button>
                    <button type="button" class="mod-btn mod-btn--danger" data-mod-action="remove" data-id="${escapeHtml(record.id)}">${t.remove}</button>
                </div>
            </article>`).join('') : `<div class="mod-empty">${t.noManagers}</div>`;

        const form = `
            <form class="mod-form" id="bloxModForm">
                <div class="mod-field">
                    <label for="bloxModDiscordId">${t.discordId}</label>
                    <input id="bloxModDiscordId" name="discordId" inputmode="numeric" autocomplete="off"
                        value="${escapeHtml(current.id || '')}" ${editing ? 'readonly' : ''} placeholder="123456789012345678" required>
                </div>
                <div class="mod-field">
                    <label for="bloxModDisplayName">${t.displayName}</label>
                    <input id="bloxModDisplayName" name="displayName" autocomplete="off"
                        value="${escapeHtml(current.username || '')}" placeholder="${isPt ? 'Nome do moderador' : 'Nom du modérateur'}">
                </div>
                <fieldset class="mod-permissions">
                    <legend>${t.permissions}</legend>
                    ${PERMISSION_ORDER.map(key => `
                        <label class="mod-permission">
                            <input type="checkbox" name="permission" value="${key}" ${permissions[key] === true ? 'checked' : ''}>
                            <span><strong>${escapeHtml(map[key])}</strong></span>
                        </label>`).join('')}
                </fieldset>
                <div class="mod-form__actions">
                    <button type="button" class="mod-btn mod-btn--ghost" data-mod-action="cancel-form">${t.cancel}</button>
                    <button type="submit" class="mod-btn mod-btn--primary">${t.save}</button>
                </div>
            </form>`;

        openPanel(t.managers, `
            <div class="mod-toolbar">
                <p class="mod-hint">${isPt
                    ? 'O moderador não pode excluir diretamente: o pedido é enviado ao proprietário.'
                    : 'Un modérateur ne supprime pas directement : sa demande est envoyée au propriétaire pour confirmation.'}</p>
                <button type="button" class="mod-btn mod-btn--primary" data-mod-action="add">${t.add}</button>
            </div>
            ${formOpen ? form : ''}
            <div class="mod-list">${rows}</div>
        `);

        const formEl = document.getElementById('bloxModForm');
        formEl?.addEventListener('submit', async event => {
            event.preventDefault();
            const data = new FormData(formEl);
            const moderatorId = String(data.get('discordId') || '').trim();
            const username = String(data.get('displayName') || '').trim();
            const selected = Object.fromEntries(PERMISSION_ORDER.map(key => [key, data.getAll('permission').includes(key)]));
            if (!/^\d{5,30}$/.test(moderatorId)) { showToast(t.idRequired, true); return; }
            if (!Object.values(selected).some(Boolean)) { showToast(t.permissionsRequired, true); return; }
            const submit = formEl.querySelector('button[type="submit"]');
            if (submit) { submit.disabled = true; submit.textContent = t.loading; }
            try {
                await relay('saveModerator', {
                    moderatorId,
                    username: username || state.moderators.find(item => item.id === moderatorId)?.username || 'Modérateur',
                    permissions: selected,
                });
                showToast(isPt ? 'Moderador atualizado.' : 'Modérateur enregistré.');
                state.managerMode = 'list';
                state.editingId = null;
                await loadModerators();
                renderManager();
            } catch (error) {
                showToast(error?.message || t.error, true);
                if (submit) { submit.disabled = false; submit.textContent = t.save; }
            }
        });
    }

    async function loadModerators() {
        const result = await relay('listModerators');
        state.moderators = Array.isArray(result.moderators) ? result.moderators : [];
    }

    function requestCard(request) {
        const status = request.status === 'approved' ? 'approved' : request.status === 'rejected' ? 'rejected' : 'pending';
        const kindLabel = request.target?.kind === 'static'
            ? (isPt ? 'Card estático' : 'Card statique')
            : request.target?.kind === 'update'
                ? 'Update'
                : 'Card';
        return `
            <article class="mod-request mod-request--${status}">
                <div class="mod-request__top">
                    <span class="mod-request__badge mod-request__badge--${status}">${escapeHtml(statusLabel(status))}</span>
                    <span class="mod-request__kind">${escapeHtml(kindLabel)}</span>
                    <time>${escapeHtml(dateLabel(request.createdAt))}</time>
                </div>
                <h3 class="mod-request__title">${escapeHtml(request.target?.title || 'Card sans titre')}</h3>
                ${request.reason ? `<p class="mod-request__reason">${escapeHtml(request.reason)}</p>` : ''}
                <div class="mod-request__meta">
                    <span>${t.requestedBy} <strong>${escapeHtml(request.requester?.username || 'Modérateur')}</strong></span>
                    ${request.resolvedBy?.username ? `<span>${t.resolvedBy} <strong>${escapeHtml(request.resolvedBy.username)}</strong></span>` : ''}
                </div>
                ${status === 'pending' ? `
                    <div class="mod-request__actions">
                        <button type="button" class="mod-btn mod-btn--danger" data-mod-action="reject" data-id="${escapeHtml(request.id)}">${t.reject}</button>
                        <button type="button" class="mod-btn mod-btn--approve" data-mod-action="approve" data-id="${escapeHtml(request.id)}">${t.approve}</button>
                    </div>` : ''}
            </article>`;
    }

    function renderRequests() {
        if (!state.access?.isOwner) { showToast(t.ownerOnly, true); return; }
        const pending = state.requests.pending || [];
        const resolved = state.requests.resolved || [];
        openPanel(t.requests, `
            <div class="mod-toolbar">
                <p class="mod-hint">${isPt
                    ? 'Aprovar uma exclusão também a aplica imediatamente no site.'
                    : 'Approuver une suppression l’applique immédiatement sur le site.'}</p>
                <button type="button" class="mod-btn mod-btn--ghost" data-mod-action="refresh-requests">↻ ${isPt ? 'Atualizar' : 'Actualiser'}</button>
            </div>
            <div class="mod-request-list">
                ${pending.length ? pending.map(requestCard).join('') : `<div class="mod-empty">${t.noRequests}</div>`}
            </div>
            ${resolved.length ? `
                <h3 class="mod-subtitle">${isPt ? 'Histórico recente' : 'Historique récent'}</h3>
                <div class="mod-request-list mod-request-list--history">
                    ${resolved.map(requestCard).join('')}
                </div>` : ''}
        `);
    }

    function renderMyRequests() {
        const requests = Array.isArray(state.access?.recentRequests) ? state.access.recentRequests : [];
        openPanel(t.myRequests, `
            <div class="mod-request-list">
                ${requests.length ? requests.map(requestCard).join('') : `<div class="mod-empty">${t.noMyRequests}</div>`}
            </div>`);
    }

    async function refreshAccess() {
        const { token, user } = auth();
        if (!token || !user) {
            state.access = null;
            window.dispatchEvent(new CustomEvent('blox-moderator-access', { detail: null }));
            return null;
        }
        try {
            const result = await relay('getModeratorAccess');
            state.access = {
                isOwner: result.isOwner === true,
                isModerator: result.isModerator === true,
                permissions: result.permissions || {},
                profile: result.profile || null,
                recentRequests: Array.isArray(result.recentRequests) ? result.recentRequests : [],
            };
            window.dispatchEvent(new CustomEvent('blox-moderator-access', { detail: state.access }));
            updateRequestBadge();
            return state.access;
        } catch (error) {
            console.warn('[moderation] access check failed:', error?.message || error);
            state.access = null;
            window.dispatchEvent(new CustomEvent('blox-moderator-access', { detail: null }));
            return null;
        }
    }

    async function updateRequestBadge() {
        const badge = document.getElementById('settingsModerationRequestsCount');
        if (!badge || !state.access?.isOwner) {
            if (badge) badge.hidden = true;
            return;
        }
        try {
            const result = await relay('listModerationRequests');
            state.requests = {
                pending: Array.isArray(result.pending) ? result.pending : [],
                resolved: Array.isArray(result.resolved) ? result.resolved : [],
            };
            const count = state.requests.pending.length;
            badge.hidden = count === 0;
            badge.textContent = count > 99 ? '99+' : String(count);
        } catch (_) {
            badge.hidden = true;
        }
    }

    async function refreshRequests() {
        const result = await relay('listModerationRequests');
        state.requests = {
            pending: Array.isArray(result.pending) ? result.pending : [],
            resolved: Array.isArray(result.resolved) ? result.resolved : [],
        };
        return state.requests;
    }

    async function requestDeletion({ kind, targetId, title, reason }) {
        const result = await relay('requestCardDeletion', { kind, targetId, title, reason });
        showToast(result?.duplicate ? (isPt ? 'Pedido já pendente.' : 'Une demande est déjà en attente.') : t.requestSent);
        refreshAccess();
        return result;
    }

    async function resolveRequest(requestId, decision) {
        const button = document.querySelector(`[data-mod-action="${decision}"][data-id="${CSS.escape(requestId)}"]`);
        if (button) { button.disabled = true; button.textContent = t.loading; }
        try {
            await relay('resolveModerationRequest', { requestId, decision });
            showToast(decision === 'approve'
                ? (isPt ? 'Exclusão aprovada e aplicada.' : 'Suppression approuvée et appliquée.')
                : (isPt ? 'Pedido recusado.' : 'Demande refusée.'));
            removeCardLocally(await findRequest(requestId));
            await refreshRequests();
            renderRequests();
            updateRequestBadge();
        } catch (error) {
            showToast(error?.message || t.error, true);
            if (button) { button.disabled = false; button.textContent = decision === 'approve' ? t.approve : t.reject; }
        }
    }

    async function findRequest(requestId) {
        return [...(state.requests.pending || []), ...(state.requests.resolved || [])]
            .find(request => request.id === requestId) || null;
    }

    function removeCardLocally(request) {
        const kind = request?.target?.kind;
        const id = request?.target?.id;
        if (!kind || !id) return;
        const selector = kind === 'static'
            ? `[data-static-id="${CSS.escape(id)}"]`
            : kind === 'custom'
                ? `[data-cc-id="${CSS.escape(id)}"]`
                : `.update-card[onclick*="${CSS.escape(id)}"]`;
        document.querySelectorAll(selector).forEach(element => element.remove());
    }

    // ── Gestion des clics dans les panneaux ─────────────────────
    document.addEventListener('click', event => {
        const actionEl = event.target.closest('[data-mod-action]');
        if (!actionEl) return;
        const action = actionEl.dataset.modAction;
        if (action === 'close') { closePanel(); return; }
        if (action === 'add') { state.managerMode = 'form'; state.editingId = null; renderManager(); return; }
        if (action === 'cancel-form') { state.managerMode = 'list'; state.editingId = null; renderManager(); return; }
        if (action === 'edit') {
            state.managerMode = 'form';
            state.editingId = actionEl.dataset.id;
            renderManager();
            return;
        }
        if (action === 'remove') {
            if (!confirm(t.confirmRemove)) return;
            relay('removeModerator', { moderatorId: actionEl.dataset.id })
                .then(async () => { showToast(isPt ? 'Moderador removido.' : 'Modérateur retiré.'); await loadModerators(); renderManager(); })
                .catch(error => showToast(error?.message || t.error, true));
            return;
        }
        if (action === 'approve' || action === 'reject') {
            resolveRequest(actionEl.dataset.id, action);
            return;
        }
        if (action === 'refresh-requests') {
            refreshRequests().then(renderRequests).catch(error => showToast(error?.message || t.error, true));
        }
    });

    // ── API publique ────────────────────────────────────────────
    const api = {
        get access() { return state.access; },
        get ready() { return state.ready; },
        refresh: refreshAccess,
        has(permission) {
            return !!state.access && (state.access.isOwner || state.access.permissions?.[permission] === true);
        },
        canModerateComments() {
            return !!state.access && (state.access.isOwner || state.access.permissions?.moderateComments === true);
        },
        requestDeletion,
        async openManager() {
            await state.ready;
            if (!state.access?.isOwner) { showToast(t.ownerOnly, true); return; }
            try {
                await loadModerators();
                state.managerMode = 'list';
                state.editingId = null;
                renderManager();
            } catch (error) {
                showToast(error?.message || t.error, true);
            }
        },
        async openRequests() {
            await state.ready;
            if (!state.access?.isOwner) { showToast(t.ownerOnly, true); return; }
            try {
                await refreshRequests();
                renderRequests();
            } catch (error) {
                showToast(error?.message || t.error, true);
            }
        },
        async openMyRequests() {
            await state.ready;
            if (!state.access) { showToast(isPt ? 'Conecte-se com o Discord.' : 'Connecte-toi avec Discord.', true); return; }
            if (state.access.isOwner) { api.openRequests(); return; }
            await refreshAccess();
            renderMyRequests();
        },
    };
    window.BloxModerator = api;

    // ── Démarrage ───────────────────────────────────────────────
    let lastUserKey = '';
    function boot() {
        const { user } = auth();
        const key = user?.id || '';
        if (!key) {
            state.access = null;
            lastUserKey = '';
            return;
        }
        if (key === lastUserKey && state.access) return;
        lastUserKey = key;
        refreshAccess().then(() => {
            const params = new URLSearchParams(location.search);
            const requestId = params.get('moderation');
            if (requestId && state.access?.isOwner) {
                api.openRequests().then(() => {
                    const target = document.querySelector(`[data-mod-action="approve"][data-id="${CSS.escape(requestId)}"]`);
                    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                });
            }
        });
    }

    state.ready = Promise.resolve().then(boot);
    window.addEventListener('blox-discord-authenticated', () => {
        lastUserKey = '';
        state.ready = state.ready.then(boot);
    });
    window.addEventListener('storage', event => {
        if (event.key === 'bloxbulletin_discord_token' || event.key === 'bloxbulletin_discord_user') {
            lastUserKey = '';
            boot();
        }
    });
    setInterval(() => {
        if (state.access?.isOwner) updateRequestBadge();
    }, 90_000);
})();
