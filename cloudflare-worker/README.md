# Relais de publication des updates

Ce Worker est le relais gratuit entre le site et Firebase. Il vérifie l’identité Discord côté serveur et n’accepte que les deux identifiants autorisés dans `update-relay.js`. Les modifications du site, la création/suppression des cards et les updates passent par lui; les contrôles visibles dans le navigateur ne servent qu’à l’interface.

## Mise en place

1. Dans Firebase Authentication, active le fournisseur **E-mail/Mot de passe** et crée un compte technique dédié au Worker. Ne réutilise pas ton compte personnel. Note son UID dans la fiche du compte.
2. Dans Cloudflare, crée un Worker nommé `blox-update-relay` et colle le contenu de `update-relay.js` dans son éditeur, puis déploie-le.
3. Dans **Settings → Variables and Secrets**, ajoute comme secrets `FIREBASE_API_KEY`, `FIREBASE_DATABASE_URL`, `FIREBASE_EDITOR_EMAIL`, `FIREBASE_EDITOR_PASSWORD` et `FIREBASE_EDITOR_UID`. Les valeurs Firebase sont celles de la configuration déjà présente dans `neo_bulletin.html`; l’UID vient de la fiche du compte technique.
4. Pour l’action `createBulletin` (création de bulletins depuis la page d’accueil), ajoute aussi :
   - `GITHUB_TOKEN` : PAT (classic) avec le scope `repo` sur `BloxNewsFr/BloxNews-FR`
   - `GITHUB_REPO` : `BloxNewsFr/BloxNews-FR`
   - `GITHUB_BRANCH` (optionnel) : `main` par défaut
   Le Worker crée blobs + tree + commit via l’API Git Data de GitHub et met à jour la branche. Seuls les chemins `NNN/…`, `index.html`, `archives.html`, `sources.json`, `shared/page-scripts/home/bulletin-catalog.js` et `shared/page-scripts/archives/archive-list.js` sont acceptés.
5. Pour l’action `deleteBulletin` (suppression d’un bulletin), ajoute aussi le secret `DELETE_PASSWORD` : le mot de passe demandé dans l’UI de suppression. Sans ce secret, la suppression est refusée.
6. Le Worker est déployé à `https://blox-update-relay.c9yz5m8pw6.workers.dev`; cette adresse est déjà renseignée dans `UPDATE_RELAY_ENDPOINT` de `neo_bulletin.html` et dans `shared/bulletin-creator.js`. Publie le site après la configuration.
7. Pour l’import automatique d’un bulletin depuis gamerrobot.com (bouton « Importer + traduire » du créateur), ajoute les secrets suivants puis redéploie le Worker :
   - `GEMINI_API_KEY` : clé API Google Gemini utilisée pour traduire le bulletin en français.
   - `GEMINI_MODEL` (optionnel) : modèle à utiliser en priorité (défaut : `gemini-2.5-flash`, avec repli automatique sur d’autres modèles Flash).
   Les actions `fetchBulletinPage` (téléchargement de la page gamerrobot.com) et `translateBulletin` (traduction Gemini) sont réservées aux admins Discord. Aucune clé n’est exposée au navigateur.
8. Pour traduire les commentaires directement dans la page avec DeepL, ajoute aussi le secret `DEEPL_API_KEY`. La clé reste côté Worker; chaque requête exige une connexion Discord vérifiée et passe par la limite `DEEPL_RATE_LIMITER` déclarée dans `wrangler.toml`. Le workflow qui retraduit les pages portugaises utilise le même nom de secret dans GitHub Actions, mais les secrets Cloudflare et GitHub doivent être renseignés séparément.
9. Dans les règles Realtime Database, réserve les écritures des branches protégées à l’UID Firebase du compte technique. Le fichier `firebase-rules.json` à la racine du dépôt contient la version complète à coller dans la console Firebase. Elle ajoute notamment les branches utilisées par les commentaires et les préférences (`card_comments`, `update_comments`, `comments`, `comment_images`, `deleted_static_meta`, `site_preferences`). Remplace la valeur `UID_FIREBASE_DU_COMPTE_TECHNIQUE` par cet UID avant de publier :

