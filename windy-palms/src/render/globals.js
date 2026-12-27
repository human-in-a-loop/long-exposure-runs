// Light, sky and fog shared by every material in the game, and the times of day.
import { Color, Vector2, Vector3, Vector4, Matrix4 } from '../../vendor/three.min.js';

const v = (x, y, z) => new Vector3(x, y, z);
/** Uniform objects. Every ShaderMaterial uses these same instances, so one change reaches the whole scene. */
export const G = {
  uSunDir: { value: v(-0.8, 0.42, 0.35).normalize() }, uSunCol: { value: v(3, 2, 1) }, uSunGlow: { value: v(1, 0.6, 0.3) },
  uSkyTop: { value: v(0.2, 0.4, 0.8) }, uSkyMid: { value: v(0.5, 0.6, 0.8) }, uSkyLow: { value: v(1, 0.8, 0.6) }, uSkyAnti: { value: v(0.7, 0.6, 0.8) },   // horizon towards and away from the sun
  uAmbSky: { value: v(0.5, 0.6, 0.8) }, uAmbGnd: { value: v(0.4, 0.3, 0.2) }, uAmbSide: { value: v(0.2, 0.1, 0.1) }, uFogD: { value: 0.0011 }, uExposure: { value: 1 }, uShadeTint: { value: v(0.01, 0, 0.02) },
  uNight: { value: 0 }, uTime: { value: 0 }, uEye: { value: v(0, 0, 0) }, uWater: { value: v(0.02, 0.1, 0.12) },
  uHole0: { value: { x: 0, y: 0, z: 0, w: 0 } }, uHole1: { value: { x: 0, y: 0, z: 0, w: 0 } },
  uPatch: { value: v(0, 0, 0) }, uSeaT: { value: 0 }, uNoise: { value: null }, uSigns: { value: null }, uEnv: { value: null },
  uShFar: { value: null }, uShNear: { value: null }, uShDyn: { value: null },
  uShFarM: { value: new Matrix4() }, uShNearM: { value: new Matrix4() }, uShDynM: { value: new Matrix4() }, uShNearC: { value: new Vector4(0, 0, 0, 1) }, uShOn: { value: v(0, 0, 0) },
  uPool: { value: null }, uPoolBox: { value: new Vector4(0, 0, 1, 1) }, uBlob: { value: new Vector4(0, -999, 0, 0) }, uLamp: { value: new Vector4(0, -999, 0, 0) }, uStrata: { value: new Vector4(0, 0, 0, 0) }, uMurk: { value: 1 }, uRes: { value: new Vector2(1, 1) },
};

const lin = (hex, k = 1) => { const c = new Color(hex); return v(c.r * k, c.g * k, c.b * k); };   // three converts hex to linear for us
const sun = (azimuth, elevation) => { const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180; return v(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };   // azimuth from north, clockwise

/**
 * Times of day. The sun sets over the lake in the west (azimuth 270).
 * sun, glow: direct light and the bloom round the disc · top, mid, low, anti: sky from zenith to the horizon under the sun and opposite it
 * ambSky, ambGnd, ambSide: soft light from above, from below and from the sun's side · shade: tint lifted into the darkest tones
 */
export const TIMES = {
  golden: { name: 'Golden hour', dir: sun(248, 24), at: [248, 24], sun: lin(0xffd09a, 3.0), glow: lin(0xffa050, 1.3), top: lin(0x3a72c4, 0.88), mid: lin(0x94b9dc, 0.95), low: lin(0xffd29a, 1.12), anti: lin(0xe2bcc8, 0.84), ambSky: lin(0x8ea2ea, 0.95), ambGnd: lin(0xc09078, 0.4), ambSide: lin(0xffb88a, 0.2), shade: v(0.014, 0.002, 0.03), fog: 0.00095, exposure: 0.9, night: 0, water: lin(0x1c5e6c, 0.5) },
  noon: { name: 'High noon', dir: sun(205, 58), at: [205, 58], sun: lin(0xfff3e0, 2.55), glow: lin(0xfff2dc, 0.42), top: lin(0x1f63c8, 0.92), mid: lin(0x62a2e2, 1.0), low: lin(0xc8e2f2, 1.02), anti: lin(0xb4d6f0, 0.98), ambSky: lin(0x8cb4f6, 0.8), ambGnd: lin(0xc2ae94, 0.36), ambSide: lin(0xfff0dc, 0.1), shade: v(0.004, 0.006, 0.018), fog: 0.0006, exposure: 0.8, night: 0, water: lin(0x127a90, 0.55) },
  dusk: { name: 'Neon dusk', dir: sun(262, 9), at: [262, 9], sun: lin(0xff8468, 1.5), glow: lin(0xff5470, 1.2), top: lin(0x272c7c, 0.72), mid: lin(0x8656a8, 0.8), low: lin(0xff8672, 1.0), anti: lin(0x8f62ac, 0.72), ambSky: lin(0x8e8ee2, 0.72), ambGnd: lin(0x94527c, 0.32), ambSide: lin(0xff6a78, 0.24), shade: v(0.018, 0.002, 0.036), fog: 0.0012, exposure: 1.06, night: 0.72, water: lin(0x2a3c70, 0.45) },
  night: { name: 'After dark', dir: sun(152, 44), at: [152, 44], sun: lin(0xa2b8ff, 0.62), glow: lin(0x8fa6ff, 0.2), top: lin(0x0a1030, 0.5), mid: lin(0x1a2454, 0.6), low: lin(0x4c3c6c, 0.72), anti: lin(0x3a3466, 0.62), ambSky: lin(0x5468c8, 0.36), ambGnd: lin(0x4c4070, 0.2), ambSide: lin(0x6c84e0, 0.12), shade: v(0.012, 0.008, 0.034), fog: 0.0011, exposure: 1.35, night: 1, water: lin(0x0a1a34, 0.5) },
  dawn: { name: 'Sunrise', dir: sun(96, 11), at: [96, 11], sun: lin(0xffc4a0, 1.9), glow: lin(0xff9a6a, 1.2), top: lin(0x3b62b8, 0.82), mid: lin(0xa3a9e0, 0.9), low: lin(0xffc7a8, 1.08), anti: lin(0xb9aede, 0.85), ambSky: lin(0x9aa6e8, 0.85), ambGnd: lin(0xb08890, 0.36), ambSide: lin(0xffa892, 0.2), shade: v(0.012, 0.004, 0.03), fog: 0.0014, exposure: 1.0, night: 0.12, water: lin(0x245066, 0.5) },
};
/** Textures rewritten since the last frame; the renderer uploads them before its first pass, never in the middle of one. */
export const SENDS = new Set();
export function applyTime(id) {
  const t = TIMES[id] || TIMES.golden;
  G.uSunDir.value.copy(t.dir).normalize(); G.uSunCol.value.copy(t.sun); G.uSunGlow.value.copy(t.glow); G.uSkyTop.value.copy(t.top); G.uSkyMid.value.copy(t.mid); G.uSkyLow.value.copy(t.low); G.uSkyAnti.value.copy(t.anti);
  G.uAmbSky.value.copy(t.ambSky); G.uAmbGnd.value.copy(t.ambGnd); G.uAmbSide.value.copy(t.ambSide); G.uShadeTint.value.copy(t.shade); G.uFogD.value = t.fog; G.uExposure.value = t.exposure; G.uNight.value = t.night; G.uWater.value.copy(t.water);
  return t;
}
