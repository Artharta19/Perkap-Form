/**
 * Backend Google Apps Script — Web Form Lapor Kerusakan Fasilitas Asrama.
 *
 * Baseline PRD v1.0 (docs/PRD — Web Form Lapor Kerusakan Fasilitas Asrama.md).
 * Temuan solution.md 1–13 BELUM diterapkan; lihat docs/worklog.md untuk daftar
 * yang masih menunggu keputusan atau persetujuan human.
 *
 * Runtime V8, zona waktu Asia/Jakarta. Script terikat pada spreadsheet data
 * (Extensions > Apps Script), jadi spreadsheet diambil lewat getActive().
 *
 * Konfigurasi rahasia dibaca dari Script Properties, tidak ditulis di kode:
 *   FOLDER_ID  ID folder Drive tempat foto disimpan (PRD 8.3).
 * Jalankan simpanKonfigurasi() sekali dari editor setelah mengisi nilainya.
 */

var TZ = 'Asia/Jakarta';
var MAKS_FOTO = 3;
var STATUS_DEFAULT = 'Belum Ditangani';
var PRIORITAS = ['Rendah', 'Sedang', 'Tinggi'];
var BOBOT_PRIORITAS = { Rendah: 1, Sedang: 2, Tinggi: 3 };
var EKSTENSI = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var BATAS_CARI_HEADER = 30;
var KUNCI_ASRAMA = 'daftar_asrama';
var UMUR_CACHE_DETIK = 600;

// Urutan kunci = urutan prioritas pencocokan header.
var KOLOM = [
  { kunci: 'kamar', uji: 'nomor kamar', label: 'Nomor Kamar Asrama' },
  { kunci: 'keterangan', uji: 'keterangan', label: 'Keterangan Kerusakan Fasilitas Kamar' },
  { kunci: 'foto', uji: 'foto', label: 'Foto Kerusakan' },
  { kunci: 'tanggal', uji: 'tanggal', label: 'Tanggal Lapor' },
  { kunci: 'prioritas', uji: 'prioritas', label: 'Prioritas' },
  { kunci: 'status', uji: 'status', label: 'Status Perbaikan' }
];

/* ------------------------------------------------------------------ *
 * Endpoint
 * ------------------------------------------------------------------ */

/**
 * GET: daftar asrama = nama semua tab yang memang asrama.
 * Temuan 10: tab tersembunyi dan tab berawalan "_" tidak ikut, hasilnya di-cache.
 * @return {ContentService.TextOutput} JSON {status, asrama} atau {status, message}.
 */
function doGet() {
  try {
    return json_({ status: 'ok', asrama: daftarAsrama_() });
  } catch (galat) {
    return json_({ status: 'error', message: pesanRamah_(galat) });
  }
}

/**
 * POST: validasi, simpan foto, ambil lock, catat ke sheet, balas JSON.
 * Temuan 3: lock hanya dipegang selama penulisan sheet, bukan selama unggah foto.
 * @param {Object} e Event Apps Script berisi postData.
 * @return {ContentService.TextOutput} JSON {status, baris} atau {status, message}.
 */
function doPost(e) {
  var dibuat = [];
  var kunci = null;
  var terkunci = false;

  try {
    var isi = bacaBody_(e);

    var periksa = validasiLaporan(isi);
    if (!periksa.ok) return json_({ status: 'error', message: periksa.message });

    var data = periksa.data;

    // Baca murah lebih dulu: gagal cepat sebelum kuota Drive terpakai.
    var sheet = cariSheet_(data.asrama);
    var header = bacaHeader_(sheet);
    if (!header.ok) {
      return json_({
        status: 'error',
        message: 'Header "' + header.hilang[0] + '" tidak ditemukan di tab ' + data.asrama + '.'
      });
    }

    // Bagian lambat, di luar lock.
    var simpan = simpanFoto_(data.asrama, data.nomorKamar, data.fotos);
    dibuat = simpan.files;

    kunci = LockService.getScriptLock();
    try {
      kunci.waitLock(30000);
      terkunci = true;
    } catch (galatKunci) {
      throw galat_('Server sedang sibuk, coba lagi.');
    }

    var baris = tulisLaporan_(sheet, header, data, simpan.tautan);
    return json_({ status: 'ok', baris: baris });
  } catch (galat) {
    hapusFile_(dibuat);
    Logger.log('doPost gagal: ' + galat);
    return json_({ status: 'error', message: pesanRamah_(galat) });
  } finally {
    if (terkunci) {
      try {
        kunci.releaseLock();
      } catch (abaikan) {
        // Lock sudah lepas sendiri; tidak ada yang perlu dilakukan.
      }
    }
  }
}

