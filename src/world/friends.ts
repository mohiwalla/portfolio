import * as THREE from "three"
import { ink } from "./ink"
import { glowing, group, Kit } from "./kit"
import { damp, rgb } from "./util"

const SKIN = "#cf8a55", SKIN_DARK = "#a9633d", BEARD = "#2a1d25", COAT = "#f26a2c", COAT_DARK = "#c4451f"
const DENIM = "#3a4a80", WHITE = "#f7f0e2", INK = "#1d1620", STEEL = "#aab3c4"

const at = (object: THREE.Object3D, x: number, y: number, z: number) => { object.position.set(x, y, z); return object }

/** Kamal: shaved head, glasses, beard, headphones, orange puffer. Faces +z. */
export function kamal() {
	const torso = new Kit()
		.ball(1, COAT, { at: [0, .36, -.02], scale: [.37, .19, .31] })
		.ball(1, COAT, { at: [0, .56, -.05], scale: [.385, .175, .315] })
		.ball(1, COAT, { at: [0, .74, -.06], scale: [.37, .165, .295] })
		.ball(1, COAT, { at: [0, .89, -.05], scale: [.31, .13, .25] })
		.tube(.17, .2, .12, COAT_DARK, { at: [0, 1.0, -.02] })
		.box([.035, .62, .02], INK, { at: [0, .64, .262], turn: [-.06, 0, 0] })
		.tube(.11, .12, .16, SKIN_DARK, { at: [0, 1.05, 0] })
		.mesh()

	const face = new Kit()
		.ball(1, SKIN, { at: [0, .27, 0], scale: [.275, .315, .295] }, 22)
		.ball(1, BEARD, { at: [0, .125, .045], scale: [.262, .19, .262] }, 18)
		.ball(1, BEARD, { at: [0, .19, .1], scale: [.2, .075, .205] }, 14)
		.ball(1, SKIN, { at: [0, .165, .285], scale: [.066, .017, .03] }, 8)
		.ball(1, SKIN, { at: [0, .262, .305], scale: [.045, .055, .05] }, 10)
		.ball(.062, SKIN_DARK, { at: [-.275, .25, -.01] }, 9).ball(.062, SKIN_DARK, { at: [.275, .25, -.01] }, 9)
		.box([.1, .022, .03], BEARD, { at: [-.115, .395, .27], turn: [0, 0, .1] })
		.box([.1, .022, .03], BEARD, { at: [.115, .395, .27], turn: [0, 0, -.1] })
	for (const s of [-1, 1]) face
		.ring(.083, .017, INK, { at: [s * .113, .31, .292], turn: [0, s * .22, 0] })
		.box([.2, .018, .018], INK, { at: [s * .255, .325, .17], turn: [0, s * 1.15, 0] })
	face.box([.06, .018, .02], INK, { at: [0, .325, .312] })
		.ring(.335, .03, WHITE, { at: [0, .27, -.03] }, Math.PI)
	for (const s of [-1, 1]) face
		.tube(.135, .135, .09, WHITE, { at: [s * .325, .25, -.03], turn: [0, 0, Math.PI / 2] }, 16)
		.tube(.09, .09, .05, COAT, { at: [s * .375, .25, -.03], turn: [0, 0, Math.PI / 2] }, 14)
	const eyes = new Kit().ball(1, INK, { at: [-.108, 0, 0], scale: [.027, .037, .02] }, 8).ball(1, INK, { at: [.108, 0, 0], scale: [.027, .037, .02] }, 8).mesh()
	at(eyes, 0, .312, .283)
	const head = group(face.mesh(), eyes)
	at(head, 0, 1.08, .02)

	const legs = new Kit()
	for (const s of [-1, 1]) legs
		.limb([s * .17, .2, .04], [s * .27, .5, .58], .165, DENIM, .135)
		.limb([s * .27, .5, .58], [s * .22, .1, .98], .13, DENIM, .1)
		.ball(1, WHITE, { at: [s * .22, .075, 1.1], scale: [.1, .085, .185] }, 12)
		.box([.17, .035, .35], COAT, { at: [s * .22, .018, 1.1] })
	const pack = new Kit()
		.ball(1, "#8d2f3c", { at: [0, .5, -.37], scale: [.29, .36, .19] })
		.ball(1, "#a83d42", { at: [0, .38, -.52], scale: [.2, .19, .1] })

	const arm = (s: number) => {
		const sleeve = new Kit()
			.limb([0, 0, 0], [s * .1, -.33, .2], .13, COAT, .115)
			.limb([s * .1, -.33, .2], [-s * .15, -.32, .5], .108, COAT, .085)
			.tube(.088, .088, .05, COAT_DARK, { at: [-s * .13, -.32, .475], turn: [1.4, 0, s * .6] })
			.ball(1, SKIN, { at: [-s * .185, -.31, .555], scale: [.066, .05, .09] }, 9)
			.mesh()
		return at(sleeve, s * .325, .85, -.02)
	}
	const left = arm(1), right = arm(-1)

	const screen = glowing("#cfe6ff", .5)
	const lid = group(
		new Kit().box([.6, .4, .026], STEEL, { at: [0, .2, 0] }).ball(1, WHITE, { at: [0, .21, .016], scale: [.04, .04, .008] }, 10).mesh(),
		at(new THREE.Mesh(new THREE.PlaneGeometry(.55, .35), screen), 0, .2, -.016),
	)
	lid.children[1].rotation.y = Math.PI
	at(lid, 0, .012, .2).rotation.x = .38
	const laptop = group(new Kit().box([.6, .028, .4], STEEL).box([.5, .008, .2], INK, { at: [0, .017, .03] }).mesh(), lid)
	at(laptop, 0, .625, .62).rotation.x = -.05

	const body = group(torso, head, left, right, pack.mesh())
	const root = group(legs.mesh(), body, laptop)
	let blink = 2, look = 0, nod = 0, wave = 0
	return {
		root, head, screen, laptop,
		greet() { wave = 2.6 },
		update(t: number, dt: number, aim: { x: number; y: number }) {
			blink -= dt
			if (blink < -.13) blink = 2 + Math.random() * 3.4
			eyes.scale.y = blink < 0 ? .12 : 1
			wave = Math.max(0, wave - dt)
			const greeting = wave > 0
			look = damp(look, greeting ? .62 : aim.x * .5, 5, dt)
			nod = damp(nod, greeting ? -.1 : .2 - aim.y * .22, 5, dt)
			// Nods to the music at 84 beats per minute.
			const beat = Math.max(0, Math.sin(t * 8.8)) ** 3
			head.rotation.set(nod + beat * .035, look, Math.sin(t * 4.4) * .02)
			head.position.y = 1.08 - beat * .012
			body.scale.y = 1 + Math.sin(t * 1.7) * .006
			const burst = Math.sin(t * .8) > -.55 && !greeting ? 1 : 0
			left.rotation.x = burst * Math.max(0, Math.sin(t * 17)) * .05
			right.rotation.x = damp(right.rotation.x, greeting ? -1.9 : burst * Math.max(0, Math.sin(t * 19 + 1.7)) * .05, greeting ? 9 : 16, dt)
			right.rotation.z = greeting ? damp(right.rotation.z, -.55 + Math.sin(t * 11) * .2, 14, dt) : damp(right.rotation.z, 0, 9, dt)
		},
	}
}

