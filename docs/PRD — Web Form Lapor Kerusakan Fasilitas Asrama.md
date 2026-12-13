# PRD — Web Form Lapor Kerusakan Fasilitas Asrama

Bidang Kesejahteraan · PRTA Asrama UM · Versi 1.0 · 13 Desember 2026

## 1. Ringkasan Produk

Web Form Lapor Kerusakan adalah situs statis satu halaman yang memungkinkan penghuni asrama melaporkan kerusakan fasilitas kamar dengan cepat dari HP. Penghuni memilih asrama, mengisi nomor kamar, menulis keterangan, memilih prioritas, dan mengunggah 1–3 foto. Laporan otomatis tercatat di Google Sheets pada baris kamar yang tepat, dan foto tersimpan di Google Drive dengan tautan yang langsung tampil di spreadsheet.

Produk ini menggantikan pencatatan manual oleh pengurus dan pelaporan lewat chat yang tercecer.

| Aspek | Keputusan |
| :-- | :-- |
| Frontend | Satu file `index.html` (HTML, CSS, JavaScript murni), tanpa framework |
| Hosting | Cloudflare Pages (static, gratis) |
| Backend | Google Apps Script (Web App) |
| Database | Google Sheets "Pencatatan Fasilitas S.Ganjil" |
| Penyimpanan foto | Google Drive (satu folder khusus) |
| Bahasa antarmuka | Indonesia |

## 2. Latar Belakang dan Masalah

Pelaporan kerusakan fasilitas kamar saat ini bergantung pada pesan pribadi atau grup chat. Akibatnya:

1. Laporan tersebar dan mudah terlewat oleh pengurus.
2. Tidak ada bukti foto yang terkumpul rapi, sehingga pengecekan ulang memakan waktu.
3. Pengurus harus menyalin data ke spreadsheet secara manual, rawan salah ketik dan salah kamar.
4. Tidak ada gambaran cepat mengenai kerusakan yang belum ditangani, yang sedang diproses, dan yang sudah selesai.
5. Tidak ada penanda tingkat urgensi, sehingga kerusakan yang membahayakan sulit dibedakan dari yang ringan.

## 3. Tujuan dan Metrik Keberhasilan

### 3.1 Tujuan

- **Efisiensi:** menghilangkan input manual laporan ke spreadsheet.
- **Akurasi:** setiap laporan masuk ke tab asrama dan baris kamar yang benar.
- **Bukti visual:** foto tersimpan terpusat dan tertaut di sheet.
- **Prioritas jelas:** pengurus dapat mengurutkan penanganan berdasarkan urgensi.
- **Mudah dipakai:** penghuni dapat melapor kurang dari dua menit dari HP.
- **Biaya nol:** seluruh komponen memakai layanan gratis.

### 3.2 Metrik

| Metrik | Target |
| :-- | :-- |
| Waktu mengisi dan mengirim laporan | Kurang dari 2 menit (jaringan normal) |
| Laporan yang gagal tercatat | Kurang dari 2% |
| Laporan yang salah tab atau salah kamar | 0 |
| Input manual pengurus ke spreadsheet | 0 |
| Waktu muat kerangka halaman di HP | Kurang dari 3 detik |

## 4. Ruang Lingkup

### 4.1 Dalam Lingkup (Versi 1.0)

- Form pelaporan dengan field: asrama, nomor kamar, keterangan, prioritas, foto.
- Daftar asrama dinamis, diambil dari nama tab spreadsheet.
- Unggah 1–3 foto dengan pratinjau dan hapus per foto.
- Penyimpanan foto ke Google Drive dan tautan ke kolom Foto di sheet.
- Pencatatan ke baris kamar yang cocok, atau baris baru bila kamar belum ada.
- Penambahan keterangan (bukan penimpaan) untuk laporan berulang di kamar yang sama.
- Penyimpanan prioritas tertinggi untuk laporan berulang.
- Status awal otomatis "Belum Ditangani".
- Halaman konfirmasi setelah laporan terkirim.

