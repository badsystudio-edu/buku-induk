(() => {
'use strict';
const URL_ = (window.APP_CONFIG || {}).GAS_URL || '', $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const BACA = { 'auth.boot':1,'dash.data':1,'siswa.list':1,'siswa.get':1,'ujian.get':1,'foto.get':1,'nilai.get':1,'user.list':1,'apikey.list':1,'log.list':1 };
let tok = localStorage.getItem('bi_tok') || '', BOOT = null, C = {}, seq = 0, busy = 0, HS = { q:'', kelas:'', status:'', kl:'7', sm:'1', th:'' };
try { C = JSON.parse(sessionStorage.getItem('bi_c') || '{}'); Object.keys(C).forEach(k => C[k].t = 0); } catch (e) {}
const keep = () => { try { sessionStorage.setItem('bi_c', JSON.stringify(C)); } catch (e) {} };
const jeda = ms => new Promise(r => setTimeout(r, ms));
function toast(m, t) { const e = $('#toast'); e.textContent = m; e.className = 'show ' + (t || ''); clearTimeout(toast.h); toast.h = setTimeout(() => e.className = '', 2800); }
function bar(on) { busy += on ? 1 : -1; const b = $('#bar'); b.style.width = busy > 0 ? '70%' : '100%'; if (busy <= 0) setTimeout(() => { if (busy <= 0) b.style.width = '0'; }, 250); }

async function api(action, payload, coba) {
  coba = coba || 0; bar(1);
  try {
    if (!URL_ || /GANTI/.test(URL_)) throw { code:'CFG', message:'Konfigurasi belum lengkap: isi GAS_URL di js/config.js.' };
    const r = await fetch(URL_, { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body:JSON.stringify({ action, token:tok, payload:payload || {} }), redirect:'follow' });
    const j = JSON.parse(await r.text());
    if (!j.ok) {
      const e = j.error || {};
      if (e.code === 'SERVER_BUSY' && coba < 2) { await jeda(700 * (coba + 1)); return api(action, payload, coba + 1); }
      if (e.code === 'AUTH_REQUIRED') keluar(true);
      throw e;
    }
    return j.data;
  } catch (e) {
    if (BACA[action] && coba < 2 && !e.code) { await jeda(600); return api(action, payload, coba + 1); }
    throw e.code ? e : { code:'JARINGAN', message: e.message || 'Tidak dapat terhubung ke server.' };
  } finally { bar(0); }
}
// BACA: cache dulu, segarkan di latar (SWR 30 dtk). TULIS: cache dibuang.
function Q(a, p, ttl) {
  const k = a + JSON.stringify(p || {}), e = C[k];
  const net = () => api(a, p).then(d => { const h = JSON.stringify(d), ch = !C[k] || C[k].h !== h; C[k] = { d, h, t:Date.now() }; keep(); return { d, ch }; });
  if (e) { if (Date.now() - e.t > (ttl || 30000)) net().then(r => { if (r.ch) render(true); }).catch(() => {}); return Promise.resolve(e.d); }
  return net().then(r => r.d);
}
const T = (a, p) => api(a, p).then(d => { C = {}; keep(); return d; });
function keluar(diam) { tok = ''; BOOT = null; C = {}; localStorage.removeItem('bi_tok'); sessionStorage.clear(); if (diam) toast('Sesi berakhir, masuk lagi.', 'er'); location.hash = '#/'; render(); }

const MENU = [['dash','⌂','Dashboard'],['siswa','👥','Data Siswa'],['nilai','✎','Nilai Rapor'],['ujian','🎓','LUS / US / Ijazah'],['master','⚙','Master',1],['api','⇄','Integrasi API',1],['pengguna','🔑','Pengguna',1],['log','☰','Log',1]];
function shell(id, isi) {
  const adm = BOOT.me.peran === 'admin';
  return '<div class="wrap"><div class="nav"><div class="logo">📘 Buku Induk</div><div class="pills">' +
    MENU.filter(m => !m[3] || adm).map(m => '<a class="pill ' + (m[0] === id ? 'on' : '') + '" href="#/' + m[0] + '" title="' + m[2] + '">' + m[1] + '</a>').join('') +
    '</div><div class="av" id="out" title="Keluar (' + esc(BOOT.me.nama) + ')">' + esc(BOOT.me.nama[0] || 'A').toUpperCase() + '</div></div><div id="isi" class="fade">' + isi + '</div></div>';
}
const stat = (l, v, c) => '<div class="card stat ' + (c || '') + '"><small>' + l + '</small><b>' + v + '</b></div>';
const tw = (h, rows) => '<div class="tw"><table><thead><tr>' + h.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';

const V = {
  async dash() {
    const d = await Q('dash.data');
    const mx = Math.max(1, ...Object.values(d.kelas)), ks = Object.keys(d.kelas).sort();
    return '<h1>Dashboard</h1><div class="grid g4">' + stat('Siswa aktif', d.aktif, 'ac') + stat('Laki-laki', d.L) + stat('Perempuan', d.P) + stat('Kelengkapan data', d.kelengkapan + '%', 'wh') + '</div>' +
      '<div class="grid g2" style="margin-top:12px"><div class="card"><h2>Siswa per kelas</h2><div class="bars">' + (ks.length ? ks.map(k => '<div><i style="height:' + Math.round(d.kelas[k] / mx * 110) + 'px"></i>' + d.kelas[k] + '<br>Kelas ' + esc(k) + '</div>').join('') : '<span class="mut">Belum ada data.</span>') + '</div></div>' +
      '<div class="card"><h2>Ringkasan status</h2><p>Pindah: <b>' + d.pindah + '</b> · Lulus: <b>' + d.lulus + '</b> · Total tercatat: <b>' + d.total + '</b></p></div></div>';
  },
  async siswa() {
    const l = await Q('siswa.list');
    return '<h1>Data Siswa</h1><div class="tools"><input id="q" placeholder="Cari nama / nomor induk / NISN" value="' + esc(HS.q) + '"><select id="fk"><option value="">Semua kelas</option>' + ['7','8','9'].map(k => '<option ' + (HS.kelas === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><select id="fs"><option value="">Semua status</option>' + ['aktif','pindah','lulus','putus sekolah'].map(k => '<option ' + (HS.status === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><button class="pr" data-a="baru">+ Siswa</button>' + (BOOT.me.peran === 'admin' ? '<button data-a="impor">Impor</button>' : '') + '<button data-a="pdfKelas">Cetak PDF kelas</button><button data-a="xls">Unduh Excel</button></div>' +
      '<div id="tb">' + tabelSiswa(l) + '</div>';
  },
  async prof(id) {
    const d = await Q('siswa.get', { id }), s = d.s, nm = {}; HS.b = d.b || {}; HS.sid = s.id; const ft = s.foto_masuk_url ? await Q('foto.get', { id, jenis:'masuk' }) : { data:'' }; BOOT.mapel.forEach(m => nm[m.kode] = m.nama);
    const rk = d.rapor.filter(r => r.kelas === HS.pk && r.semester === HS.ps);
    const ks = [...new Set(d.rapor.map(r => r.kelas))].sort(), kl = HS.pk && ks.includes(HS.pk) ? HS.pk : (ks[0] || s.kelas_saat_ini || '7'); HS.pk = kl; HS.ps = HS.ps || '1';
    const r = d.rapor.filter(x => x.kelas === kl && x.semester === HS.ps)[0], nl = d.nilai.filter(x => x.kelas === kl && x.semester === HS.ps);
    return '<p><a href="#/siswa" style="color:#fff">← Daftar siswa</a></p><div class="prof"><div class="foto"' + (ft.data ? ' style="background:url(' + ft.data + ') center/cover"' : '') + '><span>' + esc(s.kelas_saat_ini || '–') + '</span><em>' + (ft.data ? '' : 'Belum ada foto') + '</em></div><div><h1 style="font-size:38px;margin:0">' + esc(s.nama_lengkap) + '</h1><p class="mut">' + esc(s.tempat_lahir) + ', ' + esc(s.tanggal_lahir) + '</p>' +
      '<div class="grid g4" style="grid-template-columns:repeat(3,1fr)">' + stat('Nomor Induk', esc(s.nomor_induk), 'ac') + stat('NISN', esc(s.nisn || '-')) + stat('Status', esc(s.status), 'wh') + stat('Kelas', esc(s.kelas_saat_ini || '-')) + stat('Jenis Kelamin', s.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan') + stat('Peringkat', r ? r.peringkat : '-') + '</div>' +
      '<div class="tools" style="margin-top:12px"><button class="pr" data-a="ubah" data-id="' + s.id + '">Ubah data</button><button data-a="bagian">Bagian B–L</button><button data-a="mutasi">Mutasi / lulus</button><label class="fl">📷 Foto masuk<input type="file" accept="image/*" hidden data-j="masuk" data-id="' + s.id + '"></label><label class="fl">📷 Foto keluar<input type="file" accept="image/*" hidden data-j="keluar" data-id="' + s.id + '"></label><button data-a="pdf" data-id="' + s.id + '">Cetak PDF</button><button data-a="nonaktif" data-id="' + s.id + '">Ubah status</button>' + (BOOT.me.peran === 'admin' ? '<button class="dn" data-a="hapus" data-id="' + s.id + '">Hapus permanen</button>' : '') + '</div></div></div>' +
      '<div class="card" style="margin-top:14px"><h2>Riwayat nilai rapor</h2><div class="tabs">' + ['7','8','9'].map(k => '<button class="' + (k === kl ? 'on' : '') + '" data-a="pk" data-v="' + k + '">Kelas ' + k + '</button>').join('') + ['1','2'].map(k => '<button class="' + (k === HS.ps ? 'on' : '') + '" data-a="ps" data-v="' + k + '">Semester ' + k + '</button>').join('') + '</div>' +
      tw(['Mata pelajaran', 'Nilai'], nl.length ? nl.map(n => '<tr><td>' + esc(nm[n.kode_mapel] || n.kode_mapel) + '</td><td>' + esc(n.nilai) + '</td></tr>').join('') : '<tr><td colspan="2" class="mut">Belum ada nilai.</td></tr>') +
      (r ? '<p>Jumlah <b>' + r.jumlah + '</b> · Rata-rata <b>' + r.rata_rata + '</b> · Peringkat <b>' + r.peringkat + '</b></p>' : '') + '</div>';
  },
  async nilai() {
    const sk = BOOT.sekolah || {}; HS.th = HS.th || sk.tahun_aktif || '';
    const head = '<h1>Nilai Rapor</h1><div class="tools"><select id="nk">' + ['7','8','9'].map(k => '<option ' + (HS.kl === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><select id="ns">' + ['1','2'].map(k => '<option ' + (HS.sm === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><input id="nt" placeholder="Tahun pelajaran, mis. 2026/2027" value="' + esc(HS.th) + '"><button class="pr" data-a="simpanNilai">Simpan nilai</button></div>';
    if (!HS.th) return head + '<div class="card mut">Isi tahun pelajaran untuk memuat nilai.</div>';
    const d = await Q('nilai.get', { kelas:HS.kl, semester:HS.sm, tahun:HS.th }), M = BOOT.mapel;
    return head + tw(['Nama'].concat(M.map(m => esc(m.kode)), ['Jml', 'Rata', 'Rank']), d.siswa.map(s => '<tr><td>' + esc(s.nama) + '</td>' + M.map(m => '<td><input type="number" min="0" max="100" data-s="' + s.id + '" data-m="' + esc(m.kode) + '" value="' + esc(s.nilai[m.kode] || '') + '"></td>').join('') + '<td>' + (s.rk ? s.rk.jumlah : '-') + '</td><td>' + (s.rk ? s.rk.rata_rata : '-') + '</td><td>' + (s.rk ? s.rk.peringkat : '-') + '</td></tr>').join('') || '<tr><td colspan="99" class="mut">Tidak ada siswa aktif di kelas ini.</td></tr>');
  },
  async master() {
    const s = BOOT.sekolah || {}, f = ['nama','npsn','nss','alamat','kepala_sekolah','kepala_tu','tahun_aktif'];
    return '<h1>Data Sekolah & Mapel</h1><div class="card"><div class="ff">' + f.map(k => '<label>' + k.replace(/_/g, ' ') + '<input data-k="' + k + '" value="' + esc(s[k]) + '"></label>').join('') + '<label class="w">Mata pelajaran (satu baris: KODE|Nama, maks. 15)<textarea id="mp" rows="8" style="width:100%">' + BOOT.mapel.map(m => esc(m.kode + '|' + m.nama)).join('\n') + '</textarea></label></div><p><button class="pr" data-a="simpanMaster">Simpan</button></p></div>';
  },
  async api() {
    const l = await Q('apikey.list');
    return '<h1>Integrasi API</h1><div class="card"><div class="tools"><input id="kn" placeholder="Nama aplikasi"><label><input type="checkbox" id="ks"> izinkan data sensitif (NIK, penyakit, PKH)</label><button class="pr" data-a="keyBaru">Buat API key</button></div><p class="mut">Endpoint: GET <code>GAS_URL?key=KEY&action=siswa.list|siswa.get|nilai.get|master.get</code> · read-only · 60 permintaan/menit. Key hanya tampil sekali.</p></div><br>' +
      tw(['Aplikasi','Cakupan','Status','Terakhir dipakai',''], l.map(k => '<tr><td>' + esc(k.nama_aplikasi) + '</td><td>' + esc(k.cakupan_data) + '</td><td><span class="tag ' + (k.status === 'aktif' ? 'aktif' : '') + '">' + esc(k.status) + '</span></td><td>' + esc((k.terakhir_dipakai || '-').slice(0, 16)) + '</td><td><button data-a="keySt" data-id="' + k.id + '" data-v="' + (k.status === 'aktif' ? 'nonaktif' : 'aktif') + '">' + (k.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan') + '</button></td></tr>').join(''));
  },
  async pengguna() {
    const l = await Q('user.list');
    return '<h1>Pengguna</h1><div class="card"><div class="tools"><input id="un" placeholder="username"><input id="nn" placeholder="Nama"><input id="pn" type="password" placeholder="PIN (min. 6)" autocomplete="off"><select id="pr"><option value="operator">Operator TU</option><option value="admin">Admin</option></select><button class="pr" data-a="userSimpan">Simpan / ubah</button></div></div><br>' +
      tw(['Username','Nama','Peran','Status'], l.map(u => '<tr class="cl" data-a="userPilih" data-u="' + esc(u.username) + '" data-n="' + esc(u.nama) + '"><td>' + esc(u.username) + '</td><td>' + esc(u.nama) + '</td><td>' + esc(u.peran) + '</td><td>' + esc(u.status) + '</td></tr>').join(''));
  },
  async log() { const l = await Q('log.list'); return '<h1>Log Aktivitas</h1>' + tw(['Waktu','Pengguna','Aksi','Data'], l.map(x => '<tr><td>' + esc(x.waktu.slice(0, 19).replace('T', ' ')) + '</td><td>' + esc(x.pengguna) + '</td><td>' + esc(x.aksi) + '</td><td>' + esc(x.sheet) + ' ' + esc(x.id_data) + '</td></tr>').join('')); }
};
function tabelSiswa(l) {
  const q = HS.q.toLowerCase(), f = l.filter(s => (!HS.kelas || s.kelas_saat_ini === HS.kelas) && (!HS.status || s.status === HS.status) && (!q || (s.nama_lengkap + ' ' + s.nomor_induk + ' ' + s.nisn).toLowerCase().includes(q)));
  return tw(['Nomor Induk','NISN','Nama','L/P','Kelas','Status'], f.slice(0, 300).map(s => '<tr class="cl" data-a="buka" data-id="' + s.id + '"><td>' + esc(s.nomor_induk) + '</td><td>' + esc(s.nisn) + '</td><td>' + esc(s.nama_lengkap) + '</td><td>' + esc(s.jenis_kelamin) + '</td><td>' + esc(s.kelas_saat_ini) + '</td><td><span class="tag ' + (s.status === 'aktif' ? 'aktif' : '') + '">' + esc(s.status) + '</span></td></tr>').join('') || '<tr><td colspan="6" class="mut">Tidak ada data.</td></tr>') + '<p class="mut">' + f.length + ' siswa</p>';
}

// ===== Router (penjaga seq, skeleton hanya bila > 90 ms, segarkan diam) =====
async function render(diam) {
  const my = ++seq, app = $('#app');
  if (!tok) { app.innerHTML = '<div class="login card fade"><h1>📘 Buku Induk Siswa</h1><p class="mut">Masuk dengan username dan PIN.</p><input id="lu" placeholder="Username" autocomplete="username"><input id="lp" type="password" placeholder="PIN" autocomplete="current-password"><button class="pr" id="lg" style="width:100%;margin-top:8px">Masuk</button></div>'; return; }
  if (!BOOT) { try { BOOT = await Q('auth.boot', {}, 60000); } catch (e) { app.innerHTML = '<div class="login card">' + esc(e.message) + '<p><button id="rl">Coba lagi</button></p></div>'; return; } if (my !== seq) return; }
  const p = (location.hash.slice(2) || 'dash').split('/'), id = p[0] === 'siswa' && p[1] ? 'prof' : p[0], vw = V[id] ? id : 'dash', nav = vw === 'prof' ? 'siswa' : vw;
  if (!app.querySelector('.nav')) app.innerHTML = shell(nav, '');
  else app.querySelectorAll('.pill').forEach((a, i) => a.classList.toggle('on', a.getAttribute('href') === '#/' + nav));
  const box = $('#isi'); if (!box) return;
  const tm = setTimeout(() => { if (my === seq && !diam) box.innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk"></div>'; }, 90);
  if (diam) box.classList.add('rf');
  try { const h = await V[vw](p[1]); clearTimeout(tm); if (my !== seq) return; box.classList.remove('rf'); const y = scrollY; box.innerHTML = h; if (diam) scrollTo(0, y); }
  catch (e) { clearTimeout(tm); if (my === seq) { box.classList.remove('rf'); box.innerHTML = '<div class="card">⚠ ' + esc(e.message || 'Gagal memuat.') + '</div>'; } }
}
// Prefetch saat kursor/jari mendekati menu
['mouseover', 'touchstart'].forEach(ev => document.addEventListener(ev, e => { const a = e.target.closest && e.target.closest('a.pill'); if (!a || !tok) return; const m = a.getAttribute('href').slice(2); if (m === 'dash') Q('dash.data').catch(() => {}); if (m === 'siswa') Q('siswa.list').catch(() => {}); }, { passive:true }));

// ===== Form siswa (dibangun dari skema server) =====
const GRUP = { jenis_kelamin:'select:L,P', agama:'select:Islam,Kristen,Katolik,Hindu,Buddha,Konghucu', status:'select:aktif,pindah,lulus,putus sekolah', kelas_saat_ini:'select:,7,8,9', tanggal_lahir:'date', berat_badan:'number', tinggi_badan:'number', golongan_darah:'select:,A,B,AB,O' };
function formSiswa(s) {
  s = s || { status:'aktif' }; const sk = BOOT.skema, sens = sk.sensitif;
  const f = sk.Siswa.filter(k => !['id','nomor_urut','foto_masuk_url','foto_keluar_url'].includes(k));
  $('#modal').hidden = false;
  $('#modal').innerHTML = '<div class="mb"><h2>' + (s.id ? 'Ubah' : 'Tambah') + ' siswa</h2><div class="ff">' + f.map(k => { const g = GRUP[k] || 'text', w = sk.wajib.includes(k) ? ' *' : ''; let inp;
    if (g.startsWith('select')) inp = '<select data-k="' + k + '">' + g.slice(7).split(',').map(o => '<option ' + (s[k] === o ? 'selected' : '') + '>' + o + '</option>').join('') + '</select>';
    else inp = '<input data-k="' + k + '" type="' + g + '" value="' + esc(s[k]) + '"' + (k === 'nisn' ? ' maxlength="10" inputmode="numeric"' : k === 'nik' ? ' maxlength="16" inputmode="numeric"' : '') + '>';
    return '<label>' + k.replace(/_/g, ' ') + w + (sens.includes(k) ? ' 🔒' : '') + inp + '</label>'; }).join('') + '</div><p id="fe" style="color:#ffb4b4"></p><p><button class="pr" data-a="simpanSiswa" data-id="' + (s.id || '') + '">Simpan</button> <button data-a="tutup">Batal</button></p></div>';
}
function cekForm(d) {
  for (const k of BOOT.skema.wajib) if (!d[k]) return 'Wajib diisi: ' + k.replace(/_/g, ' ');
  if (d.nisn && !/^\d{10}$/.test(d.nisn)) return 'NISN harus 10 digit angka.';
  if (d.nik && !/^\d{16}$/.test(d.nik)) return 'NIK harus 16 digit angka.';
  return '';
}
function csv(t) { const L = t.split(/\r?\n/).filter(x => x.trim()), sep = L[0].includes(';') ? ';' : ',', h = L[0].split(sep).map(x => x.trim()); return L.slice(1).map(l => { const c = l.split(sep), o = {}; h.forEach((k, i) => o[k] = (c[i] || '').trim()); return o; }); }

function linkPdf(l, n) { $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>PDF siap (' + l.length + '/' + n + ')</h2><p class="mut">Tersimpan di folder Arsip PDF pada Google Drive.</p>' + l.map(x => '<p><a style="color:#fff" target="_blank" rel="noopener" href="' + esc(x.url) + '">📄 ' + esc(x.nama) + '</a></p>').join('') + '<button data-a="tutup">Tutup</button></div>'; }
// ===== Aksi (delegasi event) =====
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a],#lg,#out,#rl'); if (!el) return; const a = el.dataset.a, id = el.dataset.id;
  try {
    if (el.id === 'lg') { el.disabled = true; try { const d = await api('auth.login', { username:$('#lu').value, pin:$('#lp').value }); tok = d.token; localStorage.setItem('bi_tok', tok); BOOT = null; location.hash = '#/dash'; await render(); } finally { el.disabled = false; } return; }
    if (el.id === 'out') { if (confirm('Keluar dari aplikasi?')) keluar(); return; }
    if (el.id === 'rl') return render();
    if (a === 'buka') location.hash = '#/siswa/' + id;
    else if (a === 'baru') formSiswa();
    else if (a === 'ubah') formSiswa((await Q('siswa.get', { id })).s);
    else if (a === 'tutup') $('#modal').hidden = true;
    else if (a === 'simpanSiswa') { const d = {}; document.querySelectorAll('#modal [data-k]').forEach(i => d[i.dataset.k] = i.value.trim()); const er = cekForm(d); if (er) { $('#fe').textContent = er; return; } el.disabled = true; try { await T('siswa.save', { id, data:d }); $('#modal').hidden = true; toast('Data siswa tersimpan.', 'ok'); render(true); } catch (x) { $('#fe').textContent = x.message; } finally { el.disabled = false; } }
    else if (a === 'nonaktif') { const s = prompt('Status baru: aktif / pindah / lulus / putus sekolah', 'pindah'); if (s) { await T('siswa.nonaktif', { id, status:s }); toast('Status diubah.', 'ok'); render(true); } }
    else if (a === 'hapus') { if (confirm('Hapus PERMANEN data siswa ini? Tidak bisa dibatalkan.')) { await T('siswa.hapus', { id }); toast('Dihapus.', 'ok'); location.hash = '#/siswa'; } }
    else if (a === 'pdf') { const r = await api('cetak.siswa', { ids:[id] }); linkPdf(r, r.length); }
    else if (a === 'pdfKelas') { if (!HS.kelas) return toast('Pilih kelas pada filter dulu.', 'er'); const ids = (await Q('siswa.list')).filter(s => s.kelas_saat_ini === HS.kelas && s.status === 'aktif').map(s => s.id), hasil = [];
      if (!ids.length) return toast('Tidak ada siswa aktif.', 'er'); $('#modal').hidden = false;
      for (let i = 0; i < ids.length; i += 5) { $('#modal').innerHTML = '<div class="mb"><h2>Mencetak PDF…</h2><p>' + hasil.length + ' / ' + ids.length + ' selesai</p></div>'; hasil.push(...await api('cetak.siswa', { ids:ids.slice(i, i + 5) })); }
      linkPdf(hasil, ids.length); }
    else if (a === 'pk') { HS.pk = el.dataset.v; render(true); } else if (a === 'ps') { HS.ps = el.dataset.v; render(true); }
    else if (a === 'simpanNilai') { const items = []; document.querySelectorAll('td input[data-s]').forEach(i => { if (i.value !== '') items.push({ id_siswa:i.dataset.s, kode_mapel:i.dataset.m, nilai:i.value }); }); await T('nilai.save', { kelas:HS.kl, semester:HS.sm, tahun:HS.th, items }); toast('Nilai tersimpan, peringkat dihitung.', 'ok'); render(true); }
    else if (a === 'simpanMaster') { const sk = {}; document.querySelectorAll('[data-k]').forEach(i => sk[i.dataset.k] = i.value); const mapel = $('#mp').value.split('\n').filter(x => x.includes('|')).map(x => ({ kode:x.split('|')[0], nama:x.split('|')[1] })); await T('master.save', { sekolah:sk, mapel }); BOOT = null; toast('Master tersimpan.', 'ok'); render(); }
    else if (a === 'keyBaru') { const d = await T('apikey.buat', { nama:$('#kn').value, sensitif:$('#ks').checked }); prompt('API key (hanya tampil sekali, salin sekarang):', d.key); render(true); }
    else if (a === 'keySt') { await T('apikey.status', { id, status:el.dataset.v }); render(true); }
    else if (a === 'userSimpan') { await T('user.save', { username:$('#un').value, nama:$('#nn').value, pin:$('#pn').value, peran:$('#pr').value }); $('#pn').value = ''; toast('Pengguna tersimpan.', 'ok'); render(true); }
    else if (a === 'userPilih') { $('#un').value = el.dataset.u; $('#nn').value = el.dataset.n; }
    else if (a === 'xls') { const l = await Q('siswa.list'); const b = new Blob(['\ufeff' + ['nomor_induk','nisn','nama_lengkap','jenis_kelamin','kelas_saat_ini','status'].join(';') + '\n' + l.map(s => ['nomor_induk','nisn','nama_lengkap','jenis_kelamin','kelas_saat_ini','status'].map(k => '"' + String(s[k] || '').replace(/"/g, '""') + '"').join(';')).join('\n')], { type:'text/csv' }); const x = document.createElement('a'); x.href = URL.createObjectURL(b); x.download = 'daftar-siswa.csv'; x.click(); }
    else if (a === 'impor') { $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Impor siswa (CSV)</h2><p class="mut">Baris pertama = nama kolom (mis. nomor_induk;nisn;nama_lengkap;jenis_kelamin). Aman diulang: nomor induk yang sama diperbarui, tidak digandakan. Angka 0 di depan dipertahankan.</p><input type="file" id="cf" accept=".csv,.txt"><pre id="ir" style="white-space:pre-wrap"></pre><p><button id="ib" data-a="imporJalan" data-dry="1">Uji coba (dry-run)</button> <button class="pr" data-a="imporJalan">Jalankan impor</button> <button data-a="tutup">Tutup</button></p></div>'; }
    else if (a === 'imporJalan') { const f = $('#cf').files[0]; if (!f) return toast('Pilih berkas CSV dulu.', 'er'); const rows = csv(await f.text()), dry = !!el.dataset.dry; if (!dry && !confirm('Jalankan impor ' + rows.length + ' baris?')) return; const r = await T('import.siswa', { rows, dryRun:dry }); $('#ir').textContent = (dry ? '[UJI COBA — belum disimpan]\n' : '[SELESAI]\n') + 'Ditambah: ' + r.tambah + ' · Diperbarui: ' + r.ubah + ' · Dilewati: ' + r.lewati + (r.galat.length ? '\nBermasalah:\n' + r.galat.slice(0, 20).join('\n') : ''); }
  } catch (x) { toast(x.message || 'Gagal.', 'er'); }
});
document.addEventListener('input', e => { const t = e.target;
  if (t.id === 'q' || t.id === 'fk' || t.id === 'fs') { HS.q = $('#q').value; HS.kelas = $('#fk').value; HS.status = $('#fs').value; const k = 'siswa.list{}'; if (C[k]) $('#tb').innerHTML = tabelSiswa(C[k].d); }
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'nk' || t.id === 'ns' || t.id === 'nt') { HS.kl = $('#nk').value; HS.sm = $('#ns').value; HS.th = $('#nt').value.trim(); render(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'lp') $('#lg').click(); });

// ===== Bagian B–L & foto =====
const BAG = { ortu:['Orang_Tua_Wali','B–D Orang tua / wali',['peran:select:ayah,ibu,wali'],['nama','tempat_lahir','tanggal_lahir:date','agama','nik','pendidikan_terakhir','kebutuhan_khusus','pekerjaan','penghasilan_rata_rata']],
  sd:['Pendidikan_Sebelumnya','E Pendidikan sebelumnya',[],['nama_sd_mi','alamat','sekolah_asal_mutasi','alamat_sekolah_asal','tanggal_diterima:date','di_kelas']],
  jas:['Jasmani','F Perkembangan jasmani',['kelas:select:7,8,9','tahun_pelajaran'],['berat_badan:number','tinggi_badan:number','penyakit','kelainan_jasmani']],
  bea:['Bea_Siswa','G Bea siswa',['kelas:select:7,8,9','tahun_pelajaran'],['pip','bosda','prestasi']],
  mut:['Meninggalkan_Sekolah','H Meninggalkan sekolah',[],['jenis:select:,pindah,lulus,putus sekolah','nomor_surat','tanggal:date','kelas','alasan','npsn_tujuan','nama_sekolah_tujuan','nss_tujuan','kecamatan_tujuan','kabupaten_tujuan','tanggal_tamat:date','nomor_seri_ijazah','nomor_seri_skhun','nama_sekolah_lanjutan']],
  cat:['Catatan','I Catatan penting',[],['catatan_penting']],
  dok:['Dokumen_Siswa','Dokumen siswa (rapor, ujian, ijazah)',[],['nomor_seri_rapor','nomor_peserta_ujian','tanggal_lulus:date','nomor_seri_ijazah']],
  per:['Uraian_Perilaku','J–K Uraian perilaku & pengembangan diri',['kelas:select:7,8,9','tahun_pelajaran'],['uraian_perilaku','uraian_pengembangan_diri']] };
const fp = s => { const [k, t, o] = s.split(':'); return { k, t:t || 'text', o }; };
const lb = k => k.replace(/_/g, ' ');
const opsi = (o, v) => o.split(',').map(x => '<option ' + (x === v ? 'selected' : '') + '>' + x + '</option>').join('');
const inpB = (f, v, at) => '<label>' + lb(f.k) + (f.t === 'select' ? '<select ' + at + '="' + f.k + '">' + opsi(f.o, v) + '</select>' : '<input ' + at + '="' + f.k + '" type="' + f.t + '" value="' + esc(v) + '">') + '</label>';
function menuBag() { $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Bagian Buku Induk B–L</h2><div class="tools">' + Object.keys(BAG).map(c => '<button data-a="fb" data-v="' + c + '">' + BAG[c][1] + '</button>').join('') + '</div><p class="mut">Pilih bagian, isi, lalu simpan. Untuk bagian per kelas/tahun, ubah kelas & tahun untuk mengisi baris lain.</p><button data-a="tutup">Tutup</button></div>'; }
function isiBag() { const [t, , ks, fs] = BAG[HS.c], K = ks.map(fp), kv = {}; document.querySelectorAll('#modal [data-kk]').forEach(i => kv[i.dataset.kk] = i.value.trim());
  const r = ((HS.b || {})[t] || []).filter(x => K.every(k => x[k.k] === kv[k.k]))[0] || {}; $('#bf').innerHTML = fs.map(fp).map(f => inpB(f, r[f.k], 'data-bk')).join(''); }
function formBag(c) { HS.c = c; const [t, j, ks] = BAG[c], K = ks.map(fp), r0 = ((HS.b || {})[t] || [])[0] || {};
  $('#modal').innerHTML = '<div class="mb"><h2>' + j + '</h2><div class="ff">' + K.map(k => inpB(k, r0[k.k], 'data-kk')).join('') + '</div><div class="ff" id="bf" style="margin-top:10px"></div><p id="fe" style="color:#ffb4b4"></p><p><button class="pr" data-a="simpanBag">Simpan</button> <button data-a="bagian">Kembali</button></p></div>'; isiBag(); }
const kecil = f => new Promise((ok, er) => { const i = new Image(); i.onload = () => { const w = 300, h = Math.round(i.height * w / i.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); ok(c.toDataURL('image/jpeg', .8)); }; i.onerror = er; i.src = URL.createObjectURL(f); });
document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  try {
    if (a === 'bagian') menuBag(); else if (a === 'fb') formBag(el.dataset.v);
    else if (a === 'simpanBag') { const t = BAG[HS.c][0], kv = {}, d = {}; document.querySelectorAll('#modal [data-kk]').forEach(i => kv[i.dataset.kk] = i.value.trim()); document.querySelectorAll('#modal [data-bk]').forEach(i => d[i.dataset.bk] = i.value.trim());
      try { await T('bagian.save', { tabel:t, id_siswa:HS.sid, kunci:kv, data:d }); toast('Tersimpan.', 'ok'); menuBag(); render(true); } catch (x) { $('#fe').textContent = x.message; } }
  } catch (x) { toast(x.message || 'Gagal.', 'er'); } });
document.addEventListener('change', async e => { const t = e.target;
  if (t.dataset && t.dataset.kk) return isiBag();
  if (t.dataset && t.dataset.j && t.files[0]) { try { const d = await kecil(t.files[0]); await T('foto.simpan', { id:t.dataset.id, jenis:t.dataset.j, data:d }); toast('Foto tersimpan.', 'ok'); render(true); } catch (x) { toast(x.message || 'Gagal mengunggah foto.', 'er'); } } });

// ===== LUS/US/Ijazah, mutasi & kelulusan =====
V.ujian = async function () { HS.uj = HS.uj || 'LUS'; HS.uk = HS.uk || '9'; const M = BOOT.mapel, d = await Q('ujian.get', { jenis:HS.uj, kelas:HS.uk });
  return '<h1>Nilai LUS / US / Ijazah</h1><div class="tools"><select id="uj">' + ['LUS','US','Ijazah'].map(k => '<option ' + (HS.uj === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><select id="uk">' + ['7','8','9'].map(k => '<option ' + (HS.uk === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><button class="pr" data-a="simpanUjian">Simpan nilai</button><button data-a="lulusMassal">Luluskan kelas ini</button></div>' +
    tw(['Nama'].concat(M.map(m => esc(m.kode)), ['Jml', 'Rata']), d.siswa.map(s => '<tr><td>' + esc(s.nama) + '</td>' + M.map(m => '<td><input type="number" min="0" max="100" data-s="' + s.id + '" data-m="' + esc(m.kode) + '" value="' + esc(s.nilai[m.kode] || '') + '"></td>').join('') + '<td>' + s.jumlah + '</td><td>' + s.rata + '</td></tr>').join('') || '<tr><td colspan="99" class="mut">Tidak ada siswa di kelas ini.</td></tr>'); };
function formMut() { const r = ((HS.b || {}).Meninggalkan_Sekolah || [])[0] || {}, F = BAG.mut[3].filter(x => !x.startsWith('kelas:') && x !== 'kelas').map(fp); F[0].o = 'pindah,lulus,putus sekolah';
  $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Mutasi / Kelulusan</h2><p class="mut">Status siswa ikut berubah. Data tidak dihapus.</p><div class="ff">' + F.map(f => inpB(f, r[f.k], 'data-bk')).join('') + '</div><p id="fe" style="color:#ffb4b4"></p><p><button class="pr" data-a="simpanMut">Simpan</button> <button data-a="tutup">Batal</button></p></div>'; }
document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  try {
    if (a === 'mutasi') formMut();
    else if (a === 'simpanMut') { const d = {}; document.querySelectorAll('#modal [data-bk]').forEach(i => d[i.dataset.bk] = i.value.trim()); try { await T('siswa.mutasi', { id:HS.sid, data:d }); $('#modal').hidden = true; toast('Mutasi tersimpan, status siswa diperbarui.', 'ok'); render(true); } catch (x) { $('#fe').textContent = x.message; } }
    else if (a === 'simpanUjian') { const items = []; document.querySelectorAll('td input[data-s]').forEach(i => { if (i.value !== '') items.push({ id_siswa:i.dataset.s, kode_mapel:i.dataset.m, nilai:i.value }); }); await T('ujian.save', { jenis:HS.uj, items }); toast('Nilai ' + HS.uj + ' tersimpan.', 'ok'); render(true); }
    else if (a === 'lulusMassal') { const t = prompt('Tanggal kelulusan semua siswa AKTIF kelas ' + HS.uk + ' (YYYY-MM-DD):', new Date().toISOString().slice(0, 10)); if (t && confirm('Luluskan semua siswa aktif kelas ' + HS.uk + '? Data tetap tersimpan.')) { const r = await T('siswa.lulus', { kelas:HS.uk, tanggal:t }); toast(r.n + ' siswa dinyatakan lulus.', 'ok'); render(true); } }
  } catch (x) { toast(x.message || 'Gagal.', 'er'); } });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'uj' || t.id === 'uk') { HS.uj = $('#uj').value; HS.uk = $('#uk').value; render(); } });
window.addEventListener('hashchange', () => render());
if (tok) fetch(URL_ + '?w=app', { mode:'no-cors' }).catch(() => {});
render();
})();
