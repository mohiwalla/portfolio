import * as THREE from "three"
import { ink } from "./ink"
import { height, PLACES } from "./land"
import { SPRITES } from "./sprites"
import { random } from "./util"

const UNIT = .2
type Cell = [number, number, number, string]

/** Builds only the faces you can see, so a dinosaur costs about as much as a house. */
function voxels(cells: Cell[], tones: Record<string, [number, number, number]>, unit = UNIT) {
	const key = (x: number, y: number, z: number) => ((x + 64) << 16) | ((y + 64) << 8) | (z + 64)
	const filled = new Set<number>()
	for (let i = 0; i < cells.length; i++) { const c = cells[i]; filled.add(key(c[0], c[1], c[2])) }
	const position: number[] = [], normal: number[] = [], tint: number[] = []
	const faces: [number[], number[][]][] = [
		[[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
		[[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
		[[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
	]
	for (const [x, y, z, kind] of cells) for (const [n, corners] of faces) {
		if (filled.has(key(x + n[0], y + n[1], z + n[2]))) continue
		const t = tones[kind]
		for (const i of [0, 1, 2, 0, 2, 3]) {
			const c = corners[i]
			position.push((x + c[0]) * unit, (y + c[1]) * unit, (z + c[2]) * unit)
			normal.push(n[0], n[1], n[2])
			tint.push(t[0], t[1], t[2])
		}
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
	geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
	geometry.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3))
	return geometry
}

const SKIN: Record<string, [number, number, number]> = { "#": [.60, .55, .62], h: [.66, .60, .66], o: [1, .95, .85], a: [.52, .47, .55], b: [.48, .43, .52], f: [.60, .55, .62] }
const GREEN: Record<string, [number, number, number]> = { "#": [.24, .46, .33], l: [.28, .52, .35], r: [.21, .42, .32] }

function rex(rows: string[]) {
	const cells: Cell[] = []
	const tall = rows.length
	rows.forEach((row, j) => [...row].forEach((kind, x) => {
		if (kind === ".") return
		const y = tall - 1 - j
		let from = -2, to = 2
		if (kind === "#") { const w = x < 4 ? 1 : x < 7 || y > 12 ? 2 : 3; from = -w; to = w }
		if (kind === "h") { from = -3; to = 3 }
		if (kind === "a") { for (const z of [-3, 3]) cells.push([x, y, z, kind]); return }
		if (kind === "b") { from = 1; to = 3 }
		if (kind === "f") { from = -3; to = -1 }
		if (kind === "o") { cells.push([x, y, -3, "o"], [x, y, 3, "o"]); from = -2; to = 2; kind = "h" }
		for (let z = from; z <= to; z++) cells.push([x, y, z, kind])
	}))
	return voxels(cells, SKIN)
}

function cactus(rows: string[]) {
	const cells: Cell[] = []
	rows.forEach((row, j) => [...row].forEach((kind, x) => {
		if (kind === ".") return
		const deep = kind === "#" ? 1 : 0
		for (let z = -deep; z <= deep; z++) cells.push([x, rows.length - 1 - j, z, kind])
	}))
	return voxels(cells, GREEN)
}

const GRAVITY = -54, LEAP = 21.2

/** The runner. Autopilot plays until the visitor takes over. */
export function ridge() {
	const { x, z } = PLACES.ridge
	const ground = height(x, z) + .02
	const root = new THREE.Group()
	root.position.set(x, ground, z)
	const material = ink()
	const frames = { idle: rex(SPRITES.idle), run1: rex(SPRITES.run1), run2: rex(SPRITES.run2) }
	const dino = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(frames.idle, material)
	// The sprite faces +x. Turn it so it runs along the ridge, towards +z.
	const body = new THREE.Group()
	dino.position.set(-10 * UNIT, 0, -.5 * UNIT)
	body.add(dino)
	body.rotation.y = -Math.PI / 2
	root.add(body)

	const shapes = [cactus(SPRITES.small), cactus(SPRITES.large)]
	const cacti = Array.from({ length: 6 }, () => {
		const mesh = new THREE.Mesh(shapes[0], material)
		mesh.rotation.y = -Math.PI / 2
		mesh.visible = false
		root.add(mesh)
		return { mesh, z: 0, wide: 1, tall: 1, live: false }
	})

	// Pebbles and tufts that rush past. They carry the sense of speed.
	const next = random(88), count = 90
	const pebble = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), ink({ frag: "float q = steps(level(vW, n, .1), 5.); col = grade(ramp(vec3(.62, .44, .36), q), q, lamps(vW, n));" }), count)
	pebble.frustumCulled = false
	const bits = Array.from({ length: count }, () => ({ z: (next() - .5) * 92, x: (next() - .62) * 3.4, s: .05 + next() ** 3 * .24, y: next() }))
	root.add(pebble)

	const START = -8
	let y = 0, vy = 0, gap = 1.4, ticks = 0, squash = 0, crash = 0, jumpBuffer = 0, fastFall = false
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
	const game = {
		root, body,
		mode: "demo" as "demo" | "play" | "over",
		score: 0, best: 0, speed: 0,
		onjump: null as null | (() => void), oncrash: null as null | (() => void),
		jump(this: { mode: string }) {
			if (game.mode === "over") { if (crash > .35) game.start(); return }
			if (game.mode === "demo") { game.start(); return }
			if (y === 0) { vy = LEAP; jumpBuffer = 0; game.onjump?.() }
			else jumpBuffer = .15
		},
		duck(down: boolean) { fastFall = down },
		start() {
			game.mode = "play"; game.score = 0; y = 0; vy = LEAP; gap = 1.55; crash = 0; jumpBuffer = 0; fastFall = false
			for (const c of cacti) { c.live = false; c.mesh.visible = false }
			game.onjump?.()
		},
		leave() { fastFall = false; if (game.mode !== "demo") { game.best = Math.max(game.best, Math.floor(game.score)); game.mode = "demo" } },
		update(dt: number) {
			const running = game.mode !== "over"
			crash += dt
			if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt)
			const pace = game.mode === "play" ? Math.min(27, 15 + game.score * .016) : 13
			game.speed = running ? pace : 0
			if (running) {
				ticks += dt * pace
				if (game.mode === "play") game.score += dt * pace * .8
				gap -= dt
				if (gap < 0) {
					const c = cacti.find(c => !c.live)
					if (c) {
						const big = next() > .55
						c.mesh.geometry = shapes[big ? 1 : 0]
						c.wide = (big ? 11 : 8) * UNIT; c.tall = (big ? 23 : 17) * UNIT * (big ? .86 : .9)
						c.mesh.scale.setScalar(big ? .78 : .84)
						c.z = 40; c.live = c.mesh.visible = true
					}
					gap = 1.15 + next() * 1.35
				}
				for (const c of cacti) if (c.live) {
					c.z -= pace * dt
					c.mesh.position.set(.1, 0, c.z - c.wide / 2)
					if (c.z < -44) c.live = c.mesh.visible = false
					const ahead = c.z - START
					if (game.mode === "demo" && y === 0 && ahead > 0 && ahead < pace * .3) vy = LEAP
					if (game.mode === "play" && Math.abs(ahead) < c.wide * .26 + .82 && y < c.tall * .64) {
						game.mode = "over"; crash = 0; jumpBuffer = 0; fastFall = false
						game.best = Math.max(game.best, Math.floor(game.score))
						game.oncrash?.()
					}
				}
				vy += GRAVITY * (fastFall && y > 0 ? 2.1 : 1) * dt
				const before = y
				y = Math.max(0, y + vy * dt)
				if (y === 0) {
					if (before > 0) squash = 1
					vy = 0
					if (jumpBuffer > 0 && game.mode === "play") {
						vy = LEAP; jumpBuffer = 0; squash = 0; game.onjump?.()
					}
				}
			}
			squash = Math.max(0, squash - dt * 7)
			dino.geometry = !running || y > 0 ? frames.idle : Math.floor(ticks * .62) % 2 ? frames.run1 : frames.run2
			body.position.set(0, y, START)
			body.scale.set(1 + squash * .1, 1 - squash * .13, 1 + squash * .1)
			body.rotation.z = running ? 0 : .1
			for (let i = 0; i < bits.length; i++) {
				const b = bits[i]
				b.z -= game.speed * dt
				if (b.z < -46) b.z += 92
				p.set(b.x, b.s * .3, b.z); s.set(b.s * 1.3, b.s, b.s * 1.6)
				pebble.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(UP, b.y * 6), s))
			}
			pebble.instanceMatrix.needsUpdate = true
		},
	}
	return game
}
