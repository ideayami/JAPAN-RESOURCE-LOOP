import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app が見つかりません');

const PREFECTURES = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];
const CATEGORIES = ['金属端材','木材','プラスチック','紙・段ボール','建設資材','工業部品','包装資材','農業資材','中古設備','余剰在庫','製造副産物','家具','家電','パソコン・周辺機器','衣類','書籍','食品関連','その他再利用可能な製品'];
const FACILITY_TYPES = ['資源化等施設','リユース・リペア施設','粗大ごみ処理施設','焼却施設','保管施設','最終処分場'];
const POINT_KINDS = ['リサイクル拠点','廃棄物中継・処理施設','スクラップヤード'];
const MATERIALS = ['缶','びん','ペットボトル','紙類','段ボール','新聞','雑誌','プラスチック','金属くず','衣類','書籍','小型家電','電池','紙パック','ガラス'];

interface Meta { source: string; sourceUrl: string; license: string; fetchedAt: string; period: string; note: string }
type Row = Array<string | number | null>;
interface DataFile { meta: Meta; fields: string[]; rows: Row[] }
interface PrefStat { pref: string; population: number | null; totalWasteT: number | null; perCapitaG: number | null; directRecycleT: number | null; recycleRate: number | null; recycleRateExGroup: number | null; finalDisposalT: number | null }
interface Summary { facilityCounts: Record<string, number>; facilityTotal: number; osmTotal: number; osmNamed: number; statsRows: number; fetchedAt: string }
interface Entry { kind: string; title: string; category: string; quantity: string }

const cache = new Map<string, Promise<unknown>>();
function loadJson<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then((r) => {
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return r.json() as Promise<unknown>;
    }));
  }
  return cache.get(path) as Promise<T>;
}
async function loadRows(base: string, parts: number): Promise<{ meta: Meta; rows: Row[] }> {
  const files = await Promise.all(
    Array.from({ length: parts }, (_, i) => loadJson<DataFile>(`data/${base}-${i + 1}.json`)),
  );
  return { meta: files[0]!.meta, rows: files.flatMap((f) => f.rows) };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
const fmt = (v: string | number | null | undefined): string =>
  v === null || v === undefined || v === '' ? '未取得' : typeof v === 'number' ? v.toLocaleString('ja-JP') : v;

app.innerHTML = `
  <header class="site-header">
    <div class="site-header-inner">
      <a class="site-logo" href="#/">JAPAN RESOURCE LOOP</a>
      <nav class="site-nav" aria-label="メインナビゲーション">
        <a href="#/">トップ</a>
        <a href="#/facilities">施設検索</a>
        <a href="#/points">回収拠点</a>
        <a href="#/stats">都道府県統計</a>
        <a href="#/categories">資源分類</a>
        <a href="#/register">資源登録</a>
        <a href="#/regions">地域別</a>
        <a href="#/sources">データソース</a>
        <a href="#/about">運用方針</a>
      </nav>
    </div>
  </header>
  <main id="page-root" class="site-main"></main>
  <footer class="site-footer">
    <p>JAPAN RESOURCE LOOP — 全国資源循環・リユース・リサイクルネットワーク</p>
    <p>開発・運用は完全無料です。廃棄物処理の許可や安全性を保証するものではありません。</p>
    <p>施設・統計データ：環境省「一般廃棄物処理実態調査結果」令和6年度調査を加工して作成（PDL1.0）。回収拠点：© OpenStreetMap contributors（ODbL）。</p>
  </footer>`;
const rootElement = app.querySelector<HTMLElement>('#page-root');
if (!rootElement) throw new Error('#page-root が見つかりません');
const root: HTMLElement = rootElement;

function notice(): HTMLElement {
  return el('p', 'lead', '公式情報または確認済み情報と、利用者からの未確認投稿を区別します。廃棄物と有価物の区分をAIだけで決定しません。許可を確認できない事業者を許可業者として表示しません。');
}

function metaBlock(meta: Meta): HTMLElement {
  const box = el('div', 'card notice');
  const link = el('a', '', meta.sourceUrl);
  link.href = meta.sourceUrl; link.target = '_blank'; link.rel = 'noopener noreferrer';
  const p1 = el('p', 'meta', `出典：${meta.source}（`);
  p1.append(link, document.createTextNode('）'));
  box.append(p1,
    el('p', 'meta', `利用条件：${meta.license}／対象期間：${meta.period}／取得日：${meta.fetchedAt}`),
    el('p', 'meta', meta.note));
  return box;
}

function loading(page: HTMLElement): HTMLElement {
  const p = el('p', '', '実データを読み込んでいます…');
  page.append(p);
  return p;
}
function loadError(page: HTMLElement, err: unknown): void {
  page.append(el('p', '', `データの読み込みに失敗しました（${err instanceof Error ? err.message : '不明なエラー'}）。時間をおいて再読み込みしてください。数値を推測で表示することはしません。`));
}

function selectInput(label: string, options: string[], allLabel: string): HTMLSelectElement {
  const sel = el('select', 'input inline-input');
  sel.setAttribute('aria-label', label);
  const all = el('option', '', allLabel); all.value = ''; sel.append(all);
  for (const o of options) { const opt = el('option', '', o); opt.value = o; sel.append(opt); }
  return sel;
}

function loadEntries(): Entry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem('japan-resource-loop:entries') ?? '[]') as Entry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

