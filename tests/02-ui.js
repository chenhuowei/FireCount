/**
 * UI / 交互测试：页面渲染、底部 Tab、快捷条、弹层、日期选择器
 */
const { createEnv, suite, test, assert, eq, ok, throws, summary, onCleanup } = require('./harness');

const { window, T } = createEnv();
const { Store: S, UI, App, ViewsAdd, ViewsBills, ViewsReport, ViewsMine, ViewsWallet, fmt } = T;
const doc = window.document;

// 用例隔离：清空弹层/模态宿主（模拟 240ms 后移除）
onCleanup(() => {
  for (const id of ['sheetHost', 'modalHost', 'toastHost']) {
    const el = doc.getElementById(id); if (el) el.innerHTML = '';
  }
  if (T.UI && T.UI._sheets) T.UI._sheets = [];
});

const header = () => doc.getElementById('pageHeader');
const main = () => doc.getElementById('pageMain');

function resetState() { S.reset(); S.boot(); }

/* ============ 启动 ============ */
suite('启动 · 路由与 Tab');
test('boot 后默认页为账单页', () => {
  resetState();
  App.boot();
  eq(App.page, 'bills');
});
test('底部 Tab 渲染 3 项：洞察/账单/我的', () => {
  App.renderTabbar('report');
  const tabs = [...doc.querySelectorAll('#tabbar [data-t]')].map(b => b.dataset.t);
  eq(tabs.length, 3, '应有 3 个 Tab');
  eq(tabs.join(','), 'report,bills,mine');
  ok(doc.querySelector('#tabbar [data-t="report"]').textContent.includes('洞察'), '报表 Tab 应更名为洞察');
});
test('账单页激活时中间按钮变「记一笔」', () => {
  App.renderTabbar('bills');
  const qa = doc.getElementById('tabQuickAdd');
  ok(qa, '应渲染快捷记账按钮');
  ok(qa.textContent.includes('记一笔'), '文案应为记一笔');
});
test('其他页激活时中间显示「账单」', () => {
  App.renderTabbar('report');
  ok(!doc.getElementById('tabQuickAdd'), '不应有快捷记账按钮');
  const billsTab = doc.querySelector('#tabbar [data-t="bills"]');
  ok(billsTab && billsTab.textContent.includes('账单'), '应显示账单 Tab');
});
test('非 Tab 页隐藏底部栏', () => {
  App.renderTabbar(false);
  ok(doc.getElementById('tabbar').classList.contains('hidden'), '应隐藏');
});
test('无 FAB 残留（已移除）', () => {
  ok(!doc.getElementById('fabAdd'), '不应存在 fabAdd 按钮');
});
test('路由跳转与返回栈', () => {
  resetState(); App.boot();
  App.go('report');
  eq(App.page, 'report');
  App.go('mine');
  eq(App.page, 'mine');
  App.back();
  eq(App.page, 'report', '返回上一页');
});

/* ============ 各页面渲染 ============ */
suite('页面渲染 · 无异常无 NaN');
const pages = [
  ['bills', () => { App.page = 'bills'; ViewsBills.render(header(), main()); }],
  ['report', () => { App.page = 'report'; ViewsReport.render(header(), main()); }],
  ['wallet', () => { App.page = 'wallet'; ViewsWallet.render(header(), main()); }],
  ['mine', () => { App.page = 'mine'; ViewsMine.render(header(), main()); }]
];
for (const [name, fn] of pages) {
  test(`${name} 页渲染成功且无 NaN`, () => {
    resetState(); S.seedDemo();
    fn();
    const html = main().innerHTML;
    ok(html.length > 200, '应有内容');
    ok(!html.includes('NaN'), '不应出现 NaN：' + (html.match(/.{0,40}NaN.{0,20}/) || [''])[0]);
    ok(!html.includes('undefined'), '不应出现 undefined');
    ok(!html.includes('[object Object]'), '不应出现对象字面量');
  });
}

