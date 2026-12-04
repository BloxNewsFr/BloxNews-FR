        // Applique le thème sauvegardé AVANT le rendu, pour éviter le flash blanc/sombre
        (function() {
            try {
                var saved = localStorage.getItem('bloxsite_theme');
                if (saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
            } catch (e) {}
        })();
    
