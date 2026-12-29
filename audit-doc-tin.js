/* ĐỌC TIN AUDIT GÕ KIỂU NHẮN ZALO, ví dụ "Co.op Cống Quỳnh hết trà dâu, thiếu bảng giá trà gừng".
 * docTinAudit(chu, { stores, assortment, homNay, chon }) trả về danh sách lượt, mỗi siêu thị 1 lượt:
 *   { chu, store, goiY, ngay, gio, loi: [{ muc, loai, sku }], mat, km: 'co'|'khong'|'', nKm, chuaRo: [{ chu, loai, ung }], ghiChu: [] }
 * Chỉ dùng quy tắc, không gửi dữ liệu đi đâu. Chỗ nào không chắc thì trả về chuaRo / goiY để người dùng chọn, không tự đoán. */
(function (g) {
  'use strict';
  var bo = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(); };
  // Tên gọi tắt → các mã có thể đúng (mẫu tìm trong tên mã đã bỏ dấu). Nhiều hơn 1 mẫu = tên gọi chưa rõ.
  var MA = [];
  function ma(ten, mau) { ten.split('|').forEach(function (t) { MA.push({ t: t.split(' '), mau: mau.split('|') }); }); }
  ma('tra mang cau|mang cau', 'tra mang cau');
  ma('tra dau berry|dau berry|tra dau|tra berry|berry|=dâu', 'tra dau');
  ma('tra vi dao|tra dao|vi dao|=đào', 'tra vi dao');
  ma('tra vi oi hong|tra oi hong|oi hong|tra oi|=ổi', 'tra vi oi hong');
  ma('tra cam oi ruby|tra cam oi|cam oi ruby|cam oi|tra cam|ruby', 'tra cam oi');
  ma('tra thom dua|thom dua|tra dua|tra thom|hawaii', 'tra thom dua');
  ma('tra kim quat mat ong|kim quat mat ong|tra kim quat|tra tac|kim quat wil', 'tra kim quat');
  ma('tra gung palatinose|tra gung|gung|palatinose', 'tra gung');
  ma('tra bi dao hat chia|tra bi dao|bi dao|hat chia', 'tra bi dao');
  ma('tra sua truyen thong|sua truyen thong|truyen thong', 'tra sua truyen thong');
  ma('tra sua matcha|sua matcha', 'tra sua matcha');
  ma('tra matcha latte tran chau o long|matcha latte tran chau|tra matcha latte|matcha latte|tran chau o long|tran chau|latte|o long', 'matcha latte');
  ma('tra matcha|matcha', 'matcha latte|tra sua matcha');
  ma('tra sua', 'tra sua truyen thong|tra sua matcha');
  ma('xot tieu xanh', 'xot tieu xanh'); ma('kho quet tieu xanh|kho quet', 'kho quet'); ma('tieu xanh', 'xot tieu xanh|kho quet');
  ma('xot kim quat mo rung|kim quat mo rung|xot kim quat|kim quat gungon', 'xot kim quat'); ma('xot ot chanh mo rung|ot chanh mo rung|xot ot chanh', 'xot ot chanh');
  ma('xot mo rung|mo rung', 'xot kim quat|xot ot chanh'); ma('xot gungon|xot', 'xot tieu xanh|xot kim quat|xot ot chanh');
  ma('mam ruoc xao sa ot|mam ruoc', 'mam ruoc');
  ma('bot gia vi pho mai|bot pho mai|pho mai|phomai', 'bot gia vi pho mai'); ma('bot gia vi bo toi|bot bo toi|bo toi', 'bot gia vi bo toi'); ma('bot gia vi trung muoi|bot trung muoi|trung muoi', 'bot gia vi trung muoi');
  ma('bot gia vi|=bột', 'bot gia vi pho mai|bot gia vi bo toi|bot gia vi trung muoi');
  ma('muoi ot kim quat|muoi kim quat|kim quat guyumi', 'muoi ot kim quat'); ma('muoi ot chanh|muoi chanh', 'muoi ot chanh');
  ma('muoi ot', 'muoi ot kim quat|muoi ot chanh'); ma('ot chanh', 'muoi ot chanh|xot ot chanh'); ma('kim quat', 'tra kim quat|muoi ot kim quat|xot kim quat');
  ma('com ga da gion|com ga|ga da gion|da gion', 'com ga da gion'); ma('ca chung tuong|ca chung|chung tuong', 'ca chung tuong'); ma('thit nuong chien tu xuyen|thit nuong tu xuyen|thit nuong|tu xuyen', 'thit nuong');
  ma('ca kho lang vu dai|ca kho vu dai|ca kho|vu dai', 'ca kho'); ma('tom kho tau|tom kho', 'tom kho'); ma('lau thao moc|thao moc|=lẩu', 'lau thao moc');
  MA.sort(function (a, b) { return b.t.length - a.t.length; });
  var NHOM = [['x2hc', ['com ga da gion', 'ca chung tuong', 'thit nuong']], ['vlmq', ['ca kho', 'tom kho', 'lau thao moc']], ['ma bay', 'ma bay'], ['gungon', 'gungon'], ['guyumi', 'guyumi'], ['wil', 'wil']];
  var KM = '(?:(?:ct )?ctkm|(?:chuong trinh )?(?:khuyen mai|giam gia))', KO = '(?:thieu|khong co|khong thay|chua co|chua|khong|mat)';
  // Thứ tự quan trọng: câu dài, câu phủ định đứng trước.
  var CAU = [
    ['CON', '(?:sap|gan) het(?: hang)?|chi con|con(?= (?:\\d|it |nhieu |du ))'], ['LA', 'het (?:han|date|hsd)|hau het'],
    ['facing', '(?:' + KO + '|it|khong du|chua du) (?:facing|face)'], ['LA', '(?:khong|chua) du(?: hang)?'],
    ['OK', 'khong (?:co |bi )?(?:het hang|het|thieu|loi|sai)(?: gi| hang| ma nao)?|(?:day )?du(?: hang| bang gia| gia| facing| posm| tem)?|full(?: hang)?|ok|oke|on|=đạt|trung bay (?:tot|dep|dung)'],
    ['MAT', 'mat vi tri(?: trung bay)?(?: da)?(?: thue)?'],
    ['temkm', KO + ' tem gia ' + KM + '|' + KO + ' tem(?! gia)(?: ' + KM + ')?'], ['posm', KO + ' (?:posm|wobbler|standee|poster|hanger)(?: ' + KM + ')?'],
    ['giakm', '(?:' + KO + '|chua (?:len|gan|treo|doi|thay|cap nhat)) (?:bang |the |nhan )?gia ' + KM + '|(?:bang |the |nhan )?gia ' + KM + ' (?:bi |dang |con |deu )*(?:thieu|mat|khong co|chua co)|(?:thieu|mat) (?:bang )?' + KM + '|' + KO + ' bang ' + KM],
    ['gia', KO + ' (?:bang gia|the gia|tem gia|nhan gia|gia(?! vi))|bang gia (?:bi )?(?:thieu|mat)'],
    ['saigia', '(?:sai|lech|nham|khong dung) (?:bang )?gia(?! vi)(?: ' + KM + ')?|gia (?:bi )?(?:sai|lech)'],
    ['vitri', 'sai vi tri|(?:de |xep )?sai (?:cho|ke)|khong dung (?:vi tri|cho)'], ['pog', '(?:sai|khong dung|khong theo) (?:pog|trung bay|so do)|trung bay (?:sai|khong dung)(?: pog)?'],
    ['KM0', 'khong (?:co |dang |chay )*' + KM], ['KM', '(\\d+) (?:ma |sku |san pham |sp )?(?:dang |chay |co )*' + KM + '|(?:dang |chay |co )*' + KM + '(?: co)?(?: (\\d+)(?: ma| sku| sp| san pham)?)?'],
    ['het', 'het hang|=hết|het|oos|dut hang|chay hang|trong ke|khong con(?: hang)?|' + KO + ' hang|khong thay|khong co|chua co|thieu']
  ].map(function (c) { return [c[0], new RegExp('^(?:' + c[1].replace(/=đạt\|/, '').replace(/=hết\|/, '') + ')(?= |$)')]; });
  var LOI = { het: ['oos', 'Hết hàng'], vitri: ['tb', 'Sai vị trí'], facing: ['tb', 'Thiếu facing'], pog: ['tb', 'Không đúng POG'], gia: ['gia', 'Thiếu bảng giá'], saigia: ['gia', 'Sai giá'], giakm: ['km', 'Thiếu bảng giá CTKM'], temkm: ['km', 'Thiếu tem CTKM'], posm: ['km', 'Thiếu POSM CTKM'] };
  var DEM = {}; 'tra wil gungon guyumi ma bay hop goi chai hu va voi vi bot gia x2 cac loai san pham sp sku hang nua luon roi thi la o tai ke tren st sieu thi mart nay hien bi deu ca hai xot muoi bo hoan chinh g gr audit ngay gio luc sang chieu toi trua hom qua di da co berry nhe a ak nha anh chi em nhung con'.split(' ').forEach(function (x) { DEM[x] = 1; });
  var HE = { coop: 'Co.op', xtra: 'Co.op', cm: 'Co.op', cmart: 'Co.op', emart: 'Emart', lotte: 'Lotte', bigc: 'GO', 'go!': 'GO', khac: 'khac' };

  function tach(cau) {   // 1 vế câu → các từ { r: có dấu, n: bỏ dấu }
    return (cau.match(/[\p{L}\p{N}]+!?/gu) || []).map(function (r) {
      var n = bo(r); if (n !== 'go!') n = n.replace('!', '');
      n = { ko: 'khong', k: 'khong', kh: 'khong', kg: 'khong', km: 'ctkm', sot: 'xot', gia: 'gia', facings: 'facing' }[n] || n;
      return { r: r.replace('!', ''), n: n };
    });
  }
  function donCua(s) {
    s = s.normalize('NFC').toLowerCase()
      .replace(/co[\s.\-]*op[\s.\-]*(food(?![\p{L}])|finelife)|king\s*food|win\s*mart\+?|bách hóa xanh|bhx|mega market|family\s*mart|ministop/gu, ' khac ')
      .replace(/co[\s.\-]*op[\s\-]*(mart|xtra)?/gu, ' coop ').replace(/big\s*c(?![\p{L}])/gu, ' bigc ').replace(/(?<!\p{L})e[\s\-]*mart/gu, ' emart ').replace(/lotte\s*mart/gu, ' lotte ');
    return s;
  }
  function dsCua(stores) {
    var thay = {}, ra = [];
    stores.slice().sort(function (a, b) { return (b.Sale ? 1 : 0) - (a.Sale ? 1 : 0); }).forEach(function (s) {   // tên trùng: ưu tiên dòng đã có sale
      var t = tach(donCua(s.Store).replace(/siêu thị/g, ' ')).map(function (x) { return x.n; }).filter(function (n) { return !HE[n] && n !== 'mart'; }), k = s['Hệ thống'] + '|' + t.join(' ');
      if (!t.length || thay[k]) return; thay[k] = 1; ra.push({ ten: s.Store, ht: s['Hệ thống'], t: t });
      if (t.join(' ') === 'kieng giang') ra.push({ ten: s.Store, ht: s['Hệ thống'], t: ['kien', 'giang'] });
    });
    return ra;
  }
  function viTri(tu, t) { for (var i = 0; i + t.length <= tu.length; i++) { for (var j = 0; j < t.length && tu[i + j].n === t[j]; j++); if (j === t.length) return i; } return -1; }
  function lech1(a, b) {   // khác nhau tối đa 1 ký tự
    if (Math.abs(a.length - b.length) > 1) return false; var i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }
  function timCua(tu, cua) {   // → null nếu vế này không nhắc siêu thị; { store, goiY, bo: [từ, đến) }
    var heO = function (a, b) { for (var i = 0; i < tu.length; i++) if ((i < a || i >= b) && (HE[tu[i].n] || tu[i].r === 'go' && (i === 0 || i < a) && !(tu[i + 1] && tu[i + 1].n === 'vap' && i >= a))) return { i: i, ht: HE[tu[i].n] || 'GO' }; return null; };
    var khop = [], he0;
    cua.forEach(function (c) { var i = viTri(tu, c.t); if (i < 0) return; var h = heO(i, i + c.t.length); if (h && h.ht !== c.ht) { he0 = h; return; } if (c.t.length < 2 && c.t[0] !== 'sala' && !h) return; khop.push({ c: c, i: i, h: h }); });
    var kq = function (ds, i, n, h) { var ten = ds.map(function (c) { return c.ten; }).filter(function (x, j, a) { return a.indexOf(x) === j; }); return { store: ten.length === 1 ? ten[0] : '', goiY: ten.length === 1 ? [] : ten.slice(0, 12), tu: i, den: i + n, he: h ? h.i : -1 }; };
    if (khop.length) {
      var dai = Math.max.apply(null, khop.map(function (k) { return k.c.t.length; })); khop = khop.filter(function (k) { return k.c.t.length === dai; });
      return kq(khop.map(function (k) { return k.c; }), khop[0].i, dai, khop[0].h);
    }
    var h = he0 || heO(-1, -1), trong = h ? cua.filter(function (c) { return c.ht === h.ht; }) : cua, i, n, ds;
    if (h && tu[h.i + 1]) {   // viết tắt chữ đầu, vd "Co.op NĐC", "Emart PHI"
      ds = trong.filter(function (c) { return c.t.length > 1 && c.t.map(function (x) { return x[0]; }).join('') === tu[h.i + 1].n; });
      if (ds.length) return kq(ds, h.i + 1, 1, h);
    }
    for (n = 3; n >= 2; n--) for (i = 0; i + n <= tu.length; i++) {   // viết thiếu, vd "Co.op Thắng Lợi", "Đình Chiểu"
      var doan = tu.slice(i, i + n).map(function (x) { return x.n; }).join(' ');
      ds = trong.filter(function (c) { return c.t.length > n && (' ' + c.t.join(' ') + ' ').indexOf(' ' + doan + ' ') >= 0; });
      if (ds.length) return kq(ds, i, n, h);
    }
    if (h) for (n = 4; n >= 2; n--) for (i = 0; i + n <= tu.length; i++) {   // gõ sai 1 chữ: chỉ gợi ý, không tự chọn
      var d = tu.slice(i, i + n).map(function (x) { return x.n; }).join('');
      ds = d.length > 6 ? trong.filter(function (c) { return c.t.length === n && lech1(c.t.join(''), d); }) : [];
      if (ds.length) { var x = kq(ds, i, n, h); x.goiY = ds.map(function (c) { return c.ten; }); x.store = ''; return x; }
    }
    if (h) { var het = h.i + 1; while (het < tu.length && het < h.i + 5 && !CAU.some(function (c) { return c[1].test(noi(tu, het)); }) && !timMa(tu, het, true)) het++; return { store: '', goiY: h.ht === 'khac' ? [] : trong.length > 12 ? [] : trong.map(function (c) { return c.ten; }), tu: h.i + 1, den: het, he: h.i, la: true }; }
    return null;
  }
  function noi(tu, i) { return tu.slice(i).map(function (x) { return x.n; }).join(' '); }
  function timMa(tu, i, coDau) {
    return MA.find(function (m) {
      if (m.t[0][0] === '=') { var x = m.t[0].slice(1); return tu[i].r === x || (!coDau && tu[i].n === bo(x)); }   // từ ngắn dễ nhầm (đào, ổi, dâu): đòi đúng dấu nếu tin có dấu
      return m.t.every(function (t, j) { return tu[i + j] && tu[i + j].n === t; });
    });
  }

  function docTin(chu, kho) {
    var goc = donCua(String(chu || '')), cua = dsCua(kho.stores), skus = kho.assortment.map(function (r) { return r.SKU; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    var coDau = bo(goc) !== goc, homNay = kho.homNay, ra = [], nay = null, chung = { ngay: '', gio: '' };
    var ma = function (mau) { return skus.filter(function (s) { return bo(s).replace(/\s+/g, ' ').indexOf(mau) >= 0; }); };
    var moi = function () { nay = { chu: '', store: '', goiY: [], ten: '', ngay: chung.ngay, gio: chung.gio, loi: [], mat: false, km: '', nKm: 0, chuaRo: [], ghiChu: [], kmLa: [], che: null, cho: [], treo: null }; ra.push(nay); };
    var lui = function (n) { var d = new Date(homNay + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
    var cuaLa = function () { return kho.cua && nay === ra[0] ? kho.cua : nay.store; };   // kho.cua: siêu thị đã chọn tay cho lượt đầu
    var ban = function (s) { var a = kho.assortment.filter(function (r) { return r.Store === cuaLa() && r['Kinh doanh'] === 'Có'; }); return !a.length || a.some(function (r) { return r.SKU === s; }); };
    function ghi(k, tuKhoa, ung) {   // ghi 1 lỗi cho 1 tên gọi
      var l = LOI[k]; if (!l) return;
      var coBan = cuaLa() ? ung.filter(ban) : ung, chon = (kho.chon || {})[tuKhoa];
      if (chon && ung.indexOf(chon) >= 0) coBan = [chon];
      if (l[0] === 'km' && kho.km && coBan.length) {   // kho.km: mã đang chạy CTKM theo sheet
        var dang = coBan.filter(function (s) { return kho.km.indexOf(s) >= 0 || (kho.van || {})[s]; });
        if (!dang.length) { nay.kmLa.push({ chu: tuKhoa, loai: l[1], ung: coBan }); return; }
        coBan = dang;
      }
      if (!coBan.length) { nay.ghiChu.push(l[1] + ' ' + tuKhoa + ' (siêu thị không kinh doanh mã này, không tính lỗi)'); return; }
      if (coBan.length > 1) { nay.chuaRo.push({ chu: tuKhoa, loai: l[1], ung: coBan }); return; }
      if (!nay.loi.some(function (x) { return x.muc === l[0] && x.sku === coBan[0]; })) nay.loi.push({ muc: l[0], loai: l[1], sku: coBan[0] });
    }
    function boTreo() { if (nay && nay.treo) { nay.chuaRo.push({ chu: '', loai: LOI[nay.treo][1], ung: [], km: LOI[nay.treo][0] === 'km' }); nay.treo = null; } }
    function boCho() { if (nay) { nay.cho.forEach(function (m) { nay.chuaRo.push({ chu: m.chu, loai: '', ung: [] }); }); nay.cho = []; } }

    goc.split(/[\n;,()•]|\.(?=\s|$)|\s[-–+]\s|^\s*[-+*]/m).forEach(function (cau) {
      if (!cau || !/[\p{L}\p{N}]/u.test(cau)) return;
      var ve = cau.trim(), ngay = '', gio = '', m;
      // ngày, giờ
      cau = cau.replace(/(?:ngày\s*)?(?<!\d)(\d{1,2})[\/](\d{1,2})(?:[\/](\d{4}|\d{2}))?(?!\d)/, function (t, d, th, n) {
        if (+d < 1 || +d > 31 || +th < 1 || +th > 12) return t;
        var y = n ? (n.length === 2 ? '20' + n : n) : homNay.slice(0, 4), x = y + '-' + th.padStart(2, '0') + '-' + d.padStart(2, '0'), q = new Date(x + 'T12:00:00Z');
        if (isNaN(q) || q.toISOString().slice(0, 10) !== x) return t;
        if (!n && q - new Date(homNay + 'T12:00:00Z') > 180 * 864e5) x = (+y - 1) + x.slice(4); ngay = x; return ' ';
      }).replace(/\d+([.,]\d+)?\s*%/g, ' ');
      if (/hôm qua|hom qua/.test(cau)) ngay = lui(1); else if (/hôm nay|hom nay/.test(cau)) ngay = homNay; else if (/hôm kia|hom kia/.test(cau)) ngay = lui(2);
      cau = cau.replace(/(?<![\p{L}\p{N}])(\d{1,2})\s*(?:h|g|giờ|:)\s*(\d{2})?(?![\p{L}\p{N}])/u, function (t, h) { if (+h > 23) return t; gio = +h < 13 ? 'Sáng' : +h < 17 ? 'Chiều' : 'Tối'; return ' '; });
      if (!gio && (m = cau.match(/(?<!\p{L})(sáng|chiều|tối)(?!\p{L})/u))) gio = { 'sáng': 'Sáng', 'chiều': 'Chiều', 'tối': 'Tối' }[m[1]];
      var tu = tach(cau), c = timCua(tu, cua);
      if (c) {
        var ten = tu.slice(c.he >= 0 ? Math.min(c.he, c.tu) : c.tu, c.den).map(function (x) { return x.r; }).join(' ');
        if (!nay || (nay.store || nay.ten) && (c.store ? c.store !== nay.store : ten !== nay.ten)) { boTreo(); boCho(); var dau = nay; moi(); if (!dau) { nay.ngay = ngay; nay.gio = gio; } }
        nay.store = c.store; nay.goiY = c.goiY; nay.ten = ten;
        tu = tu.filter(function (_, i) { return i !== c.he && (i < c.tu || i >= c.den); });
      } else if (!nay) moi();
      if (ngay) { nay.ngay = ngay; if (!nay.store && !nay.ten) chung.ngay = ngay; }
      if (gio) { nay.gio = gio; if (!nay.store && !nay.ten) chung.gio = gio; }
      nay.chu += (nay.chu ? ', ' : '') + ve.replace(/\s+/g, ' ');

      var tat = false;   // "thiếu hết / toàn bộ / tất cả bảng giá khuyến mãi"
      if (/(^| )(ctkm|khuyen mai|giam gia)( |$)/.test(noi(tu, 0))) tu = tu.filter(function (x, i) {
        var a = (tu[i - 1] || {}).n, b = (tu[i + 1] || {}).n, bo1 = x.n === 'het' && (/^(thieu|co|mat)$/.test(a) && b || i > 1 && !b) || x.n === 'toan' && b === 'bo' || x.n === 'bo' && a === 'toan' || x.n === 'tat' && b === 'ca' || x.n === 'ca' && a === 'tat';
        if (bo1) tat = true; return !bo1;
      });
      ve = tu.map(function (x) { return x.r; }).join(' ');   // phần còn lại, bỏ tên siêu thị
      // các mốc trong vế: E = tình trạng, S = mã, B = cả thương hiệu
      var moc = [], la = 0, i = 0, laChu = [];
      while (i < tu.length) {
        var sau = noi(tu, i), e = null, mm;
        for (var q = 0; q < CAU.length; q++) if ((mm = CAU[q][1].exec(sau))) { e = CAU[q][0]; break; }
        if (!e && tu[i].r === 'đạt') { e = 'OK'; mm = ['dat']; }
        if (e) { moc.push({ e: e, n: Number(mm[1] || mm[2] || 0) }); i += mm[0].trim().split(' ').length; continue; }
        var s = timMa(tu, i, coDau);
        if (s) { var ung = []; s.mau.forEach(function (x) { ung = ung.concat(ma(x)); }); moc.push({ s: ung, chu: tu.slice(i, i + s.t.length).map(function (x) { return x.r; }).join(' ') }); i += s.t.length; continue; }
        var b = NHOM.find(function (x) { return (sau + ' ').indexOf(x[0] + ' ') === 0; });
        if (b) { var so = i > 1 && /^(ma|sku|sp|loai)$/.test(tu[i - 1].n) && /^\d+$/.test(tu[i - 2].n); moc.push({ b: typeof b[1] === 'string' ? skus.filter(function (x) { return bo(x).indexOf(b[1]) >= 0; }) : [].concat.apply([], b[1].map(ma)), chu: tu.slice(i, i + b[0].split(' ').length).map(function (x) { return x.r; }).join(' '), so: so }); i += b[0].split(' ').length; continue; }
        if (!DEM[tu[i].n] && !/^\d+\p{L}{0,2}$/u.test(tu[i].n)) { la++; laChu.push(tu[i].r); } i++;
      }
      // "không có CTKM trà đào": thiếu bảng giá CTKM của mã đó
      if (kho.km && moc.some(function (x) { return x.s || x.b; })) moc.forEach(function (x) { if (x.e === 'KM0') x.e = 'giakm'; });
      if (tat && kho.km && kho.km.length && !moc.some(function (x) { return x.s || x.b; })) moc = moc.filter(function (x) {
        if (!LOI[x.e] || LOI[x.e][0] !== 'km') return true; kho.km.forEach(function (s) { ghi(x.e, s, [s]); }); return false;
      });
      // CTKM có / không, mất vị trí: không cần mã
      moc = moc.filter(function (x) {
        if (x.e === 'KM0') nay.km = 'khong'; else if (x.e === 'KM') { nay.km = 'co'; if (x.n) nay.nKm = x.n; } else if (x.e === 'MAT') nay.mat = true; else return true; return false;
      });
      var coS = moc.some(function (x) { return x.s; }), es = moc.filter(function (x) { return x.e; });
      moc = moc.filter(function (x) { return !x.b || (!coS && es.length); });   // "cá kho Má Bảy": tên thương hiệu chỉ đi kèm
      var them = function (k, x) {
        if (x.s) return ghi(k, x.chu, x.s);
        if (!LOI[k]) return;
        if (x.so) { nay.chuaRo.push({ chu: x.chu, loai: LOI[k][1], ung: cuaLa() ? x.b.filter(ban) : x.b }); return; }
        var nhomMa = x.b.filter(function (s) { return !cuaLa() || ban(s); });
        if (LOI[k][0] === 'km' && kho.km) { var trongKm = nhomMa.filter(function (s) { return kho.km.indexOf(s) >= 0; }); if (trongKm.length) nhomMa = trongKm; else { nay.kmLa.push({ chu: x.chu, loai: LOI[k][1], ung: [] }); return; } }
        nhomMa.forEach(function (s) { ghi(k, x.chu, [s]); });
      };
      if (!es.length) {
        var ds = moc.filter(function (x) { return x.s; });
        if (ds.length && la) nay.ghiChu.push(ve); // "trà gừng bị che kệ": có mã nhưng không rõ tình trạng
        else if (ds.length && nay.che) { nay.treo = null; ds.forEach(function (x) { them(nay.che, x); }); }
        else if (ds.length) nay.cho = nay.cho.concat(ds);
        else if (la > (c ? 1 : 0)) nay.ghiChu.push(ve);
        return;
      }
      if (moc[0].e) {   // "hết trà dâu, trà gừng"
        boCho(); var k = null, dung = true;
        moc.forEach(function (x) { if (x.e) { if (!dung || nay.treo) boTreo(); k = x.e; dung = false; nay.treo = LOI[k] ? k : null; } else { them(k, x); dung = true; nay.treo = null; } });
        nay.che = LOI[k] ? k : null;
      } else {   // "trà dâu, trà gừng hết"
        boTreo(); var nhom = nay.cho, cu = [], cuoi = null; nay.cho = [];
        moc.forEach(function (x) { if (x.e) { (nhom.length ? nhom : cu).forEach(function (y) { them(x.e, y); }); if (nhom.length) cu = nhom; nhom = []; cuoi = x.e; } else nhom.push(x); });
        nhom.forEach(function (y) { them(cuoi, y); }); nay.che = LOI[cuoi] ? cuoi : null;
      }
      if (es.some(function (x) { return x.e === 'CON' || x.e === 'LA'; })) nay.ghiChu.push(ve);
    });
    boTreo(); boCho();
    ra.forEach(function (x) { if (x.nKm || x.loi.some(function (l) { return l.muc === 'km'; }) || x.chuaRo.some(function (l) { return /CTKM/.test(l.loai); })) x.km = 'co'; delete x.che; delete x.cho; delete x.treo; });
    return ra;
  }
  g.docTinAudit = docTin;
  if (typeof module !== 'undefined') module.exports = docTin;
})(typeof window !== 'undefined' ? window : globalThis);
