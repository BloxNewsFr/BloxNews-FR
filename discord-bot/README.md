# Bot Discord BloxNews FR

Ce petit service Node.js garde le bot Discord connecté et reçoit les alertes du Worker Cloudflare. Il publie un embed pour une card ou un bulletin, et envoie un MP à l’auteur d’un commentaire lorsqu’une autre personne lui répond.

## Variables à configurer sur l’hébergeur

- `DISCORD_BOT_TOKEN` : jeton du bot créé dans le portail développeur Discord.
- `DISCORD_BOT_SECRET` : secret aléatoire partagé avec le Worker Cloudflare.
- `DISCORD_CARD_CHANNEL_ID` : identifiant du salon qui reçoit les cards.
- `DISCORD_BULLETIN_CHANNEL_ID` : identifiant du salon qui reçoit les bulletins.
- `PORT` : facultatif; l’hébergeur le fournit normalement.

Le bot doit avoir la permission **Voir le salon** et **Envoyer des messages** dans les deux salons. Les membres doivent autoriser les MP du bot pour recevoir une réponse par message privé. Aucun intent privilégié n’est requis.

## Création du bot et mise en route

1. Dans le portail développeur Discord, crée une application, ouvre **Bot**, puis crée le bot et copie son jeton une seule fois dans le gestionnaire de secrets de l’hébergeur. Ne le colle jamais dans GitHub ni dans le code du site.
2. Dans **OAuth2 → URL Generator**, sélectionne le scope `bot` et les permissions **View Channels**, **Send Messages** et **Embed Links**. Utilise le lien généré pour ajouter le bot à ton serveur.
3. Active le mode développeur dans Discord, puis copie l’identifiant du salon des cards et celui du salon des bulletins. Mets-les dans `DISCORD_CARD_CHANNEL_ID` et `DISCORD_BULLETIN_CHANNEL_ID`.
4. Génère un secret aléatoire long. Mets-le sous `DISCORD_BOT_SECRET` dans l’hébergeur Node.js et Cloudflare. Configure aussi `DISCORD_BOT_TOKEN` dans l’hébergeur.
5. Déploie le dossier `discord-bot/` sur un hébergeur Node.js toujours actif. Prends l’URL HTTPS de ce service et mets-la sous `DISCORD_BOT_URL` dans les secrets Cloudflare et GitHub Actions.
6. Redéploie le Worker Cloudflare. Les MP ne peuvent être reçus que si la personne autorise les messages du bot dans ses paramètres Discord.

## Lancer localement

Dans ce dossier, lance `npm install`, puis `npm start` après avoir défini les variables ci-dessus. Le point de contrôle est `/health`; le Worker appelle `/notify`. Ne publie jamais le jeton du bot ni le secret dans le dépôt ou dans les fichiers du site.

Dans Cloudflare, ajoute `DISCORD_BOT_URL` (URL HTTPS publique du service, sans `/notify`) et `DISCORD_BOT_SECRET` parmi les secrets du Worker, puis redéploie `cloudflare-worker/update-relay.js`.

Les événements de bulletin automatique par GitHub Actions nécessitent en plus les secrets de dépôt `DISCORD_BOT_URL` et `DISCORD_BOT_SECRET`. Le workflow envoie seulement le numéro du bulletin après un commit qui ajoute un bulletin.