async function renderHome(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '捨てる資源を、未来の価値へ'), notice());
  const stats = el('div', 'card-grid');
  page.append(stats);
  const grid = el('div', 'card-grid');
  const cards: Array<[string, string, string]> = [
    ['施設検索', '環境省公表の一般廃棄物処理施設を検索', '#/facilities'],
    ['回収拠点', 'OpenStreetMapのリサイクル拠点を検索', '#/points'],
    ['都道府県統計', 'リサイクル率・1人1日排出量の一覧', '#/stats'],
    ['資源分類一覧', '余剰資材・リユース品目', '#/categories'],
    ['資源登録', '提供・需要を登録（このブラウザ内）', '#/register'],
    ['地域別資源循環情報', '47都道府県の施設数と統計', '#/regions'],
    ['データソース', '公的情報源と利用条件', '#/sources'],
    ['運用方針', '法令・安全と無料運用', '#/about'],
  ];
  for (const [title, text, href] of cards) {
    const card = el('article', 'card');
    const link = el('a', 'button secondary', '開く');
    link.href = href;
    card.append(el('h3', '', title), el('p', '', text), link);
    grid.append(card);
  }
  page.append(grid);
  root.replaceChildren(page);
  try {
    const s = await loadJson<Summary>('data/summary.json');
    const items: Array<[string, string]> = [
      [fmt(s.facilityTotal), '公表施設（環境省・令和6年度）'],
      [fmt(s.osmTotal), '回収拠点（OpenStreetMap）'],
      ['47', '都道府県の廃棄物・リサイクル統計'],
      [s.fetchedAt, 'データ取得日'],
    ];
    for (const [value, label] of items) {
      const card = el('article', 'card stat-card');
      card.append(el('p', 'stat-value', value), el('p', 'stat-label', label));
      stats.append(card);
    }
    const breakdown = el('p', 'meta',
      '施設の内訳：' + FACILITY_TYPES.map((t) => `${t} ${fmt(s.facilityCounts[t] ?? 0)}件`).join('／'));
    page.insertBefore(breakdown, grid);
  } catch (err) { loadError(page, err); }
}

