// 💠 보스 정수 전용 슬롯 그림 · 툴팁 (data/essence.js)
//  일반 도구 칸(육각 소켓 · 둥근 사각 칸)과 한눈에 갈리도록 보랏빛 바깥 · 황금빛 안쪽 이중 테두리의 마름모
//  쓰는 곳: 로비 장착 창(systems/EssencePicker.js) · 포켓몬 상태 / 가방(scenes/GameMenu.js) · 포켓몬센터 교체 · 관리(scenes/CenterMenu.js) · HUD 초상화 배지(scenes/UIScene.js)
import Phaser from 'phaser';
import { ESSENCES, ESSENCE_MAX, ESSENCE_K, ESSENCE_LV, ESSENCE_GOLD, ESSENCE_VIOLET, ESSENCE_HOW, essenceLvName, essenceNext, essenceFit } from '../data/essence.js';
import { SKILLS } from '../data/pokemon.js';
import { HK, hkText, glassPanel } from './ui.js';

const ADD = Phaser.BlendModes.ADD;
const diamond = (cx, cy, r) => [{ x: cx, y: cy - r }, { x: cx + r, y: cy }, { x: cx, y: cy + r }, { x: cx - r, y: cy }];

// 마름모 슬롯 틀: o.filled 정수가 들어 있다 · o.on 고른 칸 · o.color 정수 색 (안쪽 빛)
export function essenceDiamond(g, cx, cy, r, o = {}) {
  const filled = !!o.filled, on = !!o.on, col = o.color ?? ESSENCE_VIOLET;
  g.fillStyle(0x000000, .35); g.fillPoints(diamond(cx + 1, cy + 2, r), true);
  g.fillStyle(filled ? 0x1c1030 : 0x0c0a14, .96); g.fillPoints(diamond(cx, cy, r), true);
  if (filled) { g.fillStyle(col, .22); g.fillPoints(diamond(cx, cy, r - 4), true); }
  g.lineStyle(on ? 2.2 : 1.5, ESSENCE_VIOLET, on ? 1 : filled ? .9 : .55); g.strokePoints(diamond(cx, cy, r), true);
  g.lineStyle(1, ESSENCE_GOLD, on ? 1 : filled ? .75 : .35); g.strokePoints(diamond(cx, cy, r - 3.2), true);
  g.fillStyle(ESSENCE_GOLD, on ? 1 : .75);
  for (const p of diamond(cx, cy, r)) g.fillCircle(p.x, p.y, on ? 1.7 : 1.2);   // 네 모서리 금 장식
  if (!filled) { g.lineStyle(1, ESSENCE_GOLD, .32); g.lineBetween(cx - 4, cy, cx + 4, cy); g.lineBetween(cx, cy - 4, cx, cy + 4); }
}
// 슬롯 안 정수 문양 (빛 구슬 + 아이콘) — layer 에 넣고 [빛, 글자] 를 돌려준다
export function essenceGem(scene, layer, cx, cy, id, size = 12, o = {}) {
  const E = ESSENCES[id];
  if (!E) return [];
  const gl = scene.add.image(cx, cy, 'glow').setBlendMode(ADD).setTint(E.color).setScale(size / 26).setAlpha(o.dim ? .3 : .75);
  const ic = hkText(scene, cx, cy, E.icon, size, '#ffffff', { origin: .5 }).setAlpha(o.dim ? .55 : 1);
  if (layer) layer.add([gl, ic]);
  if (o.pulse && scene.tweens) scene.tweens.add({ targets: gl, alpha: .35, scale: size / 22, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return [gl, ic];
}

// 이 포켓몬이 쓰는 기술 속성 (장착 미리보기 · 툴팁의 ✔/✖)
export function moveTypesOf(skills) { return [...new Set(Object.values(skills || {}).map(id => SKILLS[id] && SKILLS[id].type).filter(Boolean))]; }

// 강화 단계 사다리: 【Lv.0】 ➔ +1강 ➔ +2강 ➔ +3강 ★각성
export function essenceLadder(lv) { return ESSENCE_LV.map((n, i) => (i === lv ? `【${n}】` : n)).join(' ➔ '); }

// 툴팁 줄 [글, 색, 굵게] — ess: { id, lv } · who: { name, types, moveTypes, active } (없으면 포켓몬 상태 줄 없이)
export function essenceTipLines(ess, who = null) {
  const E = ess && ESSENCES[ess.id];
  if (!E) return [['💠 보스 정수 전용 슬롯 — 비어 있음', '#d8b0ff', true], ['일반 도구 칸과 따로인 칸 · 2회차(전당등록 포켓몬과 새 여정)에서 고른 보스 정수를 넣는다', HK.dim], ['포켓몬센터 [포켓몬 교체 · 관리] 에서 파티의 다른 포켓몬 슬롯으로 옮길 수 있다', HK.dim]];
  const lv = Math.max(0, Math.min(ESSENCE_MAX, ess.lv || 0)), col = Phaser.Display.Color.ValueToColor(E.color).lighten(28).rgba;
  const out = [[`${E.icon} ${E.name}  ${essenceLvName(lv)}`, col, true], [`💠 보스 정수 전용 슬롯 · 일반 도구 칸 0칸 사용 · 지금 수치 ${Math.round(ESSENCE_K[lv] * 100)}%`, '#d8b0ff'], [essenceLadder(lv), '#ffd27a']];
  const fit = essenceFit(ess.id, lv, who ? who.types : [], who ? who.moveTypes : []);
  for (const [t, kind, ok] of fit.lines) out.push([`${who ? (ok ? '✔ ' : '✖ ') : '· '}${t}${who && !ok ? '  (이 속성 기술을 배우면)' : ''}`, kind === 'core' ? '#8ad8ff' : kind === 'over' ? '#ffd27a' : who && !ok ? HK.faint : HK.ivory]);
  if (who) out.push([who.active ? `🟢 ${who.name} 출전 중 — 효과 켜짐` : `⚪ ${who.name} 대기 중 — 출전하면 켜진다`, who.active ? '#8affb0' : HK.dim, true]);
  const nx = essenceNext(ess.id, lv);
  out.push(nx ? [`다음 강화 ${nx}`, '#c8a8ff'] : ['★ 최대 강화 — 각성 완료', '#ffd27a', true]);
  if (nx) out.push([`조건: ${ESSENCE_HOW}`, HK.faint]);
  return out;
}
// 툴팁 상자: (x, y) 기준점 근처에 화면 안으로 · 돌려준 컨테이너를 지우면 사라진다
export function essenceTip(scene, x, y, lines, o = {}) {
  const C = scene.add.container(0, 0).setDepth(o.depth ?? 80);
  const g = scene.add.graphics(); C.add(g);
  const W = o.w || 268, ts = [];
  let h = 8;
  for (const [s, col, bold] of lines) {
    const t = hkText(scene, 0, h, s, bold ? 8.5 : 7.5, col || HK.ivory, { bold: !!bold, style: { wordWrap: { width: W - 16, useAdvancedWrap: true } } });
    ts.push(t); h += t.height + 2;
  }
  h += 6;
  const bx = Phaser.Math.Clamp(x - W / 2, 4, 636 - W), by = y + h > 356 ? Math.max(4, y - h - 8) : y;
  glassPanel(g, bx, by, W, h, { r: 7, fill: 0x0e0a1a, border: ESSENCE_VIOLET, borderAlpha: .85, alpha: .97 });
  g.lineStyle(1, ESSENCE_GOLD, .45); g.strokeRoundedRect(bx + 2.5, by + 2.5, W - 5, h - 5, 5);
  for (const t of ts) { t.setPosition(bx + 8, by + t.y); C.add(t); }
  if (o.layer) o.layer.add(C);
  return C;
}
