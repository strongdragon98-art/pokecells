import Phaser from 'phaser';
import { patchPhaser } from './systems/PhaserPatches.js';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import LobbyScene from './scenes/LobbyScene.js';
import CutsceneScene from './scenes/CutsceneScene.js';
import GameScene from './scenes/GameScene.js';
import UIScene from './scenes/UIScene.js';
import EndingScene from './scenes/EndingScene.js';
import { GAME_W, GAME_H, RES } from './config.js';
import { setupMobile } from './systems/Mobile.js';
import { installKeyFix } from './systems/KeyFix.js';
import { installGuard } from './systems/Guard.js';
import { ShockwaveFX, ChromaFX } from './systems/PostFX.js';
import { Perf } from './systems/Perf.js';

// 개발 서버(main.js)와 단일 HTML 빌드(main-single.js)가 함께 쓰는 시작 함수
export async function startGame() {
  // 픽셀 폰트가 준비된 뒤 게임을 만들어야 텍스트가 대체 글꼴로 굳지 않는다
  try {
    await Promise.all([
      document.fonts.load('12px Galmuri11'),
      document.fonts.load('10px Galmuri9'),
      document.fonts.load('15px Galmuri14'),
      document.fonts.load("12px 'Pretendard'"),
      document.fonts.load("bold 12px 'Pretendard'"),
      document.fonts.load("15px 'Cinzel'")
    ]);
  } catch (e) { /* 글꼴을 못 불러와도 기본 글꼴로 진행 */ }

  installGuard();   // 한 프레임에서 오류가 나도 게임 루프가 멈추지 않게 (systems/Guard.js)
  patchPhaser();   // ⚡ 같은 색 · 자간을 다시 넣으면 글자를 다시 굽지 않는다 (systems/PhaserPatches.js)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_W * RES,     // 논리 640x360 × 렌더링 배율 (각 씬 카메라가 RES 만큼 확대)
    height: GAME_H * RES,
    backgroundColor: '#07060f',
    pixelArt: true,
    roundPixels: true,
    fps: { target: 60, smoothStep: true },
    render: { antialias: false, maxLights: 16 },
    pipeline: { ShockwaveFX, ChromaFX },   // 화면 왜곡 충격파 · 색수차 후처리 (systems/PostFX.js)
    physics: { default: 'arcade', arcade: { gravity: { y: 900 }, fps: 60, debug: false, tileBias: 20 } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },   // 16:9 를 화면(안전 영역)에 꽉 맞추고 가운데로 — 회전·주소창 변화는 setupMobile 이 즉시 재계산
    input: { keyboard: true, mouse: true, touch: true, activePointers: 4 },
    loader: { maxRetries: 3 },   // 실패 · 중단 · 20초 무응답 요청은 3번까지 다시 받는다 (systems/PhaserPatches.js 의 로더 감시)   // 멀티터치: 이동하면서 점프·스킬·대시 동시에
    scene: [BootScene, TitleScene, LobbyScene, CutsceneScene, GameScene, UIScene, EndingScene]
  });
  window.__game = game;   // 개발 중 콘솔 확인용
  installKeyFix(game);    // 한글 입력 모드에서도 키가 먹히게 (systems/KeyFix.js)
  setupMobile(game);
  Perf.install(game);     // 안전 모드 · 성능 자동 전환 (systems/Perf.js)
  Perf.arm(20000);        // 첫 화면까지 20초 안에 튕기면 다음 접속은 안전 모드
  document.getElementById('boot')?.remove();
}
