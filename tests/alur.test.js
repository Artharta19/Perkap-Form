'use strict';

/**
 * Uji alur doGet/doPost memakai tiruan SpreadsheetApp, DriveApp, dan kawan-kawan.
 * Jalankan: node --test tests/
 *
 * Ini SIMULASI, bukan pengujian terhadap Google sungguhan. Tujuannya menangkap
 * kesalahan urutan/kolom pada tulisLaporan_ sebelum kode ditempel ke Apps Script.
 * Uji nyata terhadap Sheet dan Drive tetap ada di daftar manual (PRD 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SUMBER = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');

/* ------------------------------------------------------------------ *
 * Tiruan spreadsheet
 * ------------------------------------------------------------------ */

function buatSheet(nama, baris, urutan) {
  const sel = baris.map((r) => r.slice());
  let gagalTulis = false;
  let tersembunyi = false;
  const catat = (jejak) => {
    if (urutan) urutan.push(jejak);
  };

  function pastikan(r, c) {
    while (sel.length < r) sel.push([]);
    while (sel[r - 1].length < c) sel[r - 1].push('');
  }

  function kosong(nilai) {
    return String(nilai === null || nilai === undefined ? '' : nilai).trim() === '';
  }

  return {
    nama: nama,
    isi: sel,
    get gagalTulis() {
      return gagalTulis;
    },
    set gagalTulis(nilai) {
      gagalTulis = nilai;
    },
    get tersembunyi() {
      return tersembunyi;
    },
    set tersembunyi(nilai) {
      tersembunyi = nilai;
    },
    isSheetHidden: () => tersembunyi,
    getName: () => nama,
    getLastRow() {
      let terakhir = 0;
      sel.forEach((r, i) => {
        if (r.some((v) => !kosong(v))) terakhir = i + 1;
      });
      return terakhir;
    },
    getLastColumn() {
      let lebar = 0;
      sel.forEach((r) => {
        r.forEach((v, i) => {
          if (!kosong(v) && i + 1 > lebar) lebar = i + 1;
        });
      });
      return lebar;
    },
    getRange(row, col, numRows, numCols) {
      const nr = numRows === undefined ? 1 : numRows;
      const nc = numCols === undefined ? 1 : numCols;
      return {
        getValue() {
          pastikan(row, col);
          return sel[row - 1][col - 1];
        },
        setValue(nilai) {
          if (gagalTulis) throw new Error('Spreadsheet error');
          catat('tulis');
          pastikan(row, col);
          sel[row - 1][col - 1] = nilai;
          return this;
        },
        getValues() {
          const hasil = [];
          for (let r = row; r < row + nr; r += 1) {
            const satu = [];
            for (let c = col; c < col + nc; c += 1) {
              pastikan(r, c);
              satu.push(sel[r - 1][c - 1]);
            }
            hasil.push(satu);
          }
          return hasil;
        },
        setNumberFormat() {
          return this;
        }
      };
    }
  };
}

function tabAsrama() {
  const baris = [];
  baris.push(['', 'REKAP LAPORAN', '', '', '', '', '']);
  for (let i = 0; i < 6; i += 1) baris.push(['', '', '', '', '', '', '']);
  baris.push([
    '',
    'Nomor Kamar Asrama',
    'Keterangan Kerusakan Fasilitas Kamar',
    'Foto Kerusakan',
    'Tanggal Lapor',
    'Prioritas',
    'Status Perbaikan'
  ]);
  baris.push(['', 101, '[2026-12-01] Kran bocor.', 'https://lama/1.jpg', '2026-12-01', 'Sedang', 'Dalam Proses']);
  return baris;
}

/* ------------------------------------------------------------------ *
 * Tiruan layanan Google
 * ------------------------------------------------------------------ */

