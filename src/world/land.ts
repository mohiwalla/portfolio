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

const flat = (h: number, x: number, z: number, cx: number, cz: number, inner: number, outer: number, to: number) =>
	lerp(to, h, smooth(inner, outer, Math.hypot(x - cx, z - cz)))

export function height(x: number, z: number) {
	const shore = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (fbm(x * .03 + 4, z * .03, 3) - .5) * .5
	const far = Math.hypot(x - 6, (z + 50) * 1.06)
	let h = 2.4 + fbm(x * .017, z * .017, 4) * 11
	h = lerp(1.1, h, smooth(1.02, 1.75, shore))
	h = lerp(-5, h, smooth(.72, 1.06, shore))

	// The mountains that close the valley.
	const wall = smooth(150, 330, far)
	if (wall > 0) {
		const crag = 1 - Math.abs(fbm(x * .0085 + 3, z * .0085 + 8, 5) * 2 - 1)
		h += wall * (3 + crag ** 3 * 30 + fbm(x * .035, z * .035, 4) * 9)
	}

	// The hill with the oak. A long shoulder runs down to the water.
	const { hill: top } = PLACES
	const hill = 1 - smooth(6.5, 40, Math.hypot((x - top.x) * (x < top.x ? .92 : .6), z < top.z ? (z - top.z) * 1.55 : (z - top.z) * .46))
	h = lerp(h, 9.4 + (fbm(x * .11, z * .11, 2) - .5) * .9, hill)

	const { mill, light, works, ridge, camp } = PLACES
	h = flat(h, x, z, mill.x, mill.z, 14, 38, 3.4 + (noise(x * .2, z * .2) - .5) * .4)
	h = flat(h, x, z, light.x, light.z, 4.5, 11, 1.7)
	h = flat(h, x, z, camp.x, camp.z, 7, 22, 2.1)

	// A shelf for the tanks, with the mill race below it.
	const back = 1 - smooth(works.z - 6, works.z - 2.2, z)
	h = flat(h, x, z, works.x, works.z, 19, 40, lerp(3, 11, back))

	// The ridge is long and thin. Its crest is level so a dinosaur can run it.
	const along = 1 - smooth(46, 82, Math.abs(z - ridge.z))
	const across = 1 - smooth(1.6, 27, Math.abs(x - ridge.x - (noise(z * .04, 3) - .5) * 1.2))
	h = lerp(h, 21, along * across * across)
	return h
}

/** Trodden path: hill to shore, village and camp. */
function path(x: number, z: number) {
	const trail = [[-3, 12], [-5.5, 3], [-8, -8], [-4, -22], [3, -36], [18, -44], [40, -47], [52, -44], [74, -58], [90, -78], [94, -90]]
	const west = [[-4, -22], [-34, -34], [-66, -46], [-88, -70], [-98, -104], [-84, -136], [-64, -146]]
	let best = 1e9
	for (const line of [trail, west]) for (let i = 1; i < line.length; i++) {
		const [ax, az] = line[i - 1], [bx, bz] = line[i]
		const dx = bx - ax, dz = bz - az
		const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
		best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
	}
	return best + (noise(x * .6, z * .6) - .5) * 1.1
}

const SIZE = 640

