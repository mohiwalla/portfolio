import * as THREE from "three"
import { ink, shared } from "./ink"
import { water } from "./land"
import { clamp, lerp, random, rgb } from "./util"

type Hour = {
	at: number
	sky: [string, string, string, string]
	disc: string
	lit: [number, number, number]
	shade: [number, number, number]
	fog: string
	cloud: [string, string, string]
	deep: string
	glint: string
	stars: number
}

/** The whole day, keyed by hour. Nights are plum and amber, never blue. */
const HOURS: Hour[] = [
	{ at: 4.4, sky: ["#1b1129", "#3b1f42", "#8b4560", "#f0966e"], disc: "#ffe2a6", lit: [.8, .56, .58], shade: [.36, .27, .42], fog: "#a8586a", cloud: ["#f3a17c", "#a4506c", "#582d50"], deep: "#38203f", glint: "#ffc18f", stars: .55 },
	{ at: 6.4, sky: ["#4d6fb8", "#93a4d6", "#f6b897", "#ffe3ac"], disc: "#fff1c4", lit: [1.14, .9, .74], shade: [.72, .66, .84], fog: "#f3c5a6", cloud: ["#fff0d8", "#f7b9a0", "#b787a8"], deep: "#3f6791", glint: "#fff3d0", stars: 0 },
	{ at: 8.6, sky: ["#4797ea", "#7cc0fa", "#b9e4ff", "#fbf2d2"], disc: "#fffbdc", lit: [1.07, 1.02, .9], shade: [.9, .98, 1.08], fog: "#a5d3ef", cloud: ["#ffffff", "#d9ecff", "#9cc3ee"], deep: "#2f7fb6", glint: "#ffffff", stars: 0 },
	{ at: 13, sky: ["#2f83de", "#62b2f6", "#a5dcfd", "#e6f7f4"], disc: "#fffde8", lit: [1.05, 1.03, .96], shade: [.92, 1, 1.06], fog: "#b8e2f2", cloud: ["#ffffff", "#d3e9fc", "#93bce8"], deep: "#2478ad", glint: "#ffffff", stars: 0 },
	{ at: 16.6, sky: ["#4f8fd4", "#8fbfe8", "#fbdca6", "#ffe9b4"], disc: "#fff4c2", lit: [1.17, .98, .72], shade: [.86, .84, 1], fog: "#f2d3a4", cloud: ["#fff6de", "#f9d2a4", "#b996b0"], deep: "#386f98", glint: "#fff2c4", stars: 0 },
	{ at: 18.3, sky: ["#5a3f86", "#b7568a", "#ff8658", "#ffc35c"], disc: "#ffeaa0", lit: [1.24, .76, .5], shade: [.62, .44, .64], fog: "#f08a62", cloud: ["#ffd18a", "#f0725e", "#87406f"], deep: "#6b3a66", glint: "#ffd58a", stars: .05 },
	{ at: 19.6, sky: ["#241536", "#542a55", "#a8465f", "#f0835a"], disc: "#ffd08a", lit: [.82, .5, .5], shade: [.4, .28, .44], fog: "#8f4460", cloud: ["#e57c62", "#863f60", "#46264a"], deep: "#3d1f42", glint: "#ffae7c", stars: .5 },
	{ at: 21.4, sky: ["#120a1b", "#1f1029", "#3d2038", "#6d3a48"], disc: "#ffedc4", lit: [.72, .59, .7], shade: [.29, .21, .39], fog: "#4b2a42", cloud: ["#8a5a68", "#4f2f47", "#2d1a30"], deep: "#24132c", glint: "#ffd9a8", stars: 1 },
	{ at: 28.4, sky: ["#1b1129", "#3b1f42", "#8b4560", "#f0966e"], disc: "#ffe2a6", lit: [.8, .56, .58], shade: [.36, .27, .42], fog: "#a8586a", cloud: ["#f3a17c", "#a4506c", "#582d50"], deep: "#38203f", glint: "#ffc18f", stars: .55 },
]

