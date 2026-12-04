        document.addEventListener("DOMContentLoaded", () => {
            const tabs = document.querySelectorAll('.leaks-tab');
            const sections = document.querySelectorAll('.category-section');
            const menuBtn = document.getElementById('menuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const mobileNavBackdrop = document.getElementById('mobileNavBackdrop');
            const mobileNavClose = document.getElementById('mobileNavClose');

            // ── SCROLL GLOW NAVBAR ──
            (function initNavbarScroll() {
                const header = document.querySelector('.site-header');
                if (!header) return;
                let ticking = false;
                const update = () => {
                    header.classList.toggle('is-scrolled', window.scrollY > 10);
                    ticking = false;
                };
                window.addEventListener('scroll', () => {
                    if (!ticking) { requestAnimationFrame(update); ticking = true; }
                }, { passive: true });
                update();
            })();

            // ── RESPECTER prefers-reduced-motion ──
            (function respectReducedMotion() {
                const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
                if (mq.matches) {
                    document.documentElement.style.setProperty('--anim-speed', '0s');
                    const style = document.createElement('style');
                    style.textContent = '.site-nav li { animation: none !important; opacity: 1 !important; }';
                    document.head.appendChild(style);
                }
            })();

            // ── 1. SYSTÈME MENU DROPDOWN MOBILE ──
            function _closeMobileNav() {
                mobileNav?.classList.remove('is-open');
                mobileNavBackdrop?.classList.remove('is-open');
                mobileNav?.setAttribute('aria-hidden', 'true');
                menuBtn?.setAttribute('aria-expanded', 'false');
                if (menuBtn) menuBtn.textContent = 'menu';
                document.body.style.overflow = '';
            }
            function _openMobileNav() {
                mobileNav?.classList.add('is-open');
                mobileNavBackdrop?.classList.add('is-open');
                mobileNav?.setAttribute('aria-hidden', 'false');
                menuBtn?.setAttribute('aria-expanded', 'true');
                if (menuBtn) menuBtn.textContent = 'close';
                document.body.style.overflow = 'hidden';
            }
            if (menuBtn && mobileNav) {
                menuBtn.addEventListener('click', () => {
                    mobileNav.classList.contains('is-open') ? _closeMobileNav() : _openMobileNav();
                });
                menuBtn.addEventListener('keydown', e => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menuBtn.click(); }
                });
                mobileNav.querySelectorAll('a.mnav-link').forEach(a => a.addEventListener('click', _closeMobileNav));
            }
            mobileNavBackdrop?.addEventListener('click', _closeMobileNav);
            mobileNavClose?.addEventListener('click', _closeMobileNav);
            document.addEventListener('keydown', e => { if (e.key === 'Escape') _closeMobileNav(); });

            // ── MODE SOMBRE ──
            const themeToggle = document.getElementById('themeToggle');
            function _applyThemeIcon() {
                const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                if (themeToggle) {
                    themeToggle.textContent = isDark ? 'light_mode' : 'dark_mode';
                    themeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
                }
            }
            _applyThemeIcon();
            if (themeToggle) {
                themeToggle.addEventListener('click', () => {
                    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                    if (isDark) {
                        document.documentElement.removeAttribute('data-theme');
                        try { localStorage.setItem('bloxsite_theme', 'light'); } catch (e) {}
                    } else {
                        document.documentElement.setAttribute('data-theme', 'dark');
                        try { localStorage.setItem('bloxsite_theme', 'dark'); } catch (e) {}
                    }
                    _applyThemeIcon();
                });
                themeToggle.addEventListener('keydown', e => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); themeToggle.click(); }
                });
            }

            // ── 2. SYSTÈME DE NAV PAR ONGLETS (TABS) ──
            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    const targetId = tab.getAttribute('data-target');

                    // Active l'onglet cliqué, désactive les autres
                    tabs.forEach(t => {
                        if (t.getAttribute('data-target') === targetId) {
                            t.classList.add('active');
                        } else {
                            t.classList.remove('active');
                        }
                    });

                    // Affiche la bonne section avec animation
                    sections.forEach(sec => {
                        sec.classList.remove('active-section');
                        if (sec.id === targetId) {
                            sec.classList.add('active-section');
                        }
                    });

                    // Referme le menu mobile si on vient de cliquer sur un choix
                    _closeMobileNav();

                    // Retour fluide en haut de la page
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                });
            });

            // ── 3. BOUTONS « VOIR L'IMAGE / VIDÉO » → bulle modale ──
            const SECTION_LABELS = {
                'cat-fruit':    '🍎 Fruits & Reworks',
                'cat-vfx':      '✨ VFX',
                'cat-gameplay': '🎮 Gameplay & Mécaniques',
                'cat-map':      '🗺️ Map & Build',
                'cat-gui':      '💻 GUI & Systèmes',
                'cat-messages': '✉️ Messages & Lore',
                'cat-actus':    '📰 Actus',
                'cat-updates':  '🔄 Mises à jour'
            };
            const modal    = document.getElementById('videoModal');
            const openBtns = document.querySelectorAll('.open-modal-btn');
            const closeBtn = document.getElementById('closeModal');
            const video    = document.getElementById('fruitVideo');
            const modalImg = document.getElementById('modalImage');
            const modalBadge   = document.getElementById('modalBadge');
            const modalSection = document.getElementById('modalSection');
            const modalTitle   = document.getElementById('modalMetaTitle');

            if (modal && closeBtn) {
                openBtns.forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const type      = btn.getAttribute('data-type');
                        const sourceUrl = btn.getAttribute('data-src');
                        const card      = btn.closest('.news-card');
                        const section   = btn.closest('[id^="cat-"]');
                        const badgeText = card?.querySelector('.news-card__badge')?.textContent?.trim() || 'LEAK';
                        const titleText = card?.querySelector('.news-card__title')?.textContent?.trim() || '';
                        const sectionName = SECTION_LABELS[section?.id] || 'Blox Leaks';

                        if (modalBadge)   modalBadge.textContent   = badgeText;
                        if (modalSection) modalSection.textContent = sectionName;
                        if (modalTitle)   modalTitle.textContent   = titleText;

                        if (video)    video.style.display    = 'none';
                        if (modalImg) modalImg.style.display = 'none';

                        if (type === 'video' && video) {
                            const existing = document.getElementById('_modalExtVideoBtn');
                            if (existing) existing.remove();
                            video.src = sourceUrl;
                            video.style.display = 'block';
                            video.currentTime = 0;
                            const _fb1 = () => { if (!_fb1.done) { _fb1.done=true; clearTimeout(_t1); video.style.display='none'; video.onerror=null; video.oncanplay=null; video.onstalled=null; _showExtVideoBtn(sourceUrl, video); } };
                            video.onerror = _fb1;
                            video.oncanplay = () => { _fb1.done=true; clearTimeout(_t1); video.oncanplay=null; };
                            video.onstalled = _fb1;
                            const _t1 = setTimeout(_fb1, 1500);
                            video.load();
                            video.play().catch(_fb1);
                        } else if (type === 'image' && modalImg) {
                            modalImg.src = sourceUrl;
                            modalImg.style.display = 'block';
                        }
                        // Commentaires par card
                        const cardId = btn.getAttribute('data-card-id') || btoa(encodeURIComponent(sourceUrl||titleText)).replace(/[^a-zA-Z0-9]/g,'').slice(0,32);
                        _cardCommentsOpen(cardId);
                        // Charger les données de l'éditeur pour cette carte
                        _modalEditKey = 'modal_edit__' + btoa(encodeURIComponent(sourceUrl || titleText)).slice(0,48);
                        _modalEditLoad(_modalEditKey);
                        // Fermer le panneau d'édition à chaque ouverture
                        const edPanel = document.getElementById('modalEditorPanel');
                        if (edPanel) edPanel.classList.remove('is-open');
                        const edBtn = document.getElementById('modalEditToggle');
                        if (edBtn) edBtn.classList.remove('is-active');
                        edBtn.textContent = '✏️ Éditer';
                        modal.classList.add('is-active');
                    });
                });

                const closeModalFn = () => {
                    modal.classList.remove('is-active');
                    if (video) { video.pause(); video.src = ''; video.onerror = null; }
                    if (modalImg) modalImg.src = '';
                    document.getElementById('_modalExtVideoBtn')?.remove();
                    _cardCommentsClose();
                    // Fermer le panneau d'édition
                    const edPanel = document.getElementById('modalEditorPanel');
                    if (edPanel) edPanel.classList.remove('is-open');
                    const edBtn = document.getElementById('modalEditToggle');
                    if (edBtn) { edBtn.classList.remove('is-active'); edBtn.textContent = '✏️ Éditer'; }
                };
                closeBtn.addEventListener('click', closeModalFn);
                modal.addEventListener('click', (e) => { if (e.target === modal) closeModalFn(); });
                document.querySelector('#videoModal .modal-drag-handle')?.addEventListener('click', closeModalFn);
                document.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape' && modal.classList.contains('is-active')) closeModalFn();
                });

                // ── Fonction exposée pour ouvrir le modal depuis n'importe où ──
                window._openCardModalDirect = function({ type, src, badge, title, section, cardId }) {
                    if (!modal) return;
                    if (modalBadge)   modalBadge.textContent   = badge   || 'LEAK';
                    if (modalSection) modalSection.textContent = section || 'Blox Leaks';
                    if (modalTitle)   modalTitle.textContent   = title   || '';
                    if (video)    video.style.display    = 'none';
                    if (modalImg) modalImg.style.display = 'none';
                    if (type === 'video' && video) {
                        video.src = src; video.style.display = 'block';
                        video.currentTime = 0;
                        const _fb2 = () => { if (!_fb2.done) { _fb2.done=true; clearTimeout(_t2); video.style.display='none'; video.onerror=null; video.oncanplay=null; video.onstalled=null; _showExtVideoBtn(src, video); } };
                        video.onerror = _fb2;
                        video.oncanplay = () => { _fb2.done=true; clearTimeout(_t2); video.oncanplay=null; };
                        video.onstalled = _fb2;
                        const _t2 = setTimeout(_fb2, 1500);
                        video.load();
                        video.play().catch(_fb2);
                    } else if (modalImg) {
                        modalImg.src = src; modalImg.style.display = 'block';
                    }
                    const id = cardId || btoa(encodeURIComponent(src||title)).replace(/[^a-zA-Z0-9]/g,'').slice(0,32);
                    _cardCommentsOpen(id);
                    _modalEditKey = 'modal_edit__' + btoa(encodeURIComponent(src||title)).slice(0,48);
                    _modalEditLoad(_modalEditKey);
                    const edPanel = document.getElementById('modalEditorPanel');
                    if (edPanel) edPanel.classList.remove('is-open');
                    const edBtn = document.getElementById('modalEditToggle');
                    if (edBtn) { edBtn.classList.remove('is-active'); edBtn.textContent = '✏️ Éditer'; }
                    modal.classList.add('is-active');
                };
            }
        });
    
