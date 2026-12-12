(() => {
'use strict';
const URL_ = (window.APP_CONFIG || {}).GAS_URL || '', $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const BACA = { 'auth.boot':1,'lengkap.data':1,'dash.data':1,'siswa.list':1,'siswa.get':1,'ujian.get':1,'foto.get':1,'nilai.get':1,'user.list':1,'apikey.list':1,'log.list':1 };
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
    const [d, lk] = await Promise.all([Q('dash.data'), Q('lengkap.data').catch(() => null)]);
    const mx = Math.max(1, ...Object.values(d.kelas)), ks = Object.keys(d.kelas).sort();
    return '<h1>Dashboard</h1><div class="grid g4">' + stat('Siswa aktif', d.aktif, 'ac') + stat('Laki-laki', d.L) + stat('Perempuan', d.P) + stat('Kelengkapan data', d.kelengkapan + '%', 'wh') + '</div>' +
      '<div class="grid g2" style="margin-top:12px"><div class="card"><h2>Siswa per kelas</h2><div class="bars">' + (ks.length ? ks.map(k => '<div><i style="height:' + Math.round(d.kelas[k] / mx * 110) + 'px"></i>' + d.kelas[k] + '<br>Kelas ' + esc(k) + '</div>').join('') : '<span class="mut">Belum ada data.</span>') + '</div></div>' +
      '<div class="card"><h2>Ringkasan status</h2><p>Pindah: <b>' + d.pindah + '</b> · Lulus: <b>' + d.lulus + '</b> · Total tercatat: <b>' + d.total + '</b></p></div></div>' + lkCard(lk);
  },
  async siswa() {
    const l = await Q('siswa.list');
    return '<h1>Data Siswa</h1><div class="tools"><input id="q" placeholder="Cari nama / nomor induk / NISN" value="' + esc(HS.q) + '"><select id="fk"><option value="">Semua kelas</option>' + ['7','8','9'].map(k => '<option ' + (HS.kelas === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><select id="fa"><option value="">Semua angkatan</option>' + [...new Set(l.map(s => s.tahun_masuk).filter(Boolean))].sort().reverse().map(k => '<option ' + (HS.angk === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><select id="fs"><option value="">Semua status</option>' + ['aktif','pindah','lulus','putus sekolah'].map(k => '<option ' + (HS.status === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><button class="pr" data-a="baru">+ Siswa</button><button data-a="cepat">+ Cepat</button>' + (BOOT.me.peran === 'admin' ? '<button data-a="impor">Impor CSV</button><button data-a="legerMenu">Impor Leger Excel</button>' : '') + '<button data-a="pdfKelas">Cetak PDF terpisah</button><button data-a="pdfGabung">Cetak PDF gabungan</button><button data-a="xls">Unduh Excel</button></div>' +
      '<div id="tb">' + tabelSiswa(l) + '</div>';
  },
  async prof(id) {
    const d = await Q('siswa.get', { id }), s = d.s, nm = {}; HS.b = d.b || {}; HS.rp = d.rapor; HS.sid = s.id; const ft = s.foto_masuk_url ? await Q('foto.get', { id, jenis:'masuk' }) : { data:'' }; BOOT.mapel.forEach(m => nm[m.kode] = m.nama);
    const rk = d.rapor.filter(r => r.kelas === HS.pk && r.semester === HS.ps);
    const ks = [...new Set(d.rapor.map(r => r.kelas))].sort(), kl = HS.pk && ks.includes(HS.pk) ? HS.pk : (ks[0] || s.kelas_saat_ini || '7'); HS.pk = kl; HS.ps = HS.ps || '1';
    const r = d.rapor.filter(x => x.kelas === kl && x.semester === HS.ps)[0], nl = d.nilai.filter(x => x.kelas === kl && x.semester === HS.ps);
    return '<p><a href="#/siswa" style="color:#fff">← Daftar siswa</a></p><div class="prof"><div class="foto"' + (ft.data ? ' style="background:url(' + ft.data + ') center/cover"' : '') + '><span>' + esc(s.kelas_saat_ini || '–') + '</span><em>' + (ft.data ? '' : 'Belum ada foto') + '</em></div><div><h1 style="font-size:38px;margin:0">' + esc(s.nama_lengkap) + '</h1><p class="mut">' + esc(s.tempat_lahir) + ', ' + esc(s.tanggal_lahir) + '</p>' +
      '<div class="grid g4" style="grid-template-columns:repeat(3,1fr)">' + stat('Nomor Induk', esc(s.nomor_induk), 'ac') + stat('NISN', esc(s.nisn || '-')) + stat('Status', esc(s.status), 'wh') + stat('Kelas', esc(s.kelas_saat_ini || '-')) + stat('Jenis Kelamin', s.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan') + stat('Peringkat', r && r.peringkat ? r.peringkat : '-') + '</div>' +
      '<div class="tools" style="margin-top:12px"><button class="pr" data-a="ubah" data-id="' + s.id + '">Ubah data</button><button data-a="bagian">Bagian B–L</button><button data-a="mutasi">Mutasi / lulus</button><label class="fl">📷 Foto masuk<input type="file" accept="image/*" hidden data-j="masuk" data-id="' + s.id + '"></label><label class="fl">📷 Foto keluar<input type="file" accept="image/*" hidden data-j="keluar" data-id="' + s.id + '"></label><button data-a="pdf" data-id="' + s.id + '">Cetak PDF</button><button data-a="nonaktif" data-id="' + s.id + '">Ubah status</button>' + (BOOT.me.peran === 'admin' ? '<button class="dn" data-a="hapus" data-id="' + s.id + '">Hapus permanen</button>' : '') + '</div></div></div>' +
      radarCard(kl, r) + '<div class="card" style="margin-top:14px"><h2>Riwayat nilai rapor</h2><div class="tabs">' + ['7','8','9'].map(k => '<button class="' + (k === kl ? 'on' : '') + '" data-a="pk" data-v="' + k + '">Kelas ' + k + '</button>').join('') + ['1','2'].map(k => '<button class="' + (k === HS.ps ? 'on' : '') + '" data-a="ps" data-v="' + k + '">Semester ' + k + '</button>').join('') + '</div>' +
      tw(['Mata pelajaran', 'Nilai'], nl.length ? nl.map(n => '<tr><td>' + esc(nm[n.kode_mapel] || n.kode_mapel) + '</td><td>' + esc(n.nilai) + '</td></tr>').join('') : '<tr><td colspan="2" class="mut">Belum ada nilai.</td></tr>') +
      (r && r.jumlah ? '<p>Jumlah <b>' + r.jumlah + '</b> · Rata-rata <b>' + r.rata_rata + '</b> · Peringkat <b>' + r.peringkat + '</b></p>' : '') + '</div>';
  },
  async nilai() {
    const tp = BOOT.tp || { aktif:'', daftar:[] }; HS.tp = HS.tp || tp.aktif || tp.daftar[0] || '';
    const head = '<h1>Nilai Rapor</h1><div class="tools"><select id="nt">' + tp.daftar.map(t => '<option ' + (HS.tp === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select><select id="nk">' + ['7','8','9'].map(k => '<option ' + (HS.kl === k ? 'selected' : '') + '>Kelas ' + k + '</option>').join('') + '</select><select id="ns">' + ['1','2'].map(k => '<option ' + (HS.sm === k ? 'selected' : '') + '>Semester ' + k + '</option>').join('') + '</select><button class="pr" data-a="simpanNilai">Simpan nilai</button><span id="st" class="mut"></span></div>';
    if (!HS.tp) return head + '<div class="card mut">Isi Tahun Pelajaran aktif di menu Master dulu.</div>';
    const d = await Q('nilai.get', { tahun:HS.tp, kelas:HS.kl, semester:HS.sm }), M = BOOT.mapel, v = x => x !== undefined && x !== '' ? x : '-';
    return head + '<p class="mut">Kelas ditentukan otomatis dari tahun masuk dan riwayat siswa. ' + d.siswa.length + ' siswa di Kelas ' + HS.kl + ' tahun ' + esc(HS.tp) + '.</p>' + tw(['Nama'].concat(M.map(m => esc(m.kode)), ['Jml', 'Rata', 'Rank']), d.siswa.map(s => '<tr><td>' + esc(s.nama) + (s.status !== 'aktif' ? ' <span class="tag">' + esc(s.status) + '</span>' : '') + '</td>' + M.map(m => '<td><input type="text" inputmode="decimal" autocomplete="off" data-k="nilai" data-s="' + s.id + '" data-m="' + esc(m.kode) + '" value="' + esc(s.nilai[m.kode] || '') + '"></td>').join('') + '<td>' + v(s.rk && s.rk.jumlah) + '</td><td>' + v(s.rk && s.rk.rata_rata) + '</td><td>' + v(s.rk && s.rk.peringkat) + '</td></tr>').join('') || '<tr><td colspan="99" class="mut">Tidak ada siswa di kelas ini pada tahun pelajaran tersebut.</td></tr>');
  },
  async master() {
    const s = BOOT.sekolah || {}, f = ['nama','npsn','nss','alamat','kepala_sekolah','kepala_tu','tahun_aktif'];
    return '<h1>Data Sekolah & Mapel</h1><div class="card"><div class="ff">' + f.map(k => '<label>' + k.replace(/_/g, ' ') + '<input data-k="' + k + '" value="' + esc(s[k]) + '"></label>').join('') + '<label class="w">Mata pelajaran (satu baris: KODE|Nama, maks. 15)<textarea id="mp" rows="8" style="width:100%">' + BOOT.mapel.map(m => esc(m.kode + '|' + m.nama)).join('\n') + '</textarea></label></div><p><button class="pr" data-a="simpanMaster">Simpan</button></p></div>' + tutupCard(BOOT.tp || {});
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
  const q = HS.q.toLowerCase(), f = l.filter(s => (!HS.kelas || s.kelas_saat_ini === HS.kelas) && (!HS.angk || s.tahun_masuk === HS.angk) && (!HS.status || s.status === HS.status) && (!q || (s.nama_lengkap + ' ' + s.nomor_induk + ' ' + s.nisn).toLowerCase().includes(q)));
  return tw(['Nomor Induk','NISN','Nama','L/P','Angkatan','Kelas','Status'], f.slice(0, 300).map(s => '<tr class="cl" data-a="buka" data-id="' + s.id + '"><td>' + esc(s.nomor_induk) + '</td><td>' + esc(s.nisn) + '</td><td>' + esc(s.nama_lengkap) + '</td><td>' + esc(s.jenis_kelamin) + '</td><td>' + esc(s.tahun_masuk) + '</td><td>' + esc(s.kelas_saat_ini) + '</td><td><span class="tag ' + (s.status === 'aktif' ? 'aktif' : '') + '">' + esc(s.status) + (s.lulus ? ' ' + esc(s.lulus) : '') + '</span></td></tr>').join('') || '<tr><td colspan="7" class="mut">Tidak ada data.</td></tr>') + '<p class="mut">' + f.length + ' siswa</p>';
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
const GRUP = { tahun_masuk:'number', jenis_kelamin:'select:L,P', agama:'select:Islam,Kristen,Katolik,Hindu,Buddha,Konghucu', status:'select:aktif,pindah,lulus,putus sekolah', kelas_saat_ini:'select:,7,8,9', tanggal_lahir:'date', berat_badan:'number', tinggi_badan:'number', golongan_darah:'select:,A,B,AB,O' };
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
    else if (a === 'simpanSiswa') { const d = {}; document.querySelectorAll('#modal [data-k]').forEach(i => d[i.dataset.k] = i.value.trim()); const er = cekForm(d); if (er) { $('#fe').textContent = er; return; } el.disabled = true; try { try { await T('siswa.save', { id, data:d }); } catch (x) { if (x.code === 'DUPLIKAT' && confirm(x.message + '\n\nTetap simpan sebagai siswa terpisah?')) await T('siswa.save', { id, data:d, konfirmasi:1 }); else throw x; } $('#modal').hidden = true; toast('Data siswa tersimpan.', 'ok'); render(true); } catch (x) { $('#fe').textContent = x.message; } finally { el.disabled = false; } }
    else if (a === 'nonaktif') { const s = prompt('Status baru: aktif / pindah / lulus / putus sekolah', 'pindah'); if (s) { await T('siswa.nonaktif', { id, status:s }); toast('Status diubah.', 'ok'); render(true); } }
    else if (a === 'hapus') { if (confirm('Hapus PERMANEN siswa ini beserta nilai, data orang tua, bagian B–L, dan fotonya? Tidak bisa dibatalkan.')) { await T('siswa.hapus', { id }); toast('Dihapus.', 'ok'); location.hash = '#/siswa'; } }
    else if (a === 'pdf') { const r = await api('cetak.siswa', { ids:[id] }); linkPdf(r, r.length); }
    else if (a === 'pdfKelas') { if (!HS.kelas && !HS.angk) return toast('Pilih kelas atau angkatan pada filter dulu.', 'er'); const ids = (await Q('siswa.list')).filter(s => (!HS.kelas || s.kelas_saat_ini === HS.kelas) && (!HS.angk || s.tahun_masuk === HS.angk) && (!HS.status || s.status === HS.status)).map(s => s.id), hasil = [];
      if (!ids.length) return toast('Tidak ada siswa yang cocok dengan filter.', 'er'); $('#modal').hidden = false;
      for (let i = 0; i < ids.length; i += 5) { $('#modal').innerHTML = '<div class="mb"><h2>Mencetak PDF…</h2><p>' + hasil.length + ' / ' + ids.length + ' selesai</p></div>'; hasil.push(...await api('cetak.siswa', { ids:ids.slice(i, i + 5) })); }
      linkPdf(hasil, ids.length); }
    else if (a === 'pk') { HS.pk = el.dataset.v; render(true); } else if (a === 'ps') { HS.ps = el.dataset.v; render(true); }
    else if (a === 'simpanNilai') { const items = []; document.querySelectorAll('td input[data-s]').forEach(i => { if (i.value !== '') items.push({ id_siswa:i.dataset.s, kode_mapel:i.dataset.m, nilai:i.value }); }); await T('nilai.save', { kelas:HS.kl, semester:HS.sm, tahun:HS.tp, items }); toast('Nilai tersimpan, peringkat dihitung.', 'ok'); render(true); }
    else if (a === 'simpanMaster') { const sk = {}; document.querySelectorAll('[data-k]').forEach(i => sk[i.dataset.k] = i.value); const mapel = $('#mp').value.split('\n').filter(x => x.includes('|')).map(x => ({ kode:x.split('|')[0], nama:x.split('|')[1] })); await T('master.save', { sekolah:sk, mapel }); BOOT = null; toast('Master tersimpan.', 'ok'); render(); }
    else if (a === 'keyBaru') { const d = await T('apikey.buat', { nama:$('#kn').value, sensitif:$('#ks').checked }); prompt('API key (hanya tampil sekali, salin sekarang):', d.key); render(true); }
    else if (a === 'keySt') { await T('apikey.status', { id, status:el.dataset.v }); render(true); }
    else if (a === 'userSimpan') { await T('user.save', { username:$('#un').value, nama:$('#nn').value, pin:$('#pn').value, peran:$('#pr').value }); $('#pn').value = ''; toast('Pengguna tersimpan.', 'ok'); render(true); }
    else if (a === 'userPilih') { $('#un').value = el.dataset.u; $('#nn').value = el.dataset.n; }
    else if (a === 'xls') { const l = await Q('siswa.list'); const b = new Blob(['\ufeff' + ['nomor_induk','nisn','nama_lengkap','jenis_kelamin','kelas_saat_ini','status'].join(';') + '\n' + l.map(s => ['nomor_induk','nisn','nama_lengkap','jenis_kelamin','kelas_saat_ini','status'].map(k => cs(s[k])).join(';')).join('\n')], { type:'text/csv' }); const x = document.createElement('a'); x.href = URL.createObjectURL(b); x.download = 'daftar-siswa.csv'; x.click(); }
    else if (a === 'impor') { $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Impor siswa (CSV)</h2><p class="mut">Baris pertama = nama kolom (mis. nomor_induk;nisn;nama_lengkap;jenis_kelamin). Aman diulang: nomor induk yang sama diperbarui, tidak digandakan. Angka 0 di depan dipertahankan.</p><input type="file" id="cf" accept=".csv,.txt"><pre id="ir" style="white-space:pre-wrap"></pre><p><button id="ib" data-a="imporJalan" data-dry="1">Uji coba (dry-run)</button> <button class="pr" data-a="imporJalan">Jalankan impor</button> <button data-a="tutup">Tutup</button></p></div>'; }
    else if (a === 'imporJalan') { const f = $('#cf').files[0]; if (!f) return toast('Pilih berkas CSV dulu.', 'er'); const rows = csv(await f.text()), dry = !!el.dataset.dry; if (!dry && !confirm('Jalankan impor ' + rows.length + ' baris?')) return; const r = await T('import.siswa', { rows, dryRun:dry }); $('#ir').textContent = (dry ? '[UJI COBA — belum disimpan]\n' : '[SELESAI]\n') + 'Ditambah: ' + r.tambah + ' · Diperbarui: ' + r.ubah + ' · Dilewati: ' + r.lewati + (r.galat.length ? '\nBermasalah:\n' + r.galat.slice(0, 20).join('\n') : ''); }
  } catch (x) { toast(x.message || 'Gagal.', 'er'); }
});
document.addEventListener('input', e => { const t = e.target;
  if (t.id === 'q' || t.id === 'fk' || t.id === 'fs' || t.id === 'fa') { HS.q = $('#q').value; HS.kelas = $('#fk').value; HS.angk = $('#fa').value; HS.status = $('#fs').value; const k = 'siswa.list{}'; if (C[k]) $('#tb').innerHTML = tabelSiswa(C[k].d); }
});
document.addEventListener('change', async e => { const t = e.target; if (t.id === 'nk' || t.id === 'ns' || t.id === 'nt') { await simpanOtomatis(); HS.kl = $('#nk').value.replace('Kelas ', ''); HS.sm = $('#ns').value.replace('Semester ', ''); HS.tp = $('#nt').value; render(); } });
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
V.ujian = async function () { HS.uj = HS.uj || 'LUS'; HS.ut = HS.ut || (BOOT.tp || {}).aktif || ((BOOT.tp || {}).daftar || [])[0] || ''; const M = BOOT.mapel, d = await Q('ujian.get', { jenis:HS.uj, tahun:HS.ut });
  return '<h1>Nilai LUS / US / Ijazah</h1><div class="tools"><select id="uj">' + ['LUS','US','Ijazah'].map(k => '<option ' + (HS.uj === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select><select id="ut">' + ((BOOT.tp || {}).daftar || []).map(k => '<option ' + (HS.ut === k ? 'selected' : '') + '>' + esc(k) + '</option>').join('') + '</select><button class="pr" data-a="simpanUjian">Simpan nilai</button><span id="st" class="mut"></span></div>' +
    tw(['Nama'].concat(M.map(m => esc(m.kode)), ['Jml', 'Rata']), d.siswa.map(s => '<tr><td>' + esc(s.nama) + '</td>' + M.map(m => '<td><input type="text" inputmode="decimal" autocomplete="off" data-k="ujian" data-s="' + s.id + '" data-m="' + esc(m.kode) + '" value="' + esc(s.nilai[m.kode] || '') + '"></td>').join('') + '<td>' + s.jumlah + '</td><td>' + s.rata + '</td></tr>').join('') || '<tr><td colspan="99" class="mut">Tidak ada siswa di kelas ini.</td></tr>'); };
function formMut() { const r = ((HS.b || {}).Meninggalkan_Sekolah || [])[0] || {}, F = BAG.mut[3].filter(x => !x.startsWith('kelas:') && x !== 'kelas').map(fp); F[0].o = 'pindah,lulus,putus sekolah';
  $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Mutasi / Kelulusan</h2><p class="mut">Status siswa ikut berubah. Data tidak dihapus.</p><div class="ff">' + F.map(f => inpB(f, r[f.k], 'data-bk')).join('') + '</div><p id="fe" style="color:#ffb4b4"></p><p><button class="pr" data-a="simpanMut">Simpan</button> <button data-a="tutup">Batal</button></p></div>'; }
document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  try {
    if (a === 'tutupTahun') { const h = await api('tahun.tutup', { dry:true }); $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Tutup Tahun Ajaran ' + esc(h.dari) + '</h2><pre style="white-space:pre-wrap">Setelah ditutup, tahun aktif menjadi ' + esc(h.ke) + '.\n\nNaik kelas : ' + h.naik + ' siswa\nLulus (kelas 9) : ' + h.lulus + ' siswa\nTinggal kelas : ' + h.nTinggal + (h.tinggal.length ? '\n  ' + h.tinggal.map(esc).join('\n  ') : '') + '\nTidak lulus : ' + h.nTidakLulus + (h.tidakLulus.length ? '\n  ' + h.tidakLulus.map(esc).join('\n  ') : '') + '\n\nTanpa keputusan di rapor : ' + h.tanpaKeputusan + ' siswa (dianggap naik/lulus)</pre><label class="w">Tanggal kelulusan<input id="tgl" type="date" value="' + esc(h.ke.slice(0, 4)) + '-06-30"></label><p class="mut">Siswa yang <b>tidak naik</b> atau <b>tidak lulus</b> diambil dari kolom Keputusan di rapor semester 2. Isi dulu bila perlu, lalu ulangi pratinjau.</p><p><button class="pr" data-a="tutupJalan">Tutup tahun ajaran</button> <button data-a="tutup">Batal</button></p></div>'; }
    else if (a === 'tutupJalan') { if (!confirm('Tutup tahun ajaran dan naikkan kelas sekarang? Perubahan ini mengubah status banyak siswa.')) return; const h = await T('tahun.tutup', { tanggal:$('#tgl').value }); $('#modal').hidden = true; BOOT = null; HS.tp = ''; HS.ut = ''; toast(h.naik + ' naik kelas, ' + h.lulus + ' lulus. Tahun aktif: ' + h.ke, 'ok'); render(true); }
    else if (a === 'angkatanHitung') { const r = await T('angkatan.hitung', {}); toast(r.n + ' siswa dilengkapi tahun masuknya.', 'ok'); }
    else if (a === 'mutasi') formMut();
    else if (a === 'simpanMut') { const d = {}; document.querySelectorAll('#modal [data-bk]').forEach(i => d[i.dataset.bk] = i.value.trim()); try { await T('siswa.mutasi', { id:HS.sid, data:d }); $('#modal').hidden = true; toast('Mutasi tersimpan, status siswa diperbarui.', 'ok'); render(true); } catch (x) { $('#fe').textContent = x.message; } }
    else if (a === 'simpanUjian') { const items = []; document.querySelectorAll('td input[data-s]').forEach(i => { if (i.value !== '') items.push({ id_siswa:i.dataset.s, kode_mapel:i.dataset.m, nilai:i.value }); }); await T('ujian.save', { jenis:HS.uj, items }); toast('Nilai ' + HS.uj + ' tersimpan.', 'ok'); render(true); }
    else if (a === 'lulusMassal') { const t = prompt('Tanggal kelulusan semua siswa AKTIF kelas ' + HS.uk + ' (YYYY-MM-DD):', new Date().toISOString().slice(0, 10)); if (t && confirm('Luluskan semua siswa aktif kelas ' + HS.uk + '? Data tetap tersimpan.')) { const r = await T('siswa.lulus', { kelas:HS.uk, tanggal:t }); toast(r.n + ' siswa dinyatakan lulus.', 'ok'); render(true); } }
  } catch (x) { toast(x.message || 'Gagal.', 'er'); } });
document.addEventListener('change', async e => { const t = e.target; if (t.id === 'uj' || t.id === 'ut') { await simpanOtomatis(); HS.uj = $('#uj').value; HS.ut = $('#ut').value; render(); } });

// ===== Profil Pelajar Pancasila (radar), sikap & kehadiran =====
const P5 = ['Beriman & berakhlak', 'Berkebinekaan global', 'Bergotong royong', 'Mandiri', 'Bernalar kritis', 'Kreatif'], SKR = ['', '1 · Belum berkembang', '2 · Mulai berkembang', '3 · Berkembang sesuai harapan', '4 · Sangat berkembang'];
function radar(v) { const cx = 150, cy = 140, R = 88, pt = (i, k) => { const g = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(g) * R * k, cy + Math.sin(g) * R * k]; }, ring = k => [0, 1, 2, 3, 4, 5].map(i => pt(i, k).map(n => n.toFixed(1)).join(',')).join(' ');
  const poly = v.map((x, i) => pt(i, Math.max(0, Math.min(4, x || 0)) / 4).map(n => n.toFixed(1)).join(',')).join(' ');
  return '<svg viewBox="0 0 300 285" role="img" aria-label="Grafik radar Profil Pelajar Pancasila" style="width:100%;max-width:360px;display:block;margin:auto">' + [.25, .5, .75, 1].map(k => '<polygon points="' + ring(k) + '" fill="none" stroke="rgba(255,255,255,.28)"/>').join('') +
    [0, 1, 2, 3, 4, 5].map(i => '<line x1="150" y1="140" x2="' + pt(i, 1)[0].toFixed(1) + '" y2="' + pt(i, 1)[1].toFixed(1) + '" stroke="rgba(255,255,255,.2)"/>').join('') + '<polygon points="' + poly + '" fill="rgba(239,74,58,.35)" stroke="#ef4a3a" stroke-width="2.5" stroke-linejoin="round"/>' +
    P5.map((n, i) => { const p = pt(i, 1.2); return '<text x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" fill="#fff" font-size="10" text-anchor="middle">' + n + ' (' + (v[i] || '-') + ')</text>'; }).join('') + '</svg>'; }
function radarCard(kl, r) { const sk = r && r.sikap_p5 ? r.sikap_p5.split(',').map(Number) : null;
  return '<div class="card" style="margin-top:14px"><h2>Profil Pelajar Pancasila · Kelas ' + esc(kl) + ' Semester ' + esc(HS.ps) + '</h2>' + (sk ? radar(sk) : '<p class="mut">Belum ada penilaian sikap untuk semester ini.</p>') +
    (r ? '<p>Sakit <b>' + esc(r.sakit || 0) + '</b> · Izin <b>' + esc(r.izin || 0) + '</b> · Alfa <b>' + esc(r.alfa || 0) + '</b> · Keputusan <b>' + esc(r.keputusan || '-') + '</b></p>' : '') + '<button class="pr" data-a="sikap">Isi sikap & kehadiran</button></div>'; }
function formSikap() { const kl = HS.pk, sm = HS.ps, r = (HS.rp || []).filter(x => x.kelas === kl && x.semester === sm)[0] || {}, sk = (r.sikap_p5 || '').split(','); let ek = []; try { ek = JSON.parse(r.ekskul || '[]'); } catch (e) {}
  $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Sikap, kehadiran & ekstrakurikuler · Kelas ' + esc(kl) + ' Smt ' + esc(sm) + '</h2><div class="ff"><label class="w">Tahun pelajaran<input id="sy" value="' + esc(r.tahun_pelajaran || HS.th || (BOOT.sekolah || {}).tahun_aktif || '') + '" placeholder="2026/2027"></label>' +
    P5.map((n, i) => '<label>' + n + '<select data-s6="' + i + '">' + SKR.map((o, j) => '<option value="' + (j || '') + '" ' + (String(j) === sk[i] ? 'selected' : '') + '>' + (o || '– belum dinilai –') + '</option>').join('') + '</select></label>').join('') +
    ['sakit', 'izin', 'alfa'].map(f => '<label>' + f + ' (hari)<input type="number" min="0" data-hd="' + f + '" value="' + esc(r[f] || 0) + '"></label>').join('') +
    [0, 1, 2, 3, 4].map(i => '<label>Ekstrakurikuler ' + (i + 1) + '<input data-en="' + i + '" value="' + esc((ek[i] || {}).nama) + '"></label><label>Nilai<input data-ev="' + i + '" value="' + esc((ek[i] || {}).nilai) + '"></label>').join('') +
    '<label>Keputusan<select id="kp">' + ['', 'naik', 'tidak naik', 'lulus', 'tidak lulus'].map(o => '<option ' + (r.keputusan === o ? 'selected' : '') + '>' + o + '</option>').join('') + '</select></label><label>Wali kelas<input id="wk" value="' + esc(r.wali_kelas) + '"></label></div><p id="fe" style="color:#ffb4b4"></p><p><button class="pr" data-a="simpanSikap">Simpan</button> <button data-a="tutup">Batal</button></p></div>'; }
document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  if (a === 'sikap') formSikap();
  else if (a === 'simpanSikap') { const sk = [...document.querySelectorAll('#modal [data-s6]')].map(i => i.value), data = { sikap:sk.every(x => x === '') ? [] : sk, keputusan:$('#kp').value, wali_kelas:$('#wk').value, ekskul:[0, 1, 2, 3, 4].map(i => ({ nama:document.querySelector('[data-en="' + i + '"]').value, nilai:document.querySelector('[data-ev="' + i + '"]').value })) };
    document.querySelectorAll('#modal [data-hd]').forEach(i => data[i.dataset.hd] = i.value);
    try { await T('rapor.save', { id_siswa:HS.sid, kelas:HS.pk, semester:HS.ps, tahun:$('#sy').value, data }); $('#modal').hidden = true; toast('Sikap & kehadiran tersimpan.', 'ok'); render(true); } catch (x) { $('#fe').textContent = x.message; } } });
const cs = v => { v = String(v == null ? '' : v); return '"' + (/^[=+\-@]/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"'; };
let idle = Date.now(); ['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { idle = Date.now(); }, { passive:true })); setInterval(() => { if (tok && Date.now() - idle > 30 * 60000) keluar(true); }, 60000);

// ===== Impor Excel Leger lama (dibaca di browser) =====
let LG = null; const lp = t => { const e = $('#lr'); if (e) e.textContent = t; };
function agg(a, r) { a.tambah += r.tambah; a.ubah += r.ubah; a.lewati += r.lewati; a.nilai += r.nilai; a.galat.push(...r.galat); a.warn.push(...r.warn); }
const tutupCard = tp => '<div class="card" style="margin-top:14px"><h2>Tahun Pelajaran & Naik Kelas</h2><p class="mut">Tahun pelajaran aktif: <b>' + esc(tp.aktif || '-') + '</b>. Saat tahun ajaran selesai, satu klik menaikkan kelas semua siswa aktif dan meluluskan kelas 9 sesuai keputusan di rapor. Selalu ada pratinjau dulu sebelum disimpan.</p><div class="tools"><button class="pr" data-a="tutupTahun">Pratinjau tutup tahun ajaran</button><button data-a="angkatanHitung">Lengkapi tahun masuk otomatis</button></div></div>';
const lap = (a, dry) => (dry ? '[UJI COBA — belum ada yang disimpan]\n' : '[IMPOR SELESAI]\n') + 'Siswa ditambah: ' + a.tambah + ' · diperbarui: ' + a.ubah + ' · dilewati: ' + a.lewati + ' · nilai: ' + a.nilai + '\n' +
  (a.galat.length ? '\nGALAT (' + a.galat.length + ') — baris ini tidak diimpor:\n' + a.galat.slice(0, 15).join('\n') + '\n' : '') + (a.warn.length ? '\nPERINGATAN (' + a.warn.length + '):\n' + a.warn.slice(0, 15).join('\n') : '');
document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  try {
    if (a === 'legerMenu') { LG = null; $('#modal').hidden = false; $('#modal').innerHTML = '<div class="mb"><h2>Impor dari Excel Leger lama</h2><p class="mut">Pilih berkas Buku Induk (.xlsm / .xlsx). Berkas dibaca di perangkat Anda; yang dikirim ke server hanya datanya. Jalankan <b>uji coba</b> dulu. Aman diulang: nomor induk yang sama hanya diperbarui. Disarankan dilakukan sebelum input nilai manual.</p><input type="file" id="lf" accept=".xlsm,.xlsx,.xls"><pre id="lr" style="white-space:pre-wrap;max-height:42vh;overflow:auto"></pre><p><button data-a="legerBaca">Baca & uji coba</button> <button class="pr" data-a="legerJalan" id="ljb" disabled>Jalankan impor</button> <button data-a="tutup">Tutup</button></p></div>'; }
    else if (a === 'legerBaca') { const f = $('#lf').files[0]; if (!f) return toast('Pilih berkas Excel dulu.', 'er'); if (typeof XLSX === 'undefined') return toast('Pustaka Excel belum termuat. Segarkan halaman.', 'er'); $('#ljb').disabled = true; lp('Membaca berkas…'); await jeda(40);
      const wb = XLSX.read(await f.arrayBuffer(), { type:'array', sheets:['Menu', 'Leger'], cellFormula:false, cellStyles:false, bookVBA:false });
      if (!wb.Sheets.Leger || !wb.Sheets.Menu) return lp('Sheet "Menu" dan/atau "Leger" tidak ditemukan. Pastikan ini berkas Buku Induk yang benar.');
      const aoa = n => { const ws = wb.Sheets[n], r = XLSX.utils.decode_range(ws['!ref']); ws['!ref'] = XLSX.utils.encode_range({ s:{ r:0, c:0 }, e:r.e }); return XLSX.utils.sheet_to_json(ws, { header:1, raw:true, defval:'' }); };
      LG = LegerParser.parse(aoa('Leger'), aoa('Menu')); if (!LG.recs.length) return lp('Tidak ada baris siswa di sheet Leger.');
      const ag = { tambah:0, ubah:0, lewati:0, nilai:0, galat:[], warn:[] }; for (let i = 0; i < LG.recs.length; i += 40) { lp('Uji coba di server… ' + Math.min(i + 40, LG.recs.length) + ' / ' + LG.recs.length); agg(ag, await api('import.leger', { rows:LG.recs.slice(i, i + 40), dryRun:true })); }
      const v = LG.verif; lp('Sekolah: ' + LG.sekolah.nama + ' (tahun ' + LG.sekolah.tahun_aktif + ')\nMata pelajaran: ' + LG.mapel.map(m => m.kode).join(', ') + '\nEkstrakurikuler: ' + LG.ekskul.map(x => x.nama).join(', ') + '\nSiswa terbaca: ' + LG.recs.length + '\n\nPembanding hitungan Excel lama: ' + (v.cek - v.beda) + ' dari ' + v.cek + ' angka (jumlah, rata-rata, peringkat) cocok' + (v.beda ? ', ' + v.beda + ' berbeda:\n' + v.contoh.join('\n') + '\n(Aplikasi menghitung ulang; selisih biasanya karena nilai bertipe teks di Excel.)' : '.') + '\n\n' + lap(ag, true) + (LG.warn.length ? '\n\nCATATAN DARI BERKAS (' + LG.warn.length + '):\n' + LG.warn.slice(0, 12).join('\n') : '') + '\n\nTidak diimpor: Sikap KI-1/KI-2 (aplikasi memakai 6 dimensi Profil Pelajar Pancasila).');
      $('#ljb').disabled = ag.galat.length > 0 && ag.tambah + ag.ubah === 0; }
    else if (a === 'legerJalan') { if (!LG || !confirm('Impor ' + LG.recs.length + ' siswa beserta seluruh datanya ke database?')) return; $('#ljb').disabled = true;
      lp('Menyimpan data sekolah dan mata pelajaran…'); await T('master.save', { sekolah:LG.sekolah, mapel:LG.mapel, ekskul:LG.ekskul }); const tn = ''; const ag = { tambah:0, ubah:0, lewati:0, nilai:0, galat:[], warn:[] };
      for (let i = 0; i < LG.recs.length; i += 20) { lp('Mengimpor… ' + Math.min(i + 20, LG.recs.length) + ' / ' + LG.recs.length); agg(ag, await T('import.leger', { rows:LG.recs.slice(i, i + 20) })); }
      lp('Menghitung peringkat…'); await T('rapor.hitungSemua', {}); await T('angkatan.hitung', {}); BOOT = null; HS.th = ''; lp(lap(ag, false) + tn); toast('Impor selesai.', 'ok'); }
  } catch (x) { lp('Gagal: ' + (x.message || x)); toast(x.message || 'Gagal.', 'er'); } });

// ===== Input nilai ala spreadsheet: tempel dari Excel, Enter/panah pindah sel, simpan otomatis =====
let tmS = null, sedangS = false;
const stSim = (t, er) => { const e = $('#st'); if (e) { e.textContent = t; e.style.color = er ? '#ffb4b4' : ''; } };
const gridRows = () => [...document.querySelectorAll('.tw tbody tr')].map(tr => [...tr.querySelectorAll('input[data-s]')]).filter(r => r.length);
function tandai(i) { const v = i.value.trim().replace(',', '.'); i.classList.add('dirty'); i.classList.toggle('bad', !(v === '' || (/^\d{1,3}(\.\d+)?$/.test(v) && +v >= 0 && +v <= 100))); }
function jadwalSimpan() { clearTimeout(tmS); stSim('Perubahan belum disimpan…'); tmS = setTimeout(simpanOtomatis, 1500); }
async function segarRingkas(kind) { const d = kind === 'ujian' ? await api('ujian.get', { jenis:HS.uj, tahun:HS.ut }) : await api('nilai.get', { tahun:HS.tp, kelas:HS.kl, semester:HS.sm }), by = {}; d.siswa.forEach(s => by[s.id] = s);
  const v = x => x !== undefined && x !== '' && x !== null ? x : '-';
  document.querySelectorAll('.tw tbody tr').forEach(tr => { const i = tr.querySelector('input[data-s]'), s = i && by[i.dataset.s]; if (!s) return; const td = tr.querySelectorAll('td'), n = td.length;
    if (kind === 'ujian') { td[n - 2].textContent = v(s.jumlah); td[n - 1].textContent = v(s.rata); } else { td[n - 3].textContent = v(s.rk && s.rk.jumlah); td[n - 2].textContent = v(s.rk && s.rk.rata_rata); td[n - 1].textContent = v(s.rk && s.rk.peringkat); } }); }
async function simpanOtomatis() {
  clearTimeout(tmS); if (sedangS) return; const ds = [...document.querySelectorAll('input[data-s].dirty')]; if (!ds.length) return;
  if (ds.some(i => i.classList.contains('bad'))) { stSim('Ada nilai di luar 0–100, belum disimpan.', true); return; }
  ds.filter(i => i.value.trim() === '').forEach(i => i.classList.remove('dirty'));
  const kosong = ds.filter(i => i.value.trim() !== ''), items = kosong.map(i => ({ id_siswa:i.dataset.s, kode_mapel:i.dataset.m, nilai:i.value.trim().replace(',', '.') })), kind = ds[0].dataset.k;
  if (!items.length) return; sedangS = true; stSim('Menyimpan…');
  try { if (kind === 'ujian') await T('ujian.save', { jenis:HS.uj, items }); else await T('nilai.save', { kelas:HS.kl, semester:HS.sm, tahun:HS.tp, items });
    kosong.forEach(i => i.classList.remove('dirty')); await segarRingkas(kind); stSim('Tersimpan ' + new Date().toTimeString().slice(0, 5) + ' ✓'); }
  catch (x) { stSim('Gagal menyimpan: ' + (x.message || x), true); toast(x.message || 'Gagal menyimpan.', 'er'); } finally { sedangS = false; } }
document.addEventListener('input', e => { const t = e.target; if (t.matches && t.matches('input[data-s]')) { tandai(t); jadwalSimpan(); } });
document.addEventListener('focusin', e => { const t = e.target; if (t.matches && t.matches('input[data-s]')) setTimeout(() => t.select(), 0); });
document.addEventListener('paste', e => { const t = e.target; if (!t.matches || !t.matches('input[data-s]')) return; const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!txt || !/[\t\n]/.test(txt.replace(/[\r\n]+$/, ''))) return;
  e.preventDefault(); const rows = gridRows(); let r0 = -1, c0 = -1; rows.forEach((row, i) => { const j = row.indexOf(t); if (j >= 0) { r0 = i; c0 = j; } }); if (r0 < 0) return; let n = 0;
  txt.replace(/\r/g, '').replace(/\n+$/, '').split('\n').forEach((l, di) => l.split('\t').forEach((v, dj) => { const inp = (rows[r0 + di] || [])[c0 + dj]; if (inp) { inp.value = v.trim().replace(',', '.'); tandai(inp); n++; } })); jadwalSimpan(); toast(n + ' sel ditempel.', 'ok'); });
document.addEventListener('keydown', e => { const t = e.target; if (!t.matches || !t.matches('input[data-s]')) return; const k = e.key; if (k !== 'Enter' && k !== 'ArrowDown' && k !== 'ArrowUp') return; e.preventDefault();
  const rows = gridRows(); let r = -1, c = -1; rows.forEach((row, i) => { const j = row.indexOf(t); if (j >= 0) { r = i; c = j; } }); const nx = (rows[r + ((k === 'ArrowUp' || (k === 'Enter' && e.shiftKey)) ? -1 : 1)] || [])[c]; if (nx) nx.focus(); });
window.addEventListener('beforeunload', e => { if (document.querySelector('input[data-s].dirty')) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('click', async e => { const el = e.target.closest('[data-a="pdfGabung"]'); if (!el) return;
  try { if (!HS.kelas && !HS.angk) return toast('Pilih kelas atau angkatan pada filter dulu.', 'er');
    const ls = (await Q('siswa.list')).filter(s => (!HS.kelas || s.kelas_saat_ini === HS.kelas) && (!HS.angk || s.tahun_masuk === HS.angk) && (!HS.status || s.status === HS.status)).sort((x, y) => x.nama_lengkap.localeCompare(y.nama_lengkap)); if (!ls.length) return toast('Tidak ada siswa yang cocok dengan filter.', 'er');
    const label = ['Buku Induk', HS.angk ? 'Angkatan ' + HS.angk : '', HS.kelas ? 'Kelas ' + HS.kelas : '', HS.status || ''].filter(Boolean).join(' - '), per = 40, n = Math.ceil(ls.length / per), hasil = []; $('#modal').hidden = false;
    for (let i = 0; i < n; i++) { $('#modal').innerHTML = '<div class="mb"><h2>Menyusun PDF gabungan…</h2><p>Berkas ' + (i + 1) + ' dari ' + n + ' (' + ls.length + ' siswa seluruhnya)</p></div>'; const r = await api('cetak.gabung', { ids:ls.slice(i * per, (i + 1) * per).map(s => s.id), nama:label + (n > 1 ? ' (bagian ' + (i + 1) + ' dari ' + n + ')' : '') }); hasil.push({ nama:r.nama + ' — ' + r.n + ' siswa', url:r.url }); }
    linkPdf(hasil, n);
  } catch (x) { $('#modal').hidden = true; toast(x.message || 'Gagal menyusun PDF.', 'er'); } });

// ===== Tambah siswa cepat & kartu data belum lengkap =====
const lkCard = lk => !lk ? '' : !lk.total ? '' : (lk.lengkap === lk.total ? '<div class="card" style="margin-top:12px"><h2>Kelengkapan data</h2><p>✓ Semua data inti siswa aktif sudah lengkap.' + (lk.tanpaFoto ? ' <span class="mut">Belum ada foto: ' + lk.tanpaFoto + ' siswa.</span>' : '') + '</p></div>' :
  '<div class="card" style="margin-top:12px"><h2>Data belum lengkap</h2><p class="mut">' + (lk.total - lk.lengkap) + ' dari ' + lk.total + ' siswa aktif perlu dilengkapi. Klik baris untuk membuka profilnya.</p><div class="tools">' + lk.ringkas.map(r => '<span class="tag">' + esc(r.k) + ' kosong: ' + r.n + '</span>').join('') + (lk.tanpaFoto ? '<span class="mut">Belum ada foto: ' + lk.tanpaFoto + ' siswa (tidak dihitung)</span>' : '') + '</div>' +
  tw(['Nama', 'No. Induk', 'Kelas', 'Yang kurang'], lk.daftar.map(s => '<tr class="cl" data-a="buka" data-id="' + s.id + '"><td>' + esc(s.nama) + '</td><td>' + esc(s.induk) + '</td><td>' + esc(s.kelas) + '</td><td>' + s.kurang.map(x => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</td></tr>').join('')) + (lk.sisa ? '<p class="mut">+' + lk.sisa + ' siswa lainnya.</p>' : '') + '</div>');
function formCepat() { const y = (/^(\d{4})/.exec((BOOT.tp || {}).aktif || '') || [])[1] || ''; $('#modal').hidden = false;
  $('#modal').innerHTML = '<div class="mb" id="qa"><h2>Tambah siswa cepat</h2><p class="mut">Cukup kolom ini dulu; data lain dilengkapi belakangan (lihat daftar “Data belum lengkap” di Dashboard). Tekan <b>Enter</b> untuk menyimpan lalu lanjut ke siswa berikutnya. Kelas dihitung otomatis dari tahun masuk.</p><div class="ff"><label>Nomor induk *<input id="qi" autocomplete="off" inputmode="numeric"></label><label>Nama lengkap *<input id="qn" autocomplete="off"></label><label>Jenis kelamin *<select id="qj"><option>L</option><option>P</option></select></label><label>Tahun masuk *<input id="qt" inputmode="numeric" maxlength="4" value="' + esc(y) + '"></label><label>NISN (boleh kosong)<input id="qs" autocomplete="off" inputmode="numeric" maxlength="10"></label></div><p id="fe" style="color:#ffb4b4"></p><div id="qh" class="mut" style="max-height:150px;overflow:auto"></div><p><button class="pr" data-a="cepatSimpan">Simpan &amp; tambah lagi</button> <button data-a="cepatTutup">Selesai</button></p></div>';
  setTimeout(() => { const i = $('#qi'); if (i) i.focus(); }, 50); }
document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a;
  if (a === 'cepat') formCepat();
  else if (a === 'cepatTutup') { $('#modal').hidden = true; BOOT = null; render(true); }
  else if (a === 'cepatSimpan') { const g = id => $(id).value.trim(), fe = $('#fe'); fe.textContent = ''; el.disabled = true;
    try { const r = await T('siswa.cepat', { nomor_induk:g('#qi'), nama_lengkap:g('#qn'), jenis_kelamin:g('#qj'), tahun_masuk:g('#qt'), nisn:g('#qs') });
      $('#qh').insertAdjacentHTML('afterbegin', '<div>✓ ' + esc(r.nama) + ' — kelas ' + r.kelas + ', ' + esc(r.status) + '</div>'); ['#qi', '#qn', '#qs'].forEach(i => $(i).value = ''); $('#qi').focus(); }
    catch (x) { fe.textContent = x.message || 'Gagal menyimpan.'; } finally { el.disabled = false; } } });
document.addEventListener('keydown', e => { const t = e.target; if (e.key === 'Enter' && t.closest && t.closest('#qa') && t.tagName !== 'BUTTON') { e.preventDefault(); const b = $('[data-a=cepatSimpan]'); if (b && !b.disabled) b.click(); } });
window.addEventListener('hashchange', async () => { await simpanOtomatis(); render(); });
if (tok) fetch(URL_ + '?w=app', { mode:'no-cors' }).catch(() => {});
render();
})();
