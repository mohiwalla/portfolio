import * as THREE from "three"
import { ink } from "./ink"
import { meadow, PLACES } from "./land"
import { runners } from "./trees"
import { fbm, lerp, smooth } from "./util"

/**
 * The country behind the ridge. It rolls past while the dinosaur runs. Every
 * layer moves at the same speed as the ground, so distance alone makes the
 * mountains drift while the trees rush by.
 *
 * Each strip holds two copies of one repeating stretch of land. Sliding it by
 * up to one copy and starting over never shows a seam.
 */
type Strip = {
	near: number; far: number; rows: number
	/** Length of the stretch that repeats, and the size of one step along it. */
	period: number; cell: number
	tall: (depth: number, x: number, z: number) => number
	/** Shader lines that pick the color. Has p, fine and l to work with. */
	paint: string
}

function strip({ near, far, rows, period, cell, tall, paint }: Strip) {
	const cols = Math.round(period / cell)
	const step = period / cols
	const heights = new Float32Array((rows + 1) * (cols + 1))
	for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
		const depth = r / rows, x = lerp(near, far, depth), z = (c % cols) * step
		// Fade the start of the stretch into what follows its end, so it joins up.
		const join = smooth(0, period * .24, z)
		const here = tall(depth, x, z)
		heights[r * (cols + 1) + c] = join >= 1 ? here : lerp(tall(depth, x, z + period), here, join)
	}
	const across = cols * 2 + 1
	const position = new Float32Array((rows + 1) * across * 3)
	const index: number[] = []
	for (let r = 0; r <= rows; r++) for (let c = 0; c < across; c++) {
		const k = (r * across + c) * 3
		position[k] = lerp(near, far, r / rows)
		position[k + 1] = heights[r * (cols + 1) + c % cols]
		position[k + 2] = c * step - period / 2
		if (r < rows && c < across - 1) {
			const a = r * across + c, b = a + across
			index.push(a, a + 1, b, b, a + 1, b + 1)
		}
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.BufferAttribute(position, 3))
	geometry.setIndex(index)
	geometry.computeVertexNormals()
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false,
		side: THREE.DoubleSide,
		tools: meadow,
		frag: /* glsl */ `
		if (n.y < 0.) n = -n;
		// Textures ride along with the land instead of staying put in the world.
		vec2 p = vec2(vP.x, mod(vP.z, ${period.toFixed(1)}));
		float fine = texture(uNoise, p * .012).b + texture(uNoise, p * .05).b * .5 - .75;
		vec3 bumped = normalize(n + vec3(fine, 0., fine) * .55);
		float l = .2 + max(0., dot(bumped, uLight)) * .75 + fine * .2;
		${paint}
		line = 0.;`,
	}))
	mesh.position.z = PLACES.ridge.z
	return { mesh, move(run: number) { mesh.position.z = PLACES.ridge.z - run % period } }
}

export function lane() {
	const root = new THREE.Group()
	const layers = [
		strip({
			near: 330, far: 640, rows: 15, period: 1300, cell: 11,
			tall: (t, x, z) => {
				const crag = 1 - Math.abs(fbm(x * .0072 + 21, z * .0072 + 5, 5) * 2 - 1)
				return -12 + t * 26 + crag * crag * crag * (30 + t * 92) + fbm(x * .024, z * .024, 3) * 15
			},
			paint: /* glsl */ `
			float cap = vP.y + fine * 34. - (.72 - n.y) * 30.;
			if (cap < 46.) l += woods(p.y * .19, vP.y, 6.4) * .72 - .04;
			float q = steps(l, 5.);
			col = grade(cap > 84. ? mix(vec3(.62, .72, .9), vec3(1., .99, .94), q) : cap > 46. ? pick(ROCK, q) : pick(WOOD, q), q, vec3(0));`,
		}),
		strip({
			near: 200, far: 318, rows: 9, period: 640, cell: 8,
			tall: (t, x, z) => -4 + Math.sin(t * Math.PI * .8) * 9 + fbm(x * .017 + 3, z * .017 + 40, 4) * 34,
			paint: /* glsl */ `
			l += woods(p.y * .3, vP.y, 4.6) * 1.1;
			float q = steps(l, 5.);
			col = grade(pick(WOOD, q), q, vec3(0));`,
		}),
	]
	root.add(...layers.map(layer => layer.mesh), runners(96))
	return { root, move(run: number) { for (const layer of layers) layer.move(run) } }
}
