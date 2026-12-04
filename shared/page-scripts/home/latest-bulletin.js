        window.BLOX_LAST_BULLETIN = (function () {
            try {
                let max = 25;
                if (typeof bulletins !== 'undefined' && Array.isArray(bulletins)) {
                    bulletins.forEach(function (b) {
                        const n = parseInt(b.num, 10);
                        if (n > max) max = n;
                    });
                }
                return max;
            } catch (e) { return 25; }
        })();
    
