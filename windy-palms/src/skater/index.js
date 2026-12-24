// Placeholder rider: replaced by the real character module.
import { BoxGeometry, CapsuleGeometry, Group, Mesh } from '../../vendor/three.min.js';
import { litMaterial } from '../render/index.js';

export const LOOKS = [{ id: 'marz', name: 'Marz' }];
export class SkaterView {
  constructor(renderer) { this.root = new Group(); this.board = new Mesh(new BoxGeometry(0.21, 0.03, 0.81), litMaterial({ color: 0xf2ac2e })); this.man = new Mesh(new CapsuleGeometry(0.2, 1.05, 4, 10), litMaterial({ color: 0xe2413c })); this.root.add(this.board, this.man); renderer.actors.add(this.root); this.focus = [0, 0, 0]; }
  setLook() {} reset() {} event() {} settled() { return true; }
  update(dt, v) { this.root.position.set(...v.p); this.root.quaternion.set(...v.q); this.board.position.set(0, 0.09 + (v.mode === 'air' && v.popped ? 0.15 : 0), 0); this.board.rotation.set(v.manual * -0.2, v.shove, v.flip, 'YXZ'); this.man.position.y = 0.95 - v.crouch * 0.3; this.man.scale.y = 1 - v.crouch * 0.3; this.root.rotation.z += v.mode === 'bail' ? Math.min(1.5, v.bailT * 5) : 0; this.focus[0] = v.p[0]; this.focus[1] = v.p[1]; this.focus[2] = v.p[2]; }
}
