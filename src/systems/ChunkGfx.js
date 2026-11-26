// 🧩 넓은 정적 그림을 구역(청크)별 Graphics 로 나눠 그리고, 카메라에 걸린 구역만 그린다
//  Phaser 의 Graphics 는 화면 밖 명령까지 매 프레임 처음부터 다시 그린다 — 맵 전체 암반 · 굴 벽 · 난간을 한 Graphics 에 그리면
//  프레임마다 명령 10만 개 이상 (아이폰 렉의 가장 큰 원인 · 2026-11 측정). 구역으로 나누면 화면 둘레 몇 구역 몫만 그린다
//  쓰는 법: Graphics 대신 new ChunkGfx(scene, depth) — fillStyle · lineStyle · fillRect · fillPoints · lineBetween · fillCircle … 같은 이름
//   사각형은 구역 경계에서 잘라 넣고(빈틈 없음), 그 밖의 도형은 바운딩 박스 가운데 구역에 넣는다 (구역의 실제 범위로 걸러서 튀어나온 도형도 잘리지 않는다)
//   cullChunks(scene) 를 매 프레임 부르면 (GameScene.update) 화면 밖 구역을 숨긴다 · setVisible 은 덮개 켜고 끄기 (화면 안 구역만 실제로 보인다)
const SIZE = 512, MARGIN = 96;

export class ChunkGfx {
  constructor(scene, depth = 0, size = SIZE) {
    this.s = scene; this.depth = depth; this.size = size;
    this.cells = new Map(); this.list = [];
    this.fs = [0xffffff, 1]; this.ls = [1, 0xffffff, 1]; this.blend = null;
    this.vis = true; this.dead = false;
    this.x = -1e6; this.y = -1e6;   // 방별 소품 묶기(Props.groupByRoom)가 어느 방에도 넣지 않게
    (scene.chunkGfx || (scene.chunkGfx = [])).push(this);
  }
  get visible() { return this.vis; }
  get scene() { return this.dead ? null : this.s; }
  cell(x, y) {
    const cx = Math.floor(x / this.size), cy = Math.floor(y / this.size), k = cx * 65536 + cy;
    let c = this.cells.get(k);
    if (!c) {
      const g = this.s.add.graphics().setDepth(this.depth).setVisible(this.vis);
      if (this.blend != null) g.setBlendMode(this.blend);
      c = { g, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, fs: null, ls: null, on: true };
      this.cells.set(k, c); this.list.push(c);
    }
    return c;
  }
  at(x0, y0, x1, y1) {
    const c = this.cell((x0 + x1) / 2, (y0 + y1) / 2);
    if (x0 < c.x0) c.x0 = x0; if (y0 < c.y0) c.y0 = y0; if (x1 > c.x1) c.x1 = x1; if (y1 > c.y1) c.y1 = y1;
    return c;
  }
  F(c) { const f = this.fs; if (c.fs !== f) { c.g.fillStyle(f[0], f[1]); c.fs = f; } return c.g; }
  L(c) { const l = this.ls; if (c.ls !== l) { c.g.lineStyle(l[0], l[1], l[2]); c.ls = l; } return c.g; }
  fillStyle(color, alpha = 1) { const f = this.fs; if (f[0] !== color || f[1] !== alpha) this.fs = [color, alpha]; return this; }
  lineStyle(width, color, alpha = 1) { const l = this.ls; if (l[0] !== width || l[1] !== color || l[2] !== alpha) this.ls = [width, color, alpha]; return this; }
  fillRect(x, y, w, h) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    if (!w || !h) return this;
    const S = this.size, ax = Math.floor(x / S), bx = Math.floor((x + w - 1e-6) / S), ay = Math.floor(y / S), by = Math.floor((y + h - 1e-6) / S);
    if (ax === bx && ay === by) { this.F(this.at(x, y, x + w, y + h)).fillRect(x, y, w, h); return this; }
    for (let i = ax; i <= bx; i++) for (let j = ay; j <= by; j++) {   // 구역 경계에서 잘라 넣는다
      const px = Math.max(x, i * S), py = Math.max(y, j * S), qx = Math.min(x + w, (i + 1) * S), qy = Math.min(y + h, (j + 1) * S);
      if (qx > px && qy > py) this.F(this.at(px, py, qx, qy)).fillRect(px, py, qx - px, qy - py);
    }
    return this;
  }
  strokeRect(x, y, w, h) { this.L(this.at(x, y, x + w, y + h)).strokeRect(x, y, w, h); return this; }
  box(pts) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; } return this.at(x0, y0, x1, y1); }
  fillPoints(pts, closeShape, closePath) { if (pts.length) this.F(this.box(pts)).fillPoints(pts, closeShape, closePath); return this; }
  strokePoints(pts, closeShape, closePath) { if (pts.length) this.L(this.box(pts)).strokePoints(pts, closeShape, closePath); return this; }
  fillTriangle(x0, y0, x1, y1, x2, y2) { this.F(this.at(Math.min(x0, x1, x2), Math.min(y0, y1, y2), Math.max(x0, x1, x2), Math.max(y0, y1, y2))).fillTriangle(x0, y0, x1, y1, x2, y2); return this; }
  lineBetween(x0, y0, x1, y1) { const w = this.ls[0] / 2; this.L(this.at(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w)).lineBetween(x0, y0, x1, y1); return this; }
  fillCircle(x, y, r) { this.F(this.at(x - r, y - r, x + r, y + r)).fillCircle(x, y, r); return this; }
  strokeCircle(x, y, r) { this.L(this.at(x - r, y - r, x + r, y + r)).strokeCircle(x, y, r); return this; }
  fillEllipse(x, y, w, h) { this.F(this.at(x - w / 2, y - h / 2, x + w / 2, y + h / 2)).fillEllipse(x, y, w, h); return this; }
  fillRoundedRect(x, y, w, h, r) { this.F(this.at(x, y, x + w, y + h)).fillRoundedRect(x, y, w, h, r); return this; }
  setDepth(d) { this.depth = d; for (const c of this.list) c.g.setDepth(d); return this; }
  setBlendMode(b) { this.blend = b; for (const c of this.list) c.g.setBlendMode(b); return this; }
  setVisible(v) { this.vis = !!v; for (const c of this.list) c.g.setVisible(this.vis && c.on); return this; }
  clear() { for (const c of this.list) c.g.destroy(); this.cells.clear(); this.list = []; return this; }
  // 카메라(view = worldView)에 걸린 구역만 보이게
  cull(view) {
    if (!this.vis) return;
    const vx0 = view.x - MARGIN, vy0 = view.y - MARGIN, vx1 = view.x + view.width + MARGIN, vy1 = view.y + view.height + MARGIN;
    for (const c of this.list) {
      const on = !(c.x1 < vx0 || c.x0 > vx1 || c.y1 < vy0 || c.y0 > vy1);
      if (on !== c.on) { c.on = on; c.g.setVisible(on); }
    }
  }
  destroy() {
    if (this.dead) return;
    this.dead = true; this.clear();
    const arr = this.s.chunkGfx; if (arr) { const i = arr.indexOf(this); if (i >= 0) arr.splice(i, 1); }
  }
}
// 매 프레임: 장면의 모든 구역 그림을 메인 카메라에 맞춰 거른다
export function cullChunks(scene) {
  const arr = scene.chunkGfx;
  if (!arr || !arr.length) return;
  const view = scene.cameras.main.worldView;
  for (const cg of arr) cg.cull(view);
}