async function renderFacilities(params: URLSearchParams): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '全国施設検索（環境省公表データ）'), notice(),
    el('p', '', '環境省「一般廃棄物処理実態調査」令和6年度調査で公表された一般廃棄物処理施設の一覧です。産業廃棄物の許可業者一覧ではありません。搬入可否・料金・営業時間は未確認のため、各施設・自治体の公式情報で確認してください。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: { meta: Meta; rows: Row[] };
  try { data = await loadRows('facilities', 4); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();

  const controls = el('div', 'row');
  const search = el('input', 'input');
  search.placeholder = '施設名・自治体名・所在地・処理対象で検索';
  search.setAttribute('aria-label', '施設名・自治体名・所在地・処理対象で検索');
  const prefSel = selectInput('都道府県で絞り込み', PREFECTURES, '都道府県：すべて');
  const typeSel = selectInput('施設種別で絞り込み', FACILITY_TYPES, '施設種別：すべて');
  const sortSel = selectInput('並び順', ['年間処理量の多い順', '施設名順'], '並び順：都道府県順');
  if (params.get('pref')) prefSel.value = params.get('pref') ?? '';
  if (params.get('type')) typeSel.value = params.get('type') ?? '';
  controls.append(search, prefSel, typeSel, sortSel);
  const count = el('p', 'meta', '');
  const list = el('div', 'card-grid');
  const more = el('button', 'button secondary', 'さらに表示');
  more.type = 'button';
  let shown = 60;

  const annualLabel = (type: string) => type === '保管施設' ? '年間保管量' : type === '最終処分場' ? '年間埋立量' : '年間処理量';
  const capLabel = (type: string) => type === '最終処分場' ? '残余容量（㎥）' : '処理能力（t/日）';

  const draw = () => {
    const q = search.value.trim();
    let rows = data.rows.filter((r) =>
      (!prefSel.value || r[1] === prefSel.value) &&
      (!typeSel.value || r[0] === typeSel.value) &&
      (!q || [r[2], r[3], r[4], r[6], r[9]].some((v) => String(v ?? '').includes(q))));
    if (sortSel.value === '年間処理量の多い順') rows = [...rows].sort((a, b) => Number(b[5] ?? -1) - Number(a[5] ?? -1));
    else if (sortSel.value === '施設名順') rows = [...rows].sort((a, b) => String(a[3]).localeCompare(String(b[3]), 'ja'));
    count.textContent = `該当 ${fmt(rows.length)}件（全${fmt(data.rows.length)}件中）／${fmt(Math.min(shown, rows.length))}件を表示中`;
    list.replaceChildren();
    for (const r of rows.slice(0, shown)) {
      const card = el('article', 'card');
      card.append(el('h3', '', String(r[3])),
        el('p', 'meta', `${r[0]}／${r[1]} ${r[2]}`),
        el('p', '', `所在地：${fmt(r[4])}`),
        el('p', '', `${annualLabel(String(r[0]))}：${fmt(r[5])} t/年度`),
        el('p', '', `処理対象・対象品目：${fmt(r[6])}`));
      if (r[7] !== null && r[7] !== '') card.append(el('p', '', `${capLabel(String(r[0]))}：${fmt(r[7])}`));
      if (r[8] !== null && r[8] !== '') card.append(el('p', '', `使用開始年度：${fmt(r[8])}年度`));
      if (r[9]) card.append(el('p', 'meta', `区分・方式等：${r[9]}`));
      list.append(card);
    }
    if (!rows.length) list.append(el('p', '', '該当する施設がありません。条件を変えてください。'));
    more.style.display = rows.length > shown ? '' : 'none';
  };
  for (const input of [search, prefSel, typeSel, sortSel]) {
    input.addEventListener('input', () => { shown = 60; draw(); });
  }
  more.addEventListener('click', () => { shown += 60; draw(); });
  draw();
  page.append(controls, count, list, more, metaBlock(data.meta));
}

async function renderPoints(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '回収拠点検索（OpenStreetMap）'), notice(),
    el('p', '', 'OpenStreetMapに登録されたリサイクル拠点・廃棄物中継施設・スクラップヤードです。利用者投稿ベースのため、名称・営業時間・回収品目が未確認のものを含みます。許可業者であることや現在の営業状況を保証しません。利用前に現地・公式情報で確認してください。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: { meta: Meta; rows: Row[] };
  try { data = await loadRows('osm-points', 2); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();

  const controls = el('div', 'row');
  const search = el('input', 'input');
  search.placeholder = '名称・運営者・住所で検索';
  search.setAttribute('aria-label', '名称・運営者・住所で検索');
  const prefSel = selectInput('都道府県で絞り込み', PREFECTURES, '都道府県：すべて');
  const kindSel = selectInput('種別で絞り込み', POINT_KINDS, '種別：すべて');
  const matSel = selectInput('回収品目で絞り込み', MATERIALS, '回収品目：すべて');
  controls.append(search, prefSel, kindSel, matSel);
  const count = el('p', 'meta', '');
  const list = el('div', 'card-grid');
  const more = el('button', 'button secondary', 'さらに表示');
  more.type = 'button';
  let shown = 60;

  const draw = () => {
    const q = search.value.trim();
    const rows = data.rows.filter((r) =>
      (!prefSel.value || r[3] === prefSel.value) &&
      (!kindSel.value || r[1] === kindSel.value) &&
      (!matSel.value || String(r[5] ?? '').includes(matSel.value)) &&
      (!q || [r[0], r[4], r[6]].some((v) => String(v ?? '').includes(q))));
    count.textContent = `該当 ${fmt(rows.length)}件（全${fmt(data.rows.length)}件中）／${fmt(Math.min(shown, rows.length))}件を表示中。名称未登録の拠点は「名称未登録」と表示します。`;
    list.replaceChildren();
    for (const r of rows.slice(0, shown)) {
      const card = el('article', 'card');
      card.append(el('h3', '', r[0] ? String(r[0]) : '名称未登録'),
        el('p', 'meta', `${r[1]}${r[2] ? `（${r[2]}）` : ''}／${r[3] ? r[3] : '都道府県未判定'}${r[4] ? ` ${r[4]}` : ''}`),
        el('p', '', `回収品目：${r[5] ? r[5] : '未確認'}`),
        el('p', '', `運営者：${r[6] ? r[6] : '未確認'}／営業時間：${r[7] ? r[7] : '未確認'}`));
      const map = el('a', 'button secondary', '地図で見る');
      map.href = `https://www.openstreetmap.org/${r[11]}`;
      map.target = '_blank'; map.rel = 'noopener noreferrer';
      card.append(map);
      if (r[8]) {
        const web = el('a', 'button secondary', '公式サイト');
        web.href = String(r[8]); web.target = '_blank'; web.rel = 'noopener noreferrer';
        card.append(document.createTextNode(' '), web);
      }
      list.append(card);
    }
    if (!rows.length) list.append(el('p', '', '該当する拠点がありません。条件を変えてください。'));
    more.style.display = rows.length > shown ? '' : 'none';
  };
  for (const input of [search, prefSel, kindSel, matSel]) {
    input.addEventListener('input', () => { shown = 60; draw(); });
  }
  more.addEventListener('click', () => { shown += 60; draw(); });
  draw();
  page.append(controls, count, list, more, metaBlock(data.meta));
}

async function renderStats(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '都道府県別 廃棄物・リサイクル統計'), notice(),
    el('p', '', '環境省「一般廃棄物処理実態調査」令和6年度実績の都道府県別集計です。リサイクル率Rは集団回収量を含み、R′は集団回収量を除いた値です。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: { meta: Meta; rows: PrefStat[] };
  try { data = await loadJson('data/pref-stats.json'); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();

  const sortSel = selectInput('並び順', ['リサイクル率の高い順', '1人1日排出量の少ない順', 'ごみ総排出量の多い順'], '並び順：都道府県順');
  const wrap = el('div', 'table-wrap');
  const draw = () => {
    let rows = [...data.rows];
    if (sortSel.value === 'リサイクル率の高い順') rows.sort((a, b) => (b.recycleRate ?? -1) - (a.recycleRate ?? -1));
    else if (sortSel.value === '1人1日排出量の少ない順') rows.sort((a, b) => (a.perCapitaG ?? 1e9) - (b.perCapitaG ?? 1e9));
    else if (sortSel.value === 'ごみ総排出量の多い順') rows.sort((a, b) => (b.totalWasteT ?? -1) - (a.totalWasteT ?? -1));
    const table = el('table', 'data-table');
    const thead = el('thead');
    const hr = el('tr');
    for (const h of ['都道府県', '総人口（人）', 'ごみ総排出量（t）', '1人1日排出量（g）', '直接資源化量（t）', 'リサイクル率R（％）', 'リサイクル率R′（％）', '最終処分量（t）']) {
      hr.append(el('th', '', h));
    }
    thead.append(hr);
    const tbody = el('tbody');
    for (const r of rows) {
      const tr = el('tr', r.pref === '全国' ? 'total-row' : '');
      const rateCell = el('td');
      const bar = el('span', 'rate-bar');
      const fill = el('span', 'rate-fill');
      fill.style.width = `${Math.min(100, Math.max(0, r.recycleRate ?? 0))}%`;
      bar.append(fill);
      rateCell.append(bar, document.createTextNode(` ${fmt(r.recycleRate)}`));
      tr.append(el('td', '', r.pref), el('td', '', fmt(r.population)), el('td', '', fmt(r.totalWasteT)),
        el('td', '', fmt(r.perCapitaG)), el('td', '', fmt(r.directRecycleT)), rateCell,
        el('td', '', fmt(r.recycleRateExGroup)), el('td', '', fmt(r.finalDisposalT)));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.replaceChildren(table);
  };
  sortSel.addEventListener('input', draw);
  draw();
  page.append(sortSel, wrap, metaBlock(data.meta));
}

function renderCategories(): void {
  const page = el('section', '');
  page.append(el('h1', '', '資源分類一覧'), notice());
  const grid = el('div', 'card-grid');
  for (const category of CATEGORIES) {
    const card = el('article', 'card');
    const link = el('a', 'button secondary', '回収拠点を探す');
    link.href = '#/points';
    card.append(el('h3', '', category),
      el('p', '', '安全性や法令上の制限がある製品は、登録・流通対象を制限します。'),
      link);
    grid.append(card);
  }
  page.append(grid);
  root.replaceChildren(page);
}

function renderRegister(): void {
  const page = el('section', '');
  page.append(el('h1', '', '資源提供・需要登録'), notice(),
    el('p', '', '登録内容はこのブラウザ内にのみ保存され、公開されません。初期段階ではサイト内決済や配送手配は行わず、当事者間の問い合わせ・調整を支援する設計です。有害物質・危険物は登録しないでください。'));
  const key = 'japan-resource-loop:entries';
  let items = loadEntries();
  const card = el('div', 'card');
  const draw = () => {
    card.replaceChildren();
    if (!items.length) card.append(el('p', '', '登録はまだありません。'));
    for (const item of items) {
      const row = el('div', 'row task-row');
      const del = el('button', 'button secondary', '削除');
      del.type = 'button';
      del.addEventListener('click', () => {
        if (!window.confirm(`「${item.title}」を削除しますか？`)) return;
        items = items.filter((x) => x !== item);
        localStorage.setItem(key, JSON.stringify(items));
        draw();
      });
      row.append(el('span', '', `${item.kind}：${item.title}／分類：${item.category}／数量：${item.quantity || '未入力'}`), del);
      card.append(row);
    }
  };
  draw();
  const form = el('form', 'form');
  const kind = el('select', 'input');
  for (const k of ['提供','需要']) { const opt = el('option', '', k); opt.value = k; kind.append(opt); }
  const title = el('input', 'input'); title.required = true; title.placeholder = '資源名';
  const category = el('select', 'input');
  for (const c of CATEGORIES) { const opt = el('option', '', c); opt.value = c; category.append(opt); }
  const quantity = el('input', 'input'); quantity.placeholder = '数量・単位（例：10kg）';
  const add = el('button', 'button', '登録する'); add.type = 'submit';
  form.append(kind, title, category, quantity, add);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    items.unshift({ kind: kind.value, title: title.value.trim(), category: category.value, quantity: quantity.value.trim() });
    localStorage.setItem(key, JSON.stringify(items));
    draw();
    form.reset();
  });
  page.append(card, form);
  root.replaceChildren(page);
}

async function renderRegions(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '地域別資源循環情報'), notice(),
    el('p', '', '都道府県ごとの公表施設数（環境省・令和6年度）と、リサイクル率・1人1日排出量です。カードからその都道府県の施設一覧へ移動できます。'));
  const search = el('input', 'input');
  search.placeholder = '都道府県名で検索';
  search.setAttribute('aria-label', '都道府県名で検索');
  const list = el('div', 'card-grid');
  page.append(search, list);
  const wait = loading(page);
  root.replaceChildren(page);
  let stats: { meta: Meta; rows: PrefStat[] };
  let facilities: { meta: Meta; rows: Row[] };
  try {
    [stats, facilities] = await Promise.all([loadJson<{ meta: Meta; rows: PrefStat[] }>('data/pref-stats.json'), loadRows('facilities', 4)]);
  } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();
  const counts = new Map<string, number>();
  for (const r of facilities.rows) counts.set(String(r[1]), (counts.get(String(r[1])) ?? 0) + 1);
  const byPref = new Map(stats.rows.map((r) => [r.pref, r]));
  const draw = () => {
    list.replaceChildren();
    for (const pref of PREFECTURES.filter((p) => p.includes(search.value.trim()))) {
      const st = byPref.get(pref);
      const card = el('article', 'card');
      const link = el('a', 'button secondary', '施設一覧を見る');
      link.href = `#/facilities?pref=${encodeURIComponent(pref)}`;
      card.append(el('h3', '', pref),
        el('p', '', `公表施設：${fmt(counts.get(pref) ?? 0)}件`),
        el('p', '', `リサイクル率R：${st ? fmt(st.recycleRate) : '未取得'}％／1人1日排出量：${st ? fmt(st.perCapitaG) : '未取得'}g`),
        el('p', '', `ごみ総排出量：${st ? fmt(st.totalWasteT) : '未取得'}t（令和6年度）`),
        link);
      list.append(card);
    }
    if (!list.children.length) list.append(el('p', '', '該当する都道府県がありません。'));
  };
  search.addEventListener('input', draw);
  draw();
  page.append(metaBlock(stats.meta));
}

