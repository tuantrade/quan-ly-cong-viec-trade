/**
 * GHÉP TRANG "AUDIT TRƯNG BÀY MT" TỪ BẢN XUẤT CỦA DASHBOARD AUDIT
 * Bản xuất (file .html tải về từ dashboard "Audit trưng bày MT") chứa sẵn số audit trong biến RAW.
 * Script tách làm 2 phần:
 *   1) audit-mt.html ở thư mục gốc của app: giao diện, KHÔNG chứa số (repo công khai)
 *   2) file số (JSON) ghi ra chỗ khác: nạp vào Supabase, bảng tai_lieu_noi_bo, khóa 'audit_trung_bay_mt'
 *      (chỉ thành viên đăng nhập mới đọc được)
 *   node cong-cu/tao-audit-mt.js <bản xuất .html> <file số .json ghi ra ngoài repo>
 * Khi dashboard audit có số mới: xuất lại bản .html, chạy lại lệnh này, nạp lại file số.
 */
const fs = require('fs'), path = require('path');
const [nguon, fileSo] = process.argv.slice(2);
if (!nguon || !fileSo) { console.log('Cách dùng: node cong-cu/tao-audit-mt.js <bản xuất .html> <file số .json>'); process.exit(1); }
const goc = fs.readFileSync(nguon, 'utf8');

// 1) Số audit
const m = goc.match(/var RAW = (\{[\s\S]*?\});\n/);
if (!m) throw new Error('Không thấy biến RAW trong bản xuất');
const RAW = JSON.parse(m[1]);
['visits', 'findings', 'stores', 'assortment'].forEach(k => { if (typeof RAW[k] !== 'string') throw new Error('Bản xuất thiếu bộ số ' + k); });
const ghiChu = (goc.match(/<div class="export-note">([\s\S]*?)<\/div>/) || [])[1] || '';
const denNgay = (ghiChu.match(/lượt audit đến (\d{2}\/\d{2}\/\d{4})/) || [])[1] || '';
fs.writeFileSync(fileSo, JSON.stringify({ ...RAW, den_ngay: denNgay }));

// 2) Giao diện
const kieuDau = (goc.match(/<\/script>\s*<\/head>/) && goc.match(/<style>([\s\S]*?)<\/style>/) || [])[1];
if (!kieuDau) throw new Error('Không thấy phần kiểu chữ đầu trang');
const iThan = goc.indexOf('<div id="dash-root">'), iCuoi = goc.lastIndexOf('</body>');
if (iThan < 0 || iCuoi < 0) throw new Error('Không thấy phần thân dashboard');
const than = goc.slice(iThan, iCuoi);
if (/var RAW =|<script[^>]+src=/i.test(than)) throw new Error('Phần thân còn số hoặc script ngoài, cần xem lại');

const BO_MAY = `<script>
/* ===== Lớp thay cho bộ máy dashboard: số audit lấy từ Supabase (tai_lieu_noi_bo, khóa audit_trung_bay_mt) ===== */
(function(){
  window.__hashDau = location.hash;   // trang đổi hash lúc mở, giữ lại để mở đúng tab
  var src = {}, calcs = {}, cache = {}, subs = [], san = false;
  function get(id){
    if (src[id]) return src[id];
    if (cache[id]) return cache[id];
    var c = calcs[id]; if (!c) return null;
    cache[id] = c.fn.apply(null, c.inputs.map(get));
    return cache[id];
  }
  window.dash = {
    calc: function(id, o){ calcs[id] = o; },
    tinh: function(id, vao){ return calcs[id].fn.apply(null, vao); },   // chấm thử với bộ số đưa vào (phiếu đang điền)
    loader: function(){},
    data: function(id){ if (!san) return { status:'loading', data:[] }; var d = get(id); return d ? {status:'ok', data:d, message:'', refreshing:false, truncated:false, meta:null} : {status:'missing', data:[]}; },
    onData: function(fn){ subs.push(fn); if (san) fn(); },
    setLink: function(name){ try { history.replaceState(null, '', '#' + name); } catch(e){} },
    params: function(){ return {}; }, setParams: function(){}, resetParams: function(){}, refresh: function(){},
    colors: ['#1e8a4c','#d99a2b','#b93a2f','#2f6fb3']
  };
  // Danh mục SP kinh doanh đang áp dụng vào 1 ngày: bản mới nhất có "Từ ngày" không sau ngày đó
  window.dmTheoNgay = function(assortment, ngay){
    var tu = ''; ngay = String(ngay || '').slice(0, 10);
    assortment.forEach(function(r){ var t = r['Từ ngày'] || ''; if (t <= ngay && t > tu) tu = t; });
    return assortment.filter(function(r){ return (r['Từ ngày'] || '') === tu; });
  };
  window.__napAudit = function(RAW, them){
    src = {}; cache = {};
    ['visits','findings','stores','assortment'].forEach(function(k){
      var rows = d3.csvParse(String(RAW[k] || '').replace(/^\\ufeff/, ''));
      var cols = rows.columns; rows = rows.map(function(r){ var o = {}; cols.forEach(function(c){ o[c] = r[c] === '' ? null : r[c]; }); return o; });
      // danh mục SP kinh doanh có nhiều bản theo ngày áp dụng: [{ tu: '2026-12-01', csv: 'Store,Brand,SKU,Kinh doanh…' }]
      if (k === 'assortment') (RAW.assortment_moi || []).forEach(function(b){ d3.csvParse(b.csv).forEach(function(r){ r['Từ ngày'] = b.tu; rows.push(r); }); });
      // lỗi của lượt nhập kiểu cũ được báo đã sửa trên web: { mã lỗi: { ngay, nguoi } }
      if (k === 'findings' && them && them.sua) rows.forEach(function(r){ var x = them.sua[r.ID]; if (x) { r['Trạng thái'] = 'Đã xử lý'; r['Ngày xử lý'] = x.ngay; } });
      if (them && them[k]) rows = rows.concat(them[k]);   // lượt điền trên web
      src[k] = rows; src[k].columns = cols;
    });
    san = true; subs.forEach(function(f){ f(); });
  };
  var t; window.addEventListener('resize', function(){ clearTimeout(t); t = setTimeout(function(){ if (san) subs.forEach(function(f){ f(); }); }, 150); });
})();
</script>`;

