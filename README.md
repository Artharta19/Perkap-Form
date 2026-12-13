# Form Lapor Kerusakan Fasilitas Asrama

Formulir satu halaman untuk penghuni asrama melaporkan fasilitas kamar yang rusak.
Tanpa login, tanpa aplikasi tambahan: penghuni membuka tautan, mengisi form, melampirkan
foto, lalu laporan masuk ke Google Sheets dan fotonya tersimpan di Google Drive.
Pengurus bekerja langsung di spreadsheet — tidak ada panel admin.

Proyek ini dibangun untuk Bidang Kesejahteraan, PRTA Asrama UM.

---

## Status

| Bagian | Status |
| :-- | :-- |
| Frontend (`index.html`) | Selesai sesuai PRD, ditambah temuan 3, 5, 9, 10 |
| Backend (`Code.gs`) | Selesai sesuai PRD, ditambah temuan 3, 5, 9, 10 |
| Uji otomatis | 52 uji `node:test`, semuanya lulus |
| Deploy Apps Script | Sebagian: backend menjawab JSON, penyimpanan foto ke Drive **belum** |
| Hosting Cloudflare Pages | **Belum** dicoba |
| Keputusan D1–D3 | **OPEN**, belum diambil |

Bagian yang belum berhasil sengaja ditulis apa adanya. Jangan menganggapnya selesai.

---

## Cara kerja

```
HP penghuni
   │  buka https://<proyek>.pages.dev
   ▼
index.html  ── POST text/plain;charset=utf-8 ──▶  Apps Script (doPost)
   │                                                  │
   │                                                  ├──▶ Google Drive   (foto, maks 3)
   │                                                  └──▶ Google Sheets  (baris laporan)
   ▼
layar "Laporan terkirim"
```

- Tidak ada build step, tidak ada npm, tidak ada framework. `index.html` berisi HTML,
  CSS, dan JavaScript sekaligus.
- `Code.gs` adalah Apps Script yang terikat pada spreadsheet data, jadi tidak perlu
  kredensial spreadsheet di dalam kode.
- Form mengirim `Content-Type: text/plain;charset=utf-8` supaya browser tidak mengirim
  preflight CORS.
- Biaya Rp0: hanya memakai Cloudflare Pages, Apps Script, Sheets, dan Drive versi gratis.

---

## Fitur

**Untuk penghuni**

- Pilih asrama dari dropdown yang diambil dari nama tab spreadsheet.
- Isi nomor kamar dengan keypad angka, tulis keterangan kerusakan, pilih prioritas.
- Lampirkan 1–3 foto (JPG, PNG, WebP). Foto diperkecil di HP ke sisi terpanjang
  1600 px, kualitas 0,75, satu per satu.
- Bilah kemajuan saat mengunggah, lalu layar konfirmasi tanpa muat ulang.
- Pesan galat membedakan masalah server, masalah jaringan, dan masalah isian form.
- Nyaman dipakai dari lebar 360 px.

**Untuk pengurus**

- Laporan masuk ke tab sesuai asrama, satu baris per kamar.
- Keterangan laporan baru ditambahkan di bawah keterangan lama, tidak menimpa.
- Prioritas tertinggi dipertahankan; status yang sudah diubah pengurus tidak ditimpa.
- Tab tersembunyi dan tab berawalan `_` tidak muncul di dropdown.
- Nama file foto mengikuti pola `[Asrama]_[NoKamar]_[yyyyMMdd-HHmmss]_[Urutan].jpg`.

**Ketahanan**

- `doPost` selalu membalas JSON lewat `ContentService`, termasuk saat terjadi galat.
- Lock hanya dipegang selama penulisan sheet, tidak selama unggah foto.
- Foto yang sudah tersimpan dipindah ke sampah bila penulisan sheet gagal, supaya
  tidak ada laporan yang tercatat separuh.
- Semua teks dari pengguna diamankan dari tafsir rumus spreadsheet.

---

## Struktur repo

| Path | Isi |
| :-- | :-- |
| `index.html` | Seluruh frontend dalam satu file |
| `Code.gs` | Backend Apps Script: `doGet`, `doPost`, fungsi murni, penulisan sheet |
| `tests/logic.test.js` | Uji fungsi murni: kamar, prioritas, header, nama file |
| `tests/alur.test.js` | Uji `doPost` dengan tiruan Spreadsheet, Drive, dan lock |
| `tests/halaman.test.js` | Uji statis kontrak `index.html` terhadap PRD |
| `docs/PRD — …md` | Spesifikasi produk v1.0, baseline |
| `docs/solution.md` | Uji tekan PRD: 13 temuan dan 3 keputusan terbuka |
| `docs/DEPLOY.md` | Panduan deploy langkah demi langkah, termasuk masalah yang sudah pernah terjadi |
| `docs/worklog.md` | Catatan kerja berurutan waktu |
| `docs/inventory.md` | Isi repo dan relevansinya |
| `AGENTS.md` | Aturan kerja: hard rules, keputusan, konvensi, verifikasi |

`Links/`, `skills/`, dan `deploy/` sengaja tidak dilacak git. Lihat bagian Keamanan.

---

## Menjalankan uji

