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
	const ctx = canvas.getContext("2d")
	if (!ctx) return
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
	const host = canvas.parentElement!
	function pointer(e: PointerEvent) {
		if (reduced.matches) return
		const bounds = canvas.getBoundingClientRect()
		const px = (e.clientX - bounds.left) / bounds.width
		const py = (e.clientY - bounds.top) / bounds.height
		mx = px * 2 - 1
		my = py * 2 - 1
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
		if (!visible || disposed || !ctx) return
		const mobile = portrait.matches
		const w = mobile ? 320 : 640
		const h = mobile ? 416 : 380
		if (canvas.width !== w) {
			canvas.width = w
			canvas.height = h
		}
		const dt = Math.min(.05, (now - last) / 1000)
		last = now
		clock += dt
		const still = reduced.matches
		const t = still ? 0 : clock
		x = still ? 0 : x + (mx - x) * (1 - Math.exp(-dt * 5))
		y = still ? 0 : y + (my - y) * (1 - Math.exp(-dt * 5))
		const light = clamp(time.get())
		const pass = light < .5 ? 0 : 1
		const blend = light * 2 - pass
		host.parentElement!.style.backgroundColor = mix(sky[pass][0], sky[pass + 1][0], blend)
		const skyGradient = ctx.createLinearGradient(0, 0, 0, mobile ? 330 : 268)
		for (let i = 0; i < 3; i++) skyGradient.addColorStop(i * .5, mix(sky[pass][i], sky[pass + 1][i], blend))
		ctx.fillStyle = skyGradient
		ctx.fillRect(0, 0, w, h)
		ctx.imageSmoothingEnabled = false
		function glint(px: number, py: number, radius: number, color: string) {
			ctx!.fillStyle = color
			ctx!.fillRect(round(px) - radius, round(py), 1 + 2 * radius, 1)
			ctx!.fillRect(round(px), round(py) - radius, 1, 1 + 2 * radius)
		}
		const night = clamp((light - .48) * 2)
		for (const star of stars) {
			const behindCopy = mobile ? star.y < 116 : star.x < 317 && star.y > 75
			ctx.globalAlpha = night * (.6 + .38 * sin(t * 1.8 + star.phase)) * (behindCopy ? .24 : 1)
			glint(star.x + x * 2, star.y + y, star.phase % 7 < .6 ? 1 : 0, "#ffefc1")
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
			ctx!.drawImage(pass ? b : a, round(left), round(top), width, height)
			if (blend > 0) {
				ctx!.globalAlpha = blend
				ctx!.drawImage(pass ? c : b, round(left), round(top), width, height)
				ctx!.globalAlpha = 1
			}
		}
		const drift = sin(t * .085) * 22 + x * 7
		if (mobile) draw(0, -86 + drift, 154 + y * 3, 480, 228)
		else draw(0, drift - 30, y * 4, w + 60, h)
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
		const ox = mobile ? -49 : -6
		const oy = mobile ? 166 : -3
		const vw = mobile ? 421 : 652
		const vh = mobile ? 250 : 386
		draw(1, ox - x * 4, oy - y * 2, vw, vh)
		for (let i = 0; i < 68; i++) {
			const a = i * 51.7
			const px = ox + (203 + 62 * sin(a) + sin(t * 1.2 + a) * 8) * vw/640 - x * 4
			const py = oy + (291 + 12 * cos(a * 7)) * vh/380 - y * 2
			ctx.globalAlpha = Math.max(0, sin(a * 3 + t * 2)) * .85
			ctx.fillStyle = light > .4 ? "#ffcb72" : "#fffef5"
			ctx.fillRect(round(px),round(py), i%6+1,1)
		}
		for (let i=0; i<39; i++) {
			ctx.globalAlpha = night * (.7 + .3 * sin(i + t))
			glint(ox + (i%2 ? 258 + i*23%77 : 92 + i*9%39)*vw/640-x*4, oy+(271 + i%4)*vh/380-y*2,0,"#ffd05e")
		}
		ctx.globalAlpha = 1
		if (mobile) draw(2,-92-x*6,191-y*4,438,231)
		else draw(2,-11-x*10,11-y*5,662,376)
		const sx = round((mobile ? -142 : 0) - x * 7)
		const sy = round((mobile ? 115 : 0) - y * 3)
		const sw = mobile ? 520 : 640
		const sh = mobile ? 309 : 380
		draw(3,sx,sy,sw,sh)
		cat.style.left = (sx + sw * .596) / w * 100 + "%"
		cat.style.top = (sy + sh * .803) / h * 100 + "%"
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
	host.addEventListener("pointermove", pointer)
	host.addEventListener("pointerdown", pointer)
	host.addEventListener("pointerleave", leave)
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
		host.removeEventListener("pointermove", pointer)
		host.removeEventListener("pointerdown", pointer)
		host.removeEventListener("pointerleave", leave)
	}
}

function ovalGlow(ctx: CanvasRenderingContext2D, x: number, y: number) {
	const glow = ctx.createRadialGradient(x, y, 0, x, y, 6)
	glow.addColorStop(0, "#ffc15685")
	glow.addColorStop(1, "#ffbd4000")
	ctx.fillStyle = glow
	ctx.fillRect(x-6,y-6,12,12)
}