/**
 * Jalankan sekali dari editor, setelah mengganti nilai di bawah dengan ID asli.
 * Nilai asli tidak boleh masuk repository (lihat .gitignore).
 */
function simpanKonfigurasi() {
  PropertiesService.getScriptProperties().setProperties({
    FOLDER_ID: 'ISI_ID_FOLDER_DRIVE'
  });
}

/**
 * Jalankan sekali dari editor setelah FOLDER_ID terisi, untuk memicu izin DriveApp
 * (PRD 13.1: izin Drive harus diberikan satu kali, lalu deployment diperbarui).
 */
function ujiIzinDrive() {
  var folderId = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  if (!folderId) throw new Error('FOLDER_ID belum diisi di Script Properties.');
  Logger.log('Folder foto: ' + DriveApp.getFolderById(folderId).getName());
}

/* ------------------------------------------------------------------ *
 * Logika murni — tidak memanggil SpreadsheetApp/DriveApp, diuji Node.
 * ------------------------------------------------------------------ */

/**
 * Normalkan nomor kamar agar "101", 101, dan "101 " dianggap sama (PRD 8.4).
 * @param {*} mentah Nilai dari form atau sel sheet.
 * @return {number|string} Angka bila bisa dibaca sebagai angka, teks rapi bila tidak,
 *   string kosong bila kosong.
 */
function normalkanNomorKamar(mentah) {
  if (mentah === null || mentah === undefined) return '';
  if (typeof mentah === 'number') return isFinite(mentah) ? mentah : '';
  var teks = String(mentah).trim();
  if (teks === '') return '';
  var angka = Number(teks);
  if (isFinite(angka)) return angka;
  return teks;
}

/**
 * @param {*} a Nomor kamar pertama.
 * @param {*} b Nomor kamar kedua.
 * @return {boolean} true bila keduanya nomor kamar yang sama.
 */
function samaNomorKamar(a, b) {
  var kiri = normalkanNomorKamar(a);
  var kanan = normalkanNomorKamar(b);
  if (kiri === '' || kanan === '') return false;
  return kiri === kanan;
}

/**
 * Tambah keterangan di bawah teks lama, diawali tanggal (PRD 8.4, R5).
 * Awalan "[" menjaga teks pengguna tidak dibaca sebagai rumus.
 * @param {*} lama Isi sel keterangan saat ini.
 * @param {string} baru Keterangan dari form.
 * @param {string} tanggalTeks Tanggal format yyyy-MM-dd.
 * @return {string} Isi sel yang baru.
 */
function gabungKeterangan(lama, baru, tanggalTeks) {
  var entri = '[' + tanggalTeks + '] ' + String(baru === null || baru === undefined ? '' : baru);
  var teks = lama === null || lama === undefined ? '' : String(lama).trim();
  if (teks === '') return entri;
  return teks + '\n' + entri;
}

/**
 * Prioritas tertinggi yang pernah dilaporkan dipertahankan (PRD 8.4, B3).
 * @param {*} lama Isi sel prioritas saat ini.
 * @param {string} baru Prioritas dari form.
 * @return {string} Prioritas yang ditulis.
 */
function pilihPrioritas(lama, baru) {
  var teksLama = lama === null || lama === undefined ? '' : String(lama).trim();
  var teksBaru = baru === null || baru === undefined ? '' : String(baru).trim();
  var bobotLama = BOBOT_PRIORITAS[teksLama] || 0;
  var bobotBaru = BOBOT_PRIORITAS[teksBaru] || 0;
  if (bobotBaru === 0) return teksLama;
  if (bobotLama === 0) return teksBaru;
  return bobotBaru > bobotLama ? teksBaru : teksLama;
}

/**
 * Tautan Drive baru ditambahkan di bawah tautan lama, satu per baris (PRD 8.4).
 * @param {*} lama Isi sel foto saat ini.
 * @param {string[]} tautan Tautan baru.
 * @return {string} Isi sel yang baru.
 */
function gabungTautanFoto(lama, tautan) {
  var teks = lama === null || lama === undefined ? '' : String(lama).trim();
  var baru = (tautan || []).filter(function (t) { return String(t).trim() !== ''; }).join('\n');
  if (baru === '') return teks;
  if (teks === '') return baru;
  return teks + '\n' + baru;
}