/** r height, g grass density, b dirt, a color drift. Read by terrain, grass and water. */
export function groundTexture() {
	const data = new Float32Array(SIZE * SIZE * 4)
	const at = (i: number) => ((i + .5) / SIZE - .5) * GROUND
	for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
		const x = at(i), z = at(j), k = (j * SIZE + i) * 4
		const h = height(x, z)
		const crest = (1 - smooth(1.6, 3.4, Math.abs(x - PLACES.ridge.x))) * (1 - smooth(48, 60, Math.abs(z - PLACES.ridge.z)))
		const dirt = Math.max(crest, 1 - smooth(.55, 1.15, path(x, z)))
		data[k] = h
		// Trim the lawn where someone is sitting, so the grass never hides them.
		const mown = Math.min(1, smooth(.7, 2.3, Math.hypot(x - 4.1, z + .1)) + .12, smooth(.3, 1.1, Math.hypot(x - 1.9, z - .6)) + .14)
		data[k + 1] = smooth(.35, 1.2, h) * (1 - dirt) * mown
		data[k + 2] = dirt
		data[k + 3] = fbm(x * .055 + 40, z * .055, 3)
	}
	// Thin the grass on slopes too steep to hold it.
	const unit = GROUND / SIZE
	for (let j = 1; j < SIZE - 1; j++) for (let i = 1; i < SIZE - 1; i++) {
		const k = (j * SIZE + i) * 4
		const slope = Math.hypot(data[k + 4] - data[k - 4], data[k + SIZE * 4] - data[k - SIZE * 4]) / (2 * unit)
		data[k + 1] *= 1 - smooth(.75, 1.15, slope)
	}
	const half = new Uint16Array(data.length)
	for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i])
	const texture = new THREE.DataTexture(half, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType)
	texture.minFilter = texture.magFilter = THREE.LinearFilter
	texture.needsUpdate = true
	return texture
}

