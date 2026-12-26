import * as THREE from "three"
import { ink, shared } from "./ink"
import { glowing, group, Kit } from "./kit"
import { height, PLACES, water } from "./land"
import { clamp, damp, lerp, random } from "./util"

const WALL = "#f4e8d2", STONE = "#a79c9b", BEAM = "#7a4a35", BLUE = "#314dc6"

const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o }

/** Adds light to whatever is behind it. Never writes depth or outlines. */
const light = (frag: string, uniforms: Record<string, THREE.IUniform> = {}, head = "", vert = "") => ink({
	cast: false, sky: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms, head, vert, frag,
})

/** Decillion: a mill whose sails are the ten petals of the mark. */
export function mill() {
	const { x, z } = PLACES.mill
	const root = put(new THREE.Group(), x, height(x, z) - .1, z)
	const tower = new Kit()
		.tube(3.5, 3.9, 1.6, STONE, { at: [0, .8, 0] }, 10)
		.tube(2.35, 3.4, 9.4, WALL, { at: [0, 6.2, 0] }, 10)
		.tube(2.62, 2.62, .35, BEAM, { at: [0, 10.9, 0] }, 10)
		.add(new THREE.ConeGeometry(3.05, 3.1, 10), BLUE, { at: [0, 12.6, 0] })
		.ball(.24, "#ffd25a", { at: [0, 14.3, 0] })
		.box([1.35, 2.3, .4], BEAM, { at: [0, 1.7, 3.42], turn: [-.08, 0, 0] })
		.box([1.7, .24, .5], STONE, { at: [0, 2.95, 3.35] })
		.window([.8, 1.05, .3], { at: [0, 5.3, 2.86], turn: [-.11, 0, 0] })
		.window([.8, 1.05, .3], { at: [2.62, 6.2, 1.02], turn: [0, 1.2, 0] })
		.window([.8, 1.05, .3], { at: [-2.62, 6.8, 1.02], turn: [0, -1.2, 0] })
		.mesh()

	// The petal outline comes straight from the Decillion logo.
	const petal = new THREE.Shape()
	const p = (px: number, py: number) => [(px - 60) / 47.5 * 6.4, (60 - py) / 47.5 * 6.4] as const
	petal.moveTo(...p(57.5, 39)); petal.lineTo(...p(54.5, 16.5))
	petal.bezierCurveTo(...p(54.2, 14.3), ...p(55.9, 12.5), ...p(58.1, 12.5))
	petal.lineTo(...p(64.8, 12.5))
	petal.bezierCurveTo(...p(67.1, 12.5), ...p(68.8, 14.6), ...p(68.3, 16.8))
	petal.lineTo(...p(63.2, 39))
	const shape = new THREE.ExtrudeGeometry(petal, { depth: .22, bevelEnabled: false, curveSegments: 4 })
	const sails = new Kit()
	for (let i = 0; i < 10; i++) sails.add(shape, "#fffaf0", { turn: [0, 0, i * Math.PI / 5] })
	sails.tube(1.1, 1.1, .5, BLUE, { at: [0, 0, .1], turn: [Math.PI / 2, 0, 0] }, 18)
	for (let i = 0; i < 10; i++) sails.limb([0, 0, .06], [Math.sin(i * Math.PI / 5) * 2.9, Math.cos(i * Math.PI / 5) * 2.9, .1], .1, BEAM)
	const rotor = put(sails.mesh(), 0, 10.4, 3.5)
	root.add(tower, rotor)

	// The village. Every window comes on after dark.
	const next = random(19)
	const roofs = ["#d9603b", "#c94f3c", "#e8894a", "#d9603b", "#4a5fc9", "#c94f3c"]
	const plots: [number, number, number][] = [[-11, 6, .3], [-18, 1, .1], [-13, -5, -.2], [10, 7, -.4], [17, 2, -.2], [12, -5, .25], [24, -2, -.3], [-25, 5, .4], [-22, -9, .1], [19, -10, 0], [30, 5, -.5], [-32, -2, .3]]
	const village = new Kit()
	const chimneys: THREE.Vector3[] = []
	plots.forEach(([px, pz, turn], i) => {
		const y = height(x + px, z + pz) - root.position.y - .1
		const w = 3.4 + next() * 1.8, h = 2.5 + next() * 1.3, d = 3.2 + next()
		const to = (lx: number, ly: number, lz: number): [number, number, number] => [px + lx * Math.cos(turn) + lz * Math.sin(turn), y + ly, pz - lx * Math.sin(turn) + lz * Math.cos(turn)]
		village.box([w, h, d], i % 3 === 1 ? "#efd3ae" : WALL, { at: to(0, h / 2, 0), turn: [0, turn, 0] })
		const roof = new THREE.CylinderGeometry(d * .72, d * .72, w + .8, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)
		village.add(roof, roofs[i % roofs.length], { at: to(0, h + d * .24, 0), turn: [0, turn, 0], scale: [1, .82, 1.06] })
		village.box([.75, 1.5, .16], BEAM, { at: to(-w * .22, .75, d / 2), turn: [0, turn, 0] })
		village.window([.72, .72, .16], { at: to(w * .2, h * .52, d / 2), turn: [0, turn, 0] })
		if (w > 4) village.window([.6, .6, .16], { at: to(w * .42, h * .52, d / 2), turn: [0, turn, 0] })
		village.box([.5, 1.3, .5], STONE, { at: to(w * .28, h + d * .72, -.4), turn: [0, turn, 0] })
		if (i % 2 === 0) chimneys.push(new THREE.Vector3(...to(w * .28, h + d * .72 + .8, -.4)))
	})
	root.add(village.mesh())
	root.add(smoke(chimneys))

	// Messages. They leave the houses as paper planes and circle in to the mill.
	const count = 15
	const dart = new Kit()
	const sheet = new THREE.BufferGeometry()
	sheet.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, .7, -.42, .1, -.5, 0, -.02, -.4, 0, 0, .7, 0, -.02, -.4, .42, .1, -.5, 0, 0, .7, 0, -.24, -.42, 0, -.02, -.4], 3))
	sheet.computeVertexNormals()
	dart.add(sheet, "#ffffff")
	const paper = ink({ side: THREE.DoubleSide, frag: "float q = steps(level(vW, n, .5) + .22, 5.); col = grade(vC * (.7 + q * .3), q, lamps(vW, n)); glow = uNight * .25;" })
	const planes = new THREE.InstancedMesh(dart.geometry(), paper, count)
	planes.frustumCulled = false
	const letter = new THREE.Mesh(dart.geometry(), paper)
	letter.visible = false
	root.add(planes, letter)

	const m = new THREE.Matrix4(), from = new THREE.Vector3(), to = new THREE.Vector3(), q = new THREE.Quaternion(), forward = new THREE.Vector3()
	const Z = new THREE.Vector3(0, 0, 1), sv = new THREE.Vector3()
	const route = (i: number, t: number, gather: number, out: THREE.Vector3) => {
		const plot = plots[i % plots.length]
		const spin = t * .32 + i * 2.1
		const radius = lerp(8 + (i % 4) * 2.6, 1.2, gather)
		out.set(Math.sin(spin) * radius * 1.35 + plot[0] * .28 * (1 - gather), 9.4 + Math.sin(t * .7 + i * 1.7) * 2.6 * (1 - gather) + (i % 3) * 1.2 * (1 - gather), Math.cos(spin) * radius * .55 + lerp(6.5, 4.4, gather))
	}
	let angle = 0, speed = .35, gather = 0, sent = -1
	const state = { busy: false }
	return {
		root, state, rotor,
		/** Pull every message in and let the mill work on them. */
		draft() { state.busy = true; sent = -1 },
		send() { state.busy = false; sent = 0 },
		reset() { state.busy = false; sent = -1 },
		update(t: number, dt: number) {
			gather = damp(gather, state.busy ? 1 : 0, state.busy ? 2.2 : 1.1, dt)
			speed = damp(speed, state.busy ? 5.2 : .35, 1.8, dt)
			angle -= speed * dt
			rotor.rotation.z = angle
			for (let i = 0; i < count; i++) {
				const g = clamp(gather * 1.5 - i * .03)
				route(i, t, g, from); route(i, t + .06, g, to)
				forward.copy(to).sub(from).normalize()
				q.setFromUnitVectors(Z, forward)
				const s = 1.15 * (1 - clamp((g - .8) * 5))
				planes.setMatrixAt(i, m.compose(from, q, sv.set(s, s, s)))
			}
			planes.instanceMatrix.needsUpdate = true
			letter.visible = sent >= 0 && sent < 4
			if (letter.visible) {
				sent += dt
				const k = sent / 4
				letter.position.set(Math.sin(k * 5) * 7 + k * 16, 10.4 + Math.sin(k * 7) * 1.6 + k * 7, 5 + k * 26)
				letter.lookAt(root.position.x + Math.sin((k + .02) * 5) * 7 + (k + .02) * 16, root.position.y + 10.4 + Math.sin((k + .02) * 7) * 1.6 + (k + .02) * 7, root.position.z + 5 + (k + .02) * 26)
				letter.scale.setScalar(1.5)
			}
		},
	}
}

