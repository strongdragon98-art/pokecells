// ⚡ Phaser 보정 (부팅 전에 한 번): 글자 최적화 · 깊이 정렬 · 원 조각 수 · 로더 감시
//  글자: 같은 값을 다시 넣어도 글자 캔버스를 처음부터 다시 그리고 GPU 로 텍스처를 올리던 것을 건너뛴다
//  Text.setColor · setFill · setBackgroundColor · setLetterSpacing 은 값이 같아도 updateText() — HUD 가 매 프레임 부르면
//  프레임마다 글자 십여 개를 다시 굽는다 (texImage2D · 아이폰 렉 · 2026-11 측정). setText · setFontSize · setStroke 는 Phaser 가 이미 거른다
import Phaser from 'phaser';

let done = false;
export function patchPhaser() {
  if (done) return;
  done = true;
  const TS = Phaser.GameObjects.TextStyle && Phaser.GameObjects.TextStyle.prototype;
  if (TS) {
    const same = (fn, key) => function (v) { return this[key] === v && typeof v === 'string' ? this.parent : fn.call(this, v); };
    TS.setColor = same(TS.setColor, 'color');
    TS.setFill = same(TS.setFill, 'color');
    TS.setBackgroundColor = same(TS.setBackgroundColor, 'backgroundColor');
  }
  // 같은 깊이를 다시 넣으면 장면 전체(수천 개) 깊이 정렬을 다시 예약하지 않는다 (Depth 컴포넌트는 클래스마다 복사돼 있다)
  for (const C of Object.values(Phaser.GameObjects)) {
    const P = C && C.prototype, d = P && Object.getOwnPropertyDescriptor(P, 'depth');
    if (!d || !d.set || d.set.__same) continue;
    const set = d.set, nset = function (v) { if (this._depth === v) return; set.call(this, v); };
    nset.__same = true;
    try { Object.defineProperty(P, 'depth', { get: d.get, set: nset, enumerable: d.enumerable, configurable: true }); } catch (e) { /* 바꿀 수 없는 클래스는 그대로 */ }
  }
  // 🛡️ 로더 감시: 브라우저가 요청을 중단(abort)하면 Phaser 는 onload · onerror 를 받지 못해 그 파일이 영영 '받는 중'으로 남고 부팅이 멈췄다
  //  (헤드리스에서 3번에 1번꼴 재현 · readyState 4 / status 0 · 아이폰 사파리도 화면 전환 · 네트워크 변경 때 요청을 끊는다)
  //  게다가 Phaser 는 전역 loader.timeout 을 파일마다 0 으로 덮어쓴다 → 중단 · 끝났는데 결과가 없음 · 20초 무응답이면 실패로 넘겨 다시 받는다 (maxRetries)
  const LF = Phaser.Loader && Phaser.Loader.File && Phaser.Loader.File.prototype, LOADING = Phaser.Loader.FILE_LOADING;
  if (LF && LF.load && !LF.load.__guard) {
    const load = LF.load;
    LF.load = function () {
      load.call(this);
      const file = this, x = this.xhrLoader;
      if (!x || this.state !== LOADING || !x.addEventListener) return;
      const fail = () => { if (file.xhrLoader === x && file.state === LOADING) file.onError(x); };
      x.addEventListener('abort', fail);
      x.addEventListener('loadend', () => setTimeout(fail, 0));   // onload 가 먼저 FILE_LOADED 로 바꾼다 — 그대로면 결과 없이 끝난 요청
      try { if (!x.timeout) x.timeout = 20000; } catch (e) { /* 동기 요청 등 */ }
    };
    LF.load.__guard = true;
  }
  // 🟠 원 · 호 조각 수: Phaser WebGL 은 반지름과 상관없이 모든 호를 100조각(iterStep 0.01)으로 쪼개 매 프레임 삼각분할한다
  //  반지름 2px 키캡 모서리도 100점 · 둥근 사각형 하나에 400점 — HUD 만으로 프레임당 정점 7만 개 (2026-11 측정)
  //  → 반지름에 맞춘 조각 수(한 바퀴 8 ~ 64)로 같은 호를 lineTo 로 직접 낸다 (첫 점은 길을 새로 열거나 이어 붙인다 — Phaser ARC 와 같은 규칙)
  const GP = Phaser.GameObjects.Graphics && Phaser.GameObjects.Graphics.prototype, PI2 = Math.PI * 2;
  if (GP && GP.arc && !GP.arc.__seg) {
    GP.arc = function (x, y, radius, startAngle, endAngle, anticlockwise = false, overshoot = 0) {
      let sweep = endAngle - startAngle;
      if (anticlockwise) { if (sweep < -PI2) sweep = -PI2; else if (sweep > 0) sweep = -PI2 + sweep % PI2; }
      else if (sweep > PI2) sweep = PI2;
      else if (sweep < 0) sweep = PI2 + sweep % PI2;
      const full = Math.min(64, Math.max(8, Math.round(6 + Math.abs(radius) * 3))), segs = Math.max(2, Math.ceil(full * Math.abs(sweep) / PI2));
      const n = Math.floor(segs * (1 + overshoot) + 1e-9);
      for (let i = 0; i <= n; i++) { const a = startAngle + sweep * (i / segs); this.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius); }
      return this;
    };
    GP.arc.__seg = true;
  }
  const T = Phaser.GameObjects.Text && Phaser.GameObjects.Text.prototype;
  if (T) {
    const ls = T.setLetterSpacing;
    T.setLetterSpacing = function (v) { return this.letterSpacing === v ? this : ls.call(this, v); };
  }
}
