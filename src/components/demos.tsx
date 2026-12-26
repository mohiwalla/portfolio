import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { ArrowRight, Camera, Mic, RotateCcw } from "lucide-react"

type DemoProps = { step: number; advance: (count: number) => void }

export function Brief({ step, advance }: DemoProps) {
	const draft = step === 1
	return (
		<div className="brief">
			<div className="brief-paper" key={String(draft)}>
				<div className="app-name"><img src="/marks/decillion.svg" alt="" /> {draft ? "Client update" : "# website-launch"}</div>
				{draft ? <>
					<strong>Ready for Friday</strong>
					<p>The new checkout passed testing. We’re on track for Friday, pending your approval of the pricing page.</p>
				</> : <>
					<p><b>Alex</b> Checkout passed QA.</p>
					<p><b>Mira</b> Friday still works. We just need sign-off on pricing.</p>
				</>}
				<Button onClick={() => advance(2)}>
					{draft ? <>Back to thread <RotateCcw /></> : <>Draft update <ArrowRight /></>}
				</Button>
			</div>
		</div>
	)
}

export function Dictation({ step, advance }: DemoProps) {
	const playing = step === 1
	return (
		<div className="dictation">
			<div className="app-name"><img src="/marks/yap.svg" alt="" /> Yap</div>
			<div className="sound-wave" aria-hidden="true" data-playing={playing}>
				{Array.from({ length: 43 }, (_, i) => <i key={i} style={{ height: (6 + Math.abs(Math.sin(i * .48) * Math.sin(i * .13)) * 94) + "%", animationDelay: -i * .13 + "s" }} />)}
			</div>
			<p aria-live="polite">{playing ?
				<span className="sample">Send the prototype to Mira.</span> : "Hold a key. Speak. Release."}</p>
			<Button onClick={() => advance(2)}>
				{playing ? <><RotateCcw /> Reset</> : <><Mic /> Try sample</>}
			</Button>
		</div>
	)
}

const windows = [
	{ name: "5 hours", accounts: [82, 47, 21] },
	{ name: "7 days", accounts: [42, 76, 65] },
]

export function Quota({ step, advance }: DemoProps) {
	const { name, accounts } = windows[step]
	return (
		<div className="quota">
			<div className="quota-title"><strong>Available quota</strong><span>Sample · {name}</span></div>
			{accounts.map((value, i) => (
				<div className="meter" key={i}>
					<span>Account {i+1}</span><div><i style={{width: value + "%"}} /></div><b>{value}%</b>
				</div>
			))}
			<Button onClick={() => advance(2)}>Show {windows[1-step].name} <ArrowRight /></Button>
		</div>
	)
}

// The atlas is one camera move captured from the game. Seek from the current
// frame on reversal, so rapid clicks never reset or crossfade two viewpoints.
export function CameraViews({ step, advance }: DemoProps) {
	const film = useRef<HTMLDivElement>(null)
	const frame = useRef(step * 35)
	useEffect(() => {
		const target = step * 35
		const from = frame.current
		const start = performance.now()
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
		let request = 0
		function tick(now: number) {
			const distance = reduced ? 35 : Math.floor((now - start) * .045)
			const current = from + Math.sign(target - from) * Math.min(distance, Math.abs(target - from))
			frame.current = current
			film.current!.style.backgroundPosition = (current % 6) * 20 + "% " + Math.floor(current / 6) * 20 + "%"
			if (current !== target) request = requestAnimationFrame(tick)
		}
		tick(start)
		return () => cancelAnimationFrame(request)
	}, [step])
	return (
		<div className="camera">
			<div className="film" ref={film} role="img" aria-label={(step ? "Side" : "Cinematic") + " view of Dino 3D"} />
			<Button onClick={() => advance(2)}><Camera /> Switch camera</Button>
		</div>
	)
}
