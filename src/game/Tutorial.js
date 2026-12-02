// 🎓 오박사 연구소 『단일 트레이닝 룸 (Training Arena)』 — 제자리에서 하나씩 끝내는 순차적 트레이닝 (Sequential Tutorial)
//  연구소 안 오박사 바로 앞에 훈련장을 둔다 (buildTrainingRoom — 월드를 지을 때마다):
//   · 뒤 벽: 책장 · 연구 장비 · 창문을 가리는 깔끔한 훈련장 벽 (패드 벽 · 노란 안전 띠 · TRAINING ROOM 표지)
//   · 바닥: 가로로 긴 붉은 훈련 매트 + 노란 안전선 · 좌우 끝 훈련 통제 배리어 펜스 기둥
//   · 매트 오른쪽 끝: 고정된 『훈련용 AI 포탑 (Training Droid)』 — 탄막을 쏘고 표적을 띄우는 훈련 상대
//   · 연구원 둘은 매트 밖 출구 쪽으로 옮겼다 (game/World.js) — 훈련장 둘레엔 지켜보는 오박사와 훈련 장치뿐
//  흐름 (currentPhase 1 → 2 → 3 · player.quests.tut = 마친 단계 수 · RunSave 에 남는다):
//   idle  오프닝 대화 뒤 매트 위로 올라서면 → 매트 좌우에 홀로그램 통제 결계가 솟고 오박사가 매트 앞까지 걸어와 안내 (대화창)
//   1 🛡️ 지상 패링 (↓ + Z): 포탑이 1.5초마다 느리고 선명한 노란 에너지 탄 (맞아도 피해 0) → 2번 튕겨 내면 완료 (포탑이 잠시 사격 중지)
//   2 ⚔️ 공중 내려찍기: 포탑이 공중에 홀로그램 비행 표적 1마리 → 점프해서 공중 Z 또는 ↓ + Z 로 격파 (표적 둘레에서 공중 공격만 하면 인정)
//   3 ⚡ 회피 후 차징 샷: 포탑이 바닥을 휩쓰는 🔴 빨간 무력화 파동 (패링 불가) → Shift 대시 무적으로 뚫기 (보너스 알림) → 방어막을 두른 포탑에 Z 꾹 차징 샷 → 과열 정지
//   finale 오박사가 매트 위로 걸어와 격려 · 가방(상처약 가득)을 건넨다 → 통제 결계가 '쉬이잉' 하고 걷히며 출구로
//  안전장치: 훈련 중 결계에 닿거나 매트 밖으로 나가려 하면 「오박사님의 훈련을 아직 마치지 않았습니다!」 · 매트 가운데로 부드럽게 밀린다
//  건너뛰기: 화면 오른쪽 위 [ ESC / 길게 터치 : 건너뛰기 ] (systems/TutorialHud.js) · ESC 두 번 (GameScene) — 2회차 · 테스터용
//  맵 생성 · 저장 서명(world 데이터)은 건드리지 않는다: 결계는 GameScene.gateGroup 의 정적 몸체 · 훈련 탄은 Combat 의 적 탄(q.training · q.tut = 단계)
import Phaser from 'phaser';
import { Sfx } from '../systems/Audio.js';
import { TILE } from '../config.js';

export const TUT_DONE = 3;
const ADD = Phaser.BlendModes.ADD;
const BALL_SPEED = 150, BALL_EVERY = 1.5, PARRY_NEED = 2, WAVE_SPEED = 175, WAVE_EVERY = 2.6, WARN_T = .8;
const PHASE = [null,
  { icon: '🛡️', name: '지상 패링', short: '패링' },
  { icon: '⚔️', name: '공중 내려찍기', short: '공중 공격' },
  { icon: '⚡', name: '회피 후 차징 샷', short: '회피 & 차징' }];
// 오박사 안내 (대화창 — {y:} 강조 · %키% 는 지금 설정한 키 · <PC|터치>)
const OAK_INTRO = [null,
  ['좋아, 매트 위에 섰구나! 이 훈련장에서 세 가지 기본 전술을 익혀야 한다. 다 마치기 전엔 {y:통제 결계}가 열리지 않는단다.',
    '첫 번째는 방어와 반격이다! 적의 공격 타이밍에 맞춰 <{y:[아래 방향키(↓) + %z%]}|{y:[조이스틱 아래(↓) + 평타]}>를 눌러 패링해 보거라!',
    '저 훈련 포탑이 노란 에너지 탄을 쏠 게다. 맞아도 아프지 않으니 겁먹지 말고 {y:두 번} 튕겨 내 보거라!'],
  ['훌륭하구나! 이번에는 공중에 떠 있는 적을 격추하는 법이다.',
    '점프(<{y:[%jump%]}|{y:[점프]}>) 후 공중에서 <{y:[%z%]}|{y:[평타]}>로 공격해 보거라! 공중에서 {y:↓ + 공격}을 누르면 내려찍기도 된단다.'],
  ['좋아, 아주 좋아! 마지막이다!',
    '패링이 불가능한 {y:빨간 공격}은 <{y:[%dash%]}|{y:[대시]}> 대시로 회피하고, <{y:[%z%]}|{y:[평타]}>를 꾹 모았다 떼는 {y:차징 샷}으로 저 훈련 장치를 무력화하거라!']];
const OAK_FINALE = [
  '장하다! 패링 · 공중 공격 · 대시 회피 · 차징 샷… 기본 전술을 모두 몸에 익혔구나!',
  '자, 이 {y:가방}을 받거라. 상처약을 가득 채워 두었다. 그리고 {y:레드의 포켓몬}들아… 이 아이를 잘 부탁한다!',
  '훈련장 결계를 풀어 주마. 오른쪽 문으로 나가면 태초마을이다. 레드를… 부탁한다!'];