const table = HOURS.map(h => ({
	at: h.at, stars: h.stars,
	lit: new THREE.Vector3(...h.lit), shade: new THREE.Vector3(...h.shade),
	disc: rgb(h.disc), fog: rgb(h.fog), deep: rgb(h.deep), glint: rgb(h.glint),
	sky: h.sky.map(rgb), cloud: h.cloud.map(rgb),
}))

export const sky = {
	uSky: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
	uCloud: { value: Array.from({ length: 3 }, () => new THREE.Vector3()) },
	uDisc: { value: new THREE.Vector3() },
	uFog: { value: new THREE.Vector3() },
	uSun: { value: new THREE.Vector3(0, 1, 0) },
	uMoon: { value: new THREE.Vector3(0, -1, 0) },
	uStars: { value: 0 },
	uSunSize: { value: 1 },
	/** Thins the high clouds out so the constellations stay readable. */
	uClear: { value: 0 },
}

/** Sun and moon share one arc over the lake: rising north, setting behind the ridge. */
function arc(progress: number, out: THREE.Vector3) {
	const angle = lerp(-1.65, .25, progress)
	const lift = Math.sin(clamp(progress, -.15, 1.15) * Math.PI)
	// Climbs slowly, so a morning sun stays inside the opening view.
	const elevation = progress < .5 ? Math.sign(lift) * Math.abs(lift) ** 1.75 * .94 : lift * .9
	return out.set(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation))
}

/** Sets every color in the valley for an hour of the day. Hours may run past 24. */
export function setHour(hour: number) {
	let h = (hour % 24 + 24) % 24
	if (h < 4.4) h += 24
	let i = 0
	while (i < table.length - 2 && h > table[i + 1].at) i++
	const a = table[i], b = table[i + 1]
	const t = clamp((h - a.at) / (b.at - a.at))
	for (let k = 0; k < 4; k++) sky.uSky.value[k].lerpVectors(a.sky[k], b.sky[k], t)
	for (let k = 0; k < 3; k++) sky.uCloud.value[k].lerpVectors(a.cloud[k], b.cloud[k], t)
	shared.uLit.value.lerpVectors(a.lit, b.lit, t)
	shared.uShade.value.lerpVectors(a.shade, b.shade, t)
	sky.uDisc.value.lerpVectors(a.disc, b.disc, t)
	sky.uFog.value.lerpVectors(a.fog, b.fog, t)
	water.uDeep.value.lerpVectors(a.deep, b.deep, t)
	water.uGlint.value.lerpVectors(a.glint, b.glint, t)
	sky.uStars.value = lerp(a.stars, b.stars, t)
	const night = clamp(h > 12 ? (h - 18.7) / 1.5 : 1)
	shared.uNight.value = h > 26 ? clamp((29 - h) / 1.4) : h > 12 ? night : 0
	arc((h - 7) / 11.75, sky.uSun.value)
	arc((h - 20.2) / 9, sky.uMoon.value)
}

