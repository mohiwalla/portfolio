import * as THREE from "three"
import { GROUND, ink } from "./ink"
import { fbm, lerp, noise, random, smooth } from "./util"

/** Landmarks, in world units. The camera path and every model read from here. */
export const PLACES = {
	hill: { x: 7, z: 1 },
	mill: { x: -51, z: -150 },
	light: { x: 8, z: -108 },
	works: { x: 98, z: -100 },
	ridge: { x: 146, z: 14 },
	camp: { x: 52, z: -44 },
}
const LAKE = { x: -10, z: -92, rx: 82, rz: 58 }
const INV_LAKE_RX = 1 / LAKE.rx
const INV_LAKE_RZ = 1 / LAKE.rz

export function height(x: number, z: number) {
	const lx = (x - LAKE.x) * INV_LAKE_RX, lz = (z - LAKE.z) * INV_LAKE_RZ
	const shore = Math.sqrt(lx * lx + lz * lz) + (fbm(x * .03 + 4, z * .03, 3) - .5) * .5
	let h = 2.4 + fbm(x * .017, z * .017, 4) * 11
	h = lerp(1.1, h, smooth(1.02, 1.75, shore))
	h = lerp(-5, h, smooth(.72, 1.06, shore))

	// The mountains that close the valley.
	const fx = x - 6, fz = (z + 50) * 1.06
	const far2 = fx * fx + fz * fz
	if (far2 > 22500) {
		const wall = smooth(150, 330, Math.sqrt(far2))
		if (wall > 0) {
			const crag = 1 - Math.abs(fbm(x * .0085 + 3, z * .0085 + 8, 5) * 2 - 1)
			h += wall * (3 + crag * crag * crag * 30 + fbm(x * .035, z * .035, 4) * 9)
		}
	}

	// The hill with the oak. A long shoulder runs down to the water.
	const { hill: top, mill, light, works, ridge, camp } = PLACES
	const hx = (x - top.x) * (x < top.x ? .92 : .6)
	const hz = (z - top.z) * (z < top.z ? 1.55 : .46)
	const hd2 = hx * hx + hz * hz
	if (hd2 < 1600) {
		const hill = 1 - smooth(6.5, 40, Math.sqrt(hd2))
		h = lerp(h, 9.4 + (fbm(x * .11, z * .11, 2) - .5) * .9, hill)
	}

	let dx = x - mill.x, dz = z - mill.z, d2 = dx * dx + dz * dz
	if (d2 < 1444) h = lerp(3.4 + (noise(x * .2, z * .2) - .5) * .4, h, smooth(14, 38, Math.sqrt(d2)))

	dx = x - light.x; dz = z - light.z; d2 = dx * dx + dz * dz
	if (d2 < 121) h = lerp(1.7, h, smooth(4.5, 11, Math.sqrt(d2)))

	dx = x - camp.x; dz = z - camp.z; d2 = dx * dx + dz * dz
	if (d2 < 484) h = lerp(2.1, h, smooth(7, 22, Math.sqrt(d2)))

	// A shelf for the tanks, with the mill race below it.
	dx = x - works.x; dz = z - works.z; d2 = dx * dx + dz * dz
	if (d2 < 1600) {
		const back = 1 - smooth(works.z - 6, works.z - 2.2, z)
		h = lerp(lerp(3, 11, back), h, smooth(19, 40, Math.sqrt(d2)))
	}

	// The ridge is long and thin. Its crest is level so a dinosaur can run it.
	const rdz = Math.abs(z - ridge.z)
	// Beyond it the ground stays low. The hills on that side are the moving ones in lane.ts.
	if (x > 150 && rdz < 190 && h > 9) h = lerp(h, 9, smooth(150, 168, x) * (1 - smooth(140, 190, rdz)))
	if (rdz < 76) {
		const rdx = Math.abs(x - ridge.x)
		if (rdx < 46) {
			// Nothing here may vary with z, or the grass sliding past would give the trick away.
			const along = 1 - smooth(47, 76, rdz)
			h = lerp(h, 8, along * (1 - smooth(30, 46, rdx)))
			const across = 1 - smooth(1.6, 27, rdx)
			h = lerp(h, 21, along * across * across)
		}
	}
	return h
}

