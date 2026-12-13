'use strict';

/**
 * Uji statis index.html terhadap hal-hal yang diwajibkan PRD dan AGENTS.md.
 * Jalankan: node --test tests/
 *
 * Ini bukan uji perilaku; ia hanya menjaga agar detail yang mudah hilang
 * (palet, kontrak POST, label aksesibilitas) tidak berubah tanpa sengaja.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const skrip = html.slice(html.indexOf('<script>'), html.lastIndexOf('</script>'));

test('satu file, tanpa framework dan tanpa skrip eksternal', () => {
  assert.equal((html.match(/<script/g) || []).length, 1, 'hanya boleh satu blok <script>');
  assert.equal((html.match(/<script[^>]*\ssrc=/g) || []).length, 0, 'tidak boleh ada <script src>');
  assert.ok(!/react|vue|svelte|jquery|tailwind/i.test(html), 'tidak boleh memakai framework');
  assert.ok(!/type="module"/.test(html), 'tanpa module, tanpa build step');
});

test('palet PRD 11.2 tersimpan sebagai CSS variable', () => {
  const palet = {
    '--hijau-tua': '#1F4D3A',
    '--hijau-sedang': '#2F6B50',
    '--hijau-terang': '#4A8A6A',
    '--krem': '#F4EFE3',
    '--tinta': '#1D2B24',
    '--garis': '#D9D2C0',
    '--merah-galat': '#B3261E'
  };
  Object.keys(palet).forEach((nama) => {
    assert.match(html, new RegExp(nama + ':\\s*' + palet[nama]), nama + ' harus ' + palet[nama]);
  });
});

test('tipografi PRD 11.3 memakai Playfair Display dan DM Sans dengan fallback', () => {
  assert.match(html, /Playfair\+Display/);
  assert.match(html, /DM\+Sans/);
  assert.match(html, /--serif:\s*"Playfair Display",\s*Georgia/);
  assert.match(html, /--sans:\s*"DM Sans",\s*-apple-system/);
});

test('POST memakai text/plain agar tidak ada preflight CORS', () => {
  assert.match(skrip, /setRequestHeader\('Content-Type', 'text\/plain;charset=utf-8'\)/);
  assert.ok(!/application\/json/.test(skrip), 'jangan pakai application/json');
});

test('foto dibatasi 3, 1600 px, kualitas 0,75 (PRD 7.2)', () => {
  assert.match(skrip, /MAKS_FOTO\s*=\s*3/);
  assert.match(skrip, /SISI_MAKS\s*=\s*1600/);
  assert.match(skrip, /MUTU_JPEG\s*=\s*0\.75/);
  assert.match(html, /accept="image\/jpeg,image\/png,image\/webp"/);
});

test('pengiriman memakai XHR dengan bilah kemajuan (PRD 7.2)', () => {
  assert.match(skrip, /new XMLHttpRequest\(\)/);
  assert.match(skrip, /xhr\.upload\.onprogress/);
  assert.match(skrip, /Mengunggah foto… /);
  assert.match(skrip, /Menyimpan laporan…/);
  assert.match(html, /id="progres"/);
});

test('setiap input punya label yang terhubung', () => {
  ['asrama', 'nomor-kamar', 'keterangan', 'prioritas', 'foto'].forEach((id) => {
    assert.match(html, new RegExp('for="' + id + '"'), 'label untuk #' + id);
    assert.match(html, new RegExp('id="' + id + '"'), 'elemen #' + id);
  });
});

test('kiriman punya batas tunggu dan pesan server/jaringan dibedakan (PRD 11.6)', () => {
  assert.match(skrip, /BATAS_KIRIM\s*=\s*60000/);
  assert.match(skrip, /xhr\.timeout = BATAS_KIRIM/);
  assert.match(skrip, /xhr\.ontimeout/);
  assert.match(skrip, /Tidak ada balasan dari server/);
  assert.match(skrip, /Server gagal memproses laporan/);
  assert.ok(!/Periksa koneksi internet, lalu tekan/.test(skrip), 'jangan menyalahkan koneksi saat penyebabnya belum pasti');
});

test('status pengiriman memakai aria-live (PRD 12)', () => {
  assert.match(html, /id="pesan"[^>]*role="status"[^>]*aria-live="polite"/);
});

test('tombol hapus foto berlabel dan tombol kirim menyebut aksi', () => {
  assert.match(skrip, /Hapus foto /, 'aria-label tombol hapus foto');
  assert.match(html, /Kirim laporan/);
  assert.match(skrip, /Mengirim…/);
});

test('daftar asrama punya cadangan Tulip, Dahlia, Lili dan tampil lebih dulu (PRD 7.1)', () => {
  assert.match(skrip, /ASRAMA_CADANGAN\s*=\s*\['Tulip', 'Dahlia', 'Lili'\]/);
  assert.match(skrip, /isiAsrama\(ASRAMA_CADANGAN\)/);
  assert.match(html, /<option value="" selected disabled>Pilih asrama<\/option>/);
});

test('lebar form dibatasi sekitar 520 px dan nyaman di 360 px (PRD 12)', () => {
  assert.match(html, /--lebar:\s*520px/);
  assert.match(html, /max-width:\s*380px/);
});

test('SCRIPT_URL masih placeholder kosong, tanpa URL asli', () => {
  assert.match(skrip, /var SCRIPT_URL = '';/);
  assert.ok(!/https:\/\/script\.google\.com/.test(html), 'URL /exec asli tidak boleh di-commit');
});
