import { useLayoutEffect, useRef, useState } from "react"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, X } from "lucide-react"
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogClose } from "@ui-sdk/react/dialog"
import Desk from "./desk"
import { decillion } from "@/lib/config"
import type { Daylight } from "@/hooks/use-daylight"
import Valley from "./valley"
import SocialLinks from "./social-links"
import { Brief, Dictation, Quota, CameraViews } from "./demos"

const work = [
	{
		Demo: Brief, id: "work", title: "Decillion", url: decillion, action: "Visit Decillion",
		headline: "The Friday update writes itself.",
		description: "I started Decillion to build AI teammates for Slack. One reads a project thread and drafts the client update. The team gets the final say before anything goes out.",
		detail: "Try turning the launch thread into a draft.",
	},
	{
		Demo: Dictation, id: "yap", title: "Yap", url: "https://yap.mohiwalla.com/", action: "Get Yap",
		headline: "A voice shortcut for every text field.",
		description: "I built a dictation app in Swift and Rust for Mac, Windows and Linux. You can run the speech model locally, so even a rough first draft stays on your machine.",
		detail: "Try the sample to see how dictation works.",
	},
	{
		Demo: Quota, id: "prox", title: "Prox", url: "https://github.com/mohiwalla/prox", action: "Explore Prox",
		headline: "Which account still has room?",
		description: "I forked CLIProxyAPI and built a dashboard for the AI tools I use. I can see how much quota is left across accounts, check reset times and spot a failing request.",
		detail: "Switch time windows on the sample dashboard.",
	},
	{
		Demo: CameraViews, id: "dino", title: "Dino 3D", url: "https://dino.mohiwalla.com/", action: "Play Dino 3D",
		headline: "I gave the offline dinosaur a camera crew.",
		description: "I rebuilt the runner in Three.js, one voxel at a time. The trick was keeping the jump timing familiar even as the camera moves around the track.",
		detail: "Switch between cinematic and side views.",
	},
]

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

