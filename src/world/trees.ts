import * as THREE from "three"
import { ink } from "./ink"
import { height, PLACES } from "./land"
import { fbm, random } from "./util"

/** A sheet of nine little leaf clusters, stamped once and reused by every tree. */
function leafSheet() {
	const n = 96, cell = 32
	const canvas = document.createElement("canvas")
	canvas.width = canvas.height = n
	const ctx = canvas.getContext("2d", { willReadFrequently: true })!
	const next = random(12)
	for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++) {
		const leaves = 15
		for (let i = 0; i < leaves; i++) {
			const a = next() * Math.PI * 2, r = Math.sqrt(next()) * 11
			ctx.save()
			ctx.translate(gx * cell + 16 + Math.cos(a) * r, gy * cell + 16 + Math.sin(a) * r)
			ctx.rotate(a + (next() - .5) * 1.6)
			// Red carries a per-leaf tone so neighbours separate.
			ctx.fillStyle = `rgb(${60 + next() * 190 | 0},0,0)`
			ctx.beginPath()
			ctx.ellipse(0, 0, 4.9, 2.5, 0, 0, 7)
			ctx.fill()
			ctx.restore()
		}
	}
	const texture = new THREE.CanvasTexture(canvas)
	texture.magFilter = texture.minFilter = THREE.NearestFilter
	texture.generateMipmaps = false
	texture.premultiplyAlpha = false
	return texture
}

export const LEAVES = {
	oak: ["#0a2f3a", "#0f5040", "#2b7f34", "#79b52c", "#d2e045"],
	lime: ["#0f4543", "#1d7045", "#55a337", "#a2cc3a", "#e4ea62"],
	teal: ["#082c3b", "#0e4a4b", "#1f7551", "#54a254", "#a6cd62"],
	rust: ["#451c33", "#84303a", "#c4502f", "#ee8a36", "#ffc95e"],
	pine: ["#07242f", "#0b3a40", "#14584a", "#2f7f4f", "#7db25a"],
}
const vec = (tones: string[]) => tones.map(tone => {
	const n = parseInt(tone.slice(1), 16)
	return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255)
})

let sheet: THREE.Texture | undefined

/** Billboard leaves that borrow the normal of the clump they belong to. */
function leafMaterial(tones: string[], size: number, near = false) {
	return ink({
		side: THREE.DoubleSide,
		uniforms: { uLeaf: { value: sheet ??= leafSheet() }, uTones: { value: vec(tones) } },
		head: `uniform sampler2D uLeaf; uniform vec3 uTones[5];
		attribute vec4 leaf;
		attribute vec4 clump;
		varying vec2 vCell; varying vec4 vClump;`,
		vert: /* glsl */ `
		vec3 c = (m * vec4(leaf.xyz, 1.)).xyz;
		float big = length(m[0].xyz);
		vec2 blow = wind(c) * ${near ? ".09" : ".07"} * big;
		float flutter = sin(uTime * 3.1 + leaf.w * 60. + c.x) * .025;
		vec3 forward = normalize(uEye - c);
		vec3 up = normalize(cross(forward, uRight));
		float turn = leaf.w * 6.28 + flutter * 4.;
		vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xy;
		float s = ${size.toFixed(2)} * (.72 + fract(leaf.w * 9.7) * .56) * big * uGrow;
		w = vec4(c + (uRight * q.x + up * q.y) * s, 1.);
		w.xz += blow; w.y += flutter * big * .5;
		n = normalize(mat3(m) * clump.xyz);
		vCell = floor(vec2(fract(leaf.w * 17.) * 3., fract(leaf.w * 41.) * 3.));
		vClump = clump;`,
		frag: /* glsl */ `
		vec4 t = texture(uLeaf, (vCell + vUv * .96 + .02) / 3.);
		if (t.a < .5) discard;
		float l = level(vW, normalize(vN), .32) + (t.r - .58) * .3 + vClump.w;
		// Light leaks through thin edges when the sun is behind the crown.
		l += .3 * pow(max(0., dot(normalize(vW - uEye), uLight)), 3.) * step(.4, t.r);
		float q = steps(l, 5.);
		col = grade(pick(uTones, q), q, lamps(vW, n));
		line = 0.;`,
	})
}

function leafGeometry(leaves: number[], clumps: number[]) {
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3))
	geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2))
	geometry.setAttribute("leaf", new THREE.InstancedBufferAttribute(new Float32Array(leaves), 4))
	geometry.setAttribute("clump", new THREE.InstancedBufferAttribute(new Float32Array(clumps), 4))
	geometry.instanceCount = leaves.length / 4
	return geometry
}