// Precomputed trail segments: [ax, az, dx, dz, invLenSq]
const TRAIL_SEGS = (() => {
	const trail = [[-3, 12], [-5.5, 3], [-8, -8], [-4, -22], [3, -36], [18, -44], [40, -47], [52, -44], [74, -58], [90, -78], [94, -90]]
	const west = [[-4, -22], [-34, -34], [-66, -46], [-88, -70], [-98, -104], [-84, -136], [-64, -146]]
	const out: number[] = []
	for (const line of [trail, west]) for (let i = 1; i < line.length; i++) {
		const [ax, az] = line[i - 1], [bx, bz] = line[i]
		const dx = bx - ax, dz = bz - az
		out.push(ax, az, dx, dz, 1 / (dx * dx + dz * dz))
	}
	return new Float32Array(out)
})()
const TRAIL_SEG_LEN = TRAIL_SEGS.length

/** Trodden path: hill to shore, village and camp. */
function path(x: number, z: number) {
	// Tight AABB check around both trails (+2.5m margin) skips ~75% of the map.
	if (x < -100.5 || x > 96.5 || z < -148.5 || z > 14.5) return 10
	let bestSq = 1e9
	const segs = TRAIL_SEGS
	for (let i = 0; i < TRAIL_SEG_LEN; i += 5) {
		const ax = segs[i], az = segs[i + 1], dx = segs[i + 2], dz = segs[i + 3], inv = segs[i + 4]
		const rx = x - ax, rz = z - az
		let t = (rx * dx + rz * dz) * inv
		if (t < 0) t = 0
		else if (t > 1) t = 1
		const px = rx - dx * t, pz = rz - dz * t
		const d2 = px * px + pz * pz
		if (d2 < bestSq) bestSq = d2
	}
	// If farther than 1.75m, even with noise (-0.55) it stays above 1.15 -> dirt = 0.
	if (bestSq > 3.1) return 10
	return Math.sqrt(bestSq) + (noise(x * .6, z * .6) - .5) * 1.1
}

const SIZE = 384
const HALF_F32 = new Float32Array(1)
const HALF_U32 = new Uint32Array(HALF_F32.buffer)

/** Fast IEEE-754 float32 -> float16 conversion without per-call DataView/clamp overhead. */
function toHalf(val: number) {
	HALF_F32[0] = val
	const x = HALF_U32[0]
	const sign = (x >>> 16) & 0x8000
	const exp = ((x >>> 23) & 0xff) - 112
	let mant = x & 0x007fffff
	if (exp <= 0) {
		if (exp < -10) return sign
		mant = (mant | 0x00800000) >>> (1 - exp)
		return sign | ((mant + 0x00001000) >>> 13)
	}
	if (exp >= 31) return sign | 0x7bff
	return sign | (exp << 10) | ((mant + 0x00001000) >>> 13)
}

/** Cached height field built by groundTexture(), reused by terrain() and tree scatter(). */
let cachedHeights: Float32Array | null = null

export function sampleHeight(x: number, z: number) {
	if (!cachedHeights) return height(x, z)
	const fx = (x / GROUND + .5) * SIZE - .5
	const fz = (z / GROUND + .5) * SIZE - .5
	if (fx < 0 || fx >= SIZE - 1 || fz < 0 || fz >= SIZE - 1) return height(x, z)
	const ix = fx | 0, iz = fz | 0
	const tx = fx - ix, tz = fz - iz
	const row0 = iz * SIZE + ix
	const row1 = row0 + SIZE
	const a = cachedHeights[row0], b = cachedHeights[row0 + 1]
	const c = cachedHeights[row1], d = cachedHeights[row1 + 1]
	const top = a + (b - a) * tx
	return top + (c + (d - c) * tx - top) * tz
}

