import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, Mic } from "lucide-react"
import { Button } from "@ui-sdk/react/button"
import type { Daylight } from "@/hooks/use-daylight"
import { bus } from "@/lib/bus"
import { decillion, email, officialName } from "@/lib/config"
import { sound, travel, usePin, useValley } from "@/world/link"
import SocialLinks from "./social-links"

const here = { x: 0, y: 0, z: 0 }
const at = (x: number, y: number, z: number) => { here.x = x; here.y = y; here.z = z; return here }

function Out({ href, children }: { href: string; children: ReactNode }) {
	return <a className="out" href={href} target="_blank" rel="noopener noreferrer">{children} <ArrowUpRight aria-hidden="true" /></a>
}

/** One scroll stop. The section holds the place; the panel holds the words. */
function Chapter({ at, id, side, children, pins }: { at: number; id: string; side: string; children?: ReactNode; pins?: ReactNode }) {
	return (
		<section id={id} className="chapter" aria-labelledby={id + "-title"}>
			<div className={"panel " + side} data-chapter={at} data-slide=""><div className="copy">{children}</div></div>
			{pins && <div className="pins" data-chapter={at}>{pins}</div>}
		</section>
	)
}

const PURRS = ["The real founder.", "Reviews every mouse move.", "Pushed to purr-duction.", "Fine. One more."]

export function Hill({ daylight }: { daylight: Daylight }) {
	const { world, chapter } = useValley()
	const [bubble, setBubble] = useState<{ who: "cat" | "kamal"; text: string } | null>(null)
	const pets = useRef(0)
	const { time, night, settle, toggle } = daylight
	const drag = useRef<{ y: number; from: number; moved: boolean } | null>(null)
	const [learned, learn] = useState(false)

	const sun = usePin<HTMLButtonElement>(0, w => {
		const up = w.night > .5 ? w.moonward : w.sunward
		const c = w.camera.position
		return at(up.x * 500 + c.x, up.y * 500 + c.y, up.z * 500 + c.z)
	})
	const catAt = usePin<HTMLDivElement>(0, w => {
		const p = w.cat.root.position
		return at(p.x, p.y + .95, p.z)
	})
	const kamalAt = usePin<HTMLDivElement>(0, w => {
		const p = w.kamal.root.position
		return at(p.x, p.y + 1.85, p.z)
	})
	const millAt = usePin<HTMLButtonElement>(0, w => {
		const p = w.mill.root.position
		return at(p.x + 14, p.y + 8.6, p.z)
	})
	const lightAt = usePin<HTMLButtonElement>(0, w => {
		const p = w.light.root.position
		return at(p.x, p.y + 15.2, p.z)
	})

	const pet = useCallback(() => {
		world?.cat.pet()
		sound.purr()
		setBubble({ who: "cat", text: PURRS[pets.current++ % PURRS.length] })
	}, [world])
	useEffect(() => bus.on("cat", pet), [pet])
	useEffect(() => bus.on("kamal", () => { world?.kamal.greet(); setBubble({ who: "kamal", text: "Oh, hey! Keep scrolling." }) }), [world])
	useEffect(() => {
		if (!bubble) return
		const timer = setTimeout(() => setBubble(null), 2800)
		return () => clearTimeout(timer)
	}, [bubble])

	function release(cancelled = false) {
		const start = drag.current
		drag.current = null
		if (!start) return
		learn(true)
		if (cancelled) settle(night)
		else if (start.moved) settle(time.get() >= .5)
		else toggle()
	}

	return (
		<Chapter at={0} id="top" side="hill" pins={<>
			<button ref={sun} className="sun" tabIndex={chapter === 0 ? 0 : -1} aria-label={night ? "Pull the moon down" : "Pull the sun down"}
				onPointerDown={e => {
					if (e.button !== 0) return
					time.stop()
					drag.current = { y: e.clientY, from: time.get(), moved: false }
					e.currentTarget.setPointerCapture(e.pointerId)
				}}
				onPointerMove={e => {
					const start = drag.current
					if (!start) return
					const dy = (e.clientY - start.y) / (innerHeight * .42)
					if (Math.abs(e.clientY - start.y) > 5) start.moved = true
					if (start.moved) time.set(Math.min(1, Math.max(0, start.from + (night ? -dy : dy))))
				}}
				onPointerUp={() => release()}
				onPointerCancel={() => release(true)}
				onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); learn(true); toggle() } }}>
				<span className="hint" data-gone={learned || undefined}>{night ? "Pull the moon down" : "Pull the sun down"}</span>
			</button>
			<button ref={millAt} className="sign" tabIndex={chapter === 0 ? 0 : -1} onClick={() => travel(1)}><span>Decillion</span></button>
			<button ref={lightAt} className="sign" tabIndex={chapter === 0 ? 0 : -1} onClick={() => travel(2)}><span>Yap</span></button>
			<div ref={catAt} className="speech" role="status">{bubble?.who === "cat" && <span>{bubble.text}</span>}</div>
			<div ref={kamalAt} className="speech" role="status">{bubble?.who === "kamal" && <span>{bubble.text}</span>}</div>
		</>}>
			<h1 id="top-title">Hey, I’m Kamal.</h1>
			<p className="lead">Founder of <a href={decillion} target="_blank" rel="noopener noreferrer">Decillion</a>. I build AI agents, desktop apps, and the occasional game.</p>
			<div className="row">
				<a href="#work" className="button">Walk the valley <ArrowDown aria-hidden="true" /></a>
				<SocialLinks />
			</div>
			<button className="visually-hidden focusable" onClick={pet}>Pet the cat</button>
		</Chapter>
	)
}

