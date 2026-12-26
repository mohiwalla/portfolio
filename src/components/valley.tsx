import { useEffect, useRef, useState } from "react"
import type { Daylight } from "@/hooks/use-daylight"
import { runValley } from "@/lib/valley"

const comments = ["You found the real founder.", "I review every mouse move.", "I pushed to purr-duction."]

export default function Valley({ daylight }: { daylight: Daylight }) {
	const canvas = useRef<HTMLCanvasElement>(null)
	const sun = useRef<HTMLButtonElement>(null)
	const cat = useRef<HTMLButtonElement>(null)
	const drag = useRef<{ y: number; time: number; moved: boolean } | null>(null)
	function endDrag(cancelled = false) {
		const start = drag.current
		if (!start) return
		drag.current = null
		if (cancelled) settle(night)
		else if (start.moved) settle(time.get() >= .5)
		else toggle()
	}
	const [reply, setReply] = useState(-1)
	const count = useRef(0)
	const { time, night, settle, toggle } = daylight
	useEffect(() => runValley(canvas.current!, time, sun.current!, cat.current!), [time])
	useEffect(() => {
		if (reply < 0) return
		const timer = setTimeout(() => setReply(-1), 3000)
		return () => clearTimeout(timer)
	}, [reply])

	return (
		<div className="sky">
			<div className="landscape">
				<canvas ref={canvas} width="640" height="380" aria-hidden="true" />
				<canvas className="hills" aria-hidden="true" />
				<canvas className="grove" aria-hidden="true" />
				<canvas className="sparks" aria-hidden="true" />
				<button
					ref={sun}
					className="orb"
					aria-label={night ? "Bring back the sun" : "Set the sun"}
					onPointerDown={e => {
						if (e.button !== 0 || !e.isPrimary) return
						drag.current = { y: e.clientY, time: time.get(), moved: false }
						e.currentTarget.setPointerCapture(e.pointerId)
					}}
					onPointerMove={e => {
						const start = drag.current
						if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return
						const distance = e.clientY - start.y
						if (!start.moved && Math.abs(distance) < 4) return
						if (!start.moved) time.stop()
						start.moved = true
						const t = start.time + distance * (night ? -1 : 1) / (canvas.current!.getBoundingClientRect().height * .52)
						time.set(Math.max(0, Math.min(1, t)))
					}}
					onPointerUp={() => endDrag()}
					onPointerCancel={() => endDrag(true)}
					onLostPointerCapture={() => endDrag(true)}
					onClick={e => { if (e.detail === 0) toggle() }}
				>
					<span>Drag down</span>
				</button>
				<button ref={cat} className="cat" aria-label="Pet the cat" onClick={() => setReply(count.current++ % comments.length)}>
					<span role="status">{reply < 0 ? "" : comments[reply]}</span>
				</button>
			</div>
		</div>
	)
}