function smoke(sources: THREE.Vector3[], size = .5, rise = 6) {
	const per = 7, count = sources.length * per
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
	const data = new Float32Array(count * 4)
	sources.forEach((s, i) => { for (let k = 0; k < per; k++) data.set([s.x, s.y, s.z, k / per + i * .37], (i * per + k) * 4) })
	geometry.setAttribute("puff", new THREE.InstancedBufferAttribute(data, 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false, side: THREE.DoubleSide,
		head: "attribute vec4 puff; varying vec2 vAt; varying float vAge;",
		vert: `float age = fract(uTime * .11 + puff.w); vec3 c = (m * vec4(puff.xyz, 1.)).xyz;
		c.y += age * ${rise.toFixed(1)}; c.xz += wind(c) * age * 1.6 + vec2(age * 1.8, 0.);
		float s = ${size.toFixed(2)} * (.4 + age * 1.9) * smoothstep(1., .75, age);
		w = vec4(c + uRight * p.x * s + vec3(0, 1, 0) * p.y * s, 1.); vAt = p.xy; vAge = age;`,
		frag: `if (length(vAt) > .85 || bayer(ivec2(gl_FragCoord.xy)) > 1.05 - vAge) discard;
		float q = steps(.55 + vAt.y * .3 + dot(vAt, vec2(-.2, 0.)), 5.); col = grade(vec3(.93, .9, .92) * (.7 + q * .3), q, lamps(vW, vec3(0, 1, 0))); line = 0.;`,
	}))
	mesh.frustumCulled = false
	return mesh
}

