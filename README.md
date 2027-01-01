<p align="center"><img src="_icons/icon.svg" width="112" alt=""></p>
<h1 align="center">DeskTube</h1>
<p align="center">YouTube and music on your computer: with tabs, without advertising.<br>Windows, Linux and macOS.</p>

<p align="center"><b><a href="https://github.com/Mourat/desktube-releases/releases/latest">Download the latest version</a></b></p>

<div align="center">

**English** · [Русский](README.ru.md) · [Français](README.fr.md)

</div>

<p align="center"><img src="docs/images/video.jpg" width="100%" alt="A video in the dark theme, three tabs above"></p>

## What it can do

### Tabs

- Every video in its own tab, as in a browser. Only one of them plays at a time.
- The tabs are there again after a restart, and each video waits at its place.
- Settings open in a new tab, so the video stays where it is.

### Watching

- Home, search, channels, playlists, comments and chapters, laid out as on the site.
- Shorts with the feed of your account.
- SponsorBlock skips the sponsor parts inside videos. Other viewers have marked them.
- Preview of a video under the mouse, picture-in-picture, light and dark theme.
- A long press on a video prepares it in the background. It then starts at once.
- Loud and quiet videos are brought to one volume.

### Music

- Albums, artists, mixes and moods in a tab of its own. You can go on browsing in the other tabs while it plays.
- A player with a queue, shuffle and repeat. The media keys and the system panel control it too.
- Switch from the cover to the whole music video with one button.
- Your own playlists of music are kept in your account, shared with the phone and the TV.

### Your account

- Sign in with a code: your recommendations, subscriptions, history and playlists. The program does not see your password.
- Like, subscribe, write comments and save to playlists.
- Without an account, subscriptions, history and playlists are kept on the computer.

### Voice-over

- Yandex voice-over: a video in another language gets a voice in Russian, English or Kazakh. You choose both languages under the video. Live voices exist only in Russian. The volume of the voice and of the original can be set separately.
- If there is no translation yet, the program orders one. Signed in to Yandex, you can also get the live voices.

### Downloads

- Save a video in the quality you choose, or only its sound.

## Screenshots

<p align="center">
  <img src="docs/images/home.jpg" width="49%" alt="Home in the light theme">
  <img src="docs/images/shorts.jpg" width="49%" alt="Shorts">
  <img src="docs/images/music.jpg" width="49%" alt="Music">
  <img src="docs/images/song.jpg" width="49%" alt="The music player with the queue">
</p>

<sub>The videos, channels and songs in the pictures are made up. Photos: [Unsplash](https://unsplash.com), through [Lorem Picsum](https://picsum.photos).</sub>

## Installation

Take the file for your system from the [latest release](https://github.com/Mourat/desktube-releases/releases/latest).

| System | File |
|---|---|
| Windows 10 and 11 | `DeskTube-*-windows-setup.exe` |
| Linux, any | `DeskTube-*-linux.AppImage` |
| Ubuntu, Debian, Mint | `desktube_*_amd64.deb` |
| Mac with Apple silicon (M1 and newer) | `DeskTube-*-mac-apple-silicon.dmg` |
| Mac with Intel | `DeskTube-*-mac-intel.dmg` |

At the first start:

- **Windows.** If a warning about an unknown publisher appears, press “More info”, then “Run anyway”.
- **Linux, AppImage.** Allow the file to run in its properties and open it with a double click.
- **macOS.** Drag the program to “Applications”. If the system does not open it, go to “System Settings”, “Privacy & Security” and press “Open Anyway”.

## Updates

The program looks for a new version by itself, downloads it in the background and installs it when you close it, or at once with the button “Update”. The `.deb` package is updated only with the button: the system asks for the password.

## One family, three screens

The three programs share the same core and look alike, so you know your way around at once.

| Program | For |
|---|---|
| **DeskTube** (you are here) | Computer: Windows, Linux, macOS |
| [**FonTube**](https://github.com/Mourat/fontube-releases/blob/main/README.md) | Android phone |
| [**TiviTube**](https://github.com/Mourat/tivitube-releases/blob/main/README.md) | TV and set-top box with Android TV or Google TV |

## Build from source

You need Node.js and pnpm. Each system builds the installers only for itself. The files appear in `build/`.

```bash
pnpm install
pnpm run pack
node _scripts/build.mjs x64
```

## Licence

DeskTube is based on [FreeTube](https://github.com/FreeTubeApp/FreeTube) and is distributed under the [AGPL-3.0](LICENSE) licence. The source code is in this repository. The program is not connected with YouTube, Google or Yandex.
