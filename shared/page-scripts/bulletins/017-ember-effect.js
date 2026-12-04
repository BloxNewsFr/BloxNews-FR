const canvas = document.getElementById('emberCanvas');
const wrapper = document.getElementById('heroWrapper');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = wrapper.offsetWidth;
    canvas.height = wrapper.offsetHeight;
}
resize();
window.addEventListener('resize', resize);

const embers = [];

class Ember {
    constructor() { this.reset(); }
    reset() {
        this.x = Math.random() * canvas.width;
        this.y = canvas.height + 10;
        this.radius = Math.random() * 4 + 2;
        this.opacity = Math.random() * 0.8 + 0.2;
        this.speed = Math.random() * 1.2 + 0.4;
        this.drift = (Math.random() - 0.5) * 0.6;
        this.wobble = Math.random() * Math.PI * 2;
        this.wobbleSpeed = Math.random() * 0.03 + 0.01;
        this.wobbleAmp = Math.random() * 20 + 10;
        const colors = [
            [255, 106, 0],
            [255, 140, 0],
            [255, 60, 0],
            [200, 50, 0],
            [255, 200, 50],
            [180, 40, 0],
        ];
        this.color = colors[Math.floor(Math.random() * colors.length)];
        this.life = 1;
        this.decay = Math.random() * 0.008 + 0.004;
    }
    update() {
        this.y -= this.speed;
        this.wobble += this.wobbleSpeed;
        this.x += this.drift + Math.sin(this.wobble) * 0.3;
        this.life -= this.decay;
        if (this.life <= 0 || this.y < -20) this.reset();
    }
    draw() {
        const [r, g, b] = this.color;
        const alpha = this.opacity * this.life;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.x + 1, this.y + 1, this.radius * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,200,${alpha * 0.4})`;
        ctx.fill();
    }
}

for (let i = 0; i < 50; i++) {
    const e = new Ember();
    e.y = Math.random() * canvas.height;
    embers.push(e);
}

let animationFrame = null;
function animate() {
    animationFrame = null;
    if (document.hidden || !wrapper.isConnected) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    embers.forEach(e => { e.update(); e.draw(); });
    animationFrame = requestAnimationFrame(animate);
}

function syncEmberAnimation() {
    const visible = !document.hidden && wrapper.getBoundingClientRect().bottom > 0 && wrapper.getBoundingClientRect().top < window.innerHeight;
    if (visible && animationFrame === null) animationFrame = requestAnimationFrame(animate);
    else if (!visible && animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }
}
document.addEventListener('visibilitychange', syncEmberAnimation);
window.addEventListener('scroll', syncEmberAnimation, { passive: true });
window.addEventListener('resize', syncEmberAnimation, { passive: true });
syncEmberAnimation();

        const menuBtn = document.getElementById('menuToggle');
    const mobileNav = document.getElementById('mobileNav');
    const mobileNavBackdrop = document.getElementById('mobileNavBackdrop');
    const mobileNavClose = document.getElementById('mobileNavClose');

    function openMobileNav() {
        mobileNav.classList.add('is-open');
        mobileNavBackdrop?.classList.add('is-open');
        mobileNav.setAttribute('aria-hidden', 'false');
        menuBtn.textContent = 'close';
        menuBtn.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
    }

    function closeMobileNav() {
        mobileNav.classList.remove('is-open');
        mobileNavBackdrop?.classList.remove('is-open');
        mobileNav.setAttribute('aria-hidden', 'true');
        menuBtn.textContent = 'menu';
        menuBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
    }

    if (menuBtn && mobileNav) {
        menuBtn.addEventListener('click', () => {
            mobileNav.classList.contains('is-open') ? closeMobileNav() : openMobileNav();
        });
        menuBtn.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menuBtn.click(); }
        });
        mobileNavBackdrop?.addEventListener('click', closeMobileNav);
        mobileNavClose?.addEventListener('click', closeMobileNav);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMobileNav(); });
        mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMobileNav));
    }

    window.addEventListener('scroll', () => {
        const header = document.querySelector('.site-header');
        const darkZones = document.querySelectorAll('.halloween-banner, .hero-dark-wrapper');
        
        let isOverDarkZone = false;
        const headerCenter = header.getBoundingClientRect().top + (header.offsetHeight / 2);
        
        darkZones.forEach(zone => {
            const rect = zone.getBoundingClientRect();
            if (headerCenter >= rect.top && headerCenter <= rect.bottom) {
                isOverDarkZone = true;
            }
        });
        
        if (isOverDarkZone) {
            header.classList.add('nav-light-text');
        } else {
            header.classList.remove('nav-light-text');
        }
    });

    window.dispatchEvent(new Event('scroll'));

/* ─── SEARCH SYSTEM ── */
    let searchMatches = [];
    let searchCurrent = -1;
    function openSearch() {
        document.getElementById('searchOverlay').classList.add('is-active');
        const inp = document.getElementById('searchInput');
        inp.value = '';
        document.getElementById('searchStats').textContent = '';
        searchMatches = []; searchCurrent = -1;
        removeHighlights();
        setTimeout(() => inp.focus(), 200);
    }
    function closeSearch(keepHl) {
        document.getElementById('searchOverlay').classList.remove('is-active');
        if (!keepHl) removeHighlights();
        if (!keepHl) { searchMatches = []; searchCurrent = -1; }
    }
    function removeHighlights() {
        document.querySelectorAll('mark.search-hl').forEach(m => {
            const p = m.parentNode;
            p.replaceChild(document.createTextNode(m.textContent), m);
            p.normalize();
        });
    }
    function executeSearch() {
        const q = document.getElementById('searchInput').value.trim().toLowerCase();
        removeHighlights();
        searchMatches = []; searchCurrent = -1;
        document.getElementById('searchPrevBtn').disabled = true;
        document.getElementById('searchNextBtn').disabled = true;
        const stats = document.getElementById('searchStats');
        stats.textContent = '';
        if (!q) return;
        const root = document.querySelector('.main-content') || document.body;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: n => {
                const p = n.parentNode;
                if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE') return NodeFilter.FILTER_REJECT;
                if (p.closest('.search-overlay, .material-symbols-outlined, .mobile-menu-btn')) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        const nodes = []; let n;
        while (n = walker.nextNode()) nodes.push(n);
        nodes.forEach(textNode => {
            const text = textNode.textContent;
            const lower = text.toLowerCase();
            let idx = lower.indexOf(q);
            if (idx === -1) return;
            const frag = document.createDocumentFragment();
            let last = 0;
            while (idx !== -1) {
                if (idx > last) frag.appendChild(document.createTextNode(text.slice(last, idx)));
                const mark = document.createElement('mark');
                mark.className = 'search-hl';
                mark.textContent = text.slice(idx, idx + q.length);
                frag.appendChild(mark);
                searchMatches.push(mark);
                last = idx + q.length;
                idx = lower.indexOf(q, last);
            }
            if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
            textNode.parentNode.replaceChild(frag, textNode);
        });
        const c = searchMatches.length;
        if (c > 0) {
            searchCurrent = 0;
            searchMatches[0].classList.add('active');
            searchMatches[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
            stats.textContent = c + ' r\u00e9sultat' + (c > 1 ? 's' : '');
            document.getElementById('searchPrevBtn').disabled = false;
            document.getElementById('searchNextBtn').disabled = false;
            closeSearch(true);
        } else {
            stats.textContent = 'Aucun r\u00e9sultat';
        }
    }
    function nextMatch() {
        if (searchMatches.length === 0) return;
        searchMatches[searchCurrent]?.classList.remove('active');
        searchCurrent = (searchCurrent + 1) % searchMatches.length;
        searchMatches[searchCurrent].classList.add('active');
        searchMatches[searchCurrent].scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.getElementById('searchStats').textContent = (searchCurrent+1) + '/' + searchMatches.length;
    }
    function prevMatch() {
        if (searchMatches.length === 0) return;
        searchMatches[searchCurrent]?.classList.remove('active');
        searchCurrent = (searchCurrent - 1 + searchMatches.length) % searchMatches.length;
        searchMatches[searchCurrent].classList.add('active');
        searchMatches[searchCurrent].scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.getElementById('searchStats').textContent = (searchCurrent+1) + '/' + searchMatches.length;
    }