export function Mill() {
	const { world } = useValley()
	const [step, setStep] = useState<"thread" | "working" | "draft" | "sent">("thread")
	useEffect(() => {
		if (step !== "working") return
		const timer = setTimeout(() => setStep("draft"), 2300)
		return () => clearTimeout(timer)
	}, [step])
	return (
		<Chapter at={1} id="work" side="right">
			<h2 id="work-title">Decillion</h2>
			<p className="lead">AI teammates that work inside Slack.</p>
			<p>Give one a job that comes round every week, like the Friday client update. It reads the thread, writes the draft, then waits for a person to approve it.</p>
			<div className="note" aria-live="polite" data-step={step}>
				{step === "thread" && <>
					<p><b>Alex</b> Checkout passed QA.</p>
					<p><b>Mira</b> Friday works. We just need sign-off on pricing.</p>
					<Button className="press" onClick={() => { world?.mill.draft(); sound.tick(); setStep("working") }}>Draft the update</Button>
				</>}
				{step === "working" && <p className="busy">Reading the thread<i /><i /><i /></p>}
				{step === "draft" && <>
					<p>Hi team, checkout passed QA and we’re on track for Friday. One thing left from you: sign-off on the pricing page.</p>
					<Button className="press" onClick={() => { world?.mill.send(); sound.send(); setStep("sent") }}>Approve and send</Button>
				</>}
				{step === "sent" && <>
					<p>Sent. Nothing leaves the mill without a yes.</p>
					<Button className="press quiet" onClick={() => { world?.mill.reset(); setStep("thread") }}>Run it again</Button>
				</>}
			</div>
			<Out href={decillion}>Visit Decillion</Out>
		</Chapter>
	)
}

const LINES = ["Send the prototype to Mira.", "Move standup to eleven, please.", "Remind me to feed the founder."]

