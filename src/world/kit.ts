import * as THREE from "three"
import { ink, type Ink } from "./ink"
import { rgb } from "./util"

type V3 = [number, number, number]
type Place = { at?: V3; turn?: V3; scale?: number | V3 }

const matrix = new THREE.Matrix4()
const quaternion = new THREE.Quaternion()
const euler = new THREE.Euler()

/**
 * Collects simple shapes into one vertex-colored mesh. Everything you can see
 * in the valley starts here; there are no model files to download.
 */
export class Kit {
	private position: number[] = []
	private normal: number[] = []
	private tint: number[] = []
	private uv: number[] = []

	add(geometry: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Place = {}) {
		const s = typeof scale === "number" ? [scale, scale, scale] : scale
		matrix.compose(new THREE.Vector3(...at), quaternion.setFromEuler(euler.set(...turn)), new THREE.Vector3(...s))
		const source = geometry.index ? geometry.toNonIndexed() : geometry.clone()
		source.applyMatrix4(matrix)
		const c = rgb(color)
		const p = source.attributes.position.array, n = source.attributes.normal.array, u = source.attributes.uv?.array
		for (let i = 0; i < p.length; i++) { this.position.push(p[i]); this.normal.push(n[i]) }
		for (let i = 0; i < p.length / 3; i++) {
			this.tint.push(c.x, c.y, c.z)
			this.uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0)
		}
		source.dispose()
		return this
	}

	box(size: V3, color: string, place?: Place) { return this.add(new THREE.BoxGeometry(...size), color, place) }
	ball(radius: number, color: string, place?: Place, detail = 14) { return this.add(new THREE.SphereGeometry(radius, detail, Math.max(6, detail * .7 | 0)), color, place) }
	tube(top: number, bottom: number, tall: number, color: string, place?: Place, sides = 12, open = false) {
		return this.add(new THREE.CylinderGeometry(top, bottom, tall, sides, 1, open), color, place)
	}
	pill(radius: number, length: number, color: string, place?: Place) { return this.add(new THREE.CapsuleGeometry(radius, length, 5, 11), color, place) }
	ring(radius: number, thick: number, color: string, place?: Place, turn = Math.PI * 2) {
		return this.add(new THREE.TorusGeometry(radius, thick, 7, 22, turn), color, place)
	}
	/** Dark glass by day, amber by night. A red channel above one marks it for the shader. */
	window(size: V3, place?: Place) {
		const start = this.tint.length
		this.box(size, "#ffffff", place)
		for (let i = start; i < this.tint.length; i += 3) this.tint[i] = 2
		return this
	}
	/** A capsule between two points. Good for limbs, ropes and handlebars. */
	limb(a: V3, b: V3, radius: number, color: string, end = radius) {
		const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b)
		const span = to.clone().sub(from), length = span.length()
		const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize())
		const e = new THREE.Euler().setFromQuaternion(q)
		const mid = from.add(to).multiplyScalar(.5)
		this.add(new THREE.CylinderGeometry(end, radius, length, 9, 1), color, { at: [mid.x, mid.y, mid.z], turn: [e.x, e.y, e.z] })
		this.ball(radius, color, { at: a }, 9)
		return this.ball(end, color, { at: b }, 9)
	}

	geometry() {
		const geometry = new THREE.BufferGeometry()
		geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3))
		geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3))
		geometry.setAttribute("tint", new THREE.Float32BufferAttribute(this.tint, 3))
		geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2))
		return geometry
	}
	mesh(material: Ink = plain()) { return new THREE.Mesh(this.geometry(), material) }
}

let shared: Ink | undefined
/** The everyday material. */
export const plain = () => shared ??= ink({
	frag: `if (vC.r > 1.5) {
		float on = smoothstep(.25, .6, uNight + hash(floor(vW.xz)) * .3 - .15);
		col = mix(paint(vec3(.30, .43, .58), vW, n), vec3(1., .76, .36), on); glow = on * .8;
	} else col = paint(vC, vW, n);`,
})

/** Emits its own color day and night. Feeds the bloom. */
export const glowing = (color: string, strength = 1) => {
	const uniforms = { uTone: { value: rgb(color) }, uPower: { value: strength } }
	return Object.assign(ink({
		cast: false, uniforms,
		head: "uniform vec3 uTone; uniform float uPower;",
		frag: "col = uTone * max(uPower, .25); glow = clamp(uPower, 0., 1.); line = 0.;",
	}), { tone: uniforms.uTone, power: uniforms.uPower })
}

export const group = (...items: THREE.Object3D[]) => {
	const g = new THREE.Group()
	g.add(...items)
	return g
}
