(function () {
    const zone = document.getElementById('doomZone');
    const vig  = document.getElementById('auraVignette');
    if (!zone || !vig) return;
    let ticking = false;
    function update() {
        ticking = false;
        const vh  = window.innerHeight;
        const top = zone.getBoundingClientRect().top;
        // 0 quand l'article entre en bas d'écran → 1 quand il est dans le tiers haut
        let p = (vh - top) / (vh * 0.75);
        p = Math.max(0, Math.min(1, p));
        p = p * p * (3 - 2 * p); // smoothstep
        zone.style.setProperty('--aura', p.toFixed(3));
        vig.style.opacity = (p * 0.85).toFixed(3);
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
})();