// ---------------- 훈련장 자리 · 그림 ----------------
// 오박사(NPC) 앞 160px 에서 매트가 시작 · 출구 문 앞 140px 까지 (연구소 너비 60칸 기준: 매트 352px · 화면 한 장 안에 펜스 둘 · 포탑 · 오박사)
export function trainLayout(gs, lab) {
  const lv = gs.level, oakN = (lv.npcs || []).find(n => n.id === 'oak');
  const oakX = oakN ? oakN.x * TILE + 8 : lab.left + 200;
  const door = ((gs.props && gs.props.interacts) || []).filter(i => i.kind === 'door' && i.x > lab.left && i.x < lab.right).reduce((m, i) => Math.max(m, i.x), 0) || lab.right - 72;
  const L = Math.round(oakX + 160), R = Math.round(Math.min(L + 352, door - 140)), floor = lab.bottom;
  return { L, R, cx: (L + R) / 2, tx: R - 40, floor, top: lab.top, oakX, watchX: L - 24, lensX: R - 48, lensY: floor - 17 };
}

// 한 번 그려 텍스처로 굽는다 (정적 Graphics 는 매 프레임 다시 그려져 무겁다)
function bake(gs, key, w, h, draw) {
  if (gs.textures.exists(key)) return key;
  const g = gs.make.graphics({ x: 0, y: 0 }, false);
  draw(g, w, h);
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}
// 연구소 안 훈련장: 깔끔한 훈련장 벽 · 붉은 매트 · 펜스 기둥 · 훈련 포탑 (튜토리얼이 끝나도 남는 방 꾸밈) — 그림은 gs.worldObjs 로 (월드를 치울 때 함께)
export function buildTrainingRoom(gs, lab) {
  const lay = trainLayout(gs, lab), { L, R, floor, top } = lay, lit = o => { if (gs.webgl) o.setPipeline('Light2D'); gs.worldObjs.push(o); return o; };
  // 뒤 벽: 패드 벽 + 노란 안전 띠 (책장 · 장비 · 창문을 가린다)
  const WX = L - 40, WW = R - L + 52, WH = floor - top;
  const wall = bake(gs, `train:wall:${WW}x${WH}`, WW, WH, (g, w, h) => {
    g.fillStyle(0x262a36, 1); g.fillRect(0, 0, w, h);
    g.fillStyle(0x1a1d27, 1); g.fillRect(0, 0, w, 6);                       // 천장 몰딩
    const band = h - 66;
    for (let x = 4; x < w - 4; x += 34) {                                    // 위: 회색 쿠션 패드
      g.fillStyle(0x30364a, 1); g.fillRect(x, 12, 30, band - 18);
      g.fillStyle(0x3b4258, 1); g.fillRect(x, 12, 30, 2);
      g.fillStyle(0x222634, 1); g.fillRect(x, band - 8, 30, 2);
      g.fillStyle(0x282d3d, 1); g.fillRect(x + 13, 18, 4, 4); g.fillRect(x + 13, band - 22, 4, 4);   // 패드 단추
    }
    g.fillStyle(0xf2c230, 1); g.fillRect(0, band, w, 8);                   // 노란 · 검정 안전 띠
    g.fillStyle(0x1a1a1a, 1); for (let x = -8; x < w; x += 12) g.fillPoints([{ x, y: band + 8 }, { x: x + 6, y: band + 8 }, { x: x + 14, y: band }, { x: x + 8, y: band }], true);
    g.fillStyle(0x20232e, 1); g.fillRect(0, band + 8, w, h - band - 8);    // 아래: 짙은 징두리 판
    g.fillStyle(0x2a2e3c, 1); for (let x = 2; x < w; x += 24) g.fillRect(x, band + 14, 20, h - band - 18);
    for (const x of [0, w - 7]) { g.fillStyle(0x14161e, 1); g.fillRect(x, 0, 7, h); g.fillStyle(0x3a4054, 1); g.fillRect(x + 1, 0, 1, h); }   // 양 끝 기둥 테두리 (뒤 연구소 벽과 갈라진다)
  });
  lit(gs.add.image(WX, floor, wall).setOrigin(0, 1).setDepth(2.75));
  const sign = gs.add.text(lay.cx, floor - 68, 'TRAINING ROOM · 오박사 연구소 전술 훈련장', { fontFamily: 'Galmuri9', fontSize: '8px', color: '#ffe08a', stroke: '#14100a', strokeThickness: 3, resolution: 2 }).setOrigin(.5, 1).setDepth(2.8);   // 노란 안전 띠 바로 위 (화면 위쪽 HUD 와 겹치지 않게)
  gs.worldObjs.push(sign);
  for (const x of [L + 40, R - 40]) { const gl = gs.add.image(x, top + 16, 'glow').setBlendMode(ADD).setTint(0xfff0c8).setScale(.8, .4).setAlpha(.35).setDepth(2.85); gs.worldObjs.push(gl); }
  // 바닥: 붉은 훈련 매트 + 노란 안전선
  const MW = R - L - 6;
  const mat = bake(gs, `train:mat:${MW}`, MW, 8, (g, w) => {
    g.fillStyle(0x8a1a2a, 1); g.fillRect(0, 0, w, 8);
    g.fillStyle(0xc0303e, 1); g.fillRect(0, 0, w, 6);
    g.fillStyle(0xe0505a, 1); g.fillRect(0, 0, w, 1);
    g.fillStyle(0xf2c230, 1); g.fillRect(6, 0, 3, 6); g.fillRect(w - 9, 0, 3, 6); g.fillRect(0, 0, w, 1);   // 안전선 (양 끝 · 윗선)
    g.fillStyle(0xffffff, .55); g.fillRect(Math.floor(w / 2) - 1, 0, 2, 6);                               // 가운데 선
  });
  lit(gs.add.image(L + 3, floor - 2, mat).setOrigin(0, 0).setDepth(10.35));
  // 훈련 통제 배리어 펜스 기둥 (양 끝) — 홀로그램 결계는 훈련 중에만 (ActionTutorial.draw)
  const post = bake(gs, 'train:post', 8, 64, (g, w, h) => {
    g.fillStyle(0x2a2e3a, 1); g.fillRect(1, 0, 6, h);
    g.fillStyle(0x4a5262, 1); g.fillRect(1, 0, 2, h);
    for (let y = 8; y < h - 6; y += 10) { g.fillStyle(0xf2c230, 1); g.fillRect(1, y, 6, 4); }
    g.fillStyle(0x6ac8ff, 1); g.fillRect(2, 1, 4, 3);                                   // 결계 발생기 램프
    g.fillStyle(0x1a1d27, 1); g.fillRect(0, h - 4, 8, 4);
  });
  lay.posts = [L, R].map(x => lit(gs.add.image(x, floor, post).setOrigin(.5, 1).setDepth(9.9)));
  // 훈련용 AI 포탑 (매트 오른쪽 끝에 고정) — 렌즈 · 방어막 · 과열은 튜토리얼이 위에 그린다
  const tur = bake(gs, 'train:turret', 30, 30, (g) => {
    g.fillStyle(0x1a1d27, 1); g.fillRect(2, 24, 26, 6);                                // 무한궤도
    g.fillStyle(0x3a4050, 1); for (let x = 4; x < 28; x += 5) g.fillRect(x, 26, 3, 2);
    g.fillStyle(0x3a4152, 1); g.fillRect(5, 13, 20, 11);                               // 몸통
    g.fillStyle(0xf2c230, 1); g.fillRect(5, 21, 20, 2);                                // 노란 몸통 띠
    g.fillStyle(0x4a5368, 1); g.fillRect(7, 4, 17, 10); g.fillRect(9, 2, 13, 2);        // 머리
    g.fillStyle(0x10121a, 1); g.fillRect(3, 8, 8, 5);                                  // 렌즈 포신 (왼쪽 = 플레이어 쪽)
    g.fillStyle(0x5a6070, 1); g.fillRect(4, 9, 3, 3);                                  // 꺼진 렌즈
    g.fillStyle(0x8a94a8, 1); g.fillRect(20, 0, 1, 3); g.fillRect(19, 0, 3, 1);          // 안테나
  });
  lay.turret = lit(gs.add.image(lay.tx, floor + 1, tur).setOrigin(.5, 1).setDepth(10.1));
  return { lay };
}