/** The founder. Sits, watches the pointer, and closes its eyes when petted. */
export function cat() {
	const FUR = "#2b2236", SOFT = "#45354f", PINK = "#c06a72"
	const body = new Kit()
		.ball(1, FUR, { at: [0, .19, -.06], scale: [.215, .21, .25] })
		.ball(1, FUR, { at: [0, .33, .02], scale: [.165, .21, .165] })
		.ball(1, SOFT, { at: [0, .3, .115], scale: [.075, .12, .06] }, 10)
		.ball(1, FUR, { at: [-.13, .1, .02], scale: [.09, .11, .15] }, 10).ball(1, FUR, { at: [.13, .1, .02], scale: [.09, .11, .15] }, 10)
		.limb([-.06, .28, .1], [-.065, .03, .17], .042, FUR).limb([.06, .28, .1], [.065, .03, .17], .042, FUR)
		.ball(1, FUR, { at: [-.065, .025, .195], scale: [.045, .03, .06] }, 8).ball(1, FUR, { at: [.065, .025, .195], scale: [.045, .03, .06] }, 8)
		.ring(.098, .022, COAT, { at: [0, .455, .06], turn: [1.45, 0, 0] })
		.ball(.026, "#ffd25a", { at: [0, .43, .165] }, 8)
		.mesh()
	const skull = new Kit()
		.ball(1, FUR, { at: [0, .08, .02], scale: [.155, .135, .135] }, 16)
		.ball(1, SOFT, { at: [0, .035, .125], scale: [.058, .042, .04] }, 9)
		.ball(1, PINK, { at: [0, .058, .162], scale: [.016, .012, .01] }, 6)
	for (const s of [-1, 1]) skull
		.add(new THREE.ConeGeometry(.062, .13, 4), FUR, { at: [s * .095, .215, 0], turn: [0, .78, -s * .24] })
		.add(new THREE.ConeGeometry(.032, .075, 4), PINK, { at: [s * .092, .2, .028], turn: [.1, .78, -s * .24] })
	const shine = glowing("#ffd84f", .55)
	const eyes = group(...[-1, 1].map(s => {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), shine)
		eye.scale.set(.032, .036, .014)
		return at(eye, s * .064, .1, .142)
	}), new Kit().ball(1, INK, { at: [-.064, .1, .153], scale: [.01, .03, .008] }, 6).ball(1, INK, { at: [.064, .1, .153], scale: [.01, .03, .008] }, 6).mesh())
	const head = group(skull.mesh(), eyes)
	at(head, 0, .5, .05)

	const tailCount = 13
	const tailGeo = new Kit().ball(1, "#ffffff", {}, 8).geometry()
	const tailMesh = new THREE.InstancedMesh(tailGeo, ink(), tailCount)
	tailMesh.frustumCulled = false
	const colFur = rgb(FUR), colSoft = rgb(SOFT), tmpCol = new THREE.Color()
	for (let i = 0; i < tailCount; i++) {
		const c = i > 10 ? colSoft : colFur
		tailMesh.setColorAt(i, tmpCol.setRGB(c.x, c.y, c.z))
	}
	const tailMat = new THREE.Matrix4(), tailPos = new THREE.Vector3(), tailScale = new THREE.Vector3(), tailQuat = new THREE.Quaternion()
	const root = group(body, head, tailMesh)
	head.scale.setScalar(1.28)
	let turn = 0, tilt = 0, shut = 0, blink = 3
	return {
		root, head,
		pet() { shut = 2.4 },
		update(t: number, dt: number, aim: { x: number; y: number }) {
			shut = Math.max(0, shut - dt)
			blink -= dt
			if (blink < -.14) blink = 2.5 + Math.random() * 4
			const content = shut > 0
			eyes.scale.y = content ? .14 : blink < 0 ? .1 : 1
			eyes.position.y = content ? .09 : 0
			turn = damp(turn, content ? Math.sin(t * 2.5) * .14 : aim.x * 1.05, 6, dt)
			tilt = damp(tilt, content ? -.3 : -aim.y * .4, 6, dt)
			head.rotation.set(tilt, turn, content ? Math.sin(t * 2) * .13 : Math.sin(t * .7) * .04)
			const freq = content ? 4 : 1.5
			for (let i = 0; i < tailCount; i++) {
				const k = i / 12
				const sway = Math.sin(t * freq - k * 2.1) * k
				const r = .056 - i * .0014
				tailPos.set(-.16 - k * .34 + sway * .05, .05 + k * k * .34, -.2 - k * .1 + sway * .16)
				tailScale.setScalar(r)
				tailMesh.setMatrixAt(i, tailMat.compose(tailPos, tailQuat, tailScale))
			}
			tailMesh.instanceMatrix.needsUpdate = true
		},
	}
}
