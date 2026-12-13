# Worklog — Form Lapor Kerusakan Fasilitas Asrama

Catatan kerja berurutan waktu. Entri terbaru di paling atas.
Hanya berisi hasil yang benar-benar dijalankan; yang belum diuji ditandai *unverified*.

Status ringkas:

| Item | Status |
| :-- | :-- |
| PRD v1.0 | Ada, jadi baseline |
| `solution.md` (13 temuan) | Ada, jadi urutan kerja |
| Kode produk (`index.html`, `Code.gs`) | Ada: baseline PRD + temuan 3, 5, 9, 10 |
| Uji lokal | 52 uji `node:test` lulus (lihat entri terbaru) |
| Deployment (Apps Script, Cloudflare) | Sebagian: backend menjawab, form mencapai `doPost`; Drive dan Cloudflare belum selesai |
| Panduan deploy | `docs/DEPLOY.md` |
| Version control | Lokal: repo git `main`, commit awal `618b151`. Remote: belum ada, diurus human |
| Keputusan D1–D3 | **OPEN**, tidak diambil sendiri |

---

## 2026-12-13 · Panduan deploy dan aturan akun

**Siapa.** Agen, atas permintaan human: "buatkan tutorial deploy website ini".

**Latar.** Percobaan deployment oleh human memunculkan empat kegagalan berurutan
yang tidak tercatat di PRD §15: akun Workspace menolak deployment, halaman memakai
`SCRIPT_URL` kosong, request tidak sampai ke script sampai-sampai muncul sebagai
galat CORS, lalu `doPost` gagal di Drive karena akun editor dan akun deployment
berbeda. Semua itu sekarang jadi bahan `docs/DEPLOY.md`.

**File baru.** `docs/DEPLOY.md` — 13 bagian: aturan satu akun, spreadsheet, folder,
script, deploy Web App, verifikasi `/exec` dan uji POST tanpa menulis data, penyiapan
`deploy/index.html`, Cloudflare Pages, cara memperbarui versi, uji asap T1–T19,
tabel masalah yang sudah pernah terjadi, keamanan, dan checklist serah terima.

**Temuan penting yang dicatat.**

1. Akun `@um.ac.id` diblokir untuk membuat deployment, termasuk untuk project kosong.
   Solusinya Gmail pribadi atau Gmail khusus asrama.
2. `ujiIzinDrive()` berjalan sebagai akun **editor**, sedangkan Web App berjalan
   sebagai **pemilik deployment**. Kalau berbeda, folder bisa lolos di editor tetapi
   ditolak saat form dipakai. Pesannya `Akses ditolak: DriveApp.`
3. Uji POST dengan data kosong membalas `Data belum lengkap.` tanpa menulis baris
   atau foto. Ini cara aman memastikan URL, CORS, dan `doPost` sehat.
4. `Executions` yang kosong setelah gagal berarti request tidak sampai ke script.
   Pastikan juga project yang dibuka sama dengan project yang di-deploy.

**Tidak diubah.** `index.html`, `Code.gs`, PRD, dan keputusan D1–D3. Hanya dokumentasi
dan `.gitignore` (menambahkan `deploy/`, folder hasil `sed` yang tidak boleh ikut
commit).

**Belum diuji.** Seluruh isi `docs/DEPLOY.md` yang bertanda "belum" di bagian status:
penyimpanan foto ke Drive dan hosting Cloudflare Pages belum pernah berhasil.
Agen tidak menekan tombol deploy apa pun.

**File yang diubah.** `docs/DEPLOY.md` (baru), `docs/inventory.md`, `docs/worklog.md`,
`.gitignore`.

---

## 2026-12-13 · Empat temuan tanpa gerbang: 3, 5, 9, 10

**Siapa.** Agen, atas instruksi human: "lanjutkan", setelah saya menawarkan
temuan 3, 5, 9, dan 10 (tidak bergantung pada D1–D3).

**Temuan 3 — lock tidak lagi dipegang selama unggah foto.**
Urutan `doPost` sekarang: validasi → cari tab + header → simpan foto → ambil lock
→ tulis sheet → lepas lock di `finally`. Baca tab/header dilakukan sebelum foto
disimpan supaya tab yang salah tidak membakar kuota Drive. Lock yang tidak didapat
dalam 30 detik dibalas `Server sedang sibuk, coba lagi.` Foto yang sudah tersimpan
dihapus bila langkah berikutnya gagal. PRD §6.3, §8.5, dan uji T19 diperbarui.
Dua uji baru memeriksa urutan lewat jejak `foto > lock > tulis`, dan bahwa lock
tidak pernah diambil saat penyimpanan foto gagal.