/**
 * Status "Belum Ditangani" hanya diberikan bila sel masih kosong (PRD 8.4, B4).
 * @param {*} lama Isi sel status saat ini.
 * @return {string} Status yang ditulis.
 */
function statusAwal(lama) {
  var teks = lama === null || lama === undefined ? '' : String(lama).trim();
  return teks === '' ? STATUS_DEFAULT : teks;
}

/**
 * Validasi isi POST (PRD 8.2). Pesan harus sama persis dengan PRD.
 * @param {Object} isi Body JSON yang sudah di-parse.
 * @return {{ok: boolean, message: (string|undefined), data: (Object|undefined)}}
 */
function validasiLaporan(isi) {
  var d = isi || {};
  var asrama = teks_(d.asrama);
  var kamar = teks_(d.nomor_kamar);
  var keterangan = teks_(d.keterangan);
  var prioritas = teks_(d.prioritas);

  if (asrama === '' || kamar === '' || keterangan === '') {
    return { ok: false, message: 'Data belum lengkap.' };
  }
  if (PRIORITAS.indexOf(prioritas) === -1) {
    return { ok: false, message: 'Prioritas tidak valid.' };
  }

  var daftarFoto = Array.isArray(d.fotos) ? d.fotos.slice(0, MAKS_FOTO) : [];
  return {
    ok: true,
    data: {
      asrama: asrama,
      nomorKamar: normalkanNomorKamar(kamar),
      keterangan: keterangan,
      prioritas: prioritas,
      fotos: daftarFoto
    }
  };
}

/**
 * Cari baris header dan petakan kolomnya (PRD 8.4).
 * @param {Array<Array<*>>} rows Nilai 30 baris teratas sheet.
 * @return {{ok: boolean, headerBaris: (number|undefined), kolom: (Object|undefined), hilang: string[]}}
 */
function cariKolomHeader(rows) {
  var batas = Math.min(rows ? rows.length : 0, BATAS_CARI_HEADER);
  for (var r = 0; r < batas; r++) {
    var baris = rows[r] || [];
    var cocok = false;
    for (var c = 0; c < baris.length; c++) {
      if (normalkanTeks(baris[c]).indexOf('nomor kamar') !== -1) {
        cocok = true;
        break;
      }
    }
    if (cocok) return petakanKolom_(baris, r + 1);
  }
  return { ok: false, headerBaris: 0, kolom: {}, hilang: ['Nomor Kamar Asrama'] };
}

/**
 * Bersihkan bagian nama file dari masukan pengguna (PRD 8.3).
 * @param {*} nilai Nilai mentah.
 * @return {string} Hanya huruf dan angka, maksimal 20 karakter.
 */
function bersihkanBagianNama(nilai) {
  var teks = nilai === null || nilai === undefined ? '' : String(nilai);
  var hasil = teks.replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
  return hasil === '' ? 'X' : hasil;
}

/**
 * Nama file foto: [Asrama]_[NoKamar]_[yyyyMMdd-HHmmss]_[Urutan].[ekstensi] (PRD 8.3).
 * @param {string} asrama Nama asrama.
 * @param {*} kamar Nomor kamar.
 * @param {string} capWaktu Format yyyyMMdd-HHmmss.
 * @param {number} urutan Urutan foto mulai 1.
 * @param {string} ekstensi Ekstensi tanpa titik.
 * @return {string} Nama file.
 */
function namaFileFoto(asrama, kamar, capWaktu, urutan, ekstensi) {
  return [
    bersihkanBagianNama(asrama),
    bersihkanBagianNama(kamar),
    String(capWaktu),
    String(urutan)
  ].join('_') + '.' + bersihkanBagianNama(ekstensi);
}

/**
 * @param {string} mimeType Tipe MIME dari klien.
 * @return {string} Ekstensi file, atau string kosong bila tidak diizinkan.
 */
function ekstensiDariMime(mimeType) {
  var kunci = String(mimeType === null || mimeType === undefined ? '' : mimeType).toLowerCase().trim();
  return EKSTENSI[kunci] || '';
}

/* ------------------------------------------------------------------ *
 * Bagian yang menyentuh Google — tidak diuji Node.
 * ------------------------------------------------------------------ */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function teks_(nilai) {
  if (nilai === null || nilai === undefined) return '';
  return String(nilai).trim();
}

