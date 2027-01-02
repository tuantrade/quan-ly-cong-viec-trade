/* ĐIỀN PHIẾU AUDIT, LỖI CHỜ SỬA VÀ ĐIỂM THÁNG: 3 TAB CỦA TRANG AUDIT TRƯNG BÀY (audit-mt.html)
 * Điền 1 lượt audit cho 1 siêu thị, chấm điểm ngay theo đúng luật chấm của trang, rồi gom thành bảng điểm tháng.
 * Mỗi lượt là 1 dòng riêng ở bảng tai_lieu_noi_bo, khóa "audit_tb:<mã lượt>", nên nạp lại bộ số gốc
 * (khóa audit_trung_bay_mt) không làm mất lượt đã điền ở đây.
 * Dùng chung với trang: dash, showTab, tabs, el, fmtDate, fmtScore, fmtNum, fmtMonth, gradeCls. */
(function () {
  'use strict';
  var KHOA = 'audit_tb:';
  var TB = ['Sai vị trí', 'Thiếu facing', 'Không đúng POG'], GIA = ['Thiếu bảng giá', 'Sai giá'], KM = ['Thiếu bảng giá CTKM', 'Thiếu tem CTKM', 'Thiếu POSM CTKM'], MAT = 'Mất vị trí trưng bày đã thuê';
  var GIO = { 'Sáng': 'Sáng 8h–12h', 'Chiều': 'Chiều 13h–17h', 'Tối': 'Tối 17h–21h' };
  // Các phần của phiếu, đúng theo tab Luật chấm. Điểm cuối cùng luôn lấy từ phép chấm "scored_visits" của trang.
  var MUC = {
    oos: { ten: 'Hết hàng', tc: 'OOS', loai: ['Hết hàng'] },
    tb: { ten: 'Trưng bày', tc: 'Trưng bày', loai: TB },
    gia: { ten: 'Bảng giá', tc: 'Giá-CTKM', km: false, loai: GIA },
    km: { ten: 'CTKM', tc: 'Giá-CTKM', km: true, loai: KM }
  };
  var laKm = function (l) { return /CTKM/.test(l.loai); };
  var sb = null, toi = '', goc = null, suaCu = [], vuaSua = {}, locHt = '', locThang = '', luot = [], lich = [], thang = '', phieu = null, dangLuu = false, chiXem = false;   // chiXem: khách, không điền không sửa (cơ sở dữ liệu cũng chặn ghi)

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
        return { ID: p.id + '-' + (i + 1), 'Visit ID': p.id, 'Ngày': p.ngay, Store: p.store, 'Tiêu chí': l.tc, 'Loại lỗi': l.loai, SKU: l.sku || null, 'Chi tiết': null, 'Trạng thái': l.xong ? 'Đã xử lý' : 'Mở', 'Ngày xử lý': l.ngay_xong || null };
      })
    };
  }
  function nap() {
    var them = { visits: [], findings: [] };
    luot.forEach(function (p) { var d = sangDong(p); them.visits.push(d.visit); them.findings = them.findings.concat(d.findings); });
    them.sua = {}; suaCu.forEach(function (x) { Object.assign(them.sua, x.sua); });
    window.__napAudit(goc, them);
    var cuoi = so('visits').map(function (v) { return String(v['Ngày'] || '').slice(0, 10); }).sort().pop();
    document.getElementById('bc-nguon').textContent = cuoi ? '· số audit đến ' + fmtDate(cuoi) : '';
  }

  // ---------- Khung tab ----------
  var css = document.createElement('style');
  css.textContent =
    '.au .filters[hidden]{display:none}#dien-phieu:not([hidden]),.au .dp-cot{display:flex;flex-direction:column;gap:var(--cds-gap-md)}#dien-phieu>div:empty,#loi-cho-sua>div:empty,#diem-thang>div:empty{display:none}' +
    '.au .dp-hang{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:12px;margin-top:10px}' +
    '.au .dp-o{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--au-muted);min-width:0}' +
    '.au .dp-o input,.au .dp-o select,.au .dp-o textarea{font:inherit;font-size:14px;color:var(--au-fg);background:#fff;border:1px solid var(--au-line);border-radius:8px;padding:8px;width:100%;box-sizing:border-box;min-height:40px}' +
    '.au .dp-nut{font:inherit;font-size:14px;font-weight:600;padding:9px 16px;border-radius:8px;border:1px solid var(--au-green);background:var(--au-green);color:#fff;cursor:pointer;min-height:40px}' +
    '.au .dp-nut:disabled{opacity:.55;cursor:default}.au .dp-nut.phu{background:#fff;color:var(--au-green-dark)}' +
    '.au .dp-muc{margin-top:16px;border:1px solid var(--au-line);border-radius:10px;padding:14px}.au .dp-muc h3{margin:0;font-size:15.5px;font-weight:600;color:var(--au-green-dark)}' +
    '.au .dp-dau{display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:space-between;align-items:baseline}.au .dp-kq{font-size:13.5px;font-variant-numeric:tabular-nums}' +
    '.au .dp-chon{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;border:0;padding:0}.au .dp-chon legend{font-size:13.5px;font-weight:600;padding:0;margin-bottom:6px}' +
    '.au .dp-chon label{display:flex;gap:8px;align-items:center;min-height:40px;padding:0 14px;border:1px solid var(--au-line);border-radius:8px;font-size:14px;cursor:pointer;background:#fff}.au .dp-chon label:has(input:checked){border-color:var(--au-green);background:var(--au-green-soft)}.au .dp-chon label.xau:has(input:checked){border-color:var(--au-red);background:var(--au-red-soft)}' +
    '.au .dp-con{margin-top:14px;padding-top:12px;border-top:1px solid var(--au-line-soft)}.au .dp-con h4{margin:0;font-size:14px;font-weight:600}' +
    '.au .dp-ds{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr));gap:0 20px;margin-top:8px}.au .dp-ds[hidden],.au .dp-con[hidden],.au .dp-ds select[hidden],.au .dp-o[hidden]{display:none}' +
    '.au .dp-ma{padding:7px 0;border-bottom:1px solid var(--au-line-soft);font-size:13.5px}.au .dp-ma label{display:flex;gap:9px;align-items:flex-start;cursor:pointer;min-height:26px}.au .dp-ma input{width:18px;height:18px;flex:none;margin:1px 0 0;accent-color:var(--au-red)}' +
    '.au .dp-ma select{font:inherit;font-size:13.5px;color:var(--au-red);background:#fff;border:1px solid var(--au-red);border-radius:8px;padding:6px 8px;margin:6px 0 2px 27px;width:calc(100% - 27px);min-height:38px}' +
    '.au .dp-brand{grid-column:1/-1;margin:10px 0 0;font-weight:600;color:var(--au-green-dark);font-size:13px}' +
    '.au .dp-diem{position:sticky;bottom:0;z-index:3;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin:16px calc(var(--cds-pad-lg)*-1) calc(var(--cds-pad-lg)*-1);padding:12px var(--cds-pad-lg);background:#fff;border-top:1px solid var(--au-line);border-radius:0 0 var(--cds-radius) var(--cds-radius);font-size:13px}' +
    '.au .dp-diem b{font-size:20px}.au .dp-diem .cuoi{margin-left:auto;display:flex;gap:8px}' +
    '.au .dp-bao{padding:10px 12px;border-radius:8px;background:var(--au-red-soft);color:var(--au-red);font-size:13.5px;margin-top:10px}.au .dp-bao.tot{background:var(--au-green-soft);color:var(--au-green-dark)}' +
    '.au .dp-cho{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--au-line-soft);font-size:13.5px}' +
    '.au .dp-tick{display:flex;gap:8px;align-items:center;font-size:14px;margin-top:14px;cursor:pointer}.au .dp-tick input{width:18px;height:18px}' +
    '#dp-nhanh{scroll-margin-top:56px}.au .dp-tin-o{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.5;color:var(--au-fg);background:#fff;border:1.5px solid var(--au-green);border-radius:10px;padding:12px;margin-top:10px;min-height:84px;resize:vertical}' +
    '.au .dp-hieu{margin-top:12px;font-size:14px;line-height:1.5}.au .dp-hieu ul{list-style:none;margin:6px 0 0;padding:0}.au .dp-hieu li{padding:7px 0;border-bottom:1px solid var(--au-line-soft)}' +
    '.au .dp-hieu .hoi{color:var(--au-amber);font-weight:600}.au .dp-goi{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.au .dp-goi .btn{min-height:40px;font-size:13.5px;text-align:left}' +
    '.au .dp-luot-loi{border:1px solid var(--au-line);border-radius:10px;padding:10px 14px;margin-top:10px}.au .dp-luot-loi .dp-cho:last-child{border:0}.au .dp-luot-loi .btn{min-height:38px;white-space:nowrap}.au .dp-ngay-sua{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px}.au .dp-ngay-sua input{font:inherit;padding:6px 8px;border:1px solid var(--au-line);border-radius:8px;background:transparent;color:inherit}' +
    '.au .dp-sp{margin-top:14px;border-top:1px solid var(--au-line);padding-top:10px}.au .dp-sp summary{cursor:pointer;font-weight:600;color:var(--au-green-dark);padding:6px 0}.au .dp-sp p{margin:10px 0 0;font-size:13px}.au .dp-sp ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,11rem),1fr));gap:0 16px;margin:0}.au .dp-sp li{padding:4px 0;border:0;font-size:13.5px}.au .dp-sp li.loi{color:var(--au-red);font-weight:600}' +
    '.au .dp-nhanh-cuoi{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin-top:14px;font-size:13.5px}.au .dp-nhanh-cuoi b{font-size:24px}.au .dp-nhanh-cuoi .dp-nut{margin-left:auto}' +
    '@media (max-width:820px){.au .dp-nhanh-cuoi .dp-nut{margin-left:0;width:100%}.au .dp-diem .cuoi{margin-left:0;width:100%}.au .dp-diem .cuoi .dp-nut{flex:1}}';
  css.textContent += '.au.chi-xem [data-dp]:not([data-dp^="loc-"]),.au.chi-xem .dp-ngay-sua{display:none!important}';   // khách: chỉ còn nút lọc
  document.head.appendChild(css);

  // Dashboard chỉ có số tổng hợp. Điền phiếu, Lỗi chờ sửa và Điểm tháng mỗi phần 1 tab riêng
  var TAB_RIENG = ['dien-phieu', 'loi-cho-sua', 'diem-thang'], khung = document.querySelector('.au .tabs'), nutSau = khung.children[1];
  function themTab(id, ten, ruot) {
    var nut = document.createElement('button');
    nut.type = 'button'; nut.setAttribute('role', 'tab'); nut.dataset.tab = id; nut.setAttribute('aria-selected', 'false'); nut.textContent = ten;
    khung.insertBefore(nut, nutSau); tabs.push(nut);
    var trang = document.createElement('section'); trang.className = 'page'; trang.id = id; trang.hidden = true;
    trang.innerHTML = '<div class="dp-cho-bao"></div>' + ruot;
    document.getElementById('danh-sach').before(trang);
    nut.addEventListener('click', function () { window.showTab(id); });
  }
  themTab('dien-phieu', '✏️ Điền phiếu', '<div id="dp-mo"></div><div id="dp-nhanh"></div><div id="dp-phieu"></div>');
  themTab('loi-cho-sua', '🔧 Lỗi chờ sửa', '<div id="dp-con-loi"></div>');
  themTab('diem-thang', '🗓 Điểm tháng', '<div id="dp-thang"></div>');
  var showCu = window.showTab;
  window.showTab = function (id) { showCu(id); if (TAB_RIENG.indexOf(id) >= 0) document.getElementById('filters').hidden = true; };
  var huongDan = [].slice.call(document.querySelectorAll('#luat-cham p')).pop();
  if (huongDan) huongDan.innerHTML = '<b>Cập nhật:</b> sau mỗi lần audit, vào tab <b>Điền phiếu</b>, bấm <b>＋ Điền phiếu audit</b>, gõ như nhắn Zalo (VD: Co.op Cống Quỳnh hết trà dâu) rồi bấm Lưu, hoặc tự chọn siêu thị và đánh dấu mã bị lỗi. Điểm tháng của siêu thị = điểm trung bình các lượt audit trong tháng.';

  function bao(chu, tot) {
    document.querySelectorAll('.dp-cho-bao').forEach(function (d) { d.innerHTML = chu ? '<div class="dp-bao' + (tot ? ' tot' : '') + '" role="' + (tot ? 'status' : 'alert') + '" style="margin:0">' + esc(chu) + '</div>' : ''; });
  }
  function cuonToiBao() { document.querySelectorAll('.dp-cho-bao').forEach(function (d) { if (d.offsetParent) d.scrollIntoView({ block: 'center' }); }); }

  // ---------- Tab Điền phiếu: nút mở phiếu và các lượt đã đi chưa chấm ----------
  function veMo() {
    document.getElementById('dp-con-loi').innerHTML = htmlConLoi();
    if (chiXem) return;
    var h = document.getElementById('dp-mo'), cu = h.querySelector('#dp-cho'), mo = !!(cu && cu.open), tat = so('scored_visits');
    var cho = lich.filter(function (l) { return !luot.some(function (p) { return p.buoc_id === l.id; }) && !(l.store && tat.some(function (v) { return v.Store === l.store && String(v['Ngày']).slice(0, 10) === l.ngay; })); });
    h.innerHTML = '<div class="card"><div class="card-head" style="align-items:center"><div><h2>Điền phiếu audit</h2><p class="note" style="margin-bottom:0">Chấm theo Luật chấm, thang 100: Hết hàng 40, Trưng bày 25, Bảng giá và CTKM 35.</p></div><button type="button" class="dp-nut" data-dp="moi">＋ Điền phiếu audit</button></div>' +
      (cho.length ? '<details id="dp-cho" style="margin-top:12px"' + (mo ? ' open' : '') + '><summary style="cursor:pointer;font-size:14px;font-weight:600;color:var(--au-amber);padding:6px 0">' + cho.length + ' lượt đã đi, chưa chấm điểm</summary><p class="note">Lấy từ lịch Audit trong app: lịch đã xong hoặc đã có phiếu audit.</p><div class="scroll">' + cho.map(function (l) {
        return '<div class="dp-cho"><span><b>' + esc(l.ch) + '</b> · ' + fmtDate(l.ngay) + (l.nguoi ? ' · ' + esc(l.nguoi) : '') + '</span><button type="button" class="btn" data-dp="lich" data-id="' + esc(l.id) + '">Chấm điểm</button></div>'; }).join('') + '</div></details>' : '') + '</div>';
  }
  function ve() { veMo(); veThang(); }

  // ---------- Sale đã sửa lỗi: bấm 1 nút ở lượt đã lưu ----------
  var khoaLoi = function (f) { return f['Tiêu chí'] + '|' + f['Loại lỗi'] + '|' + (f.SKU || ''); };
  var daXong = function (f) { return String(f['Trạng thái'] || '').trim().toLowerCase() === 'đã xử lý'; };
  function luotConLoi() {   // các lượt còn lỗi mở, thêm lượt vừa bấm trong lần mở trang này (để còn hoàn tác)
    var theo = {}; so('findings').forEach(function (f) { (theo[f['Visit ID']] = theo[f['Visit ID']] || []).push(f); });
    return so('scored_visits').filter(function (v) { return (theo[v.ID] || []).some(function (f) { return !daXong(f) || vuaSua[f.ID]; }); }).map(function (v) { return { v: v, loi: theo[v.ID] }; });
  }
  function htmlConLoi() {
    var het = luotConLoi(), dem = function (ds) { return ds.reduce(function (t, x) { return t + x.loi.filter(function (f) { return !daXong(f); }).length; }, 0); }, th = function (x) { return String(x.v['Ngày']).slice(0, 7); };
    if (!het.length) return '<div class="card"><h2>Lỗi chờ sale sửa</h2><p class="note" style="margin-bottom:0">Không còn lỗi chờ sửa.</p></div>';
    if (!locThang) locThang = F.month || homNay().slice(0, 7);   // theo tháng đang xem ở bộ lọc, không có thì tháng này; 'het' = mọi tháng
    var ths = het.map(th).concat(locThang === 'het' ? [] : locThang).filter(function (t, i, a) { return a.indexOf(t) === i; }).sort().reverse(), tat = het.filter(function (x) { return locThang === 'het' || th(x) === locThang; }), n = dem(tat);
    var nut = function (k, v, cu, chu) { return '<button type="button" class="btn' + (v === cu ? ' on' : '') + '" data-dp="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + (v === cu) + '">' + esc(chu) + '</button>'; };
    var hts = tat.map(function (x) { return x.v['Hệ thống'] || 'Khác'; }).filter(function (h, i, a) { return a.indexOf(h) === i; }).sort(); if (hts.indexOf(locHt) < 0) locHt = '';
    return '<div class="card"><h2>' + (locThang === 'het' ? 'Tất cả các tháng' : fmtMonth(locThang)) + ': ' + (n ? n + ' lỗi chờ sale sửa' : 'không còn lỗi chờ sửa') + '</h2>' +
      '<p class="note">' + (chiXem ? 'Lỗi sale đã sửa không còn tính là vi phạm.' : 'Sale sửa xong thì bấm Đã sửa, lỗi không còn tính là vi phạm.') + ' Điểm của lượt đó vẫn giữ mức đã trừ, đúng Luật chấm.</p><div class="dp-goi" role="group" aria-label="Lọc theo tháng" style="margin-bottom:6px">' + ths.map(function (t) { return nut('loc-thang', t, locThang, fmtMonth(t) + ' (' + dem(het.filter(function (x) { return th(x) === t; })) + ')'); }).join('') + nut('loc-thang', 'het', locThang, 'Tất cả (' + dem(het) + ')') + '</div>' +
      (hts.length > 1 ? '<div class="dp-goi" role="group" aria-label="Lọc theo hệ thống" style="margin-bottom:6px">' + [''].concat(hts).map(function (h) { return nut('loc-loi', h, locHt, (h || 'Mọi hệ thống') + (h ? ' (' + dem(tat.filter(function (x) { return (x.v['Hệ thống'] || 'Khác') === h; })) + ')' : '')); }).join('') + '</div>' : '') +
      tat.filter(function (x) { return !locHt || (x.v['Hệ thống'] || 'Khác') === locHt; }).map(function (x) {
        var v = x.v, con = x.loi.filter(function (f) { return !daXong(f); }), ngay = String(v['Ngày']).slice(0, 10);
        return '<div class="dp-luot-loi" id="loi-' + esc(v.ID) + '"><div class="dp-dau"><span><b>' + esc(v.Store) + '</b> · ' + fmtDate(ngay) + ' · Sale ' + esc(v.Sale) + '</span>' +
          (con.length ? '<span class="dp-ngay-sua"><label>Ngày sửa <input type="date" min="' + ngay + '" max="' + homNay() + '" value="' + homNay() + '"></label>' + (con.length > 1 ? '<button type="button" class="dp-nut" data-dp="sua-het" data-id="' + esc(v.ID) + '">✓ Đã sửa hết ' + con.length + ' lỗi</button>' : '') + '</span>' : '<span class="pill ok">Đã sửa hết</span>') + '</div>' +
          x.loi.map(function (f) { var ten = [f['Loại lỗi'], f.SKU ? tenGon(f.SKU) : ''].filter(Boolean).join(': '), xg = daXong(f);
            return '<div class="dp-cho"><span' + (xg ? ' class="sub"' : '') + '>' + (xg ? '✓ ' : '') + esc(ten) + (xg ? ' · đã sửa' + (f['Ngày xử lý'] ? ' ' + fmtDate(f['Ngày xử lý']) : '') : '') + '</span>' +
              (!xg ? '<button type="button" class="btn" data-dp="sua-loi" data-id="' + esc(v.ID) + '" data-loi="' + esc(f.ID) + '">Đã sửa</button>' : vuaSua[f.ID] ? '<button type="button" class="btn" data-dp="hoan-tac" data-id="' + esc(v.ID) + '" data-loi="' + esc(f.ID) + '">Hoàn tác</button>' : '') + '</div>'; }).join('') + '</div>'; }).join('') + '</div>';
  }
  async function datSua(id, ds, ngay) {   // ds: các dòng lỗi; ngay rỗng = hoàn tác
    if (dangLuu) return; dangLuu = true;
    var web = luot.find(function (p) { return p.id === id; }), khoa = KHOA + (web ? id : 'sua:' + id), r, moi, luc = new Date().toISOString();
    document.querySelectorAll('#dp-con-loi button').forEach(function (b) { b.disabled = true; });
    try {   // đọc lại bản mới nhất rồi mới sửa, để không đè lên phần người khác vừa lưu
      r = await sb.from('tai_lieu_noi_bo').select('khoa,du_lieu').eq('khoa', khoa).maybeSingle(); if (r.error) throw r.error;
      if (web) {
        if (!r.data) throw new Error('lượt này đã bị xóa');
        var k = ds.map(khoaLoi); moi = r.data.du_lieu;
        moi.loi.forEach(function (l) { if (k.indexOf(l.tc + '|' + l.loai + '|' + (l.sku || '')) < 0) return; l.xong = !!ngay; if (ngay) { l.ngay_xong = ngay; l.nguoi_xong = toi; } else { delete l.ngay_xong; delete l.nguoi_xong; } });
        r = await sb.from('tai_lieu_noi_bo').update({ du_lieu: moi, luc: luc }).eq('khoa', khoa).select('khoa');
      } else {
        moi = r.data ? r.data.du_lieu : { sua: {} };
        ds.forEach(function (f) { if (ngay) moi.sua[f.ID] = { ngay: ngay, nguoi: toi }; else delete moi.sua[f.ID]; });
        r = await sb.from('tai_lieu_noi_bo').upsert({ khoa: khoa, ten: 'Audit trưng bày: lỗi đã sửa của lượt ' + id, du_lieu: moi, luc: luc }, { onConflict: 'khoa' }).select('khoa');
      }
    } catch (e) { r = { error: e }; }
    dangLuu = false;
    if (r.error || !(r.data || []).length) { veMo(); bao(loiQuyen(r.error, 'lưu')); return; }
    if (web) { luot = luot.map(function (p) { return p.id === id ? moi : p; }); if (phieu && phieu.id === id) { phieu.loi.forEach(function (l) { var x = moi.loi.find(function (y) { return y.tc === l.tc && y.loai === l.loai && (y.sku || '') === (l.sku || ''); }); if (x) { l.xong = x.xong; l.ngay_xong = x.ngay_xong; l.nguoi_xong = x.nguoi_xong; } }); vePhieu(); } }
    else suaCu = suaCu.filter(function (x) { return x.id !== id; }).concat({ id: id, sua: moi.sua });
    ds.forEach(function (f) { if (ngay) vuaSua[f.ID] = 1; else delete vuaSua[f.ID]; });
    nap(); bao(ngay ? 'Đã ghi nhận sale sửa ' + ds.length + ' lỗi, ngày ' + fmtDate(ngay) + '.' : 'Đã hoàn tác.', true);
  }
  function bamSua(n) {
    var id = n.dataset.id, o = n.closest('.dp-luot-loi'), ngay = (o.querySelector('input[type="date"]') || {}).value || '', ds = so('findings').filter(function (f) { return f['Visit ID'] === id && (n.dataset.loi ? f.ID === n.dataset.loi : !daXong(f)); });
    if (n.dataset.dp === 'hoan-tac') return void datSua(id, ds, '');
    var di = String((ds[0] || {})['Ngày'] || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || ngay > homNay() || ngay < di) return bao('Ngày sửa phải từ ngày audit (' + fmtDate(di) + ') đến hôm nay.');
    datSua(id, ds, ngay);
  }
  function moConLoi(id) {
    var lv = so('scored_visits').find(function (v) { return v.ID === id; }); if (lv) locThang = String(lv['Ngày']).slice(0, 7);
    window.showTab('loi-cho-sua'); locHt = ''; veMo();
    var o = document.getElementById('loi-' + id); if (o) o.scrollIntoView({ block: 'center' });
  }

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
    var con = function (p) { return p.loi.filter(function (l) { return !l.xong; }).length; };
    var diemV = new Map(vs.map(function (v) { return [v.ID, v]; }));
    var o = function (cls, s, l) { return '<div class="card tile ' + cls + '"><div class="num">' + s + '</div><div class="lbl">' + l + '</div></div>'; };
    document.getElementById('dp-thang').innerHTML = '<div class="dp-cot">' +
      '<div class="card"><div class="card-head"><div><h2>Điểm tháng các siêu thị đã đi</h2><p class="note">Điểm tháng = điểm trung bình các lượt audit trong tháng, thang 100. Có lượt dính lỗi liệt thì tháng đó Không đạt.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="dp-o">Tháng<select id="dp-chon-thang">' + dsThang.map(function (t) { return '<option value="' + t + '"' + (t === thang ? ' selected' : '') + '>' + esc(fmtMonth(t)) + '</option>'; }).join('') + '</select></label></div></div></div>' +
      '<div class="tiles">' + o('', fmtNum(ds.length) + '/' + fmtNum(cua.length), '🏪 Siêu thị đã đi') + o('', fmtNum(vs.length), '📋 Lượt audit') + o('', vs.length ? fmtScore(tb(vs, 'Tổng điểm')) : '—', '⭐ Điểm TB / 100') + o('t-bad', fmtNum(vs.filter(function (v) { return v['Lỗi liệt']; }).length), '⛔ Lượt dính lỗi liệt') + '</div>' +
      '<div class="card"><h2>Bảng điểm ' + esc(fmtMonth(thang).toLowerCase()) + '</h2>' + (ds.length ? '<div class="scroll"><table><thead><tr><th>#</th><th>Siêu thị</th><th>Hệ thống</th><th>Sale</th><th class="n">Lượt</th><th>Ngày đi</th><th class="n">OOS /40</th><th class="n">T.Bày /25</th><th class="n">Giá-CTKM /35</th><th class="n">∑ Lỗi</th><th class="n">Điểm tháng</th><th>Xếp loại</th><th></th></tr></thead><tbody>' +
        ds.map(function (r, i) { var x = xepThang(r); return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.ten) + '</td><td>' + esc(r.ht) + '</td><td>' + esc(r.sale) + '</td><td class="n">' + r.n + '</td><td>' + r.ngay + '</td><td class="n">' + fmtScore(r.oos) + '</td><td class="n">' + fmtScore(r.tby) + '</td><td class="n">' + fmtScore(r.gc) + '</td><td class="n"><span class="' + (r.loi ? 'pos' : 'zero') + '">' + r.loi + '</span></td><td class="n"><b>' + fmtScore(r.diem) + '</b></td><td><span class="pill ' + gradeCls(x) + '">' + x + '</span>' + (r.liet ? '<span class="sub err">' + r.liet + ' lượt lỗi liệt</span>' : '') + '</td><td><button type="button" class="btn" data-dp="them" data-store="' + esc(r.ten) + '">Điền thêm</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Chưa có lượt audit nào trong tháng này.</div>') + '</div>' +
      (web.length ? '<div class="card"><h2>Lượt đã điền trên web</h2>' + (chiXem ? '' : '<p class="note">Sale sửa xong lỗi thì bấm Sale đã sửa. Điền sai phiếu thì bấm Sửa phiếu.</p>') + '<div class="scroll"><table><thead><tr><th>Ngày</th><th>Khung giờ</th><th>Siêu thị</th><th>Người audit</th><th class="n">Điểm</th><th>Kết quả</th><th></th></tr></thead><tbody>' +
        web.map(function (p) { var v = diemV.get(p.id) || {}; return '<tr><td>' + fmtDate(p.ngay) + '</td><td>' + esc(p.khung_gio) + '</td><td>' + esc(p.store) + '</td><td>' + esc(p.nguoi || '—') + '</td><td class="n">' + fmtScore(v['Tổng điểm']) + '</td><td><span class="pill ' + gradeCls(v['Xếp loại']) + '">' + esc(v['Xếp loại'] || '—') + '</span></td><td style="white-space:nowrap">' + (con(p) ? '<button type="button" class="btn" data-dp="mo-loi" data-id="' + esc(p.id) + '">✓ Sale đã sửa (' + con(p) + ' lỗi)</button> ' : p.loi.length ? '<span class="pill ok">Đã sửa hết</span> ' : '') + '<button type="button" class="btn" data-dp="sua" data-id="' + esc(p.id) + '">Sửa phiếu</button> <button type="button" class="btn" data-dp="xoa" data-id="' + esc(p.id) + '">Xóa</button></td></tr>'; }).join('') + '</tbody></table></div></div>' : '') + '</div>';
  }

  // ---------- Phiếu điền ----------
  function skuCua(store, ngay) {
    var a = window.dmTheoNgay(so('assortment'), ngay), ds = a.filter(function (r) { return r.Store === store && r['Kinh doanh'] === 'Có'; }), thay = {};
    var rieng = ds.length > 0; if (!rieng) ds = a;   // chưa có danh mục riêng: luật chấm dùng toàn bộ danh mục
    var n = rieng ? ds.length : new Set(a.map(function (r) { return r.SKU; })).size || 1;   // mẫu số % lỗi, giống phép chấm
    return { rieng: rieng, n: n, tu: (a[0] || {})['Từ ngày'] || '', ds: ds.filter(function (r) { if (!r.SKU || thay[r.SKU]) return false; thay[r.SKU] = 1; return true; }) };
  }
  // ---------- CTKM đang chạy: sheet "CẬP NHẬT CTKM KÊNH MT" (script đồng bộ vào bộ số ctkm_chot) ----------
  var ctkm = null;   // null = chưa đọc được sheet, tự khai số mã như cũ
  var LUAT_MA = [['matchalatte', /matcha.*(latte|tranchau)/], ['suamatcha', /suamatcha/], ['truyenthong', /truyenthong/], ['xotkimquat', /xotkimquat|kimquatmorung/], ['muoikimquat', /muoi(ot)?kimquat/], ['trakimquat', /trakimquat|kimquatmatong/],
    ['xototchanh', /xototchanh|otchanhmorung/], ['muoiotchanh', /muoi(ot)?chanh/], ['khoquet', /khoquet/], ['tieuxanh', /xottieuxanh/], ['mamruoc', /mamruoc/], ['phomai', /phomai/], ['botoi', /botoi/], ['trungmuoi', /trungmuoi/],
    ['bidao', /bidao/], ['camoi', /camoi/], ['thomdua', /thomdua/], ['dau', /tradau/], ['mangcau', /mangcau/], ['gung', /tragung/], ['dao', /tra(vi)?dao/], ['oihong', /oihong/],
    ['comga', /comga/], ['cachung', /cachung/], ['thitnuong', /thitnuong/], ['cakho', /cakho/], ['tomkho', /tomkho/], ['lau', /lauthaomoc/]];
  function khoaMa(s) { s = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, ''); var l = LUAT_MA.find(function (x) { return x[1].test(s); }); return l ? l[0] : ''; }
  function khoaHt(s) { s = gon(s); return /food|finelife/.test(s) ? '' : /coop/.test(s) ? 'Co.op' : /bigc|^go/.test(s) ? 'GO' : /lotte/.test(s) ? 'Lotte' : /emart/.test(s) ? 'Emart' : ''; }
  function kmCua(store, ngay) {   // → { sp: [{sku, giam, ky, den}], ngoai: [tên], la: [tên] } ; null nếu chưa có số
    if (!ctkm || !store) return null;
    var ht = (so('stores').find(function (s) { return s.Store === store; }) || {})['Hệ thống'], cua = ctkm.filter(function (r) { return khoaHt(r.he_thong) === ht; });
    if (!cua.length) return null;
    var ma = {}, ra = { sp: [], ngoai: [], la: [] }; skuCua(store, ngay).ds.forEach(function (r) { ma[khoaMa(r.SKU)] = r.SKU; });
    cua.filter(function (r) { return r.ntd_tu <= ngay && r.ntd_den >= ngay; }).forEach(function (r) {
      var k = khoaMa(r.san_pham), sku = ma[k], g = Number(r.co_cau), ds;
      if (!sku) { ds = k ? ra.ngoai : ra.la; if (ds.indexOf(r.san_pham) < 0) ds.push(r.san_pham); return; }
      if (!ra.sp.some(function (x) { return x.sku === sku; })) ra.sp.push({ sku: sku, giam: g > 0 && g < 1 ? 'giảm ' + fmtScore(g * 100) + '%' : String(r.co_cau || ''), ky: r.ky, den: r.ntd_den });
    });
    return ra;
  }
  function dienKm() {   // chưa sửa tay thì lấy có / không CTKM và số mã theo sheet
    var km = phieu.id ? null : kmCua(phieu.store, phieu.ngay), t = phieu.hieu; if (!km) return;
    var them = loiMuc('km').filter(function (l) { return !km.sp.some(function (x) { return x.sku === l.sku; }); }).length;
    if (!phieu.tay.co_km) phieu.co_km = t && t.km === 'khong' && !phieu.kmHet ? 'khong' : km.sp.length + them || (t && t.nKm) ? 'co' : 'khong';
    if (!phieu.tay.n_ctkm) phieu.n_ctkm = phieu.co_km !== 'co' ? '' : t && t.nKm ? t.nKm : km.sp.length + them || '';
  }
  function moPhieu(p) {
    phieu = Object.assign({ id: '', ngay: homNay(), khung_gio: 'Sáng', store: '', nguoi: toi, n_ctkm: '', ghi_chu: '', buoc_id: '', loi: [], doi: false, muc: {}, co_km: '', tin: '' }, p || {}, { tay: {}, cu: {}, chon: {}, bo: {}, van: {}, kmHet: false, hieu: null });
    phieu.loi = phieu.loi.map(function (l) { return Object.assign({}, l); });
    if (phieu.id) {   // mở lại phiếu cũ: suy ra phần nào Đạt, phần nào có lỗi
      phieu.muc = {}; Object.keys(MUC).forEach(function (k) { phieu.muc[k] = loiMuc(k).length || (k === 'tb' && phieu.loi.some(function (l) { return l.loai === MAT; })) ? 'loi' : 'dat'; });
      phieu.co_km = phieu.n_ctkm ? 'co' : 'khong';
    } else phieu.muc = {};
    bao(''); window.showTab('dien-phieu'); veNhanh(); if (!phieu.id && phieu.tin) apTin(); else { dienKm(); vePhieu(); }
    document.getElementById(phieu.id ? 'dp-phieu' : 'dp-nhanh').scrollIntoView({ block: 'start' });
    var o = document.getElementById('dp-tin'); if (o) o.focus({ preventScroll: true });
  }

  // ---------- Gõ như nhắn Zalo: đọc tin (audit-doc-tin.js) rồi điền thẳng vào phiếu ----------
  function htmlLuc() {   // thời gian audit: phiếu mới đặt trên ô gõ tin, phiếu sửa đặt cạnh siêu thị
    return '<label class="dp-o">Ngày đi audit<input type="date" data-p="ngay" max="' + homNay() + '" value="' + esc(phieu.ngay) + '"></label>' +
      '<label class="dp-o">Buổi<select data-p="khung_gio">' + Object.keys(GIO).map(function (k) { return '<option value="' + k + '"' + (k === phieu.khung_gio ? ' selected' : '') + '>' + GIO[k] + '</option>'; }).join('') + '</select></label>';
  }
  function luiNgay(n) { var d = new Date(homNay() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); }
  function khopLuc() {   // tin ghi ngày, giờ hoặc bấm nút nhanh: đưa lên ô thời gian
    if (!phieu) return;
    document.querySelectorAll('#dp-nhanh [data-p="ngay"], #dp-nhanh [data-p="khung_gio"]').forEach(function (o) { var v = phieu[o.dataset.p]; if (o.value !== v && !(o === document.activeElement && !v)) o.value = v; });
    document.querySelectorAll('[data-dp="ngay-nhanh"]').forEach(function (n) { var co = n.dataset.v === phieu.ngay; n.classList.toggle('on', co); n.setAttribute('aria-pressed', co); });
  }
  function doiNgay() { if (phieu.tin) apTin(); else if (phieu.store) { dienKm(); vePhieu(); } else khopLuc(); }
  function veNhanh() {
    var h = document.getElementById('dp-nhanh');
    h.innerHTML = !phieu || phieu.id ? '' : '<div class="card"><h2>Thời gian audit</h2><p class="note" style="margin-bottom:0">Đi về mới điền thì chọn lại ngày và buổi đã đi.</p><div class="dp-goi">' + ['Hôm nay', 'Hôm qua', 'Hôm kia'].map(function (x, i) { return '<button type="button" class="btn" data-dp="ngay-nhanh" data-v="' + luiNgay(i) + '">' + x + '</button>'; }).join('') + '</div><div class="dp-hang">' + htmlLuc() + '</div>' +
      '<h2 style="margin-top:18px"><label for="dp-tin">Nội dung, gõ như nhắn Zalo</label></h2><p class="note" style="margin-bottom:0">Gõ hoặc dán tin, phiếu tự điền và chấm điểm ngay. Phần nào không nhắc tới thì tính là Đạt.</p>' +
      '<textarea id="dp-tin" class="dp-tin-o" rows="3" placeholder="VD: Co.op Cống Quỳnh hết trà dâu, thiếu bảng giá trà gừng">' + esc(phieu.tin) + '</textarea><div class="dp-hieu" id="dp-hieu" aria-live="polite"></div></div>';
  }
  function apTin() {
    clearTimeout(henTin); henTin = 0;
    var kho = { stores: so('stores'), assortment: window.dmTheoNgay(so('assortment'), phieu.ngay), homNay: homNay(), chon: phieu.chon, van: phieu.van }, ds = window.docTinAudit(phieu.tin, kho), t = ds[0], cu = phieu.cu, ten = '';
    if (t && t.ngay && t.ngay !== cu.ngay && t.ngay !== phieu.ngay) { phieu.ngay = t.ngay; kho.assortment = window.dmTheoNgay(so('assortment'), phieu.ngay); ds = window.docTinAudit(phieu.tin, kho); t = ds[0]; }   // tin ghi ngày khác: xét mã theo danh mục của ngày đó
    phieu.doi = true; phieu.hieu = t || null; phieu.sau = ds.slice(1);
    // Ô nào tin mới nhắc tới thì điền; ô đã sửa tay giữ nguyên tới khi tin đổi
    if (t && t.store && t.store !== cu.store) { if (phieu.buoc_id && phieu.store && phieu.store !== t.store) ten = t.store; else if (phieu.store !== t.store) { phieu.store = t.store; phieu.loi = []; phieu.muc = {}; phieu.tay = {}; phieu.co_km = ''; phieu.n_ctkm = ''; } }
    else if (t && !t.store && t.goiY.length && phieu.store && phieu.store === cu.store) phieu.store = '';
    var ds1 = t, km = phieu.store ? kmCua(phieu.store, phieu.ngay) : null;
    if (t && phieu.store && (t.store !== phieu.store || km)) {   // siêu thị chọn tay: xét mã theo danh mục của siêu thị đó; CTKM: xét theo sheet
      if (t.store !== phieu.store) kho.cua = phieu.store; if (km) kho.km = km.sp.map(function (x) { return x.sku; });
      t = phieu.hieu = window.docTinAudit(phieu.tin, kho)[0]; if (ds1.store) t.store = ds1.store;
    }
    phieu.lechLich = ten || (t && t.store && phieu.buoc_id && phieu.store !== t.store ? t.store : '');
    if (t && t.gio && t.gio !== cu.gio) phieu.khung_gio = t.gio;
    var ghi = t ? t.ghiChu.join('. ') : ''; if (phieu.ghi_chu === (cu.ghi || '')) phieu.ghi_chu = ghi;
    phieu.cu = { store: ten ? '' : t ? t.store : '', ngay: t ? t.ngay : '', gio: t ? t.gio : '', ghi: ghi };
    // Lỗi đọc từ tin thay cho lỗi của lần đọc trước; lỗi đánh dấu tay giữ lại
    phieu.loi = phieu.loi.filter(function (l) { return !l.tin; });
    if (t) t.loi.forEach(function (l) { if (phieu.tay[l.muc] === 'dat' || phieu.bo[l.muc + '|' + l.sku] || loiMuc(l.muc).some(function (x) { return x.sku === l.sku; })) return; phieu.loi.push({ tc: MUC[l.muc].tc, loai: l.loai, sku: l.sku, xong: false, tin: true }); });
    var chung = t && km && t.chuaRo.find(function (c) { return c.km; });   // "thiếu bảng giá khuyến mãi" không ghi mã: chọn trong các mã đang chạy
    if (t) t.chonKm = chung ? chung.loai : '';
    phieu.loi = phieu.loi.filter(function (l) { return !l.chonKm || (chung && l.loai === chung.loai && kho.km.indexOf(l.sku) >= 0); });
    if (chung && loiMuc('km').some(function (l) { return l.chonKm; })) t.chuaRo = t.chuaRo.filter(function (c) { return !c.km; });
    if (phieu.kmHet && km) km.sp.forEach(function (x) { if (!loiMuc('km').some(function (l) { return l.sku === x.sku; })) phieu.loi.push({ tc: MUC.km.tc, loai: KM[0], sku: x.sku, xong: false, tin: true }); });
    if (t && t.mat && !phieu.loi.some(function (l) { return l.loai === MAT; })) phieu.loi.push({ tc: 'Trưng bày', loai: MAT, sku: '', xong: false, tin: true });
    var coTin = !!(t && phieu.tin.trim());
    if (!phieu.tay.co_km) phieu.co_km = coTin ? t.km || 'khong' : '';
    if (!phieu.tay.n_ctkm) phieu.n_ctkm = coTin && t.nKm ? t.nKm : '';
    if (coTin) dienKm();
    ['oos', 'tb', 'gia', 'km'].forEach(function (k) {
      if (phieu.tay[k]) return;
      phieu.muc[k] = !coTin || (k === 'km' && phieu.co_km !== 'co') ? '' : loiMuc(k).length || (k === 'tb' && phieu.loi.some(function (l) { return l.loai === MAT; })) ? 'loi' : 'dat';
    });
    vePhieu();
  }
  // Danh sách SP siêu thị đang kinh doanh, để dò trên kệ và thấy điểm bị trừ vì mã nào
  function tenGon(s) { s = s.replace(/\([^)]*\)/g, '').replace(/^(Bộ gia vị x2|Gia vị) hoàn chỉnh /, '').replace(/ (Má Bảy|GUNGON|Gungon|Guyumi|Wil)(?= |$)/g, '').replace(/\s+\d+\s*g\s*$/i, '').replace(/\s+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function htmlSp() {
    var theo = {}, loi = {}; phieu.loi.forEach(function (l) { if (l.sku) (loi[l.sku] = loi[l.sku] || []).push(l.loai.toLowerCase()); });
    skHt.ds.forEach(function (r) { (theo[r.Brand || 'Khác'] = theo[r.Brand || 'Khác'] || []).push(r.SKU); });
    return '<details class="dp-sp"' + (dongSp ? '' : ' open') + '><summary>' + (skHt.rieng ? skHt.n + ' sản phẩm đang kinh doanh tại đây' : 'Chưa có danh sách riêng, đang tính cả ' + skHt.n + ' sản phẩm') + (skHt.tu ? ' (từ ' + fmtDate(skHt.tu) + ')' : '') + '</summary>' + Object.keys(theo).map(function (b) {
      return '<p><b>' + esc(b) + ' (' + theo[b].length + ')</b></p><ul>' + theo[b].map(function (s) { return '<li' + (loi[s] ? ' class="loi"' : '') + '>' + (loi[s] ? '✗ ' : '') + esc(tenGon(s)) + (loi[s] ? ': ' + esc(loi[s].join(', ')) : '') + '</li>'; }).join('') + '</ul>'; }).join('') + '</details>';
  }
  var dongSp = false, dongKm = false;
  function htmlKm(km) {   // mã đang chạy CTKM theo sheet
    if (!km) return '<p class="note" style="margin-top:8px">Chưa có dữ liệu CTKM của hệ thống này từ sheet, hãy tự ghi số mã.</p>';
    if (!km.sp.length && !km.ngoai.length && !km.la.length) return '<p class="note" style="margin-top:8px">Sheet CTKM: không có mã nào chạy ở đây ngày ' + fmtDate(phieu.ngay) + '.</p>';
    return '<details class="dp-sp dp-km"' + (dongKm ? '' : ' open') + '><summary>' + km.sp.length + ' mã đang chạy CTKM ngày ' + fmtDate(phieu.ngay) + ' (theo sheet CẬP NHẬT CTKM)</summary><ul>' + km.sp.map(function (x) { var l = loiMuc('km').find(function (y) { return y.sku === x.sku; });
      return '<li' + (l ? ' class="loi"' : '') + '>' + (l ? '✗ ' : '') + esc(tenGon(x.sku)) + (x.giam ? ', ' + esc(x.giam) : '') + ', kỳ ' + esc(x.ky) + ' đến ' + fmtDate(x.den) + (l ? ': ' + esc(l.loai.toLowerCase()) : '') + '</li>'; }).join('') + '</ul>' +
      (km.ngoai.length ? '<p>Có trong sheet nhưng siêu thị này không kinh doanh, không tính: ' + esc(km.ngoai.join(', ')) + '.</p>' : '') + (km.la.length ? '<p><b>Tên trong sheet chưa nhận ra, chưa tính:</b> ' + esc(km.la.join(', ')) + '.</p>' : '') + '</details>';
  }
  function veHieu(v) {   // phần "đã hiểu" ngay dưới ô gõ
    var h = document.getElementById('dp-hieu'); if (!h) return; var t = phieu.hieu;
    if (!t || !phieu.tin.trim()) { h.innerHTML = ''; return; }
    var li = [], nut = function (a, k, x) { return '<div class="dp-goi">' + a.map(function (s) { return '<button type="button" class="btn" data-dp="' + k + '" data-v="' + esc(s) + '"' + (x === undefined ? '' : ' data-x="' + esc(x) + '"') + '>' + esc(s) + '</button>'; }).join('') + '</div>'; };
    if (phieu.store) li.push('<b>' + esc(phieu.store) + '</b> · ' + fmtDate(phieu.ngay) + ' · ' + esc(phieu.khung_gio));
    else li.push('<span class="hoi">' + (t.goiY.length ? 'Siêu thị nào? Bấm chọn:' : t.ten ? 'Không có “' + esc(t.ten) + '” trong danh sách. Hãy gõ lại tên hoặc chọn siêu thị ở phiếu bên dưới.' : 'Chưa thấy tên siêu thị trong tin.') + '</span>' + (t.goiY.length ? nut(t.goiY, 'chon-cua') : ''));
    if (phieu.lechLich) li.push('<span class="hoi">Tin ghi ' + esc(phieu.lechLich) + ' nhưng phiếu đang theo lịch của ' + esc(phieu.store) + '.</span>');
    var g = {}; phieu.loi.forEach(function (l) { (g[l.loai] = g[l.loai] || []).push(l.sku); });
    Object.keys(g).forEach(function (k) { li.push('✗ <b>' + esc(k) + '</b>' + (g[k][0] ? ': ' + g[k].map(esc).join('; ') : '')); });
    t.chuaRo.forEach(function (c) { if (c.km && t.chonKm) return; li.push('<span class="hoi">' + (!c.loai ? '“' + esc(c.chu) + '”: chưa rõ bị lỗi gì' : c.ung.length ? esc(c.loai) + ' “' + esc(c.chu) + '” là mã nào? Bấm chọn:' : esc(c.loai) + ': chưa ghi mã nào') + '</span>' + (c.ung.length ? nut(c.ung, 'chon-ma', c.chu) : '')); });
    var km = phieu.store ? kmCua(phieu.store, phieu.ngay) : null, coKm = function (s) { return loiMuc('km').some(function (l) { return l.sku === s; }); };
    if (km && t.chonKm && km.sp.length) li.push('<span class="hoi">' + esc(t.chonKm) + ' mã nào? Đang chạy ' + km.sp.length + ' mã, bấm chọn (được nhiều mã):</span><div class="dp-goi">' + km.sp.map(function (x) { return '<button type="button" class="btn' + (coKm(x.sku) ? ' on' : '') + '" aria-pressed="' + coKm(x.sku) + '" data-dp="chon-km" data-v="' + esc(x.sku) + '">' + esc(tenGon(x.sku)) + '</button>'; }).join('') + '<button type="button" class="btn" data-dp="chon-km" data-v="">Tất cả ' + km.sp.length + ' mã</button></div>');
    if (km && t.chonKm && !km.sp.length) li.push('<span class="hoi">Sheet CTKM không có mã nào đang chạy ở đây ngày ' + fmtDate(phieu.ngay) + '.</span>');
    (t.kmLa || []).forEach(function (c) { li.push('<span class="hoi">' + esc(c.loai) + ' “' + esc(c.ung.length ? c.ung.map(tenGon).join(', ') : c.chu) + '”: sheet CTKM không có mã này đang chạy ngày ' + fmtDate(phieu.ngay) + ', nên không trừ điểm.</span>' + (c.ung.length === 1 ? '<div class="dp-goi"><button type="button" class="btn" data-dp="van-km" data-v="' + esc(c.ung[0]) + '">Vẫn tính lỗi</button></div>' : '')); });
    if (km && km.sp.length && t.km === 'khong' && !phieu.kmHet && phieu.co_km === 'khong') li.push('<span class="hoi">Tin ghi không có CTKM, nhưng sheet có ' + km.sp.length + ' mã đang chạy ở hệ thống này. Siêu thị chưa triển khai?</span><div class="dp-goi"><button type="button" class="btn" data-dp="km-het">Tính thiếu cả ' + km.sp.length + ' mã</button></div>');
    if (km && t.nKm && t.nKm !== km.sp.length) li.push('<span class="sub">Tin ghi ' + t.nKm + ' mã CTKM, sheet có ' + km.sp.length + ' mã. Đang tính theo tin.</span>');
    t.ghiChu.forEach(function (c) { li.push('<span class="sub">Đưa vào ghi chú, không trừ điểm: ' + esc(c) + '</span>'); });
    if (phieu.co_km === 'co' && !Number(phieu.n_ctkm)) li.push('<span class="hoi">Có bao nhiêu SKU đang chạy CTKM? Gõ thêm, VD: 8 mã CTKM</span>');
    var dat = ['oos', 'tb', 'gia', 'km'].filter(function (k) { return phieu.muc[k] === 'dat' && !t.chuaRo.some(function (c) { return !c.loai || MUC[k].loai.indexOf(c.loai) >= 0; }); }).map(function (k) { return MUC[k].ten; });
    if (dat.length) li.push('<span class="sub">✓ Đang tính Đạt: ' + dat.join(', ') + (phieu.co_km === 'khong' ? '. Không có CTKM' : '') + '</span>');
    if (phieu.sau && phieu.sau.length) li.push('<span class="sub">Tin còn ' + phieu.sau.length + ' siêu thị nữa: ' + phieu.sau.map(function (x) { return esc(x.store || x.ten); }).join(', ') + '. Lưu xong phiếu này sẽ mở tiếp.</span>');
    h.innerHTML = '<ul>' + li.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' + (v ? '<div class="dp-nhanh-cuoi"><span><b>' + fmtScore(v['Tổng điểm']) + '</b>/100 ' + (t.chuaRo.length ? '<span class="pill warn">Tạm tính, còn ' + t.chuaRo.length + ' chỗ chưa rõ</span>' : '<span class="pill ' + gradeCls(v['Xếp loại']) + '">' + v['Xếp loại'] + '</span>') + '</span><button type="button" class="dp-nut" data-dp="luu">Lưu phiếu audit</button></div><p class="note" style="margin:8px 0 0">' + cachTinh(v) + '</p>' : '') + (phieu.store ? htmlSp() + htmlKm(km) : '');
    var dk = h.querySelector('.dp-km'); if (dk) dk.addEventListener('toggle', function () { dongKm = !dk.open; });
    var sp = h.querySelector('.dp-sp'); if (sp) sp.addEventListener('toggle', function () { dongSp = !sp.open; });
  }
  function cachTinh(v) {   // vì sao ra điểm này
    var km = phieu.co_km === 'co', x = function (ten, n, mau, diem, max) { return ten + ' ' + (n ? n + '/' + mau + ' SKU lỗi, còn ' : 'đạt, ') + fmtScore(diem) + '/' + max; };
    return [x('Hết hàng', loiMuc('oos').length, skHt.n, v['Điểm OOS'], 40), x('Trưng bày', loiMuc('tb').length, skHt.n, v['Điểm trưng bày'], 25),
      km ? 'Bảng giá và CTKM ' + (loiMuc('gia').length || loiMuc('km').length ? loiMuc('gia').length + '/' + skHt.n + ' SKU lỗi giá, ' + loiMuc('km').length + '/' + phieu.n_ctkm + ' SKU lỗi CTKM, còn ' : 'đạt, ') + fmtScore(v['Điểm giá CTKM']) + '/35' : x('Bảng giá', loiMuc('gia').length, skHt.n, v['Điểm giá CTKM'], 35)].join(' · ') + '.';
  }
  function loiMuc(k) { var m = MUC[k]; return phieu.loi.filter(function (l) { return l.tc === m.tc && l.loai !== MAT && (m.km === undefined || laKm(l) === m.km); }); }
  function dat(k, sku, loai) {
    var cu = loiMuc(k).find(function (l) { return l.sku === sku; }); phieu.doi = true;
    if (!loai) phieu.bo[k + '|' + sku] = 1; else { delete phieu.bo[k + '|' + sku]; if (cu) cu.tin = false; }   // đã sửa tay thì tin không ghi đè lại
    if (!loai) phieu.loi = phieu.loi.filter(function (l) { return l !== cu; });
    else if (cu) cu.loai = loai; else phieu.loi.push({ tc: MUC[k].tc, loai: loai, sku: sku, xong: false });
  }
  function boMuc(k) {   // bỏ hết lỗi của 1 phần
    var bo = loiMuc(k); phieu.loi = phieu.loi.filter(function (l) { return bo.indexOf(l) < 0; });
    document.querySelectorAll('.dp-ds[data-ds="' + k + '"] input').forEach(function (i) { i.checked = false; });
    document.querySelectorAll('.dp-ds[data-ds="' + k + '"] select').forEach(function (x) { x.hidden = true; x.selectedIndex = 0; });
  }
  var skHt = null;
  function htmlChon(ten, hoi, cu, lua) {
    return '<fieldset class="dp-chon"><legend>' + hoi + '</legend>' + lua.map(function (x) { return '<label class="' + (x[2] || '') + '"><input type="radio" name="dp-' + ten + '" data-chon="' + ten + '" value="' + x[0] + '"' + (cu === x[0] ? ' checked' : '') + '>' + x[1] + '</label>'; }).join('') + '</fieldset>';
  }
  function htmlDs(k) {
    var cu = new Map(loiMuc(k).map(function (l) { return [l.sku, l.loai]; })), theo = {}, m = MUC[k];
    var km = k === 'km' ? kmCua(phieu.store, phieu.ngay) : null;
    if (km) {   // CTKM: mã đang chạy theo sheet lên đầu
      var a = 'Đang chạy CTKM theo sheet', b = 'Không có CTKM trong sheet', chay = km.sp.map(function (x) { return x.sku; });
      if (chay.length) theo[a] = chay; theo[b] = skHt.ds.map(function (r) { return r.SKU; }).filter(function (s) { return chay.indexOf(s) < 0; });
    } else skHt.ds.forEach(function (r) { (theo[r.Brand || 'Khác'] = theo[r.Brand || 'Khác'] || []).push(r.SKU); });
    cu.forEach(function (_, sku) { if (!skHt.ds.some(function (r) { return r.SKU === sku; })) (theo['Không còn trong danh mục'] = theo['Không còn trong danh mục'] || []).push(sku); });
    return '<div class="dp-ds" data-ds="' + k + '">' + Object.keys(theo).map(function (b) {
      return '<div class="dp-brand">' + esc(b) + '</div>' + theo[b].map(function (x) {
        var l = cu.get(x), ds = l && m.loai.indexOf(l) < 0 ? [l].concat(m.loai) : m.loai;
        return '<div class="dp-ma"><label><input type="checkbox" data-ma="' + k + '" data-sku="' + esc(x) + '"' + (l ? ' checked' : '') + '><span>' + esc(x) + '</span></label>' +
          (m.loai.length > 1 ? '<select data-ma="' + k + '" data-sku="' + esc(x) + '" aria-label="Loại lỗi: ' + esc(x) + '"' + (l ? '' : ' hidden') + '>' + ds.map(function (y) { return '<option' + (y === l ? ' selected' : '') + '>' + esc(y) + '</option>'; }).join('') + '</select>' : '') + '</div>'; }).join(''); }).join('') + '</div>';
  }
  var DAT_LOI = [['dat', '✓ Đạt, không có lỗi'], ['loi', '✗ Có lỗi', 'xau']];
  function nhomCua(ds) {   // siêu thị của 1 hệ thống, chia nhóm cho dễ tìm
    var g = { 'Co.op Xtra': [], 'TP.HCM': [], 'Tỉnh': [] };
    ds.forEach(function (s) { g[s['Khu vực'] !== 'HCM' ? 'Tỉnh' : /xtra/i.test(s.Store) ? 'Co.op Xtra' : 'TP.HCM'].push(s.Store); });
    return Object.keys(g).filter(function (k) { return g[k].length; }).map(function (k) { return [k, g[k]]; });
  }
  function vePhieu() {
    var h = document.getElementById('dp-phieu'); if (!phieu) { h.innerHTML = ''; veNhanh(); return; }
    var cua = so('stores').slice().sort(function (a, b) { return a.Store.localeCompare(b.Store, 'vi'); }), hts = {}, than = '';
    cua.forEach(function (s) { var k = s['Hệ thống'] || 'Khác'; (hts[k] = hts[k] || []).push(s); if (phieu.store && s.Store === phieu.store) phieu.ht = k; });
    if (phieu.store) {
      skHt = skuCua(phieu.store, phieu.ngay);
      var dau = function (k, ten) { return '<div class="dp-dau"><h3>' + ten + '</h3><span class="dp-kq" data-kq="' + k + '"></span></div>'; };
      than = '<p class="note" style="margin-top:14px">' + (skHt.rieng ? 'Siêu thị đang kinh doanh <b>' + skHt.n + ' SKU</b>' + (skHt.tu ? ' (danh sách từ ' + fmtDate(skHt.tu) + ')' : '') : 'Siêu thị này chưa có danh mục riêng, đang tính theo toàn bộ <b>' + skHt.n + ' SKU</b>') + '. Điểm mỗi mục = điểm tối đa × (1 − % lỗi). Trên 5% thì tính 1 lỗi vi phạm; từ 5% trở xuống vẫn trừ điểm, chỉ ghi nhận.</p>' +
        '<section class="dp-muc">' + dau('oos', '1. Hết hàng (OOS) · 40 điểm') + '<p class="note">% lỗi = số SKU hết ÷ số SKU kinh doanh. Trên 15% là lỗi liệt.</p>' + htmlChon('oos', 'Có SKU nào hết hàng không?', phieu.muc.oos, DAT_LOI) + htmlDs('oos') + '</section>' +
        '<section class="dp-muc">' + dau('tb', '2. Trưng bày POG / vị trí · 25 điểm') + '<p class="note">% lỗi = số SKU sai vị trí, thiếu facing hoặc không đúng POG ÷ số SKU kinh doanh.</p>' + htmlChon('tb', 'Trưng bày có đúng không?', phieu.muc.tb, DAT_LOI) + htmlDs('tb') +
        '<label class="dp-tick"><input type="checkbox" data-dp-mat' + (phieu.loi.some(function (l) { return l.loai === MAT; }) ? ' checked' : '') + '> Mất vị trí trưng bày đã thuê (lỗi liệt)</label></section>' +
        '<section class="dp-muc">' + dau('gc', '3. Bảng giá &amp; CTKM · 35 điểm') + '<p class="note">Lượt có CTKM: bảng giá thường 20 điểm + CTKM 15 điểm. Không có CTKM: cả 35 điểm tính theo bảng giá thường.</p>' +
        htmlChon('co_km', 'Siêu thị có đang chạy CTKM không?', phieu.co_km, [['khong', 'Không có CTKM'], ['co', 'Có CTKM']]) +
        '<div class="dp-con"><div class="dp-dau"><h4 id="dp-ten-gia"></h4><span class="dp-kq" data-kq="gia"></span></div><p class="note">% lỗi = số SKU thiếu hoặc sai giá ÷ số SKU kinh doanh.</p>' + htmlChon('gia', 'Bảng giá thường có đủ và đúng không?', phieu.muc.gia, DAT_LOI) + htmlDs('gia') + '</div>' +
        '<div class="dp-con" id="dp-khoi-km"><div class="dp-dau"><h4>CTKM · 15 điểm</h4><span class="dp-kq" data-kq="km"></span></div><p class="note">% lỗi = số SKU thiếu bảng giá, tem hoặc POSM CTKM ÷ số SKU đang chạy CTKM.</p>' +
        '<label class="dp-o" style="max-width:16rem">Số SKU đang chạy CTKM<input type="number" min="1" max="' + skHt.n + '" inputmode="numeric" data-p="n_ctkm" value="' + esc(phieu.n_ctkm || '') + '"></label>' + htmlChon('km', 'Bảng giá, tem, POSM CTKM có đủ không?', phieu.muc.km, DAT_LOI) + htmlDs('km') + '</div></section>' +
        '<div id="dp-xong"></div>' +
        '<label class="dp-o" style="margin-top:14px">Ghi chú<textarea rows="2" data-p="ghi_chu" placeholder="VD: kệ bị che, đã báo ngành hàng">' + esc(phieu.ghi_chu) + '</textarea></label>';
    }
    h.innerHTML = '<div class="card"><h2>' + (phieu.id ? 'Sửa phiếu audit' : 'Phiếu chi tiết') + '</h2>' + (phieu.id && phieu.tin ? '<p class="note">Tin đã gõ: ' + esc(phieu.tin) + '</p>' : '') + '<fieldset class="dp-chon"><legend>Hệ thống</legend>' + Object.keys(hts).sort().map(function (k) { return '<label><input type="radio" name="dp-ht" data-dp-ht value="' + esc(k) + '"' + (k === phieu.ht ? ' checked' : '') + '>' + esc(k) + ' (' + hts[k].length + ')</label>'; }).join('') + '</fieldset><div class="dp-hang">' +
      '<label class="dp-o">Siêu thị<select data-p="store"' + (phieu.ht ? '' : ' disabled') + '><option value="">' + (phieu.ht ? 'Chọn siêu thị ' + esc(phieu.ht) : 'Chọn hệ thống trước') + '</option>' + nhomCua(hts[phieu.ht] || []).map(function (n) { return '<optgroup label="' + esc(n[0]) + '">' + n[1].map(function (s) { return '<option value="' + esc(s) + '"' + (s === phieu.store ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></label>' +
      (phieu.id ? htmlLuc() : '') +
      '<label class="dp-o">Người audit<input data-p="nguoi" value="' + esc(phieu.nguoi) + '"></label></div>' +
      (phieu.ten_lich ? '<p class="note">Theo lịch trong app: ' + esc(phieu.ten_lich) + (phieu.store ? '' : '. Chưa khớp được tên, hãy chọn siêu thị.') + '</p>' : '') + than +
      '<div class="dp-diem"><span id="dp-diem" aria-live="polite"></span><span class="cuoi"><button type="button" class="dp-nut phu" data-dp="dong">Đóng</button><button type="button" class="dp-nut" data-dp="luu">Lưu phiếu audit</button></span></div></div>';
    veDiem();
  }
  function chuaCham() {
    var c = ['oos', 'tb', 'gia'].filter(function (k) { return !phieu.muc[k]; }).map(function (k) { return MUC[k].ten; });
    if (!phieu.co_km) c.push('có CTKM hay không'); else if (phieu.co_km === 'co' && !phieu.muc.km) c.push('CTKM');
    return c;
  }
  function gomPhieu() {
    return { id: phieu.id || 'nhap', ngay: phieu.ngay, khung_gio: phieu.khung_gio, store: phieu.store, nguoi: String(phieu.nguoi || '').trim(), n_ctkm: phieu.co_km !== 'co' ? 0 : Math.max(0, Math.floor(Number(phieu.n_ctkm) || 0)), ghi_chu: String(phieu.ghi_chu || '').trim(), buoc_id: phieu.buoc_id || '', tin: String(phieu.sau && phieu.sau.length ? phieu.hieu.chu : phieu.tin || '').trim(),
      loi: phieu.loi.map(function (l) { return { tc: l.tc, loai: l.loai, sku: l.sku || '', xong: !!l.xong, ngay_xong: l.ngay_xong, nguoi_xong: l.nguoi_xong }; }) };
  }
  function veDiem() {
    var h = document.getElementById('dp-diem'); if (!h) return;
    khopLuc();
    if (!phieu.store) { h.textContent = 'Chọn siêu thị để bắt đầu chấm.'; veHieu(null); return; }
    var co = phieu.co_km === 'co';
    document.querySelectorAll('.dp-ds').forEach(function (d) { d.hidden = phieu.muc[d.dataset.ds] !== 'loi'; });
    document.getElementById('dp-khoi-km').hidden = !co;
    document.getElementById('dp-ten-gia').textContent = 'Bảng giá thường · ' + (co ? 20 : 35) + ' điểm';
    var p = gomPhieu(), d = sangDong(p), v = dash.tinh('scored_visits', [[d.visit], d.findings, so('stores'), so('assortment')])[0];
    var phan = function (k, max, mau) {
      var o = document.querySelector('[data-kq="' + k + '"]');
      if (!phieu.muc[k]) { o.innerHTML = '<span class="sub">Chưa chấm</span>'; return; }
      var ds = loiMuc(k), mat = k === 'tb' && phieu.loi.some(function (l) { return l.loai === MAT; }), n = ds.length + (mat ? 1 : 0), con = ds.filter(function (l) { return !l.xong; }).length + (mat && phieu.loi.some(function (l) { return l.loai === MAT && !l.xong; }) ? 1 : 0);
      if (!mau) { o.innerHTML = '<span class="sub">Điền số SKU đang chạy CTKM</span>'; return; }
      if (!n && phieu.muc[k] === 'loi') { o.innerHTML = '<span class="sub">Chưa đánh dấu SKU nào</span>'; return; }
      var tl = n / mau, liet = mat || (k === 'oos' && tl > 0.15), diem = max * Math.max(0, 1 - tl);
      var x = liet ? ['Lỗi liệt', 'bad'] : !n ? ['Đạt', 'ok'] : con / mau > 0.05 ? ['Tính 1 lỗi', 'bad'] : n > con ? ['Đã xử lý, không tính lỗi', 'warn'] : ['Ghi nhận, không tính lỗi', 'warn'];
      o.innerHTML = (n ? n + '/' + mau + ' SKU = ' + fmtScore(tl * 100) + '% · ' : '') + '<b>' + fmtScore(diem) + '</b>/' + max + ' <span class="pill ' + x[1] + '">' + x[0] + '</span>';
    };
    phan('oos', 40, skHt.n); phan('tb', 25, skHt.n); phan('gia', co ? 20 : 35, skHt.n); if (co) phan('km', 15, Math.max(p.n_ctkm, p.n_ctkm ? loiMuc('km').length : 0));
    var thieu = chuaCham();
    document.querySelector('[data-kq="gc"]').innerHTML = phieu.muc.gia && phieu.co_km && !(co && !phieu.muc.km) ? '<b>' + fmtScore(v['Điểm giá CTKM']) + '</b>/35' + (v['Lỗi giá-CTKM'] ? ' <span class="pill bad">Tính 1 lỗi</span>' : '') : '';
    h.innerHTML = thieu.length ? '<span class="sub">Chưa chấm xong. Còn: ' + thieu.join(', ') + '.</span>'
      : '<b>' + fmtScore(v['Tổng điểm']) + '</b>/100 <span class="pill ' + gradeCls(v['Xếp loại']) + '">' + v['Xếp loại'] + '</span> <span class="sub">Hết hàng ' + fmtScore(v['Điểm OOS']) + '/40 · Trưng bày ' + fmtScore(v['Điểm trưng bày']) + '/25 · Bảng giá và CTKM ' + fmtScore(v['Điểm giá CTKM']) + '/35 · ' + v['Số lỗi'] + ' lỗi vi phạm' + (v['Lỗi liệt'] ? ' · dính lỗi liệt' : '') + '</span>';
    veHieu(thieu.length || (co && !p.n_ctkm) ? null : v);
    var x = document.getElementById('dp-xong');
    x.innerHTML = phieu.id && phieu.loi.length ? '<section class="dp-muc"><h3>Lỗi đã xử lý</h3><p class="note">Đánh dấu khi sale đã sửa xong: không còn tính lỗi, điểm lượt này vẫn giữ mức đã trừ.</p>' + phieu.loi.map(function (l, i) { return '<label class="dp-tick" style="margin-top:6px"><input type="checkbox" data-dp-xong="' + i + '"' + (l.xong ? ' checked' : '') + '> ' + esc([l.loai, l.sku].filter(Boolean).join(': ')) + '</label>'; }).join('') + '</section>' : '';
  }

  async function luu() {
    if (dangLuu || !phieu) return;
    if (henTin) apTin();   // vừa gõ xong bấm Lưu ngay
    var p = gomPhieu(), nKm = loiMuc('km').length, thieu = chuaCham();
    if (!p.store) return bao('Hãy chọn siêu thị.'), cuonToiBao();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.ngay) || p.ngay > homNay()) return bao('Ngày đi chưa đúng, hoặc sau ngày hôm nay.'), cuonToiBao();
    var hoi = !phieu.id && phieu.hieu ? phieu.hieu.chuaRo : [];
    if (hoi.length && !confirm('Còn ' + hoi.length + ' chỗ trong tin chưa rõ, chưa tính điểm: ' + hoi.map(function (c) { return [c.loai, c.chu].filter(Boolean).join(' '); }).join(', ') + '. Vẫn lưu?')) return;
    if (thieu.length) return bao('Chưa chấm xong. Còn: ' + thieu.join(', ') + '.'), cuonToiBao();
    var rong = Object.keys(MUC).filter(function (k) { return phieu.muc[k] === 'loi' && (k !== 'km' || phieu.co_km === 'co') && !loiMuc(k).length && !(k === 'tb' && p.loi.some(function (l) { return l.loai === MAT; })); });
    if (rong.length) return bao('Phần ' + rong.map(function (k) { return MUC[k].ten; }).join(', ') + ' chọn "Có lỗi" nhưng chưa đánh dấu SKU nào.'), cuonToiBao();
    if (phieu.co_km === 'co' && (p.n_ctkm < 1 || p.n_ctkm > skHt.n)) return bao('Số SKU đang chạy CTKM phải từ 1 đến ' + skHt.n + '.'), cuonToiBao();
    if (nKm > p.n_ctkm) return bao('Đang đánh dấu ' + nKm + ' SKU lỗi CTKM, nhiều hơn số SKU đang chạy CTKM (' + p.n_ctkm + ').'), cuonToiBao();
    var trung = so('visits').some(function (v) { return v.Store === p.store && String(v['Ngày']).slice(0, 10) === p.ngay && v['Khung giờ'] === p.khung_gio && v.ID !== phieu.id; });
    if (trung && !confirm(p.store + ' đã có lượt audit ' + p.khung_gio.toLowerCase() + ' ngày ' + fmtDate(p.ngay) + '. Vẫn lưu thêm một lượt nữa?')) return;
    p.id = phieu.id || 'W' + p.ngay.slice(2).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    p.nguoi_nhap = toi; dangLuu = true;
    var sau = phieu.sau || [], doiNut = function (tat) { document.querySelectorAll('[data-dp="luu"]').forEach(function (n) { n.disabled = tat; n.textContent = tat ? 'Đang lưu…' : 'Lưu phiếu audit'; }); }; doiNut(true);
    var r;
    try { r = await sb.from('tai_lieu_noi_bo').upsert({ khoa: KHOA + p.id, ten: 'Audit trưng bày: ' + p.store + ' ' + p.ngay, du_lieu: p, luc: new Date().toISOString() }, { onConflict: 'khoa' }).select('khoa'); }
    catch (e) { r = { error: e }; }
    dangLuu = false; doiNut(false);
    if (r.error || !(r.data || []).length) { bao(loiQuyen(r.error, 'lưu')); cuonToiBao(); return; }
    luot = luot.filter(function (x) { return x.id !== p.id; }).concat(p); thang = p.ngay.slice(0, 7); phieu = null; vePhieu(); nap();
    var v = so('scored_visits').find(function (x) { return x.ID === p.id; });
    if (sau.length) moPhieu({ tin: sau.map(function (x) { return x.chu; }).join('\n'), ngay: p.ngay, khung_gio: p.khung_gio, nguoi: p.nguoi });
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
  function moLich(l) { var g = Number(String(l.gio).slice(0, 2)); moPhieu({ store: l.store, ngay: l.ngay && l.ngay <= homNay() ? l.ngay : homNay(), nguoi: l.nguoi || toi, khung_gio: l.gio ? (g < 13 ? 'Sáng' : g < 17 ? 'Chiều' : 'Tối') : 'Sáng', buoc_id: l.id, ten_lich: l.ch }); }
  var henTin = 0;
  var boDo = function () { return !phieu || !phieu.doi || confirm('Phiếu đang điền chưa lưu. Bỏ phiếu này?'); };

  TAB_RIENG.map(function (id) { return document.getElementById(id); }).forEach(function (goc) {
  goc.addEventListener('click', function (e) {
    var n = e.target.closest('[data-dp]'); if (!n) return; var v = n.dataset.dp;
    if (chiXem && v.indexOf('loc-') !== 0) return;
    if (v === 'luu') return void luu();
    if (v === 'xoa') return void xoa(n.dataset.id);
    if (v === 'sua-loi' || v === 'sua-het' || v === 'hoan-tac') return void bamSua(n);
    if (v === 'loc-thang') { locThang = n.dataset.v; veMo(); return; }
    if (v === 'loc-loi') { locHt = n.dataset.v; veMo(); return; }
    if (v === 'mo-loi') return void moConLoi(n.dataset.id);
    if (v === 'chon-cua') { phieu.store = n.dataset.v; phieu.loi = []; phieu.muc = {}; phieu.tay = {}; apTin(); return; }
    if (v === 'ngay-nhanh') { phieu.ngay = n.dataset.v; phieu.doi = true; doiNgay(); return; }
    if (v === 'chon-km') {
      var kmv = kmCua(phieu.store, phieu.ngay), loai = phieu.hieu.chonKm, co = function (s) { return loiMuc('km').find(function (l) { return l.sku === s; }); };
      (n.dataset.v ? [n.dataset.v] : kmv.sp.map(function (x) { return x.sku; })).forEach(function (s) { var l = co(s); if (l && n.dataset.v) phieu.loi = phieu.loi.filter(function (x) { return x !== l; }); else if (!l) phieu.loi.push({ tc: MUC.km.tc, loai: loai, sku: s, xong: false, chonKm: true }); });
      apTin(); return;
    }
    if (v === 'van-km') { phieu.van[n.dataset.v] = 1; apTin(); return; }
    if (v === 'km-het') { phieu.kmHet = true; apTin(); return; }
    if (v === 'chon-ma') { phieu.chon[n.dataset.x] = n.dataset.v; apTin(); return; }
    if (!boDo()) return;
    if (v === 'dong') { phieu = null; vePhieu(); bao(''); }
    if (v === 'moi') moPhieu();
    if (v === 'them') moPhieu({ store: n.dataset.store });
    if (v === 'sua') moPhieu(luot.find(function (x) { return x.id === n.dataset.id; }));
    if (v === 'lich') moLich(lich.find(function (x) { return x.id === n.dataset.id; }));
  });
  goc.addEventListener('input', function (e) {
    if (e.target.id === 'dp-tin' && phieu) { phieu.tin = e.target.value; phieu.doi = true; clearTimeout(henTin); henTin = setTimeout(function () { if (phieu) apTin(); }, 250); return; }
    var k = e.target.dataset.p; if (!k || !phieu || k === 'store') return; phieu[k] = e.target.value; if (k === 'n_ctkm') phieu.tay.n_ctkm = true; phieu.doi = true; veDiem(); });
  goc.addEventListener('change', function (e) {
    var t = e.target, d = t.dataset;
    if (t.id === 'dp-chon-thang') { thang = t.value; veThang(); return; }
    if (!phieu) return;
    if ('dpHt' in d) {
      if (phieu.store && phieu.loi.length && !confirm('Đổi hệ thống sẽ bỏ siêu thị và các lỗi đã đánh dấu. Tiếp tục?')) { vePhieu(); return; }
      phieu.ht = t.value; phieu.store = ''; phieu.loi = []; phieu.muc = {}; phieu.co_km = ''; phieu.n_ctkm = ''; phieu.tay = {}; phieu.bo = {}; phieu.doi = true; vePhieu();
      var oCua = document.querySelector('[data-p="store"]'); if (oCua) oCua.focus(); return;
    }
    if (d.p === 'ngay' && !phieu.id) { doiNgay(); return; }   // CTKM và danh mục theo ngày đi
    if (d.p === 'ngay' && phieu.store && skuCua(phieu.store, phieu.ngay).tu !== skHt.tu) { if (phieu.tin && !phieu.id) apTin(); else vePhieu(); return; }   // sang ngày dùng bản danh mục khác
    if (d.p === 'store') {
      if (phieu.loi.length && !confirm('Đổi siêu thị sẽ bỏ các lỗi đã đánh dấu. Tiếp tục?')) { t.value = phieu.store; return; }
      phieu.store = t.value; phieu.loi = []; phieu.muc = {}; phieu.co_km = ''; phieu.n_ctkm = ''; phieu.doi = true; phieu.tay = {}; phieu.bo = {}; phieu.van = {}; phieu.kmHet = false; if (phieu.tin && !phieu.id) apTin(); else { dienKm(); vePhieu(); } return;
    }
    if (d.chon) {
      phieu.doi = true; phieu.tay[d.chon] = t.value;
      if (d.chon === 'co_km') { phieu.co_km = t.value; if (t.value === 'khong') { boMuc('km'); phieu.muc.km = ''; phieu.n_ctkm = ''; document.querySelectorAll('[data-chon="km"]').forEach(function (r) { r.checked = false; }); document.querySelector('[data-p="n_ctkm"]').value = ''; } }
      else { phieu.muc[d.chon] = t.value; if (t.value === 'dat') boMuc(d.chon); if (d.chon === 'tb' && t.value === 'dat') { phieu.loi = phieu.loi.filter(function (l) { return l.loai !== MAT; }); document.querySelector('[data-dp-mat]').checked = false; } }
      veDiem(); return;
    }
    if (d.ma) {
      var o = t.closest('.dp-ma'), sel = o.querySelector('select'), tick = o.querySelector('input');
      if (sel) sel.hidden = !tick.checked;
      dat(d.ma, d.sku, tick.checked ? (sel ? sel.value : MUC[d.ma].loai[0]) : ''); veDiem(); return;
    }
    if ('dpMat' in d) { phieu.loi = phieu.loi.filter(function (l) { return l.loai !== MAT; }); if (t.checked) phieu.loi.push({ tc: 'Trưng bày', loai: MAT, sku: '', xong: false }); if (t.checked) { phieu.muc.tb = 'loi'; document.querySelector('[data-chon="tb"][value="loi"]').checked = true; } phieu.doi = true; veDiem(); return; }
    if ('dpXong' in d) { var lx = phieu.loi[+d.dpXong]; lx.xong = t.checked; lx.ngay_xong = t.checked ? homNay() : undefined; lx.nguoi_xong = t.checked ? toi : undefined; phieu.doi = true; veDiem(); }
  });
  });
  document.getElementById('f-month').addEventListener('change', function (e) { locThang = e.target.value || 'het'; veMo(); }); document.getElementById('f-clear').addEventListener('click', function () { locThang = ''; veMo(); });   // đổi tháng ở bộ lọc trang thì lỗi chờ sửa đổi theo
  window.addEventListener('beforeunload', function (e) { if (phieu && phieu.doi) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Tải số ----------
  async function taiLuot() {
    var ra = [], i = 0, r;
    do { r = await sb.from('tai_lieu_noi_bo').select('khoa,du_lieu').like('khoa', 'audit_tb:%').order('khoa').range(i, i + 999); if (r.error) throw r.error; ra = ra.concat(r.data || []); i += 1000; } while ((r.data || []).length === 1000);
    suaCu = ra.filter(function (x) { return x.khoa.indexOf(KHOA + 'sua:') === 0 && x.du_lieu && x.du_lieu.sua; }).map(function (x) { return { id: x.khoa.slice((KHOA + 'sua:').length), sua: x.du_lieu.sua }; });
    return ra.map(function (x) { return x.du_lieu; }).filter(function (p) { return p && p.id && p.store && p.ngay; });
  }
  async function taiLich() {   // lịch "Audit: cửa hàng · hệ thống · giờ" trong app đã đi
    var b = await sb.from('buoc_cong_viec').select('id,ten,han,trang_thai,nguoi_lam').ilike('ten', 'audit:%').limit(1000), f = await sb.from('phieu_audit').select('buoc_id,ngay,cua_hang,nguoi').limit(1000);
    if (b.error) throw b.error;
    var ph = new Map(((f && f.data) || []).map(function (x) { return [x.buoc_id, x]; })), cua = new Map(); so('stores').slice().reverse().forEach(function (s) { cua.set(gon(s.Store), s.Store); });
    return (b.data || []).map(function (x) {
      var p = ph.get(x.id) || {}, m = String(x.ten).replace(/^\s*audit\s*:\s*/i, '').split(/\s+·\s+/), gio = /^\d{1,2}:\d{2}$/.test(m[m.length - 1]) ? m.pop().padStart(5, '0') : '', ch = p.cua_hang || m[0] || '';
      return { id: x.id, di: x.trang_thai === 'xong' || ph.has(x.id), ch: ch, gio: gio, ngay: String(p.ngay || x.han || '').slice(0, 10), nguoi: p.nguoi || x.nguoi_lam || '', store: cua.get(gon(ch)) || '' };
    }).sort(function (a, b) { return b.ngay.localeCompare(a.ngay); });
  }
  window.__moDienAudit = async function (client, ten, du, khach) {
    sb = client; toi = ten; goc = du; chiXem = !!khach;
    if (chiXem) {
      document.querySelector('#dash-root .au').classList.add('chi-xem'); if (huongDan) huongDan.remove();
      document.querySelector('.au .tabs [data-tab="dien-phieu"]').remove(); document.getElementById('dien-phieu').remove();
      document.querySelectorAll('.au .chi-thanh-vien').forEach(function (x) { x.remove(); });
    }
    try { luot = await taiLuot(); } catch (e) { bao('Chưa tải được các lượt đã điền trên web: ' + (e.message || e) + '. Hãy tải lại trang trước khi điền.'); }
    if (!chiXem) try { var ck = await sb.from('bo_so_tinh_san').select('du_lieu').eq('bo_so', 'ctkm_chot').maybeSingle(); if (ck.error) throw ck.error; ctkm = Array.isArray((ck.data || {}).du_lieu) && ck.data.du_lieu.length ? ck.data.du_lieu : null; } catch (e) { console.warn('Chưa đọc được sheet CTKM', e); }
    nap(); dash.onData(ve);
    var dau = String(window.__hashDau || '').slice(1); if (dau === 'dien-audit') dau = 'dien-phieu';   // link cũ
    if (TAB_RIENG.indexOf(dau) >= 0) window.showTab(dau);
    if (chiXem) return;
    try {
      var het = await taiLich(); lich = het.filter(function (l) { return l.di && l.ngay && l.ngay <= homNay(); }); veMo();
      var cham = String(window.__hashDau || '').match(/^#cham=(.+)$/);   // bấm "Chấm điểm audit" ở lịch việc trong app
      if (cham) { var id = decodeURIComponent(cham[1]), l = het.find(function (x) { return x.id === id; }), da = luot.find(function (p) { return p.buoc_id === id || (l && l.store && p.store === l.store && p.ngay === l.ngay); }); if (da) moPhieu(da); else if (l) moLich(l); else bao('Không tìm thấy lịch audit này. Hãy bấm ＋ Điền phiếu audit.'); }
    } catch (e) { console.warn('Chưa đọc được lịch audit trong app', e); }
  };
})();