/** r height, g grass density, b dirt, a color drift. Read by terrain, grass and water. */
export function groundTexture() {
	const total = SIZE * SIZE
	const data = new Float32Array(total * 4)
	const heights = new Float32Array(total)
	const step = GROUND / SIZE
	const origin = -GROUND * .5 + step * .5
	const rx = PLACES.ridge.x, rz = PLACES.ridge.z
	for (let j = 0; j < SIZE; j++) {
		const z = origin + j * step
		const rowOff = j * SIZE
		const crestZ = 1 - smooth(48, 60, Math.abs(z - rz))
		const zHill1 = z + .1, zHill2 = z - .6
		const nearSitZ = Math.abs(z) < 3
		for (let i = 0; i < SIZE; i++) {
			const x = origin + i * step
			const idx = rowOff + i
			const k = idx << 2
			const h = height(x, z)
			heights[idx] = h
			const crest = crestZ > 0 ? (1 - smooth(1.6, 3.4, Math.abs(x - rx))) * crestZ : 0
			const pDist = path(x, z)
			const dirt = Math.max(crest, pDist < 1.15 ? 1 - smooth(.55, 1.15, pDist) : 0)
			let mown = 1
			if (nearSitZ && x > 0 && x < 7) {
				const dx1 = x - 4.1, dx2 = x - 1.9
				mown = Math.min(1, smooth(.7, 2.3, Math.sqrt(dx1 * dx1 + zHill1 * zHill1)) + .12, smooth(.3, 1.1, Math.sqrt(dx2 * dx2 + zHill2 * zHill2)) + .14)
			}
			data[k] = h
			data[k + 1] = h > .35 ? smooth(.35, 1.2, h) * (1 - dirt) * mown : 0
			data[k + 2] = dirt
			data[k + 3] = fbm(x * .055 + 40, z * .055, 3)
		}
	}
	cachedHeights = heights
	// Thin the grass on slopes too steep to hold it.
	const invTwoUnit = 1 / (2 * step)
	for (let j = 1; j < SIZE - 1; j++) {
		const row = j * SIZE
		for (let i = 1; i < SIZE - 1; i++) {
			const idx = row + i
			const k = idx << 2
			if (data[k + 1] === 0) continue
			const gx = (heights[idx + 1] - heights[idx - 1]) * invTwoUnit
			const gz = (heights[idx + SIZE] - heights[idx - SIZE]) * invTwoUnit
			const s2 = gx * gx + gz * gz
			if (s2 > .5625) data[k + 1] *= 1 - smooth(.75, 1.15, Math.sqrt(s2))
		}
	}
	const half = new Uint16Array(data.length)
	for (let i = 0; i < data.length; i++) half[i] = toHalf(data[i])
	const texture = new THREE.DataTexture(half, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType)
	texture.minFilter = texture.magFilter = THREE.LinearFilter
	texture.needsUpdate = true
	return texture
}

/** Tileable value noise. r broad, g cloud shadows, b fine, a white. */
export function noiseTexture() {
	const n = 256, mask = n - 1
	const data = new Uint8Array(n * n * 4)
	const next = random(5)
	const grid = new Float32Array(n * n)
	for (let i = 0; i < n * n; i++) grid[i] = next()

	// Helper writing one fBm channel directly without inner closures
	const writeChannel = (channel: number, basePeriod: number, baseSalt: number, count: number) => {
		const invN = 1 / n
		const acc = new Float32Array(n * n)
		let amp = .5, total = 0, period = basePeriod
		for (let o = 0; o < count; o++) {
			const saltY = baseSalt + o * 11
			const saltX = saltY * 3
			const scale = period * invN
			// Precompute x-table for this octave
			const ix0 = new Int32Array(n), ix1 = new Int32Array(n), ux = new Float32Array(n)
			for (let x = 0; x < n; x++) {
				const sx = x * scale
				const ix = sx | 0
				const fx = sx - ix
				ux[x] = fx * fx * (3 - 2 * fx)
				ix0[x] = ((ix % period) + saltX) & mask
				ix1[x] = (((ix + 1) % period) + saltX) & mask
			}
			for (let y = 0; y < n; y++) {
				const sy = y * scale
				const iy = sy | 0
				const fy = sy - iy
				const v = fy * fy * (3 - 2 * fy)
				const r0 = (((iy % period) + saltY) & mask) << 8
				const r1 = ((((iy + 1) % period) + saltY) & mask) << 8
				const outRow = y << 8
				for (let x = 0; x < n; x++) {
					const x0 = ix0[x], x1 = ix1[x], u = ux[x]
					const a = grid[r0 | x0], b = grid[r0 | x1]
					const c = grid[r1 | x0], d = grid[r1 | x1]
					const top = a + (b - a) * u
					acc[outRow | x] += (top + (c + (d - c) * u - top) * v) * amp
				}
			}
			total += amp; period *= 2; amp *= .5
		}
		const norm = 255 / total
		for (let i = 0; i < n * n; i++) data[(i << 2) + channel] = acc[i] * norm
	}

	writeChannel(0, 4, 1, 4)
	writeChannel(1, 6, 60, 5)
	writeChannel(2, 24, 120, 3)
	for (let i = 0; i < n * n; i++) data[(i << 2) + 3] = grid[i] * 255

	const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType)
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping
	texture.minFilter = texture.magFilter = THREE.LinearFilter
	texture.needsUpdate = true
	return texture
}