export function dome() {
	const geometry = new THREE.SphereGeometry(1, 48, 32)
	const mesh = new THREE.Mesh(geometry, ink({
		sky: true,
		side: THREE.BackSide,
		depthWrite: false,
		uniforms: sky,
		head: `uniform vec3 uSky[4], uDisc, uSun, uMoon; uniform float uStars, uSunSize; varying vec3 vRay;`,
		vert: `vRay = position; w = vec4(uEye + position * 900., 1.);`,
		frag: /* glsl */ `
		vec3 r = normalize(vRay);
		ivec2 px = ivec2(gl_FragCoord.xy);
		float e = max(0., r.y);
		float t = pow(e, .62) * 1.32;
		t = clamp(floor(t * 34. + bayer(px)) / 34., 0., 1.);
		col = t < .22 ? mix(uSky[3], uSky[2], t / .22) : t < .5 ? mix(uSky[2], uSky[1], (t - .22) / .28) : mix(uSky[1], uSky[0], (t - .5) / .5);
		float s = dot(r, uSun), m = dot(r, uMoon);
		float halo = pow(max(0., s), 60.) * .34 + pow(max(0., s), 9.) * .2;
		halo = floor(halo * 22. + bayer(px)) / 22.;
		col = mix(col, uDisc, halo * step(-.12, uSun.y) * (1. - uNight * .6));

		float seen = uStars * smoothstep(-.02, .3, r.y);
		if (seen > .01) {
			vec2 sp = vec2(atan(r.z, r.x) * 26., asin(r.y) * 40.);
			for (int i = 0; i < 2; i++) {
				vec2 id = floor(sp), f = fract(sp) - .5;
				float h = hash(id + float(i) * 31.);
				vec2 o = vec2(hash(id + 7.), hash(id + 19.)) - .5;
				float d = length((f - o * .8) * vec2(cos(asin(r.y)), 1.));
				float twinkle = .62 + .38 * sin(uTime * (1. + h * 2.4) + h * 80.);
				if (h > .52 && d < .036 + h * .02) col = mix(col, mix(vec3(1., .93, .8), vec3(1., .74, .62), hash(id + 3.)), seen * twinkle * (h * 1.5 - .5));
				sp *= 1.9;
			}
			float band = exp(-pow(dot(r, normalize(vec3(.62, .42, .5))) * 3.6, 2.));
			float dust = texture(uNoise, r.xz * .9 + r.y).r * texture(uNoise, r.zx * 2.1).g;
			float milk = floor(band * dust * 13. * seen + bayer(px)) / 13.;
			col += vec3(.52, .27, .36) * milk * 1.25;
		}
		float disc = 1. - uSunSize * .00042;
		if (s > disc) { col = uDisc; glow = .55; }
		if (m > .99978) {
			vec3 side = normalize(cross(vec3(0, 1, 0), uMoon));
			vec3 bite = normalize(uMoon + side * .0112 + vec3(0, .0072, 0));
			if (dot(r, bite) < .99983) { col = uDisc; glow = .8; }
			else col = mix(col, uDisc, .1);
		}
		float moonlight = floor(pow(max(0., m), 190.) * .22 * 16. + bayer(px)) / 16.;
		col = mix(col, uDisc, moonlight * uNight);`,
	}))
	mesh.frustumCulled = false
	mesh.renderOrder = 50
	return mesh
}

/**
 * Cumulus. Each puff is one quad that pretends to be a lumpy sphere: the
 * fragment shader bends the normal and nibbles the edge, then lights it.
 */
