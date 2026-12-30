# Kshitiz Kumar Tirkey: portfolio

Plain HTML, CSS and JavaScript. There is nothing to install or build. Open `index.html` to preview it.

## Put it on GitHub Pages
1. Create a new public repository on GitHub.
2. Choose **Add file > Upload files** and drag in everything inside this folder (not the folder itself). Commit. GitHub's upload page takes files up to 25 MB, and every file here is smaller. It also takes fewer than 100 files at a time. This folder has 95, so it goes up in one go. If you add enough to pass that, upload the `images` folder first, commit, then upload the rest.
3. Open **Settings > Pages**. Under "Build and deployment", choose **Deploy from a branch**, then branch `main` and folder `/ (root)`. Save.
4. After a minute or two, the address appears on that same page.

## Swap in your content
Replace a file with your own, keep the same name, and it appears on the site. Pictures are WebP to load fast. [Squoosh](https://squoosh.app) turns a JPG or PNG into WebP for free.

| What | Files | Suggested size |
| --- | --- | --- |
| Home page squares | `images/cover-visual.webp`, `cover-video.webp`, `cover-uiux.webp`, `cover-photography.webp` | 1000 x 1000 |
| Visual thumbnails | `images/visual-1.webp` to `visual-3.webp` | 1200 x 1500 |
| Video thumbnails | `images/video-1.webp` to `video-3.webp` | 1200 x 1600 |
| UI / UX thumbnails | `images/uiux-1.webp` to `uiux-3.webp` | 1600 x 1200 |
| Photos | `images/photos/photo-01.webp` to `photo-21.webp`, most with a `-small.webp` for the page | A replacement needs the same shape as the photo it replaces, or its row will look uneven |
| Posters | `images/posters/poster-01.webp` to `poster-08.webp` | A replacement needs the same shape as the poster it replaces, or its row will look uneven |
| Hero background | `images/hero-background.avif`, `hero-background-phone.avif` (the middle part, for phones), `hero-background.jpg` (for older browsers) | Replace all three together |
| Music | `audio/music.mp3` | MP3, about 128 kbps |
| Stickers | `images/stickers/` | Transparent WebP, 480 px on the long side, same shape as the one it replaces |
| About | `images/about-portrait.webp`, `images/about-bob.avif` and `about-bob.webp` (the same animation, the second for older browsers), `images/about-bob-still.webp` (shown to visitors who turn motion off) | 1000 x 1000, square |
| Project PDFs | `projects/beverage-packaging-design.pdf`, `brochure-design.pdf`, `air-atlas.pdf`, `revogue.pdf`, `voyage.pdf` | Under 25 MB each |
| Videos | `videos/promotional-motion-reel.mp4`, `motion-poster.mp4`, `introductory-reel.mp4` | MP4 (H.264), under 25 MB each |

**Text:** the About text and lists are in `index.html`. Project titles and descriptions are in each project page. The email and social links are in the footer of all six pages.

**Head illustrations:** in a project page, replace the `<span ...></span>` inside `head-art` with `<img src="images/your-file.png" alt="">`.

The font is Archivo, included under the SIL Open Font License (`fonts/OFL.txt`).

**Music:** the song keeps playing between pages on the live site. If you open the files straight from a folder on your computer, the browser reloads each page, so you hear a short gap there.

**Scripts:** everything runs from `js/site.js`: page changes, music, stickers, then the rest.
