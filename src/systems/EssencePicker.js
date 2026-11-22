// 💠 2회차(New Game+) 시작 — 2단계 연속 창 (scenes/LobbyScene.js: [던전 입장] → 난이도 → 이 창)
//  전당등록(진 엔딩)을 본 포켓몬이 파티에 있으면 열린다 (data/essence.js)
//  ① 보스 정수 선택 (Select Boss Essence): 지금까지 정화한 지방 최종 보스의 정수 중 딱 하나 — 아직 정화하지 않은 보스의 정수는 🔒
//     카드: 정수 문양 · 이름 · 강화 단계(Lv.0 ➔ +1강 ➔ +2강 ➔ +3강 ★각성) · 지금 효과 · 다음 강화
//     처음 가져가는 정수는 모두 Lv.0 노강화 파편 (수치 30% · 고유 효과 없음 — 어느 정수든 비슷한 세기)
//     [ 다음: 장착할 포켓몬 선택 ▶ ] → ②
//  ② 장착 대상 포켓몬 선택 (Equip Essence to Pokémon): 위에 고른 정수 배너(아이콘 · 이름 · 등급 · 효과 요약) 고정
//     가운데 출전 파티의 움직이는 도트 카드 (기술머신 카드 적용 창처럼) — 카드 아래 [ 💠 정수 전용 슬롯: 비어 있음 ]
//     카드를 누르면 그 포켓몬에게 실제로 붙는 효과 미리보기가 밝아진다 (속성 피해 줄은 속성이 맞으면 ✔)
//     [ ✨ 이 포켓몬에게 정수 장착 후 출발 ] → 전용 슬롯에 각인 연출 → onPick(정수 id, 포켓몬 key) / [ ← 다른 정수 다시 고르기 ] → ①
//  입력: ① 카드 클릭(두 번 누르면 다음) · ← → ↑ ↓ · Enter/Space 다음 · Esc 뒤로(난이도 선택으로)
//        ② 카드 클릭 · ← → · 1 ~ 3 · Enter/Space 장착 후 출발 · Esc/Backspace 정수 다시 고르기
import Phaser from 'phaser';
import { ESSENCES, ESSENCE_ORDER, ESSENCE_K, ESSENCE_GOLD, ESSENCE_VIOLET, essenceLines, essenceNext, essenceLvName, essenceFit } from '../data/essence.js';
import { SPECIES } from '../data/pokemon.js';
import { typeColor, typeName } from '../data/types.js';
import { HK, hkText, glassPanel, glassButton, typePill } from './ui.js';
import { essenceDiamond, essenceGem, moveTypesOf, essenceLadder } from './EssenceUI.js';
import { Sprites } from './SpriteLoader.js';
import { Save } from './Save.js';
import { Sfx } from './Audio.js';

const ADD = Phaser.BlendModes.ADD;
const CW = 142, CH = 122;
const POS = [[95, 64], [245, 64], [395, 64], [545, 64], [170, 196], [320, 196], [470, 196]];   // ① 카드 가운데 x · 위 y
const MW = 156, MY = 86, MH = 196;   // ② 포켓몬 카드 너비 · 위 y · 높이
const fit = (t, w) => { if (t.width > w) t.setScale(w / t.width, 1); return t; };
const lighten = (c, p) => Phaser.Display.Color.ValueToColor(c).lighten(p).rgba;

