import { useRef, type PointerEvent } from "react"

// Coordinates in the 488 × 392 illustration, including the perspective taper.
const rows = [
	[...Array(14).fill(1), 1.65],
	[1.4, ...Array(12).fill(1), 2.2],
	[1.9, ...Array(11).fill(1), 2.6],
	[1.45, 1.35, 1.25, 6.4, 1.2, 1.1, 1, 1, 1],
] as number[][]

function pressKey(event: PointerEvent<HTMLButtonElement>) {
	const key = event.currentTarget
	const rect = key.getBoundingClientRect()
	const row = Math.min(3, Math.floor(4 * (event.clientY - rect.top) / rect.height))
	const widths = rows[row]
	const total = widths.reduce((a, b) => a + b)
	const scale = (301 + row * 10) / total
	const left = 79 - row * 5
	const x = 58 + (event.clientX - rect.left) / rect.width * 342
	let pos = left
	for (const width of widths) {
		if (pos + width * scale > x) {
			key.style.setProperty("--key-x", (pos - 58) / 342 * 100 + "%")
			key.style.setProperty("--key-y", row * 25 + "%")
			key.style.setProperty("--key-image-x", pos / (488 - width * scale + 2) * 100 + "%")
			key.style.setProperty("--key-image-y", (330 + row * 9) / (392 - 8.64) * 100 + "%")
			key.style.setProperty("--key-image-width", 488 / (width * scale - 2) * 100 + "%")
			key.style.setProperty("--key-width", (width * scale - 2) / 342 * 100 + "%")
			return
		}
		pos += width * scale
	}
}

export default function Desk({ active, toggle }: { active: boolean; toggle: () => void }) {
	const drag = useRef<{ x: number; y: number } | null>(null)
	return (
		<div className="bezel" inert={!active}>
			<img src="/art/computer.webp" alt="" />
			<button className="sleeper" aria-label="Pet the sleeping cat">
				<img src="/art/sleeper.webp" alt="" /><span aria-hidden="true">♥</span>
			</button>
			<button className="plant" aria-label="Rustle the leaves"><img src="/art/leaves.webp" alt="" /></button>
			<img className="pot" src="/art/pot.webp" alt="" />
			<button className="keys" aria-label="Press the keyboard" onPointerDown={pressKey}><i /></button>
			<button className="power" aria-label="Switch desk lighting" onClick={toggle} />
			<button className="mouse" aria-label="Move the mouse"
				onPointerDown={e => {
					drag.current = { x: e.clientX, y: e.clientY }
					e.currentTarget.setPointerCapture(e.pointerId)
				}}
				onPointerMove={e => {
					if (!drag.current) return
					const mouse = e.currentTarget
					const limit = mouse.offsetWidth * .48
					const bound = (d: number) => Math.max(-limit, Math.min(limit, d)) + "px"
					mouse.style.translate = bound(e.clientX - drag.current.x) + " " + bound(e.clientY - drag.current.y)
				}}
				onLostPointerCapture={e => { drag.current = null; e.currentTarget.style.translate = "" }}>
				<img src="/art/mouse.webp" alt="" />
			</button>
		</div>
	)
}