const bark = () => ink({
	head: "",
	frag: /* glsl */ `
	float grain = texture(uNoise, vec2(atan(n.z, n.x) * .5, vW.y * .05) + vC.xy).b;
	float l = level(vW, n, .1) + (grain - .5) * .55;
	float q = steps(l, 5.);
	vec3 t[5] = vec3[5](vec3(.129, .090, .145), vec3(.235, .149, .184), vec3(.388, .239, .208), vec3(.624, .404, .259), vec3(.871, .643, .388));
	col = grade(pick(t, q), q, lamps(vW, n));`,
})

type Limb = { points: THREE.Vector3[]; radii: number[] }

/** Skins each branch as one continuous tube, carrying its frame around the bends. */
function tubes(limbs: Limb[]) {
	const position: number[] = [], normal: number[] = [], tint: number[] = [], index: number[] = []
	const sides = 9
	for (const { points, radii } of limbs) {
		const start = position.length / 3
		let u = new THREE.Vector3(1, 0, 0)
		points.forEach((point, r) => {
			const axis = points[Math.min(r + 1, points.length - 1)].clone().sub(points[Math.max(r - 1, 0)]).normalize()
			u = u.clone().addScaledVector(axis, -u.dot(axis))
			if (u.lengthSq() < .01) u.set(0, 0, 1).addScaledVector(axis, -axis.z)
			u.normalize()
			const v = axis.clone().cross(u)
			for (let s = 0; s <= sides; s++) {
				const angle = s / sides * Math.PI * 2
				const n = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
				position.push(point.x + n.x * radii[r], point.y + n.y * radii[r], point.z + n.z * radii[r])
				normal.push(n.x, n.y, n.z)
				tint.push(points[0].x, points[0].z, 0)
			}
		})
		for (let r = 0; r < points.length - 1; r++) for (let s = 0; s < sides; s++) {
			const k = start + r * (sides + 1) + s
			index.push(k, k + 1, k + sides + 1, k + sides + 1, k + 1, k + sides + 2)
		}
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
	geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
	geometry.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3))
	geometry.setIndex(index)
	return geometry
}

/** The old oak. Branches fork from one trunk, then every tip grows a crown. */
export function oak() {
	const next = random(31)
	const limbs: Limb[] = []
	const tips: { at: THREE.Vector3; size: number }[] = []
	const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
	const trunk = [v(0, -.6, 0), v(.05, .5, 0), v(-.12, 1.7, .05), v(-.3, 2.9, 0), v(-.35, 3.7, 0)]
	const thick = [1.12, .78, .62, .6, .64]
	limbs.push({ points: trunk, radii: thick })
	for (let i = 0; i < 8; i++) {
		const a = i / 8 * Math.PI * 2 + next() * .5
		const reach = 1.25 + next() * .95
		limbs.push({ points: [v(Math.cos(a) * .3, 1.1, Math.sin(a) * .3), v(Math.cos(a) * .75, .3, Math.sin(a) * .75), v(Math.cos(a) * reach, -.2, Math.sin(a) * reach)], radii: [.36, .36, .1] })
	}
	function fork(from: THREE.Vector3, way: THREE.Vector3, length: number, radius: number, depth: number) {
		let at = from.clone(), dir = way.clone().normalize(), r = radius
		const parts = 3
		const branch: Limb = { points: [from], radii: [radius] }
		limbs.push(branch)
		for (let i = 0; i < parts; i++) {
			dir = dir.clone().add(v((next() - .5) * .42, (next() - .32) * .3, (next() - .5) * .42)).normalize()
			const to = at.clone().addScaledVector(dir, length / parts)
			const end = r * .8
			branch.points.push(to)
			branch.radii.push(end)
			at = to; r = end
			if (depth > 0 && i > 0) {
				const side = v(next() - .5, .1 + next() * .35, next() - .5).normalize()
				fork(at, dir.clone().multiplyScalar(.6).add(side), length * .62, r * .62, depth - 1)
			}
		}
		tips.push({ at, size: 1.05 + next() * .5 + depth * .22 })
	}
	const fan: [number, number, number, number, number][] = [
		[-1.35, .42, .25, 4.7, .4], [-.8, .95, -.6, 4.1, .38], [.15, 1.35, .15, 3.9, .42],
		[1.05, .8, .5, 4.3, .4], [1.35, .45, -.35, 4.5, .36], [-.35, .75, 1.05, 3.7, .32], [.45, .85, -1.1, 3.9, .32], [-1.1, .75, .9, 3.6, .28],
	]
	for (const [x, y, z, length, r] of fan) fork(v(-.35, 3.35, 0), v(x, y, z), length, r, 1)

	const leaves: number[] = [], clumps: number[] = []
	const middle = v(0, 5.4, 0)
	for (const { at, size } of tips) {
		const count = Math.round(62 * size)
		for (let i = 0; i < count; i++) {
			const d = v(next() - .5, (next() - .42) * .95, next() - .5).normalize()
			const r = size * (.55 + next() * .55)
			const p = at.clone().add(d.clone().multiply(v(1.25, .72, 1.25)).multiplyScalar(r))
			leaves.push(p.x, p.y, p.z, next())
			const n = d.lerp(p.clone().sub(middle).normalize(), .42).normalize()
			const inside = p.distanceTo(middle)
			clumps.push(n.x, n.y, n.z, inside < 2.1 ? -.2 : (p.y - 5.4) * .024)
		}
	}
	const trunkMesh = new THREE.Mesh(tubes(limbs), bark())
	const crown = new THREE.Mesh(leafGeometry(leaves, clumps), leafMaterial(LEAVES.oak, .92, true))
	crown.frustumCulled = false
	const tree = new THREE.Group()
	tree.add(trunkMesh, crown)
	return tree
}