### 4.2 Di Luar Lingkup (Versi 1.0)

- Login atau akun pengguna.
- Dashboard publik atau halaman pelacakan status untuk penghuni.
- Notifikasi email atau WhatsApp ke pengurus.
- Panel admin di web (pengurus mengelola langsung di Google Sheets).
- Pembuatan nota atau PDF.
- Edit atau hapus laporan oleh penghuni setelah terkirim.

## 5. Pengguna dan Peran

| Peran | Deskripsi | Kebutuhan Utama |
| :-- | :-- | :-- |
| Penghuni | Mahasiswa penghuni asrama, mengakses dari HP | Melapor cepat tanpa login, dengan foto |
| Pengurus (Bidang Kesejahteraan) | Mengelola spreadsheet | Melihat laporan terurut, memperbarui status dan prioritas |
| Pengelola teknis | Memelihara Apps Script dan hosting | Konfigurasi sederhana, mudah diperbarui |

## 6. Alur Pengguna

### 6.1 Alur Penghuni

1. Penghuni membuka tautan web (Cloudflare Pages).
2. Halaman menampilkan sambutan dan form. Daftar asrama dimuat dari backend.
3. Penghuni memilih asrama, mengisi nomor kamar dan keterangan, lalu memilih prioritas.
4. Penghuni memilih 1–3 foto. Foto diproses di browser dan tampil sebagai pratinjau.
5. Penghuni menekan **Kirim laporan**. Tombol berubah menjadi "Mengirim…" dan dinonaktifkan.
6. Backend menyimpan foto, mencatat ke sheet, lalu membalas sukses.
7. Halaman menampilkan "Laporan terkirim" dengan tombol **Buat laporan baru**.

### 6.2 Alur Pengurus

1. Pengurus membuka spreadsheet dan memilih tab asrama.
2. Pengurus melihat kamar yang dilaporkan beserta keterangan, tautan foto, tanggal lapor, dan prioritas.
3. Pengurus memperbarui kolom Prioritas bila perlu dan mengubah Status Perbaikan (Belum Ditangani, Dalam Proses, Selesai) lewat dropdown.

### 6.3 Alur Backend (doPost)

1. Menerima JSON dari form, lalu memvalidasi data wajib dan nilai prioritas.
2. Mencari tab sesuai nama asrama dan header tabel. Bila keduanya tidak lengkap, proses berhenti sebelum ada foto yang disimpan.
3. Menyimpan foto ke Drive dan mengambil tautannya.
4. Memakai kunci (lock) agar dua kiriman bersamaan tidak saling menimpa. Bila lock tidak didapat dalam 30 detik, balas `Server sedang sibuk, coba lagi.`
5. Mencari baris kamar yang cocok, lalu menulis keterangan, foto, tanggal, prioritas, dan status.
6. Melepas lock.
7. Membalas `{status:"ok"}` atau `{status:"error", message:"…"}`.

## 7. Kebutuhan Fungsional — Frontend

### 7.1 Field Form

| Field | Tipe | Wajib | Aturan |
| :-- | :-- | :-- | :-- |
| Asrama | Dropdown | Ya | Opsi diambil dari nama tab spreadsheet. Daftar cadangan Tulip, Dahlia, Lili tampil lebih dulu agar form bisa langsung dipakai, lalu diganti daftar dari backend |
| Nomor kamar | Teks (keypad angka) | Ya | Dipangkas spasi. Backend menormalkan agar "101" cocok dengan 101 |
| Keterangan kerusakan | Textarea | Ya | Deskripsi fasilitas yang rusak |
| Prioritas | Dropdown | Ya | Tinggi, Sedang, Rendah. Tanpa nilai bawaan |
| Foto kerusakan | Unggah file | Ya, minimal 1 | Maksimal 3 foto. Format JPG, PNG, WebP |

