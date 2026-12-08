    /* ════════════════════════════════════════════════════════════════
       DISCORD OAUTH2 — Connexion via Implicit Grant (client-side only)
       ─────────────────────────────────────────────────────────────────
       CONFIGURATION REQUISE :
         1. Va sur https://discord.com/developers/applications
         2. Crée une application (ou ouvre la tienne)
         3. Dans OAuth2 → General : copie ton Client ID ci-dessous
         4. Dans OAuth2 → Redirects : ajoute l'URL exacte de cette page
            (ex: https://tonsite.com/neo_bulletin.html)
    ════════════════════════════════════════════════════════════════ */
    const DISCORD_CLIENT_ID   = '1517793695573999646';
    // URI exacte enregistrée dans Discord Developer Portal → OAuth2 → Redirects
    // Doit correspondre EXACTEMENT à ce qui est affiché dans le portail
    const DISCORD_REDIRECT_URI = 'https://bloxnewsfr.github.io/BloxNews-FR/neo_bulletin.html';
    const DISCORD_SCOPE        = 'identify';
    const DISCORD_TOKEN_KEY    = 'bloxbulletin_discord_token';
    const DISCORD_USER_KEY     = 'bloxbulletin_discord_user';
    const DISCORD_PENDING_KEY  = 'bloxbulletin_oauth_pending_page';
    const ADMIN_DISCORD_USERS = ['fn_n0klip', 'neolixx'];