export const VOICE = 128

/** Yap: a lighthouse that shows your voice as light on the tower and rings on the lake. */
export function lighthouse() {
	const { x, z } = PLACES.light
	const root = put(new THREE.Group(), x, height(x, z) - .2, z)
	const kit = new Kit()
	const next = random(44)
	for (let i = 0; i < 16; i++) {
		const a = i / 16 * 6.28 + next() * .3, r = 5.4 + next() * 1.4
		kit.add(new THREE.IcosahedronGeometry(1, 0), i % 3 ? "#9d93a0" : "#7b7488", { at: [Math.cos(a) * r, -.95 - next() * .4, Math.sin(a) * r], scale: [.8 + next() * .8, .6 + next() * .7, .8 + next() * .7], turn: [next() * 6, next() * 6, 0] })
	}
	kit.tube(2.5, 2.7, 1.1, STONE, { at: [0, .6, 0] }, 14)
	const bands = 7
	const radius = (h: number) => lerp(1.95, 1.22, h)
	for (let i = 0; i < bands; i++) if (i % 2 === 0) kit.tube(radius((i + 1) / bands), radius(i / bands), 1.42, WALL, { at: [0, 1.15 + 1.42 * (i + .5), 0] }, 16)
	kit.tube(1.95, 1.6, .5, "#2b2431", { at: [0, 11.3, 0] }, 16).tube(1.98, 1.98, .12, "#e9dcc4", { at: [0, 11.6, 0] }, 16)
	for (let i = 0; i < 10; i++) {
		const a = i / 10 * 6.28
		kit.box([.07, .7, .07], "#2b2431", { at: [Math.cos(a) * 1.86, 11.95, Math.sin(a) * 1.86] })
	}
	kit.ring(1.86, .05, "#2b2431", { at: [0, 12.3, 0], turn: [Math.PI / 2, 0, 0] })
	for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; kit.box([.09, 1.5, .09], "#2b2431", { at: [Math.cos(a) * 1.02, 12.35, Math.sin(a) * 1.02] }) }
	kit.add(new THREE.ConeGeometry(1.5, 1.25, 14), "#e0523c", { at: [0, 13.7, 0] }).ball(.17, "#ffd25a", { at: [0, 14.42, 0] })
	kit.box([1, 1.8, .3], "#e0523c", { at: [0, 1.7, 2.12] }).window([.42, .7, .2], { at: [0, 5.1, 1.72] }).window([.42, .7, .2], { at: [0, 8, 1.52] })
	// A small dock and a boat.
	for (let i = 0; i < 7; i++) kit.box([1.4, .14, .62], BEAM, { at: [-3.4 - i * .16, -.25, 4.2 + i * .74], turn: [0, -.22, 0] })
	for (const [px, pz] of [[-4.6, 5.6], [-3.4, 5.9], [-5.1, 8.4], [-3.9, 8.7]]) kit.box([.18, 1.9, .18], "#5a3529", { at: [px, -.7, pz] })
	root.add(kit.mesh(ink({ clip: true })))

	// Red stripes double as a level meter.
	const meters = [1, 3, 5].map(i => {
		const uniforms = { uLevel: { value: 0 } }
		const stripe = new THREE.Mesh(
			new Kit().tube(radius((i + 1) / bands) + .012, radius(i / bands) + .012, 1.42, "#e0523c", { at: [0, 1.15 + 1.42 * (i + .5), 0] }, 16).geometry(),
			ink({ uniforms, head: "uniform float uLevel;", frag: "col = mix(paint(vC, vW, n), vec3(1., .66, .34), uLevel * .85); glow = uLevel * .8;" }),
		)
		root.add(stripe)
		return uniforms.uLevel
	})
	const lamp = glowing("#fff0b8", 1)
	const bulb = put(new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, 1.1, 10), lamp), 0, 12.4, 0)
	const strength = { value: 0 }
	const cone = new THREE.CylinderGeometry(6.4, .5, 74, 18, 1, true).translate(0, 37, 0).rotateX(Math.PI / 2)
	const beam = light(`float along = vP.z / 74.;
		float edge = abs(dot(n, normalize(uEye - vW)));
		float a = pow(1. - along, 1.7) * smoothstep(.0, .75, edge) * uPower * .74;
		a = floor(a * 9. + bayer(ivec2(gl_FragCoord.xy))) / 9.;
		col = vec3(1., .87, .56); glow = a * .34;`, { uPower: strength }, "uniform float uPower;")
	const beams = put(group(new THREE.Mesh(cone, beam), new THREE.Mesh(cone, beam)), 0, 12.4, 0)
	beams.children[1].rotation.y = Math.PI
	beams.traverse(o => { (o as THREE.Mesh).frustumCulled = false })
	root.add(bulb, beams)

	// The signal itself: rings that leave the lamp and carry how loud it was.
	const waveCount = 7
	const waveGeo = new THREE.TorusGeometry(1, .016, 5, 72).rotateX(Math.PI / 2)
	const wavePowers = new Float32Array(waveCount)
	const wavePowerAttr = new THREE.InstancedBufferAttribute(wavePowers, 1)
	wavePowerAttr.setUsage(THREE.DynamicDrawUsage)
	waveGeo.setAttribute("aPower", wavePowerAttr)
	const waveMesh = put(new THREE.InstancedMesh(waveGeo, light(
		"if (vPower < .005) discard; col = vec3(1., .82, .5); glow = vPower;",
		{}, "attribute float aPower; varying float vPower;", "vPower = aPower;",
	), waveCount), 0, 12.4, 0)
	waveMesh.frustumCulled = false
	waveMesh.visible = false
	root.add(waveMesh)
	const waveMat = new THREE.Matrix4(), waveZero = new THREE.Vector3(), waveQuat = new THREE.Quaternion(), waveScale = new THREE.Vector3()

	const history = new Float32Array(VOICE)
	const texture = new THREE.DataTexture(history, VOICE, 1, THREE.RedFormat, THREE.FloatType)
	texture.minFilter = texture.magFilter = THREE.NearestFilter
	texture.needsUpdate = true
	water.uVoice.value = texture
	let clock = 0, loud = 0, activeSamples = 0
	return {
		root, bulb,
		/** Set 0 to 1 every frame while someone is talking. */
		voice: 0,
		update(this: { voice: number }, t: number, dt: number) {
			loud = damp(loud, this.voice, this.voice > loud ? 26 : 8, dt)
			// The rings travel at the speed the shader expects: one texel per step.
			clock += dt
			while (clock > .052) {
				clock -= .052
				if (loud > .001) activeSamples = VOICE
				if (activeSamples > 0) {
					history.copyWithin(1, 0)
					history[0] = loud > .001 ? loud : 0
					texture.needsUpdate = true
					activeSamples--
				}
			}
			for (let i = 0; i < meters.length; i++) {
				const m = meters[i]
				const target = clamp(loud * 3.6 - i * .7)
				m.value = damp(m.value, target, target > m.value ? 24 : 5, dt)
			}
			let anyWave = false
			if (activeSamples > 0) {
				for (let i = 0; i < waveCount; i++) {
					const age = (t * .62 + i / waveCount) % 1
					const heard = history[Math.min(VOICE - 1, Math.round(age / .62 / .052))]
					const p = heard > .02 ? Math.floor(clamp(heard * 2.4) * (1 - age) * 8) / 8 : 0
					wavePowers[i] = p
					if (p > 0) {
						anyWave = true
						waveMesh.setMatrixAt(i, waveMat.compose(waveZero, waveQuat, waveScale.setScalar(1.6 + age * 15)))
					} else {
						waveMesh.setMatrixAt(i, waveMat.compose(waveZero, waveQuat, waveScale.setScalar(0)))
					}
				}
				if (anyWave) {
					wavePowerAttr.needsUpdate = true
					waveMesh.instanceMatrix.needsUpdate = true
				}
			}
			waveMesh.visible = anyWave
			beams.rotation.y = t * .42
			strength.value = clamp(shared.uNight.value * 1.15 + loud * .8, 0, 1.3)
			lamp.power.value = .5 + shared.uNight.value * .5 + loud * .5
		},
	}
}