export class ActionTutorial {
  // 새 모험 · 관동 · 테스트룸 아님 · 아직 다 마치지 않았을 때만
  static wanted(gs) {
    const q = gs.player && gs.player.quests;
    return !!(q && !gs.test && gs.stageIdx === 0 && gs.level && !gs.level.purified && typeof q.tut === 'number' && q.tut < TUT_DONE && gs.level.rooms.some(r => r.lab));
  }

  constructor(gs) {
    this.s = gs;
    const lv = gs.level, lab = lv.rooms.find(r => r.lab && r.main) || lv.rooms.find(r => r.lab);
    this.lab = lab;
    this.lay = (gs.trainRoom && gs.trainRoom.lay) || trainLayout(gs, lab);
    this.floor = this.lay.floor; this.top = this.lay.top;
    this.i = Math.max(0, Math.min(TUT_DONE, gs.player.quests.tut | 0));   // 마친 단계 수
    this.phase = Math.min(3, this.i + 1);                                     // currentPhase
    this.state = 'idle';   // idle → talk(오박사 안내) → on(훈련) → clear(단계 성공) → … → finale → done
    this.body = { L: null, R: this.wallBody(this.lay.R) };                   // 출구 쪽 결계는 처음부터 (매트로 올라서면 왼쪽도)
    this.g = gs.add.graphics().setDepth(14);                                  // 표적 · 결계 무늬
    this.ga = gs.add.graphics().setDepth(14.5).setBlendMode(ADD);            // 빛나는 결계 · 렌즈 · 방어막
    this.t = 0; this.flash = null; this.escArmT = 0; this.fence = 1; this.fenceL = 0;
    this.oak = gs.npcs && gs.npcs.list.find(o => o.it.id === 'oak');
    this.aides = gs.npcs ? gs.npcs.list.filter(o => o.it.id === 'aide1' || o.it.id === 'aide2') : [];
    this.showAides(false);   // 훈련 동안 연구원들은 자리를 비운다 — 훈련장 둘레엔 오박사와 훈련 장치뿐 (끝나면 출구 옆으로 돌아온다)
    this.reset();
  }

  get done() { return this.state === 'done'; }
  get currentPhase() { return this.phase; }
  // HUD 가 보일 때: 오프닝 대화 뒤부터 끝날 때까지
  get showing() { const q = this.s.player && this.s.player.quests; return !this.done && !!(q && q.oakIntro) && this.s.room === this.lab; }
  get active() { return this.state !== 'idle' && this.state !== 'done'; }

  wallBody(x) {
    const s = this.s, h = this.floor - this.top;
    return s.gateGroup.create(x, this.top + h / 2, 'px').setVisible(false).setDisplaySize(10, h).refreshBody();
  }
  // 단계마다 처음부터
  reset() {
    this.got = 0; this.shotT = 1; this.tele = false; this.clearAt = 0;
    this.orb = null; this.sub = 0; this.subWait = 0; this.dodged = false; this.charged = false; this.heat = 0; this.warnT = 0; this.lensHit = 0;
  }

  // ---------------- 매 프레임 (GameScene.update) ----------------
  update(dt) {
    const s = this.s, p = s.player;
    if (!p || !s.level || this.dead) return;
    this.t += dt; this.escArmT = Math.max(0, this.escArmT - dt);
    if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null;
    this.lensHit = Math.max(0, this.lensHit - dt);
    const lay = this.lay;
    this.fenceL = this.body.L ? Math.min(1, this.fenceL + dt * 4) : Math.max(0, this.fenceL - dt * 2);
    if (this.state === 'done') this.fence = Math.max(0, this.fence - dt * 1.2);
    if (this.state === 'idle') {   // 오프닝 대화를 들은 뒤 · 매트 위로 올라서면 훈련 시작
      if (p.quests.oakIntro && s.room === this.lab && p.x > lay.L + 24 && p.x < lay.R - 10 && !s.overlay && !s.cinema) this.begin();
    } else if (this.state !== 'done') this.guard(dt);
    if (this.state === 'on') {
      if (this.phase === 1) this.tickParry(dt);
      else if (this.phase === 2) this.tickAir(dt);
      else this.tickDash(dt);
    } else if (this.state === 'clear' && this.clearAt && this.t >= this.clearAt) { this.clearAt = 0; this.nextPhase(); }
    if (this.orb) this.tickOrb(dt);
    this.draw();
  }

