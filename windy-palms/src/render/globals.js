// Light, sky and fog shared by every material in the game, and the four times of day.
import { Color, Vector2, Vector3, Vector4, Matrix4 } from '../../vendor/three.min.js';

const v = (x, y, z) => new Vector3(x, y, z);
/** Uniform objects. Every ShaderMaterial uses these same instances, so one change reaches the whole scene. */
export const G = {
  uSunDir: { value: v(-0.8, 0.42, 0.35).normalize() }, uSunCol: { value: v(3, 2, 1) }, uSunGlow: { value: v(1, 0.6, 0.3) },
  uSkyTop: { value: v(0.2, 0.4, 0.8) }, uSkyMid: { value: v(0.5, 0.6, 0.8) }, uSkyLow: { value: v(1, 0.8, 0.6) },
  uAmbSky: { value: v(0.5, 0.6, 0.8) }, uAmbGnd: { value: v(0.4, 0.3, 0.2) }, uFogD: { value: 0.0011 }, uExposure: { value: 1 },
  uNight: { value: 0 }, uTime: { value: 0 }, uEye: { value: v(0, 0, 0) }, uWater: { value: v(0.02, 0.1, 0.12) },
  uNoise: { value: null }, uSigns: { value: null },
  uShFar: { value: null }, uShNear: { value: null }, uShDyn: { value: null },
  uShFarM: { value: new Matrix4() }, uShNearM: { value: new Matrix4() }, uShDynM: { value: new Matrix4() }, uShNearC: { value: new Vector4(0, 0, 1, 0) }, uShOn: { value: v(0, 0, 0) },
  uPool: { value: null }, uPoolH: { value: null }, uPoolBox: { value: new Vector4(0, 0, 1, 1) }, uRes: { value: new Vector2(1, 1) },
};

const lin = (hex, k = 1) => { const c = new Color(hex); return v(c.r * k, c.g * k, c.b * k); };   // three converts hex to linear for us
const sun = (azimuth, elevation) => { const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180; return v(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };   // azimuth from north, clockwise

/** Times of day. The sun sets over the lake in the west (azimuth 270). */
export const TIMES = {
  golden: { name: 'Golden hour', dir: sun(248, 23), sun: lin(0xffb268, 4.1), glow: lin(0xff9a4a, 1.5), top: lin(0x3f78c4, 0.9), mid: lin(0x9fc0dc, 1.0), low: lin(0xffcf9a, 1.15), ambSky: lin(0x8c9fe0, 0.98), ambGnd: lin(0xd68c62, 0.42), fog: 0.00105, exposure: 0.86, night: 0, water: lin(0x1d5a66, 0.55) },
  noon: { name: 'High noon', dir: sun(200, 62), sun: lin(0xfff0d8, 3.9), glow: lin(0xfff2dc, 0.5), top: lin(0x2467c4, 0.95), mid: lin(0x6fa9e0, 1.05), low: lin(0xcfe4f0, 1.1), ambSky: lin(0x9cc0f2, 1.05), ambGnd: lin(0xc9b08c, 0.42), fog: 0.0007, exposure: 0.8, night: 0, water: lin(0x14748a, 0.6) },
  dusk: { name: 'Neon dusk', dir: sun(262, 9), sun: lin(0xff7a5c, 1.7), glow: lin(0xff5d6c, 1.25), top: lin(0x2a2f78, 0.75), mid: lin(0x8d5fa8, 0.85), low: lin(0xff8f7a, 1.0), ambSky: lin(0x7c78d8, 0.78), ambGnd: lin(0x9c5a78, 0.34), fog: 0.0013, exposure: 1.02, night: 0.72, water: lin(0x2b3f6b, 0.5) },
  night: { name: 'After dark', dir: sun(150, 48), sun: lin(0x9db4ff, 0.55), glow: lin(0x8fa6ff, 0.25), top: lin(0x0b1030, 0.55), mid: lin(0x1d2652, 0.6), low: lin(0x4a3c63, 0.75), ambSky: lin(0x5a6cc0, 0.42), ambGnd: lin(0x5a4668, 0.22), fog: 0.0012, exposure: 1.3, night: 1, water: lin(0x0b1c33, 0.5) },
};
export function applyTime(id) {
  const t = TIMES[id] || TIMES.golden;
  G.uSunDir.value.copy(t.dir).normalize(); G.uSunCol.value.copy(t.sun); G.uSunGlow.value.copy(t.glow); G.uSkyTop.value.copy(t.top); G.uSkyMid.value.copy(t.mid); G.uSkyLow.value.copy(t.low);
  G.uAmbSky.value.copy(t.ambSky); G.uAmbGnd.value.copy(t.ambGnd); G.uFogD.value = t.fog; G.uExposure.value = t.exposure; G.uNight.value = t.night; G.uWater.value.copy(t.water);
  return t;
}
