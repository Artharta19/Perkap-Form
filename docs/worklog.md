# Worklog — Form Lapor Kerusakan Fasilitas Asrama

Catatan kerja berurutan waktu. Entri terbaru di paling atas.
Hanya berisi hasil yang benar-benar dijalankan; yang belum diuji ditandai *unverified*.

Status ringkas:

| Item | Status |
| :-- | :-- |
| PRD v1.0 | Ada, jadi baseline |
| `solution.md` (13 temuan) | Ada, jadi urutan kerja |
| Kode produk (`index.html`, `Code.gs`) | **Belum ada** |
| Deployment (Apps Script, Cloudflare) | **Belum ada** |
| Version control | Lokal: repo git `main`, commit awal `618b151`. Remote: belum ada, diurus human |
| Keputusan D1–D3 | **OPEN**, tidak diambil sendiri |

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