/** Grass tone shared by the soil and every blade, so tufts melt into the hill. */
export const meadow = /* glsl */ `
const vec3 GRASS[5] = vec3[5](vec3(.043,.227,.255), vec3(.094,.396,.282), vec3(.270,.592,.216), vec3(.545,.769,.224), vec3(.773,.863,.318));
const vec3 DIRT[5] = vec3[5](vec3(.255,.145,.169), vec3(.439,.255,.200), vec3(.647,.427,.267), vec3(.827,.616,.384), vec3(.949,.804,.553));
const vec3 ROCK[5] = vec3[5](vec3(.165,.176,.286), vec3(.286,.302,.408), vec3(.455,.455,.518), vec3(.659,.635,.620), vec3(.867,.827,.745));
const vec3 WOOD[5] = vec3[5](vec3(.039,.161,.224), vec3(.063,.259,.267), vec3(.114,.384,.294), vec3(.243,.525,.302), vec3(.471,.663,.318));
/** A carpet of far trees, drawn as staggered triangles on the slope. */
float woods(float along, float y_, float tall) {
	float l = 0.;
	for (int i = 0; i < 2; i++) {
		float v = y_ / tall + float(i) * .5, row = floor(v);
		float u = along + hash(vec2(row, float(i) + 3.)) * 9.;
		float h = hash(vec2(floor(u), row + float(i) * 57.));
		float x = fract(u) - .5, y = fract(v);
		float body = (1. - y * (.8 + h * .35)) * .56 - abs(x);
		if (body > 0.) return (x < -.02 ? .1 : -.06) + (h - .5) * .17 + y * .09;
		l -= .07;
	}
	return l;
}
float forest(vec3 w, float span, float tall) { return woods(atan(w.z + 40., w.x) * span, w.y, tall); }
float meadowLevel(vec3 w, vec3 n, float drift) {
	return level(w, n, .25) + (drift - .5) * .56 - .1;
}
`