```json
"updates": {
  ".read": true,
  "$updateId": {
    ".write": "auth != null && auth.uid === 'UID_FIREBASE_DU_COMPTE_TECHNIQUE'"
  }
},
"content_edits": {
  ".read": true,
  ".write": "auth != null && auth.uid === 'UID_FIREBASE_DU_COMPTE_TECHNIQUE'"
},
"custom_cards": {
  ".read": true,
  ".write": "auth != null && auth.uid === 'UID_FIREBASE_DU_COMPTE_TECHNIQUE'"
},
"deleted_static_ids": {
  ".read": true,
  ".write": "auth != null && auth.uid === 'UID_FIREBASE_DU_COMPTE_TECHNIQUE'"
},
"deleted_static_meta": {
  ".read": true,
  ".write": "auth != null && auth.uid === 'UID_FIREBASE_DU_COMPTE_TECHNIQUE'"
}
```

Ces branches ne doivent pas hériter d’un `.write` plus permissif défini sur la racine ou sur un parent : une autorisation d’écriture à un niveau supérieur s’applique aussi aux enfants. Ne mets pas `.write: true`. Les autres branches sont distinctes et gardent leurs règles actuelles; cette modification ne transforme pas les permissions de modération des commentaires en permissions serveur.

Le compte technique ne doit servir qu’au Worker. Son mot de passe reste dans les secrets Cloudflare, jamais dans les fichiers du site. L’API key Firebase est déjà visible dans le code client; elle n’est pas un mot de passe.

## Notifications push (PC, Android, iPhone/iPad)

Les alertes utilisent **Firebase Cloud Messaging (FCM)**. Le site enregistre le jeton de chaque appareil via l’action publique `registerPushToken`, puis le Worker envoie les notifications avec l’API FCM HTTP v1.

1. Dans la console Firebase du projet `blox-bulletin-comments`, ouvre **Paramètres du projet → Cloud Messaging** et vérifie que l’API **Firebase Cloud Messaging API (V1)** est activée.
2. Dans **Paramètres du projet → Comptes de service**, génère une clé privée JSON pour un compte de service. Ajoute son contenu complet (une seule ligne JSON) comme secret Cloudflare `FCM_SERVICE_ACCOUNT_JSON`. Le Worker a besoin de `project_id`, `client_email` et `private_key`.
3. La clé publique VAPID est déjà dans `shared/site-experience.js` (`VAPID_PUBLIC_KEY`). Si tu la régénères dans **Cloud Messaging → Configuration Web**, remplace-la aussi dans ce fichier et republie le site.
4. Redéploie le Worker après avoir ajouté le secret. Le site doit aussi être republié pour prendre en compte les changements de `firebase-messaging-sw.js`, `manifest.json`, `shared/site-experience.js` et `shared/site-experience.css`.
5. Vérifie la configuration avec les actions admin `pushStatus` (nombre de jetons + état FCM) et `pushTest` (envoi vers l’appareil courant). Elles nécessitent une connexion Discord admin, comme les autres actions sensibles.

Sur iPhone/iPad, les notifications web ne fonctionnent qu’à partir d’iOS 16.4 et **uniquement lorsque le site est ajouté à l’écran d’accueil** (Partager → « Sur l’écran d’accueil »). Il faut ensuite ouvrir l’icône installée, puis activer les alertes depuis le panneau de notifications : Safari seul ne suffit pas. Sur Android et PC, l’autorisation suffit ; l’installation en application est recommandée mais pas obligatoire.

## Notifications Discord

Le Worker envoie les messages directement à l’API Discord; il n’est pas nécessaire d’héberger un processus Node.js toujours actif. Invite le bot sur le serveur et donne-lui dans les deux salons les permissions **Voir le salon**, **Envoyer des messages** et **Intégrer des liens**.

Dans **Settings → Variables and Secrets** du Worker Cloudflare, ajoute :
- `DISCORD_BOT_TOKEN` : jeton du bot, à garder secret.
- `DISCORD_CARD_CHANNEL_ID` : identifiant numérique du salon des cards.
- `DISCORD_BULLETIN_CHANNEL_ID` : identifiant numérique du salon des bulletins.
- `DISCORD_BOT_SECRET` : secret aléatoire partagé uniquement avec GitHub Actions pour les bulletins automatiques.

Les MP de bienvenue et de réponse sont envoyés directement. Les annonces de cards et de bulletins sont placées dans une file Firebase et traitées par lots de 12 destinataires par minute; la file inclut au maximum 500 personnes inscrites. Dans **Workers & Pages → blox-update-relay → Settings → Triggers → Cron Triggers**, configure `* * * * *` (chaque minute) pour vider la file. Les tâches terminées sont supprimées après 30 jours.

