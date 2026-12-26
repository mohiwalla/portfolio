import { useEffect, useRef, useState } from "react"
import { ArrowUpRight, MousePointer2, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"

const tools = [
	{
		name: "Control My Mac", repo: "control-my-mac", file: "Release checklist",
		copy: "I wanted an agent to work in a Mac app while I kept typing in another window. I gave it a second cursor so I could see exactly what it was doing.",
		items: ["Check the build", "Review screenshots", "Write release notes"],
	},
	{
		name: "Control My Browser", repo: "control-my-browser", file: "Reading list",
		copy: "Then I took the same idea into Chrome. An agent can work in a background tab using the session I’ve already signed into, while the tab I’m reading stays put.",
		items: ["Camera easing", "Pixel art palettes", "Offline dictation"],
	},
]

export default function Agents() {
	const [tool, setTool] = useState(0)
	const [step, setStep] = useState(0)
	const [run, setRun] = useState(0)
	const section = useRef<HTMLElement>(null)
	const current = tools[tool]

	useEffect(() => {
		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return
			setRun(value => value + 1)
			observer.disconnect()
		}, { threshold: .25 })
		observer.observe(section.current!)
		return () => observer.disconnect()
	}, [])

	useEffect(() => {
		if (!run) return
		setStep(0)
		const timers = [1, 2, 3].map(i => window.setTimeout(() => setStep(i), i * 1050))
		return () => timers.forEach(clearTimeout)
	}, [run])

	return (
		<section id="agents" className="agents" ref={section} aria-labelledby="agents-title">
			<div className="frame">
				<span className="pixel">Open source · Agent tools</span>
				<h2 id="agents-title">One desktop. Two cursors.</h2>
				<div className="agent-grid">
					<div className="agent-copy">
						{tools.map(({ name }, i) => (
							<Button key={name} aria-pressed={tool === i} onClick={() => { setTool(i); setRun(run + 1) }}>
								<span className="pixel">0{i + 1}</span> {name}
							</Button>
						))}
						<p>{current.copy}</p>
						<a href={`https://github.com/mohiwalla/${current.repo}`} target="_blank" rel="noreferrer">View source <ArrowUpRight size={18} /></a>
					</div>
					<div>
						<div className="desktop">
							<div className="window todo">
								<strong>{current.file}</strong>
								{current.items.map((item, i) => <div key={item} data-done={step > i}>
									<span>{step > i ? "✓" : ""}</span>{item}
								</div>)}
							</div>
							<label className="window pad">
								<strong>Your notes</strong>
								<textarea aria-label="Try typing in your notes" placeholder="Type here while the agent works…" maxLength={300} />
							</label>
							<div className="agent-pointer" data-step={step} aria-hidden="true">
								<MousePointer2 fill="currentColor" /><span>Agent</span>
							</div>
						</div>
						<div className="agent-caption">Interactive example<Button onClick={() => setRun(run + 1)}><RotateCcw size={16} /> Replay</Button></div>
					</div>
				</div>
			</div>
		</section>
	)
}