/** Tileable value noise. r broad, g cloud shadows, b fine, a white. */
export function noiseTexture() {
	const n = 256, data = new Uint8Array(n * n * 4)
	const next = random(5)
	const grid = Float32Array.from({ length: n * n }, next)
	const tile = (x: number, y: number, period: number, salt: number) => {
		const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
		const g = (a: number, b: number) => grid[(((b % period) + salt) % n) * n + (((a % period) + salt * 3) % n)]
		const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
		return lerp(lerp(g(ix, iy), g(ix + 1, iy), u), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), u), v)
	}
	const octaves = (x: number, y: number, period: number, salt: number, count: number) => {
		let sum = 0, amp = .5, total = 0
		for (let i = 0; i < count; i++) {
			sum += tile(x / n * period, y / n * period, period, salt + i * 11) * amp
			total += amp; period *= 2; amp *= .5
		}
		return sum / total
	}
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const k = (y * n + x) * 4
		data[k] = octaves(x, y, 4, 1, 4) * 255
		data[k + 1] = octaves(x, y, 6, 60, 5) * 255
		data[k + 2] = octaves(x, y, 24, 120, 3) * 255
		data[k + 3] = grid[y * n + x] * 255
	}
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
float forest(vec3 w, float span, float tall) {
	float l = 0.;
	for (int i = 0; i < 2; i++) {
		float v = w.y / tall + float(i) * .5, row = floor(v);
		float u = atan(w.z + 40., w.x) * span + hash(vec2(row, float(i) + 3.)) * 9.;
		float h = hash(vec2(floor(u), row + float(i) * 57.));
		float x = fract(u) - .5, y = fract(v);
		float body = (1. - y * (.8 + h * .35)) * .56 - abs(x);
		if (body > 0.) return (x < -.02 ? .1 : -.06) + (h - .5) * .17 + y * .09;
		l -= .07;
	}
	return l;
}
float meadowLevel(vec3 w, vec3 n, float drift) {
	return level(w, n, .25) + (drift - .5) * .56 - .1;
}
`

export function terrain() {
	const segments = 300
	const geometry = new THREE.PlaneGeometry(GROUND * .985, GROUND * .985, segments, segments)
	geometry.rotateX(-Math.PI / 2)
	const position = geometry.attributes.position
	for (let i = 0; i < position.count; i++) position.setY(i, height(position.getX(i), position.getZ(i)))
	geometry.computeVertexNormals()
	const material = ink({
		cast: false,
		tools: meadow,
		frag: /* glsl */ `
		vec4 g = ground(vW.xz);
		float fine = texture(uNoise, vW.xz * .045).b;
		float speck = texture(uNoise, vW.xz * .31).a;
		vec3 bumped = normalize(n + vec3(fine - .5, 0., texture(uNoise, vW.zx * .05).b - .5) * .5);
		float away = length(vW - uEye);
		float l = meadowLevel(vW, bumped, g.a) + (speck - .5) * .16 - .2 * smoothstep(40., 110., away);
		float high = smoothstep(9., 17., vW.y + fine * 6.) * step(52., length(vW.xz - vec2(7., 1.)));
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
	const positions: number[] = [], index: number[] = []
	for (let r = 0; r <= rings; r++) for (let s = 0; s <= spokes; s++) {
		const angle = s / spokes * Math.PI * 2
		const t = r / rings
		const radius = 210 + t * t * 760
		const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius
		const crag = 1 - Math.abs(fbm(x * .0052 + 11, z * .0052 + 5, 5) * 2 - 1)
		const base = r < 3 ? Math.min(height(x, z), 60) - 7 : 0
		positions.push(x, Math.max(base, -16 + t * 26 + crag ** 3 * (20 + t * 138) + fbm(x * .02, z * .02, 3) * 16) * (r === 0 ? .4 : 1), z)
	}
	for (let r = 0; r < rings; r++) for (let s = 0; s < spokes; s++) {
		const a = r * (spokes + 1) + s, b = a + spokes + 1
		index.push(a, a + 1, b, b, a + 1, b + 1)
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
	geometry.setIndex(index)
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
			float age = uTime - uRipple[i].z;
			float d = length(vW.xz - uRipple[i].xy);
			float front = age * 7.;
			ring += sin((d - front) * 1.7) * smoothstep(5., 0., abs(d - front)) * exp(-age * .55) * uRipple[i].w;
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

/**
 * A lawn that never runs out. Tufts live on a wrapped square around the camera
 * and read the ground texture to find their height, so nothing is stored per place.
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
	for (let i = 0; i < count; i++) {
		seeds[i * 4] = (i % side + next()) / side
		seeds[i * 4 + 1] = (Math.floor(i / side) + next()) / side
		seeds[i * 4 + 2] = next()
		seeds[i * 4 + 3] = next()
	}
	geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false,
		side: THREE.DoubleSide,
		uniforms: field,
		tools: meadow,
		head: `uniform vec2 uFocus;
		attribute vec4 seed;
		varying vec3 vRoot; varying vec3 vSoil; varying vec2 vMix;`,
		vert: /* glsl */ `
		float S = ${size.toFixed(1)};
		vec2 at = mod(seed.xy * S - uFocus, S) + uFocus - S * .5;
		vec4 g = ground(at);
		float gap = distance(vec3(at.x, uEye.y, at.y), uEye);
		float edge = (1. - smoothstep(S * .36, S * .5, length(at - uFocus))) * smoothstep(${from.toFixed(1)}, ${(from * 1.5 + 1).toFixed(1)}, gap);
		float keep = step(.05, g.g) * step(seed.z * .5, g.g) * edge * (.35 + .65 * g.g);
		float e = 1.1;
		vSoil = normalize(vec3(ground(at - vec2(e, 0)).r - ground(at + vec2(e, 0)).r, 2. * e, ground(at - vec2(0, e)).r - ground(at + vec2(0, e)).r));
		vRoot = vec3(at.x, g.r, at.y);
		float tall = ${tall.toFixed(2)} * (.55 + seed.w * .75) * (.55 + g.a * .95) * keep * uGrow;
		vec2 blow = wind(vRoot);
		vec2 away = at - uBrush.xz;
		float push = uBrush.w * smoothstep(2.6, .2, length(away));
		blow = blow * .55 + normalize(away + .001) * push * 1.5;
		w = vec4(vRoot + uRight * p.x * ${wide.toFixed(3)} * keep * (.8 + seed.z * .5), 1.);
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
	const seeds = Float32Array.from({ length: count * 4 }, next)
	geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false,
		side: THREE.DoubleSide,
		uniforms: field,
		head: `uniform vec2 uFocus;
		attribute vec4 seed;
		varying vec4 vSeed;`,
		vert: /* glsl */ `
		float S = ${size.toFixed(1)};
		vec2 at = mod(seed.xy * S - uFocus, S) + uFocus - S * .5;
		vec4 g = ground(at);
		float patchy = texture(uNoise, at * .031).r;
		float keep = step(.55, g.g) * step(seed.z, smoothstep(.44, .74, patchy) * .85) * (1. - smoothstep(S * .36, S * .5, length(at - uFocus))) * uGrow * smoothstep(5., 8., distance(at, uEye.xz));
		vec3 root = vec3(at.x, g.r, at.y);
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
