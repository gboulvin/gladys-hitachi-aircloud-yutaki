# Hitachi airCloud / Yutaki

Pilotez vos climatisations et pompes à chaleur Hitachi depuis Gladys, via le cloud airCloud (compte de l'application Hitachi airCloud Home).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Hitachi airCloud / Yutaki** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

Saisissez l'**e-mail** (ou le numéro de mobile) et le **mot de passe** de votre compte airCloud Home, puis enregistrez. Le bouton **Tester la connexion** indique combien d'unités ont été trouvées. L'intervalle de rafraîchissement est de 5 minutes par défaut (60 s minimum). L'accès passe uniquement par le cloud : une connexion internet est nécessaire.

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez vos unités. Chaque unité propose marche/arrêt, mode (auto, froid, chauffage, sec, ventilation), température cible (16 à 30 °C), vitesse du ventilateur et température de la pièce. Les changements faits avec la télécommande ou l'application sont repris au prochain rafraîchissement.

## Scènes et tableaux de bord

- **Déclencheurs** : _Unité allumée ou éteinte_ et _Mode de l'unité modifié_ (filtre par unité, état ou mode).
- **Actions** : _Allumer ou éteindre une unité_, _Régler la température cible_, _Actualiser les unités_.
- **Widget** _Vue des unités_ : températures, mode et consigne de chaque unité, et un bouton actualiser.

> L'API airCloud n'est pas publique et peut changer : si la connexion cesse de fonctionner après une mise à jour d'airCloud, cherchez une nouvelle version de l'intégration.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/issues).