export function Lighthouse() {
	const { world, chapter } = useValley()
	const [live, setLive] = useState(false)
	const [text, setText] = useState("")
	const [mic, setMic] = useState<"off" | "on" | "blocked">("off")
	const ear = useRef<{ stream: MediaStream; ctx: AudioContext; read: () => number } | null>(null)
	const turn = useRef(0)
	const typing = useRef(0)

	const silence = useCallback(() => {
		ear.current?.stream.getTracks().forEach(track => track.stop())
		void ear.current?.ctx.close()
		ear.current = null
	}, [])
	useEffect(() => silence, [silence])
	// Let go of the microphone as soon as the lighthouse is out of view.
	useEffect(() => { if (chapter !== 2) { silence(); setMic("off"); setLive(false) } }, [chapter, silence])

	useEffect(() => {
		if (!live || !world) return
		let frame = 0
		const start = performance.now()
		const speak = (now: number) => {
			const t = (now - start) / 1000
			// Without a microphone, a made-up sentence: syllables inside words inside breaths.
			const pretend = Math.max(0, Math.sin(t * 17) * .5 + .5) * Math.max(.15, Math.sin(t * 5.3 + 1) * .6 + .5) * (Math.sin(t * 1.9) > -.8 ? 1 : .1)
			world.light.voice = ear.current ? ear.current.read() : pretend
			sound.voice(ear.current ? 0 : pretend)
			frame = requestAnimationFrame(speak)
		}
		frame = requestAnimationFrame(speak)
		return () => { cancelAnimationFrame(frame); world.light.voice = 0 }
	}, [live, world])

	function press() {
		clearInterval(typing.current)
		setText("")
		setLive(true)
	}
	function release() {
		if (!live) return
		setLive(false)
		if (ear.current) { setText("Heard you. Those rings were your voice."); return }
		const line = LINES[turn.current++ % LINES.length]
		let n = 0
		typing.current = window.setInterval(() => {
			n += 2
			setText(line.slice(0, n))
			if (n >= line.length) clearInterval(typing.current)
		}, 28)
	}
	useEffect(() => () => clearInterval(typing.current), [])

	async function listen() {
		if (mic === "on") { silence(); setMic("off"); return }
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
			const ctx = new AudioContext(), analyser = ctx.createAnalyser()
			analyser.fftSize = 512
			ctx.createMediaStreamSource(stream).connect(analyser)
			const wave = new Float32Array(analyser.fftSize)
			ear.current = { stream, ctx, read: () => {
				analyser.getFloatTimeDomainData(wave)
				return Math.min(1, Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) * 7)
			} }
			setMic("on")
		} catch {
			setMic("blocked")
		}
	}

	return (
		<Chapter at={2} id="yap" side="left">
			<h2 id="yap-title">Yap</h2>
			<p className="lead">Hold a key and talk. Let go, and it’s typed.</p>
			<p>A dictation app for Mac, Windows and Linux, written in Swift and Rust. You can run the speech model on your own machine, so a rough first thought stays there.</p>
			<div className="note">
				<p className="typed" aria-live="polite" data-empty={!text || undefined}>{text || (live ? "Listening…" : "Your words land here.")}</p>
				<div className="row">
					<Button className="press" data-down={live || undefined} style={{ touchAction: "none" }}
						onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); press() }}
						onPointerUp={release} onPointerCancel={release} onContextMenu={e => e.preventDefault()}
						onKeyDown={e => { if (!e.repeat && (e.key === " " || e.key === "Enter")) { e.preventDefault(); press() } }}
						onKeyUp={e => { if (e.key === " " || e.key === "Enter") release() }} onBlur={release}>Hold to yap</Button>
					<Button className="press quiet" aria-pressed={mic === "on"} onClick={listen}><Mic aria-hidden="true" /> {mic === "on" ? "Mic is on" : "Use my mic"}</Button>
				</div>
				<small>{mic === "blocked" ? "Your browser blocked the microphone. Holding the button still works." : mic === "on" ? "Now hold the button and talk. The sound never leaves this tab." : "Watch the lighthouse while you hold it."}</small>
			</div>
			<Out href="https://yap.mohiwalla.com/">Get Yap</Out>
		</Chapter>
	)
}

function Gauge({ index }: { index: number }) {
	const pinRef = usePin<HTMLDivElement>(3, w => at(w.works.root.position.x - [-10, -1.5, 7][index], w.works.top, w.works.root.position.z - 4.6))
	const { world, chapter } = useValley()
	const [level, setLevel] = useState([82, 47, 64][index])
	const [serving, setServing] = useState(index === 0)
	useEffect(() => {
		if (!world || chapter !== 3) return
		const read = () => {
			setLevel(Math.round(world.works.levels[index].value * 100))
			setServing(world.works.active === index)
		}
		read()
		const timer = setInterval(read, 160)
		return () => clearInterval(timer)
	}, [world, chapter, index])
	return <div ref={pinRef} className="gauge" data-serving={serving || undefined}><span>{level}%</span></div>
}

