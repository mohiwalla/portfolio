import * as THREE from "three"
import { ink, LAMPS, shared } from "./ink"
import { glowing, group, Kit } from "./kit"
import { clamp, damp, lerp, smooth } from "./util"
import { LEAVES } from "./trees"

const CREAM = "#ecdcb8", SAND = "#cdb78d", TAN = "#a58d6c", DARK = "#332834", WOOD = "#8a5138"
const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o }

/** Rows match a US layout so typing on a real keyboard presses the same keys here. */
const ROWS: [string, number][][] = [
	[["Escape", 1.4], ["Digit1", 1], ["Digit2", 1], ["Digit3", 1], ["Digit4", 1], ["Digit5", 1], ["Digit6", 1], ["Digit7", 1], ["Digit8", 1], ["Digit9", 1], ["Digit0", 1], ["Minus", 1], ["Equal", 1], ["Backspace", 1.6]],
	[["Tab", 1.7], ["KeyQ", 1], ["KeyW", 1], ["KeyE", 1], ["KeyR", 1], ["KeyT", 1], ["KeyY", 1], ["KeyU", 1], ["KeyI", 1], ["KeyO", 1], ["KeyP", 1], ["BracketLeft", 1], ["BracketRight", 1], ["Backslash", 1.3]],
	[["CapsLock", 2], ["KeyA", 1], ["KeyS", 1], ["KeyD", 1], ["KeyF", 1], ["KeyG", 1], ["KeyH", 1], ["KeyJ", 1], ["KeyK", 1], ["KeyL", 1], ["Semicolon", 1], ["Quote", 1], ["Enter", 2]],
	[["ShiftLeft", 2.4], ["KeyZ", 1], ["KeyX", 1], ["KeyC", 1], ["KeyV", 1], ["KeyB", 1], ["KeyN", 1], ["KeyM", 1], ["Comma", 1], ["Period", 1], ["Slash", 1], ["ShiftRight", 2.6]],
	[["ControlLeft", 1.5], ["AltLeft", 1.4], ["MetaLeft", 1.4], ["Space", 6.4], ["MetaRight", 1.4], ["AltRight", 1.4], ["ControlRight", 1.5]],
]

/** Glass size. The valley is rendered to this shape for the final pull back. */
export const GLASS = { w: 3.2, h: 2.4 }

