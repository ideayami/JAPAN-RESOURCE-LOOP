import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app が見つかりません');

const PREFECTURES = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];
const CATEGORIES = ['金属端材','木材','プラスチック','紙・段ボール','建設資材','工業部品','包装資材','農業資材','中古設備','余剰在庫','製造副産物','家具','家電','パソコン・周辺機器','衣類','書籍','食品関連','その他再利用可能な製品'];
const FACILITY_TYPES = ['資源化等施設','リユース・リペア施設','粗大ごみ処理施設','焼却施設','保管施設','最終処分場','ごみ燃料化施設','その他の施設（ごみ中間処理）','し尿処理施設・汚泥再生処理センター','コミュニティプラント'];
const POINT_KINDS = ['リサイクル拠点','廃棄物中継・処理施設','スクラップヤード'];
const MATERIALS = ['缶','びん','ペットボトル','紙類','段ボール','新聞','雑誌','プラスチック','金属くず','衣類','書籍','小型家電','電池','紙パック','ガラス'];

interface Meta { source: string; sourceUrl: string; license: string; fetchedAt: string; period: string; note: string }
type Row = Array<string | number | null>;
interface DataFile { meta: Meta; fields: string[]; rows: Row[] }
interface PrefStat { pref: string; population: number | null; totalWasteT: number | null; perCapitaG: number | null; directRecycleT: number | null; recycleRate: number | null; recycleRateExGroup: number | null; finalDisposalT: number | null }
interface Summary { facilityCounts: Record<string, number>; facilityTotal: number; osmTotal: number; osmNamed: number; statsRows: number; fetchedAt: string; cityTotal?: number; trendYears?: number; industrialKt?: number; industrialKinds?: number; applianceTotalK?: number; packagingCollectedT?: number; foodLoss10kt?: number; circularInputRate?: number; smallApplianceT?: number }
interface Recycle { applianceMeta: Meta; applianceTotalK: number; applianceItems: Row[]; applianceTrend: Row[]; appliancePref: Row[]; appliancePrefTotal: Row; packagingMeta: Meta; packaging: Row[]; packagingTotal: number[] }
interface Entry { kind: string; title: string; category: string; quantity: string; pref?: string }
interface Circular { flowMeta: Meta; indicators: Row[]; foodMeta: Meta; foodTrend: Row[]; foodBusiness: Row[]; foodHousehold: Row[]; foodTargets: Row[]; smallMeta: Meta; smallAppliance: Row[]; pcMeta: Meta; pc: Row[]; battery: Row[] }
interface Industrial { meta: Meta; totalKt: number; prevTotalKt: number; flow: Record<string, number>; kinds: Row[]; industries: Row[] }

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
        <a href="#/cities">市区町村統計</a>
        <a href="#/industrial">産業廃棄物</a>
        <a href="#/recycle">家電・容器包装</a>
        <a href="#/circular">資源循環の全体像</a>
        <a href="#/analysis">分析</a>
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
    ['都道府県統計', 'リサイクル率・1人1日排出量の一覧と全国推移', '#/stats'],
    ['市区町村統計', '全国市区町村の排出量・リサイクル率を検索', '#/cities'],
    ['産業廃棄物統計', '種類別19品目・業種別の排出量と処理状況（令和5年度）', '#/industrial'],
    ['家電・容器包装リサイクル実績', '家電4品目の引取・再商品化と容器包装の分別収集（環境省公表）', '#/recycle'],
    ['資源循環の全体像', '物質フロー指標・食品ロス・小型家電／パソコン／電池の公式実績', '#/circular'],
    ['分析ダッシュボード', '都道府県・市区町村ランキングと推移の変化（公表値から算出）', '#/analysis'],
    ['資源分類一覧', '余剰資材・リユース品目', '#/categories'],
    ['資源登録・マッチング補助', '提供・需要を登録し同分類の候補を表示（このブラウザ内）', '#/register'],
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
      [fmt(s.cityTotal ?? null), '市区町村等の廃棄物・リサイクル統計（令和6年度）'],
      [`${fmt(s.industrialKt ?? null)}千t`, '産業廃棄物 総排出量（令和5年度・推計）'],
      [`${fmt(s.applianceTotalK ?? null)}千台`, '廃家電4品目の引取台数（令和6年度・暫定集計）'],
      [`${fmt(s.packagingCollectedT ?? null)}t`, '容器包装の分別収集量（令和5年度）'],
      [`${fmt(s.foodLoss10kt ?? null)}万t`, '食品ロス発生量（令和5年度・推計）'],
      [`約${fmt(s.circularInputRate ?? null)}％`, '入口側の循環利用率（2023年度）'],
      [`${fmt(s.smallApplianceT ?? null)}t`, '小型家電の回収量（令和5年度）'],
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
  try { data = await loadRows('facilities', 6); } catch (err) { wait.remove(); loadError(page, err); return; }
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

  const annualLabel = (type: string) => type === '保管施設' ? '年間保管量' : type === '最終処分場' ? '年間埋立量' : type === 'コミュニティプラント' ? '汚水処理量' : '年間処理量';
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
        el('p', '', `${annualLabel(String(r[0]))}：${fmt(r[5])} ${r[10] ? String(r[10]) : 't/年度'}`),
        el('p', '', `処理対象・対象品目：${fmt(r[6])}`));
      if (r[7] !== null && r[7] !== '') card.append(el('p', '', `${r[11] ? String(r[11]) : capLabel(String(r[0]))}：${fmt(r[7])}`));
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
  try {
    const trend = await loadJson<DataFile>('data/trend.json');
    page.append(el('h2', '', '全国推移（令和元年度〜令和6年度）'),
      el('p', '', '環境省「一般廃棄物処理実態調査」各年度の全国合計です。ごみ総排出量と1人1日排出量は減少傾向、リサイクル率は横ばい〜微減です（数値は公表値そのまま）。'));
    const twrap = el('div', 'table-wrap');
    const table = el('table', 'data-table');
    const thead = el('thead'); const hr = el('tr');
    for (const h of ['年度', '総人口（人）', 'ごみ総排出量（t）', '1人1日排出量（g）', 'リサイクル率R（％）', 'リサイクル率R′（％）', '最終処分量（t）']) hr.append(el('th', '', h));
    thead.append(hr);
    const tbody = el('tbody');
    for (const r of trend.rows) {
      const tr = el('tr');
      for (const v of r) tr.append(el('td', '', fmt(v)));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    twrap.append(table);
    page.append(twrap, metaBlock(trend.meta));
  } catch { /* 推移データが読めない場合は都道府県表のみ表示 */ }
}


