    /* ── DISCORD OAUTH2 — index.html ── */
    const DISCORD_CLIENT_ID    = '1517793695573999646';
    const DISCORD_REDIRECT_URI = 'https://bloxnewsfr.github.io/BloxNews-FR/index.html';
    const DISCORD_TOKEN_KEY    = 'bloxbulletin_discord_token';
    const DISCORD_USER_KEY     = 'bloxbulletin_discord_user';

    function _discordLogin() {
        const params = new URLSearchParams({
            client_id: DISCORD_CLIENT_ID, redirect_uri: DISCORD_REDIRECT_URI,
            response_type: 'token', scope: 'identify',
        });
        window.location.href = 'https://discord.com/api/oauth2/authorize?' + params.toString();
    }

    async function _discordFetchUser(token) {
        const res = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + token } });
        if (!res.ok) throw new Error('Token invalide');
        return res.json();
    }

    function _discordAvatarUrl(user) {
        if (user.avatar) return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=80`;
        const idx = user.discriminator !== '0' ? parseInt(user.discriminator) % 5 : (parseInt(user.id) >> 22) % 6;
        return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
    }

    function _discordShowUser(user) {
        const avatarUrl   = _discordAvatarUrl(user);
        const displayName = user.global_name || user.username;
        document.getElementById('discordLoginBtn').style.display = 'none';
        document.getElementById('discordSkeleton').classList.remove('is-visible');
        const pill = document.getElementById('discordUserPill');
        document.getElementById('discordAvatar').src             = avatarUrl;
        document.getElementById('discordUsername').textContent   = displayName;
        pill.classList.add('is-visible');
        document.getElementById('discordDropdownAvatar').src     = avatarUrl;
        document.getElementById('discordDropdownName').textContent = displayName;
        document.getElementById('discordDropdownTag').textContent  = '@' + user.username;
        pill.onclick = (e) => { e.stopPropagation(); pill.classList.toggle('dropdown-open'); };
        document.addEventListener('click', () => pill.classList.remove('dropdown-open'));
    }

    function _discordLogout() {
        localStorage.removeItem(DISCORD_TOKEN_KEY);
        localStorage.removeItem(DISCORD_USER_KEY);
        document.getElementById('discordUserPill').classList.remove('is-visible', 'dropdown-open');
        document.getElementById('discordLoginBtn').style.display = '';
    }

    (async function _discordInit() {
        const skeleton = document.getElementById('discordSkeleton');
        const loginBtn = document.getElementById('discordLoginBtn');
        const hash = window.location.hash;
        if (hash.includes('access_token=')) {
            const params    = new URLSearchParams(hash.slice(1));
            const token     = params.get('access_token');
            const expiresAt = Date.now() + parseInt(params.get('expires_in') || '604800') * 1000;
            history.replaceState(null, '', window.location.pathname + window.location.search);
            if (token) {
                skeleton.classList.add('is-visible');
                try {
                    const user = await _discordFetchUser(token);
                    localStorage.setItem(DISCORD_TOKEN_KEY, JSON.stringify({ token, expiresAt }));
                    try { sessionStorage.setItem('blox_stats_discord_login_event', Date.now() + '_' + Math.random().toString(36).slice(2, 12)); } catch (_) {}
                    localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(user));
                    _discordShowUser(user);
                    window.dispatchEvent(new Event('blox-discord-authenticated'));
                    setTimeout(() => window.BloxStats?.recordVisit(), 0);
                } catch(e) { skeleton.classList.remove('is-visible'); loginBtn.style.display = ''; }
                return;
            }
        }
        try {
            const stored     = JSON.parse(localStorage.getItem(DISCORD_TOKEN_KEY) || 'null');
            const cachedUser = JSON.parse(localStorage.getItem(DISCORD_USER_KEY)  || 'null');
            if (cachedUser) {
                _discordShowUser(cachedUser);
                if (stored && stored.expiresAt > Date.now()) {
                    _discordFetchUser(stored.token).then(u => {
                        localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(u));
                        _discordShowUser(u);
                        window.dispatchEvent(new Event('blox-discord-authenticated'));
                    }).catch(() => {});
                }
                return;
            }
        } catch(e) {}
        loginBtn.style.display = '';
    })();
    
