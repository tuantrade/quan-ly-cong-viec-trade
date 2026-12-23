/* ĐIỀN PHIẾU AUDIT (đầu trang Dashboard) VÀ TAB "ĐIỂM THÁNG" CỦA TRANG AUDIT TRƯNG BÀY (audit-mt.html)
 * Điền 1 lượt audit cho 1 siêu thị, chấm điểm ngay theo đúng luật chấm của trang, rồi gom thành bảng điểm tháng.
 * Mỗi lượt là 1 dòng riêng ở bảng tai_lieu_noi_bo, khóa "audit_tb:<mã lượt>", nên nạp lại bộ số gốc
 * (khóa audit_trung_bay_mt) không làm mất lượt đã điền ở đây.
 * Dùng chung với trang: dash, showTab, tabs, el, fmtDate, fmtScore, fmtNum, fmtMonth, gradeCls. */
(function () {
  'use strict';
  var KHOA = 'audit_tb:';
  var TB = ['Sai vị trí', 'Thiếu facing', 'Không đúng POG'], GIA = ['Thiếu bảng giá', 'Sai giá'], KM = 'Thiếu tem/POSM CTKM', MAT = 'Mất vị trí trưng bày đã thuê';
  var sb = null, toi = '', goc = null, luot = [], lich = [], thang = '', phieu = null, dangLuu = false;

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var homNay = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  var gon = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var so = function (id) { var d = dash.data(id); return d.status === 'ok' ? d.data : []; };

  // ---------- Chuyển 1 lượt đã điền sang dạng dòng của bộ số audit ----------
  function sangDong(p) {
    var ghi = [p.n_ctkm ? 'CTKM: ' + p.n_ctkm : '', p.ghi_chu || ''].filter(Boolean).join('. ');
    return {
      visit: { ID: p.id, 'Ngày': p.ngay, 'Khung giờ': p.khung_gio, Store: p.store, 'Người audit': p.nguoi, 'Ghi chú': ghi },
      findings: (p.loi || []).map(function (l, i) {
        return { ID: p.id + '-' + (i + 1), 'Visit ID': p.id, 'Ngày': p.ngay, Store: p.store, 'Tiêu chí': l.tc, 'Loại lỗi': l.loai, SKU: l.sku || null, 'Chi tiết': null, 'Trạng thái': l.xong ? 'Đã xử lý' : 'Mở', 'Ngày xử lý': null };
      })
    };
  }
  function nap() {
    var them = { visits: [], findings: [] };
    luot.forEach(function (p) { var d = sangDong(p); them.visits.push(d.visit); them.findings = them.findings.concat(d.findings); });
    window.__napAudit(goc, them);
    var cuoi = so('visits').map(function (v) { return String(v['Ngày'] || '').slice(0, 10); }).sort().pop();
    document.getElementById('bc-nguon').textContent = cuoi ? '· số audit đến ' + fmtDate(cuoi) : '';
  }

  // ---------- Khung tab ----------
  var css = document.createElement('style');
  css.textContent =
    '.au .filters[hidden]{display:none}#dp-khu,.au .dp-cot{display:flex;flex-direction:column;gap:var(--cds-gap-md)}#dp-khu>div:empty,#diem-thang>div:empty{display:none}' +
    '.au .dp-hang{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:12px;margin-top:10px}' +
    '.au .dp-o{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--au-muted);min-width:0}' +
    '.au .dp-o input,.au .dp-o select,.au .dp-o textarea,.au .dp-sku select{font:inherit;font-size:14px;color:var(--au-fg);background:#fff;border:1px solid var(--au-line);border-radius:8px;padding:8px;width:100%;box-sizing:border-box;min-height:40px}' +
    '.au .dp-nut{font:inherit;font-size:14px;font-weight:600;padding:9px 16px;border-radius:8px;border:1px solid var(--au-green);background:var(--au-green);color:#fff;cursor:pointer;min-height:40px}' +
    '.au .dp-nut:disabled{opacity:.55;cursor:default}.au .dp-nut.phu{background:#fff;color:var(--au-green-dark)}' +
    '.au .dp-brand{margin:16px 0 4px;font-weight:600;color:var(--au-green-dark);font-size:14px}' +
    '.au .dp-sku{display:grid;grid-template-columns:minmax(0,1fr) 6.5rem 9.5rem 9.5rem 6.5rem;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid var(--au-line-soft);font-size:13.5px}' +
    '.au .dp-sku.dau{font-size:12px;color:var(--au-muted);font-weight:600}.au .dp-sku.co-loi .ten{color:var(--au-red);font-weight:600}' +
    '.au .dp-sku label{display:flex;gap:6px;align-items:center;font-size:13px;min-height:36px;cursor:pointer}.au .dp-sku input{width:18px;height:18px;accent-color:var(--au-red)}' +
    '.au .dp-sku select.loi{border-color:var(--au-red);color:var(--au-red)}' +
    '.au .dp-diem{position:sticky;bottom:0;z-index:3;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin:16px calc(var(--cds-pad-lg)*-1) calc(var(--cds-pad-lg)*-1);padding:12px var(--cds-pad-lg);background:#fff;border-top:1px solid var(--au-line);border-radius:0 0 var(--cds-radius) var(--cds-radius);font-size:13px}' +
    '.au .dp-diem b{font-size:20px}.au .dp-diem .cuoi{margin-left:auto;display:flex;gap:8px}' +
    '.au .dp-bao{padding:10px 12px;border-radius:8px;background:var(--au-red-soft);color:var(--au-red);font-size:13.5px;margin-top:10px}.au .dp-bao.tot{background:var(--au-green-soft);color:var(--au-green-dark)}' +
    '.au .dp-cho{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--au-line-soft);font-size:13.5px}' +
    '.au .dp-tick{display:flex;gap:8px;align-items:center;font-size:14px;margin-top:14px;cursor:pointer}.au .dp-tick input{width:18px;height:18px}' +
    '@media (max-width:820px){.au .dp-sku{grid-template-columns:1fr 1fr}.au .dp-sku .ten{grid-column:1/-1}.au .dp-sku.dau{display:none}.au .dp-diem .cuoi{margin-left:0;width:100%}.au .dp-diem .cuoi .dp-nut{flex:1}}';
  document.head.appendChild(css);

  // Phần điền phiếu nằm ngay đầu Dashboard
  var khu = document.createElement('div'); khu.id = 'dp-khu';
  khu.innerHTML = '<div class="dp-cho-bao"></div><div id="dp-mo"></div><div id="dp-phieu"></div>';
  document.getElementById('dashboard').prepend(khu);
  // Bảng điểm tháng: tab riêng
  var nutTab = document.createElement('button');
  nutTab.type = 'button'; nutTab.setAttribute('role', 'tab'); nutTab.dataset.tab = 'diem-thang'; nutTab.setAttribute('aria-selected', 'false'); nutTab.textContent = '🗓 Điểm tháng';
  var khung = document.querySelector('.au .tabs'); khung.insertBefore(nutTab, khung.children[1]);
  tabs.push(nutTab);
  var trang = document.createElement('section'); trang.className = 'page'; trang.id = 'diem-thang'; trang.hidden = true;
  trang.innerHTML = '<div class="dp-cho-bao"></div><div id="dp-thang"></div>';
  document.getElementById('danh-sach').before(trang);
  var showCu = window.showTab;
  window.showTab = function (id) { showCu(id); if (id === 'diem-thang') document.getElementById('filters').hidden = true; };
  nutTab.addEventListener('click', function () { window.showTab('diem-thang'); });
  var huongDan = [].slice.call(document.querySelectorAll('#luat-cham p')).pop();
  if (huongDan) huongDan.innerHTML = '<b>Cập nhật:</b> sau mỗi lần audit, bấm <b>＋ Điền phiếu audit</b> ở đầu trang Dashboard, chọn siêu thị và đánh dấu mã bị lỗi. Điểm tháng của siêu thị = điểm trung bình các lượt audit trong tháng.';

  function bao(chu, tot) {
    document.querySelectorAll('.dp-cho-bao').forEach(function (d) { d.innerHTML = chu ? '<div class="dp-bao' + (tot ? ' tot' : '') + '" role="' + (tot ? 'status' : 'alert') + '" style="margin:0">' + esc(chu) + '</div>' : ''; });
  }
  function cuonToiBao() { document.querySelectorAll('.dp-cho-bao').forEach(function (d) { if (d.offsetParent) d.scrollIntoView({ block: 'center' }); }); }

  // ---------- Đầu Dashboard: nút điền phiếu và các lượt đã đi chưa chấm ----------
  function veMo() {
    var h = document.getElementById('dp-mo'), cu = h.querySelector('details'), mo = !!(cu && cu.open), tat = so('scored_visits');
    var cho = lich.filter(function (l) { return !luot.some(function (p) { return p.buoc_id === l.id; }) && !(l.store && tat.some(function (v) { return v.Store === l.store && String(v['Ngày']).slice(0, 10) === l.ngay; })); });
    h.innerHTML = '<div class="card"><div class="card-head" style="align-items:center"><div><h2>Điền phiếu audit</h2><p class="note" style="margin-bottom:0">Đánh dấu mã bị lỗi, điểm hiện ngay. Lưu xong là vào Dashboard và Điểm tháng.</p></div><button type="button" class="dp-nut" data-dp="moi">＋ Điền phiếu audit</button></div>' +
      (cho.length ? '<details style="margin-top:12px"' + (mo ? ' open' : '') + '><summary style="cursor:pointer;font-size:14px;font-weight:600;color:var(--au-amber);padding:6px 0">' + cho.length + ' lượt đã đi, chưa chấm điểm</summary><p class="note">Lấy từ lịch Audit trong app: lịch đã xong hoặc đã có phiếu audit.</p><div class="scroll">' + cho.map(function (l) {
        return '<div class="dp-cho"><span><b>' + esc(l.ch) + '</b> · ' + fmtDate(l.ngay) + (l.nguoi ? ' · ' + esc(l.nguoi) : '') + '</span><button type="button" class="btn" data-dp="lich" data-id="' + esc(l.id) + '">Chấm điểm</button></div>'; }).join('') + '</div></details>' : '') + '</div>';
  }
  function ve() { veMo(); veThang(); }

  // ---------- Bảng điểm tháng ----------
  function xepThang(x) { return x.liet ? 'Không đạt' : x.loi === 0 ? 'Xuất sắc' : x.diem >= 80 ? 'Đạt' : x.diem >= 60 ? 'Cần cải thiện' : 'Không đạt'; }
  function veThang() {
    var tat = so('scored_visits'), cua = so('stores');
    var dsThang = tat.map(function (v) { return String(v['Ngày']).slice(0, 7); }).concat(homNay().slice(0, 7));
    dsThang = dsThang.filter(function (x, i) { return /^\d{4}-\d{2}$/.test(x) && dsThang.indexOf(x) === i; }).sort().reverse();
    if (!thang) thang = homNay().slice(0, 7);
    if (dsThang.indexOf(thang) < 0) dsThang.unshift(thang);
    var vs = tat.filter(function (v) { return String(v['Ngày']).slice(0, 7) === thang; }), g = new Map();
    vs.forEach(function (v) { if (!g.has(v.Store)) g.set(v.Store, []); g.get(v.Store).push(v); });
    var tb = function (a, k) { return a.reduce(function (t, v) { return t + v[k]; }, 0) / a.length; };
    var ds = Array.from(g, function (x) {
      var a = x[1];
      return { ten: x[0], sale: a[0].Sale, ht: a[0]['Hệ thống'], n: a.length, ngay: a.map(function (v) { return String(v['Ngày']).slice(8, 10); }).filter(function (d, i, b) { return b.indexOf(d) === i; }).sort().join(', '),
        oos: tb(a, 'Điểm OOS'), tby: tb(a, 'Điểm trưng bày'), gc: tb(a, 'Điểm giá CTKM'), loi: a.reduce(function (t, v) { return t + v['Số lỗi']; }, 0), diem: tb(a, 'Tổng điểm'), liet: a.filter(function (v) { return v['Lỗi liệt']; }).length };
    }).sort(function (a, b) { return b.diem - a.diem || a.loi - b.loi || a.ten.localeCompare(b.ten, 'vi'); });
    var web = luot.filter(function (p) { return p.ngay.slice(0, 7) === thang; }).sort(function (a, b) { return b.ngay.localeCompare(a.ngay); });
    var diemV = new Map(vs.map(function (v) { return [v.ID, v]; }));
    var o = function (cls, s, l) { return '<div class="card tile ' + cls + '"><div class="num">' + s + '</div><div class="lbl">' + l + '</div></div>'; };
    document.getElementById('dp-thang').innerHTML = '<div class="dp-cot">' +
      '<div class="card"><div class="card-head"><div><h2>Điểm tháng các siêu thị đã đi</h2><p class="note">Điểm tháng = điểm trung bình các lượt audit trong tháng, thang 100. Có lượt dính lỗi liệt thì tháng đó Không đạt.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="dp-o">Tháng<select id="dp-chon-thang">' + dsThang.map(function (t) { return '<option value="' + t + '"' + (t === thang ? ' selected' : '') + '>' + esc(fmtMonth(t)) + '</option>'; }).join('') + '</select></label></div></div></div>' +
      '<div class="tiles">' + o('', fmtNum(ds.length) + '/' + fmtNum(cua.length), '🏪 Siêu thị đã đi') + o('', fmtNum(vs.length), '📋 Lượt audit') + o('', vs.length ? fmtScore(tb(vs, 'Tổng điểm')) : '—', '⭐ Điểm TB / 100') + o('t-bad', fmtNum(vs.filter(function (v) { return v['Lỗi liệt']; }).length), '⛔ Lượt dính lỗi liệt') + '</div>' +
      '<div class="card"><h2>Bảng điểm ' + esc(fmtMonth(thang).toLowerCase()) + '</h2>' + (ds.length ? '<div class="scroll"><table><thead><tr><th>#</th><th>Siêu thị</th><th>Hệ thống</th><th>Sale</th><th class="n">Lượt</th><th>Ngày đi</th><th class="n">OOS /40</th><th class="n">T.Bày /25</th><th class="n">Giá-CTKM /35</th><th class="n">∑ Lỗi</th><th class="n">Điểm tháng</th><th>Xếp loại</th><th></th></tr></thead><tbody>' +
        ds.map(function (r, i) { var x = xepThang(r); return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.ten) + '</td><td>' + esc(r.ht) + '</td><td>' + esc(r.sale) + '</td><td class="n">' + r.n + '</td><td>' + r.ngay + '</td><td class="n">' + fmtScore(r.oos) + '</td><td class="n">' + fmtScore(r.tby) + '</td><td class="n">' + fmtScore(r.gc) + '</td><td class="n"><span class="' + (r.loi ? 'pos' : 'zero') + '">' + r.loi + '</span></td><td class="n"><b>' + fmtScore(r.diem) + '</b></td><td><span class="pill ' + gradeCls(x) + '">' + x + '</span>' + (r.liet ? '<span class="sub err">' + r.liet + ' lượt lỗi liệt</span>' : '') + '</td><td><button type="button" class="btn" data-dp="them" data-store="' + esc(r.ten) + '">Điền thêm</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Chưa có lượt audit nào trong tháng này.</div>') + '</div>' +
      (web.length ? '<div class="card"><h2>Lượt đã điền trên web</h2><p class="note">Sửa để cập nhật lỗi đã xử lý hoặc điền lại. Lượt cũ nhắn qua Claude không sửa được ở đây.</p><div class="scroll"><table><thead><tr><th>Ngày</th><th>Khung giờ</th><th>Siêu thị</th><th>Người audit</th><th class="n">Điểm</th><th>Kết quả</th><th></th></tr></thead><tbody>' +
        web.map(function (p) { var v = diemV.get(p.id) || {}; return '<tr><td>' + fmtDate(p.ngay) + '</td><td>' + esc(p.khung_gio) + '</td><td>' + esc(p.store) + '</td><td>' + esc(p.nguoi || '—') + '</td><td class="n">' + fmtScore(v['Tổng điểm']) + '</td><td><span class="pill ' + gradeCls(v['Xếp loại']) + '">' + esc(v['Xếp loại'] || '—') + '</span></td><td style="white-space:nowrap"><button type="button" class="btn" data-dp="sua" data-id="' + esc(p.id) + '">Sửa</button> <button type="button" class="btn" data-dp="xoa" data-id="' + esc(p.id) + '">Xóa</button></td></tr>'; }).join('') + '</tbody></table></div></div>' : '') + '</div>';
  }

  // ---------- Phiếu điền ----------
  function skuCua(store) {
    var a = so('assortment'), ds = a.filter(function (r) { return r.Store === store && r['Kinh doanh'] === 'Có'; }), thay = {};
    var rieng = ds.length > 0; if (!rieng) ds = a;   // chưa có danh mục riêng: luật chấm dùng toàn bộ danh mục
    return { rieng: rieng, ds: ds.filter(function (r) { if (!r.SKU || thay[r.SKU]) return false; thay[r.SKU] = 1; return true; }) };
  }
  function moPhieu(p) {
    phieu = Object.assign({ id: '', ngay: homNay(), khung_gio: 'Sáng', store: '', nguoi: toi, n_ctkm: '', ghi_chu: '', buoc_id: '', loi: [], doi: false }, p || {});
    phieu.loi = phieu.loi.map(function (l) { return Object.assign({}, l); });
    bao(''); window.showTab('dashboard'); vePhieu(); document.getElementById('dp-phieu').scrollIntoView({ block: 'start' });
  }
  var tim = function (tc, sku, km) { return phieu.loi.find(function (l) { return l.tc === tc && l.sku === sku && (tc !== 'Giá-CTKM' || (l.loai === KM) === !!km); }); };
  function dat(tc, sku, loai, km) {
    var cu = tim(tc, sku, km); phieu.doi = true;
    if (!loai) phieu.loi = phieu.loi.filter(function (l) { return l !== cu; });
    else if (cu) cu.loai = loai; else phieu.loi.push({ tc: tc, loai: loai, sku: sku, xong: false });
  }
  function vePhieu() {
    var h = document.getElementById('dp-phieu'); if (!phieu) { h.innerHTML = ''; return; }
    var cua = so('stores').slice().sort(function (a, b) { return a.Store.localeCompare(b.Store, 'vi'); }), hts = {};
    cua.forEach(function (s) { var k = s['Hệ thống'] || 'Khác'; (hts[k] = hts[k] || []).push(s.Store); });
    var chon = function (loai, ds, cu, sku, nhan) { return '<select data-sku="' + esc(sku) + '" data-loai="' + loai + '" class="' + (cu ? 'loi' : '') + '" aria-label="' + nhan + ': ' + esc(sku) + '"><option value="">✓ ' + nhan + '</option>' + (cu && ds.indexOf(cu) < 0 ? [cu] : []).concat(ds).map(function (x) { return '<option' + (x === cu ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>'; };
    var than = '';
    if (phieu.store) {
      var sk = skuCua(phieu.store), theo = {};
      sk.ds.forEach(function (r) { (theo[r.Brand || 'Khác'] = theo[r.Brand || 'Khác'] || []).push(r.SKU); });
      than = '<p class="note" style="margin-top:14px">' + (sk.rieng ? sk.ds.length + ' SKU siêu thị đang kinh doanh.' : 'Siêu thị này chưa có danh mục riêng, đang dùng toàn bộ ' + sk.ds.length + ' SKU.') + ' Chỉ đánh dấu mã <b>bị lỗi</b>, mã đạt thì để nguyên.</p>' +
        '<div class="dp-sku dau"><span>Sản phẩm</span><span>Hết hàng</span><span>Trưng bày</span><span>Bảng giá</span><span>CTKM</span></div>' +
        Object.keys(theo).map(function (b) {
          return '<div class="dp-brand">' + esc(b) + '</div>' + theo[b].map(function (s) {
            var t = tim('Trưng bày', s), g = tim('Giá-CTKM', s, false), o = tim('OOS', s), k = tim('Giá-CTKM', s, true);
            return '<div class="dp-sku' + (t || g || o || k ? ' co-loi' : '') + '"><span class="ten">' + esc(s) + '</span>' +
              '<label><input type="checkbox" data-sku="' + esc(s) + '" data-loai="oos"' + (o ? ' checked' : '') + '>Hết hàng</label>' +
              chon('tb', TB, t && t.loai, s, 'Trưng bày') + chon('gia', GIA, g && g.loai, s, 'Bảng giá') +
              '<label><input type="checkbox" data-sku="' + esc(s) + '" data-loai="km"' + (k ? ' checked' : '') + '>Thiếu tem</label></div>'; }).join(''); }).join('') +
        '<label class="dp-tick"><input type="checkbox" data-dp-mat' + (phieu.loi.some(function (l) { return l.loai === MAT; }) ? ' checked' : '') + '> Mất vị trí trưng bày đã thuê (lỗi liệt)</label>' +
        '<div id="dp-xong"></div>' +
        '<label class="dp-o" style="margin-top:14px">Ghi chú<textarea rows="2" data-p="ghi_chu" placeholder="VD: kệ bị che, đã báo ngành hàng">' + esc(phieu.ghi_chu) + '</textarea></label>';
    }
    h.innerHTML = '<div class="card"><h2>' + (phieu.id ? 'Sửa lượt audit' : 'Điền lượt audit') + '</h2><div class="dp-hang">' +
      '<label class="dp-o">Siêu thị<select data-p="store"><option value="">Chọn siêu thị</option>' + Object.keys(hts).sort().map(function (k) { return '<optgroup label="' + esc(k) + '">' + hts[k].map(function (s) { return '<option value="' + esc(s) + '"' + (s === phieu.store ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></label>' +
      '<label class="dp-o">Ngày đi<input type="date" data-p="ngay" max="' + homNay() + '" value="' + esc(phieu.ngay) + '"></label>' +
      '<label class="dp-o">Khung giờ<select data-p="khung_gio">' + ['Sáng', 'Chiều', 'Tối'].map(function (k) { return '<option' + (k === phieu.khung_gio ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label>' +
      '<label class="dp-o">Người audit<input data-p="nguoi" value="' + esc(phieu.nguoi) + '"></label>' +
      '<label class="dp-o">Số SKU đang chạy CTKM<input type="number" min="0" inputmode="numeric" data-p="n_ctkm" placeholder="0" value="' + esc(phieu.n_ctkm) + '"></label></div>' +
      (phieu.ten_lich ? '<p class="note">Theo lịch trong app: ' + esc(phieu.ten_lich) + (phieu.store ? '' : '. Chưa khớp được tên, hãy chọn siêu thị.') + '</p>' : '') + than +
      '<div class="dp-diem"><span id="dp-diem" aria-live="polite"></span><span class="cuoi"><button type="button" class="dp-nut phu" data-dp="dong">Đóng</button><button type="button" class="dp-nut" data-dp="luu">Lưu lượt audit</button></span></div></div>';
    veDiem();
  }
  function gomPhieu() {
    return { id: phieu.id || 'nhap', ngay: phieu.ngay, khung_gio: phieu.khung_gio, store: phieu.store, nguoi: String(phieu.nguoi || '').trim(), n_ctkm: Math.max(0, Math.floor(Number(phieu.n_ctkm) || 0)), ghi_chu: String(phieu.ghi_chu || '').trim(), buoc_id: phieu.buoc_id || '',
      loi: phieu.loi.map(function (l) { return { tc: l.tc, loai: l.loai, sku: l.sku || '', xong: !!l.xong }; }) };
  }
  function veDiem() {
    var h = document.getElementById('dp-diem'); if (!h) return;
    if (!phieu.store) { h.textContent = 'Chọn siêu thị để bắt đầu chấm.'; return; }
    var d = sangDong(gomPhieu()), v = dash.tinh('scored_visits', [[d.visit], d.findings, so('stores'), so('assortment')])[0];
    h.innerHTML = '<b>' + fmtScore(v['Tổng điểm']) + '</b>/100 <span class="pill ' + gradeCls(v['Xếp loại']) + '">' + v['Xếp loại'] + '</span> <span class="sub">Hết hàng ' + fmtScore(v['Điểm OOS']) + '/40 · Trưng bày ' + fmtScore(v['Điểm trưng bày']) + '/25 · Giá và CTKM ' + fmtScore(v['Điểm giá CTKM']) + '/35 · ' + v['Số lỗi'] + ' lỗi' + (v['Lỗi liệt'] ? ' · dính lỗi liệt' : '') + '</span>';
    var x = document.getElementById('dp-xong');
    if (x) x.innerHTML = phieu.id && phieu.loi.length ? '<div class="dp-brand">Lỗi đã xử lý</div><p class="note">Đánh dấu khi sale đã sửa xong: không còn tính lỗi, điểm lượt này vẫn giữ mức đã trừ.</p>' + phieu.loi.map(function (l, i) { return '<label class="dp-tick" style="margin-top:6px"><input type="checkbox" data-dp-xong="' + i + '"' + (l.xong ? ' checked' : '') + '> ' + esc([l.loai, l.sku].filter(Boolean).join(': ')) + '</label>'; }).join('') : '';
  }

  async function luu() {
    if (dangLuu) return;
    var p = gomPhieu(), nKm = p.loi.filter(function (l) { return l.loai === KM; }).length;
    if (!p.store) return bao('Hãy chọn siêu thị.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.ngay) || p.ngay > homNay()) return bao('Ngày đi chưa đúng, hoặc sau ngày hôm nay.');
    if (nKm > p.n_ctkm) return bao('Đang đánh dấu ' + nKm + ' SKU thiếu tem CTKM. Hãy điền "Số SKU đang chạy CTKM" ít nhất là ' + nKm + '.');
    var trung = so('visits').some(function (v) { return v.Store === p.store && String(v['Ngày']).slice(0, 10) === p.ngay && v['Khung giờ'] === p.khung_gio && v.ID !== phieu.id; });
    if (trung && !confirm(p.store + ' đã có lượt audit ' + p.khung_gio.toLowerCase() + ' ngày ' + fmtDate(p.ngay) + '. Vẫn lưu thêm một lượt nữa?')) return;
    p.id = phieu.id || 'W' + p.ngay.slice(2).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    p.nguoi_nhap = toi; dangLuu = true;
    var nut = document.querySelector('[data-dp="luu"]'); if (nut) { nut.disabled = true; nut.textContent = 'Đang lưu…'; }
    var r;
    try { r = await sb.from('tai_lieu_noi_bo').upsert({ khoa: KHOA + p.id, ten: 'Audit trưng bày: ' + p.store + ' ' + p.ngay, du_lieu: p, luc: new Date().toISOString() }, { onConflict: 'khoa' }).select('khoa'); }
    catch (e) { r = { error: e }; }
    dangLuu = false; if (nut) { nut.disabled = false; nut.textContent = 'Lưu lượt audit'; }
    if (r.error || !(r.data || []).length) { bao(loiQuyen(r.error, 'lưu')); cuonToiBao(); return; }
    luot = luot.filter(function (x) { return x.id !== p.id; }).concat(p); thang = p.ngay.slice(0, 7); phieu = null; vePhieu(); nap();
    var v = so('scored_visits').find(function (x) { return x.ID === p.id; });
    bao('Đã lưu ' + p.store + ' ngày ' + fmtDate(p.ngay) + ': ' + fmtScore(v['Tổng điểm']) + ' điểm, ' + v['Xếp loại'] + '.', true);
    cuonToiBao();
  }
  function loiQuyen(e, viec) {
    if (!e || e.code === '42501' || /row-level security/i.test(e.message || '')) return 'Tài khoản này chưa có quyền ' + viec + ' lượt audit. Hiện chỉ tài khoản Quản lý làm được.';
    return 'Chưa ' + viec + ' được: ' + (e.message || e) + '. Kiểm tra mạng rồi bấm lại, nội dung vẫn còn trên màn hình.';
  }
  async function xoa(id) {
    var p = luot.find(function (x) { return x.id === id; }); if (!p) return;
    if (!confirm('Xóa lượt audit ' + p.store + ' ngày ' + fmtDate(p.ngay) + '? Không khôi phục lại được.')) return;
    var r; try { r = await sb.from('tai_lieu_noi_bo').delete().eq('khoa', KHOA + id).select('khoa'); } catch (e) { r = { error: e }; }
    if (r.error || !(r.data || []).length) return bao(loiQuyen(r.error, 'xóa'));
    luot = luot.filter(function (x) { return x.id !== id; }); if (phieu && phieu.id === id) { phieu = null; vePhieu(); }
    nap(); bao('Đã xóa lượt audit ' + p.store + '.', true);
  }
  var boDo = function () { return !phieu || !phieu.doi || confirm('Phiếu đang điền chưa lưu. Bỏ phiếu này?'); };

  [khu, trang].forEach(function (goc) {
  goc.addEventListener('click', function (e) {
    var n = e.target.closest('[data-dp]'); if (!n) return; var v = n.dataset.dp;
    if (v === 'luu') return void luu();
    if (v === 'xoa') return void xoa(n.dataset.id);
    if (!boDo()) return;
    if (v === 'dong') { phieu = null; vePhieu(); bao(''); }
    if (v === 'moi') moPhieu();
    if (v === 'them') moPhieu({ store: n.dataset.store });
    if (v === 'sua') moPhieu(luot.find(function (x) { return x.id === n.dataset.id; }));
    if (v === 'lich') { var l = lich.find(function (x) { return x.id === n.dataset.id; }), g = Number(String(l.gio).slice(0, 2)); moPhieu({ store: l.store, ngay: l.ngay, nguoi: l.nguoi || toi, khung_gio: l.gio ? (g < 13 ? 'Sáng' : g < 17 ? 'Chiều' : 'Tối') : 'Sáng', buoc_id: l.id, ten_lich: l.ch }); }
  });
  goc.addEventListener('input', function (e) { var k = e.target.dataset.p; if (!k || !phieu || k === 'store') return; phieu[k] = e.target.value; phieu.doi = true; veDiem(); });
  goc.addEventListener('change', function (e) {
    var t = e.target, d = t.dataset;
    if (t.id === 'dp-chon-thang') { thang = t.value; veThang(); return; }
    if (!phieu) return;
    if (d.p === 'store') {
      if (phieu.loi.length && !confirm('Đổi siêu thị sẽ bỏ các lỗi đã đánh dấu. Tiếp tục?')) { t.value = phieu.store; return; }
      phieu.store = t.value; phieu.loi = []; phieu.doi = true; vePhieu(); return;
    }
    if (d.loai) {
      if (d.loai === 'oos') dat('OOS', d.sku, t.checked ? 'Hết hàng' : '');
      if (d.loai === 'tb') dat('Trưng bày', d.sku, t.value);
      if (d.loai === 'gia') dat('Giá-CTKM', d.sku, t.value, false);
      if (d.loai === 'km') dat('Giá-CTKM', d.sku, t.checked ? KM : '', true);
      if (t.tagName === 'SELECT') t.classList.toggle('loi', !!t.value);
      t.closest('.dp-sku').classList.toggle('co-loi', phieu.loi.some(function (l) { return l.sku === d.sku; })); veDiem(); return;
    }
    if ('dpMat' in d) { phieu.loi = phieu.loi.filter(function (l) { return l.loai !== MAT; }); if (t.checked) phieu.loi.push({ tc: 'Trưng bày', loai: MAT, sku: '', xong: false }); phieu.doi = true; veDiem(); return; }
    if ('dpXong' in d) { phieu.loi[+d.dpXong].xong = t.checked; phieu.doi = true; veDiem(); }
  });
  });
  window.addEventListener('beforeunload', function (e) { if (phieu && phieu.doi) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Tải số ----------
  async function taiLuot() {
    var ra = [], i = 0, r;
    do { r = await sb.from('tai_lieu_noi_bo').select('khoa,du_lieu').like('khoa', 'audit_tb:%').order('khoa').range(i, i + 999); if (r.error) throw r.error; ra = ra.concat(r.data || []); i += 1000; } while ((r.data || []).length === 1000);
    return ra.map(function (x) { return x.du_lieu; }).filter(function (p) { return p && p.id && p.store && p.ngay; });
  }
  async function taiLich() {   // lịch "Audit: cửa hàng · hệ thống · giờ" trong app đã đi
    var b = await sb.from('buoc_cong_viec').select('id,ten,han,trang_thai,nguoi_lam').ilike('ten', 'audit:%').limit(1000), f = await sb.from('phieu_audit').select('buoc_id,ngay,cua_hang,nguoi').limit(1000);
    if (b.error) throw b.error;
    var ph = new Map(((f && f.data) || []).map(function (x) { return [x.buoc_id, x]; })), cua = new Map(); so('stores').slice().reverse().forEach(function (s) { cua.set(gon(s.Store), s.Store); });
    return (b.data || []).filter(function (x) { return x.trang_thai === 'xong' || ph.has(x.id); }).map(function (x) {
      var p = ph.get(x.id) || {}, m = String(x.ten).replace(/^\s*audit\s*:\s*/i, '').split(/\s+·\s+/), gio = /^\d{1,2}:\d{2}$/.test(m[m.length - 1]) ? m.pop().padStart(5, '0') : '', ch = p.cua_hang || m[0] || '';
      return { id: x.id, ch: ch, gio: gio, ngay: String(p.ngay || x.han || '').slice(0, 10), nguoi: p.nguoi || x.nguoi_lam || '', store: cua.get(gon(ch)) || '' };
    }).filter(function (l) { return l.ngay && l.ngay <= homNay(); }).sort(function (a, b) { return b.ngay.localeCompare(a.ngay); });
  }
  window.__moDienAudit = async function (client, ten, du) {
    sb = client; toi = ten; goc = du;
    try { luot = await taiLuot(); } catch (e) { bao('Chưa tải được các lượt đã điền trên web: ' + (e.message || e) + '. Hãy tải lại trang trước khi điền.'); }
    nap(); dash.onData(ve);
    if (window.__hashDau === '#diem-thang') window.showTab('diem-thang');   // link cũ #dien-audit mở Dashboard
    try { lich = await taiLich(); veMo(); } catch (e) { console.warn('Chưa đọc được lịch audit trong app', e); }
  };
})();
