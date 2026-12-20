<div align="center">

<img src="docs/logo.svg" width="96" alt="Logo RepLog">

# RepLog

**Jurnal latihan beban yang berjalan sepenuhnya di browser Anda.**

Tanpa akun, tanpa server, tanpa instalasi. Buka `index.html`, tekan **Mulai**, lalu latihan.

![Offline](https://img.shields.io/badge/offline-100%25-46e0bd?style=flat-square&labelColor=0a0e16)
![Tanpa build](https://img.shields.io/badge/build-tidak_perlu-46e0bd?style=flat-square&labelColor=0a0e16)
![Vanilla JS](https://img.shields.io/badge/vanilla-HTML_·_CSS_·_JS-3b8cff?style=flat-square&labelColor=0a0e16)

<img src="docs/screenshots/dashboard.png" alt="Halaman latihan dengan sesi yang sedang berjalan">

</div>

## Apa ini?

RepLog mencatat latihan beban harian: program hari ini, set dan repetisi yang sudah selesai, lama latihan, serta perkembangan beban dari minggu ke minggu. Tiap gerakan punya contoh animasi 3D, jadi Anda tidak perlu mencari video di tempat lain.

## Fitur

| | |
|---|---|
| **Program berurutan** | Selesai Hari 1, besok otomatis Hari 2. Libur beberapa hari tidak melompati urutan. |
| **Timer sesi** | Mulai, Jeda, Selesai. Tetap berjalan walau dialog atau browser ditutup. |
| **Istirahat antar set** | Hitung mundur 2 menit setiap set (atau tiap sisi L/R) dicentang, lalu bunyi. Pilih 15 detik, 30 detik, 1 menit, atau 2 menit, atau lewati. |
| **Ceklis per set** | Muncul setelah sesi dimulai, dengan progres di bawah banner. Gerakan satu sisi punya dua centang (L dan R). |
| **Animasi 3D** | Model bergerak dengan otot yang bekerja disorot, bisa dijeda atau diperlambat. |
| **Riwayat sesi sebelumnya** | Beban dan repetisi terakhir tampil di samping saat Anda latihan, plus catatan Insight (terakhir dilatih, beban tertinggi, perubahan volume). |
| **Pengingat libur** | Muncul setelah 6 hari berturut-turut, atau setelah satu putaran program selesai. |
| **Statistik** | Tren 6 minggu dan progres per gerakan. |
| **Program bebas diubah** | Edit gerakan, set, repetisi, dan beban, atau tambah program sendiri (maksimal 30). |

## Tampilan

### Sesi latihan

Animasi gerakan, isian tiap set, timer, dan catatan sesi sebelumnya dalam satu layar.

<img src="docs/screenshots/sesi.png" alt="Dialog sesi dengan animasi squat dan riwayat sebelumnya">

### Riwayat

Semua sesi tercatat, lengkap dengan tren mingguan dan progres tiap gerakan.

<img src="docs/screenshots/riwayat.png" alt="Halaman riwayat dan statistik">

### Waktunya libur

<img src="docs/screenshots/istirahat.png" alt="Pengingat istirahat">

### Di layar kecil

<div align="center">
<img src="docs/screenshots/hp-latihan.png" width="330" alt="Halaman latihan di layar HP">
&nbsp;&nbsp;
<img src="docs/screenshots/hp-sesi.png" width="330" alt="Dialog sesi di layar HP">
</div>

> Data pada screenshot adalah data contoh.

## Cara menjalankan

```bash
git clone https://github.com/billhikmah/replog.git
```

Lalu buka `index.html` di **Chrome** atau **Edge** versi terbaru. Animasi membutuhkan WebGL. Aplikasi diuji di Edge.

## Cara pakai

1. Tekan **Mulai** di banner.
2. Ketuk angka set yang sudah selesai, atau ketuk baris gerakan untuk melihat animasi dan mengubah beban.
3. Tekan **Selesai**, lalu simpan.

## Data Anda

- Disimpan di `localStorage` browser ini saja. Tidak ada data yang dikirim ke mana pun.
- Cadangkan lewat **Pengaturan → Ekspor Cadangan** (JSON), atau **Unduh CSV** untuk spreadsheet.
- Ekspor cadangan sebelum menghapus data browser, berpindah browser, atau memindahkan folder aplikasi.

## Struktur

```text
index.html      Kerangka halaman
css/style.css   Seluruh tampilan
js/data.js      Program bawaan, ikon, fungsi bantu
js/app.js       Halaman, dialog, sesi, riwayat, editor program
js/events.js    Interaksi dan penyesuaian ukuran layar
js/pose.js      Model dan animasi 3D (WebGL, tanpa library)
docs/           Logo dan screenshot
```
