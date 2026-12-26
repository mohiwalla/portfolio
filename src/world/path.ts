import * as THREE from "three"
import { direction } from "./stars"
import { clamp, lerp, smooth } from "./util"

type V3 = [number, number, number]
type Shot = {
	eye: V3
	aim: V3
	fov: number
	/** Where the aim point lands on screen, -1 to 1. Leaves room for the words. */
	at: [number, number]
	light: V3
	/** Hour of day, and the hour used once the visitor has set the sun. */
	day: number
	dark: number
	/** Mist behind the copy: side (-1 left, 1 right, 0 bottom), strength, reach. */
	mist: [number, number, number]
	sun?: number
	rays?: number
	fog?: number
	tall: { eye?: V3; aim?: V3; fov: number; at: [number, number]; mist: [number, number, number] }
	/** Waypoints on the way to the next stop. */
	via?: { eye: V3; aim: V3 }[]
}

const up = direction(7, 23.5).multiplyScalar(60)
const camp: V3 = [39.5, 3.2, -57]

export const SHOTS: Shot[] = [
	{
		eye: [-1.5, 12.1, 14.8], aim: [-.1, 12.75, -5], fov: 32, at: [0, 0], light: [-.55, .62, .5], day: 8.6, dark: -2.3, mist: [-1, 0, .5],
		tall: { eye: [.4, 12.3, 17], aim: [2.9, 11.2, -.2], fov: 40, at: [-.02, .36], mist: [0, .97, .6] },
		via: [{ eye: [-13, 12, -8], aim: [-36, 6, -84] }, { eye: [-30, 5.5, -62], aim: [-50, 9, -146] }],
	},
	{
		eye: [-38, 9.2, -109], aim: [-51, 10.6, -150], fov: 38, at: [-.34, .02], light: [-.6, .62, .5], day: 10.6, dark: -2.1, mist: [1, .95, .6],
		tall: { eye: [-42, 10, -100], fov: 50, at: [0, .5], mist: [0, .97, .76] },
		via: [{ eye: [-31, 3.4, -104], aim: [2, 6, -108] }],
	},
	{
		eye: [-9, 4.1, -79], aim: [8, 8.7, -108], fov: 40, at: [.36, -.02], light: [-.65, .66, .5], day: 13.2, dark: -1.6, mist: [-1, .92, .6],
		tall: { eye: [-7, 5, -72], fov: 56, at: [0, .56], mist: [0, .97, .84] },
		via: [{ eye: [36, 7, -76], aim: [84, 9, -100] }],
	},
	{
		eye: [107, 12.6, -57], aim: [97.5, 10.6, -99], fov: 42, at: [-.33, -.02], light: [-.62, .5, .55], day: 16.3, dark: -1.2, mist: [1, .95, .6],
		tall: { eye: [100, 13, -40], aim: [98.6, 11.4, -99], fov: 52, at: [0, .34], mist: [0, .97, .84] },
		via: [{ eye: [103, 27, -36], aim: [146, 24, 2] }],
	},
	{
		eye: [113, 20.9, 15], aim: [146, 25.2, 15], fov: 36, at: [0, -.12], light: [.82, .32, .12], day: 17.9, dark: -4.7, mist: [-2, .8, .66], sun: 11, rays: 1.5, fog: .7,
		tall: { eye: [103, 20.7, 9.5], aim: [146, 25.2, 9.5], fov: 50, at: [0, .34], mist: [0, .95, .5] },
		via: [{ eye: [84, 19, -14], aim: [58, 8, -40] }],
	},
	{
		eye: camp, aim: [camp[0] + up.x, camp[1] + up.y, camp[2] + up.z], fov: 57, at: [.2, .0], light: [-.5, .6, -.4], day: 22.6, dark: -1.4, mist: [-1, .55, .42],
		tall: { fov: 66, at: [0, .3], mist: [0, .95, .58] },
		via: [{ eye: [16, 42, -46], aim: [-30, 12, -120] }],
	},
	{
		eye: [-30, 20, -26], aim: [-6, 12, -108], fov: 42, at: [0, .08], light: [-.4, .5, .6], day: 29.9, dark: 3.2, mist: [0, .95, .5],
		tall: { eye: [-30, 26, -22], fov: 50, at: [0, .3], mist: [0, .97, .58] },
		via: [{ eye: [-22, 22, 16], aim: [-4, 11, -30] }],
	},
	{
		eye: [-1.5, 12.1, 14.8], aim: [-.1, 12.75, -5], fov: 32, at: [0, 0], light: [-.55, .62, .5], day: 30.9, dark: 2.6, mist: [-1, 0, .5],
		tall: { eye: [.4, 12.3, 17], aim: [2.9, 11.2, -.2], fov: 40, at: [-.02, .36], mist: [0, .97, .6] },
	},
]