Tidak perlu memasang apa pun selain Node.js.

```bash
node --test tests/
```

Cek sintaks backend (ekstensi `.gs` tidak dikenali Node, jadi salin dulu):

```bash
cp Code.gs /tmp/Code.js && node --check /tmp/Code.js
```

Cek sintaks JavaScript di dalam `index.html`:

```bash
node -e "const fs=require('fs');const h=fs.readFileSync('index.html','utf8');fs.writeFileSync('/tmp/inline.js',h.match(/<script>([\s\S]*?)<\/script>/)[1]);" \
  && node --check /tmp/inline.js
```

---

## Deploy

Panduan lengkap ada di **[`docs/DEPLOY.md`](docs/DEPLOY.md)**. Ringkasnya:

1. Siapkan spreadsheet: tab **Tulip**, **Dahlia**, **Lili**, masing-masing dengan 6 header
   (Nomor Kamar Asrama, Keterangan, Foto, Tanggal Lapor, Prioritas, Status Perbaikan).
2. Siapkan folder Drive untuk foto.
3. Buka spreadsheet → **Extensions > Apps Script** → tempel `Code.gs`.
4. Isi `FOLDER_ID` di **Script Properties**, lalu jalankan `ujiIzinDrive()`.
5. **Deploy > New deployment > Web app**, `Execute as: Me`, `Who has access: Anyone`.
6. Isi `SCRIPT_URL` di salinan `index.html`, lalu unggah ke Cloudflare Pages.

Satu hal yang wajib diperhatikan: **sheet, folder foto, script, dan deployment harus
dijalankan oleh satu akun Google yang sama.** Akun kampus atau kantor sering diblokir
untuk membuat deployment Web App. Detail dan cara mengenali gejalanya ada di
`docs/DEPLOY.md` §1 dan §11.

---

## Konfigurasi

| Item | Tempat | Catatan |
| :-- | :-- | :-- |
| `SCRIPT_URL` | `index.html` | URL Web App yang berakhiran `/exec`. Di repo sengaja kosong |
| `FOLDER_ID` | Script Properties | ID folder Drive untuk foto. Tidak ditulis di kode |
| `TZ` | `Code.gs` | `Asia/Jakarta` |
| `MAKS_FOTO` | `index.html`, `Code.gs` | 3 |
| `SISI_MAKS`, `MUTU_JPEG` | `index.html` | 1600 px, 0,75 |

Untuk mengunggah, jangan mengubah `index.html` di repo. Buat salinan:

```bash
mkdir -p deploy
sed "s|var SCRIPT_URL = '';|var SCRIPT_URL = 'URL_EXEC_ANDA';|" index.html > deploy/index.html
```

Folder `deploy/` sudah masuk `.gitignore`.

---

## Keamanan

- ID spreadsheet dan folder asli **tidak ada di repo**. Nilainya hanya ada di berkas
  lokal yang tidak dilacak, dan di Script Properties.
- `Links/` berisi ID produksi dan tidak pernah masuk riwayat git.
- `deploy/` berisi salinan halaman dengan URL `/exec` asli dan juga tidak dilacak.
- Jangan pernah memakai `git add -f` untuk `Links/`, `deploy/`, atau berkas kredensial.
- URL `/exec` bersifat publik menurut desain: siapa pun yang memilikinya dapat mengirim
  laporan, sama seperti siapa pun yang membuka form.

---

## Yang belum selesai

Temuan `docs/solution.md` yang sudah diterapkan: **3** (urutan lock), **5** (ukuran foto
dan bilah kemajuan), **9** (batas tunggu dan pesan galat), **10** (saring tab dan cache).

Yang masih menunggu keputusan atau persetujuan:

| Temuan | Tertahan oleh |
| :-- | :-- |
| 1, 12 (model data satu baris per laporan, pencocokan header ketat) | D1 |
| 6 (format nomor kamar ketat) | D2 dan format kamar asli |
| 8 (akses foto hanya pengurus) | D3 |
| 2 (passcode, honeypot, rate limit) | nilai passcode dari pengurus |
| 4 (`request_id` untuk kiriman ulang) | perubahan kontrak API §9.2 |
| 11 (spreadsheet permanen) | keputusan pengurus |
| 13 (sisa perbaikan kecil) | sebagian di luar lingkup PRD |

Uji yang butuh perangkat dan akun sungguhan — T1, T2, T3–T6, T7–T11, T13, T14, T15,
T19, T23 — belum dijalankan terhadap Sheet dan Drive asli.

---

## Dokumentasi

- [`AGENTS.md`](AGENTS.md) — aturan kerja dan batas perubahan
- [`docs/PRD — Web Form Lapor Kerusakan Fasilitas Asrama.md`](docs/PRD%20%E2%80%94%20Web%20Form%20Lapor%20Kerusakan%20Fasilitas%20Asrama.md) — spesifikasi baseline
- [`docs/solution.md`](docs/solution.md) — 13 temuan dan keputusan terbuka
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — panduan deploy
- [`docs/worklog.md`](docs/worklog.md) — catatan kerja
- [`docs/inventory.md`](docs/inventory.md) — isi repo

Lisensi belum ditentukan.