export function terrain() {
	const segments = 240
	const span = GROUND * .985
	const geometry = new THREE.PlaneGeometry(span, span, segments, segments)
	geometry.rotateX(-Math.PI / 2)
	const arr = geometry.attributes.position.array as Float32Array
	const norm = geometry.attributes.normal.array as Float32Array
	const cols = segments + 1
	for (let i = 0; i < arr.length; i += 3) arr[i + 1] = sampleHeight(arr[i], arr[i + 2])
	// Fast analytic grid normals directly from height grid (avoids Three.js's 115k-tri JS normal pass).
	for (let j = 0; j < cols; j++) {
		const jU = j > 0 ? j - 1 : 0, jD = j < segments ? j + 1 : segments
		const row = j * cols, rowU = jU * cols, rowD = jD * cols
		const dz = (jD - jU) * (span / segments)
		for (let i = 0; i < cols; i++) {
			const iL = i > 0 ? i - 1 : 0, iR = i < segments ? i + 1 : segments
			const dx = (iR - iL) * (span / segments)
			const hL = arr[(row + iL) * 3 + 1], hR = arr[(row + iR) * 3 + 1]
			const hU = arr[(rowU + i) * 3 + 1], hD = arr[(rowD + i) * 3 + 1]
			const nx = (hL - hR) / dx, ny = 1, nz = (hU - hD) / dz
			const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
			const k = (row + i) * 3
			norm[k] = nx * inv; norm[k + 1] = ny * inv; norm[k + 2] = nz * inv
		}
	}
	geometry.attributes.normal.needsUpdate = true
	const material = ink({
		cast: false,
		clip: true,
		tools: meadow,
		frag: /* glsl */ `
		vec4 g = ground(vW.xz);
		float run = lane(vW.xz);
		vec2 at = vW.xz + vec2(0., uRun * run);
		if (run > .5) g.a = mix(g.a, texture(uNoise, at * .013).r, smoothstep(106., 120., vW.x));
		float fine = texture(uNoise, at * .045).b;
		float speck = texture(uNoise, at * .31).a;
		vec3 bumped = normalize(n + vec3(fine - .5, 0., texture(uNoise, at.yx * .05).b - .5) * .5);
		float away = length(vW - uEye);
		float l = meadowLevel(vW, bumped, g.a) + (speck - .5) * .16 - .2 * smoothstep(40., 110., away);
		float high = smoothstep(9., 17., vW.y + fine * 6.) * step(52., length(vW.xz - vec2(7., 1.))) * (1. - run);
		if (high > .5) l = level(vW, bumped, .2) + forest(vW, 58., 4.4) * mix(.35, .8, smoothstep(50., 130., away)) - .06;
		float q = steps(l, 5.);
		vec3 c = pick(GRASS, q);
		if (high > .5) c = pick(WOOD, q);
		if (n.y < .74 + (fine - .5) * .22 && vW.y > 4.) c = pick(ROCK, steps(level(vW, bumped, .1), 5.));
		float sand = smoothstep(1.35, .7, vW.y + (fine - .5) * 1.1);
		if (g.b + (speck - .5) * .5 > .5 || sand > .5) c = pick(DIRT, steps(level(vW, bumped, .2) + (speck - .5) * .22 + sand * .1, 5.));
		if (vW.y < .05) c *= mix(vec3(.38, .62, .7), vec3(1), exp(vW.y * .8));
		col = grade(c, q, lamps(vW, n));
		line = 0.;`,
	})
	return new THREE.Mesh(geometry, material)
}

/** The outer range. A ring of ridges beyond the detailed ground. */
export function range() {
	const rings = 26, spokes = 260
	const vertCount = (rings + 1) * (spokes + 1)
	const positions = new Float32Array(vertCount * 3)
	const index = new Uint16Array(rings * spokes * 6)
	const cosTable = new Float32Array(spokes + 1)
	const sinTable = new Float32Array(spokes + 1)
	for (let s = 0; s <= spokes; s++) {
		const angle = s / spokes * Math.PI * 2
		cosTable[s] = Math.cos(angle)
		sinTable[s] = Math.sin(angle)
	}
	let p = 0
	for (let r = 0; r <= rings; r++) {
		const t = r / rings
		const radius = 210 + t * t * 760
		const rScale = r === 0 ? .4 : 1
		for (let s = 0; s <= spokes; s++) {
			const x = cosTable[s] * radius, z = sinTable[s] * radius
			const crag = 1 - Math.abs(fbm(x * .0052 + 11, z * .0052 + 5, 5) * 2 - 1)
			const base = r < 3 ? Math.min(sampleHeight(x, z), 60) - 7 : 0
			positions[p++] = x
			// Leave the view behind the ridge open for the mountains that move.
			const angle = Math.abs(Math.atan2(z, x))
			const tall = Math.max(base, -16 + t * 26 + crag * crag * crag * (20 + t * 138) + fbm(x * .02, z * .02, 3) * 16) * rScale
			positions[p++] = lerp(Math.min(tall, 2), tall, smooth(.66, .92, angle))
			positions[p++] = z
		}
	}
	let idx = 0
	for (let r = 0; r < rings; r++) for (let s = 0; s < spokes; s++) {
		const a = r * (spokes + 1) + s, b = a + spokes + 1
		index[idx++] = a; index[idx++] = a + 1; index[idx++] = b
		index[idx++] = b; index[idx++] = a + 1; index[idx++] = b + 1
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
	geometry.setIndex(new THREE.BufferAttribute(index, 1))
	geometry.computeVertexNormals()
	return new THREE.Mesh(geometry, ink({
		cast: false,
		side: THREE.DoubleSide,
		tools: meadow,
		frag: /* glsl */ `
		if (n.y < 0.) n = -n;
		float fine = texture(uNoise, vW.xz * .012).b + texture(uNoise, vW.xz * .05).b * .5 - .75;
		vec3 bumped = normalize(n + vec3(fine, 0., fine) * .55);
		float cap = vW.y + fine * 34. - (.72 - n.y) * 30.;
		float l = .2 + max(0., dot(bumped, uLight)) * .75 + fine * .2;
		if (cap < 52.) l += forest(vW, 66., 6.4) * .72 - .04;
		float q = steps(l, 5.);
		vec3 c = cap > 92. ? mix(vec3(.62, .72, .9), vec3(1., .99, .94), q) : cap > 52. ? pick(ROCK, q) : pick(WOOD, q);
		col = grade(c, q, vec3(0));
		line = 0.;`,
	}))
}

export const RIPPLES = 6
export const water = {
	uMirror: { value: null as THREE.Texture | null },
	uResolution: { value: new THREE.Vector2(1, 1) },
	uRipple: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)) },
	uVoice: { value: null as THREE.Texture | null },
	uTower: { value: new THREE.Vector2(PLACES.light.x, PLACES.light.z) },
	uDeep: { value: new THREE.Vector3(.1, .3, .5) },
	uGlint: { value: new THREE.Vector3(1, 1, 1) },
}

