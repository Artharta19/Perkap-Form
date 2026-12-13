'use strict';

/**
 * Uji fungsi murni Code.gs tanpa dependensi.
 * Jalankan: node --test tests/
 *
 * Code.gs dieksekusi di dalam vm tanpa SpreadsheetApp/DriveApp; fungsi yang
 * diuji di sini tidak pernah menyentuh layanan Google.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sumber = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(sumber, sandbox);

const gs = sandbox;

/**
 * Objek/array yang dibuat di dalam vm berasal dari realm lain, sehingga
 * deepStrictEqual menolaknya walau isinya sama. Salin dulu ke realm Node.
 */
function polos(nilai) {
  return JSON.parse(JSON.stringify(nilai));
}

/* ------------------------------------------------------------------ *
 * normalkanNomorKamar / samaNomorKamar — PRD 8.4, T12
 * ------------------------------------------------------------------ */

test('normalkanNomorKamar menyamakan "101", 101, dan "101 "', () => {
  assert.equal(gs.normalkanNomorKamar('101'), 101);
  assert.equal(gs.normalkanNomorKamar(' 101 '), 101);
  assert.equal(gs.normalkanNomorKamar(101), 101);
  assert.equal(gs.normalkanNomorKamar('0101'), 101);
});

test('normalkanNomorKamar membiarkan nilai kosong tetap kosong', () => {
  assert.equal(gs.normalkanNomorKamar(''), '');
  assert.equal(gs.normalkanNomorKamar('   '), '');
  assert.equal(gs.normalkanNomorKamar(null), '');
  assert.equal(gs.normalkanNomorKamar(undefined), '');
});

test('normalkanNomorKamar mengembalikan teks apa adanya bila bukan angka', () => {
  assert.equal(gs.normalkanNomorKamar('A12'), 'A12');
  assert.equal(gs.normalkanNomorKamar(' A12 '), 'A12');
});

test('perilaku longgar Number("1e3") masih berlaku (temuan 6 menunggu D2)', () => {
  // Catatan: finding 6 di solution.md menggantung pada keputusan D2.
  // Uji ini merekam perilaku PRD saat ini, bukan mengesahkannya.
  assert.equal(gs.normalkanNomorKamar('1e3'), 1000);
});

test('samaNomorKamar hanya cocok untuk kamar bernilai sama dan tidak kosong', () => {
  assert.equal(gs.samaNomorKamar('101 ', 101), true);
  assert.equal(gs.samaNomorKamar(101, '101'), true);
  assert.equal(gs.samaNomorKamar('', ''), false);
  assert.equal(gs.samaNomorKamar('A12', 'a12'), false);
  assert.equal(gs.samaNomorKamar('101', '102'), false);
});

/* ------------------------------------------------------------------ *
 * gabungKeterangan — PRD 8.4, B2, R5
 * ------------------------------------------------------------------ */

test('gabungKeterangan mengisi sel kosong dengan tanggal di depan', () => {
  assert.equal(
    gs.gabungKeterangan('', 'Lampu mati.', '2026-12-13'),
    '[2026-12-13] Lampu mati.'
  );
});

test('gabungKeterangan menambah di bawah teks lama, tidak menimpa', () => {
  assert.equal(
    gs.gabungKeterangan('[2026-12-01] Kran bocor.', 'Lampu mati.', '2026-12-13'),
    '[2026-12-01] Kran bocor.\n[2026-12-13] Lampu mati.'
  );
});

test('gabungKeterangan menjaga teks pengguna tidak dibaca sebagai rumus', () => {
  const hasil = gs.gabungKeterangan(null, '=IMPORTXML("http://x")', '2026-12-13');
  assert.ok(hasil.startsWith('['), 'sel harus diawali "["');
  assert.ok(!hasil.startsWith('='));
});

/* ------------------------------------------------------------------ *
 * pilihPrioritas — PRD 8.4, B3, T4, T5
 * ------------------------------------------------------------------ */

test('prioritas tertinggi yang dipertahankan', () => {
  assert.equal(gs.pilihPrioritas('Sedang', 'Tinggi'), 'Tinggi'); // T4
  assert.equal(gs.pilihPrioritas('Tinggi', 'Rendah'), 'Tinggi'); // T5
  assert.equal(gs.pilihPrioritas('Rendah', 'Sedang'), 'Sedang');
  assert.equal(gs.pilihPrioritas('Tinggi', 'Tinggi'), 'Tinggi');
});

test('prioritas diisi bila sel masih kosong', () => {
  assert.equal(gs.pilihPrioritas('', 'Rendah'), 'Rendah');
  assert.equal(gs.pilihPrioritas(null, 'Sedang'), 'Sedang');
});

/* ------------------------------------------------------------------ *
 * gabungTautanFoto / statusAwal — PRD 8.4
 * ------------------------------------------------------------------ */

test('gabungTautanFoto menambah satu tautan per baris', () => {
  assert.equal(gs.gabungTautanFoto('', ['https://a', 'https://b']), 'https://a\nhttps://b');
  assert.equal(gs.gabungTautanFoto('https://lama', ['https://baru']), 'https://lama\nhttps://baru');
  assert.equal(gs.gabungTautanFoto('https://lama', []), 'https://lama');
});

test('statusAwal hanya mengisi status yang masih kosong', () => {
  assert.equal(gs.statusAwal(''), 'Belum Ditangani');
  assert.equal(gs.statusAwal(null), 'Belum Ditangani');
  assert.equal(gs.statusAwal('Dalam Proses'), 'Dalam Proses'); // T6
  assert.equal(gs.statusAwal('Selesai'), 'Selesai');
});

/* ------------------------------------------------------------------ *
 * validasiLaporan — PRD 8.2
 * ------------------------------------------------------------------ */

