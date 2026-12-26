import * as THREE from "three"
import { ink, LAMPS, shared } from "./ink"
import { glowing, group, Kit } from "./kit"
import { clamp, damp, lerp, rgb, smooth } from "./util"
import { LEAVES } from "./trees"

const CREAM = "#ecdcb8", SAND = "#cdb78d", TAN = "#a58d6c", DARK = "#332834", WOOD = "#8a5138"
const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o }
const srgb = (hex: string, out = new THREE.Color()) => { const v = rgb(hex); return out.setRGB(v.x, v.y, v.z) }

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

/** Builds a gently arched, folded botanical leaf + stem geometry oriented from (0,0,0) upward. */
function sculptedLeaf(stemH: number, bladeLen: number, bladeW: number, arch: number) {
	const kit = new Kit()
	kit.limb([0, 0, 0], [0, stemH, 0], .019, "#ffffff")
	const segs = 6
	const pos: number[] = []
	const norm: number[] = []
	const tint: number[] = []
	const pushTri = (a: number[], b: number[], c: number[]) => {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
		const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
		const nl = Math.hypot(nx, ny, nz) || 1
		nx /= nl; ny /= nl; nz /= nl
		pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
		norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
		tint.push(1, 1, 1, 1, 1, 1, 1, 1, 1)
	}
	const ring = (t: number) => {
		const w = Math.sin(Math.pow(t, .72) * Math.PI) * bladeW
		const y = stemH + t * bladeLen * (1 - arch * .28 * t)
		const z = arch * t * t * bladeLen * .55
		const fold = w * .18
		return {
			left: [-w, y + fold * .2, z + fold],
			mid: [0, y, z],
			right: [w, y + fold * .2, z + fold],
		}
	}
	let prev = ring(0)
	for (let i = 1; i <= segs; i++) {
		const cur = ring(i / segs)
		if (i === 1) {
			pushTri(prev.mid, cur.left, cur.mid)
			pushTri(prev.mid, cur.mid, cur.right)
		} else if (i === segs) {
			pushTri(prev.left, cur.mid, prev.mid)
			pushTri(prev.mid, cur.mid, prev.right)
		} else {
			pushTri(prev.left, cur.left, cur.mid)
			pushTri(prev.left, cur.mid, prev.mid)
			pushTri(prev.mid, cur.mid, cur.right)
			pushTri(prev.mid, cur.right, prev.right)
		}
		prev = cur
	}
	const g = new THREE.BufferGeometry()
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
	g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3))
	g.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3))
	kit.add(g, "#ffffff")
	return kit.geometry()
}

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

	// Keyboard — all 62 keycaps instanced into 2 draw calls (bases + tops).
	const board = put(new THREE.Group(), 0, .07, 2)
	board.rotation.x = .09
	const span = 15.6, unit = .232
	const base = new Kit().box([span * unit + .34, .2, 1.5], SAND, { at: [0, 0, 0] }).box([span * unit + .34, .06, .1], CREAM, { at: [0, .11, -.72] })
	board.add(base.mesh(lit))

	type KeyInfo = { idx: number; code: string; x: number; z: number; wide: number; down: number; y: number }
	const keyList: KeyInfo[] = []
	const keys = new Map<string, KeyInfo>()
	ROWS.forEach((row, j) => {
		const total = row.reduce((sum, [, w]) => sum + w, 0)
		let x = -span * unit / 2
		const stretch = span / total
		for (const [code, w] of row) {
			const wide = w * stretch * unit
			const info: KeyInfo = { idx: keyList.length, code, x: x + wide / 2, z: -.53 + j * .265, wide, down: 0, y: .17 }
			keyList.push(info)
			keys.set(code, info)
			x += wide
		}
	})
	const unitCube = new Kit().box([1, 1, 1], "#ffffff").geometry()
	const capBases = new THREE.InstancedMesh(unitCube, lit, keyList.length)
	const capTops = new THREE.InstancedMesh(unitCube, lit, keyList.length)
	const tmpMat = new THREE.Matrix4(), tmpPos = new THREE.Vector3(), tmpScale = new THREE.Vector3(), tmpQuat = new THREE.Quaternion(), tmpCol = new THREE.Color()
	// Keys only ever move straight down. They need a rotation nothing else writes to.
	const upright = new THREE.Quaternion()
	const writeKey = (k: KeyInfo) => {
		capBases.setMatrixAt(k.idx, tmpMat.compose(tmpPos.set(k.x, k.y, k.z), upright, tmpScale.set(k.wide - .035, .15, .225)))
		capTops.setMatrixAt(k.idx, tmpMat.compose(tmpPos.set(k.x, k.y + .085, k.z - .012), upright, tmpScale.set(k.wide - .075, .03, .17)))
	}
	ROWS.forEach((row, r) => {
		const total = row.reduce((sum, [, w]) => sum + w, 0)
		const stretch = span / total
		let offset = 0
		for (let i = 0; i < r; i++) offset += ROWS[i].length
		row.forEach(([code, w], c) => {
			const k = keyList[offset + c]
			const accent = code === "Escape" || code === "Enter"
			const mod = w * stretch > 1.05 && code !== "Space"
			capBases.setColorAt(k.idx, srgb(accent ? "#f26a2c" : mod ? TAN : "#fbf0d4", tmpCol))
			capTops.setColorAt(k.idx, srgb(accent ? "#ff8a4c" : "#fffaea", tmpCol))
			writeKey(k)
		})
	})
	capBases.instanceMatrix.needsUpdate = true
	capTops.instanceMatrix.needsUpdate = true
	capBases.computeBoundingSphere()
	capTops.computeBoundingSphere()
	board.add(capBases, capTops)

	const mouse = put(group(new Kit().ball(1, CREAM, { scale: [.2, .13, .3] }, 16).box([.015, .05, .22], TAN, { at: [0, .115, -.13] }).box([.04, .05, .08], DARK, { at: [0, .125, -.14] }).mesh(lit)), 2.55, .1, 2)
	const pad = new Kit().box([1.7, .03, 1.45], "#5c3350", { at: [2.62, .02, 1.95] }).mesh(lit)

	// Potted plant: soil sits cleanly recessed inside a thick terracotta rim, with sculpted arched leaves.
	const plant = put(new THREE.Group(), -3.15, 0, .9)
	plant.add(
		new Kit()
			.tube(.46, .34, .68, "#e0692f", { at: [0, .34, 0] }, 16)
			.tube(.51, .49, .14, "#f08a4c", { at: [0, .68, 0] }, 16)
			.tube(.43, .43, .02, "#3a2530", { at: [0, .752, 0] }, 16)
			.ring(.465, .058, "#f08a4c", { at: [0, .785, 0], turn: [Math.PI / 2, 0, 0] })
			.mesh(lit),
	)
	const leafGeo = sculptedLeaf(.24, .76, .2, .45)
	const leafMat = ink({ side: THREE.DoubleSide })
	const leafCount = 13
	const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount)
	leafMesh.frustumCulled = false
	const leafPalette = [...LEAVES.lime.slice(1), LEAVES.oak[2], LEAVES.oak[3]]
	const leaves = Array.from({ length: leafCount }, (_, i) => {
		const inner = i < 5
		const yaw = i * 2.39996 + (inner ? .3 : 0)
		const rest = inner ? .18 + (i % 3) * .09 : .46 + (i % 4) * .12
		const scale = inner ? .78 + (i % 3) * .1 : .95 + (i % 3) * .13
		const rad = inner ? .06 : .14
		leafMesh.setColorAt(i, srgb(leafPalette[i % leafPalette.length], tmpCol))
		return { yaw, rest, scale, ox: Math.sin(yaw) * rad, oz: Math.cos(yaw) * rad, bend: 0, speed: 0 }
	})
	const leafEuler = new THREE.Euler(0, 0, 0, "YXZ")
	const writeLeaves = () => {
		for (let i = 0; i < leafCount; i++) {
			const l = leaves[i]
			leafEuler.set(l.rest + l.bend, l.yaw, Math.sin(l.yaw * 2) * .06)
			tmpQuat.setFromEuler(leafEuler)
			leafMesh.setMatrixAt(i, tmpMat.compose(tmpPos.set(l.ox, .74, l.oz), tmpQuat, tmpScale.setScalar(l.scale)))
		}
		leafMesh.instanceMatrix.needsUpdate = true
	}
	writeLeaves()
	// Invisible generous hit cylinder around the foliage for smooth rustling.
	const plantHit = put(new THREE.Mesh(new THREE.CylinderGeometry(.65, .45, 1.5, 8), new THREE.MeshBasicMaterial({ visible: false })), 0, .95, 0)
	plant.add(leafMesh, plantHit)

	// The cat, asleep where it's warm. Reacts unmistakably on every click.
	const FUR = "#2b2236", SOFT = "#4a3956", PINK = "#d98f96"
	const nap = put(new THREE.Group(), .55, cy + 1.75, -.35)
	const loaf = new Kit().ball(1, FUR, { at: [.1, .24, 0], scale: [.72, .3, .37] }, 20).ball(1, SOFT, { at: [.1, .13, .16], scale: [.6, .17, .25] }, 14).mesh(lit)
	// Pivot head around its neck base so lifting/tilting looks natural.
	const doze = new Kit()
		.ball(1, FUR, { at: [0, .06, .04], scale: [.25, .21, .23] }, 16)
		.ball(1, SOFT, { at: [-.08, -.01, .21], scale: [.09, .06, .06] }, 9)
		.ball(1, PINK, { at: [-.08, .01, .265], scale: [.024, .016, .014] }, 6)
	for (const s of [-1, 1]) doze
		.add(new THREE.ConeGeometry(.085, .18, 4), FUR, { at: [s * .13, .27, .02], turn: [0, .78, -s * .2] })
		.add(new THREE.ConeGeometry(.04, .09, 4), PINK, { at: [s * .13, .25, .055], turn: [.1, .78, -s * .2] })
		.box([.08, .02, .02], "#ffd8a6", { at: [-.04 + s * .085, .07, .255], turn: [0, 0, s * .2] })
	const dozing = put(doze.mesh(lit), -.62, .16, .1)
	const paws = new Kit().ball(1, FUR, { at: [-.5, .06, .36], scale: [.14, .07, .1] }, 9).ball(1, FUR, { at: [-.28, .06, .4], scale: [.14, .07, .1] }, 9).ring(.2, .03, "#f26a2c", { at: [-.42, .2, .08], turn: [0, 1.35, 0] }).mesh(lit)

	const tailCount = 12
	const tailGeo = new Kit().ball(1, "#ffffff", {}, 8).geometry()
	const tailMesh = new THREE.InstancedMesh(tailGeo, lit, tailCount)
	tailMesh.frustumCulled = false
	for (let i = 0; i < tailCount; i++) tailMesh.setColorAt(i, srgb(i > 9 ? SOFT : FUR, tmpCol))
	const tailQuat = new THREE.Quaternion()
	nap.add(loaf, dozing, paws, tailMesh)

	// Desk lamp (clickable to toggle on/off).
	const lampBody = new Kit()
		.tube(.42, .46, .1, "#c4451f", { at: [3.95, .05, -.7] }, 18)
		.limb([3.95, .1, -.7], [4.45, 1.75, -.9], .05, DARK)
		.limb([4.45, 1.75, -.9], [3.55, 2.75, -.6], .05, DARK)
		.tube(.13, .44, .52, "#f26a2c", { at: [3.4, 2.62, -.52], turn: [.2, 0, -.62] }, 18)
		.mesh(lit)
	const bulbMat = glowing("#ffe2a0", 1)
	const bulb = put(new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8), bulbMat), 3.27, 2.43, -.47)
	const lamp = group(lampBody, bulb)

	// Coffee mug (positioned cleanly left of keyboard), photo, and books.
	const things = new Kit()
		.tube(.2, .18, .42, "#f7f0e2", { at: [-2.52, .21, 2.15] }, 14).ring(.13, .032, "#f7f0e2", { at: [-2.74, .22, 2.15] })
		.tube(.17, .17, .02, "#4a2a22", { at: [-2.52, .41, 2.15] }, 14)
		.box([1.6, 1.94, .05], "#fff8e8", { at: [-3.7, 3.65, -3.1], turn: [0, 0, .06] }).box([.36, .12, .03], "#ffb35a", { at: [-3.76, 4.63, -3.05], turn: [0, 0, -.1] })
		.box([1.3, .16, .9], "#5a7fa8", { at: [-4.4, .08, -1] }).box([1.2, .16, .84], "#e0a03c", { at: [-4.36, .24, -1], turn: [0, .13, 0] }).box([1.22, .13, .86], "#a33d4b", { at: [-4.42, .385, -1.02], turn: [0, -.07, 0] })
		.mesh(lit)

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
	scene.add(housing, power, glass, board, mouse, pad, plant, nap, lamp, things, print)
	scene.traverse(o => { o.matrixWorldAutoUpdate = true })

	const camera = new THREE.PerspectiveCamera(34, 1, .05, 80)
	const eye = new THREE.Vector3(), look = new THREE.Vector3()
	const restTall = new THREE.Vector3(.05, 3.5, 13.8), restWide = new THREE.Vector3(-1.1, 3.6, 11.5)
	const targetTall = new THREE.Vector3(.1, 1.2, 0), targetWide = new THREE.Vector3(-1.1, 1.95, 0)
	const start = glass.position
	const pointer = { x: 0, y: 0 }
	let purr = 0, petKick = 0, breeze = 0, on = true, lampOn = true, lampGlow = 1, tilt = 0
	const memory = {
		lit: new THREE.Vector3(), shade: new THREE.Vector3(), light: new THREE.Vector3(), night: 0, lampCount: LAMPS,
		lamps: Array.from({ length: LAMPS }, () => new THREE.Vector4()),
		colors: Array.from({ length: LAMPS }, () => new THREE.Vector3()),
	}
	const spill = new THREE.Vector3()

	return {
		scene, camera, capBases, glass, uniforms, mouse, nap, power, lamp, plant,
		keyCode(instanceId: number) { return keyList[instanceId]?.code },
		get on() { return on },
		get lampOn() { return lampOn },
		toggle() { on = !on },
		toggleLamp() { lampOn = !lampOn; return lampOn },
		pet() { purr = 2.8; petKick = 1 },
		press(code: string) { const key = keys.get(code); if (key) key.down = 1; return Boolean(key) },
		release(code: string) { const key = keys.get(code); if (key) key.down = 0 },
		releaseAll() { for (const key of keyList) key.down = 0 },
		rustle(amount: number) { breeze = Math.min(1, breeze + amount * .7) },
		/** pull: 0 is inside the picture, 1 is the whole desk. */
		update(t: number, dt: number, pull: number, aspect: number, aim: { x: number; y: number }) {
			const ax = clamp(aim.x, -1, 1), ay = clamp(aim.y, -1, 1)
			pointer.x = damp(pointer.x, ax, 4, dt); pointer.y = damp(pointer.y, ay, 4, dt)
			camera.aspect = aspect
			const half = Math.tan(camera.fov * Math.PI / 360)
			// Close enough that the glass covers the window on its tighter side.
			const cover = Math.min(GLASS.h / 2 / half, GLASS.w / 2 / half / aspect)
			const tall = aspect < 1
			const ease = pull * pull * (3 - 2 * pull)
			const rest = tall ? restTall : restWide
			const target = tall ? targetTall : targetWide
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
			lampGlow = damp(lampGlow, lampOn ? 1 : 0, 14, dt)
			bulbMat.power.value = lampGlow

			let keyDirty = false
			for (let i = 0; i < keyList.length; i++) {
				const key = keyList[i]
				const want = .17 - key.down * .085
				if (Math.abs(key.y - want) > .0004) {
					key.y = damp(key.y, want, key.down ? 60 : 20, dt)
					// Land exactly, or a key rests a hair above its neighbours.
					if (Math.abs(key.y - want) <= .0004) key.y = want
					writeKey(key)
					keyDirty = true
				}
			}
			if (keyDirty) {
				capBases.instanceMatrix.needsUpdate = true
				capTops.instanceMatrix.needsUpdate = true
			}

			power.position.z = damp(power.position.z, on ? .66 : .61, 18, dt)
			mouse.position.x = damp(mouse.position.x, 2.62 + ax * .46, 11, dt)
			mouse.position.z = damp(mouse.position.z, 1.95 + ay * .32, 11, dt)
			tilt = damp(tilt, ax * .16, 8, dt)
			mouse.rotation.y = -tilt

			purr = Math.max(0, purr - dt)
			petKick = damp(petKick, 0, 7, dt)
			const awake = smooth(0, .5, purr)
			const breath = Math.sin(t * (purr > 0 ? 7.5 : 1.55)) * (purr > 0 ? .045 : .03)
			loaf.scale.set(1 + petKick * .05, 1 + breath + awake * .09 + petKick * .09, 1 + awake * .03)
			dozing.position.y = damp(dozing.position.y, .16 + awake * .11 + petKick * .07, 10, dt)
			dozing.rotation.set(
				damp(dozing.rotation.x, -awake * .26 - petKick * .16, 9, dt),
				damp(dozing.rotation.y, awake * Math.sin(t * 3.4) * .22, 8, dt),
				damp(dozing.rotation.z, awake * (.24 + Math.sin(t * 4.8) * .12) + (1 - awake) * Math.sin(t * .5) * .012, 8, dt),
			)
			const tailFreq = purr > 0 ? 5.2 : 1.1
			const tailAmp = purr > 0 ? .28 : .14
			for (let i = 0; i < tailCount; i++) {
				const k = i / 11
				const sway = Math.sin(t * tailFreq - k * 2.4) * k * tailAmp
				const r = .075 - i * .002
				tmpPos.set(.78 + Math.sin(k * 1.5) * .34 + awake * k * .08, .18 - k * k * (.95 - awake * .24), .2 + k * .26 + sway)
				tailMesh.setMatrixAt(i, tmpMat.compose(tmpPos, tailQuat, tmpScale.setScalar(r)))
			}
			tailMesh.instanceMatrix.needsUpdate = true

			breeze = damp(breeze, 0, 1.8, dt)
			for (let i = 0; i < leafCount; i++) {
				const l = leaves[i]
				const targetBend = Math.sin(t * 1.2 + i * 1.1) * .022 + breeze * Math.sin(t * 3.6 + i * 1.7) * .16
				l.speed += (targetBend - l.bend) * dt * 22
				l.speed *= Math.exp(-dt * 5.5)
				l.bend += l.speed * dt
			}
			writeLeaves()
		},
		/** The room has its own light. Swap it in for one render, then hand the valley's back. */
		enter() {
			memory.lit.copy(shared.uLit.value); memory.shade.copy(shared.uShade.value); memory.light.copy(shared.uLight.value)
			memory.night = shared.uNight.value; memory.lampCount = shared.uLampCount.value
			for (let i = 0; i < LAMPS; i++) {
				memory.lamps[i].copy(shared.uLampPos.value[i])
				memory.colors[i].copy(shared.uLampCol.value[i])
			}
			spill.copy(memory.lit).multiplyScalar(uniforms.uPower.value * lerp(.95, .5, uniforms.uType.value))
			const dim = lerp(.62, 1, lampGlow)
			shared.uLit.value.set(.74 * dim, .6 * dim, .68 * dim); shared.uShade.value.set(.5 * dim, .38 * dim, .54 * dim)
			shared.uLight.value.set(.5, .75, .55).normalize(); shared.uNight.value = 0; shared.uShadowOn.value = 2
			let active = 0
			if (lampGlow > .005) {
				shared.uLampPos.value[active].set(3.1, 2.1, .1, 6.4)
				shared.uLampCol.value[active].set(1.05 * lampGlow, .66 * lampGlow, .3 * lampGlow)
				active++
			}
			if (uniforms.uPower.value > .005) {
				shared.uLampPos.value[active].set(0, 2.2, 2.6, 5)
				shared.uLampCol.value[active].copy(spill).multiplyScalar(.62)
				active++
			}
			shared.uLampCount.value = active
			shared.uEye.value.copy(camera.position)
			shared.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0)
		},
		exit() {
			shared.uLit.value.copy(memory.lit); shared.uShade.value.copy(memory.shade); shared.uLight.value.copy(memory.light)
			shared.uNight.value = memory.night; shared.uLampCount.value = memory.lampCount
			for (let i = 0; i < LAMPS; i++) {
				shared.uLampPos.value[i].copy(memory.lamps[i])
				shared.uLampCol.value[i].copy(memory.colors[i])
			}
			shared.uShadowOn.value = 1
		},
	}
}