const SOURCES = [
  { name: '環境省 一般廃棄物処理実態調査結果（令和6年度）', url: 'https://www.env.go.jp/recycle/waste_tech/ippan/r6/index.html', note: '施設別整備状況（資源化等・リユース/リペア・粗大ごみ・焼却・保管・最終処分場）と都道府県別ごみ処理概要を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。出典記載と加工表示のうえ利用しています。' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', note: 'リサイクル拠点・廃棄物中継施設・スクラップヤードを取り込んでいます。利用条件：ODbL（© OpenStreetMap contributors）。都道府県判定にはNatural Earth（パブリックドメイン）の県境を使っています。' },
  { name: '経済産業省', url: 'https://www.meti.go.jp/', note: '資源循環・産業関連統計（公式リンクのみ。取り込みは利用条件確認後に段階実装）' },
  { name: '国土交通省', url: 'https://www.mlit.go.jp/', note: '建設副産物・建設リサイクル情報（公式リンクのみ）' },
  { name: 'e-Stat', url: 'https://www.e-stat.go.jp/', note: '公的統計（公式リンクのみ）' },
  { name: 'data.go.jp', url: 'https://www.data.go.jp/', note: '政府データカタログ（公式リンクのみ）' },
];

function renderSources(): void {
  const page = el('section', '');
  page.append(el('h1', '', 'データソース・更新状況'), notice(),
    el('p', '', '利用条件を確認できた公式・公開データだけを取り込み、出典・取得日・対象期間・利用条件を各ページに表示します。利用条件を確認できないデータは取得・公開せず、公式リンクに留めます。未確認・未取得の項目はそのまま表示し、数値を推測で埋めることはしません。'));
  const grid = el('div', 'card-grid');
  for (const source of SOURCES) {
    const card = el('article', 'card');
    const link = el('a', 'button secondary', '公式ページを開く');
    link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    card.append(el('h3', '', source.name), el('p', '', source.note), link);
    grid.append(card);
  }
  page.append(grid);
  root.replaceChildren(page);
}

function renderAbout(): void {
  const page = el('section', '');
  page.append(el('h1', '', '運用方針'),
    el('p', 'lead', '開発・運用は完全無料です。有料API・従量課金・自動アップグレード・自動チャージ・クレジットカード登録が必要な構成は採用しません。無料枠を超えた場合は処理を停止・制限します。'),
    el('p', '', 'AIは資源分類・再利用候補の補助に限定します。廃棄物該当性や法的区分を確定せず、根拠のないCO2削減量や環境効果を生成しません。'),
    el('p', '', '許可が必要な処理・運搬を無資格者に仲介しません。掲載施設・拠点が許可業者であることを保証するものではなく、取引の当事者間で必要な契約・許認可を確認してください。'),
    el('p', '', '危険物取引は制限し、初期段階では決済・配送手配を行いません。'));
  root.replaceChildren(page);
}

function route(): void {
  const hash = location.hash || '#/';
  const [path = '', query] = hash.split('?');
  const params = new URLSearchParams(query ?? '');
  if (path.startsWith('#/facilities') || path.startsWith('#/search')) void renderFacilities(params);
  else if (path.startsWith('#/points')) void renderPoints();
  else if (path.startsWith('#/stats')) void renderStats();
  else if (path.startsWith('#/categories')) renderCategories();
  else if (path.startsWith('#/register')) renderRegister();
  else if (path.startsWith('#/regions')) void renderRegions();
  else if (path.startsWith('#/sources')) renderSources();
  else if (path.startsWith('#/about')) renderAbout();
  else void renderHome();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