export function clouds() {
	const next = random(404)
	const puffs: number[] = []
	const bank = (azimuth: number, distance: number, base: number, width: number, tall: number, count: number, fine = 1) => {
		const cx = Math.cos(azimuth) * distance, cz = Math.sin(azimuth) * distance
		const sx = -Math.sin(azimuth), sz = Math.cos(azimuth)
		for (let i = 0; i < count; i++) {
			const u = (next() + next() + next()) / 1.5 - 1
			const peak = (1 - u * u) * (.55 + .45 * Math.sin(u * 5 + azimuth * 9) ** 2)
			const v = next() ** 1.3 * peak
			const r = width * (.13 + .15 * (1 - v)) * (.62 + next() * .7) * fine
			const depth = (next() - .5) * width * .3
			// Keep a window open for the morning sun.
			const across = azimuth + u * width / distance
			if (Math.abs(across + 1.42) < .15 && base + v * tall + r > 112) continue
			puffs.push(cx + sx * u * width + Math.cos(azimuth) * depth, base + v * tall + r * .25, cz + sz * u * width + Math.sin(azimuth) * depth, r)
		}
	}
	const rim = 26
	for (let i = 0; i < rim; i++) {
		const a = i / rim * Math.PI * 2 + (next() - .5) * .16
		bank(a, 700 + next() * 60, 84 + next() * 20, 80 + next() * 70, 40 + next() * 80, 34)
	}
	// Two towers frame the first view.
	bank(-1.27, 640, 92, 130, 170, 92)
	bank(-2.0, 680, 88, 120, 84, 60)
	bank(-.2, 660, 60, 120, 120, 50)
	bank(.35, 640, 70, 90, 70, 34)
	const wisps = 13
	for (let i = 0; i < wisps; i++) bank(next() * Math.PI * 2, 460 + next() * 120, 185 + next() * 110, 46 + next() * 40, 5 + next() * 6, 20, .5)

	const count = puffs.length / 4
	// Far to near, so soft edges stack without sorting each frame.
	const order = Array.from({ length: count }, (_, i) => i).sort((a, b) =>
		Math.hypot(puffs[b * 4], puffs[b * 4 + 2]) - Math.hypot(puffs[a * 4], puffs[a * 4 + 2]))
	const data = new Float32Array(count * 4)
	order.forEach((from, to) => data.set(puffs.slice(from * 4, from * 4 + 4), to * 4))
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
	geometry.setAttribute("puff", new THREE.InstancedBufferAttribute(data, 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		sky: true,
		side: THREE.DoubleSide,
		depthWrite: false,
		uniforms: sky,
		head: `uniform vec3 uCloud[3], uSky[4], uSun, uMoon, uDisc; uniform float uClear;
		attribute vec4 puff;
		varying vec4 vPuff; varying vec2 vAt;`,
		vert: /* glsl */ `
		float spin = uTime * .0011;
		vec3 c = vec3(puff.x * cos(spin) - puff.z * sin(spin), puff.y, puff.x * sin(spin) + puff.z * cos(spin));
		vec3 side = normalize(cross(vec3(0, 1, 0), c - vec3(uEye.x, c.y, uEye.z)));
		float breathe = 1. + sin(uTime * .16 + puff.x) * .025;
		w = vec4(c + (side * p.x + vec3(0, 1, 0) * p.y) * puff.w * breathe * 1.12, 1.);
		vPuff = vec4(c, puff.w); vAt = p.xy;`,
		frag: /* glsl */ `
		float bump = texture(uNoise, vAt * .16 + vPuff.xz * .013).r * .6 + texture(uNoise, vAt * .33 + vPuff.zy * .017).b * .4;
		float d = length(vAt) * 1.12 + (bump - .5) * .62;
		if (d > 1. || (vPuff.y > 118. && bayer(ivec2(gl_FragCoord.xy)) < uClear * 1.1)) discard;
		vec3 toEye = normalize(uEye - vPuff.xyz);
		vec3 side = normalize(cross(vec3(0, 1, 0), toEye));
		vec2 bend = vAt + (vec2(bump, texture(uNoise, vAt.yx * .21 + vPuff.x * .02).r) - .5) * .9;
		vec3 nn = normalize(side * bend.x + vec3(0, 1, 0) * bend.y + toEye * sqrt(max(.05, 1. - dot(bend, bend))));
		vec3 from = normalize(mix(uSun, uMoon, uNight) + vec3(0, .55, 0) + toEye * .25);
		float l = dot(nn, from) * .5 + .5;
		l = l * .8 + clamp((vW.y - 80.) / 260., 0., .34);
		l = clamp(floor(l * 6. + (bayer(ivec2(gl_FragCoord.xy)) - .5) * .7) / 5., 0., 1.);
		col = l < .5 ? mix(uCloud[2], uCloud[1], l * 2.) : mix(uCloud[1], uCloud[0], l * 2. - 1.);
		float haze = 1. - smoothstep(60., 170., vW.y);
		col = mix(col, uSky[2], floor(haze * .72 * 9. + bayer(ivec2(gl_FragCoord.xy))) / 9.);`,
	}))
	mesh.frustumCulled = false
	mesh.renderOrder = 51
	return mesh
}
