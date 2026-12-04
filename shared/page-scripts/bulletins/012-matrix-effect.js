const canvas = document.getElementById('matrixCanvas');
const ctx = canvas.getContext('2d');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const chars = '01アイウエオカキクケコサシスセソタチツテトナニヌネノ';
const fontSize = 14;
let columns = Math.floor(canvas.width / fontSize);
let drops = Array(columns).fill(1);

function drawMatrix() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00ff41';
    ctx.font = fontSize + 'px Share Tech Mono, monospace';
    for (let i = 0; i < drops.length; i++) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(char, i * fontSize, drops[i] * fontSize);
        if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0;
        drops[i]++;
    }
}

let matrixTimer = null;
function syncMatrixAnimation() {
    if (document.hidden) {
        if (matrixTimer !== null) clearInterval(matrixTimer);
        matrixTimer = null;
        return;
    }
    if (matrixTimer === null) matrixTimer = setInterval(drawMatrix, 80);
}
document.addEventListener('visibilitychange', syncMatrixAnimation);
syncMatrixAnimation();
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    columns = Math.floor(canvas.width / fontSize);
    drops = Array(columns).fill(1);
});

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
        // Liste des zones où le texte doit passer en VERT FONCÉ
        const lightZones = document.querySelectorAll('.hacked-box, .glitch-section, .inventory-section');
        
        let isOverLightZone = false;
        const headerCenter = header.getBoundingClientRect().top + (header.offsetHeight / 2);
        
        lightZones.forEach(zone => {
            const rect = zone.getBoundingClientRect();
            // On vérifie si le header est sur un bloc clair
            if (headerCenter >= rect.top && headerCenter <= rect.bottom) {
                isOverLightZone = true;
            }
        });
        
        // Basculement de classe
        if (isOverLightZone) {
            header.classList.add('nav-dark-text');
        } else {
            header.classList.remove('nav-dark-text');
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