**Temuan 5 — foto 1600 px q0,75 dan bilah kemajuan.**
`SISI_MAKS` 2560 → 1600, `MUTU_JPEG` 0,9 → 0,75. POST pindah dari `fetch` ke
`XMLHttpRequest` agar `xhr.upload.onprogress` bisa mengisi bilah kemajuan
("Mengunggah foto… 42%", lalu "Menyimpan laporan…" pada 100%). Bilah itu
`aria-live` dan tombol tetap "Mengirim…" sampai selesai. PRD §7.2, §11.5, R1 diperbarui.

**Temuan 9 — batas tunggu 60 detik, pesan tidak lagi menyalahkan koneksi.**
`xhr.timeout` 60 detik + `xhr.ontimeout`. Tiga jenis kegagalan kini dibedakan:
server membalas JSON galat (pesan dari server), server membalas bukan JSON
("Server gagal memproses laporan"), dan tidak ada balasan sama sekali
("Tidak ada balasan dari server. Laporan belum tentu tersimpan; coba kirim lagi.").
Pesan "Periksa koneksi internet" untuk kasus tanpa balasan dihapus karena
penyebabnya belum pasti. PRD §7.3 dan tabel §14 diperbarui.

**Temuan 10 — tab bantu disaring, daftar asrama di-cache.**
`doGet` melewati tab tersembunyi dan tab berawalan `_`, lalu menyimpan hasilnya di
`CacheService` selama 10 menit. `cariSheet_` memakai aturan yang sama, jadi tab
bantu tidak bisa dipaksa jadi tujuan laporan lewat POST langsung. Frontend sudah
menampilkan daftar cadangan lebih dulu; itu kini tercatat resmi di PRD §7.1 dan
§11.5, dan metrik §3.2 diubah menjadi "waktu muat kerangka halaman". PRD §8.1,
§9.1, dan uji T23 diperbarui.

**Uji yang dijalankan (semua terlihat di output).**

| Perintah | Hasil |
| :-- | :-- |
| `node --check` pada JS inline `index.html` | lolos |
| `node --check` pada `Code.gs` | lolos |
| `node --test tests/` | **52 uji, 52 lulus, 0 gagal** (46 → 52) |
| Firefox headless 390 px, state kosong dan state mengirim | Halaman rapi; bilah kemajuan 42% dan tombol "Mengirim…" tampil benar |

**Belum diuji — *unverified*, butuh human dan deployment nyata.**

1. T19: enam kiriman bersamaan ke deployment asli; simulasi hanya membuktikan
   urutannya, bukan perilaku `LockService` sungguhan.
2. T23: tab tersembunyi dan `_log` di spreadsheet asli.
3. T15: foto asli HP 3–8 MB × 3; catat ukuran kiriman dan waktunya di DevTools.
   Perkiraan penghematan dari 2560 px/q0,9 ke 1600 px/q0,75 masih perkiraan
   `solution.md`, belum diukur.
4. Uji ulang T1–T11, T13, T14 setelah deployment versi baru.

**Keputusan terbuka yang disentuh.** Tidak ada yang diubah. D1, D2, D3 tetap OPEN.
Temuan berikutnya yang masih bergerbang: 1 dan 12 (D1), 6 (D2), 8 (D3), 2 (butuh
nilai passcode), 4 dan 11 (mengubah model/konfigurasi, perlu persetujuan).

**File yang diubah.** `Code.gs`, `index.html`, `tests/alur.test.js`,
`tests/halaman.test.js`, PRD §3.2, §6.3, §7.1, §7.2, §7.3, §8.1, §8.5, §9.1,
§11.5, §14, §16, R1, `docs/worklog.md`.

---

## 2026-12-13 · Implementasi baseline PRD: `index.html` + `Code.gs`

**Siapa.** Agen, atas instruksi human: "sesuai prd".

**Arti instruksi.** Bangun produk sesuai PRD apa adanya. Temuan `solution.md`
yang belum mendapat keputusan atau persetujuan **tidak** diterapkan. Ini
mengalahkan urutan kerja di `AGENTS.md` karena instruksi human terbaru berada
di atas semua sumber lain.

