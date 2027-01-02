# Ascendance, version web

Jeu de combat au tour par tour, 4 contre 4, en three.js sans étape de construction. C'est le portage du jeu Unreal du même nom, pour téléphone et PC. Le but : le même jeu que sur PC, complet et soigné.

Site : https://ownubro.github.io/ascendance-web/ . GitHub Pages sert la branche `main`, à la racine. Une modif est en ligne 1 à 2 minutes après son arrivée sur `main`.

## Parler à la personne

- En français, réponses courtes, phrases simples, peu de parenthèses. Elle lit sur téléphone.
- Si elle pose une question, y répondre d'abord, avant de coder.
- Dire clairement ce qui n'a pas été testé. Ne jamais présenter comme fini quelque chose de moche ou d'inachevé.

## Faire une modif, de la demande au site

1. Lire le code touché, faire le plus petit changement complet.
2. Lancer tous les tests : `for f in *.test.mjs; do node $f || echo "ECHEC $f"; done`. Chacun doit sortir avec le code 0. `node --check fichier.js` pour la syntaxe.
3. Si un navigateur est disponible, regarder le résultat : `python3 -m http.server 8123`, puis `http://localhost:8123/?j=essai&petit`. `?j=nom` ouvre un profil d'essai, `&petit` force l'affichage téléphone, `&local` coupe le serveur, `&page=options` ouvre une page, `&tuto` lance le tutoriel. Taille de téléphone : 844×390.
4. Commit en français, sans ligne « Co-Authored-By ». Si `main` n'accepte pas l'envoi direct, ouvrir une pull request et dire à la personne : « appuie sur Merge dans GitHub, le site sera à jour 2 minutes après ». Sans cette étape, rien ne change sur le site : le lui rappeler.
5. Lui dire de recharger la page. Le navigateur peut garder l'ancienne version jusqu'à 10 minutes.

## Ce qu'il ne faut pas faire

- Ne pas changer l'équilibrage ni les règles de combat sans qu'elle le demande : elle fait l'équilibrage elle-même.
- Les règles doivent rester les mêmes que sur le jeu PC, dont le code C++ n'est **pas** dans ce dépôt. Si une demande change une règle, la faire ici, l'ajouter dans « À reporter sur PC » en bas de ce fichier, et le lui dire.
- Dépôt **public** : jamais de mot de passe, de clé secrète, ni d'information personnelle. `relais.json` contient une clé publiable, faite pour être publique : la laisser telle quelle, ne jamais la remplacer par une clé `secret` ou `service_role`.
- Ne pas supprimer ni remplacer `persos/`, `arenes/`, `fx/`, `sons/`, `portraits/` : ces fichiers viennent d'Unreal et de Blender, sur le PC, et ne peuvent pas être refaits ici.
- `partitions.js` et `matieres_fx.js` sont générés depuis le C++ : ne pas les modifier à la main.
- Beaucoup de lignes sont très longues : jamais de commentaire `//` au milieu d'une ligne, utiliser `/* */`.
- Le sol est un simple cercle de la couleur de l'élément. Pas de lave, de vagues ni de sceau : c'est son choix.
- Ne jamais charger les 48 modèles lourds dans une même page.
- Tout texte venu d'un autre joueur, pseudo ou classement, passe par `esc()`.

## Où est quoi

| Fichier | Rôle |
|---|---|
| `data.json` | Les 67 persos : stats, sorts, passifs, textes |
| `regles.js` | Toutes les règles de combat et l'IA, sans affichage |
| `chateau.js`, `expedition.js`, `draft.js`, `tutoriel.js` | Les modes de jeu |
| `profil.js` | Gemmes, tickets, invocations, niveaux, missions |
| `compte.js` | Comptes, sauvegarde en ligne, classement |
| `maitre.js`, `juge.js`, `juge.json`, `cerveau.js`, `ia_maitre.js` | L'IA maître : recherche, réseau appris, ouvriers |
| `reseau.js` | PvP par code |
| `jeu.js` | Relie tout, démarre le jeu |
| `hub.js`, `page_draft.js`, `ui.js`, `style.css` | Menus |
| `hud.js`, `combat.css` | Écran de combat |
| `combat.js`, `scene.js`, `persos3d.js`, `themes.js`, `vitrine.js`, `film.js` | La 3D : combat, décor, persos, invocation |
| `effets.js`, `effets_jeu.js`, `moteur_fx.js`, `son.js` | Effets et sons |
| `joker_fx.js`, `quatre_fx.js` | Armes et effets de Joker, puis de Zahir, Ottilie, Achéron et Nyx : écrits à la main, modifiables |
| `quatorze_fx.js` | Armes, effets et signes durables des quatorze, d'Anton à Jett : écrit à la main, modifiable |
| `banc.js` | Essais dans la console : `await import('./banc.js')`, puis `banc.lancer(equipe, equipe)`, `banc.tout(noms)` |