// Phép chấm scored_visits trong audit-mt.html đã sửa để dùng dmTheoNgay (danh mục theo ngày): ghép lại từ bản xuất mới thì phải giữ phần đó.
const NAP = `<script src="audit-doc-tin.js?v=2912d"></script>
<script src="audit-dien-phieu.js?v=0201"></script>
<script>
(async function(){
  var CFG = window.CAU_HINH || {}, sb = window.supabase.createClient(CFG.url, CFG.khoa), loi = document.getElementById('bc-loi');
  function bao(h){ loi.hidden = false; loi.innerHTML = h; }
  var s = (await sb.auth.getSession()).data.session;
  var coKhach = /[?&]khach=1/.test(location.search), khach = !s, ten = 'Khách';   // chưa đăng nhập: xem luôn với tư cách khách, chỉ xem
  if (khach !== coKhach) {   // thành viên mở link khách, hoặc phiên đăng nhập hết hạn: về đúng địa chỉ để thanh bên đúng vai
    var q = location.search.replace(/([?&])khach=1(&|$)/, '$1').replace(/[?&]$/, ''); if (khach) q += (q ? '&' : '?') + 'khach=1';
    location.replace(location.pathname + q + (window.__hashDau || location.hash)); return;
  }
  if (khach) document.getElementById('bc-ai').innerHTML = 'Khách · chỉ xem · <a href="./">Đăng nhập</a>';
  else {
  var tv = await sb.from('thanh_vien').select('ho_ten,vai_tro').eq('email', s.user.email.toLowerCase()).maybeSingle();
  if (tv.error || !tv.data) { bao('Email ' + s.user.email + ' chưa có trong danh sách thành viên của app.'); return; }
  khach = tv.data.vai_tro === 'khach'; ten = tv.data.ho_ten || s.user.email;
  document.getElementById('bc-ai').textContent = ten + (khach ? ' · Khách (chỉ xem)' : '');
  }
  if (khach && window.thanhBen && thanhBen.khach) thanhBen.khach();
  var r = await sb.from('tai_lieu_noi_bo').select('du_lieu,luc').eq('khoa', 'audit_trung_bay_mt').maybeSingle();
  if (r.error) { bao('Không tải được số audit: ' + r.error.message); return; }
  if (!r.data) { bao('Chưa có số audit trên hệ thống.'); return; }
  var d = r.data.du_lieu || {};
  document.getElementById('bc-nguon').textContent = d.den_ngay ? '· số audit đến ' + d.den_ngay : '';
  window.__moDienAudit(sb, ten, d, khach);
})();
</script>`;

const trang = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Audit trưng bày MT</title>
<link rel="icon" type="image/png" href="favicon.png">
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js"></script>
<script src="cau-hinh.js"></script>
<style>
${kieuDau.replace('.export-note{', '.bc-cu{')}
:root{--font-anthropic-sans:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
.bc-top{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid #d5e8db;background:#fff}
.bc-top a{color:inherit} .bc-top .nho{font-size:12px;color:#5a6f61}
.bc-thong-bao{padding:14px 16px;border:1px solid #d5e8db;border-radius:10px;background:#fff;margin:16px auto;max-width:1248px}
</style>
${BO_MAY}
</head>
<body>
<script>
// Máy chưa đăng nhập app: vào thẳng bản khách (chỉ xem), làm trước khi vẽ thanh bên
(function(){ try { var co = false; for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token/.test(localStorage.key(i))) co = true;
  if (!co && !/[?&]khach=1/.test(location.search)) history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'khach=1' + location.hash); } catch (e) {} })();
</script>
<script src="thanh-ben.js"></script>
<div class="bc-top">
  <div style="display:flex;align-items:center;gap:8px"><img src="logo-tvp.png" alt="Logo Trí Việt Phát" style="width:34px;height:auto"><a href="./#tong-quan">← Về app</a> · <b>Audit trưng bày MT</b> <span class="nho" id="bc-nguon"></span></div>
  <div class="nho" id="bc-ai"></div>
</div>
<div id="bc-loi" class="bc-thong-bao" hidden></div>
${than}
${NAP}
</body>
</html>
`;
const dich = path.join(__dirname, '..', 'audit-mt.html');
fs.writeFileSync(dich, trang);
console.log('Đã tạo', dich, '·', Math.round(trang.length / 1024), 'KB · file số', fileSo, '·', Math.round(fs.statSync(fileSo).size / 1024), 'KB · đến', denNgay || '(không rõ)');