function isiValid(tambahan) {
  return Object.assign({
    asrama: 'Tulip',
    nomor_kamar: '101',
    keterangan: 'Lampu mati.',
    prioritas: 'Sedang',
    fotos: [{ mimeType: 'image/jpeg', base64: 'AAAA' }]
  }, tambahan || {});
}

test('validasiLaporan menolak field wajib yang kosong dengan pesan PRD', () => {
  ['asrama', 'nomor_kamar', 'keterangan'].forEach((kunci) => {
    const hasil = gs.validasiLaporan(isiValid({ [kunci]: '   ' }));
    assert.equal(hasil.ok, false, kunci + ' harus ditolak');
    assert.equal(hasil.message, 'Data belum lengkap.');
  });
});

test('validasiLaporan menolak prioritas di luar daftar', () => {
  const hasil = gs.validasiLaporan(isiValid({ prioritas: 'tinggi' }));
  assert.equal(hasil.ok, false);
  assert.equal(hasil.message, 'Prioritas tidak valid.');
});

test('validasiLaporan menerima isian lengkap dan menormalkan kamar', () => {
  const hasil = gs.validasiLaporan(isiValid({ nomor_kamar: ' 101 ' }));
  assert.equal(hasil.ok, true);
  assert.equal(hasil.data.nomorKamar, 101);
  assert.equal(hasil.data.prioritas, 'Sedang');
});

test('validasiLaporan memotong foto menjadi maksimal 3', () => {
  const banyak = [1, 2, 3, 4, 5].map((n) => ({ mimeType: 'image/jpeg', base64: 'AAAA' }));
  const hasil = gs.validasiLaporan(isiValid({ fotos: banyak }));
  assert.equal(hasil.data.fotos.length, 3);
});

/* ------------------------------------------------------------------ *
 * cariKolomHeader — PRD 8.4, 14, T13
 * ------------------------------------------------------------------ */

function tabContoh() {
  const baris = [];
  for (let i = 0; i < 7; i += 1) baris.push(['', '', '', '', '', '', '']);
  baris.push([
    '',
    'Nomor Kamar Asrama',
    'Keterangan Kerusakan Fasilitas Kamar',
    'Foto Kerusakan',
    'Tanggal Lapor',
    'Prioritas',
    'Status Perbaikan'
  ]);
  baris.push(['', 101, 'Lampu mati.', 'https://foto', '2026-12-13', 'Sedang', 'Belum Ditangani']);
  return baris;
}

test('cariKolomHeader menemukan header di baris 8 dan memetakan 6 kolom', () => {
  const hasil = gs.cariKolomHeader(tabContoh());
  assert.equal(hasil.ok, true);
  assert.equal(hasil.headerBaris, 8);
  assert.deepEqual(polos(hasil.kolom), {
    kamar: 2,
    keterangan: 3,
    foto: 4,
    tanggal: 5,
    prioritas: 6,
    status: 7
  });
});

test('cariKolomHeader tidak tertukar antara "Nomor Kamar" dan "Keterangan … Kamar"', () => {
  const tabel = tabContoh();
  tabel[7][1] = '';
  const hasil = gs.cariKolomHeader(tabel);
  assert.equal(hasil.ok, false);
  assert.ok(hasil.hilang.includes('Nomor Kamar Asrama'));
});

test('cariKolomHeader melaporkan header yang hilang beserta labelnya', () => {
  const tabel = tabContoh();
  tabel[7][3] = '';
  const hasil = gs.cariKolomHeader(tabel);
  assert.equal(hasil.ok, false);
  assert.deepEqual(polos(hasil.hilang), ['Foto Kerusakan']);
});

test('cariKolomHeader mengembalikan gagal bila header tidak ada sama sekali', () => {
  const hasil = gs.cariKolomHeader([['Rekap Laporan']]);
  assert.equal(hasil.ok, false);
  assert.deepEqual(polos(hasil.hilang), ['Nomor Kamar Asrama']);
});

/* ------------------------------------------------------------------ *
 * Nama file — PRD 8.3, R5
 * ------------------------------------------------------------------ */

test('namaFileFoto mengikuti pola PRD', () => {
  assert.equal(
    gs.namaFileFoto('Tulip', 101, '20261213-081500', 1, 'jpg'),
    'Tulip_101_20261213-081500_1.jpg'
  );
});

test('namaFileFoto membuang karakter berbahaya dari masukan pengguna', () => {
  const nama = gs.namaFileFoto('Tulip/../', '10 1', '20261213-081500', 2, 'jpg');
  assert.equal(nama, 'Tulip_101_20261213-081500_2.jpg');
  assert.ok(!nama.includes('/'));
  assert.ok(!nama.includes('..'));
});

test('bersihkanBagianNama memberi pengganti bila hasil kosong', () => {
  assert.equal(gs.bersihkanBagianNama('///'), 'X');
  assert.equal(gs.bersihkanBagianNama(null), 'X');
  assert.equal(gs.bersihkanBagianNama('a'.repeat(40)).length, 20);
});

test('ekstensiDariMime hanya menerima tiga format PRD', () => {
  assert.equal(gs.ekstensiDariMime('image/jpeg'), 'jpg');
  assert.equal(gs.ekstensiDariMime('image/png'), 'png');
  assert.equal(gs.ekstensiDariMime('image/webp'), 'webp');
  assert.equal(gs.ekstensiDariMime('IMAGE/JPEG'), 'jpg');
  assert.equal(gs.ekstensiDariMime('image/heic'), '');
  assert.equal(gs.ekstensiDariMime('application/pdf'), '');
  assert.equal(gs.ekstensiDariMime(null), '');
});
