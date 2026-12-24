// Three sun shadow maps: the whole city (drawn once per time of day), the blocks around the skater (redrawn every so often)
// and a tiny crisp one for the skater alone (every frame).
import { WebGLRenderTarget, DepthTexture, DepthFormat, UnsignedIntType, UnsignedShortType, LessEqualCompare, LinearFilter, OrthographicCamera, MeshBasicMaterial, DoubleSide, FrontSide, Matrix4, Vector3, NoBlending } from '../../vendor/three.min.js';
import { G } from './globals.js';

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function target(size, bits = 24) {
  const d = new DepthTexture(size, size, bits === 16 ? UnsignedShortType : UnsignedIntType); d.format = DepthFormat; d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter;
  return new WebGLRenderTarget(size, size, { depthTexture: d, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter });
}
const depthMat = (side) => { const m = new MeshBasicMaterial({ color: 0xffffff, side, blending: NoBlending }); m.colorWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = 1.6; m.polygonOffsetUnits = 2; return m; };

export class Shadows {
  constructor(gl, { far = 2048, near = 2048, dyn = 512 } = {}) {
    this.gl = gl; this.sizes = { far, near, dyn };
    this.far = target(far); this.near = target(near); this.dyn = target(dyn, 16);
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 2000); this.cam.matrixAutoUpdate = true;
    this.world = depthMat(DoubleSide); this.body = depthMat(FrontSide); this.body.polygonOffsetFactor = 1; this.farOK = false; this.nearAt = null; this.reach = 62;
    this._blank(); G.uShFar.value = this.far.depthTexture; G.uShNear.value = this.near.depthTexture; G.uShDyn.value = this.dyn.depthTexture;
  }
  /** Give each map real, empty storage so the shaders may sample it before its first use. */
  _blank() { const gl = this.gl, was = gl.getRenderTarget(); for (const t of [this.far, this.near, this.dyn]) { gl.initRenderTarget(t); gl.setRenderTarget(t); gl.clear(true, true, false); } gl.setRenderTarget(was); }
  /** The sun moved, or the context came back: redraw everything. */
  dirty() { this.farOK = false; this.nearAt = null; }

  /** Aim the camera so a box of half size r around c is covered; snapped to whole texels so edges do not crawl. */
  _aim(c, r, depth, size, M, rz = r) {
    const cam = this.cam, d = G.uSunDir.value; cam.left = -r; cam.right = r; cam.top = rz; cam.bottom = -rz; cam.near = 0.1; cam.far = depth * 2; cam.up.set(0, Math.abs(d.y) > 0.98 ? 0 : 1, Math.abs(d.y) > 0.98 ? 1 : 0);
    cam.position.copy(c).addScaledVector(d, depth); cam.lookAt(c); cam.updateMatrixWorld(true);
    const px = 2 * r / size, pz = 2 * rz / size, p = _v.copy(c).applyMatrix4(cam.matrixWorldInverse), X = _x.setFromMatrixColumn(cam.matrixWorld, 0), Y = _y.setFromMatrixColumn(cam.matrixWorld, 1), wx = c.dot(X), wy = c.dot(Y); void p;
    cam.position.addScaledVector(X, Math.round(wx / px) * px - wx).addScaledVector(Y, Math.round(wy / pz) * pz - wy); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); M.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  _draw(rt, scene, mat) { const gl = this.gl, was = scene.overrideMaterial, rt0 = gl.getRenderTarget(); scene.overrideMaterial = mat; gl.setRenderTarget(rt); gl.clear(true, true, false); gl.render(scene, this.cam); gl.setRenderTarget(rt0); scene.overrideMaterial = was; }

  /** worldScene holds only the static chunks. box: [x0,z0,x1,z1] of the whole map. */
  update(worldScene, focus, box, dynScene, dynCenter) {
    if (!this.farOK) {
      const c = _c.set((box[0] + box[2]) / 2, 20, (box[1] + box[3]) / 2), r = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2, up = G.uSunDir.value.y;
      this._aim(c, r, 900, this.sizes.far, G.uShFarM.value, Math.min(r, r * up + 130)); this._draw(this.far, worldScene, this.world); this.farOK = true; this.nearAt = null; G.uShOn.value.x = 1;
    }
    if (!this.nearAt || Math.hypot(focus.x - this.nearAt.x, focus.z - this.nearAt.z) > this.reach * 0.3 || Math.abs(focus.y - this.nearAt.y) > 18) {
      const lead = _c.copy(focus); this.nearAt = this.nearAt || new Vector3(); this.nearAt.copy(focus);
      this._aim(lead, this.reach * 1.42, 420, this.sizes.near, G.uShNearM.value); this._draw(this.near, worldScene, this.world); G.uShNearC.value.set(lead.x, lead.z, this.reach, 0); G.uShOn.value.y = 1;
    }
    if (dynScene) { this._aim(dynCenter, 1.9, 3.2, this.sizes.dyn, G.uShDynM.value); this._draw(this.dyn, dynScene, this.body); G.uShOn.value.z = 1; } else G.uShOn.value.z = 0;
  }
  dispose() { for (const t of [this.far, this.near, this.dyn]) { t.depthTexture.dispose(); t.dispose(); } }
}
const _v = new Vector3(), _x = new Vector3(), _y = new Vector3(), _c = new Vector3();