// Modérateurs admins (ceux ayant accès via la système de permissions Discord)
const MODERATOR_DISCORD_USERS = []; // Peut être complété si besoin

    function _updateEditModeVisibility() {
        const user = _getDiscordUser();
        const isAdmin = user && (ADMIN_DISCORD_USERS.includes(user.username) || (window.BloxModerator?.access?.isModerator || MODERATOR_DISCORD_USERS.includes(user.username)));
        const btn = document.getElementById('editModeToggle');
        if (btn) btn.style.display = isAdmin ? '' : 'none';
        // Si le mode édition est actif et l'utilisateur n'est plus admin/modo → désactiver
        if (!isAdmin && _editMode) toggleEditMode();
    }

    // ── Lancer le flux OAuth ─────────────────────────────────────
    function _discordLogin() {
        // Marquer que LE FLUX A ÉTÉ LANCÉ depuis cette page
        sessionStorage.setItem(DISCORD_PENDING_KEY, window.location.pathname);
        const params = new URLSearchParams({
            client_id:     DISCORD_CLIENT_ID,
            redirect_uri:  DISCORD_REDIRECT_URI,
            response_type: 'token',
            scope:         DISCORD_SCOPE,
        });
        window.location.href = 'https://discord.com/api/oauth2/authorize?' + params.toString();
    }

    // ── Récupérer les infos utilisateur via l'API Discord ────────
    async function _discordFetchUser(token) {
        const res = await fetch('https://discord.com/api/users/@me', {
            headers: { Authorization: 'Bearer ' + token }
        });
        if (!res.ok) throw new Error('Token invalide ou expiré');
        return res.json();
    }

    // ── Construire l'URL de l'avatar Discord ────────────────────
    function _discordAvatarUrl(user) {
        if (user.avatar) {
            return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=80`;
        }
        // Avatar par défaut Discord (couleur selon discriminant)
        const idx = user.discriminator !== '0' ? parseInt(user.discriminator) % 5 : (parseInt(user.id) >> 22) % 6;
        return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
    }

    // ── Récupérer l'utilisateur Discord connecté ────────────────
    function _getDiscordUser() {
        try { return JSON.parse(localStorage.getItem(DISCORD_USER_KEY) || 'null'); } catch { return null; }
    }

    // ── Afficher l'état connecté dans la navbar ──────────────────
    function _discordShowUser(user) {
        const avatarUrl = _discordAvatarUrl(user);
        const displayName = user.global_name || user.username;

        document.getElementById('discordLoginBtn').style.display   = 'none';
        document.getElementById('discordSkeleton').classList.remove('is-visible');

        // Pill navbar
        const pill = document.getElementById('discordUserPill');
        document.getElementById('discordAvatar').src               = avatarUrl;
        document.getElementById('discordAvatar').onerror           = () => { document.getElementById('discordAvatar').src = ''; };
        document.getElementById('discordUsername').textContent      = displayName;
        pill.classList.add('is-visible');

        // Dropdown
        document.getElementById('discordDropdownAvatar').src        = avatarUrl;
        document.getElementById('discordDropdownName').textContent  = displayName;
        document.getElementById('discordDropdownTag').textContent   = '@' + user.username;

        // Toggle dropdown au clic
        pill.onclick = (e) => {
            e.stopPropagation();
            pill.classList.toggle('dropdown-open');
        };
        document.addEventListener('click', () => pill.classList.remove('dropdown-open'), { once: false });

        // ── Auto-connecter le système de commentaires ──────────────
        window.currentUser = { username: user.username, avatar: avatarUrl };
        if (typeof discordLogin === 'function') {
            discordLogin(window.currentUser);
        } else {
            window.addEventListener('load', () => {
                if (typeof discordLogin === 'function') discordLogin(window.currentUser);
            });
        }

        _updateEditModeVisibility();
    }

    // ── Déconnexion ──────────────────────────────────────────────
    function _discordLogout() {
        localStorage.removeItem(DISCORD_TOKEN_KEY);
        localStorage.removeItem(DISCORD_USER_KEY);
        window.discordCurrentUser = null;
        document.getElementById('discordUserPill').classList.remove('is-visible', 'dropdown-open');
        document.getElementById('discordLoginBtn').style.display = '';
        _updateEditModeVisibility();
    }

    // ── Initialisation au chargement ─────────────────────────────
    (async function _discordInit() {
        const skeleton   = document.getElementById('discordSkeleton');
        const loginBtn   = document.getElementById('discordLoginBtn');
        const pill       = document.getElementById('discordUserPill');

        // Helper: afficher l'utilisateur dans la navbar (sans casser si erreur)
        function showUserInNavbar(user) {
            console.log('showUserInNavbar called with:', user);
            window.currentUser = { username: user.username, avatar: _discordAvatarUrl(user) };
            window.discordCurrentUser = window.currentUser;
            try {
                const avatarUrl = _discordAvatarUrl(user);
                const displayName = user.global_name || user.username;

                loginBtn.style.display = 'none';
                skeleton.classList.remove('is-visible');

                document.getElementById('discordAvatar').src = avatarUrl;
                document.getElementById('discordAvatar').onerror = () => { document.getElementById('discordAvatar').src = ''; };
                document.getElementById('discordUsername').textContent = displayName;
                pill.classList.add('is-visible');

                document.getElementById('discordDropdownAvatar').src = avatarUrl;
                document.getElementById('discordDropdownName').textContent = displayName;
                document.getElementById('discordDropdownTag').textContent = '@' + user.username;

                pill.onclick = (e) => { e.stopPropagation(); pill.classList.toggle('dropdown-open'); };
                _updateEditModeVisibility();
            } catch(e) { console.warn('Navbar Discord update failed:', e); }
        }

        // 1. Vérifier si on revient du flux OAuth (token dans le hash)
        const hash = window.location.hash;
        if (hash.includes('access_token=')) {
            // Ne traiter le token que si LE FLUX a été lancé depuis CETTE page
            const pendingPage = sessionStorage.getItem(DISCORD_PENDING_KEY);
            const isOwnCallback = !pendingPage || pendingPage === window.location.pathname;

            // Nettoyer l'URL immédiatement (push pour ne pas casser le bouton retour)
            history.pushState(null, '', window.location.pathname + window.location.search);
            sessionStorage.removeItem(DISCORD_PENDING_KEY);

            if (!isOwnCallback) {
                // Token d'une autre page (ex : arrivée depuis index.html#access_token=…)
                // On l'ignore et on affiche juste l'état depuis le cache
            } else {
                const params    = new URLSearchParams(hash.slice(1));
                const token     = params.get('access_token');
                const expiresIn = parseInt(params.get('expires_in') || '604800');
                const expiresAt = Date.now() + expiresIn * 1000;
                if (token) {
                    skeleton.classList.add('is-visible');
                    try {
                        const user = await _discordFetchUser(token);
                        localStorage.setItem(DISCORD_TOKEN_KEY, JSON.stringify({ token, expiresAt }));
                        localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(user));
                        showUserInNavbar(user);
                        window.currentUser = { username: user.username, avatar: _discordAvatarUrl(user) };
                        if (typeof discordLogin === 'function') discordLogin(window.currentUser);
                    } catch(e) {
                        skeleton.classList.remove('is-visible');
                        loginBtn.style.display = '';
                    }
                    return;
                }
            }
        }

        // 2. Vérifier token en cache (même expiré, on affiche l'utilisateur)
        try {
            const stored     = JSON.parse(localStorage.getItem(DISCORD_TOKEN_KEY) || 'null');
            const cachedUser = JSON.parse(localStorage.getItem(DISCORD_USER_KEY) || 'null');

            console.log('Navbar init: checking cached user', { stored: !!stored, cachedUser: !!cachedUser, expiresAt: stored?.expiresAt, now: Date.now() });

            if (cachedUser) {
                // Afficher immédiatement depuis le cache (même si token expiré)
                showUserInNavbar(cachedUser);

                // Si token valide, vérifier en arrière-plan
                if (stored && stored.expiresAt > Date.now()) {
                    try {
                        const freshUser = await _discordFetchUser(stored.token);
                        localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(freshUser));
                        showUserInNavbar(freshUser);
                    } catch(e) {
                        // Token invalide → déconnexion silencieuse, mais on garde l'affichage
                        console.warn('Discord token expired, using cached user');
                    }
                }
                // Sync comment system
                console.log('Navbar sync: calling discordLogin with cached user', cachedUser.username);
                window.currentUser = { username: cachedUser.username, avatar: _discordAvatarUrl(cachedUser) };
                if (typeof discordLogin === 'function') discordLogin(window.currentUser);
                else window.addEventListener('load', () => { if (typeof discordLogin === 'function') discordLogin(window.currentUser); });
                return;
            }
        } catch(e) {}

        // 3. Fallback: vérifier si le système de commentaires a un currentUser en mémoire
        // (via window.discordCurrentUser si exposé)
        console.log('Navbar init: checking window.discordCurrentUser', !!window.discordCurrentUser);
        if (window.discordCurrentUser) {
            showUserInNavbar(window.discordCurrentUser);
            return;
        }

        // 4. Vraiment pas connecté
        console.log('Navbar init: no user found, showing login button');
        loginBtn.style.display = '';
        _updateEditModeVisibility();
    })();
    