Teks bantuan prioritas: *Tinggi* untuk kerusakan yang mengganggu keselamatan atau pemakaian kamar, *Sedang* untuk yang mengganggu kenyamanan, *Rendah* untuk kerusakan ringan.

### 7.2 Pengolahan Foto di Browser

- Validasi tipe file: hanya JPG, PNG, WebP. File lain ditolak dengan pesan jelas.
- Foto digambar ulang di canvas dan dikodekan sebagai JPEG.
- Batas sisi terpanjang **1600 px** dan kualitas **0,75**. Foto yang lebih kecil tidak diperbesar. Setelan ini menjaga tiga foto tetap terkirim di bawah dua menit pada sinyal lemah.
- Selama pengiriman, bilah kemajuan menampilkan persentase unggahan, lalu berubah menjadi "Menyimpan laporan…" saat unggahan selesai.
- Hasil dikonversi ke Base64 untuk dikirim dalam JSON.
- Pratinjau tiap foto dengan tombol hapus (×). Tombol pilih foto dinonaktifkan secara visual saat sudah 3 foto.
- Bila lebih dari 3 foto dipilih, kelebihannya diabaikan dan muncul pesan "Maksimal 3 foto per laporan."

### 7.3 Perilaku Pengiriman

- Validasi sisi klien: asrama, nomor kamar, keterangan, prioritas, dan minimal 1 foto harus terisi sebelum kirim.
- Saat mengirim, tombol dinonaktifkan dan berteks "Mengirim…" untuk mencegah kiriman ganda.
- Permintaan memakai `Content-Type: text/plain;charset=utf-8` agar terhindar dari preflight CORS Google Apps Script.
- Bila backend membalas `status:"error"`, pesan dari server ditampilkan berwarna merah di bawah tombol.
- Bila server tidak membalas dalam **60 detik** atau koneksi terputus, tampil pesan bahwa laporan belum tentu tersimpan dan perlu dikirim lagi. Isi form dan foto tidak hilang.
- Bila server membalas tetapi isinya bukan JSON, pesan yang tampil menyebut masalah ada di server, bukan di koneksi penghuni. Dua jenis kegagalan ini tidak boleh memakai kalimat yang sama.
- Setelah sukses, form disembunyikan dan halaman konfirmasi tampil. Tombol **Buat laporan baru** mengosongkan form dan foto tanpa memuat ulang halaman.

## 8. Kebutuhan Fungsional — Backend (Google Apps Script)

### 8.1 Endpoint

| Endpoint | Fungsi |
| :-- | :-- |
| `doGet()` | Mengembalikan daftar asrama, yaitu nama tab yang bukan tab bantu. Tab tersembunyi dan tab berawalan `_` dilewati. Hasilnya disimpan di cache 10 menit |
| `doPost(e)` | Menerima dan memproses laporan |

### 8.2 Validasi

- `asrama`, `nomor_kamar`, `keterangan` wajib terisi, bila tidak: `Data belum lengkap.`
- `prioritas` harus salah satu dari Rendah, Sedang, Tinggi, bila tidak: `Prioritas tidak valid.`
- Nama asrama harus ada sebagai tab, bila tidak: `Asrama tidak ditemukan.`
- Maksimal 3 foto diproses, sisanya diabaikan.

### 8.3 Penyimpanan Foto

- Folder tujuan: ID `<FOLDER_ID>`.
- Penamaan: `[Asrama]_[NoKamar]_[yyyyMMdd-HHmmss]_[Urutan].[ekstensi]`, contoh `Tulip_101_20261213-081500_1.jpg`.
- Akses tiap file: siapa pun yang memiliki tautan dapat melihat, agar pengurus mudah membuka dari sheet.
- Zona waktu: Asia/Jakarta.

### 8.4 Pencatatan ke Sheet