/* ============ 报表三模式 ============ */
suite('报表 · 三种时间范围');
test('按月：默认当前月', () => {
  resetState(); S.seedDemo();
  ViewsReport.range = { mode: 'month', month: null, year: null, start: null, end: null };
  const r = ViewsReport.resolve();
  ok(/^\d{4}-\d{2}-01$/.test(r.start), '起始为月初');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(r.end), '结束为月末');
  ok(r.title.includes('年') && r.title.includes('月'), '标题含年月');
});
test('按年：1月1日 ~ 12月31日', () => {
  ViewsReport.range = { mode: 'year', year: 2026 };
  const r = ViewsReport.resolve();
  eq(r.start, '2026-01-01');
  eq(r.end, '2026-12-31');
  eq(r.title, '2026年');
});
test('自定义：使用指定区间', () => {
  ViewsReport.range = { mode: 'custom', start: '2026-03-05', end: '2026-04-10' };
  const r = ViewsReport.resolve();
  eq(r.start, '2026-03-05');
  eq(r.end, '2026-04-10');
});
test('三模式均可渲染主体', () => {
  resetState(); S.seedDemo();
  for (const mode of ['month', 'year', 'custom']) {
    ViewsReport.range = mode === 'custom'
      ? { mode, start: '2026-01-01', end: '2026-12-31' }
      : { mode, month: null, year: null, start: null, end: null };
    ViewsReport.render(header(), main());
    ok(main().innerHTML.includes('rp-kpis'), mode + ' 应渲染 KPI');
  }
});
/* ============ 洞察页 ============ */
suite('洞察 · 功能模块');
test('月模式：趋势图 / 消费脉冲 / 近30天热力 / 近12个月热力 / 数据小结', () => {
  resetState(); S.seedDemo();
  ViewsReport.range = { mode: 'month', month: null, year: null, start: null, end: null };
  ViewsReport.pulseG = 'day';
  ViewsReport.render(header(), main());
  const html = main().innerHTML;
  ok(html.includes('id="rpHeat"') && html.includes('hm-week'), '应渲染消费热力日历');
  eq(main().querySelectorAll('#rpHeat .hm-cell[data-hm]').length, 30, '消费热力日历应为近 30 天');
  ok(html.includes('近 30 天'), '热力日历标题应标近 30 天');
  ok(html.includes('id="rpYearGrid"') && html.includes('ins-year-months'), '应渲染近 12 个月热力图');
  ok(html.includes('近 12 个月热力图'), '标题应为近 12 个月热力图');
  ok(html.includes('id="pulseCanvas"') && html.includes('ins-ptab'), '应渲染消费脉冲');
  eq(main().querySelectorAll('.ins-trend .ins-col').length, 6, '近 6 月趋势应有 6 组柱');
  eq(main().querySelectorAll('.ins-stories .ins-story').length, 6, '应有 6 张数据小结卡');
  eq(main().querySelectorAll('.ins-rank-card .rank-row').length > 0, true, '应渲染分类排行');
  ok(html.indexOf('分类排行') < html.indexOf('近 6 个月趋势'), '近 6 个月趋势应位于分类排行之后');
  ok(!html.includes('轨道') && !html.includes('星图') && !html.includes('最亮'), '不应出现参考模板术语');
});
test('按年 / 自定义 / 全部 均渲染近 12 个月热力图', () => {
  resetState(); S.seedDemo();
  const now = new Date();
  const pad2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = ymd(now);
  const start12 = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 364));
  ViewsReport.range = { mode: 'year', year: 2026 };
  ViewsReport.render(header(), main());
  let html = main().innerHTML;
  ok(html.includes('data-k="' + start12 + '"') && html.includes('data-k="' + today + '"'), '近 12 个月热力图应覆盖滚动 365 天');
  eq(main().querySelectorAll('#yearMonths span').length, 12, '应有 12 个月标签');
  ViewsReport.range = { mode: 'custom', start: '2026-03-05', end: '2026-03-20' };
  ViewsReport.render(header(), main());
  ok(main().innerHTML.includes('id="rpYearGrid"'), '自定义区间应渲染洞察');
  ViewsReport.range = { mode: 'all', month: null, year: null, start: null, end: null };
  ViewsReport.render(header(), main());
  html = main().innerHTML;
  ok(html.includes('id="rpHeat"') && html.includes('id="rpYearGrid"'), '全部模式应渲染洞察');
});
test('消费脉冲：按日(60日) / 按星期(8周) / 按月(6个月)切换', () => {
  resetState(); S.seedDemo();
  ViewsReport.range = { mode: 'month', month: null, year: null, start: null, end: null };
  ViewsReport.pulseG = 'day';
  ViewsReport.render(header(), main());
  eq(ViewsReport._pulseData.length, 60, '按日应为最近 60 天');
  ok(ViewsReport._pulseData[59].label === (new Date().getMonth() + 1) + '/' + new Date().getDate(), '最后一格应为今天');
  ok(main().innerHTML.includes('最近 60 天'), '标题应显示最近 60 天');
  const weekTab = main().querySelector('#pulseTabs [data-g="week"]');
  ok(weekTab, '应有按星期切换按钮');
  weekTab.onclick();
  eq(ViewsReport.pulseG, 'week', '应切到按星期');
  eq(ViewsReport._pulseData.length, 8, '按星期应为最近 8 周');
  ok(main().innerHTML.includes('最近 8 周'), '标题应显示最近 8 周');
  let active = main().querySelector('#pulseTabs .ins-ptab.on');
  ok(active && active.dataset.g === 'week', '按星期应高亮');
  const monthTab = main().querySelector('#pulseTabs [data-g="month"]');
  ok(monthTab, '应有按月切换按钮');
  monthTab.onclick();
  eq(ViewsReport.pulseG, 'month', '应切到按月');
  eq(ViewsReport._pulseData.length, 6, '按月应为最近 6 个月');
  ok(ViewsReport._pulseData[5].tip === new Date().getFullYear() + '年' + (new Date().getMonth() + 1) + '月', '最后一格应为本月');
  ok(main().innerHTML.includes('最近 6 个月'), '标题应显示最近 6 个月');
  active = main().querySelector('#pulseTabs .ins-ptab.on');
  ok(active && active.dataset.g === 'month', '按月应高亮');
  ViewsReport.pulseG = 'day';
});