export default function Work({ daylight }: { daylight: Daylight }) {
	const journey = useRef<HTMLElement>(null)
	const device = useRef<HTMLDivElement>(null)
	const stage = useRef<HTMLDivElement>(null)
	const [index, setIndex] = useState(-1)
	const active = index >= 0
	const project = work[Math.max(index, 0)]
	const { Demo } = project
	const [step, setStep] = useState(0)
	const advance = (count: number) => setStep(value => (value + 1) % count)


	useLayoutEffect(() => {
		const root = journey.current!
		const monitor = device.current!
		const screen = stage.current!
		const reduced = matchMedia("(prefers-reduced-motion: reduce)")
		const anchors = Array.from(root.querySelectorAll<HTMLElement>(".chapter"))
		let frame = 0
		let previous = -2
		const intro = screen.querySelector<HTMLElement>(".intro")!
		const portrait = matchMedia("(max-aspect-ratio: 1/1)")

		function update() {
			frame = 0
			const scroll = -root.getBoundingClientRect().top
			const first = anchors[0].offsetTop
			const progress = clamp(scroll / first)
			const zoom = reduced.matches ? Number(progress > .5) : smooth(clamp(progress / .92))
			// The painted opening in the monitor is the destination rectangle.
			// Scale from that rectangle to the viewport without changing canvas resolution.
			const width = screen.clientWidth
			const height = screen.clientHeight
			const sx = (width / monitor.offsetWidth) ** (1 - zoom)
			const sy = (height / monitor.offsetHeight) ** (1 - zoom)
			monitor.style.transform = `translate(${-monitor.offsetLeft * (1 - zoom)}px,${-monitor.offsetTop * (1 - zoom)}px) scale(${sx},${sy})`
			// Cancel the nonuniform zoom inside the glass. Crop from the sky first.
			const ratio = monitor.offsetWidth * sx / (monitor.offsetHeight * sy)
			const artWidth = portrait.matches ? Math.min(1.24, Math.max(1, .76 / ratio)) : 1
			const artHeight = portrait.matches ? artWidth * 1.3 * ratio : Math.min(1.14, ratio * .594)
			screen.style.setProperty("--art-width", artWidth * 100 + "%")
			screen.style.setProperty("--art-height", artHeight * 100 + "%")
			screen.style.setProperty("--ix", String(1 / sx))
			screen.style.setProperty("--iy", String(1 / sy))
			intro.inert = progress > (reduced.matches ? .5 : .31)
			screen.style.setProperty("--copy", String(reduced.matches ? zoom : smooth(clamp((progress - .56) / .31))))
			screen.style.setProperty("--pull", String(zoom))
			screen.style.setProperty("--title", String(reduced.matches ? 1 - zoom : 1 - smooth(clamp(progress * 3.2))))
			screen.style.setProperty("--scan", String(reduced.matches ? zoom : smooth(clamp((progress - .77) / .21))))
			const stride = anchors[1].offsetTop - first
			const position = (scroll - first) / stride
			const next = (reduced.matches ? !zoom : progress < .74) ? -1 : Math.min(work.length - 1, Math.max(0, Math.floor(position + .5)))
			if (previous !== next) {
				screen.dataset.direction = previous < next ? "down" : "up"
				previous = next
				setIndex(next)
				setStep(0)
			}
			screen.style.setProperty("--advance", String(clamp((position + 1) / work.length)))
		}
		function queue() { if (!frame) frame = requestAnimationFrame(update) }
		// Only settle the camera move. Leave reading, anchor navigation and the
		// rest of the document on the browser's native scroll path.
		let timer = 0
		let touching = false
		let lastStop = 0
		function settleCamera() {
			if (touching) return
			const offset = -root.getBoundingClientRect().top
			const distance = anchors[0].offsetTop
			if (offset < 1 || offset >= distance - 1) return
			const threshold = lastStop ? distance - 70 : 70
			const target = offset >= threshold ? distance : 0
			window.scrollTo({ top: window.scrollY - offset + target, behavior: reduced.matches ? "instant" : "smooth" })
		}
		function onScroll() {
			const offset = -root.getBoundingClientRect().top
			if (offset <= 1) lastStop = 0
			else if (offset >= anchors[0].offsetTop - 1) lastStop = 1
			queue()
			window.clearTimeout(timer)
			timer = window.setTimeout(settleCamera, 155)
		}
		function hold() { touching = true }
		function release() { touching = false; onScroll() }
		window.addEventListener("touchstart", hold, { passive: true })
		window.addEventListener("touchend", release)
		window.addEventListener("touchcancel", release)
		update()
		const resize = new ResizeObserver(queue)
		resize.observe(screen)
		resize.observe(monitor)
		window.addEventListener("scroll", onScroll, { passive: true })
		reduced.addEventListener("change", queue)
		return () => {
			window.removeEventListener("scroll", onScroll)
			reduced.removeEventListener("change", queue)
			window.clearTimeout(timer)
			window.removeEventListener("touchstart", hold)
			window.removeEventListener("touchend", release)
			window.removeEventListener("touchcancel", release)
			resize.disconnect()
			cancelAnimationFrame(frame)
		}
	}, [])

	return (
		<section className="journey" ref={journey} aria-label="Introduction and selected work">
			<div className="stage" ref={stage}>
				<div className="intro frame">
					<h1 id="hello">Hey, I’m Kamal.</h1>
					<p>Founder of <a href={decillion} target="_blank" rel="noopener noreferrer">Decillion</a>. I build AI agents, desktop apps, and the occasional game.</p>
					<div className="actions">
						<a href="#work" className="button">View my work <ArrowDown size={20} /></a>
						<SocialLinks />
					</div>
				</div>
				<div className="device" ref={device}>
					<Desk active={active} toggle={daylight.toggle} />
					<div className="glass" inert={active}>
						<Valley daylight={daylight} />
					</div>
					<Dialog>
						<DialogTrigger className="enlarge" aria-label="Enlarge demo" hidden={!active}><Maximize2 size={17} /></DialogTrigger>
						<DialogContent className="demo-dialog">
							<DialogTitle className="visually-hidden">{project.title} example</DialogTitle>
							<DialogClose className="dismiss" aria-label="Close demo"><X /></DialogClose>
							<div className="program" key={project.id}><Demo step={step} advance={advance} /></div>
						</DialogContent>
					</Dialog>
					<div className="screen" inert={!active}>
						<div className="program" key={project.id}><Demo step={step} advance={advance} /></div>
					</div>
				</div>
				<div className="work-copy frame" inert={!active}>
					<div className="work-inner">
						<h2 id="work-title">Selected work <span>{String(Math.max(1, index + 1)).padStart(2, "0")} / 04</span></h2>
						<div className="track"><i /></div>
						<article key={project.title} aria-live="polite">
							<h3>{project.title}</h3>
							<strong>{project.headline}</strong>
							<p>{project.description}</p>
							<a href={project.url} target="_blank" rel="noopener noreferrer" className="button">{project.action} <ArrowUpRight /></a>
						</article>
						<div className="controls">
							<a aria-label="Previous project" href={index > 0 ? "#" + work[index - 1].id : "#top"}><ArrowLeft /></a>
							{work.map((item, i) => <a key={item.id} href={"#" + item.id} aria-current={index === i ? "step" : undefined} aria-label={item.title}>{i + 1}</a>)}
							<a aria-label={index === work.length - 1 ? "Go to experiments" : "Next project"} href={"#" + (work[index + 1]?.id ?? "lab")}><ArrowRight /></a>
						</div>
					</div>
				</div>
				<p className="instruction" aria-hidden="true">{project.detail}</p>
			</div>
			<div className="stops" aria-hidden="true">
				{work.map(item => <div key={item.id} id={item.id} className="chapter" />)}
			</div>
		</section>
	)
}