**File baru.**

| File | Isi | Acuan |
| :-- | :-- | :-- |
| `index.html` | 811 baris. Satu file, HTML/CSS/JS murni, tanpa dependensi | PRD §7, §11, §12, §13.1 |
| `Code.gs` | 497 baris. `doGet`, `doPost`, fungsi murni, penulisan sheet | PRD §8, §9, §13.1 |
| `tests/logic.test.js` | 24 uji fungsi murni | — |
| `tests/alur.test.js` | 11 uji `doPost` memakai tiruan Spreadsheet/Drive | — |
| `tests/halaman.test.js` | 11 uji statis kontrak `index.html` | — |

**Yang diterapkan, per bagian PRD.**

- §6.3 + §8.5: urutan `lock → validasi → tab → simpan foto → cari header → tulis`.
  Lock diambil di awal, dilepas di `finally` walau ada galat.
- §7.1: field asrama (dari tab, cadangan Tulip/Dahlia/Lili), nomor kamar
  (keypad angka), keterangan, prioritas tanpa nilai bawaan, foto 1–3.
- §7.2: hanya JPG/PNG/WebP, digambar ulang ke canvas, sisi terpanjang 2560 px,
  kualitas 0,9, tidak diperbesar, diproses satu per satu.
- §7.3: validasi klien, tombol "Mengirim…" nonaktif, `text/plain;charset=utf-8`,
  pesan server dan pesan jaringan dibedakan, isi form tidak hilang saat gagal,
  layar konfirmasi tanpa muat ulang.
- §8.2: pesan persis `Data belum lengkap.` dan `Prioritas tidak valid.`.
- §8.3: nama `[Asrama]_[NoKamar]_[yyyyMMdd-HHmmss]_[Urutan].jpg`, akses
  "siapa pun yang memiliki tautan", zona waktu Asia/Jakarta.
- §8.4: header dicari di 30 baris pertama, kolom dipetakan dari teks header,
  kamar dinormalkan, keterangan ditambah (bukan ditimpa) dengan awalan tanggal,
  prioritas tertinggi dipertahankan, status hanya diisi bila kosong.
- §9.2: bentuk JSON permintaan dan balasan sama dengan kontrak.
- §11: palet, Playfair Display + DM Sans, hero bergaris diagonal, lencana bulat,
  kartu intro menumpuk ke atas, form maksimal 520 px.
- §12: label di semua input, fokus terlihat, `aria-live` pada pesan status,
  tombol hapus foto berlabel, nyaman di 360 px.
- §14: setiap balasan `doGet`/`doPost` berupa JSON dari `ContentService`.

**Penyimpangan sadar dari teks PRD (3 hal).**

1. `FOLDER_ID` dibaca dari **Script Properties**, bukan ditulis di `Code.gs`.
   `AGENTS.md` melarang ID asli masuk kode. PRD §13.1 dan §15 sudah diperbarui,
   termasuk langkah `simpanKonfigurasi()` dan `ujiIzinDrive()`.
2. Tanggal Lapor ditulis sebagai objek `Date` + `setNumberFormat("yyyy-mm-dd")`,
   bukan string. PRD §8.4 hanya mewajibkan formatnya; objek `Date` satu-satunya
   cara menjamin tampilan itu tidak bergeser oleh locale sheet.
3. Foto yang sudah tersimpan dipindah ke sampah bila penulisan sheet gagal.
   Diperlukan agar PRD §12 "laporan tidak dicatat sebagian" benar-benar berlaku.

**Temuan `solution.md` yang sengaja BELUM diterapkan.**

| Temuan | Alasan |
| :-- | :-- |
| 1 (model data) | Digerbangi D1 yang masih OPEN |
| 2 (passcode, honeypot, rate limit) | Butuh nilai passcode asli dari human |
| 3 (pindah lock) | PRD §6.3 menaruh lock di awal; instruksi "sesuai prd" |
| 4 (`request_id`) | Di luar PRD; mengubah §9.2 |
| 5 (1600 px, q0.75) | PRD §7.2 menetapkan 2560 px, kualitas 0,9 |
| 6 (format kamar ketat) | Menggantung pada D2 dan format kamar asli |
| 8 (hentikan `setSharing`) | Digerbangi D3 yang masih OPEN |
| 9 (timeout 60 s, pesan netral) | Di luar PRD; butuh temuan 4 lebih dulu agar jujur |
| 10 (sembunyikan tab, cache) | Di luar PRD; `doGet` masih mengembalikan semua tab |
| 11 (spreadsheet permanen) | Hanya bagian Script Properties yang diambil (wajib) |
| 12 (cocok header ketat) | Digerbangi D1; pencocokan "mengandung" tetap dipakai, tetapi kata kunci per kolom sudah tidak ambigu |
| 13 (penerimaan, `_log`, notifikasi privasi, iOS) | Di luar PRD. Bagian tanggal, sanitasi nama file, dan pembersihan foto sudah masuk karena diwajibkan §12/R5 |

