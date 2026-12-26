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
				<button onClick={() => advance(2)}>
					{draft ? <>Back to thread <RotateCcw /></> : <>Draft update <ArrowRight /></>}
				</button>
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
			<button onClick={() => advance(2)}>
				{playing ? <><RotateCcw /> Reset</> : <><Mic /> Try sample</>}
			</button>
		</div>
	)
}

const tasks = [
	["Every Monday", "Sum up last week’s commits.", "7 changes · 3 contributors", "The new search is live. The settings redesign is still in review."],
	["Every morning", "What’s on my calendar?", "Two meetings today", "Design review at 10. Lunch with Mira at 1. Your afternoon is clear."],
	["Every Friday", "Find overdue invoices.", "1 invoice to follow up", "Invoice 014 is three days overdue. I’ve drafted a reminder for you."],
]

export function Assistant({ step: task, advance }: DemoProps) {
	const [frequency, question, title, detail] = tasks[task]
	return (
		<div className="assistant">
			<div className="task" key={task}>
				<div><img src="/marks/laddu.webp" alt="Laddu" />{frequency}</div>
				<p>{question}</p>
				<strong>{title}</strong>
				<p>{detail}</p>
			</div>
			<button onClick={() => advance(tasks.length)}>Next example <ArrowRight /></button>
		</div>
	)
}

const views = [
	["Close-up", "/art/dino.webp"],
	["Cinematic", "/art/dino0.webp"],
	["Side", "/art/dino1.webp"],
]

export function CameraViews({ step: angle, advance }: DemoProps) {
	return (
		<div className="camera">
			{views.map(([name, path], i) => (
				<img key={name} src={path} alt={name + " view of Dino 3D"} aria-hidden={angle !== i} />
			))}
			<button onClick={() => advance(views.length)}><Camera /> Switch camera</button>
		</div>
	)
}