export function lake() {
	const geometry = new THREE.PlaneGeometry(230, 170, 1, 1).rotateX(-Math.PI / 2)
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false,
		uniforms: water,
		head: /* glsl */ `
		uniform sampler2D uMirror, uVoice;
		uniform vec2 uResolution, uTower;
		uniform vec4 uRipple[${RIPPLES}];
		uniform vec3 uDeep, uGlint;`,
		frag: /* glsl */ `
		float depth = -ground(vW.xz).r;
		float away = length(vW - uEye);
		vec2 q = vW.xz * vec2(.028, .085);
		float a = texture(uNoise, q + uTime * vec2(.006, .011)).b;
		float b = texture(uNoise, q * 1.9 - uTime * vec2(.009, .006)).b;
		float chop = (a + b) - 1.;
		float ring = 0.;
		for (int i = 0; i < ${RIPPLES}; i++) {
			float w_ = uRipple[i].w;
			if (w_ <= 0.) continue;
			float age = uTime - uRipple[i].z;
			if (age > 12.) continue;
			float d = length(vW.xz - uRipple[i].xy);
			float front = age * 7.;
			ring += sin((d - front) * 1.7) * smoothstep(5., 0., abs(d - front)) * exp(-age * .55) * w_;
		}
		// The voice travels outwards. Distance from the tower looks up the past.
		float reach = length(vW.xz - uTower) - 6.;
		float voice = reach < 0. ? 0. : texture(uVoice, vec2(reach / 74., .5)).r * exp(-reach * .017);
		ring += sin(reach * 1.05 - uTime * 11.) * voice * 3.2;
		chop += ring * .55;
		vec2 screen = gl_FragCoord.xy / uResolution;
		vec3 sky = texture(uMirror, vec2(screen.x + chop * .012, 1. - screen.y + chop * clamp(5. / away, .012, .09))).rgb;
		float graze = 1. - abs(normalize(uEye - vW).y);
		vec3 deep = mix(uDeep * vec3(1.25, 1.5, 1.2), uDeep, smoothstep(.2, 2.6, depth));
		col = mix(deep, sky, .22 + .66 * smoothstep(.55, .99, graze));
		float dash = texture(uNoise, vW.xz * vec2(.018, .19) + uTime * vec2(.012, -.008)).b + chop * .22;
		float cut = mix(.70, .655, smoothstep(150., 40., away));
		if (dash > cut) col = mix(col, uGlint, .5);
		if (dash > cut + .045) col = uGlint;
		if (dash < .33) col *= vec3(.86, .9, .95);
		if (ring > .5) col = mix(col, uGlint, .72);
		if (ring < -.62) col *= vec3(.72, .8, .9);
		float foam = depth + (a - .5) * .7 + sin(uTime * .9 + b * 9.) * .07;
		if (foam < .24) col = mix(col, uGlint, .8);
		col += lamps(vW, vec3(0, 1, 0)) * .75;
		n = vec3(0, 1, 0);
		line = 0.;`,
	}))
	mesh.position.set(LAKE.x + 4, 0, LAKE.z)
	return mesh
}