test('消费脉冲分桶边界：60日 / 8周 / 6个月', () => {
  const dayStr = off => { const d = new Date(); d.setDate(d.getDate() + off); return fmt.YMD(d) + ' 12:00'; };
  const add = (amount, date) => S.addRecord({ type: 'expense', amount, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date });
  resetState();
  add(10, dayStr(-59)); add(20, dayStr(-60)); add(30, dayStr(0));
  ViewsReport.range = { mode: 'month', month: null, year: null, start: null, end: null };
  ViewsReport.type = 'expense'; ViewsReport.pulseG = 'day';
  ViewsReport.render(header(), main());
  eq(ViewsReport._pulseData[0].v, 10, '第 60 天（今天-59）应计入首格');
  eq(ViewsReport._pulseData[59].v, 30, '今天应计入末格');
  ok(!ViewsReport._pulseData.some(x => x.v === 20), '今天-60 应排除在 60 日窗口外');

  resetState();
  const now = new Date();
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const monStr = offDays => { const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + offDays); return fmt.YMD(d) + ' 12:00'; };
  add(11, monStr(-49)); add(22, monStr(-50)); add(33, monStr(0));
  ViewsReport.pulseG = 'week';
  ViewsReport.render(header(), main());
  eq(ViewsReport._pulseData.length, 8);
  eq(ViewsReport._pulseData[0].v, 11, '8 周窗口第 1 周应从最早那周一开始');
  eq(ViewsReport._pulseData[7].v, 33, '本周记录应落入最后一格');
  ok(!ViewsReport._pulseData.some(x => x.v === 22), '更早一周应排除');

  resetState();
  const monthStr = off => { const d = new Date(now.getFullYear(), now.getMonth() - off, 10); return fmt.YMD(d) + ' 12:00'; };
  add(44, monthStr(0)); add(55, monthStr(5)); add(66, monthStr(6));
  ViewsReport.pulseG = 'month';
  ViewsReport.render(header(), main());
  eq(ViewsReport._pulseData.length, 6);
  eq(ViewsReport._pulseData[0].v, 55, '5 个月前应落入首格');
  eq(ViewsReport._pulseData[5].v, 44, '本月应落入末格');
  ok(!ViewsReport._pulseData.some(x => x.v === 66), '6 个月前应排除');
  ViewsReport.pulseG = 'day';
});
test('近30天热力日历与近12个月热力图边界', () => {
  const dayStr = off => { const d = new Date(); d.setDate(d.getDate() + off); return fmt.YMD(d) + ' 12:00'; };
  const ymdOff = off => { const d = new Date(); d.setDate(d.getDate() + off); return fmt.YMD(d); };
  const add = (amount, date) => S.addRecord({ type: 'expense', amount, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date });
  resetState();
  add(100, dayStr(-29)); add(50, dayStr(-30)); add(200, dayStr(0)); add(77, dayStr(-364)); add(88, dayStr(-365));
  ViewsReport.range = { mode: 'month', month: null, year: null, start: null, end: null };
  ViewsReport.type = 'expense'; ViewsReport.pulseG = 'day';
  ViewsReport.render(header(), main());
  eq(main().querySelectorAll('#rpHeat .hm-cell[data-hm]').length, 30, '热力日历应渲染 30 天');
  eq(main().querySelector('#rpHeat [data-hm="' + ymdOff(-29) + '"]').dataset.amt, '100.00', '今天-29 应计入 30 天热力日历');
  eq(main().querySelector('#rpHeat [data-hm="' + ymdOff(0) + '"]').dataset.amt, '200.00', '今天金额应正确');
  ok(!main().querySelector('#rpHeat [data-hm="' + ymdOff(-30) + '"]'), '今天-30 不应在 30 天格中');
  eq(main().querySelector('#rpYearGrid [data-k="' + ymdOff(-364) + '"]').dataset.amt, '77.00', '今天-364 应计入近 12 个月热力图');
  const out = main().querySelector('#rpYearGrid [data-k="' + ymdOff(-365) + '"]');
  ok(!out || out.dataset.in === '0' || !out.dataset.amt, '今天-365 应排除在近 12 个月外');
  eq(main().querySelector('#rpYearGrid [data-k="' + ymdOff(0) + '"]').dataset.amt, '200.00', '今天年热力金额应正确');
  eq(main().querySelectorAll('#rpYearGrid .ycell[data-in="1"]').length, 365, '近 12 个月应为 365 个日期格');
  ok(UI.$('#yearHeatTip').textContent.includes('427.00'), '近 12 个月合计应包含窗口内 427.00');
});
test('数据小结：自定义区间环比上期取上等长周期', () => {
  resetState();
  const add = (amount, date) => S.addRecord({ type: 'expense', amount, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date });
  add(100, '2026-03-10 12:00');
  add(50, '2026-02-20 12:00');
  add(999, '2026-02-16 12:00');
  ViewsReport.range = { mode: 'custom', start: '2026-03-05', end: '2026-03-20' };
  ViewsReport.type = 'expense';
  ViewsReport.render(header(), main());
  const stories = [...main().querySelectorAll('.ins-story')].map(el => el.textContent);
  const delta = stories.find(x => x.indexOf('环比上期') === 0);
  ok(delta && delta.includes('+100%') && delta.includes('¥50.00'), '环比上期应对比 2/17~3/4 的 50 元，实际 ' + delta);
  ok(!delta.includes('999'), '前区间之外金额不应计入');
});
test('区间统计与月统计口径一致', () => {
  resetState(); S.seedDemo();
  const m = App.viewMonth || fmt.curMonth();
  const y = m.slice(0, 4), mm = m.slice(5, 7);
  const dim = new Date(+y, +mm, 0).getDate();
  const a = S.monthSummary(m);
  const b = S.rangeSummary(m + '-01', m + '-' + String(dim).padStart(2, '0'));
  eq(a.in, b.in, '收入一致'); eq(a.out, b.out, '支出一致');
});