/** Prox: three tanks share one flume. When a tank runs dry the next gate opens, so the wheel never stops. */
export function waterworks() {
	const { x, z } = PLACES.works
	const root = put(new THREE.Group(), x, 0, z)
	const floor = height(x, z + 8)
	const kit = new Kit()
	// Retaining wall under the shelf.
	const next = random(71)
	for (let i = 0; i < 15; i++) for (let j = 0; j < 4; j++) kit.box([2.12, 2, 1.4], ["#a79c9b", "#978d92", "#b5aaa4", "#8d8490"][Math.floor(next() * 4)], { at: [-14.6 + i * 2.1 + (j % 2) * .9, floor + 1 + j * 1.98, -1.4] })
	kit.box([33, .4, 1.9], "#c4b8ab", { at: [.6, floor + 8.9, -1.2] })
	const seats = [-10, -1.5, 7]
	const levels = [{ value: .82 }, { value: .47 }, { value: .64 }]
	const rate = [0, 0, 0]
	const gates: THREE.Mesh[] = [], jets: { value: number }[] = []
	const TROUGH = floor + 6.3
	seats.forEach((sx, i) => {
		const y = floor + 9.1
		kit.tube(2.75, 2.75, 5.8, "#b9774a", { at: [sx, y + 3.9, -4.6] }, 18)
		for (const h of [1.6, 3.9, 6.2]) kit.tube(2.84, 2.84, .28, "#4c4152", { at: [sx, y + h, -4.6] }, 18)
		kit.add(new THREE.ConeGeometry(3.15, 1.7, 18), i === 1 ? BLUE : "#d9603b", { at: [sx, y + 7.6, -4.6] })
		for (const s of [-1, 1]) kit.box([.45, 1.4, .45], BEAM, { at: [sx + s * 1.7, y + .4, -3.1] })
		kit.box([1.5, .3, 3], BEAM, { at: [sx, y + .5, -1.3] })
		for (const s of [-1, 1]) kit.box([.18, .7, 3], BEAM, { at: [sx + s * .72, y + .8, -1.3] })
		// Gauge glass.
		kit.box([1.36, 4.9, .3], "#33293a", { at: [sx, y + 3.95, -1.95] })
		const gauge = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 4.5), ink({
			cast: false, uniforms: { uLevel: levels[i] }, head: "uniform float uLevel;",
			frag: `float top = uLevel + sin(uTime * 2.4 + vUv.x * 7.) * .008;
			float bubble = step(.93, texture(uNoise, vec2(vUv.x * .21, vUv.y * .35 - uTime * .05)).a);
			vec3 wet = mix(vec3(.12, .42, .72), vec3(.36, .82, .93), vUv.y / max(top, .01));
			if (uLevel < .2) wet = mix(wet, vec3(.98, .42, .3), .75);
			col = vUv.y < top ? wet + bubble * .18 : vec3(.16, .13, .2); if (abs(vUv.y - top) < .014) col = vec3(.9, 1., 1.);
			for (int k = 1; k < 4; k++) if (abs(vUv.y - float(k) * .25) < .006 && vUv.x < .3) col = vec3(.95);
			glow = vUv.y < top ? .28 + uNight * .3 : 0.; line = 0.;`,
		}))
		root.add(put(gauge, sx, y + 3.95, -1.78))
		const gate = put(new Kit().box([1.32, 1.05, .14], "#e8894a").box([.12, 1.5, .1], "#4c4152", { at: [0, 1, 0] }).mesh(), sx, y + 1, .22)
		gates.push(gate); root.add(gate)
		const open = { value: 0 }
		jets.push(open)
		root.add(put(fall(1.05, y + .75 - TROUGH, open, 1.15), sx, TROUGH, .3))
	})
	// One flume collects all three.
	kit.box([24.4, .22, 1.7], BEAM, { at: [.4, TROUGH - .55, 1.3] }).box([24.4, .85, .18], "#8f5a3e", { at: [.4, TROUGH - .2, 2.15] }).box([24.4, .85, .18], "#8f5a3e", { at: [.4, TROUGH - .2, .45] })
	for (const px of [-10, -4, 2, 8]) kit.box([.5, TROUGH - floor + 1, .5], "#5a3529", { at: [px, (TROUGH + floor) / 2 - 1, 1.7] })
	const stream = { value: 1 }
	const flume = new THREE.Mesh(new THREE.PlaneGeometry(24.3, 1.5).rotateX(-Math.PI / 2), rush(stream, 0))
	root.add(put(flume, .4, TROUGH - .02, 1.3))
	root.add(put(fall(1.4, 3.2, stream, .7, true), 12.6, TROUGH - 3.2, 1.3))

	const wheelKit = new Kit().tube(.4, .4, 2.6, "#4c4152", { turn: [Math.PI / 2, 0, 0] })
	const R = 3.25
	for (const s of [-1, 1]) wheelKit.ring(R, .17, BEAM, { at: [0, 0, s * .85] }).ring(R * .62, .11, BEAM, { at: [0, 0, s * .85] })
	for (let i = 0; i < 14; i++) {
		const a = i / 14 * Math.PI * 2
		wheelKit.box([1.05, .13, 1.8], "#c98a57", { at: [Math.cos(a) * (R - .1), Math.sin(a) * (R - .1), 0], turn: [0, 0, a + .5] })
		if (i % 2 === 0) for (const s of [-1, 1]) wheelKit.box([R * 2, .15, .13], BEAM, { at: [0, 0, s * .85], turn: [0, 0, a / 1] })
	}
	const wheel = put(wheelKit.mesh(), 13.4, floor + 3.5, 1.3)
	root.add(wheel)
	kit.box([5.4, 4.6, 4.4], WALL, { at: [18.4, floor + 2.2, .6] }).window([.9, .95, .2], { at: [17.4, floor + 2.6, 2.82] }).window([.9, .95, .2], { at: [19.6, floor + 2.6, 2.82] })
	kit.add(new THREE.CylinderGeometry(3.3, 3.3, 6.2, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), BLUE, { at: [18.4, floor + 5.4, .6], scale: [1, .8, 1] })
	const pool = put(new THREE.Mesh(new THREE.CircleGeometry(5.6, 26).rotateX(-Math.PI / 2), rush(stream, 1)), 12.4, floor + .32, 3.2)
	pool.scale.set(1.2, 1, .8)
	root.add(pool, kit.mesh())

	let active = 0, spin = 0, turn = 0
	const machine = {
		root, levels,
		/** Height of the tank roofs, for the labels above them. */
		top: floor + 18.6,
		/** 0 at rest, 1 while the visitor is burning tokens. */
		demand: 0,
		get active() { return active },
		switches: 0,
		refill() { levels[0].value = .82; levels[1].value = .47; levels[2].value = .64; active = 0 },
		update(this: { demand: number; switches: number }, _t: number, dt: number) {
			const pull = .012 + this.demand * .3
			levels[active].value = Math.max(0, levels[active].value - pull * dt)
			levels.forEach((l, i) => { if (i !== active) l.value = Math.min(.92, l.value + dt * (.012 + this.demand * .055)) })
			if (levels[active].value < .035) {
				// Whichever account has the most room takes over.
				active = levels.reduce((best, l, i) => l.value > levels[best].value ? i : best, 0)
				this.switches++
			}
			gates.forEach((gate, i) => {
				rate[i] = damp(rate[i], i === active ? 1 : 0, 7, dt)
				gate.position.y = floor + 10.1 + rate[i] * 1.05
				jets[i].value = rate[i]
			})
			spin = damp(spin, .8 + this.demand * 2.6, 2, dt)
			turn -= spin * dt
			wheel.rotation.z = turn
		},
	}
	return machine
}

