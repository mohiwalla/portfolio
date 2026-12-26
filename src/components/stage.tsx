import { useEffect, useRef } from "react"
import type { Daylight } from "@/hooks/use-daylight"
import { CHAPTERS, current, publish, setTraveller, sound } from "@/world/link"
import { bus } from "@/lib/bus"
import { openSplash } from "@/lib/splash"

const LAST = CHAPTERS.length - 1
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

// Begin loading the 3D valley chunk immediately when the module is evaluated,
// in parallel with React's first render instead of waiting for useEffect.
let worldModule: Promise<typeof import("@/world/world")> | null = null
const loadWorld = () => (worldModule ??= import("@/world/world"))
if (typeof window !== "undefined") void loadWorld()

/** Runs the valley behind the page and turns scrolling into travel. */
export default function Stage({ daylight }: { daylight: Daylight }) {
	const canvas = useRef<HTMLCanvasElement>(null)
	const { time } = daylight

	useEffect(() => {
		const surface = canvas.current!
		const root = document.documentElement
		const still = matchMedia("(prefers-reduced-motion: reduce)")
		const sections = CHAPTERS.map(({ id }) => document.getElementById(id)!)
		const panels = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]")).map(el => ({
			el, at: Number(el.dataset.chapter), slide: el.dataset.slide !== undefined,
			_op: "", _on: false, _ty: "",
		}))
		const calls: (() => void)[] = []
		const listen = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
			window.addEventListener(name, run, options)
			calls.push(() => window.removeEventListener(name, run, options))
		}
		let gone = false, frame = 0, tops: number[] = []
		let scrollY = window.scrollY
		let dirty = 2

		const measure = () => { tops = sections.map(s => s.offsetTop); scrollY = window.scrollY; dirty = Math.max(dirty, 2) }
		const progress = () => {
			let i = 0
			while (i < LAST - 1 && scrollY >= tops[i + 1]) i++
			return clamp(i + (scrollY - tops[i]) / Math.max(1, tops[i + 1] - tops[i]), 0, LAST)
		}

		// Travel. The page scrolls itself, so the address bar and back button stay honest.
		let flight = 0, resting = 0, held = false, heading = 1, before = scrollY
		const halt = () => { cancelAnimationFrame(flight); flight = 0 }
		function fly(to: number, length: number) {
			halt()
			const from = window.scrollY, start = performance.now()
			const target = Math.min(to, document.documentElement.scrollHeight - innerHeight)
			if (Math.abs(target - from) < 2) return
			if (still.matches) { window.scrollTo(0, target); return }
			const step = (now: number) => {
				const t = Math.min(1, (now - start) / length)
				window.scrollTo(0, from + (target - from) * ease(t))
				flight = t < 1 ? requestAnimationFrame(step) : 0
			}
			flight = requestAnimationFrame(step)
		}
		const go = (chapter: number) => {
			const far = Math.abs(chapter - progress())
			fly(tops[chapter], 900 + Math.min(4, far) * 750)
			history.replaceState(null, "", chapter ? "#" + CHAPTERS[chapter].id : location.pathname)
		}
		setTraveller(go)

		/** Never leave the camera halfway between two places. */
		function settle() {
			if (held || flight || still.matches) return
			const p = progress(), i = Math.floor(p), f = p - i
			const edge = i === LAST - 1 ? .965 : .79
			if (f < .21 || f > edge) return
			const next = heading > 0 ? f > .27 : f > .73
			fly(tops[i + Number(next)], next === heading > 0 ? 1100 : 800)
		}
		const rest = () => { clearTimeout(resting); resting = window.setTimeout(settle, 170) }

		measure()
		// The sections exist only after React renders, so the browser can't jump to them itself.
		const landing = CHAPTERS.findIndex(({ id }) => id === location.hash.slice(1))
		if (landing > 0) { window.scrollTo(0, tops[landing]); scrollY = window.scrollY }
		listen("scroll", () => {
			scrollY = window.scrollY
			dirty = Math.max(dirty, 2)
			if (Math.abs(scrollY - before) > 1) heading = Math.sign(scrollY - before)
			before = scrollY
			if (!flight) rest()
		}, { passive: true })
		listen("wheel", halt, { passive: true })
		listen("touchstart", () => { held = true; halt() }, { passive: true })
		listen("touchend", () => { held = false; rest() })
		listen("touchcancel", () => { held = false; rest() })
		listen("click", e => {
			const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"], a[href^="/#"]')
			const i = link ? CHAPTERS.findIndex(({ id }) => id === link.hash.slice(1)) : -1
			if (i < 0 || e.metaKey || e.ctrlKey) return
			e.preventDefault()
			go(i)
		})
		// Tabbing to a link in another chapter takes the camera there too.
		listen("focusin", e => {
			const panel = (e.target as Element).closest?.<HTMLElement>("[data-chapter]")
			if (panel && Math.abs(Number(panel.dataset.chapter) - progress()) > .4) go(Number(panel.dataset.chapter))
		})

		void loadWorld().then(async ({ World }) => {
			if (gone) return
			const small = Math.min(innerWidth, innerHeight) < 560
			const world = new World(surface, small)
			if (import.meta.env.DEV) Object.assign(window, { valley: world })
			calls.push(() => world.dispose())
			world.goal = world.at = progress()
			world.dark = time.get()
			const fit = () => {
				// Three CSS pixels per block at laptop size. Bigger screens get bigger blocks.
				world.pixel = Math.max(small ? 2 : 3, Math.round(innerHeight / 330))
				world.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2))
				measure()
			}
			// Warm shaders while render targets are tiny 4x4, then resize to viewport.
			await world.warm()
			if (gone) return
			fit()
			listen("resize", fit)
			world.calm = still.matches
			const calm = () => { world.calm = still.matches; dirty = Math.max(dirty, 2) }
			still.addEventListener("change", calm)
			calls.push(() => still.removeEventListener("change", calm))
			world.ridge.onjump = () => sound.jump()
			world.ridge.onpoint = () => sound.tick()
			world.ridge.oncrash = () => { sound.crash(); bus.emit("crash") }

			const busy = (e: Event) => (e.target as Element).closest?.("a, button, input, textarea, label, [data-solid]")
			const skyBusy = (e: Event) => (e.target as Element).closest?.("a, button:not(.star), input, textarea, label, [data-solid]")
			let hovering: string | null = null, moved = false, pressed: string | null = null
			let sky: { x: number; y: number; pan: number; moved: boolean } | null = null
			let justDraggedSky = false, swipe: number | null = null
			const endSky = () => {
				if (!sky) return
				if (sky.moved) {
					justDraggedSky = true
					setTimeout(() => { justDraggedSky = false }, 0)
				}
				sky = null
				delete root.dataset.dragging
			}
			listen("click", e => {
				if (!justDraggedSky) return
				justDraggedSky = false
				e.preventDefault()
				e.stopPropagation()
			}, { capture: true })
			listen("pointermove", e => {
				world.pointer.x = e.clientX / innerWidth * 2 - 1
				world.pointer.y = e.clientY / innerHeight * 2 - 1
				world.pointer.over = e.pointerType === "mouse" && !busy(e)
				world.peel = e.clientX / innerWidth
				moved = true
				if (swipe !== null) world.ridge.duck(e.clientY - swipe > 22)
				if (sky && world.at > 4.6 && world.at < 5.4) {
					if (!sky.moved && Math.hypot(e.clientX - sky.x, e.clientY - sky.y) > 5) {
						sky.moved = true
						root.dataset.dragging = "sky-move"
						window.getSelection()?.removeAllRanges()
					}
					if (sky.moved) {
						// Full 360-degree sky pan without clamping.
						world.pan.goal = sky.pan - (e.clientX - sky.x) / innerWidth * 3.6
						dirty = Math.max(dirty, 2)
					}
				} else if (world.calm && world.at > 5.6 && world.at < 6.4) {
					dirty = Math.max(dirty, 2)
				}
			}, { passive: true })
			listen("pointerdown", e => {
				if (e.button !== 0) return
				const { chapter } = current()
				if (chapter === 5 && !skyBusy(e)) {
					window.getSelection()?.removeAllRanges()
					sky = { x: e.clientX, y: e.clientY, pan: world.pan.goal, moved: false }
					root.dataset.dragging = "sky"
					dirty = Math.max(dirty, 2)
					return
				}
				if (busy(e)) return
				world.pointer.x = e.clientX / innerWidth * 2 - 1
				world.pointer.y = e.clientY / innerHeight * 2 - 1
				world.peel = e.clientX / innerWidth
				dirty = Math.max(dirty, 2)
				if (chapter === 4) {
					// A swipe on a phone may only be scrolling past. Wait for a real tap before taking over.
					if (e.pointerType === "touch" && world.ridge.mode !== "play") return
					swipe = e.pointerType === "touch" ? e.clientY : null
					world.ridge.jump()
					bus.emit("run")
					return
				}
				const hit = world.pick()
				if (hit.target === "key" && hit.key) { pressed = hit.key; world.room.press(hit.key); sound.key(); bus.emit("key", hit.key) }
				if (hit.target === "power") { world.room.toggle(); sound.power(world.room.on); bus.emit("power", world.room.on) }
				if (hit.target === "lamp") { world.room.toggleLamp(); sound.power(world.room.lampOn) }
				if (hit.target === "nap") { world.room.pet(); sound.purr() }
				if (hit.target === "leaf") world.room.rustle(1)
				if (hit.target === "lake" && hit.point) { world.splash(hit.point.x, hit.point.z); sound.drop() }
			})
			const endSwipe = () => { if (swipe !== null) { swipe = null; world.ridge.duck(false) } }
			listen("pointerup", () => { endSky(); endSwipe(); if (pressed) { world.room.release(pressed); pressed = null; dirty = Math.max(dirty, 30) } })
			listen("pointercancel", () => { endSky(); endSwipe() })
			listen("click", e => {
				dirty = Math.max(dirty, 20)
				if (current().chapter === 4 && !busy(e) && world.ridge.mode !== "play" && (e as PointerEvent).pointerType === "touch") {
					world.ridge.jump()
					bus.emit("run")
					return
				}
				if (busy(e) || current().chapter !== 0) return
				const hit = world.pick()
				if (hit.target === "cat") bus.emit("cat")
				else if (hit.target === "kamal") bus.emit("kamal")
				else if (hit.target === "mill") go(1)
				else if (hit.target === "light") go(2)
				else if (hit.target === "works") go(3)
				else if (!hit.target && !hit.point) world.flock.scatter()
			})
			listen("pointerout", e => { if (!e.relatedTarget) { world.pointer.over = false; world.pointer.x = world.pointer.y = 0 } })
			listen("keydown", e => {
				const { chapter } = current()
				const typing = (e.target as Element).matches?.("input, textarea")
				// The game's own buttons keep focus after a click. They must not swallow the keys or let the page scroll.
				const own = (e.target as Element).closest?.<HTMLElement>("[data-game]")
				const { ridge } = world
				if (chapter === 4 && !typing && (own || !busy(e) || ridge.mode === "play") && !e.metaKey && !e.ctrlKey) {
					if (["Space", "ArrowUp", "KeyW"].includes(e.code)) {
						e.preventDefault()
						own?.blur()
						if (!e.repeat) { ridge.jump(); bus.emit("run") }
					} else if (["ArrowDown", "KeyS"].includes(e.code) && ridge.mode !== "demo") {
						e.preventDefault()
						ridge.duck(ridge.mode === "play")
					} else if (e.code === "Escape" && ridge.mode !== "demo") {
						ridge.leave()
						bus.emit("leave")
					}
				}
				if (chapter === LAST) {
					if (world.room.press(e.code) && !e.repeat) { sound.key(); dirty = Math.max(dirty, 30) }
					if (!typing && !busy(e) && e.key.length === 1 && !e.metaKey && !e.ctrlKey && e.key !== " ") bus.emit("type")
				}
			})
			listen("keyup", e => {
				if (["ArrowDown", "KeyS"].includes(e.code)) world.ridge.duck(false)
				// macOS never reports the other keys coming up while Command is held.
				if (e.key === "Meta") world.room.releaseAll()
				else world.room.release(e.code)
				dirty = Math.max(dirty, 30)
			})
			listen("blur", () => { world.ridge.duck(false); world.room.releaseAll(); dirty = Math.max(dirty, 30) })

			const terminal = document.querySelector<HTMLElement>(".terminal")
			const labels = Array.from(document.querySelectorAll<HTMLElement>(".pass"))
			const cat = document.querySelector<HTMLElement>(".walker")
			const clock = document.querySelector<HTMLElement>(".clock")
			let last = performance.now(), chapter = -1, tone = "", shown = "", beat = 0, step = 0
			let smoothFrames = 0, opened = false, wasPlaying = false
			const readyAt = performance.now()
			let prevDark = -1, prevGoal = -1, prevPan = 0, prevPeel = -1
			let prevTermCss = "", prevCatLeft = "", prevCatFrame = "", prevCatFace = ""

			function tick(now: number) {
				frame = requestAnimationFrame(tick)
				const gap = (now - last) / 1000
				last = now
				// Lift the splash only once frames are flowing, so nothing hitches in view.
				if (!opened) {
					smoothFrames = gap < .034 ? smoothFrames + 1 : 0
					if (smoothFrames > 4 || now - readyAt > 900) { opened = true; void openSplash(() => world.arrive()) }
				}
				if (document.hidden) return
				const dt = Math.min(.05, gap)
				const nextGoal = progress()
				const nextDark = time.get()
				if (nextGoal !== prevGoal || nextDark !== prevDark || Math.abs(world.pan.goal - prevPan) > .0005) {
					prevGoal = nextGoal; prevDark = nextDark; prevPan = world.pan.goal
					dirty = Math.max(dirty, 2)
				}
				// In reduced-motion mode, only re-render when state changes (0% idle GPU/CPU).
				const playing = world.ridge.mode === "play"
				if (playing !== wasPlaying) { root.toggleAttribute("data-playing", playing); wasPlaying = playing; dirty = Math.max(dirty, 40) }
				if (world.calm && dirty <= 0 && !moved && !playing) return
				if (world.calm) dirty--

				world.goal = nextGoal
				world.dark = nextDark
				world.update(dt)
				world.render()
				if (gap < .2 && world.watch(gap)) fit()
				world.pin(innerWidth, innerHeight)

				const { at } = world
				for (let i = 0; i < panels.length; i++) {
					const p = panels[i]
					const seen = still.matches ? Number(Math.round(at) === p.at) : smooth(.36, .13, Math.abs(at - p.at)) * (p.at === LAST ? smooth(.9, 1, world.pull) : 1)
					const op = seen.toFixed(3)
					if (op !== p._op) { p.el.style.opacity = op; p._op = op }
					const on = seen > .5
					if (on !== p._on) { p.el.toggleAttribute("data-on", on); p._on = on }
					if (p.slide && !still.matches) {
						const ty = seen > 0 ? ((p.at - at) * innerHeight * .34).toFixed(1) : ""
						if (ty !== p._ty) {
							p.el.style.transform = ty ? `translate3d(0,${ty}px,0)` : ""
							p._ty = ty
						}
					}
				}
				const now_ = Math.round(at)
				if (now_ !== chapter) {
					if (chapter === 4) { world.ridge.leave(); bus.emit("leave") }
					if (chapter === 5) world.pan.goal = 0
					// A button pressed in the last chapter would otherwise swallow Space in this one.
					const focused = document.activeElement as HTMLElement | null
					if (Number(focused?.closest<HTMLElement>("[data-chapter]")?.dataset.chapter ?? -1) === chapter) focused!.blur()
					chapter = now_
					publish({ chapter })
				}
				// Light or dark ink, whichever the place needs.
				const want = (chapter > 3 && chapter < 7) || (chapter === LAST && world.pull > .4) || world.night > .42 ? "dark" : "light"
				if (want !== tone) root.dataset.tone = tone = want
				if (world.at > 5.6 && world.at < 6.4 && Math.abs(world.peel - prevPeel) > .0005) {
					prevPeel = world.peel
					const shift = (world.peel - .5) * .55
					for (let k = 0; k < labels.length; k++) labels[k].style.left = clamp((((k + .5) / 5 - shift - .5) / 1.12 + .5 - .045) * 100, -20, 120) + "%"
				}
				if (terminal && world.pull > .5) {
					const box = world.screen(innerWidth, innerHeight)
					const css = `left:${box.left.toFixed(1)}px;top:${box.top.toFixed(1)}px;width:${box.width.toFixed(1)}px;height:${box.height.toFixed(1)}px;padding:${(box.height * .07).toFixed(1)}px ${(box.width * .07).toFixed(1)}px`
					if (css !== prevTermCss) { terminal.style.cssText = css; prevTermCss = css }
				}
				if (cat) {
					const speed = Math.abs(world.goal - at)
					step += dt * (speed > .004 ? 9 : 0)
					const left = (at / LAST * 100).toFixed(2) + "%"
					if (left !== prevCatLeft) { cat.style.left = left; prevCatLeft = left }
					const fStr = String(speed > .004 ? 1 + Math.floor(step) % 2 : 0)
					if (fStr !== prevCatFrame) { cat.style.setProperty("--frame", fStr); prevCatFrame = fStr }
					const face = world.goal < at - .002 ? "-1" : "1"
					if (face !== prevCatFace) { cat.style.setProperty("--face", face); prevCatFace = face }
				}
				if (clock && (beat -= dt) < 0) {
					beat = .12
					const h = (world.hour % 24 + 24) % 24
					const text = String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.floor(h % 1 * 6) * 10).padStart(2, "0")
					if (text !== shown) clock.textContent = shown = text
					sound.mix(at, world.night, .12)
				}
				if (moved) {
					moved = false
					const target = world.pointer.over ? chapter === 0 || chapter === LAST ? world.pick().target : chapter === 5 ? "sky" : null : null
					if (target !== hovering) {
						hovering = target
						document.body.style.cursor = !target || target === "lake" || target === "leaf" ? "" : target === "sky" ? "grab" : "pointer"
						if (target === "leaf") world.room.rustle(.5)
					}
				}
			}
			world.update(0)
			world.render()
			world.pin(innerWidth, innerHeight)
			frame = requestAnimationFrame(tick)
			publish({ world, status: "ready" })
			root.dataset.valley = "ready"
		}).catch(error => {
			// No WebGL, or the chunk failed. The page still reads top to bottom.
			console.warn("The valley could not start.", error)
			if (gone) return
			// Hand scrolling back to the browser before the layout changes to an ordinary page.
			halt()
			clearTimeout(resting)
			calls.splice(0).reverse().forEach(undo => undo())
			setTraveller(chapter => sections[chapter].scrollIntoView())
			root.dataset.valley = "flat"
			panels.forEach(({ el }) => el.removeAttribute("style"))
			if (landing > 0) sections[landing].scrollIntoView()
			publish({ status: "flat" })
			void openSplash()
		})

		return () => {
			gone = true
			halt()
			cancelAnimationFrame(frame)
			clearTimeout(resting)
			document.body.style.cursor = ""
			delete root.dataset.dragging
			root.removeAttribute("data-playing")
			delete root.dataset.valley
			calls.reverse().forEach(undo => undo())
			publish({ world: null, status: "loading", chapter: 0 })
		}
	}, [time])

	return <canvas ref={canvas} className="valley" aria-hidden="true" />
}