  // 매트로 올라섰다: 왼쪽 결계도 솟고 오박사가 매트 앞으로 걸어와 1단계 안내
  begin() {
    const s = this.s, lay = this.lay;
    this.state = 'talk';
    if (!this.body.L) this.body.L = this.wallBody(lay.L);
    Sfx.play('gate'); s.fx.shake(.004, 120);
    for (const x of [lay.L, lay.R]) s.fx.burst(x, this.floor - 40, [0x6ac8ff, 0xffffff], 16, 120, { glow: true, grav: 0, bounce: false, life: .5 });
    s.fx.floatText(s.player.x, s.player.b.y - 28, '🔒 훈련 통제 결계 작동!', '#9ad8ff', 10);
    this.walkOak(lay.watchX, 900, () => this.talk(this.phase));
    s.events.emit('tutorial', this.phase);
  }
  // 오박사 안내 대화 → 끝나면 그 단계 시작
  talk(ph) {
    const s = this.s;
    this.state = 'talk';
    s.player.b.setVelocityX(0);
    s.openStory({ name: '오박사', look: 'oak', lines: OAK_INTRO[ph], onEnd: () => { if (!this.dead && this.state === 'talk') this.startPhase(); } });
  }
  startPhase() {
    const s = this.s;
    this.reset(); this.state = 'on';
    this.shotT = this.phase === 3 ? 1.1 : .9;
    if (this.phase === 2) this.launchOrb();
    Sfx.play('select');
    s.events.emit('tutorial', this.phase);
  }
  // 단계 성공: 칭찬 · 포탑 잠시 멈춤 → 다음 단계 안내 (3단계면 마무리)
  phaseClear(msg) {
    const s = this.s, p = s.player;
    if (this.state !== 'on') return;
    this.state = 'clear';
    for (const q of s.combat.projs) if (q.training && q.owner === 'enemy') q.kill = 'expire';
    this.i = this.phase; p.quests.tut = this.i;
    s.fx.floatText(p.x, p.b.y - 34, msg, '#ffe36a', 11);
    s.fx.ring(p.x, p.y, 26, 0xffe36a, 320); s.fx.ring(p.x, p.y, 44, 0xffffff, 420);
    s.cameras.main.flash(120, 255, 240, 200, true);
    Sfx.play('purify');
    this.flash = { text: `✔ ${this.phase}단계 완료! — ${PHASE[this.phase].name}`, t: 1.6 };
    this.clearAt = this.t + 1.5;
    if (s.saveRun) s.time.delayedCall(400, () => s.saveRun && s.saveRun(true, 'tutorial'));   // 진행을 조용히 저장 (이어하면 다음 단계부터)
    s.events.emit('tutorial', this.i);
  }
  nextPhase() {
    if (this.phase >= 3) { this.finale(); return; }
    this.phase++;
    this.talk(this.phase);
  }

  // ---------------- 1 🛡️ 지상 패링: 노란 탄 1.5초마다 · 튕겨 낸 탄은 포탑 렌즈로 끌려가 꽂힌다 ----------------
  tickParry(dt) {
    const s = this.s, c = s.combat, lx = this.lay.lensX, ly = this.lay.lensY;
    const mine = c.projs.filter(q => q.training && q.tut === 1 && !q.dead);
    for (const q of mine) {
      if (q.owner !== 'player') continue;
      if (!q.counted) {   // 방금 패링으로 튕겨 냈다
        q.counted = true; this.got++;
        s.fx.floatText(s.player.x, s.player.b.y - 26, `⚡ 패링 성공! (${this.got} / ${PARRY_NEED})`, '#ffe36a', 10);
        Sfx.play('unlock');
      }
      const dx = lx - q.x, dy = ly - q.y, d = Math.hypot(dx, dy) || 1;
      q.ghost = true; q.homing = 0; q.seek = null; q.life = Math.max(q.life, .6);
      q.vx = dx / d * 560; q.vy = dy / d * 560;
      if (d < 14) { q.kill = 'hit'; this.lensHit = .5; s.fx.burst(lx, ly, [0xffe14a, 0xffffff], 12, 140, { glow: true, life: .4 }); s.fx.shake(.004, 90); }
    }
    if (this.got >= PARRY_NEED) { if (!mine.some(q => q.owner === 'player')) this.phaseClear('🛡️ 패링 훈련 완료! — 반사탄이 포탑에 명중!'); return; }
    if (mine.length) return;
    this.shotT -= dt;
    if (this.shotT <= .45 && !this.tele) { this.tele = true; s.fx.ring(lx, ly, 12, 0xffe14a, 380); s.fx.glow(lx, ly, 16, 0xffe14a, 420, .9); }
    if (this.shotT > 0) return;
    this.shotT = BALL_EVERY; this.tele = false;
    const q = c.spawnProjectile({ owner: 'enemy', x: lx - 6, y: ly, vx: -BALL_SPEED, vy: 0, r: 5, dmg: 0, type: 'electric', kind: 'bubble', color: 0xffe14a, life: 4, ghost: true, light: true, training: true });
    q.tut = 1;
    Sfx.play('eshot');
  }

