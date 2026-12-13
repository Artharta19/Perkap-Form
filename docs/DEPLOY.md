# Deploy — Web Form Lapor Kerusakan Fasilitas Asrama

Panduan ini menutup satu celah yang tidak ada di PRD §15: **akun Google mana yang
boleh dipakai**. Bagian itu ditemukan dari percobaan deployment sungguhan, termasuk
tiga kegagalan yang sempat muncul.

Status saat dokumen ini ditulis (2026-12-13):

| Bagian | Status |
| :-- | :-- |
| Backend ter-deploy dan `doGet` menjawab JSON | **Terbukti** di percobaan human |
| Form mengirim POST dan `doPost` berjalan | **Terbukti** dari balasan galat Drive |
| Foto tersimpan ke Drive | **Belum** — akun pelaksana belum punya akses folder |
| Hosting Cloudflare Pages | Belum dicoba |

Jangan menganggap bagian yang belum terbukti sebagai selesai.

---

## 1. Aturan akun — baca dulu sebelum apa pun

Seluruh rantai ini dijalankan oleh **satu akun Google**, dan akun itu harus:

1. Bisa membuat deployment Web App di Apps Script.
2. Punya akses **Editor** ke spreadsheet data.
3. Punya akses **Editor** ke folder foto.
4. Menjadi pemilik deployment dengan **Execute as: Me**.

Akun kampus atau kantor (`@um.ac.id` dan sejenisnya) sering **diblokir admin
Workspace** untuk membuat deployment, memasang aplikasi yang belum diverifikasi
Google, atau membuka akses **Anyone**. Gejalanya:

> You do not have permission to perform this action. Please check your access and try again.

Kalau itu muncul, jangan mengulang Deploy berkali-kali. Uji dengan project kosong:
buka `script.google.com` > **New project** > **Deploy > New deployment > Web app**.
Kalau project kosong pun gagal, batasnya ada di akun, bukan di kode.

**Keputusan yang disarankan:** pakai Gmail pribadi, lebih baik Gmail khusus untuk
form ini (misalnya `lapor.asrama.prta@gmail.com`), supaya bisa diserahkan ke pengurus
berikutnya. Gmail khusus ini yang memiliki folder foto, script, dan deployment.

### Akun yang menjalankan kode bukan selalu akun yang Anda lihat

- `ujiIzinDrive()` berjalan sebagai **akun yang sedang login di editor**.
- Web App berjalan sebagai **pemilik deployment** (`Execute as: Me`).

Kalau keduanya berbeda, `ujiIzinDrive()` bisa sukses sementara form tetap gagal
dengan `Akses ditolak: DriveApp.` Selalu samakan akunnya.

---

## 2. Tahap 1 — Spreadsheet

1. Buat atau salin spreadsheet ke akun yang dipilih di §1.
2. Satu tab per asrama: **Tulip**, **Dahlia**, **Lili**. Nama tab menjadi isi dropdown.
3. Setiap tab berisi 6 header:

   | Kolom | Header |
   | :-- | :-- |
   | B | Nomor Kamar Asrama |
   | C | Keterangan Kerusakan Fasilitas Kamar |
   | D | Foto Kerusakan |
   | E | Tanggal Lapor |
   | F | Prioritas |
   | G | Status Perbaikan |

   Baris judul di atas header boleh ada; kode mencari header di 30 baris pertama.
4. **File > Settings > Time zone: Asia/Jakarta**.
5. Validasi data (untuk kenyamanan pengurus): Prioritas `Tinggi, Sedang, Rendah`;
   Status Perbaikan `Belum Ditangani, Dalam Proses, Selesai`.
6. Tab bantu (rekap, log) harus **disembunyikan** atau diberi awalan `_`, supaya
   tidak muncul di dropdown dan tidak bisa dijadikan tujuan laporan.

---

## 3. Tahap 2 — Folder foto

1. Dari akun yang sama, buat folder Drive, misalnya **Foto Laporan Asrama**.
2. Buka folder, salin **ID** dari URL: bagian setelah `/folders/`, sebelum `?`.

```
https://drive.google.com/drive/folders/<FOLDER_ID>?usp=sharing
                                       └── ini yang disalin ──┘
```

Folder harus dimiliki akun deployment. Kalau folder berasal dari akun lain, bagikan
sebagai **Editor** ke akun deployment — atau lebih aman, buat folder baru.

---

## 4. Tahap 3 — Script

1. Buka spreadsheet > **Extensions > Apps Script**. Script harus terikat ke
   spreadsheet, karena kode memakai `SpreadsheetApp.getActive()`.