- **Deteksi header otomatis:** backend mencari sel yang memuat teks "Nomor Kamar" pada 30 baris pertama, lalu memetakan kolom lain dari teks header (keterangan, foto, tanggal, status, prioritas). Posisi header boleh berubah (misalnya setelah baris judul dihapus) tanpa mengubah kode.
- **Pencocokan kamar:** nomor kamar dinormalkan menjadi angka sebelum dibandingkan, sehingga "101", 101, dan "101 " dianggap sama.
- **Kamar ditemukan:** laporan ditulis di baris kamar tersebut.
- **Kamar belum ada:** laporan ditulis di baris kosong pertama di bawah header, dan nomor kamar ditulis sebagai angka. Bila tidak ada baris kosong, baris baru ditambahkan di akhir sheet.
- **Pengisian kolom:**
  - Keterangan: ditambahkan di bawah teks lama dengan pemisah baris baru, diawali tanggal dalam format `[yyyy-MM-dd]`.
  - Foto: tautan Drive ditambahkan di bawah tautan lama, satu tautan per baris.
  - Tanggal Lapor: diisi waktu saat laporan diterima, format `yyyy-mm-dd`.
  - Prioritas: diisi nilai dari form. Bila kamar sudah punya prioritas, nilai tertinggi yang dipertahankan (Tinggi mengalahkan Sedang, Sedang mengalahkan Rendah).
  - Status Perbaikan: diisi "Belum Ditangani" hanya bila sel masih kosong. Nilai yang sudah ada tidak diubah.
- Kolom di luar yang disebut di atas tidak pernah disentuh.

### 8.5 Konkurensi

Penulisan dilindungi `LockService` (tunggu hingga 30 detik) supaya dua laporan yang masuk bersamaan tidak menimpa baris yang sama.

Lock hanya dipegang selama pembacaan dan penulisan sheet, tidak selama unggah foto ke Drive. Foto disimpan sebelum lock diambil, sehingga antrean kiriman bersamaan tetap pendek. Bila ada langkah yang gagal setelah foto tersimpan, foto itu dipindahkan ke sampah agar tidak ada laporan yang tercatat sebagian.

## 9. Struktur Data

### 9.1 Spreadsheet

- Nama file: Pencatatan Fasilitas S.Ganjil.
- ID spreadsheet: `<SHEET_ID>`.
- Satu tab per asrama: **Tulip**, **Dahlia**, **Lili**. Nama tab menjadi nilai dropdown asrama, sehingga tab baru otomatis muncul di form. Tab yang bukan asrama otomatis dikecualikan bila disembunyikan atau diberi awalan `_`, dan tab seperti itu juga tidak bisa dijadikan tujuan laporan.
- Struktur tiap tab (header pada baris 8 di contoh awal, posisi bebas):

| Kolom | Header | Diisi oleh | Keterangan |
| :-- | :-- | :-- | :-- |
| B | Nomor Kamar Asrama | Form / pengurus | Angka, kunci pencocokan |
| C | Keterangan Kerusakan Fasilitas Kamar | Form | Riwayat laporan, bertambah ke bawah |
| D | Foto Kerusakan | Form | Tautan Drive, satu per baris |
| E | Tanggal Lapor | Form | Format yyyy-mm-dd |
| F | Prioritas | Form / pengurus | Validasi data: Tinggi, Sedang, Rendah |
| G | Status Perbaikan | Pengurus | Validasi data: Belum Ditangani, Dalam Proses, Selesai |

- Ringkasan di bagian atas sheet (Total Laporan, Belum Ditangani, Dalam Proses, Selesai) memakai rumus `COUNTA` dan `COUNTIF`. Catatan: "Total Laporan" menghitung jumlah baris kamar yang terisi, bukan jumlah laporan.

### 9.2 Kontrak API

**GET** `SCRIPT_URL` — respons:

```json
{ "status": "ok", "asrama": ["Tulip", "Dahlia", "Lili"] }
```

**POST** `SCRIPT_URL` — body (JSON sebagai teks):