  // ---------------- 2 ⚔️ 공중: 포탑이 홀로그램 비행 표적을 띄운다 — 점프해서 공중 Z · ↓ + Z 로 격파 ----------------
  launchOrb() {
    const s = this.s, lay = this.lay;
    this.orb = { x: lay.lensX, y: lay.lensY, hx: lay.cx + 10, hy: this.floor - 50, k: 0, alive: true };
    Sfx.play('eshot'); s.fx.ring(lay.lensX, lay.lensY, 14, 0x6ae8ff, 360);
  }
  tickOrb(dt) {
    const o = this.orb;
    if (!o.alive) return;
    o.k = Math.min(1, o.k + dt / .8);
    const e = 1 - (1 - o.k) ** 3;
    o.x = this.lay.lensX + (o.hx - this.lay.lensX) * e;
    o.y = this.lay.lensY + (o.hy - this.lay.lensY) * e - Math.sin(e * Math.PI) * 26 + (o.k >= 1 ? Math.sin(this.t * 1.8) * 2 : 0);
  }
  tickAir(dt) {
    const s = this.s, p = s.player, a = p.action, o = this.orb;
    const fresh = a && a !== this.lastAct; this.lastAct = a;
    if (!o || !o.alive || o.k < 1) return;
    // 표적 둘레(가로 90px)에서 공중 공격을 시작하면 빗맞아도 인정 · 내려찍기가 표적을 지나쳐도 · 공중에서 쏜 탄이 닿아도
    if (fresh && !p.onGround && Math.abs(p.x - o.x) < 90 && p.y < this.floor - 14) { this.breakOrb(a.dive ? '내려찍기' : '공중 공격'); return; }
    if (a && a.dive && Math.abs(p.x - o.x) < 26 && Math.abs(p.y - o.y) < 30) { this.breakOrb('내려찍기'); return; }
    for (const q of s.combat.projs) {
      if (q.owner !== 'player' || q.dead || !q.airShot) continue;
      if (Math.hypot(q.x - o.x, q.y - o.y) < 18 + q.r) { q.kill = 'hit'; this.breakOrb('공중 사격'); return; }
    }
    if (fresh && p.onGround && !a.dive && Math.abs(p.x - o.x) < 90 && this.t - (this.nudgeT || -9) > 1.6) { this.nudgeT = this.t; s.fx.floatText(p.x, p.b.y - 24, '땅에서는 안 닿는다 — 먼저 점프! 공중에서 공격', '#bfe6ff', 9); }
  }
  breakOrb(how) {
    const s = this.s, o = this.orb;
    if (!o || !o.alive) return;
    o.alive = false;
    s.fx.burst(o.x, o.y, [0x6ae8ff, 0xffffff, 0x4a8aff], 26, 180, { glow: true, grav: 200, life: .6 });
    s.fx.ring(o.x, o.y, 22, 0xbfe6ff, 300); s.fx.starburst(o.x, o.y, 0xffffff, 1.2, { debris: false });
    Sfx.play('shatter');
    this.phaseClear(`⚔️ ${how} 성공! — 공중 표적 격파`);
  }

  // ---------------- 3 ⚡ 회피 후 차징 샷: 빨간 무력화 파동(예고 0.8초) → 대시로 뚫기 → 방어막 포탑에 차징 샷 → 과열 ----------------
  tickDash(dt) {
    const s = this.s, lay = this.lay;
    this.warnT = Math.max(0, this.warnT - dt);
    if (this.subWait > 0) this.subWait -= dt;
    if (this.heat > 0) {   // 과열: 붉게 달아오르며 연기 → 정지
      this.heat += dt;
      if (Math.random() < .4) s.fx.burst(lay.tx + (Math.random() - .5) * 16, this.floor - 26, [0x5a5a62, 0x8a8a92, 0xff7a3a], 1, 30, { up: 40, grav: -40, bounce: false, life: .8, size: 2 });
      if (this.heat > 1.1) this.phaseClear('⚡ 훈련 포탑 과열 정지! — 회피 & 차징 샷 완료');
      return;
    }
    if (this.dodged) return;
    if (s.combat.projs.some(q => q.training && q.tut === 3 && !q.dead && q.owner === 'enemy')) return;
    this.shotT -= dt;
    if (this.shotT <= WARN_T && this.warnT <= 0 && !this.tele) {
      this.tele = true; this.warnT = WARN_T;
      s.fx.ring(lay.lensX, lay.lensY, 16, 0xff2a3a, 420); s.fx.glow(lay.lensX, lay.lensY, 22, 0xff2a3a, 700, 1);
      s.fx.floatText(lay.lensX, lay.lensY - 22, '⚠️ 빨간 파동 — 패링 불가!', '#ff5a6a', 9);
      Sfx.play('danger');
    }
    if (this.shotT > 0) return;
    this.shotT = WAVE_EVERY; this.tele = false;
    const q = s.combat.spawnProjectile({ owner: 'enemy', x: lay.lensX - 6, y: this.floor - 11, vx: -WAVE_SPEED, vy: 0, r: 9, dmg: 0, type: 'dark', kind: 'wave', color: 0xff2a3a, life: 4, ghost: true, light: true, danger: true, training: true });
    q.tut = 3;
    s.fx.shake(.005, 120); Sfx.play('boom');
  }

  // ---------------- 훈련 탄이 플레이어에게 닿았다 (Combat.updateProjectiles) — true 면 그 탄은 사라진다 ----------------
  //  kind: 'body' 몸에 닿음 · 'guard' 빨간 파동을 패링하려다 가드 브레이크
  touch(q, kind = 'body') {
    const s = this.s, p = s.player;
    if (this.state !== 'on' || q.tut !== this.phase) return true;
    if (q.danger) {
      if (kind === 'body' && (p.dash || p.dashEvadeT > 0)) {   // 대시 무적으로 뚫고 지나갔다
        if (!q.dodged) {
          q.dodged = true;
          if (!this.dodged) {
            this.dodged = true; this.sub = 1; this.subWait = .8;
            s.fx.floatText(p.x, p.b.y - 28, '💨 대시 회피 성공! — 보너스: 무적 시간으로 파동을 뚫었다!', '#9affd8', 10);
            s.fx.ring(p.x, p.y, 20, 0x9affd8, 280);
            Sfx.play('unlock');
            s.fx.ring(this.lay.tx, this.floor - 14, 24, 0x6ac8ff, 420);   // 포탑이 방어막을 두른다
          }
        }
        return false;
      }
      if (kind === 'guard') { this.tip('🔴 빨간 파동은 패링할 수 없다! Shift 대시로 뚫고 지나가자', '#ff7a8a'); return true; }
      p.b.setVelocity(-150, -140); s.fx.burst(p.x, p.y, [0xff2a3a, 0xffffff], 10, 120, { glow: true, life: .35 });
      this.tip('파동에 밀려났다 — 닿기 직전에 Shift 대시!', '#ff9aa8');
      return true;
    }
    s.fx.burst(q.x, q.y, [0xffe14a, 0xffffff], 8, 80, { glow: true, life: .3 });
    this.tip('타이밍! 탄이 닿기 직전에 ↓ + Z (훈련 탄은 아프지 않다)', '#ffe08a');
    return true;
  }
  tip(text, col) {
    const s = this.s, p = s.player;
    if (this.t - (this.tipAt || -9) < 1.6) return;
    this.tipAt = this.t; s.fx.floatText(p.x, p.b.y - 26, text, col, 9);
  }

