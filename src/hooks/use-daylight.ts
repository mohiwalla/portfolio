import { useEffect, useRef, useState } from "react"

/** Cubic bezier solver for [.37, 0, .4, 1] matching the daylight ease curve. */
function easeDaylight(t: number) {
	if (t <= 0) return 0
	if (t >= 1) return 1
	// x(u) = 3(1-u)^2 u * x1 + 3(1-u) u^2 * x2 + u^3, with x1=.37, x2=.4
	let u = t
	for (let i = 0; i < 6; i++) {
		const inv = 1 - u
		const x = 3 * inv * inv * u * .37 + 3 * inv * u * u * .4 + u * u * u - t
		const dx = 3 * inv * inv * .37 + 6 * inv * u * (.4 - .37) + 3 * u * u * (1 - .4)
		if (Math.abs(dx) < 1e-6) break
		u = Math.min(1, Math.max(0, u - x / dx))
	}
	// y(u) with y1=0, y2=1 -> 3(1-u)u^2 + u^3 = u^2 * (3 - 2u)
	return u * u * (3 - 2 * u)
}

export type TimeSignal = {
	get(): number
	set(value: number): void
	stop(): void
}

export function useDaylight() {
	const [night, setNight] = useState(() => document.documentElement.classList.contains("night"))
	const valueRef = useRef(Number(night))
	const frameRef = useRef(0)
	const target = useRef(night)

	const time = useRef<TimeSignal>(null as unknown as TimeSignal)
	if (!time.current) {
		const apply = (value: number) => {
			valueRef.current = value
			document.documentElement.classList.toggle("night", value >= .65)
		}
		time.current = {
			get: () => valueRef.current,
			set: apply,
			stop: () => {
				if (frameRef.current) {
					cancelAnimationFrame(frameRef.current)
					frameRef.current = 0
				}
			},
		}
	}

	useEffect(() => () => time.current.stop(), [])

	function settle(dark: boolean) {
		target.current = dark
		setNight(dark)
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1f1029" : "#7cc0fa")
		try {
			localStorage.setItem("mohiwalla-night", String(dark))
		} catch {
			// Keep the switch usable even if site storage is disabled.
		}
		time.current.stop()
		const from = valueRef.current
		const to = Number(dark)
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
		const duration = (reduced ? .15 : 1.8 * Math.sqrt(Math.abs(to - from))) * 1000
		if (duration <= 1 || Math.abs(to - from) < 1e-4) {
			time.current.set(to)
			return
		}
		const start = performance.now()
		const step = (now: number) => {
			const t = Math.min(1, (now - start) / duration)
			time.current.set(from + (to - from) * easeDaylight(t))
			frameRef.current = t < 1 ? requestAnimationFrame(step) : 0
		}
		frameRef.current = requestAnimationFrame(step)
	}

	return { time: time.current, night, settle, toggle: () => settle(!target.current) }
}

export type Daylight = ReturnType<typeof useDaylight>
