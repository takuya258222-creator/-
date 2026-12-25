const LEVELS = parseQuestions(RAW);
LEVELS.forEach((l, i) => l.qs.forEach(q => q.lv = i));
const ALL = LEVELS.slice(0, 4).flatMap(l => l.qs);
const INFO = [
  ['基', '基準の数字をつかむ・大きさをくらべる'],
  ['初', '2〜3個のかけ算・わり算で出す'],
  ['中', '市場規模やお店の数を3〜6個の因子で組み立てる'],
  ['上', '長い分解と単位の変換に挑戦'],
  ['超', '10〜20個の因子を部分に分けて組み立てる']
];
const ROUND = 10, KEY = 'fermi-drill-v2';
let D = { done: {}, miss: {}, known: {}, a: 0, c: 0 };
try { D = Object.assign(D, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
const app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function fmt(n) {
  for (const [u, s] of [[1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']]) {
    if (n >= u * 0.9995) return String(Number((n / u).toPrecision(2))) + s;
  }
  if (n >= 1000) return String(Math.round(Number(n.toPrecision(2))));
  if (n >= 0.001) return String(Number(n.toPrecision(2)));
  return n.toFixed(Math.min(20, 1 - Math.floor(Math.log10(n)))).replace(/0+$/, '');
}
const fmtF = (v, pct) => pct ? Number((v * 100).toPrecision(2)) + '%' : fmt(v);

// 問題の「型」を判定して、解き方のコツを返す
function kata(q) {
  const f = q.factors, has = re => f.some(x => re.test(x.label));
  if (f.length < 2) return null;
  if (/需要から/.test(q.q) || (f.some(x => x.div && /1店舗|1軒|1人が1|1台の1日|医師1人|保育士1人|調律師1人/.test(x.label))))
    return ['需要÷供給型', '全体の需要（延べ回数）を、1店・1人がさばける量で割ると「必要な数」が出ます。'];
  if (/市場規模|総額|売上|収入|年商/.test(q.q) && q.unit === '円')
    return ['売上・市場規模型', '「人数（店数）× 使う割合 × 回数 × 単価」に分けるのが定番。どれか1つでも10倍ずれると答えも10倍ずれます。'];
  if (has(/買い替え|交換まで|間隔/))
    return ['ストック÷年数型', '「いま世の中にある数 ÷ 使える年数」で、1年に売れる数が出ます。'];
  if (/一生|生涯|現役中|年間で|40年|60年/.test(q.q))
    return ['人生スケール型', '「1日の量 × 365日 × 年数」。一生は約80年＝約3万日とおぼえておくと速く計算できます。'];
  if (f.some(x => x.fixed && /→/.test(x.label)) || has(/（km）|（mm）|（cm³）|（m³）|（mg）|（g）/))
    return ['単位そろえ型', '先に単位をそろえてから計算します。桁のまちがいは、ほとんど単位の変換で起きます。'];
  if (f.some(x => x.pct))
    return ['割合しぼりこみ型', '大きな母数に「あてはまる割合」をかけて対象をしぼります。割合は1%・10%・30%・50%のどれに近いかで考えましょう。'];
  return ['かけ算分解型', '「数 × 1つあたりの量」に分けます。自分が知っている数字に置きかえられるところまで分解しましょう。'];
}

// 因子ごとの「数字の出し方」：[種類, 考え方（誘導）, 値の読みかえ（解説）]
const ANCHOR = [
  [/日本の人口/, '約1億2000万人。すべての見積もりの出発点になる基準の数字です。'],
  [/世界の人口/, '約80億人。日本の約70倍とおぼえます。'],
  [/1世帯の平均人数/, '1人暮らしから大家族までならすと2人強。人口1.2億 ÷ 2.2 ≒ 世帯数5500万、と使います。'],
  [/1学年の人数|新小学1年生/, 'いまの子どもは1学年およそ100万人。人口1.2億を寿命の約100年で割っても近い数字が出ます。'],
  [/コンビニ店舗数/, '約5.6万店。人口2000人に1店、とおぼえると他の店の数の「ものさし」になります。'],
  [/人口を年齢で割る幅/, '人口を「何歳ぶんに分かれているか」で割ると1学年の人数になります。子どもは少ないので、寿命より少し大きい数で割ります。'],
  [/東京都に住む人の割合/, '東京都は約1400万人。1.2億人のうちなので、およそ9人に1人です。'],
  [/働いている人の割合/, '子どもと高齢者をのぞいた現役世代が人口の約6割。そのうち働いている人を考えると、全体の半分強になります。'],
  [/大人（20歳以上）の割合/, '0〜19歳は1学年100万人×20学年＝約2000万人。残りの約1億人が大人です。']
];
function pace(v) {
  return v >= 300 ? 'ほぼ毎日' : v >= 150 ? '2日に1回' : v >= 90 ? '週に2回' : v >= 40 ? '週に1回' : v >= 20 ? '月に2回' : v >= 10 ? '月に1回'
    : v >= 5 ? '2か月に1回' : v >= 3 ? '3〜4か月に1回' : v >= 1.6 ? '半年に1回' : v >= 0.8 ? '年に1回' : Math.round(1 / v) + '年に1回';
}
function tip(f) {
  const L = f.label, v = f.v;
  if (f.fixed) return ['決まった数', '計算のための決まった数です（1年＝365日、1年＝12か月、1トン＝1000kgなど）。', ''];
  for (const [re, t] of ANCHOR) if (re.test(L)) return ['基準の数字', t, ''];
  if (f.pct) return ['割合', '身近な10人（家族・友人・同僚）を思い浮かべて、何人があてはまるかを数えます。子ども・現役世代・高齢者で差が大きいときは、世代ごとに考えてからならします。',
    v >= 0.1 ? `10人のうち約${Number((v * 10).toPrecision(2))}人` : v >= 0.01 ? `100人のうち約${Number((v * 100).toPrecision(2))}人` : `1000人のうち約${Number((v * 1000).toPrecision(2))}人`];
  if (/回/.test(L) && /1年|年間/.test(L) && !f.div) return ['回数', '「週に何回か」「月に何回か」で考えてから1年分に直します。週1回＝年約50回、月1回＝年12回、毎日＝年365回。それを利用する人だけの平均で考えます。', pace(v) + 'のペース'];
  if (f.div && /年数|寿命|間隔/.test(L)) return ['使う年数', '自分や家族が、それを何年使ってから買い替えたかを思い出します。持っている数 ÷ 使う年数 ＝ 1年に売れる数です。', `${v}年に1回`];
  if (/（円|円）/.test(L)) return ['値段', '自分が実際に払った金額を思い出します。幅があるときは「安い場合」と「高い場合」を出して、そのあいだをとります（かけて平方根）。例：500円〜2000円なら約1000円。',
    /月/.test(L) && v >= 1000 ? `1日あたり約${fmt(v / 30)}円` : ''];
  if (f.div && /1店舗|1軒|1台|1人が|1機|1便|1校|1学級|1社|医師1人|保育士1人|調律師1人|美容師1人/.test(L)) return ['さばける量', '「1時間に何件 × 1日に何時間」で考えます。例：1時間に10人の客 × 営業12時間 ＝ 1日120人。忙しい時間とひまな時間をならすのがコツ。', ''];
  if (/1日/.test(L)) return ['1日の量', '自分の1日を朝・昼・夜に分けて数えます。使わない人や使わない日もあるので、全体の平均にならします。', v < 1 ? `${Math.round(1 / v)}日に1回` : ''];
  if (/（km|（m|（cm|（mm|（g|（kg|（mg|（L|トン|kWh|（kW/.test(L)) return ['大きさ・重さ', '身近な「ものさし」に置きかえます。1円玉＝1g・直径2cm、500mLペットボトル＝高さ20cm、水1L＝1kg、教室＝8m×8m×高さ3m、東京〜大阪＝500km、家庭の電気＝月300kWh。', ''];
  if (/週|月|1年|年間/.test(L)) return ['期間', '短い期間（1週間や1か月）で思い浮かべてから、1年分に直します。季節でかたよるものは、多い月と少ない月をならします。', /1年|年間/.test(L) && v >= 1 && v <= 400 ? pace(v) + 'のペース' : ''];
  if (/人）|台）|店）|世帯）|戸）|匹）|社）|校）|寺）|室）|便）|機）/.test(L)) return ['数', '知っている基準の数字（人口1.2億、世帯5500万、1学年100万人、コンビニ5.6万店）とくらべて、その何倍か・何分の1かで考えます。', ''];
  return ['はさみうち', '「これより多い」「これより少ない」と上と下から考えて、そのあいだをとります。10倍の幅があるなら、まんなかは約3倍のところです。', ''];
}
const tipBtn = (key, f) => `<button class="tip" data-t="${key}">${S.tips[key] ? '▲ とじる' : '考え方'}</button>`;
const tipBox = (key, f) => S.tips[key] ? `<div class="how"><b>${tip(f)[0]}の出し方</b>${tip(f)[1]}</div>` : '';
const gloss = f => { const g = tip(f)[2]; return g ? `<small>${g}</small>` : ''; };
function howList(fs) {
  const seen = new Map();
  fs.forEach(f => { if (!f.fixed) { const t = tip(f); if (!seen.has(t[0] + t[1])) seen.set(t[0] + t[1], t); } });
  return seen.size ? `<div class="howlist"><h3>数字の出し方</h3>` + [...seen.values()].map(t => `<p><b>${t[0]}</b>${t[1]}</p>`).join('') + `</div>` : '';
}

let S = null;

function home() {
  S = null;
  const miss = ALL.filter(q => D.miss[q.id]).length, cleared = ALL.filter(q => D.done[q.id]).length;
  app.innerHTML = `<h1><small>FERMI ESTIMATION</small>フェルミ推定ドリル</h1>
  <p class="lead">「日本に電柱は何本？」のような問いを、知っている数字のかけ算で見積もる練習帳です。全${ALL.length + LEVELS[4].qs.length}問。式をえらび、数字を見積もり、ボタンだけで解けます。</p>
  <div class="stats"><div><b>${cleared}</b>クリアした問題</div><div><b>${D.a ? Math.round(D.c / D.a * 100) + '%' : '–'}</b>正答率</div><div><b>${miss}</b>復習待ち</div></div>
  <div class="sec">レベル別ドリル</div>` +
  LEVELS.map((l, i) => {
    const n = l.qs.filter(q => D.done[q.id]).length;
    return `<button class="lv" data-lv="${i}"><div class="mark">${INFO[i][0]}</div><div><b>${l.name}</b><span>${INFO[i][1]}</span></div>
    <div class="cnt"><i>${n}</i> / ${l.qs.length}</div><div class="bar"><div style="width:${n / l.qs.length * 100}%"></div></div></button>`;
  }).join('') +
  `<div class="sec">学ぶ・ためす</div><div class="tools">
  <button class="tool" id="t-guide"><b>解き方ガイド</b><span>5つの手順と8つの型</span></button>
  <button class="tool" id="t-cards"><b>数字カード</b><span>基準の数字${LEVELS[0].qs.length}個を暗記</span></button>
  <button class="tool" id="t-miss" ${miss ? '' : 'disabled'}><b>まちがい復習</b><span>${miss ? miss + '問がたまっています' : 'まちがえた問題はありません'}</span></button>
  <button class="tool" id="t-all"><b>ランダム10問</b><span>全レベルからまぜて出題</span></button>
  <button class="tool wide" id="t-test"><b>実力テスト（20問）</b><span>4レベルから5問ずつ。時間をはかってランクを判定します</span></button></div>
  <p class="note">数字はすべて「桁をつかむ」ための概算です。答えから約3倍以内のずれは「ほぼ正解」としています。記録はこの端末のブラウザに保存されます。</p>`;
  app.querySelectorAll('.lv').forEach(b => b.onclick = () => startLevel(+b.dataset.lv));
  $('t-guide').onclick = guide;
  $('t-cards').onclick = cards;
  $('t-miss').onclick = () => begin(shuffle(ALL.filter(q => D.miss[q.id])).slice(0, ROUND), 'まちがい復習', home);
  $('t-all').onclick = function again() { begin(shuffle(ALL.slice()).slice(0, ROUND), 'ランダム10問', again); };
  $('t-test').onclick = function again() {
    begin(LEVELS.slice(0, 4).flatMap(l => shuffle(l.qs.slice()).slice(0, 5)), '実力テスト', again, true);
  };
  scrollTo(0, 0);
}

function startLevel(lv) {
  const qs = LEVELS[lv].qs;
  const list = shuffle(qs.filter(q => !D.done[q.id])).concat(shuffle(qs.filter(q => D.done[q.id]))).slice(0, ROUND);
  if (lv === 4) return begin(list.slice(0, 1), LEVELS[lv].name, () => startLevel(lv));
  let out = list;
  if (lv === 0) out = list.slice(0, 6).concat([0, 1, 2, 3].map(makeOrder).filter(Boolean));
  begin(shuffle(out), LEVELS[lv].name, () => startLevel(lv));
}

function begin(list, title, again, test) {
  S = { list, title, again, test, i: 0, marks: [], mode: 'steps', t0: Date.now() };
  setup();
}

const POOL = ['日本の世帯数（世帯）', '日本の人口（人）', '1年の日数', '平均寿命（年）', '消費税率', '1世帯の人数（人）'];
const fstr = fs => fs.map((f, i) => (i ? (f.div ? ' ÷ ' : ' × ') : '') + f.label).join('');

// 正しい分解式と、まぎらわしい誤った式を作る
function formulas(q) {
  const f = q.factors, right = fstr(f), set = new Set();
  const add = a => { const k = fstr(a); if (k !== right) set.add(k); };
  const idx = shuffle(f.map((_, i) => i)).filter(i => i > 0);
  const fi = idx[0];
  add(f.map((x, j) => j === fi ? { ...x, div: !x.div } : x));                 // ×と÷が逆
  if (f.length >= 3) add(f.filter((_, j) => j !== idx[1]));                  // 要素が足りない
  const ex = shuffle(POOL.slice()).find(l => !f.some(x => x.label.includes(l.slice(0, 4))));
  if (ex) add(f.concat({ label: ex, div: false }));                          // 余計な要素
  let guard = 0;
  while (set.size < 4 && guard++ < 40) {                                     // 別の要素にすりかえ
    const o = ALL[Math.random() * ALL.length | 0];
    if (o.factors.length < 2 || o === q) continue;
    const of = o.factors[1 + Math.random() * (o.factors.length - 1) | 0];
    if (f.some(x => x.label === of.label)) continue;
    const si = 1 + Math.random() * (f.length - 1) | 0;
    add(f.map((x, j) => j === si ? { ...x, label: of.label, div: Math.random() < 0.5 ? x.div : of.div } : x));
  }
  return { right, list: shuffle([right, ...shuffle([...set]).slice(0, 4)]) };
}

const PCTS = [0.005, 0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
function factorOpts(f) {
  if (f.pct) {
    const arr = [...new Set(PCTS.concat(f.v))].sort((a, b) => a - b), i = arr.indexOf(f.v), off = Math.random() * 5 | 0;
    let pick = [0, 1, 2, 3, 4].map(j => i + 2 * (j - off)).filter(k => k >= 0 && k < arr.length);
    if (pick.length < 5) { const s = Math.max(0, Math.min(arr.length - 5, i - off)); pick = [0, 1, 2, 3, 4].map(j => s + j); }
    return pick.map(k => arr[k]);
  }
  const lad = [0.03, 0.1, 0.3, 1, 3, 10, 30], s = Math.random() * 3 | 0;
  return lad.slice(s, s + 5).map(x => f.v * x);
}

function makeOrder() {
  const by = {};
  LEVELS[0].qs.forEach(q => (by[q.unit] = by[q.unit] || []).push(q));
  const units = Object.keys(by).filter(u => by[u].length >= 6);
  for (let t = 0; t < 200; t++) {
    const u = units[Math.random() * units.length | 0];
    const it = shuffle(by[u].slice()).slice(0, 4).sort((a, b) => b.ans - a.ans);
    if (it[0].ans / it[3].ans <= 300 && it.every((x, i) => !i || it[i - 1].ans / x.ans >= 1.4))
      return { type: 'order', lv: 0, unit: u, items: shuffle(it.slice()), sorted: it, factors: [], q: '数が大きい順にタップしよう' };
  }
  return null;
}

function setup() {
  const q = S.list[S.i];
  S.answered = false; S.picked = null; S.hint = false; S.grade = 0; S.tips = {};
  if (q.type === 'order') { S.ord = []; render(true); return; }
  if (q.type === 'case') { initCase(q); render(true); return; }
  S.off = Math.random() * 8 | 0;
  S.opts = [0, 1, 2, 3, 4, 5, 6, 7].map(k => q.ans * Math.pow(3, k - S.off));
  S.steps = q.factors.map(f => f.fixed ? { opts: null, pick: f.v } : { opts: factorOpts(f), pick: null });
  if (q.factors.length > 1) { S.fm = formulas(q); S.fpick = null; }
  render(true);
}

function breakdown(q, showVals) {
  if (q.factors.length < 2) return showVals ? `<div class="fx"><h3>おぼえておこう</h3>${esc(q.factors[0].label)}</div>` : '';
  const k = kata(q);
  return `<div class="fx"><h3>${showVals ? '分解のしかた（一例）' : 'ヒント：この問題の型'}</h3>` +
    (showVals ? `<ol>` + q.factors.map((f, i) => `<li><span>${i ? (f.div ? '÷ ' : '× ') : ''}${esc(f.label)}${gloss(f)}</span><b>${esc(f.raw)}</b></li>`).join('') +
    `</ol><div class="sum"><span>答え</span><b>約${fmt(q.ans)}${esc(q.unit)}</b></div>` : '') +
    (k ? `<div class="kata"><b>${k[0]}</b>${k[1]}</div>` : '') + (showVals ? howList(q.factors) : '') + `</div>`;
}

const STAMP = [['もう一歩', 'ng'], ['ほぼ正解', 'near'], ['正解', '']];
function head(q, tag) {
  return `<div class="top"><button id="back">← やめる</button><div class="dots">${S.list.map((_, i) =>
    `<i class="${i < S.marks.length ? (S.marks[i] ? 'o' : 'x') : i === S.i ? 'c' : ''}"></i>`).join('')}</div><span>${S.i + 1} / ${S.list.length}</span></div>
    <div class="q"><div class="tag">${tag}</div><h2>${esc(q.q)}</h2>${S.answered ? `<div class="stamp ${STAMP[S.grade][1]}">${STAMP[S.grade][0]}</div>` : ''}</div>`;
}
const nextBtn = () => `<button class="go" id="next">${S.i + 1 < S.list.length ? '次の問題へ' : '結果を見る'}</button>`;
function wire() {
  $('back').onclick = home;
  const n = $('next');
  if (n) n.onclick = () => { S.i++; S.i < S.list.length ? setup() : result(); };
}

function renderOrder(top) {
  const q = S.list[S.i], name = x => esc(x.q.replace(/は？$/, ''));
  let h = head(q, '基本・くらべる');
  if (!S.answered) {
    h += `<div class="ord">` + q.items.map((x, i) => {
      const r = S.ord.indexOf(i);
      return `<button data-i="${i}" aria-pressed="${r >= 0}"><em>${r >= 0 ? r + 1 : ''}</em><span>${name(x)}</span></button>`;
    }).join('') + `</div><div class="row"><button class="go sub2" id="redo" ${S.ord.length ? '' : 'disabled'}>やり直す</button><button class="go" id="check" ${S.ord.length < q.items.length ? 'disabled' : ''}>答え合わせ</button></div>`;
  } else {
    h += `<div class="fx"><h3>正しい順番</h3><ol>` + q.sorted.map((x, r) => {
      const mine = S.ord.indexOf(q.items.indexOf(x));
      return `<li><span>${mine === r ? '○' : '×'} ${r + 1}. ${name(x)}</span><b>約${fmt(x.ans)}${esc(x.unit)}</b></li>`;
    }).join('') + `</ol><div class="kata"><b>くらべるコツ</b>知っている数字を「ものさし」にして、それより多いか少ないかを考えます。</div></div>` + nextBtn();
  }
  app.innerHTML = h; wire();
  app.querySelectorAll('.ord button').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (S.ord.indexOf(i) < 0) { S.ord.push(i); renderOrder(); } });
  if ($('redo')) $('redo').onclick = () => { S.ord = []; renderOrder(); };
  if ($('check')) $('check').onclick = () => finish(q.sorted.every((x, r) => S.ord[r] === q.items.indexOf(x)) ? 2 : 0);
  if (top) scrollTo(0, 0);
}

function render(top) {
  if (S.list[S.i].type === 'case') return renderCase(top);
  const q = S.list[S.i], multi = q.factors.length > 1;
  if (q.type === 'order') return renderOrder(top);
  const mode = multi ? S.mode : 'choice';
  let h = head(q, LEVELS[q.lv].name);
  if (multi) h += `<div class="tabs"><button data-m="steps" aria-pressed="${mode === 'steps'}" ${S.answered ? 'disabled' : ''}>分解して考える</button><button data-m="choice" aria-pressed="${mode === 'choice'}" ${S.answered ? 'disabled' : ''}>直感で答える</button></div>`;
  if (mode === 'choice') {
    h += `<div class="ch">` + S.opts.map((v, k) => {
      const cls = S.answered ? (k === S.off ? 'right' : k === S.picked ? 'wrong' : '') : '';
      return `<button data-k="${k}" class="${cls}" ${S.answered ? 'disabled' : ''}>${fmt(v)}<small>${esc(q.unit)}</small></button>`;
    }).join('') + `</div>`;
    if (!S.answered && multi) h += S.hint ? breakdown(q, false) : `<button class="hint" id="hint">ヒントを見る</button>`;
  } else {
    const chosen = S.fpick != null;
    h += `<div class="st"><p><em>STEP 1</em>どの式で求める？</p><div class="fm">` + S.fm.list.map((s, k) => {
      const cls = chosen ? (s === S.fm.right ? 'right' : k === S.fpick ? 'wrong' : '') : '';
      return `<button data-f="${k}" class="${cls}" ${chosen ? 'disabled' : ''}>${esc(s)}</button>`;
    }).join('') + `</div></div>`;
    if (chosen) {
      h += `<div class="st"><p><em>STEP 2</em>それぞれの数字を見積もる${S.fm.list[S.fpick] === S.fm.right ? '' : '（正しい式で続けます）'}</p></div>` + q.factors.map((f, i) => {
        const st = S.steps[i];
        const body = st.opts ? `<div class="op">` + st.opts.map((v, k) => {
          const right = Math.abs(v / f.v - 1) < 1e-9;
          const cls = S.answered ? (right ? 'right' : st.pick === v ? 'wrong' : '') : '';
          return `<button data-s="${i}" data-k="${k}" class="${cls}" aria-pressed="${!S.answered && st.pick === v}" ${S.answered ? 'disabled' : ''}>${fmtF(v, f.pct)}</button>`;
        }).join('') + `</div>` : `<div class="given">${esc(f.raw)}（決まった数）</div>`;
        return `<div class="st"><p><em>${i ? (f.div ? '÷' : '×') : '①'}</em>${esc(f.label)}${st.opts && !S.answered ? tipBtn(i, f) : ''}</p>${S.answered ? '' : tipBox(i, f)}${body}</div>`;
      }).join('');
      if (!S.answered) h += `<button class="go" id="calc" ${S.steps.some(s => s.pick == null) ? 'disabled' : ''}>計算する</button>`;
      else h += `<div class="fx"><div class="sum"><span>あなたの見積もり</span><b>約${fmt(S.mine)}${esc(q.unit)}</b></div></div>`;
    }
  }
  if (S.answered) h += breakdown(q, true) + nextBtn();
  app.innerHTML = h; wire();
  app.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; render(); });
  app.querySelectorAll('.ch button').forEach(b => b.onclick = () => {
    S.picked = +b.dataset.k;
    const d = Math.abs(S.picked - S.off);
    finish(d === 0 ? 2 : d === 1 ? 1 : 0);
  });
  app.querySelectorAll('.fm button').forEach(b => b.onclick = () => { S.fpick = +b.dataset.f; render(); });
  app.querySelectorAll('.op button').forEach(b => b.onclick = () => { const st = S.steps[+b.dataset.s]; st.pick = st.opts[+b.dataset.k]; render(); });
  app.querySelectorAll('.tip').forEach(b => b.onclick = () => { S.tips[b.dataset.t] = !S.tips[b.dataset.t]; render(); });
  if ($('hint')) $('hint').onclick = () => { S.hint = true; render(); };
  if ($('calc')) $('calc').onclick = () => {
    let v = 1;
    q.factors.forEach((f, i) => v = f.div ? v / S.steps[i].pick : v * S.steps[i].pick);
    S.mine = v;
    const d = Math.abs(Math.log10(v / q.ans));
    let g = d < 0.3 ? 2 : d < 0.6 ? 1 : 0;
    if (S.fm.list[S.fpick] !== S.fm.right) g = Math.min(g, 1);
    finish(g);
  };
  if (top) scrollTo(0, 0);
}

function initCase(q) {
  const blocks = (q.base ? [q.base] : []).concat(q.segs);
  S.blocks = blocks.map((b, i) => {
    const isSeg = !(q.base && i === 0);
    const ff = (isSeg && q.base ? [{ label: '【' + q.base.name + '】', div: false }] : []).concat(b.factors);
    return {
      b, isSeg, fm: ff.length >= 2 ? formulas({ factors: ff }) : null, fpick: null, done: false,
      steps: b.factors.map(f => f.fixed ? { opts: null, pick: f.v } : { opts: factorOpts(f), pick: null })
    };
  });
  S.bi = 0;
}

function renderCase(top) {
  const q = S.list[S.i], blk = S.blocks[S.bi];
  let h = head(q, 'ケース・因子' + q.factors.length + '個');
  if (!S.answered) {
    h += `<div class="fx plan"><h3>組み立て（部分ごとに見積もって足す）</h3><ol>` + S.blocks.map((x, i) =>
      `<li class="${i === S.bi ? 'cur' : ''}"><span>${x.isSeg ? '＋ ' : '土台 '}${esc(x.b.name)}</span><b>${x.done ? '約' + fmt(x.mine) + (x.isSeg ? esc(q.unit) : '') : i === S.bi ? '← いまここ' : ''}</b></li>`).join('') + `</ol></div>`;
    const chosen = !blk.fm || blk.fpick != null;
    h += `<div class="st"><p><em>${S.bi + 1} / ${S.blocks.length}</em>「${esc(blk.b.name)}」を見積もる</p></div>`;
    if (blk.fm) h += `<div class="st"><p>どの式で求める？</p><div class="fm">` + blk.fm.list.map((s, k) => {
      const cls = chosen ? (s === blk.fm.right ? 'right' : k === blk.fpick ? 'wrong' : '') : '';
      return `<button data-f="${k}" class="${cls}" ${chosen ? 'disabled' : ''}>${esc(s)}</button>`;
    }).join('') + `</div></div>`;
    if (chosen) {
      h += blk.b.factors.map((f, i) => {
        const st = blk.steps[i];
        const body = st.opts ? `<div class="op">` + st.opts.map((v, k) =>
          `<button data-s="${i}" data-k="${k}" aria-pressed="${st.pick === v}">${fmtF(v, f.pct)}</button>`).join('') + `</div>` : `<div class="given">${esc(f.raw)}（決まった数）</div>`;
        return `<div class="st"><p><em>${f.div ? '÷' : '×'}</em>${esc(f.label)}${st.opts ? tipBtn(S.bi + '-' + i, f) : ''}</p>${tipBox(S.bi + '-' + i, f)}${body}</div>`;
      }).join('') + `<button class="go" id="calc" ${blk.steps.some(s => s.pick == null) ? 'disabled' : ''}>${S.bi + 1 < S.blocks.length ? 'この部分を確定して次へ' : '合計を出す'}</button>`;
    }
  } else {
    const segs = S.blocks.filter(x => x.isSeg), big = q.segs.slice().sort((a, b) => b.val - a.val)[0];
    h += `<div class="fx"><h3>あなたの見積もり と 目安</h3><ol>` + segs.map(x =>
      `<li><span>${esc(x.b.name)}</span><b>${fmt(x.mine)} ／ ${fmt(x.b.val)}</b></li>`).join('') +
      `</ol><div class="sum"><span>合計</span><b>約${fmt(S.mine)} ／ 約${fmt(q.ans)}${esc(q.unit)}</b></div>
      <div class="kata"><b>セグメント分け型</b>全体をモレなくダブりなく分け、部分ごとに見積もって足します。この問題でいちばん大きいのは「${esc(big.name)}」（全体の約${Math.round(big.val / q.ans * 100)}%）。大きい部分の精度が全体の精度を決めます。</div></div>` +
      S.blocks.map(x => `<div class="fx"><h3>${x.isSeg ? '' : '土台：'}${esc(x.b.name)}　約${fmt(x.b.val)}${x.isSeg ? esc(q.unit) : ''}</h3><ol>` +
        (x.isSeg && q.base ? `<li><span>【${esc(q.base.name)}】</span><b>${fmt(q.base.val)}</b></li>` : '') +
        x.b.factors.map((f, i) => {
          const st = x.steps[i], ok = !st.opts || Math.abs(st.pick / f.v - 1) < 1e-9;
          return `<li><span>${f.div ? '÷ ' : '× '}${esc(f.label)}${gloss(f)}</span><b>${ok ? '' : `<s>${fmtF(st.pick, f.pct)}</s> `}${esc(f.raw)}</b></li>`;
        }).join('') + `</ol></div>`).join('') + `<div class="fx">${howList(q.factors)}</div>` + nextBtn();
  }
  app.innerHTML = h; wire();
  app.querySelectorAll('.fm button').forEach(b => b.onclick = () => { blk.fpick = +b.dataset.f; renderCase(); });
  app.querySelectorAll('.op button').forEach(b => b.onclick = () => { const st = blk.steps[+b.dataset.s]; st.pick = st.opts[+b.dataset.k]; renderCase(); });
  app.querySelectorAll('.tip').forEach(b => b.onclick = () => { S.tips[b.dataset.t] = !S.tips[b.dataset.t]; renderCase(); });
  if ($('calc')) $('calc').onclick = () => {
    let v = blk.isSeg && q.base ? S.blocks[0].mine : 1;
    blk.b.factors.forEach((f, i) => v = f.div ? v / blk.steps[i].pick : v * blk.steps[i].pick);
    blk.mine = v; blk.done = true; S.bi++;
    if (S.bi < S.blocks.length) return renderCase(true);
    S.mine = S.blocks.filter(x => x.isSeg).reduce((a, x) => a + x.mine, 0);
    const d = Math.abs(Math.log10(S.mine / q.ans)), withF = S.blocks.filter(x => x.fm);
    let g = d < 0.3 ? 2 : d < 0.6 ? 1 : 0;
    if (withF.filter(x => x.fm.list[x.fpick] !== x.fm.right).length * 2 >= withF.length) g = Math.min(g, 1);
    finish(g);
  };
  if (top) scrollTo(0, 0);
}

function finish(grade) {
  const q = S.list[S.i], ok = grade > 0;
  S.answered = true; S.grade = grade; S.marks.push(ok);
  D.a++; if (ok) D.c++;
  if (q.id) { if (ok) { D.done[q.id] = 1; delete D.miss[q.id]; } else D.miss[q.id] = 1; }
  save();
  render();
  const n = $('next');
  if (n && n.getBoundingClientRect().bottom > innerHeight) n.scrollIntoView({ block: 'end', behavior: 'smooth' });
}

function result() {
  const n = S.marks.filter(Boolean).length, tot = S.list.length, r = n / tot, again = S.again;
  const sec = Math.round((Date.now() - S.t0) / 1000);
  const msg = r === 1 ? '全問正解。桁の感覚がついています。' : r >= 0.7 ? 'いい調子です。' : r >= 0.4 ? 'まちがえた問題は「まちがい復習」にたまっています。分解を見直すと伸びます。' : 'まずは「数字カード」で基準の数字をおぼえると楽になります。';
  const rank = r >= 0.9 ? 'S' : r >= 0.75 ? 'A' : r >= 0.55 ? 'B' : 'C';
  const wrong = S.list.filter((q, i) => !S.marks[i] && q.id);
  app.innerHTML = `<div class="q res"><div class="tag">${esc(S.title)} の結果</div>${S.test ? `<div><div class="rank">${rank}</div></div>` : ''}
  <div class="sc">${n}<small> / ${tot}</small></div><p>${msg}</p>
  <p style="font-size:13px;color:var(--sub);margin:0">かかった時間 ${Math.floor(sec / 60)}分${sec % 60}秒${S.test ? '（目安：1問30秒）' : ''}</p></div>` +
  (wrong.length ? `<div class="fx" style="margin:0 0 14px"><h3>まちがえた問題</h3><ol>${wrong.map(q => `<li><span>${esc(q.q)}</span><b>約${fmt(q.ans)}${esc(q.unit)}</b></li>`).join('')}</ol></div>` : '') +
  `<div class="row"><button class="go sub2" id="home">トップへ</button><button class="go" id="again">もう1回</button></div>`;
  $('home').onclick = home;
  $('again').onclick = again;
  scrollTo(0, 0);
}

function cards() {
  const qs = LEVELS[0].qs;
  const list = shuffle(qs.filter(q => !D.known[q.id])).concat(shuffle(qs.filter(q => D.known[q.id])));
  let i = 0, open = false;
  const draw = () => {
    const q = list[i % list.length], kn = qs.filter(x => D.known[x.id]).length;
    app.innerHTML = `<div class="top"><button id="back">← トップへ</button><span></span><span>おぼえた ${kn} / ${qs.length}</span></div>
    <div class="q card"><div class="tag">数字カード</div><h2>${esc(q.q)}</h2>${open ? `<div class="big">約${fmt(q.ans)}${esc(q.unit)}</div><p>${esc(q.factors[0].label)}</p>` : ''}</div>` +
    (open ? `<div class="row"><button class="go sub2" id="no">まだ</button><button class="go" id="yes">おぼえた</button></div>` : `<button class="go" id="show">答えを見る</button>`);
    $('back').onclick = home;
    if (open) {
      const nx = k => { if (k) D.known[q.id] = 1; else delete D.known[q.id]; save(); i++; open = false; draw(); };
      $('no').onclick = () => nx(0); $('yes').onclick = () => nx(1);
    } else $('show').onclick = () => { open = true; draw(); };
  };
  draw(); scrollTo(0, 0);
}

function guide() {
  app.innerHTML = `<div class="top"><button id="back">← トップへ</button></div><div class="guide">
  <h1><small>GUIDE</small>解き方ガイド</h1>
  <p class="lead">フェルミ推定は「正確な答え」を当てるものではありません。知らない数字を、知っている数字のかけ算で<b>桁が合うところまで</b>見積もる技術です。</p>
  <h2>5つの手順</h2>
  <ol>
  <li><b>何を数えるか決める。</b>「日本の」「1年間の」「家庭用の」など、範囲をはっきりさせます。</li>
  <li><b>式に分解する。</b>答えを「A × B × C」の形にします。それぞれが自分で見当のつく数字になるまで分けます。</li>
  <li><b>数字を置く。</b>人口1.2億、世帯5600万などの基準の数字と、自分の生活感覚（月に何回行くか、いくら払うか）を使います。</li>
  <li><b>計算する。</b>頭の数字と桁を分けて計算します。細かい数字は丸めてかまいません。</li>
  <li><b>たしかめる。</b>知っている数字と比べたり、別の分け方でも近い答えになるかを見ます。</li>
  </ol>
  <div class="ex"><b>例：日本の美容室の市場規模</b><br><code>1.2億人 × 70% × 年5回 × 5000円</code><br>＝ 1.2億 × 0.7 ＝ 8400万人 → × 5回 ＝ 4.2億回 → × 5000円 ＝ <code>約2兆円</code></div>
  <h2>8つの型</h2>
  <table>
  <tr><th>型</th><th>式のかたち</th></tr>
  <tr><td>かけ算分解型</td><td>数 × 1つあたり</td></tr>
  <tr><td>割合しぼりこみ型</td><td>母数 × 割合</td></tr>
  <tr><td>売上・市場規模型</td><td>人数 × 割合 × 回数 × 単価</td></tr>
  <tr><td>需要÷供給型</td><td>全体の需要 ÷ 1つがさばく量</td></tr>
  <tr><td>ストック÷年数型</td><td>持っている数 ÷ 使える年数</td></tr>
  <tr><td>人生スケール型</td><td>1日の量 × 365 × 年数</td></tr>
  <tr><td>単位そろえ型</td><td>全体の大きさ ÷ 1個の大きさ</td></tr>
  <tr><td>セグメント分け型</td><td>部分A ＋ 部分B ＋ 部分C</td></tr>
  </table>
  <p>問題を解いたあとの解説に、その問題の型とコツが出ます。「この問いはどの型か」を先に考えるくせをつけると、分解が速くなります。</p>
  <h2>細かい数字の出し方</h2>
  <p>式ができても、「回転寿司に行く人は何%？」「1回いくら？」のような数字で手が止まります。出し方には決まったやり方があります。</p>
  <ul>
  <li><b>割合は「身近な10人」で。</b>家族・友人・同僚を10人思い浮かべ、あてはまる人を数えます。6人なら60%。世代で差が大きいものは、子ども・現役・高齢者に分けて考えます。</li>
  <li><b>回数は期間をかえる。</b>年に何回かは出しにくいので、「週に1回＝年50回」「月に1回＝年12回」と直します。</li>
  <li><b>値段は「安い」と「高い」のあいだ。</b>500円〜2000円なら約1000円。足して2で割るのではなく、かけて平方根をとります。</li>
  <li><b>店や人がさばける量は「1時間 × 営業時間」。</b>1時間に10人 × 12時間 ＝ 1日120人。</li>
  <li><b>買い替えは「何年使うか」。</b>持っている数 ÷ 使う年数 ＝ 1年に売れる数。</li>
  <li><b>大きさは「ものさし」に置きかえる。</b>1円玉＝1g、ペットボトル＝20cm、水1L＝1kg、教室＝8m×8m×3m。</li>
  <li><b>わからないときは、はさみうち。</b>「100より多く1万より少ない」なら、まんなかの1000を置きます。</li>
  </ul>
  <p>ドリルでは、各因子の横の「考え方」を押すと、その数字の出し方が出ます。解いたあとの解説では「10人のうち約6人」「月に1回のペース」のように、数字の意味も読みかえて表示します。</p>
  <h2>計算を速くするコツ</h2>
  <ul>
  <li><b>万・億・兆で考える。</b>万 × 万 ＝ 億、万 × 億 ＝ 兆。ゼロを数えるより速くて安全です。</li>
  <li><b>丸める。</b>365日は約400日、12か月は約10か月としても、桁は変わりません。</li>
  <li><b>割合は4段階。</b>1%・10%・30%・50%のどれに近いかだけ決めます。</li>
  <li><b>1年＝約3000万秒、一生＝約3万日。</b>時間の換算はこの2つでほぼ足ります。</li>
  <li><b>上と下からはさむ。</b>「100より多く1万より少ない」なら、あいだの1000を置きます。</li>
  </ul>
  <h2>まずおぼえたい数字</h2>
  <table>
  <tr><td>日本の人口</td><td>1.2億人</td></tr><tr><td>日本の世帯数</td><td>5600万世帯</td></tr>
  <tr><td>1学年の人数</td><td>約100万人</td></tr><tr><td>就業者数</td><td>6800万人</td></tr>
  <tr><td>乗用車の台数</td><td>6200万台</td></tr><tr><td>コンビニの数</td><td>5.6万店</td></tr>
  <tr><td>名目GDP</td><td>600兆円</td></tr><tr><td>世界の人口</td><td>82億人</td></tr>
  </table>
  <button class="go" id="g-cards">数字カードでおぼえる</button>
  <p class="note">このサイトの数字は、桁をつかむための概算です。正確な統計値が必要なときは、公的な統計を確認してください。</p></div>`;
  $('back').onclick = home; $('g-cards').onclick = cards;
  scrollTo(0, 0);
}
home();
