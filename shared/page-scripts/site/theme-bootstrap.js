        (function() {
            try {
                var saved = localStorage.getItem('bloxsite_theme');
                if (saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
            } catch (e) {}
        })();
    
