    (function() {
        if (!location.hash.includes('memdebug')) return;
        const fmt = m => (m / 1048576).toFixed(1) + ' Mo';
        const snapshot = () => ({
            js: performance.memory ? performance.memory.usedJSHeapSize : -1,
            nodes: document.getElementsByTagName('*').length,
            imgs: document.images.length,
            imgsLoaded: [...document.images].reduce((n, i) => n + (i.complete ? 1 : 0), 0),
            vids: document.querySelectorAll('video').length,
            cc: document.querySelectorAll('[data-cc-id]').length
        });
        let prev = null;
        setInterval(() => {
            const s = snapshot();
            const line = `[mem] js=${fmt(s.js)} nodes=${s.nodes} img=${s.imgs}(${s.imgsLoaded} chargées) vid=${s.vids} cc=${s.cc}`;
            if (!prev) { console.log(line); prev = s; return; }
            const dJs = s.js - prev.js, dNodes = s.nodes - prev.nodes;
            if (Math.abs(dJs) > 20 * 1048576 || Math.abs(dNodes) > 300) {
                console.log('%c' + line + `   (+${fmt(dJs)} / +${dNodes} nodes)`, 'color:#ffda00;font-weight:bold');
            } else {
                console.log(line);
            }
            prev = s;
        }, 1000);
        window.__mem = snapshot;
        console.log('🔍 Sonde mémoire active — `__mem()` pour une mesure à la demande');
    })();
    