type Spot = { x: number; y: number; z: number; s: number; r: number }

/** Scatter trees anywhere dry that isn't a landmark, path or the opening view. */
function scatter(count: number, seed: number, accept: (x: number, z: number, h: number) => number, size: [number, number], bound = 208) {
	const next = random(seed), spots: Spot[] = []
	for (let tries = 0; tries < count * 40 && spots.length < count; tries++) {
		const x = (next() - .5) * 2 * bound, z = (next() - .5) * 2 * bound - 20
		const h = height(x, z)
		if (h < 1.7 || h > 64) continue
		const chance = accept(x, z, h)
		if (next() > chance) continue
		const slope = Math.hypot(height(x + 1, z) - h, height(x, z + 1) - h)
		if (slope > 1.35) continue
		spots.push({ x, y: h - .15, z, s: size[0] + next() * (size[1] - size[0]), r: next() * 6.28 })
	}
	return spots
}

function clear(x: number, z: number) {
	const { mill, light, works, ridge, camp } = PLACES
	if (Math.hypot(x - 5, z - 6) < 28) return false
	// Keep the opening view down to the water open.
	if (z < 0 && z > -62 && Math.abs(x) < 24 - z * .72) return false
	if (Math.hypot(x - mill.x, z - mill.z) < 28) return false
	if (Math.hypot(x - light.x, z - light.z) < 14) return false
	if (Math.hypot(x - works.x, z - works.z) < 26 || (Math.abs(x - works.x) < 19 && z > works.z && z < works.z + 74)) return false
	if (Math.abs(x - ridge.x + 14) < 30 && Math.abs(z - ridge.z) < 72) return false
	if (Math.hypot(x - camp.x, z - camp.z) < 15) return false
	return true
}

function place(mesh: THREE.InstancedMesh, spots: Spot[]) {
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
	spots.forEach((s, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.r), new THREE.Vector3(s.s, s.s, s.s))))
	mesh.instanceMatrix.needsUpdate = true
	mesh.computeBoundingSphere()
	return mesh
}

