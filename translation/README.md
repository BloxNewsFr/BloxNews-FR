# Traduction automatique FR → PT-BR

Le site publie une version portugaise brésilienne générée automatiquement avec
l'API DeepL. Les pages françaises restent la source de vérité.

## Fonctionnement

- `translation/translate_site.py` parcourt les pages `.html` françaises, traduit
  le texte visible et les attributs utiles (`alt`, `title`, `aria-label`,
  `placeholder`, `meta description`, `og:*`), puis écrit une copie
  `*.pt-br.html` à côté de chaque page.
- Le HTML, les scripts, les styles, les liens et les icônes sont conservés.
- Les liens internes des pages PT-BR pointent automatiquement vers les autres
  pages PT-BR.
- Chaque page PT-BR reçoit `lang="pt-BR"`, `og:locale=pt_BR`, un `canonical`,
  les balises `hreflang` FR/PT-BR et le sélecteur de langue.
- Les pages françaises reçoivent le sélecteur de langue et les balises
  `hreflang` dès que la version PT-BR existe.
- Un bandeau « Tradução automática — pode conter erros » s'affiche sur les
  pages PT-BR, avec un lien pour signaler une erreur.
- `translation/cache.json` mémorise les traductions déjà payées. Il est committé
  pour éviter de reconsommer le quota DeepL à chaque exécution.
- `translation/build_sitemap.py` génère `sitemap.xml` (FR + PT-BR avec
  `hreflang`) et `robots.txt`.

## Mise en place dans GitHub

1. **Secret DeepL** : dépôt → Settings → Secrets and variables → Actions →
   New repository secret.
   - Nom : `DEEPL_API_KEY`
   - Valeur : la clé API du plan DeepL utilisé. Les clés terminées par `:fx` utilisent l’endpoint Free; les autres utilisent l’endpoint Pro/Growth.
   - Cette clé est distincte du secret du même nom dans Cloudflare : GitHub
     Actions ne peut pas lire les secrets du Worker.

2. **Variable d'URL** (facultatif) : même écran, onglet
   **Variables** → New repository variable.
   - Nom : `SITE_BASE`
   - Valeur : `https://bloxnewsfr.github.io/` après le renommage du dépôt.
   - Sans cette variable, le workflow déduit l'URL depuis le nom du dépôt.
     Un dépôt `BloxNewsFr.github.io` donne `https://bloxnewsfr.github.io/` ;
     un dépôt classique donne `https://bloxnewsfr.github.io/BloxNews-FR/`.
     La variable ne sert qu'à forcer une autre URL (domaine personnalisé).

3. Lancer une première fois le workflow **Actions → Traduction PT-BR → Run
   workflow**. Il crée toutes les pages `*.pt-br.html`, met à jour les pages
   françaises, le sitemap et `robots.txt`, puis commit le tout.

Le workflow se relance ensuite automatiquement à chaque push qui modifie une
page HTML (par exemple quand `auto_bulletin.yml` publie un nouveau bulletin),
et une fois par semaine par sécurité.

## Utilisation locale

```bash
# Test complet sans clé API (traducteur factice, n'écrit rien)
python3 translation/translate_site.py --mock --dry-run

# Test sur un seul bulletin, dans un dossier temporaire
python3 translation/translate_site.py --mock \
  --only 028/bulletin-028.html \
  --output-dir /tmp/ptbr-test

# Vraie traduction (la clé ne doit jamais être committée)
export DEEPL_API_KEY='...'
python3 translation/translate_site.py

# Régénérer le sitemap
python3 translation/build_sitemap.py
```

Options utiles :

| Option | Effet |
|---|---|
| `--only PATH` | Ne traiter qu'un fichier (répétable). |
| `--limit N` | Limiter le nombre de pages. |
| `--force` | Re-générer toutes les pages (le cache évite de repayer). |
| `--dry-run` | Ne rien écrire. |
| `--mock` | Traducteur factice, pour tester la structure. |
| `--output-dir DIR` | Écrire ailleurs que dans le dépôt. |
| `--no-cache` | Ignorer `translation/cache.json`. |

## Glossaire

`translation/glossary-pt-br.tsv` contient les termes Blox Fruits à conserver
(FR → PT-BR). Une ligne = `source<TAB>traduction`. Le glossaire est créé
automatiquement dans DeepL au premier lancement. Si sa création échoue, la
traduction continue sans glossaire.

Pour modifier un terme :

1. Édite le fichier TSV.
2. Relance le workflow (ou `python3 translation/translate_site.py --force`).
3. Les traductions changent, mais le cache est invalidé par l'empreinte du
   glossaire : prévois la consommation DeepL correspondante.

## Après le renommage du dépôt

Le dépôt doit s'appeler `BloxNewsFr.github.io` pour que le site réponde sur
`https://bloxnewsfr.github.io/`.

```bash
# 1. Vérifier ce qui serait modifié
python3 translation/migrate_site_base.py

# 2. Appliquer
python3 translation/migrate_site_base.py --write

# 3. Régénérer le sitemap
python3 translation/build_sitemap.py
```

Puis :

- GitHub → Settings → Pages : laisse **Custom domain** vide, source `main` /
  `/ (root)`.
- GitHub → Settings → Secrets and variables → Actions : tu peux définir
  `SITE_BASE=https://bloxnewsfr.github.io/` pour forcer l'URL, mais le workflow
  la déduit automatiquement du nom du dépôt.
- Cloudflare Worker : mets à jour la variable `GITHUB_REPO` avec
  `BloxNewsFr/BloxNewsFr.github.io`, puis redéploie.
- Discord Developer Portal : ajoute les nouvelles URLs de redirection OAuth
  (`https://bloxnewsfr.github.io/index.html` et
  `https://bloxnewsfr.github.io/neo_bulletin.html`).
- Firebase : ajoute `bloxnewsfr.github.io` aux domaines autorisés si
  nécessaire.
- Vérifie que le Worker et `firebase-messaging-sw.js` utilisent bien la nouvelle
  racine.

## Limites assumées

- La traduction est automatique : elle peut contenir des maladresses. Le
  bandeau le signale et permet de remonter les erreurs.
- Les textes générés dynamiquement par JavaScript (cartes de leaks, messages
  injectés) ne sont pas traduits ; seuls le HTML statique et ses attributs le
  sont.
- Les commentaires des visiteurs ne sont pas traduits.
- DeepL API Developer offre jusqu’à 1 000 000 de caractères au total; l’ancien
  forfait API Free offre jusqu’à 500 000 caractères par mois. Le site complet fait environ
  150 000 caractères, donc plusieurs traductions complètes restent possibles.
  Surveille l'onglet Usage du compte DeepL.