function normalkanTeks(nilai) {
  return String(nilai === null || nilai === undefined ? '' : nilai).toLowerCase().replace(/\s+/g, ' ').trim();
}

function pesanRamah_(galat) {
  if (galat && galat.pesanRamah) return galat.pesanRamah;
  // PRD 14: sebutkan penyebabnya, misalnya "Access denied: DriveApp".
  var rinci = galat && galat.message ? String(galat.message) : 'penyebab tidak diketahui';
  return 'Laporan gagal disimpan: ' + rinci + '. Coba kirim lagi, bila tetap gagal hubungi pengurus.';
}

function galat_(pesan) {
  var e = new Error(pesan);
  e.pesanRamah = pesan;
  return e;
}

function bacaBody_(e) {
  var mentah = e && e.postData ? e.postData.contents : '';
  if (!mentah) throw galat_('Data belum lengkap.');
  try {
    return JSON.parse(mentah);
  } catch (galat) {
    throw galat_('Data belum lengkap.');
  }
}

/**
 * Nama tab yang boleh tampil di dropdown asrama.
 * Tab tersembunyi dan tab berawalan "_" dianggap tab bantu (PRD 9.1).
 */
function isTabAsrama_(sheet) {
  if (sheet.isSheetHidden()) return false;
  return sheet.getName().charAt(0) !== '_';
}

function daftarAsrama_() {
  var cache = CacheService.getScriptCache();
  var tersimpan = cache.get(KUNCI_ASRAMA);
  if (tersimpan) {
    try {
      return JSON.parse(tersimpan);
    } catch (galat) {
      // Isi cache rusak; ambil ulang dari spreadsheet di bawah.
    }
  }

  var daftar = SpreadsheetApp.getActive().getSheets()
    .filter(isTabAsrama_)
    .map(function (sheet) {
      return sheet.getName();
    });

  try {
    cache.put(KUNCI_ASRAMA, JSON.stringify(daftar), UMUR_CACHE_DETIK);
  } catch (galat) {
    // Cache penuh atau mati: daftar tetap dikembalikan.
  }

  return daftar;
}

function cariSheet_(nama) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(nama);
  if (!sheet || !isTabAsrama_(sheet)) throw galat_('Asrama tidak ditemukan.');
  return sheet;
}

function bacaHeader_(sheet) {
  var tinggi = Math.max(1, Math.min(sheet.getLastRow(), BATAS_CARI_HEADER));
  var lebar = Math.max(1, sheet.getLastColumn());
  return cariKolomHeader(sheet.getRange(1, 1, tinggi, lebar).getValues());
}

function petakanKolom_(baris, headerBaris) {
  var kolom = {};
  for (var c = 0; c < baris.length; c++) {
    var sel = normalkanTeks(baris[c]);
    if (sel === '') continue;
    for (var i = 0; i < KOLOM.length; i++) {
      var aturan = KOLOM[i];
      if (kolom[aturan.kunci] === undefined && sel.indexOf(aturan.uji) !== -1) {
        kolom[aturan.kunci] = c + 1;
        break;
      }
    }
  }

  var hilang = [];
  for (var j = 0; j < KOLOM.length; j++) {
    if (kolom[KOLOM[j].kunci] === undefined) hilang.push(KOLOM[j].label);
  }

  return { ok: hilang.length === 0, headerBaris: headerBaris, kolom: kolom, hilang: hilang };
}

function simpanFoto_(asrama, kamar, fotos) {
  var files = [];
  var tautan = [];
  if (!fotos || fotos.length === 0) return { files: files, tautan: tautan };

  var folderId = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  if (!folderId) throw galat_('FOLDER_ID belum diisi di Script Properties.');

  var folder = DriveApp.getFolderById(folderId);
  var capWaktu = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss');
  var jumlah = Math.min(fotos.length, MAKS_FOTO);

  for (var i = 0; i < jumlah; i++) {
    var foto = fotos[i] || {};
    var mime = String(foto.mimeType === null || foto.mimeType === undefined ? 'image/jpeg' : foto.mimeType).toLowerCase().trim();
    var ekstensi = ekstensiDariMime(mime);
    if (ekstensi === '') throw galat_('Format foto tidak didukung. Kirim JPG, PNG, atau WebP.');

    var bytes;
    try {
      bytes = Utilities.base64Decode(String(foto.base64 === null || foto.base64 === undefined ? '' : foto.base64));
    } catch (galat) {
      throw galat_('Foto tidak bisa dibaca.');
    }
    if (!bytes || bytes.length === 0) throw galat_('Foto tidak bisa dibaca.');

    var nama = namaFileFoto(asrama, kamar, capWaktu, i + 1, ekstensi);
    var file = folder.createFile(Utilities.newBlob(bytes, mime, nama));

    // PRD 8.3: siapa pun yang memiliki tautan dapat melihat. D3 masih OPEN.
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    files.push(file);
    tautan.push(file.getUrl());
  }

  return { files: files, tautan: tautan };
}