export class EssencePicker {
  // o: { party: [포켓몬 key], onPick(정수 id, 장착할 포켓몬 key), onCancel() }
  constructor(scene, o) {
    this.s = scene; this.o = o;
    const beaten = Save.beatenBosses();
    this.list = ESSENCE_ORDER.map(id => ({ id, E: ESSENCES[id], open: !!beaten[ESSENCES[id].boss], lv: Save.essenceLv(id) }));
    const firstOpen = this.list.findIndex(c => c.open);
    this.sel = Math.max(0, this.list.findIndex(c => c.open && c.lv === Math.max(...this.list.filter(q => q.open).map(q => q.lv))), firstOpen);
    this.step = 'ess';
    this.mons = (o.party || []).filter(k => SPECIES[k]).map(k => {   // 새 여정은 1단부터 — 1단 모습의 속성 · 기본 기술
      const sp = SPECIES[k], f = sp.evo[0];
      return { key: k, name: f.name, form: f.key, types: f.types || sp.types || [], moveTypes: moveTypesOf(f.skills || sp.skills) };
    });
    this.mon = 0; this.busy = false; this.events = [];
    this.L = scene.add.container(0, 0).setDepth(52);
    this.build();
    this.L.setAlpha(0); scene.tweens.add({ targets: this.L, alpha: 1, duration: 200 });
  }
  get any() { return this.list.some(c => c.open); }
  get cur() { return this.list[this.sel]; }
  clear() {
    const s = this.s, L = this.L;
    for (const e of this.events) e.remove(false);
    this.events = [];
    s.tweens.killTweensOf(L.list);
    for (const o of L.list) if (o.list) s.tweens.killTweensOf(o.list);
    L.removeAll(true);
  }
  build() { if (this.step === 'mon') this.buildMon(); else this.buildEss(); }

