// 🧩 정적 월드 오브젝트 컬링 — 0.2초마다 오브젝트마다 (지금 자리 + 처음 잰 범위)가 카메라 둘레(PAD)에 걸리는지 보고, 아니면 메인 카메라에서만 숨긴다
//  cameraFilter 를 써서 visible · alpha 를 바꾸는 연출(깜빡임 · 트윈)과 따로 논다 · 움직이는 소품도 지금 자리로 다시 잰다
//  Phaser 는 화면 밖 이미지도 매 프레임 정점을 만들어 GPU 로 보낸다 — 필드에서 그려지던 1,348개 중 1,020개가 화면 밖이었다 (2026-11 측정)
export const CULL_PAD = 160;

// 처음 자리 기준 범위 [왼쪽, 위, 오른쪽, 아래] (자리에서 더해 쓴다) — 그래픽 · 타일 · 컨테이너 · 화면 고정 · 아주 큰 것은 null (늘 그린다)
export function cullBox(o) {
  if (!o) return null;
  if (o.__cb !== undefined) return o.__cb;
  let cb = null;
  if (o.getBounds && o.scrollFactorX === 1 && o.scrollFactorY === 1 && !o.pooled && o.type !== 'Graphics' && o.type !== 'TilemapLayer' && o.type !== 'Container' && o.type !== 'ParticleEmitter') {
    try { const b = o.getBounds(); if (b.width < 1400 && b.height < 1400) cb = [b.x - o.x, b.y - o.y, b.right - o.x, b.bottom - o.y]; } catch (e) { cb = null; }
  }
  o.__cb = cb;
  return cb;
}
// 한 오브젝트를 view(+PAD)에 맞춰 메인 카메라(id)에서 숨기거나 보이기
export function cullOne(o, cb, id, x0, y0, x1, y1) {
  const x = o.x, y = o.y, on = !(x + cb[2] < x0 || x + cb[0] > x1 || y + cb[3] < y0 || y + cb[1] > y1);
  const f = on ? (o.cameraFilter & ~id) : (o.cameraFilter | id);
  if (f !== o.cameraFilter) o.cameraFilter = f;
}

export class WorldCull {
  constructor(scene) { this.s = scene; this.list = []; this.t = 0; }
  add(objs) { for (const o of objs) if (o && o.scene && cullBox(o)) this.list.push(o); return this; }
  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = .2;
    const cam = this.s.cameras.main, id = cam.id, v = cam.worldView;
    const x0 = v.x - CULL_PAD, y0 = v.y - CULL_PAD, x1 = v.right + CULL_PAD, y1 = v.bottom + CULL_PAD;
    let dead = 0;
    for (const o of this.list) { if (!o.scene) { dead++; continue; } cullOne(o, o.__cb, id, x0, y0, x1, y1); }
    if (dead) this.list = this.list.filter(o => o.scene);
  }
  clear() { this.list = []; }
}