2. Tempel seluruh isi `Code.gs`, lalu **Ctrl+S**.
3. **Project Settings > Time zone: Asia/Jakarta**.
4. **Project Settings > Script Properties > Add script property**:
   - Property: `FOLDER_ID`
   - Value: ID folder dari §3 (tanpa tanda kutip, tanpa URL)
5. Jalankan **`ujiIzinDrive()`** dari editor dan setujui izin yang diminta.
   Hasil yang benar: `Folder foto: <nama folder>`.
6. Abaikan `simpanKonfigurasi()`. Fungsi itu hanya jalan pintas dan masih berisi
   placeholder `ISI_ID_FOLDER_DRIVE`; kalau dijalankan apa adanya, `FOLDER_ID`
   berisi teks palsu.

---

## 5. Tahap 4 — Deploy Web App

1. **Deploy > New deployment** > ikon roda gigi > **Web app**.
2. Isi:
   - Description: `v1`
   - **Execute as: Me**
   - **Who has access: Anyone**
3. **Deploy**, lalu **Authorize access** bila diminta.
4. Salin **Web app URL** yang berakhiran `/exec`.

Catatan: `New deployment` hanya sekali. Untuk perubahan kode berikutnya, lihat §9.

---

## 6. Tahap 5 — Verifikasi backend

Buka URL `/exec` di jendela **incognito**. Hasil yang benar:

```json
{"status":"ok","asrama":["Tulip","Dahlia","Lili"]}
```

| Yang muncul | Arti | Perbaikan |
| :-- | :-- | :-- |
| JSON daftar asrama | Sehat | Lanjut §7 |
| Halaman login Google | Akses bukan `Anyone` | Manage deployments > edit > `Anyone` > New version |
| `404` / "unable to open the file" | URL salah atau terpotong | Salin ulang dari Manage deployments |
| "did not return anything" | Bukan URL deployment | Ambil dari Manage deployments |

### Uji POST tanpa menulis data

Buka Console di halaman form (atau di tab mana pun), jalankan dengan URL Anda:

```js
fetch('URL_EXEC_ANDA', {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({ asrama: 'Tulip', nomor_kamar: '', keterangan: '', prioritas: 'Rendah', fotos: [] })
}).then(r => r.text()).then(console.log).catch(console.error);
```

Balasan yang diharapkan: `{"status":"error","message":"Data belum lengkap."}`.
Data kosong membuat proses berhenti di validasi, jadi **tidak ada baris atau foto
yang tertulis**. Kalau ini berhasil, URL, deployment, CORS, dan `doPost` sudah benar.

---

## 7. Tahap 6 — Siapkan frontend

Repo menyimpan `SCRIPT_URL` kosong, dan ada uji yang menjaganya. Jangan ubah
`index.html` di repo; buat salinan untuk diunggah:

```bash
cd "/home/jabbarun/Jabbar/VSCODE/Form Perlengkapan"
rm -rf deploy && mkdir -p deploy
sed "s|var SCRIPT_URL = '';|var SCRIPT_URL = 'URL_EXEC_ANDA';|" index.html > deploy/index.html
grep -n "SCRIPT_URL =" deploy/index.html
```

Baris terakhir **wajib** menampilkan URL `/exec`, bukan `''`.

Uji lokal:

```bash
cd deploy && python3 -m http.server 8000
```

Buka `http://localhost:8000`. Dropdown harus berisi nama tab dari spreadsheet, bukan
hanya daftar cadangan Tulip/Dahlia/Lili.

---

## 8. Tahap 7 — Cloudflare Pages

1. **dash.cloudflare.com > Workers & Pages > Create > Pages > Upload assets**.
2. Nama proyek: misalnya `form-lapor-kerusakan`.
3. Seret **isi** folder `deploy/`. `index.html` harus berada di akar unggahan.
4. **Deploy**. Alamatnya menjadi `https://<proyek>.pages.dev`.
5. Buka di HP, lalu jalankan uji asap §10.

---

## 9. Pembaruan berikutnya

| Yang berubah | Cara | URL berubah? |
| :-- | :-- | :-- |
| `Code.gs` | Tempel kode baru > **Deploy > Manage deployments** > ikon pensil > **Version: New version** > **Deploy** | Tidak |
| `FOLDER_ID` | Ganti di Script Properties | Tidak |
| `index.html` | Ulangi §7, lalu **Create deployment** di Cloudflare Pages | Tidak |

