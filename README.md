# Bagas Aditia — Portfolio

Website portofolio statis milik **Bagas Aditia**, Full-Stack Software Engineer yang berbasis di Trenggalek. Ia membangun sistem rumah sakit (SIMRS & EMR) serta integrasinya dengan API BPJS dan SatuSehat.

Live: [bgsaditiya.github.io/portfolio](https://bgsaditiya.github.io/portfolio/)

---

## Konsep

Satu halaman gelap dengan tiga view WebGL yang dipindah lewat dock mengambang di bawah layar. Routing memakai hash (`#gallery`, `#projects`, `#about`); setiap view dibangun saat pertama dibuka dan menyimpan state-nya.

1. **Gallery (`#gallery`)**: Intro counter, 10 preview berputar dalam lingkaran, menyatu ke tengah, lalu meledak menjadi bola Fibonacci berisi 20 preview. Drag untuk memutar (dengan inersia), klik untuk zoom, klik lagi untuk overview, `Esc` untuk menutup.
2. **Projects (`#projects`)**: Grid WebGL 16:9 (3/2/1 kolom) dengan tepi atas-bawah layar yang membiaskan seperti lensa kaca, label frosted per tile, hover untuk memutar preview, dan lightbox saat diklik.
3. **About (`#about`)**: Sigil krom bergaya sacred geometry (star tetrahedron dari batang *bridges* di antara 8 node *systems*, garis horizon, poros, dua cincin giroskop, dial 72 tick, dan inti gelap dengan celah cahaya) yang muncul dengan efek liquid-glass dan mengikuti kursor, di atas headline serif. Teks berjalan horizontal tanpa ujung dan setiap baris menyingkir dari sigil seperti magnet. Klik sigil untuk ledakan lensa; sigil melambat dan meredup setelah 30 detik tanpa input.

Semua preview adalah animasi canvas prosedural (form EMR, antrean, peta GPS, FHIR JSON, grafik lab, terminal, dan lainnya). Untuk memakai rekaman asli, tambahkan `video: 'path/ke/klip.mp4'` pada item di array `ITEMS` dalam `index.html`.

## Sistem Desain

| Token | Nilai | Peran |
|---|---|---|
| `--bg` | `#0c0c0d` | Halaman dan clear color semua WebGL |
| `--ink` | `#ededeb` | Teks utama |
| `--mute` | `#8a8a88` | Teks sekunder |
| `--pill` / `--pill-h` | `#1c1c1e` / `#262628` | Tombol kecil dan tag |
| `--line` | `#232325` | Garis pemisah |

- **Font**: Geist (sans, variabel 100–900) dan Newsreader (serif, 300–500, normal & italic), dimuat dari Google Fonts. Semua teks WebGL digambar ke canvas setelah `document.fonts.ready`.
- **Easing**: `cubic-bezier(.16, 1, .3, 1)` di CSS, `expo.out` untuk reveal teks di GSAP.
- **Reduced motion**: Transisi CSS mati, intro Gallery dilewati, tanpa auto-spin dan scramble, reveal About langsung, robot tidak melayang.

## Struktur Proyek

```text
.
├── index.html                 # Seluruh situs: markup, CSS, dan modul JS (3 view + router)
├── assets/                    # Gambar pratinjau dan screenshot
├── docs/DESIGN.md             # Catatan desain versi sebelumnya
├── .github/workflows/deploy.yml
└── .nojekyll
```

Dependensi runtime (dari CDN, tanpa build step):

- three.js `0.160.0` via import map dari jsDelivr.
- GSAP `3.12.5` dari cdnjs.

## Menjalankan Secara Lokal

Situs ini statis tanpa tahap build. Jalankan server HTTP lokal dari root repositori (ES module tidak jalan lewat `file://`):

```bash
python3 -m http.server 3000
```

Buka `http://localhost:3000` di browser.

## Deploy ke GitHub Pages

Workflow ada di [.github/workflows/deploy.yml](.github/workflows/deploy.yml) dan berjalan setiap push ke branch `main` atau `master`:

1. Buka **Settings** > **Pages** pada repositori GitHub.
2. Pada **Build and deployment** > **Source**, pilih **GitHub Actions**.
3. Push perubahan ke `main` untuk memicu deploy otomatis.