**Masalah yang ditemukan saat QA dan sudah diperbaiki.**

`.bidang label { display:block }` menimpa `.unggah { display:grid }`, sehingga
area unggah tampil satu baris berdesakan (terlihat di tangkapan layar pertama).
Diperbaiki dengan `.bidang > label:not(.unggah)`. Tangkapan layar ulang bersih.

**Uji yang dijalankan (semua terlihat di output).**

| Perintah | Hasil |
| :-- | :-- |
| `node --check` pada JS inline `index.html` | lolos (354 baris skrip) |
| `node --check` pada `Code.gs` (disalin ke `.js`) | lolos |
| `node --test tests/` | **46 uji, 46 lulus, 0 gagal** |
| `python3 -m http.server` + Firefox headless 390×1300 | Halaman, state kosong, form terisi + 3 pratinjau foto + pesan merah, dan layar konfirmasi dirender benar |
| Firefox headless 360×700 | Tata letak tidak pecah di lebar minimum PRD |

**Belum diuji — daftar manual untuk human (semua *unverified*).**

1. Tempel `Code.gs` ke Apps Script, isi `FOLDER_ID`, jalankan `ujiIzinDrive()`,
   deploy versi baru, lalu isi `SCRIPT_URL` di `index.html`.
2. T1 — buka halaman di HP: dropdown berisi Tulip, Dahlia, Lili dari `doGet`.
3. T2 — kirim laporan 3 foto ke kamar baru: satu baris baru, 3 tautan, status
   "Belum Ditangani".
4. T3–T6 — laporan berulang, prioritas naik, prioritas tidak turun, status
   pengurus tidak diubah. (Sudah disimulasikan di `tests/alur.test.js`, tetapi
   belum terhadap Sheet sungguhan.)
5. T7–T11 — tanpa foto, 5 foto, PDF, klik ganda, mode pesawat.
6. T13 — hapus baris judul di atas header, pastikan pencatatan tetap benar.
7. T14 — dua penghuni mengirim bersamaan.
8. T15 — foto asli HP 3–8 MB × 3, ukur waktu dan ukuran kiriman di DevTools.
9. Safari iOS dan Chrome Android sungguhan.

**Keputusan terbuka yang disentuh.** D1, D2, D3 — tidak ada yang diubah.
D3 terlihat langsung di `Code.gs`: `file.setSharing(ANYONE_WITH_LINK, VIEW)`
mengikuti PRD §8.3. Bila D3 dijawab "pengurus saja", baris itu yang dihapus.
Dua masukan human masih dibutuhkan: nilai passcode per asrama dan format nomor
kamar asli.

**File yang diubah.** `index.html`, `Code.gs`, `tests/*.js` (baru), PRD §13.1
dan §15 Tahap 2, `docs/worklog.md`.

---

## 2026-12-13 · Setup git lokal dan bersih-bersih ID

**Siapa.** Agen, atas permintaan human: "use git first for remote repo ill handle my
self, also make .gitignore for every sensitive file".

**Yang dikerjakan.**

1. `git init -b main` di akar repo. Identitas commit diset lokal saja
   (`Artharta19` + email global), tidak mengubah config global.
2. `.gitignore` baru, mengabaikan lima kelompok: `Links/` (ID produksi), rahasia
   dan kredensial (`.env*`, `*.pem`, `*.key`, `credentials.json`, `.clasp.json`),
   ekspor data laporan (`*.csv`, `*.xlsx`, `uploads/`), sampah OS, dan `skills/`.
3. ID asli di PRD diganti placeholder di 3 tempat: §8.3 (`<FOLDER_ID>`),
   §9.1 (`<SHEET_ID>`), §13.1 (`<FOLDER_ID>`). Ditambah satu kalimat di §13.1
   yang menyebut nilai asli hanya ada di `Links/Links.docx`.
