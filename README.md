# Bagas Aditia — Portfolio

Website portofolio statis milik **Bagas Aditia**, Full-Stack Software Engineer yang berbasis di Trenggalek — membangun sistem rumah sakit (SIMRS & EMR) serta integrasinya dengan API BPJS dan SatuSehat.

Live: [bgsaditiya.github.io/portfolio](https://bgsaditiya.github.io/portfolio/)

![Social Share Preview](assets/og-preview.png)

---

## Sistem Desain ([docs/DESIGN.md](docs/DESIGN.md))

Mengusung palet **warm dark** dengan **satu warna aksen pink** dan pendekatan zero-build (HTML5, CSS3, Vanilla JS).

### 1. Palet Warna

Satu tema gelap (`color-scheme: dark`). Nama token `--paper` / `--ink` dipertahankan, nilainya sekarang dari ramp gelap.

| Peran | Token | Nilai |
|---|---|---|
| Page | `--paper` | `#161513` |
| Card | `--paper-card` | `#1c1a18` |
| Raised | `--paper-raised` | `#262421` |
| Band gelap / terminal | `--night` | `#12110f` |
| Primary text | `--ink` | `#efe9de` (15.1:1) |
| Secondary text | `--ink-2` | `#aaa398` (7.3:1) |
| Muted text | `--ink-3` | `#968f84` (5.7:1) |
| Hairline | `--line` | `#efe9de` 8% |
| Accent (isi tombol, garis, titik) | `--accent` | `#e11d74`, teks putih 4.54:1 |
| Accent hover | `--accent-strong` | `#c2185f` |
| Teks pink | `--accent-ink` | `#f0609e` (5.97:1) |
| Positive / Error | — | `#4cc38a` / `#e5484d` |

### 2. Tipografi (Self-Hosted)

Seluruh font di-host lokal di `assets/fonts/` tanpa request CDN pihak ketiga:

- **UI & Display**: `Bricolage Grotesque` (variable font, `opsz 12..96`, `wdth 75..100`, `wght 400..800`)
- **Timestamp, Meta & Terminal**: `JetBrains Mono` (`400`, `500`)

---

## Fitur Utama

- **Alur Storytelling Swiss**: Halaman disusun sebagai bab bernomor (`00 Intro` → `01 Problem` → `02 Journey` → `03 Solution` → `04 Next step`) dengan header section di grid 12 kolom dan garis tipis. Header menampilkan bab yang sedang dibaca dan progress baca; link nav aktif ditandai `aria-current`.
- **Monitor Gaming 3D di Hero**: Dengan WebGL (semua ukuran layar; ukuran teks layar menyesuaikan lebar panel), jendela mIRC tampil di monitor gaming slim 16:9 (panel melengkung, bezel tipis, stand V, aksen pink) yang miring mengikuti kursor. Log DOM tetap jadi sumber data (`aria-live`) dan input tetap field asli di bawah monitor.
- **Hero & Maskot Interaktif**: Jendela terminal mIRC live dengan maskot SVG yang mengikuti posisi kursor dan bereaksi saat diklik (perubahan ekspresi, gelembung teks, dan confetti burst).
- **Selected Work & Before/After Slider (`#craft`)**: Showcase proyek dengan slider perbandingan interaktif (*Wireframe/Raw* ↔ *Final UI*).
- **Logo Halftone (`#craft`)**: Huruf "b" 3D dengan shader halftone dua warna (titik tinta + pink) seperti cetakan riso.
- **Origin Story & Live Clock (`#about`)**: Jam lokal Trenggalek real-time (`WIB` / `Asia/Jakarta`) dan daftar *"Currently tinkering with"*.
- **Peta Integrasi 3D (`#about`)**: Graf three.js low-poly (SIMRS, EMR, Mobile, BPJS, SatuSehat) dengan paket request/response tersimulasi dan request log bergaya terminal. Label node berupa tombol yang bisa difokus; lazy-load saat mendekati viewport, berhenti saat di luar layar, statis untuk `prefers-reduced-motion`, dan jatuh ke daftar koneksi biasa tanpa JS/WebGL.
- **Career Log (`#experience`) & Quick FAQ (`#contact`)**: Accordion `<details>` dengan transisi halus dan metadata monospace.
- **Diorama Meja (`#closing`)**: Setup komputer minimalis modern dilihat dari depan (meja oak berkaki besi tipis, monitor flat, keyboard putih low-profile). Monitor, tanaman, jam meja digital (waktu WIB live), dan mug menjadi link ke Selected work, Origin story, Career log, dan Contact.
- **Retro mIRC Easter Egg**: Klik badge atau ketik `/mirc` untuk membuka `<dialog>` interaktif dengan perintah (`/help`, `/stack`, `/slap`, `/pink`, `/clear`, `/quit`).
- **Aksesibel & Patuh `prefers-reduced-motion`**: Skip link, inline Lucide SVG sprite, validasi form aksesibel, tombol salin email, dan social preview (`assets/og-preview.png` 1200×630).

---

## Struktur Proyek

```text
.
├── index.html          # Halaman utama & inline SVG sprite
├── assets/
│   ├── styles.css      # Design tokens & layout responsive
│   ├── main.js         # Interaktivitas (maskot, slider, jam WIB, mIRC dialog, form)
│   ├── three-boot.js       # Helper bersama: cek WebGL, lazy-load, loop saat terlihat
│   ├── hero-monitor.js     # Monitor gaming 3D di hero
│   ├── halftone-logo.js    # Logo "b" halftone di #craft
│   ├── integration-map.js  # Peta integrasi 3D di #about
│   ├── desk-diorama.js     # Diorama meja di #closing
│   ├── vendor/
│   │   └── three.site.min.js  # Subset three.js r187 (tree-shaken, MIT), dipakai bersama
│   ├── og-preview.png  # Gambar preview Open Graph (1200×630)
│   └── fonts/          # Bricolage Grotesque & JetBrains Mono (.woff2)
├── docs/
│   └── DESIGN.md       # Spesifikasi sistem desain
└── .github/workflows/
    └── deploy.yml      # Auto-deploy ke GitHub Pages
```

---

## Menjalankan Secara Lokal

Karena situs ini statis tanpa tahap build, cukup jalankan server HTTP lokal dari root repositori:

```bash
# Python 3
python3 -m http.server 3000

# Atau Node.js
npx serve .
```

Buka `http://localhost:3000` di browser.

---

## Deploy ke GitHub Pages

Workflow sudah tersedia di [.github/workflows/deploy.yml](.github/workflows/deploy.yml) dan otomatis berjalan setiap ada push ke branch `main` atau `master`:

1. Buka **Settings** > **Pages** pada repositori GitHub.
2. Pada **Build and deployment** > **Source**, pilih **GitHub Actions**.
3. Push perubahan ke `main` untuk memicu deploy otomatis.

---

## Memperbarui Bundle three.js

`assets/vendor/three.site.min.js` berisi hanya kelas three.js yang dipakai modul 3D di `assets/`, dibundel sekali dengan esbuild (bukan build step situs). Jika menambah kelas baru, bundel ulang; daftar export bisa diambil langsung dari kode:

```bash
npm pack three@0.187.0 && tar xzf three-0.187.0.tgz
EXPORTS=$(grep -ohE "THREE\.[A-Z][A-Za-z0-9]+" path/to/repo/assets/*.js | sed 's/THREE\.//' | sort -u | paste -sd, -)
echo "export { $EXPORTS } from './package/build/three.module.js';" > entry.js
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three.site.min.js
```
