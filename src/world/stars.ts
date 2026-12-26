import * as THREE from "three"
import { ink } from "./ink"
import { PLACES } from "./land"

type Drawing = { id: string; at: [number, number]; size: number; dots: [number, number][]; lines: number[][] }

/**
 * Eleven side projects drawn as constellations. `at` is degrees across and up
 * from the middle of the sky view; dots sit in a -1 to 1 square.
 */
export const DRAWINGS: Drawing[] = [
	{ id: "fishpr", at: [-9, 38.7], size: 4.87, dots: [[-1, .02], [-.45, .34], [.02, .42], [.12, .86], [.36, .38], [.72, .12], [1, .55], [.94, -.42], [.7, -.06], [.1, -.32], [-.55, -.3], [-.6, .1]], lines: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0]] },
	{ id: "memes", at: [7.5, 40.2], size: 4.0, dots: [[0, 1], [.72, .7], [1, 0], [.72, -.7], [0, -1], [-.72, -.7], [-1, 0], [-.72, .7], [-.34, .28], [.34, .28], [-.46, -.22], [0, -.52], [.46, -.22]], lines: [[0, 1, 2, 3, 4, 5, 6, 7, 0], [10, 11, 12]] },
	{ id: "browser", at: [23, 38.2], size: 4.35, dots: [[-1, .72], [1, .72], [1, -.72], [-1, -.72], [-1, .34], [1, .34], [-.74, .53], [-.46, .53], [.02, .02], [.28, -.52], [.38, -.22], [.66, -.14]], lines: [[0, 1, 2, 3, 0], [4, 5], [8, 9, 10, 11, 8]] },
	{ id: "resume", at: [-13, 25.9], size: 3.83, dots: [[-.66, 1], [.3, 1], [.7, .6], [.7, -1], [-.66, -1], [.3, .6], [-.3, .2], [.34, .2], [-.3, -.16], [.34, -.16], [-.3, -.52], [.1, -.52]], lines: [[0, 1, 2, 3, 4, 0], [1, 5, 2], [6, 7], [8, 9], [10, 11]] },
	{ id: "mac", at: [.5, 28.4], size: 4.0, dots: [[-.5, 1], [.62, -.08], [.1, -.14], [.42, -.82], [.1, -.98], [-.2, -.3], [-.5, -.62]], lines: [[0, 1, 2, 3, 4, 5, 6, 0]] },
	{ id: "transcript", at: [13, 27.4], size: 4.0, dots: [[-1, .7], [1, .7], [1, -.34], [.06, -.34], [-.42, -.86], [-.4, -.34], [-1, -.34], [-.6, .34], [.6, .34], [-.6, .02], [.22, .02]], lines: [[0, 1, 2, 3, 4, 5, 6, 0], [7, 8], [9, 10]] },
	{ id: "mather", at: [26.5, 25.9], size: 3.65, dots: [[-.94, .5], [-.14, .5], [-.54, .92], [-.54, .08], [.24, .5], [.96, .5], [.3, -.28], [.92, -.92], [.92, -.28], [.3, -.92], [-.94, -.4], [-.14, -.4], [-.94, -.72], [-.14, -.72]], lines: [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 13]] },
	{ id: "terminal", at: [-5.5, 17.1], size: 4.09, dots: [[-1, .3], [-.68, -.12], [-.06, .1], [.14, .92], [.92, .92], [.92, .46], [.4, .4], [.42, -.02], [.14, -.44], [.16, -.96], [-.22, -.5], [-.3, -.96], [-.7, -.44], [.36, .74]], lines: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [8, 10, 11], [10, 12, 0]] },
	{ id: "charts", at: [7, 17.1], size: 4.0, dots: [[-1, .92], [-1, -.8], [1, -.8], [-.72, -.42], [-.3, .16], [.06, -.14], [.44, .56], [.94, .84]], lines: [[0, 1, 2], [3, 4, 5, 6, 7]] },
	{ id: "gumroad", at: [19, 16.6], size: 4.0, dots: [[-.98, .1], [-.7, .5], [-.3, .5], [-.02, .1], [-.3, -.3], [-.7, -.3], [.3, .1], [.62, .5], [1, .1], [.62, -.3]], lines: [[0, 1, 2, 3, 4, 5, 0], [3, 6], [6, 7, 8, 9, 6]] },
	{ id: "invoice", at: [31, 15.6], size: 3.48, dots: [[-.6, .96], [.6, .96], [.6, -.8], [.3, -.96], [0, -.72], [-.3, -.96], [-.6, -.8], [-.32, .5], [.32, .5], [-.32, .14], [.06, .14], [-.32, -.24], [.32, -.24]], lines: [[0, 1, 2, 3, 4, 5, 6, 0], [7, 8], [9, 10], [11, 12]] },
]