Pour les bulletins ajoutés automatiquement par `.github/workflows/auto_bulletin.yml`, ajoute `DISCORD_BOT_SECRET` dans **Settings → Secrets and variables → Actions** du dépôt GitHub, avec la même valeur que dans Cloudflare. Aucun lien d’hébergement Node.js ni numéro de carte n’est nécessaire.

Les jetons sont chiffrés dans `site_stats/push_tokens` avec une clé dérivée de `FIREBASE_EDITOR_PASSWORD`. Changer ce mot de passe invalide les appareils déjà enregistrés : ils devront réactiver les alertes.

## Statistiques visiteurs et lectures

Les pages `index.html`, `neo_bulletin.html` et les pages de lecture des bulletins utilisent le Worker pour les statistiques (`statsPresence`, `statsVisit`, `statsBulletinView`, `statsCardView`, `statsDiscordLogin`). Il vérifie les champs, limite les écritures à `site_stats`, et vérifie le jeton Discord auprès de Discord avant d’enregistrer un profil ou une connexion. Les jetons OAuth ne sont jamais enregistrés. Les profils et leurs compteurs de connexions expirent 180 jours après la dernière connexion. Les comptes distincts du jour sont représentés par des empreintes HMAC journalières, sans conserver leur ID Discord dans ce compteur.

L’association de visites à un profil est désactivée par défaut et nécessite un accord distinct depuis Paramètres. Les historiques associés sont limités aux 100 visites les plus récentes et à 30 jours. Le retrait de l’accord supprime cet historique; les visites anonymes passées ne sont jamais reliées rétroactivement. Les préférences de pseudo, d’avatar et de commentaires restent locales au navigateur. La suppression des données du compte retire le profil statistique et les visites associées; les compteurs agrégés et les commentaires publics restent. Les invités restent comptés sans profil Discord. Le compte technique utilise les permissions déjà définies sur `site_stats`; aucune règle Firebase supplémentaire n’est nécessaire. Les entrées de présence sans heartbeat depuis trois minutes sont ignorées. Les visiteurs par jour sont calculés à partir des profils journaliers uniques dans `visitors_log`.

Ces actions sont accessibles aux visiteurs pour permettre la collecte publique. Configure une règle de limitation de débit Cloudflare pour le Worker afin de réduire les requêtes abusives. Ne rends pas `site_stats` publiquement inscriptible dans les règles Firebase. Déploie `update-relay.js` dans Cloudflare après toute mise à jour de ces fonctionnalités.

## Likes des posts

Les compteurs de likes (`post_likes/<id>`) ne sont plus écrits directement par le navigateur : les clics passent par l'action publique `likePost` du Worker (`postId`, `delta` valant `1` ou `-1`). Le Worker applique le delta avec le compte technique Firebase et renvoie le compteur à jour. Sans cela, les règles Firebase refusent l'écriture anonyme (`permission_denied`) et le compteur retombe à 0 au rechargement.

La branche `post_likes` doit rester lisible publiquement mais protégée en écriture. Exemple de règle, en remplaçant `UID_FIREBASE_DU_COMPTE_TECHNIQUE` par le même UID que les autres branches :

```json
"post_likes": {
  ".read": true,
  "$postId": {
    ".write": "auth != null && auth.uid === 'UID_FIREBASE_DU_COMPTE_TECHNIQUE'",
    ".validate": "newData.isNumber() && newData.val() >= 0"
  }
}
```

Si le site est servi depuis un autre domaine (domaine personnalisé, autre aperçu Vercel), ajoute-le à la liste `allowedOrigins` de l'action `likePost`. Après toute modification de `update-relay.js`, redéploie le Worker (ou pousse sur `main` si le déploiement automatique est configuré).


## Déploiement automatique du Worker

Dans Cloudflare, relie le Worker `blox-update-relay` au dépôt `BloxNewsFr/BloxNews-FR`, branche `main`, avec la racine `/`. Utilise `npx wrangler deploy --config wrangler.toml` comme commande de déploiement afin d’installer aussi la limite DeepL et le déclencheur cron existant. Chaque nouveau commit sur `main` déclenche ensuite la publication du Worker. Les secrets restent configurés dans les paramètres du Worker Cloudflare.