  // ---------------- 플레이어의 타격 판정이 지나간 자리 (Props.hitRect 가 넘겨준다) ----------------
  //  src: 'dive' 내려찍기 · 'air' 공중에서 쏜 탄 · 'charge' 차징 샷 · null 이면 지금 동작으로 가늠
  hit(rect, src) {
    const s = this.s, p = s.player;
    if (this.state !== 'on' || !p) return;
    const over = (x0, y0, x1, y1) => rect.x < x1 && rect.x + rect.w > x0 && rect.y < y1 && rect.y + rect.h > y0;
    if (this.phase === 2) {
      const o = this.orb;
      if (!o || !o.alive || o.k < 1 || !over(o.x - 18, o.y - 18, o.x + 18, o.y + 18)) return;
      if (src === 'dive' || src === 'air' || !p.onGround) this.breakOrb(src === 'dive' ? '내려찍기' : '공중 공격');
      else if (this.t - (this.nudgeT || -9) > 1.5) { this.nudgeT = this.t; s.fx.floatText(o.x, o.y - 16, '닿지 않는다… 점프해서 공중에서!', '#bfe6ff', 9); }
      return;
    }
    if (this.phase !== 3) return;
    const tx = this.lay.tx;
    if (!over(tx - 16, this.floor - 34, tx + 16, this.floor)) return;
    if (!this.dodged) { if (this.t - (this.nudgeT || -9) > 1.5) { this.nudgeT = this.t; s.fx.floatText(tx, this.floor - 44, '먼저 빨간 파동을 Shift 대시로 피하자!', '#ffd8a0', 9); } return; }
    if (this.subWait > 0 || this.heat > 0) return;
    if (src !== 'charge') { if (this.t - (this.nudgeT || -9) > 1.5) { this.nudgeT = this.t; s.fx.floatText(tx, this.floor - 44, '방어막이 튕겨 낸다! Z 를 꾹 모았다 떼는 차징 샷!', '#ffd8a0', 9); } s.fx.ring(tx, this.floor - 14, 22, 0x6ac8ff, 200); return; }
    this.charged = true; this.heat = .01;   // 과열 시작 (tickDash)
    s.fx.burst(tx, this.floor - 16, [0xff7a3a, 0xffe14a, 0xffffff], 22, 180, { up: 80, glow: true, life: .6 });
    s.fx.ring(tx, this.floor - 14, 30, 0xff7a3a, 360); s.fx.shake(.01, 200, 'hit'); s.fx.hitStop(120);
    Sfx.play('crack'); Sfx.play('boom');
  }

  // ---------------- 안전장치: 훈련 중엔 매트 밖으로 못 나간다 ----------------
  guard(dt) {
    const s = this.s, p = s.player, lay = this.lay;
    if (s.room !== this.lab && this.state !== 'idle') return;
    const out = p.x < lay.L + 12 ? 1 : p.x > lay.R - 12 ? -1 : 0;
    if (!out) return;
    if (p.x < lay.L - 6 || p.x > lay.R + 6) { p.b.reset(lay.cx, p.b.y); return; }   // 어떻게든 결계 밖으로 나갔다: 매트 가운데로
    p.b.setVelocityX(out * 150);
    if (this.t - (this.bumpAt || -9) > 2) {
      this.bumpAt = this.t;
      s.fx.burst(out > 0 ? lay.L : lay.R, p.y, [0x6ac8ff, 0xffffff], 8, 80, { glow: true, grav: 0, bounce: false, life: .3 });
      s.fx.floatText(p.x, p.b.y - 26, '🔒 오박사님의 훈련을 아직 마치지 않았습니다!', '#9ad8ff', 9);
      Sfx.play('deny');
    }
  }