export function room() {
	const scene = new THREE.Scene()
	const lit = ink()

	const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 22), ink({ frag: `
		float board = smoothstep(.47, .5, abs(fract(vW.x * .55) - .5));
		col = paint(mix(vec3(.42, .27, .35), vec3(.30, .19, .28), board), vW, n); line = 0.;` }))
	put(wall, 0, 5, -3.4)
	const desk = new Kit()
		.box([17, .42, 12.4], WOOD, { at: [0, -.21, 3] })
		.mesh(ink({ frag: `float grain = texture(uNoise, vec2(vW.x * .03, vW.z * .4)).b; float q = steps(level(vW, n, .1) + (grain - .5) * .4, 5.); col = grade(ramp(vC, q), q, lamps(vW, n));` }))
	scene.add(wall, desk)

	// The computer. Same bezel, vents and orange switch as the pixel drawing.
	const cy = 2.35
	const shell = new Kit()
		.box([4.3, 3.5, 1.5], CREAM, { at: [0, cy, -.35] }).box([3.7, 3, 1.5], SAND, { at: [0, cy, -1.45] })
		.box([4.3, .3, .4], CREAM, { at: [0, cy + 1.6, .42] }).box([4.3, .62, .4], CREAM, { at: [0, cy - 1.44, .42] })
		.box([.46, 2.6, .4], CREAM, { at: [-1.92, cy + .16, .42] }).box([.46, 2.6, .4], CREAM, { at: [1.92, cy + .16, .42] })
		.box([3.5, .1, .28], TAN, { at: [0, cy + 1.43, .42] }).box([3.5, .1, .28], "#fff3d8", { at: [0, cy - 1.1, .42] })
		.box([.1, 2.5, .28], TAN, { at: [-1.7, cy + .16, .42] }).box([.1, 2.5, .28], TAN, { at: [1.7, cy + .16, .42] })
		.box([3.1, .5, 2], SAND, { at: [0, .36, -.6] }).box([2.6, .2, 2.2], TAN, { at: [0, .1, -.5] })
		.box([1.25, .1, .05], DARK, { at: [1.05, cy - 1.45, .63] }).ball(.05, "#8dd84f", { at: [.2, cy - 1.45, .63] }, 8)
	for (let i = 0; i < 9; i++) shell.box([.05, .2, .04], TAN, { at: [-1.75 + i * .12, cy - 1.45, .63] })
	const housing = shell.mesh(lit)
	const power = put(new Kit().box([.24, .2, .1], "#f26a2c").mesh(lit), 1.92, cy - 1.45, .66)

	const uniforms = {
		tValley: { value: null as THREE.Texture | null },
		uWarp: { value: 0 }, uPower: { value: 1 }, uType: { value: 0 },
	}
	const glass = new THREE.Mesh(new THREE.PlaneGeometry(GLASS.w, GLASS.h, 24, 18), ink({
		cast: false, uniforms,
		head: "uniform sampler2D tValley; uniform float uWarp, uPower, uType;",
		vert: "w.z -= dot(p.xy, p.xy) * .028 * uWarp;",
		frag: `vec2 q = vUv - .5; q *= 1. + dot(q, q) * .1 * uWarp; q += .5;
		vec2 size = vec2(textureSize(tValley, 0));
		vec3 pic = texture(tValley, q).rgb;
		float open = max(abs(q.y - .5) * mix(60., 1., smoothstep(.0, .45, uPower)), abs(q.x - .5) * mix(8., 1., smoothstep(.3, 1., uPower)));
		vec3 off = vec3(.09, .07, .10);
		pic = mix(pic, pic * vec3(.34, .27, .36) + vec3(.03, .015, .04), uType);
		float corner = length(max(abs(q - .5) * vec2(1.333, 1.) - vec2(.606, .44), 0.)) / .06;
		float line_ = mod(gl_FragCoord.y, 3.) < 1. ? 1. - .14 * uWarp : 1.;
		col = open < .5 ? pic * line_ : off;
		float sheen = smoothstep(.34, .3, abs(q.x + q.y * .5 - .42)) * .035 * uWarp;
		col += sheen;
		if (corner > 1. && uWarp > .3) col = vec3(.14, .1, .13);
		glow = open < .5 ? .16 * uWarp : 0.; line = 0.;`,
	}))
	put(glass, 0, cy + .16, .545)

	// Keyboard.
	const board = put(new THREE.Group(), 0, .07, 2)
	board.rotation.x = .09
	const span = 15.6, unit = .232
	const base = new Kit().box([span * unit + .34, .2, 1.5], SAND, { at: [0, 0, 0] }).box([span * unit + .34, .06, .1], CREAM, { at: [0, .11, -.72] })
	board.add(base.mesh(lit))
	const keys = new Map<string, { mesh: THREE.Mesh; down: number; y: number }>()
	const caps: THREE.Mesh[] = []
	ROWS.forEach((row, j) => {
		const total = row.reduce((sum, [, w]) => sum + w, 0)
		let x = -span * unit / 2
		const stretch = span / total
		for (const [code, w] of row) {
			const wide = w * stretch * unit
			const color = code === "Escape" || code === "Enter" ? "#f26a2c" : w > 1.05 && code !== "Space" ? TAN : "#fbf0d4"
			const cap = put(new Kit().box([wide - .035, .15, .225], color).box([wide - .075, .03, .17], code === "Escape" || code === "Enter" ? "#ff8a4c" : "#fffaea", { at: [0, .085, -.012] }).mesh(lit), x + wide / 2, .17, -.53 + j * .265)
			cap.userData.key = code
			board.add(cap)
			caps.push(cap)
			keys.set(code, { mesh: cap, down: 0, y: .17 })
			x += wide
		}
	})

	const mouse = put(group(new Kit().ball(1, CREAM, { scale: [.2, .13, .3] }, 16).box([.015, .05, .22], TAN, { at: [0, .115, -.13] }).box([.04, .05, .08], DARK, { at: [0, .125, -.14] }).mesh(lit)), 2.55, .1, 2)
	const pad = new Kit().box([1.7, .03, 1.45], "#5c3350", { at: [2.62, .02, 1.95] }).mesh(lit)

	// Plant. Each leaf bends when the pointer passes.
	const plant = put(new THREE.Group(), -3.15, 0, .9)
	plant.add(new Kit().tube(.46, .34, .72, "#e0692f", { at: [0, .36, 0] }, 14).tube(.51, .51, .17, "#f08a4c", { at: [0, .72, 0] }, 14).tube(.43, .43, .05, "#3a2530", { at: [0, .8, 0] }, 14).mesh(lit))
	const blade = new THREE.Shape()
	blade.moveTo(0, 0); blade.quadraticCurveTo(.27, .34, 0, .92); blade.quadraticCurveTo(-.27, .34, 0, 0)
	const leafGeometry = new THREE.ShapeGeometry(blade, 6)
	const leaves = Array.from({ length: 11 }, (_, i) => {
		const kit = new Kit().add(leafGeometry, LEAVES.lime[i % 3 + 1], { at: [0, .34 + (i % 4) * .13, 0], turn: [.35, 0, 0] })
		kit.limb([0, 0, 0], [0, .36 + (i % 4) * .13, 0], .02, "#3f7a3b")
		const holder = put(new THREE.Group(), 0, .8, 0)
		const leaf = kit.mesh(ink({ side: THREE.DoubleSide }))
		leaf.rotation.x = .22 + (i % 3) * .26
		holder.rotation.y = i * 2.4
		holder.add(leaf)
		plant.add(holder)
		return { leaf, rest: leaf.rotation.x, bend: 0, speed: 0 }
	})

	// The cat, asleep where it's warm.
	const FUR = "#2b2236", SOFT = "#4a3956"
	const nap = put(new THREE.Group(), .55, cy + 1.75, -.35)
	const loaf = new Kit().ball(1, FUR, { at: [.1, .24, 0], scale: [.72, .3, .37] }, 20).ball(1, SOFT, { at: [.1, .13, .16], scale: [.6, .17, .25] }, 14).mesh(lit)
	const doze = new Kit().ball(1, FUR, { at: [-.62, .22, .14], scale: [.25, .21, .23] }, 16).ball(1, SOFT, { at: [-.7, .15, .31], scale: [.09, .06, .06] }, 9)
	for (const s of [-1, 1]) doze.add(new THREE.ConeGeometry(.085, .18, 4), FUR, { at: [-.62 + s * .13, .43, .12], turn: [0, .78, -s * .2] }).box([.08, .018, .02], "#d9a5a8", { at: [-.66 + s * .085, .23, .355], turn: [0, 0, s * .2] })
	const dozing = doze.mesh(lit)
	const paws = new Kit().ball(1, FUR, { at: [-.5, .06, .36], scale: [.14, .07, .1] }, 9).ball(1, FUR, { at: [-.28, .06, .4], scale: [.14, .07, .1] }, 9).ring(.2, .03, "#f26a2c", { at: [-.42, .2, .08], turn: [0, 1.35, 0] }).mesh(lit)
	const tail = Array.from({ length: 12 }, (_, i) => new Kit().ball(.075 - i * .002, i > 9 ? SOFT : FUR, {}, 8).mesh(lit))
	nap.add(loaf, dozing, paws, ...tail)

	// Desk lamp, mug and the photo from GitHub.
	const things = new Kit()
		.tube(.42, .46, .1, "#c4451f", { at: [3.95, .05, -.7] }, 18).limb([3.95, .1, -.7], [4.45, 1.75, -.9], .05, DARK).limb([4.45, 1.75, -.9], [3.55, 2.75, -.6], .05, DARK)
		.tube(.13, .44, .52, "#f26a2c", { at: [3.4, 2.62, -.52], turn: [.2, 0, -.62] }, 18)
		.tube(.2, .18, .42, "#f7f0e2", { at: [-2.05, .21, 2.15] }, 14).ring(.13, .032, "#f7f0e2", { at: [-2.27, .22, 2.15] })
		.tube(.17, .17, .02, "#4a2a22", { at: [-2.05, .41, 2.15] }, 14)
		.box([1.6, 1.94, .05], "#fff8e8", { at: [-3.7, 3.65, -3.1], turn: [0, 0, .06] }).box([.36, .12, .03], "#ffb35a", { at: [-3.76, 4.63, -3.05], turn: [0, 0, -.1] })
		.box([1.3, .16, .9], "#5a7fa8", { at: [-4.4, .08, -1] }).box([1.2, .16, .84], "#e0a03c", { at: [-4.36, .24, -1], turn: [0, .13, 0] }).box([1.22, .13, .86], "#a33d4b", { at: [-4.42, .385, -1.02], turn: [0, -.07, 0] })
		.mesh(lit)
	const bulb = put(new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8), glowing("#ffe2a0", 1)), 3.27, 2.43, -.47)
	const photo = { tPhoto: { value: null as THREE.Texture | null }, uHas: { value: 0 } }
	const print = put(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), ink({
		cast: false, uniforms: photo, head: "uniform sampler2D tPhoto; uniform float uHas;",
		frag: "vec3 t = uHas > .5 ? texture(tPhoto, vUv).rgb : vec3(.4); float q = steps(level(vW, n, .2), 5.); col = grade(floor(t * 14. + .5) / 14., q, lamps(vW, n)); line = 0.;",
	})), -3.7, 3.78, -3.04)
	print.rotation.z = .06
	new THREE.TextureLoader().load("/art/kamal-on-bike.webp", texture => {
		texture.minFilter = THREE.LinearFilter
		texture.generateMipmaps = false
		photo.tPhoto.value = texture
		photo.uHas.value = 1
	})
	scene.add(housing, power, glass, board, mouse, pad, plant, nap, things, bulb, print)
	scene.traverse(o => { o.matrixWorldAutoUpdate = true })

	const camera = new THREE.PerspectiveCamera(34, 1, .05, 80)
	const eye = new THREE.Vector3(), look = new THREE.Vector3()
	const start = glass.position
	const pointer = { x: 0, y: 0 }
	let purr = 0, breeze = 0, on = true, tilt = 0
	const memory = { lit: new THREE.Vector3(), shade: new THREE.Vector3(), light: new THREE.Vector3(), night: 0, lamps: [] as THREE.Vector4[], colors: [] as THREE.Vector3[] }

	return {
		scene, camera, caps, glass, uniforms, mouse, nap, power, plant,
		get on() { return on },
		toggle() { on = !on },
		pet() { purr = 2.6 },
		press(code: string) { const key = keys.get(code); if (key) key.down = 1; return Boolean(key) },
		release(code: string) { const key = keys.get(code); if (key) key.down = 0 },
		rustle(amount: number) { breeze = Math.min(1, breeze + amount) },
		/** pull: 0 is inside the picture, 1 is the whole desk. */
		update(t: number, dt: number, pull: number, aspect: number, aim: { x: number; y: number }) {
			pointer.x = damp(pointer.x, aim.x, 4, dt); pointer.y = damp(pointer.y, aim.y, 4, dt)
			camera.aspect = aspect
			const half = Math.tan(camera.fov * Math.PI / 360)
			// Close enough that the glass covers the window on its tighter side.
			const cover = Math.min(GLASS.h / 2 / half, GLASS.w / 2 / half / aspect)
			const tall = aspect < 1
			const ease = pull * pull * (3 - 2 * pull)
			const rest = tall ? new THREE.Vector3(.05, 3.5, 13.8) : new THREE.Vector3(-1.1, 3.6, 11.5)
			const target = tall ? new THREE.Vector3(.1, 1.2, 0) : new THREE.Vector3(-1.1, 1.95, 0)
			const back = Math.exp(lerp(Math.log(cover), Math.log(rest.z - start.z), ease))
			const blend = clamp((back - cover) / (rest.z - start.z - cover))
			eye.set(lerp(start.x, rest.x, blend), lerp(start.y, rest.y, blend), start.z + back)
			look.set(lerp(start.x, target.x, blend), lerp(start.y, target.y, blend), start.z)
			eye.x += pointer.x * .5 * ease; eye.y += -pointer.y * .22 * ease
			camera.position.copy(eye)
			camera.lookAt(look)
			camera.updateProjectionMatrix()
			camera.updateMatrixWorld()

			uniforms.uWarp.value = smooth(.02, .4, pull)
			uniforms.uPower.value = clamp(uniforms.uPower.value + (on ? dt : -dt) * 2.6)
			keys.forEach(key => {
				key.y = damp(key.y, .17 - key.down * .085, key.down ? 60 : 20, dt)
				key.mesh.position.y = key.y
			})
			power.position.z = damp(power.position.z, on ? .66 : .61, 18, dt)
			mouse.position.x = damp(mouse.position.x, 2.62 + aim.x * .5, 11, dt)
			mouse.position.z = damp(mouse.position.z, 1.95 + aim.y * .38, 11, dt)
			tilt = damp(tilt, aim.x * .18, 8, dt)
			mouse.rotation.y = -tilt
			purr = Math.max(0, purr - dt)
			const breath = Math.sin(t * (purr > 0 ? 9 : 1.55)) * (purr > 0 ? .012 : .035)
			loaf.scale.set(1, 1 + breath, 1)
			dozing.rotation.z = damp(dozing.rotation.z, purr > 0 ? .12 : Math.sin(t * .5) * .012, 5, dt)
			tail.forEach((ball, i) => {
				const k = i / 11
				const sway = Math.sin(t * (purr > 0 ? 3.4 : 1.1) - k * 2.4) * k * .15
				ball.position.set(.78 + Math.sin(k * 1.5) * .34, .18 - k * k * .95, .2 + k * .26 + sway)
			})
			breeze = damp(breeze, 0, 1.4, dt)
			leaves.forEach((l, i) => {
				l.speed += ((Math.sin(t * 1.4 + i) * .03 + breeze * Math.sin(t * 9 + i * 2) * .3) - l.bend) * dt * 60
				l.speed *= Math.exp(-dt * 5)
				l.bend += l.speed * dt
				l.leaf.rotation.x = l.rest + l.bend
			})
		},
		/** The room has its own light. Swap it in for one render, then hand the valley's back. */
		enter() {
			memory.lit.copy(shared.uLit.value); memory.shade.copy(shared.uShade.value); memory.light.copy(shared.uLight.value); memory.night = shared.uNight.value
			memory.lamps = shared.uLampPos.value.map(v => v.clone()); memory.colors = shared.uLampCol.value.map(v => v.clone())
			const spill = memory.lit.clone().multiplyScalar(uniforms.uPower.value * lerp(.95, .5, uniforms.uType.value))
			shared.uLit.value.set(.74, .6, .68); shared.uShade.value.set(.5, .38, .54)
			shared.uLight.value.set(.5, .75, .55).normalize(); shared.uNight.value = 0; shared.uShadowOn.value = 2
			for (let i = 0; i < LAMPS; i++) shared.uLampPos.value[i].set(0, -999, 0, 1)
			shared.uLampPos.value[0].set(3.1, 2.1, .1, 6.4); shared.uLampCol.value[0].set(1.05, .66, .3)
			shared.uLampPos.value[1].set(0, 2.2, 2.6, 5); shared.uLampCol.value[1].copy(spill).multiplyScalar(.62)
			shared.uEye.value.copy(camera.position)
			shared.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0)
		},
		exit() {
			shared.uLit.value.copy(memory.lit); shared.uShade.value.copy(memory.shade); shared.uLight.value.copy(memory.light); shared.uNight.value = memory.night
			memory.lamps.forEach((v, i) => shared.uLampPos.value[i].copy(v)); memory.colors.forEach((v, i) => shared.uLampCol.value[i].copy(v))
			shared.uShadowOn.value = 1
		},
	}
}
