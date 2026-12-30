# Revuu

Ouvrir [Revuu](http://127.0.0.1:3789) après avoir lancé `Lancer Revuu.cmd` sous Windows. L’application locale utilise Node.js 26 et Python 3.12 pour la collecte.

## Données

- `videos.db` contient les fiches et l’index de recherche FTS5. L’application ouvre ce fichier en lecture seule. La collecte est indépendante du journal.
- `revuu.db` contient les profils locaux, les journaux et les suggestions. Préserver ce fichier et les cookies du navigateur. Les profils sont partagés entre les sessions locales. Ne pas exposer ce serveur sur Internet.
- `archives/*.videos` contient les relevés terminés de l’onglet Vidéos. Les fichiers partiels sont ignorés. Une chaîne absente ou inaccessible ne devrait pas être considérée comme vide. Les autres extensions historiques ne sont pas utilisées par le catalogue.
- `creators.json` associe à chaque chaîne couverte un nombre d’abonnés, une date de relevé et son nom. Les relevés peuvent être arrondis. Aucun classement par taille n’est attribué sans relevé positif.
- Les chaînes sont identifiées par leur identifiant YouTube. Les noms identiques sont distingués dans l’annuaire. Une fiche est unique par identifiant de vidéo.

## Contrôles

`npm run catalogue` affiche les volumes réels et les propositions en attente. Seule la modération peut décider d’intégrer une chaîne. Une proposition ne crée aucune fiche.

`npm test` exécute les contrôles du classement et les parcours Playwright avec des profils temporaires. `npm run test:cloud` vérifie le schéma PostgreSQL avec PGlite et des comptes simulés.

## Accueil

Les seuils sont définis dans `public/ranking.js`. Les tranches sont moins de 25 000, de 25 000 inclus à 500 000 exclus, puis au moins 500 000 abonnés. Le classement compte au plus une entrée par vidéo et par membre sur les 30 derniers jours, en utilisant la date de saisie. Il faut trois membres distincts pour qu’une chaîne apparaisse. À égalité, le nombre de membres, puis le nom de la chaîne départagent les résultats.

Quand une tranche n’a aucun résultat, la sélection Découverte change chaque jour parmi les chaînes indépendantes de l’annuaire. Les titres en français sont privilégiés et les mentions explicites de rediffusion sont filtrées dans cette sélection. L’affichage ne mesure pas la croissance des abonnés.

## Import local

Les processus d’import écrivent dans des fichiers de progression. Les nombres affichés sur le site proviennent des lignes indexées et peuvent différer des listes de candidates.

- `v2.log` et `press.log` suivent les annuaires. `feeds.log` suit la vérification des titres et descriptions. Les identifiants sélectionnés alimentent `verified.json`.
- `collection.log` suit l’indexation. `recover.log` suit la reprise des erreurs. `subscribers.log` indique le nombre de chaînes disposant d’un relevé.
- Une fois les processus arrêtés, `python -X utf8 index_archive.py` réindexe les relevés terminés. Les scripts ne sont pas une synchronisation permanente. Aucun achat ni déploiement n’est nécessaire pour la version locale.

## Sources et publication

Les identifiants proviennent notamment de [l’annuaire de Stéphane Debove](https://stephanedebove.net/annuaire), de [Médias francophones sur YouTube, Olivier Duprez](https://www.data.gouv.fr/datasets/medias-francophones-sur-youtube) (sélection du 22 décembre 2026, CC BY-SA) et de [Wikidata](https://www.wikidata.org/) (CC0). La langue est estimée pour les chaînes issues de Wikidata. Les vidéos indisponibles, masquées ou hors de l’onglet Vidéos ne sont pas garanties.

Le schéma `cloud/001_revuu.sql` est une préparation pour Supabase. Avant une ouverture publique, connecter l’authentification, isoler les données privées, raccorder les routes à PostgreSQL et mettre en place une source de métadonnées autorisée pour la diffusion, conformément aux [règles YouTube](https://developers.google.com/youtube/terms/developer-policies).
