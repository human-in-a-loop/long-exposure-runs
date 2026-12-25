// Three sun shadow maps: the whole city (drawn once per time of day), the blocks the camera is looking at (redrawn as the view moves)
// and a tiny crisp one for the skater alone (every frame).
import { WebGLRenderTarget, DepthTexture, DepthFormat, UnsignedIntType, UnsignedShortType, LessEqualCompare, LinearFilter, OrthographicCamera, MeshBasicMaterial, DoubleSide, FrontSide, Matrix4, Vector3, NoBlending, RedFormat } from '../../vendor/three.min.js';
import { G } from './globals.js';

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
/** Near map: covers a ball of radius REACH. It is centred LEAD metres ahead of the skater, redrawn after STEP metres, and only the inner REACH - STEP is ever used, so nobody sees it move. */
const REACH = 66, STEP = 15, LEAD = 24;
function target(size, bits = 24) {
  const d = new DepthTexture(size, size, bits === 16 ? UnsignedShortType : UnsignedIntType); d.format = DepthFormat; d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter;
  return new WebGLRenderTarget(size, size, { depthTexture: d, depthBuffer: true, stencilBuffer: false, format: RedFormat, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter });
}
const depthMat = (side, factor) => { const m = new MeshBasicMaterial({ color: 0xffffff, side, blending: NoBlending }); m.colorWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = factor; m.polygonOffsetUnits = 2; return m; };

export class Shadows {
  constructor(gl, { far = 2048, near = 2048, dyn = 512 } = {}) {
    this.gl = gl; this.sizes = { far, near, dyn };
    this.far = target(far); this.near = target(near); this.dyn = target(dyn, 16);
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 2000); this.world = depthMat(DoubleSide, 1.5); this.body = depthMat(FrontSide, 1); this.farOK = false; this.nearAt = null; this.aim = null; this.redraws = 0;
    this._blank(); G.uShFar.value = this.far.depthTexture; G.uShNear.value = this.near.depthTexture; G.uShDyn.value = this.dyn.depthTexture;
  }
  /** Give each map real, empty storage so the shaders may sample it before its first use. */
  _blank() { const gl = this.gl, was = gl.getRenderTarget(); for (const t of [this.far, this.near, this.dyn]) { gl.initRenderTarget(t); gl.setRenderTarget(t); gl.clear(true, true, false); } gl.setRenderTarget(was); }
  /** The sun moved, or the context came back: redraw everything. */
  dirty() { this.farOK = false; this.nearAt = null; }

  /** Aim the camera so a box of half size r (rz along the sun's slope) around c is covered; snapped to whole texels so edges do not crawl. */
  _aim(c, r, depth, size, M, rz = r) {
    const cam = this.cam, d = G.uSunDir.value; cam.left = -r; cam.right = r; cam.top = rz; cam.bottom = -rz; cam.near = 0.1; cam.far = depth * 2; cam.up.set(0, Math.abs(d.y) > 0.98 ? 0 : 1, Math.abs(d.y) > 0.98 ? 1 : 0);
    cam.position.copy(c).addScaledVector(d, depth); cam.lookAt(c); cam.updateMatrixWorld(true);
    const px = 2 * r / size, pz = 2 * rz / size, X = _x.setFromMatrixColumn(cam.matrixWorld, 0), Y = _y.setFromMatrixColumn(cam.matrixWorld, 1), wx = c.dot(X), wy = c.dot(Y);
    cam.position.addScaledVector(X, Math.round(wx / px) * px - wx).addScaledVector(Y, Math.round(wy / pz) * pz - wy); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); M.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  _draw(rt, scene, mat) { const gl = this.gl, was = scene.overrideMaterial, rt0 = gl.getRenderTarget(); scene.overrideMaterial = mat; gl.setRenderTarget(rt); gl.clear(true, true, false); gl.render(scene, this.cam); const g = gl.getContext(); g.invalidateFramebuffer(g.FRAMEBUFFER, [g.COLOR_ATTACHMENT0]); gl.setRenderTarget(rt0); scene.overrideMaterial = was; }

  /**
   * worldScene holds only the static city. focus: the skater, view: unit direction the camera looks, box: [x0,z0,x1,z1] of the whole map,
   * dt: seconds since the last frame, dynScene: the skater's own scene or null.
   */
  update(worldScene, focus, view, box, dynScene, dt = 1) {
    if (!this.farOK) {
      const c = _c.set((box[0] + box[2]) / 2, 20, (box[1] + box[3]) / 2), r = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2, up = G.uSunDir.value.y;
      this._aim(c, r, 900, this.sizes.far, G.uShFarM.value, Math.min(r, r * up + 130)); this._draw(this.far, worldScene, this.world); this.farOK = true; this.nearAt = null; G.uShOn.value.x = 1;
    }
    // The aim point glides ahead of the skater, so a quick look over the shoulder does not cause a burst of redraws.
    const l = Math.hypot(view.x, view.z) || 1, want = _c.set(focus.x + view.x / l * LEAD, focus.y, focus.z + view.z / l * LEAD);
    if (!this.aim || !this.nearAt || this.aim.distanceTo(want) > 2.4 * LEAD) this.aim = (this.aim || new Vector3()).copy(want); else this.aim.lerp(want, 1 - Math.exp(-3 * Math.min(dt, 0.1)));
    if (!this.nearAt || this.nearAt.distanceTo(this.aim) > STEP) {
      this.nearAt = (this.nearAt || new Vector3()).copy(this.aim); this._aim(this.nearAt, REACH, 420, this.sizes.near, G.uShNearM.value); this._draw(this.near, worldScene, this.world); G.uShOn.value.y = 1; this.redraws++;
    }
    G.uShNearC.value.set(this.aim.x, this.aim.y, this.aim.z, REACH - STEP - 1);
    if (dynScene) { this._aim(focus, 1.9, 3.2, this.sizes.dyn, G.uShDynM.value); this._draw(this.dyn, dynScene, this.body); G.uShOn.value.z = 1; } else G.uShOn.value.z = 0;
  }
  dispose() { for (const t of [this.far, this.near, this.dyn]) { t.depthTexture.dispose(); t.dispose(); } }
}
const _x = new Vector3(), _y = new Vector3(), _c = new Vector3();