**Jangan** memakai **New deployment** untuk pembaruan rutin: URL `/exec` berganti dan
form langsung mati.

---

## 10. Uji asap setelah deploy

| No | Uji | Hasil yang diharapkan |
| :-- | :-- | :-- |
| T1 | Buka halaman di HP | Dropdown berisi Tulip, Dahlia, Lili |
| T2 | Kirim laporan + 2–3 foto ke kamar baru | Baris baru, tautan foto, status `Belum Ditangani` |
| T7 | Kirim tanpa foto | Ditolak di form |
| T8 | Pilih 5 foto | Hanya 3 diterima, ada pesan |
| T9 | Pilih PDF | Ditolak dengan pesan format |
| T15 | Foto asli HP 3–8 MB × 3 | Terkirim dalam waktu wajar; catat ukuran kiriman di DevTools |
| T19 | Enam kiriman bersamaan | Semua tercatat |

Setelah uji, hapus baris dan foto uji supaya data asli bersih.

---

## 11. Masalah yang sudah pernah terjadi

| Pesan / gejala | Penyebab | Perbaikan |
| :-- | :-- | :-- |
| Saat Deploy: `You do not have permission to perform this action` | Akun Workspace memblokir deployment | Pindah ke Gmail pribadi; uji dengan project kosong |
| `Tidak ada balasan dari server` | `SCRIPT_URL` kosong/salah, halaman lama, atau request tak sampai | Cek `SCRIPT_URL` di halaman, hard refresh, uji URL `/exec` |
| `CORS missing` dan Executions kosong | Request tidak pernah sampai ke script | Cek baris `OPTIONS` di Network, coba incognito tanpa ekstensi, periksa ukuran body |
| `Laporan gagal disimpan: Akses ditolak: DriveApp.` | Akun pelaksana tidak punya akses ke folder | Bagikan folder sebagai Editor ke akun deployment, atau buat folder baru dan ganti `FOLDER_ID`; pastikan `Execute as: Me` |
| `FOLDER_ID belum diisi di Script Properties.` | Properti belum ada atau salah nama | Tambahkan `FOLDER_ID` di Script Properties project yang benar |
| `Server sedang sibuk, coba lagi.` | Lock 30 detik habis | Kirim ulang; kalau sering, periksa pengiriman bersamaan |
| `Asrama tidak ditemukan.` | Nama tab beda, tab tersembunyi, atau berawalan `_` | Samakan nama tab dan pastikan tab terlihat |
| `Header "..." tidak ditemukan di tab ...` | Teks header berubah | Kembalikan header ke §2 |
| `Data belum lengkap.` / `Prioritas tidak valid.` | Validasi server | Lengkapi field; prioritas hanya Tinggi/Sedang/Rendah |

### Alat bantu saat gagal

1. **Executions** di editor Apps Script. Kalau tidak ada baris baru setelah gagal,
   request tidak sampai ke server — masalahnya di browser, URL, atau jaringan.
   Pastikan Anda melihat project yang sama dengan deployment-nya.
2. **F12 > Network**, klik request yang memuat `/exec`, lihat **Status**,
   **Request size**, dan tab **Response**.
3. **F12 > Console**, baca kalimat CORS-nya: *preflight* berbeda artinya dengan
   *tidak ada header `Access-Control-Allow-Origin`*.

---

## 12. Keamanan

- `SCRIPT_URL` publik menurut desain. Jangan masukkan **ID folder** atau kredensial
  ke kode, dokumen, atau pesan commit.
- `FOLDER_ID` hanya hidup di Script Properties.
- Folder foto mengikuti PRD §8.3: siapa pun yang memiliki tautan dapat melihat.
  Keputusan D3 di `AGENTS.md` masih OPEN; kalau nanti diubah menjadi "pengurus
  saja", baris `setSharing` di `Code.gs` yang dihapus.
- Jangan membuat repo ini publik apa adanya; lihat `docs/inventory.md` §3.

---

## 13. Checklist serah terima

- [ ] Semua dijalankan oleh satu akun Google, dan akun itu pemilik sheet, folder,
      script, dan deployment.
- [ ] `FOLDER_ID` terisi di Script Properties, `ujiIzinDrive()` menampilkan nama folder.
- [ ] `Execute as: Me`, `Who has access: Anyone`.
- [ ] URL `/exec` di incognito mengembalikan JSON daftar asrama.
- [ ] Halaman `.pages.dev` memakai `SCRIPT_URL` yang benar (cek dengan `grep`).
- [ ] Uji asap §10 lolos.
- [ ] Baris dan foto uji sudah dihapus.