4. Commit awal `618b151`: `.gitignore`, `AGENTS.md`, PRD, `solution.md`,
   `inventory.md`, `worklog.md` — 6 file.

**Verifikasi (dijalankan).**

| Perintah | Hasil |
| :-- | :-- |
| `git status --ignored --short` | Hanya `!! Links/` dan `!! skills/` yang diabaikan, sisanya bersih |
| `git grep -E '1z89…\|1gNEh…' HEAD` | Tidak ada hasil — tidak ada ID asli di commit |
| `git log --oneline` | Satu commit: `618b151` |

**Catatan.** Remote belum dibuat. Human memegang sendiri pembuatan repo dan
`git remote add`. Selama remote belum ada, commit hanya tersimpan lokal.

---

## 2026-12-13 · Audit awal: baca semua file, catat kondisi repo

**Siapa.** Agen, atas permintaan human: "read the agents.md file then read all file
in folder including the skill", lalu mencatat log di `docs` dan menyiapkan
pelacakan di GitHub.

**Dibaca.**

| Sumber | Cakupan |
| :-- | :-- |
| `AGENTS.md` | Seluruhnya (aturan, decision log, urutan kerja, konvensi, verifikasi) |
| `docs/PRD — Web Form Lapor Kerusakan Fasilitas Asrama.md` | Seluruhnya, §1–§19 |
| `docs/solution.md` | Seluruhnya: 13 temuan, T16–T23, 3 keputusan |
| `Links/Links.docx` | Diekstrak isinya (dua tautan Google) |
| `skills/*/SKILL.md` | 10 dari 10, seluruh badan file |
| `skills/*/references`, `scripts`, `templates` | Tidak dibaca penuh, sengaja: bahan rujukan on-demand |

**Kondisi yang ditemukan.**

1. Repo hanya berisi dokumen dan pustaka skill. Tidak ada `index.html`, tidak ada
   `Code.gs`. PRD mengasumsikan keduanya ada, jadi seluruh pekerjaan implementasi
   masih di depan.
2. Folder ini belum berupa repo git (`git status` gagal: *not a git repository*).
3. `Links/Links.docx` berisi ID asli spreadsheet dan folder Drive, sama dengan yang
   tercetak di PRD §8.3 dan §9.1.

**Risiko yang dicatat (belum ditindaklanjuti).**

| No | Risiko | Kenapa penting |
| :-- | :-- | :-- |
| L1 | Dua file memuat ID produksi: `Links/Links.docx` dan PRD §8.3/§9.1 | `AGENTS.md` melarang ID asli masuk file atau commit baru. Repo publik akan membocorkan keduanya |
| L2 | Pustaka `skills/` 12 MB, 367 file | Bila ikut di-commit, riwayat repo membengkak dan kode pihak ketiga bercampur dengan kode produk |
| L3 | Mayoritas skill berasumsi React/Tailwind/npm atau API key | Bertentangan dengan hard rule satu `index.html` tanpa build step. Hanya panduan desainnya yang boleh dipakai |
| L4 | PRD §8.4 menulis ke sel bersama; `solution.md` temuan 1 menyebut model ini patah | Bagian dari D1 yang masih OPEN. Implementasi harus mengikuti PRD apa adanya sampai D1 dijawab |

**Keputusan terbuka yang disentuh.** D1, D2, D3 — semuanya masih OPEN dan tidak
diubah. Dua masukan human yang masih dibutuhkan:

- Format nomor kamar yang sebenarnya (temuan 6, menggantung pada D2).
- Nilai passcode per asrama (temuan 2).

**Uji yang dijalankan.** Tidak ada. Belum ada kode untuk diuji, dan tidak ada
perubahan perilaku. Tidak ada hasil uji yang bisa dilaporkan.

**File yang diubah.** `docs/inventory.md` (baru), `docs/worklog.md` (baru).

**Langkah berikutnya.** Sesuai urutan kerja `AGENTS.md`, temuan 2 (kendali
penyalahgunaan) adalah yang pertama — tetapi butuh nilai passcode dari human dan
menyentuh D2. Temuan 3, 4, 5, 6, 9, 10, 11, 13 tidak bergantung pada keputusan dan
bisa dikerjakan lebih dulu.