function hapusFile_(files) {
  for (var i = 0; i < files.length; i++) {
    try {
      files[i].setTrashed(true);
    } catch (galat) {
      Logger.log('Gagal menghapus file yatim: ' + galat);
    }
  }
}

function cariBarisKamar_(sheet, header, nomorKamar) {
  var terakhir = sheet.getLastRow();
  var mulai = header.headerBaris + 1;
  if (terakhir < mulai) return 0;

  var nilai = sheet.getRange(mulai, header.kolom.kamar, terakhir - mulai + 1, 1).getValues();
  for (var i = 0; i < nilai.length; i++) {
    if (samaNomorKamar(nilai[i][0], nomorKamar)) return mulai + i;
  }
  return 0;
}

function cariBarisKosong_(sheet, header) {
  var terakhir = sheet.getLastRow();
  var mulai = header.headerBaris + 1;
  var lebar = sheet.getLastColumn() - header.kolom.kamar + 1;

  for (var r = mulai; r <= terakhir; r++) {
    var isi = sheet.getRange(r, header.kolom.kamar, 1, lebar).getValues()[0];
    var kosong = true;
    for (var c = 0; c < isi.length; c++) {
      if (String(isi[c]).trim() !== '') {
        kosong = false;
        break;
      }
    }
    if (kosong) return r;
  }
  return terakhir + 1;
}

/**
 * Tulis hanya sel yang berubah (aturan AGENTS.md), lalu kembalikan nomor baris.
 */
function tulisLaporan_(sheet, header, data, tautan) {
  var nomorBaris = cariBarisKamar_(sheet, header, data.nomorKamar);
  if (nomorBaris === 0) nomorBaris = cariBarisKosong_(sheet, header);

  var selKamar = sheet.getRange(nomorBaris, header.kolom.kamar);
  if (String(selKamar.getValue()).trim() === '') {
    // Kamar baru: nomor ditulis sebagai angka bila memang angka (PRD 8.4).
    selKamar.setValue(data.nomorKamar);
  }

  var tanggalTeks = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');

  var selKeterangan = sheet.getRange(nomorBaris, header.kolom.keterangan);
  var keteranganLama = selKeterangan.getValue();
  var keteranganBaru = gabungKeterangan(keteranganLama, data.keterangan, tanggalTeks);
  if (keteranganBaru !== String(keteranganLama === null || keteranganLama === undefined ? '' : keteranganLama)) {
    selKeterangan.setValue(keteranganBaru);
  }

  var selFoto = sheet.getRange(nomorBaris, header.kolom.foto);
  var fotoLama = selFoto.getValue();
  var fotoBaru = gabungTautanFoto(fotoLama, tautan);
  if (fotoBaru !== String(fotoLama === null || fotoLama === undefined ? '' : fotoLama).trim()) {
    selFoto.setNumberFormat('@').setValue(fotoBaru);
  }

  var selTanggal = sheet.getRange(nomorBaris, header.kolom.tanggal);
  selTanggal.setNumberFormat('yyyy-mm-dd').setValue(new Date());

  var selPrioritas = sheet.getRange(nomorBaris, header.kolom.prioritas);
  var prioritasLama = selPrioritas.getValue();
  var prioritasBaru = pilihPrioritas(prioritasLama, data.prioritas);
  if (prioritasBaru !== String(prioritasLama === null || prioritasLama === undefined ? '' : prioritasLama).trim()) {
    selPrioritas.setValue(prioritasBaru);
  }

  var selStatus = sheet.getRange(nomorBaris, header.kolom.status);
  var statusLama = selStatus.getValue();
  var statusBaru = statusAwal(statusLama);
  if (statusBaru !== String(statusLama === null || statusLama === undefined ? '' : statusLama).trim()) {
    selStatus.setValue(statusBaru);
  }

  return nomorBaris;
}
