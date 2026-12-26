import type { MotionValue } from "framer-motion"

const { sin, cos, round, PI } = Math
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const sky = [
	["#86c6fa", "#addfff", "#fff4cb"],
	["#f49b73", "#ffbc78", "#ffed93"],
	["#170f15", "#422634", "#c06142"],
]
const layers = ["cloud", "valley", "oak", "kamal"]

// Each layer has three independently painted lighting passes. Keep the silhouettes
// aligned and blend only adjacent passes to keep the pixel edges crisp.
function loadPass(name: string, index: number) {
	const image = new Image()
	image.src = `/art/world/${name}${index}.webp`
	return image.decode().then(() => image)
}

function mix(a: string, b: string, t: number) {
	const channel = (i: number) => round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
	return `rgb(${channel(1)} ${channel(3)} ${channel(5)})`
}

type Particle = { x: number, y: number, dx: number, dy: number, life: number }

export function runValley(canvas: HTMLCanvasElement, time: MotionValue<number>, sun: HTMLElement, cat: HTMLElement) {
	const host = canvas.parentElement!
	const hills = host.querySelector<HTMLCanvasElement>(".hills")!
	const grove = host.querySelector<HTMLCanvasElement>(".grove")!
	const sparks = host.querySelector<HTMLCanvasElement>(".sparks")!
	const surfaces = [canvas, hills, grove, sparks]
	const contexts = surfaces.map(layer => layer.getContext("2d")!)
	if (!contexts.every(Boolean)) return
	let lastLight = -1
	const portrait = matchMedia("(max-aspect-ratio: 1/1)")
	const reduced = matchMedia("(prefers-reduced-motion: reduce)")
	const stars = Array.from({ length: 185 }, (_, i) => ({
		x: (i * 137.15) % 639, y: (i * i * 43.26) % 251, phase: i * 4.37,
	}))
	let sprites: HTMLImageElement[][] = []
	let frame = 0
	let disposed = false
	let visible = true
	let last = 0
	let clock = 0
	let x = 0, y = 0, mx = 0, my = 0
	let particles: Particle[] = []
	function pointer(e: PointerEvent) {
		if (reduced.matches || host.closest("[inert]")) return
		const bounds = canvas.getBoundingClientRect()
		const px = (e.clientX - bounds.left) / bounds.width
		const py = (e.clientY - bounds.top) / bounds.height
		mx = clamp(px) * 2 - 1
		my = clamp(py) * 2 - 1
		const burst = e.type === "pointerdown"
		for (let i = 0; i < (burst ? 24 : 1); i++) {
			const angle = Math.random() * PI * 2
			const velocity = burst ? 32 + Math.random() * 64 : 11
			particles.push({ x: px * canvas.width, y: py * canvas.height, dx: cos(angle) * velocity, dy: sin(angle) * velocity, life: 1 })
		}
		particles = particles.slice(-90)
	}
	function leave() { mx = my = 0 }
	function request() {
		if (!frame && visible && !disposed && sprites.length) frame = requestAnimationFrame(paint)
	}
	function paint(now: number) {
		frame = 0
		if (!visible || disposed) return
		let ctx = contexts[0]
		const mobile = portrait.matches
		const w = mobile ? 320 : 640
		const h = mobile ? 416 : 380
		if (surfaces.some(layer => layer.width !== w)) {
			for (const surface of surfaces) {
				surface.width = w
				surface.height = h
			}
			lastLight = -1
		}
		const dt = Math.min(.05, (now - last) / 1000)
		last = now
		clock += dt
		const still = reduced.matches
		const t = still ? 0 : clock
		x = still ? 0 : x + (mx - x) * (1 - Math.exp(-dt * 15))
		y = still ? 0 : y + (my - y) * (1 - Math.exp(-dt * 15))
		const light = clamp(time.get())
		const pass = light < .5 ? 0 : 1
		const blend = light * 2 - pass
		if (lastLight !== light) host.parentElement!.style.backgroundColor = mix(sky[pass][0], sky[pass + 1][0], blend)
		const skyGradient = ctx.createLinearGradient(0, 0, 0, mobile ? 330 : 268)
		for (let i = 0; i < 3; i++) skyGradient.addColorStop(i * .5, mix(sky[pass][i], sky[pass + 1][i], blend))
		ctx.fillStyle = skyGradient
		ctx.fillRect(0, 0, w, h)
		ctx.imageSmoothingEnabled = false
		function glint(px: number, py: number, radius: number, color: string) {
			ctx.fillStyle = color
			ctx.fillRect(round(px) - radius, round(py), 1 + 2 * radius, 1)
			ctx.fillRect(round(px), round(py) - radius, 1, 1 + 2 * radius)
		}
		const night = clamp((light - .48) * 2)
		for (const star of stars) {
			const behindCopy = mobile ? star.y < 116 : star.x < 317 && star.y > 75
			ctx.globalAlpha = night * (.6 + .38 * sin(t * 1.8 + star.phase)) * (behindCopy ? .24 : 1)
			glint(star.x, star.y, star.phase % 7 < .6 ? 1 : 0, "#ffefc1")
		}
		ctx.globalAlpha = 1
		const homeY = mobile ? 211 : 81
		const horizon = mobile ? 340 : 246
		const cx = (mobile ? 180 : 353) - 56 * sin(PI * light)
		const cy = homeY + (horizon - homeY) * sin(PI * light)
		const r = mobile ? 13 : 16
		sun.style.left = cx / w * 100 + "%"
		sun.style.top = cy / h * 100 + "%"
		const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * (4 - night))
		halo.addColorStop(0, "#ffec9cc0")
		halo.addColorStop(1, "#ffd96c00")
		ctx.fillStyle = halo
		ctx.fillRect(0, 0, w, h)
		for (let i = -r; i <= r; i++) {
			const half = round(Math.sqrt(r*r - i*i))
			const cut = light < .5 || i > r - 6 ? half : Math.min(half, 6 - round(Math.sqrt(Math.max(0, r*r - (i+6)**2))))
			ctx.fillStyle = light < .5 ? "#fff8ca" : "#ffecae"
			ctx.fillRect(round(cx) - half, round(cy) + i, Math.max(0, half + cut + 1), 1)
		}
		function draw(index: number, left: number, top: number, width: number, height: number) {
			const [a, b, c] = sprites[index]
			ctx.drawImage(pass ? b : a, round(left), round(top), width, height)
			if (blend > 0) {
				ctx.globalAlpha = blend
				ctx.drawImage(pass ? c : b, round(left), round(top), width, height)
				ctx.globalAlpha = 1
			}
		}
		const drift = sin(t * .065) * 22
		if (mobile) draw(0, -86 + drift, 154, 480, 228)
		else draw(0, drift - 30, 0, w + 60, h)
		// Wing positions are quantised, while the flock travels continuously.
		ctx.globalAlpha = 1 - night
		for (let i = 0; i < 5; i++) {
			const u = (t * 13 + (mobile ? 148 : 285) + i * 15) % (w + 90) - 36
			const v = (mobile ? 235 : 60) + sin(i * 22.9) * 9 + sin(t + i) * 3
			const flap = sin(t * 5 + i * .87)
			for (let j = -5; j <= 5; j++) {
				glint(u+j, v + Math.abs(j)*flap*.65 + j*j*.045, 0, "#392e31")
			}
		}
		ctx.globalAlpha = 1
		// Let the compositor translate whole pixel planes by fractional CSS pixels.
		// The trunk, shadow, cat and sitter share one plane, including on reversal.
		const shift = (layer: HTMLCanvasElement, dx: number, dy: number) => {
			layer.style.transform = `translate3d(${dx / w * 100}%,${dy / h * 100}%,0) scale(1.045)`
		}
		shift(hills, -x * 4, -y * 2)
		const dx = -x * (mobile ? 6 : 9)
		const dy = -y * 4
		shift(grove, dx, dy)
		ctx = contexts[1]
		ctx.clearRect(0, 0, w, h)
		ctx.imageSmoothingEnabled = false
		const ox = mobile ? -49 : -6
		const oy = mobile ? 166 : -3
		const vw = mobile ? 421 : 652
		const vh = mobile ? 250 : 386
		draw(1, ox, oy, vw, vh)
		for (let i = 0; i < 68; i++) {
			const a = i * 51.7
			const px = ox + (203 + 62 * sin(a) + sin(t * 1.2 + a) * 8) * vw/640
			const py = oy + (291 + 12 * cos(a * 7)) * vh/380
			ctx.globalAlpha = Math.max(0, sin(a * 3 + t * 2)) * .85
			ctx.fillStyle = light > .4 ? "#ffcb72" : "#fffef5"
			ctx.fillRect(round(px),round(py), i%6+1,1)
		}
		for (let i=0; i<39; i++) {
			ctx.globalAlpha = night * (.7 + .3 * sin(i + t))
			glint(ox + (i%2 ? 258 + i*23%77 : 92 + i*9%39)*vw/640, oy+(271 + i%4)*vh/380,0,"#ffd05e")
		}
		ctx.globalAlpha = 1
		const sx = mobile ? -142 : 0
		const sy = mobile ? 115 : 0
		const sw = mobile ? 520 : 640
		const sh = mobile ? 309 : 380
		if (lastLight !== light) {
			ctx = contexts[2]
			ctx.clearRect(0, 0, w, h)
			ctx.imageSmoothingEnabled = false
			if (mobile) draw(2,-92,191,438,231)
			else draw(2,-11,11,662,376)
			draw(3,sx,sy,sw,sh)
			lastLight = light
		}
		cat.style.left = (w/2 + dx + (sx + sw * .596 - w/2) * 1.045) / w * 100 + "%"
		cat.style.top = (h/2 + dy + (sy + sh * .803 - h/2) * 1.045) / h * 100 + "%"
		ctx = contexts[3]
		ctx.clearRect(0, 0, w, h)
		for (let i = 0; i < 32; i++) {
			const seed = i * 17.95
			const f = (t / (6+i%5) + seed) % 1
			const px = w * (.71 + .27 * sin(seed) - .2 * f) + 17 * sin(seed + f * 10)
			const py = (mobile ? 241 : 114) + (mobile ? 164 : 248) * f
			ctx.globalAlpha = sin(PI * f) * (.65 + .35 * sin(seed + t * 4))
			if (night > .45) {
				glint(px, py, i%3 === 0 ? 1 : 0, "#ffd472")
				ovalGlow(ctx,px,py)
			} else {
				ctx.fillStyle = light > .3 ? "#ffbc4a" : i % 2 ? "#99c338" : "#e8e46b"
				ctx.fillRect(round(px),round(py),3,1)
				ctx.fillRect(round(px + sin(f * 31)),round(py)-1,2,1)
			}
		}
		if (still) particles = []
		for (const p of particles) {
			p.x += p.dx * dt
			p.y += p.dy * dt
			p.dy += dt * 56
			p.life -= dt * 1.5
			ctx.globalAlpha = clamp(p.life)
			glint(p.x,p.y,p.life > .65 ? 1 : 0,light > .4 ? "#ffd169" : "#fffde0")
		}
		particles = particles.filter(p => p.life > 0)
		ctx.globalAlpha = 1
		if (!still) request()
	}
	const observer = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting
		if (visible) request()
	})
	observer.observe(canvas)
	const unsubscribe = time.on("change", request)
	portrait.addEventListener("change", request)
	reduced.addEventListener("change", request)
	window.addEventListener("pointermove", pointer)
	host.addEventListener("pointerdown", pointer)
	document.documentElement.addEventListener("pointerleave", leave)
	Promise.all(layers.map(name => Promise.all([0,1,2].map(i => loadPass(name,i))))).then(result => {
		sprites = result
		request()
	}).catch(() => { /* A static landscape sits behind the transparent canvas. */ })
	return () => {
		disposed = true
		cancelAnimationFrame(frame)
		observer.disconnect()
		unsubscribe()
		portrait.removeEventListener("change", request)
		reduced.removeEventListener("change", request)
		window.removeEventListener("pointermove", pointer)
		host.removeEventListener("pointerdown", pointer)
		document.documentElement.removeEventListener("pointerleave", leave)
	}
}

function ovalGlow(ctx: CanvasRenderingContext2D, x: number, y: number) {
	const glow = ctx.createRadialGradient(x, y, 0, x, y, 6)
	glow.addColorStop(0, "#ffc15685")
	glow.addColorStop(1, "#ffbd4000")
	ctx.fillStyle = glow
	ctx.fillRect(x-6,y-6,12,12)
}
