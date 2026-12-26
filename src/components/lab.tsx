import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react"
import { useRef, useState } from "react"

const projects = [
	{
		name: "Fishpr", image: "fishpr", kind: "Linux",
		href: "https://fishpr.mohiwalla.com/",
		text: "Before Yap, I built a push-to-talk shortcut for KDE. The hard part was getting words into the right window on Wayland.",
	},
	{
		name: "Meme Stash", image: "memes", kind: "Web",
		href: "https://memes.mohiwalla.com/",
		text: "By the time I find the right GIF, the group chat has moved on. So I made a searchable stash with keyboard shortcuts.",
	},
	{
		name: "Agentic Resume", image: "resume", kind: "CLI",
		href: "https://github.com/mohiwalla/agentic-reactive-resume",
		text: "A job description goes in. An agent adapts a structured résumé, then a local Docker container prints the PDF.",
	},
	{
		name: "Transcript Extractor", image: "teams-transcript", kind: "Extension",
		href: "https://github.com/mohiwalla/teams-transcript-extractor",
		text: "An extension that saves a Teams transcript as plain text for reading or JSON for the next script.",
	},
	{
		name: "Mather", image: "mather", kind: "Web",
		href: "https://math.mohiwalla.com/",
		text: "My little arithmetic sprint. Pick the difficulty, start the timer and see how much mental math you remember.",
	},
]

export default function Lab({ night }: { night: boolean }) {
	const [selected, select] = useState(0)
	const start = useRef<number | null>(null)
	const current = projects[selected]
	function step(amount: number) {
		select((selected + projects.length + amount) % projects.length)
	}
	return (
		<section id="lab" className="lab" aria-labelledby="lab-title">
			<div className="frame">
				<div className="lab-title">
					<h2 id="lab-title">Side quests</h2>
					<a className="text-link" href="https://lab.mohiwalla.com/" target="_blank" rel="noreferrer">Open the lab <ArrowUpRight /></a>
				</div>
				<div className="experiments">
					<div className="catalog">
						{projects.map((project, i) => (
							<button key={project.name} aria-pressed={i === selected}
								onPointerMove={e => { if (e.pointerType === "mouse" && selected !== i) select(i) }}
								onClick={() => select(i)}>
								{project.name} <span className="pixel">{project.kind}</span>
							</button>
						))}
					</div>
					<div className="experiment">
						<div className="prints"
							onPointerMove={e => {
								const stack = e.currentTarget
								const rect = stack.getBoundingClientRect()
								if (start.current !== null) {
									const dx = e.clientX - start.current
									stack.dataset.drag = dx > 0 ? "back" : "next"
									stack.style.setProperty("--drag", dx + "px")
									stack.style.setProperty("--turn", dx / rect.width * 18 + "deg")
									return
								}
								stack.style.setProperty("--tilt", ((e.clientX - rect.left) / rect.width - .5) * 14 + "deg")
								stack.style.setProperty("--lift", (.5 - (e.clientY - rect.top) / rect.height) * 12 + "deg")
							}}
							onPointerLeave={e => {
								e.currentTarget.style.removeProperty("--tilt")
								e.currentTarget.style.removeProperty("--lift")
							}}
							onPointerDown={e => {
								if (e.button !== 0 || !e.isPrimary) return
								start.current = e.clientX
								e.currentTarget.setPointerCapture(e.pointerId)
							}}
							onPointerUp={e => {
								if (start.current !== null && Math.abs(e.clientX - start.current) > 36) step(e.clientX < start.current ? 1 : -1)
							}}
							onLostPointerCapture={e => {
								start.current = null
								delete e.currentTarget.dataset.drag
								e.currentTarget.style.removeProperty("--drag")
								e.currentTarget.style.removeProperty("--turn")
							}}>
							{projects.map(({ name, image }, i) => (
								<div key={name} className="print" data-depth={(i - selected + projects.length) % projects.length} aria-hidden={selected !== i}>
									<img src={`/art/${image}${night && ["fishpr","mather","memes"].includes(image) ? "-dark" : ""}.webp`} alt={name + " project preview"} draggable={false} loading="lazy" />
								</div>
							))}
						</div>
						<div className="experiment-detail" aria-live="polite">
							<a href={current.href} target="_blank" rel="noreferrer">{current.name} <ArrowUpRight /></a>
							<button aria-label="Previous experiment" onClick={() => step(-1)}><ChevronLeft /></button>
							<button aria-label="Next experiment" onClick={() => step(1)}><ChevronRight /></button>
						</div>
						<p>{current.text}</p>
					</div>
				</div>
			</div>
		</section>
	)
}