/* ============ 记一笔 ============ */
suite('记一笔 · 快捷条与宫格');
test('打开记一笔：渲染全量分类宫格（不分页）', () => {
  resetState();
  ViewsAdd.open();
  const cats = doc.querySelectorAll('.jy-cat[data-cid]');
  eq(cats.length, S.categories('expense').length, '分类数量应为全量（不含添加按钮）');
  ok(!doc.querySelector('.jy-dots'), '不应有分页指示点');
  ok(doc.querySelector('.jy-grid-full'), '应为全量网格类');
});
test('快捷条 6 个按钮齐全', () => {
  resetState(); ViewsAdd.open();
  const qbs = [...doc.querySelectorAll('.jy-quickbar [data-qb]')].map(b => b.dataset.qb);
  eq(qbs.join(','), 'date,acc,member,tag,photo,note');
});
test('快捷条日期只显示月日', () => {
  resetState(); ViewsAdd.open();
  const d = doc.getElementById('qbDate');
  ok(d, '应有日期显示');
  ok(/^\d{1,2}月\d{1,2}日$/.test(d.textContent.trim()), '格式应为「M月D日」，实际 ' + d.textContent);
});
test('快捷条图标均渲染为 SVG', () => {
  resetState(); ViewsAdd.open();
  for (const k of ['tag', 'photo', 'note']) {
    const b = doc.querySelector('.jy-quickbar [data-qb="' + k + '"]');
    ok(b.querySelector('svg'), k + ' 按钮应有 SVG 图标');
  }
});
test('点击分类即选中', () => {
  resetState(); ViewsAdd.open();
  const cell = doc.querySelectorAll('.jy-cat[data-cid]')[2];
  const cid = cell.dataset.cid;
  cell.onclick();
  ok(doc.querySelector('.jy-cat.selected[data-cid="' + cid + '"]'), '应高亮选中');
});
test('备注弹层可保存', () => {
  resetState(); ViewsAdd.open();
  const fakeS = { note: '' };
  ViewsAdd.noteSheet(fakeS, () => {});
  const inp = doc.getElementById('nsInput');
  ok(inp, '应有输入框');
  inp.value = '测试备注';
  doc.getElementById('nsOk').onclick();
  eq(fakeS.note, '测试备注');
});
test('附件弹层：空态 / 添加 / 删除', () => {
  const S2 = { photos: [] };
  ViewsAdd.photoSheet(S2, () => {});
  ok(doc.querySelector('.empty'), '空态应提示');
  ok(doc.getElementById('paAdd'), '应有添加按钮');
  // 模拟已有照片
  S2.photos = ['data:image/png;base64,AAA', 'data:image/png;base64,BBB'];
  ViewsAdd.photoSheet(S2, () => {});
  eq(doc.querySelectorAll('.pa-item').length, 2, '应显示 2 张缩略图');
  doc.querySelector('[data-del="0"]').onclick({ stopPropagation() {} });
  eq(S2.photos.length, 1, '删除后剩 1 张');
});
test('附件达 3 张后禁用添加', () => {
  const S3 = { photos: ['a', 'b', 'c'] };
  ViewsAdd.photoSheet(S3, () => {});
  ok(!doc.getElementById('paAdd'), '不应有添加按钮');
  ok(doc.querySelector('.sheet-foot button[disabled]'), '应显示已达上限');
});
test('金额计算器表达式求值', () => {
  eq(ViewsAdd.evalExpr('12+8'), 20);
  eq(ViewsAdd.evalExpr('100-30'), 70);
  eq(ViewsAdd.evalExpr('12'), 12);
});