const RADIUS = 420
/** Centre of the sky view, as an angle from +x towards +z. */
export const SKYWARD = .68

export function direction(across: number, up: number, out = new THREE.Vector3()) {
	const a = SKYWARD + across * Math.PI / 180, e = up * Math.PI / 180
	return out.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))
}

export function constellations() {
	const home = new THREE.Vector3(PLACES.camp.x, 3, PLACES.camp.z)
	const lines: number[] = [], which: number[] = [], along: number[] = []
	const stars: number[] = [], traits: number[] = []
	const centers = DRAWINGS.map((drawing, i) => {
		const spot = (d: [number, number]) => direction(drawing.at[0] + d[0] * drawing.size / Math.cos(drawing.at[1] * Math.PI / 180), drawing.at[1] + d[1] * drawing.size).multiplyScalar(RADIUS).add(home)
		const points = drawing.dots.map(spot)
		const total = drawing.lines.reduce((n, l) => n + l.length - 1, 0)
		let k = 0
		for (const line of drawing.lines) for (let j = 1; j < line.length; j++) {
			const a = points[line[j - 1]], b = points[line[j]]
			lines.push(a.x, a.y, a.z, b.x, b.y, b.z)
			which.push(i, i); along.push(k / total, (k + 1) / total)
			k++
		}
		points.forEach((p, j) => { stars.push(p.x, p.y, p.z); traits.push(i, .7 + (Math.sin(j * 12.9 + i * 4) * .5 + .5) * .6, j * 1.7 + i, 0) })
		return spot([0, 0])
	})
	const uniforms = { uOn: { value: new Float32Array(DRAWINGS.length) }, uSeen: { value: 0 } }

	const web = new THREE.BufferGeometry()
	web.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3))
	web.setAttribute("which", new THREE.Float32BufferAttribute(which, 1))
	web.setAttribute("along", new THREE.Float32BufferAttribute(along, 1))
	const threads = new THREE.LineSegments(web, ink({
		sky: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
		head: `uniform float uOn[${DRAWINGS.length}]; uniform float uSeen;
		attribute float which;
		attribute float along;
		varying float vOn; varying float vAlong;`,
		vert: "vOn = uOn[int(which + .5)]; vAlong = along;",
		frag: `float drawn = step(vAlong, vOn * 1.02);
		float a = uSeen * mix(.62, 1., drawn);
		if (drawn < .5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) > .5) discard;
		col = mix(vec3(.86, .56, .6), vec3(1., .85, .55), drawn); glow = a * mix(.65, .95, drawn);`,
	}))
	threads.frustumCulled = false

	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
	geometry.setAttribute("spot", new THREE.InstancedBufferAttribute(new Float32Array(stars), 3))
	geometry.setAttribute("trait", new THREE.InstancedBufferAttribute(new Float32Array(traits), 4))
	geometry.instanceCount = stars.length / 3
	const points = new THREE.Mesh(geometry, ink({
		sky: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
		head: `uniform float uOn[${DRAWINGS.length}]; uniform float uSeen;
		attribute vec3 spot;
		attribute vec4 trait;
		varying vec2 vAt; varying float vOn;`,
		vert: `vOn = uOn[int(trait.x + .5)];
		float s = 3.7 * trait.y * (1. + vOn * .75) * (.86 + .14 * sin(uTime * 2.2 + trait.z * 3.));
		vec3 up = normalize(cross(uRight, normalize(spot - uEye)));
		w = vec4(spot + (uRight * p.x + up * p.y) * s, 1.); vAt = p.xy;`,
		frag: `vec2 q = abs(vAt);
		float star = max(step(max(q.x, q.y), .34), step(min(q.x, q.y), .12) * step(max(q.x, q.y), .62 + vOn * .38));
		if (star < .5) discard;
		col = mix(vec3(1., .88, .74), vec3(1., .95, .7), vOn); glow = uSeen * (.82 + vOn * .18);`,
	}))
	points.frustumCulled = false
	const root = new THREE.Group()
	root.add(threads, points)
	const target = new Float32Array(DRAWINGS.length)
	return {
		root, centers, seen: 0,
		/** How far to turn, in radians, to put a constellation in the middle. */
		bearing: (i: number) => (DRAWINGS[i].at[0] - 7) * Math.PI / 180,
		light(index: number) { target.fill(0); if (index >= 0) target[index] = 1 },
		update(this: { seen: number }, dt: number) {
			uniforms.uSeen.value = this.seen
			root.visible = this.seen > .01
			target.forEach((to, i) => {
				const from = uniforms.uOn.value[i]
				uniforms.uOn.value[i] = to > from ? Math.min(1, from + dt * 2.1) : Math.max(0, from - dt * 3.2)
			})
		},
	}
}
