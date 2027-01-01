<p align="center"><img src="_icons/icon.svg" width="112" alt=""></p>
<h1 align="center">DeskTube</h1>
<p align="center">YouTube et la musique sur votre ordinateur : avec des onglets et sans publicité.<br>Windows, Linux et macOS.</p>

<p align="center"><b><a href="https://github.com/Mourat/desktube-releases/releases/latest">Télécharger la dernière version</a></b></p>

<div align="center">

[English](README.md) · [Русский](README.ru.md) · **Français**

</div>

<p align="center"><img src="docs/images/video.jpg" width="100%" alt="Une vidéo en thème sombre, trois onglets en haut"></p>

## Fonctions

### Onglets

- Chaque vidéo dans son onglet, comme dans un navigateur. Une seule est lue à la fois.
- Après un redémarrage, les onglets sont toujours là et chaque vidéo attend à sa place.
- Les réglages s’ouvrent dans un nouvel onglet : la vidéo reste où elle est.

### Regarder

- Accueil, recherche, chaînes, playlists, commentaires et chapitres, disposés comme sur le site.
- Les Shorts avec le fil de votre compte.
- SponsorBlock saute les passages sponsorisés dans les vidéos. D’autres spectateurs les ont signalés.
- Aperçu d’une vidéo sous la souris, image dans l’image, thème clair et sombre.
- Un appui long sur une vidéo la prépare en arrière-plan. Elle démarre ensuite aussitôt.
- Les vidéos trop fortes ou trop faibles sont ramenées au même volume.

### Musique

- Albums, artistes, mix et ambiances dans un onglet à part. Pendant la lecture, vous continuez à naviguer dans les autres onglets.
- Un lecteur avec file d’attente, lecture aléatoire et répétition. Les touches multimédias et le panneau du système le commandent aussi.
- Un seul bouton pour passer de la pochette au clip entier.
- Vos playlists de musique sont conservées dans votre compte, communes au téléphone et au téléviseur.

### Votre compte

- Connexion par code : vos recommandations, abonnements, historique et playlists. Le programme ne voit pas votre mot de passe.
- J’aime, abonnements, commentaires et ajout aux playlists.
- Sans compte, les abonnements, l’historique et les playlists restent sur l’ordinateur.

### Voix off

- Voix off de Yandex : une vidéo dans une autre langue reçoit une voix en russe, en anglais ou en kazakh. Vous choisissez les deux langues sous la vidéo. Les voix naturelles n’existent qu’en russe. Le volume de la voix et celui de l’original se règlent séparément.
- S’il n’y a pas encore de traduction, le programme la commande. Une fois connecté à Yandex, vous avez aussi accès aux voix naturelles.

### Téléchargements

- Enregistrez une vidéo dans la qualité de votre choix, ou seulement le son.

## Captures d’écran

<p align="center">
  <img src="docs/images/home.jpg" width="49%" alt="L’accueil en thème clair">
  <img src="docs/images/shorts.jpg" width="49%" alt="Shorts">
  <img src="docs/images/music.jpg" width="49%" alt="Musique">
  <img src="docs/images/song.jpg" width="49%" alt="Le lecteur de musique avec la file d’attente">
</p>

<sub>Les vidéos, les chaînes et les chansons des captures sont inventées. Photos : [Unsplash](https://unsplash.com), via [Lorem Picsum](https://picsum.photos).</sub>

## Installation

Prenez le fichier de votre système sur la page de la [dernière version](https://github.com/Mourat/desktube-releases/releases/latest).

| Système | Fichier |
|---|---|
| Windows 10 et 11 | `DeskTube-*-windows-setup.exe` |
| Linux, toutes distributions | `DeskTube-*-linux.AppImage` |
| Ubuntu, Debian, Mint | `desktube_*_amd64.deb` |
| Mac avec puce Apple (M1 et suivantes) | `DeskTube-*-mac-apple-silicon.dmg` |
| Mac avec Intel | `DeskTube-*-mac-intel.dmg` |

Au premier lancement :

- **Windows.** Si un avertissement sur un éditeur inconnu s’affiche, cliquez sur « Informations complémentaires », puis sur « Exécuter quand même ».
- **Linux, AppImage.** Autorisez l’exécution dans les propriétés du fichier, puis ouvrez-le d’un double clic.
- **macOS.** Glissez le programme dans « Applications ». Si le système refuse de l’ouvrir, allez dans « Réglages Système », « Confidentialité et sécurité » et cliquez sur « Ouvrir quand même ».

## Mises à jour

Le programme cherche lui-même une nouvelle version, la télécharge en arrière-plan et l’installe à la fermeture, ou tout de suite avec le bouton de mise à jour. Le paquet `.deb` se met à jour uniquement avec le bouton : le système demande le mot de passe.

## Une famille, trois écrans

Les trois programmes ont la même base et se ressemblent : on s’y retrouve tout de suite.

| Programme | Pour |
|---|---|
| **DeskTube** (vous êtes ici) | Ordinateur : Windows, Linux, macOS |
| [**FonTube**](https://github.com/Mourat/fontube-releases/blob/main/README.fr.md) | Téléphone Android |
| [**TiviTube**](https://github.com/Mourat/tivitube-releases/blob/main/README.fr.md) | Téléviseur et boîtier sous Android TV ou Google TV |

## Compiler le code source

Il faut Node.js et pnpm. Chaque système ne crée que ses propres installateurs. Les fichiers se trouvent ensuite dans `build/`.

```bash
pnpm install
pnpm run pack
node _scripts/build.mjs x64
```

## Licence

DeskTube est basé sur [FreeTube](https://github.com/FreeTubeApp/FreeTube) et distribué sous licence [AGPL-3.0](LICENSE). Le code source se trouve dans ce dépôt. Le programme n’a aucun lien avec YouTube, Google ou Yandex.
