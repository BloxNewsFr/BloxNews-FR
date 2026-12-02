# Notifications Discord BloxNews FR

Les alertes du site sont envoyées par le Worker Cloudflare directement à l’API Discord. Le dossier Node.js n’a pas besoin d’être hébergé pour les annonces automatiques, les MP de bienvenue ou les MP de réponse. Les secrets du bot et les identifiants des salons sont configurés dans Cloudflare; ne les ajoute jamais au dépôt GitHub ni au code du site.

Voir `cloudflare-worker/README.md`, section « Notifications Discord », pour les secrets nécessaires et le déclencheur programmé qui traite les annonces par lots.

Le serveur Node.js historique reste disponible pour du développement local, mais il n’est pas utilisé par le déploiement Cloudflare.
