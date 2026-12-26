/**
 * Opens the splash that index.html puts up before anything else loads. The face
 * becomes the header logo, the cat becomes the one on the trail, and the sky
 * breaks away in pixels to show the valley underneath.
 */

const wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms))
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** The face needs this long to finish assembling, counted from navigation. */
const ASSEMBLED = 980

let opening: Promise<void> | null = null

export function openSplash(onOpen?: () => void) {
	return opening ??= open(onOpen)
}

async function open(onOpen?: () => void) {
	const splash = document.getElementById("splash")
	if (!splash) { onOpen?.(); return }
	await Promise.race([document.fonts?.ready, wait(900)])
	await wait(Math.max(0, ASSEMBLED - performance.now()))

	const logo = document.querySelector<HTMLElement>(".wordmark img")
	if (still() || !logo) {
		onOpen?.()
		await splash.animate({ opacity: [1, 0] }, { duration: still() ? 1 : 200, fill: "forwards" }).finished
		splash.remove()
		delete document.documentElement.dataset.splash
		return
	}

	const walker = document.querySelector<HTMLElement>(".walker")
	const face = splash.querySelector<HTMLElement>(".face")!, cat = splash.querySelector<HTMLElement>(".cat")!
	splash.querySelectorAll(".row").forEach(row => row.remove())
	onOpen?.()
	const from = face.getBoundingClientRect()
	await Promise.all([
		dissolve(splash, from.left + from.width / 2, from.top + from.height / 2),
		fly(face, logo, 780, "face"),
		walker && getComputedStyle(walker.parentElement!).opacity !== "0" ? fly(cat, walker, 640, "cat") : cat.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" }).finished,
		splash.querySelector(".path")!.animate({ opacity: [1, 0] }, { duration: 160, fill: "forwards" }).finished,
	])
	splash.remove()
	delete document.documentElement.dataset.splash
}

/** Moves a splash element onto its real counterpart along an arc, then swaps them. */
async function fly(el: HTMLElement, target: HTMLElement, duration: number, name: string) {
	const a = el.getBoundingClientRect(), b = target.getBoundingClientRect()
	const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2
	const size = b.width / a.width
	const lift = el.firstElementChild!, body = lift.firstElementChild!
	const options = { duration, fill: "forwards" } as const
	// Across and down run on different curves. That is what bends the path.
	el.animate({ transform: ["none", `translateX(${dx}px)`] }, { ...options, easing: "cubic-bezier(.62,0,.24,1)" })
	const arrive = lift.animate({ transform: ["none", `translateY(${dy}px)`] }, { ...options, easing: dy < 0 ? "cubic-bezier(.34,0,.12,1)" : "cubic-bezier(.5,-.5,.6,1)" })
	body.animate([
		{ transform: "scale(1)", easing: "cubic-bezier(.3,0,.4,1)" },
		{ transform: `scale(${(1 + (size < 1 ? .09 : 0)).toFixed(3)})`, offset: .16, easing: "cubic-bezier(.6,0,.2,1)" },
		{ transform: `scale(${size})` },
	], options)
	await arrive.finished
	const root = document.documentElement
	root.dataset.splash = (root.dataset.splash ?? "").replace(name, "").trim()
	el.remove()
	if (name === "face") target.animate({ transform: ["scale(1.22,.84)", "scale(.94,1.08)", "none"] }, { duration: 260, easing: "ease-out" })
}

/** Clears the sky in blocks, outwards from the face, behind a thin bright edge. */
function dissolve(splash: HTMLElement, cx: number, cy: number) {
	const cell = innerWidth < 600 ? 10 : 14
	const cols = Math.ceil(innerWidth / cell), rows = Math.ceil(innerHeight / cell)
	const canvas = document.createElement("canvas")
	canvas.width = cols; canvas.height = rows
	canvas.style.width = cols * cell + "px"; canvas.style.height = rows * cell + "px"
	const ctx = canvas.getContext("2d")
	if (!ctx) { splash.style.background = "none"; return Promise.resolve() }
	ctx.fillStyle = getComputedStyle(splash).backgroundColor
	ctx.fillRect(0, 0, cols, rows)
	const spark = document.documentElement.classList.contains("night") ? "#ffb27a" : "#fff6e2"
	splash.prepend(canvas)
	splash.style.background = "none"

	const count = cols * rows
	const reach = new Float32Array(count)
	let far = 0
	for (let i = 0; i < count; i++) {
		const x = (i % cols + .5) * cell - cx, y = ((i / cols | 0) + .5) * cell - cy
		// The same hash the shaders use for speckle keeps the edge ragged.
		const h = Math.sin(i * 12.9898) * 43758.5453
		reach[i] = Math.hypot(x, y) + (h - Math.floor(h)) * 150
		far = Math.max(far, reach[i])
	}
	const order = Uint32Array.from({ length: count }, (_, i) => i).sort((a, b) => reach[a] - reach[b])
	return new Promise<void>(done => {
		const start = performance.now(), length = 860
		let lit = 0, cleared = 0
		const step = (now: number) => {
			const t = Math.min(1, (now - start) / length)
			const edge = far * t * t * (2 - t) * 1.12
			ctx.fillStyle = spark
			while (lit < count && reach[order[lit]] < edge + 46) { const i = order[lit++]; ctx.fillRect(i % cols, i / cols | 0, 1, 1) }
			while (cleared < count && reach[order[cleared]] < edge) { const i = order[cleared++]; ctx.clearRect(i % cols, i / cols | 0, 1, 1) }
			if (t < 1 && cleared < count) requestAnimationFrame(step)
			else { canvas.remove(); done() }
		}
		requestAnimationFrame(step)
	})
}