export function Works() {
	const { world, chapter } = useValley()
	const [burning, burn] = useState(false)
	const [switches, setSwitches] = useState(0)
	useEffect(() => {
		if (!world) return
		world.works.demand = Number(burning)
		if (!burning) return
		const timer = setInterval(() => setSwitches(world.works.switches), 200)
		return () => { clearInterval(timer); world.works.demand = 0 }
	}, [burning, world])
	useEffect(() => { if (chapter !== 3) burn(false) }, [chapter])
	return (
		<Chapter at={3} id="prox" side="right" pins={[0, 1, 2].map(i => <Gauge key={i} index={i} />)}>
			<h2 id="prox-title">Prox</h2>
			<p className="lead">Every AI account I use, and what’s left in each.</p>
			<p>CLIProxyAPI spreads work across accounts. My fork adds the dashboard I was missing: pooled quotas, a forecast of when each one runs dry, and the logs for when something fails.</p>
			<div className="note">
				<p aria-live="polite">{switches === 1 ? "One account ran dry. The next gate opened and the wheel kept turning." : switches ? `${switches} accounts run dry. The wheel never stopped.` : "Three accounts, one wheel. Drain one and see who takes over."}</p>
				<Button className="press" data-down={burning || undefined} style={{ touchAction: "none" }}
					onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); burn(true) }}
					onPointerUp={() => burn(false)} onPointerCancel={() => burn(false)} onContextMenu={e => e.preventDefault()}
					onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); burn(true) } }}
					onKeyUp={() => burn(false)} onBlur={() => burn(false)}>Hold to burn tokens</Button>
			</div>
			<Out href="https://github.com/mohiwalla/prox">See the code</Out>
		</Chapter>
	)
}

export function Ridge() {
	const { world } = useValley()
	const [mode, setMode] = useState<"demo" | "play" | "over">("demo")
	const score = useRef<HTMLOutputElement>(null)
	const [best, setBest] = useState(0)
	useEffect(() => {
		const undo = [bus.on("run", () => setMode(world?.ridge.mode ?? "demo")), bus.on("crash", () => { setMode("over"); setBest(world?.ridge.best ?? 0) }), bus.on("leave", () => setMode("demo"))]
		return () => undo.forEach(run => run())
	}, [world])
	useEffect(() => {
		if (mode === "demo" || !world) return
		let frame = 0
		const count = () => {
			if (score.current) score.current.textContent = String(Math.floor(world.ridge.score)).padStart(5, "0")
			frame = requestAnimationFrame(count)
		}
		frame = requestAnimationFrame(count)
		return () => cancelAnimationFrame(frame)
	}, [mode, world])
	const jump = () => { world?.ridge.jump(); setMode(world?.ridge.mode ?? "demo") }
	const duck = (down: boolean) => world?.ridge.duck(down)
	return (
		<Chapter at={4} id="dino" side="ridge" pins={<div className="score" hidden={mode === "demo"}>
			<output ref={score}>00000</output>
			{mode === "over" && <span>Best {best}. Space or tap to go again.</span>}
		</div>}>
			<h2 id="dino-title">Dino 3D</h2>
			<p className="lead">Chrome’s offline dinosaur, rebuilt one voxel at a time.</p>
			<p className="wide-only">This is a pocket version. The full game has moving cameras, ranked runs and a leaderboard.</p>
			<div className="row">
				{/* Mid-run a press jumps at once instead of on release. Starting waits for the click: it changes
				    this row, and a finger still down would land on whatever moved under it. */}
				<Button className="press" data-game="" onPointerDown={e => { if (e.button === 0 && mode === "play") jump() }} onClick={e => { if (mode !== "play" || e.detail === 0) jump() }}>{mode === "demo" ? "Take over" : mode === "over" ? "Run again" : "Jump"}</Button>
				{mode === "play" && <Button className="press quiet" data-game="" style={{ touchAction: "none" }}
					onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); duck(true) }}
					onPointerUp={() => duck(false)} onPointerCancel={() => duck(false)} onContextMenu={e => e.preventDefault()}>Duck</Button>}
				{mode !== "play" && <Out href="https://dino.mohiwalla.com/">Play the full game</Out>}
			</div>
			<small>{mode === "demo" ? "Autopilot is running. Space or a tap takes over." : <><span className="keys-only">Space to jump, hold ↓ to duck. Esc hands it back.</span><span className="touch-only">Tap to jump. Swipe down and hold to duck.</span></>}</small>
		</Chapter>
	)
}

