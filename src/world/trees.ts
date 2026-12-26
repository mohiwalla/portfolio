import * as THREE from "three"
import { ink, type Ink } from "./ink"
import { PLACES, sampleHeight } from "./land"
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
const leafQuadPos = new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)
const leafQuadUv = new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)

/**
 * Billboard leaves that borrow the normal of the clump they belong to.
 * Parameterized via uLeafParams so every leaf species shares one compiled WebGLProgram.
 */
function leafMaterial(tones: string[], size: number, near = false) {
	return ink({
		side: THREE.DoubleSide,
		uniforms: {
			uLeaf: { value: sheet ??= leafSheet() },
			uTones: { value: vec(tones) },
			uLeafParams: { value: new THREE.Vector2(size, near ? .09 : .07) },
		},
		head: `uniform sampler2D uLeaf; uniform vec3 uTones[5]; uniform vec2 uLeafParams;
		attribute vec4 leaf;
		attribute vec4 clump;
		varying vec2 vCell; varying vec4 vClump;`,
		vert: /* glsl */ `
		vec3 c = (m * vec4(leaf.xyz, 1.)).xyz;
		float big = length(m[0].xyz);
		vec2 blow = wind(c) * uLeafParams.y * big;
		float flutter = sin(uTime * 3.1 + leaf.w * 60. + c.x) * .025;
		vec3 forward = normalize(uEye - c);
		vec3 up = normalize(cross(forward, uRight));
		float turn = leaf.w * 6.28 + flutter * 4.;
		float ct = cos(turn), st = sin(turn);
		vec2 q = vec2(ct * p.x - st * p.y, st * p.x + ct * p.y);
		float s = uLeafParams.x * (.72 + fract(leaf.w * 9.7) * .56) * big * uGrow;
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
		castFrag: `if (texture(uLeaf, (vCell + vUv * .96 + .02) / 3.).a < .5) discard;`,
	})
}

function leafGeometry(leaves: number[], clumps: number[], pad = 1.6) {
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", leafQuadPos)
	geometry.setAttribute("uv", leafQuadUv)
	geometry.setAttribute("leaf", new THREE.InstancedBufferAttribute(new Float32Array(leaves), 4))
	geometry.setAttribute("clump", new THREE.InstancedBufferAttribute(new Float32Array(clumps), 4))
	geometry.instanceCount = leaves.length / 4
	// Accurate bounding sphere enables frustum culling in main, reflection and shadow passes!
	if (leaves.length >= 4) {
		let minX = 1e9, minY = 1e9, minZ = 1e9, maxX = -1e9, maxY = -1e9, maxZ = -1e9
		for (let i = 0; i < leaves.length; i += 4) {
			const x = leaves[i], y = leaves[i + 1], z = leaves[i + 2]
			if (x < minX) minX = x; if (x > maxX) maxX = x
			if (y < minY) minY = y; if (y > maxY) maxY = y
			if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
		}
		const cx = (minX + maxX) * .5, cy = (minY + maxY) * .5, cz = (minZ + maxZ) * .5
		const rx = maxX - cx, ry = maxY - cy, rz = maxZ - cz
		geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.sqrt(rx * rx + ry * ry + rz * rz) + pad)
	}
	return geometry
}

let sharedBark: Ink | undefined
const bark = () => sharedBark ??= ink({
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
	const cosS = new Float32Array(sides + 1), sinS = new Float32Array(sides + 1)
	for (let s = 0; s <= sides; s++) {
		const a = s / sides * Math.PI * 2
		cosS[s] = Math.cos(a); sinS[s] = Math.sin(a)
	}
	const u = new THREE.Vector3(), v = new THREE.Vector3(), axis = new THREE.Vector3()
	for (const { points, radii } of limbs) {
		const start = position.length / 3
		const p0x = points[0].x, p0z = points[0].z
		u.set(1, 0, 0)
		for (let r = 0; r < points.length; r++) {
			const point = points[r]
			const nextP = points[Math.min(r + 1, points.length - 1)]
			const prevP = points[Math.max(r - 1, 0)]
			axis.subVectors(nextP, prevP).normalize()
			u.addScaledVector(axis, -u.dot(axis))
			if (u.lengthSq() < .01) u.set(0, 0, 1).addScaledVector(axis, -axis.z)
			u.normalize()
			v.crossVectors(axis, u)
			const rad = radii[r]
			for (let s = 0; s <= sides; s++) {
				const c = cosS[s], sn = sinS[s]
				const nx = u.x * c + v.x * sn, ny = u.y * c + v.y * sn, nz = u.z * c + v.z * sn
				position.push(point.x + nx * rad, point.y + ny * rad, point.z + nz * rad)
				normal.push(nx, ny, nz)
				tint.push(p0x, p0z, 0)
			}
		}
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
	for (const { at, size } of tips) {
		const count = Math.round(62 * size)
		for (let i = 0; i < count; i++) {
			let dx = next() - .5, dy = (next() - .42) * .95, dz = next() - .5
			let inv = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1)
			dx *= inv; dy *= inv; dz *= inv
			const r = size * (.55 + next() * .55)
			const px = at.x + dx * 1.25 * r, py = at.y + dy * .72 * r, pz = at.z + dz * 1.25 * r
			leaves.push(px, py, pz, next())
			const mx = px, my = py - 5.4, mz = pz
			const inside = Math.sqrt(mx * mx + my * my + mz * mz)
			const invM = 1 / (inside || 1)
			const nx = dx + (mx * invM - dx) * .42, ny = dy + (my * invM - dy) * .42, nz = dz + (mz * invM - dz) * .42
			inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
			clumps.push(nx * inv, ny * inv, nz * inv, inside < 2.1 ? -.2 : my * .024)
		}
	}
	const trunkMesh = new THREE.Mesh(tubes(limbs), bark())
	const crown = new THREE.Mesh(leafGeometry(leaves, clumps, 2.2), leafMaterial(LEAVES.oak, .92, true))
	const tree = new THREE.Group()
	tree.add(trunkMesh, crown)
	return tree
}

type Spot = { x: number; y: number; z: number; s: number; r: number }

/** Scatter trees anywhere dry that isn't a landmark, path or the opening view. */
function scatter(count: number, seed: number, accept: (x: number, z: number, h: number) => number, size: [number, number], bound = 208) {
	const next = random(seed), spots: Spot[] = []
	const span = 2 * bound
	const sizeSpan = size[1] - size[0]
	for (let tries = 0; tries < count * 40 && spots.length < count; tries++) {
		const x = (next() - .5) * span, z = (next() - .5) * span - 20
		const h = sampleHeight(x, z)
		if (h < 1.7 || h > 64) continue
		const chance = accept(x, z, h)
		if (next() > chance) continue
		const sx = sampleHeight(x + 1, z) - h, sz = sampleHeight(x, z + 1) - h
		if (sx * sx + sz * sz > 1.8225) continue
		spots.push({ x, y: h - .15, z, s: size[0] + next() * sizeSpan, r: next() * 6.28 })
	}
	return spots
}

function clear(x: number, z: number) {
	const { mill, light, works, ridge, camp } = PLACES
	let dx = x - 5, dz = z - 6
	if (dx * dx + dz * dz < 784) return false
	// Keep the opening view down to the water open.
	if (z < 0 && z > -62 && Math.abs(x) < 24 - z * .72) return false
	dx = x - mill.x; dz = z - mill.z
	if (dx * dx + dz * dz < 784) return false
	dx = x - light.x; dz = z - light.z
	if (dx * dx + dz * dz < 196) return false
	dx = x - works.x; dz = z - works.z
	if (dx * dx + dz * dz < 676 || (Math.abs(dx) < 19 && z > works.z && z < works.z + 74)) return false
	if (x > ridge.x - 44 && Math.abs(z - ridge.z) < 72 || x > ridge.x && Math.abs(z - ridge.z) < 150) return false
	dx = x - camp.x; dz = z - camp.z
	if (dx * dx + dz * dz < 225) return false
	return true
}

function place(mesh: THREE.InstancedMesh, spots: Spot[]) {
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
	const pos = new THREE.Vector3(), sc = new THREE.Vector3()
	for (let i = 0; i < spots.length; i++) {
		const s = spots[i]
		pos.set(s.x, s.y, s.z)
		sc.set(s.s, s.s, s.s)
		mesh.setMatrixAt(i, m.compose(pos, q.setFromAxisAngle(up, s.r), sc))
	}
	mesh.instanceMatrix.needsUpdate = true
	mesh.computeBoundingSphere()
	return mesh
}

/** One pine: five tiers of ragged skirts. */
function pineShape() {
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
				const l = Math.sqrt(p[0] * p[0] + p[2] * p[2]) || 1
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
	return geometry
}

const pineInk = (tones: string[], place = "") => ink({
	cast: false,
	side: THREE.DoubleSide,
	uniforms: { uTones: { value: vec(tones) } },
	head: "uniform vec3 uTones[5]; varying vec3 vRoot;",
	vert: `vRoot = origin; ${place} w.xz += wind(origin) * .05 * p.y; w.xyz = mix(origin, w.xyz, uGrow);`,
	frag: /* glsl */ `
	n = normalize(vN);
	float own = hash(vRoot.xz) - .5;
	float l = level(vW, n, .2) + own * .2 + (vC.y - .55) * .26 + vC.x * .1;
	float q = steps(l, 5.);
	col = grade(pick(uTones, q), q, lamps(vW, n));
	line = 0.;`,
})

/** Pines behind the ridge. They stream past the dinosaur and wrap around out of sight. */
export function runners(count: number) {
	const next = random(52), span = 260, { x, z } = PLACES.ridge
	const spots: Spot[] = Array.from({ length: count }, (_, i) => {
		const back = i % 3 ? 26 + next() * 26 : 9 + next() * 13
		return { x: x + back, y: 0, z: (i + next() * .8) / count * span, s: (i % 3 ? 2.5 : 1.7) + next() * 1.5, r: next() * 6.28 }
	})
	const mesh = place(new THREE.InstancedMesh(pineShape(), pineInk(LEAVES.pine, /* glsl */ `
		origin.z = mod(origin.z - uRun, ${span.toFixed(1)}) + ${(z - span / 2).toFixed(1)};
		origin.y = ground(origin.xz).r - .3;
		w.xyz = origin + mat3(m) * p * smoothstep(${(span / 2).toFixed(1)}, ${(span / 2 - 20).toFixed(1)}, abs(origin.z - ${z.toFixed(1)}));`), count), spots)
	mesh.frustumCulled = false
	return mesh
}

export function pines(count: number) {
	const geometry = pineShape(), material = pineInk(LEAVES.pine)
	const spots = scatter(count, 91, (x, z, h) => {
		if (!clear(x, z)) return 0
		const wood = fbm(x * .024 + 50, z * .024, 3)
		return h > 13 ? .9 : wood > .5 ? .95 : wood > .44 ? .25 : .015
	}, [1.05, 2.5])
	// Split into tiles so whole patches of forest behind the camera are skipped without excess draw calls.
	const tiles = new Map<number, Spot[]>()
	for (let i = 0; i < spots.length; i++) {
		const spot = spots[i]
		const key = ((Math.floor(spot.x / 115) + 32) << 8) | (Math.floor(spot.z / 115) + 32)
		let bucket = tiles.get(key)
		if (!bucket) { bucket = []; tiles.set(key, bucket) }
		bucket.push(spot)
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
	const barkMat = bark()
	const allLimbs: Limb[] = []
	const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
	kinds.forEach((tones, kind) => {
		const next = random(60 + kind)
		const spots = scatter(Math.round(count * share[kind]), 300 + kind, (x, z, h) => {
			if (!clear(x, z)) return 0
			const wood = fbm(x * .024 + 50, z * .024, 3)
			return h > 24 ? 0 : wood > .4 && wood < .52 ? .8 : .08
		}, [.8, 1.6])
		const leafMat = leafMaterial(tones, 1.25)
		const leaves: number[] = [], clumps: number[] = []
		for (const spot of spots) {
			const s = spot.s
			const base = v(spot.x, spot.y, spot.z)
			const top = v(spot.x + (next() - .5) * .5, spot.y + 2.1 * s, spot.z + (next() - .5) * .5)
			allLimbs.push({ points: [base, top], radii: [.2 * s, .14 * s] })
			const puffs = 4
			for (let k = 0; k < puffs; k++) {
				const a = k / puffs * 6.28 + spot.r
				const cx = top.x + (k === 0 ? 0 : Math.cos(a) * .92 * s)
				const cy = top.y + (k === 0 ? 1.5 * s : (.35 + next() * .55) * s)
				const cz = top.z + (k === 0 ? 0 : Math.sin(a) * .92 * s)
				const r = (k === 0 ? 1.1 : .98) * s
				for (let i = 0; i < 17; i++) {
					let dx = next() - .5, dy = next() - .4, dz = next() - .5
					let inv = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1)
					dx *= inv; dy *= inv; dz *= inv
					const dist = r * (.55 + next() * .45)
					const px = cx + dx * dist, py = cy + dy * dist, pz = cz + dz * dist
					leaves.push(px, py, pz, next())
					const tx = px - top.x, ty = py - top.y, tz = pz - top.z
					const invT = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1)
					const nx = dx + (tx * invT - dx) * .4, ny = dy + (ty * invT - dy) * .4, nz = dz + (tz * invT - dz) * .4
					inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
					clumps.push(nx * inv, ny * inv, nz * inv, ty * .05 / s - .04)
				}
			}
		}
		if (leaves.length) all.add(new THREE.Mesh(leafGeometry(leaves, clumps, 2.0), leafMat))
	})
	if (allLimbs.length) all.add(new THREE.Mesh(tubes(allLimbs), barkMat))
	return all
}

/** Low bushes that frame the hill and soften the shoreline. */
export function bushes(places: [number, number, number][], tones = LEAVES.oak, seed = 3) {
	const next = random(seed)
	const leaves: number[] = [], clumps: number[] = []
	for (const [x, z, s] of places) {
		const y = sampleHeight(x, z)
		for (let i = 0; i < 95 * s; i++) {
			let dx = next() - .5, dy = next() * .62, dz = next() - .5
			const inv = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1)
			dx *= inv; dy *= inv; dz *= inv
			const r = s * (.68 + next() * .36)
			leaves.push(x + dx * r * 1.25, y + dy * r * .92, z + dz * r * 1.1, next())
			clumps.push(dx, dy, dz, dy * .12 - .06)
		}
	}
	return new THREE.Mesh(leafGeometry(leaves, clumps, 1.0), leafMaterial(tones, .5, true))
}
