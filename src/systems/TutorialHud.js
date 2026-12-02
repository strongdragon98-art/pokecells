// 🎓 순차적 트레이닝 HUD (game/Tutorial.js 의 지금 단계를 그린다) — UIScene 이 매 프레임 update 를 부른다
//  화면 가운데 위: 안내 패널 [ 🛡️ 1단계 : 지상 패링 (0 / 2) ] · 설명 한 줄 · 누를 키 키캡(눌렀다 떼는 박자 · 차징은 게이지) · 단계 체크리스트 ✔ ▶ ○
//  화면 오른쪽 위: [ ESC / 길게 터치 : 건너뛰기 ] — 마우스는 클릭 · 터치는 0.6초 길게 (실수로 넘기지 않게) · ESC 는 두 번 (GameScene)
//  단계를 마치면 패널이 초록으로 바뀌며 「✔ n단계 완료!」
import { HK, hkText, glassPanel, glassButton } from './ui.js';
import { Settings, keyLabel } from './Settings.js';

const PX = 320, PY = 66, PW = 420;
const SKIP_X = 476, SKIP_W = 158, HOLD = .6;

export class TutorialHud {
  constructor(ui) {
    this.ui = ui;
    this.g = ui.add.graphics().setDepth(18);
    this.tTitle = hkText(ui, PX, PY + 8, '', 10, '#ffe08a', { origin: [.5, 0], bold: true }).setDepth(18.5);   // 글자 간격(ls)을 주면 Phaser 가 한 글자씩 그려 이모지(🛡️)가 깨진다
    this.tBody = hkText(ui, PX, PY + 23, '', 8, HK.ivory, { origin: [.5, 0], style: { align: 'center', wordWrap: { width: PW - 24, useAdvancedWrap: true }, lineSpacing: 2 } }).setDepth(18.5);
    this.tProg = hkText(ui, PX, 0, '', 8, '#9affd8', { origin: [.5, 0], bold: true }).setDepth(18.5);
    this.keys = [];   // 키캡 글자
    this.skip = glassButton(ui, SKIP_X, 0, SKIP_W, 15, '[ ESC / 길게 터치 : 건너뛰기 ]', () => {}, { size: 7.5 });
    const z = this.skip.objs[2];
    this.hold = null;   // 터치로 누르고 있는 중 { at }
    z.on('pointerdown', p => { if (p.wasTouch) this.hold = { at: ui.time.now }; else this.doSkip(); });
    z.on('pointerup', () => { this.hold = null; });
    z.on('pointerout', () => { this.hold = null; });
    for (const o of this.skip.objs) o.setDepth(18.5);
    this.setVis(false);
  }
  doSkip() { const t = this.ui.gs && this.ui.gs.tutorial; this.hold = null; if (t) t.skip(); }
  setVis(on) {
    this.g.setVisible(on); this.tTitle.setVisible(on); this.tBody.setVisible(on); this.tProg.setVisible(on);
    for (const t of this.keys) t.setVisible(on);
    for (const o of this.skip.objs) o.setVisible(on);
    if (this.skip.objs[2] && this.skip.objs[2].input) this.skip.objs[2].input.enabled = on;
  }
  keyName(k) { return keyLabel(Settings.key(k)); }
  // 돌려주는 값: 오른쪽 위 정화 진행도를 내릴 높이 (건너뛰기 버튼이 보이면)
  update(time) {
    const ui = this.ui, gs = ui.gs, tut = gs && gs.tutorial, g = this.g;
    g.clear();
    const touch = !!(gs && gs.touchInput && gs.touchInput.on);
    const K = { Z: touch ? '평타' : this.keyName('z'), J: touch ? '점프' : this.keyName('jump'), D: touch ? '대시' : this.keyName('dash') };
    const info = tut && !ui.overlayMode ? tut.hud(K) : null;
    if (!info) { this.setVis(false); this.hold = null; return 0; }
    this.setVis(true);
    const done = !!info.done, col = done ? 0x6aff9a : 0x6ac8ff, keys = info.keys || [];
    this.tTitle.setText(info.title).setColor(done ? '#9affb8' : '#ffe08a');
    this.tBody.setText(info.body || '');
    const bodyH = this.tBody.height, keyY = PY + 27 + bodyH, progY = keyY + (keys.length ? 22 : 2);
    this.tProg.setText(info.prog || '').setY(progY).setColor(done ? '#9affb8' : '#9affd8');
    const H = progY + (info.prog ? 14 : 2) - PY;
    // 패널: 유리판 + 상태 색 테두리 (훈련 중엔 천천히 맥동)
    const beat = .5 + .5 * Math.sin(time / 300);
    glassPanel(g, PX - PW / 2, PY, PW, H, { r: 7, alpha: .9, border: col, borderAlpha: done ? .9 : .45 + .4 * beat });
    g.lineStyle(1, col, .25); g.strokeRoundedRect(PX - PW / 2 - 3, PY - 3, PW + 6, H + 6, 9);
    g.fillStyle(col, .5); g.fillRect(PX - 60, PY + 21, 120, 1);
    this.drawKeys(keys, keyY, time);
    // 건너뛰기 버튼: 방 상태 배지 아래 · ESC 를 한 번 눌렀으면 확인 문구 · 터치는 길게 (차오르는 막대)
    const by = 62;
    for (const o of this.skip.objs) { if (o.type === 'Zone') o.setY(by); }
    this.skip.objs[1].setY(by + 7.5);
    let k = 0;
    if (this.hold) { k = (time - this.hold.at) / 1000 / HOLD; if (k >= 1) { this.doSkip(); return 0; } }
    this.skip.setLabel(tut.escArmT > 0 ? 'ESC 한 번 더 → 건너뛰기' : this.hold ? '그대로 누르고 있으면 건너뜁니다…' : touch ? '[ 길게 터치 : 튜토리얼 건너뛰기 ]' : '[ ESC / 길게 터치 : 건너뛰기 ]');
    this.drawSkip(by, k);
    return done && tut.done ? 0 : 20;
  }
  drawSkip(by, k) {
    // glassButton 의 그림은 처음 자리(y 0)에 그려지므로 직접 다시 그린다
    const b = this.skip, g = b.objs[0];
    g.clear();
    glassPanel(g, SKIP_X, by, SKIP_W, 15, { r: 6, fill: b.hover ? 0x2a1e24 : 0x140c12, border: 0xff9a8a, borderAlpha: b.hover ? .8 : .45, alpha: .9 });
    if (k > 0) { g.fillStyle(0xff9a8a, .35); g.fillRect(SKIP_X + 2, by + 2, (SKIP_W - 4) * Math.min(1, k), 11); }
  }
  // 키캡: [↓] + [Z] 처럼 — 박자에 맞춰 차례로 눌리는 모습 · 'hold' 는 아래에 차징 게이지가 찼다 비운다
  drawKeys(keys, y, time) {
    const ui = this.ui, g = this.g;
    while (this.keys.length < keys.length) this.keys.push(hkText(ui, 0, 0, '', 8.5, HK.ivory, { origin: .5, bold: true }).setDepth(18.6));
    this.keys.forEach((t, i) => t.setVisible(i < keys.length));
    if (!keys.length) return;
    const ws = keys.map((k, i) => { const t = this.keys[i]; t.setText(Array.isArray(k) ? (k[1] === 'hold' ? `${k[0]} 꾹` : k[0]) : k); return Array.isArray(k) ? Math.max(18, t.width + 10) : t.width + 6; });
    const total = ws.reduce((a, b) => a + b + 4, -4);
    let x = PX - total / 2;
    const caps = keys.map((k, i) => Array.isArray(k) ? i : -1).filter(i => i >= 0), beat = Math.floor(time / 420) % (caps.length + 1);
    keys.forEach((k, i) => {
      const w = ws[i], t = this.keys[i], cx = x + w / 2;
      if (Array.isArray(k)) {
        const pressed = caps.indexOf(i) < beat, hold = k[1] === 'hold', dy = pressed ? 1.5 : 0;
        g.fillStyle(0x000000, .5); g.fillRoundedRect(x, y + 2.5, w, 15, 3);
        g.fillStyle(pressed ? 0x3a3a5a : 0x24223a, 1); g.fillRoundedRect(x, y + dy, w, 14, 3);
        g.lineStyle(1, pressed ? 0xffe08a : 0xc8c0d8, pressed ? 1 : .7); g.strokeRoundedRect(x, y + dy, w, 14, 3);
        if (pressed) { g.fillStyle(0xffe08a, .18); g.fillRoundedRect(x - 2, y - 2 + dy, w + 4, 18, 4); }
        t.setPosition(cx, y + 7 + dy).setColor(pressed ? '#ffe08a' : HK.ivory);
        if (hold) {   // 차징 게이지: 1.6초에 걸쳐 찼다가 떼는 순간 번쩍
          const k2 = (time % 1800) / 1600;
          g.fillStyle(0x140c06, .9); g.fillRect(x, y + 17, w, 3);
          g.fillStyle(k2 >= 1 ? 0xffffff : 0xffc24a, 1); g.fillRect(x, y + 17, w * Math.min(1, k2), 3);
        }
      } else t.setPosition(cx, y + 7).setColor(HK.dim);
      x += w + 4;
    });
  }
}