## IA maître et reprise, ajoutées le 2027-01-01

- Le niveau MAÎTRE est **caché aux autres joueurs, c'est la volonté de la personne**. Il ne s'ouvre que par un lien avec un code, gardé sur son PC : `ui.js` ne contient que son empreinte. Ne jamais écrire le code dans le dépôt, ne pas ouvrir le niveau à tous sans qu'elle le demande.
- `juge.json` est appris sur le PC : il ne peut pas être refait ici. Après un changement d'équilibrage, l'IA reste jouable mais doit être réentraînée sur le PC : le dire à la personne.
- Recharger la page reprend le menu, le combat, la draft ou l'écran de fin. Le combat est rejoué depuis sa graine et ses coups : `garderPlace`, `reprendrePlace` et `refaire` dans `jeu.js`. Tout le hasard d'un combat doit donc passer par `E.rng`. Les récompenses ne se donnent qu'une fois, grâce à `M.paye`.
- Un nouveau fichier `.js` doit être ajouté à la liste de `index.html`, sinon `fichiers.test.mjs` échoue.

## Règles du sol, décidées le 2026-12-30

Un seul élément au sol, partagé par les deux équipes. Un sort offensif réagit avec lui puis pose le sien. L'attaque simple n'y touche pas.

- Même élément que le sol : pas de réaction, le sol se vide.
- Vapeur, Feu et Eau : la prochaine attaque contre l'équipe fait moitié moins de dégâts. Ne plus proposer de réaction qui annule un tour adverse.
- Amplificateur : +60 % si le sol est vide. Fission : +80 % s'il y a un élément, l'avale, ne réagit pas. Détonation : sa réaction est 50 % plus forte. Verrou, de Sybille et d'Edvard : l'élément ne bouge plus pendant 2 tours, les réactions marchent toujours.

En PvP, deux joueurs doivent avoir exactement les mêmes `regles.js` et `data.json`. Après un changement, les deux rechargent la page.

## Comptes et serveur

Supabase, commun avec le jeu PC : mêmes pseudos et mots de passe, mais la partie web est dans la table `profils_web`, jamais dans `profils`, qui est celle du PC. Chaque joueur n'accède qu'à ses lignes. Les tests utilisent `faux_serveur.mjs` : ne pas créer de compte sur le vrai serveur pour un essai.

Claude n'a pas d'accès administrateur. Pour donner des gemmes, la personne colle ceci dans Supabase, SQL Editor, en mettant le bon pseudo et le bon nombre :

```sql
update public.profils_web
set quand = t.q,
    sauvegarde = sauvegarde || jsonb_build_object('gemmes', (sauvegarde->>'gemmes')::int + 50000, 'quand', t.q)
from (select (extract(epoch from now()) * 1000)::bigint as q) t
where lower(pseudo) = lower('TON_PSEUDO')
returning pseudo, sauvegarde->>'gemmes' as gemmes;
```

Puis elle recharge le jeu. Pour les tickets, remplacer `gemmes` par `tickets` partout.

## À reporter sur PC