  // ---------------- 마무리: 오박사가 매트로 걸어와 격려 · 가방 → 결계 해제 ----------------
  finale() {
    const s = this.s, p = s.player;
    this.state = 'finale';
    const to = Math.max(this.lay.L + 14, p.x - 30);
    this.walkOak(to, 1100, () => s.openStory({ name: '오박사', look: 'oak', lines: OAK_FINALE, onEnd: () => this.release(true) }));
  }
  release(gift) {
    const s = this.s, p = s.player, lay = this.lay;
    if (this.state === 'done') return;
    if (gift && this.oak) {   // 🎒 가방이 오박사 손에서 플레이어에게 날아간다
      const bag = s.add.text(this.oak.X, this.oak.Y - 30, '🎒', { fontSize: '14px' }).setOrigin(.5).setDepth(30);
      s.tweens.add({ targets: bag, x: p.x, y: p.y - 10, scale: .6, duration: 650, ease: 'Sine.easeIn', onComplete: () => { bag.destroy(); if (s.fx) { s.fx.ring(p.x, p.y, 22, 0xffe36a, 320); s.fx.burst(p.x, p.y, [0xffe36a, 0xffffff], 14, 120, { glow: true, life: .5 }); } } });
      p.uses = p.uses || {};
      p.uses.potion = Math.max(p.uses.potion || 0, p.potionMax);
      Sfx.play('item');
      s.time.delayedCall(700, () => s.events.emit('toast', `🎒 오박사의 가방을 받았다! — 상처약 퀵슬롯 가득 (${p.potionMax} / ${p.potionMax})`, 'potion'));
    }
    // 통제 결계 해제: 쉬이잉 — 결계가 위로 흩어진다
    for (const k of ['L', 'R']) if (this.body[k]) { this.body[k].destroy(); this.body[k] = null; }
    for (const q of s.combat.projs) if (q.training) q.kill = 'expire';
    for (const x of [lay.L, lay.R]) for (let k = 0; k < 5; k++) s.fx.burst(x, this.floor - 10 - k * 24, [0x6ac8ff, 0xbfe6ff, 0xffffff], 5, 90, { up: 120, grav: -60, glow: true, bounce: false, life: .7 });
    Sfx.play('barrier_off');
    this.showAides(true);
    this.i = TUT_DONE; p.quests.tut = TUT_DONE; this.phase = 3;
    this.state = 'done'; this.orb = null;
    this.flash = gift ? { text: '✔ 전술 훈련 3/3 완료 — 결계 해제! 오른쪽 문으로 나가자', t: 3 } : null;
    s.events.emit('tutorial', TUT_DONE);
    if (gift) {
      s.time.delayedCall(900, () => { if (s.scene && s.scene.isActive()) s.events.emit('banner', '전술 훈련 완료!', '패링 · 공중 공격 · 대시 회피 · 차징 샷 — 이제 침식된 관동지방으로'); });
      if (s.saveRun) s.time.delayedCall(1300, () => s.saveRun && s.saveRun(true, 'tutorial'));
    }
  }

  // 연구원 숨기기 · 돌려놓기 (대화 자리는 멀리 치웠다가 제자리로)
  showAides(on) {
    for (const o of this.aides || []) {
      if (!o.spr || !o.spr.scene) continue;
      for (const v of [o.spr, o.shadow, o.bubble, o.mark, o.hint, o.call]) if (v) v.setVisible(on);
      o.it.x = on ? o.X : -1e6;
      if (on && this.s.fx) this.s.fx.burst(o.X, o.Y - 12, [0xffffff, 0xbfe6ff], 6, 50, { up: 30, life: .4 });
    }
  }
  // 오박사 걷기 (NPC 그림 · 그림자 · 말풍선 · 대화 자리까지 함께)
  walkOak(x, ms, done) {
    const o = this.oak, s = this.s;
    if (!o || !o.spr || !o.spr.scene) { if (done) done(); return; }
    s.tweens.killTweensOf(o);
    o.spr.setFlipX(x > o.X);
    s.tweens.add({
      targets: o, X: x, duration: ms, ease: 'Sine.easeInOut',
      onUpdate: () => { o.spr.x = o.X; o.shadow.x = o.X; o.it.x = o.X; if (o.mark) o.mark.x = o.X; o.hop = (Math.floor(s.time.now / 140) % 2) * .08; },
      onComplete: () => { o.spr.setFlipX(true); o.face = 1; if (done && !this.dead) done(); }
    });
  }

  // 건너뛰기 (오른쪽 위 버튼 · ESC 두 번): 결계 · 탄을 걷고 끝
  skip() {
    if (this.done) return;
    this.release(false);
    Sfx.play('select');
    this.s.events.emit('toast', '튜토리얼을 건너뛰었다 — 조작은 설정(O) → 키 설정 · 연구소 사람들에게 다시 물어볼 수 있다');
  }
  // ESC: 훈련 안내가 떠 있을 때만 — 한 번 누르면 확인, 2.5초 안에 한 번 더 누르면 건너뛴다 (true = 이 키를 썼다)
  escape() {
    if (!this.showing) return false;
    if (this.escArmT > 0) { this.skip(); return true; }
    this.escArmT = 2.5; Sfx.play('select');
    return true;
  }

  // ---------------- HUD 글 (systems/TutorialHud.js) — K: { Z, J, D } 지금 조작의 키 이름 ----------------
  hud(K) {
    if (!this.showing && !this.flash) return null;
    const ph = this.phase, list = [1, 2, 3].map(n => `${n <= this.i ? '✔' : n === ph && this.state !== 'idle' ? '▶' : '○'} ${n} ${PHASE[n].short}`).join('   ·   ');
    if (this.flash && this.state !== 'on') return { title: this.flash.text, body: this.done ? '조작이 기억나지 않으면 설정(O) → 키 설정, 또는 연구소 사람들에게 다시 물어보자' : '오박사의 다음 안내를 들어 보자', prog: list, keys: [], done: true };
    if (this.state === 'idle') return { title: '🎓 [필수 전술 훈련] 오박사 앞의 붉은 훈련 매트로!', body: '매트 위로 올라서면 훈련이 시작됩니다 — 1단계부터 3단계까지 모두 마쳐야 통제 결계가 열려요', prog: list, keys: [['→']] };
    if (this.state === 'talk' || this.state === 'clear') return { title: `${PHASE[ph].icon} [ ${ph}단계 : ${PHASE[ph].name} ]`, body: '오박사의 설명을 들어 보자…', prog: list, keys: [] };
    if (this.state === 'finale') return { title: '✔ 전술 훈련 3/3 완료!', body: '오박사가 다가온다…', prog: list, keys: [], done: true };
    if (ph === 1) return { title: `🛡️ [ 1단계 : 지상 패링 (${Math.min(this.got, PARRY_NEED)} / ${PARRY_NEED}) ]`, body: `노란 탄이 닿기 직전 [ ↓ + ${K.Z} ]를 눌러 튕겨 내세요! — 훈련 탄은 맞아도 아프지 않습니다`, prog: list, keys: [['↓'], '+', [K.Z]] };
    if (ph === 2) return { title: '⚔️ [ 2단계 : 공중 내려찍기 (0 / 1) ]', body: `점프([${K.J}]) 후 공중에서 [${K.Z}] (또는 [↓ + ${K.Z}] 내려찍기)로 떠 있는 홀로그램 표적을 격파하세요!`, prog: list, keys: [[K.J], '→', [K.Z]] };
    if (this.subWait > 0) return { title: '⚡ [ 3단계 : 회피 후 차징 샷 (0 / 1) ]', body: '좋아요! 이제 포탑이 방어막을 둘렀습니다…', prog: list, keys: [] };
    return this.sub === 0
      ? { title: '⚡ [ 3단계 : 회피 후 차징 샷 (0 / 1) ]', body: `🔴 빨간 파동은 패링할 수 없어요! 닿기 직전 [${K.D}] 대시로 뚫고 지나가세요 (대시 중엔 무적)`, prog: `▶ 대시 회피   ·   ○ 차징 샷   |   ${list}`, keys: [[K.D]] }
      : { title: `⚡ [ 3단계 : 회피 후 차징 샷 (${this.charged ? 1 : 0} / 1) ]`, body: `회피 성공! 이제 [${K.Z}]를 꾹 모았다 떼는 차징 샷으로 방어막 두른 포탑을 과열시키세요!`, prog: `✔ 대시 회피   ·   ▶ 차징 샷   |   ${list}`, keys: [[K.Z, 'hold']] };
  }

