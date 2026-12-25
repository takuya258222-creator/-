const LEVELS = parseQuestions(RAW);
LEVELS.forEach((l, i) => l.qs.forEach(q => q.lv = i));
const ALL = LEVELS.flatMap(l => l.qs);
const INFO = [
  ['基', 'まずは基準になる数字をおぼえる'],
  ['初', '2〜3個のかけ算・わり算で出す'],
  ['中', '市場規模やお店の数を組み立てる'],
  ['上', '長い分解と単位の変換に挑戦']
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

let S = null;

function home() {
  S = null;
  const miss = ALL.filter(q => D.miss[q.id]).length, cleared = ALL.filter(q => D.done[q.id]).length;
  app.innerHTML = `<h1><small>FERMI ESTIMATION</small>フェルミ推定ドリル</h1>
  <p class="lead">「日本に電柱は何本？」のような問いを、知っている数字のかけ算で見積もる練習帳です。全${ALL.length}問、ボタンを押すだけで解けます。</p>
  <div class="stats"><div><b>${cleared}</b>クリアした問題</div><div><b>${D.a ? Math.round(D.c / D.a * 100) + '%' : '–'}</b>正答率</div><div><b>${miss}</b>復習待ち</div></div>
  <div class="sec">レベル別ドリル</div>` +
  LEVELS.map((l, i) => {
    const n = l.qs.filter(q => D.done[q.id]).length;
    return `<button class="lv" data-lv="${i}"><div class="mark">${INFO[i][0]}</div><div><b>${l.name}</b><span>${INFO[i][1]}</span></div>
    <div class="cnt"><i>${n}</i> / ${l.qs.length}</div><div class="bar"><div style="width:${n / l.qs.length * 100}%"></div></div></button>`;
  }).join('') +
  `<div class="sec">学ぶ・ためす</div><div class="tools">
  <button class="tool" id="t-guide"><b>解き方ガイド</b><span>5つの手順と7つの型</span></button>
  <button class="tool" id="t-cards"><b>数字カード</b><span>基準の数字${LEVELS[0].qs.length}個を暗記</span></button>
  <button class="tool" id="t-miss" ${miss ? '' : 'disabled'}><b>まちがい復習</b><span>${miss ? miss + '問がたまっています' : 'まちがえた問題はありません'}</span></button>
  <button class="tool" id="t-all"><b>ランダム10問</b><span>全レベルからまぜて出題</span></button>
  <button class="tool wide" id="t-test"><b>実力テスト（20問）</b><span>4レベルから5問ずつ。時間をはかってランクを判定します</span></button></div>
  <p class="note">数字はすべて「桁をつかむ」ための概算です。フェルミ推定では、桁が合っていれば正解と考えます。記録はこの端末のブラウザに保存されます。</p>`;
  app.querySelectorAll('.lv').forEach(b => b.onclick = () => startLevel(+b.dataset.lv));
  $('t-guide').onclick = guide;
  $('t-cards').onclick = cards;
  $('t-miss').onclick = () => begin(shuffle(ALL.filter(q => D.miss[q.id])).slice(0, ROUND), 'まちがい復習', home);
  $('t-all').onclick = function again() { begin(shuffle(ALL.slice()).slice(0, ROUND), 'ランダム10問', again); };
  $('t-test').onclick = function again() {
    begin(LEVELS.flatMap(l => shuffle(l.qs.slice()).slice(0, 5)), '実力テスト', again, true);
  };
  scrollTo(0, 0);
}

function startLevel(lv) {
  const qs = LEVELS[lv].qs;
  const list = shuffle(qs.filter(q => !D.done[q.id])).concat(shuffle(qs.filter(q => D.done[q.id]))).slice(0, ROUND);
  begin(shuffle(list), LEVELS[lv].name, () => startLevel(lv));
}

function begin(list, title, again, test) {
  S = { list, title, again, test, i: 0, marks: [], mode: 'choice', t0: Date.now() };
  setup();
}

function setup() {
  const q = S.list[S.i];
  S.answered = false; S.picked = null; S.hint = false;
  const off = Math.random() * 4 | 0;
  S.opts = [0, 1, 2, 3].map(k => q.ans * Math.pow(10, k - off));
  S.steps = q.factors.map(f => {
    if (f.fixed) return { opts: null, pick: f.v };
    let m;
    if (f.pct) m = shuffle([[0.1, 1, 3], [0.1, 0.3, 1], [0.3, 1, 3], [0.01, 0.1, 1]].filter(a => a[2] * f.v <= 1))[0] || [0.01, 0.1, 1];
    else m = [[1, 10, 100], [0.1, 1, 10], [0.01, 0.1, 1]][Math.random() * 3 | 0];
    return { opts: m.map(x => f.v * x), pick: null };
  });
  if (q.factors.length < 2) S.mode = 'choice';
  render(true);
}

function breakdown(q, showVals) {
  if (q.factors.length < 2) return showVals ? `<div class="fx"><h3>おぼえておこう</h3>${esc(q.factors[0].label)}</div>` : '';
  const k = kata(q);
  return `<div class="fx"><h3>${showVals ? '分解のしかた（一例）' : 'ヒント：こう分解する'}</h3><ol>` +
    q.factors.map((f, i) => `<li><span>${i ? (f.div ? '÷ ' : '× ') : (f.div ? '÷ ' : '')}${esc(f.label)}</span>${showVals ? `<b>${esc(f.raw)}</b>` : ''}</li>`).join('') +
    `</ol>${showVals ? `<div class="sum"><span>答え</span><b>約${fmt(q.ans)}${esc(q.unit)}</b></div>` : ''}` +
    (k ? `<div class="kata"><b>${k[0]}</b>${showVals ? k[1] : ''}</div>` : '') + `</div>`;
}

function render(top) {
  const q = S.list[S.i], multi = q.factors.length > 1;
  let h = `<div class="top"><button id="back">← やめる</button><div class="dots">${S.list.map((_, i) =>
    `<i class="${i < S.marks.length ? (S.marks[i] ? 'o' : 'x') : i === S.i ? 'c' : ''}"></i>`).join('')}</div><span>${S.i + 1} / ${S.list.length}</span></div>`;
  h += `<div class="q"><div class="tag">${LEVELS[q.lv].name}</div><h2>${esc(q.q)}</h2>${S.answered ? `<div class="stamp ${S.ok ? '' : 'ng'}">${S.ok ? '正解' : 'おしい'}</div>` : ''}</div>`;
  if (multi) h += `<div class="tabs"><button data-m="choice" aria-pressed="${S.mode === 'choice'}" ${S.answered ? 'disabled' : ''}>4択で答える</button><button data-m="steps" aria-pressed="${S.mode === 'steps'}" ${S.answered ? 'disabled' : ''}>分解して解く</button></div>`;
  if (S.mode === 'choice') {
    h += `<div class="ch">` + S.opts.map((v, k) => {
      const right = Math.abs(Math.log10(v / q.ans)) < 0.01;
      const cls = S.answered ? (right ? 'right' : k === S.picked ? 'wrong' : '') : '';
      return `<button data-k="${k}" class="${cls}" ${S.answered ? 'disabled' : ''}>${fmt(v)}<small>${esc(q.unit)}</small></button>`;
    }).join('') + `</div>`;
    if (!S.answered && multi) h += S.hint ? breakdown(q, false) : `<button class="hint" id="hint">ヒントを見る</button>`;
  } else {
    h += q.factors.map((f, i) => {
      const st = S.steps[i];
      const body = st.opts ? `<div class="op">` + st.opts.map((v, k) => {
        const right = Math.abs(v / f.v - 1) < 1e-9;
        const cls = S.answered ? (right ? 'right' : st.pick === v ? 'wrong' : '') : '';
        return `<button data-s="${i}" data-k="${k}" class="${cls}" aria-pressed="${!S.answered && st.pick === v}" ${S.answered ? 'disabled' : ''}>${fmtF(v, f.pct)}</button>`;
      }).join('') + `</div>` : `<div class="given">${esc(f.raw)}（決まった数）</div>`;
      return `<div class="st"><p><em>${i ? (f.div ? '÷' : '×') : (f.div ? '÷' : '①')}</em>${esc(f.label)}</p>${body}</div>`;
    }).join('');
    if (!S.answered) h += `<button class="go" id="calc" ${S.steps.some(s => s.pick == null) ? 'disabled' : ''}>計算する</button>`;
    else h += `<div class="fx"><div class="sum"><span>あなたの見積もり</span><b>約${fmt(S.mine)}${esc(q.unit)}</b></div></div>`;
  }
  if (S.answered) h += breakdown(q, true) + `<button class="go" id="next">${S.i + 1 < S.list.length ? '次の問題へ' : '結果を見る'}</button>`;
  app.innerHTML = h;
  $('back').onclick = home;
  app.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; render(); });
  app.querySelectorAll('.ch button').forEach(b => b.onclick = () => {
    S.picked = +b.dataset.k;
    finish(Math.abs(Math.log10(S.opts[S.picked] / q.ans)) < 0.01);
  });
  app.querySelectorAll('.op button').forEach(b => b.onclick = () => { const st = S.steps[+b.dataset.s]; st.pick = st.opts[+b.dataset.k]; render(); });
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on('hint', () => { S.hint = true; render(); });
  on('calc', () => {
    let v = 1;
    q.factors.forEach((f, i) => v = f.div ? v / S.steps[i].pick : v * S.steps[i].pick);
    S.mine = v;
    finish(Math.abs(Math.log10(v / q.ans)) < 0.5);
  });
  on('next', () => { S.i++; S.i < S.list.length ? setup() : result(); });
  if (top) scrollTo(0, 0);
}

