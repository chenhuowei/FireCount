/* ============================================================
 * 无依赖 Canvas 图表：环形饼图 / 双折线 / 进度环（报表证据：report_linechart_layout + 饼图）
 * ============================================================ */
"use strict";

const Charts = {
  setup(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 300;
    const h = canvas.dataset.h ? +canvas.dataset.h : (canvas.clientHeight || 220);
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  },

  /* 环形饼图 entries: [{label, value, color}] */
  pie(canvas, entries) {
    const { ctx, w, h } = this.setup(canvas);
    ctx.clearRect(0, 0, w, h);
    const total = entries.reduce((s, e) => s + e.value, 0);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 8, r = R * 0.62;
    if (!total) {
      ctx.beginPath(); ctx.arc(cx, cy, (R + r) / 2, 0, Math.PI * 2);
      ctx.lineWidth = R - r; ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--line") || "#EEF0F3";
      ctx.stroke();
      ctx.fillStyle = "#9CA3AF"; ctx.font = "13px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("暂无数据", cx, cy + 4);
      return;
    }
    let a = -Math.PI / 2;
    for (const e of entries) {
      const ang = e.value / total * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, a, a + ang);
      ctx.arc(cx, cy, r, a + ang, a, true);
      ctx.closePath();
      ctx.fillStyle = e.color; ctx.fill();
      if (e.value / total > 0.04) {
        const mid = a + ang / 2, lr = (R + r) / 2;
        ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(Math.round(e.value / total * 100) + "%", cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr);
      }
      a += ang;
    }
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--text-1") || "#222";
    ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(fmt.money(total), cx, cy - 8);
    ctx.fillStyle = "#9CA3AF"; ctx.font = "11px sans-serif";
    ctx.fillText(canvas.dataset.center || "合计", cx, cy + 11);
  },

  /* 双折线图 series: [{name,color,values[]}], labels: [] */
  line(canvas, labels, series) {
    const { ctx, w, h } = this.setup(canvas);
    ctx.clearRect(0, 0, w, h);
    const padL = 8, padR = 8, padT = 14, padB = 22;
    const iw = w - padL - padR, ih = h - padT - padB;
    const all = []; for (const s of series) for (const v of s.values) all.push(v);
    const max = Math.max(...all, 1) * 1.12;
    const x = i => padL + (labels.length === 1 ? iw / 2 : iw * i / (labels.length - 1));
    const y = v => padT + ih * (1 - v / max);
    const css = v => getComputedStyle(document.body).getPropertyValue(v).trim() || "#9CA3AF";
    // 网格
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 1;
    for (let g = 0; g <= 3; g++) {
      const gy = padT + ih * g / 3;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
    }
    // x 轴标签
    ctx.fillStyle = css("--text-3"); ctx.font = "11px sans-serif"; ctx.textAlign = "center";
    labels.forEach((l, i) => ctx.fillText(l, x(i), h - 7));
    for (const s of series) {
      // 折线
      ctx.beginPath();
      s.values.forEach((v, i) => i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)));
      ctx.strokeStyle = s.color; ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
      // 面积
      const grad = ctx.createLinearGradient(0, padT, 0, padT + ih);
      grad.addColorStop(0, s.color + "33"); grad.addColorStop(1, s.color + "05");
      ctx.lineTo(x(s.values.length - 1), padT + ih); ctx.lineTo(x(0), padT + ih); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
      // 点
      s.values.forEach((v, i) => {
        ctx.beginPath(); ctx.arc(x(i), y(v), 3, 0, Math.PI * 2);
        ctx.fillStyle = "#fff"; ctx.fill();
        ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.stroke();
      });
    }
  },

  /* 预算进度环（budget_v3 环形证据；percent 0~n，>1 超支） */
  ring(canvas, percent, centerTop, centerSub, over) {
    const { ctx, w, h } = this.setup(canvas);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 6, lw = 9;
    const css = v => getComputedStyle(document.body).getPropertyValue(v).trim() || "#EEF0F3";
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.lineWidth = lw; ctx.strokeStyle = css("--line"); ctx.stroke();
    const p = Math.min(percent, 1);
    const color = over ? "#E5484D" : getComputedStyle(document.body).getPropertyValue("--brand").trim() || "#FF7A2E";
    if (p > 0.005) {
      ctx.beginPath();
      ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.strokeStyle = color; ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = over ? "#E5484D" : css("--text-1");
    ctx.font = "bold 17px sans-serif"; ctx.textBaseline = "alphabetic";
    ctx.fillText(centerTop, cx, cy + 2);
    ctx.fillStyle = css("--text-3"); ctx.font = "10px sans-serif";
    ctx.fillText(centerSub, cx, cy + 18);
  },

  _hexA(hex, a) {
    let h = String(hex || "").trim().replace("#", "");
    if (h.length === 3) h = h.split("").map(x => x + x).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return "rgba(255,94,58," + a + ")";
    const n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  },

  /* 消费脉冲：心电式波形（data: [{label, v}]），返回几何供悬停定位 */
  pulse(canvas, data, color) {
    const { ctx, w, h } = this.setup(canvas);
    ctx.clearRect(0, 0, w, h);
    const list = data || [], n = list.length;
    const geom = { xs: [], hs: [], by: h - 22, step: 0, padL: 8, n: n };
    if (!n) return geom;
    const padL = 8, padR = 8, padT = 16, padB = 22;
    const by = h - padB, plotW = w - padL - padR, step = plotW / n;
    const mx = Math.max(1, ...list.map(x => x.v));
    const amp = Math.max(1, by - padT);
    const xs = [], hs = [];
    for (let i = 0; i < n; i++) {
      xs.push(padL + step * (i + .5));
      hs.push(Math.pow(list[i].v / mx, .72) * amp);
    }
    geom.xs = xs; geom.hs = hs; geom.by = by; geom.step = step; geom.padL = padL;

    // 基线
    ctx.save();
    if (ctx.setLineDash) ctx.setLineDash([2, 5]);
    ctx.strokeStyle = "rgba(148,163,184,.32)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, by); ctx.lineTo(w - padR, by); ctx.stroke();
    ctx.restore();

    // 心电式脉冲波形
    const q = Math.min(step * .42, 26);
    const pts = [];
    let any = false;
    for (let i = 0; i < n; i++) {
      const cx = xs[i], hh = hs[i];
      if (!(list[i].v > 0)) { pts.push([cx, by]); continue; }
      any = true;
      pts.push([cx - q, by]);
      pts.push([cx - q * .42, by - 3]);
      pts.push([cx - q * .14, by - hh * .16]);
      pts.push([cx, by - hh]);
      pts.push([cx + q * .14, by - hh * .16]);
      pts.push([cx + q * .42, by + Math.min(7, hh * .12)]);
      pts.push([cx + q, by]);
    }
    if (any) {
      // 渐变色填充
      ctx.beginPath();
      ctx.moveTo(padL, by);
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.lineTo(w - padR, by);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padT, 0, by);
      grad.addColorStop(0, this._hexA(color, .28));
      grad.addColorStop(1, this._hexA(color, .015));
      ctx.fillStyle = grad; ctx.fill();

      // 波形描边 + 发光
      ctx.beginPath();
      ctx.moveTo(padL, by);
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.strokeStyle = color; ctx.lineWidth = 1.8;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.shadowBlur = 10; ctx.shadowColor = color;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 活跃点
      for (let i = 0; i < n; i++) {
        if (!(list[i].v > 0)) continue;
        const cy = by - hs[i];
        ctx.beginPath();
        ctx.arc(xs[i], cy, list[i].v >= mx ? 3.1 : 2, 0, Math.PI * 2);
        ctx.fillStyle = list[i].v >= mx ? "#fff" : color;
        ctx.shadowBlur = list[i].v >= mx ? 14 : 7; ctx.shadowColor = color;
        ctx.fill(); ctx.shadowBlur = 0;
      }
    }

    // x 轴标签：首 / 中 / 尾
    ctx.fillStyle = "rgba(139,150,187,.9)";
    ctx.font = "9px sans-serif";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left"; ctx.fillText(list[0].label, padL, h - 6);
    ctx.textAlign = "right"; ctx.fillText(list[n - 1].label, w - padR, h - 6);
    if (n > 6) {
      const k = Math.floor(n / 2);
      ctx.textAlign = "center"; ctx.fillText(list[k].label, xs[k], h - 6);
    }
    return geom;
  }
};