function pasang(sheetTab) {
  const fotoTersimpan = [];
  const kegiatan = {
    lock: 0,
    lepas: 0,
    dihapus: [],
    formatTanggal: [],
    urutan: sheetTab.urutan,
    getSheets: 0,
    cacheGet: 0,
    cachePut: 0
  };
  const cache = new Map();

  const file = (blob) => ({
    nama: blob.nama,
    dibagikan: null,
    trashed: false,
    setSharing(akses, izin) {
      this.dibagikan = { akses: akses, izin: izin };
      return this;
    },
    getUrl() {
      return 'https://drive.test/' + blob.nama;
    },
    setTrashed(v) {
      this.trashed = v;
      kegiatan.dihapus.push(this.nama);
      return this;
    }
  });

  const sandbox = {
    console: console,
    Logger: { log() {} },
    SpreadsheetApp: {
      getActive() {
        return {
          getSheets: () => {
            kegiatan.getSheets += 1;
            return sheetTab.list.map((s) => ({
              getName: () => s.nama,
              isSheetHidden: () => s.isSheetHidden()
            }));
          },
          getSheetByName: (nama) => sheetTab.list.find((s) => s.nama === nama) || null
        };
      }
    },
    LockService: {
      getScriptLock() {
        return {
          waitLock() {
            if (sheetTab.sibuk) throw new Error('Lock timeout: another process');
            kegiatan.lock += 1;
            kegiatan.urutan.push('lock');
          },
          releaseLock() {
            kegiatan.lepas += 1;
          }
        };
      }
    },
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: () => 'FOLDER-ID-TIRUAN' })
    },
    CacheService: {
      getScriptCache() {
        return {
          get(kunci) {
            kegiatan.cacheGet += 1;
            return cache.has(kunci) ? cache.get(kunci) : null;
          },
          put(kunci, nilai) {
            kegiatan.cachePut += 1;
            cache.set(kunci, nilai);
          },
          remove(kunci) {
            cache.delete(kunci);
          }
        };
      }
    },
    Utilities: {
      formatDate(tanggal, zona, pola) {
        const d = new Date(tanggal);
        const dua = (n) => String(n).padStart(2, '0');
        const bagian = {
          yyyy: d.getFullYear(),
          MM: dua(d.getMonth() + 1),
          dd: dua(d.getDate()),
          HH: dua(d.getHours()),
          mm: dua(d.getMinutes()),
          ss: dua(d.getSeconds())
        };
        kegiatan.formatTanggal.push(pola);
        return pola.replace(/yyyy|MM|dd|HH|mm|ss/g, (t) => bagian[t]);
      },
      base64Decode(teks) {
        if (!teks || teks === 'RUSAK') throw new Error('base64 tidak valid');
        return [1, 2, 3];
      },
      newBlob(bytes, mime, nama) {
        return { bytes: bytes, mime: mime, nama: nama };
      }
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      Permission: { VIEW: 'VIEW' },
      getFolderById(id) {
        kegiatan.folder = id;
        return {
          getName: () => 'Folder Foto',
          createFile(blob) {
            if (sheetTab.gagalSimpanFoto) throw new Error('Access denied: DriveApp');
            const f = file(blob);
            kegiatan.urutan.push('foto');
            fotoTersimpan.push(f);
            return f;
          }
        };
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(teks) {
        const out = { isi: teks, mime: '', setMimeType(m) { out.mime = m; return out; } };
        return out;
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(SUMBER, sandbox);
  sandbox.__kegiatan = kegiatan;
  sandbox.__foto = fotoTersimpan;
  return sandbox;
}

function lembarKosong() {
  const urutan = [];
  const tab = buatSheet('Tulip', tabAsrama(), urutan);
  const dahlia = buatSheet('Dahlia', tabAsrama(), urutan);
  const bantu = buatSheet('_log', [['waktu', 'status']], urutan);
  const rekap = buatSheet('Rekap', [['Total Laporan', 3]], urutan);
  rekap.tersembunyi = true;
  return {
    list: [tab, dahlia, bantu, rekap],
    tab: tab,
    dahlia: dahlia,
    bantu: bantu,
    rekap: rekap,
    urutan: urutan,
    gagalSimpanFoto: false,
    sibuk: false
  };
}

function kirim(pesan) {
  return { postData: { contents: JSON.stringify(pesan) } };
}

function isi(ubah) {
  return Object.assign({
    asrama: 'Tulip',
    nomor_kamar: '101',
    keterangan: 'Lampu utama mati.',
    prioritas: 'Tinggi',
    fotos: [{ filename: 'foto1.jpg', mimeType: 'image/jpeg', base64: 'AAAA' }]
  }, ubah || {});
}

/* ------------------------------------------------------------------ *
 * Uji
 * ------------------------------------------------------------------ */

test('doGet hanya mengembalikan tab asrama, bukan tab bantu atau tersembunyi (T23)', () => {
  const gs = pasang(lembarKosong());
  const hasil = JSON.parse(gs.doGet().isi);
  assert.deepEqual(hasil, { status: 'ok', asrama: ['Tulip', 'Dahlia'] });
});

test('doGet memakai cache sehingga spreadsheet tidak dibaca ulang', () => {
  const dunia = lembarKosong();
  const gs = pasang(dunia);

  const pertama = JSON.parse(gs.doGet().isi);
  const kedua = JSON.parse(gs.doGet().isi);

  assert.deepEqual(pertama, kedua);
  assert.equal(dunia.list.length, 4);
  assert.equal(gs.__kegiatan.getSheets, 1, 'getSheets cukup sekali');
  assert.equal(gs.__kegiatan.cachePut, 1);
});

test('doPost menolak tab bantu dan tab tersembunyi sebagai asrama', () => {
  const gs = pasang(lembarKosong());
  assert.deepEqual(
    JSON.parse(gs.doPost(kirim(isi({ asrama: '_log' }))).isi),
    { status: 'error', message: 'Asrama tidak ditemukan.' }
  );
  assert.deepEqual(
    JSON.parse(gs.doPost(kirim(isi({ asrama: 'Rekap' }))).isi),
    { status: 'error', message: 'Asrama tidak ditemukan.' }
  );
});

test('doPost mencatat laporan kamar yang sudah ada di baris yang sama (T3, T4)', () => {
  const dunia = lembarKosong();
  const gs = pasang(dunia);

  const balasan = JSON.parse(gs.doPost(kirim(isi())).isi);
  assert.equal(balasan.status, 'ok');
  assert.equal(balasan.baris, 9);

  const baris = dunia.tab.isi[8];
  assert.equal(baris[1], 101, 'nomor kamar tidak berubah');
  assert.match(String(baris[2]), /^\[2026-12-01\] Kran bocor\.\n\[\d{4}-\d{2}-\d{2}\] Lampu utama mati\.$/);
  assert.match(String(baris[3]), /^https:\/\/lama\/1\.jpg\nhttps:\/\/drive\.test\/Tulip_101_.*_1\.jpg$/);
  assert.equal(baris[5], 'Tinggi', 'prioritas tertinggi dipertahankan');
  assert.equal(baris[6], 'Dalam Proses', 'status pengurus tidak diubah (T6)');
});

test('doPost membuka baris baru untuk kamar yang belum ada (B7)', () => {
  const dunia = lembarKosong();
  const gs = pasang(dunia);

  const balasan = JSON.parse(gs.doPost(kirim(isi({ nomor_kamar: ' 205 ' }))).isi);
  assert.equal(balasan.status, 'ok');
  assert.equal(balasan.baris, 10, 'baris kosong pertama di bawah header');

  const baris = dunia.tab.isi[9];
  assert.equal(baris[1], 205, 'nomor kamar ditulis sebagai angka');
  assert.match(String(baris[2]), /^\[\d{4}-\d{2}-\d{2}\] Lampu utama mati\.$/);
  assert.equal(baris[5], 'Tinggi');
  assert.equal(baris[6], 'Belum Ditangani');
});

test('doPost menolak asrama yang bukan tab dengan pesan PRD', () => {
  const gs = pasang(lembarKosong());
  const balasan = JSON.parse(gs.doPost(kirim(isi({ asrama: 'Melati' }))).isi);
  assert.deepEqual(balasan, { status: 'error', message: 'Asrama tidak ditemukan.' });
});

test('doPost menolak data tidak lengkap dan prioritas salah', () => {
  const gs = pasang(lembarKosong());
  assert.equal(JSON.parse(gs.doPost(kirim(isi({ keterangan: ' ' }))).isi).message, 'Data belum lengkap.');
  assert.equal(JSON.parse(gs.doPost(kirim(isi({ prioritas: 'Tinggi ' }))).isi).status, 'ok');
  assert.equal(JSON.parse(gs.doPost(kirim(isi({ prioritas: 'Darurat' }))).isi).message, 'Prioritas tidak valid.');
});

test('doPost menyebut nama tab bila header tidak ditemukan (PRD 14)', () => {
  const dunia = lembarKosong();
  dunia.tab.isi[7][3] = '';
  const gs = pasang(dunia);

  const balasan = JSON.parse(gs.doPost(kirim(isi())).isi);
  assert.equal(balasan.status, 'error');
  assert.equal(balasan.message, 'Header "Foto Kerusakan" tidak ditemukan di tab Tulip.');
});

test('lock diambil setelah foto tersimpan (temuan 3)', () => {
  const dunia = lembarKosong();
  const gs = pasang(dunia);

  gs.doPost(kirim(isi({
    fotos: [1, 2, 3].map(() => ({ mimeType: 'image/jpeg', base64: 'AAAA' }))
  })));

  const jejak = dunia.urutan;
  assert.equal(jejak.filter((j) => j === 'foto').length, 3);
  assert.ok(jejak.indexOf('lock') > jejak.lastIndexOf('foto'),
    'lock harus diambil sesudah semua foto tersimpan: ' + jejak.join(' > '));
  assert.ok(jejak.indexOf('tulis') > jejak.indexOf('lock'),
    'tulis sheet harus di dalam lock: ' + jejak.join(' > '));
});

test('lock yang tidak didapat dibalas "Server sedang sibuk, coba lagi." dan foto dibersihkan', () => {
  const dunia = lembarKosong();
  dunia.sibuk = true;
  const gs = pasang(dunia);

  const balasan = JSON.parse(gs.doPost(kirim(isi({
    fotos: [1, 2].map(() => ({ mimeType: 'image/jpeg', base64: 'AAAA' }))
  }))).isi);

  assert.deepEqual(balasan, { status: 'error', message: 'Server sedang sibuk, coba lagi.' });
  assert.equal(gs.__foto.filter((f) => f.trashed).length, 2, 'foto tidak boleh tertinggal');
  assert.equal(gs.__kegiatan.lepas, 0, 'tidak ada lock yang dilepas');
});

test('lock selalu dilepas walau penyimpanan foto gagal', () => {
  const dunia = lembarKosong();
  dunia.gagalSimpanFoto = true;
  const gs = pasang(dunia);

  const balasan = JSON.parse(gs.doPost(kirim(isi())).isi);
  assert.equal(balasan.status, 'error');
  assert.match(balasan.message, /Access denied: DriveApp/, 'penyebab disebutkan (PRD 14)');
  assert.equal(gs.__kegiatan.lock, 0, 'lock belum perlu diambil saat foto gagal (temuan 3)');
  assert.equal(gs.__kegiatan.lepas, 0);
});

test('foto dihapus bila penulisan sheet gagal, tidak ada laporan separuh (PRD 12)', () => {
  const dunia = lembarKosong();
  dunia.tab.gagalTulis = true;
  const gs = pasang(dunia);

  const balasan = JSON.parse(gs.doPost(kirim(isi({
    fotos: [1, 2].map(() => ({ mimeType: 'image/jpeg', base64: 'AAAA' }))
  }))).isi);

  assert.equal(balasan.status, 'error');
  assert.equal(gs.__foto.length, 2, 'dua foto sempat tersimpan');
  assert.equal(gs.__foto.filter((f) => f.trashed).length, 2, 'keduanya dipindah ke sampah');
  assert.equal(gs.__kegiatan.lepas, 1);
  assert.match(balasan.message, /Spreadsheet error/, 'penyebab diteruskan ke pengguna');
});

test('foto disimpan ke folder dari Script Properties dengan nama PRD', () => {
  const dunia = lembarKosong();
  const gs = pasang(dunia);

  gs.doPost(kirim(isi({
    fotos: [1, 2, 3, 4].map((n) => ({ mimeType: 'image/jpeg', base64: 'AAAA' }))
  })));

  assert.equal(gs.__kegiatan.folder, 'FOLDER-ID-TIRUAN');
  assert.equal(gs.__foto.length, 3, 'foto keempat diabaikan');
  assert.match(gs.__foto[0].nama, /^Tulip_101_\d{8}-\d{6}_1\.jpg$/);
  assert.deepEqual(gs.__foto[0].dibagikan, { akses: 'ANYONE_WITH_LINK', izin: 'VIEW' });
});

test('body yang bukan JSON dibalas JSON, bukan halaman galat', () => {
  const gs = pasang(lembarKosong());
  const balasan = JSON.parse(gs.doPost({ postData: { contents: 'bukan json' } }).isi);
  assert.deepEqual(balasan, { status: 'error', message: 'Data belum lengkap.' });
});

test('doPost tidak menulis apa pun saat validasi gagal', () => {
  const dunia = lembarKosong();
  const gs = pasang(dunia);
  const sebelum = JSON.stringify(dunia.tab.isi);
  gs.doPost(kirim(isi({ asrama: '' })));
  assert.equal(JSON.stringify(dunia.tab.isi), sebelum);
});
