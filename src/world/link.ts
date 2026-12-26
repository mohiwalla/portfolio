import { useEffect, useRef, useSyncExternalStore } from "react"
import { Sound } from "./audio"
import type { Point3, World } from "./world"

/** The bridge between the page and the valley. React only hears about whole chapters. */
type State = { world: World | null; status: "loading" | "ready" | "flat"; chapter: number }

let state: State = { world: null, status: "loading", chapter: 0 }
const listeners = new Set<() => void>()
export const sound = new Sound()

export function publish(change: Partial<State>) {
	state = { ...state, ...change }
	listeners.forEach(listener => listener())
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const useValley = () => useSyncExternalStore(subscribe, () => state)
export const current = () => state

export const CHAPTERS = [
	{ id: "top", name: "The hill" },
	{ id: "work", name: "Decillion" },
	{ id: "yap", name: "Yap" },
	{ id: "prox", name: "Prox" },
	{ id: "dino", name: "Dino 3D" },
	{ id: "lab", name: "Side quests" },
	{ id: "hood", name: "Under the hood" },
	{ id: "contact", name: "Contact" },
]

let traveller: (chapter: number, focus?: boolean) => void = i => document.getElementById(CHAPTERS[i].id)?.scrollIntoView()
export const setTraveller = (go: typeof traveller) => { traveller = go }
/** Fly to a chapter. Falls back to an ordinary jump when the valley isn't running. */
export const travel = (chapter: number) => traveller(chapter)

/** Keeps an element on top of a point in the valley. */
export function usePin<T extends HTMLElement>(chapter: number, point: (world: World) => Point3) {
	const ref = useRef<T>(null)
	const where = useRef(point)
	where.current = point
	const { world } = useValley()
	useEffect(() => {
		if (!world || !ref.current) return
		const anchor = { el: ref.current as HTMLElement, chapter, point: () => where.current(world) }
		world.anchors.push(anchor)
		return () => { world.anchors.splice(world.anchors.indexOf(anchor), 1) }
	}, [world, chapter])
	return ref
}
