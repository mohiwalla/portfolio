/**
 * Turns scrolling into travel. The camera's route is a timeline in path.ts, and
 * this moves a playhead along it. A scroll of any speed plays exactly one flight at
 * the pace it was made to be seen at. Scrolling back mid-flight turns it around.
 *
 * Trackpads keep sending events for a second or more after the fingers lift. Those
 * belong to the scroll that already happened and must not start another flight.
 */
type Options = {
	still: () => boolean
	playing: () => boolean
	/** Moments at which each chapter is reached, in seconds. */
	stops: () => number[]
	/** Seconds the dive through the computer screen takes. */
	dive: number
	read: () => number
	/** Moments past the last stop belong to the dive. */
	write: (moment: number) => void
}

/** Seconds of quiet that end a gesture. */
const QUIET = .15
/** Pixels that tell a scroll from a resting finger. */
const NUDGE = 18

export function journey({ still, playing, stops, dive, read, write }: Options) {
	let at = read(), target = at, rate = 0, top = 1, heading = 1
	let quiet = 9, strength = 0, pushed = 0, way = 0, spent = false, arrived = 9
	let moving = false, loose = false, wrote = window.scrollY
	let finger: { x: number; y: number; id: number; axis: "" | "x" | "y" } | null = null
	const calls: (() => void)[] = []
	const listen = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
		window.addEventListener(name, run, options)
		calls.push(() => window.removeEventListener(name, run, options))
	}

	/** Leave for the next stop, or turn around if already on the way somewhere else. */
	function step(direction: number) {
		const all = stops(), end = all[all.length - 1]
		if (moving && !loose && direction === heading) return
		const next = direction > 0 ? all.find(s => s > at + .03) ?? end + dive : at > end + .03 ? end : all.filter(s => s < at - .03).at(-1) ?? 0
		if (Math.abs(next - at) < .001) return
		target = next
		top = 1
		heading = direction
		moving = true
		loose = false
	}
	function push(pixels: number) {
		if (!pixels) return
		const direction = Math.sign(pixels), size = Math.abs(pixels)
		// A new gesture follows a pause, a change of direction, or a jump in strength against the fading tail.
		const fresh = quiet > QUIET || direction !== way || (size > 24 && size > strength * 2.2)
		// Someone still scrolling with intent a while after arriving wants to go on.
		if (fresh || (spent && !moving && arrived > .8 && size > 40)) { pushed = 0; spent = false }
		strength = fresh ? size : Math.max(size, strength * .9)
		way = direction
		quiet = 0
		pushed += size
		if (spent || pushed < NUDGE) return
		spent = true
		step(direction)
	}
	function go(chapter: number) {
		target = stops()[chapter]
		// Longer trips go faster, but still pass through everything on the way.
		top = Math.max(1, Math.abs(target - at) / 8)
		heading = Math.sign(target - at) || 1
		moving = true
		loose = false
	}

	const scrolls = (e: Event) => {
		const box = (e.target as Element).closest?.("textarea")
		return Boolean(box && box.scrollHeight > box.clientHeight + 2)
	}
	listen("wheel", e => {
		if (still() || e.ctrlKey || scrolls(e)) return
		e.preventDefault()
		if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
		push(e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1))
	}, { passive: false })

	listen("touchstart", e => {
		const touch = e.touches[0]
		const taken = getComputedStyle(e.target as Element).touchAction === "none"
		finger = e.touches.length > 1 || still() || playing() || taken || scrolls(e) ? null : { x: touch.clientX, y: touch.clientY, id: touch.identifier, axis: "" }
	}, { passive: true })
	listen("touchmove", e => {
		if (!finger || playing()) return
		const touch = Array.from(e.touches).find(t => t.identifier === finger!.id)
		if (!touch || e.touches.length > 1) { finger = null; return }
		const dx = touch.clientX - finger.x, dy = touch.clientY - finger.y
		if (!finger.axis) {
			if (Math.hypot(dx, dy) < 8) return
			finger.axis = Math.abs(dy) > Math.abs(dx) ? "y" : "x"
			quiet = 9
		}
		if (finger.axis === "x") return
		if (e.cancelable) e.preventDefault()
		finger.y = touch.clientY
		push(-dy)
	}, { passive: false })
	const lift = () => { finger = null }
	listen("touchend", lift)
	listen("touchcancel", lift)

	listen("keydown", e => {
		if (still() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || playing()) return
		if ((e.target as Element).closest?.("input, textarea")) return
		if (e.key === " " && (e.target as Element).closest?.("a, button")) return
		const direction = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? 1 : e.key === "ArrowUp" || e.key === "PageUp" || e.key === " " ? -1 : 0
		if (direction) { e.preventDefault(); if (!e.repeat) step(direction) }
		else if (e.key === "Home" || e.key === "End") { e.preventDefault(); go(e.key === "Home" ? 0 : stops().length - 1) }
	})
	// The two layouts keep different time.
	listen("resize", () => { if (!still()) { at = target = read(); rate = 0; moving = loose = true; quiet = 0 } })

	return {
		go,
		/** The chapter we are at or on the way to. The dive leads back to the first. */
		bound() {
			const all = stops()
			if (target > all[all.length - 1] + .03) return 0
			let best = 0
			for (let i = 1; i < all.length; i++) if (Math.abs(all[i] - target) < Math.abs(all[best] - target)) best = i
			return best
		},
		/** Something moved the page. If it wasn't us, such as a dragged scrollbar, follow it. */
		scrolled() {
			if (still() || Math.abs(window.scrollY - wrote) < 2) return
			const was = at
			at = target = read()
			wrote = window.scrollY
			if (Math.abs(at - was) > .001) heading = Math.sign(at - was)
			rate = 0; quiet = 0; moving = loose = true
		},
		tick(dt: number) {
			quiet += dt
			if (still()) return
			if (!moving) { arrived += dt; return }
			if (loose) {
				if (quiet < QUIET) return
				// Never rest between two places.
				if (stops().some(s => Math.abs(s - at) < .03)) { moving = loose = false; return }
				step(heading)
			}
			const gap = target - at
			const want = Math.min(top, Math.max(-top, gap * 6))
			rate += (want - rate) * (1 - Math.exp(-dt * 7))
			at += rate * dt
			if (Math.abs(target - at) < .004 || (gap > 0) !== (target > at)) { at = target; rate = 0; moving = false; arrived = 0 }
			// Out through the glass and home. The last frame of the dive is the first frame of the hill.
			const all = stops()
			if (!moving && at > all[all.length - 1] + .03) at = target = 0
			write(at)
			wrote = window.scrollY
		},
		stop() { calls.splice(0).forEach(undo => undo()) },
	}
}