export const LAST = SHOTS.length - 1

const v = (p: V3) => new THREE.Vector3(...p)
const views = [false, true].map(tall => SHOTS.map(s => (tall ? { ...s, ...s.tall } : s)))
const lightVecs = SHOTS.map(s => v(s.light))
const legs = [false, true].map(tall => SHOTS.slice(0, -1).map((shot, i) => {
	const next = SHOTS[i + 1]
	const from = views[Number(tall)][i], to = views[Number(tall)][i + 1]
	const eye = new THREE.CatmullRomCurve3([v(from.eye ?? shot.eye), ...(shot.via ?? []).map(p => v(p.eye)), v(to.eye ?? next.eye)], false, "centripetal")
	const aim = new THREE.CatmullRomCurve3([v(from.aim ?? shot.aim), ...(shot.via ?? []).map(p => v(p.aim)), v(to.aim ?? next.aim)], false, "centripetal")
	return { eye, aim }
}))

export type Pose = {
	eye: THREE.Vector3; aim: THREE.Vector3; fov: number; x: number; y: number
	light: THREE.Vector3; day: number; dark: number; mist: [number, number, number]
	sun: number; rays: number; fog: number
	/** 0 inside the valley, 1 with the whole desk in view. */
	pull: number
}

/** The share of each chapter spent travelling. The rest is time to look around. */
export const LEAVE = .24, ARRIVE = .76

const glide = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

const out: Pose = {
	eye: new THREE.Vector3(), aim: new THREE.Vector3(), fov: 32, x: 0, y: 0,
	light: new THREE.Vector3(), day: 8.6, dark: -2.3, mist: [-1, 0, .5],
	sun: 1, rays: 1, fog: 1, pull: 0,
}

export function pose(p: number, tall: boolean): Pose {
	const at = clamp(p, 0, LAST)
	const i = Math.min(LAST - 1, Math.floor(at)), f = at - i
	const finale = i === LAST - 1
	const t = glide(clamp((f - LEAVE) / ((finale ? .56 : ARRIVE) - LEAVE)))
	const a = SHOTS[i], b = SHOTS[i + 1]
	const mode = Number(tall)
	const from = views[mode][i], to = views[mode][i + 1]
	const leg = legs[mode][i]
	const side = t < .5 ? from.mist : to.mist
	leg.eye.getPoint(t, out.eye)
	leg.aim.getPoint(t, out.aim)
	out.fov = lerp(from.fov, to.fov, t)
	out.x = lerp(from.at[0], to.at[0], t)
	out.y = lerp(from.at[1], to.at[1], t)
	out.light.lerpVectors(lightVecs[i], lightVecs[i + 1], t)
	out.day = lerp(a.day, b.day, t)
	out.dark = lerp(a.dark, b.dark, t)
	out.mist[0] = side[0]
	out.mist[1] = side[1] * smooth(.18, .5, Math.abs(t - .5))
	out.mist[2] = side[2]
	out.sun = lerp(a.sun ?? 1, b.sun ?? 1, t)
	out.rays = lerp(a.rays ?? 1, b.rays ?? 1, t)
	out.fog = lerp(a.fog ?? 1, b.fog ?? 1, t)
	out.pull = finale ? glide(clamp((f - .57) / .39)) : 0
	return out
}