/** Moving water. Three flat tones and a lot of streaks. Shares one shader program for flume and pool. */
function rush(power: { value: number }, radial: number) {
	return ink({
		cast: false, side: THREE.DoubleSide, uniforms: { uFlow: power, uRadial: { value: radial } }, head: "uniform float uFlow, uRadial;",
		frag: `vec2 q = uRadial > .5 ? vec2(length(vP.xz) * .8 - uTime * .9, atan(vP.z, vP.x) * 2.) : vec2(vW.x * .7 - uTime * 2.6, vW.z * 1.6);
		float s = texture(uNoise, q * .13).b; float q2 = steps(level(vW, n, .4), 5.);
		vec3 c = s > .6 ? vec3(.93, 1., 1.) : s > .47 ? vec3(.42, .8, .93) : vec3(.19, .56, .8);
		col = grade(c, q2, lamps(vW, n)); line = 0.;`,
	})
}
function fall(wide: number, tall: number, power: { value: number }, throwOut: number, sideways = false) {
	const geometry = new THREE.PlaneGeometry(wide, 1, 4, 10).translate(0, -.5, 0)
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false, side: THREE.DoubleSide,
		uniforms: { uFlow: power, uFall: { value: new THREE.Vector3(tall, throwOut, sideways ? 1 : 0) } },
		head: "uniform float uFlow; uniform vec3 uFall;",
		vert: `float d = -p.y; vec3 a = vec3(p.x * (1. + d * .25), uFall.x * (1. - d * d), uFall.y * d);
		if (uFall.z > .5) a = vec3(a.z, a.y, p.x);
		w = m * vec4(a, 1.); n = mat3(m) * (uFall.z > .5 ? vec3(1., .3, 0.) : vec3(0., .3, 1.)); vP = p;`,
		frag: `float s = texture(uNoise, vec2(vUv.x * .3, vUv.y * .28 + uTime * .55)).b;
		if (abs(vUv.x - .5) > uFlow * .52 - s * .12) discard;
		float q = steps(level(vW, n, .4), 5.);
		col = grade(s > .56 ? vec3(.95, 1., 1.) : s > .45 ? vec3(.5, .85, .95) : vec3(.24, .62, .84), q, lamps(vW, n)); line = 0.;`,
	}))
	mesh.frustumCulled = false
	return mesh
}

