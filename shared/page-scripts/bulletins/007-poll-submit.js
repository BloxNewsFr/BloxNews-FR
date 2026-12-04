        function submitPoll() {
            const checked = document.querySelectorAll('.poll-option input:checked');
            if (checked.length === 0) {
                alert('Veuillez sélectionner au moins une option !');
                return;
            }
            if (checked.length > 3) {
                alert('Veuillez choisir 3 options maximum !');
                return;
            }
            alert('Merci pour votre vote ! Les résultats seront révélés dans le Bulletin #008 🎉');
        }
    
