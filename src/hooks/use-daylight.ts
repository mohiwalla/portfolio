import { useEffect, useRef, useState } from "react"
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "framer-motion"

export function useDaylight() {
	const [night, setNight] = useState(() => document.documentElement.classList.contains("night"))
	const time = useMotionValue(Number(night))
	const reduced = useReducedMotion()
	const target = useRef(night)

	useMotionValueEvent(time, "change", (value) => {
		document.documentElement.classList.toggle("night", value >= .65)
	})
	useEffect(() => () => time.stop(), [time])

	function settle(dark: boolean) {
		target.current = dark
		setNight(dark)
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1f1029" : "#7cc0fa")
		try {
			localStorage.setItem("mohiwalla-night", String(dark))
		} catch {
			// Keep the switch usable even if site storage is disabled.
		}
		animate(time, Number(dark), {
			duration: reduced ? .15 : 1.8 * Math.sqrt(Math.abs(Number(dark) - time.get())),
			ease: [.37, 0, .4, 1],
		})
	}

	return { time, night, settle, toggle: () => settle(!target.current) }
}

export type Daylight = ReturnType<typeof useDaylight>
