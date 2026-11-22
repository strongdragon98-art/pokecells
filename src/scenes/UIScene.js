// 할로우 나이트풍 HUD — 어둠 위에 상아색 명조 글자와 광택 있는 유리·금속 부품만 띄운다
//  왼쪽 위: 몬스터볼 테두리 유리 그릇(출전 포켓몬 + 차오르는 진화 경험치) · 몬스터볼 HP 가면 · 대기 포켓몬 · 강화 아이템
//  오른쪽 위: 스테이지·방 · 정화 진행도   오른쪽 아래: 스킬 구슬 (+ Z크리스탈을 얻으면 Q 구슬)   아래 가운데: 보스 체력
//  지역/보스 타이틀, 알림, 도감 등록 팝업, 일시정지·결과 화면은 흐려지는 가는 선과 어둠 띠로 꾸민다.
//  창: 지도(M, 다섯 지방 탭) · 가방(I) · 설정(O) · 기술머신 카드 · 아머까오 공중날기 · 디버그(F3, 챕터·보스 셀렉트) · 대화(마을 사람) · 테스트룸 패널(T)
import Phaser from 'phaser';
import { txt, GAME_W, GAME_H, RES, uiCamera } from '../config.js';
import { SKILLS, SPECIES, UNLOCKABLE, UNLOCK_KILLS, TIERS, ZMOVES, Z_CD, TAGS, EVO_EXP, BOSSES } from '../data/pokemon.js';
import { ITEMS, MAX_EQUIP } from '../data/items.js';
import { POTION_CD } from '../data/shop.js';
import { BOND_POWERS } from '../data/bond.js';
import { PERKS } from '../game/Perks.js';
import { STAGES, areaLabel } from '../data/stages.js';
import { typeName, typeColor, hex, matchups } from '../data/types.js';
import { GRADE_STYLE, UPGRADES, BOOSTS, TM_CARDS, BONUS_CARDS, rollCards, heldLv, mergePreview, lvTag, CARD_MAX_LV, MAX_BONUS, sandboxCards, SANDBOX_GROUPS, GRADES, cardScore } from '../data/tm.js';
import { bossSpec, recommendedCardScore, WARN_RATIO, GEAR_WARN } from '../data/balance.js';

// 특성 카드 분류 → 카드 가운데 아이콘 글자 (기술 아이콘이 없는 카드)
const TM_K = .88, TM_GAP = 150;   // 기술머신 카드 4장: 크기 배율 · 카드 사이 간격 (한 줄 590px 안)
const PERK_ICON = { 차징: '⚡', 능력치: '⚔', 기동: '➶', 유틸: '✚', '속성 부여': '✺', '스킬 변이': '✷', 유물: '❂', 숙련: '✦', '대시 진화': '⚡', 대시: '➶', 패링: '⛨', '양날의 검': '⚖' };
const curseOf = card => (card && card.kind === 'perk' && PERKS[card.id] && PERKS[card.id].curse ? PERKS[card.id] : null);   // ⚖️ 양날의 검 카드 (game/Perks.js)
// 한 줄 글자가 넘치면 가로로 줄인다
const fitText = (t, w) => { if (t.width > w) t.setScale(w / t.width, 1); return t; };
import { HK, hkText, darkBand, hkMenu, hiImage, fadeLine, bar3d, glassPanel, glassButton, typePill } from '../systems/ui.js';
import { MapView, VP } from '../systems/MapView.js';
import { BEAST_ORBS, ORB_KEYS, hasOrb } from '../game/HoohAltar.js';
import { TouchControls } from '../systems/TouchControls.js';
import { tagIcon, roundPortrait, itemArt, hiTex, dashIcon, skillIcon } from '../systems/Textures.js';
import { CHG_SHOW } from '../game/Player.js';
import { megaUltOf, megaSymbol, MEGA_ULT_CD, MEGA_ULT } from '../game/Spectacle.js';
import { CHARGE_SIG } from '../game/Signature.js';
import { installGameMenu } from './GameMenu.js';
import { installShopMenu } from './ShopMenu.js';
import { installCenterMenu } from './CenterMenu.js';
import { installMegaPicker } from './MegaPicker.js';
import { multiMega } from '../data/megaForms.js';
import { ESSENCES, ESSENCE_GOLD, ESSENCE_VIOLET, essenceBadge } from '../data/essence.js';
import { essenceDiamond } from '../systems/EssenceUI.js';
import { npcArt } from '../game/Npc.js';
import { bossHome, TEST_LANDMARKS, landmarkCi } from '../game/TestRoom.js';
// 🃏 카드 샌드박스 적용 단계 (0 명함 · 1~3 강화 — data/tm.js applyCard 를 그 단계까지 거듭한다)
const SANDBOX_LV = ['명함', '+1강', '+2강', '+3강 ★초월'];
const SB_PER = 18;   // 카드 샌드박스 한 쪽 (3열 × 6줄 — 위에 ⚡ 권장 스펙 자동 장착 줄)
const TEST_TABS = [['mon', '🧪 포켓몬 · 진화'], ['boss', '👑 보스방 워프'], ['land', '🗺️ 랜드마크 입구 & 길목'], ['cards', '🃏 카드 샌드박스']];
import { Save } from '../systems/Save.js';
import { roomState } from '../systems/RoomState.js';
import { DIFFICULTY, DIFF_ORDER, diff, diffId, diffBadge, stepDifficulty } from '../data/difficulty.js';
import { TutorialHud } from '../systems/TutorialHud.js';
import { RosterPanel } from '../systems/RosterPanel.js';
import { Sfx } from '../systems/Audio.js';
import { Perf } from '../systems/Perf.js';
import { Sprites } from '../systems/SpriteLoader.js';
import { Settings, SETTING_DEFAULTS, DEFAULT_KEYS, KEY_ACTIONS, FIXED_KEYS, keyLabel, keyNameFromEvent } from '../systems/Settings.js';

const ADD = Phaser.BlendModes.ADD;
const V = { x: 36, y: 36, r: 20 };                      // 메가 게이지 그릇 (중심·안쪽 반지름)
const B = { x: 320, y: 40 };                            // 유대의 불꽃 (화면 위쪽 가운데 · 불꽃 밑동)
// 유대의 불꽃 Lv.1~6 색 [바깥 · 가운데 · 속]: 작은 주황 불씨 → 진홍빛 불꽃 → 찬란한 황금빛 태양 불꽃
const BOND_PAL = [[0xff8a3a, 0xffb060, 0xffe0a0], [0xff6a2a, 0xffa040, 0xffe0a0], [0xe8283a, 0xff6a3a, 0xffd080], [0xd81a3a, 0xff5a3a, 0xffe090], [0xff3a3a, 0xffb040, 0xfff0b0], [0xffb020, 0xffe060, 0xffffff]];
// 유대의 불꽃 그림: 흰 그라데이션 불꽃 텍스처(바깥 · 가운데 · 속 · 곁불꽃)를 단계 색으로 물들여 겹친다 (고해상도 캔버스 · 부드러운 번짐)
//  w · h: 논리 크기 · lean: 끝이 기우는 정도(곁불꽃) · soft: 번짐(px)
function bondFlameTex(scene, key, w, h, lean = 0, soft = 1.2) {
  return hiTex(scene, key, w, h, (c) => {
    const cx = w / 2, tipX = cx + lean * w * .3;
    c.filter = `blur(${soft}px)`;
    c.beginPath(); c.moveTo(tipX, h * .04);
    c.bezierCurveTo(cx + w * .1, h * .3, cx + w * .44, h * .46, cx + w * .4, h * .72);
    c.bezierCurveTo(cx + w * .36, h * .93, cx + w * .16, h * .99, cx, h * .99);
    c.bezierCurveTo(cx - w * .16, h * .99, cx - w * .36, h * .93, cx - w * .4, h * .72);
    c.bezierCurveTo(cx - w * .44, h * .46, cx - w * .1, h * .3, tipX, h * .04);
    const g = c.createRadialGradient(cx, h * .74, 0, cx, h * .66, h * .66);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.92)'); g.addColorStop(.8, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fill();
  });
}
const MASK_X = 80, MASK_Y = 23, MASK_GAP = 19, MAX_MASKS = 9;
const BALL = { top: .8, h: 16.4 };                      // 가면 텍스처 안에서 공이 차지하는 세로 범위 (논리 px)
// PC 스킬 바 (오른쪽 아래 사각 카드 칸): 대시 · Z · X · C (+ Z크리스탈을 얻으면 Q Z기술). 터치패드를 쓰면 터치 버튼이 대신한다
const SLOT_Y = 322, SLOT_S = 32, SLOT_X = { potion: 384, ult: 426, zmove: 464, dash: 502, z: 540, x: 578, c: 616 };   // ult: 메가 필살기 칸 (메가진화 중에만) · potion: 상처약 퀵슬롯 (늘 보인다)
export const HUD_STYLES = [['A', '샘플 A · 택티컬'], ['B', '샘플 B · 본가'], ['C', '샘플 C · 픽셀']];
const TOAST_Y = 288;
const AREA_Y = 134;                               // 지역 타이틀 (왼쪽 위 HUD 아래 빈 띠)
const ROOM_NAME = { start: '입구', combat: '전투 구역', treasure: '보물방', village: '시내 · 포켓몬센터', mini: '중간 보스 아레나', boss: '지방 보스 아레나', sanctuary: '숨겨진 성소', tm: '기술머신 비밀방', pocket: '작은 굴' };
const ARENA_TAG = { mini: '중보', boss: '보스', sanctuary: '히든' };
const BOSS_TIER = { mini: ['중간 보스', '#ffc08a'], boss: ['지방 보스', '#ff8a8a'], hidden: ['히든 전설', '#d08aff'] };   // 테스트룸 보스 카드

// 심연 어둠 테두리 텍스처: 가운데 투명 → 가장자리 검붉은 어둠
function darkVignette(scene) {
  const key = 'ui:darkvig';
  if (scene.textures.exists(key)) return key;
  const c = scene.textures.createCanvas(key, 320, 180), x = c.getContext();
  x.save(); x.translate(160, 90); x.scale(1, 180 / 320);
  const g = x.createRadialGradient(0, 0, 80, 0, 0, 200);
  g.addColorStop(0, 'rgba(10,0,6,0)'); g.addColorStop(.6, 'rgba(20,2,10,0.28)'); g.addColorStop(.85, 'rgba(30,4,12,0.72)'); g.addColorStop(1, 'rgba(12,0,4,0.95)');
  x.fillStyle = g; x.fillRect(-160, -160, 320, 320); x.restore();
  c.refresh();
  return key;
}
// 안개 텍스처: 부드러운 덩어리가 이어진 가로로 반복되는 띠 (아래로 갈수록 짙게)
function fogTexture(scene) {
  const key = 'ui:fog';
  if (scene.textures.exists(key)) return key;
  const c = scene.textures.createCanvas(key, 256, 70), x = c.getContext();
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) {
    const cx = r() * 256, cy = 20 + r() * 50, R = 14 + r() * 26;
    for (const ox of [-256, 0, 256]) { const g = x.createRadialGradient(cx + ox, cy, 1, cx + ox, cy, R); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(cx + ox - R, cy - R, R * 2, R * 2); }
  }
  c.refresh();
  return key;
}
// 피격 비네팅 텍스처: 가운데는 투명, 가장자리로 갈수록 진홍 (화면 비율대로 타원)
function redVignette(scene) {
  const key = 'ui:redvig';
  if (scene.textures.exists(key)) return key;
  const c = scene.textures.createCanvas(key, 320, 180), x = c.getContext();
  x.save(); x.translate(160, 90); x.scale(1, 180 / 320);
  const g = x.createRadialGradient(0, 0, 90, 0, 0, 200);
  g.addColorStop(0, 'rgba(140,0,0,0)'); g.addColorStop(.58, 'rgba(160,0,12,0.06)'); g.addColorStop(.84, 'rgba(205,12,24,0.46)'); g.addColorStop(1, 'rgba(235,24,34,0.88)');
  x.fillStyle = g; x.fillRect(-160, -160, 320, 320); x.restore();
  c.refresh();
  return key;
}