const git = (name: string) => "https://github.com/mohiwalla/" + name
const QUESTS = [
	{ name: "Fishpr", href: "https://fishpr.mohiwalla.com/", text: "Push-to-talk for KDE, from before Yap. The hard part was getting words into the right window on Wayland." },
	{ name: "Meme Stash", href: "https://memes.mohiwalla.com/", text: "By the time I find the right GIF, the group chat has moved on. So I made a searchable stash with keyboard shortcuts." },
	{ name: "Control My Browser", href: git("control-my-browser"), text: "Lets an agent work in a background tab of the Chrome I’m already signed in to, while the tab I’m reading stays put." },
	{ name: "Agentic Resume", href: git("agentic-reactive-resume"), text: "A job description goes in. An agent adapts a structured résumé, then a local container prints the PDF." },
	{ name: "Control My Mac", href: git("control-my-mac"), text: "Gives an agent its own cursor on my Mac, so I can keep typing in one window while it works in another." },
	{ name: "Transcript Extractor", href: git("teams-transcript-extractor"), text: "A browser extension that saves a Teams transcript as plain text for reading, or JSON for the next script." },
	{ name: "Mather", href: "https://math.mohiwalla.com/", text: "An arithmetic sprint. Pick a difficulty, start the timer and find out how much mental math you remember." },
	{ name: "Terminal Dino", href: git("terminal-dino"), text: "The dinosaur, in a terminal. Each character cell splits into two square pixels, so the cactus looks like a cactus. Run npx play-dino." },
	{ name: "Fluid Dashboards", href: git("fluid-dashboards"), text: "Drag across a chart and the crosshair glides, but the number under it always comes from a real reading." },
	{ name: "Gumroad to Airtable", href: git("gumroad-airtable-demo"), text: "If the connection drops mid-save, a retry shouldn’t create the order twice. It matches on the sale ID, so a replay changes nothing." },
	{ name: "Invoice Reconciliation", href: git("invoice-reconciliation-demo"), text: "Two nearly identical repair bills, one printed total off by ten dollars. It finds the row and points back to the PDF." },
]

function Star({ index, on, pick }: { index: number; on: boolean; pick: (i: number) => void }) {
	const pinRef = usePin<HTMLButtonElement>(5, w => {
		const p = w.stars.centers[index]
		return at(p.x, p.y, p.z)
	})
	const { chapter } = useValley()
	const quest = QUESTS[index]
	return (
		<button ref={pinRef} className="star" aria-pressed={on} tabIndex={chapter === 5 ? 0 : -1}
			onPointerEnter={e => { if (e.pointerType === "mouse") pick(index) }}
			onFocus={() => pick(index)}
			onClick={() => {
				pick(index)
				window.open(quest.href, "_blank", "noopener,noreferrer")
			}}>
			<span>{quest.name}</span>
		</button>
	)
}