/** Fire, tent, and the motorcycle from the photo. */
export function camp() {
	const { x, z } = PLACES.camp
	const root = put(new THREE.Group(), x, height(x, z), z)
	const kit = new Kit()
	for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; kit.ball(1, i % 2 ? "#8d8594" : "#746b7c", { at: [Math.cos(a) * .85, .1, Math.sin(a) * .85], scale: [.24, .19, .2] }, 7) }
	for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + .4; kit.limb([Math.cos(a) * .55, .08, Math.sin(a) * .55], [Math.cos(a + 3) * .1, .6, Math.sin(a + 3) * .1], .085, "#5a3529") }
	kit.limb([-1.5, .22, -2.2], [.2, .22, -2.9], .27, "#7a4a35")
	// Tent.
	const tent = new THREE.CylinderGeometry(1.75, 1.75, 3.2, 3, 1).rotateX(-Math.PI / 2)
	kit.add(tent, "#e8894a", { at: [4.4, .8, -2.7], turn: [0, 2.4, 0] })
	root.add(kit.mesh())
	const bike = motorcycle()
	put(bike, -2.1, 0, 3).rotation.y = 2.5
	root.add(bike)

	const flameGeo = new THREE.PlaneGeometry(1.5, 2.1, 1, 1).translate(0, 1.05, 0)
	flameGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array([0, 3.7, 7.4]), 1))
	const flames = new THREE.InstancedMesh(flameGeo, ink({
		cast: false, side: THREE.DoubleSide, head: "attribute float aSeed; varying float vSeed;",
		vert: "w = m * vec4(0., 0., 0., 1.); w.xyz += uRight * p.x + vec3(0, p.y, 0); vSeed = aSeed;",
		frag: `vec2 u = vec2(vUv.x - .5, vUv.y);
		float lick = texture(uNoise, vec2(vUv.x * .12 + vSeed, vUv.y * .1 - uTime * .33)).b;
		float body = (1. - u.y) * .52 * smoothstep(-.12, .16, u.y) - abs(u.x + (lick - .5) * u.y * .8) - (lick - .5) * .3 * u.y;
		if (body < .02) discard;
		col = body > .24 ? vec3(1., .97, .72) : body > .15 ? vec3(1., .77, .29) : body > .075 ? vec3(1., .47, .17) : vec3(.8, .2, .19); glow = .9; line = 0.;`,
	}), 3)
	const fm = new THREE.Matrix4()
	for (let i = 0; i < 3; i++) flames.setMatrixAt(i, fm.makeTranslation((i - 1) * .22, .1, (i - 1) * -.14))
	flames.frustumCulled = false
	root.add(flames)
	root.add(embers(new THREE.Vector3(0, .8, 0)))
	return { root, bike }
}