  // ================= ① 보스 정수 선택 =================
  buildEss() {
    const s = this.s, L = this.L;
    this.clear();
    const g = s.add.graphics(); L.add(g);
    g.fillStyle(0x05040a, .97); g.fillRect(0, 0, 640, 360);
    L.add(s.add.zone(0, 0, 640, 360).setOrigin(0).setInteractive());
    L.add(s.add.image(320, 180, 'glow').setBlendMode(ADD).setTint(0x9a7aff).setScale(7, 4).setAlpha(.1));
    L.add(hkText(s, 320, 10, '💠 1단계 — 보스 정수 선택  (Select Boss Essence)', 14, HK.ivory, { bold: true, origin: [.5, 0], glow: true }));
    L.add(fit(hkText(s, 320, 32, '🏆 전당등록 포켓몬과 떠나는 2회차 — 정화한 지방 최종 보스의 정수 하나를 골라, 다음 단계에서 포켓몬 한 마리의 💠 정수 전용 슬롯에 (일반 도구 칸은 그대로)', 7.5, HK.dim, { origin: [.5, 0] }), 620));
    L.add(fit(hkText(s, 320, 44, 'Lv.0 노강화 파편: 어느 정수든 수치 30% · 고유 효과 없음 (필드의 완성형 보스 코어보다 약하게 평준화) — 지방 최종 보스를 정화할 때마다 +1강 (최대 +3강 ★각성 · 영구)', 7.2, '#c8a8ff', { origin: [.5, 0] }), 620));
    this.list.forEach((c, i) => this.card(g, L, c, i));
    const cur = this.cur, ok = cur && cur.open;
    const btn = glassButton(s, 320 - 140, 326, 280, 22, ok ? `[ 다음: 장착할 포켓몬 선택 ▶ ]  ${cur.E.icon} ${cur.E.name}` : '정수를 고르세요', () => this.next(), { size: 9, primary: true, ls: 0 });
    for (const b of btn.objs) L.add(b);
    if (!ok) btn.setEnabled(false);
    const back = glassButton(s, 566, 330, 64, 16, '뒤로 (Esc)', () => this.cancel(), { size: 7.5, ls: 0 });
    for (const b of back.objs) L.add(b);
    L.add(hkText(s, 14, 344, '← → ↑ ↓ 고르기 · Enter 다음 · Esc 뒤로', 7, HK.faint));
  }
  card(g, L, c, i) {
    const s = this.s, [cx, y] = POS[i], x = cx - CW / 2, on = i === this.sel, col = c.E.color, k = ESSENCE_K[c.lv];
    if (on && c.open) { const gl = s.add.image(cx, y + CH / 2, 'glow').setBlendMode(ADD).setTint(col).setScale(2.4, 2.2).setAlpha(.22); L.add(gl); s.tweens.add({ targets: gl, alpha: .36, duration: 700, yoyo: true, repeat: -1 }); }
    glassPanel(g, x, y, CW, CH, { r: 8, alpha: .95, fill: on ? 0x18122a : 0x0c0b16, border: c.open ? col : 0x4a4a5a, borderAlpha: on ? .95 : c.open ? .4 : .2 });
    if (on && c.open) { g.lineStyle(1, col, .45); g.strokeRoundedRect(x - 3, y - 3, CW + 6, CH + 6, 10); }
    // 문양: 정수 색 구슬 + 아이콘
    const orb = s.add.image(cx, y + 20, 'glow').setBlendMode(ADD).setTint(c.open ? col : 0x5a5a6a).setScale(.9).setAlpha(c.open ? .85 : .3); L.add(orb);
    if (c.open) s.tweens.add({ targets: orb, scale: 1.05, duration: 900 + i * 80, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    L.add(hkText(s, cx, y + 20, c.open ? c.E.icon : '🔒', 16, '#ffffff', { origin: .5 }));
    L.add(fit(hkText(s, cx, y + 38, c.E.name, 9, c.open ? (on ? HK.gold : HK.ivory) : HK.faint, { bold: true, origin: [.5, 0] }), CW - 10));
    if (!c.open) {
      const who = c.E.boss === 'reshiram' ? '하나 · 용나선탑의 두 영웅' : c.E.name.split('의')[0], last = who.charCodeAt(who.length - 1), jo = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 ? '을' : '를';
      L.add(hkText(s, cx, y + 60, `${who}${jo} 정화하면 열린다`, 7, HK.faint, { origin: [.5, 0], style: { align: 'center', wordWrap: { width: CW - 16, useAdvancedWrap: true } } }));
    } else {
      const stars = '★'.repeat(c.lv) + '☆'.repeat(3 - c.lv);
      L.add(hkText(s, cx, y + 52, `${essenceLvName(c.lv).replace(' ★각성', '')}${c.lv ? '' : ' 노강화'}  ${stars}  · 수치 ${Math.round(k * 100)}%`, 7.5, c.lv ? '#ffd27a' : '#c8a8ff', { bold: true, origin: [.5, 0] }));
      essenceLines(c.id, c.lv).slice(0, 4).forEach(([t, kind], j) => L.add(fit(hkText(s, x + 9, y + 66 + j * 10, `· ${t}`, 7, kind === 'core' ? '#8ad8ff' : kind === 'over' ? '#ffd27a' : HK.ivory), CW - 14)));
      const nx = essenceNext(c.id, c.lv);
      if (nx) L.add(fit(hkText(s, cx, y + CH - 12, `다음 ${nx}`, 6.2, HK.dim, { origin: [.5, 0] }), CW - 8));
    }
    const z = s.add.zone(x, y, CW, CH).setOrigin(0).setInteractive({ useHandCursor: c.open });
    z.on('pointerdown', () => { if (!c.open) { Sfx.play('deny'); return; } if (this.sel === i) this.next(); else { this.sel = i; Sfx.play('select'); this.build(); } });
    L.add(z);
  }
  move(dx, dy) {
    const [cx, y] = POS[this.sel];
    let best = -1, bd = 1e9;
    this.list.forEach((c, i) => {
      if (!c.open || i === this.sel) return;
      const [x2, y2] = POS[i], ddx = x2 - cx, ddy = y2 - y;
      if ((dx && Math.sign(ddx) !== dx) || (dy && Math.sign(ddy) !== dy) || (dx && Math.abs(ddy) > 80 && !dy)) return;
      const d = Math.abs(ddx) + Math.abs(ddy) * 1.5;
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) { this.sel = best; Sfx.play('select'); this.build(); }
  }
  // ① → ②: 고른 정수와 궁합(속성 피해 줄이 맞는 수)이 가장 좋은 포켓몬을 먼저 짚어 둔다
  next() {
    const c = this.cur;
    if (!c || !c.open) { Sfx.play('deny'); return; }
    if (!this.mons.length) { this.finish(null); return; }
    const sc = this.mons.map(m => essenceFit(c.id, c.lv, m.types, m.moveTypes).score), best = Math.max(...sc);
    this.best = sc.map(v => v === best && best > 0);
    this.mon = Math.max(0, sc.indexOf(best));
    this.step = 'mon'; Sfx.play('unlock');
    this.build();
  }

  // ================= ② 장착 대상 포켓몬 선택 =================
  buildMon() {
    const s = this.s, L = this.L, c = this.cur, E = c.E, col = E.color;
    this.clear();
    const g = s.add.graphics(); L.add(g);
    g.fillStyle(0x05040a, .97); g.fillRect(0, 0, 640, 360);
    L.add(s.add.zone(0, 0, 640, 360).setOrigin(0).setInteractive());
    L.add(s.add.image(320, 190, 'glow').setBlendMode(ADD).setTint(col).setScale(7, 3.6).setAlpha(.08));
    L.add(hkText(s, 320, 8, '💠 2단계 — 장착할 포켓몬 선택  (Equip Essence to Pokémon)', 13, HK.ivory, { bold: true, origin: [.5, 0], glow: true }));
    // 위: 고른 정수 배너 (고정)
    const BX = 34, BY = 28, BW = 572, BH = 50;
    glassPanel(g, BX, BY, BW, BH, { r: 9, fill: 0x120c22, border: col, borderAlpha: .8, alpha: .96 });
    g.lineStyle(1, ESSENCE_GOLD, .35); g.strokeRoundedRect(BX + 3, BY + 3, BW - 6, BH - 6, 7);
    essenceDiamond(g, BX + 30, BY + BH / 2, 19, { filled: true, on: true, color: col });
    this.bannerGem = essenceGem(s, L, BX + 30, BY + BH / 2, c.id, 15, { pulse: true });
    L.add(hkText(s, BX + 58, BY + 7, E.name, 11, lighten(col, 30), { bold: true }));
    const nameW = hkText(s, 0, 0, E.name, 11, '#fff', { bold: true }); const nx = BX + 64 + nameW.width; nameW.destroy();
    L.add(hkText(s, nx, BY + 9, `${essenceLvName(c.lv)}${c.lv ? '' : ' (노강화 파편)'} · 수치 ${Math.round(ESSENCE_K[c.lv] * 100)}%`, 8, c.lv ? '#ffd27a' : '#c8a8ff', { bold: true }));
    L.add(fit(hkText(s, BX + 58, BY + 24, essenceLines(c.id, c.lv).map(([t]) => t).join(' · '), 7.5, HK.ivory), BW - 70));
    const nxt = essenceNext(c.id, c.lv);
    L.add(fit(hkText(s, BX + 58, BY + 36, `${essenceLadder(c.lv)}${nxt ? `   ·   다음 ${nxt}` : ''}`, 6.8, HK.dim), BW - 70));
    // 가운데: 출전 파티 카드
    const n = this.mons.length, gap = Math.min(176, 540 / Math.max(1, n));
    this.slots = [];
    this.mons.forEach((m, j) => this.monCard(g, L, m, j, 320 + (j - (n - 1) / 2) * gap));
    // 아래: 버튼
    const back = glassButton(s, 34, 294, 178, 24, '[ ← 다른 정수 다시 고르기 ]', () => this.backToEss(), { size: 8.5, ls: 0 });
    const go = glassButton(s, 236, 292, 370, 28, '[ ✨ 이 포켓몬에게 정수 장착 후 출발 ]', () => this.confirm(), { size: 10, primary: true, ls: 0, bold: true });
    for (const b of [...back.objs, ...go.objs]) L.add(b);
    const m = this.mons[this.mon];
    L.add(fit(hkText(s, 421, 324, m ? `${m.name}의 💠 정수 전용 슬롯에 ${E.name}를 각인한다 · 일반 도구 칸 2칸은 그대로 비어 있다` : '', 7.2, '#d8b0ff', { origin: [.5, 0] }), 360));
    L.add(hkText(s, 14, 344, `← → / 1 ~ ${n} 포켓몬 고르기 · Enter 장착 후 출발 · Esc 정수 다시 고르기 · 출전했을 때만 효과가 켜진다 (포켓몬센터에서 다른 포켓몬에게 옮길 수 있다)`, 7, HK.faint));
  }
  monCard(g, L, m, j, cx) {
    const s = this.s, c = this.cur, on = j === this.mon, x = cx - MW / 2, y = MY, tcol = typeColorOf(m.types[0]);
    const f = essenceFit(c.id, c.lv, m.types, m.moveTypes);
    if (on) { const gl = s.add.image(cx, y + MH / 2, 'glow').setBlendMode(ADD).setTint(c.E.color).setScale(2.5, 2.9).setAlpha(.2); L.add(gl); s.tweens.add({ targets: gl, alpha: .34, duration: 760, yoyo: true, repeat: -1 }); }
    glassPanel(g, x, y, MW, MH, { r: 9, fill: on ? 0x171028 : 0x0b0a14, border: on ? ESSENCE_VIOLET : HK.ivoryN, borderAlpha: on ? .95 : .22, alpha: .96 });
    if (on) { g.lineStyle(1, ESSENCE_GOLD, .55); g.strokeRoundedRect(x - 3, y - 3, MW + 6, MH + 6, 11); }
    if (this.best && this.best[j]) {   // 궁합 추천 배지
      g.fillStyle(0x2a1e08, .96); g.fillRoundedRect(cx - 24, y - 7, 48, 13, 6); g.lineStyle(1, ESSENCE_GOLD, .9); g.strokeRoundedRect(cx - 24, y - 7, 48, 13, 6);
      L.add(hkText(s, cx, y - 1, '★ 궁합', 7, '#ffd27a', { bold: true, origin: .5 }));
    }
    L.add(hkText(s, x + 8, y + 7, String(j + 1), 9, on ? HK.gold : HK.faint, { bold: true }));
    // 홀로그램 받침대 + 움직이는 도트
    const foot = y + 82;
    const halo = s.add.image(cx, foot - 28, 'glow').setBlendMode(ADD).setTint(tcol).setScale(1.7).setAlpha(on ? .32 : .16); L.add(halo);
    s.tweens.add({ targets: halo, alpha: on ? .2 : .1, scale: 1.9, duration: 1300 + j * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    g.fillStyle(0x0a0816, 1); g.fillEllipse(cx, foot + 3, 92, 15);
    g.fillStyle(tcol, on ? .3 : .15); g.fillEllipse(cx, foot + 1, 86, 11);
    g.lineStyle(1, on ? ESSENCE_GOLD : tcol, on ? .7 : .35); g.strokeEllipse(cx, foot + 1, 86, 11);
    L.add(s.add.ellipse(cx, foot, 44, 7, 0x000000, .55));
    this.monSprite(L, m, cx, foot, on, j);
    L.add(fit(hkText(s, cx, y + 92, m.name, 11, on ? HK.gold : HK.ivory, { bold: true, origin: [.5, 0] }), MW - 12));
    {   // 속성 배지 (가운데)
      const ws = m.types.map(ty => { const t = hkText(s, 0, 0, typeNameOf(ty), 7, '#fff', { bold: true }); const w = Math.round(t.width) + 14; t.destroy(); return w; });
      let tx = cx - (ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 4) / 2;
      m.types.forEach((ty, i) => { typePill(s, L, tx, y + 108, ty, 7); tx += ws[i] + 4; });
    }
    // 💠 정수 전용 슬롯 (비어 있음 — 고른 카드는 장착 예정)
    const sy = y + 132;
    essenceDiamond(g, x + 20, sy, 10, { on, filled: false });
    this.slots[j] = { x: x + 20, y: sy };
    if (on) { const pv = s.add.image(x + 20, sy, 'glow').setBlendMode(ADD).setTint(c.E.color).setScale(.45).setAlpha(.5); L.add(pv); s.tweens.add({ targets: pv, alpha: .15, duration: 600, yoyo: true, repeat: -1 }); }
    L.add(fit(hkText(s, x + 34, sy, on ? `[ 💠 정수 전용 슬롯: ✨ 장착 예정 ]` : '[ 💠 정수 전용 슬롯: 비어 있음 ]', 7, on ? '#e8c8ff' : HK.dim, { bold: on, origin: [0, .5] }), MW - 40));
    // 효과 미리보기: 이 포켓몬에게 실제로 붙는 줄 (고른 카드는 밝게)
    f.lines.slice(0, 4).forEach(([t, kind, ok], k) => {
      const colr = !on ? (ok ? HK.dim : HK.faint) : kind === 'core' ? '#8ad8ff' : kind === 'over' ? '#ffd27a' : ok ? '#9affc8' : HK.faint;
      L.add(fit(hkText(s, x + 9, y + 146 + k * 10, `${ok ? '✔' : '✖'} ${t}${ok ? '' : ' (속성 불일치)'}`, 6.8, colr, { bold: on && ok }), MW - 14));
    });
    const fitTxt = f.typed ? `속성 피해 ${f.fit} / ${f.typed}줄 적용` : '모든 포켓몬에게 똑같이 적용';
    L.add(fit(hkText(s, cx, y + MH - 10, fitTxt, 7, on ? '#ffd27a' : HK.faint, { origin: .5, bold: on }), MW - 12));
    const z = s.add.zone(x, y, MW, MH).setOrigin(0).setInteractive({ useHandCursor: true });
    z.on('pointerover', () => { const sp = this.sprites && this.sprites[j]; if (sp) sp.attack(); });
    z.on('pointerdown', () => { if (this.busy) return; if (this.mon === j) { this.confirm(); return; } this.mon = j; Sfx.play('select'); this.build(); });
    L.add(z);
  }
  // 움직이는 도트 (받기 전엔 초상화) · 마우스를 올리면 공격 모션 한 번
  monSprite(L, m, cx, foot, on, j) {
    const s = this.s, metas = s.registry.get('spriteMeta') || {}, key = metas[m.form] && metas[m.form].hasSprite ? m.form : m.key, meta = metas[key];
    this.sprites = this.sprites || [];
    const ph = s.add.image(cx, foot - 26, `portrait:${key}`).setVisible(s.textures.exists(`portrait:${key}`)).setScale(1.1).setAlpha(on ? 1 : .7); L.add(ph);
    const box = { spr: null, attack: () => {} };
    this.sprites[j] = box;
    if (!meta || !meta.hasSprite) return;
    const place = () => {
      if (!ph.scene || !this.L) return;
      const a = meta.anims.Idle, tex = `sheet:${key}:${a.src}`;
      if (!s.textures.exists(tex)) return;
      const spr = s.add.sprite(cx, foot, tex).setOrigin(.5, a.oy).setScale(Phaser.Math.Clamp(62 / Math.max(10, meta.height || 30), .6, 3)).setAlpha(on ? 1 : .78);
      const idle = `${key}:Idle:right`;
      if (s.anims.exists(idle)) spr.play(idle);
      L.addAt(spr, L.getIndex(ph)); ph.destroy();
      box.spr = spr;
      box.attack = () => {
        if (!spr.scene) return;
        const atk = ['Attack', 'Strike', 'Shoot'].map(n => `${key}:${n}:right`).find(k => s.anims.exists(k));
        if (!atk || spr.anims.currentAnim && spr.anims.currentAnim.key === atk) return;
        spr.play(atk); spr.once('animationcomplete', () => { if (spr.scene && s.anims.exists(idle)) spr.play(idle); });
      };
      s.tweens.add({ targets: spr, y: foot - 2, duration: 900 + j * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    };
    if (Sprites.isReady(key) && s.textures.exists(`sheet:${key}:${meta.anims.Idle.src}`)) place();
    else Sprites.ensure([key]).then(place);
  }
  backToEss() { if (this.busy) return; this.step = 'ess'; Sfx.play('select'); this.build(); }
  // ✨ 각인: 배너의 정수가 날아가 고른 카드의 전용 슬롯에 박힌다 → 빛 고리 · 불꽃 · 「각인 완료」 → 출발
  confirm() {
    if (this.busy) return;
    const s = this.s, c = this.cur, m = this.mons[this.mon], slot = this.slots && this.slots[this.mon];
    if (!c || !m || !slot) { Sfx.play('deny'); return; }
    this.busy = true;
    Sfx.play('mega');
    const L = this.L, col = c.E.color, [gl0] = this.bannerGem || [];
    const orb = s.add.image(gl0 ? gl0.x : 64, gl0 ? gl0.y : 53, 'glow').setBlendMode(ADD).setTint(col).setScale(.9); L.add(orb);
    const ic = hkText(s, orb.x, orb.y, c.E.icon, 15, '#ffffff', { origin: .5 }); L.add(ic);
    s.tweens.add({ targets: [orb, ic], x: slot.x, y: slot.y, duration: 520, ease: 'Cubic.easeIn' });
    s.tweens.add({ targets: orb, scale: .5, duration: 520, ease: 'Cubic.easeIn' });
    s.tweens.add({ targets: ic, scale: .6, duration: 520, ease: 'Cubic.easeIn' });
    this.events.push(s.time.delayedCall(540, () => {
      if (!this.L) return;
      Sfx.play('unlock');
      s.cameras.main.flash(160, 220, 190, 255, true);
      const g2 = s.add.graphics(); L.add(g2);
      essenceDiamond(g2, slot.x, slot.y, 10, { filled: true, on: true, color: col });
      L.bringToTop(orb); L.bringToTop(ic);
      for (let k = 0; k < 3; k++) {
        const r = s.add.circle(slot.x, slot.y, 8, 0, 0).setStrokeStyle(2, k === 1 ? ESSENCE_GOLD : col, 1); L.add(r);
        s.tweens.add({ targets: r, scale: 4 + k * 2, alpha: 0, duration: 520 + k * 160, delay: k * 110, ease: 'Cubic.easeOut' });
      }
      for (let k = 0; k < 18; k++) {
        const a = k / 18 * Math.PI * 2, d = 26 + (k % 3) * 12;
        const p = s.add.circle(slot.x, slot.y, 1.4, k % 3 ? col : ESSENCE_GOLD, 1).setBlendMode(ADD); L.add(p);
        s.tweens.add({ targets: p, x: slot.x + Math.cos(a) * d, y: slot.y + Math.sin(a) * d, alpha: 0, duration: 600, ease: 'Cubic.easeOut' });
      }
      const card = 320 + (this.mon - (this.mons.length - 1) / 2) * Math.min(176, 540 / Math.max(1, this.mons.length));
      const t = hkText(s, card, MY + 40, `💠 각인 완료!\n${m.name} ✦ ${c.E.name}`, 10, '#ffe8a8', { bold: true, origin: .5, glow: true, style: { align: 'center', lineSpacing: 3 } }).setScale(.4); L.add(t);
      s.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
      s.tweens.add({ targets: [orb], alpha: .5, scale: .38, duration: 400, yoyo: true, repeat: 1 });
    }));
    this.events.push(s.time.delayedCall(1450, () => { if (this.L) this.finish(m.key); }));
  }
  finish(key) {
    const id = this.cur.id;
    this.destroy();
    if (this.o.onPick) this.o.onPick(id, key);
  }
  cancel() { Sfx.play('select'); this.destroy(); if (this.o.onCancel) this.o.onCancel(); }
  key(e) {
    const c = e.code;
    if (this.busy) return true;
    if (this.step === 'mon') {
      const n = this.mons.length, d = /^(Digit|Numpad)[1-9]$/.test(c) ? +c.slice(-1) - 1 : -1;
      if (c === 'ArrowLeft' || c === 'ArrowRight') { this.mon = (this.mon + (c === 'ArrowRight' ? 1 : n - 1)) % n; Sfx.play('select'); this.build(); const sp = this.sprites && this.sprites[this.mon]; if (sp) sp.attack(); }
      else if (d >= 0 && d < n) { if (this.mon === d) this.confirm(); else { this.mon = d; Sfx.play('select'); this.build(); } }
      else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') this.confirm();
      else if (c === 'Escape' || c === 'Backspace') this.backToEss();
      else return false;
      return true;
    }
    if (c === 'ArrowLeft') this.move(-1, 0);
    else if (c === 'ArrowRight') this.move(1, 0);
    else if (c === 'ArrowUp') this.move(0, -1);
    else if (c === 'ArrowDown') this.move(0, 1);
    else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') this.next();
    else if (c === 'Escape') this.cancel();
    else return false;
    return true;
  }
  destroy() {
    if (!this.L) return;
    for (const e of this.events) e.remove(false);
    this.events = [];
    this.s.tweens.killTweensOf(this.L.list);
    this.L.destroy(); this.L = null;
  }
}

const typeColorOf = t => typeColor(t || 'normal');
const typeNameOf = t => typeName(t);
