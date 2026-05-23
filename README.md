# SignStamp — Tambah Tanda Tangan Massal ke Sertifikat

Website lokal untuk menambahkan tanda tangan/stempel ke sertifikat PDF atau gambar secara massal. **Semua proses terjadi di browser — tidak ada file yang dikirim ke server.**

## Fitur

- ✅ Upload batch PDF atau PNG/JPG
- ✅ Drag & drop untuk memposisikan TTD
- ✅ Resize bebas dengan kunci rasio aspek
- ✅ Hapus latar putih (untuk TTD hasil scan)
- ✅ Gambar TTD langsung di browser
- ✅ Kontrol opasitas
- ✅ Posisi cepat (9 titik)
- ✅ Pilih halaman tujuan (untuk PDF)
- ✅ Download per file atau semua sekaligus (ZIP)

## Deploy ke Vercel (Gratis)

1. Buat akun di [vercel.com](https://vercel.com)
2. Push file ini ke GitHub repository baru
3. Import repository di Vercel Dashboard
4. Deploy otomatis!

## Deploy ke GitHub Pages (Gratis)

1. Buat repository baru di GitHub
2. Upload `index.html` ke repository
3. Masuk ke Settings → Pages
4. Pilih Source: `Deploy from a branch` → `main` → `/ (root)`
5. Simpan — website akan aktif di `https://username.github.io/nama-repo`

## Struktur File

```
index.html     ← File utama (cukup ini saja!)
vercel.json    ← Konfigurasi Vercel (opsional)
README.md      ← Dokumentasi ini
```

## Catatan

- Untuk PDF: menggunakan PDF.js (render) + jsPDF (output)
- Untuk gambar: menggunakan HTML5 Canvas API
- Semua library dimuat dari CDN, tidak perlu install apapun