export function pines(count: number) {
	const position: number[] = [], normal: number[] = [], tint: number[] = []
	const tiers = 5, sides = 8
	const next = random(8)
	for (let t = 0; t < tiers; t++) {
		const low = .5 + t * .78, high = low + 1.35, wide = 1.12 * (1 - t / (tiers + .6))
		for (let s = 0; s < sides; s++) {
			const a = s / sides * Math.PI * 2 + t * .5, b = (s + 1) / sides * Math.PI * 2 + t * .5, mid = (a + b) / 2
			const jag = wide * (.78 + next() * .4)
			const points = [[Math.cos(a) * wide * .7, low + .16, Math.sin(a) * wide * .7], [0, high, 0], [Math.cos(mid) * jag * 1.12, low - .12, Math.sin(mid) * jag * 1.12],
				[Math.cos(mid) * jag * 1.12, low - .12, Math.sin(mid) * jag * 1.12], [0, high, 0], [Math.cos(b) * wide * .7, low + .16, Math.sin(b) * wide * .7]]
			for (const p of points) {
				position.push(...p)
				const l = Math.hypot(p[0], p[2]) || 1
				const nx = p[1] === high ? Math.cos(mid) : p[0] / l, nz = p[1] === high ? Math.sin(mid) : p[2] / l
				normal.push(nx * .82, .57, nz * .82)
				tint.push((p[1] - .4) / 5, p[1] === high ? 0 : 1, 0)
			}
		}
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
	geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
	geometry.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3))
	const material = ink({
		cast: false,
		side: THREE.DoubleSide,
		uniforms: { uTones: { value: vec(LEAVES.pine) } },
		head: "uniform vec3 uTones[5]; varying vec3 vRoot;",
		vert: `w.xz += wind(origin) * .05 * p.y; w.xyz = mix(origin, w.xyz, uGrow); vRoot = origin;`,
		frag: /* glsl */ `
		n = normalize(vN);
		float own = hash(vRoot.xz) - .5;
		float l = level(vW, n, .2) + own * .2 + (vC.y - .55) * .26 + vC.x * .1;
		float q = steps(l, 5.);
		col = grade(pick(uTones, q), q, lamps(vW, n));
		line = 0.;`,
	})
	const spots = scatter(count, 91, (x, z, h) => {
		if (!clear(x, z)) return 0
		const wood = fbm(x * .024 + 50, z * .024, 3)
		return h > 13 ? .9 : wood > .5 ? .95 : wood > .44 ? .25 : .015
	}, [1.05, 2.5])
	// Split into tiles so whole patches of forest behind the camera are skipped.
	const tiles = new Map<string, Spot[]>()
	for (const spot of spots) {
		const key = `${Math.floor(spot.x / 72)},${Math.floor(spot.z / 72)}`
		tiles.set(key, [...(tiles.get(key) ?? []), spot])
	}
	const all = new THREE.Group()
	for (const tile of tiles.values()) all.add(place(new THREE.InstancedMesh(geometry, material, tile.length), tile))
	return all
}

/** Round trees near the water and between the houses. */
export function groves(count: number) {
	const kinds = [LEAVES.lime, LEAVES.teal, LEAVES.oak, LEAVES.rust]
	const all = new THREE.Group()
	const share = [.42, .32, .2, .06]
	kinds.forEach((tones, kind) => {
		const next = random(60 + kind)
		const spots = scatter(Math.round(count * share[kind]), 300 + kind, (x, z, h) => {
			if (!clear(x, z)) return 0
			const wood = fbm(x * .024 + 50, z * .024, 3)
			return h > 24 ? 0 : wood > .4 && wood < .52 ? .8 : .08
		}, [.8, 1.6])
		const leaves: number[] = [], clumps: number[] = [], limbs: Limb[] = []
		const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
		for (const spot of spots) {
			const base = v(spot.x, spot.y, spot.z), s = spot.s
			const top = base.clone().add(v((next() - .5) * .5, 2.1 * s, (next() - .5) * .5))
			limbs.push({ points: [base, top], radii: [.2 * s, .14 * s] })
			const puffs = 4
			for (let k = 0; k < puffs; k++) {
				const a = k / puffs * 6.28 + spot.r
				const c = top.clone().add(k === 0 ? v(0, 1.5 * s, 0) : v(Math.cos(a) * .92 * s, (.35 + next() * .55) * s, Math.sin(a) * .92 * s))
				const r = (k === 0 ? 1.1 : .98) * s
				for (let i = 0; i < 17; i++) {
					const d = v(next() - .5, next() - .4, next() - .5).normalize()
					const p = c.clone().addScaledVector(d, r * (.55 + next() * .45))
					leaves.push(p.x, p.y, p.z, next())
					const n = d.lerp(p.clone().sub(top).normalize(), .4).normalize()
					clumps.push(n.x, n.y, n.z, (p.y - top.y) * .05 / s - .04)
				}
			}
		}
		const crown = new THREE.Mesh(leafGeometry(leaves, clumps), leafMaterial(tones, 1.25))
		crown.frustumCulled = false
		all.add(crown, new THREE.Mesh(tubes(limbs), bark()))
	})
	return all
}

/** Low bushes that frame the hill and soften the shoreline. */
export function bushes(places: [number, number, number][], tones = LEAVES.oak, seed = 3) {
	const next = random(seed)
	const leaves: number[] = [], clumps: number[] = []
	for (const [x, z, s] of places) {
		const y = height(x, z)
		for (let i = 0; i < 95 * s; i++) {
			const d = new THREE.Vector3(next() - .5, next() * .62, next() - .5).normalize()
			const r = s * (.68 + next() * .36)
			leaves.push(x + d.x * r * 1.25, y + d.y * r * .92, z + d.z * r * 1.1, next())
			clumps.push(d.x, d.y, d.z, d.y * .12 - .06)
		}
	}
	const mesh = new THREE.Mesh(leafGeometry(leaves, clumps), leafMaterial(tones, .5, true))
	mesh.frustumCulled = false
	return mesh
}