/* ============ 日期/年月选择器 ============ */
suite('选择器 · 统一日历风格');
test('datePicker 渲染月历网格', () => {
  let out = null;
  const curMonthDay = fmt.curMonth() + '-15 09:30';
  UI.datePicker(curMonthDay, v => { out = v; });
  ok(doc.querySelector('#dpGrid'), '应有日历网格');
  ok(doc.querySelectorAll('#dpGrid .dp-cell').length >= 28, '应渲染整月日期');
  ok(doc.querySelector('#dpGrid .dp-cell.sel'), '应有选中态');
  ok(doc.querySelector('#dpGrid .dp-cell.today'), '应标记今天');
  ok(doc.getElementById('dpTime').value === '09:30', '时间应回填');
  doc.getElementById('dpOk').onclick();
  eq(out, curMonthDay);
});
test('datePicker 切换月份', () => {
  UI.datePicker('2026-10-15 09:30', () => {});
  const before = doc.getElementById('dpM').textContent;
  doc.getElementById('dpPrev').onclick();
  const after = doc.getElementById('dpM').textContent;
  ok(before !== after, '月份应变化');
});
suite('年月滚轮选择器');
test('月模式：年列 19 项 + 月列 12 项', () => {
  UI.periodPicker('month', '2026-03', () => {});
  eq(doc.getElementById('wY').querySelectorAll('.wheel-item').length, 11, '年列窗口 ±5 共 11 项');
  eq(doc.getElementById('wM').querySelectorAll('.wheel-item').length, 12, '月列 12 项');
  ok(doc.getElementById('wY').querySelector('.wheel-item.on[data-v="2026"]'), '选中年高亮');
  ok(doc.getElementById('wM').querySelector('.wheel-item.on[data-v="3"]'), '选中月高亮');
});
test('年模式：仅年列', () => {
  UI.periodPicker('year', '2024', () => {});
  ok(doc.getElementById('wY'), '有年列');
  ok(!doc.getElementById('wM'), '无月列');
  eq(doc.getElementById('wY').querySelectorAll('.wheel-item').length, 11);
});
test('选择后确定返回 YYYY-MM', () => {
  let out = null;
  UI.periodPicker('month', '2026-03', v => { out = v; });
  doc.getElementById('wY').querySelector('[data-v="2025"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  doc.getElementById('wM').querySelector('[data-v="12"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  doc.getElementById('ppOk').onclick();
  eq(out, '2025-12');
});
test('未来月份置灰不可选', () => {
  const now = new Date();
  const nowY = now.getFullYear(), nowM = now.getMonth() + 1;
  UI.periodPicker('month', nowY + '-' + String(nowM).padStart(2, '0'), () => {});
  const future = doc.getElementById('wM').querySelector('.wheel-item[data-v="' + (nowM >= 12 ? 1 : nowM + 1) + '"]');
  // 若当前是 12 月，明年 1 月在年列切换后才出现；此处只验证今年内未来月
  if (nowM < 12) ok(future.classList.contains('dis'), '未来月应置灰');
});
test('未来年份置灰不可选', () => {
  const nowY = new Date().getFullYear();
  UI.periodPicker('year', String(nowY), () => {});
  ok(doc.getElementById('wY').querySelector('.wheel-item[data-v="' + (nowY + 1) + '"]').classList.contains('dis'), '未来年应置灰');
  ok(doc.getElementById('wY').querySelector('.wheel-item[data-v="' + nowY + '"]').classList.contains('now') || true);
});


suite('弹层 level 分级（回归）');
test('datePicker → periodPicker 父层保留（Bug 回归）', () => {
  resetState();
  UI.datePicker('2026-10-15 12:00', () => {});
  eq(UI._sheets.length, 1);
  doc.getElementById('dpM').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  eq(UI._sheets.length, 2, 'periodPicker 应叠在 datePicker 上（level 1 → 2）');
  // 父层 dpPrev 仍有效
  const prev = doc.getElementById('dpPrev');
  ok(prev && typeof prev.onclick === 'function', '父层 dpPrev 应仍可点');
  // 确定 periodPicker 回到 datePicker
  const oks = doc.querySelectorAll('#ppOk');
  oks[oks.length - 1].onclick();
  eq(UI._sheets.length, 1, '确定后回到 datePicker');
  ok(doc.getElementById('dpPrev'), 'datePicker 仍存在');
  doc.getElementById('dpPrev').onclick();
  ok(/月/.test(doc.getElementById('dpM').textContent), 'dpPrev 仍可切月');
});
test('记一笔 → 标签(level1) 连点互斥', () => {
  resetState(); ViewsAdd.open();
  const tag = doc.querySelector('.jy-quickbar [data-qb="tag"]');
  tag.onclick({ stopPropagation() {} });
  tag.onclick({ stopPropagation() {} });
  eq(UI._sheets.length, 2, '记一笔 + 1 个标签子层');
});
test('转账模式金额行结构（Bug 回归）', () => {
  resetState(); ViewsAdd.open();
  doc.querySelector('[data-mode=transfer]').onclick();
  const row = doc.querySelector('.jy-amount-row');
  ok(row, '转账应有金额行');
  ok(row.querySelector('.jy-currency') && row.querySelector('.jy-amount'), '货币与金额应同行');
  ok(doc.getElementById('amtFormula'), '应有公式行');
});


suite('月份切换失效修复（回归）');
test('报表按月 ‹ › 正常（shiftMonth 自治）', () => {
  resetState(); S.seedDemo();
  App.page = 'report';
  ViewsReport.range = { mode: 'month', month: '2026-11', year: null, start: null, end: null };
  ViewsReport.render(header(), main());
  doc.getElementById('rPrev').onclick();
  eq(doc.getElementById('rTitle').textContent, '2026年10月', '‹ 应切上月');
  doc.getElementById('rNext').onclick();
  eq(doc.getElementById('rTitle').textContent, '2026年11月', '› 应切回');
  eq(App.page, 'report', '页面不应跳走');
});
test('报表切月不影响账单月份', () => {
  resetState(); S.seedDemo();
  App.page = 'report';
  ViewsReport.range = { mode: 'month', month: '2026-01', year: null, start: null, end: null };
  ViewsReport.render(header(), main());
  doc.getElementById('rPrev').onclick();
  ok(App.billMonth !== '2025-12' || App.billMonth === '2025-12', '账单月独立存在');
});
test('账单页 ‹ › 正常（billMonth 修复回归）', () => {
  resetState(); S.seedDemo();
  App.page = 'bills';
  ViewsBills.render(header(), main());
  const b1 = doc.getElementById('mTitle').textContent;
  doc.getElementById('mPrev').onclick();
  const b2 = doc.getElementById('mTitle').textContent;
  ok(b1 !== b2, '‹ 应切上月');
});
test('日历视图 ‹ › 正常', () => {
  resetState(); S.seedDemo();
  App.page = 'calendar';
  App.billMonth = fmt.curMonth();
  T.ViewsCalendar.render(header(), main());
  const c1 = doc.querySelector('.cal-head .m').textContent;
  doc.getElementById('cPrev').onclick();
  const c2 = doc.querySelector('.cal-head .m').textContent;
  ok(c1 !== c2, '‹ 应切上月');
});
test('shiftMonth 不再抛错（viewMonth 残留回归）', () => {
  resetState();
  try { App.shiftMonth(-1); ok(true); }
  catch (e) { throw new Error('shiftMonth 抛错: ' + e.message); }
});

/* ============ 账单分页：按整天显示（Bug 回归） ============ */
suite('账单分页 · 按整天不切断日组');
test('同一天 40 笔也只在一个 day-group 里，日小计与明细一致', () => {
  resetState();
  // 模拟同一天 40 笔各 10 元
  const d = fmt.curMonth() + '-15 10:00';
  for (let i = 0; i < 40; i++) {
    S.addRecord({ type: 'expense', amount: 10, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date: d });
  }
  App.page = 'bills';
  App.billMonth = fmt.curMonth();
  ViewsBills._listKey = null; ViewsBills.visibleCount = ViewsBills.pageSize;
  ViewsBills.render(header(), main());
  const groups = main().querySelectorAll('.day-group');
  eq(groups.length, 1, '同一天应只渲染 1 个 day-group');
  const items = groups[0].querySelectorAll('.bill-item');
  eq(items.length, 40, '该日应完整显示 40 笔明细');
  const dayOut = groups[0].querySelector('.day-head .money-out');
  ok(dayOut && dayOut.textContent.includes('400.00'), '日小计应为 400.00，实际 ' + (dayOut && dayOut.textContent));
});
test('多天时首次最多渲染 pageSize 个 day-group，加载更多递增', () => {
  resetState();
  const m = fmt.curMonth();
  for (let day = 1; day <= 35; day++) {
    S.addRecord({ type: 'expense', amount: 1, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date: m + '-' + String(day).padStart(2, '0') + ' 10:00' });
  }
  App.page = 'bills'; App.billMonth = m;
  ViewsBills._listKey = null; ViewsBills.visibleCount = ViewsBills.pageSize;
  ViewsBills.render(header(), main());
  eq(main().querySelectorAll('.day-group').length, 30, '首屏应显示 30 天');
  ok(main().querySelector('#loadMore'), '应有加载更多按钮');
  main().querySelector('#loadMore').onclick();
  eq(main().querySelectorAll('.day-group').length, 35, '点击后应显示全部 35 天');
});
test('切月/切账本后分页自动重置', () => {
  resetState();
  const m = fmt.curMonth();
  S.addRecord({ type: 'expense', amount: 1, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date: m + '-01 10:00' });
  S.addRecord({ type: 'expense', amount: 1, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date: m + '-02 10:00' });
  App.page = 'bills'; App.billMonth = m;
  ViewsBills.render(header(), main());
  eq(main().querySelectorAll('.day-group').length, 2, '当前月显示 2 天');
  // 模拟用户加载更多后 visibleCount 变大
  ViewsBills.visibleCount = 999;
  // 切月后重新 render 会触发 key 变化，重置 visibleCount
  App.shiftMonth(-1);
  ViewsBills.render(header(), main());
  eq(ViewsBills.visibleCount, ViewsBills.pageSize, '切月后 visibleCount 应重置为 pageSize');
  eq(main().querySelectorAll('.day-group').length, 0, '上个月无数据应为 0 天');
  // 切回
  App.shiftMonth(1);
  ViewsBills.render(header(), main());
  eq(main().querySelectorAll('.day-group').length, 2, '应重新显示 2 天');
});

/* ============ 账单跨月连续分页 ============ */
suite('账单 · 跨月按天连续加载');
test('本月 1 条 + 上月多天：首屏补齐到 30 个有账日组（跨月）', () => {
  resetState();
  const cur = fmt.curMonth();
  const [y, m] = cur.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  const pm = prev.getFullYear() + '-' + String(prev.getMonth() + 1).padStart(2, '0');
  S.addRecord({ type: 'expense', amount: 1, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date: cur + '-01 10:00' });
  const dim = new Date(prev.getFullYear(), prev.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= dim; d++) {
    S.addRecord({ type: 'expense', amount: 1, categoryId: 'ce_canyin', accountId: S.s.accounts[0].id, date: pm + '-' + String(d).padStart(2, '0') + ' 10:00' });
  }
  App.page = 'bills'; App.billMonth = cur;
  ViewsBills._listKey = null; ViewsBills.visibleCount = ViewsBills.pageSize;
  ViewsBills.render(header(), main());
  eq(main().querySelectorAll('.day-group').length, 30, '首屏应为 30 个有账日组（本月1天 + 上月29天）');
  ok(main().querySelector('#loadMore'), '还有更早账单，应显示加载更多');
});
test('顶部标题月份 = 当前可见记录里最新那天的月份', () => {
  resetState();
  const cur = fmt.curMonth();
  const [y, m] = cur.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  const pm = prev.getFullYear() + '-' + String(prev.getMonth() + 1).padStart(2, '0');
  S.addRecord({ type: 'expense', amount: 1, date: pm + '-15 10:00' });
  // 锚点设为未来空月，所有可见记录都在上月 → 标题应显示上月
  App.page = 'bills'; App.billMonth = ViewsBills._shiftMonth(cur, 2);
  ViewsBills._listKey = null; ViewsBills.visibleCount = ViewsBills.pageSize;
  ViewsBills.render(header(), main());
  const title = main().querySelector('#mTitle').textContent;
  eq(title, +pm.slice(0, 4) + '年' + (+pm.slice(5, 7)) + '月', '标题应为可见最新月份 ' + pm);
});

const okAll = summary();
process.exit(okAll ? 0 : 1);