type Field = { count: number; size: number; tall: number; wide: number; blades: number; from: number }

const field = { uFocus: { value: new THREE.Vector2() } }
export const focus = field.uFocus.value

/** Wraps a plant around the camera. In the lane it also slides with the run; plants that would double up there step out. */
const slide = /* glsl */ `
vec2 slide(vec2 cell, vec2 focus, float S) {
	vec2 rest = mod(cell - focus, S) + focus - S * .5;
	vec2 ran = mod(cell - vec2(0., uRun) - focus, S) + focus - S * .5;
	return lane(ran) > .5 ? ran : lane(rest) > .5 ? focus + S : rest;
}`

/**
 * A lawn that never runs out. Tufts live on a wrapped square around the camera
 * and read the ground texture to find their height, so nothing is stored per place.
 * Shares one compiled shader program across near and far lawns via uField.
 */
export function grass({ count, size, tall, wide, blades, from }: Field, seed: number) {
	const next = random(seed)
	const geometry = new THREE.InstancedBufferGeometry()
	const positions: number[] = [], uvs: number[] = []
	for (let i = 0; i < blades; i++) {
		const spread = blades === 1 ? 0 : (i / (blades - 1) - .5) * 2
		const h = 1 - Math.abs(spread) * .34 - (i % 2) * .12
		positions.push(spread * .62 - .5, 0, 0, spread * .62 + .5, 0, 0, spread * 1.55, h, 0)
		uvs.push(0, 0, 1, 0, .5, h)
	}
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
	geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
	const seeds = new Float32Array(count * 4)
	const side = Math.ceil(Math.sqrt(count))
	const invSide = 1 / side
	for (let i = 0; i < count; i++) {
		const k = i << 2
		seeds[k] = (i % side + next()) * invSide
		seeds[k + 1] = ((i / side | 0) + next()) * invSide
		seeds[k + 2] = next()
		seeds[k + 3] = next()
	}
	geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false,
		side: THREE.DoubleSide,
		uniforms: { ...field, uField: { value: new THREE.Vector4(size, tall, wide, from) } },
		tools: meadow,
		head: `uniform vec2 uFocus;
		uniform vec4 uField;
		attribute vec4 seed;
		varying vec3 vRoot; varying vec3 vSoil; varying vec2 vMix;
		${slide}`,
		vert: /* glsl */ `
		float S = uField.x;
		vec2 at = slide(seed.xy * S, uFocus, S);
		float rad = length(at - uFocus);
		if (rad >= S * .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
		vec4 g = ground(at);
		if (lane(at) > .5) g.a = mix(g.a, texture(uNoise, (at + vec2(0., uRun)) * .013).r, smoothstep(106., 120., at.x));
		if (g.g <= .05 || seed.z * .5 >= g.g) { gl_Position = vec4(2., 2., 2., 1.); return; }
		vRoot = vec3(at.x, g.r, at.y);
		vec4 rootClip = projectionMatrix * viewMatrix * vec4(vRoot, 1.);
		float cw = rootClip.w;
		if (cw <= 0. || abs(rootClip.x) > cw * 1.18 || rootClip.y < -cw * 1.25 || rootClip.y > cw * 1.15) {
			gl_Position = vec4(2., 2., 2., 1.); return;
		}
		float gap = distance(vec3(at.x, uEye.y, at.y), uEye);
		float edge = (1. - smoothstep(S * .36, S * .5, rad)) * smoothstep(uField.w, uField.w * 1.5 + 1., gap);
		float keep = edge * (.35 + .65 * g.g);
		float e = 1.1;
		vSoil = normalize(vec3(g.r - ground(at + vec2(e, 0)).r, e, g.r - ground(at + vec2(0, e)).r));
		float tall = uField.y * (.55 + seed.w * .75) * (.55 + g.a * .95) * keep * uGrow;
		vec2 blow = wind(vRoot);
		vec2 away = at - uBrush.xz;
		float push = uBrush.w * smoothstep(2.6, .2, length(away));
		blow = blow * .55 + normalize(away + .001) * push * 1.5;
		w = vec4(vRoot + uRight * p.x * uField.z * keep * (.8 + seed.z * .5), 1.);
		w.y += p.y * tall * (1. - push * .55) - .03;
		w.xz += blow * p.y * p.y * tall;
		n = vSoil;
		vMix = vec2(g.a, seed.w);`,
		frag: /* glsl */ `
		float l = meadowLevel(vRoot, vSoil, vMix.x) + (vMix.y - .5) * .2;
		float q = steps(l - .16 + vUv.y * .42, 5.);
		col = grade(pick(GRASS, q), q, lamps(vW, vSoil));
		line = 0.;`,
	}))
	mesh.frustumCulled = false
	return mesh
}