- Provocation de Garran, Nereus et Brannok : elle tient jusqu'au prochain tour du provocateur, même si un ennemi joue plusieurs fois avant. Avant, chaque ennemi n'était forcé que pendant un seul de ses tours. Décidé le 2027-01-01.
- PV de base des 49 persos resserrés de moitié autour de 7 757 : nouveau = 7 757 + (ancien - 7 757) / 2, arrondi à 10. Garran 10 210, Joker 8 750, Zephyrine 6 050. Les valeurs exactes sont dans `data.json`. Décidé le 2027-01-01.
- Aurelle, Grâce Intacte : +50 % à PV pleins au lieu de +100 %. Elle commence le combat avec le bonus complet et tous ses PV, 9 285 sur 9 285, et le bonus baisse à chaque coup reçu. La part de PV se compte sur ses PV max avec le bonus complet : `partPV` et `gracier` dans `regles.js`. Décidé le 2027-01-01.
- Aurelle, Grâce Intacte : plus de bonus de Vitesse. Il reste +50 % d'Attaque, de Défense et de PV max à PV pleins. Décidé le 2027-01-02.
- Calixte : Tourner le barillet amène la prochaine balle spéciale, perçante ou fatale, au lieu de sauter une seule balle, recharge 3 au lieu de 2. Vider le barillet : la fatale tire à puissance 10 au lieu de 4, 35 PC au lieu de 45, recharge 4 au lieu de 5. Décidé le 2027-01-02.
- Les 49 persos sont jouables et sortent dans les bannières. Doublons des 24 nouveaux : +10 % du bonus par doublon, les malus ne bougent pas, et le plafond de Brannok reste à 6 %. Les doublons n'ont pas encore d'effet sur Azar, Suiren, Castor, Edvard, Vesta, Anselme et Brannok : la personne doit choisir. Décidé le 2027-01-01.
- Sylas, puissance de ses attaques : Élémentaire 10 devient 15, Zone 5 devient 7, Morsure 10 devient 18. Son Attaque et son passif ne changent pas. La Morsure apprise par un autre perso en Expédition reste à 10. Décidé le 2027-01-01.
- Surcharge, de Zephyrine, Aurelle, Cyrus et Marlo : +1,25 % de dégâts par PC dépensé au-delà du coût, au lieu de +1 %. Décidé le 2027-01-01.
- Lien, de Brannok : il tient jusqu'au prochain tour du lanceur, ou sa mort, comme la provocation. Avant, il ne durait que pendant le tour du perso suivant. Décidé le 2027-01-01.
- Lien : il partage aussi les dégâts des réactions, Explosion et Électrocution. Décidé le 2027-01-01.
- Duel, de Scarlet : pendant le duel, ni elle ni l'adversaire ne peuvent lancer d'attaque de zone, et le sort pose une flamme, soit un coup de plus compté pour son passif. Décidé le 2027-01-01.
- Nereus : son passif réduit de 12 % par coup reçu au lieu de 7 %, toujours 60 % au maximum. Pendant Abri, il subit 30 % de dégâts en moins. Décidé le 2027-01-01.
- Coup de grâce : les dégâts x4,5 demandent moins de 20 % des PV de la cible, au lieu de 25 %. Décidé le 2027-01-01.
- Lien, de Brannok : recharge de 4 au lieu de 5. Décidé le 2027-01-01.
- Suiren : Distorsion remplacée par Courant contraire, 35 PC, recharge 5, aucun dégât. Échange la jauge d'un ennemi avec celle de l'allié, hors Suiren, qui a la plus basse. Sans effet si l'ennemi a une jauge encore plus basse. Distorsion appartient maintenant à Zahir. Décidé le 2027-01-01.
- Castor : Hausse d'Attaque remplacée par Gémellité, 40 PC, recharge 4. Relance le dernier sort d'attaque spécial d'un allié avec l'Attaque et l'élément de Castor. Sorts non copiables : `INCOPIABLES` dans `regles.js`. Décidé le 2027-01-01.
- Coraline : Coup de grâce remplacé par À l'abordage, puissance 7, 40 PC, recharge 5. Chaque allié en vie frappe ensuite la cible, puissance 7, avec son Attaque et son passif, sans toucher au sol. Décidé le 2027-01-01.
- Taran : Rites des morts remplacé par Appel des ancêtres, puissance 10, 30 PC, recharge 2. Chaque allié mort frappe ensuite la cible, puissance 12, avec son Attaque et son passif. Décidé le 2027-01-01.
- Yukino : Frappe miroir remplacée par Équilibre, 40 PC, recharge 5, aucun dégât. Elle et la cible passent à la moyenne de leurs pourcentages de PV. Ignore les boucliers, sans effet sur un boss. Décidé le 2027-01-01.
- Quatre nouveaux SSR, absents du jeu PC, décidés le 2027-01-01. Les chiffres exacts sont dans `data.json`. Ils ne sortent pas dans les étages du Château, comme Joker, pour que les étages restent ceux du PC.
  - Zahir, contrôle Feu. Monde à l'envers : le combat commence sous Distorsion, 10 tours, et les alliés qu'elle accélère font +20 % de dégâts. Distorsion, 40 PC, recharge 5, retourne aussi les jauges. Vol de temps, puissance 10, 25 PC, recharge 2 : sous Distorsion, prend 30 points de jauge et les donne à l'allié le plus près de jouer.
  - Ottilie, soutien Foudre. Maîtresse des heures : elle joue tous les 10 tours de combat, compteur affiché en haut. Retour en arrière, 40 PC, recharge 5. Arrêt du temps, 35 PC, recharge 3 : la réaction du sort passe d'abord, puis la cible est figée et rien ne la touche.
  - Achéron, soutien Eau. Péage : à chaque mort, +20 % de PV et d'Attaque. Dernière traversée, 50 PC : il meurt et ramène un allié à 30 % de ses PV. La barque, 25 PC, recharge 3 : cache un allié et le soigne de 12 %.
  - Nyx, attaquante Feu et Glace. Éclipse : elle change d'élément à chaque tour. Crépuscule, puissance 7 deux fois, 35 PC, recharge 3. Couronne, puissance 12, 25 PC, recharge 2 : +50 % en Feu, soin de la moitié des dégâts en Glace.