```json
{
  "asrama": "Tulip",
  "nomor_kamar": "101",
  "keterangan": "Lampu utama mati dan kran bocor.",
  "prioritas": "Sedang",
  "fotos": [
    { "filename": "foto1.jpg", "mimeType": "image/jpeg", "base64": "/9j/4AAQ…" }
  ]
}
```

Respons sukses: `{ "status": "ok", "baris": 9 }`. Respons gagal: `{ "status": "error", "message": "…" }`.

## 10. Aturan Bisnis

| No | Aturan |
| :-- | :-- |
| B1 | Satu kamar memiliki satu baris. Laporan berulang untuk kamar yang sama menambah isi sel, bukan membuat baris baru |
| B2 | Keterangan lama tidak pernah ditimpa |
| B3 | Prioritas tertinggi yang pernah dilaporkan dipertahankan. Pengurus dapat mengubahnya manual |
| B4 | Status default "Belum Ditangani" hanya diberikan bila kosong. Status yang diatur pengurus tidak diubah oleh form |
| B5 | Tanggal Lapor selalu diperbarui ke laporan terbaru |
| B6 | Foto wajib minimal 1 dan maksimal 3 per laporan |
| B7 | Kamar yang belum ada di sheet tetap dicatat, tidak ditolak |
| B8 | Laporan tidak dapat diedit atau dihapus oleh penghuni dari web |

## 11. Spesifikasi UI/UX

### 11.1 Arah Visual

Mengikuti identitas hijau PRTA: halaman pembuka berlatar hijau bergaris diagonal dengan judul besar serif "SELAMAT DATANG", lalu kartu krem berisi form. Tampilan dirancang mobile-first.

### 11.2 Palet Warna

| Nama | Hex | Penggunaan |
| :-- | :-- | :-- |
| Hijau tua | `#1F4D3A` | Kartu intro, tombol utama |
| Hijau sedang | `#2F6B50` | Hover, gradien hero |
| Hijau terang | `#4A8A6A` | Aksen, fokus, area unggah |
| Krem | `#F4EFE3` | Latar halaman |
| Tinta | `#1D2B24` | Teks utama |
| Garis | `#D9D2C0` | Border input |
| Merah galat | `#B3261E` | Pesan error |

### 11.3 Tipografi

- Judul: Playfair Display, bobot 800–900, ukuran fluida mengikuti lebar layar.
- Isi dan form: DM Sans, bobot 400–700.
- Fallback: serif dan sans-serif sistem bila Google Fonts gagal dimuat.

### 11.4 Struktur Halaman

1. Hero hijau: lencana bulat di kiri atas dan judul "SELAMAT DATANG" di tengah.
2. Kartu intro hijau tua: label "BIDANG KESEJAHTERAAN · PRTA ASRAMA UM", judul "Lapor Kerusakan Fasilitas", dan satu kalimat penjelasan. Kartu ini menumpuk sedikit ke atas hero.
3. Form pada panel krem terang: Asrama, Nomor kamar, Keterangan, Prioritas, Foto, lalu tombol **Kirim laporan**.
4. Layar konfirmasi setelah sukses.

### 11.5 State Antarmuka

| State | Tampilan |
| :-- | :-- |
| Memuat daftar asrama | Dropdown langsung berisi Tulip, Dahlia, Lili; daftar dari backend menggantikannya begitu termuat |
| Foto belum dipilih | Area unggah berbingkai putus-putus |
| Foto dipilih | Kotak pratinjau 3 kolom dengan tombol × |
| Foto penuh | Area unggah redup |
| Mengirim | Tombol nonaktif, teks "Mengirim…", bilah kemajuan berjalan |
| Unggahan selesai | Bilah kemajuan penuh, teks "Menyimpan laporan…" |
| Gagal | Pesan merah di bawah tombol, data form tetap |
| Sukses | Kartu "Laporan terkirim" dan tombol "Buat laporan baru" |

### 11.6 Prinsip Teks