export function Stars() {
	const { world, chapter } = useValley()
	const [picked, setPicked] = useState(0)
	const quest = QUESTS[picked]
	const pick = useCallback((i: number) => setPicked(before => { if (before !== i) sound.star(i); return i }), [])
	useEffect(() => { world?.stars.light(chapter === 5 ? picked : -1) }, [world, picked, chapter])
	// On a phone only part of the sky fits, so arrive facing the one that's lit.
	useEffect(() => { if (world && chapter === 5 && innerWidth < innerHeight) world.pan.goal = world.stars.bearing(picked) }, [world, chapter]) // eslint-disable-line react-hooks/exhaustive-deps
	const step = (by: number) => {
		const next = (picked + by + QUESTS.length) % QUESTS.length
		pick(next)
		if (world && innerWidth < innerHeight) world.pan.goal = world.stars.bearing(next)
	}
	return (
		<Chapter at={5} id="lab" side="sky" pins={QUESTS.map((q, i) => <Star key={q.name} index={i} on={picked === i} pick={pick} />)}>
			<h2 id="lab-title">Side quests</h2>
			<div className="quest" aria-live="polite">
				<h3>{quest.name}</h3>
				<p>{quest.text}</p>
				<div className="row">
					<Out href={quest.href}>{quest.href.includes("github") ? "See the code" : "Try it"}</Out>
					<span className="stepper">
						<Button className="round" aria-label="Previous side quest" onClick={() => step(-1)}><ArrowLeft /></Button>
						<Button className="round" aria-label="Next side quest" onClick={() => step(1)}><ArrowRight /></Button>
					</span>
				</div>
			</div>
		</Chapter>
	)
}

const PASSES = ["Triangles", "Depth", "Surface", "Light", "Finished"]

export function Hood() {
	const { world } = useValley()
	return (
		<Chapter at={6} id="hood" side="low" pins={PASSES.map(name => <span key={name} className="pass">{name}</span>)}>
			<h2 id="hood-title">None of this is a picture.</h2>
			<p>Every tree, cloud and cat here is generated in code and drawn live: {world ? (Math.round(world.triangles / 1e5) / 10).toLocaleString("en") : "2"} million triangles, no 3D files to download. Slide across to pull a frame apart.</p>
			<Out href="https://github.com/mohiwalla/portfolio">Read the source</Out>
		</Chapter>
	)
}

export function Desk() {
	const { chapter } = useValley()
	const [message, setMessage] = useState("")
	const [copied, setCopied] = useState(false)
	const [on, setOn] = useState(true)
	const box = useRef<HTMLTextAreaElement>(null)
	useEffect(() => {
		const undo = [
			bus.on("power", setOn),
			bus.on("type", () => box.current?.focus({ preventScroll: true })),
			bus.on("key", code => {
				if (code === "Backspace") setMessage(m => m.slice(0, -1))
				else if (code === "Space") setMessage(m => m + " ")
				else if (/^(Key|Digit)/.test(code)) setMessage(m => m + (m && !/[.!?]\s*$/.test(m) ? code.slice(-1).toLowerCase() : code.slice(-1)))
				else if (code === "Period") setMessage(m => m + ".")
				else if (code === "Comma") setMessage(m => m + ",")
			}),
		]
		return () => undo.forEach(run => run())
	}, [])
	useEffect(() => {
		if (!copied) return
		const timer = setTimeout(() => setCopied(false), 2400)
		return () => clearTimeout(timer)
	}, [copied])
	const letter = `mailto:${email}?subject=${encodeURIComponent("Hello from the valley")}${message ? "&body=" + encodeURIComponent(message) : ""}`
	return (
		<section id="contact" className="chapter end" aria-labelledby="contact-title">
			<div className="desk" data-chapter={7}>
				<form className="terminal" data-off={!on || undefined} inert={!on} onSubmit={e => { e.preventDefault(); sound.send(); location.href = letter }}>
					<h2 id="contact-title">Let’s talk.</h2>
					<label htmlFor="message">What are you building?</label>
					<textarea ref={box} id="message" value={message} tabIndex={chapter === 7 ? 0 : -1} spellCheck={false} maxLength={900} placeholder="Start typing…" onChange={e => setMessage(e.target.value)}
						onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} />
					<Button type="submit" className="press">Send as email</Button>
				</form>
				<footer>
					<span className="address">
						<a href={"mailto:" + email}>{email}</a>
						<Button className="round" aria-label="Copy email address" onClick={async () => {
							try { await navigator.clipboard.writeText(email); setCopied(true) } catch { /* The address is right there to select. */ }
						}}>{copied ? <Check /> : <Copy />}</Button>
						<span role="status">{copied ? "Copied" : ""}</span>
					</span>
					<SocialLinks />
					<span>© {new Date().getFullYear()} {officialName}</span>
					<a href="#top">Back to the hill</a>
				</footer>
			</div>
		</section>
	)
}
