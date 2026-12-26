import * as THREE from "three"
import { ink, type Ink } from "./ink"

type V3 = [number, number, number]
type Place = { at?: V3; turn?: V3; scale?: number | V3 }

const matrix = new THREE.Matrix4()
const normalMatrix = new THREE.Matrix3()
const quaternion = new THREE.Quaternion()
const euler = new THREE.Euler()
const posV = new THREE.Vector3()
const scaleV = new THREE.Vector3()
const fromV = new THREE.Vector3()
const toV = new THREE.Vector3()
const spanV = new THREE.Vector3()
const upV = new THREE.Vector3(0, 1, 0)

const unitBox = new THREE.BoxGeometry(1, 1, 1)
const ballCache = new Map<number, THREE.BufferGeometry>()
const pillCache = new Map<string, THREE.BufferGeometry>()
const ringCache = new Map<string, THREE.BufferGeometry>()

function cachedBall(detail: number) {
	let g = ballCache.get(detail)
	if (!g) { g = new THREE.SphereGeometry(1, detail, Math.max(6, detail * .7 | 0)); ballCache.set(detail, g) }
	return g
}

/**
 * Collects simple shapes into one vertex-colored mesh. Everything you can see
 * in the valley starts here; there are no model files to download.
 */
export class Kit {
	private position: number[] = []
	private normal: number[] = []
	private tint: number[] = []
	private uv: number[] = []

	add(geometry: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Place = {}, dispose = false) {
		const sx = typeof scale === "number" ? scale : scale[0]
		const sy = typeof scale === "number" ? scale : scale[1]
		const sz = typeof scale === "number" ? scale : scale[2]
		posV.set(at[0], at[1], at[2])
		euler.set(turn[0], turn[1], turn[2])
		quaternion.setFromEuler(euler)
		scaleV.set(sx, sy, sz)
		matrix.compose(posV, quaternion, scaleV)
		normalMatrix.getNormalMatrix(matrix)

		const me = matrix.elements
		const m0 = me[0], m1 = me[1], m2 = me[2]
		const m4 = me[4], m5 = me[5], m6 = me[6]
		const m8 = me[8], m9 = me[9], m10 = me[10]
		const m12 = me[12], m13 = me[13], m14 = me[14]

		const ne = normalMatrix.elements
		const n0 = ne[0], n1 = ne[1], n2 = ne[2]
		const n3 = ne[3], n4 = ne[4], n5 = ne[5]
		const n6 = ne[6], n7 = ne[7], n8 = ne[8]

		const hex = parseInt(color.slice(1), 16)
		const cr = (hex >> 16 & 255) / 255, cg = (hex >> 8 & 255) / 255, cb = (hex & 255) / 255

		const p = geometry.attributes.position.array
		const n = geometry.attributes.normal.array
		const u = geometry.attributes.uv?.array
		const idx = geometry.index?.array
		const posOut = this.position, normOut = this.normal, tintOut = this.tint, uvOut = this.uv

		if (idx) {
			for (let k = 0; k < idx.length; k++) {
				const vi = idx[k]
				const i3 = vi * 3
				const px = p[i3], py = p[i3 + 1], pz = p[i3 + 2]
				posOut.push(
					m0 * px + m4 * py + m8 * pz + m12,
					m1 * px + m5 * py + m9 * pz + m13,
					m2 * px + m6 * py + m10 * pz + m14,
				)
				const nx = n[i3], ny = n[i3 + 1], nz = n[i3 + 2]
				const tnx = n0 * nx + n3 * ny + n6 * nz
				const tny = n1 * nx + n4 * ny + n7 * nz
				const tnz = n2 * nx + n5 * ny + n8 * nz
				const inv = 1 / (Math.sqrt(tnx * tnx + tny * tny + tnz * tnz) || 1)
				normOut.push(tnx * inv, tny * inv, tnz * inv)
				tintOut.push(cr, cg, cb)
				if (u) uvOut.push(u[vi * 2], u[vi * 2 + 1])
				else uvOut.push(0, 0)
			}
		} else {
			const count = p.length / 3
			for (let vi = 0; vi < count; vi++) {
				const i3 = vi * 3
				const px = p[i3], py = p[i3 + 1], pz = p[i3 + 2]
				posOut.push(
					m0 * px + m4 * py + m8 * pz + m12,
					m1 * px + m5 * py + m9 * pz + m13,
					m2 * px + m6 * py + m10 * pz + m14,
				)
				const nx = n[i3], ny = n[i3 + 1], nz = n[i3 + 2]
				const tnx = n0 * nx + n3 * ny + n6 * nz
				const tny = n1 * nx + n4 * ny + n7 * nz
				const tnz = n2 * nx + n5 * ny + n8 * nz
				const inv = 1 / (Math.sqrt(tnx * tnx + tny * tny + tnz * tnz) || 1)
				normOut.push(tnx * inv, tny * inv, tnz * inv)
				tintOut.push(cr, cg, cb)
				if (u) uvOut.push(u[vi * 2], u[vi * 2 + 1])
				else uvOut.push(0, 0)
			}
		}
		if (dispose) geometry.dispose()
		return this
	}

	box(size: V3, color: string, place?: Place) {
		const s = place?.scale
		const sx = typeof s === "number" ? s : s ? s[0] : 1
		const sy = typeof s === "number" ? s : s ? s[1] : 1
		const sz = typeof s === "number" ? s : s ? s[2] : 1
		return this.add(unitBox, color, { at: place?.at, turn: place?.turn, scale: [size[0] * sx, size[1] * sy, size[2] * sz] })
	}
	ball(radius: number, color: string, place?: Place, detail = 14) {
		const s = place?.scale
		const sx = (typeof s === "number" ? s : s ? s[0] : 1) * radius
		const sy = (typeof s === "number" ? s : s ? s[1] : 1) * radius
		const sz = (typeof s === "number" ? s : s ? s[2] : 1) * radius
		return this.add(cachedBall(detail), color, { at: place?.at, turn: place?.turn, scale: [sx, sy, sz] })
	}
	tube(top: number, bottom: number, tall: number, color: string, place?: Place, sides = 12, open = false) {
		return this.add(new THREE.CylinderGeometry(top, bottom, tall, sides, 1, open), color, place, true)
	}
	pill(radius: number, length: number, color: string, place?: Place) {
		const k = `${radius},${length}`
		let g = pillCache.get(k)
		if (!g) { g = new THREE.CapsuleGeometry(radius, length, 5, 11); pillCache.set(k, g) }
		return this.add(g, color, place)
	}
	ring(radius: number, thick: number, color: string, place?: Place, turn = Math.PI * 2) {
		const k = `${radius},${thick},${turn}`
		let g = ringCache.get(k)
		if (!g) { g = new THREE.TorusGeometry(radius, thick, 7, 22, turn); ringCache.set(k, g) }
		return this.add(g, color, place)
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
		fromV.set(a[0], a[1], a[2])
		toV.set(b[0], b[1], b[2])
		spanV.subVectors(toV, fromV)
		const length = spanV.length()
		quaternion.setFromUnitVectors(upV, spanV.multiplyScalar(1 / (length || 1)))
		euler.setFromQuaternion(quaternion)
		const mx = (a[0] + b[0]) * .5, my = (a[1] + b[1]) * .5, mz = (a[2] + b[2]) * .5
		this.add(new THREE.CylinderGeometry(end, radius, length, 9, 1), color, { at: [mx, my, mz], turn: [euler.x, euler.y, euler.z] }, true)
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
	const hex = parseInt(color.slice(1), 16)
	const uniforms = {
		uTone: { value: new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255) },
		uPower: { value: strength },
	}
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
