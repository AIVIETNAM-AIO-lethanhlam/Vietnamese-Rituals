/*
 * Âm lịch Việt Nam – thuật toán của Hồ Ngọc Đức (https://www.informatik.uni-leipzig.de/~duc/amlich/)
 * Tính theo múi giờ UTC+7. Dùng chung cho máy chủ (Node) và trình duyệt.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Lunar = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const PI = Math.PI;
  const TZ = 7;
  const INT = Math.floor;

  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12);
    const y = yy + 4800 - a;
    const m = mm + 12 * a - 3;
    let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
    if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    return jd;
  }

  function jdToDate(jd) {
    let a, b, c;
    if (jd > 2299160) {
      a = jd + 32044;
      b = INT((4 * a + 3) / 146097);
      c = a - INT((b * 146097) / 4);
    } else {
      b = 0;
      c = jd + 32082;
    }
    const d = INT((4 * c + 3) / 1461);
    const e = c - INT((1461 * d) / 4);
    const m = INT((5 * e + 2) / 153);
    const day = e - INT((153 * m + 2) / 5) + 1;
    const month = m + 3 - 12 * INT(m / 10);
    const year = b * 100 + d - 4800 + INT(m / 10);
    return [day, month, year];
  }

  function newMoon(k) {
    const T = k / 1236.85;
    const T2 = T * T;
    const T3 = T2 * T;
    const dr = PI / 180;
    let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
    else deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    return Jd1 + C1 - deltat;
  }

  function sunLongitude(jdn) {
    const T = (jdn - 2451545.0) / 36525;
    const T2 = T * T;
    const dr = PI / 180;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
    let L = (L0 + DL) * dr;
    L = L - PI * 2 * INT(L / (PI * 2));
    return L;
  }

  function getSunLongitude(dayNumber, tz) {
    return INT((sunLongitude(dayNumber - 0.5 - tz / 24) / PI) * 6);
  }

  function getNewMoonDay(k, tz) {
    return INT(newMoon(k) + 0.5 + tz / 24);
  }

  function getLunarMonth11(yy, tz) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k, tz);
    const sunLong = getSunLongitude(nm, tz);
    if (sunLong >= 9) nm = getNewMoonDay(k - 1, tz);
    return nm;
  }

  function getLeapMonthOffset(a11, tz) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last;
    let i = 1;
    let arc = getSunLongitude(getNewMoonDay(k + i, tz), tz);
    do {
      last = arc;
      i++;
      arc = getSunLongitude(getNewMoonDay(k + i, tz), tz);
    } while (arc !== last && i < 14);
    return i - 1;
  }

  /** Dương lịch -> Âm lịch. Trả về {day, month, year, leap} */
  function solarToLunar(dd, mm, yy, tz = TZ) {
    const dayNumber = jdFromDate(dd, mm, yy);
    const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
    let monthStart = getNewMoonDay(k + 1, tz);
    if (monthStart > dayNumber) monthStart = getNewMoonDay(k, tz);
    let a11 = getLunarMonth11(yy, tz);
    let b11 = a11;
    let lunarYear;
    if (a11 >= monthStart) {
      lunarYear = yy;
      a11 = getLunarMonth11(yy - 1, tz);
    } else {
      lunarYear = yy + 1;
      b11 = getLunarMonth11(yy + 1, tz);
    }
    const lunarDay = dayNumber - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let lunarLeap = false;
    let lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      const leapMonthDiff = getLeapMonthOffset(a11, tz);
      if (diff >= leapMonthDiff) {
        lunarMonth = diff + 10;
        if (diff === leapMonthDiff) lunarLeap = true;
      }
    }
    if (lunarMonth > 12) lunarMonth -= 12;
    if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
    return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap };
  }

  /** Âm lịch -> Dương lịch. Trả về {day, month, year} hoặc null nếu không tồn tại (ví dụ tháng nhuận không có) */
  function lunarToSolar(lunarDay, lunarMonth, lunarYear, lunarLeap = false, tz = TZ) {
    let a11, b11;
    if (lunarMonth < 11) {
      a11 = getLunarMonth11(lunarYear - 1, tz);
      b11 = getLunarMonth11(lunarYear, tz);
    } else {
      a11 = getLunarMonth11(lunarYear, tz);
      b11 = getLunarMonth11(lunarYear + 1, tz);
    }
    const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
    let off = lunarMonth - 11;
    if (off < 0) off += 12;
    if (b11 - a11 > 365) {
      const leapOff = getLeapMonthOffset(a11, tz);
      let leapMonth = leapOff - 2;
      if (leapMonth <= 0) leapMonth += 12;
      if (lunarLeap && lunarMonth !== leapMonth) return null;
      if (lunarLeap || off >= leapOff) off += 1;
    } else if (lunarLeap) {
      return null;
    }
    const monthStart = getNewMoonDay(k + off, tz);
    const [d, m, y] = jdToDate(monthStart + lunarDay - 1);
    return { day: d, month: m, year: y };
  }

  /** Tháng nhuận của năm âm lịch (0 nếu không có) */
  function leapMonthOf(lunarYear, tz = TZ) {
    const a11 = getLunarMonth11(lunarYear - 1, tz);
    const b11 = getLunarMonth11(lunarYear, tz);
    if (b11 - a11 <= 365) return 0;
    let leapMonth = getLeapMonthOffset(a11, tz) - 2;
    if (leapMonth <= 0) leapMonth += 12;
    return leapMonth;
  }

  /** Số ngày của một tháng âm (29 hoặc 30) */
  function lunarMonthLength(lunarMonth, lunarYear, leap = false) {
    const start = lunarToSolar(1, lunarMonth, lunarYear, leap);
    if (!start) return 0;
    const jd = jdFromDate(start.day, start.month, start.year);
    const next = solarToLunar(...jdToDate(jd + 29));
    return next.day === 1 ? 29 : 30;
  }

  const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  function yearName(lunarYear) {
    return CAN[(lunarYear + 6) % 10] + ' ' + CHI[(lunarYear + 8) % 12];
  }

  /**
   * Ngày dương của lần diễn ra kế tiếp (tính từ `from`, mặc định hôm nay) cho một ngày âm lặp lại hằng năm.
   * Quy tắc: tháng nhuận -> mặc định tháng thường; ngày 30 gặp tháng thiếu -> ngày cuối tháng (29).
   * Trả về {date: Date, lunarYear, adjusted: string|null}
   */
  function nextOccurrence(lunarDay, lunarMonth, opts = {}) {
    const from = opts.from ? new Date(opts.from) : new Date();
    const fromKey = from.getFullYear() * 10000 + (from.getMonth() + 1) * 100 + from.getDate();
    const startLunar = solarToLunar(from.getDate(), from.getMonth() + 1, from.getFullYear());
    for (let ly = startLunar.year - 1; ly <= startLunar.year + 2; ly++) {
      let day = lunarDay;
      let adjusted = null;
      if (day === 30 && lunarMonthLength(lunarMonth, ly, false) === 29) {
        day = 29;
        adjusted = 'thang-thieu';
      }
      const s = lunarToSolar(day, lunarMonth, ly, false);
      if (!s) continue;
      const key = s.year * 10000 + s.month * 100 + s.day;
      if (key >= fromKey) {
        if (!adjusted && leapMonthOf(ly) === lunarMonth) adjusted = 'co-thang-nhuan';
        return { date: new Date(s.year, s.month - 1, s.day), lunarYear: ly, adjusted };
      }
    }
    return null;
  }

  function fmt(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  return { solarToLunar, lunarToSolar, leapMonthOf, lunarMonthLength, yearName, nextOccurrence, jdFromDate, jdToDate, fmt };
});