Bahasa Indonesia sederhana, kalimat aktif, label tombol menyebut aksi ("Kirim laporan"). Pesan error menyebut penyebab dan tindakan perbaikan, bukan permintaan maaf. Pesan jaringan dan pesan server dibedakan agar penghuni tidak diminta memeriksa koneksi saat masalahnya ada di server.

## 12. Kebutuhan Non-Fungsional

| Kategori | Kebutuhan |
| :-- | :-- |
| Performa | Halaman ringan (satu file, tanpa framework). Pengiriman 3 foto selesai dalam batas waktu eksekusi Apps Script |
| Kompatibilitas | Chrome dan Safari versi terbaru di Android dan iOS, serta browser desktop modern |
| Aksesibilitas | Label pada semua input, fokus keyboard terlihat, kontras teks memadai, pesan status memakai `aria-live`, tombol hapus foto memiliki label |
| Responsif | Nyaman dipakai pada lebar layar 360 px ke atas, lebar form maksimal sekitar 520 px |
| Keamanan | Backend hanya menerima nilai prioritas dan asrama yang valid. Teks dari pengguna tidak dieksekusi sebagai rumus di sheet (lihat risiko R5) |
| Privasi | Foto dapat diakses siapa saja yang memiliki tautan. Penghuni diminta tidak memotret hal pribadi (lihat risiko R3) |
| Keandalan | Lock menjaga konsistensi baris. Bila penyimpanan foto gagal, laporan tidak dicatat sebagian |
| Biaya | Rp0, hanya memakai kuota gratis Cloudflare dan Google |

## 13. Arsitektur dan Konfigurasi

```
Penghuni (HP)
   │  buka tautan
   ▼
Cloudflare Pages ── index.html
   │  GET  → daftar asrama
   │  POST → laporan + foto (Base64)
   ▼
Google Apps Script (Web App)
   ├── Google Drive  → simpan foto, ambil tautan
   └── Google Sheets → catat ke tab asrama
```

### 13.1 Konfigurasi yang Harus Dijaga

| Item | Nilai / Aturan |
| :-- | :-- |
| `SCRIPT_URL` di `index.html` | Harus sama dengan URL Web App aktif (berakhiran `/exec`) |
| `FOLDER_ID` | `<FOLDER_ID>` — dibaca dari **Script Properties**, tidak ditulis di `Code.gs` |
| Execute as | **Me** (akun pemilik script) |
| Who has access | **Anyone** |
| Akses akun script | Editor pada folder foto dan spreadsheet |
| Script terikat pada | Spreadsheet data (dibuat dari Extensions > Apps Script) |
| Izin Drive | Harus diberikan satu kali dengan menjalankan fungsi yang memakai `DriveApp`, lalu deployment diperbarui |

Nilai asli `FOLDER_ID` dan `SHEET_ID` tidak dicetak di repo ini. Keduanya ada di
`Links/Links.docx`, dan file itu tidak masuk version control (lihat `.gitignore`).
`FOLDER_ID` disimpan sebagai Script Property dengan menjalankan `simpanKonfigurasi()`
satu kali dari editor.

## 14. Penanganan Error dan Kasus Tepi

| Kasus | Penanganan |
| :-- | :-- |
| Daftar asrama gagal dimuat | Dropdown memakai daftar cadangan |
| Field wajib kosong | Pesan merah di form, tidak ada pengiriman |
| Foto bukan JPG/PNG/WebP | Ditolak dengan pesan format |
| Lebih dari 3 foto | Kelebihan diabaikan dan muncul pesan |
| File foto rusak | Pesan "Foto tidak bisa dibaca." |
| Dobel klik tombol kirim | Tombol dinonaktifkan selama proses |
| Jaringan putus saat kirim | Pesan bahwa laporan belum tentu tersimpan, isi form dan foto tetap |
| Server tidak membalas dalam 60 detik | Pesan bahwa laporan belum tentu tersimpan, tombol kirim aktif lagi |
| Server membalas halaman galat, bukan JSON | Pesan bahwa server gagal memproses, bukan pesan koneksi |
| Asrama tidak ada di spreadsheet | Backend membalas error "Asrama tidak ditemukan." |
| Header "Nomor Kamar" tidak ditemukan | Backend membalas error dengan nama tab |
| Kamar belum ada di sheet | Ditulis di baris kosong pertama |
| Sheet penuh | Baris baru ditambahkan di akhir |
| Izin Drive belum diberikan | Error "Access denied: DriveApp", diatasi dengan otorisasi ulang dan deployment versi baru |
| Dua laporan bersamaan | Diserialkan oleh lock |
| Foto sangat besar atau sinyal lemah | Risiko timeout (lihat risiko R1) |

