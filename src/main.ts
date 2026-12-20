import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app が見つかりません');

const PREFECTURES = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];
const CATEGORIES = ['金属端材','木材','プラスチック','紙・段ボール','建設資材','工業部品','包装資材','農業資材','中古設備','余剰在庫','製造副産物','家具','家電','パソコン・周辺機器','衣類','書籍','食品関連','その他再利用可能な製品'];

const SOURCES = [
  { name: '環境省', url: 'https://www.env.go.jp/', note: '循環型社会・廃棄物・リサイクル統計' },
  { name: '経済産業省', url: 'https://www.meti.go.jp/', note: '資源循環・産業関連統計' },
  { name: '国土交通省', url: 'https://www.mlit.go.jp/', note: '建設副産物・建設リサイクル情報' },
  { name: 'e-Stat', url: 'https://www.e-stat.go.jp/', note: '公的統計' },
];

interface Entry { kind: string; title: string; category: string; quantity: string }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

app.innerHTML = `
  <header class="site-header">
    <div class="site-header-inner">
      <a class="site-logo" href="#/">JAPAN RESOURCE LOOP</a>
      <nav class="site-nav" aria-label="メインナビゲーション">
        <a href="#/">トップ</a>
        <a href="#/search">資源検索</a>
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
  </footer>`;
const rootElement = app.querySelector<HTMLElement>('#page-root');
if (!rootElement) throw new Error('#page-root が見つかりません');
const root: HTMLElement = rootElement;

function notice(): HTMLElement {
  return el('p', 'lead', '公式情報または確認済み情報と、利用者からの未確認投稿を区別します。廃棄物と有価物の区分をAIだけで決定しません。');
}

function loadEntries(): Entry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem('japan-resource-loop:entries') ?? '[]') as Entry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function sourceCards(): HTMLElement {
  const grid = el('div', 'card-grid');
  for (const source of SOURCES) {
    const card = el('article', 'card');
    const link = el('a', 'button secondary', '公式ページを開く');
    link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    card.append(el('h3', '', source.name), el('p', '', source.note), el('p', 'meta', '取得状況：公式ページへのリンク（自動取得は利用条件確認後に段階実装）'), link);
    grid.append(card);
  }
  return grid;
}

function renderHome(): void {
  const page = el('section', '');
  page.append(el('h1', '', '捨てる資源を、未来の価値へ'), notice());
  const grid = el('div', 'card-grid');
  const cards: Array<[string, string, string]> = [
    ['資源検索', '資源分類・キーワードで検索', '#/search'],
    ['資源分類一覧', '余剰資材・リユース品目', '#/categories'],
    ['資源登録', '提供・需要を登録（このブラウザ内）', '#/register'],
    ['地域別資源循環情報', '47都道府県の回収・統計', '#/regions'],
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
}

function renderSearch(): void {
  const page = el('section', '');
  page.append(el('h1', '', '全国資源検索'), notice(),
    el('p', '', '公的データの自動取得は利用条件確認後に段階実装します。現在は資源分類と公式情報へのリンクから探せます。許可を確認できない事業者を許可業者として表示しません。'));
  const search = el('input', 'input');
  search.placeholder = '資源分類・キーワードで検索';
  search.setAttribute('aria-label', '資源分類・キーワードで検索');
  const list = el('div', 'card-grid');
  const draw = () => {
    list.replaceChildren();
    const q = search.value.trim();
    for (const category of CATEGORIES.filter((c) => !q || c.includes(q))) {
      const card = el('article', 'card');
      card.append(el('h3', '', category), el('p', '', '施設・事業者情報：未取得（公式ページで確認）'), el('p', 'meta', '出典・更新日・利用条件は公式情報で確認してください。'));
      list.append(card);
    }
    if (!list.children.length) list.append(el('p', '', '該当する資源分類がありません。'));
  };
  search.addEventListener('input', draw);
  draw();
  page.append(search, list, sourceCards());
  root.replaceChildren(page);
}

function renderCategories(): void {
  const page = el('section', '');
  page.append(el('h1', '', '資源分類一覧'), notice());
  const grid = el('div', 'card-grid');
  for (const category of CATEGORIES) {
    const card = el('article', 'card');
    card.append(el('h3', '', category), el('p', '', '安全性や法令上の制限がある製品は、登録・流通対象を制限します。'));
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

function renderRegions(): void {
  const page = el('section', '');
  page.append(el('h1', '', '地域別資源循環情報'), notice(),
    el('p', '', '自治体の公式情報を優先し、更新日と参照元を表示します。'));
  const search = el('input', 'input');
  search.placeholder = '都道府県名で検索';
  search.setAttribute('aria-label', '都道府県名で検索');
  const list = el('div', 'card-grid');
  const draw = () => {
    list.replaceChildren();
    for (const pref of PREFECTURES.filter((p) => p.includes(search.value.trim()))) {
      const card = el('article', 'card');
      card.append(el('h3', '', pref), el('p', '', '回収拠点・リサイクル統計：未取得（公式ページで確認）'));
      list.append(card);
    }
    if (!list.children.length) list.append(el('p', '', '該当する都道府県がありません。'));
  };
  search.addEventListener('input', draw);
  draw();
  page.append(search, list);
  root.replaceChildren(page);
}

function renderSources(): void {
  const page = el('section', '');
  page.append(el('h1', '', 'データソース・更新状況'), notice(),
    el('p', '', '環境省、経済産業省、国土交通省、農林水産省、e-Stat、data.go.jp、自治体、国立環境研究所を優先して調査します。利用条件を確認できないデータは取得・公開しません。'),
    sourceCards());
  root.replaceChildren(page);
}

function renderAbout(): void {
  const page = el('section', '');
  page.append(el('h1', '', '運用方針'),
    el('p', 'lead', '開発・運用は完全無料です。有料API・従量課金・自動アップグレード・自動チャージ・クレジットカード登録が必要な構成は採用しません。無料枠を超えた場合は処理を停止・制限します。'),
    el('p', '', 'AIは資源分類・再利用候補の補助に限定します。廃棄物該当性や法的区分を確定せず、根拠のないCO2削減量や環境効果を生成しません。'),
    el('p', '', '許可が必要な処理・運搬を無資格者に仲介しません。取引の当事者間で必要な契約・許認可を確認してください。'));
  root.replaceChildren(page);
}

function route(): void {
  const hash = location.hash;
  if (hash.startsWith('#/search')) renderSearch();
  else if (hash.startsWith('#/categories')) renderCategories();
  else if (hash.startsWith('#/register')) renderRegister();
  else if (hash.startsWith('#/regions')) renderRegions();
  else if (hash.startsWith('#/sources')) renderSources();
  else if (hash.startsWith('#/about')) renderAbout();
  else renderHome();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