async function renderCities(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '市区町村別 廃棄物・リサイクル統計（令和6年度）'), notice(),
    el('p', '', '環境省「一般廃棄物処理実態調査」令和6年度実績の市区町村等別集計です。東京都23区は一括集計（「東京都23区」行）のため、各区の排出量等は0と公表されています。リサイクル率Rは集団回収量を含み、R′は集団回収量等を除いた値です。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: DataFile;
  try { data = await loadJson<DataFile>('data/city-stats.json'); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();
  const controls = el('div', 'row');
  const search = el('input', 'input');
  search.placeholder = '市区町村名で検索';
  search.setAttribute('aria-label', '市区町村名で検索');
  const prefSel = selectInput('都道府県で絞り込み', PREFECTURES, '都道府県：すべて');
  const sortSel = selectInput('並び順', ['リサイクル率の高い順', '1人1日排出量の少ない順', 'ごみ総排出量の多い順'], '並び順：都道府県順');
  controls.append(search, prefSel, sortSel);
  const count = el('p', 'meta', '');
  const wrap = el('div', 'table-wrap');
  const draw = () => {
    const q = search.value.trim();
    let rows = data.rows.filter((r) => (!prefSel.value || r[0] === prefSel.value) && (!q || String(r[2]).includes(q)));
    if (sortSel.value === 'リサイクル率の高い順') rows = [...rows].sort((a, b) => Number(b[8] ?? -1) - Number(a[8] ?? -1));
    else if (sortSel.value === '1人1日排出量の少ない順') rows = [...rows].filter((r) => Number(r[5] ?? 0) > 0).sort((a, b) => Number(a[5]) - Number(b[5]));
    else if (sortSel.value === 'ごみ総排出量の多い順') rows = [...rows].sort((a, b) => Number(b[4] ?? -1) - Number(a[4] ?? -1));
    count.textContent = `該当 ${fmt(rows.length)}件（全${fmt(data.rows.length)}件中）／${fmt(Math.min(200, rows.length))}件を表示中`;
    const table = el('table', 'data-table');
    const thead = el('thead'); const hr = el('tr');
    for (const h of ['都道府県', '市区町村等', '総人口（人）', 'ごみ総排出量（t）', '1人1日排出量（g）', '家庭系1人1日（g）', '直接資源化量（t）', 'リサイクル率R（％）', 'リサイクル率R′（％）', '最終処分量（t）']) hr.append(el('th', '', h));
    thead.append(hr);
    const tbody = el('tbody');
    for (const r of rows.slice(0, 200)) {
      const tr = el('tr');
      tr.append(el('td', '', fmt(r[0])), el('td', '', fmt(r[2])), el('td', '', fmt(r[3])), el('td', '', fmt(r[4])),
        el('td', '', fmt(r[5])), el('td', '', fmt(r[6])), el('td', '', fmt(r[7])), el('td', '', fmt(r[8])),
        el('td', '', fmt(r[9])), el('td', '', fmt(r[10])));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.replaceChildren(table);
  };
  for (const input of [search, prefSel, sortSel]) input.addEventListener('input', draw);
  draw();
  page.append(controls, count, wrap, metaBlock(data.meta));
}

const pctChange = (now: number, prev: number): string =>
  prev ? `${now >= prev ? '+' : ''}${((now - prev) / prev * 100).toFixed(1)}％（算出）` : '未取得';

function simpleTable(headers: string[], rows: Array<Array<string | number | null>>): HTMLElement {
  const wrap = el('div', 'table-wrap');
  const table = el('table', 'data-table');
  const thead = el('thead'); const hr = el('tr');
  for (const h of headers) hr.append(el('th', '', h));
  thead.append(hr);
  const tbody = el('tbody');
  for (const r of rows) {
    const tr = el('tr');
    r.forEach((v, i) => tr.append(el('td', '', i === 0 ? String(v ?? '未取得') : fmt(v))));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  wrap.append(table);
  return wrap;
}

async function renderIndustrial(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '産業廃棄物の排出・処理状況（令和5年度）'), notice(),
    el('p', '', '環境省「産業廃棄物の排出・処理状況等（令和5年度実績）」の公表値です。都道府県報告を基に産業活動指標で補正した推計値であり、実測の全量ではありません。産業廃棄物の許可業者一覧ではなく、許可の有無は各都道府県・政令市の公表情報で個別に確認してください。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: Industrial;
  try { data = await loadJson<Industrial>('data/industrial.json'); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();
  const f = data.flow;
  const stats = el('div', 'card-grid');
  const items: Array<[string, string]> = [
    [`${fmt(data.totalKt)}千t`, `総排出量（前年度比 ${pctChange(data.totalKt, data.prevTotalKt)}）`],
    [`${fmt(f.recycleKt)}千t`, `再生利用量（${fmt(f.recycleRate)}％）`],
    [`${fmt(f.reductionKt)}千t`, `減量化量（${fmt(f.reductionRate)}％）`],
    [`${fmt(f.finalKt)}千t`, `最終処分量（${fmt(f.finalRate)}％）`],
    [`${fmt(f.intermediateKt)}千t`, '中間処理量'],
    [`${fmt(f.directRecycleKt)}千t`, '直接再生利用量'],
  ];
  for (const [value, label] of items) {
    const card = el('article', 'card stat-card');
    card.append(el('p', 'stat-value', value), el('p', 'stat-label', label));
    stats.append(card);
  }
  page.append(stats,
    el('h2', '', '種類別排出量（19種類・排出量の多い順）'),
    el('p', 'meta', '割合は公表値、前年度比は公表値から算出した参考値です。汚泥・動物のふん尿・がれき類の上位3種類で全体の約8割を占めます。'));
  const kinds = [...data.kinds].sort((a, b) => Number(b[1]) - Number(a[1]));
  page.append(simpleTable(['種類', '令和5年度（千t）', '割合（％）', '令和4年度（千t）', '前年度比'],
    kinds.map((r) => [String(r[0]), Number(r[1]), Number(r[2]), Number(r[3]), pctChange(Number(r[1]), Number(r[3]))])));
  page.append(el('h2', '', '業種別排出量（製造業は内訳付き）'),
    el('p', 'meta', '「└」は製造業の内訳です。内訳と製造業計を二重に合計しないでください。'));
  page.append(simpleTable(['業種', '令和5年度（千t）', '割合（％）', '令和4年度（千t）', '前年度比'],
    data.industries.map((r) => [`${Number(r[5]) === 1 ? '└ ' : ''}${String(r[0])}`, Number(r[1]), Number(r[2]), Number(r[3]), pctChange(Number(r[1]), Number(r[3]))])));
  page.append(metaBlock(data.meta));
}

function csvButton(label: string, filename: string, headers: string[], rows: Row[], meta: Meta): HTMLButtonElement {
  const btn = el('button', 'button secondary', label);
  btn.type = 'button';
  btn.addEventListener('click', () => {
    const esc = (v: string | number | null) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const lines = [
      `# 出典：${meta.source}`,
      `# 出典URL：${meta.sourceUrl}`,
      `# 利用条件：${meta.license}／対象期間：${meta.period}／取得日：${meta.fetchedAt}`,
      headers.map(esc).join(','),
      ...rows.map((r) => r.map(esc).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  return btn;
}

async function renderRecycle(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '家電・容器包装リサイクル実績（環境省公表）'), notice(),
    el('p', '', '家電リサイクル法に基づく廃家電4品目の引取・再商品化実績（令和6年度）と、容器包装リサイクル法に基づく市町村の分別収集実績（令和5年度）です。いずれも公表値であり、個別の事業者の許可や処理の可否を示すものではありません。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: Recycle;
  try { data = await loadJson<Recycle>('data/recycle.json'); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();
  page.append(el('h2', '', '廃家電4品目の引取・再商品化（令和6年度）'),
    el('p', 'meta', `指定引取場所での引取は合計${fmt(data.applianceTotalK)}千台（約1,458万台、前年度比約0.9％増）です。再商品化率は全品目で法定基準を上回っています（公表値）。`));
  page.append(simpleTable(
    ['品目', '引取台数（千台）', '再商品化等処理台数（千台）', '処理重量（t）', '再商品化重量（t）', '再商品化率（％）', '法定基準（％）'],
    data.applianceItems));
  page.append(csvButton('家電実績を出典付きCSVで保存', 'appliance-recycle-r6.csv',
    ['品目', '引取台数（千台）', '再商品化等処理台数（千台）', '処理重量（t）', '再商品化重量（t）', '再商品化率（％）', '法定基準（％）'],
    data.applianceItems, data.applianceMeta));
  page.append(el('h2', '', '引取台数の推移（万台）'));
  page.append(simpleTable(
    ['年度', 'エアコン', 'ブラウン管式テレビ', '液晶・プラズマ式テレビ', '電気冷蔵庫・電気冷凍庫', '電気洗濯機・衣類乾燥機', '合計'],
    data.applianceTrend));
  page.append(el('h2', '', '都道府県別 引取実績（令和6年度・単位：100台）'),
    el('p', 'meta', '当該都道府県内の指定引取場所での引取台数です。その都道府県からの排出台数ではありません。速報のため台数は変動する可能性があります。'));
  const controls = el('div', 'row');
  const search = el('input', 'input');
  search.placeholder = '都道府県名で検索';
  search.setAttribute('aria-label', '都道府県名で検索');
  const sortSel = selectInput('並び順', ['合計の多い順', 'エアコンの多い順'], '並び順：都道府県順');
  controls.append(search, sortSel);
  const prefWrap = el('div');
  const drawPref = () => {
    const q = search.value.trim();
    let rows = data.appliancePref.filter((r) => String(r[0]).includes(q));
    if (sortSel.value === '合計の多い順') rows = [...rows].sort((a, b) => Number(b[1]) - Number(a[1]));
    else if (sortSel.value === 'エアコンの多い順') rows = [...rows].sort((a, b) => Number(b[2]) - Number(a[2]));
    prefWrap.replaceChildren(simpleTable(
      ['都道府県', '合計', 'エアコン', 'テレビ計', 'うちブラウン管式', 'うち液晶・有機EL・プラズマ式', '冷蔵庫・冷凍庫', '洗濯機・衣類乾燥機'],
      [...rows, data.appliancePrefTotal]));
  };
  search.addEventListener('input', drawPref);
  sortSel.addEventListener('input', drawPref);
  drawPref();
  page.append(controls, prefWrap,
    csvButton('都道府県別引取実績を出典付きCSVで保存', 'appliance-pref-r6.csv',
      ['都道府県', '合計（100台）', 'エアコン（100台）', 'テレビ計（100台）', 'うちブラウン管式（100台）', 'うち液晶・有機EL・プラズマ式（100台）', '冷蔵庫・冷凍庫（100台）', '洗濯機・衣類乾燥機（100台）'],
      [...data.appliancePref, data.appliancePrefTotal], data.applianceMeta),
    metaBlock(data.applianceMeta));
  page.append(el('h2', '', '容器包装の分別収集実績（令和5年度）'),
    el('p', 'meta', `分別収集量の合計は${fmt(data.packagingTotal[1])}t、再商品化事業者他への引渡量は${fmt(data.packagingTotal[2])}tです（公表値）。品目により実施市町村数・人口カバー率に差があります。`));
  page.append(simpleTable(
    ['品目', '分別収集見込量（t）', '分別収集量（t）', '引渡量（t）', '実施市町村数', '実施率（％）', '人口カバー率（％）'],
    data.packaging));
  page.append(csvButton('容器包装実績を出典付きCSVで保存', 'packaging-recycle-r5.csv',
    ['品目', '分別収集見込量（t）', '分別収集量（t）', '引渡量（t）', '実施市町村数', '実施率（％）', '人口カバー率（％）'],
    data.packaging, data.packagingMeta),
    metaBlock(data.packagingMeta));
}


async function renderCircular(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '資源循環の全体像（公式実績）'), notice(),
    el('p', '', '日本の物質フロー指標（第五次循環型社会形成推進基本計画）、食品ロスの推計、小型家電・パソコン・小形二次電池の回収／再資源化実績です。いずれも環境省公表値で、推計値・約数はその旨を明記します。個別の事業者の許可や処理の可否を示すものではありません。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let data: Circular;
  try { data = await loadJson<Circular>('data/circular.json'); } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();
  page.append(el('h2', '', '物質フロー指標と2030年度目標'),
    el('p', 'meta', '入口・循環・出口の各断面の指標です。最新年度は指標ごとに異なります（一人当たり天然資源消費量のみ2021年度）。'));
  page.append(simpleTable(['指標', '定義', '最新値', '最新年度', '2000年度との比較（公表）', '2030年度目標'], data.indicators));
  page.append(csvButton('物質フロー指標を出典付きCSVで保存', 'material-flow-indicators.csv',
    ['指標', '定義', '最新値', '最新年度', '2000年度との比較（公表）', '2030年度目標'], data.indicators, data.flowMeta),
    metaBlock(data.flowMeta));
  page.append(el('h2', '', '食品ロスの発生量（推計・万トン）'),
    el('p', 'meta', '令和5年度は約464万トン（事業系約231万トン、家庭系約233万トン）で、前年度から約8万トン（約1.7％）減少しました。推計値であり、端数処理により合計と内訳の計が一致しないことがあります。'));
  page.append(simpleTable(['年度', '計（万トン）', 'うち事業系（万トン）', 'うち家庭系（万トン）'], data.foodTrend));
  page.append(csvButton('食品ロス推移を出典付きCSVで保存', 'food-loss-trend.csv',
    ['年度', '計（万トン）', 'うち事業系（万トン）', 'うち家庭系（万トン）'], data.foodTrend, data.foodMeta));
  page.append(el('h3', '', '令和5年度の内訳'));
  page.append(simpleTable(['事業系の業種別内訳', '万トン', '割合（％・公表）'], data.foodBusiness));
  page.append(simpleTable(['家庭系の内訳', '万トン', '割合（％・公表）'], data.foodHousehold));
  page.append(el('h3', '', '削減目標'));
  page.append(simpleTable(['区分', '目標', '目標量', '令和5年度の状況'], data.foodTargets), metaBlock(data.foodMeta));
  page.append(el('h2', '', '小型家電リサイクルの回収実績'),
    el('p', 'meta', '小型家電リサイクル法の年間回収量目標は14万トンです。令和5年度回収量86,410トンは目標に対して未達でした。認定事業者以外の適正な者で処理される分があるため、認定事業者の処理重量と全国回収量は一致しません。'));
  page.append(simpleTable(['項目', '実績', '注記'], data.smallAppliance));
  page.append(csvButton('小型家電実績を出典付きCSVで保存', 'small-appliance-recycle.csv',
    ['項目', '実績', '注記'], data.smallAppliance, data.smallMeta), metaBlock(data.smallMeta));
  page.append(el('h2', '', 'パソコン・小形二次電池の回収／再資源化（2024年度）'),
    el('p', 'meta', '資源有効利用促進法に基づく製造等事業者の実績です。再資源化率は全品目で法令上の基準を上回っています（公表値）。'));
  page.append(simpleTable(['パソコン品目', '回収実績', '再資源化率（％）', '法定基準（％以上）'], data.pc));
  page.append(simpleTable(['小形二次電池', '処理量（トン）', '再資源化率（％）', '法定基準（％以上）'], data.battery));
  page.append(csvButton('パソコン・電池実績を出典付きCSVで保存', 'pc-battery-recycle.csv',
    ['品目', '回収実績／処理量', '再資源化率（％）', '法定基準（％以上）'],
    [...data.pc, ...data.battery.map((r): Row => [String(r[0]), `${fmt(r[1])}トン`, r[2] ?? null, r[3] ?? null])], data.pcMeta),
    metaBlock(data.pcMeta));
}

async function renderAnalysis(): Promise<void> {
  const page = el('section', '');
  page.append(el('h1', '', '分析ダッシュボード（公表値から算出）'), notice(),
    el('p', '', '掲載済みの公表データ（環境省・令和6年度）から算出したランキングと変化です。算出値は公式発表そのものではなく、地域の優劣や施策の効果を断定するものではありません。リサイクル率Rは集団回収量を含み、R′は集団回収量等を除いた値です。'));
  const wait = loading(page);
  root.replaceChildren(page);
  let pref: { meta: Meta; rows: PrefStat[] };
  let cities: DataFile;
  let trend: DataFile;
  let summary: Summary;
  try {
    [pref, cities, trend, summary] = await Promise.all([
      loadJson<{ meta: Meta; rows: PrefStat[] }>('data/pref-stats.json'),
      loadJson<DataFile>('data/city-stats.json'),
      loadJson<DataFile>('data/trend.json'),
      loadJson<Summary>('data/summary.json'),
    ]);
  } catch (err) { wait.remove(); loadError(page, err); return; }
  wait.remove();
  const prefs = pref.rows.filter((r) => r.pref !== '全国');
  const topRate = [...prefs].sort((a, b) => (b.recycleRate ?? -1) - (a.recycleRate ?? -1)).slice(0, 10);
  const lowPerCapita = [...prefs].sort((a, b) => (a.perCapitaG ?? 1e9) - (b.perCapitaG ?? 1e9)).slice(0, 10);
  page.append(el('h2', '', '都道府県リサイクル率R 上位10（令和6年度）'),
    simpleTable(['都道府県', 'リサイクル率R（％）', 'リサイクル率R′（％）', '1人1日排出量（g）'],
      topRate.map((r) => [r.pref, r.recycleRate, r.recycleRateExGroup, r.perCapitaG])),
    el('h2', '', '都道府県 1人1日排出量の少ない順 上位10（令和6年度）'),
    simpleTable(['都道府県', '1人1日排出量（g）', 'リサイクル率R（％）', 'ごみ総排出量（t）'],
      lowPerCapita.map((r) => [r.pref, r.perCapitaG, r.recycleRate, r.totalWasteT])));
  const bigCities = cities.rows.filter((r) => Number(r[3] ?? 0) >= 100000 && r[8] !== null);
  const cityTop = [...bigCities].sort((a, b) => Number(b[8]) - Number(a[8])).slice(0, 10);
  page.append(el('h2', '', '市区町村リサイクル率R 上位10（人口10万人以上・令和6年度）'),
    el('p', 'meta', `対象は人口10万人以上の${fmt(bigCities.length)}市区町村等です。集団回収の扱いでRとR′の差が大きい自治体があるため、両方を表示します。`),
    simpleTable(['市区町村等', '都道府県', '人口（人）', 'リサイクル率R（％）', 'リサイクル率R′（％）'],
      cityTop.map((r) => [String(r[2]), String(r[0]), Number(r[3]), Number(r[8]), Number(r[9])])));
  const first = trend.rows[0]!; const last = trend.rows[trend.rows.length - 1]!;
  page.append(el('h2', '', `全国推移の変化（${String(first[0])}→${String(last[0])}・算出）`),
    simpleTable(['指標', String(first[0]), String(last[0]), '変化'],
      [
        ['ごみ総排出量（t）', Number(first[2]), Number(last[2]), pctChange(Number(last[2]), Number(first[2]))],
        ['1人1日排出量（g）', Number(first[3]), Number(last[3]), pctChange(Number(last[3]), Number(first[3]))],
        ['リサイクル率R（％）', Number(first[4]), Number(last[4]), `${(Number(last[4]) - Number(first[4])).toFixed(1)}ポイント（算出）`],
        ['最終処分量（t）', Number(first[6]), Number(last[6]), pctChange(Number(last[6]), Number(first[6]))],
      ]),
    el('h2', '', '公表施設の種別構成（令和6年度）'),
    simpleTable(['施設種別', '件数', '構成比（算出）'],
      FACILITY_TYPES.map((t) => [t, summary.facilityCounts[t] ?? 0,
        `${((summary.facilityCounts[t] ?? 0) / summary.facilityTotal * 100).toFixed(1)}％`])),
    metaBlock(pref.meta));
}

interface CategoryInfo { overview: string; checked: string; source: string; url: string }
const CATEGORY_INFO: Record<string, CategoryInfo> = {
  '金属端材': { overview: '製造工程で生じる鉄・非鉄金属の端材や切削くずなど。', checked: '事業活動に伴う金属くずは産業廃棄物の種類の一つとして整理されていること、有価で取引される場合は廃棄物該当性を個別に判断する必要があることを確認。令和5年度の金属くず排出量は約694万トン（環境省調査）。', source: '環境省「産業廃棄物の排出・処理状況等（令和5年度実績）」', url: 'https://www.env.go.jp/content/000301060.pdf' },
  '木材': { overview: '建設発生木材、木材・木製品製造の端材、廃パレットなど。', checked: '建設リサイクル法の特定建設資材に木材が含まれ、一定規模以上の工事では分別解体と再資源化等が義務付けられることを確認。木くずは業種限定の産業廃棄物でもある。', source: '国土交通省「建設工事に係る資材の再資源化等に関する法律」', url: 'https://www.mlit.go.jp/sogoseisaku/region/recycle/d03project/d0303/page_03030303law3.htm' },
  'プラスチック': { overview: 'プラスチック製容器包装、製品プラスチック、製造端材など。', checked: 'プラスチック資源循環法（令和4年4月施行）で容器包装だけでなく製品プラスチックも市区町村の分別収集・再商品化の対象に位置付けられたことを確認。事業系の廃プラスチック類は産業廃棄物。', source: '環境省「容器包装リサイクル法とは」', url: 'https://www.env.go.jp/recycle/yoki/a_1_recycle/index.html' },
  '紙・段ボール': { overview: '段ボール、飲料用紙容器、紙製容器包装、古紙など。', checked: '容器包装リサイクル法の対象に段ボール・飲料用紙容器・紙製容器包装が含まれ、製紙原料等にリサイクルされること、分別ルールは市町村ごとに異なることを確認。', source: '環境省「容器包装リサイクル法とは」', url: 'https://www.env.go.jp/recycle/yoki/a_1_recycle/index.html' },
  '建設資材': { overview: 'コンクリート塊、アスファルト・コンクリート塊、建設発生木材など。', checked: '特定建設資材はコンクリート、コンクリート及び鉄から成る建設資材、木材、アスファルト・コンクリートの4品目で、一定規模以上の工事では分別解体等と再資源化等が義務付けられることを確認。', source: '国土交通省「建設工事に係る資材の再資源化等に関する法律」', url: 'https://www.mlit.go.jp/sogoseisaku/region/recycle/d03project/d0303/page_03030303law3.htm' },
  '工業部品': { overview: '機械部品、モーター、基板など再使用・再生利用できる部品。', checked: '資源有効利用促進法は回収した製品からの部品等の再使用（リユース）対策を講じる法律であることを確認。部品単位の公的な回収制度は品目ごとに異なるため、個別確認が必要。', source: '環境省「資源有効利用促進法の概要」', url: 'https://www.env.go.jp/recycle/recycling/recyclable/gaiyo.html' },
  '包装資材': { overview: '段ボール、紙・プラスチック製容器包装、緩衝材、パレットなど。', checked: '容器包装リサイクル法は消費者が分別排出、市町村が分別収集、事業者が再商品化する役割分担を定めていることを確認。貨物流通に使った木製パレットの木くずは産業廃棄物として整理される。', source: '環境省「容器包装リサイクル法とは」', url: 'https://www.env.go.jp/recycle/yoki/a_1_recycle/index.html' },
  '農業資材': { overview: '農業用フィルム、肥料袋、育苗箱、農業機械など。', checked: '事業活動に伴う廃プラスチック類・金属くず等は産業廃棄物として適正処理が必要であることを確認。農業用使用済プラスチックの回収方法は地域・団体ごとに異なるため、自治体・JA等の公式案内で個別確認が必要。', source: '環境省「産業廃棄物の排出・処理状況等（令和5年度実績）」', url: 'https://www.env.go.jp/content/000301060.pdf' },
  '中古設備': { overview: '工作機械、コンプレッサー、冷蔵設備などの中古産業設備。', checked: '資源有効利用促進法が製品の長寿命化や部品の再使用を促進する枠組みであることを確認。設備に油・冷媒・PCB等を含む場合は廃棄物処理法等の規制対象になり得るため、状態確認が必須。', source: '環境省「資源有効利用促進法の概要」', url: 'https://www.env.go.jp/recycle/recycling/recyclable/gaiyo.html' },
  '余剰在庫': { overview: '未使用の資材・部品・製品在庫の再利用。', checked: 'リユースは「有用なものを製品としてそのまま使用すること」で、3Rの中でリデュースに次いで優先順位が高いことを確認。廃棄物に該当するかは有価性・性状等で個別判断される。', source: '環境省「リユースの今がわかる本」', url: 'https://www.env.go.jp/content/900532849.pdf' },
  '製造副産物': { overview: 'スラグ、石炭灰、工程端材などの副産物。', checked: '資源有効利用促進法には副産物の発生抑制とリサイクルを促進する副産物対策があり、指定副産物として電気業の石炭灰、建設業の土砂・コンクリート塊等が位置付けられていることを確認。', source: '環境省「資源有効利用促進法の概要」', url: 'https://www.env.go.jp/recycle/recycling/recyclable/gaiyo.html' },
  '家具': { overview: '机・いす・棚などの家具のリユース。', checked: '金属製家具（収納家具・棚・事務用机・回転いす）は資源有効利用促進法の指定省資源化製品・指定再利用促進製品に含まれることを確認。自治体のリユース事業でも家具は取扱対象として挙げられている。', source: '環境省「資源有効利用促進法の概要」', url: 'https://www.env.go.jp/recycle/recycling/recyclable/gaiyo.html' },
  '家電': { overview: 'エアコン、テレビ、冷蔵庫・冷凍庫、洗濯機・衣類乾燥機など。', checked: '家電リサイクル法の対象は家庭用エアコン、テレビ、電気冷蔵庫・電気冷凍庫、電気洗濯機・衣類乾燥機の4品目で、小売業者の引取りと製造業者等の再商品化が義務付けられ、排出者は収集運搬・リサイクル料金を負担することを確認。', source: '環境省「家電リサイクル法の概要」', url: 'https://www.env.go.jp/recycle/kaden/gaiyo.html' },
  'パソコン・周辺機器': { overview: 'パソコン、ディスプレイ、プリンター、記憶装置など。', checked: 'パソコンは資源有効利用促進法の指定再資源化製品で、製造・輸入事業者による自主回収・再資源化が求められること、小型家電リサイクル法の対象28品目にもパソコン・プリンター・ディスプレイ等が含まれることを確認。', source: '環境省「資源有効利用促進法の概要」', url: 'https://www.env.go.jp/recycle/recycling/recyclable/gaiyo.html' },
  '衣類': { overview: '衣類・服飾品のリユースと繊維リサイクル。', checked: '環境省のリユース事例で衣類は地域リユースやリユースショップの主な取扱品目として挙げられていることを確認。事業活動に伴う繊維くずは業種限定の産業廃棄物に該当する場合がある。', source: '環境省「リユースの今がわかる本」', url: 'https://www.env.go.jp/content/900532849.pdf' },
  '書籍': { overview: '書籍・雑誌のリユースと古紙リサイクル。', checked: '環境省のリユース事例で書籍は地域リユース・宅配買取等の主な品目として挙げられていることを確認。再利用できない紙は古紙として製紙原料等に回る（容器包装の紙類とは区分が異なる）。', source: '環境省「リユースの今がわかる本」', url: 'https://www.env.go.jp/content/900532849.pdf' },
  '食品関連': { overview: '食品廃棄物、食品循環資源、未利用食品など。', checked: '食品リサイクル法は食品関連事業者に発生抑制と飼料・肥料等への再生利用を促進し、年間100トン以上の多量発生事業者には定期報告義務があること、発生抑制が最優先であることを確認。', source: '農林水産省「食品リサイクル法の位置づけ」', url: 'https://www.maff.go.jp/j/shokusan/recycle/syoku_loss/attach/pdf/161227_4-221.pdf' },
  'その他再利用可能な製品': { overview: '上記以外の再使用・再生利用できる製品・資材。', checked: '循環型社会ではリデュース、リユース、リサイクルの順に優先し、廃棄物該当性や必要な許可は品目・性状・取引形態で個別に判断されることを確認。危険物・有害物質を含むものは本サイトの流通対象から制限する。', source: '環境省「資源有効利用促進法の概要」', url: 'https://www.env.go.jp/recycle/recycling/recyclable/gaiyo.html' },
};

function renderCategories(): void {
  const page = el('section', '');
  page.append(el('h1', '', '資源分類一覧'), notice());
  const grid = el('div', 'card-grid');
  for (const category of CATEGORIES) {
    const info = CATEGORY_INFO[category];
    const card = el('article', 'card');
    const link = el('a', 'button secondary', '回収拠点を探す');
    link.href = '#/points';
    card.append(el('h3', '', category));
    if (info) {
      const src = el('a', '', info.source);
      src.href = info.url; src.target = '_blank'; src.rel = 'noopener noreferrer';
      const meta = el('p', 'meta', '出典：');
      meta.append(src, document.createTextNode('／確認日：2026-12-20／確認状態：公式情報で確認'));
      card.append(el('p', '', `概要：${info.overview}`), el('p', '', `確認した内容：${info.checked}`), meta);
    }
    card.append(link);
    grid.append(card);
  }
  page.append(grid);
  root.replaceChildren(page);
}

function renderRegister(): void {
  const page = el('section', '');
  page.append(el('h1', '', '資源提供・需要登録・マッチング補助'), notice(),
    el('p', '', '登録内容はこのブラウザ内にのみ保存され、公開されません。初期段階ではサイト内決済や配送手配は行わず、当事者間の問い合わせ・調整を支援する設計です。有害物質・危険物は登録しないでください。'),
    el('p', '', 'マッチング補助は、このブラウザ内の登録同士で「同じ分類の提供×需要」を並べるだけの参考表示です。廃棄物と有価物の区分、必要な許可、取引の可否を判定するものではありません。'));
  const key = 'japan-resource-loop:entries';
  let items = loadEntries();
  const card = el('div', 'card');
  const matchCard = el('div', 'card');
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
      const label = el('span', '', `${item.kind}：${item.title}／分類：${item.category}／数量：${item.quantity || '未入力'}／地域：${item.pref || '未入力'}`);
      row.append(label, del);
      if (item.pref) {
        const fac = el('a', 'button secondary', '同県の施設');
        fac.href = `#/facilities?pref=${encodeURIComponent(item.pref)}`;
        row.append(fac);
      }
      card.append(row);
    }
    matchCard.replaceChildren(el('h2', '', 'マッチング候補（同分類の提供×需要）'));
    const offers = items.filter((x) => x.kind === '提供');
    const needs = items.filter((x) => x.kind === '需要');
    let pairs = 0;
    for (const offer of offers) {
      for (const need of needs) {
        if (offer.category !== need.category) continue;
        pairs += 1;
        const samePref = offer.pref && need.pref && offer.pref === need.pref;
        matchCard.append(el('p', '', `候補：提供「${offer.title}」（${offer.pref || '地域未入力'}・${offer.quantity || '数量未入力'}）× 需要「${need.title}」（${need.pref || '地域未入力'}・${need.quantity || '数量未入力'}）／分類：${offer.category}${samePref ? '／同一都道府県' : ''}`));
      }
    }
    if (!pairs) matchCard.append(el('p', '', '候補はまだありません。同じ分類で提供と需要を登録すると、ここに候補が表示されます。'));
    matchCard.append(el('p', 'meta', '候補表示は分類の一致だけによる参考情報です。性状・数量・時期・法令上の区分・必要な許可は当事者間で個別に確認してください。'));
  };
  draw();
  const form = el('form', 'form');
  const kind = el('select', 'input');
  for (const k of ['提供','需要']) { const opt = el('option', '', k); opt.value = k; kind.append(opt); }
  const title = el('input', 'input'); title.required = true; title.placeholder = '資源名';
  const category = el('select', 'input');
  for (const c of CATEGORIES) { const opt = el('option', '', c); opt.value = c; category.append(opt); }
  const quantity = el('input', 'input'); quantity.placeholder = '数量・単位（例：10kg）';
  const pref = el('select', 'input');
  pref.setAttribute('aria-label', '都道府県');
  const prefNone = el('option', '', '都道府県：未選択'); prefNone.value = ''; pref.append(prefNone);
  for (const p of PREFECTURES) { const opt = el('option', '', p); opt.value = p; pref.append(opt); }
  const add = el('button', 'button', '登録する'); add.type = 'submit';
  form.append(kind, title, category, quantity, pref, add);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    items.unshift({ kind: kind.value, title: title.value.trim(), category: category.value, quantity: quantity.value.trim(), pref: pref.value });
    localStorage.setItem(key, JSON.stringify(items));
    draw();
    form.reset();
  });
  page.append(card, matchCard, form);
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
    [stats, facilities] = await Promise.all([loadJson<{ meta: Meta; rows: PrefStat[] }>('data/pref-stats.json'), loadRows('facilities', 6)]);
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
  { name: '環境省 一般廃棄物処理実態調査結果（令和6年度）', url: 'https://www.env.go.jp/recycle/waste_tech/ippan/r6/index.html', note: '施設別整備状況（資源化等・リユース/リペア・粗大ごみ・焼却・保管・最終処分場・ごみ燃料化・その他の施設・し尿処理・コミュニティプラント）、都道府県別・市区町村別ごみ処理概要、令和元年度〜令和6年度の全国推移を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。出典記載と加工表示のうえ利用しています。' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', note: 'リサイクル拠点・廃棄物中継施設・スクラップヤードを取り込んでいます。利用条件：ODbL（© OpenStreetMap contributors）。都道府県判定にはNatural Earth（パブリックドメイン）の県境を使っています。' },
  { name: '環境省 産業廃棄物の排出・処理状況等（令和5年度実績）', url: 'https://www.env.go.jp/content/000301060.pdf', note: '種類別19品目・業種別排出量と処理状況（再生利用・減量化・最終処分）を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。都道府県報告を産業活動指標で補正した推計値です。報道発表ページの汚泥量表記とPDF表が異なるため、合計と一致するPDF表の値を採用しています。産業廃棄物の許可業者かどうかは各都道府県・政令市の公表情報で個別に確認してください（本サイトでは許可未確認の事業者を許可業者として表示しません）。' },
  { name: '環境省 令和6年度における家電リサイクル実績について', url: 'https://www.env.go.jp/content/000370092.pdf', note: '廃家電4品目の引取台数（合計約1,458万台・暫定集計）、品目別の再商品化率と法定基準、令和2〜6年度の推移、都道府県別引取実績（47都道府県・単位100台）を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。都道府県別は指定引取場所の所在地ベースで、排出地ベースではありません。' },
  { name: '環境省 令和5年度容器包装リサイクル法に基づく市町村の分別収集等の実績について', url: 'https://www.env.go.jp/press/press_04638.html', note: 'ガラス製容器・紙製容器包装・ペットボトル・プラスチック製容器包装など10品目の分別収集量・引渡量・実施市町村数・人口カバー率を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。市町村独自処理量を含みます。' },
  { name: '環境省 令和8年版 環境・循環型社会・生物多様性白書（物質フロー指標ほか）', url: 'https://www.env.go.jp/policy/hakusyo/r08/html/hj26020301.html', note: '第五次循環型社会形成推進基本計画の物質フロー指標6件（資源生産性・循環利用率・最終処分量など、2023年度実績と2030年度目標）、パソコン・小形二次電池の2024年度回収／再資源化実績を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。' },
  { name: '環境省 我が国の食品ロスの発生量の推計値（令和5年度）', url: 'https://www.env.go.jp/press/press_00002.html', note: '平成24年度〜令和5年度の食品ロス推計（令和5年度約464万トン）、事業系業種別・家庭系内訳、削減目標を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。推計値です。' },
  { name: '環境省・経済産業省 小型家電リサイクル小委員会資料（令和7年2月27日）', url: 'https://www.env.go.jp/council/content/03recycle03/000383081.pdf', note: '小型家電の令和4・5年度回収量（令和5年度86,410トン、市町村／直接回収の内訳）、認定事業者の処理・再生資源化実績を取り込んでいます。利用条件：公共データ利用規約（第1.0版）PDL1.0。' },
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
  else if (path.startsWith('#/cities')) void renderCities();
  else if (path.startsWith('#/industrial')) void renderIndustrial();
  else if (path.startsWith('#/recycle')) void renderRecycle();
  else if (path.startsWith('#/circular')) void renderCircular();
  else if (path.startsWith('#/analysis')) void renderAnalysis();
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
