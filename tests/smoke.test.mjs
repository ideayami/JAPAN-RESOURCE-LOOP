import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
test('未確認と未取得の表示がある', () => {
  assert.match(main, /未確認/);
  assert.match(main, /未取得/);
});
test('公的情報源リンクがある', () => {
  assert.match(main, /env\.go\.jp/);
  assert.match(main, /meti\.go\.jp/);
});
test('公開サイトにGit情報がない', () => {
  assert.doesNotMatch(main, /github/i);
});
test('実データファイルがあり件数が十分', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8'));
  let facilities = 0;
  for (let i = 1; i <= 6; i++) facilities += read(`facilities-${i}.json`).rows.length;
  assert.ok(facilities >= 6200, `facilities=${facilities}`);
  let points = 0;
  for (let i = 1; i <= 2; i++) points += read(`osm-points-${i}.json`).rows.length;
  assert.ok(points >= 3000, `points=${points}`);
  const stats = read('pref-stats.json');
  assert.equal(stats.rows.length, 48);
  assert.match(stats.meta.license, /PDL1\.0/);
  assert.ok(existsSync(new URL('../public/data/summary.json', import.meta.url)));
  const cities = read('city-stats.json');
  assert.ok(cities.rows.length >= 1700, `cities=${cities.rows.length}`);
  assert.match(cities.meta.license, /PDL1\.0/);
  const trend = read('trend.json');
  assert.equal(trend.rows.length, 6);
});
test('産業廃棄物データがあり合計と一致する', () => {
  const ind = JSON.parse(readFileSync(new URL('../public/data/industrial.json', import.meta.url), 'utf8'));
  assert.equal(ind.kinds.length, 19);
  assert.ok(ind.industries.length >= 40);
  assert.equal(ind.kinds.reduce((a, r) => a + r[1], 0), ind.totalKt);
  assert.match(ind.meta.license, /PDL1\.0/);
  assert.match(main, /産業廃棄物/);
  assert.match(main, /推計値/);
});
test('分析とマッチング補助がある', () => {
  assert.match(main, /分析ダッシュボード/);
  assert.match(main, /算出/);
  assert.match(main, /マッチング候補/);
  assert.match(main, /同一都道府県/);
});
test('家電・容器包装リサイクル実績データがある', () => {
  const rec = JSON.parse(readFileSync(new URL('../public/data/recycle.json', import.meta.url), 'utf8'));
  assert.equal(rec.applianceItems.length, 5);
  assert.equal(rec.applianceTrend.length, 5);
  assert.equal(rec.appliancePref.length, 47);
  assert.equal(rec.packaging.length, 10);
  assert.equal(rec.packaging.reduce((a, r) => a + r[2], 0), rec.packagingTotal[1]);
  assert.match(rec.applianceMeta.license, /PDL1\.0/);
  assert.match(rec.packagingMeta.license, /PDL1\.0/);
  assert.match(main, /家電・容器包装リサイクル実績/);
  assert.match(main, /出典付きCSV/);
  assert.match(main, /排出台数ではありません/);
});
test('出典・利用条件表示がある', () => {
  assert.match(main, /PDL1\.0/);
  assert.match(main, /ODbL/);
  assert.match(main, /取得日/);
});
test('資源循環の全体像データがある', () => {
  const c = JSON.parse(readFileSync(new URL('../public/data/circular.json', import.meta.url), 'utf8'));
  assert.equal(c.indicators.length, 6);
  assert.equal(c.foodTrend.length, 12);
  assert.equal(c.foodTrend[11][1], 464);
  assert.equal(c.foodBusiness.reduce((a, r) => a + r[1], 0), 231);
  assert.equal(c.foodHousehold.reduce((a, r) => a + r[1], 0), 233);
  assert.equal(c.pc.length, 4);
  assert.equal(c.battery.length, 4);
  assert.match(c.flowMeta.license, /PDL1\.0/);
  assert.match(c.foodMeta.license, /PDL1\.0/);
  assert.match(main, /資源循環の全体像/);
  assert.match(main, /入口側の循環利用率/);
  assert.match(main, /食品ロス/);
});