## 15. Panduan Setup dan Deployment

### Tahap 1 — Spreadsheet

1. Unggah file Pencatatan Fasilitas ke Google Drive dan simpan sebagai Google Sheets.
2. Pastikan header berisi: Nomor Kamar Asrama, Keterangan Kerusakan Fasilitas Kamar, Foto Kerusakan, Tanggal Lapor, Prioritas, Status Perbaikan.
3. Pastikan nama tab sama dengan nama asrama dan validasi dropdown kolom Prioritas dan Status terpasang.

### Tahap 2 — Backend

1. Buka Extensions > Apps Script, tempel `Code.gs`, lalu simpan.
2. Buka Project Settings > Script Properties, tambahkan `FOLDER_ID` berisi ID folder foto. Cara lain: ganti placeholder di `simpanKonfigurasi()` lalu jalankan fungsi itu sekali dari editor.
3. Pastikan akun punya akses Editor ke folder foto.
4. Jalankan `ujiIzinDrive()` satu kali dari editor dan setujui izin yang diminta.
5. Deploy > New deployment > Web app, Execute as **Me**, Who has access **Anyone**. Salin URL `/exec`.
6. Buka URL `/exec` di browser. Hasil yang benar adalah JSON berisi daftar asrama.

### Tahap 3 — Frontend

1. Isi `SCRIPT_URL` di `index.html` dengan URL `/exec`.
2. Uji dengan satu laporan dummy berisi foto. Periksa baris di sheet dan file di Drive.

### Tahap 4 — Hosting

1. Cloudflare > Workers & Pages > Create > Pages > Upload assets.
2. Beri nama proyek, unggah folder berisi `index.html`, lalu Deploy.
3. Bagikan alamat `nama-proyek.pages.dev` kepada penghuni.

### Pembaruan Berikutnya

- **Mengubah `Code.gs`:** tempel kode baru, lalu Deploy > Manage deployments > pensil > Version: New version > Deploy. URL tidak berubah. Jangan membuat New deployment karena URL akan berganti.
- **Mengubah `index.html`:** unggah ulang folder lewat Create deployment di Cloudflare Pages.

## 16. Rencana Pengujian

| No | Skenario | Hasil yang Diharapkan |
| :-- | :-- | :-- |
| T1 | Buka halaman di HP | Dropdown terisi Tulip, Dahlia, Lili |
| T2 | Kirim laporan lengkap, 3 foto, kamar baru | Baris baru di tab asrama, 3 tautan di kolom Foto, status Belum Ditangani |
| T3 | Kirim laporan kedua untuk kamar yang sama | Keterangan bertambah di bawah yang lama, foto bertambah, tanggal diperbarui |
| T4 | Laporan pertama Sedang, kedua Tinggi | Prioritas menjadi Tinggi |
| T5 | Laporan pertama Tinggi, kedua Rendah | Prioritas tetap Tinggi |
| T6 | Status diubah pengurus menjadi Dalam Proses, lalu ada laporan baru | Status tetap Dalam Proses |
| T7 | Kirim tanpa foto | Ditolak di form dengan pesan |
| T8 | Pilih 5 foto sekaligus | Hanya 3 diterima, ada pesan batas |
| T9 | Pilih file PDF | Ditolak dengan pesan format |
| T10 | Klik kirim dua kali cepat | Hanya satu laporan tercatat |
| T11 | Kirim dengan mode pesawat | Pesan gagal, isi form tetap |
| T12 | Nomor kamar "101 " dan "101" | Dikenali sebagai kamar yang sama |
| T13 | Baris judul di atas header dihapus | Pencatatan tetap benar |
| T14 | Dua penghuni mengirim bersamaan | Kedua laporan tercatat tanpa saling menimpa |
| T15 | Foto asli dari HP (3–8 MB) × 3 | Terkirim sukses dalam waktu wajar |
| T19 | Enam kiriman bersamaan, masing-masing 3 foto | Semua tercatat, tidak ada galat lock |
| T23 | Tab tersembunyi dan tab berawalan `_` | Tidak muncul di dropdown, dan ditolak sebagai asrama |