function embers(at: THREE.Vector3) {
	const count = 26, next = random(9)
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
	geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, next), 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false, side: THREE.DoubleSide, head: "attribute vec4 seed; varying float vAge;",
		vert: `float age = fract(uTime * (.16 + seed.x * .14) + seed.y); vec3 c = (m * vec4(0., 0., 0., 1.)).xyz;
		c += vec3((seed.z - .5) * .7 + sin(age * 9. + seed.w * 9.) * .34, age * 5.6, (seed.w - .5) * .7); c.xz += wind(c) * age;
		w = vec4(c + (uRight * p.x + vec3(0, p.y, 0)) * .032 * (1.2 - age), 1.); vAge = age;`,
		frag: "col = mix(vec3(1., .85, .45), vec3(1., .3, .15), vAge); glow = 1. - vAge; line = 0.;",
	}))
	mesh.position.copy(at)
	mesh.frustumCulled = false
	return mesh
}

/** Black Honda with chrome pipes and a round lamp. Faces +x. */
export function motorcycle() {
	const BLACK = "#2a2632", CHROME = "#cfd3dd", SEAT = "#3a2a2c", RED = "#d8402f"
	const kit = new Kit()
	for (const wx of [-.98, 1.02]) {
		kit.ring(.47, .105, "#1d1a24", { at: [wx, .56, 0] }).ring(.36, .03, CHROME, { at: [wx, .56, 0] }).tube(.11, .11, .22, CHROME, { at: [wx, .56, 0], turn: [Math.PI / 2, 0, 0] })
		for (let i = 0; i < 6; i++) kit.box([.72, .018, .018], CHROME, { at: [wx, .56, 0], turn: [0, 0, i * Math.PI / 6] })
	}
	kit.ring(.6, .05, BLACK, { at: [-.98, .56, 0], turn: [0, 0, .5] }, 2.1).ring(.6, .05, CHROME, { at: [1.02, .56, 0], turn: [0, 0, .65] }, 1.8)
	kit.ball(1, BLACK, { at: [.17, 1.13, 0], scale: [.47, .23, .235] }, 16).ball(1, CHROME, { at: [.2, 1.12, 0], scale: [.2, .075, .245] }, 10).tube(.06, .06, .05, CHROME, { at: [.2, 1.36, 0] })
	kit.ball(1, SEAT, { at: [-.57, 1.08, 0], scale: [.5, .105, .19] }, 14).box([.42, .05, .26], CHROME, { at: [-1.08, 1.1, 0], turn: [0, 0, .12] })
	kit.box([.5, .42, .34], "#4a4552", { at: [.06, .62, 0] }).tube(.16, .16, .44, CHROME, { at: [.07, .52, 0], turn: [Math.PI / 2, 0, 0] })
	for (let i = 0; i < 5; i++) kit.box([.36, .028, .4], CHROME, { at: [.13, .76 + i * .055, 0], turn: [0, 0, -.12] })
	for (const s of [-1, 1]) {
		kit.limb([.82, 1.28, s * .13], [1.02, .56, s * .15], .036, CHROME)
		kit.limb([.72, 1.4, 0], [.58, 1.5, s * .42], .024, CHROME).limb([.62, 1.49, s * .3], [.55, 1.5, s * .48], .04, BLACK)
		kit.limb([.66, 1.48, s * .3], [.64, 1.72, s * .42], .012, CHROME).ball(1, CHROME, { at: [.64, 1.76, s * .43], scale: [.03, .085, .1] }, 9)
		kit.limb([-.52, 1.0, s * .18], [-.96, .56, s * .18], .035, CHROME)
	}
	kit.limb([.34, .44, .2], [-.4, .38, .23], .05, CHROME).limb([-.4, .38, .23], [-1.24, .47, .24], .068, CHROME)
	kit.limb([-.5, 1, 0], [.7, 1.1, 0], .05, BLACK).limb([.7, 1.2, 0], [.2, .42, 0], .045, BLACK).limb([-.35, .5, 0], [-.6, 1, 0], .045, BLACK)
	kit.limb([-.1, .4, -.16], [-.34, .04, -.44], .025, CHROME)
	kit.tube(.15, .13, .15, BLACK, { at: [.94, 1.3, 0], turn: [0, 0, -Math.PI / 2] }).tube(.085, .085, .06, CHROME, { at: [.76, 1.47, .1], turn: [0, 0, .5] }).box([.06, .06, .16], RED, { at: [-1.3, 1.05, 0] })
	const lamp = put(new THREE.Mesh(new THREE.SphereGeometry(.125, 12, 8), glowing("#fff2c9", .8)), 1.0, 1.3, 0)
	return group(kit.mesh(), lamp)
}

