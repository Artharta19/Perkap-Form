# Inventory — apa yang ada di repo ini

Diperbarui: 2026-12-13 · Total 371 file (367 di antaranya isi `skills/`) · ~12 MB.

Dokumen ini mencatat isi folder, siapa pemiliknya, dan apakah relevan untuk proyek
Form Lapor Kerusakan. Dipakai bersama `docs/worklog.md`.

## 1. Akar repo

| Path | Tipe | Isi | Relevansi |
| :-- | :-- | :-- | :-- |
| `AGENTS.md` | aturan kerja | Hard rules, decision log D1–D3, urutan kerja temuan, konvensi kode, aturan verifikasi | Mengikat. Dibaca lebih dulu setiap tugas |
| `docs/PRD — Web Form Lapor Kerusakan Fasilitas Asrama.md` | spesifikasi | PRD v1.0, 19 bagian, bahasa Indonesia | Baseline produk |
| `docs/solution.md` | uji tekan | 13 temuan (Problem → Proof → Fix), tes T16–T23, 3 keputusan terbuka | Sumber urutan kerja |
| `Links/Links.docx` | tautan | Dua tautan: spreadsheet "SPS" dan folder Drive foto | Sumber ID asli. Lihat §3 |
| `skills/` | pustaka skill | 10 skill desain/frontend, 367 file | Referensi. Lihat §4 |
| `index.html` | frontend | Satu file: form, unggah foto, layar konfirmasi | Baseline PRD §7, §11, §12 |
| `Code.gs` | backend | `doGet`, `doPost`, fungsi murni, penulisan sheet | Baseline PRD §8, §9 |
| `tests/` | uji | 3 file, 52 uji `node:test` tanpa dependensi | Menjaga logika, alur `doPost`, dan kontrak |

## 2. Dokumen di `docs/`

| File | Status |
| :-- | :-- |
| PRD v1.0 | Ada, lengkap 19 bagian. Baseline |
| `solution.md` | Ada, 13 temuan. Dipakai sebagai urutan kerja |
| `inventory.md` | Dokumen ini |
| `worklog.md` | Catatan kerja berurutan waktu |
| `DEPLOY.md` | Panduan deploy langkah demi langkah, termasuk aturan akun dan masalah yang sudah pernah terjadi |

## 3. `Links/Links.docx` — hati-hati

File ini berisi **ID asli** spreadsheet dan folder Drive. Nilainya sama dengan yang
tercetak di PRD §8.3 dan §9.1. Menurut `AGENTS.md`, ID asli tidak boleh disalin ke
file, dokumen, log, atau commit message baru.

Konsekuensi untuk version control:

- `Links/Links.docx` dan PRD sama-sama memuat ID produksi.
- Repo ini **tidak boleh** dibuat publik apa adanya. Lihat catatan di `worklog.md`.

## 4. `skills/` — 10 skill

Semua skill dibaca sampai `SKILL.md`-nya. File `references/`, `scripts/`, dan
`templates/` di dalamnya **tidak** dibaca baris per baris; itu bahan rujukan
on-demand sesuai tabel routing tiap skill.

| Skill | Isi | Dipakai untuk proyek ini? |
| :-- | :-- | :-- |
| `web-design-engineer` | 39 file. Workflow desain, kalibrasi 5 dial, 25 style recipe, critique guide, browser acceptance | **Ya, sebagai panduan.** Untuk arah visual dan self-check §11 PRD |
| `frontend-design` | 2 file. Arah estetika, tipografi, anti-cliché AI, penulisan copy | **Ya, sebagai panduan.** Relevan untuk §11.6 (prinsip teks) |
| `ui-ux-pro-max` | 89 file. 141 pedoman UX, 74 pasangan font, 194 palet, 105 ikon, 23 stack | **Sebagian.** Hanya kategori `ux` yang berlaku. Butuh Python |
| `design` | 41 file. Router ke brand/CIP/logo/slides/banner/ikon, butuh API key Gemini | **Tidak.** Di luar lingkup PRD §4.2 |
| `design-system` | 31 file. Token 3 lapis, spesifikasi komponen, slide | **Tidak langsung.** PRD sudah menetapkan palet §11.2 |
| `brand` | 18 file. Voice, identitas visual, checklist konsistensi | **Tidak sekarang.** Menunggu jawaban logo (PRD §19 no. 5) |
| `banner-design` | 2 file. Ukuran & gaya banner | **Tidak.** Tidak ada banner di PRD |
| `slides` | 6 file. Presentasi HTML + Chart.js | **Tidak.** Di luar lingkup |
| `ui-styling` | 98 file, 5,8 MB (mayoritas font TTF). shadcn/ui, Tailwind, React | **Tidak.** Bertentangan dengan hard rule: satu `index.html`, tanpa framework, tanpa npm |
| `install-anti-slop` | 41 file. Plugin Oxlint vendored | **Tidak.** Tidak ada toolchain JS di proyek ini |

Kesimpulan penting: mayoritas skill mengasumsikan React/Tailwind/npm atau API key
pihak ketiga. Hard rule `AGENTS.md` melarang semuanya. Yang boleh dipakai hanya
**panduan desainnya**, bukan kode, dependensi, atau script-nya.

## 5. Yang belum ada

| Item | Sumber acuan |
| :-- | :-- |
| `SCRIPT_URL` di `index.html` | PRD §13.1 — masih `''`, butuh URL `/exec` dari human |
| `FOLDER_ID` di Script Properties | PRD §13.1 — diisi saat setup, bukan di kode |
| Deployment Apps Script dan Cloudflare | PRD §15 — menunggu human |
| Keputusan D1–D3 serta nilai passcode dan format nomor kamar | `AGENTS.md` |