// 저체력 경고 테두리: 화면 맨 바깥 가장자리(가로·세로 약 10%)에만 붉은빛이 안쪽으로 사라지는 그라데이션 — 가운데는 완전히 투명
function lowHpVignette(scene) {
  const key = 'ui:lowvig';
  if (scene.textures.exists(key)) return key;
  const W = 320, H = 180, c = scene.textures.createCanvas(key, W, H), x = c.getContext(), bw = W * .1, bh = H * .1;
  const band = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(235,30,40,0.9)'); g.addColorStop(.45, 'rgba(210,20,30,0.35)'); g.addColorStop(1, 'rgba(180,0,20,0)');
    x.fillStyle = g; x.fillRect(rx, ry, rw, rh);
  };
  band(0, 0, bw, 0, 0, 0, bw, H); band(W, 0, W - bw, 0, W - bw, 0, bw, H);
  band(0, 0, 0, bh, 0, 0, W, bh); band(0, H, 0, H - bh, 0, H - bh, W, bh);
  c.refresh();
  return key;
}

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  create() {
    uiCamera(this);
    this.gs = this.scene.get('Game');
    this.leaving = false; this.overlayMode = null; this.showItemTip = false; this.menu = null;   // 씬 인스턴스는 재사용되므로 매 판 초기화
    this.dbgBar = null; this.dbgDiffT = null; this.megaUI = null;   // 테스트룸 → 본편으로 넘어와도 지난 판의 테스트 바 · 메가 창 참조가 남지 않게 (지워진 글자를 고치다 오류)
    this.g = this.add.graphics();                       // 꼬리 선·체력 고리·막대·알림 띠
    this.gMid = this.add.graphics().setDepth(2);        // 그릇 속 액체·교대 쿨타임
    this.gTop = this.add.graphics().setDepth(2.5);      // 스킬 쿨타임
    this.gOver = this.add.graphics().setDepth(40);
    this.recent = {}; this.maskFill = []; this.maskKey = '';
    // 실시간 FPS (왼쪽 아래 구석, 0.5초마다 갱신 — 글자 텍스처를 매 프레임 다시 굽지 않게)
    this.fpsText = hkText(this, 4, GAME_H - 2, '', 7, HK.faint, { origin: [0, 1] }).setDepth(60).setAlpha(.7);
    this.fpsT = 0;

    // ── 그릇: 출전 포켓몬 초상화 위로 메가 게이지가 차오르고, 유리 덮개와 몬스터볼 테두리가 덮는다
    this.vGlow = this.add.image(V.x, V.y, 'glow').setBlendMode(ADD).setTint(0xff8ad0).setScale(1.5).setAlpha(0);
    this.vPortrait = this.add.image(V.x, V.y, 'px').setDepth(1);
    hiImage(this, V.x, V.y, 'gloss').setDepth(2.6);
    hiImage(this, V.x, V.y, 'vessel3d').setDepth(3);
    // ── 몬스터볼 HP 가면
    this.masks = [];
    for (let i = 0; i < MAX_MASKS; i++) {
      const x = MASK_X + i * MASK_GAP;
      this.masks.push({
        x, empty: hiImage(this, x, MASK_Y, 'ball-empty').setDepth(3),
        full: hiImage(this, x, MASK_Y, 'ball-full').setDepth(4),
        flash: hiImage(this, x, MASK_Y, 'ball-white').setDepth(5).setAlpha(0).setBlendMode(ADD)
      });
    }
    // 초상화(그릇)를 누르거나 터치하면 가방 (인벤토리 · 파티 · 기술 · 이상한사탕 · 차징 속성)
    const pz = this.add.zone(V.x, V.y, 50, 50).setInteractive({ useHandCursor: true }).setDepth(6);
    pz.on('pointerdown', () => { if (!this.overlayMode && this.gs.player && !this.gs.paused && !this.gs.overlay) { this.invMember = null; this.gs.toggleOverlay('inv'); } });
    this.tName = hkText(this, MASK_X - 8, 40, '', 11, HK.ivory, { ls: 1, bold: true }).setDepth(3);
    // ── 유대의 불꽃 (화면 위쪽 가운데): 침식의 핵을 정화할 때마다 서서히 커지고 색이 진화한다 · 단계 글자는 없다 — 마우스를 올리거나 누르면 설명
    //  금빛 받침 장식 위에 그라데이션 불꽃 세 겹(바깥 · 가운데 · 속) + 양옆 곁불꽃이 따로 일렁이고, 불씨가 피어오른다 (Lv.6 은 빛살 고리)
    bondFlameTex(this, 'bond:outer', 24, 40); bondFlameTex(this, 'bond:mid', 18, 30, 0, 1); bondFlameTex(this, 'bond:core', 10, 18, 0, .8);
    bondFlameTex(this, 'bond:wispL', 10, 22, -1, .8); bondFlameTex(this, 'bond:wispR', 10, 22, 1, .8);
    this.bondGlow = this.add.image(B.x, B.y - 10, 'glow').setBlendMode(ADD).setAlpha(0).setDepth(2.6);
    this.gBondBase = this.add.graphics().setDepth(2.65);   // 받침 장식 · 빛살
    const fl = k => this.add.image(B.x, B.y, k).setOrigin(.5, 1).setDepth(2.7);
    this.bondFl = { outer: fl('bond:outer'), wispL: fl('bond:wispL'), wispR: fl('bond:wispR'), mid: fl('bond:mid').setBlendMode(ADD), core: fl('bond:core').setBlendMode(ADD) };
    this.bondEmbers = [];
    this.bondShown = null;   // 화면에 보이는 불꽃 크기 (단계가 오르면 목표 크기로 천천히 자란다)
    this.bondPulse = 0; this.bondTipOn = false; this.bondTipT = 0;
    const bz = this.add.zone(B.x, B.y - 16, 40, 38).setInteractive({ useHandCursor: true }).setDepth(6);
    bz.on('pointerover', () => { this.bondTipOn = true; });
    bz.on('pointerout', p => { if (!p.wasTouch) this.bondTipOn = false; });
    bz.on('pointerdown', () => { this.bondTipOn = true; this.bondTipT = 3.5; });   // 터치: 3.5초 동안
    this.tBondTip = this.add.text(B.x, B.y + 8, '', txt(9, HK.ivory, { backgroundColor: '#140a0cee', padding: { x: 7, y: 5 }, lineSpacing: 3, wordWrap: { width: 420, useAdvancedWrap: true } })).setOrigin(.5, 0).setDepth(30).setVisible(false);
    this.tType = hkText(this, 0, 41, '', 10, HK.dim).setDepth(3);
    this.vHint = hkText(this, MASK_X - 8, 55, '', 10, '#ffc4ec', { ls: 1, glow: true, glowColor: 'rgba(255,138,208,0.7)' }).setDepth(3);

    // ── 대기 포켓몬 2마리 (체력 고리 · 교대 쿨타임)
    this.bench = [0, 1].map(i => {
      const x = 20 + i * 32, y = 88;
      return {
        x, y, img: this.add.image(x, y, 'px').setScale(.5).setDepth(1),
        gloss: hiImage(this, x, y, 'gloss').setScale(.5 / RES).setDepth(2.6),
        ring: hiImage(this, x, y, 'mini3d').setDepth(3),
        key: hkText(this, x - 13, y - 16, '', 10, HK.gold, { bold: true, origin: .5 }).setDepth(4)
      };
    });
    this.tSwap = hkText(this, 40, 106, '', 9, HK.dim, { origin: [.5, 0] }).setDepth(3);

    // ── 강화 아이템 (마우스를 올리면 설명)
    this.itemImgs = []; this.itemCnt = [];
    for (let i = 0; i < 16; i++) {
      const x = MASK_X + (i % 10) * 15, y = 76 + Math.floor(i / 10) * 15;
      this.itemImgs.push(this.add.image(x, y, 'px').setVisible(false).setDepth(2));
      this.itemCnt.push(this.add.text(x + 7, y + 1, '', txt(8, '#ffffff', { stroke: '#000', strokeThickness: 3 })).setOrigin(1, 0).setDepth(3));
    }
    this.itemZone = this.add.zone(MASK_X - 8, 68, 156, 34).setOrigin(0).setInteractive();
    this.itemZone.on('pointerover', () => { this.showItemTip = true; });
    this.itemZone.on('pointerout', () => { this.showItemTip = false; });
    this.itemZone.on('pointerdown', () => { this.showItemTip = false; this.gs.toggleOverlay('inv'); });   // 아이템 줄을 누르면 가방
    // 가방(I) · 지도(M) 바로가기
    this.hudLinks = [['가방', 14, 'inv', 'bag'], ['지도', 58, 'map', 'map'], ['설정', 102, 'settings', 'settings'], ...(this.gs.test ? [['테스트', 146, 'test', null]] : [])].map(([s, x, kind, act]) => {
      const t = hkText(this, x, 118, s, 9, HK.dim, { ls: 1 }).setDepth(3).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setColor(HK.ivory)); t.on('pointerout', () => t.setColor(HK.dim));
      t.on('pointerdown', () => this.gs.toggleOverlay(kind));
      return { t, s, act };
    });
    this.tTip = this.add.text(MASK_X - 8, 104, '', txt(10, HK.ivory, { backgroundColor: '#0d0c16ee', padding: { x: 7, y: 5 }, lineSpacing: 3 })).setDepth(30);
    // ── ✨ 샛길 정화 미니 게이지 (화면 위쪽 가운데 · 유대의 불꽃 아래): 정화한 샛길 구역 n / 첫 기준(3) → n / 두 번째 기준(6) (GameScene.purifySideRoom)
    this.gMastery = this.add.graphics().setDepth(3); this.masteryPulse = 0;
    // 🎚️ 난이도 배지 (왼쪽 위 HUD — 가방 · 지도 · 설정 줄 아래: ⚔️ NORMAL · 🔥 HARD · 💀 VERY HARD) · 누르면(터치) 일시정지 메뉴 (난이도 ◀ ▶)
    this.gDiff = this.add.graphics().setDepth(3);
    this.tDiff = hkText(this, 19, 134, '', 7.5, '#ffb070', { bold: true }).setDepth(3.1).setInteractive({ useHandCursor: true });
    this.tDiff.on('pointerdown', () => { const gs = this.gs; if (gs && gs.player && !gs.overlay && !gs.over) { Sfx.play('select'); gs.togglePause(); } });
    this.tEss = hkText(this, 19, 150, '', 7.5, '#d8b0ff', { bold: true }).setDepth(3.1);   // 💠 2회차 보스 정수 (data/essence.js)
    // 💠 초상화 모서리 정수 미니 배지 (출전 포켓몬이 정수를 장착했을 때만 · 빛난다) + 대기 포켓몬 초상화의 작은 마름모 (꺼짐)
    this.gEss = this.add.graphics().setDepth(3.2); this.essPulse = 0;
    this.essGlow = this.add.image(V.x + 18, V.y + 17, 'glow').setBlendMode(ADD).setDepth(3.15).setVisible(false);
    this.tEssB = hkText(this, V.x + 18, V.y + 17, '', 6.5, '#ffe8b0', { bold: true, origin: .5 }).setDepth(3.3);
    this.tEssI = hkText(this, V.x + 7, V.y + 17, '', 7, '#ffffff', { origin: .5 }).setDepth(3.3);
    this.tMastery = hkText(this, B.x, B.y + 4, '', 8, '#ffe8a8', { origin: [.5, 0] }).setDepth(3);
    this.tSideRoom = hkText(this, B.x, B.y + 21, '', 7, '#ff9ab8', { origin: [.5, 0] }).setDepth(3).setVisible(false);   // 지금 선 샛길 구역: 남은 침식 포켓몬 · 정화 완료
    this.tOrbs = hkText(this, B.x, B.y + 21, '', 8, '#ffe8c0', { origin: [.5, 0] }).setDepth(3).setVisible(false);   // 성도: 성수의 구슬 현황 (drawOrbs)
    if (this.gs.test) this.buildDebugBar();   // 테스트 모드: 오른쪽 위 퀵 디버그 바

    // ── 스킬 바: 사각 카드 칸 (대시 · Z · X · C · Q Z기술) — 디자인은 설정 → 스킬 UI 스타일 (샘플 A · B · C)
    tagIcon(this, 'normal');
    this.gSlot = this.add.graphics().setDepth(1);        // 칸 틀 · 배경
    this.gSlotTop = this.add.graphics().setDepth(3);     // 쿨타임 덮개 · 테두리 빛 · 배지 · 키캡
    this.zGlow = this.add.image(SLOT_X.zmove, SLOT_Y, 'glow').setBlendMode(ADD).setTint(0xffe86a).setScale(.9).setAlpha(0);
    this.slots = ['dash', 'z', 'x', 'c', 'zmove', 'ult', 'potion'].map(id => {
      const x = SLOT_X[id], s = {
        id, x, ready: true,
        icon: this.add.image(x, SLOT_Y, 'px').setDepth(2),
        cd: hkText(this, x, SLOT_Y, '', 11, '#ffffff', { bold: true, origin: .5 }).setDepth(4),
        key: hkText(this, x, SLOT_Y, '', 8, HK.ivory, { bold: true, origin: .5 }).setDepth(4),
        badge: hkText(this, x, SLOT_Y, '', 7, '#ffffff', { bold: true, origin: .5 }).setDepth(4),
        zone: this.add.zone(x, SLOT_Y, SLOT_S, SLOT_S).setInteractive().setDepth(5)
      };
      s.zone.on('pointerover', p => { const t = s.tipType; if (t) this.typeTip(x, SLOT_Y - 26, t, s.tipName, p.wasTouch); });
      s.zone.on('pointerout', p => { if (!p.wasTouch) this.hideTypeTip(); });
      if (id === 'potion') s.zone.on('pointerdown', () => { if (this.gs.inp) this.gs.inp.potionP = true; });   // 칸을 눌러도 상처약
      return s;
    });
    // 상처약 퀵슬롯 이름표: 🧪 상처약 2/3 (칸 아래)
    this.tPotion = hkText(this, SLOT_X.potion, SLOT_Y + 23, '', 7, '#9affb8', { bold: true, origin: .5, ls: 0 }).setDepth(4);
    this.tSkillName = hkText(this, 559, 296, '', 10, HK.ivory, { ls: 1, origin: [.5, 1] });

    // ── 오른쪽 위: 스테이지·방 · 정화 진행도
    this.tStage = hkText(this, 630, 6, '', 12, HK.ivory, { ls: 1, bold: true, origin: [1, 0] });
    this.tRoom = hkText(this, 630, 35, '', 9, HK.dim, { origin: [1, 0], bold: true });
    // 🗺️ 현재 방 상태 배지 (systems/RoomState.js): [ ⚠️ 침식 구역 : 정화 필요 ] · [ ✨ 정화 완료 : 안전 구역 ] · [ ♾️ 심연 침식로 : 정화 불가 ] + 설명 · 남은 침식 개체 수
    //  배지 · 지방 이름을 누르면(터치) 전술 지도가 열린다 (이 게임엔 따로 미니맵이 없다 — 오른쪽 위 방 정보가 그 자리)
    this.tRoomSub = hkText(this, 630, 47, '', 7.5, HK.dim, { origin: [1, 0] });
    this.tRoomCount = hkText(this, 630, 57, '', 8, '#ffd08a', { origin: [1, 0], bold: true });
    this.gRoomBadge = this.add.graphics().setDepth(-.5);
    this.roomZone = this.add.zone(440, 0, 200, 70).setOrigin(0).setInteractive({ useHandCursor: true });
    this.roomZone.on('pointerdown', () => { const gs = this.gs; if (gs && gs.player && !gs.overlay && !gs.test) { Sfx.play('select'); gs.toggleOverlay('map'); } });
    // 방에 들어설 때 가운데 위에 잠깐 뜨는 상태 카드 (침식 구역 · 정화 완료 · 심연 침식로)
    this.roomCard = this.add.container(320, 90).setDepth(19).setAlpha(0);
    this.roomCardG = this.add.graphics();
    this.roomCardT = hkText(this, 0, -7, '', 11, HK.ivory, { origin: .5, bold: true, glow: true, glowColor: 'rgba(0,0,0,.9)' });   // 이모지가 있어 글자 간격(ls) 없이
    this.roomCardS = hkText(this, 0, 8, '', 8, HK.dim, { origin: .5 });
    this.roomCard.add([this.roomCardG, this.roomCardT, this.roomCardS]);
    // 🎓 강제 실습 튜토리얼 안내 패널 · 건너뛰기 버튼 (systems/TutorialHud.js · game/Tutorial.js)
    this.tutHud = new TutorialHud(this);
    this.tDexTitle = hkText(this, 630, 54, '정화 진행도', 9, HK.dim, { ls: 2, origin: [1, 0] });
    this.tDex = UNLOCKABLE.map(() => hkText(this, 594, 0, '', 9, HK.ivory, { origin: [1, 0] }));

    // ── 보스 체력 (아래 가운데) + 보스 등장 타이틀 (오른쪽)
    this.tBoss = hkText(this, 320, 330, '', 10, HK.ivory, { ls: 3, bold: true, origin: [.5, 1] });
    this.tStagger = hkText(this, 210, 343.5, '', 7, '#ffb040', { bold: true, origin: [1, .5] });   // 보스 그로기 게이지 이름표
    this.tGearWarn = hkText(this, 320, 352.5, GEAR_WARN, 7, '#ff5a4a', { bold: true, origin: .5 });   // 🔴 전력 부족 경고 (보스 체력 바 아래 · data/balance.js gearCheck)
    fitText(this.tGearWarn, 430); this.tGearWarn.setVisible(false);
    this.tBossSub = hkText(this, 626, 236, '', 10, HK.dim, { ls: 2, origin: [1, 0] }).setDepth(21).setAlpha(0);
    this.tBossName = hkText(this, 626, 250, '', 26, HK.ivory, { ls: 3, bold: true, origin: [1, 0], glow: true }).setDepth(21).setAlpha(0);
    this.bossLine = fadeLine(this, 540, 288, 200, .8).setDepth(21).setAlpha(0);
    this.bossTitleT = 0;

    // ── 알림 띠 / 지역 타이틀
    this.tToast = hkText(this, 320, TOAST_Y, '', 12, HK.ivory, { origin: .5 }).setDepth(20);
    this.toastIcon = this.add.image(320, TOAST_Y, 'px').setDepth(20).setVisible(false);   // 아이템을 주웠을 때 그 그림
    this.toastLines = [fadeLine(this, 0, TOAST_Y, 40), fadeLine(this, 0, TOAST_Y, 40)].map(l => l.setDepth(20).setAlpha(0));
    this.toastT = 0;
    this.tBannerSub = hkText(this, 320, 90, '', 10, HK.dim, { ls: 4, origin: .5 }).setDepth(21);
    this.tBanner = hkText(this, 320, 118, '', 30, HK.ivory, { ls: 4, bold: true, origin: .5, glow: true }).setDepth(21);
    this.bannerLine = fadeLine(this, 320, 146, 280, .8).setDepth(21).setAlpha(0);
    this.bannerT = 0;
    // 지역 타이틀 (할로우 나이트풍): 위아래 가는 선 + 양끝 마름모 장식 + [ 구역 : 지역 ] + 로마자 지명 — 천천히 떠올랐다 사라진다
    this.areaBox = this.add.container(0, 0).setDepth(21).setAlpha(0);
    this.areaG = this.add.graphics();
    this.tAreaLabel = hkText(this, 320, AREA_Y - 20, '', 9, HK.dim, { ls: 4, origin: .5 });
    this.tArea = hkText(this, 320, AREA_Y, '', 15, HK.ivory, { ls: 2, bold: true, origin: .5, glow: true, glowColor: 'rgba(200,190,255,0.5)' });
    this.tAreaEn = hkText(this, 320, AREA_Y + 22, '', 9, HK.dim, { title: true, ls: 3, origin: .5 });
    this.areaBox.add([this.areaG, fadeLine(this, 320, AREA_Y - 12, 360, .7), fadeLine(this, 320, AREA_Y + 12, 420, .8), this.tAreaLabel, this.tArea, this.tAreaEn]);
    // 로어 표지판 글 (아래 가운데 어둠 띠)
    this.loreBox = this.add.container(0, 0).setDepth(22).setAlpha(0);
    this.loreG = this.add.graphics();
    darkBand(this.loreG, 70, 228, 500, 46, .85);
    this.tLore = hkText(this, 320, 251, '', 11, '#d8d0e8', { origin: .5, style: { align: 'center', wordWrap: { width: 440, useAdvancedWrap: true }, lineSpacing: 3 } });
    this.loreBox.add([this.loreG, fadeLine(this, 320, 230, 380, .5), fadeLine(this, 320, 272, 300, .35), this.tLore]);
    // 유대의 불꽃 공명 알림 (화면 위쪽 가운데 · 보스를 정화할 때 — HP 가면 줄 아래 · 지역 배너 위): 황금빛 띠
    this.bondBox = this.add.container(0, 0).setDepth(22).setAlpha(0);
    const bondG = this.add.graphics(); darkBand(bondG, 186, 46, 268, 32, .82);
    this.tBondNote = hkText(this, 320, 62, '', 10, '#ffd890', { origin: .5, bold: true, glow: true, glowColor: 'rgba(255,160,60,0.6)', style: { align: 'center', wordWrap: { width: 256, useAdvancedWrap: true }, lineSpacing: 2 } });
    this.bondBox.add([bondG, fadeLine(this, 320, 47, 240, .6), fadeLine(this, 320, 77, 200, .45), this.tBondNote]);
    // 이야기 자막 (화면 위쪽 가운데 · 유대의 불꽃 시네마틱 — 아레나 한가운데의 레드를 가리지 않게): 어둠 띠 위 황금빛 글이 떠올랐다 사라진다
    this.captionBox = this.add.container(0, 0).setDepth(22).setAlpha(0);
    this.captionG = this.add.graphics();
    darkBand(this.captionG, 90, 58, 460, 52, .8);
    this.tCaption = hkText(this, 320, 84, '', 12, '#ffe8b0', { origin: .5, bold: true, glow: true, glowColor: 'rgba(255,190,90,0.6)', style: { align: 'center', wordWrap: { width: 420, useAdvancedWrap: true }, lineSpacing: 4 } });
    this.captionBox.add([this.captionG, fadeLine(this, 320, 60, 400, .6), fadeLine(this, 320, 108, 360, .45), this.tCaption]);

    // ── 도감 등록 팝업 (같은 포켓몬을 10번 정화했을 때)
    this.unlockBox = this.add.container(0, 0).setDepth(22).setVisible(false);
    this.unlockG = this.add.graphics();
    this.unlockGlow = this.add.image(320, 146, 'glow').setTint(0xffd25a).setBlendMode(ADD).setScale(1.5).setAlpha(.55);
    this.unlockImg = this.add.image(320, 146, 'px');
    this.unlockText = hkText(this, 320, 188, '', 15, '#fff2c8', { bold: true, origin: .5, glow: true, glowColor: 'rgba(255,216,144,0.7)' });   // 자간을 주면 글자 단위로 끊어 그려 이모지(🎉)가 깨진다
    this.unlockSub = hkText(this, 320, 208, '', 10, HK.dim, { origin: .5 });
    this.unlockSparks = [0, 1, 2, 3].map(() => this.add.image(0, 0, 'sparkle').setBlendMode(ADD).setScale(0));
    this.unlockBox.add([this.unlockG, fadeLine(this, 320, 102, 380), this.unlockGlow, this.unlockImg, hiImage(this, 320, 146, 'gloss'),
      hiImage(this, 320, 146, 'slot3d-gold'), this.unlockText, this.unlockSub, fadeLine(this, 320, 226, 380), ...this.unlockSparks]);

    // ── 심연 분위기: 보스방에 가까워질수록 검붉은 어둠 테두리와 낮게 깔린 안개가 짙어진다 (gs.atmo)
    this.darkVig = this.add.image(320, 180, darkVignette(this)).setDisplaySize(GAME_W, GAME_H).setDepth(.5).setAlpha(0);
    this.fogA = this.add.tileSprite(320, 300, GAME_W, 140, fogTexture(this)).setDepth(.4).setAlpha(0).setTint(0xb05a6a);
    this.fogB = this.add.tileSprite(320, 250, GAME_W, 140, fogTexture(this)).setDepth(.4).setAlpha(0).setTint(0x6a4a7a).setFlipX(true);
    // ── 피격 비네팅: 맞는 순간 화면 가장자리가 붉게 번쩍였다 빠진다 (피격음과 같은 순간 · 체력이 25% 아래면 은은하게 맥박)
    this.hurtVig = this.add.image(320, 180, redVignette(this)).setDisplaySize(GAME_W, GAME_H).setDepth(19).setAlpha(0);
    this.hurtK = 0;
    // ── 저체력 경고: 출전 포켓몬 체력 20% 미만이면 가장자리만 은은하게 숨 쉬듯 (alpha 0.25 ~ 0.37) · 회복하면 부드럽게 사라진다
    this.lowVig = this.add.image(320, 180, lowHpVignette(this)).setDisplaySize(GAME_W, GAME_H).setDepth(18.9).setAlpha(0);
    this.lowK = 0;

    // ── 오버레이 (일시정지 / 결과)
    this.overlay = this.add.container(0, 0).setDepth(60).setVisible(false);

    // 게임 씬 이벤트 구독 (씬 종료 시 해제)
    const ge = this.gs.events;
    this.handlers = {
      toast: (s, id) => this.toast(s, id),
      banner: (a, b) => this.banner(a, b),
      essenceUp: () => { this.essPulse = 1; },   // 💠 정수 영구 강화: HUD 배지가 크게 빛난다 (GameScene.absorbEssence)
      area: a => this.areaTitle(a),
      overlay: kind => kind === 'map' ? this.showMap() : kind === 'inv' ? (this.invMember = null, this.showInv()) :   // 가방은 열 때마다 출전 중인 포켓몬부터
         kind === 'tm' ? (this.tmModal = this.gs.tmActive && this.gs.tmActive.sandbox ? { step: 'who', target: null, tip: null } : null, this.showTM())
        : kind === 'upgrade' ? this.showUpgrade()   // ✨ 오염 구역 정화 보상: 보유 카드 강화 (3장 앞면 · 누르면 바로 +1)   // 🃏 카드 샌드박스: 카드를 누른 순간 실전과 같은 포켓몬 지정 창
        : kind === 'center' ? this.showCenter(0)   // 🏥 포켓몬센터 서비스 메뉴 (scenes/CenterMenu.js)
        : kind === 'mega' ? this.showMegaPick()   // 🧬 메가진화 폼 선택 (scenes/MegaPicker.js · 시간 정지)
        : kind === 'box' ? (this.boxPick = null, this.boxModal = null, this.showBox())   // 🔄 포켓몬 교체
        : kind === 'shop' ? (this.shopMoneyShown = null, this.shopQty = 1, this.shopConfirm = null, this.showShop())   // 포켓샵 (scenes/ShopMenu.js)
        : kind === 'taxi' ? this.showTaxi() : kind === 'talk' ? this.showTalk() : kind === 'debug' ? this.showDebug() : kind === 'test' ? this.showTest() : kind === 'settings' ? this.showSettings(0) : kind === 'join' ? this.showJoin() : this.clearOverlay(),
      lore: s => this.showLore(s),
      hurt: k => { this.hurtK = Math.max(this.hurtK, k); },
      say: (who, s) => this.showLore(s, who),   // 트레이너 대사 (난천 · 레드)
      caption: (s, ms) => this.showCaption(s, ms),   // 이야기 자막 (GameScene.bondFlameCinematic)
      bond: (s, n) => this.showBondNote(s, n),   // 유대의 불꽃 공명 (GameScene.bondPurify · bondStageGain)
      bondPower: n => this.showBondPower(n),   // 유대의 불꽃 Lv.n 권능 해금 배너 (GameScene.bondPowerUnlock)
      mastery: () => { this.masteryPulse = 1; },   // ✨ 샛길 정화 +1 (GameScene.purifySideRoom)
      room: r => this.roomFlash(r),   // 방에 들어섰다 (GameScene.updateRooms): 상태 카드
      difficulty: d => { this.toast(`🎚️ 난이도 ${d.icon} ${d.name} (${d.en}) — 보스 · 엘리트 체력 · 받는 피해 · 탄속 · 패턴 템포 · 그로기에 바로 적용`); this.diffPulse = 1; if (this.overlayMode === 'pause') this.drawPauseDiff(); },
      boss: b => { if (b) this.bossTitle(b); },
      clearTitles: () => { this.tweens.killTweensOf([this.loreBox, this.captionBox, this.bondBox]); this.loreBox.setAlpha(0); this.captionBox.setAlpha(0); this.bondBox.setAlpha(0); this.bossTitleT = 0; },   // 테스트룸에서 보스를 바로 바꿀 때 앞 보스의 이름 · 트레이너 대사를 지운다
      unlock: (k, kind) => this.onUnlock(k, kind),
      killcount: (k, n) => { this.recent[k] = this.time.now; this.toast(`${SPECIES[k].name} 정화 진행도: ${n} / ${UNLOCK_KILLS}`); },
      pause: on => this.showPause(on),
      saved: r => this.onSaved(r),
      gameover: r => this.showResult(r),
      zcutin: o => this.zCutin(o),
      cutin: (title, col) => this.banner(title, title.includes(' · ') ? '✦ MEGA SKILL ✦' : '★ LEGENDARY MOVE ★')   // 전설 기술·메가 필살기 컷인 이름 띠
    };
    for (const [k, fn] of Object.entries(this.handlers)) ge.on(k, fn, this);
    this.events.once('shutdown', () => { for (const [k, fn] of Object.entries(this.handlers)) ge.off(k, fn, this); });
    this.touch = new TouchControls(this, this.gs);
    this.applyTouchLayout();
    this.refreshKeyLabels();
    const offKeys = Settings.on(k => { if (k === 'keys') this.refreshKeyLabels(); });
    this.events.once('shutdown', offKeys);
    const kl = a => keyLabel(Settings.key(a));
    this.time.delayedCall(5200, () => this.toast(this.touch.visible
      ? '왼쪽 아래를 끌어 이동 · 오른쪽 버튼으로 점프·스킬·대시·교대 · 금빛으로 빛나는 조사 버튼으로 센터·표지판'
      : `${kl('left')}${kl('right')} 이동 · ${kl('jump')} 점프 · ${kl('z')}/${kl('x')}/${kl('c')} 스킬 · ${kl('dash')} 대시 · ${kl('swap')}/${kl('swap2')}/1~3 교대 · ${kl('settings')} 설정에서 키 변경`));
  }

  // HUD 의 키 글자(스킬 구슬 아래 · Z기술 · 가방/지도/설정 바로가기)를 지금 조작키로
  refreshKeyLabels() {
    const kl = a => keyLabel(Settings.key(a));
    for (const s of this.slots) s.key.setText(kl(s.id === 'dash' ? 'dash' : s.id));
    for (const h of this.hudLinks) h.t.setText(this.touchLayout ? h.s : `${h.s}  ${h.act ? kl(h.act) : 'T'}`);   // 터치패드일 때는 PC 키 글자를 뺀다 (테스트룸 패널은 T)
  }

  // 터치 기기: 오른쪽 아래 스킬 구슬은 터치 버튼이 대신하므로 숨기고, 알림은 아래 가운데(조이스틱과 버튼 사이)에 두 줄까지 접어서 띄운다
  applyTouchLayout() {
    const on = this.touch.visible;
    this.touchLayout = on;
    for (const s of this.slots) for (const v of [s.icon, s.cd, s.key, s.badge]) v.setVisible(!on);
    this.tPotion.setVisible(!on);   // 터치패드는 🧪 퀵버튼이 대신한다
    for (const s of this.slots) { if (on) s.zone.disableInteractive(); else s.zone.setInteractive(); }
    if (on) { this.gSlot.clear(); this.gSlotTop.clear(); this.zGlow.setAlpha(0); }
    this.tSkillName.setVisible(!on);
    const y = on ? 302 : TOAST_Y;
    this.tToast.setWordWrapWidth(on ? 280 : null, true).setAlign('center');
    this.tToast.setY(y); this.toastLines.forEach(l => l.setY(y));
    this.refreshKeyLabels();
  }

  // id: 아이템을 주웠을 때 글 왼쪽에 그 아이템 그림을 띄운다
  toast(s, id = null) {
    this.tToast.setText(s); this.toastT = 2.6;
    const k = id && itemArt(this, id, 20);
    this.toastIcon.setVisible(!!k);
    if (k) this.toastIcon.setTexture(k).setScale(1 / RES);
  }
  // 지역 타이틀: 작은 머리글 + 커다란 이름 + 아래 가는 선이 천천히 떠올랐다 사라진다
  banner(a, b) {
    const ls = s => (/[\uD800-\uDFFF]/.test(s) ? 0 : 4);   // 자간은 글자를 한 칸씩 그려 이모지(🔥 🔨 …)를 반으로 쪼갠다 → 이모지가 든 줄은 자간 없이
    this.tBanner.setLetterSpacing(ls(a)).setText(a); this.tBannerSub.setLetterSpacing(ls(b || '')).setText(b || ''); this.bannerT = 2.8;
  }
  // 지역 타이틀: 0.9초 동안 떠오르고 2.8초 머문 뒤 1.3초에 걸쳐 사라진다
  areaTitle(a) {
    this.tAreaLabel.setText(a.label);
    this.tArea.setText(`[ ${a.region} : ${a.name} ]`);
    this.tAreaEn.setText(a.en || '');
    const g = this.areaG, w = Math.max(220, this.tArea.width + 60);
    g.clear();
    for (const sx of [-1, 1]) {   // 양끝 마름모 장식 + 짧은 갈고리선
      const x = 320 + sx * w / 2, y = AREA_Y;
      g.fillStyle(HK.ivoryN, .85); g.fillPoints([{ x, y: y - 4 }, { x: x + 4, y }, { x, y: y + 4 }, { x: x - 4, y }], true);
      g.fillStyle(HK.ivoryN, .5); g.fillPoints([{ x: x - sx * 10, y: y - 2 }, { x: x - sx * 8, y }, { x: x - sx * 10, y: y + 2 }, { x: x - sx * 12, y }], true);
      g.lineStyle(1, HK.ivoryN, .45); g.lineBetween(x + sx * 6, y, x + sx * 26, y);
    }
    this.tweens.killTweensOf(this.areaBox);
    this.areaBox.setAlpha(0).setY(6);
    this.tweens.add({ targets: this.areaBox, alpha: 1, y: 0, duration: 900, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.areaBox, alpha: 0, duration: 1300, delay: 3700, ease: 'Sine.easeIn' });
  }

  // 유대의 불꽃 공명: 화면 위쪽 황금빛 띠 (n: 정화 단계가 올랐으면 그 값 — HUD 불꽃이 크게 맥동한다)
  showBondNote(s, n) {
    this.tBondNote.setText(s);
    this.tweens.killTweensOf(this.bondBox);
    this.bondBox.setAlpha(0).setY(-4);
    this.tweens.add({ targets: this.bondBox, alpha: 1, y: 0, duration: 450, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.bondBox, alpha: 0, duration: 700, delay: n ? 3800 : 2400, ease: 'Sine.easeIn' });
    this.bondPulse = n ? 1 : .5;
  }
  // 유대의 불꽃 Lv.n 권능 해금: 화면 한가운데 큰 불꽃 문양 (세 겹 불꽃 · 빛살 · 금빛 고리) + 「🔥 [유대의 불꽃 Lv.n 달성!]」 + 권능 설명 — 4.5초
  showBondPower(n) {
    const pw = BOND_POWERS[n - 1];
    if (!pw) return;
    if (this.bondPowerBox) { this.tweens.killTweensOf(this.bondPowerBox); this.bondPowerBox.destroy(); }
    const box = this.bondPowerBox = this.add.container(0, 0).setDepth(26).setAlpha(0), cx = 320, cy = 196, pal = BOND_PAL[Math.min(5, n - 1)];   // 지역 · 보스 배너(화면 위쪽) 아래
    const band = this.add.graphics(); darkBand(band, 120, cy + 22, 400, 70, .88); box.add(band);
    box.add(this.add.image(cx, cy - 18, 'glow').setBlendMode(ADD).setTint(pal[0]).setScale(3.2).setAlpha(.55));
    const ring = this.add.graphics().setPosition(cx, cy - 18);   // 금빛 고리 · 빛살 (제자리에서 천천히 돈다)
    ring.lineStyle(2, 0xffd890, .9); ring.strokeCircle(0, 0, 30); ring.lineStyle(1, 0xffe8b0, .6); ring.strokeCircle(0, 0, 36);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ring.lineStyle(1.5, 0xffd890, .75); ring.lineBetween(Math.cos(a) * 38, Math.sin(a) * 38, Math.cos(a) * (k % 2 ? 44 : 50), Math.sin(a) * (k % 2 ? 44 : 50)); }
    box.add(ring);
    const fl = this.add.graphics(); box.add(fl);
    const drawFlame = t => {   // 크게 일렁이는 세 겹 불꽃 (HUD 불꽃과 같은 모양)
      fl.clear();
      for (const [sc, col] of [[1, pal[0]], [.68, pal[1]], [.38, pal[2]]]) {
        const h = 46 * sc, r = 13 * sc, x = cx, y = cy - 2, sway = Math.sin(t * 7 + sc * 3) * 3 * sc;
        fl.fillStyle(col, .95); fl.fillCircle(x, y - r, r); fl.fillTriangle(x - r, y - r, x + r, y - r, x + sway, y - h);
        fl.fillTriangle(x - r * .6, y - r * 1.2, x - r * .1, y - r * 1.4, x - r * .9 + sway * .5, y - h * .7);
        fl.fillTriangle(x + r * .6, y - r * 1.2, x + r * .1, y - r * 1.4, x + r * .9 + sway * .5, y - h * .66);
      }
    };
    drawFlame(0);
    box.add(hkText(this, cx, cy + 34, `🔥 [유대의 불꽃 Lv.${n} 달성!]  ${pw.name}`, 13, '#ffe08a', { origin: .5, bold: true, ls: 0, glow: true, glowColor: 'rgba(255,170,60,0.7)' }));
    box.add(hkText(this, cx, cy + 52, pw.gain, 9.5, HK.ivory, { origin: .5, ls: 0, style: { align: 'center', wordWrap: { width: 380, useAdvancedWrap: true } } }));
    box.add(hkText(this, cx, cy + 70, `${pw.from} · HUD 불꽃에 마우스를 올리면 해금한 권능 목록`, 7.5, HK.dim, { origin: .5, ls: 0 }));
    const ev = this.time.addEvent({ delay: 16, loop: true, callback: () => { if (!box.scene) { ev.remove(); return; } drawFlame(this.time.now / 1000); ring.setAngle(this.time.now / 60); } });
    this.tweens.add({ targets: box, alpha: 1, duration: 500, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, duration: 800, delay: 4500, ease: 'Sine.easeIn', onComplete: () => { ev.remove(); box.destroy(); if (this.bondPowerBox === box) this.bondPowerBox = null; } });
    this.bondPulse = 1;
  }
  // ✨ 샛길 정화 미니 게이지: [ ✨ 샛길 정화: 2 / 3 구역 ] → (첫 강화 뒤) [ … 4 / 6 구역 ] → 완료 (GameScene.sideSteps) · 가는 금빛 막대 (테스트룸 · 정화한 지방은 숨김)
  //  그 아래 한 줄: 샛길 구역 안이면 남은 침식된 포켓몬 수 · 정화한 구역이면 [✨ 정화 완료 (Purified)]
  drawMastery(dt) {
    const gs = this.gs, lv = gs.level, g = this.gMastery;
    g.clear();
    const show = !!(gs.player && lv && !this.overlayMode && !gs.test && !lv.purified);
    this.tMastery.setVisible(show);
    const R = gs.room, inSide = show && gs.isSideRoom(R);
    this.tSideRoom.setVisible(false);   // 지금 선 방의 상태 · 남은 침식 개체는 오른쪽 위 방 상태 배지로 옮겼다 (drawRoomBadge)
    if (!show) return;
    this.masteryPulse = Math.max(0, this.masteryPulse - dt * 1.6);
    const S = gs.sideSteps(), got = lv.masteryGot || 0, done = got >= S.length, step = S[Math.min(got, S.length - 1)], n = done ? step : Math.min(step, gs.sideCount());
    this.tMastery.setText(done ? '[ ✨ 샛길 정화: 완료 ✓ ]' : `[ ✨ 샛길 정화: ${n} / ${step} 구역 ]`).setColor(this.masteryPulse > 0 ? '#ffffff' : done ? '#8affb0' : '#ffe8a8');
    if (inSide) {
      const left = R.isPurified ? 0 : gs.sideRemain(R);
      this.tSideRoom.setText(R.isPurified ? '[✨ 정화 완료 (Purified)] 평화로운 성역' : `침식된 샛길 구역 · 남은 침식 포켓몬 ${left}`).setColor(R.isPurified ? '#8affd0' : '#ff9ab8');
    }
    const w = 96, x = B.x - w / 2, y = B.y + 16, k = Math.min(1, n / step);
    g.fillStyle(0x140c06, .85); g.fillRect(x, y, w, 3);
    g.fillStyle(done ? 0x6aff9a : 0xffc24a, .95); g.fillRect(x, y, w * k, 3);
    if (!done && got > 0) { g.fillStyle(0xffffff, .6); g.fillRect(Math.round(x + w * S[got - 1] / step), y - 1, 1, 5); }   // 지난 강화 지점 눈금
    if (this.masteryPulse > 0) { g.fillStyle(0xffffff, this.masteryPulse * .7); g.fillRect(x, y - 1, w * k, 5); }
  }
  // 🗺️ 오른쪽 위 현재 방 상태 배지 (systems/RoomState.js) — 돌려주는 값: 그 아래 정화 진행도를 내릴 높이(px)
  //  ⚠️ 침식 구역(샛길 · 정화 전): 보랏빛 · 주황 테두리가 맥동 + 남은 침식 개체 실시간 수 / ✨ 정화 완료: 에메랄드 · 금테 + 반짝임 / ♾️ 심연 침식로(본길): 진홍 테두리가 빠르게 맥동
  drawRoomBadge(time) {
    const gs = this.gs, g = this.gRoomBadge;
    g.clear();
    this.tRoomCount.setText('');
    if (gs.test) { this.tRoom.setText(gs.testInfo()).setColor(HK.dim); this.tRoomSub.setText(''); return 0; }
    const rs = gs.room && gs.level ? roomState(gs, gs.room) : null;
    if (this.overlayMode && this.roomCard.alpha > 0) { this.tweens.killTweensOf(this.roomCard); this.roomCard.setAlpha(0); }   // 지도 · 가방 창이 열리면 상태 카드는 걷는다
    if (!rs || this.overlayMode) { this.tRoom.setText(''); this.tRoomSub.setText(''); return 0; }
    this.tRoom.setText(`[ ${rs.icon} ${rs.title} ]`).setColor(rs.col);
    this.tRoomSub.setText(`(${rs.sub})`).setColor(rs.sub2);
    let lines = 2;
    if (rs.key === 'corrupt') { this.tRoomCount.setText(`남은 침식 개체: ${gs.sideRemain(gs.room)}마리`); lines = 3; }
    const w = Math.max(this.tRoom.width, this.tRoomSub.width, this.tRoomCount.width) + 14, x1 = 636, x0 = x1 - w, y0 = 32, h = lines === 3 ? 39 : 26;
    const k = rs.key, beat = .5 + .5 * Math.sin(time / (k === 'abyss' ? 210 : 360));
    g.fillStyle(k === 'corrupt' ? 0x1a0614 : k === 'abyss' ? 0x1c0408 : k === 'pure' ? 0x05160f : 0x07050c, .78); g.fillRoundedRect(x0, y0, w, h, 5);
    if (k === 'corrupt' || k === 'abyss' || k === 'pure') {
      const col = k === 'pure' ? 0xffd860 : k === 'abyss' ? 0xff2a4a : beat > .5 ? 0xffa04a : 0xc04aff;
      g.lineStyle(1.4, col, k === 'pure' ? .9 : .45 + .55 * beat); g.strokeRoundedRect(x0, y0, w, h, 5);
      g.fillStyle(col, k === 'pure' ? .25 : .12 + .18 * beat); g.fillRect(x0 + 3, y0 + 1, 2, h - 2);   // 왼쪽 상태 색 띠
      if (k === 'pure') for (let i = 0; i < 3; i++) { const a = (time / 500 + i * 2.1) % (Math.PI * 2), sx = x0 + 8 + ((i * 53 + time / 40) % (w - 16)), sy = y0 + 4 + (i * 7) % (h - 8); g.fillStyle(0xfff4c0, .35 + .4 * Math.abs(Math.sin(a))); g.fillRect(sx, sy, 1, 1); g.fillRect(sx - 1, sy, 3, .5); }   // 반짝이는 별 알갱이
    } else { g.lineStyle(1, 0xefeae0, .22); g.strokeRoundedRect(x0, y0, w, h, 5); }
    return h - 18;
  }
  // 방에 들어설 때 가운데 위에 2.4초 뜨는 상태 카드 — 침식 구역 · 정화 완료 · 심연 침식로만 (마을 · 연구소 · 아레나는 원래 안내가 있다)
  roomFlash(r) {
    const gs = this.gs;
    if (!r || gs.test || !gs.level || this.overlayMode) return;
    const rs = roomState(gs, r);
    if (!rs || !['corrupt', 'pure', 'abyss'].includes(rs.key)) return;
    const now = this.time.now;
    if (this.roomCardRoom === r && now - (this.roomCardAt || -1e9) < 6000) return;   // 문턱을 오가며 같은 방 카드를 거듭 띄우지 않는다
    this.roomCardRoom = r; this.roomCardAt = now;
    const left = rs.key === 'corrupt' ? gs.sideRemain(r) : 0;
    this.roomCardT.setText(`[ ${rs.icon} ${rs.title} ]`).setColor(rs.col);
    this.roomCardS.setText(rs.key === 'corrupt' ? `${rs.sub} · 남은 침식 개체: ${left}마리` : rs.key === 'abyss' ? `${rs.sub} — 샛길이 아니라 보스로 이어지는 본길이다` : `${rs.sub} — 다시 와도 몬스터가 나오지 않는다`).setColor(rs.sub2);
    const w = Math.max(this.roomCardT.width, this.roomCardS.width) + 28, g = this.roomCardG, col = rs.line;
    g.clear();
    g.fillStyle(rs.key === 'pure' ? 0x05160f : rs.key === 'abyss' ? 0x1c0408 : 0x1a0614, .88); g.fillRoundedRect(-w / 2, -17, w, 34, 7);
    g.lineStyle(1.5, col, .95); g.strokeRoundedRect(-w / 2, -17, w, 34, 7);
    g.lineStyle(1, col, .35); g.strokeRoundedRect(-w / 2 - 3, -20, w + 6, 40, 9);
    this.tweens.killTweensOf(this.roomCard);
    this.roomCard.setAlpha(0).setY(84).setScale(.96);
    this.tweens.add({ targets: this.roomCard, alpha: 1, y: 90, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.roomCard, alpha: 0, delay: 2400, duration: 420 });
  }
  // 🎚️ 난이도 배지 (화면 위 · 바꾼 순간 크게 반짝)
  drawDiffBadge(delta) {
    const d = diff(), t = this.tDiff, g = this.gDiff, show = !!(this.gs && this.gs.player);
    this.diffPulse = Math.max(0, (this.diffPulse || 0) - delta / 900);
    g.clear(); t.setVisible(show); if (this.tEss) this.tEss.setVisible(false);
    this.drawEssBadge(delta, show);
    if (!show) return;
    t.setText(diffBadge(d)).setColor(d.hex);
    const w = t.width + 10, x = t.x - 5, y = t.y - 2, k = this.diffPulse;
    g.fillStyle(0x07050c, .62); g.fillRoundedRect(x, y, w, 13, 5);
    g.lineStyle(1, d.color, .45 + .5 * k); g.strokeRoundedRect(x, y, w, 13, 5);
    if (k > 0) { g.fillStyle(d.color, .25 * k); g.fillRoundedRect(x - 2, y - 2, w + 4, 17, 6); }
    // 💠 2회차 보스 정수 배지: 난이도 배지 아래 (강화 단계 별)
    const ess = this.gs.player.essence, E = ess && ESSENCES[ess.id], te = this.tEss;
    te.setVisible(!!E);
    if (!E) return;
    const p = this.gs.player, h = p.essenceHolder(), on = p.essenceActive();
    te.setText(`💠 ${E.name.replace(/의 /, ' ').replace(/ 정수$/, '')} ${essenceBadge(ess.lv)}${'★'.repeat(ess.lv)} · ${on ? '켜짐' : `${h ? p.formName(h) : ''} 대기`}`).setColor(on ? Phaser.Display.Color.ValueToColor(E.color).lighten(25).rgba : HK.dim);
    const ew = te.width + 10;
    g.fillStyle(0x07050c, .62); g.fillRoundedRect(te.x - 5, te.y - 2, ew, 13, 5);
    g.lineStyle(1, E.color, .55); g.strokeRoundedRect(te.x - 5, te.y - 2, ew, 13, 5);
  }
  // 💠 출전 포켓몬 초상화 오른쪽 아래 모서리: 정수 미니 배지 [💠 +1] (켜져 있을 때 은은하게 맥동 · 강화되면 크게) · 대기 포켓몬이 들고 있으면 그 초상화에 작은 마름모
  drawEssBadge(delta, show) {
    const g = this.gEss, gs = this.gs, p = gs && gs.player, ess = show && p ? p.essence : null, E = ess && ESSENCES[ess.id];
    g.clear();
    const on = !!(E && p.essenceActive());
    this.tEssB.setVisible(on); this.tEssI.setVisible(on); this.essGlow.setVisible(on);
    if (!E) return;
    this.essPulse = Math.max(0, (this.essPulse || 0) - delta / 1600);
    const k = this.essPulse, t = this.time.now / 1000;
    if (on) {
      const x = V.x + 13, y = V.y + 17, w = 26, col = E.color;
      this.essGlow.setTint(col).setScale(.55 + k * 1.2 + Math.sin(t * 3) * .05).setAlpha(.35 + k * .5 + Math.sin(t * 3) * .1);
      g.fillStyle(0x140c24, .95); g.fillRoundedRect(x - 10, y - 6, w, 12, 5);
      g.lineStyle(1.2, ESSENCE_VIOLET, .95); g.strokeRoundedRect(x - 10, y - 6, w, 12, 5);
      g.lineStyle(1, ESSENCE_GOLD, .5 + k * .5); g.strokeRoundedRect(x - 8.5, y - 4.5, w - 3, 9, 4);
      this.tEssI.setText(E.icon).setPosition(x - 4, y);
      this.tEssB.setText(essenceBadge(ess.lv)).setPosition(x + 8, y).setColor(ess.lv ? '#ffd27a' : '#e8c8ff');
      if (k > 0) { g.lineStyle(2, ESSENCE_GOLD, k); g.strokeCircle(V.x, V.y, 24 + (1 - k) * 14); }
    }
    // 대기 포켓몬이 들고 있으면: 그 초상화 오른쪽 위 작은 마름모 (흐리게 — 출전하면 켜진다)
    const others = p.members.map((mm, i) => ({ mm, i })).filter(o => o.i !== p.idx);
    others.slice(0, 2).forEach((o, j) => {
      if (!o.mm.essenceSlot) return;
      const b = this.bench[j], x = b.x + 11, y = b.y - 11;
      essenceDiamond(g, x, y, 4.5, { filled: true, color: E.color });
    });
  }
  // 일시정지 메뉴의 난이도 줄: [◀] 🔥 어려움 (HARD) · 기준 [▶] + 한 줄 요약
  drawPauseDiff() {
    const L = this.pauseDiffL;
    if (!L || !L.scene) return;
    L.removeAll(true);
    const d = diff(), y = 184;
    L.add(hkText(this, 214, y, '난이도', 9, HK.dim, { bold: true, origin: [1, .5] }));
    for (const [dir, x] of [[-1, 222], [1, 400]]) {
      const b = glassButton(this, x, y - 8, 18, 16, dir < 0 ? '◀' : '▶', () => stepDifficulty(dir, this.gs), { size: 8, ls: 0 });
      for (const o of b.objs) L.add(o);
    }
    L.add(hkText(this, 311, y, `${d.icon} ${d.name} (${d.en})${d.recommend ? ' · ★ 추천' : ''}`, 10, d.hex, { bold: true, origin: .5 }));
    L.add(hkText(this, 426, y, d.lines.slice(0, 3).join(' · '), 7, HK.dim, { origin: [0, .5] }));
    L.add(hkText(this, 320, y + 12, '← → 로 바꾸면 그 자리에서 바로 적용 (보스 · 엘리트 체력 · 받는 피해 · 탄속 · 패턴 템포 · 그로기)', 6.5, HK.faint, { origin: .5 }));
  }
  // 🌈 성도: 성수의 구슬 현황 [ 성수의 구슬: 🔴 / ⚫ / 🔵 (2/3) ] — 칠색조를 정화해 지방이 맑아질 때까지 (숙련 게이지 · 샛길 줄 아래)
  drawOrbs() {
    const gs = this.gs, lv = gs.level, show = !!(gs.player && lv && !this.overlayMode && (gs.test ? gs.altar : gs.stageIdx === 1 && !lv.purified));   // 테스트룸 · 실제 맵 워프에선 제단이 있을 때
    this.tOrbs.setVisible(show);
    if (!show) return;
    const n = ORB_KEYS.filter(k => hasOrb(gs, k)).length;
    this.tOrbs.setText(`[ 성수의 구슬: ${ORB_KEYS.map(k => (hasOrb(gs, k) ? BEAST_ORBS[k].icon : '⚫')).join(' / ')} (${n}/3) ]`).setColor(n >= 3 ? '#ffe08a' : '#ffe8c0')
      .setY(!this.tMastery.visible ? B.y + 4 : this.tSideRoom.visible ? B.y + 31 : B.y + 21);
  }
  // HUD 유대의 불꽃: 정화 단계(0~6)에 따라 목표 크기가 정해지고, 화면의 불꽃은 그 크기까지 천천히 자란다 (단계가 오르면 크게 맥동하며 커진다)
  //  세 겹 불꽃은 서로 다른 박자로 일렁이고(가로 · 세로 · 기울기), 곁불꽃은 엇박으로 솟았다 잦아든다 · 불씨가 위로 피어오른다 · Lv.6 은 빛살 고리
  drawBond(dt, time) {
    const gs = this.gs, stage = gs.bondStage || 0, lv = Math.max(1, Math.min(6, stage)), pal = BOND_PAL[lv - 1], t = time / 1000, F = this.bondFl;
    const want = .42 + stage * .1;   // 불씨(0) .42 → 태양 불꽃(6) 1.02
    if (this.bondShown == null) this.bondShown = want;
    this.bondShown += (want - this.bondShown) * Math.min(1, dt * 1.2);
    this.bondPulse = Math.max(0, this.bondPulse - dt * .6);
    const k = this.bondShown * (1 + this.bondPulse * .45), x = B.x, y = B.y, hide = !!this.overlayMode;
    for (const o of Object.values(F)) o.setVisible(!hide);
    this.bondGlow.setVisible(!hide); this.gBondBase.setVisible(!hide);
    if (hide) return;
    // 불꽃 세 겹 + 곁불꽃: 흰 그라데이션을 단계 색으로 물들이고, 서로 다른 박자로 일렁인다
    const wob = (f, a) => 1 + Math.sin(t * f) * a + Math.sin(t * f * 2.3 + 1.7) * a * .5;
    const sway = Math.sin(t * 2.6) * .05 + Math.sin(t * 5.3) * .025;
    const S = (o, sx, sy, rot, tint, alpha) => o.setPosition(x, y).setScale(k * sx / RES, k * sy / RES).setRotation(rot).setTint(tint).setAlpha(alpha);
    S(F.outer, wob(3.1, .04), wob(4.2, .07), sway, pal[0], .92);
    S(F.mid, wob(3.7, .05), wob(5.1, .09), sway * 1.3, pal[1], .9);
    S(F.core, wob(4.6, .06), wob(6.3, .1), sway * 1.6, pal[2], 1);
    const wl = .55 + Math.sin(t * 3.4) * .25, wr = .55 + Math.sin(t * 3.4 + 2.1) * .25;   // 곁불꽃: 엇박으로 솟았다 잦아든다
    F.wispL.setPosition(x - 5 * k, y - 1).setScale(k * .9 / RES, k * wl / RES).setRotation(-.25 + sway).setTint(pal[0]).setAlpha(.75);
    F.wispR.setPosition(x + 5 * k, y - 1).setScale(k * .9 / RES, k * wr / RES).setRotation(.25 + sway).setTint(pal[1]).setAlpha(.7);
    this.bondGlow.setPosition(x, y - 14 * k).setTint(pal[0]).setScale(.5 + k * .55 + this.bondPulse * .4).setAlpha(.3 + lv * .035 + this.bondPulse * .35 + Math.sin(t * 2.4) * .05);
    // 금빛 받침 장식: 가는 선 + 가운데 마름모 + 양끝 작은 점 (불꽃이 앉는 자리)
    const g = this.gBondBase; g.clear();
    const bw = 15 + k * 7;
    g.fillStyle(0xffd890, .55); g.fillRect(x - bw, y + 1, bw * 2, 1);
    g.fillStyle(0xffd890, .25); g.fillRect(x - bw * .7, y + 3, bw * 1.4, 1);
    g.fillStyle(0xffe6a8, .9); g.fillPoints([{ x, y: y - .5 }, { x: x + 2.5, y: y + 1.5 }, { x, y: y + 3.5 }, { x: x - 2.5, y: y + 1.5 }], true);
    g.fillStyle(0xffd890, .7); g.fillCircle(x - bw - 1.5, y + 1.5, 1); g.fillCircle(x + bw + 1.5, y + 1.5, 1);
    if (stage >= 6) {   // 태양 불꽃: 천천히 도는 빛살 고리
      const cy = y - 16 * k;
      for (let n = 0; n < 12; n++) { const a = t * .5 + n / 12 * Math.PI * 2, r0 = 15 * k, r1 = (n % 2 ? 19 : 23) * k + Math.sin(t * 3 + n) * 1.2; g.lineStyle(1, 0xffe8a0, n % 2 ? .3 : .55); g.lineBetween(x + Math.cos(a) * r0, cy + Math.sin(a) * r0, x + Math.cos(a) * r1, cy + Math.sin(a) * r1); }
    }
    // 불씨: 불꽃 끝에서 피어올라 흔들리며 사라진다 (단계가 높을수록 자주)
    if (Math.random() < dt * (2 + stage * 1.2)) {
      const e = this.add.image(x + (Math.random() - .5) * 8 * k, y - 18 * k, 'glow').setBlendMode(ADD).setTint(Math.random() < .5 ? pal[1] : pal[2]).setScale(.05 + Math.random() * .04).setDepth(2.75);
      this.tweens.add({ targets: e, y: e.y - 12 - Math.random() * 12 * k, x: e.x + (Math.random() - .5) * 10, alpha: 0, scale: .01, duration: 700 + Math.random() * 600, ease: 'Sine.easeOut', onComplete: () => e.destroy() });
    }
    if (this.bondTipT > 0) { this.bondTipT -= dt; if (this.bondTipT <= 0) this.bondTipOn = false; }
    const tip = this.bondTipOn && !this.overlayMode;
    this.tBondTip.setVisible(tip);
    if (tip) this.tBondTip.setText(`🔥 유대의 불꽃 Lv.${stage}  ·  정화 단계 ${stage} / 6  ·  모든 공격력 +${Math.round((gs.bondMul - 1) * 100)}%\n레드가 붙잡히기 전 전해준 유대의 불꽃. 침식의 핵을 정화할 때마다 영구 권능이 하나씩 깨어난다\n`
      + BOND_POWERS.map(pw => pw.lv <= stage ? `✅ Lv.${pw.lv} ${pw.name} — ${pw.desc}` : `🔒 Lv.${pw.lv} ${pw.name} — ${pw.title} (${pw.from})`).join('\n'));
  }

  showCaption(s, ms = 4200) {
    this.tCaption.setText(s);
    this.tweens.killTweensOf(this.captionBox);
    this.captionBox.setAlpha(0).setY(6);
    this.tweens.add({ targets: this.captionBox, alpha: 1, y: 0, duration: 700, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.captionBox, alpha: 0, duration: 900, delay: ms, ease: 'Sine.easeIn' });
  }

  showLore(s, who = null) {
    this.tLore.setText(who ? `${who}  —  “${s}”` : `“${s}”`);
    this.tweens.killTweensOf(this.loreBox);
    this.loreBox.setAlpha(0);
    this.tweens.add({ targets: this.loreBox, alpha: 1, duration: 350 });
    this.tweens.add({ targets: this.loreBox, alpha: 0, duration: 800, delay: 4600 });
  }

  // 보스 등장: 오른쪽에 이름이 크게 떠오른다 (할로우 나이트의 보스 이름 연출)
  bossTitle(boss) {
    const gs = this.gs, room = boss.room;
    this.tBossSub.setText(boss.def && boss.def.title ? `${boss.def.title} · 세뇌됨` : `${room ? room.area : gs.stage.name}의 주인 · 세뇌됨`);
    this.tBossName.setText(boss.def.duo || boss.name);
    this.bossTitleT = 3.6;
  }

  // 도감 등록 팝업: 금빛 테두리 초상화 + 「✨ [이름] 세뇌 완전 정화! 도감 등록 완료!」
  //  합류(kind 'join'): 보스·특수 포켓몬 → 「🎉 [이름]의 영혼이 동료로 합류했습니다!」
  onUnlock(k, kind) {
    const name = SPECIES[k].name;
    this.bannerT = 0;
    this.unlockText.setText(kind === 'join' ? `🎉 [${name}]의 영혼이 동료로 합류했습니다!` : `✨ [${name}] 세뇌 완전 정화! 도감 등록 완료!`);
    this.unlockSub.setText(kind === 'join' ? '이제 플레이어블 캐릭터로 선택할 수 있습니다! (포켓몬센터 보관함 · 도감)' : `${name}을(를) 다음 판부터 파티에 넣을 수 있어요`);
    this.unlockImg.setTexture(roundPortrait(this, SPECIES[k].evo[0].key));
    const g = this.unlockG;
    g.clear(); darkBand(g, 0, 86, GAME_W, 158, .9);
    this.unlockSparks.forEach((s, i) => {
      s.setPosition(320 + (i % 2 ? 1 : -1) * (36 + (i >> 1) * 14), 134 + (i >> 1) * 22).setScale(0).setAngle(0);
      this.tweens.add({ targets: s, scale: 2, angle: 90, yoyo: true, repeat: 3, duration: 260, delay: 120 + i * 110 });
    });
    this.tweens.killTweensOf(this.unlockBox);
    this.unlockBox.setVisible(true).setAlpha(0).setY(8);
    this.tweens.add({ targets: this.unlockBox, alpha: 1, y: 0, duration: 380, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: this.unlockBox, alpha: 0, delay: 3300, duration: 500, onComplete: () => this.unlockBox.setVisible(false) });
    this.recent[k] = this.time.now;
  }

  // Z기술 컷인: 비스듬한 속성색 띠가 오른쪽에서 번개처럼 들어와 멈췄다가 왼쪽으로 빠진다 (초상 · Z 문양 · 『기술 이름!!』)
  zCutin({ name, type, portrait }) {
    const col = typeColor(type), C = this.add.container(0, 0).setDepth(70), g = this.add.graphics();
    const Y = 150, H = 64;
    g.fillStyle(0x000000, .55); g.fillRect(-40, Y - H / 2 - 6, GAME_W + 80, H + 12);
    g.fillStyle(col, .95); g.fillPoints([{ x: -40, y: Y - H / 2 + 6 }, { x: GAME_W + 40, y: Y - H / 2 - 6 }, { x: GAME_W + 40, y: Y + H / 2 - 6 }, { x: -40, y: Y + H / 2 + 6 }], true);
    g.fillGradientStyle(0xffffff, 0xffffff, col, col, .55, .55, 0, 0); g.fillRect(-40, Y - H / 2 - 4, GAME_W + 80, H * .45);
    g.fillStyle(0xfff6a0, 1); g.fillRect(-40, Y - H / 2 - 7, GAME_W + 80, 2); g.fillRect(-40, Y + H / 2 + 5, GAME_W + 80, 2);
    for (let k = 0; k < 14; k++) { g.fillStyle(0xffffff, .25); g.fillRect(-40 + k * 52, Y - H / 2, 18, H); }   // 속도선
    const por = this.add.image(96, Y, roundPortrait(this, portrait)).setScale(1.5);
    const emb = this.add.image(170, Y, 'zcrystal-hi').setScale(2.2 / RES).setTint(0xffffff).setBlendMode(ADD);
    const title = this.add.text(380, Y - 2, `『${name}!!』`, txt(25, '#fff6c8', { fontStyle: 'bold italic', stroke: '#2a0a00', strokeThickness: 7 })).setOrigin(.5);
    title.setShadow(0, 0, 'rgba(255,230,120,0.95)', 12 * RES, true, true);
    if (title.width > 400) title.setScale(400 / title.width);
    const sub = hkText(this, 380, Y + 24, `Z POWER · ${typeName(type)}`, 8.5, '#2a0a00', { bold: true, ls: 4, origin: .5, flat: true });
    C.add([g, por, hiImage(this, 96, Y, 'gloss').setScale(1.5 / RES), hiImage(this, 96, Y, 'slot3d-gold').setScale(1.5 / RES), emb, title, sub]);
    C.x = GAME_W + 60;
    this.tweens.add({ targets: C, x: 0, duration: 140, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: emb, angle: 360, duration: 900 });
    this.tweens.add({ targets: title, scale: { from: title.scale * 1.25, to: title.scale }, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: C, x: -GAME_W - 60, delay: 760, duration: 200, ease: 'Cubic.easeIn', onComplete: () => C.destroy() });
  }

  // 가면이 깨질 때 붉은·흰 조각이 튄다
  breakMask(x, y) {
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 12;
      const r = this.add.rectangle(x, y, 2.5, 2.5, i % 2 ? 0xefeae0 : 0xe8484a).setDepth(6).setAngle(Math.random() * 90);
      this.tweens.add({ targets: r, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + 6, angle: r.angle + 180, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
    }
  }

  update(time, delta) {
    const dt = delta / 1000, gs = this.gs, p = gs.player;
    const g = this.g, gm = this.gMid, gt = this.gTop;
    g.clear(); gm.clear(); gt.clear();
    this.fpsT -= delta;
    if (this.fpsT <= 0) {   // 성능 모니터 (왼쪽 아래): FPS · 그려지는 오브젝트 · 파티클 · 깨어 있는 적 · 받은 포켓몬 시트 · 절전 여부
      this.fpsT = 500;
      const fps = Math.round(this.game.loop.actualFps), list = gs.children ? gs.children.list : [];
      let live = 0; for (const o of list) if (o.visible && o.active) live++;
      const awake = gs.enemies ? gs.enemies.filter(e => e.alive && !e.asleep).length : 0, parts = gs.fx ? gs.fx.parts.length : 0;
      this.fpsText.setText(`${fps} FPS · 오브젝트 ${live}/${list.length} · 파티클 ${parts} · 적 ${awake} · 도트 ${Sprites.loadedCount}종${Perf.saver ? ' · ⚡절전' : ''}`)
        .setColor(fps < 45 ? '#ff9a8a' : HK.faint);
    }
    if (!p) return;
    if (this.overlayMode === 'talk') this.talkTick(dt);
    const m = p.m, mg = p.mega;
    // 심연 분위기 (진행도 · 보스방 거리)
    const deep = gs.overlay ? 0 : Math.max(0, (gs.atmo || 0) - .25) / .75;
    this.darkVig.setAlpha(deep * .32);   // 가장자리 어둠은 은은하게 (시야를 덮지 않게)
    this.fogA.setAlpha(deep * .14).tilePositionX = time * .012 + gs.cameras.main.scrollX * .3;
    this.fogB.setAlpha(deep * .1).tilePositionX = -time * .008 + gs.cameras.main.scrollX * .5;
    // 피격 비네팅: 번쩍 → 0.4초 동안 빠진다
    this.hurtK = Math.max(0, this.hurtK - dt * 2.4);
    this.hurtVig.setAlpha(Math.min(1, this.hurtK));
    // 저체력 경고 (20% 미만): 켜질 땐 0.5초 · 꺼질 땐 0.35초에 걸쳐 부드럽게 · 심장 박동처럼 1.2초 주기 사인 맥동 (alpha 0.25 ~ 0.37)
    const lowHp = m.alive && !gs.overlay && m.hp < m.maxhp * .2;
    this.lowK = lowHp ? Math.min(1, this.lowK + dt * 2) : Math.max(0, this.lowK - dt * 2.8);
    this.lowVig.setAlpha(this.lowK * (.31 + Math.sin(time / 1200 * Math.PI * 2) * .06));

    // ===== 그릇: 출전 포켓몬 + 진화 경험치 액체 (3단이면 가득, 메가면 분홍) =====
    const pk = p.portraitKey();
    this.vPortrait.setTexture(roundPortrait(this, pk));
    const level = p.expProgress(), ready = mg.stones > 0 && p.tier >= 2 && !mg.active;
    if (level > 0) {
      // 수면(물결선) 아래 원 안쪽을 다각형으로 채운다
      const R = V.r, top = V.y + R - 2 * R * level, col = mg.active ? 0xff6ac0 : ready ? 0xff8ad0 : [0x7ad0ff, 0xb07aff, 0xffd86a][p.tier];
      const yy = Phaser.Math.Clamp(top, V.y - R + .5, V.y + R - .5), half = Math.sqrt(Math.max(0, R * R - (yy - V.y) ** 2));
      const pts = [];
      for (let x = -half; x <= half; x += 2) pts.push({ x: V.x + x, y: Math.max(V.y - R, yy + Math.sin(time / 170 + x * .35) * 1.3) });
      const nWave = pts.length, a0 = Math.atan2(yy - V.y, half), a1 = Math.PI - a0;
      for (let k = 0; k <= 24; k++) { const a = a0 + (a1 - a0) * k / 24; pts.push({ x: V.x + Math.cos(a) * R, y: V.y + Math.sin(a) * R }); }
      gm.fillStyle(col, .5); gm.fillPoints(pts, true);
      gm.lineStyle(1, 0xffffff, .65); gm.strokePoints(pts.slice(0, nWave), false);
    }
    this.vGlow.setAlpha(ready ? .45 + Math.sin(time / 140) * .2 : mg.active ? .35 : 0);
    this.vHint.setText(ready ? (this.touch.visible ? '메가 버튼으로 메가진화!' : 'V  메가진화') : mg.active ? '메가진화 ★'
      : gs.test ? `${TIERS[p.tier].name} · 테스트 패널에서 진화` : p.tier < 2 ? `${TIERS[p.tier].name} · 진화까지 ${p.expToNext()}` : '3단 진화 완료')   // 테스트룸은 경험치 대신 패널로 진화
      .setAlpha(ready ? .7 + Math.sin(time / 120) * .3 : .85);

    // ===== 몬스터볼 HP 가면 =====
    const N = Phaser.Math.Clamp(Math.round(m.maxhp / 20), 4, MAX_MASKS), per = m.maxhp / N;
    const mkKey = `${m.key}:${N}:${p.tierIdx}`;
    if (mkKey !== this.maskKey) { this.maskKey = mkKey; this.maskFill = []; }   // 교대·메가 땐 깨짐 연출 없이 새로 채운다
    const low = m.hp / m.maxhp <= .25;
    for (let i = 0; i < MAX_MASKS; i++) {
      const mk = this.masks[i], on = i < N;
      mk.empty.setVisible(on);
      if (!on) { mk.full.setVisible(false); mk.flash.setAlpha(0); continue; }
      const f = Phaser.Math.Clamp((m.hp - i * per) / per, 0, 1), prev = this.maskFill[i] ?? f;
      const fw = mk.full.frame.realWidth, fh = mk.full.frame.realHeight;
      const cut = f >= 1 ? 0 : Math.round((BALL.top + (1 - f) * BALL.h) * RES);
      mk.full.setVisible(f > 0).setCrop(0, cut, fw, fh - cut);
      if (f < prev - .001) { mk.flash.setAlpha(.9); if (f <= 0 && prev > 0) this.breakMask(mk.x, MASK_Y); }
      mk.flash.setAlpha(Math.max(0, mk.flash.alpha - dt * 5));
      // 체력이 적으면 마지막 가면이 두근거린다
      const last = f > 0 && (i === N - 1 || (m.hp - (i + 1) * per) <= 0);
      const s = (low && last ? 1 + Math.max(0, Math.sin(time / 110)) * .14 : 1) / RES;
      mk.full.setScale(s); mk.empty.setScale(s);
      this.maskFill[i] = f;
    }
    // 그릇 단추에서 가면 아래로 뻗어 나가 흐려지는 선
    const tailX = V.x + 27, tailEnd = MASK_X + (N - 1) * MASK_GAP + 30;
    g.fillGradientStyle(HK.ivoryN, HK.ivoryN, HK.ivoryN, HK.ivoryN, .18, 0, .18, 0); g.fillRect(tailX, V.y - 1.5, tailEnd - tailX, 3);
    g.fillGradientStyle(HK.ivoryN, HK.ivoryN, HK.ivoryN, HK.ivoryN, .95, 0, .95, 0); g.fillRect(tailX, V.y - .4, tailEnd - tailX, .9);
    this.drawBond(dt, time);
    this.drawMastery(dt);
    this.drawOrbs();
    this.tName.setText(`${p.name}${mg.active ? ' ★' : ''}`);
    this.tType.setText(`${p.types.map(typeName).join(' · ')}${p.slowT > 0 ? ' · 둔화됨' : ''}`).setX(this.tName.x + this.tName.width + 7);

    // ===== 대기 포켓몬 =====
    const others = p.members.map((mm, i) => ({ mm, i })).filter(o => o.i !== p.idx);
    for (let k = 0; k < 2; k++) {
      const b = this.bench[k], o = others[k];
      for (const v of [b.img, b.ring, b.gloss]) v.setVisible(!!o);
      if (!o) { b.key.setText(''); continue; }
      const alive = o.mm.alive, hk = o.mm.hp / o.mm.maxhp;
      b.img.setTexture(roundPortrait(this, p.portraitKey(o.mm))).setAlpha(alive ? 1 : .35);
      if (alive) b.img.clearTint(); else b.img.setTintFill(0x401020);
      b.key.setText(String(o.i + 1));
      if (alive) {
        g.lineStyle(3.5, 0x000000, .55); g.beginPath(); g.arc(b.x, b.y, 15.5, 0, Math.PI * 2); g.strokePath();
        g.lineStyle(2, hk > .25 ? 0x8ae0a0 : HK.redN, .95); g.beginPath(); g.arc(b.x, b.y, 15.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hk, false); g.strokePath();
      }
      if (p.swapCd > 0 && alive) {
        const ck = Math.min(1, p.swapCd / (3 * p.mods.swapCdMul));
        gm.fillStyle(0x000000, .62); gm.slice(b.x, b.y, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ck, false); gm.fillPath();
      }
    }
    this.tSwap.setText(others.length ? (p.swapCd > 0 ? `교대 ${p.swapCd.toFixed(1)}초` : this.touch.visible ? '교대 가능' : 'Tab·E 교대') : '')
      .setColor(p.swapCd > 0 ? HK.faint : HK.dim);

    // ===== 강화 아이템 =====
    const ids = Object.keys(p.items);
    for (let i = 0; i < this.itemImgs.length; i++) {
      const id = ids[i], img = this.itemImgs[i], t = this.itemCnt[i];
      if (!id) { img.setVisible(false); t.setText(''); continue; }
      const k = itemArt(this, id, 13);   // 본가 아이템 그림 (없으면 도트 아이콘)
      img.setVisible(true).setTexture(k || `it:${id}`).setScale(k ? 1 / RES : 1);
      t.setText(p.items[id] > 1 ? String(p.items[id]) : '');
    }
    this.tTip.setText(this.showItemTip && ids.length ? ids.map(id => `${ITEMS[id].name}${p.items[id] > 1 ? ' ×' + p.items[id] : ''}  —  ${ITEMS[id].desc}`).join('\n') : '')
      .setVisible(this.showItemTip && ids.length > 0);

    // ===== 스킬 바 (사각 카드 칸) =====
    if (this.touch.visible !== this.touchLayout) this.applyTouchLayout();   // 터치 노트북: 첫 터치 때 전환
    if (!this.touchLayout) this.updateSkillBar(p, time);
    const act = p.action && p.action.slot && p.action.slot !== 'tag' ? SKILLS[p.skillId(p.action.slot)] : null;
    this.tSkillName.setText(act ? act.name : '');

    // ===== 오른쪽 위: 스테이지 · 방 · 정화 진행도 =====
    const st = gs.stage, arenas = gs.level ? gs.level.rooms.filter(r => r.type === 'mini' || r.type === 'boss' || (r.type === 'sanctuary' && (r.entered || r.cleared))) : [];
    const ar = gs.room ? st.areas[gs.room.ai] : st.areas[0];
    this.tStage.setText(gs.test ? `${gs.testReal ? '테스트 · 실제 맵' : '테스트룸'} · ${st.short} ${ar.name}` : `${areaLabel(gs.stageIdx, gs.room ? gs.room.ai : 0, ar)}   ${ar.name}`);
    if (this.dbgBar) this.updateDebugBar();
    arenas.forEach((r, i) => {   // 이 지방의 보스 아레나: 정화하면 회색 (지방 보스는 크게 · 찾은 히든은 보라)
      const cur = r === gs.room, big = r.type === 'boss', x = 627 - (arenas.length - 1 - i) * 11;
      const col = r.cleared ? 0x9a96ac : r.type === 'sanctuary' ? 0xd08aff : big ? 0xff6a6a : 0xffb07a, rad = big ? 3.4 : 2.6;
      g.fillStyle(0x000000, .6); g.fillCircle(x, 28.6, rad + .6 + (cur ? .6 : 0));
      g.fillStyle(col, 1); g.fillCircle(x, 28, rad + (cur ? .6 : 0));
      g.fillStyle(0xffffff, .5); g.fillCircle(x - .7, 27.2, rad * .33);
    });
    this.drawDiffBadge(delta);
    const dexY = this.drawRoomBadge(time) + (this.tutHud ? this.tutHud.update(time, delta) : 0);   // 방 상태 배지 · 튜토리얼 건너뛰기 버튼 높이만큼 정화 진행도를 내린다
    this.tDexTitle.setY(54 + dexY);
    let row = 0;
    UNLOCKABLE.forEach((k, i) => {
      const t = this.tDex[i];
      if (gs.test || Save.isUnlocked(k)) { t.setText(''); return; }   // 테스트룸엔 정화 진행도가 없다
      const n = Save.kills(k), hot = this.time.now - (this.recent[k] || -9999) < 1500, y = 70 + dexY + row * 13;
      t.setText(`${SPECIES[k].name}  ${n}/${UNLOCK_KILLS}`).setY(y).setColor(hot ? HK.gold : HK.ivory);
      bar3d(g, 600, y + 5, 29, 3, n / UNLOCK_KILLS, hot ? HK.goldN : 0xb490ff);
      row++;
    });
    this.tDexTitle.setText(gs.test ? '' : row ? '정화 진행도' : '도감 완성!');

    // ===== 보스 체력 =====
    const boss = gs.boss, showBoss = !!(boss && boss.alive), duo = gs.bosses && gs.bosses.length > 1 ? gs.bosses : null;
    this.tBoss.setText(showBoss ? (duo ? duo.map(q => (q.rage ? '[광폭화] ' : '') + q.name).join('     ') : (boss.rage ? '[광폭화] ' : '') + boss.name) : '')
      .setColor(showBoss && (duo ? duo.some(q => q.rage) : boss.rage) ? '#ff7a6a' : HK.ivory);   // 🔥 광폭화 (체력 40% 이하 — Boss.enterRage)
    if (showBoss) {
      const rageCol = Math.floor(time / 130) % 2 ? 0xff2a2a : 0xff6a3a;   // 광폭화: 붉게 깜빡이는 체력 바
      if (duo) duo.forEach((q, i) => bar3d(g, 214 + i * 110, 334, 102, 4, q.alive ? q.hp / q.maxhp : 0, q.rage ? rageCol : q.def.color || 0xa070ff));   // 짝 보스: 두 줄
      else bar3d(g, 214, 334, 212, 4, boss.hp / boss.maxhp, boss.rage ? rageCol : boss.phase === 2 ? 0xff5a9a : 0xa070ff);
      // 그로기 게이지 (HP 바 바로 아래): 약점으로 때리면 번쩍이며 빠르게 찬다 · 그로기 중엔 남은 시간만큼 줄어든다
      const sg = (q, x, w) => {
        const groggy = q.groggyT > 0, k = (q.stagger || 0) / 100;
        q.staggerFlash = Math.max(0, (q.staggerFlash || 0) - dt);
        bar3d(g, x, 341, w, 3, k, groggy ? (Math.floor(time / 90) % 2 ? 0xffe060 : 0xff8a2a) : 0xffb040);
        if (q.staggerFlash > 0 && k > 0) { g.fillStyle(0xffffff, q.staggerFlash * 2); g.fillRect(x, 341, w * k, 3); }
        return groggy;
      };
      const gro = duo ? duo.map((q, i) => q.alive && sg(q, 214 + i * 110, 102)).some(Boolean) : sg(boss, 214, 212);
      this.tStagger.setText(gro ? 'GROGGY' : '그로기').setColor(gro ? '#ffe060' : '#ffb040');
    } else this.tStagger.setText('');
    this.tGearWarn.setVisible(!!(showBoss && gs.gearWarn)).setAlpha(.72 + Math.sin(time / 260) * .28);   // 🔴 전력 부족: 카드 점수가 이 보스 권장 점수의 75% 미만
    // 화면 밖 보스: 가장자리에 그쪽을 가리키는 표식 (아레나가 화면보다 넓을 때 · 땅속에 숨은 동안은 없음)
    if (showBoss) for (const bq of duo || [boss]) {
      if (!bq.alive || bq.sprite.alpha <= .2) continue;
      const v = gs.cameras.main.worldView, sx = (bq.x - v.x) / v.width * GAME_W, sy = (bq.y - v.y) / v.height * GAME_H;
      if (sx < -6 || sx > GAME_W + 6 || sy < -6 || sy > GAME_H + 6) {
        const cx = Phaser.Math.Clamp(sx, 20, GAME_W - 20), cy = Phaser.Math.Clamp(sy, 48, GAME_H - 60), a = Math.atan2(sy - cy, sx - cx), k = .65 + Math.sin(time / 140) * .3;
        const col = duo ? bq.def.color || 0xa070ff : bq.phase === 2 ? 0xff5a9a : 0xa070ff, tip = (r, da) => ({ x: cx + Math.cos(a + da) * r, y: cy + Math.sin(a + da) * r });
        g.fillStyle(0x000000, .45 * k); g.fillCircle(cx, cy, 11);
        g.lineStyle(1, 0xffffff, .7 * k); g.strokeCircle(cx, cy, 11);
        g.fillStyle(col, k); g.fillPoints([tip(9, 0), tip(7, 2.4), tip(3, Math.PI), tip(7, -2.4)], true);
      }
    }

    // ===== 알림 띠 / 지역·보스 타이틀 =====
    this.toastT -= dt;
    const ta = this.toastT > 0 && this.tToast.text ? Math.min(1, this.toastT * 4, (2.6 - this.toastT) * 6) : 0;
    if (ta > 0) {
      const ic = this.toastIcon.visible ? 24 : 0, cw = this.tToast.width + ic, w = cw + 110;   // 그림이 있으면 그림 + 글을 한 덩어리로 가운데 맞춤
      const th = Math.max(26, this.tToast.height + 10);   // 두 줄로 접히면 띠도 두껍게
      darkBand(g, 320 - w / 2, this.tToast.y - th / 2, w, th, .82 * ta);
      this.tToast.setX(320 + ic / 2); this.toastIcon.setPosition(320 - cw / 2 + 10, this.tToast.y);
      this.toastLines[0].setX(320 - cw / 2 - 26); this.toastLines[1].setX(320 + cw / 2 + 26);
    }
    this.tToast.setAlpha(ta); this.toastIcon.setAlpha(ta); this.toastLines.forEach(l => l.setAlpha(ta * .8));
    this.bannerT -= dt;
    const ba = Phaser.Math.Clamp(Math.min(this.bannerT * 1.4, (2.8 - this.bannerT) * 2.2), 0, 1);
    if (ba > 0) darkBand(g, 110, 74, 420, 86, .55 * ba);
    this.tBanner.setAlpha(ba); this.tBannerSub.setAlpha(ba); this.bannerLine.setAlpha(ba * .85);
    this.bossTitleT -= dt;
    const bt = Phaser.Math.Clamp(Math.min(this.bossTitleT * 1.2, (3.6 - this.bossTitleT) * 1.6), 0, 1);
    this.tBossSub.setAlpha(bt); this.tBossName.setAlpha(bt); this.bossLine.setAlpha(bt * .8);
    this.unlockGlow.setAlpha(.45 + Math.sin(time / 160) * .15);
    this.touch.update();
  }

  // ---------------- 오버레이 ----------------
  clearOverlay() {
    if (this.mapView) { this.mapView.destroy(); this.mapView = null; }
    if (this.offSettings) { this.offSettings(); this.offSettings = null; }
    if (this.keyWait) { this.keyWait = null; if (this.gs) this.gs.keyCapture = false; }
    this.hideTypeTip();
    this.tweens.killTweensOf(this.overlay.list); this.tweens.killTweensOf(this.overlay); this.overlay.setAlpha(1);   // 쇼케이스 창의 등장 트윈이 남지 않게
    this.overlay.removeAll(true); this.gOver.clear(); this.overlay.setVisible(false); this.menu = null;
    this.overlayMode = null; this.tmBusy = false; this.boxPanel = null; this.testPanel = null; this.inheritL = null; this.boxBar = null;
    if (this.talkMask) { this.talkMask.destroy(); this.talkMask = null; }
    this.talkText = null; this.talkArrow = null; this.talkFace = null;
    for (const ev of this.tmEvents || []) ev.remove();
    this.tmTip = null; this.tmAnims = [];   // 포켓몬 지정 창의 비교 창 · 턴테이블 · 홀로그램 (overlay 와 함께 지워졌다)
    this.tmEvents = [];   // 기술머신 전설 카드 번개 타이머
    this.input.keyboard.off('keydown', this.onOverlayKey, this);
  }

  // ================= 기술머신: 뒷면 카드 3장 → 하나씩 뒤집기 → 1장 확정 (기술 카드는 바꿀 슬롯까지) =================
  //  카드·뒤집힌 상태·고른 카드는 제단(gs.tmActive)에 남아 닫았다 다시 열어도 그대로다. flip: 막 뒤집은 카드 (뒤집기 애니메이션)
  //  등급 4단계 (data/tm.js GRADE_STYLE): 커먼 은빛 · 레어 사파이어 · 유니크 아메시스트 · 전설 황금 프리즘
  //   전설 카드는 뒷면부터 황금 빛줄기·번개가 새어 나오고, 뒤집으면 화면이 흔들리며 황금 파편이 쏟아진다
  //  입력: 카드 클릭/터치 · 1~4 · ← → 로 고르고 Enter·Space·Z (닫힌 카드면 뒤집기, 다 열렸으면 결정)
  //  카드 4장(TM_CARDS)은 원래 크기(150×200)의 TM_K 배로 줄여 한 줄에 놓는다 (바깥 틀 wrap 이 줄이고, 안쪽 c 는 뒤집기 트윈이 scaleX 를 쓴다)
  showTM(flip = -1) {
    const gs = this.gs, it = gs.tmActive;
    if (!it) return;
    // 카드가 4장이 아니거나 빈 칸이 섞였으면(예전 3장 저장·오류) 그 포켓몬 기준으로 다시 뽑는다 — 어떤 경우에도 4장
    const want = it.bonus ? BONUS_CARDS : TM_CARDS;   // 현장 전송(전투 데이터 · 빛나는 TM 코어)은 3장
    if (!it.sandbox && (!Array.isArray(it.cards) || it.cards.length !== want || it.cards.some(c => !c || !c.name))) { it.cards = rollCards(this.gs.player, it.legend ? { floor: '유니크', legend: true } : it.bonus ? { n: BONUS_CARDS } : {}); it.flipped = Array(want).fill(false); it.sel = -1; }   // 🃏 샌드박스 카드는 고른 한 장 그대로
    const N = it.cards.length;
    if (!Array.isArray(it.flipped) || it.flipped.length !== N) it.flipped = Array(N).fill(false);
    this.clearOverlay();
    this.toastT = 0; this.tmAnims = [];
    if (flip < 0) this.tmBusy = false;   // 뒤집기 도중 창을 닫았다 열어도 입력이 막히지 않게
    const g = this.gOver, L = this.overlay.setVisible(true), p = gs.player, m = it.member;
    const allOpen = it.flipped.every(Boolean), W = 150, H = 200, CY = 170;
    if (it.sel < 0 || it.sel >= N) it.sel = Math.max(0, it.flipped.indexOf(false));
    g.fillStyle(0x05040a, .9); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(this.add.image(320, CY, 'glow').setBlendMode(ADD).setTint(0x4a7aff).setScale(9, 5).setAlpha(.16));
    const ttl = it.sandbox ? '🃏 카드 샌드박스' : it.legend ? '전설의 기술 카드' : it.title || '기술머신', emoji = /[\uD800-\uDFFF]/.test(ttl);   // 자간이 이모지(서로게이트 쌍)를 쪼개지 않게
    L.add(hkText(this, 320, 20, ttl, 18, it.legend || it.sandbox || it.bonus ? HK.gold : HK.ivory, { bold: true, ls: emoji ? 0 : it.legend || it.sandbox ? 5 : 8, origin: .5, glow: true }));
    L.add(fadeLine(this, 320, 38, 320, .8));
    L.add(hkText(this, 320, 50, it.sandbox ? `테스트 모드 · 「${SANDBOX_LV[it.cards[0].sandboxLv || 0]}」 단계로 바로 적용 · 쓸 수 있는 포켓몬 제한 없음` : `파티 전체(${p.members.map(q => p.formName(q)).join(' · ')})에게 맞춰진 고대 석판 · ${allOpen ? '마음에 드는 카드 1장을 고르세요' : `카드를 눌러 하나씩 뒤집으세요 (남은 ${it.flipped.filter(f => !f).length}장)`}`, 9.5, HK.dim, { origin: .5 }));
    this.tmTextures(W, H);
    it.cards.forEach((card, i) => {
      const x = 320 + (i - (N - 1) / 2) * TM_GAP, chosen = allOpen && it.sel === i, focus = !allOpen && it.sel === i && !it.flipped[i], open = it.flipped[i] && i !== flip;
      const st = GRADE_STYLE[card.grade] || GRADE_STYLE.커먼, col = st.glow;
      // 등급 오라 (열린 카드) · 전설은 뒷면부터 빛줄기
      if ((open && card.grade !== '커먼') || card.grade === '전설') this.tmAura(L, x, CY, W * TM_K, H * TM_K, card.grade, open);
      if (open && curseOf(card)) this.tmCurseAura(L, x, CY);   // ⚖️ 양날의 검: 검붉은 · 보랏빛 오라
      if (chosen) L.add(this.add.image(x, CY - 6, 'glow').setBlendMode(ADD).setTint(0xffd27a).setScale(3.4 * TM_K, 4.2 * TM_K).setAlpha(.45));
      const wrap = this.add.container(x, chosen ? CY - 6 : CY).setScale(TM_K); L.add(wrap);
      const c = this.add.container(0, 0); wrap.add(c);
      const back = hiImage(this, 0, 0, 'tm-back'); c.add(back);
      const face = this.add.container(0, 0); c.add(face);
      this.tmFace(face, card, m, W, H, chosen);
      back.setVisible(!open); face.setVisible(open);
      if (focus) {   // 키보드 커서: 다음에 뒤집을 카드
        const fr = this.add.graphics(); fr.lineStyle(1.5, HK.goldN, .9); fr.strokeRoundedRect(-W / 2 - 4, -H / 2 - 4, W + 8, H + 8, 11); c.add(fr);
        this.tweens.add({ targets: fr, alpha: { from: .35, to: 1 }, duration: 500, yoyo: true, repeat: -1 });
      }
      if (i === flip) this.tmFlip(L, c, back, face, card, x, CY, W, H, it);
      // 누르기 영역 (뒤집기 / 고르기) — 마우스 클릭 · 모바일 터치 모두 pointerdown
      const z = this.add.zone(x, CY, W * TM_K, H * TM_K).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerdown', () => this.tmPress(i));
      L.add(hkText(this, x, CY + H * TM_K / 2 + 6, String(i + 1), 9, chosen || focus ? HK.gold : HK.faint, { origin: [.5, 0] }));
    });
    // 아래: 단계별 안내 · 결정 · 슬롯 고르기
    const BY = 300;
    if (allOpen) {
      const card = it.cards[it.sel];
      glassButton(this, 320 - 100, BY, 200, 28, card.kind === 'move' ? '이 기술 배우기  (Enter · Z)' : '이 카드로 결정  (Enter · Z)', () => this.tmConfirm(), { size: 10.5, layer: L, primary: true });
    } else {
      L.add(hkText(this, 320, BY + 10, `카드를 누르거나 1~${N}  ·  ← → 고르고 Enter · Space · Z 로 뒤집기  ·  ${N}장을 다 열어 본 뒤 1장을 고른다`, 9, HK.dim, { origin: .5 }));
    }
    L.add(hkText(this, 320, 348, it.sandbox ? 'Esc 닫기 · 「← 다른 카드」는 카드 샌드박스 목록으로' : it.bonus ? `${it.note || ''}  ·  Esc 닫기 (고르지 않으면 잠시 뒤 다시 전송)` : 'Esc 닫기 (고른 내용은 제단에 남는다)', 8, HK.faint, { origin: .5 }));
    glassButton(this, 566, 8, 64, 20, '✕  닫기', () => gs.toggleOverlay('tm'), { size: 9, layer: L });
    if (this.tmModal && allOpen && it.sel >= 0) this.tmDrawModal(L, it.cards[it.sel]);   // 카드를 고르면 화면 한가운데 [포켓몬 지정 → (새 기술이면) 바꿀 기술 자리] 창
    if (this.tmAnims.length) this.tmEvents.push(this.time.addEvent({ delay: 16, loop: true, callback: () => { const t = this.time.now / 1000; for (const f of this.tmAnims) f(t); } }));
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'tm';
  }

  // ================= 카드 선택 후 중앙 모달: ① 파티 포켓몬 고르기 (못 배우는 포켓몬은 흑백 · 자물쇠 · 누를 수 없다) =================
  //  🅰 새 액티브 기술 카드: 포켓몬 → ② 그 포켓몬의 Z · X · C 기술 자리 (올리거나 한 번 탭하면 지금 기술 ↔ 새 기술 비교) → 고른 자리를 교체
  //  🅱 그 밖의 카드(스킬 강화 · 특성 · 원작 개조 · 숙련 · 합성): 포켓몬을 누르면 바로 영구 적용
  //  포켓몬은 🧊 3D 입체 홀로그램 받침대 위에 띄워 보여 준다 (tmTile3D)
  //  this.tmModal = { step: 'who' | 'slot', target: 계열 키, tip: 비교 중인 자리, touchTip: 모바일 첫 탭 자리 }
  tmModalMembers(card) {
    const p = this.gs.player, who = new Set(this.tmWho(card));
    return p.members.map((m, i) => ({ m, i, ok: who.has(m.key), lv: heldLv(m, card), pv: mergePreview(m, card) }));
  }
  tmNeedsSlot(card, m) { return card.kind === 'move' && heldLv(m, card) < 0; }   // 새로 배우는 기술만 자리를 고른다 (이미 배운 기술 카드는 합성)
  tmTileX(n, j) { const gap = Math.min(150, 488 / Math.max(1, n)); return { x: 320 + (j - (n - 1) / 2) * gap, gap }; }
  tmDrawModal(L, card) {
    const p = this.gs.player, md = this.tmModal;
    const PX = 46, PY = 26, PW = 548, PH = 308, st = GRADE_STYLE[card.grade] || GRADE_STYLE.커먼;
    const block = this.add.zone(0, 0, GAME_W, GAME_H).setOrigin(0).setInteractive(); L.add(block);   // 뒤 카드가 눌리지 않게
    block.on('pointerdown', () => { if (md.tip) { md.tip = null; md.touchTip = null; this.tmTipShow(null); } });
    L.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x020108, .78).setOrigin(0));
    const pg = this.add.graphics(); L.add(pg);
    glassPanel(pg, PX, PY, PW, PH, { r: 12, fill: 0x0b0a14, border: st.glow, borderAlpha: .7, alpha: .96 });
    pg.lineStyle(1, st.glow, .25); pg.strokeRoundedRect(PX + 4, PY + 4, PW - 8, PH - 8, 9);
    L.add(this.add.image(320, PY + 6, 'glow').setBlendMode(ADD).setTint(st.glow).setScale(6, .6).setAlpha(.25));
    const isNew = card.kind === 'move' && !card.dup, slotStep = md.step === 'slot';
    const tgt = slotStep && p.members.find(q => q.key === md.target);
    const title = slotStep ? `${p.formName(tgt)}의 어느 기술을 「${card.baseName || card.name}」(으)로 바꿀까요?` : `「${card.name}」 ${isNew ? '누구에게 가르칠까요?' : '누구에게 적용할까요?'}`;
    L.add(fitText(hkText(this, 320, PY + 16, title, 12, HK.gold, { origin: .5, bold: true, glow: true }), PW - 40));
    const sbLv = card.sandboxLv != null ? `🃏 샌드박스 · 「${SANDBOX_LV[card.sandboxLv]}」 단계까지 바로 합성 · ` : '';
    if (slotStep || isNew || sbLv) L.add(fitText(hkText(this, 320, PY + 32, sbLv + (slotStep ? '기술 자리에 마우스를 올리면(모바일: 한 번 탭) 비교 · 누르면(다시 탭) 교체' : isNew ? '배울 수 있는 포켓몬을 고르면 바꿀 기술 자리가 펼쳐진다' : '포켓몬을 누르면 바로 적용'), 8.5, sbLv ? HK.gold : HK.dim, { origin: .5 }), PW - 30));
    // ① 파티 포켓몬
    const ms = this.tmModalMembers(card), CYm = slotStep ? 140 : 152;
    ms.forEach((e, j) => {
      const { x, gap } = this.tmTileX(ms.length, j), picked = slotStep && md.target === e.m.key, faded = slotStep && !picked;
      const tile = this.add.container(x, CYm); L.add(tile);
      this.tmTile3D(tile, e, picked);
      if (faded) tile.setAlpha(.35);
      // 이름 · 합성/습득 안내
      L.add(fitText(hkText(this, x, CYm + 64, `${slotStep ? '' : (j + 1) + '  '}${p.formName(e.m)}`, 9.5, e.ok ? (picked ? HK.gold : HK.ivory) : HK.faint, { origin: [.5, 0], bold: true }), gap - 8));
      if (slotStep) return;
      const note = !e.ok ? '타입 · 종족이 맞지 않는다' : e.pv ? `🔨 강화 합성! ${lvTag(e.pv.from)} ➔ ${lvTag(e.pv.to)}${e.pv.to === 2 ? ' · 승급' : ''}` : isNew ? '✨ 새 기술 습득' : '✨ 새 카드';
      L.add(fitText(hkText(this, x, CYm + 78, note, 7.5, !e.ok ? HK.faint : e.pv ? '#ffd27a' : '#8affb0', { origin: [.5, 0], bold: !!e.pv }), gap - 6));
      if (!e.ok) return;
      const z = this.add.zone(x, CYm, 112, 124).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerover', () => { tile.hover = true; this.tweens.add({ targets: tile, scale: 1.07, duration: 140, ease: 'Back.easeOut' }); });
      z.on('pointerout', () => { tile.hover = false; this.tweens.add({ targets: tile, scale: 1, duration: 140 }); });
      z.on('pointerdown', () => this.tmPickMember(e.m.key));
    });
    // ② 기술 자리 (새 기술 카드)
    if (slotStep) this.tmSlotRow(L, card, tgt);
    glassButton(this, PX + 10, PY + PH - 26, 96, 18, slotStep ? '←  포켓몬 다시' : '←  다른 카드', () => this.tmModalBack(), { size: 8.5, layer: L });
    L.add(hkText(this, PX + PW - 12, PY + PH - 17, slotStep ? 'Z · X · C 또는 1 · 2 · 3 · Backspace 뒤로' : '1 · 2 · 3 으로 고르기 · Backspace 뒤로', 7.5, HK.faint, { origin: [1, .5] }));
    if (md.tip) this.tmTipShow(md.tip);
  }
  // 흑백 처리 (WebGL: 색 행렬 · 캔버스: 어두운 틴트)
  tmGray(img) {
    if (img.preFX) img.preFX.addColorMatrix().grayscale(1); else img.setTint(0x8a8a8a);
    return img;
  }
  tmLock(tile) {
    tile.add(this.add.rectangle(0, 0, 112, 124, 0x05040a, .5));
    tile.add(this.add.circle(0, -6, 15, 0x0a0812, .92).setStrokeStyle(1.2, 0x8a8a9a, .9));
    tile.add(hkText(this, 0, -7, '🔒', 13, '#ffffff', { origin: .5 }));
    tile.add(hkText(this, 0, 16, '습득 불가', 9, '#ff8a8a', { origin: .5, bold: true }));
  }
  // 🧊 3D 입체 모델링: 원근 홀로그램 받침대 위에 전신 도트가 떠서 숨 쉬듯 오르내린다 (도트는 돌리지 않는다 · 마우스를 올리면 카메라가 살짝 기운다)
  //  속성 색 테두리광이 은은하게 일렁이고, 발밑 그림자는 떠오르는 높이만큼 줄어든다
  tmTile3D(tile, e, picked) {
    // 지금 모습의 전신 도트: 진화 단계(formKey) · 메가진화했으면 메가 모습(portraitKey 가 메가 키를 준다)
    const p = this.gs.player, types = p.typesOf(e.m), col = typeColor(types[0]), tx = this.textures;
    const keys = [p.portraitKey(e.m), p.formKey(e.m)], key = keys.find(k => tx.exists(`icon:${k}`));
    const src = key ? `icon:${key}` : tx.exists(`portrait:${keys[0]}`) ? `portrait:${keys[0]}` : roundPortrait(this, keys[0]);
    const bg = this.add.graphics(); tile.add(bg);
    glassPanel(bg, -56, -62, 112, 124, { r: 10, fill: 0x060a14, border: picked ? HK.goldN : 0x48e5ff, borderAlpha: e.ok ? .6 : .2, alpha: .95 });
    // 원근 받침대: 겹 타원 + 홀로그램 고리 + 위로 비치는 빛기둥
    const ped = this.add.graphics(); tile.add(ped);
    ped.fillStyle(0x0a1a2a, 1); ped.fillEllipse(0, 44, 88, 22); ped.fillStyle(0x0a1622, 1); ped.fillRect(-44, 40, 88, 4);
    ped.fillStyle(0x16324a, 1); ped.fillEllipse(0, 40, 88, 20);
    const rings = this.add.graphics().setBlendMode(ADD); tile.add(rings);
    const beam = this.add.image(0, 0, 'glow').setBlendMode(ADD).setTint(e.ok ? 0x48e5ff : 0x888888).setScale(1.1, 2.6).setAlpha(e.ok ? .14 : .05); tile.add(beam);
    const shadow = this.add.ellipse(0, 39, 56, 10, 0x000000, .55); tile.add(shadow);
    // 도트 둘레의 빈 여백을 재서(한 번만) 발끝이 받침대에 닿고 몸이 받침대 너비에 맞게
    const bb = this.tmBounds(src), model = this.add.image(0, 36, src).setOrigin(.5, bb.bottom); tile.add(model);
    const base = Math.min(70 / (bb.h * model.frame.height), 76 / (bb.w * model.frame.width));
    model.setScale(base);
    const rim = this.add.image(0, 36, src).setOrigin(.5, bb.bottom).setScale(base).setBlendMode(ADD).setTintFill(col).setAlpha(0); tile.add(rim);
    const scan = this.add.rectangle(0, 0, 70, 2, 0x8af0ff, .35).setBlendMode(ADD); tile.add(scan);
    if (!e.ok) {
      this.tmGray(model); model.setAlpha(.7); rim.setVisible(false); scan.setVisible(false);
      rings.lineStyle(1, 0x777777, .4); rings.strokeEllipse(0, 40, 80, 16);
      this.tmLock(tile); return;
    }
    if (picked) bg.lineStyle(2, HK.goldN, 1).strokeRoundedRect(-56, -62, 112, 124, 10);
    let tilt = 0;
    this.tmAnims.push(t => {
      if (!model.scene) return;
      const fl = Math.sin(t * 2.2 + e.i) * 4;
      tilt += ((tile.hover ? 1 : 0) - tilt) * .15;
      const sy = base * (1 + tilt * .06);
      model.setScale(base, sy).setY(34 - Math.abs(fl) - tilt * 4).setRotation(-tilt * .09);
      rim.setScale(base * 1.04, sy * 1.04).setY(model.y + 1).setRotation(model.rotation).setAlpha(.12 + Math.abs(Math.sin(t * 1.4 + e.i)) * .14);
      shadow.setScale(1 - Math.abs(fl) * .04 - tilt * .1, 1).setAlpha(.5 - Math.abs(fl) * .03);
      rings.clear();
      for (let k = 0; k < 3; k++) { const r = (t * .6 + k / 3) % 1; rings.lineStyle(1, 0x48e5ff, (1 - r) * .7); rings.strokeEllipse(0, 40 - tilt * 2, 40 + r * 52, 8 + r * 11); }
      rings.lineStyle(1.2, col, .8); rings.strokeEllipse(0, 40 - tilt * 2, 86, 19);
      beam.setAlpha(.12 + tilt * .1 + Math.sin(t * 5) * .03);
      scan.setY(36 - ((t * 40 + e.i * 20) % 84)).setAlpha(.25 + tilt * .2);
      tile.setRotation(tilt * .02);
    });
  }
  // 텍스처 안 그림이 차지하는 범위 (0~1 비율: 아래 끝 · 너비 · 높이) — 못 읽으면 전체
  tmBounds(key) {
    const memo = this.tmBoundsMemo || (this.tmBoundsMemo = {});
    if (memo[key]) return memo[key];
    let out = { bottom: 1, w: 1, h: 1 };
    try {
      const f = this.textures.getFrame(key), W = f.cutWidth, H = f.cutHeight, cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const c = cv.getContext('2d'); c.drawImage(f.source.image, f.cutX, f.cutY, W, H, 0, 0, W, H);
      const d = c.getImageData(0, 0, W, H).data;
      let x0 = W, x1 = -1, y0 = H, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) out = { bottom: (y1 + 1) / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H };
    } catch (e) { /* 다른 출처 그림이라 못 읽으면 전체 크기로 */ }
    return (memo[key] = out);
  }
  // ② 기술 자리 줄: 키 아이콘 · 기술 그림 · 이름 (올리면 · 한 번 탭하면 비교 창)
  tmSlotRow(L, card, m) {
    const md = this.tmModal, keys = Settings.get('keys');
    L.add(hkText(this, 320, 236, '바꿀 기술 자리', 8.5, HK.dim, { origin: .5 }));
    ['z', 'x', 'c'].forEach((sl, k) => {
      const id = m.skills[sl], sk = SKILLS[id], x = 320 + (k - 1) * 156, y = 266;
      const box = this.add.container(x, y); L.add(box);
      const g = this.add.graphics(); box.add(g);
      glassPanel(g, -70, -20, 140, 40, { r: 9, fill: 0x100e1a, border: typeColor(sk ? sk.type : 'normal'), borderAlpha: .6, alpha: .96 });
      g.fillStyle(0x05040a, 1); g.fillRoundedRect(-64, -10, 20, 20, 4); g.lineStyle(1.2, HK.goldN, .9); g.strokeRoundedRect(-64, -10, 20, 20, 4);
      box.add(hkText(this, -54, 0, keyLabel(keys[sl]), 9, HK.gold, { origin: .5, bold: true }));
      if (sk) box.add(this.add.image(-26, 0, skillIcon(this, id)).setDisplaySize(26, 26));
      box.add(fitText(hkText(this, -9, -8, sk ? sk.name : id, 9, HK.ivory, { bold: true }), 76));
      box.add(hkText(this, -9, 5, sk ? `${typeName(sk.type)} · ${sk.cd ? sk.cd + '초' : '연타'}` : '', 7, HK.dim));
      const z = this.add.zone(x, y, 140, 40).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerover', p2 => { if (!p2.wasTouch && md.tip !== sl) { md.tip = sl; this.tmTipShow(sl); } box.setScale(1.05); });
      z.on('pointerout', p2 => { box.setScale(1); if (!p2.wasTouch && md.tip === sl) { md.tip = null; this.tmTipShow(null); } });
      z.on('pointerdown', p2 => {
        if (p2.wasTouch && md.touchTip !== sl) { md.touchTip = sl; md.tip = sl; this.tmTipShow(sl); Sfx.play('select'); return; }   // 모바일: 첫 탭은 비교만 · 다시 탭하면 교체
        this.tmChooseSlot(sl);
      });
    });
  }
  // 지금 기술 ↔ 새 기술 비교 창 (이름 · 속성 · 위력 · 쿨타임 · 효과)
  tmTipShow(sl) {
    if (this.tmTip) { this.tmTip.destroy(); this.tmTip = null; }
    const it = this.gs.tmActive, md = this.tmModal;
    if (!sl || !it || !md || md.step !== 'slot') return;
    const p = this.gs.player, m = p.members.find(q => q.key === md.target), card = it.cards[it.sel];
    if (!m || !card) return;
    const W = 470, H = 136, C = this.add.container(320, 158); this.overlay.add(C); this.tmTip = C;
    const g = this.add.graphics(); C.add(g);
    glassPanel(g, -W / 2, -H / 2, W, H, { r: 10, fill: 0x0a0912, border: HK.goldN, borderAlpha: .8, alpha: .98 });
    const side = (x, head, id, extra, newer) => {
      const sk = SKILLS[id] || {}, w = 205;
      C.add(hkText(this, x, -H / 2 + 10, head, 8, newer ? '#8affb0' : HK.dim, { bold: true }));
      if (SKILLS[id]) C.add(this.add.image(x + 12, -H / 2 + 36, skillIcon(this, id)).setDisplaySize(24, 24));
      C.add(fitText(hkText(this, x + 30, -H / 2 + 24, sk.name || id, 11, newer ? HK.gold : HK.ivory, { bold: true }), w - 34));
      if (sk.type) typePill(this, C, x + 30, -H / 2 + 40, sk.type, 7);
      const cd = sk.cd ? `${sk.cd}초` : '연타 (없음)';
      C.add(fitText(hkText(this, x, -H / 2 + 58, `위력 ${sk.power || '—'}  ·  쿨타임 ${cd}${extra ? '  ·  ' + extra : ''}`, 7.5, HK.ivory), w));
      C.add(hkText(this, x, -H / 2 + 72, sk.desc || '', 7.5, HK.dim, { style: { wordWrap: { width: w, useAdvancedWrap: true }, lineSpacing: 2, maxLines: 4 } }));
    };
    const cur = m.skills[sl], b = m.boost && m.boost[cur], lvc = (m.cardLv || {})['move:' + cur] || 0;
    side(-W / 2 + 12, `현재 ${keyLabel(Settings.get('keys')[sl])} 자리 기술`, cur, [lvc ? lvTag(lvc) : '', b && b.power ? `강화 +${Math.round(b.power * 100)}%` : ''].filter(Boolean).join(' '), false);
    C.add(hkText(this, 0, -6, '▶', 16, HK.gold, { origin: .5, bold: true, glow: true }));
    side(14, `새로 배울 기술 · ${card.grade}`, card.id, '', true);
    C.add(hkText(this, 0, H / 2 - 9, '교체해도 원래 기술은 가방 → 기술에서 다시 넣을 수 있다', 7, HK.faint, { origin: .5 }));
    C.setAlpha(0); this.tweens.add({ targets: C, alpha: 1, duration: 120 });
  }
  tmModalBack() {
    const md = this.tmModal;
    if (!md || this.tmBusy) return;
    Sfx.play('select');
    if (md.step === 'slot') { md.step = 'who'; md.target = null; md.tip = null; md.touchTip = null; }
    else if (this.gs.tmActive && this.gs.tmActive.sandbox) { this.tmModal = null; this.gs.tmActive = null; this.gs.toggleOverlay('tm'); this.gs.openTestTab('cards'); return; }   // 🃏 샌드박스: 다른 카드 = 카드 목록
    else this.tmModal = null;
    this.showTM();
  }
  // 포켓몬 고르기: 새 기술이면 자리 고르기로 · 아니면 바로 적용 (반짝임 → 닫기)
  tmPickMember(key) {
    const it = this.gs.tmActive, md = this.tmModal;
    if (!it || !md || md.step !== 'who' || this.tmBusy) return;
    const card = it.cards[it.sel], ms = this.tmModalMembers(card), e = ms.find(q => q.m.key === key);
    if (!e || !e.ok) { Sfx.play('deny'); return; }
    if (this.tmNeedsSlot(card, e.m)) { md.step = 'slot'; md.target = key; md.tip = null; Sfx.play('select'); this.showTM(); return; }
    this.tmBusy = true; Sfx.play('card_rare');
    this.tmBurst(this.tmTileX(ms.length, ms.indexOf(e)).x, 152, (GRADE_STYLE[card.grade] || GRADE_STYLE.커먼).glow);
    this.time.delayedCall(420, () => { this.tmBusy = false; this.tmModal = null; this.gs.finishTM(it.sel, null, key); });
  }
  // 교체 이펙트: 새 기술 그림이 자리로 날아가 빛이 터지고 → 적용
  tmChooseSlot(slot) {
    const it = this.gs.tmActive, md = this.tmModal;
    if (!it || it.sel < 0 || !md || md.step !== 'slot' || this.tmBusy) return;
    const key = md.target, x = 320 + (['z', 'x', 'c'].indexOf(slot) - 1) * 156, card = it.cards[it.sel], L = this.overlay;
    this.tmBusy = true; md.tip = null; this.tmTipShow(null);
    if (SKILLS[card.id]) { const ic = this.add.image(320, 110, skillIcon(this, card.id)).setDisplaySize(30, 30); L.add(ic); this.tweens.add({ targets: ic, x: x - 26, y: 266, duration: 320, ease: 'Cubic.easeIn', onComplete: () => ic.destroy() }); }
    this.time.delayedCall(300, () => { this.tmBurst(x, 266, typeColor(card.type)); this.cameras.main.flash(160, 255, 240, 200); Sfx.play('card_unique'); });
    this.time.delayedCall(720, () => { this.tmBusy = false; this.tmModal = null; this.gs.finishTM(it.sel, slot, key); });
  }
  tmBurst(x, y, col) {
    const L = this.overlay;
    for (const [s1, a, d] of [[5, .9, 420], [3.2, .7, 560]]) { const h = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(col).setScale(.6).setAlpha(a); L.add(h); this.tweens.add({ targets: h, scale: s1, alpha: 0, duration: d, onComplete: () => h.destroy() }); }
    for (let k = 0; k < 22; k++) {
      const sp = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(k % 2 ? col : 0xffffff).setScale(.12); L.add(sp);
      const an = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
      this.tweens.add({ targets: sp, x: x + Math.cos(an) * d, y: y + Math.sin(an) * d, alpha: 0, duration: 500 + Math.random() * 300, ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
    }
  }

  // 등급 오라: 언커먼 옅은 초록 숨결 · 레어 사파이어 반짝임 · 유니크 보랏빛 일렁임 · 전설 황금 빛줄기(God Rays) + 번개 (뒷면일 때도)
  tmAura(L, x, y, W, H, grade, open) {
    const st = GRADE_STYLE[grade];
    if (grade === '언커먼') {
      const a = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(st.glow).setScale(2.3, 3.1).setAlpha(.14); L.add(a);
      this.tweens.add({ targets: a, alpha: { from: .08, to: .2 }, duration: 1100, yoyo: true, repeat: -1 });
    } else if (grade === '레어') {
      const a = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(st.glow).setScale(2.6, 3.4).setAlpha(.22); L.add(a);
      this.tweens.add({ targets: a, alpha: { from: .14, to: .3 }, duration: 900, yoyo: true, repeat: -1 });
    } else if (grade === '유니크') {
      for (const [tint, sx, sy, d] of [[0xb5179e, 3, 3.8, 1300], [0x7209b7, 2.6, 3.4, 1700]]) {
        const a = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(tint).setScale(sx, sy).setAlpha(.3); L.add(a);
        this.tweens.add({ targets: a, scaleX: sx * 1.12, scaleY: sy * 1.08, alpha: { from: .2, to: .42 }, duration: d, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    } else if (grade === '전설') {
      const core = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(0xffb703).setScale(3.4, 4.2).setAlpha(open ? .45 : .32); L.add(core);
      this.tweens.add({ targets: core, alpha: { from: open ? .3 : .2, to: open ? .55 : .42 }, duration: 700, yoyo: true, repeat: -1 });
      for (let k = 0; k < 8; k++) {   // 빛줄기: 카드 뒤에서 사방으로 천천히 도는 광선
        const r = this.add.image(x, y, 'ray').setOrigin(.5, 0).setBlendMode(ADD).setTint(k % 2 ? 0xff5a3a : 0xffd25a).setScale(1.3, 1.05).setAlpha(.3).setRotation(k / 8 * Math.PI * 2);
        L.add(r);
        this.tweens.add({ targets: r, rotation: r.rotation + Math.PI * 2, duration: 14000, repeat: -1 });
        this.tweens.add({ targets: r, alpha: { from: .18, to: .5 }, duration: 900 + k * 90, yoyo: true, repeat: -1 });
      }
      // 황금 번개: 가끔 카드 가장자리에서 튄다
      const ev = this.time.addEvent({ delay: 380, loop: true, callback: () => {
        if (!core.scene) { ev.remove(); return; }
        if (this.tmModal) return;   // 포켓몬 지정 창이 열려 있으면 번개가 창 위로 튀지 않게
        const gl = this.add.graphics().setBlendMode(ADD); L.add(gl);
        const side = Math.random() < .5 ? -1 : 1, x0 = x + side * (W / 2 - 4), y0 = y + (Math.random() - .5) * H * .8;
        let px = x0, py = y0; gl.lineStyle(1.5, 0xffe08a, 1); gl.beginPath(); gl.moveTo(px, py);
        for (let s = 0; s < 4; s++) { px += side * (6 + Math.random() * 8); py += (Math.random() - .5) * 16; gl.lineTo(px, py); }
        gl.strokePath();
        this.tweens.add({ targets: gl, alpha: 0, duration: 200, onComplete: () => gl.destroy() });
      } });
      this.tmEvents.push(ev);
    }
  }

  // 뒤집기: 가로 1 → 0 (뒷면) → 앞면으로 바꿔 0 → 1 · 등급별 이펙트
  tmFlip(L, c, back, face, card, x, y, W, H, it) {
    this.tmBusy = true;
    const st = GRADE_STYLE[card.grade] || GRADE_STYLE.커먼, col = st.glow, cam = this.cameras.main;
    const safety = this.time.delayedCall(1200, () => { this.tmBusy = false; });   // 트윈이 끊겨도 입력이 영영 막히지 않게
    this.tweens.add({ targets: c, scaleX: 0, duration: card.grade === '전설' ? 260 : 110, ease: 'Quad.easeIn', onComplete: () => {
      back.setVisible(false); face.setVisible(true);
      const flash = this.add.rectangle(0, 0, W, H, 0xffffff, 1); c.add(flash);
      this.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
      const spark = (n, tints, d0, d1, sc0 = .12) => {
        for (let k = 0; k < n; k++) {
          const sp = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(tints[k % tints.length]).setScale(sc0).setAlpha(1); L.add(sp);
          const a = Math.random() * Math.PI * 2, d = d0 + Math.random() * d1;
          this.tweens.add({ targets: sp, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 1.2, alpha: 0, scale: sc0 * .3, duration: 450 + Math.random() * 300, ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
        }
      };
      const wave = (tint, s1, ms) => { const h = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(tint).setScale(1).setAlpha(.9); L.add(h); this.tweens.add({ targets: h, scaleX: s1, scaleY: s1 * 1.25, alpha: 0, duration: ms, onComplete: () => h.destroy() }); };
      if (card.grade === '커먼') { wave(0xd8e4ff, 3.4, 380); spark(6, [0xffffff, 0xd0d7de], 50, 30); Sfx.play('card_common'); }
      else if (card.grade === '언커먼') { wave(0x3ec46d, 3.7, 400); spark(11, [0x3ec46d, 0x8affb0, 0xffffff], 60, 45); Sfx.play('card_common'); }
      else if (card.grade === '레어') { wave(col, 4, 420); spark(18, [0x00b4d8, 0x48e5ff, 0xffffff], 70, 60, .1); Sfx.play('card_rare'); }
      else if (card.grade === '유니크') {
        wave(0xb5179e, 4.6, 520); wave(0x7209b7, 3.6, 640); spark(22, [0xb5179e, 0x7209b7, 0xffc8ff], 80, 70);
        const fl = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x9a2aff, .28).setOrigin(0); L.add(fl);
        this.tweens.add({ targets: fl, alpha: 0, duration: 420, onComplete: () => fl.destroy() });
        cam.shake(220, .005); Sfx.play('card_unique');
      } else {   // 전설: 강한 흔들림 · 번쩍 · 팡파르 · 화면 전체에 황금 파편
        wave(0xffffff, 6, 520); wave(0xffb703, 5, 700); wave(0xff0054, 3.6, 820);
        spark(30, [0xffb703, 0xff0054, 0xffffff, 0xffe08a], 90, 120, .14);
        cam.shake(520, .012); cam.flash(380, 255, 236, 180);
        for (let k = 0; k < 46; k++) {
          const sh = this.add.rectangle(Math.random() * GAME_W, -10 - Math.random() * 60, 2 + Math.random() * 3, 3 + Math.random() * 4, k % 3 ? 0xffd25a : 0xff5a3a, 1).setBlendMode(ADD); L.add(sh);
          this.tweens.add({ targets: sh, y: GAME_H + 20, x: sh.x + (Math.random() - .5) * 80, angle: (Math.random() - .5) * 720, alpha: { from: 1, to: .2 }, duration: 1100 + Math.random() * 900, delay: Math.random() * 300, ease: 'Quad.easeIn', onComplete: () => sh.destroy() });
        }
        Sfx.play('card_legend');
      }
      if (curseOf(card)) { wave(0xff1a3a, 4.4, 620); wave(0x7a1aff, 3.4, 760); spark(16, [0xff2a4a, 0xb04aff, 0x3a0010], 70, 70); Sfx.play('danger'); }   // ⚖️ 양날의 검: 검붉은 섬광
      this.tweens.add({ targets: c, scaleX: 1, duration: 150, ease: 'Back.easeOut', onComplete: () => { safety.remove(); this.tmBusy = false; if (it.flipped.every(Boolean)) this.showTM(); } });
    } });
  }

  // 카드 뒷면 · 등급별 앞면 바탕 (고해상도 캔버스, 한 번만)
  tmTextures(W, H) {
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    hiTex(this, 'tm-back', W, H, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1c2848'); gr.addColorStop(1, '#090c18');
      rr(c, .5, .5, w - 1, h - 1, 9); c.fillStyle = gr; c.fill();
      c.strokeStyle = 'rgba(232,212,160,.9)'; c.lineWidth = 1.2; c.stroke();
      rr(c, 6, 6, w - 12, h - 12, 6); c.strokeStyle = 'rgba(232,212,160,.3)'; c.lineWidth = .8; c.stroke();
      // 가운데 문양: 몬스터볼 윤곽 + 바깥 고리의 눈금 (깔끔한 선만)
      const cx = w / 2, cy = h / 2 - 6, R = 34;
      const glow = c.createRadialGradient(cx, cy, 4, cx, cy, R * 1.8); glow.addColorStop(0, 'rgba(110,160,255,.35)'); glow.addColorStop(1, 'rgba(110,160,255,0)');
      c.fillStyle = glow; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(232,212,160,.85)'; c.lineWidth = 1.4;
      c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, R + 8, 0, Math.PI * 2); c.lineWidth = .6; c.stroke();
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, l = k % 2 ? 3 : 6; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8)); c.lineTo(cx + Math.cos(a) * (R + 8 + l), cy + Math.sin(a) * (R + 8 + l)); c.lineWidth = .8; c.stroke(); }
      c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx - 10, cy); c.moveTo(cx + 10, cy); c.lineTo(cx + R, cy); c.stroke();
      c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(232,212,160,.9)'; c.beginPath(); c.arc(cx, cy, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(120,170,255,.16)'; c.beginPath(); c.arc(cx, cy, R - 1, Math.PI, 0); c.fill();
      c.fillStyle = 'rgba(232,212,160,.75)'; c.font = `600 8px ${"'Cinzel', serif"}`; c.textAlign = 'center';
      c.fillText('T E C H N I C A L', cx, h - 30); c.fillText('M A C H I N E', cx, h - 19);
    });
    for (const [grade, st] of Object.entries(GRADE_STYLE)) hiTex(this, `tm-face2-${grade}`, W, H, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, st.bg[0]); gr.addColorStop(.55, '#14121f'); gr.addColorStop(1, st.bg[1]);
      rr(c, .5, .5, w - 1, h - 1, 9); c.fillStyle = gr; c.fill();
      // 등급 테두리: 유니크·전설은 두 색 그라데이션 (전설은 황금 → 붉은 프리즘)
      const bd = c.createLinearGradient(0, 0, w, h); bd.addColorStop(0, st.border[0]); bd.addColorStop(1, st.border[1]);
      if (grade === '전설') { bd.addColorStop(.5, '#ffe08a'); }
      c.save(); c.shadowColor = st.border[0]; c.shadowBlur = grade === '커먼' ? 5 : 10; c.strokeStyle = bd; c.lineWidth = grade === '전설' ? 2.4 : grade === '커먼' ? 1.4 : 1.8; rr(c, 1, 1, w - 2, h - 2, 9); c.stroke(); c.restore();
      rr(c, 5, 5, w - 10, h - 10, 6); c.strokeStyle = st.border[1] + '66'; c.lineWidth = .8; c.stroke();
      const top = c.createLinearGradient(0, 0, 0, 70); top.addColorStop(0, st.border[0] + '48'); top.addColorStop(1, st.border[0] + '00');
      c.fillStyle = top; c.fillRect(6, 6, w - 12, 64);
      if (grade !== '커먼') {   // 메탈릭 광택: 비스듬한 빛 띠
        const sh = c.createLinearGradient(0, 0, w, h * .6); sh.addColorStop(.3, 'rgba(255,255,255,0)'); sh.addColorStop(.42, grade === '전설' ? 'rgba(255,230,160,.22)' : 'rgba(255,255,255,.14)'); sh.addColorStop(.54, 'rgba(255,255,255,0)');
        rr(c, 3, 3, w - 6, h - 6, 7); c.save(); c.clip(); c.fillStyle = sh; c.fillRect(0, 0, w, h); c.restore();
      }
      if (grade === '전설') {   // 네 모서리 황금 장식
        c.fillStyle = '#ffd25a';
        for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) { c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 4, y); c.lineTo(x, y + 4); c.lineTo(x - 4, y); c.closePath(); c.fill(); }
      }
    });
  }

  // 카드 앞면 내용: 등급 · 종류 · 아이콘 · 이름 · 타입/분류 · 효과
  // 이 카드를 쓸 수 있는 파티 포켓몬 계열 키 (예전 저장의 카드는 그 제단을 연 포켓몬)
  tmWho(card) {
    const p = this.gs.player, it = this.gs.tmActive, keys = (card.who || []).filter(k => p.members.some(q => q.key === k));
    return keys.length ? keys : [((it && it.member) || p.m).key];
  }
  // opt.foot: 바닥 글귀를 직접 (보유 카드 탭: '적용 중: …') — 없으면 기술머신 카드의 '📌 적용 가능: …' + 미니 초상화
  tmFace(face, card, m, W, H, chosen, opt = {}) {
    const st = GRADE_STYLE[card.grade] || GRADE_STYLE.커먼, gcss = st.border[0], top = -H / 2, pk = curseOf(card), iy = pk ? top + 44 : top + 50;   // 양날의 검: 설명이 길어 아이콘 · 이름을 조금 위로
    face.add(hiImage(this, 0, 0, `tm-face2-${card.grade}`));
    if (pk) this.tmCurseFrame(face, W, H);
    const pad = card.grade === '전설' ? 16 : 10;   // 전설 카드는 모서리 장식을 비켜서
    face.add(hkText(this, -W / 2 + pad, top + 8, `${card.grade} · ${st.en}`, 7.5, gcss, { bold: true }));
    face.add(hkText(this, W / 2 - pad, top + 8, card.cat || (card.kind === 'move' ? '새 기술 · 타 속성' : card.kind === 'up' ? '기술 강화' : '숙련'), 7.5, HK.dim, { origin: [1, 0] }));
    const iconId = card.kind === 'move' ? card.id : card.kind === 'up' || card.kind === 'boost' ? card.skill : null, tcol = card.kind === 'perk' || card.kind === 'mastery' ? st.glow : typeColor(card.type);
    face.add(this.add.image(0, iy, 'glow').setBlendMode(ADD).setTint(pk ? 0xd01a3a : tcol).setScale(pk ? .8 : .9).setAlpha(.5));
    if (iconId && SKILLS[iconId]) face.add(this.add.image(0, iy, skillIcon(this, iconId)).setDisplaySize(42, 42));
    if (card.kind === 'boost' && BOOSTS[card.bk]) {   // 스킬 강화 갈래 배지 (위력 · 가속 · 광역 · 분열)
      face.add(this.add.circle(20, top + 66, 9, 0x0a0814, .92).setStrokeStyle(1.2, st.glow, 1));
      face.add(hkText(this, 20, top + 66, BOOSTS[card.bk].icon, 10, gcss, { origin: .5, bold: true }));
    }
    else face.add(hkText(this, 0, iy, PERK_ICON[card.cat] || '✦', pk ? 21 : 24, pk ? '#ff6a7a' : gcss, { origin: .5, glow: true }));
    // 이름: '불꽃세례 개조: 푸른 연옥' 은 두 줄 (작은 머리글 + 큰 이름)
    const [head, main] = card.name.includes(': ') ? card.name.split(': ') : [null, card.name];
    let y = pk ? top + 64 : top + 80;
    if (head) { face.add(hkText(this, 0, y, head, 8, HK.dim, { origin: [.5, 0] })); y += 12; }
    const nm = hkText(this, 0, y, main, main.length > 8 ? 11 : 12.5, chosen ? HK.gold : HK.ivory, { bold: true, origin: [.5, 0] });
    if (nm.width > W - 18) nm.setScale((W - 18) / nm.width);
    face.add(nm); y += 18;
    if (pk) { face.add(fitText(hkText(this, 0, y - 2, pk.en || '', 7, '#c890ff', { origin: [.5, 0] }), W - 18)); y += 9; }   // 영문 이름 (Razor-Thin Parry …)
    else if (card.kind === 'move' || card.kind === 'up' || card.kind === 'boost' || card.type !== 'normal') {
      const probe = hkText(this, 0, 0, typeName(card.type), 7.5, '#ffffff', { bold: true }), pw = Math.round(probe.width) + 14;   // 타입 알약 폭 재기 (가운데 맞춤)
      probe.destroy();
      typePill(this, face, -pw / 2, y, card.type, 7.5); y += 16;
    } else y += 4;
    if (pk) this.tmCurseText(face, pk, W, y, !!card.merge && !opt.foot);   // [🔺 극대화 효과] / [🔻 대가 · 디버프]
    else face.add(hkText(this, -W / 2 + 11, y, card.desc, 8.5, HK.ivory, { style: { wordWrap: { width: W - 22, useAdvancedWrap: true }, lineSpacing: 2, maxLines: opt.foot ? 5 : card.merge ? 2 : 3 } }));
    if (card.name.startsWith('[★초월]')) this.tmHolo(face, W, H);
    if (card.merge && !opt.foot) {   // 🔨 강화 합성 배지 (카드 위) + 수치 비교 (카드 안)
      const pv = card.merge, lab = hkText(this, 0, top - 4, `[ 🔨 강화 합성! ${lvTag(pv.from)} ➔ ${lvTag(pv.to)} ]`, 8, '#ffe08a', { origin: .5, bold: true }), bw = lab.width + 12;
      const bb = this.add.graphics(); bb.fillStyle(0x2a1606, .97); bb.fillRoundedRect(-bw / 2, top - 12, bw, 16, 8); bb.lineStyle(1.2, 0xffb703, 1); bb.strokeRoundedRect(-bw / 2, top - 12, bw, 16, 8);
      face.add([bb, lab]);   // 카드 위 테두리에 걸친 배지
      const why = pv.to >= CARD_MAX_LV ? MAX_BONUS[card.kind] : pv.to === 2 ? '+2 달성 · 등급 한 단계 승급!' : '';
      face.add(fitText(hkText(this, 0, H / 2 - (pk ? (why ? 34 : 27) : why ? 42 : 34), pv.cmp, 7.5, '#8affb0', { origin: [.5, 0], bold: true }), W - 14));
      if (why) face.add(fitText(hkText(this, 0, H / 2 - (pk ? 25 : 30), why, 7, '#ffd27a', { origin: [.5, 0] }), W - 14));
    }
    if (opt.foot) { face.add(fitText(hkText(this, 0, H / 2 - 16, opt.foot, 7.5, HK.gold, { origin: [.5, 0], bold: true }), W - 16)); return; }
    // 📌 적용 가능: 파티에서 이 카드를 쓸 수 있는 포켓몬 (미니 초상화 + 이름)
    const p = this.gs.player, who = this.tmWho(card), qs = who.map(k => p.members.find(q => q.key === k)).filter(Boolean);
    const everyone = qs.length === p.members.length && p.members.length > 1 && (card.kind === 'perk' || card.kind === 'mastery');
    const label = everyone ? '📌 적용 가능: 모든 포켓몬 공용' : qs.length === 1 ? `📌 적용 가능: ${p.formName(qs[0])} 전용` : `📌 적용 가능: ${qs.map(q => p.formName(q)).join(', ')}`;
    if (!card.merge && !pk) qs.forEach((q, k) => face.add(this.add.image((k - (qs.length - 1) / 2) * 20, H / 2 - 27, roundPortrait(this, p.portraitKey(q))).setScale(.32)));   // 합성 카드는 그 자리에 수치 비교
    face.add(fitText(hkText(this, 0, H / 2 - 16, label, 7.5, HK.gold, { origin: [.5, 0], bold: true }), W - 14));
  }

  // ================= ✨ 오염 구역 정화 보상: 보유 카드 강화 (GameScene.openUpgrade) =================
  //  랜덤 뽑기가 아니라 뒤집기 연출 없이 처음부터 앞면 3장 (0.15초 페이드인) · 위에 보상 사유 배너 · 카드마다 [Lv 배지] · [강화 전 ➔ 🔼 강화 후] 수치
  //  카드를 누르거나 1 · 2 · 3 → 포켓몬을 다시 고르지 않고 그 자리에서 황금 스파크와 함께 +1 (GameScene.applyUpgrade) → 토스트 · 바로 탐험으로
  showUpgrade(again = false) {
    const gs = this.gs, it = gs.upActive, p = gs.player;
    if (!it || !p) return;
    this.clearOverlay();
    this.toastT = 0; this.tmAnims = []; this.upBusy = false; this.upWraps = [];
    const g = this.gOver, L = this.overlay.setVisible(true), W = 150, H = 200, K = .74, CY = 156, N = it.cards.length, GAP = 196;
    if (it.sel < 0 || it.sel >= N) it.sel = 0;
    g.fillStyle(0x05040a, .9); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(this.add.image(320, CY, 'glow').setBlendMode(ADD).setTint(0xffb040).setScale(9, 5).setAlpha(.12));
    // 상단 보상 사유 배너 · 안내
    const bw = 616, by = 6;
    const band = this.add.graphics(); band.fillStyle(0x2a1a06, .92); band.fillRoundedRect(320 - bw / 2, by, bw, 26, 7); band.lineStyle(1.2, 0xffc24a, .9); band.strokeRoundedRect(320 - bw / 2, by, bw, 26, 7); L.add(band);
    L.add(fitText(hkText(this, 320, by + 13, `✨ [오염 구역 정화 보상] 침식된 샛길 구역 ${it.up}곳을 완벽히 정화하여, 유대의 힘으로 보유 기술머신(TM) 카드를 한 단계 강화합니다!`, 11, HK.gold, { bold: true, origin: .5, glow: true }), bw - 16));
    L.add(hkText(this, 320, 42, '강화할 보유 카드를 1장 선택하세요 (선택 즉시 카드 레벨 +1 상승, +3강 만렙까지 가능)', 9, HK.ivory, { origin: .5 }));
    L.add(fadeLine(this, 320, 54, 320, .8));
    this.tmTextures(W, H);
    it.cards.forEach((c, i) => {
      const m = p.members.find(q => q.key === c.key), info = c.info, x = 320 + (i - (N - 1) / 2) * GAP, on = it.sel === i;
      if (!m || !info) return;
      if (on) L.add(this.add.image(x, CY, 'glow').setBlendMode(ADD).setTint(0xffd27a).setScale(3, 3.8).setAlpha(.4));
      if (curseOf(c.card)) this.tmCurseAura(L, x, CY);
      else if (c.card.grade !== '커먼') this.tmAura(L, x, CY, W * K, H * K, c.card.grade, true);
      const wrap = this.add.container(x, CY).setScale(K); L.add(wrap);
      const face = this.add.container(0, 0); wrap.add(face);
      this.tmFace(face, c.card, m, W, H, on, { foot: `📌 ${p.formName(m)} 보유 카드` });
      if (on) { const fr = this.add.graphics(); fr.lineStyle(2, HK.goldN, 1); fr.strokeRoundedRect(-W / 2 - 4, -H / 2 - 4, W + 8, H + 8, 11); wrap.add(fr); }
      this.upWraps[i] = wrap;
      // Lv 배지: Lv.1 (+1강) ➔ 🔼 Lv.2 (+2강 승급!)
      const tag = lv => (lv > 0 ? `+${lv}강` : '기본');
      const badge = `Lv.${info.from} (${tag(info.from)}) ➔ 🔼 Lv.${info.to} (${tag(info.to)}${info.max ? ' ★초월!' : info.promote ? ' 승급!' : ''})`;
      const bt = hkText(this, x, CY - H * K / 2 - 10, badge, 8, '#ffe08a', { origin: .5, bold: true }), bbw = Math.min(GAP - 6, bt.width + 14);
      fitText(bt, GAP - 16);
      const bb = this.add.graphics(); bb.fillStyle(0x2a1606, .97); bb.fillRoundedRect(x - bbw / 2, CY - H * K / 2 - 18, bbw, 16, 8); bb.lineStyle(1.2, 0xffb703, 1); bb.strokeRoundedRect(x - bbw / 2, CY - H * K / 2 - 18, bbw, 16, 8);
      L.add([bb, bt]);
      // 강화 전 ➔ 🔼 강화 후 수치 (상승분은 초록 · 황금 / 양날의 검 대가는 붉게 — 완화)
      let ly = CY + H * K / 2 + 8;
      for (const ln of info.lines.slice(0, 3)) {
        const t1 = hkText(this, 0, ly, `${ln.label} ${ln.a}`, 7.5, ln.cost ? '#ff9a9a' : HK.ivory, { origin: [0, .5] });
        const t2 = hkText(this, 0, ly, ` ➔ 🔼 ${ln.b}`, 7.5, ln.cost ? '#ffb0a0' : '#8affb0', { origin: [0, .5], bold: true });
        const tw = t1.width + t2.width, k = Math.min(1, (GAP - 14) / tw);
        t1.setScale(k); t2.setScale(k); t1.x = x - tw * k / 2; t2.x = t1.x + t1.width * k;
        L.add([t1, t2]); ly += 11;
      }
      if (info.bonus) { L.add(fitText(hkText(this, x, ly, info.bonus, 7, '#ffd27a', { origin: .5 }), GAP - 14)); ly += 11; }
      L.add(hkText(this, x, ly + 4, String(i + 1), 9, on ? HK.gold : HK.faint, { origin: .5 }));
      const z = this.add.zone(x, CY, W * K, H * K).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerover', () => { if (!this.upBusy && it.sel !== i) { it.sel = i; this.showUpgrade(true); } });
      z.on('pointerdown', () => this.upPick(i));
    });
    L.add(hkText(this, 320, 346, `1 · 2 · 3 또는 카드를 누르면 바로 강화  ·  ← → 고르고 Enter · Z  ·  Esc 나중에 (잠시 뒤 다시 열린다)`, 8, HK.faint, { origin: .5 }));
    if (!again) { L.setAlpha(0); this.tweens.add({ targets: L, alpha: 1, duration: 150 }); }   // 0.15초 페이드인
    if (this.tmAnims.length) this.tmEvents.push(this.time.addEvent({ delay: 16, loop: true, callback: () => { const t = this.time.now / 1000; for (const f of this.tmAnims) f(t); } }));
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'upgrade';
  }
  // 카드를 골랐다: 그 자리에서 +1 (GameScene.applyUpgrade) · 황금 스파크 · 배지가 「강화 완료」로 → 잠시 뒤 창을 닫고 토스트 (finishUpgrade)
  upPick(i) {
    const gs = this.gs, it = gs.upActive;
    if (!it || it.used || this.upBusy || !it.cards[i]) return;
    this.upBusy = true; it.sel = i;
    const r = gs.applyUpgrade(i), w = this.upWraps[i], L = this.overlay;
    if (w) {
      const x = w.x, y = w.y;
      this.tweens.add({ targets: w, scale: w.scale * 1.08, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
      const fl = this.add.rectangle(x, y, 150 * w.scale, 200 * w.scale, 0xfff2c0, .85).setBlendMode(ADD); L.add(fl);
      this.tweens.add({ targets: fl, alpha: 0, duration: 320, onComplete: () => fl.destroy() });
      for (const [tint, s1, ms] of [[0xffffff, 3.4, 380], [0xffb703, 4.4, 520]]) { const h = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(tint).setScale(1).setAlpha(.9); L.add(h); this.tweens.add({ targets: h, scaleX: s1, scaleY: s1 * 1.2, alpha: 0, duration: ms, onComplete: () => h.destroy() }); }
      for (let k = 0; k < 26; k++) {   // 황금 강화 스파크
        const sp = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint([0xffd25a, 0xffffff, 0xffb040][k % 3]).setScale(.12); L.add(sp);
        const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 90;
        this.tweens.add({ targets: sp, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 1.1, alpha: 0, scale: .04, duration: 420 + Math.random() * 260, ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
      }
      if (r) { const t = hkText(this, x, y - 4, `🔨 +${r.lv}강!`, 14, HK.gold, { origin: .5, bold: true, glow: true }).setScale(1.6); L.add(t); this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' }); }
    }
    Sfx.play('ting'); Sfx.play('card_rare');
    this.time.delayedCall(520, () => { this.upBusy = false; gs.finishUpgrade(r); });
  }

  // ⚖️ 양날의 검 카드: 검붉은 · 보랏빛 이중 테두리 + 안쪽 보랏빛 오라 + 가장자리를 타고 튀는 붉은 스파크 (tmAnims 가 돌 때 움직인다)
  tmCurseFrame(face, W, H) {
    const g = this.add.graphics();
    g.lineStyle(2.4, 0x8a0a2a, .95); g.strokeRoundedRect(-W / 2 + 2, -H / 2 + 2, W - 4, H - 4, 8);
    g.lineStyle(1, 0xb04aff, .85); g.strokeRoundedRect(-W / 2 + 5.5, -H / 2 + 5.5, W - 11, H - 11, 6);
    const glow = this.add.image(0, 0, 'glow').setBlendMode(ADD).setTint(0x9a1aff).setScale(W / 44, H / 44).setAlpha(.12);
    const sp = this.add.graphics().setBlendMode(ADD);
    face.add([glow, g, sp]);
    const hw = W / 2 - 2, hh = H / 2 - 2, per = 4 * (hw + hh);
    let next = 0;
    (this.tmAnims = this.tmAnims || []).push(t => {
      if (!sp.scene) return;
      glow.setAlpha(.1 + Math.sin(t * 3) * .05);
      sp.setAlpha(Math.max(0, sp.alpha - .07));
      if (t < next) return;
      next = t + .1 + Math.random() * .22;
      sp.clear().setAlpha(1);
      for (let k = 0; k < 2; k++) {   // 테두리 위 아무 점에서 테두리를 따라 지지직
        let d = Math.random() * per, x, y, nx, ny;
        if (d < 2 * hw) { x = -hw + d; y = -hh; nx = 0; ny = -1; }
        else if ((d -= 2 * hw) < 2 * hh) { x = hw; y = -hh + d; nx = 1; ny = 0; }
        else if ((d -= 2 * hh) < 2 * hw) { x = hw - d; y = hh; nx = 0; ny = 1; }
        else { d -= 2 * hw; x = -hw; y = hh - d; nx = -1; ny = 0; }
        const tx = -ny, ty = nx, dir = Math.random() < .5 ? 1 : -1;
        sp.lineStyle(1.3, k ? 0xb04aff : 0xff2a4a, 1); sp.beginPath(); sp.moveTo(x, y);
        for (let s = 0; s < 4; s++) { const a = (4 + Math.random() * 5) * dir, o = Math.random() * 5 - 1.5; x += tx * a + nx * o; y += ty * a + ny * o; sp.lineTo(x, y); }
        sp.strokePath();
      }
    });
  }
  // 열린 양날의 검 카드 뒤: 검붉은 · 보랏빛 오라가 일렁인다
  tmCurseAura(L, x, y) {
    for (const [tint, sx, sy, d] of [[0x8a0a2a, 3.2, 4, 1100], [0x7a1aff, 2.7, 3.5, 1500]]) {
      const a = this.add.image(x, y, 'glow').setBlendMode(ADD).setTint(tint).setScale(sx, sy).setAlpha(.3); L.add(a);
      this.tweens.add({ targets: a, scaleX: sx * 1.1, scaleY: sy * 1.07, alpha: { from: .2, to: .44 }, duration: d, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  // 양날의 검 카드 설명: [🔺 극대화 효과] 초록 머리 · 황금 글 / [🔻 대가 · 디버프] 붉은 경고 — 위아래로 나눈다
  tmCurseText(face, pk, W, y, merged) {
    const x = -W / 2 + 10, ww = W - 20, st = n => ({ style: { wordWrap: { width: ww, useAdvancedWrap: true }, lineSpacing: 1, maxLines: n } });
    face.add(hkText(this, x, y, '[🔺 극대화 효과]', 7.5, '#6aff9a', { bold: true })); y += 10;
    const u = hkText(this, x, y, pk.up, 7, '#ffe08a', st(3)); face.add(u); y += u.height + 3;
    const g = this.add.graphics(); g.lineStyle(.8, 0xff3a4a, .55); g.lineBetween(x, y - 1.5, x + ww, y - 1.5); face.add(g);
    face.add(hkText(this, x, y, '[🔻 대가 · 디버프]', 7.5, '#ff4a5a', { bold: true })); y += 10;
    const d = hkText(this, x, y, pk.down, 7, '#ff9a9a', st(merged ? 2 : 3)); face.add(d);
    return y + d.height;
  }

  // 카드 누르기: 뒷면이면 뒤집고, 4장을 다 열었으면 고른다 (이미 고른 카드를 한 번 더 누르면 결정)
  tmPress(i) {
    const it = this.gs.tmActive;
    if (!it || this.tmBusy || this.tmModal || i < 0 || i >= it.cards.length) return;
    if (!it.flipped[i]) { it.flipped[i] = true; it.sel = i; this.showTM(i); return; }
    if (!it.flipped.every(Boolean)) { it.sel = i; Sfx.play('deny'); return; }
    if (it.sel === i) { this.tmConfirm(); return; }
    it.sel = i; Sfx.play('select'); this.showTM();
  }
  // Enter · Space · Z: 커서 카드가 닫혀 있으면 뒤집고, 다 열렸으면 결정
  tmEnter() {
    const it = this.gs.tmActive;
    if (!it || this.tmBusy) return;
    if (!it.flipped.every(Boolean)) { const i = it.flipped[it.sel] ? it.flipped.indexOf(false) : it.sel; this.tmPress(i); return; }
    this.tmConfirm();
  }
  // 결정: 화면 한가운데 포켓몬 지정 창을 연다 (tmDrawModal)
  tmConfirm() {
    const it = this.gs.tmActive;
    if (!it || it.sel < 0 || !it.flipped.every(Boolean) || this.tmBusy || this.tmModal) return;
    this.tmModal = { step: 'who', target: null, tip: null };
    Sfx.play('select'); this.showTM();
  }
  // ★초월 카드: 무지갯빛으로 흐르는 홀로그램 광택
  tmHolo(face, W, H) {
    const holo = this.add.image(0, 0, 'glow').setBlendMode(ADD).setScale(W / 60, H / 60).setAlpha(.22); face.add(holo);
    const band = this.add.rectangle(0, 0, 18, H - 16, 0xffffff, .2).setBlendMode(ADD).setRotation(.22); face.add(band);
    const tag = hkText(this, 0, -H / 2 + 22, '★ MAX 초월', 7.5, '#ffffff', { origin: .5, bold: true }); face.add(tag);
    (this.tmAnims = this.tmAnims || []).push(t => {
      if (!holo.scene) return;
      const c = Phaser.Display.Color.HSVToRGB((t * .25) % 1, .55, 1).color;
      holo.setTint(c).setAlpha(.16 + Math.sin(t * 3) * .06); tag.setColor('#' + c.toString(16).padStart(6, '0'));
      band.x = -W / 2 + 14 + ((t * .45) % 1) * (W - 28); band.setAlpha(.12 + Math.sin(t * 6) * .05);
    });
  }

  // 진행 저장 결과: 자동 저장은 작은 알림, 일시정지 메뉴에서 저장하면 메뉴 아래 글귀로
  onSaved({ ok, auto, where }) {
    const msg = ok ? (auto ? (where === 'terminal' ? '간이 회복기 연결 · 자동 저장했다 · 쓰러지면 여기서 다시 일어난다' : where === 'shop' ? '포켓샵 · 거래 내용(돈 · 가방 · 구매 이력)을 자동 저장했다' : '포켓몬센터 · 자동 저장했다') : '저장했다 · 로비의 이어하기로 여기서부터') : '저장하지 못했다 (브라우저 저장 공간을 확인해 주세요)';
    if (this.overlayMode === 'pause' && this.pauseNote && this.pauseNote.scene) { this.pauseNote.setText(msg).setColor(ok ? HK.gold : '#ff8a8a'); Sfx.play(ok ? 'heal' : 'deny'); }
    else this.toast(msg);
  }

  showPause(on) {
    this.clearOverlay();
    if (!on) return;
    this.toastT = 0;
    const g = this.gOver, L = this.overlay.setVisible(true);
    g.fillStyle(0x05040a, .84); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(hkText(this, 320, 50, '일시정지', 20, HK.ivory, { ls: 6, bold: true, origin: .5, glow: true }));
    L.add(fadeLine(this, 320, 72, 300));
    // Space·Z 는 게임 입력과 겹치므로 일시정지 메뉴는 Enter·클릭으로 고른다
    this.menu = hkMenu(this, 320, 92, this.gs.test ? [   // 테스트룸: 저장 없이 패널 · 도감으로
      { label: '계속하기', onPick: () => this.gs.togglePause() },
      { label: '테스트 패널', onPick: () => { this.gs.togglePause(); this.gs.toggleOverlay('test'); } },
      { label: '설정', onPick: () => { this.gs.togglePause(); this.gs.toggleOverlay('settings'); } },
      { label: '도감으로 돌아가기', onPick: () => { this.gs.paused = false; this.gs.gameOver(false, true); } }
    ] : [
      { label: '계속하기', onPick: () => this.gs.togglePause() },
      { label: '저장하기', onPick: () => this.gs.saveRun(false) },
      { label: '저장하고 도감으로', onPick: () => { if (this.gs.saveRun(false)) { this.gs.paused = false; this.gs.backToLobby(); } } },
      { label: '설정', onPick: () => { this.gs.togglePause(); this.gs.toggleOverlay('settings'); } },
      { label: '포기하고 도감으로', onPick: () => { this.gs.paused = false; this.gs.gameOver(false, true); } }
    ], { layer: L, gap: 21, pickKeys: ['Enter'], onMove: () => Sfx.play('select') });
    // 🎚️ 난이도 변경: [◀] 🔥 어려움 (HARD) [▶] — ← → 키 · 클릭 · 바꾸는 즉시 적용 (data/difficulty.js)
    this.pauseDiffL = this.add.container(0, 0); L.add(this.pauseDiffL);
    this.drawPauseDiff();
    L.add(fadeLine(this, 320, 206, 220, .5));
    L.add(hkText(this, 320, 214, '조 작 법', 9, HK.dim, { ls: 2, origin: .5 }));
    const kl = a => keyLabel(Settings.key(a));
    const lines = [
      [`${kl('left')} ${kl('right')}`, '이동'], [`${kl('jump')} / ${kl('up')}`, '점프 (공중 점프)'], [`${kl('down')} + ${kl('jump')}`, '발판 아래로'], [`${kl('z')} · ${kl('x')} · ${kl('c')}`, '스킬 (Z칸은 콤보)'],
      [kl('dash'), '대시 회피 (무적)'], [`${kl('swap')}·${kl('swap2')}·1~3`, '교대 + 교체 스킬'], [kl('zmove'), 'Z기술 (Z크리스탈)'], [kl('mega'), '메가진화 (3단 + 메가스톤)'], [kl('potion'), '상처약 퀵슬롯 (체력 40%)'],
      [`${kl('map')} · ${kl('bag')} · ${kl('settings')}`, '지도 · 가방 · 설정 (키 변경)'], [`${kl('interact')} / ${kl('up')}`, '센터 · 자판기 · 아머까오 · 기술머신'], ['N', '소리 켜기/끄기'], ['Esc · P', '일시정지']
    ];
    lines.forEach(([k, d], i) => {
      const cx = i % 2 ? 400 : 172, y = 224 + (i >> 1) * 14;
      L.add(hkText(this, cx - 6, y, k, 10, HK.gold, { origin: [1, 0] }));
      L.add(hkText(this, cx + 6, y, d, 10, HK.ivory));
    });
    this.pauseNote = hkText(this, 320, 328, this.gs.test ? 'Esc · P 로 돌아가기   ·   L 도감으로   ·   테스트룸은 저장하지 않는다' : 'Esc · P 로 돌아가기   ·   L 포기   ·   포켓몬센터에 가면 자동 저장', 9, HK.faint, { origin: .5 });
    L.add(this.pauseNote);
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'pause';
  }

  // ---------------- 지도 (M) ----------------
  // 할로우 나이트풍 도식 지도 (그리기·이동·확대는 systems/MapView.js). 위쪽 탭으로 다섯 지방을 오간다 — 들른 지방만 열린다
  mapOpen(ci) { const W = this.gs.worlds[ci]; return !!(W && W.explored); }
  showMap(ci = null) {
    this.clearOverlay();
    const gs = this.gs, L = this.overlay.setVisible(true), g = this.gOver;
    if (ci === null) ci = this.mapCi != null && this.mapOpen(this.mapCi) && this.mapLeft === gs.stageIdx ? this.mapCi : gs.stageIdx;
    if (!this.mapOpen(ci)) ci = gs.stageIdx;
    this.mapCi = ci; this.mapLeft = gs.stageIdx;
    const st = STAGES[ci];
    g.fillStyle(0x05040a, .97); g.fillRect(0, 0, GAME_W, GAME_H);
    // 지방 탭: [ 1.관동지방 | 2.성도지방 | … ] — 안 가 본 지방은 흐리게 잠겨 있다
    const tabs = STAGES.map((s2, i) => hkText(this, 0, 42, `${i + 1}.${s2.region}`, 9.5, i === ci ? HK.ivory : this.mapOpen(i) ? HK.dim : HK.faint, { bold: i === ci, ls: 1, origin: [0, .5] }));
    const sepW = 18, total = tabs.reduce((s2, t) => s2 + t.width, 0) + sepW * (tabs.length - 1) + 24;
    let x = 320 - total / 2;
    L.add(hkText(this, x, 42, '[', 10, HK.faint, { origin: [0, .5] })); x += 12;
    tabs.forEach((t, i) => {
      t.setX(x); L.add(t);
      if (i === ci) L.add(fadeLine(this, x + t.width / 2, 52, t.width + 14, .9));
      else if (this.mapOpen(i)) {
        t.setInteractive({ useHandCursor: true });
        t.on('pointerover', () => t.setColor(HK.ivory)); t.on('pointerout', () => t.setColor(HK.dim));
        t.on('pointerdown', () => { Sfx.play('select'); this.showMap(i); });
      }
      x += t.width;
      if (i < tabs.length - 1) { L.add(hkText(this, x + sepW / 2, 42, '|', 9.5, HK.faint, { origin: .5 })); x += sepW; }
    });
    L.add(hkText(this, x + 2, 42, ']', 10, HK.faint, { origin: [0, .5] }));
    this.mapView = new MapView(this, L, ci);
    this.overlayChrome(L, 'map');
    // 확대 · 축소 버튼 (휴대폰은 두 손가락 핀치도 — systems/MapView.js) · 지도는 끌어서 이동
    glassButton(this, VP.x + VP.w - 54, VP.y + 6, 24, 18, '–', () => this.mapView && this.mapView.zoom(-1), { size: 10, layer: L });
    glassButton(this, VP.x + VP.w - 26, VP.y + 6, 24, 18, '+', () => this.mapView && this.mapView.zoom(1), { size: 10, layer: L });
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    // 범례: 방 상태 3단계 (systems/RoomState.js — 화면 위 방 배지와 같은 색) · 핀 · 탐험률 · 조작
    const mw = this.gs.worlds[ci], side = mw && mw.level && !mw.level.purified ? this.gs.sideRoomsOf(mw.level) : [];
    const legend = [
      ['▮ ⚠️ 침식 구역 (샛길 · 정화 가능)', '#ff7ab8'],
      [`▮ ✨ 정화 완료 (리젠 없음)${side.length ? ` ${side.filter(r => r.isPurified).length}/${side.length}` : ''}`, '#6ae8b8'],
      ['▮ ♾️ 심연 침식로 (본길 · 정화 불가 · 재진입 시 리젠)', '#ff5a6a']
    ];
    let lx = 34;
    for (const [t, c] of legend) { const tx = hkText(this, lx, 316, t, 8.5, c); L.add(tx); lx += tx.width + 12; }
    L.add(hkText(this, 34, 327, '🔥 회복(센터 · 회복 성소) · 🛒 포켓샵 · 아머까오 · 💀 보스 · ? 숨겨진 전설 · 미탐사 통로 · 🟡 기술머신 · 보물 · 상처약 · 현재 위치(초상화)', 7.5, HK.dim));
    L.add(hkText(this, 320, 346, `${st.short} 탐험 ${Math.round(this.mapView.progress * 100)}%   ·   1~${STAGES.length} 지방   ·   ${keyLabel(Settings.key('map'))} · Esc 닫기`, 8.5, HK.faint, { origin: .5 }));
    this.overlayMode = 'map';
  }

  // ---------------- 대화 (마을 사람 · 오박사 — game/Npc.js · data/npcs.js) ----------------
  //  아래쪽 대화창: 이름표 + 도트 초상 + 한 글자씩 써지는 대사 + ▼ (쪽 번호)
  //  F · ↑ · Z · Space · Enter · 클릭/터치 = 다음 쪽 (써지는 중이면 그 쪽을 끝까지) · Esc 닫기
  showTalk() {
    const T = this.gs.talk;
    if (!T) return;
    this.clearOverlay();
    this.toastT = 0;
    const g = this.gOver, L = this.overlay.setVisible(true), X = 58, Y = 250, W = 524, H = 90;
    g.fillStyle(0x05040a, .28); g.fillRect(0, 0, GAME_W, GAME_H);
    g.fillStyle(0x000000, .35); g.fillRoundedRect(X + 3, Y + 4, W, H, 9);
    g.fillStyle(0x0c0a16, .95); g.fillRoundedRect(X, Y, W, H, 9);
    g.lineStyle(1.6, HK.goldN, .85); g.strokeRoundedRect(X, Y, W, H, 9);
    g.lineStyle(1, 0xffffff, .07); g.strokeRoundedRect(X + 4, Y + 4, W - 8, H - 8, 6);
    // 초상: 사람 도트를 크게 (어깨 위까지 보이게 잘라서)
    const fx = X + 12, fy = Y + 11, fw = 58, fh = 68;
    g.fillStyle(0x1c1830, 1); g.fillRoundedRect(fx, fy, fw, fh, 6);
    g.fillStyle(0x2c2648, 1); g.fillRect(fx + 3, fy + fh - 22, fw - 6, 19);
    g.lineStyle(1, HK.goldN, .5); g.strokeRoundedRect(fx, fy, fw, fh, 6);
    const mk = this.make.graphics({ add: false }); mk.fillStyle(0xffffff); mk.fillRoundedRect(fx + 1, fy + 1, fw - 2, fh - 2, 5);
    this.talkMask = mk;
    const pt = T.portrait && this.textures.exists(T.portrait.key) ? T.portrait : null;
    if (pt) {   // 텍스처 한 장을 칸에 맞춰 (아르세우스의 텔레파시 · 기밀 연구 일지 단말) — 눈은 깜빡이지 않는다
      const face = this.add.image(fx + fw / 2, fy + fh / 2, pt.key, pt.frame);
      face.setScale(Math.min((fw - 8) / face.width, (fh - 8) / face.height, pt.max || 3));
      if (pt.tint) face.setTint(pt.tint);
      face.setMask(mk.createGeometryMask());
      const halo = this.add.image(fx + fw / 2, fy + fh / 2, 'glow').setBlendMode(ADD).setTint(pt.glow || 0xfff0c0).setScale(1.4).setAlpha(.35);
      L.add([halo, face]); this.talkFace = null;
    } else {
      const key = npcArt(this, T.look, T.tint);
      const face = this.add.image(fx + fw / 2, fy + fh + 30, key + ':open').setOrigin(.5, 1).setScale(3);
      face.setMask(mk.createGeometryMask());
      L.add(face); this.talkFace = { img: face, key, t: 2 };
    }
    // 이름표
    const name = hkText(this, X + 24, Y - 1, T.name, 10.5, HK.gold, { bold: true, origin: [0, .5], ls: 1 });
    const nw = name.width + 24;
    g.fillStyle(0x0c0a16, 1); g.fillRoundedRect(X + 12, Y - 10, nw, 19, 6);
    g.lineStyle(1.3, HK.goldN, .9); g.strokeRoundedRect(X + 12, Y - 10, nw, 19, 6);
    L.add(name);
    // 대사 (한 글자씩)
    const line = T.lines[T.page] || '';
    const touchNow = this.gs.touchInput && this.gs.touchInput.on;
    this.talkText = this.talkLayout(L, X + 84, Y + 16, W - 108, line, touchNow);   // {y:…}·{b:…} 강조색 · <PC|터치> 표기 (data/npcs.js)
    this.talkShown = T.instant ? this.talkFull.length : 0; this.talkAcc = 0; T.instant = false;
    this.talkReveal(this.talkShown);
    L.add(hkText(this, X + W - 14, Y + H - 9, `${T.page + 1} / ${T.lines.length}`, 8, HK.faint, { origin: [1, .5] }));
    this.talkArrow = hkText(this, X + W - 50, Y + H - 10, '▼', 9, HK.gold, { origin: .5 }).setAlpha(0);
    L.add(this.talkArrow);
    const touch = this.gs.touchInput && this.gs.touchInput.on;
    L.add(hkText(this, X + 84, Y + H - 9, touch ? '화면을 누르면 다음' : 'F · ↑ · Z · 클릭 다음   ·   Esc 닫기', 7.5, HK.faint, { origin: [0, .5] }));
    const z = this.add.zone(0, 0, GAME_W, GAME_H).setOrigin(0).setInteractive(); L.add(z);
    z.on('pointerdown', () => this.talkNext());
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'talk';
  }
  // 대사 한 쪽을 색 구간별 글자로 배치한다 (Phaser 글자는 한 덩어리에 한 색뿐이라, 직접 줄을 나누고 색이 바뀌는 곳마다 따로 놓는다)
  //  {y:…} 노란 강조(#ffd166) · {b:…} 하늘색 강조(#00b4d8) · <PC 문구|터치 문구> 는 지금 조작 방식에 맞는 쪽만 · %z% 는 지금 설정한 키 이름
  //  반환: 보이지 않는 기준 글자 (talkText) · this.talkFull 은 꾸밈을 뺀 글 (한 글자씩 찍을 때 길이)
  talkLayout(L, x0, y0, wrapW, line, touch) {
    line = line.replace(/<([^|>]*)\|([^>]*)>/g, (_, pc, tc) => (touch ? tc : pc)).replace(/%(\w+)%/g, (_, a) => keyLabel(Settings.key(a)));
    const chars = [], re = /\{(y|b):([^}]*)\}/g;
    let i = 0, m;
    const push = (s, c) => { for (const ch of s) chars.push({ ch, c }); };
    while ((m = re.exec(line))) { push(line.slice(i, m.index), null); push(m[2], m[1] === 'y' ? '#ffd166' : '#00b4d8'); i = re.lastIndex; }
    push(line.slice(i), null);
    this.talkFull = chars.map(c => c.ch).join('');
    const probe = hkText(this, x0, y0, '가', 11, '#efe6d0').setAlpha(0); L.add(probe);
    const probeB = hkText(this, x0, y0, '가', 11, '#efe6d0', { bold: true }).setAlpha(0); L.add(probeB);
    const ctx = probe.context, cache = {}, lineH = probe.height + 5, fonts = [probe.style._font, probeB.style._font];
    ctx.save();
    const wOf = (ch, bold) => { const k = (bold ? 'b' : 'n') + ch; if (cache[k] === undefined) { ctx.font = fonts[bold ? 1 : 0]; cache[k] = ctx.measureText(ch).width; } return cache[k]; };   // 강조(굵은 글씨)는 굵은 글꼴로 잰다
    // 줄 나누기: 넘치면 마지막 띄어쓰기에서 (없으면 그 글자 앞에서)
    const lines = [[]];
    let w = 0, lastSp = -1;
    chars.forEach((c, gi) => {
      let cur = lines[lines.length - 1];
      if (c.ch === '\n') { lines.push([]); w = 0; lastSp = -1; return; }
      if (w + wOf(c.ch, !!c.c) > wrapW && cur.length) {
        if (lastSp >= 0) { const rest = cur.splice(lastSp); rest.shift(); lines.push(rest); w = rest.reduce((s, q) => s + wOf(q.ch, !!q.c), 0); }
        else { lines.push([]); w = 0; }
        cur = lines[lines.length - 1]; lastSp = -1;
      }
      if (c.ch === ' ' && !cur.length) return;   // 줄 첫머리 띄어쓰기는 버린다
      if (c.ch === ' ') lastSp = cur.length;
      cur.push(Object.assign({ gi }, c)); w += wOf(c.ch, !!c.c);
    });
    // 색이 같은 구간마다 글자 하나씩 (gi: 꾸밈을 뺀 글에서의 위치 → 한 글자씩 찍을 때 쓴다)
    this.talkRuns = [];
    lines.forEach((ln, li) => {
      let x = x0, k = 0;
      while (k < ln.length) {
        let e = k; while (e < ln.length && ln[e].c === ln[k].c && ln[e].gi === ln[k].gi + (e - k)) e++;
        const seg = ln.slice(k, e), str = seg.map(q => q.ch).join('');
        const tx = hkText(this, x, y0 + li * lineH, '', 11, seg[0].c || '#efe6d0', { bold: !!seg[0].c, glow: !!seg[0].c, glowColor: seg[0].c === '#ffd166' ? 'rgba(255,209,102,0.55)' : 'rgba(0,180,216,0.55)' });
        L.add(tx);
        this.talkRuns.push({ tx, str, start: seg[0].gi });
        x += seg.reduce((s, q) => s + wOf(q.ch, !!q.c), 0);
        k = e;
      }
    });
    ctx.restore();
    return probe;
  }
  // 한 글자씩 찍기: 꾸밈을 뺀 글의 앞 n 글자만 보이게
  talkReveal(n) {
    for (const r of this.talkRuns || []) if (r.tx.scene) r.tx.setText(r.str.slice(0, Math.max(0, Math.min(r.str.length, n - r.start))));
  }

  talkTick(dt) {
    if (!this.talkText || !this.talkText.scene) return;
    const full = this.talkFull || '';
    if (this.talkShown < full.length) {
      this.talkAcc += dt * 42;
      const n = Math.min(full.length, this.talkShown + Math.floor(this.talkAcc));
      if (n > this.talkShown) {
        this.talkAcc -= n - this.talkShown;
        if (Math.floor(n / 2) !== Math.floor(this.talkShown / 2) && full[n - 1] !== ' ') Sfx.play('talk');
        this.talkShown = n; this.talkReveal(n);
      }
    }
    const done = this.talkShown >= full.length;
    if (this.talkArrow) this.talkArrow.setAlpha(done ? .55 + Math.sin(this.time.now / 160) * .45 : 0).setY(this.talkArrow.y);
    // 초상은 말하는 동안 가끔 눈을 깜빡인다
    const f = this.talkFace;
    if (f && f.img.scene && (f.t -= dt) <= 0) {
      const blink = f.img.texture.key.endsWith(':open');
      f.img.setTexture(f.key + (blink ? ':blink' : ':open'));
      f.t = blink ? .12 : 1.6 + Math.random() * 2.4;
    }
  }
  talkNext() {
    const T = this.gs.talk;
    if (!T) return;
    if (this.talkShown < (this.talkFull || '').length) { this.talkShown = this.talkFull.length; this.talkReveal(this.talkShown); return; }
    Sfx.play('select');
    T.page++;
    if (T.page >= T.lines.length) { this.gs.toggleOverlay('talk'); return; }
    this.showTalk();
  }

  // ---------------- 아머까오 공중날기 (시내 정거장에서 F / ↑) ----------------
  //  들른 포켓몬센터라면 어느 지방이든. 지방별 세로 줄 — ←→ 지방 · ↑↓ 시내 · Enter 출발 (클릭도)
  showTaxi(sel = null) {
    this.clearOverlay();
    this.toastT = 0;
    const gs = this.gs, g = this.gOver, L = this.overlay.setVisible(true);
    g.fillStyle(0x05040a, .9); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(this.add.image(320, 170, 'glow').setBlendMode(ADD).setTint(0x4a6aff).setScale(9, 5).setAlpha(.14));
    L.add(hkText(this, 320, 22, '아머까오 공중날기', 18, HK.ivory, { bold: true, ls: 6, origin: .5, glow: true }));
    L.add(fadeLine(this, 320, 40, 320, .8));
    L.add(hkText(this, 320, 52, '들른 포켓몬센터라면 어느 지방이든 날아간다', 9.5, HK.dim, { origin: .5 }));
    const items = [], COLW = 118, X0 = 320 - COLW * 2;
    STAGES.forEach((st, ci) => {
      const x = X0 + ci * COLW, hubs = gs.unlockedHubs.filter(h => h.ci === ci);
      L.add(hkText(this, x, 82, `${ci + 1}. ${st.region}`, 10, hubs.length ? HK.gold : HK.faint, { bold: true, origin: .5 }));
      L.add(fadeLine(this, x, 96, 96, hubs.length ? .6 : .25));
      if (!hubs.length) L.add(hkText(this, x, 114, '— 아직 못 가 봤다 —', 8.5, HK.faint, { origin: .5 }));
      hubs.forEach((h, k) => items.push({ h, ci, x, y: 114 + k * 24, cur: ci === gs.stageIdx && gs.room && gs.room.id === h.roomId }));
    });
    if (sel === null) sel = Math.max(0, items.findIndex(it => it.cur));
    this.taxiItems = items; this.taxiSel = Math.min(sel, items.length - 1);
    items.forEach((it, i) => {
      const on = i === this.taxiSel;
      if (on) L.add(this.add.image(it.x, it.y, 'glow').setBlendMode(ADD).setTint(0x9ab0ff).setDisplaySize(118, 26).setAlpha(.4));
      const t = hkText(this, it.x, it.y, it.cur ? `${it.h.name} (지금 여기)` : it.h.name, 10, it.cur ? HK.faint : on ? HK.ivory : HK.dim, { bold: on, origin: .5 });
      L.add(t);
      if (on) L.add([fadeLine(this, it.x - t.width / 2 - 14, it.y, 18, .7), fadeLine(this, it.x + t.width / 2 + 14, it.y, 18, .7)]);
      const z = this.add.zone(it.x, it.y, COLW - 6, 22).setInteractive({ useHandCursor: !it.cur }); L.add(z);
      z.on('pointerover', () => { if (this.taxiSel !== i) this.showTaxi(i); });
      z.on('pointerdown', () => this.taxiPick(i));
    });
    // 아머까오 초상화
    const meta = this.registry.get('spriteMeta') || {};
    if (meta.corviknight && meta.corviknight.hasSprite) L.add([this.add.image(320, 262, roundPortrait(this, 'corviknight')), hiImage(this, 320, 262, 'gloss'), hiImage(this, 320, 262, 'slot3d-gold')]);
    L.add(hkText(this, 320, 298, '아머까오가 강철 날개를 펼친다…', 9, HK.dim, { origin: .5 }));
    L.add(hkText(this, 320, 336, '←→ 지방 · ↑↓ 시내 · Enter 출발   ·   Esc 닫기', 9, HK.faint, { origin: .5 }));
    glassButton(this, 566, 8, 64, 20, '✕  닫기', () => gs.toggleOverlay('taxi'), { size: 9, layer: L });
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'taxi';
  }
  taxiPick(i) {
    const it = this.taxiItems && this.taxiItems[i];
    if (!it || it.cur) { Sfx.play('select'); return; }
    this.gs.travelTo(it.h.ci, it.h.roomId);
  }
  // 방향키: ↑↓ 같은 지방 안에서, ←→ 옆 지방의 같은 높이(없으면 가까운 것)로
  taxiMove(e) {
    const items = this.taxiItems || [], cur = items[this.taxiSel];
    if (!cur) return;
    let next = -1;
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      const col = items.map((it, i) => ({ it, i })).filter(o => o.it.ci === cur.ci), k = col.findIndex(o => o.i === this.taxiSel);
      next = col[(k + (e.code === 'ArrowDown' ? 1 : -1) + col.length) % col.length].i;
    } else {
      const d = e.code === 'ArrowRight' ? 1 : -1;
      for (let ci = cur.ci + d; ci >= 0 && ci < STAGES.length && next < 0; ci += d) {
        const col = items.map((it, i) => ({ it, i })).filter(o => o.it.ci === ci);
        if (col.length) next = col.reduce((b, o) => Math.abs(o.it.y - cur.y) < Math.abs(b.it.y - cur.y) ? o : b).i;
      }
    }
    if (next >= 0 && next !== this.taxiSel) { Sfx.play('select'); this.showTaxi(next); }
  }

  // ---------------- 디버그 패널 (F3): 챕터 & 보스 셀렉트 ----------------
  //  1~5 챕터 탭 · 그 챕터의 입구·시내·중간 보스·지방 보스·히든 성소·기술머신·보물방 목록 → 고르면 그 방으로 순간이동
  //  정화한 보스는 R 로 '다시 싸우기' (관문을 다시 단다) · 아래 버튼: 성장 한 단계(F4) · 공중날기 전부 해금 · 파티 회복
  showDebug(ci = null, sel = 0) {
    this.clearOverlay();
    this.toastT = 0;
    const gs = this.gs, g = this.gOver, L = this.overlay.setVisible(true);
    if (ci === null) ci = this.dbgCi != null ? this.dbgCi : gs.stageIdx;
    this.dbgCi = ci;
    g.fillStyle(0x05040a, .93); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(hkText(this, 320, 18, '디버그 · 챕터 & 보스 셀렉트', 14, HK.gold, { bold: true, ls: 3, origin: .5, glow: true }));
    // 챕터 탭
    STAGES.forEach((st, i) => {
      const x = 320 + (i - 2) * 112, on = i === ci;
      const t = hkText(this, x, 42, `${i + 1}. ${st.short}`, 10, on ? HK.ivory : HK.dim, { bold: on, origin: .5 });
      L.add(t);
      if (on) L.add(fadeLine(this, x, 52, t.width + 24, .9));
      t.setInteractive({ useHandCursor: true }); t.on('pointerdown', () => { Sfx.play('select'); this.showDebug(i, 0); });
    });
    const lv = gs.worldOf(ci).level, TAG = { start: '입구', village: '시내', tm: '기술', treasure: '보물', ...ARENA_TAG };
    const ORDER = { start: 0, village: 1, mini: 2, boss: 3, sanctuary: 4, tm: 5, treasure: 6 };
    const rooms = lv.rooms.filter(r => r.type in ORDER).sort((a, b) => ORDER[a.type] - ORDER[b.type] || a.id - b.id);
    this.dbgRooms = rooms; this.dbgSel = Math.min(sel, rooms.length - 1);
    const COL = Math.ceil(rooms.length / 2);
    rooms.forEach((r, i) => {
      const x = i < COL ? 44 : 334, y = 68 + (i % COL) * 17, on = i === this.dbgSel, def = r.boss && BOSSES[r.boss];
      const arena = r.type in ARENA_TAG, done = arena && r.cleared;
      const name = def ? `${def.name}${def.title ? ' — ' + def.title : ''}` : r.type === 'village' ? (r.city || r.area) : r.area || '';
      if (on) L.add(this.add.image(x + 130, y + 7, 'glow').setBlendMode(ADD).setTint(0xffd27a).setDisplaySize(290, 18).setAlpha(.3));
      const tagCol = r.type === 'boss' ? '#ff8a8a' : r.type === 'mini' ? '#ffc08a' : r.type === 'sanctuary' ? '#d08aff' : r.type === 'village' ? '#8affb0' : '#9ad8ff';
      L.add(hkText(this, x, y, `[${TAG[r.type]}]`, 9, tagCol, { bold: true }));
      const t = hkText(this, x + 40, y, `${name}${done ? '  ✓정화' : ''}`, 9, on ? HK.ivory : done ? HK.faint : HK.dim, { bold: on });
      if (t.width > 236) t.setScale(236 / t.width, 1);
      L.add(t);
      const z = this.add.zone(x - 4, y - 2, 284, 17).setOrigin(0).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerover', () => { if (this.dbgSel !== i) this.showDebug(ci, i); });
      z.on('pointerdown', () => this.debugPick(i));
    });
    const by = 296, by2 = 318;
    glassButton(this, 50, by, 120, 20, '성장 한 단계  F4', () => { gs.toggleOverlay('debug'); gs.debugGrow(); }, { size: 9, layer: L });
    glassButton(this, 180, by, 120, 20, '공중날기 전부 해금', () => { gs.debugUnlockHubs(); Sfx.play('unlock'); }, { size: 9, layer: L });
    glassButton(this, 310, by, 120, 20, '파티 회복', () => { for (const m of gs.player.members) { m.hp = m.maxhp; m.alive = true; } Sfx.play('heal'); this.toast('[디버그] 파티 전원 회복'); }, { size: 9, layer: L });
    glassButton(this, 440, by, 150, 20, '📦 포켓몬 보관함 (교체)', () => { gs.overlay = 'box'; this.boxPick = null; this.boxModal = null; this.showBox(); }, { size: 9, ls: 0, layer: L });
    glassButton(this, 50, by2, 270, 20, '🔓 모든 스타팅 & 보스 캐릭터 전체 즉시 해금', () => { Save.debugUnlockAll(); Sfx.play('unlock'); this.toast('[디버그] 모든 포켓몬 해금 · 포켓몬센터 보관함·도감에서 고를 수 있다'); }, { size: 9, ls: 0, layer: L, primary: true });
    glassButton(this, 330, by2, 260, 20, '⚡ 현재 포켓몬 즉시 진화 / 메가진화 발동', () => { gs.toggleOverlay('debug'); gs.player.debugEvolve(); }, { size: 9, ls: 0, layer: L, primary: true });
    // 성능: FPS · 깨어 있는/잠든 적 · 풀에서 쉬는 이미지 수
    const awake = gs.enemies.filter(e => e.alive && !e.asleep).length, slept = gs.enemies.filter(e => e.asleep).length;
    const perf = hkText(this, 50, 274, '', 8.5, HK.faint); L.add(perf);
    const showPerf = () => perf.setText(`FPS ${Math.round(this.game.loop.actualFps)}  ·  적 ${awake} 활동 / ${slept} 잠듦(화면 밖)  ·  풀 이미지 ${gs.fx.pool.size}/${gs.fx.pool.made}`);
    showPerf();
    const perfT = this.time.addEvent({ delay: 500, loop: true, callback: () => { if (perf.scene) showPerf(); else perfT.remove(); } });
    L.add(hkText(this, 320, 348, `1~${STAGES.length} 챕터 · ↑↓←→ 고르기 · Enter 순간이동 · R 정화한 보스 다시 싸우기 · F3 · Esc 닫기`, 8.5, HK.faint, { origin: .5 }));
    glassButton(this, 566, 8, 64, 20, '✕  닫기', () => gs.toggleOverlay('debug'), { size: 9, layer: L });
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'debug';
  }
  debugPick(i) {
    const r = this.dbgRooms && this.dbgRooms[i];
    if (!r) return;
    const def = r.boss && BOSSES[r.boss];
    this.gs.warpToRoom(this.dbgCi, r.id, `[디버그] ${STAGES[this.dbgCi].short} · ${def ? def.name : ROOM_NAME[r.type]}`);
  }

  // ---------------- 테스트룸 패널 (T · F3 · HUD 「테스트」 · 터치 「테스트」 버튼) ----------------
  //  [포켓몬 · 진화] 보관함 카드를 고르고 아래 모습 버튼(1단 · 2단 · 3단 · 메가/폼체인지/유대변화/각성)을 누르면 고른 자리에 그 모습으로 바로 출전
  //  [보스 대결] 지방별 보스 카드 → 한 번 더 누르거나 「대결 시작」 → 그 보스의 원래 아레나로 다시 깔고 바로 보스전
  //  위 오른쪽 도구(샌드백 · 무적 · 쿨타임 0 · 파티 회복)는 게임에 바로 반영된다 · msg: 아래 줄에 잠깐 띄울 알림
  showTest(tab = this.testTab || 'mon', msg = '') {
    this.clearOverlay();
    this.toastT = 0;
    const gs = this.gs, p = gs.player, g = this.gOver, L = this.overlay.setVisible(true), touch = this.touchLayout;
    this.testTab = tab;
    g.fillStyle(0x05040a, .94); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(hkText(this, 16, 7, '테스트룸', 13, HK.gold, { bold: true, ls: 3, glow: true }));
    L.add(hkText(this, 100, 11, gs.testReal ? `실제 맵 워프 중 · ${STAGES[gs.stageIdx].short}` : '저장 · 도감에 남지 않는 연습 공간', 8, gs.testReal ? '#8ad8ff' : HK.faint));
    glassButton(this, 566, 8, 64, 20, '✕  닫기', () => gs.toggleOverlay('test'), { size: 9, layer: L });
    TEST_TABS.reduce((x, [id, label]) => {
      const on = id === tab, t = hkText(this, x, 32, label, 10, on ? HK.ivory : HK.dim, { bold: true });
      L.add(t);
      if (on) L.add(fadeLine(this, x + t.width / 2, 48, t.width + 26, .9));
      const z = this.add.zone(x - 4, 28, t.width + 8, 22).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.testSetTab(id));
      L.add(z);
      return x + t.width + 28;
    }, 16);
    // 바로 반영되는 도구 (켜져 있으면 금빛)
    const tools = [
      ['샌드백', !!gs.dummy, () => { const had = !!gs.dummy, on = gs.testDummy(); return had ? '샌드백을 치웠어요' : on ? '샌드백을 놓았어요 — 맞히면 오른쪽 위에 5초 피해 · 초당 피해' : '보스전 중에는 샌드백을 놓을 수 없어요'; }],
      ['무적', gs.testGod, () => { gs.testGod = !gs.testGod; return gs.testGod ? '무적 — 보스 패턴을 맞아도 피해가 없어요' : '무적을 껐어요'; }],
      ['쿨타임 0', gs.testNoCd, () => { gs.testNoCd = !gs.testNoCd; return gs.testNoCd ? '쿨타임 없음 — 기술 · Z기술을 바로 다시 쓸 수 있어요' : '쿨타임을 되돌렸어요'; }],
      ['파티 회복', null, () => { gs.testHeal(true); return '파티 전원을 회복했어요'; }]
    ];
    tools.forEach(([label, on, fn], i) => glassButton(this, 296 + i * 66, 8, 62, 18, on == null ? label : `${label} ${on ? 'ON' : 'OFF'}`, () => { Sfx.play('select'); this.showTest(this.testTab, fn()); }, { size: 8, ls: 0, layer: L, primary: !!on }));
    const hint = tab === 'mon'
      ? (touch ? '카드를 고르고 아래 모습 버튼을 누르면 그 자리에 바로 출전 · 카드를 한 번 더 누르면 1단으로' : '←→↑↓ 카드 · Q/E 분류 · 0~9 세대 · Z X C V B 모습 · A S D 자리 · Enter 1단으로 · Tab 다음 탭 · T · Esc 닫기')
      : tab === 'boss' ? (touch ? '보스를 고르고 한 번 더 누르거나 「보스방 워프」 · 실제 지방 맵의 보스방에서 등장 연출부터 싸운다' : '←→↑↓ 보스 · Enter 보스방 워프 · A 허브 아레나 · H 보스 체력 50% · Tab 다음 탭 · T · Esc 닫기')
      : tab === 'land' ? (touch ? '길목 · 정문 앞 버튼을 누르면 실제 지방 맵 그 자리로 · 정문 앞에서 F(조사)로 출입문 포털 확인' : '↑↓ 랜드마크 · ← → 길목 / 정문 · Enter 워프 · 1~7 바로 · Tab 다음 탭 · T · Esc 닫기')
      : (touch ? '⚡ 버튼은 지금 보스 지방의 기대 빌드를 한 번에 · 카드를 누르면 실전과 같은 포켓몬 지정 창 · 위에서 분류 · 등급 · 적용 단계' : '←→↑↓ 카드 · Enter 적용 · Q/E 분류 · G 등급 · 1~4 단계 · PgUp/PgDn 쪽 · P 권장 스펙 · R 초기화 · F1 · Esc 닫기');
    L.add(hkText(this, 320, 351, msg || hint, 8, msg ? HK.gold : HK.faint, { origin: .5 }));
    if (tab === 'mon') this.testMonTab(L); else if (tab === 'boss') this.testBossTab(L); else if (tab === 'land') this.testLandTab(L); else this.testCardTab(L);
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'test';
  }
  // 포켓몬 · 진화 탭: 보관함 패널 + 아래 자리 3칸 · 모습 버튼
  testMonTab(L) {
    const p = this.gs.player;
    if (this.testSlot == null || this.testSlot > p.members.length) this.testSlot = p.idx;
    this.testFocus = SPECIES[this.testFocus] ? this.testFocus : p.m.key;
    const bar = this.add.container(0, 0); L.add(bar);
    const drawBar = () => {
      bar.removeAll(true);
      const key = this.testFocus, sp = SPECIES[key], m = p.members.find(q => q.key === key);
      bar.add(fadeLine(this, 320, 279, 600, .35));
      bar.add(hkText(this, 24, 308, '자리', 9, HK.dim, { bold: true, origin: .5 }));
      [0, 1, 2].forEach(i => {
        const mm = p.members[i], sx = 60 + i * 40, sy = 306, sel = i === this.testSlot;
        if (sel) bar.add(this.add.image(sx, sy, 'glow').setBlendMode(ADD).setTint(0xffd890).setScale(.8).setAlpha(.45));
        if (mm) bar.add(this.add.image(sx, sy, roundPortrait(this, p.portraitKey(mm))).setScale(.65));
        bar.add(hiImage(this, sx, sy, 'gloss').setScale(.65 / RES));
        bar.add(hiImage(this, sx, sy, sel ? 'slot3d-gold' : 'slot3d').setScale(.65 / RES).setAlpha(mm || sel ? 1 : .4));
        if (!this.touchLayout) bar.add(hkText(this, sx - 11, sy - 13, 'ASD'[i], 7.5, sel ? HK.gold : HK.faint, { bold: true, origin: .5 }));
        if (i === p.idx) bar.add(hkText(this, sx, sy + 18, '출전', 7, HK.gold, { origin: .5 }));
        const z = this.add.zone(sx, sy, 36, 36).setInteractive({ useHandCursor: true });
        z.on('pointerdown', () => this.testSetSlot(i));
        bar.add(z);
      });
      const forms = this.testForms(key), x0 = 186, bw = Math.min(104, Math.floor(444 / forms.length) - 4);
      bar.add(hkText(this, x0, 284, `${sp.evo[sp.evo.length - 1].name} — 누르면 ${this.testSlot + 1}번 자리에 그 모습으로 바로 출전`, 8, HK.dim));
      forms.forEach((f, i) => {
        const bx = x0 + i * (bw + 4), on = !!m && (f.mega >= 0 ? m.mega && (m.megaPick || 0) === f.mega : !m.mega && m.tier === f.tier);
        const label = this.touchLayout || !'ZXCVB'[i] ? f.label : `${'ZXCVB'[i]}  ${f.label}`;   // PC 는 앞에 단축키
        const b = glassButton(this, bx, 298, bw, 24, label, () => this.testPick(key, f.tier, f.mega), { size: 8.5, ls: 0, layer: bar, primary: on });
        if (b.objs[1].width > bw - 8) b.objs[1].setScale((bw - 8) / b.objs[1].width, 1);
        const T = TIERS[f.mega >= 0 ? 3 : f.tier];
        bar.add(hkText(this, bx + bw / 2, 326, `${f.tag || T.name} · 공격 ×${T.atk} · 체력 ×${T.hp}`, 6.5, HK.faint, { origin: [.5, 0] }));
      });
    };
    this.testPanel = new RosterPanel(this, {
      layer: L, x: 16, y: 58, h: 214, infoX: 392, infoW: 234, focus: this.testFocus, tab: this.testRTab, gen: this.testGen,
      picked: k => p.members.findIndex(m => m.key === k),
      onToggle: k => this.testPick(k, 0),   // 카드를 한 번 더 누르거나 Enter: 1단으로
      onFocus: k => { this.testFocus = k; this.testRTab = this.testPanel.tab; this.testGen = this.testPanel.gen; drawBar(); }
    });
    drawBar();
  }
  // 보스 대결 탭: 지방별 보스 카드 + 고른 보스 정보 · 대결 시작 · 이어 싸우기 · 체력 50% · 그만두기
  testBossTab(L) {
    const gs = this.gs, rows = STAGES.map(() => []);
    for (const k of Object.keys(BOSSES)) rows[bossHome(k).ci].push(k);
    this.testBossRows = rows; this.testBossList = rows.flat();
    if (!BOSSES[this.testBossKey]) this.testBossKey = this.testBossList[0];
    rows.forEach((keys, ci) => {
      const y = 72 + ci * 32.5;   // 6지방이 아래 정보 줄(266~)과 겹치지 않게
      L.add(hkText(this, 16, y, STAGES[ci].short, 10, HK.dim, { bold: true, origin: [0, .5] }));
      keys.forEach((k, i) => {
        const def = BOSSES[k], x = 70 + i * 112, on = k === this.testBossKey, [tag, col] = BOSS_TIER[def.tier];
        if (on) L.add(this.add.image(x + 40, y, 'glow').setBlendMode(ADD).setTint(0xffd27a).setDisplaySize(118, 36).setAlpha(.3));
        L.add(this.add.image(x, y, roundPortrait(this, def.sprite || k)).setScale(.6));
        L.add(hiImage(this, x, y, 'gloss').setScale(.6 / RES));
        L.add(hiImage(this, x, y, on ? 'slot3d-gold' : 'slot3d').setScale(.6 / RES).setAlpha(on ? 1 : .6));
        const nm = hkText(this, x + 17, y - 9, this.testBossName(k), 9, on ? HK.ivory : HK.dim, { bold: on });
        if (nm.width > 86) nm.setScale(86 / nm.width, 1);
        L.add(nm);
        L.add(hkText(this, x + 17, y + 3, tag, 7.5, col));
        const z = this.add.zone(x - 16, y - 17, 110, 34).setOrigin(0).setInteractive({ useHandCursor: true });
        z.on('pointerdown', () => { if (k === this.testBossKey) this.testFight(); else this.testSelBoss(k); });
        L.add(z);
      });
    });
    // 고른 보스 정보
    const k = this.testBossKey, def = BOSSES[k], home = bossHome(k), st = STAGES[home.ci];
    L.add(fadeLine(this, 320, 266, 600, .35));
    L.add(hkText(this, 18, 274, `${this.testBossName(k)}${def.title ? '  —  ' + def.title : ''}`, 11, HK.ivory, { bold: true }));
    const real = gs.testBossTarget(k);
    L.add(hkText(this, 18, 291, `${st.short} · ${st.areas[home.ai].name} · ${real ? '실제 보스방 (지형 · 배경 · 조명 · 기믹 그대로)' : '실제 보스방 없음 → 허브 아레나'}`, 8, real ? '#8ad8ff' : HK.dim));
    let tx = 18;
    for (const t of def.types) tx += typePill(this, L, tx, 306, t, 8) + 4;
    const BS = bossSpec(k);   // 📊 챕터별 고정 스펙 (data/balance.js)
    L.add(fitText(hkText(this, tx + 4, 306, `체력 ${Math.round(def.hp * BS.hp)} (×${BS.hp}) · 공격 ${Math.round(def.dmg * BS.atk)} (×${BS.atk})${BS.shot > 1 ? ` · 탄속 ×${BS.shot}` : ''} · 권장 카드 점수 ${recommendedCardScore(k)}`, 8, HK.dim), 392 - tx));
    const notes = [];
    if (def.megaName || def.rage) notes.push(`체력 50%에서 ${def.megaName ? def.megaName + '(으)로' : '폭주'}`);
    if (def.pair) notes.push(`${BOSSES[def.pair].name}와(과) 함께`);
    if (def.trainer) notes.push(def.trainer === 'red' ? '레드가 지시' : '난천이 지시');
    if (def.then) notes.push(`실제 보스방: ${def.name} → ${BOSSES[def.then].name}`);
    if (real && real.skip) notes.push(`${BOSSES[real.arena].name}은(는) 등장 뒤 바로 정화되고 실제 전환 연출로 이어진다`);
    if (notes.length) L.add(hkText(this, 18, 322, notes.join('  ·  '), 8, '#8ad8ff', { style: { wordWrap: { width: 360, useAdvancedWrap: true } } }));
    const fighting = !!(gs.bosses && gs.bosses.some(b => b.alive));
    glassButton(this, 400, 272, 112, 26, real ? '🗺️  보스방 워프' : '⚔  허브에서 대결', () => this.testFight(), { size: 10, ls: 0, bold: true, layer: L, primary: true });
    glassButton(this, 518, 272, 112, 26, '🏟️ 허브 아레나에서', () => this.testHubFight(), { size: 8.5, ls: 0, layer: L });   // 맵 없이 패턴만 (그 보스의 원래 타일 · 크기)
    const hb = glassButton(this, 400, 304, 112, 22, '보스 체력 50%', () => this.testHalf(), { size: 8.5, ls: 0, layer: L });
    glassButton(this, 518, 304, 112, 22, '🏠 테스트룸 허브', () => { Sfx.play('select'); gs.testHub(); }, { size: 8.5, ls: 0, layer: L });
    hb.setEnabled(fighting);
  }
  // 그 포켓몬이 될 수 있는 모습: 1단 · 2단 · 3단 + 메가(폼체인지 · 유대변화) 또는 각성
  testForms(key) {
    const sp = SPECIES[key], out = sp.evo.map((f, t) => ({ label: `${TIERS[t].name} ${f.name}`, tier: t, mega: -1 }));
    if (sp.megas.length) sp.megas.forEach((mg, i) => out.push({ label: mg.name, tier: 2, mega: i, tag: mg.item ? '폼체인지' : mg.bond ? '유대변화' : '메가' }));
    else out.push({ label: sp.mega.name, tier: 2, mega: 0, tag: '각성' });
    return out;
  }
  testBossName(k) { const d = BOSSES[k]; return d.trainer === 'red' ? `${d.name} (레드)` : d.name; }
  testSetTab(id) {
    if (this.testTab === id) return;
    if (this.testPanel) { this.testRTab = this.testPanel.tab; this.testGen = this.testPanel.gen; }
    Sfx.play('select'); this.showTest(id);
  }
  testSetSlot(i) { this.testSlot = Math.min(i, this.gs.player.members.length); Sfx.play('select'); this.testRTab = this.testPanel && this.testPanel.tab; this.testGen = this.testPanel && this.testPanel.gen; this.showTest('mon'); }
  testSelBoss(k) { this.testBossKey = k; Sfx.play('select'); this.showTest('boss'); }
  // 모습 고르기 → 패널을 닫고 (멈춘 게임을 풀고) 고른 자리에 그 모습으로 출전
  testPick(key, tier, mega = -1) {
    const gs = this.gs;
    this.testFocus = key;
    if (this.testPanel) { this.testRTab = this.testPanel.tab; this.testGen = this.testPanel.gen; }
    const slot = this.testSlot ?? gs.player.idx;
    if (mega >= 0 && multiMega(SPECIES[key])) { gs.openMegaPick({ key, sel: mega, mode: 'test', slot }); return; }   // 🧬 X · Y 폼: 비교 창에서 확정 (scenes/MegaPicker.js)
    gs.toggleOverlay('test');
    gs.testForm(slot, key, tier, mega);
    this.testSlot = gs.player.idx;   // 다음에 열면 지금 출전 중인 자리부터
  }
  testFight() { if (!this.testBossKey) return; Sfx.play('swap'); this.gs.testWarpBoss(this.testBossKey); }   // 실제 지방 맵의 보스방으로 (없으면 허브 아레나)
  testHubFight() { if (!this.testBossKey) return; Sfx.play('swap'); this.gs.testBoss(this.testBossKey); }

  // ---------------- 🗺️ 주요 랜드마크 입구 & 길목 바로가기 (실제 지방 맵 · 고정 시드) ----------------
  testLandTab(L) {
    const gs = this.gs, sel = this.testLand || (this.testLand = { i: 0, part: 'gate' });
    TEST_LANDMARKS.forEach((lm, i) => {
      const y = 58 + i * 35, ci = landmarkCi(lm), on = i === sel.i, here = gs.testReal && gs.stageIdx === ci;
      const g = this.add.graphics(); L.add(g);
      glassPanel(g, 16, y, 608, 31, { r: 7, border: on ? HK.goldN : HK.ivoryN, borderAlpha: on ? .6 : .14, alpha: on ? .85 : .6 });
      if (on) L.add(this.add.image(160, y + 15, 'glow').setBlendMode(ADD).setTint(0xffd27a).setDisplaySize(300, 30).setAlpha(.18));
      L.add(hkText(this, 30, y + 15, String(i + 1), 11, on ? HK.gold : HK.faint, { bold: true, origin: .5 }));
      L.add(hkText(this, 44, y + 4, lm.name, 10.5, on ? HK.ivory : HK.dim, { bold: true }));
      L.add(fitText(hkText(this, 44, y + 18, `${ci >= 0 ? STAGES[ci].short + ' · ' : ''}${lm.desc}${here ? ' · 지금 이 지방' : ''}`, 7.5, here ? '#8ad8ff' : HK.faint), 340));
      const z = this.add.zone(16, y, 384, 31).setOrigin(0).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerdown', () => { if (this.testLand.i === i) this.testLandGo(i, this.testLand.part); else { this.testLand = { i, part: this.testLand.part }; Sfx.play('select'); this.showTest('land'); } });
      [['path', '🚶 진입로 길목'], ['gate', '🏛️ 정문 앞']].forEach(([part, label], k) => glassButton(this, 404 + k * 110, y + 6, 104, 19, label, () => this.testLandGo(i, part), { size: 8.5, ls: 0, layer: L, primary: on && sel.part === part }));
    });
    L.add(hkText(this, 320, 309, '정문 앞에서 F(조사) · ↑ 로 들어가면 실제 출입문 포털 · 수문장 대사가 그대로 작동 · 지방 맵은 고정 시드라 늘 같은 지형', 7.5, HK.dim, { origin: .5 }));
  }
  testLandGo(i, part) { this.testLand = { i, part }; Sfx.play('swap'); this.gs.testWarpLandmark(i, part); }
  testLandKey(e) {
    const s = this.testLand || (this.testLand = { i: 0, part: 'gate' }), n = TEST_LANDMARKS.length, d = /^(Digit|Numpad)[1-9]$/.test(e.code) ? +e.code.slice(-1) : 0;
    if (d && d <= n) { this.testLandGo(d - 1, s.part); return; }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { s.i = (s.i + (e.code === 'ArrowDown' ? 1 : -1) + n) % n; Sfx.play('select'); this.showTest('land'); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { s.part = s.part === 'gate' ? 'path' : 'gate'; Sfx.play('select'); this.showTest('land'); }
    else if (e.code === 'Enter' || e.code === 'Space') this.testLandGo(s.i, s.part);
  }

  // ---------------- 🃏 올카드 샌드박스: 모든 기술머신 카드를 분류 · 등급별로 · 누르면 실전과 같은 포켓몬 지정 창 ----------------
  //  위: 분류(액티브 기술 · 기술 강화 · 차징 · 대시 진화 · 특성 · 숙련) · 등급 · 적용 단계(명함 · +1강 · +2강 · +3강 ★초월)
  //  가운데: 3열 × 7줄 카드 (보유 단계는 지금 출전 중인 포켓몬 기준) · 아래: 설명 · 쪽 넘기기 · 적용된 카드 전체 초기화
  testCardTab(L) {
    const gs = this.gs, p = gs.player, S = this.sb || (this.sb = { group: 'all', grade: 'all', lv: 0, page: 0, sel: 0 });
    const all = sandboxCards(p), list = all.filter(c => (S.group === 'all' || c.group === S.group) && (S.grade === 'all' || c.grade === S.grade));
    const pages = Math.max(1, Math.ceil(list.length / SB_PER));
    S.sel = Phaser.Math.Clamp(S.sel, 0, Math.max(0, list.length - 1)); S.page = Math.floor(S.sel / SB_PER);
    this.sbList = list; this.sbPages = pages;
    // ⓪ ⚡ 지금 보스의 권장 카드 스펙 자동 장착 (그 지방 기대 빌드 · data/balance.js)
    const T = gs.testPresetTarget(), sc = cardScore(p), low = sc < T.rec * WARN_RATIO;
    glassButton(this, 16, 52, 318, 21, '[ ⚡ 현재 보스 권장 카드 스펙 자동 장착 (Auto-Preset) ]', () => this.testPreset(), { size: 8.5, ls: 0, bold: true, layer: L, primary: true });
    L.add(fitText(hkText(this, 342, 62.5, `${STAGES[T.ci].short}${T.key ? ' · ' + this.testBossName(T.key) : ''} 기준  ·  권장 카드 점수 ${T.rec}  ·  지금 ${sc}${low ? '  ⚠️ 전력 부족' : ''}`, 8, low ? '#ff7a6a' : '#8ad8ff', { bold: true, origin: [0, .5] }), 282));
    // ① 분류
    SANDBOX_GROUPS.reduce((x, [id, name]) => {
      const n = id === 'all' ? all.length : all.filter(c => c.group === id).length;
      return x + this.sbChip(L, x, 78, `${name} ${n}`, S.group === id, HK.goldN, () => { S.group = id; S.sel = 0; Sfx.play('select'); this.showTest('cards'); }) + 4;
    }, 16);
    // ② 등급 · 적용 단계
    [['all', '전 등급'], ...GRADES.map(g => [g, g])].reduce((x, [id, name]) => x + this.sbChip(L, x, 98, name, S.grade === id, id === 'all' ? HK.goldN : GRADE_STYLE[id].glow, () => { S.grade = id; S.sel = 0; Sfx.play('select'); this.showTest('cards'); }) + 4, 16);
    L.add(hkText(this, 366, 106, '적용 단계', 8, HK.dim, { bold: true, origin: [1, .5] }));
    SANDBOX_LV.reduce((x, name, lv) => { const w = lv === 3 ? 78 : 50; glassButton(this, x, 98, w, 17, name, () => { S.lv = lv; Sfx.play('select'); this.showTest('cards'); }, { size: 8, ls: 0, layer: L, primary: S.lv === lv, bold: S.lv === lv }); return x + w + 4; }, 372);
    // ③ 카드
    const desc = hkText(this, 16, 304, '', 7.5, HK.dim, { style: { wordWrap: { width: 380, useAdvancedWrap: true } } });
    const showDesc = c => desc.setText(c ? `${c.name}  —  ${c.desc}` : '조건에 맞는 카드가 없어요').setColor(c ? HK.ivory : HK.faint);
    const cells = [];
    for (let k = 0; k < SB_PER; k++) {
      const idx = S.page * SB_PER + k, card = list[idx];
      if (!card) break;
      const x = 16 + (k % 3) * 204, y = 120 + Math.floor(k / 3) * 29, on = idx === S.sel, st = GRADE_STYLE[card.grade] || GRADE_STYLE.커먼;
      const g = this.add.graphics(); L.add(g);
      const draw = hot => { g.clear(); glassPanel(g, x, y, 200, 27, { r: 5, fill: hot ? 0x1e1a30 : 0x0d0c16, border: st.glow, borderAlpha: hot ? .95 : .3, alpha: .88 }); g.fillStyle(st.glow, hot ? 1 : .75); g.fillRect(x + 2, y + 4, 2.5, 19); };
      draw(on); cells.push(draw);
      const sid = card.kind === 'move' ? card.id : card.skill;
      if (sid && SKILLS[sid]) L.add(this.add.image(x + 17, y + 13.5, skillIcon(this, sid)).setDisplaySize(20, 20));
      else { const d = this.add.graphics(); d.fillStyle(0x000000, .5); d.fillCircle(x + 17, y + 14.5, 8); d.fillStyle(typeColor(card.type), 1); d.fillCircle(x + 17, y + 13.5, 7.5); d.fillStyle(0xffffff, .35); d.fillCircle(x + 15, y + 11, 2.6); L.add(d); L.add(hkText(this, x + 17, y + 13.5, card.kind === 'mastery' ? '✦' : card.group === 'charge' ? '⚡' : card.group === 'dash' ? '➤' : '◆', 8, '#ffffff', { bold: true, origin: .5 })); }
      L.add(fitText(hkText(this, x + 31, y + 3, card.name, 8.5, on ? HK.gold : HK.ivory, { bold: true }), card.kind === 'up' || heldLv(p.m, card) >= 0 ? 118 : 160));
      L.add(fitText(hkText(this, x + 31, y + 15.5, `${card.grade} · ${card.kind === 'boost' ? `${card.slot.toUpperCase()} 자리 스킬 강화` : card.cat}${card.kind === 'perk' && card.max > 1 ? ` · 최대 ${lvTag(Math.min(CARD_MAX_LV, card.max - 1))}` : ''}`, 6.5, '#' + st.glow.toString(16).padStart(6, '0')), 160));
      const lv = heldLv(p.m, card), owned = lv >= 0 || (card.kind === 'up' && p.m.ups.has(card.id));
      if (owned) L.add(hkText(this, x + 196, y + 4, lv >= 0 ? `보유 ${lvTag(lv)}` : '보유', 7, HK.gold, { bold: true, origin: [1, 0] }));
      const z = this.add.zone(x, y, 200, 27).setOrigin(0).setInteractive({ useHandCursor: true }); L.add(z);
      z.on('pointerover', () => { showDesc(card); draw(true); });
      z.on('pointerout', () => { showDesc(list[S.sel]); draw(idx === S.sel); });
      z.on('pointerdown', () => { S.sel = idx; this.testCardPick(card); });
    }
    L.add(desc); showDesc(list[S.sel]);
    // ④ 쪽 · 초기화
    glassButton(this, 404, 304, 22, 20, '◀', () => this.testCardPage(-1), { size: 9, ls: 0, layer: L }).setEnabled(S.page > 0);
    L.add(hkText(this, 445, 314, `${S.page + 1} / ${pages}`, 8.5, HK.dim, { origin: .5 }));
    glassButton(this, 464, 304, 22, 20, '▶', () => this.testCardPage(1), { size: 9, ls: 0, layer: L }).setEnabled(S.page < pages - 1);
    glassButton(this, 492, 304, 132, 20, '🔄 적용된 카드 전체 초기화', () => this.testCardReset(), { size: 8, ls: 0, layer: L });
    L.add(hkText(this, 624, 334, `보유 단계 · 스킬 강화 카드는 출전 중인 ${p.formName(p.m)} 기준`, 7, HK.faint, { origin: [1, .5] }));
  }
  // 작은 알약 버튼 (분류 · 등급) — 너비를 돌려준다
  sbChip(L, x, y, label, on, col, onClick) {
    const t = hkText(this, 0, y + 8.5, label, 8, on ? HK.ivory : HK.dim, { bold: on, origin: [0, .5] }), w = Math.round(t.width) + 16;
    const g = this.add.graphics();
    g.fillStyle(on ? 0x221e34 : 0x0f0d18, .9); g.fillRoundedRect(x, y, w, 17, 8.5);
    g.lineStyle(1, col, on ? .9 : .28); g.strokeRoundedRect(x + .5, y + .5, w - 1, 16, 8);
    if (on) { g.fillStyle(col, 1); g.fillCircle(x + 6, y + 8.5, 2); }
    t.setX(x + (on ? 10 : 8));
    const z = this.add.zone(x, y, w, 17).setOrigin(0).setInteractive({ useHandCursor: true });
    z.on('pointerdown', onClick);
    L.add([g, t, z]);
    return w;
  }
  testCardPick(card) { if (!card) return; Sfx.play('select'); this.gs.testCardSandbox(card, (this.sb && this.sb.lv) || 0); }
  // ⚡ 권장 카드 스펙 자동 장착: 지금 카드를 지우고 그 지방 기대 빌드로 (GameScene.testGearPreset)
  testPreset() {
    const r = this.gs.testGearPreset();
    if (!r) return;
    this.showTest('cards', `⚡ ${r.name} 권장 스펙 장착 — 카드 ${r.cards}장 · 카드 점수 ${r.score} (권장 ${r.bossRec}) · ★초월 ${r.max3}장 · 유대의 불꽃 Lv.${r.bond} · 파티 회복`);
  }
  testCardPage(d) { const S = this.sb; if (!S) return; const pg = Phaser.Math.Clamp(S.page + d, 0, (this.sbPages || 1) - 1); if (pg === S.page) return; S.sel = pg * SB_PER; Sfx.play('select'); this.showTest('cards'); }
  testCardReset() { this.gs.testResetCards(); this.showTest('cards', '🔄 파티 모두 기술머신 카드 효과를 지우고 지금 모습의 기본 기술로 되돌렸어요'); }
  testCardKey(e) {
    const S = this.sb, list = this.sbList || [];
    if (!S) return;
    const d = /^(Digit|Numpad)[1-4]$/.test(e.code) ? +e.code.slice(-1) : 0, mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.code];
    if (d) { S.lv = d - 1; Sfx.play('select'); this.showTest('cards'); }
    else if (mv) { const n = Phaser.Math.Clamp(S.sel + mv, 0, Math.max(0, list.length - 1)); if (n !== S.sel) { S.sel = n; Sfx.play('select'); this.showTest('cards'); } }
    else if (e.code === 'Enter' || e.code === 'Space') this.testCardPick(list[S.sel]);
    else if (e.code === 'KeyQ' || e.code === 'KeyE') { const ids = SANDBOX_GROUPS.map(g => g[0]); S.group = ids[(ids.indexOf(S.group) + (e.code === 'KeyE' ? 1 : -1) + ids.length) % ids.length]; S.sel = 0; Sfx.play('select'); this.showTest('cards'); }
    else if (e.code === 'KeyG') { const ids = ['all', ...GRADES]; S.grade = ids[(ids.indexOf(S.grade) + 1) % ids.length]; S.sel = 0; Sfx.play('select'); this.showTest('cards'); }
    else if (e.code === 'PageUp' || e.code === 'PageDown') this.testCardPage(e.code === 'PageDown' ? 1 : -1);
    else if (e.code === 'KeyR') this.testCardReset();
    else if (e.code === 'KeyP') this.testPreset();
  }

  // ---------------- 퀵 디버그 바 (테스트 모드 — 허브 · 워프한 보스방 · 랜드마크 어디서든 오른쪽 위, 반투명) ----------------
  //  🏠 허브 · 🗺️ 다른 보스방(드롭다운) · 🃏 카드 / 🐾 포켓몬 · ❤️ 완충 · 🛡️ 무적 — 창이 열려 있거나 이야기 연출 중엔 숨는다
  buildDebugBar() {
    const gs = this.gs, c = this.add.container(0, 0).setDepth(26), X = 446, Y = 52, BW = 60, BH = 16, GAP = 2;
    const bg = this.add.graphics(); glassPanel(bg, X - 4, Y - 4, BW * 3 + GAP * 2 + 8, BH * 3 + GAP * 2 + 8, { r: 6, alpha: .42, borderAlpha: .16 }); c.add(bg);
    // 🎚️ 셋째 줄: 난이도 [◀] 🔥 HARD [▶] — 바꾸는 즉시 지금 보스 · 엘리트에 적용
    const dy = Y + 2 * (BH + GAP);
    for (const [dir, x] of [[-1, X], [1, X + BW * 3 + GAP * 2 - 22]]) glassButton(this, x, dy, 22, BH, dir < 0 ? '◀' : '▶', () => { if (gs.overlay || gs.transitioning || gs.over) return; Sfx.play('select'); stepDifficulty(dir, gs); }, { size: 7.5, ls: 0, layer: c });
    this.dbgDiffT = hkText(this, X + (BW * 3 + GAP * 2) / 2, dy + BH / 2, '', 7.5, '#ffb070', { origin: .5, bold: true }); c.add(this.dbgDiffT);
    const defs = [
      ['🏠 허브', () => { this.closeBossDrop(); gs.testHub(); }],
      ['🗺️ 보스방 ▾', () => this.toggleBossDrop()],
      ['🃏 카드', () => { this.closeBossDrop(); gs.openTestTab('cards'); }],
      ['🐾 포켓몬', () => { this.closeBossDrop(); gs.openTestTab('mon'); }],
      ['❤️ 완충', () => { gs.testFull(); this.toast('❤️ 체력 · 상처약 · 쿨타임을 모두 채웠다'); }],
      ['🛡️ 무적 OFF', () => { gs.testGod = !gs.testGod; this.toast(gs.testGod ? '🛡️ 무적 ON — 어떤 공격에도 피해가 없다' : '🛡️ 무적 OFF'); }]
    ];
    this.dbgGodOpt = { size: 7.5, ls: 0, layer: c };   // 무적이 켜지면 금빛 (glassButton 이 그릴 때마다 primary 를 읽는다)
    this.dbgBtns = defs.map(([label, fn], i) => glassButton(this, X + (i % 3) * (BW + GAP), Y + Math.floor(i / 3) * (BH + GAP), BW, BH, label, () => { if (gs.overlay || gs.transitioning || gs.over) return; Sfx.play('select'); fn(); }, i === 5 ? this.dbgGodOpt : { size: 7.5, ls: 0, layer: c }));
    this.dbgBar = c; this.dbgGod = null; this.dbgDrop = null;
  }
  updateDebugBar() {
    const gs = this.gs, show = !gs.overlay && !gs.cinema && !gs.over;
    this.dbgBar.setVisible(show);
    if (this.dbgDiffT) { const d = diff(); this.dbgDiffT.setText(`난이도 ${d.icon} ${d.en}`).setColor(d.hex); }
    if (!show) this.closeBossDrop();
    if (this.dbgGod !== gs.testGod) { this.dbgGod = gs.testGod; const b = this.dbgBtns[5]; b.setLabel(gs.testGod ? '🛡️ 무적 ON' : '🛡️ 무적 OFF'); this.dbgGodOpt.primary = gs.testGod; b.draw(); }
  }
  // 🗺️ 다른 보스방으로 바로 이동: 지방 ◀ ▶ · 그 지방의 보스방 목록 (실제 보스방이 있는 보스만)
  toggleBossDrop() { if (this.dbgDrop) this.closeBossDrop(); else { this.dropCi = this.dropCi ?? (this.gs.testReal ? this.gs.stageIdx : 0); this.drawBossDrop(); } }
  closeBossDrop() { if (this.dbgDrop) { this.dbgDrop.destroy(true); this.dbgDrop = null; } }
  drawBossDrop() {
    const gs = this.gs, rows = STAGES.map(() => []);
    for (const k of Object.keys(BOSSES)) if (gs.testBossTarget(k)) rows[bossHome(k).ci].push(k);
    const has = rows.map((r, i) => (r.length ? i : -1)).filter(i => i >= 0);
    if (!has.length) return;
    if (!rows[this.dropCi] || !rows[this.dropCi].length) this.dropCi = has[0];
    if (this.dbgDrop) this.dbgDrop.destroy(true);
    const c = this.add.container(0, 0).setDepth(27), keys = rows[this.dropCi], X = 442, Y = 90, W = 192, RH = 16, H = 24 + keys.length * RH + 4;
    const g = this.add.graphics(); glassPanel(g, X, Y, W, H, { r: 7, alpha: .94, border: HK.goldN, borderAlpha: .4 }); c.add(g);
    const step = d => { const i = has.indexOf(this.dropCi); this.dropCi = has[(i + d + has.length) % has.length]; Sfx.play('select'); this.drawBossDrop(); };
    [['◀', X + 4, -1], ['▶', X + W - 22, 1]].forEach(([s, x, d]) => {
      c.add(hkText(this, x + 9, Y + 11, s, 9, HK.gold, { bold: true, origin: .5 }));
      const z = this.add.zone(x, Y + 2, 18, 18).setOrigin(0).setInteractive({ useHandCursor: true }); z.on('pointerdown', () => step(d)); c.add(z);
    });
    c.add(hkText(this, X + W / 2, Y + 11, `${STAGES[this.dropCi].short} 보스방`, 9, HK.ivory, { bold: true, origin: .5 }));
    keys.forEach((k, j) => {
      const def = BOSSES[k], y = Y + 24 + j * RH, here = gs.boss && gs.boss.alive && gs.boss.bossKey === k, [tag, col] = BOSS_TIER[def.tier];
      const hl = this.add.graphics(); c.add(hl);
      const t = hkText(this, X + 12, y + RH / 2, this.testBossName(k), 8.5, here ? HK.gold : HK.ivory, { bold: here, origin: [0, .5] }); c.add(t);
      c.add(hkText(this, X + W - 10, y + RH / 2, tag, 7, col, { origin: [1, .5] }));
      const z = this.add.zone(X + 4, y, W - 8, RH).setOrigin(0).setInteractive({ useHandCursor: true }); c.add(z);
      z.on('pointerover', () => { hl.clear(); hl.fillStyle(0xffd27a, .14); hl.fillRoundedRect(X + 4, y, W - 8, RH, 5); });
      z.on('pointerout', () => hl.clear());
      z.on('pointerdown', () => { if (gs.overlay || gs.transitioning) return; this.closeBossDrop(); Sfx.play('swap'); gs.testWarpBoss(k); });
    });
    this.dbgDrop = c;
  }
  testHalf() { if (this.gs.testBossHalf()) { Sfx.play('select'); this.gs.toggleOverlay('test'); } else this.showTest('boss', '싸우는 보스가 없어요'); }

  // ---------------- 스킬 바 ----------------
  //  칸마다: 스킬 초상화 · 속성(배지/색 띠) · 단축키 · 쿨타임 · Z 칸은 차징 게이지와 단계 점
  updateSkillBar(p, time) {
    const st = Settings.get('hudStyle') || 'A', g = this.gSlot, gt = this.gSlotTop, m = p.m;
    g.clear(); gt.clear();
    // 차징 게이지: 해금된 단계 수(1 · 2 · 3칸)로 나눈 테두리 + 칸 경계 눈금 · 퍼펙트 차징 창이 열려 있으면 금빛으로 번쩍
    const chgMax = p.chargeMax(), chgEnd = p.chargeAt(chgMax - 1), chg = p.chg && p.chg.t > CHG_SHOW ? Math.min(1, p.chg.t / chgEnd) : 0;
    const chgTicks = Array.from({ length: chgMax - 1 }, (_, k) => p.chargeAt(k) / chgEnd), chgPerfect = chg > 0 && p.chargePerfect();
    for (const s of this.slots) {
      let on = true, tex, type, cd = 0, max = 1, name = null;
      if (s.id === 'dash') { type = p.types[0]; tex = dashIcon(this, type); cd = Math.max(0, p.dashCd); max = .55 * p.mods.dashCdMul; name = '대시 회피'; }
      else if (s.id === 'zmove') { on = p.z.has; type = 'normal'; tex = 'zcrystal-hi'; cd = p.z.cd; max = Z_CD; name = 'Z기술'; }
      else if (s.id === 'ult') { on = p.mega.active; type = megaUltOf(p).type; tex = megaSymbol(this); cd = m.cd.r || 0; max = MEGA_ULT_CD; name = `메가 필살기 · ${megaUltOf(p).name}`; }
      else if (s.id === 'potion') {   // 상처약 퀵슬롯: 남은 개수 · 재사용 3초 (스킬 바 왼쪽 끝에 붙는다)
        const n = (p.uses && p.uses.potion) || 0;
        s.x = (p.mega.active ? SLOT_X.ult : p.z.has ? SLOT_X.zmove : SLOT_X.dash) - 38;   // 보이는 칸 가운데 맨 왼쪽 바로 옆
        s.zone.setPosition(s.x, SLOT_Y); s.cd.setX(s.x); s.icon.setX(s.x);
        type = 'grass'; tex = itemArt(this, 'potion', 26) || 'it:potion'; cd = p.potionCd || 0; max = POTION_CD; name = '상처약';
        this.tPotion.setVisible(!this.touchLayout).setPosition(s.x, SLOT_Y + 23).setText(`🧪 ${n}/${p.potionMax}`).setColor(n ? '#9affb8' : HK.red);
        if (!n) cd = Math.max(cd, .001);   // 없으면 어둡게
      }
      else { const id = p.skillId(s.id), sk = SKILLS[id], lock = s.id === 'z' && p.isCombo('z'); type = sk.type; tex = skillIcon(this, id); cd = lock ? p.zLock || 0 : m.cd[s.id]; max = lock ? .42 : p.cdOf(id) || 1; name = sk.name; }   // 연타 Z칸: 3타 뒤 숨 고르기
      for (const v of [s.icon, s.cd, s.key, s.badge]) v.setVisible(on);
      if (on) s.zone.setInteractive(); else s.zone.disableInteractive();
      s.tipType = on && s.id !== 'dash' && s.id !== 'zmove' && s.id !== 'potion' ? type : null; s.tipName = name;
      if (!on) continue;
      const tc = s.id === 'zmove' ? 0xffd860 : s.id === 'ult' ? Phaser.Display.Color.HSVToRGB((time / 2400) % 1, .5, 1).color : typeColor(type), k = cd > 0 ? Math.min(1, cd / max) : 0;   // 메가 필살기 칸은 무지갯빛
      if (s.ready === false && k <= 0) { s.flash = 1; }   // 쿨타임이 막 끝났다: 한 번 번쩍
      s.ready = k <= 0; s.flash = Math.max(0, (s.flash || 0) - .05);
      s.icon.setTexture(tex).setDisplaySize(st === 'C' ? 24 : 26, st === 'C' ? 24 : 26).setAlpha(k > 0 ? .45 : 1);
      s.cd.setText(cd >= .05 ? (cd >= 1 ? cd.toFixed(0) : cd.toFixed(1)) : '');
      s.badge.setText(st === 'B' ? (s.id === 'zmove' ? 'Z' : s.id === 'ult' ? 'M' : typeName(type).slice(0, 1)) : '');
      if (s.id === 'ult') s.icon.setTint(tc);
      this.drawSlot(g, gt, s.x, SLOT_Y, st, { tc: s.id === 'potion' ? 0x5ad08a : tc, k, flash: s.flash, charge: s.id === 'z' ? chg : 0, ticks: chgTicks, perfect: chgPerfect, lvl: s.id === 'z' && p.chg ? p.chg.lvl : 0, maxLvl: chgMax, key: s.key, badge: s.badge, gold: s.id === 'zmove' || s.id === 'ult' });
      if (s.id === 'potion') s.badge.setText(st === 'B' ? '🧪' : '');
    }
    this.zGlow.setAlpha(p.z.has && p.z.cd <= 0 ? .3 + Math.sin(time / 160) * .12 : 0);
  }
  // 칸 하나 그리기 (스타일 A 모던 택티컬 · B 본가 기술창 · C 미니멀 픽셀 카드) — 설정 미리보기도 같이 쓴다
  drawSlot(g, gt, x, y, st, o) {
    const S = SLOT_S, h = S / 2, tc = o.tc, light = Phaser.Display.Color.ValueToColor(tc).lighten(25).color;
    if (st === 'A') {
      // 각진 다크 메탈 (모서리를 깎은 8각) + 위 베벨 · 아래 그림자 + 하단 가로 속성 바 + 위에 큼직한 키캡
      const c = 5, pts = (r, d = 0) => [{ x: x - r + c, y: y - r + d }, { x: x + r - c, y: y - r + d }, { x: x + r, y: y - r + c + d }, { x: x + r, y: y + r - c + d }, { x: x + r - c, y: y + r + d }, { x: x - r + c, y: y + r + d }, { x: x - r, y: y + r - c + d }, { x: x - r, y: y - r + c + d }];
      g.fillStyle(0x000000, .55); g.fillPoints(pts(h + 1, 2), true);
      g.fillStyle(0x2a3140, 1); g.fillPoints(pts(h + 1), true);
      g.fillStyle(0x161b25, 1); g.fillPoints(pts(h - 1), true);
      g.lineStyle(1, 0x6a7690, .9); g.lineBetween(x - h + c, y - h - 1, x + h - c, y - h - 1);
      g.lineStyle(1, 0x07090e, 1); g.lineBetween(x - h + c, y + h + 1, x + h - c, y + h + 1);
      gt.fillStyle(tc, 1); gt.fillRect(x - h + 3, y + h - 4, S - 6, 3);
      gt.fillStyle(light, .9); gt.fillRect(x - h + 3, y + h - 4, S - 6, 1);
      if (o.k > 0) { gt.fillStyle(0x05060a, .62); gt.fillRect(x - h + 3, y - h + 3, S - 6, (S - 10) * o.k); }   // 위에서 내려오는 쿨타임 덮개
      o.key.setPosition(x, y - h - 5).setColor('#141820').setFontSize('8.6px');
      const kw = Math.max(16, Math.ceil(o.key.width) + 6);   // 키캡 폭은 글자에 맞춘다 (Shift · Space)
      gt.fillStyle(0x0a0c12, 1); gt.fillRoundedRect(x - kw / 2 - 1, y - h - 10, kw + 2, 11, 2);
      gt.fillStyle(o.gold ? 0xffe08a : 0xe8ecf4, 1); gt.fillRoundedRect(x - kw / 2, y - h - 9, kw, 9, 2);
      gt.fillStyle(0x8a94a8, 1); gt.fillRect(x - kw / 2 + 1, y - h - 2, kw - 2, 1);
      o.badge.setText('');
    } else if (st === 'B') {
      // 둥근 사각 + 테두리 전체가 속성색 네온으로 은은히 빛난다 + 왼쪽 위 속성 아이콘 배지 + 오른쪽 아래 작은 키캡
      const pulse = .7 + Math.sin(this.time.now / 300) * .15;
      g.fillStyle(0x000000, .5); g.fillRoundedRect(x - h, y - h + 2, S, S, 7);
      g.fillStyle(0x12101c, .95); g.fillRoundedRect(x - h, y - h, S, S, 7);
      gt.lineStyle(5, tc, .14 * pulse); gt.strokeRoundedRect(x - h - 1, y - h - 1, S + 2, S + 2, 8);
      gt.lineStyle(3, tc, .35 * pulse); gt.strokeRoundedRect(x - h, y - h, S, S, 7);
      gt.lineStyle(1.2, light, .95); gt.strokeRoundedRect(x - h, y - h, S, S, 7);
      if (o.k > 0) { gt.fillStyle(0x05060a, .6); gt.fillRoundedRect(x - h + 2, y + h - 2 - (S - 4) * o.k, S - 4, (S - 4) * o.k, 5); }   // 아래에서 차오르는 쿨타임
      gt.fillStyle(0x07060e, 1); gt.fillCircle(x - h + 3, y - h + 3, 6.5);
      gt.fillStyle(tc, 1); gt.fillCircle(x - h + 3, y - h + 3, 5.2);
      gt.lineStyle(1, 0xffffff, .8); gt.strokeCircle(x - h + 3, y - h + 3, 5.2);
      o.badge.setPosition(x - h + 3, y - h + 3);
      o.key.setFontSize('7.6px').setColor(o.gold ? '#ffe08a' : '#ffffff');
      const kw = Math.max(15, Math.ceil(o.key.width) + 5);
      gt.fillStyle(0x07060e, .95); gt.fillRoundedRect(x + h + 2 - kw, y + h - 9, kw, 11, 3);
      gt.lineStyle(1, tc, .8); gt.strokeRoundedRect(x + h + 2 - kw, y + h - 9, kw, 11, 3);
      o.key.setPosition(x + h + 2 - kw / 2, y + h - 3.5);
    } else {
      // 레트로 도트 이중 테두리 사각 + 오른쪽 아래 작은 속성 엠블럼 + 시계 방향 쿨타임 스와이프 + 왼쪽 위 도트 키 글자
      g.fillStyle(0x07060c, 1); g.fillRect(x - h - 1, y - h - 1, S + 2, S + 2);
      g.fillStyle(0xd8d0e8, 1); g.fillRect(x - h, y - h, S, S);
      g.fillStyle(0x07060c, 1); g.fillRect(x - h + 1, y - h + 1, S - 2, S - 2);
      g.fillStyle(0x8a84a0, 1); g.fillRect(x - h + 2, y - h + 2, S - 4, S - 4);
      g.fillStyle(0x1a1626, 1); g.fillRect(x - h + 3, y - h + 3, S - 6, S - 6);
      if (o.k > 0) { gt.fillStyle(0x05060a, .62); gt.slice(x, y, h - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o.k, false); gt.fillPath(); }
      const ex = x + h - 5, ey = y + h - 5;
      gt.fillStyle(0x07060c, 1); gt.fillRect(ex - 4, ey - 1, 9, 3); gt.fillRect(ex - 1, ey - 4, 3, 9); gt.fillRect(ex - 3, ey - 3, 7, 7);
      gt.fillStyle(tc, 1); gt.fillRect(ex - 2, ey - 2, 5, 5); gt.fillStyle(light, 1); gt.fillRect(ex - 2, ey - 2, 2, 2);
      o.key.setFontSize('7.6px').setColor(o.gold ? '#ffe08a' : '#d8d0e8');
      const kw = Math.max(14, Math.ceil(o.key.width) + 4);
      gt.fillStyle(0x07060c, 1); gt.fillRect(x - h - 1, y - h - 1, kw, 10);
      o.key.setPosition(x - h - 1 + kw / 2, y - h + 4);
      o.badge.setText('');
    }
    // Z 칸 차징 게이지 (속성색으로 아래에서 차오르는 테두리 + 해금 단계만큼 나눈 눈금 + 단계 칸)
    if (o.charge > 0) {
      const seg = [[x - h, y + h, x + h, y + h], [x + h, y + h, x + h, y - h], [x + h, y - h, x - h, y - h], [x - h, y - h, x - h, y + h]];
      const at = f => { let d = S * 4 * f; for (const [x1, y1, x2, y2] of seg) { if (d <= S) return [x1 + (x2 - x1) * d / S, y1 + (y2 - y1) * d / S]; d -= S; } return [x - h, y + h]; };
      const gold = o.perfect && Math.floor(this.time.now / 50) % 2 === 0;
      gt.lineStyle(o.perfect ? 3 : 2, gold ? 0xffe36a : tc, .95); gt.beginPath();
      let rem = S * 4 * o.charge;
      for (const [x1, y1, x2, y2] of seg) { if (rem <= 0) break; const len = Math.min(S, rem), t = len / S; gt.moveTo(x1, y1); gt.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t); rem -= len; }
      gt.strokePath();
      for (const f of o.ticks || []) { const [tx, ty] = at(f); gt.fillStyle(0xffffff, 1); gt.fillRect(tx - 1.5, ty - 1.5, 3, 3); }   // 칸 경계
      const cw = o.maxLvl === 1 ? 14 : o.maxLvl === 2 ? 10 : 7;   // 아래 단계 칸: 1칸 · 2칸 · 3칸 분할 막대
      for (let i = 0; i < o.maxLvl; i++) { gt.fillStyle(i < o.lvl ? (gold ? 0xffe36a : 0xffffff) : 0x3a3448, 1); gt.fillRect(x - (o.maxLvl * (cw + 2)) / 2 + i * (cw + 2) + 1, y + h + 3, cw, 3); }
      if (o.perfect) { gt.lineStyle(1.5, 0xffe36a, gold ? 1 : .5); gt.strokeRect(x - h - 3, y - h - 3, S + 6, S + 6); }
    }
    if (o.flash > 0) { gt.lineStyle(2, 0xffffff, o.flash); gt.strokeRect(x - h - 1, y - h - 1, S + 2, S + 2); }
  }

  // ---------------- 상성 요약 툴팁 (스킬 · 속성 배지에 마우스를 올리거나 터치) ----------------
  //  [🔥 불꽃 기술]  강함 ×2 : 풀 얼음 벌레 강철   ·   약함 ×0.5 : 불꽃 물 바위 드래곤   ·   안 통함 ×0 : …
  //  마우스는 벗어나면 닫히고, 터치는 2.5초 뒤(또는 다른 곳을 누르면) 닫힌다
  typeTip(x, y, type, title, touch) {
    this.hideTypeTip();
    const mu = matchups(type), C = this.add.container(0, 0).setDepth(75), g = this.add.graphics();
    C.add(g);
    const rows = [['강함 ×2', mu.strong, '#ffb070'], ['약함 ×0.5', mu.weak, '#9ab0d8']];
    if (mu.immune.length) rows.push(['안 통함 ×0', mu.immune, '#8a8898']);
    const W = 236, H = 26 + rows.length * 19;
    const X = Phaser.Math.Clamp(x - W / 2, 6, GAME_W - W - 6), Y = y - H - 8 < 4 ? y + 14 : y - H - 8;
    g.fillStyle(0x07060e, .96); g.fillRoundedRect(X, Y, W, H, 7);
    g.lineStyle(1.2, typeColor(type), .9); g.strokeRoundedRect(X, Y, W, H, 7);
    g.fillStyle(typeColor(type), .9); g.fillRect(X + 8, Y + 20, W - 16, 1);
    const tw = typePill(this, C, X + 8, Y + 5, type, 8);
    C.add(hkText(this, X + 14 + tw, Y + 11, `${title || typeName(type) + ' 기술'} · 상성`, 8.5, HK.ivory, { bold: true, origin: [0, .5] }));
    rows.forEach(([label, list, col], i) => {
      const yy = Y + 28 + i * 19;
      C.add(hkText(this, X + 8, yy + 6, label, 8, col, { bold: true, origin: [0, .5] }));
      let px = X + 64;
      if (!list.length) C.add(hkText(this, px, yy + 6, '없음', 8, HK.faint, { origin: [0, .5] }));
      for (const t of list) { if (px > X + W - 34) { C.add(hkText(this, px, yy + 6, '…', 8, HK.dim, { origin: [0, .5] })); break; } px += typePill(this, C, px, yy, t, 7) + 3; }
    });
    this.tipC = C;
    if (touch) this.tipT = this.time.delayedCall(2500, () => this.hideTypeTip());
  }
  hideTypeTip() { if (this.tipT) { this.tipT.remove(); this.tipT = null; } if (this.tipC) { this.tipC.destroy(); this.tipC = null; } }
  // 상호작용 영역 obj 에 상성 툴팁을 붙인다
  tipOn(obj, type, title, ax, ay) {
    obj.on('pointerover', p => this.typeTip(ax, ay, type, title, p.wasTouch));
    obj.on('pointerout', p => { if (!p.wasTouch) this.hideTypeTip(); });
    return obj;
  }

  // 아이템 그림: 본가 가방 아이콘을 size 크기로 (못 받았으면 도트 아이콘을 fb 배로)
  itemImage(x, y, id, size, fb = 1) {
    const k = itemArt(this, id, size);
    return this.add.image(x, y, k || `it:${id}`).setScale(k ? 1 / RES : fb);
  }

  // ---------------- 설정 (O) ----------------
  //  [일반] 볼륨 · 소리 켬/끔 · 타격 흔들림 · 피격 흔들림 · UI 크기(터치 버튼) · 패드 투명도 · 터치패드 켬/끔
  //  [키 설정 (PC)] 동작마다 키 바꾸기 — 누르고 새 키를 누르면 끝 (다른 동작과 겹치면 서로 맞바꿈 · Esc 취소)
  //  슬라이더는 끌거나 누르거나 양옆 −/+ 로. 흔들림·볼륨은 손을 떼면 미리 한 번 흔들고/울린다 (뒤로 게임 화면이 비친다)
  //  키보드: ↑ ↓ 항목 (키 설정은 ← → 로 옆 줄) · ← → 조절 · Enter 켬/끔·키 바꾸기
  showSettings(focus = this.setFocus ?? 0) {
    const wait = this.keyWait;   // 다시 그려도 새 키 기다리기는 이어진다
    this.clearOverlay();
    this.keyWait = wait; if (wait) this.gs.keyCapture = true;
    this.toastT = 0;
    const g = this.gOver, L = this.overlay.setVisible(true), page = this.setPage || 'general', keys = page === 'keys';
    g.fillStyle(0x05040a, .78); g.fillRect(0, 0, GAME_W, GAME_H);
    this.overlayChrome(L, 'settings');   // 한 줄 통합 탭바 (⚙️ 설정 탭이 켜져 있다)
    const PX = 84, PW = 472, PY = 44, PH = 284;
    glassPanel(g, PX, PY, PW, PH, { alpha: .92 });
    [['general', '일반'], ['keys', '키 설정 (PC)']].forEach(([id, label], i) => {
      glassButton(this, PX + 12 + i * 106, PY + 8, 100, 24, label, () => { if (page !== id) { this.setPage = id; this.keyWait = null; this.gs.keyCapture = false; Sfx.play('select'); this.showSettings(0); } }, { size: 10, bold: true, layer: L, primary: page === id });
    });
    const reset = () => {
      if (keys) Settings.set('keys', { ...DEFAULT_KEYS }); else for (const k of ['volume', 'sound', 'shakeHit', 'shakeHurt', 'uiScale', 'padAlpha', 'hudStyle', 'perf']) Settings.set(k, SETTING_DEFAULTS[k]);
      Sfx.play('select'); this.settingsMsg(keys ? '조작키를 처음대로 되돌렸어요' : '설정을 기본값으로 되돌렸어요', focus);
    };
    glassButton(this, PX + PW - 112, PY + 8, 100, 24, keys ? '기본 키로' : '기본값으로', reset, { size: 10, bold: true, layer: L });
    const rows = [];
    this.setRows = rows;
    if (keys) this.settingsKeys(L, g, rows, focus, PX, PW, PY, PH);
    else this.settingsGeneral(L, g, rows, focus, PX, PW, PY);
    this.setFocus = Phaser.Math.Clamp(focus, 0, rows.length - 1);
    const kl = a => keyLabel(Settings.key(a));
    const foot = keys ? (this.keyWait ? '바꿀 키를 누르세요   ·   Esc 취소' : '키를 누른 뒤 새 키를 누르세요  ·  다른 동작과 겹치면 서로 맞바꿔요  ·  ↑↓←→ 고르기 · Enter 바꾸기')
      : this.touch.visible ? '막대를 끌거나 − + 를 눌러 조절 · 흔들림은 손을 떼면 미리 보여 줘요'
      : `↑ ↓ 항목 · ← → 조절 · Enter 켬/끔   ·   ${kl('settings')} · Esc 닫기   ·   ${kl('map')} 지도 · ${kl('bag')} 가방`;
    const ft = hkText(this, 320, 342, foot, 8.5, this.keyWait ? HK.gold : HK.faint, { origin: .5, bold: !!this.keyWait }); L.add(ft);
    // 방금 바뀐 내용 알림 (토스트는 창 뒤에 가려지므로 아래 안내 줄 자리에 잠깐 띄운다)
    const msg = this.setMsg && this.time.now < this.setMsg.until ? this.setMsg : null;
    if (msg) {
      const mt = hkText(this, 320, 342, msg.text, 9, msg.bad ? '#ff9a8a' : HK.gold, { origin: .5, bold: true }); L.add(mt); ft.setVisible(false);
      this.time.delayedCall(msg.until - this.time.now, () => { if (mt.active) { mt.destroy(); ft.setVisible(true); } });
    }
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'settings';
  }
  settingsMsg(text, focus = this.setFocus, bad = false) { this.setMsg = { text, bad, until: this.time.now + 3200 }; this.showSettings(focus); }

  // [일반] 슬라이더 · 켬/끔 줄
  settingsGeneral(L, g, rows, focus, PX, PW, PY) {
    const touch = this.touch;
    const label = (y, title, sub) => {
      L.add(hkText(this, PX + 22, sub ? y - 7 : y, title, 11, HK.ivory, { bold: true, origin: [0, .5] }));
      if (sub) L.add(hkText(this, PX + 22, y + 8, sub, 8, HK.dim, { origin: [0, .5] }));
    };
    const focusMark = y => { g.fillStyle(0xffd27a, .07); g.fillRoundedRect(PX + 8, y - 15, PW - 16, 30, 8); g.fillStyle(HK.goldN, .9); g.fillRect(PX + 10, y - 9, 2, 18); };
    const preview = key => {
      if (key === 'volume') Sfx.play('hit_normal');
      else if (key === 'shakeHit') this.gs.fx.shake(.012, 280, 'hit');
      else if (key === 'shakeHurt') this.gs.fx.shake(.012, 280, 'world');
    };
    // 슬라이더 한 줄: 라벨 · − · 막대(끌기) · + · 값
    const TX = 300, TW = 164;
    const slider = (y, key, title, sub, min, max, step, fmt) => {
      const row = rows.length;
      if (row === focus) focusMark(y);
      label(y, title, sub);
      const gs = this.add.graphics(); L.add(gs);
      const val = hkText(this, PX + PW - 14, y, '', 10.5, HK.gold, { bold: true, origin: [1, .5] }); L.add(val);
      const draw = () => {
        const v = Settings.get(key), k = (v - min) / (max - min), x1 = TX + TW * k;
        gs.clear();
        gs.fillStyle(0x000000, .5); gs.fillRoundedRect(TX, y - 3, TW, 6, 3);
        gs.fillStyle(HK.goldN, .85); gs.fillRoundedRect(TX, y - 3, Math.max(6, TW * k), 6, 3);
        gs.lineStyle(1, HK.ivoryN, .25); gs.strokeRoundedRect(TX, y - 3, TW, 6, 3);
        if (key === 'uiScale' || key.startsWith('shake')) { const one = TX + TW * ((1 - min) / (max - min)); gs.fillStyle(HK.ivoryN, .5); gs.fillRect(one - .5, y - 7, 1, 14); }   // 기본값(100%) 눈금
        gs.fillStyle(0x07060c, 1); gs.fillCircle(x1, y, 9); gs.lineStyle(2, HK.goldN, 1); gs.strokeCircle(x1, y, 9);
        gs.fillStyle(0xffffff, .6); gs.fillCircle(x1 - 2, y - 2, 2.5);
        val.setText(fmt(v));
      };
      const setV = v => { v = Math.round(Phaser.Math.Clamp(Math.round(v / step) * step, min, max) * 100) / 100; Settings.set(key, v); draw(); };
      glassButton(this, TX - 34, y - 13, 26, 26, '−', () => { setV(Settings.get(key) - step); preview(key); this.setFocus = row; }, { size: 13, bold: true, layer: L });
      glassButton(this, TX + TW + 10, y - 13, 26, 26, '+', () => { setV(Settings.get(key) + step); preview(key); this.setFocus = row; }, { size: 13, bold: true, layer: L });
      const z = this.add.zone(TX - 8, y - 15, TW + 16, 30).setOrigin(0).setInteractive({ useHandCursor: true }); L.add(z);
      const fromPointer = p => setV(min + Phaser.Math.Clamp((p.x / RES - TX) / TW, 0, 1) * (max - min));
      z.on('pointerdown', p => { this.setDrag = { fromPointer, key }; this.setFocus = row; fromPointer(p); });
      rows.push({ adjust: d => { setV(Settings.get(key) + d * step); preview(key); } });
      draw();
    };
    // 켬/끔 한 줄
    const toggle = (y, title, sub, get, flip) => {
      const row = rows.length, on = get();
      if (row === focus) focusMark(y);
      label(y, title, sub);
      const act = () => { flip(); Sfx.play('select'); this.showSettings(row); };
      glassButton(this, TX - 34, y - 13, 96, 26, on ? '켬' : '끔', act, { size: 11, bold: true, layer: L, primary: on });
      rows.push({ adjust: act, toggle: act });
    };
    const pct = v => `${Math.round(v * 100)}%`, Y0 = PY + 52, DY = 26;
    slider(Y0, 'volume', '볼륨', '효과음 · 컷신 영상', 0, 1, .1, v => v <= 0 ? '음소거' : pct(v));
    toggle(Y0 + DY, '소리', 'N 키로도 켜고 끈다', () => Settings.get('sound'), () => Settings.set('sound', !Settings.get('sound')));
    slider(Y0 + DY * 2, 'shakeHit', '타격 흔들림', '내 공격이 맞을 때 카메라 흔들림', 0, 1.5, .1, v => v <= 0 ? '끔' : pct(v));
    slider(Y0 + DY * 3, 'shakeHurt', '피격 흔들림', '내가 맞을 때 · 보스 공격 · 폭발', 0, 1.5, .1, v => v <= 0 ? '끔' : pct(v));
    slider(Y0 + DY * 4, 'uiScale', 'UI 크기', '터치 조이스틱 · 버튼 크기 (닫으면 적용)', .8, 1.4, .1, pct);
    slider(Y0 + DY * 5, 'padAlpha', '패드 투명도', '터치 패드가 화면을 덜 가리게 (닫으면 적용)', 0, 1, .1, v => v <= 0 ? '안 보임' : pct(v));
    toggle(Y0 + DY * 6, '터치패드', '화면 조이스틱 · 버튼 (위쪽 🎮 버튼)', () => touch.visible, () => { touch.setVisible(!touch.visible); try { localStorage.setItem('pokecells.touchpad', touch.visible ? 'on' : 'off'); } catch (e) { /* 이번 판만 */ } this.applyTouchLayout(); });
    // 스킬 UI 스타일: PC 오른쪽 아래 스킬 바 디자인 (고르면 뒤 화면 · 오른쪽 미리보기에 바로)
    {
      const y = Y0 + DY * 7, row = rows.length, cur = Settings.get('hudStyle') || 'A';
      if (row === focus) focusMark(y);
      label(y, '스킬 UI 스타일', 'PC 오른쪽 아래 스킬 바 (대시 · Z · X · C)');
      const pick = i => { Settings.set('hudStyle', HUD_STYLES[i][0]); Sfx.play('select'); this.showSettings(row); };
      HUD_STYLES.forEach(([id, name], i) => glassButton(this, TX - 34 + i * 70, y - 13, 66, 26, name.split(' · ')[0], () => pick(i), { size: 9.5, bold: true, layer: L, primary: cur === id }));
      const pg = this.add.graphics(), pgt = this.add.graphics(), pk = hkText(this, 0, 0, 'Z', 8, '#ffffff', { bold: true, origin: .5 }), pb = hkText(this, 0, 0, '', 7, '#ffffff', { bold: true, origin: .5 });
      const px = PX + PW - 30, ic = this.add.image(px, y, skillIcon(this, this.gs.player ? this.gs.player.skillId('x') : 'flamethrower')).setDisplaySize(cur === 'C' ? 24 : 26, cur === 'C' ? 24 : 26);
      L.add([pg, ic, pgt, pk, pb]);
      const pt = this.gs.player ? SKILLS[this.gs.player.skillId('x')].type : 'fire';
      pb.setText(cur === 'B' ? typeName(pt).slice(0, 1) : '');
      pk.setText(keyLabel(Settings.key('x')));
      this.drawSlot(pg, pgt, px, y, cur, { tc: typeColor(pt), k: 0, flash: 0, charge: 0, lvl: 0, maxLvl: 1, key: pk, badge: pb });
      rows.push({ adjust: d => pick((HUD_STYLES.findIndex(h => h[0] === cur) + d + 3) % 3), toggle: () => pick((HUD_STYLES.findIndex(h => h[0] === cur) + 1) % 3) });
    }
    // ⚡ 그래픽 최적화: 자동 / 일반 / 절전 (systems/Perf.js) — 절전은 파티클 밀도 절반 · 블룸 끔. 일반을 고르면 안전 모드도 풀린다
    {
      const y = Y0 + DY * 8, row = rows.length, cur = Settings.get('perf') || 'auto';
      if (row === focus) focusMark(y);
      const why = cur === 'auto' ? (Perf.saver ? `지금 절전 (${Perf.reason})` : '지금 일반') : cur === 'saver' ? '파티클 절반 · 화면 번짐 끔' : '모든 연출 그대로';
      label(y, '⚡ 그래픽 최적화', why);
      const MODES = [['auto', '자동'], ['normal', '일반'], ['saver', '고성능 절전']];
      const pick = i => { const m = MODES[i][0]; Settings.set('perf', m); if (m === 'normal') Perf.clearSafe(); Sfx.play('select'); this.showSettings(row); };
      MODES.forEach(([id, name], i) => glassButton(this, TX - 34 + i * 70, y - 13, 66, 26, name, () => pick(i), { size: 9.5, bold: true, layer: L, primary: cur === id }));
      rows.push({ adjust: d => pick((MODES.findIndex(m => m[0] === cur) + d + 3) % 3), toggle: () => pick((MODES.findIndex(m => m[0] === cur) + 1) % 3) });
    }
    // 끌기: 막대를 누른 채 움직이면 따라오고, 떼면 미리보기
    const move = p => { if (this.setDrag && p.isDown) this.setDrag.fromPointer(p); };
    const up = () => { if (this.setDrag) { preview(this.setDrag.key); this.setDrag = null; } };
    this.input.on('pointermove', move); this.input.on('pointerup', up);
    this.offSettings = () => { this.input.off('pointermove', move); this.input.off('pointerup', up); this.setDrag = null; };
  }

  // [키 설정 (PC)] 두 줄로 동작 · 지금 키 — 누르면 새 키를 기다린다
  settingsKeys(L, g, rows, focus, PX, PW, PY, PH) {
    const n = KEY_ACTIONS.length, half = Math.ceil(n / 2);
    KEY_ACTIONS.forEach(([act, label], i) => {
      const col = Math.floor(i / half), r = i % half, x = PX + 18 + col * 228, y = PY + 52 + r * 24, on = i === focus, wait = this.keyWait === act;
      if (on) { g.fillStyle(0xffd27a, .07); g.fillRoundedRect(x - 8, y - 11, 220, 22, 6); g.fillStyle(HK.goldN, .9); g.fillRect(x - 6, y - 7, 2, 14); }
      L.add(hkText(this, x, y, label, 9.5, on ? HK.ivory : HK.dim, { bold: on, origin: [0, .5] }));
      const start = () => { this.setFocus = i; this.keyWait = act; this.gs.keyCapture = true; Sfx.play('select'); this.showSettings(i); };
      glassButton(this, x + 136, y - 10, 72, 20, wait ? '…누르세요' : keyLabel(Settings.key(act)), start, { size: wait ? 8.5 : 10, bold: true, layer: L, primary: wait });
      rows.push({ toggle: start });
    });
    L.add(hkText(this, 320, PY + PH - 14, '바꿀 수 없는 키   1 · 2 · 3 포켓몬   ·   Esc · P 일시정지 (창 닫기)   ·   N 소리', 8.5, HK.faint, { origin: .5 }));
  }

  // 키 설정에서 새 키를 기다리는 중 누른 키
  captureKey(e) {
    const act = this.keyWait, name = keyNameFromEvent(e);
    if (e.code === 'Escape' || name === 'ESC') { this.keyWait = null; this.gs.keyCapture = 'last'; Sfx.play('select'); this.showSettings(this.setFocus); return; }
    if (!name || FIXED_KEYS.has(name)) { Sfx.play('deny'); this.settingsMsg('그 키는 쓸 수 없어요 (1~3 · Esc · P · N · F1~F12 는 고정)  ·  다른 키를 누르세요 · Esc 취소', this.setFocus, true); return; }
    const old = Settings.key(act), other = Settings.bindKey(act, name);
    const label = a => KEY_ACTIONS.find(k => k[0] === a)[1];
    this.keyWait = null; this.gs.keyCapture = 'last';   // UI 가 게임보다 먼저 키를 받으므로, 같은 프레임에 게임이 이 키를 한 번 더 삼키고 끝낸다
    Sfx.play('item');
    this.settingsMsg(other ? `${label(act)} → ${keyLabel(name)}   ·   겹치던 「${label(other)}」 키는 ${keyLabel(old)}(으)로 바꿨어요` : `${label(act)} → ${keyLabel(name)}`);
  }

  // 아이템 효과 한 줄 요약
  modsText(md) {
    const fx = [];
    if (md.all > 1) fx.push(`모든 피해 ×${md.all.toFixed(1)}`);
    for (const [ty, v] of Object.entries(md.typeBoost)) if (v > 0) fx.push(`${typeName(ty)} +${Math.round(v * 100)}%`);
    if (md.crit) fx.push(`급소 +${Math.round(md.crit * 100)}%`);
    if (md.cdMul < 1) fx.push(`쿨타임 ×${md.cdMul.toFixed(2)}`);
    if (md.extraProj) fx.push(`투사체 +${md.extraProj}`);
    if (md.sizeMul > 1) fx.push(`판정 ×${md.sizeMul.toFixed(1)}`);
    if (md.lifesteal) fx.push(`흡혈 ${Math.round(md.lifesteal * 100)}%`);
    if (md.regen) fx.push(`재생 ${(md.regen * 100).toFixed(1)}%/초`);
    if (md.swapCdMul < 1) fx.push(`교대 ×${md.swapCdMul.toFixed(2)}`);
    return fx.join(' · ');
  }

  // 지도 · 메뉴 · 설정 공통 머리(한 줄 통합 탭바)는 scenes/GameMenu.js 의 overlayChrome

  showResult(r) {
    this.clearOverlay();
    const g = this.gOver, L = this.overlay.setVisible(true);
    g.fillStyle(0x05040a, .9); g.fillRect(0, 0, GAME_W, GAME_H);
    L.add(hkText(this, 320, 44, r.won ? '진 엔딩 · 유대의 불꽃' : '눈앞이 캄캄해졌다…', 26, r.won ? HK.gold : HK.ivory, { ls: 4, bold: true, origin: .5, glow: true }));
    L.add(fadeLine(this, 320, 70, 340));
    L.add(hkText(this, 320, 86, r.won ? '유대의 불꽃을 돌려받은 레드와 함께 심연의 지배자 아비스 네크로즈마를 쓰러뜨리고 세상을 구했다' : `${r.stage}장 · ${r.stageName}에서 여정을 멈췄다`, 10, HK.dim, { origin: .5 }));
    if (r.won) L.add(hkText(this, 320, 99, '🔥 레드의 유대의 불꽃 — 다음 여정부터 처음부터 지니고 시작한다', 9, HK.gold, { origin: .5 }));
    const mm = Math.floor(r.time / 60), ss = String(Math.floor(r.time % 60)).padStart(2, '0');
    const rows = [['도달 챕터', `${r.stage} / ${STAGES.length}`], ['정화한 포켓몬', `${r.kills}마리`], ['획득 아이템', `${r.items}개`], ['플레이 시간', `${mm}:${ss}`]];
    rows.forEach(([k, v], i) => {
      const y = 106 + i * 20, kt = hkText(this, 206, y, k, 11, HK.dim), vt = hkText(this, 434, y, v, 11, HK.ivory, { bold: true, origin: [1, 0] });
      L.add([kt, vt]);
      g.fillStyle(HK.faintN, .7);
      for (let x = kt.x + kt.width + 6; x < vt.x - vt.width - 6; x += 4) g.fillCircle(x, y + 9, .6);   // 점선 안내선
    });
    L.add(hkText(this, 320, 196, '새로 도감에 등록', 9, HK.dim, { ls: 2, origin: .5 }));
    if (r.unlocked.length) r.unlocked.forEach((k, i) => {
      const x = 320 + (i - (r.unlocked.length - 1) / 2) * 58;
      L.add([this.add.image(x, 228, roundPortrait(this, k)), hiImage(this, x, 228, 'gloss'), hiImage(this, x, 228, 'slot3d-gold'), hkText(this, x, 254, SPECIES[k].name, 10, HK.gold, { origin: [.5, 0] })]);
    });
    else L.add(hkText(this, 320, 224, '— 없음 —', 10, HK.faint, { origin: .5 }));
    L.add(fadeLine(this, 320, 280, 240, .5));
    this.menu = hkMenu(this, 320, 304, [{ label: '도감으로 돌아가기', onPick: () => this.leave() }], { layer: L, size: 12 });
    L.add(hkText(this, 320, 328, 'Enter · 클릭', 9, HK.faint, { origin: .5 }));
    this.overlayMode = 'result';
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.time.delayedCall(600, () => this.input.once('pointerdown', () => this.leave()));
    Sfx.play(r.won ? 'unlock' : 'hurt');
  }

  // ---------------- 🏥 포켓몬센터 메뉴 · 🔄 포켓몬 교체 (✔ 체크 → 🔄 자리 → ⚡ 경험치 전수 확인) — scenes/CenterMenu.js ----------------

  // ================= ✨ 정화 완료 쇼케이스: 새로 합류한 동료 (GameScene.queueJoin) =================
  //  게임은 멈춘 채(물리 · AI · 타이머) 흐려진 화면 위에 금빛·청록빛 정화 입자가 흩날리는 창을 띄운다
  //  왼쪽: 움직이는 큼직한 도트 · 이름 · 속성 · 전투 스타일 · 진화 흐름(1단 ➔ 2단 ➔ 3단 ➔ 메가)
  //  오른쪽: 고유 기술 카드 (Z 연타·차징 · X · C · V 메가진화 · R 메가 필살기)
  //  확인 버튼(Enter · Space · Z · 터치 · Esc)을 눌러야 닫히고 게임이 그 자리에서 이어진다
  showJoin() {
    this.clearOverlay();
    const gs = this.gs, cur = gs.joinCur;
    if (!cur) { gs.closeJoin(); return; }
    const k = cur.k, sp = SPECIES[k], g = this.gOver, L = this.overlay.setVisible(true);
    const PX = 34, PY = 12, PW = 572, PH = 336, gold = 0xffd27a, teal = 0x6af0d8;
    g.fillStyle(0x05040a, .72); g.fillRect(0, 0, GAME_W, GAME_H);
    glassPanel(g, PX, PY, PW, PH, { alpha: .95, border: gold, borderAlpha: .55, r: 10 });
    g.lineStyle(1, teal, .22); g.strokeRoundedRect(PX + 4, PY + 4, PW - 8, PH - 8, 8);

    // 정화 입자: 금빛·청록빛 알갱이가 천천히 피어올라 반짝인다
    for (let i = 0; i < 26; i++) {
      const s = this.add.image(PX + 12 + Math.random() * (PW - 24), PY + PH - 10, 'sparkle').setBlendMode(ADD).setTint(i % 2 ? gold : teal).setScale(.3 + Math.random() * .5).setAlpha(0);
      L.add(s);
      this.tweens.add({ targets: s, y: PY + 20 + Math.random() * 80, alpha: { from: .9, to: 0 }, angle: 180, duration: 2600 + Math.random() * 2200, delay: Math.random() * 2400, repeat: -1 });
    }

    // 제목
    L.add(hkText(this, 320, PY + 18, '✨ PURIFICATION COMPLETE — 정화 성공! 새로운 동료 합류', 13, '#ffe6a8', { bold: true, origin: .5, glow: true, glowColor: 'rgba(255,210,122,0.75)' }));
    L.add(hkText(this, 320, PY + 34, cur.kind === 'dex' ? `세뇌가 완전히 풀린 ${sp.name} 계열이 도감에 등록되고 동료가 되었다` : `${sp.name}의 영혼이 정화되어 동료로 합류했다`, 9, HK.dim, { origin: .5 }));
    L.add(fadeLine(this, 320, PY + 44, 520, .45));

    // ── 왼쪽: 쇼케이스 도트
    const CX = 150, FOOT = 142, metas = this.registry.get('spriteMeta') || {}, key = sp.evo[0].key, meta = metas[key];
    const halo = this.add.image(CX, FOOT - 40, 'glow').setBlendMode(ADD).setTint(gold).setScale(2.4).setAlpha(.5);
    const halo2 = this.add.image(CX, FOOT - 40, 'glow').setBlendMode(ADD).setTint(teal).setScale(1.6).setAlpha(.35);
    L.add([halo, halo2]);
    this.tweens.add({ targets: halo, scale: 2.8, alpha: .3, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: halo2, angle: 360, duration: 9000, repeat: -1 });
    const plate = this.add.image(CX, FOOT + 2, 'glow').setTint(0x000000).setScale(1.6, .25).setAlpha(.6); L.add(plate);
    const portrait = this.add.image(CX, FOOT - 36, roundPortrait(this, key)).setScale(1.6); L.add(portrait);   // 도트를 받는 동안 초상화로
    const showSprite = () => {
      if (!this.overlay.visible || this.overlayMode !== 'join' || gs.joinCur !== cur || !meta || !meta.anims.Idle) return;
      const a = meta.anims.Idle, tex = `sheet:${key}:${a.src}`;
      if (!this.textures.exists(tex)) return;
      const sc = Phaser.Math.Clamp(80 / Math.max(10, meta.height || 30), 1.5, 4.5);
      const spr = this.add.sprite(CX, FOOT, tex).setOrigin(.5, a.oy).setScale(sc);
      if (this.anims.exists(`${key}:Idle:right`)) spr.play(`${key}:Idle:right`);
      L.addAt(spr, L.getIndex(portrait));
      portrait.destroy();
      spr.setAlpha(0); this.tweens.add({ targets: spr, alpha: 1, duration: 300 });
    };
    if (meta && meta.hasSprite) Sprites.ensure([key]).then(showSprite);
    L.add(hkText(this, CX, FOOT + 22, sp.name, 16, '#fff2c8', { bold: true, origin: .5, glow: true, glowColor: 'rgba(255,216,144,0.6)' }));
    // 속성 배지 (가운데 맞춤)
    {
      const pw = ty => { const t = hkText(this, 0, 0, typeName(ty), 8.5, '#ffffff', { bold: true }); const w = Math.round(t.width) + 14; t.destroy(); return w; };   // typePill 과 같은 폭
      const ws = sp.types.map(pw);
      let x = CX - (ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 4) / 2;
      sp.types.forEach((ty, i) => { typePill(this, L, x, FOOT + 33, ty, 8.5); x += ws[i] + 4; });
    }
    L.add(hkText(this, CX, FOOT + 52, sp.desc || '', 8.5, HK.ivory, { origin: [.5, 0], style: { align: 'center', wordWrap: { width: 196, useAdvancedWrap: true }, lineSpacing: 2 } }));
    // 진화 흐름: 1단 ➔ 2단 ➔ 3단 ➔ 메가 (있는 것만)
    {
      const seen = new Set(), steps = [];
      sp.evo.forEach((f, i) => { if (!seen.has(f.key)) { seen.add(f.key); steps.push({ key: f.key, label: `${i + 1}단` }); } });
      for (const mg of sp.megas.slice(0, 2)) steps.push({ key: mg.portrait || mg.key, label: mg.bond ? '유대변화' : mg.item ? '폼체인지' : '메가진화', mega: true });
      if (!sp.megas.length) steps.push({ key: null, label: '각성', mega: true });
      const Y = 286, gap = Math.min(46, 196 / Math.max(1, steps.length - 1)), x0 = CX - gap * (steps.length - 1) / 2;
      L.add(hkText(this, CX, Y - 26, '진화 · 메가진화', 8.5, HK.gold, { bold: true, ls: 2, origin: .5 }));
      steps.forEach((s, i) => {
        const x = x0 + i * gap;
        if (i) L.add(hkText(this, x - gap / 2, Y, '➔', 9, s.mega ? '#ff9ad8' : HK.dim, { origin: .5 }));
        if (s.mega) L.add(this.add.image(x, Y, 'glow').setBlendMode(ADD).setTint(0xff6ac0).setScale(.55).setAlpha(.55));
        if (s.key && this.textures.exists(`portrait:${s.key}`)) L.add(this.add.image(x, Y, roundPortrait(this, s.key)).setScale(.62));
        else L.add(this.add.image(x, Y, s.mega ? 'megastone' : 'px').setScale(s.mega ? 1.6 : 1));
        L.add(hkText(this, x, Y + 15, s.label, 7, s.mega ? '#ff9ad8' : HK.dim, { bold: true, origin: .5 }));
      });
    }

    // ── 오른쪽: 고유 기술 카드
    const sk = sp.evo[0].skills || sp.skills, ult = MEGA_ULT[sp.id], sig = CHARGE_SIG[sk.z];
    const megaName = sp.megas.length ? sp.megas.map(m => m.name).join(' · ') : sp.mega.name;
    const megaKind = sp.megas.some(m => m.bond) ? '유대변화' : sp.megas.some(m => m.item) ? '폼체인지' : sp.megas.length ? '메가진화' : '각성';
    const ultName = ult ? ult.name : `${sp.megas.length ? sp.megas[0].name : sp.mega.name} 각성 필살기`;   // 표에 없으면 게임(megaUltOf)과 같은 이름
    const cards = [
      { key: 'Z', icon: skillIcon(this, sk.z), name: SKILLS[sk.z].name, type: SKILLS[sk.z].type, desc: SKILLS[sk.z].desc + (sig ? '' : ' 꾹 눌렀다 떼면 속성 차징 샷.') },
      { key: 'X', icon: skillIcon(this, sk.x), name: SKILLS[sk.x].name, type: SKILLS[sk.x].type, desc: SKILLS[sk.x].desc },
      { key: 'C', icon: skillIcon(this, sk.c), name: SKILLS[sk.c].name, type: SKILLS[sk.c].type, desc: SKILLS[sk.c].desc },
      { key: 'V', icon: 'megastone', name: megaName, type: (sp.megas[0] || sp.mega).types[0], desc: `${sp.legend ? '' : '3단 진화 뒤 '}${sp.megas.some(m => m.item) ? '폼체인지 아이템' : '메가스톤'}으로 ${megaKind} — 더 강한 모습으로 그 판 끝까지 싸운다.` },
      { key: 'R', icon: megaSymbol(this), name: ultName, type: ult ? ult.type : sp.types[0], desc: '메가진화 중에만 쓰는 전용 필살기. 컷인과 함께 화면을 뒤덮는 대연출이 이어서 터진다.' }
    ];
    const RX = 266, RW = 328, CY0 = PY + 52, CH = 46;
    cards.forEach((c, i) => {
      const y = CY0 + i * (CH + 3), col = typeColor(c.type);
      g.fillStyle(0x000000, .38); g.fillRoundedRect(RX, y, RW, CH, 6);
      g.fillStyle(col, .12); g.fillRoundedRect(RX, y, 5, CH, { tl: 6, bl: 6, tr: 0, br: 0 });
      g.lineStyle(1, col, .35); g.strokeRoundedRect(RX + .5, y + .5, RW - 1, CH - 1, 6);
      // 키 배지
      g.fillStyle(c.key === 'V' || c.key === 'R' ? 0xff6ac0 : gold, .9); g.fillRoundedRect(RX + 9, y + 7, 15, 15, 3);
      L.add(hkText(this, RX + 16.5, y + 14.5, c.key, 9, '#1a1020', { bold: true, origin: .5, flat: true }));
      const ic = this.add.image(RX + 16.5, y + 33, c.icon); ic.setDisplaySize(18, 18); if (c.key === 'R') ic.setTint(0xffb0e8);
      L.add(ic);
      const nm = hkText(this, RX + 32, y + 6, c.name, 10, HK.ivory, { bold: true }); L.add(nm);
      typePill(this, L, Math.min(RX + RW - 50, RX + 38 + nm.width), y + 6, c.type, 7.5);
      const d = hkText(this, RX + 32, y + 21, c.desc, 7.5, HK.dim, { style: { wordWrap: { width: RW - 40, useAdvancedWrap: true }, lineSpacing: 1, maxLines: 2 } });
      L.add(d);
      if (c.key === 'Z' && sig) L.add(hkText(this, RX + RW - 8, y + 6, `차징: ${sig.name[sig.name.length - 1]}`, 7, HK.gold, { bold: true, origin: [1, 0] }));
    });

    // ── 확인 — 모험 계속하기
    const close = () => { if (this.time.now - this.joinOpenedAt < 600) return; Sfx.play('select'); gs.closeJoin(); };   // 뜨자마자 누르던 공격 키로 바로 닫히지 않게 0.6초 뒤부터
    glassButton(this, 180, PY + PH - 36, 280, 28, this.touch.visible ? '확인 — 모험 계속하기 (터치)' : '확인 — 모험 계속하기 (Enter / Space / Z)', close, { size: 10.5, ls: 0, bold: true, primary: true, layer: L });

    // 등장: 살짝 커지며 나타난다
    this.overlay.setAlpha(0);
    this.tweens.add({ targets: this.overlay, alpha: 1, duration: 260, ease: 'Cubic.easeOut' });
    this.joinOpenedAt = this.time.now;
    this.input.keyboard.on('keydown', this.onOverlayKey, this);
    this.overlayMode = 'join';
  }

  onOverlayKey(e) {
    if (this.overlayMode === 'join') {   // 정화 완료 쇼케이스: Enter · Space · Z 로 닫기 (Esc 는 GameScene 이 닫는다)
      if (['Enter', 'NumpadEnter', 'Space', 'KeyZ'].includes(e.code) && this.time.now - this.joinOpenedAt >= 600) { Sfx.play('select'); this.gs.closeJoin(); }
      return;
    }
    if (this.overlayMode === 'center') { this.centerKey(e); return; }   // 🏥 포켓몬센터 메뉴 (Esc 는 GameScene 이 닫는다)
    if (this.overlayMode === 'mega') { this.megaKey(e); return; }       // 🧬 메가진화 폼 선택 (Esc 는 overlayBack → megaBack)
    if (this.overlayMode === 'box') { this.boxKey(e); return; }         // 🔄 포켓몬 교체 · ⚡ 경험치 전수 확인 창 (Esc 는 overlayBack 이 한 단계씩)
    if (this.overlayMode === 'shop') { this.shopKey(e); return; }   // 포켓샵 (scenes/ShopMenu.js · Esc 는 GameScene 이 닫는다)
    if (this.overlayMode === 'test') {   // 테스트룸 패널 (닫기 T · F3 · Esc 는 GameScene 이 받는다)
      if (e.code === 'Tab') { const ids = TEST_TABS.map(t => t[0]); this.testSetTab(ids[(ids.indexOf(this.testTab) + (e.shiftKey ? ids.length - 1 : 1)) % ids.length]); return; }
      if (this.testTab === 'land') { this.testLandKey(e); return; }
      if (this.testTab === 'cards') { this.testCardKey(e); return; }
      if (this.testTab === 'mon') {
        const fi = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'].indexOf(e.code), si = ['KeyA', 'KeyS', 'KeyD'].indexOf(e.code);
        if (fi >= 0) { const f = this.testForms(this.testFocus)[fi]; if (f) this.testPick(this.testFocus, f.tier, f.mega); }
        else if (si >= 0) this.testSetSlot(si);
        else if (this.testPanel) this.testPanel.key(e);
        return;
      }
      const rows = this.testBossRows || [], r = rows.findIndex(ks => ks.includes(this.testBossKey)), c = r >= 0 ? rows[r].indexOf(this.testBossKey) : 0, list = this.testBossList || [];
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { const k = list[(list.indexOf(this.testBossKey) + (e.code === 'ArrowRight' ? 1 : -1) + list.length) % list.length]; if (k) this.testSelBoss(k); }
      else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { const nr = Phaser.Math.Clamp(r + (e.code === 'ArrowDown' ? 1 : -1), 0, rows.length - 1); if (nr !== r) this.testSelBoss(rows[nr][Math.min(c, rows[nr].length - 1)]); }
      else if (e.code === 'Enter' || e.code === 'Space') this.testFight();
      else if (e.code === 'KeyA') this.testHubFight();
      else if (e.code === 'KeyH') this.testHalf();
      return;
    }
    const digit = /^(Digit|Numpad)[1-9]$/.test(e.code) && +e.code.slice(-1) <= STAGES.length ? +e.code.slice(-1) - 1 : -1;   // 1 ~ 지방 수
    if ((this.overlayMode === 'map' || (this.overlayMode === 'settings' && !this.keyWait)) && (e.code === 'KeyQ' || e.code === 'KeyE')) { this.menuCycle(e.code === 'KeyE' ? 1 : -1); return; }   // 통합 탭바 한 칸 옆으로
    if (this.overlayMode === 'map' && this.mapView) {
      if (digit >= 0) { if (this.mapOpen(digit) && digit !== this.mapCi) { Sfx.play('select'); this.showMap(digit); } return; }
      this.mapView.key(e); return;
    }
    if (this.overlayMode === 'settings') {
      if (this.keyWait) { this.captureKey(e); return; }
      const rows = this.setRows || [], f = this.setFocus || 0;
      if (this.setPage === 'keys') {   // 키 설정: ↑↓ 같은 줄 · ←→ 옆 줄 · Enter 바꾸기
        const half = Math.ceil(rows.length / 2);
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { Sfx.play('select'); this.showSettings((f + (e.code === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length); }
        else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { const t = f + (e.code === 'ArrowRight' ? half : -half); if (t >= 0 && t < rows.length) { Sfx.play('select'); this.showSettings(t); } }
        else if ((e.code === 'Enter' || e.code === 'Space') && rows[f]) rows[f].toggle();
        return;
      }
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { Sfx.play('select'); this.showSettings((f + (e.code === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length); }
      else if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && rows[f]) { rows[f].adjust(e.code === 'ArrowRight' ? 1 : -1); if (rows[f].toggle) return; this.showSettings(f); }
      else if ((e.code === 'Enter' || e.code === 'Space') && rows[f] && rows[f].toggle) rows[f].toggle();
      return;
    }
    if (this.overlayMode === 'talk') {
      const k = keyNameFromEvent(e);
      if (['KeyF', 'ArrowUp', 'KeyZ', 'Space', 'Enter', 'NumpadEnter'].includes(e.code) || ['interact', 'up', 'jump', 'z'].some(a => Settings.key(a) === k)) this.talkNext();
      return;
    }
    if (this.overlayMode === 'taxi') {
      if (e.code.startsWith('Arrow')) this.taxiMove(e);
      else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF') this.taxiPick(this.taxiSel);
      return;
    }
    if (this.overlayMode === 'debug') {
      const n = (this.dbgRooms || []).length, COL = Math.ceil(n / 2), i = this.dbgSel;
      if (digit >= 0) { Sfx.play('select'); this.showDebug(digit, 0); }
      else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { Sfx.play('select'); this.showDebug(this.dbgCi, (i + (e.code === 'ArrowDown' ? 1 : -1) + n) % n); }
      else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { const j = i < COL ? i + COL : i - COL; if (j >= 0 && j < n) { Sfx.play('select'); this.showDebug(this.dbgCi, j); } }
      else if (e.code === 'Enter' || e.code === 'Space') this.debugPick(i);
      else if (e.code === 'KeyR') { const r = this.dbgRooms[i]; if (r) { this.gs.debugRefight(this.dbgCi, r.id); Sfx.play('select'); this.showDebug(this.dbgCi, i); } }
      return;
    }
    if (this.overlayMode === 'inv') { this.menuKey(e); return; }   // 통합 메뉴 (scenes/GameMenu.js)
    if (this.overlayMode === 'upgrade') {   // 보유 카드 강화: 1 · 2 · 3 바로 강화 · ← → 고르고 Enter · Space · Z (Esc 는 GameScene — 잠시 뒤 다시)
      const it = this.gs.upActive, n = /^(Digit|Numpad)[1-3]$/.test(e.code) ? +e.code.slice(-1) : 0;
      if (!it || this.upBusy) return;
      if (n) this.upPick(n - 1);
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { it.sel = (it.sel + (e.code === 'ArrowRight' ? 1 : -1) + it.cards.length) % it.cards.length; Sfx.play('select'); this.showUpgrade(true); }
      else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ' || keyNameFromEvent(e) === Settings.key('z')) this.upPick(it.sel);
      return;
    }
    if (this.overlayMode === 'tm') {
      const it = this.gs.tmActive, n = /^(Digit|Numpad)[1-4]$/.test(e.code) ? +e.code.slice(-1) : 0;
      if (!it) return;
      if (this.tmModal) {   // 포켓몬 지정 창: 1 · 2 · 3 포켓몬 → Z · X · C (또는 1 · 2 · 3) 기술 자리 · Backspace 뒤로
        if (e.code === 'Backspace') { this.tmModalBack(); return; }
        if (this.tmModal.step === 'who') { const ms = this.tmModalMembers(it.cards[it.sel]); if (n && n <= 3 && ms[n - 1]) this.tmPickMember(ms[n - 1].m.key); }
        else { const sl = n && n <= 3 ? ['z', 'x', 'c'][n - 1] : ['z', 'x', 'c'].find(s2 => keyNameFromEvent(e) === Settings.key(s2)) || null; if (sl) this.tmChooseSlot(sl); }
        return;
      }
      if (n) this.tmPress(n - 1);
      else if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !this.tmBusy) { it.sel = ((it.sel < 0 ? 0 : it.sel + (e.code === 'ArrowRight' ? 1 : -1)) + it.cards.length) % it.cards.length; Sfx.play('select'); this.showTM(); }
      else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ' || keyNameFromEvent(e) === Settings.key('z')) this.tmEnter();
      return;
    }
    if (this.overlayMode === 'pause' && e.code === 'KeyL') { this.gs.paused = false; this.gs.gameOver(false, true); return; }
    if (this.overlayMode === 'pause' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { Sfx.play('select'); stepDifficulty(e.code === 'ArrowRight' ? 1 : -1, this.gs); return; }   // 🎚️ 난이도 ◀ ▶
    if (this.menu) this.menu.key(e);
  }

  leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.clearOverlay();
    this.gs.backToLobby();
  }
}

// 통합 메뉴 (🐾 포켓몬 · ⚔️ 스킬트리 · 🃏 보유 카드 · 🎒 가방 · 📖 도감 + 탭바의 🗺️ 지도 · ⚙️ 설정) — scenes/GameMenu.js
installGameMenu(UIScene);
// 포켓샵 창 — scenes/ShopMenu.js
installShopMenu(UIScene);
// 포켓몬센터 메뉴 · 포켓몬 교체 · 경험치 전수 — scenes/CenterMenu.js
installCenterMenu(UIScene);
installMegaPicker(UIScene);   // 🧬 메가진화 폼 선택 창 (scenes/MegaPicker.js)
