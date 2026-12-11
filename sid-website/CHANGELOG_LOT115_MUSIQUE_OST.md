# Lot 115 — Musique : bandes originales et morceaux du membre

Aucune migration.

## Cinq morceaux tendus, façon bande originale (quatorze en tout)

| Morceau | Style |
| --- | --- |
| Infiltration | pulsation sourde, chœur, cuivres graves, ré mineur, 96 bpm |
| Néon | synthwave nocturne, arpèges, supersaw, grosse caisse, la mineur, 104 bpm |
| Compte à rebours | minuterie, cordes coupées, montées, mi mineur, 126 bpm |
| Dernier assaut | bataille : tambours, cordes au galop, chœur, ré mineur, 144 bpm |
| Chambre forte | lent et lourd : battements, cuivres saturés, do mineur, 70 bpm |

Compositions originales calculées par `scripts/musique` (nouveaux sons :
chœur à voyelles, « braam » de cuivres, supersaw, synthé pincé, caisse claire
années 80, montées, impacts, battement de cœur, enclume, pompe de
compression). Domaine public (CC0).

Les morceaux sont rangés par genre : Ambiances, Tension façon bande originale,
Jeux, Fêtes (réglages et liste du lecteur).

## Nouvel endroit : Missions et carte

Les pages Missions et Carte du monde ont leur morceau (Infiltration par
défaut), réglable comme les autres endroits.

## Tes morceaux (fichiers de l'appareil)

Réglages → Son → Tes morceaux : ajouter des fichiers audio (bouton ou
glisser-déposer ; MP3, OGG, M4A, WAV, FLAC ; 40 Mo et 30 fichiers au plus).

- Gardés dans le navigateur (IndexedDB), lus sur place : rien n'est envoyé au
  site.
- Ils se choisissent comme les morceaux du site : par endroit, toujours le
  même, ou dans la sélection (où ils passent une fois chacun).
- « Effacer » en deux temps ; un fichier effacé ou illisible est remplacé par
  le morceau de l'endroit.

### NCS (ncs.io)

Les conditions de NoCopyrightSounds autorisent leurs morceaux dans les vidéos
et les streams, pas la mise en ligne de la musique elle-même ni son usage sur
un site ou dans un jeu sans licence (ncs.io/licensing). Le site n'héberge donc
aucun morceau NCS : la carte « Tes morceaux » renvoie vers ncs.io, et chacun
peut y télécharger des morceaux puis les ajouter pour sa propre écoute.

## Vérifié

- Niveaux et coutures des nouvelles boucles.
- Navigateur : morceau des missions, extraits des cinq morceaux, ajout d'un
  fichier (et refus d'un fichier qui n'est pas du son), aucun envoi réseau,
  choix gardé après rechargement, sélection qui passe du fichier à Néon,
  effacement (y compris en pleine écoute), repli si le fichier a disparu.
- Rien hors de l'écran à 360 px, texte normal et très grand, avec un nom de
  fichier très long.
- Tests d'affichage `/dashboard`, `/dashboard/settings`, `/dashboard/quests`
  (le contraste de `/dashboard/quests` signale « Rapport », antérieur à ce
  lot), build, fichiers communs, secrets.