  // ---------------- 그리기 ----------------
  draw() {
    const g = this.g, ga = this.ga, t = this.t, top = this.top, F = this.floor, lay = this.lay;
    g.clear(); ga.clear();
    // 홀로그램 통제 결계 (펜스 기둥 사이 · 오른쪽은 처음부터 · 왼쪽은 매트에 올라서면) — 해제되면 위로 흩어지며 사라진다
    for (const [x, k0] of [[lay.L, this.fenceL], [lay.R, 1]]) {
      const k = k0 * this.fence;
      if (k <= .01) continue;
      const h = (F - top) * k, y0 = F - h;
      ga.fillStyle(0x4ac0ff, .14 * k); ga.fillRect(x - 5, y0, 10, h);
      ga.lineStyle(1, 0x8ad8ff, .4 * k);
      for (let yy = F - ((t * 30) % 14); yy > y0 + 4; yy -= 14) ga.strokePoints([{ x: x - 4, y: yy }, { x: x - 2, y: yy - 4 }, { x: x + 2, y: yy - 4 }, { x: x + 4, y: yy }, { x: x + 2, y: yy + 4 }, { x: x - 2, y: yy + 4 }], true);
      ga.lineStyle(1.5, 0xffffff, (.5 + .3 * Math.sin(t * 11)) * k); ga.lineBetween(x, y0, x, F);
    }
    // 포탑 렌즈 (단계 색) · 예고 · 방어막 · 과열
    const lx = lay.lensX + 4, ly = lay.lensY;
    if (this.active && this.state !== 'finale') {
      const col = this.phase === 1 ? 0xffe14a : this.phase === 2 ? 0x6ae8ff : 0xff3a4a, hot = this.tele || this.warnT > 0 || this.lensHit > 0;
      g.fillStyle(col, 1); g.fillRect(lx - 2, ly - 1, 3, 3);
      ga.fillStyle(col, hot ? .7 + .3 * Math.sin(t * 30) : .3 + .1 * Math.sin(t * 4)); ga.fillCircle(lx - 1, ly, hot ? 8 : 4);
      ga.fillStyle(0x6aff9a, .8); ga.fillCircle(lay.tx + 6, F - 28, 1.2 + (Math.floor(t * 2) % 2));   // 작동 램프
      if (this.phase === 3 && this.dodged && !this.heat) {   // 방어막 (육각 무늬 구체)
        const r = 20 + Math.sin(t * 3) * 1.2;
        ga.fillStyle(0x6ac8ff, .1); ga.fillCircle(lay.tx, F - 14, r);
        ga.lineStyle(1.2, 0x9ad8ff, .55 + .25 * Math.sin(t * 5)); ga.strokeCircle(lay.tx, F - 14, r);
      }
      if (this.heat > 0) { ga.fillStyle(0xff5a2a, Math.min(.7, this.heat * .7)); ga.fillCircle(lay.tx, F - 14, 16 + this.heat * 6); }
    }
    // 홀로그램 비행 표적 (2단계): 반투명 하늘색 작은 박쥐 몬스터 · 날갯짓 · 주사선
    const o = this.orb;
    if (o && o.alive) {
      const ox = o.x, oy = o.y, fl = Math.sin(t * 12) * 3;
      if (o.k < 1) { ga.lineStyle(1, 0x6ae8ff, .5 * (1 - o.k)); ga.lineBetween(lay.lensX, lay.lensY, ox, oy); }
      ga.fillStyle(0x6ae8ff, .18); ga.fillCircle(ox, oy, 15);
      ga.fillStyle(0x6ae8ff, .55); ga.fillTriangle(ox - 7, oy - 1, ox - 18, oy - 7 + fl, ox - 13, oy + 4); ga.fillTriangle(ox + 7, oy - 1, ox + 18, oy - 7 + fl, ox + 13, oy + 4);
      ga.fillStyle(0x8af0ff, .75); ga.fillCircle(ox, oy, 7.5);
      g.fillStyle(0xffffff, 1); g.fillRect(ox - 4, oy - 2, 2, 2); g.fillRect(ox + 2, oy - 2, 2, 2);
      ga.lineStyle(1, 0xffffff, .25); for (let yy = oy - 7; yy <= oy + 7; yy += 3) ga.lineBetween(ox - 7, yy, ox + 7, yy);
      ga.lineStyle(1, 0xbfe6ff, .5); ga.strokeCircle(ox, oy, 12 + Math.sin(t * 4) * 1.5);
    }
  }

  destroy() {
    this.dead = true;
    if (this.state !== 'done') this.showAides(true);
    for (const k of ['L', 'R']) if (this.body[k]) { this.body[k].destroy(); this.body[k] = null; }
    if (this.g) this.g.destroy(); if (this.ga) this.ga.destroy();
  }
}
