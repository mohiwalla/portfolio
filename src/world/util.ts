import * as THREE from "three"

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
	const t = (v - a) / (b - a)
	if (t <= 0) return 0
	if (t >= 1) return 1
	return t * t * (3 - 2 * t)
}
/** Critically damped follow. Independent of frame rate, so 60 and 120 Hz screens match. */
export const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))

export const rgb = (value: string) => {
	const n = parseInt(value.slice(1), 16)
	return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255)
}

/** Seeded so every visitor walks through the same valley. */
export function random(seed: number) {
	let s = seed >>> 0
	return () => {
		s = (s + 0x6d2b79f5) >>> 0
		let t = Math.imul(s ^ (s >>> 15), 1 | s)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

export const lattice = (() => {
	const next = random(77)
	const out = new Float32Array(65536)
	for (let i = 0; i < 65536; i++) out[i] = next()
	return out
})()

export function noise(x: number, y: number) {
	const ix = Math.floor(x), iy = Math.floor(y)
	const fx = x - ix, fy = y - iy
	const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
	const x0 = ix & 255, x1 = (ix + 1) & 255
	const r0 = (iy & 255) << 8, r1 = ((iy + 1) & 255) << 8
	const a = lattice[r0 | x0], b = lattice[r0 | x1]
	const c = lattice[r1 | x0], d = lattice[r1 | x1]
	const top = a + (b - a) * u
	return top + (c + (d - c) * u - top) * v
}

export function fbm(x: number, y: number, octaves = 4) {
	let sum = 0, amp = .5, total = 0
	const lat = lattice
	for (let i = 0; i < octaves; i++) {
		const ix = Math.floor(x), iy = Math.floor(y)
		const fx = x - ix, fy = y - iy
		const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
		const x0 = ix & 255, x1 = (ix + 1) & 255
		const r0 = (iy & 255) << 8, r1 = ((iy + 1) & 255) << 8
		const a = lat[r0 | x0], b = lat[r0 | x1]
		const c = lat[r1 | x0], d = lat[r1 | x1]
		const top = a + (b - a) * u
		sum += (top + (c + (d - c) * u - top) * v) * amp
		total += amp
		x = x * 2.03 + 17.1
		y = y * 2.03 + 9.7
		amp *= .5
	}
	return sum / total
}