/** Fireflies near the water at night, drifting seeds by day. */
export function motes(count: number) {
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
	geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, random(6)), 4))
	geometry.instanceCount = count
	const mesh = new THREE.Mesh(geometry, ink({
		cast: false, side: THREE.DoubleSide, head: "attribute vec4 seed; varying float vOn;",
		vert: `float S = 42.; vec3 drift = vec3(uTime * .35, 0., uTime * .22) * (1. - uNight * .8);
		vec3 c = vec3(mod(seed.x * S + drift.x - uEye.x, S) + uEye.x - S * .5, 0., mod(seed.y * S + drift.z - uEye.z, S) + uEye.z - S * .5);
		c.x += sin(uTime * .5 + seed.z * 40.) * 1.2; c.z += cos(uTime * .43 + seed.w * 40.) * 1.2;
		c.y = max(ground(c.xz).r, 0.) + .5 + seed.w * 2.8 + sin(uTime * .8 + seed.x * 30.) * .4;
		float pulse = pow(max(0., sin(uTime * (.8 + seed.z) + seed.w * 40.)), 3.);
		vOn = mix(.55, pulse, uNight);
		float d = distance(c, uEye);
		w = vec4(c + (uRight * p.x + vec3(0, p.y, 0)) * mix(.02, .038, uNight) * step(7., d) * step(.08, vOn), 1.);`,
		frag: "col = mix(vec3(1., .99, .86), vec3(1., .86, .38), uNight); glow = uNight * vOn; line = 0.;",
	}))
	mesh.frustumCulled = false
	return mesh
}

/** Birds that keep loose formation and scatter when you click near them. */
export function flock(count = 13) {
	const wing = new THREE.BufferGeometry()
	wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, .32, 0, 0, -.22, 1, 0, -.1, 0, 0, .32, -1, 0, -.1, 0, 0, -.22], 3))
	wing.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(6).fill([0, 1, 0]).flat(), 3))
	const next = random(15)
	const phase = Float32Array.from({ length: count }, next)
	wing.setAttribute("phase", new THREE.InstancedBufferAttribute(phase, 1))
	const mesh = new THREE.InstancedMesh(wing, ink({
		cast: false, side: THREE.DoubleSide, head: "attribute float phase;",
		vert: "float flap = sin(uTime * 9. + phase * 20.) * (.35 + .3 * sin(uTime * .7 + phase * 9.)); w = m * vec4(p.x, abs(p.x) * flap, p.z, 1.);",
		frag: "col = mix(vec3(.16, .13, .22), vec3(.42, .28, .36), uNight); line = 0.;",
	}), count)
	mesh.frustumCulled = false
	const at = Array.from({ length: count }, () => new THREE.Vector3((next() - .5) * 12, 24 + next() * 5, -60 + next() * 10))
	const v = at.map(() => new THREE.Vector3(3, 0, -1))
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pull = new THREE.Vector3(), way = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1)
	const lead = new THREE.Vector3(), unitScale = new THREE.Vector3(.95, .95, .95)
	let panic = 0
	return {
		root: mesh,
		scatter() { panic = 1 },
		update(t: number, dt: number) {
			panic = damp(panic, 0, .7, dt)
			lead.set(Math.sin(t * .11) * 44 - 6, 25 + Math.sin(t * .23) * 5, -84 + Math.cos(t * .11) * 34)
			for (let i = 0; i < count; i++) {
				pull.copy(lead).sub(at[i]).multiplyScalar(.055 * (1 - panic))
				for (let k = 0; k < count; k++) if (k !== i) {
					way.copy(at[i]).sub(at[k])
					const d = way.length()
					if (d < 3.4 + panic * 9) pull.addScaledVector(way.normalize(), (3.4 - Math.min(d, 3.4)) * .8 + panic * 1.6)
				}
				v[i].addScaledVector(pull, dt * 3).clampLength(4.5, 8 + panic * 9)
				at[i].addScaledVector(v[i], dt)
				q.setFromUnitVectors(Z, way.copy(v[i]).normalize())
				mesh.setMatrixAt(i, m.compose(at[i], q, unitScale))
			}
			mesh.instanceMatrix.needsUpdate = true
		},
	}
}