## 17. Risiko dan Mitigasi

| No | Risiko | Dampak | Mitigasi |
| :-- | :-- | :-- | :-- |
| R1 | Foto besar membuat kiriman melewati batas ukuran atau waktu Apps Script | Laporan gagal | Foto dikompres di browser (1600 px, kualitas 0,75) dan unggahan menampilkan kemajuan. Uji dengan foto asli; bila masih berat, turunkan lagi batasnya |
| R2 | Izin Drive tidak sampai ke deployment | Semua laporan gagal | Otorisasi lewat editor, lalu New version. Dokumentasikan di panduan |
| R3 | Foto dapat dilihat siapa saja yang memiliki tautan | Kebocoran privasi bila tautan tersebar | Tautan hanya ada di sheet internal. Pertimbangkan akses terbatas pada versi lanjutan |
| R4 | URL Web App berubah karena deployment baru | Form berhenti bekerja | Selalu pakai New version pada deployment yang sama |
| R5 | Isi sel diawali tanda `=`, `+`, atau `-` dan dibaca sebagai rumus | Sel berisi rumus tak diinginkan | Awali teks keterangan dengan tanggal `[yyyy-MM-dd]` (sudah berlaku), tautan Drive berupa teks biasa |
| R6 | Penyalahgunaan karena form terbuka tanpa login | Spam laporan | Validasi asrama dan prioritas di server. Tambahkan pembatasan atau verifikasi di versi lanjutan |
| R7 | Kuota Apps Script dan Drive harian terlampaui | Pengiriman gagal | Skala asrama masih jauh di bawah kuota. Pantau di Execution log |
| R8 | Tab non-asrama muncul di dropdown | Penghuni salah memilih | Jangan menambah tab non-asrama, atau tambahkan daftar pengecualian |
| R9 | Akun pemilik script tidak aktif atau berganti | Backend mati | Gunakan akun organisasi yang stabil dan catat serah terima |

## 18. Rencana Pengembangan Lanjutan

- Notifikasi email atau WhatsApp ke pengurus untuk laporan berprioritas Tinggi.
- Halaman pelacakan status laporan untuk penghuni.
- Pengecualian tab non-asrama pada daftar asrama.
- Rumus "Total Laporan" yang menghitung laporan sebenarnya, bukan jumlah kamar.
- Folder Drive terpisah per asrama atau per bulan.
- Akses foto terbatas pada akun pengurus.
- Perlindungan spam sederhana (misalnya batas laporan per kamar per hari).
- Dashboard ringkasan untuk Kepala Bidang.
- Integrasi dengan sistem layanan PRTA yang sudah ada.

## 19. Pertanyaan Terbuka

1. Apakah tab di luar Tulip, Dahlia, dan Lili akan ditambahkan, dan perlu dikecualikan dari dropdown?
2. Apakah foto sebaiknya tetap dapat dilihat siapa saja dengan tautan, atau dibatasi untuk pengurus?
3. Siapa pengelola teknis jangka panjang, dan akun mana yang menjadi pemilik script?
4. Apakah perlu notifikasi otomatis ke pengurus pada versi berikutnya?
5. Apakah lencana teks "PRTA" akan diganti dengan logo resmi?