function finish(ok) {
  const q = S.list[S.i];
  S.answered = true; S.ok = ok; S.marks.push(ok);
  D.a++; if (ok) { D.c++; D.done[q.id] = 1; delete D.miss[q.id]; } else D.miss[q.id] = 1;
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
  const wrong = S.list.filter((q, i) => !S.marks[i]);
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
  <h2>7つの型</h2>
  <table>
  <tr><th>型</th><th>式のかたち</th></tr>
  <tr><td>かけ算分解型</td><td>数 × 1つあたり</td></tr>
  <tr><td>割合しぼりこみ型</td><td>母数 × 割合</td></tr>
  <tr><td>売上・市場規模型</td><td>人数 × 割合 × 回数 × 単価</td></tr>
  <tr><td>需要÷供給型</td><td>全体の需要 ÷ 1つがさばく量</td></tr>
  <tr><td>ストック÷年数型</td><td>持っている数 ÷ 使える年数</td></tr>
  <tr><td>人生スケール型</td><td>1日の量 × 365 × 年数</td></tr>
  <tr><td>単位そろえ型</td><td>全体の大きさ ÷ 1個の大きさ</td></tr>
  </table>
  <p>問題を解いたあとの解説に、その問題の型とコツが出ます。「この問いはどの型か」を先に考えるくせをつけると、分解が速くなります。</p>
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
