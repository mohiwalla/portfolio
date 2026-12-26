import { useEffect, useRef } from "react"
import type { Daylight } from "@/hooks/use-daylight"
import { CHAPTERS, current, publish, setTraveller, sound } from "@/world/link"
import { bus } from "@/lib/bus"

const LAST = CHAPTERS.length - 1
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Runs the valley behind the page and turns scrolling into travel. */
export default function Stage({ daylight }: { daylight: Daylight }) {
	const canvas = useRef<HTMLCanvasElement>(null)
	const { time } = daylight

	useEffect(() => {
		const surface = canvas.current!
		const root = document.documentElement
		const still = matchMedia("(prefers-reduced-motion: reduce)")
		const sections = CHAPTERS.map(({ id }) => document.getElementById(id)!)
		const panels = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]")).map(el => ({ el, at: Number(el.dataset.chapter), slide: el.dataset.slide !== undefined }))
		const calls: (() => void)[] = []
		const listen = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
			window.addEventListener(name, run, options)
			calls.push(() => window.removeEventListener(name, run, options))
		}
		let gone = false, frame = 0, tops: number[] = []

		const measure = () => { tops = sections.map(s => s.offsetTop) }
		const progress = () => {
			const y = window.scrollY
			let i = 0
			while (i < LAST - 1 && y >= tops[i + 1]) i++
			return clamp(i + (y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]), 0, LAST)
		}

		// Travel. The page scrolls itself, so the address bar and back button stay honest.
		let flight = 0, resting = 0, held = false, heading = 1, before = window.scrollY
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
		if (landing > 0) window.scrollTo(0, tops[landing])
		listen("scroll", () => {
			const y = window.scrollY
			if (Math.abs(y - before) > 1) heading = Math.sign(y - before)
			before = y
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

		void import("@/world/world").then(({ World }) => {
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
			fit()
			listen("resize", fit)
			world.warm()
			world.calm = still.matches
			const calm = () => { world.calm = still.matches }
			still.addEventListener("change", calm)
			calls.push(() => still.removeEventListener("change", calm))
			world.ridge.onjump = () => sound.jump()
			world.ridge.oncrash = () => { sound.crash(); bus.emit("crash") }

			const busy = (e: Event) => (e.target as Element).closest?.("a, button, input, textarea, label, [data-solid]")
			let hovering: string | null = null, moved = false, pressed: string | null = null
			listen("pointermove", e => {
				world.pointer.x = e.clientX / innerWidth * 2 - 1
				world.pointer.y = e.clientY / innerHeight * 2 - 1
				world.pointer.over = e.pointerType === "mouse" && !busy(e)
				world.peel = e.clientX / innerWidth
				moved = true
				if (sky && world.at > 4.6 && world.at < 5.4) world.pan.goal = clamp(sky.pan - (e.clientX - sky.x) / innerWidth * 1.1, -.62, .62)
			}, { passive: true })
			let sky: { x: number; pan: number } | null = null
			listen("pointerdown", e => {
				if (busy(e) || e.button !== 0) return
				world.pointer.x = e.clientX / innerWidth * 2 - 1
				world.pointer.y = e.clientY / innerHeight * 2 - 1
				world.peel = e.clientX / innerWidth
				const { chapter } = current()
				if (chapter === 4) { world.ridge.jump(); bus.emit("run"); return }
				if (chapter === 5) { sky = { x: e.clientX, pan: world.pan.goal }; return }
				const hit = world.pick()
				if (hit.target === "key" && hit.key) { pressed = hit.key; world.room.press(hit.key); sound.key(); bus.emit("key", hit.key) }
				if (hit.target === "power") { world.room.toggle(); sound.power(world.room.on); bus.emit("power", world.room.on) }
				if (hit.target === "nap") { world.room.pet(); sound.purr() }
				if (hit.target === "leaf") world.room.rustle(1)
				if (hit.target === "lake" && hit.point) { world.splash(hit.point.x, hit.point.z); sound.drop() }
			})
			listen("pointerup", () => { sky = null; if (pressed) { world.room.release(pressed); pressed = null } })
			listen("pointercancel", () => { sky = null })
			listen("click", e => {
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
				if (chapter === 4 && !typing && !busy(e) && ["Space", "ArrowUp", "KeyW"].includes(e.code)) {
					e.preventDefault()
					if (!e.repeat) { world.ridge.jump(); bus.emit("run") }
				}
				if (chapter === LAST) {
					if (world.room.press(e.code) && !e.repeat) sound.key()
					if (!typing && !busy(e) && e.key.length === 1 && !e.metaKey && !e.ctrlKey && e.key !== " ") bus.emit("type")
				}
			})
			listen("keyup", e => world.room.release(e.code))

			const terminal = document.querySelector<HTMLElement>(".terminal")
			const labels = Array.from(document.querySelectorAll<HTMLElement>(".pass"))
			const cat = document.querySelector<HTMLElement>(".walker")
			const clock = document.querySelector<HTMLElement>(".clock")
			let last = performance.now(), chapter = -1, tone = "", shown = "", beat = 0, step = 0

			function tick(now: number) {
				frame = requestAnimationFrame(tick)
				const gap = (now - last) / 1000
				last = now
				if (document.hidden) return
				const dt = Math.min(.05, gap)
				world.goal = progress()
				world.dark = time.get()
				world.update(dt)
				world.render()
				if (gap < .2 && world.watch(gap)) fit()
				world.pin(innerWidth, innerHeight)

				const { at } = world
				for (const { el, at: home, slide } of panels) {
					const seen = still.matches ? Number(Math.round(at) === home) : smooth(.36, .13, Math.abs(at - home)) * (home === LAST ? smooth(.9, 1, world.pull) : 1)
					el.style.opacity = seen.toFixed(3)
					el.toggleAttribute("data-on", seen > .5)
					if (slide && !still.matches) el.style.transform = `translate3d(0,${((home - at) * innerHeight * .34).toFixed(1)}px,0)`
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
				if (world.at > 5.6 && world.at < 6.4) {
					const shift = (world.peel - .5) * .55
					labels.forEach((el, k) => { el.style.left = clamp((((k + .5) / 5 - shift - .5) / 1.12 + .5 - .045) * 100, -20, 120) + "%" })
				}
				if (terminal && world.pull > .5) {
					const box = world.screen(innerWidth, innerHeight)
					terminal.style.cssText = `left:${box.left.toFixed(1)}px;top:${box.top.toFixed(1)}px;width:${box.width.toFixed(1)}px;height:${box.height.toFixed(1)}px;padding:${(box.height * .07).toFixed(1)}px ${(box.width * .07).toFixed(1)}px`
				}
				if (cat) {
					const speed = Math.abs(world.goal - at)
					step += dt * (speed > .004 ? 9 : 0)
					cat.style.left = at / LAST * 100 + "%"
					cat.style.setProperty("--frame", String(speed > .004 ? 1 + Math.floor(step) % 2 : 0))
					cat.style.setProperty("--face", world.goal < at - .002 ? "-1" : "1")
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
		})

		return () => {
			gone = true
			halt()
			cancelAnimationFrame(frame)
			clearTimeout(resting)
			document.body.style.cursor = ""
			delete root.dataset.valley
			calls.reverse().forEach(undo => undo())
			publish({ world: null, status: "loading", chapter: 0 })
		}
	}, [time])

	return <canvas ref={canvas} className="valley" aria-hidden="true" />
}
