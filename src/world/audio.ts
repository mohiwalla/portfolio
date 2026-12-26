/** Every sound in the valley is synthesized. Nothing is downloaded, and nothing plays until asked. */

type Bed = { gain: GainNode; level: number }

export class Sound {
	on = false
	private ctx: AudioContext | null = null
	private master!: GainNode
	private noise!: AudioBuffer
	private beds: Record<string, Bed> = {}
	private chirp = 2
	private cricket = 1

	private boot() {
		const ctx = this.ctx = new AudioContext()
		this.master = ctx.createGain()
		this.master.gain.value = 0
		this.master.connect(ctx.destination)
		this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
		const data = this.noise.getChannelData(0)
		let last = 0
		for (let i = 0; i < data.length; i++) {
			// Brown-ish noise is closer to wind and water than plain static.
			last = (last + (Math.random() * 2 - 1) * .06) * .985
			data[i] = last * 4 + (Math.random() * 2 - 1) * .05
		}
		this.bed("wind", "lowpass", 520, .7)
		this.bed("lake", "bandpass", 900, .6)
		this.bed("falls", "highpass", 700, .4)
		this.bed("fire", "bandpass", 1900, 1.6)
		this.bed("room", "lowpass", 120, .7)
	}

	private bed(name: string, type: BiquadFilterType, frequency: number, q: number) {
		const ctx = this.ctx!
		const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
		source.buffer = this.noise; source.loop = true
		source.playbackRate.value = .8 + Math.random() * .4
		filter.type = type; filter.frequency.value = frequency; filter.Q.value = q
		gain.gain.value = 0
		source.connect(filter).connect(gain).connect(this.master)
		source.start(0, Math.random() * 3)
		this.beds[name] = { gain, level: 0 }
	}

	toggle() {
		if (!this.ctx) this.boot()
		this.on = !this.on
		void this.ctx!.resume()
		this.master.gain.setTargetAtTime(this.on ? .5 : 0, this.ctx!.currentTime, .25)
		return this.on
	}

	/** Mix for a place in the valley. Called a few times a second. */
	mix(at: number, night: number, dt: number) {
		if (!this.on || !this.ctx) return
		const near = (i: number, reach = .75) => Math.max(0, 1 - Math.abs(at - i) / reach)
		const inside = Math.max(0, (at - 6.6) / .35)
		const air = 1 - Math.min(1, inside)
		const wants: Record<string, number> = {
			wind: (.16 + near(4) * .14 + near(6) * .1) * air, lake: (.05 + near(2) * .2 + near(0) * .04) * air,
			falls: near(3) * .3, fire: near(5) * .13, room: Math.min(1, inside) * .3,
		}
		for (const [name, level] of Object.entries(wants)) {
			const swell = name === "wind" || name === "lake" ? 1 + Math.sin(this.ctx.currentTime * (name === "wind" ? .31 : .8)) * .35 : 1
			this.beds[name].gain.gain.setTargetAtTime(level * swell, this.ctx.currentTime, .4)
		}
		this.chirp -= dt; this.cricket -= dt
		if (this.chirp < 0 && night < .4 && at < 4.4) { this.bird(); this.chirp = 1.4 + Math.random() * 4.5 }
		if (this.cricket < 0 && night > .5 && inside < .5) { this.insect(); this.cricket = .55 + Math.random() * .9 }
	}

	private tone(type: OscillatorType, from: number, to: number, length: number, volume: number, delay = 0, pan = 0) {
		if (!this.on || !this.ctx) return
		const ctx = this.ctx, t = ctx.currentTime + delay
		const wave = ctx.createOscillator(), gain = ctx.createGain(), side = ctx.createStereoPanner()
		wave.type = type
		wave.frequency.setValueAtTime(from, t)
		wave.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length)
		gain.gain.setValueAtTime(0, t)
		gain.gain.linearRampToValueAtTime(volume, t + Math.min(.012, length / 4))
		gain.gain.exponentialRampToValueAtTime(.0004, t + length)
		side.pan.value = pan
		wave.connect(gain).connect(side).connect(this.master)
		wave.start(t); wave.stop(t + length + .02)
	}

	private bird() {
		const base = 2300 + Math.random() * 1500, pan = Math.random() * 1.6 - .8
		const notes = 2 + Math.floor(Math.random() * 4)
		for (let i = 0; i < notes; i++) this.tone("sine", base * (1 + Math.random() * .2), base * (.8 + Math.random() * .6), .07 + Math.random() * .06, .05, i * .13, pan)
	}
	private insect() {
		const pan = Math.random() * 1.6 - .8
		for (let i = 0; i < 4; i++) this.tone("triangle", 4300, 4250, .03, .022, i * .055, pan)
	}

	jump() { this.tone("square", 420, 760, .11, .06) }
	crash() { this.tone("sawtooth", 190, 60, .3, .1) }
	key() { this.tone("square", 1500 + Math.random() * 500, 300, .022, .035); this.tone("triangle", 210, 120, .05, .12) }
	tick() { this.tone("triangle", 900, 1200, .05, .05) }
	star(i: number) { this.tone("sine", 523 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5) * .5), 523 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5) * .5), 1.3, .09) }
	drop() { this.tone("sine", 480, 1100, .12, .1); this.tone("sine", 900, 500, .16, .04, .07) }
	send() { [523, 659, 784, 1047].forEach((f, i) => this.tone("triangle", f, f, .22, .07, i * .075)) }
	purr() { for (let i = 0; i < 34; i++) this.tone("triangle", 62, 48, .045, .16, i * .052) }
	meow() { this.tone("sawtooth", 620, 880, .12, .025); this.tone("sawtooth", 860, 520, .28, .03, .1) }
	power(up: boolean) { this.tone("sine", up ? 90 : 900, up ? 900 : 60, .35, .08) }
	voice(level: number) { if (level > .35 && Math.random() < .3) this.tone("sawtooth", 130 + Math.random() * 90, 120, .07, .035 * level) }

	stop() { void this.ctx?.close(); this.ctx = null; this.on = false }
}
