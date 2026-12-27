import * as THREE from "three"
import { ink, shared } from "./ink"
import { lane } from "./lane"
import { height, PLACES } from "./land"
import { SPRITES } from "./sprites"
import { damp, random } from "./util"

const UNIT = .2
type Cell = [number, number, number, string]
type Tones = Record<string, [number, number, number]>

/** Builds only the faces you can see, so a dinosaur costs about as much as a house. */
function voxels(cells: Cell[], tones: Tones, unit = UNIT) {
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

const SKIN: Tones = { "#": [.84, .79, .78], h: [.92, .87, .84], o: [.13, .09, .14], a: [.72, .66, .68], b: [.66, .60, .63], f: [.84, .79, .78] }
const GREEN: Tones = { "#": [.43, .69, .34], l: [.50, .76, .38], r: [.36, .60, .32] }
/** Teal, because everything behind them is orange. */
const FEATHER: Tones = { "#": [.32, .76, .78], h: [.46, .88, .86], w: [.22, .60, .68] }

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

function flat(rows: string[], tones: Tones, spread: (kind: string) => number[]) {
	const cells: Cell[] = []
	rows.forEach((row, j) => [...row].forEach((kind, x) => {
		if (kind !== ".") for (const z of spread(kind)) cells.push([x, rows.length - 1 - j, z, kind])
	}))
	return voxels(cells, tones)
}

const GRAVITY = -54, LEAP = 21.2
/** Where the dinosaur stands along the ridge. The land moves; it doesn't. */
const START = -8
/** Seconds between leaving the ground and the top of a jump. */
const RISE = LEAP / -GRAVITY

type Box = [z0: number, z1: number, y0: number, y1: number]
/** Hit boxes are smaller than the drawing on purpose. Near misses should feel lucky, not unfair. */
const STANDING: Box[] = [[-1.3, .7, .3, 2.7], [.2, 1.8, 2.7, 4.2]]
const DUCKING: Box[] = [[-1.4, 3.1, .3, 2.3]]

type Kind = { shapes: THREE.BufferGeometry[]; width: number; scale: number; lift: number; boxes: Box[]; duck: boolean; speed: number }

/** The runner. Autopilot plays until the visitor takes over. */
export function ridge() {
	const { x, z } = PLACES.ridge
	const ground = height(x, z) + .02
	const root = new THREE.Group()
	root.position.set(x, ground, z)
	const country = lane()

	// The sunset is behind everything here, so the players carry their own light. Otherwise they are black on black.
	const material = ink({
		frag: /* glsl */ `
		// One flat tone per side of a voxel: light on top, mid towards us, dark behind. No dithering across a face.
		float q = n.y > .5 ? 1. : n.x < -.5 ? .75 : n.z < -.5 ? .5 : .25;
		col = ramp(vC, q) * mix(vec3(.92, .84, .92), vec3(1.08, 1., .92), q) * (1. - uNight * .16);`,
	})
	const frames = { idle: rex(SPRITES.idle), run1: rex(SPRITES.run1), run2: rex(SPRITES.run2), duck1: rex(SPRITES.duck1), duck2: rex(SPRITES.duck2) }
	const dino = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(frames.idle, material)
	// The sprite faces +x. Turn it so it runs along the ridge, towards +z.
	const body = new THREE.Group()
	dino.position.set(-10 * UNIT, 0, -.5 * UNIT)
	body.add(dino)
	body.rotation.y = -Math.PI / 2
	root.add(body)

	const thin = (kind: string) => kind === "#" ? [-1, 0, 1] : [0]
	const wing = (kind: string) => kind === "w" ? [-3, -2, 2, 3] : [-1, 0, 1]
	const small = flat(SPRITES.small, GREEN, thin), large = flat(SPRITES.large, GREEN, thin)
	const flying = [flat(SPRITES.bird1, FEATHER, wing), flat(SPRITES.bird2, FEATHER, wing)]
	const kinds: Record<"small" | "large" | "low" | "high", Kind> = {
		small: { shapes: [small], width: 8, scale: .84, lift: 0, boxes: [[-.45, .45, 0, 2.5]], duck: false, speed: 1 },
		large: { shapes: [large], width: 12, scale: .78, lift: 0, boxes: [[-.6, .6, 0, 3.1]], duck: false, speed: 1 },
		// Too low to run under. Jump it.
		low: { shapes: flying, width: 21, scale: 1, lift: .1, boxes: [[-1.7, 1.3, 1, 2.1]], duck: false, speed: 1.12 },
		// Head height, and the wings reach too high to jump. Duck.
		high: { shapes: flying, width: 21, scale: 1, lift: 2.55, boxes: [[-1.7, 1.3, 1, 2.6]], duck: true, speed: 1.12 },
	}
	const crowd = Array.from({ length: 7 }, () => {
		const mesh = new THREE.Mesh(small, material)
		mesh.rotation.y = -Math.PI / 2
		mesh.visible = false
		root.add(mesh)
		return { mesh, z: 0, kind: kinds.small, live: false }
	})

	// Pebbles and rocks that rush past, on the path and down the near slope.
	const next = random(88), count = 130
	const pebble = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), ink({ frag: "float q = steps(level(vW, n, .1) + .12, 5.); col = grade(ramp(vec3(.60, .49, .50), q), q, lamps(vW, n));" }), count)
	pebble.frustumCulled = false
	const bits = Array.from({ length: count }, (_, i) => {
		const slope = i > 104
		const bx = slope ? -2.6 - next() * 7 : (next() - .62) * 3.4
		return { z: (next() - .5) * 92, x: bx, y: slope ? height(x + bx, z) - ground : 0, s: slope ? .1 + next() ** 2 * .3 : .05 + next() ** 3 * .24, turn: next() * 6 }
	})
	root.add(pebble)

	// Dust kicked up by feet and landings.
	const dust = Array.from({ length: 22 }, () => ({ x: 0, y: 0, z: 0, vy: 0, vz: 0, age: 9, s: 0 }))
	const cloud = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ink({ cast: false, frag: "col = vec3(.93, .72, .52) * (.8 + .2 * n.y); line = 0.;" }), dust.length)
	cloud.frustumCulled = false
	root.add(cloud)
	let puff = 0
	const kick = (amount: number, force: number) => {
		for (let i = 0; i < amount; i++) {
			const d = dust[puff++ % dust.length]
			d.x = (Math.random() - .5) * .9; d.y = .1; d.z = START - .4 + (Math.random() - .5) * 1.4
			d.vy = 1.2 + Math.random() * force; d.vz = -2 - Math.random() * 4; d.age = 0; d.s = .1 + Math.random() * .16
		}
	}

	let y = 0, vy = 0, gap = 1.4, ticks = 0, foot = 0, squash = 0, crash = 0, jumpBuffer = 0, held = false, ducking = false, since = 0
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

	const touching = (c: typeof crowd[number]) => {
		const middle = c.z - START
		for (const a of ducking && y === 0 ? DUCKING : STANDING) for (const b of c.kind.boxes)
			if (a[1] > middle + b[0] && a[0] < middle + b[1] && y + a[3] > c.kind.lift + b[2] && y + a[2] < c.kind.lift + b[3]) return true
		return false
	}
	const spawn = () => {
		const c = crowd.find(c => !c.live)
		if (!c) return
		// Meet a bird early, so ducking comes up in the first run.
		const birds = game.mode === "demo" ? ticks > 60 : game.score > 35
		const bird = birds && (since >= 3 || next() < .34)
		since = bird ? 0 : since + 1
		c.kind = bird ? (next() < .7 ? kinds.high : kinds.low) : next() > .55 ? kinds.large : kinds.small
		c.mesh.geometry = c.kind.shapes[0]
		c.mesh.scale.setScalar(c.kind.scale)
		c.z = 44
		c.live = c.mesh.visible = true
	}

	const game = {
		root, body, country: country.root,
		mode: "demo" as "demo" | "play" | "over",
		score: 0, best: 0, speed: 0, run: 0, shake: 0,
		/** Upright screens see less of what's coming, so the run is slower there. */
		narrow: false,
		/** The land only starts to move once we arrive. From anywhere else it is an ordinary hillside. */
		awake: 1,
		get ducking() { return ducking },
		onjump: null as null | (() => void), oncrash: null as null | (() => void), onpoint: null as null | (() => void),
		jump() {
			if (game.mode === "over") { if (crash > .35) game.start(); return }
			if (game.mode === "demo") { game.start(); return }
			if (y === 0) { vy = LEAP; jumpBuffer = 0; kick(5, 2); game.onjump?.() }
			else jumpBuffer = .15
		},
		/** Hold to duck. In the air it pulls the jump down instead. */
		duck(down: boolean) { held = down },
		start() {
			game.mode = "play"; game.score = 0; y = 0; vy = LEAP; gap = 1.4; crash = 0; jumpBuffer = 0; held = false; since = 1
			for (const c of crowd) { c.live = false; c.mesh.visible = false }
			kick(6, 2)
			game.onjump?.()
		},
		leave() { held = false; if (game.mode !== "demo") { game.best = Math.max(game.best, Math.floor(game.score)); game.mode = "demo" } },
		update(dt: number) {
			if (game.mode === "demo") dt *= game.awake
			const running = game.mode !== "over", playing = game.mode === "play"
			crash += dt
			jumpBuffer = Math.max(0, jumpBuffer - dt)
			game.shake = Math.max(0, game.shake - dt * 3.4)
			const pace = (playing ? Math.min(37, 20 + game.score * .022) : 18) * (game.narrow ? .84 : 1)
			// Ease to a stop after a crash instead of freezing the whole landscape.
			game.speed = running ? damp(game.speed, pace, 5, dt) : damp(game.speed, 0, 9, dt)
			const moved = game.speed * dt
			game.run += moved
			shared.uRun.value = game.run
			country.move(game.run)

			let auto = false
			if (running) {
				ticks += moved
				if (playing) {
					const before = Math.floor(game.score / 100)
					game.score += dt * pace * .55
					if (Math.floor(game.score / 100) > before) game.onpoint?.()
				}
				gap -= dt
				if (gap < 0) { spawn(); gap = 1.02 + next() * 1.15 - Math.min(.2, game.score * .0002) }
				for (const c of crowd) if (c.live) {
					c.z -= moved * c.kind.speed
					if (c.z < -46) { c.live = c.mesh.visible = false; continue }
					const ahead = c.z - START, lead = pace * c.kind.speed
					if (!playing) {
						if (c.kind.duck) auto ||= ahead > -3.4 && ahead < lead * .22 + 2
						else if (y === 0 && ahead > 0 && ahead < lead * (RISE - .02)) { vy = LEAP; kick(4, 2) }
					} else if (touching(c)) {
						game.mode = "over"; crash = 0; jumpBuffer = 0; held = false; game.shake = 1
						game.best = Math.max(game.best, Math.floor(game.score))
						kick(12, 5)
						game.oncrash?.()
						break
					}
				}
				const down = playing ? held : auto
				vy += GRAVITY * (down && y > 0 ? 2.6 : 1) * dt
				const before = y
				y = Math.max(0, y + vy * dt)
				if (y === 0) {
					if (before > 0) { squash = 1; kick(7, 2.4) }
					vy = 0
					if (jumpBuffer > 0 && playing && !down) { vy = LEAP; jumpBuffer = 0; squash = 0; game.onjump?.() }
				}
				ducking = down
			}
			for (const c of crowd) if (c.live) {
				const { shapes, width, scale, lift } = c.kind
				if (shapes.length > 1) c.mesh.geometry = shapes[Math.floor(crash * 7 + c.z * .02 + 99) % 2]
				c.mesh.position.set(.1, lift, c.z - width * UNIT * scale / 2)
			}
			squash = Math.max(0, squash - dt * 7)
			const stride = Math.floor(ticks * .5) % 2
			if (running && dt > 0 && y === 0 && stride !== foot) { foot = stride; kick(1, 1) }
			const low = ducking && y === 0
			dino.geometry = low ? (stride ? frames.duck1 : frames.duck2) : !running || y > 0 || (game.mode === "demo" && game.awake < .02) ? frames.idle : stride ? frames.run1 : frames.run2
			body.position.set(0, y, START)
			body.scale.set(1 + squash * .1, 1 - squash * .13, 1 + squash * .1)
			body.rotation.z = running ? 0 : .1
			for (let i = 0; i < bits.length; i++) {
				const b = bits[i]
				b.z -= moved
				if (b.z < -46) b.z += 92
				p.set(b.x, b.y + b.s * .3, b.z); s.set(b.s * 1.3, b.s, b.s * 1.6)
				pebble.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(UP, b.turn), s))
			}
			pebble.instanceMatrix.needsUpdate = true
			q.identity()
			dust.forEach((d, i) => {
				d.age += dt
				d.vy -= dt * 7
				d.y = Math.max(.05, d.y + d.vy * dt); d.z += (d.vz - game.speed * .55) * dt
				cloud.setMatrixAt(i, m.compose(p.set(d.x, d.y, d.z), q, s.setScalar(Math.max(0, d.s * (1 - d.age / .5)))))
			})
			cloud.instanceMatrix.needsUpdate = true
		},
	}
	return game
}