export function flowers(count: number, size: number) {
	const next = random(21)
	const geometry = new THREE.InstancedBufferGeometry()
	const quad = [-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1]
	const positions: number[] = []
	for (let i = 0; i < quad.length; i += 2) positions.push(quad[i], quad[i + 1], 0)
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
	const seeds = new Float32Array(count * 4)
	for (let i = 0; i < seeds.length; i++) seeds[i] = next()
	geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false,
		side: THREE.DoubleSide,
		uniforms: field,
		head: `uniform vec2 uFocus;
		attribute vec4 seed;
		varying vec4 vSeed;
		${slide}`,
		vert: /* glsl */ `
		float S = ${size.toFixed(1)};
		vec2 at = slide(seed.xy * S, uFocus, S);
		float rad = length(at - uFocus);
		if (rad >= S * .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
		vec4 g = ground(at);
		if (g.g < .55) { gl_Position = vec4(2., 2., 2., 1.); return; }
		vec3 root = vec3(at.x, g.r, at.y);
		vec4 rootClip = projectionMatrix * viewMatrix * vec4(root, 1.);
		if (rootClip.w <= 0. || abs(rootClip.x) > rootClip.w * 1.15 || abs(rootClip.y) > rootClip.w * 1.2) {
			gl_Position = vec4(2., 2., 2., 1.); return;
		}
		float patchy = texture(uNoise, (at + vec2(0., uRun * lane(at))) * .031).r;
		float keep = step(seed.z, smoothstep(.44, .74, patchy) * .85) * (1. - smoothstep(S * .36, S * .5, rad)) * uGrow * smoothstep(5., 8., distance(at, uEye.xz));
		if (keep <= .001) { gl_Position = vec4(2., 2., 2., 1.); return; }
		float stem = .16 + seed.w * .26;
		vec2 away = at - uBrush.xz;
		vec2 blow = wind(root) * .3 + normalize(away + .001) * uBrush.w * smoothstep(2.6, .2, length(away)) * .5;
		w = vec4(root + uRight * p.x * .042 * keep, 1.);
		w.y += stem * keep + p.y * .085 * keep;
		w.xz += blow * stem;
		n = vec3(0, 1, 0);
		vSeed = seed;`,
		frag: /* glsl */ `
		float k = fract(vSeed.w * 7.3 + vSeed.z * 3.);
		vec3 base = k < .42 ? vec3(1., .97, .88) : k < .72 ? vec3(1., .83, .27) : k < .9 ? vec3(1., .55, .24) : vec3(.93, .47, .62);
		float q = steps(level(vW, vec3(0, 1, 0), .3) + .12, 5.);
		col = grade(base * (.72 + q * .3), q, lamps(vW, n));
		line = 0.;`,
	}))
	mesh.frustumCulled = false
	return mesh
}