- Quatorze nouveaux SSR, absents du jeu PC, décidés le 2027-01-02. Ils ne sortent pas dans les étages du Château. Textes et chiffres exacts : `data.json`. Aucun équilibrage n'a été fait après la validation des kits. Doublons : +10 % du chiffre du passif par doublon, sans effet sur Colombe, Celsia et Ondine, dont le passif n'a pas de chiffre.
  - Anton, tank Foudre. L'ardoise : Anton ne subit pas tout de suite 50 % de chaque coup : cette part s'inscrit sur son ardoise. À la fin de chacun de ses tours, il perd la moitié de son ardoise en PV, puis elle est effacée. Elle peut le tuer. C'est ma tournée, 25 PC, recharge 3 : Jusqu'à son prochain tour, la moitié des dégâts que subissent ses alliés va sur l'ardoise d'Anton. Passer l'ardoise, 30 PC, recharge 2 : Donne toute son ardoise à un ennemi, qui la perd en entier en PV à la fin de son tour.
  - Colombe, contrôle Glace. La marionnette : Le dernier ennemi que Colombe a touché devient sa marionnette. Elle n'en a qu'une à la fois. Ficelles, puissance 16, 25 PC, recharge 2 : La marionnette frappe un autre ennemi de ton choix, avec sa propre Attaque. Le sol ne change pas. Fil rouge, puissance 8, 25 PC, recharge 3 : Inflige des dégâts à un autre ennemi et l'attache à la marionnette jusqu'au prochain tour de Colombe : quand l'un subit une attaque, l'autre perd 60 % de ces dégâts. La marionnette reste la même.
  - Calixte, attaquant Feu. Le barillet : Six balles, toujours dans le même ordre : normale, normale, perçante, normale, normale, fatale. Chaque attaque tire la suivante. La perçante ignore la Défense, la fatale inflige +150 % de dégâts. Tourner le barillet, 10 PC, recharge 3 : Amène la prochaine balle spéciale, perçante ou fatale, et rejoue aussitôt. Cette balle inflige +30 % de dégâts. Vider le barillet, puissance 4, 35 PC, recharge 4 : Tire d'un coup toutes les balles qui restent sur un ennemi, puis recharge. La fatale garde la puissance 10.
  - Thalia, attaquant Eau. Débordement : Quand Thalia met un ennemi K.-O., 100 % des dégâts en trop partent sur l'ennemi le plus blessé, et ainsi de suite. Marée basse, 20 PC, recharge 2 : Retire à un ennemi 30 % de ses PV actuels. Un boss perd 5 %. Raz-de-marée, puissance 22, 40 PC, recharge 3 : Inflige des dégâts très élevés à un ennemi.
  - Celsia, soutien Feu. Les fioles : Chaque réaction du combat, des deux équipes, remplit une fiole de Celsia. Elle en garde 2 : la plus ancienne laisse sa place. Lancer, puissance 9, 25 PC, recharge 1 : Inflige des dégâts à un ennemi et casse toutes les fioles sur lui : chacune refait sa réaction. Le sol ne change pas. Boire, 20 PC, recharge 2 : Vide la dernière fiole remplie : un allié récupère 25 % de ses PV.
  - Nivia, soutien Glace. Perce-neige : Chaque membre de l'équipe porte une fleur. Elle pousse d'un niveau à chacun de ses tours, 3 au maximum. Un coup direct lui en enlève un, pas les attaques de zone. Au niveau 3, il inflige +25 % de dégâts. Cueillir, 20 PC, recharge 1 : Cueille la fleur d'un allié : il récupère 15 % de ses PV par niveau. La fleur repart de zéro. Redoux, 35 PC, recharge 4 : Toutes les fleurs de l'équipe gagnent un niveau.
  - Aliénor, soutien Feu. Testament : Le dernier allié couronné est son héritier : tant qu'Aliénor est en vie, il a +15 % d'Attaque. Quand elle meurt, il reçoit 60 % de l'Attaque, de la Défense et de la Vitesse d'Aliénor pour tout le combat. Une seule fois par combat. Couronner, 20 PC, recharge 2 : Un allié devient l'héritier et reçoit un bouclier de 20 % de ses PV pendant 2 tours. Dernières volontés, puissance 10, 25 PC, recharge 2 : Inflige des dégâts à un ennemi : +1 % pour chaque 1 % de PV qui manque à Aliénor.
  - Cassandre, contrôle Glace. Je l'avais dit : Chaque fois qu'une de ses annonces se réalise, toute son équipe gagne 20 points de jauge d'action. Prophétie, 20 PC, recharge 2 : Annonce qu'un allié va être attaqué. Le premier coup qu'il reçoit avant le prochain tour de Cassandre fait moitié moins de dégâts, et l'annonce se réalise. Malheur, puissance 8, 25 PC, recharge 3 : Inflige des dégâts à un ennemi et lui annonce un malheur. S'il attaque à son prochain tour, il subit la moitié des dégâts qu'il fait, et l'annonce se réalise.
  - Lian, attaquant Eau. Kata : Les sorts de Lian ne coûtent rien. Chaque action différente allume une étoile, refaire une action déjà faite les éteint toutes. Avec 4 étoiles, sa prochaine attaque inflige +200 % de dégâts, puis tout s'éteint. Paume du dragon, puissance 14, 0 PC, recharge 1 : Inflige des dégâts élevés à un ennemi. Balayage, puissance 9, 0 PC, recharge 1 : Inflige des dégâts à un ennemi et lui retire 15 points de jauge d'action.
  - Sigrid, tank Glace. Armure de givre : Au début de chacun de ses tours, Sigrid gagne un bouclier de 7 % de ses PV. Il s'ajoute au précédent, jusqu'à 25 %. Muraille, 35 PC, recharge 4 : Toute l'équipe reçoit un bouclier de 10 % de ses PV pendant 3 tours. Éclats, 25 PC, recharge 2 : Brise tous les boucliers de l'équipe : un ennemi perd le total en PV, sans compter sa Défense, 40 % de ses PV au maximum.
  - Nadja, contrôle Foudre. Commission : Quand un ennemi reçoit un bonus d'Attaque, de Défense ou de Vitesse, Nadja en prend 50 % pour elle, pendant la même durée. L'ennemi garde le sien. Troc, puissance 8, 25 PC, recharge 3 : Prend le bouclier et les bonus de statistiques d'un ennemi et les donne à l'allié qui joue le prochain. L'ennemi reçoit les malus de cet allié. Inflige ensuite des dégâts. Racket, puissance 9, 20 PC, recharge 2 : Inflige des dégâts à un ennemi et lui vole 20 % d'Attaque pendant 2 tours, pour l'allié qui joue le prochain.
  - Ondine, contrôle Eau. Éclaboussure : Celui qui casse une bulle d'Ondine est trempé pendant 2 tours : la prochaine attaque Foudre qu'il subit déclenche une Électrocution. Bulle, 30 PC, recharge 5 : Enferme un ennemi dans une bulle de 2000 PV, pendant 2 de ses tours au maximum. Il ne peut frapper que sa bulle, et la bulle prend tous les coups à sa place. Ses alliés peuvent la casser. Sans effet sur un boss. Tourbillon, puissance 9, 20 PC, recharge 2 : Inflige des dégâts à un ennemi et lui retire 15 points de jauge d'action, 30 s'il est trempé.
  - Bjorn, tank Glace. Ne réveillez pas l'ours : Une attaque directe réveille Bjorn quand il hiberne : il frappe aussitôt le coupable avec +100 % de dégâts. Les attaques de zone ne le réveillent pas. Hibernation, 30 PC, recharge 4 : Bjorn dort pendant 2 de ses tours. Il subit 50 % de dégâts en moins et récupère 15 % de ses PV à chacun de ces tours. Tanière, 25 PC, recharge 3 : Jusqu'à son prochain tour, les ennemis ne peuvent plus viser ses alliés à moins de 40 % de leurs PV. Les attaques de zone les touchent quand même.
  - Jett, soutien Foudre. Ambiance : Chaque réaction de son équipe monte l'Ambiance d'un cran, 5 au maximum. Toutes les 2 réactions des ennemis, elle perd un cran. Chaque cran donne +4 % de dégâts à toute l'équipe. Bis !, 35 PC, recharge 4 : Un allié refait tout de suite sa dernière attaque, sur la même cible, à 70 % de ses dégâts. Elle ne lui coûte rien et touche le sol. Solo, puissance 9, 20 PC, recharge 2 : Inflige des dégâts à un ennemi : +15 % par cran d'Ambiance.
