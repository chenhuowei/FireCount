/* ============================================================
 * 洞察页（原报表）：
 *   时间范围：按月 / 按年 / 自定义 / 全部
 *   模块：消费脉冲（按日最近60日/按星期最近8星期/按月最近6个月）·
 *   消费热力日历 · 近 12 个月热力图 · 分类排行 · 近 6 个月趋势 · 数据小结
 * ============================================================ */
"use strict";

const ViewsReport = {
  type: "expense",   // 当前查看支出/收入
  pulseG: "day",     // 消费脉冲：day=最近60日 | week=最近8星期 | month=最近6个月
  range: { mode: "month", month: null, year: null, start: null, end: null }, // 查询范围
  _pulseData: null,
  _yearDefTip: "",

  /* 计算当前范围的 [start,end] 与标题 */
  resolve() {
    const r = this.range;
    const now = new Date();
    const ym = m => m.getFullYear() + "-" + String(m.getMonth() + 1).padStart(2, "0");
    const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (r.mode === "all") {
      // 总天数口径：第一笔账单日 ~ 今天
      const all = Store.rangeRecords("0000-01-01", "9999-12-31");
      const ds = all.map(x => x.date.slice(0, 10)).sort();
      const first = ds[0] || ymd(now);
      return { start: "0000-01-01", end: "9999-12-31", title: "全部账单",
               spanStart: first, spanEnd: ymd(now) };
    }
    if (r.mode === "month") {
      if (!r.month) r.month = ym(now);
      const [y, mm] = r.month.split("-").map(Number);
      const start = r.month + "-01";
      const end = ymd(new Date(y, mm, 0));
      return { start, end, title: y + "年" + mm + "月" };
    }
    if (r.mode === "year") {
      if (!r.year) r.year = now.getFullYear();
      return { start: r.year + "-01-01", end: r.year + "-12-31", title: r.year + "年" };
    }
    // custom
    if (!r.start || !r.end) {
      const s = ymd(new Date(now.getFullYear(), now.getMonth(), 1)), e = ymd(now);
      r.start = s; r.end = e;
    }
    return { start: r.start, end: r.end, title: r.start.slice(5).replace("-", "/") + " ~ " + r.end.slice(5).replace("-", "/") };
  },

  shiftMonth(delta) {
    // 洞察月模式自治：改 range.month 并局部刷新（不走 App.shiftMonth，
    // 那会按 App.page 重渲染，且依赖已废弃的全局 viewMonth）
    const y = +this.range.month.slice(0, 4), m = +this.range.month.slice(5, 7);
    const d = new Date(y, m - 1 + delta, 1);
    this.range.month = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    this.refreshBody();
  },
  shiftYear(delta) {
    this.range.year = (this.range.year || new Date().getFullYear()) + delta;
    this.refreshBody();   // 局部更新，不整页闪烁
  },
  /* 局部刷新：仅重绘 rpBody 与导航标题（模式栏/toggle 保持不动） */
  refreshBody() {
    this.renderNav();
    this.renderBody();
  },

  render(header, main) {
    header.classList.add("hidden");
    const t = this.type;
    main.innerHTML =
      '<div class="page page-anim">' +
      '<div class="rp-modebar"><div class="sel" id="rpMode">' +
        [["month", "按月"], ["year", "按年"], ["custom", "自定义"], ["all", "全部"]].map(([v, l]) =>
          '<button class="chip' + (this.range.mode === v ? " active" : "") + '" data-mode="' + v + '">' + l + "</button>").join("") +
      "</div></div>" +
      '<div class="rp-monthbar" id="rpNav"></div>' +
      '<div class="rp-toggle"><button data-t="expense" class="' + (t === "expense" ? "active" : "") + '">支出分析</button><button data-t="income" class="' + (t === "income" ? "active" : "") + '">收入分析</button></div>' +
      '<div id="rpBody"></div></div>';

    // 模式切换
    main.querySelectorAll("#rpMode [data-mode]").forEach(b => b.onclick = () => {
      this.range.mode = b.dataset.mode;
      App.refresh();
    });

    this.renderNav();
    main.querySelectorAll(".rp-toggle button").forEach(b => b.onclick = () => {
      ViewsReport.type = b.dataset.t;
      App.refresh();
    });
    this.renderBody();
  },

  /* 按模式渲染导航条：月切换 / 年切换 / 双日期选择 */
  renderNav() {
    const nav = UI.$("#rpNav");
    const R = this.resolve();
    if (this.range.mode === "month") {
      nav.innerHTML =
        '<button id="rPrev">' + UI.svg("left", 14) + '</button><div class="m" id="rTitle" style="cursor:pointer">' + R.title + '</div><button id="rNext">' + UI.svg("right", 14) + "</button>";
      UI.$("#rPrev").onclick = () => this.shiftMonth(-1);
      UI.$("#rNext").onclick = () => this.shiftMonth(1);
      UI.$("#rTitle").onclick = () => UI.periodPicker("month", this.range.month, v => { this.range.month = v; this.refreshBody(); });
    } else if (this.range.mode === "year") {
      nav.innerHTML =
        '<button id="rPrev">' + UI.svg("left", 14) + '</button><div class="m" id="rTitle" style="cursor:pointer">' + R.title + '</div><button id="rNext">' + UI.svg("right", 14) + "</button>";
      UI.$("#rPrev").onclick = () => this.shiftYear(-1);
      UI.$("#rNext").onclick = () => this.shiftYear(1);
      UI.$("#rTitle").onclick = () => UI.periodPicker("year", String(this.range.year || new Date().getFullYear()), v => { this.range.year = +v; this.refreshBody(); });
    } else if (this.range.mode === "all") {
      nav.innerHTML = '<div class="m" style="font-size:15px;color:var(--text-2)">全部账单 · 不限时间</div>';
    } else {
      nav.innerHTML =
        '<div class="rp-datefld" id="rStart">' + fmt.monthDay(this.range.start) + '</div>' +
        '<span class="sep">至</span>' +
        '<div class="rp-datefld" id="rEnd">' + fmt.monthDay(this.range.end) + '</div>';
      UI.$("#rStart").onclick = () => UI.datePicker(this.range.start + " 12:00", v => {
        this.range.start = v.slice(0, 10);
        if (this.range.end < this.range.start) this.range.end = this.range.start;
        this.refreshBody();
      });
      UI.$("#rEnd").onclick = () => UI.datePicker(this.range.end + " 23:59", v => {
        this.range.end = v.slice(0, 10);
        if (this.range.end < this.range.start) this.range.start = this.range.end;
        this.refreshBody();
      });
    }
  },

  renderBody() {
    const host = UI.$("#rpBody");
    if (!host) return;
    const R = this.resolve();
    const t = this.type;
    const cur = Store.s.settings.currency;
    // 一次取回区间记录，后续统计全部基于同一集合派生（避免重复扫全表）
    const all = Store.rangeRecords(R.start, R.end);
    let inSum = 0, outSum = 0;
    const catMap = new Map(), daySet = new Set(), recsDaySet = new Set();
    const recs = [];
    for (const r of all) {
      const d = r.date.slice(0, 10);
      daySet.add(d);
      if (r.type === "income") inSum += r.amount;
      else if (r.type === "expense") outSum += r.amount;
      if (r.type !== t) continue;
      recs.push(r);
      recsDaySet.add(d);
      const c = Store.category(r.categoryId) || { id: "__uncat", name: "未分类", icon: "❓", color: "#94A3B8" };
      if (!catMap.has(c.id)) catMap.set(c.id, { cat: c, amount: 0, count: 0 });
      const e = catMap.get(c.id); e.amount += r.amount; e.count++;
    }
    const sum = { in: Math.round(inSum * 100) / 100, out: Math.round(outSum * 100) / 100, balance: Math.round((inSum - outSum) * 100) / 100 };
    const entries = [...catMap.values()].map(e => ({ ...e, amount: Math.round(e.amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);
    const totalSel = t === "expense" ? sum.out : sum.in;
    const typeColor = this._themeColor(t === "income" ? "--income" : "--expense", t === "income" ? "#2BB673" : "#FF5E3A");
    const typeRgb = this._hexToRgb(typeColor);
    const focusM = this._focusMonth(R, all);
    const bookRecs = Store.bookRecords();
    const monthSums = this._monthSummaries(bookRecs);

    /* KPI */
    const maxOne = recs.length ? Math.max(...recs.map(r => r.amount)) : 0;
    const dayCount = daySet.size;
    // 区间天数（全部模式：第一笔到今天，而非哨兵 0000~9999）
    const spanS = R.spanStart || R.start, spanE = R.spanEnd || R.end;
    // 用 UTC 零点相减：原写法 de 用 23:59:59 会被 Math.round 进位，导致每个月都多算 1 天；
    // UTC 也规避了夏令时/时区导致的 23/25 小时误差。
    const ds = Date.parse(spanS + "T00:00:00Z"), de = Date.parse(spanE + "T00:00:00Z");
    const spanDays = Math.max(1, Math.round((de - ds) / 86400000) + 1);

    let html =
      '<div class="rp-kpis">' +
        kpi("总" + (t === "expense" ? "支出" : "收入"), cur + fmt.money(totalSel)) +
        kpi("最高单笔", cur + fmt.money(maxOne)) +
        '<div class="rp-kpi rp-kpi-combo">' +
          '<div class="kc-row"><span class="kc-k">笔数</span><span class="kc-v">' + recs.length + "</span></div>" +
          '<div class="kc-row"><span class="kc-k">天数</span><span class="kc-v"><span id="kpiDays" style="cursor:pointer">' + dayCount + "/" + spanDays + "</span></span></div>" +
        "</div>" +
      "</div>";

    /* 消费脉冲 */
    const pulse = this._pulseSeries(t, bookRecs);
    this._pulseData = pulse;
    html += this._pulseCard(t, pulse, typeColor);

    /* 消费热力日历（近 30 天） */
    html += this._heatCalendarCard(t, typeRgb, bookRecs);

    /* 近 12 个月热力图 */
    html += this._yearHeatCard(t, typeRgb, cur, bookRecs);

    /* 分类排行 */
    const maxAmt = entries.length ? entries[0].amount : 0;
    const barPct = amt => (maxAmt > 0 ? Math.max(4, Math.round(amt / maxAmt * 100)) : 4);
    html +=
      '<div class="sec-title ins-sec"><span>分类排行</span><small>' + entries.length + ' 个分类</small></div>' +
      '<div class="card ins-rank-card">' +
      (entries.length ? entries.slice(0, 12).map((e, i) => {
        const safe = this._safeColor(e.cat.color);
        return '<div class="rank-row"><span class="rk">' + (i + 1) + '</span>' +
          '<span class="rk-ic" style="background:' + this._tint(safe, .15) + '">' + UI.catIcon(e.cat, "rk-ico") + "</span>" +
          '<span class="rn">' + UI.escape(e.cat.name) + "</span>" +
          '<span class="bar-zone"><i class="bar" style="width:' + barPct(e.amount) + '%;background:linear-gradient(90deg,' + safe + ',' + this._tint(safe, .45) + ')"></i></span>' +
          '<span class="amt">' + cur + fmt.money(e.amount) + "</span></div>";
      }).join("") : '<div style="text-align:center;color:var(--text-3);padding:16px 0">暂无数据</div>') +
      "</div>";

    /* 近 6 个月趋势（柱状图，位于分类排行之后） */
    html += this._trendCard(focusM, monthSums);

    /* 数据小结（6 张洞察卡） */
    html += '<div class="sec-title ins-sec"><span>数据小结</span><small>' + (t === "expense" ? "支出" : "收入") + "观察</small></div>" +
      this._storiesHtml(R, t, cur, recs, entries, recsDaySet, totalSel, bookRecs, monthSums);

    host.innerHTML = html;

    // 记账天数点击：显示记账天数与总天数的起止时间
    const daysEl = UI.$("#kpiDays");
    if (daysEl) daysEl.onclick = () => {
      const sd = this.range.mode === "all"
        ? (R.spanStart || R.start) : R.start;
      const ed = this.range.mode === "all"
        ? (R.spanEnd || fmt.YMD(new Date())) : R.end;
      UI.sheet({ title: "记账天数说明", subLevel: 1 }).body.innerHTML =
        '<div class="days-note">' +
        '<div class="dn-row"><span class="dn-k">记账天数</span><span class="dn-v">' + dayCount + ' 天</span></div>' +
        '<div class="dn-row"><span class="dn-k">　└ 从</span><span class="dn-v">' + (daySet.size ? [...daySet].sort()[0] : R.start) + '</span></div>' +
        '<div class="dn-row"><span class="dn-k">　└ 到</span><span class="dn-v">' + (daySet.size ? [...daySet].sort().pop() : R.end) + '</span></div>' +
        '<div class="dn-row"><span class="dn-k">总天数</span><span class="dn-v">' + spanDays + ' 天</span></div>' +
        '<div class="dn-row"><span class="dn-k">　└ 从</span><span class="dn-v">' + sd + '</span></div>' +
        '<div class="dn-row"><span class="dn-k">　└ 到</span><span class="dn-v">' + ed + '</span></div>' +
        '<div class="dn-tip">记账天数 = 该期间内有账单的天数（含转账）；总天数 = 该期间的总天数；笔数仅统计当前分析的收支类型</div>' +
        '</div>';
    };

    // 月历热力格点击：查看该日汇总
    const hmHost = UI.$("#rpHeat");
    if (hmHost) hmHost.onclick = e => {
      const cell = e.target && e.target.closest ? e.target.closest(".hm-cell") : null;
      if (!cell || !cell.dataset.hm) return;
      if (!cell.dataset.amt) {
        UI.toast(this._dateLabel(cell.dataset.hm) + " 暂无" + (t === "expense" ? "支出" : "收入"));
        return;
      }
      this._dayDetail(cell.dataset.hm, cell.dataset.amt, cell.dataset.cnt, t);
    };

    // 近 12 个月热力格：悬停提示 + 点击查看当日
    const ygrid = UI.$("#rpYearGrid");
    if (ygrid) {
      const tip = UI.$("#yearHeatTip");
      const defTip = this._yearDefTip || "";
      ygrid.onpointerover = e => {
        const cell = e.target && e.target.closest ? e.target.closest(".ycell") : null;
        if (!cell || !tip || cell.dataset.in !== "1") return;
        tip.textContent = cell.dataset.k + " · " + cur + (cell.dataset.amt || "0.00");
      };
      ygrid.onpointerleave = () => { if (tip) tip.textContent = defTip; };
      ygrid.onclick = e => {
        const cell = e.target && e.target.closest ? e.target.closest(".ycell") : null;
        if (!cell || cell.dataset.in !== "1") return;
        if (!cell.dataset.amt) {
          UI.toast(cell.dataset.k + " 暂无" + (t === "expense" ? "消费" : "收入"));
          return;
        }
        this._dayDetail(cell.dataset.k, cell.dataset.amt, cell.dataset.cnt, t);
      };
    }

    // 消费脉冲：绘制 + 切换 tab + 悬停提示
    this._bindPulse(t, typeColor, cur);
    UI.$$("#pulseTabs .ins-ptab").forEach(b => b.onclick = () => {
      if (this.pulseG === b.dataset.g) return;
      this.pulseG = b.dataset.g;
      this.refreshBody();
    });

    function kpi(k, v) {
      // 按可见文本长度自适应字号：大额数字不撑破四列网格
      const text = String(v).replace(/<[^>]*>/g, "");
      const len = text.length;
      const cls = len > 15 ? " len-xl" : len > 12 ? " len-l" : len > 9 ? " len-m" : "";
      return '<div class="rp-kpi"><div class="k">' + k + '</div><div class="v' + cls + '">' + v + "</div></div>";
    }
  },

  /* 焦点月份：按月=所选月；其它范围优先区间内最近有账单的月份 */
  _focusMonth(R, rangeRecs) {
    if (this.range.mode === "month") return R.start.slice(0, 7);
    const todayM = fmt.curMonth();
    if (R.start <= todayM + "-01" && R.end >= todayM + "-01") return todayM;
    let latest = "";
    for (const r of (rangeRecs || [])) {
      const m = r.date.slice(0, 7);
      if (m > latest && m <= todayM) latest = m;
    }
    if (latest) return latest;
    if (R.start > fmt.YMD(new Date())) return R.start.slice(0, 7);
    return R.end.slice(0, 7);
  },

  _themeColor(varName, fallback) {
    try {
      const v = (getComputedStyle(document.body).getPropertyValue(varName) || "").trim();
      if (/^#[0-9a-fA-F]{3,6}$/.test(v)) return v;
    } catch (e) { /* ignore */ }
    return fallback;
  },
  _hexToRgb(hex) {
    let h = String(hex || "").replace("#", "");
    if (h.length === 3) h = h.split("").map(x => x + x).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return "255,94,58";
    const n = parseInt(h, 16);
    return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
  },
  _tint(hex, a) {
    const rgb = this._hexToRgb(hex);
    return "rgba(" + rgb + "," + a + ")";
  },
  _safeColor(hex) {
    const s = String(hex || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "#FF7A2E";
  },

  /* 当前账本月度收支汇总：一次遍历供趋势、环比复用 */
  _monthSummaries(bookRecs) {
    const map = new Map();
    for (const r of bookRecs) {
      if (r.type !== "income" && r.type !== "expense") continue;
      const m = r.date.slice(0, 7);
      let e = map.get(m);
      if (!e) { e = { in: 0, out: 0 }; map.set(m, e); }
      if (r.type === "income") e.in += r.amount; else e.out += r.amount;
    }
    return map;
  },

  /* 近 6 个月趋势柱图（收入 / 支出） */
  _trendCard(focusM, monthSums) {
    const [ay, am] = focusM.split("-").map(Number);
    const cols = [];
    let mx = 1;
    for (let i = 5; i >= 0; i--) {
      const d = new Date(ay, am - 1 - i, 1);
      const m = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      const s = monthSums.get(m) || { in: 0, out: 0 };
      cols.push({ label: (d.getMonth() + 1) + "月", in: s.in, out: s.out });
      if (s.in > mx) mx = s.in;
      if (s.out > mx) mx = s.out;
    }
    return '<div class="sec-title ins-sec"><span>近 6 个月趋势</span><small>收入 / 支出</small></div>' +
      '<div class="card ins-trend">' +
      '<div class="ins-cols">' + cols.map(c =>
        '<div class="ins-col"><div class="ins-bars">' +
          '<div class="ins-bar inc" style="height:' + (c.in > 0 ? Math.max(2, c.in / mx * 100).toFixed(1) : 0) + '%"></div>' +
          '<div class="ins-bar exp" style="height:' + (c.out > 0 ? Math.max(2, c.out / mx * 100).toFixed(1) : 0) + '%"></div>' +
        '</div><div class="ins-tl">' + c.label + "</div></div>"
      ).join("") + "</div>" +
      '<div class="ins-legend"><span><i class="inc"></i>收入</span><span><i class="exp"></i>支出</span></div>' +
      "</div>";
  },

  /* 消费脉冲数据：按日=最近 60 日 / 按星期=最近 8 星期 / 按月=最近 6 个月 */
  _pulseSeries(t, bookRecs) {
    const now = new Date();
    const pad2 = n => String(n).padStart(2, "0");
    const utc = ymd => Date.parse(ymd + "T00:00:00Z");
    const todayStr = fmt.YMD(now);
    const todayMs = utc(todayStr);
    const recs = bookRecs.filter(r => r.type === t);
    const arr = [];
    if (this.pulseG === "week") {
      // 最近 8 星期（本周一为最后一格；周一~周日为一周）
      const dow = (now.getDay() + 6) % 7;
      const monStr = fmt.YMD(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow));
      const monMs = utc(monStr);
      const startMs = monMs - 7 * 7 * 86400000;
      for (let i = 0; i < 8; i++) {
        const sMs = startMs + i * 7 * 86400000;
        const sd = new Date(sMs), ed = new Date(sMs + 6 * 86400000);
        const label = (sd.getUTCMonth() + 1) + "/" + sd.getUTCDate();
        const tip = (sd.getUTCMonth() + 1) + "/" + sd.getUTCDate() + "~" + (ed.getUTCMonth() + 1) + "/" + ed.getUTCDate();
        arr.push({ label: label, tip: tip, v: 0, cnt: 0 });
      }
      for (const r of recs) {
        const rMs = utc(r.date.slice(0, 10));
        if (!isFinite(rMs)) continue;
        const diff = Math.floor((rMs - startMs) / 86400000);
        if (diff < 0 || diff >= 56) continue;
        const idx = Math.floor(diff / 7);
        arr[idx].v += r.amount; arr[idx].cnt++;
      }
      return arr;
    }
    if (this.pulseG === "month") {
      // 最近 6 个月（含本月）
      const idxMap = new Map();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const mkey = d.getFullYear() + "-" + pad2(d.getMonth() + 1);
        arr.push({ label: (d.getMonth() + 1) + "月", tip: d.getFullYear() + "年" + (d.getMonth() + 1) + "月", v: 0, cnt: 0 });
        idxMap.set(mkey, arr.length - 1);
      }
      for (const r of recs) {
        const idx = idxMap.get(r.date.slice(0, 7));
        if (idx == null) continue;
        arr[idx].v += r.amount; arr[idx].cnt++;
      }
      return arr;
    }
    // 按日：最近 60 日（含今天）
    const startMs = todayMs - 59 * 86400000;
    for (let i = 0; i < 60; i++) {
      const d = new Date(startMs + i * 86400000);
      const label = (d.getUTCMonth() + 1) + "/" + d.getUTCDate();
      const tip = (d.getUTCMonth() + 1) + "月" + d.getUTCDate() + "日";
      arr.push({ label: label, tip: tip, v: 0, cnt: 0 });
    }
    for (const r of recs) {
      const rMs = utc(r.date.slice(0, 10));
      if (!isFinite(rMs)) continue;
      const idx = Math.round((rMs - startMs) / 86400000);
      if (idx < 0 || idx >= 60) continue;
      arr[idx].v += r.amount; arr[idx].cnt++;
    }
    return arr;
  },

  _pulseCard(t, data, color) {
    let peakIdx = 0;
    for (let i = 1; i < data.length; i++) if (data[i].v > data[peakIdx].v) peakIdx = i;
    const mx = data.length ? data[peakIdx].v : 0;
    const active = data.filter(x => x.v > 0).length;
    const word = t === "income" ? "收入" : "消费";
    const meta = this.pulseG === "week"
      ? { unit: "周", period: "最近 8 周" }
      : this.pulseG === "month"
        ? { unit: "个月", period: "最近 6 个月" }
        : { unit: "天", period: "最近 60 天" };
    const tabs = [["day", "按日"], ["week", "按星期"], ["month", "按月"]].map(([g, l]) =>
      '<button class="ins-ptab' + (this.pulseG === g ? " on" : "") + '" data-g="' + g + '">' + l + "</button>").join("");
    const peakTxt = fmt.money(mx);
    return '<div class="sec-title ins-sec"><span>' + (t === "income" ? "收入脉冲" : "消费脉冲") + '</span><small>' + meta.period + '</small></div>' +
      '<div class="card ins-pulse-card">' +
        '<div class="ins-pulse-head"><span class="ins-pulse-pl">峰值 ' + Store.s.settings.currency + peakTxt + "</span>" +
        '<div class="ins-pulse-tabs" id="pulseTabs">' + tabs + "</div></div>" +
        '<div class="ins-pulse-wrap" style="--pulse-color:' + color + '">' +
          '<canvas id="pulseCanvas" class="chart" data-h="136"></canvas>' +
          '<div class="ins-pulse-tip" id="pulseTip"></div>' +
        "</div>" +
        '<div class="ins-pulse-foot"><span>' + active + " " + meta.unit + "有" + word + "</span>" +
        "<span>" + (mx > 0 ? "峰值在 " + UI.escape(data[peakIdx].tip || data[peakIdx].label) : "暂无" + word) + "</span></div>" +
      "</div>";
  },

  _bindPulse(t, color, cur) {
    const canvas = UI.$("#pulseCanvas");
    const data = this._pulseData || [];
    if (!canvas) return;
    const g = Charts.pulse(canvas, data, color);
    const tip = UI.$("#pulseTip");
    if (canvas.addEventListener) {
      canvas.addEventListener("pointermove", e => {
        if (!g || !data.length || !tip) return;
        const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0 };
        let idx = Math.floor(((e.clientX || 0) - rect.left - g.padL) / (g.step || 1));
        if (idx < 0) idx = 0;
        if (idx >= data.length) idx = data.length - 1;
        const d = data[idx];
        tip.innerHTML = UI.escape(d.tip || d.label) + " · <b>" + cur + fmt.money(d.v) + "</b>";
        tip.style.left = g.xs[idx] + "px";
        tip.style.top = (g.by - g.hs[idx] - 4) + "px";
        tip.style.opacity = 1;
      });
      canvas.addEventListener("pointerleave", () => { if (tip) tip.style.opacity = 0; });
    }
  },

  /* 消费热力日历（近 30 天，7 列日历格） */
  _heatCalendarCard(t, rgb, bookRecs) {
    const now = new Date();
    const todayStr = fmt.YMD(now);
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    const startStr = fmt.YMD(startDate);
    const daily = new Map();
    for (const r of bookRecs) {
      if (r.type !== t) continue;
      const k = r.date.slice(0, 10);
      if (k < startStr || k > todayStr) continue;
      const e = daily.get(k);
      if (e) { e.amount += r.amount; e.count++; }
      else daily.set(k, { amount: r.amount, count: 1 });
    }
    let max = 0;
    for (const e of daily.values()) if (e.amount > max) max = e.amount;
    const lvOf = v => {
      if (!(v > 0) || !(max > 0)) return 0;
      return Math.min(5, Math.max(1, Math.ceil(Math.pow(v / max, .6) * 5)));
    };
    const first = startDate.getDay();
    let cells = "";
    for (let i = 0; i < first; i++) cells += '<div class="hm-cell blank"></div>';
    for (let i = 0; i < 30; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29 + i);
      const key = fmt.YMD(d);
      const label = (d.getMonth() + 1) + "/" + d.getDate();
      const e = daily.get(key);
      const lv = e ? lvOf(e.amount) : 0;
      cells += '<div class="hm-cell' + (lv ? " l" + lv : "") + (key === todayStr ? " today" : "") + '" data-hm="' + key + '"' +
        (e ? ' data-amt="' + fmt.money(e.amount) + '" data-cnt="' + e.count + '"' : "") + ">" +
        '<span class="hm-d">' + label + "</span>" +
        (e ? '<span class="hm-v">' + this._hmCompact(e.amount) + "</span>" : "") + "</div>";
    }
    const title = t === "income" ? "收入热力日历" : "消费热力日历";
    const hint = t === "income" ? "颜色越深，当天收入越多" : "颜色越深，当天支出越多";
    const short = s => (+s.slice(5, 7)) + "/" + (+s.slice(8, 10));
    return '<div class="sec-title ins-sec"><span>' + title + '</span><small>近 30 天 · ' + short(startStr) + "~" + short(todayStr) + '</small></div>' +
      '<div class="card hm-card" style="--hm-rgb:' + rgb + '">' +
        '<div class="hm-wrap" id="rpHeat">' +
          '<div class="hm-week"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div>' +
          '<div class="hm-grid">' + cells + "</div>" +
          '<div class="hm-legend"><span>少</span><i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><i class="l5"></i><span>多</span></div>' +
        "</div>" +
        '<div class="hm-hint">' + hint + "</div>" +
      "</div>";
  },

  /* 近 12 个月热力图（GitHub 周格风格，7 行 × 周列，滚动 365 天） */
  _yearHeatCard(t, rgb, cur, bookRecs) {
    const now = new Date();
    const pad2 = n => String(n).padStart(2, "0");
    const todayStr = fmt.YMD(now);
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 364);
    const startStr = fmt.YMD(startDate);
    const utc = s => Date.parse(s + "T00:00:00Z");
    const startMs = utc(startStr), todayMs = utc(todayStr);
    const daily = new Map();
    for (const r of bookRecs) {
      if (r.type !== t) continue;
      const k = r.date.slice(0, 10);
      if (k < startStr || k > todayStr) continue;
      const e = daily.get(k);
      if (e) { e.amount += r.amount; e.count++; }
      else daily.set(k, { amount: r.amount, count: 1 });
    }
    let total = 0, active = 0, max = 0;
    for (const e of daily.values()) {
      total += e.amount;
      active++;
      if (e.amount > max) max = e.amount;
    }
    const lvOf = v => {
      if (!(v > 0) || !(max > 0)) return 0;
      return Math.min(4, Math.max(1, Math.ceil(Math.pow(v / max, .55) * 4)));
    };
    const startDow = new Date(startMs).getUTCDay();
    const gridStartMs = startMs - ((startDow + 6) % 7) * 86400000;
    const todayDow = new Date(todayMs).getUTCDay();
    const gridEndMs = todayMs + (6 - ((todayDow + 6) % 7)) * 86400000;
    const cols = Math.round((gridEndMs - gridStartMs) / 86400000 / 7) + 1;
    let cells = "";
    for (let i = 0; i < cols * 7; i++) {
      const ms = gridStartMs + i * 86400000;
      const d = new Date(ms);
      const k = d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
      const inRange = ms >= startMs && ms <= todayMs;
      const e = inRange ? daily.get(k) : null;
      const lv = e ? lvOf(e.amount) : 0;
      const cls = "ycell" + (lv ? " yl" + lv : "") + (inRange && k === todayStr ? " today" : "") + (inRange ? "" : " out");
      cells += '<div class="' + cls + '" data-k="' + k + '" data-in="' + (inRange ? "1" : "0") + '"' +
        (e ? ' data-amt="' + fmt.money(e.amount) + '" data-cnt="' + e.count + '"' : "") +
        ' title="' + k + (e ? " · " + cur + fmt.money(e.amount) : "") + '"></div>';
    }
    let mh = "";
    let cy = startDate.getFullYear(), cm = startDate.getMonth();
    const endY = now.getFullYear(), endM = now.getMonth();
    let mg = 0;
    while ((cy < endY || (cy === endY && cm <= endM)) && mg++ < 24) {
      const ms = Date.UTC(cy, cm, 1);
      if (ms >= startMs && ms <= todayMs) {
        const col = Math.floor((ms - gridStartMs) / 86400000 / 7);
        if (col / cols > .88) mh += '<span style="right:0">' + (cm + 1) + "月</span>";
        else mh += '<span style="left:' + (col / cols * 100).toFixed(2) + '%">' + (cm + 1) + "月</span>";
      }
      cm++; if (cm > 11) { cm = 0; cy++; }
    }
    const word = t === "income" ? "收入" : "消费";
    const def = "近 12 个月 " + cur + fmt.money(total) + " · " + active + " 天有" + word;
    this._yearDefTip = def;
    const shortY = s2 => String(s2.slice(2, 4)) + "/" + (+s2.slice(5, 7)) + "/" + (+s2.slice(8, 10));
    return '<div class="sec-title ins-sec"><span>近 12 个月热力图</span><small>' + shortY(startStr) + " ~ " + shortY(todayStr) + '</small></div>' +
      '<div class="card ins-year-card" style="--hm-rgb:' + rgb + '">' +
        '<div class="ins-year-months" id="yearMonths">' + mh + "</div>" +
        '<div class="ins-year-grid" id="rpYearGrid">' + cells + "</div>" +
        '<div class="ins-year-foot"><span id="yearHeatTip">' + def + "</span>" +
          '<span class="hm-legend" style="padding:0"><span>少</span><i></i><i class="yl1"></i><i class="yl2"></i><i class="yl3"></i><i class="yl4"></i><span>多</span></span>' +
        "</div>" +
      "</div>";
  },

  /* 数据小结：6 张洞察卡 */
  _storiesHtml(R, t, cur, recs, entries, recsDaySet, totalSel, bookRecs, monthSums) {
    const word = t === "expense" ? "支出" : "收入";
    const fmtDate = ymd => +ymd.slice(5, 7) + "月" + +ymd.slice(8, 10) + "日";
    // 1) 最大一笔
    let big = null;
    for (const r of recs) if (!big || r.amount > big.amount) big = r;
    const bigVal = big ? cur + fmt.money(big.amount) : "—";
    let bigSub = "该范围暂无" + word;
    if (big) {
      const bc = Store.category(big.categoryId) || { name: "未分类" };
      bigSub = (big.note || bc.name) + " · " + fmtDate(big.date.slice(0, 10));
    }
    // 2) 连续记账（当前账本，从今天往前数，今天未记时允许从昨天起算）
    const allDays = new Set(bookRecs.map(r => r.date.slice(0, 10)));
    let streak = 0;
    const d0 = new Date();
    for (let i = 0; i < 400; i++) {
      if (allDays.has(fmt.YMD(d0))) streak++;
      else if (i > 0) break;
      d0.setDate(d0.getDate() - 1);
    }
    // 3) 日均支出 / 日均收入
    const avg = recsDaySet.size ? totalSel / recsDaySet.size : 0;
    // 4) 环比：按月对比上月、按年对比上年、其它对比上一等长周期
    let prevSum = 0, prevName = "上期", prevTitle = "环比上期";
    const s = (this.range.mode === "all" && R.spanStart) ? R.spanStart : (this.range.mode === "all" ? R.spanEnd : R.start);
    const e = (this.range.mode === "all" && R.spanEnd) ? R.spanEnd : R.end;
    if (this.range.mode === "month") {
      const [Y, M] = R.start.slice(0, 7).split("-").map(Number);
      const pd = new Date(Y, M - 2, 1);
      const pm = pd.getFullYear() + "-" + String(pd.getMonth() + 1).padStart(2, "0");
      const ps = monthSums.get(pm) || { in: 0, out: 0 };
      prevSum = Math.round((t === "expense" ? ps.out : ps.in) * 100) / 100;
      prevName = "上月"; prevTitle = "环比上月";
    } else if (this.range.mode === "year") {
      const py = +String(R.start.slice(0, 4)) - 1;
      const prefix = py + "-";
      let s2 = 0;
      for (const [mk, ms2] of monthSums) {
        if (mk.indexOf(prefix) === 0) s2 += t === "expense" ? ms2.out : ms2.in;
      }
      prevSum = Math.round(s2 * 100) / 100;
      prevName = "上年"; prevTitle = "环比上年";
    } else {
      const startMs = Date.parse(s + "T00:00:00Z"), endMs = Date.parse(e + "T00:00:00Z");
      const len = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
      const fmtUTC = ms => {
        const d = new Date(ms);
        return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
      };
      const ep = fmtUTC(endMs - len * 86400000), sp = fmtUTC(startMs - len * 86400000);
      let s2 = 0;
      for (const r of bookRecs) {
        if (r.type !== t) continue;
        const d = r.date.slice(0, 10);
        if (d >= sp && d <= ep) s2 += r.amount;
      }
      prevSum = Math.round(s2 * 100) / 100;
    }
    let deltaVal = "—", deltaSub = prevName + "暂无数据";
    if (prevSum > 0) {
      const delta = (totalSel - prevSum) / prevSum * 100;
      deltaVal = (delta > 0 ? "+" : "") + delta.toFixed(0) + "%";
      deltaSub = prevName + word + " " + cur + fmt.money(prevSum);
    }
    // 5) 最常分类
    const top = entries.length ? entries[0] : null;
    const topVal = top ? top.cat.name : "—";
    const topSub = top && totalSel > 0 ? "占" + word + " " + (top.amount / totalSel * 100).toFixed(0) + "%" : "暂无数据";
    // 6) 累计账单
    const monthSet = new Set(bookRecs.map(r => r.date.slice(0, 7)));
    const cards = [
      ["最大一笔", bigVal, bigSub],
      ["连续记账", streak + " 天", "每天记一笔，持续积累"],
      ["日均" + word, cur + fmt.money(avg), recsDaySet.size + " 天有" + word],
      [prevTitle, deltaVal, deltaSub],
      [(t === "expense" ? "最常支出分类" : "最常收入分类"), topVal, topSub],
      ["累计账单", String(bookRecs.length), "共 " + monthSet.size + " 个记账月"]
    ];
    return '<div class="ins-stories">' + cards.map(c =>
      '<div class="card ins-story"><div class="ins-story-k">' + UI.escape(c[0]) + "</div>" +
      '<div class="ins-story-v">' + UI.escape(c[1]) + "</div>" +
      '<div class="ins-story-d">' + UI.escape(c[2]) + "</div></div>"
    ).join("") + "</div>";
  },

  _dateLabel(key) {
    const parts = String(key).split("-");
    return parts.length === 3
      ? parts[0] + "年" + (+parts[1]) + "月" + (+parts[2]) + "日"
      : parts[0] + "年" + (+parts[1]) + "月";
  },

  _dayDetail(key, amt, cnt, t) {
    const cur = Store.s.settings.currency;
    UI.sheet({ title: this._dateLabel(key), subLevel: 1 }).body.innerHTML =
      '<div class="days-note">' +
      '<div class="dn-row"><span class="dn-k">' + (t === "expense" ? "支出" : "收入") + '金额</span><span class="dn-v">' + cur + UI.escape(String(amt)) + "</span></div>" +
      '<div class="dn-row"><span class="dn-k">笔数</span><span class="dn-v">' + (+cnt || 0) + " 笔</span></div>" +
      "</div>";
  },

  _hmCompact(v) {
    if (v >= 100000000) return (v / 100000000).toFixed(1).replace(/\.0$/, "") + "亿";
    if (v >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, "") + "万";
    if (v >= 1000) return String(Math.round(v));
    return String(Math.round(v * 100) / 100);
  }
};
