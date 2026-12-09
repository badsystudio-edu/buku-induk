/* Pengurai Excel Leger lama -> data terstruktur Buku Induk. Murni (tanpa DOM), bisa diuji di Node. */
(function (root) {
'use strict';
const CI = s => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
let ERR = null, ROW = 0;
const T = v => { if (v == null) return ''; const t = String(v).replace(/\s+/g, ' ').trim(); if (/^#(ERROR!|N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NULL!|NUM!)/i.test(t)) { if (ERR) ERR[ROW] = 1; return ''; } return t; };
const p2 = x => ('0' + x).slice(-2);
const normKode = s => T(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
const ROM = { VII:'7', VIII:'8', IX:'9', 7:'7', 8:'8', 9:'9' };
const BLN = { januari:1, februari:2, maret:3, april:4, mei:5, juni:6, juli:7, agustus:8, september:9, oktober:10, november:11, desember:12, pebruari:2, nopember:11 };
const nil = v => { if (typeof v === 'number') return isFinite(v) && v >= 0 && v <= 100 ? v : null; const t = T(v).replace(',', '.'); return /^\d{1,3}(\.\d+)?$/.test(t) && +t <= 100 ? +t : null; };
const rn = v => ROM[T(v).toUpperCase()] || '';
const num = v => { if (typeof v === 'number') return isFinite(v) ? String(v) : ''; const s = T(v).replace(',', '.').replace(/\s*(kg|cm)$/i, ''); return /^\d+(\.\d+)?$/.test(s) ? s : ''; };
function tgl(v, w, lab) {
  if (v === '' || v == null || (typeof v === 'string' && T(v) === '')) return '';
  let y, m, d, k;
  if (typeof v === 'number') { const x = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); y = x.getUTCFullYear(); m = x.getUTCMonth() + 1; d = x.getUTCDate(); }
  else if (v instanceof Date) { y = v.getUTCFullYear(); m = v.getUTCMonth() + 1; d = v.getUTCDate(); }
  else { const s = T(v); if ((k = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(s)) && BLN[k[2].toLowerCase()]) { d = +k[1]; m = BLN[k[2].toLowerCase()]; y = +k[3]; } else if ((k = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +k[1]; m = +k[2]; d = +k[3]; } else if ((k = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s))) { d = +k[1]; m = +k[2]; y = +k[3]; } }
  if (!y || m < 1 || m > 12 || d < 1 || d > 31 || y < 1950 || y > 2100) { w.push(lab + ': tanggal tidak dikenali (' + T(v) + ')'); return ''; }
  return y + '-' + p2(m) + '-' + p2(d);
}
const SISWA = { C:'nomor_induk', D:'nisn', E:'nama_lengkap', F:'panggilan', G:'jenis_kelamin', H:'tempat_lahir', I:'tanggal_lahir', J:'agama', K:'nik', L:'kewarganegaraan', M:'saudara_kandung', N:'saudara_tiri', O:'saudara_angkat', P:'bahasa_sehari_hari', Q:'berat_badan', R:'tinggi_badan', S:'golongan_darah', T:'penyakit_pernah_diderita', U:'jalan', V:'desa_kelurahan', W:'kecamatan', X:'kabupaten', Y:'provinsi', Z:'kode_pos', AA:'bertempat_tinggal_pada', AB:'transportasi', AC:'jarak_ke_sekolah', AD:'waktu_tempuh', AE:'no_pkh', AF:'nomor_kontak' };
const OT = ['nama', 'tempat_lahir', 'tanggal_lahir', 'agama', 'nik', 'pendidikan_terakhir', 'kebutuhan_khusus', 'pekerjaan', 'penghasilan_rata_rata'];
const BLOK = [['EH', '7', '1'], ['FJ', '7', '2'], ['GO', '8', '1'], ['HQ', '8', '2'], ['IV', '9', '1'], ['JX', '9', '2']];
const UJI = [['LUS', 'LC'], ['US', 'LU'], ['Ijazah', 'MM']];

function parse(L, M) {
  ERR = {}; const w = [], recs = [], g = (r, c) => r[CI(c)], mc = (r, c) => (M[r - 1] || [])[CI(c)];
  // --- Menu: sekolah, mapel, ekskul
  const alamat = ['Jl. ' + T(mc(6, 'D')).replace(/^jl\.?\s*/i, ''), T(mc(7, 'D')) && 'RT/RW ' + T(mc(7, 'D')), T(mc(8, 'D')) && 'Kampung ' + T(mc(8, 'D')), T(mc(9, 'D')) && 'Kec. ' + T(mc(9, 'D')), T(mc(10, 'D')) && 'Kab. ' + T(mc(10, 'D')), T(mc(11, 'D'))].filter(x => x && x !== 'Jl. ').join(', ');
  const sekolah = { nama:T(mc(3, 'D')), npsn:T(mc(4, 'D')), nss:T(mc(5, 'D')), alamat, kepala_sekolah:T(mc(12, 'D')), id_kepsek:T(mc(13, 'D')), kepala_tu:T(mc(14, 'D')), id_kepala_tu:T(mc(15, 'D')), tahun_aktif:T(mc(16, 'D')) };
  const mapel = [], ekskul = [];
  for (let r = 4; r <= 18; r++) { const nama = T(mc(r, 'G')), kode = normKode(mc(r, 'H')); if (nama && kode) mapel.push({ nomor:String(mapel.length + 1), nama, kode }); }
  for (let r = 4; r <= 8; r++) { const nama = T(mc(r, 'K')); if (nama) ekskul.push({ nama, kode:normKode(mc(r, 'L')) }); }
  if (!mapel.length) w.push('Sheet Menu: daftar mata pelajaran kosong — kode mapel diambil dari judul kolom Leger.');
  // --- slot mapel: judul kolom Leger blok 1 (15 slot)
  const hdr = L[1] || [], slot = [];
  for (let k = 0; k < 15; k++) { const h = T(hdr[CI('EH') + k]); let kode = normKode(h); if (kode && !mapel.some(m => m.kode === kode)) { mapel.push({ nomor:String(mapel.length + 1), nama:h, kode }); w.push('Mapel "' + h + '" ada di Leger tapi tidak di Menu — ditambahkan.'); } slot.push(kode); }
  BLOK.slice(1).forEach(b => { for (let k = 0; k < 15; k++) if (normKode(hdr[CI(b[0]) + k]) !== slot[k]) { w.push('Judul mapel blok kelas ' + b[1] + ' smt ' + b[2] + ' berbeda dari blok pertama (kolom ke-' + (k + 1) + ').'); break; } });
  if (mapel.length > 15) w.push('Jumlah mapel > 15 (batas aplikasi); sisanya diabaikan.');
  // --- siswa
  const tahunK = {}; const vote = (k, t) => { if (k && t) { (tahunK[k] = tahunK[k] || {})[t] = (tahunK[k][t] || 0) + 1; } };
  for (let i = 3; i < L.length; i++) {
    const r = L[i]; if (!T(g(r, 'E'))) continue; ROW = i + 1; const lab = 'Baris ' + (i + 1) + ' (' + T(g(r, 'E')) + ')', rec = { _n:i + 1, s:{}, ot:[], ja:[], bs:[], pr:[], rp:[], uj:[], mu:null, ct:'', dk:null, sd:null };
    Object.keys(SISWA).forEach(c => { const f = SISWA[c], raw = g(r, c); let v = f === 'tanggal_lahir' ? tgl(raw, w, lab) : (f === 'berat_badan' || f === 'tinggi_badan') ? num(raw) : T(raw);
      if (f === 'nisn' && typeof raw === 'number' && v.length < 10) { v = ('0000000000' + v).slice(-10); w.push(lab + ': NISN dilengkapi angka 0 di depan.'); }
      if (f === 'jenis_kelamin') { const u = v.toUpperCase(); v = u[0] === 'L' ? 'L' : u[0] === 'P' ? 'P' : ''; }
      rec.s[f] = v; });
    [['ayah', 'AG'], ['ibu', 'AP'], ['wali', 'AY']].forEach(([peran, c0]) => { const o = { peran }; OT.forEach((f, k) => { const raw = g(r, [CI(c0) + k] && colName(CI(c0) + k)); o[f] = f === 'tanggal_lahir' ? tgl(raw, w, lab) : T(raw); }); if (o.nama) rec.ot.push(o); });
    const sd = { nama_sd_mi:T(g(r, 'BH')), alamat:T(g(r, 'BI')), sekolah_asal_mutasi:T(g(r, 'BJ')), alamat_sekolah_asal:T(g(r, 'BK')), tanggal_diterima:tgl(g(r, 'BL'), w, lab), di_kelas:rn(g(r, 'BM')) || T(g(r, 'BM')) };
    if (Object.keys(sd).some(k => sd[k])) rec.sd = sd;
    ['BN', 'BT', 'BZ'].forEach(c0 => { const b = CI(c0), kl = rn(r[b + 1]), th = T(r[b]); if (!kl) return; vote(kl, th); rec.ja.push({ kelas:kl, tahun_pelajaran:th, berat_badan:num(r[b + 2]), tinggi_badan:num(r[b + 3]), penyakit:T(r[b + 4]), kelainan_jasmani:T(r[b + 5]) }); });
    ['CF', 'CL', 'CR'].forEach(c0 => { const b = CI(c0), kl = rn(r[b + 1]), o = { kelas:kl, tahun_pelajaran:T(r[b]), pip:T(r[b + 2]), bosda:T(r[b + 3]), prestasi:T(r[b + 4]) }; if (kl && (o.pip || o.bosda || o.prestasi)) { vote(kl, o.tahun_pelajaran); rec.bs.push(o); } });
    ['DR', 'DV', 'DZ'].forEach(c0 => { const b = CI(c0), kl = rn(r[b]), o = { kelas:kl, tahun_pelajaran:T(r[b + 1]), uraian_perilaku:T(r[b + 2]), uraian_pengembangan_diri:T(r[b + 3]) }; if (kl && (o.uraian_perilaku || o.uraian_pengembangan_diri)) { vote(kl, o.tahun_pelajaran); rec.pr.push(o); } });
    rec.ct = T(g(r, 'DQ'));
    const dk = { nomor_seri_rapor:T(g(r, 'ED')), nomor_peserta_ujian:T(g(r, 'EE')), tanggal_lulus:tgl(g(r, 'EF'), w, lab), nomor_seri_ijazah:T(g(r, 'EG')) }; if (Object.keys(dk).some(k => dk[k])) rec.dk = dk;
    // mutasi / lulus / putus sekolah
    const mu = { nomor_surat:T(g(r, 'CX')), tanggal:tgl(g(r, 'CY'), w, lab), kelas:rn(g(r, 'CZ')), alasan:T(g(r, 'DA')), npsn_tujuan:T(g(r, 'DB')), nama_sekolah_tujuan:T(g(r, 'DC')), nss_tujuan:T(g(r, 'DD')), kecamatan_tujuan:T(g(r, 'DE')), kabupaten_tujuan:T(g(r, 'DF')), tanggal_tamat:tgl(g(r, 'DG'), w, lab), nomor_seri_ijazah:T(g(r, 'DH')), nomor_seri_skhun:T(g(r, 'DI')), nama_sekolah_lanjutan:T(g(r, 'DJ')) };
    const ps = { tanggal:tgl(g(r, 'DN'), w, lab), kelas:rn(g(r, 'DO')), alasan:T(g(r, 'DP')) || T(g(r, 'DM')) };
    rec.s.status = 'aktif';
    if (ps.tanggal || ps.alasan) { rec.mu = Object.assign({ jenis:'putus sekolah' }, ps); rec.s.status = 'putus sekolah'; }
    else if (mu.tanggal_tamat || mu.nomor_seri_ijazah || mu.nomor_seri_skhun || mu.nama_sekolah_lanjutan) { rec.mu = Object.assign({ jenis:'lulus' }, mu); rec.s.status = 'lulus'; }
    else if (mu.nomor_surat || mu.tanggal || mu.nama_sekolah_tujuan || mu.npsn_tujuan) { rec.mu = Object.assign({ jenis:'pindah' }, mu); rec.s.status = 'pindah'; }
    // rapor 6 blok
    BLOK.forEach(([c0, kl, sm]) => { const b = CI(c0), nilai = {}; let ada = false;
      slot.forEach((kode, k) => { const v = r[b + k], nv = nil(v); if (kode && nv !== null) { nilai[kode] = String(nv); ada = true; } else if (kode && T(v) !== '') w.push(lab + ': nilai tidak valid diabaikan (' + kode + ' kls ' + kl + '/' + sm + ' = ' + T(v) + ')'); });
      const hd = { sakit:num(r[b + 18]), izin:num(r[b + 19]), alfa:num(r[b + 20]) }, ek = []; for (let k = 0; k < 5; k++) { const v = T(r[b + 21 + k]); if (v) ek.push({ nama:(ekskul[k] || {}).nama || 'Ekstrakurikuler ' + (k + 1), nilai:v }); }
      let kp = '', wali = ''; if (sm === '2') { const t = T(r[b + 28]).toLowerCase(); kp = /tidak/.test(t) ? (kl === '9' ? 'tidak lulus' : 'tidak naik') : /lulus/.test(t) ? 'lulus' : /naik/.test(t) ? 'naik' : ''; wali = T(r[b + 29]) + (T(r[b + 30]) ? ' (NIPY ' + T(r[b + 30]) + ')' : ''); }
      if (!ada && !hd.sakit && !hd.izin && !hd.alfa && !ek.length && !kp) return;
      rec.rp.push({ kelas:kl, semester:sm, tahun:'', nilai, sakit:hd.sakit, izin:hd.izin, alfa:hd.alfa, ekskul:ek, keputusan:kp, wali_kelas:wali.trim(), xl:{ jumlah:r[b + 15], rata:r[b + 16], rank:r[b + 17] } }); });
    UJI.forEach(([jenis, c0]) => { const b = CI(c0), nilai = {}; let ada = false; slot.forEach((kode, k) => { const nv = nil(r[b + k]); if (kode && nv !== null) { nilai[kode] = String(nv); ada = true; } }); if (ada) rec.uj.push({ jenis, nilai }); });
    recs.push(rec);
  }
  // tahun pelajaran per kelas (modus dari jasmani/bea/perilaku) untuk blok rapor
  const modus = k => { const o = tahunK[k] || {}; return Object.keys(o).sort((a, b) => o[b] - o[a])[0] || ''; };
  recs.forEach(rec => { ['ja', 'bs', 'pr'].forEach(t => rec[t].forEach(o => { if (!o.tahun_pelajaran) o.tahun_pelajaran = modus(o.kelas); }));
    rec.rp.forEach(x => { x.tahun = modus(x.kelas); });
    const ks = rec.ja.map(o => +o.kelas).concat(rec.pr.map(o => +o.kelas), rec.rp.map(o => +o.kelas)).filter(Boolean); rec.s.kelas_saat_ini = ks.length ? String(Math.max.apply(null, ks)) : '';
    if (rec.rp.some(x => !x.tahun)) { w.push('Baris ' + rec._n + ': tahun pelajaran tidak terdeteksi, nilai rapor dilewati.'); rec.rp = rec.rp.filter(x => x.tahun); }
    rec.ja = rec.ja.filter(o => o.tahun_pelajaran); rec.bs = rec.bs.filter(o => o.tahun_pelajaran); rec.pr = rec.pr.filter(o => o.tahun_pelajaran); });
  // verifikasi jumlah/rata-rata/peringkat terhadap hitungan Excel lama
  const v = { cek:0, beda:0, contoh:[] }, grup = {};
  recs.forEach(rec => rec.rp.forEach(x => { const k = x.kelas + '|' + x.semester, ns = Object.keys(x.nilai).map(c => +x.nilai[c]); if (!ns.length) return; const j = ns.reduce((a, b) => a + b, 0); (grup[k] = grup[k] || []).push({ rec, x, j, rata:Math.round(j / ns.length * 100) / 100 }); }));
  Object.keys(grup).forEach(k => { const a = grup[k]; a.forEach(e => { e.p = 1 + a.filter(o => o.j > e.j).length; const xl = e.x.xl; const salah = [];
      if (typeof xl.jumlah === 'number') { v.cek++; if (Math.abs(xl.jumlah - e.j) > .01) salah.push('jumlah Excel ' + xl.jumlah + ' ≠ ' + e.j); }
      if (typeof xl.rata === 'number') { v.cek++; if (Math.abs(xl.rata - e.rata) > .011 && xl.rata !== Math.round(e.rata)) salah.push('rata-rata Excel ' + xl.rata + ' ≠ ' + e.rata); }
      if (typeof xl.rank === 'number') { v.cek++; if (xl.rank !== e.p) salah.push('peringkat Excel ' + xl.rank + ' ≠ ' + e.p); }
      if (salah.length) { v.beda += salah.length; if (v.contoh.length < 6) v.contoh.push('Baris ' + e.rec._n + ' kls ' + k.replace('|', ' smt ') + ': ' + salah.join('; ')); } }); });
  recs.forEach(rec => rec.rp.forEach(x => delete x.xl));
  const er = Object.keys(ERR); if (er.length) w.push('Sel berisi galat Excel (#ERROR! dll.) diabaikan pada baris: ' + er.join(', ') + '.');
  return { sekolah, mapel:mapel.slice(0, 15), ekskul, recs, warn:w, verif:v };
}
function colName(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
root.LegerParser = { parse };
if (typeof module !== 'undefined') module.exports = { parse };
})(typeof window !== 'undefined' ? window : globalThis);
