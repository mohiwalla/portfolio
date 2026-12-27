import * as THREE from "three"
import { cat, kamal } from "./friends"
import { shared, type Ink } from "./ink"
import { flowers, focus, grass, groundTexture, height, lake, noiseTexture, PLACES, range, RIPPLES, terrain, water } from "./land"
import { pose, SHOTS } from "./path"
export * as path from "./path"
import { camp, flock, lighthouse, mill, motes, waterworks } from "./places"
import { lens, mixer, passes } from "./post"
import { ridge } from "./ridge"
import { GLASS, room } from "./room"
import { clouds, dome, setHour, sky } from "./sky"
import { constellations } from "./stars"
import { bushes, groves, LEAVES, oak, pines } from "./trees"
import { clamp, damp, lerp, smooth } from "./util"

/** Layer 1 is left out of the lake's reflection: grass, flowers and the lake itself. */
const DRY = 1
const FLAT = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const
const SHADOW_SIZE = 1024

/** One picture on its way to the screen: raw color, normals and depth, then the finished frame. */
class Stage {
	raw = new THREE.WebGLRenderTarget(4, 4, { ...FLAT, count: 2, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
	mix = new THREE.WebGLRenderTarget(4, 4, { ...FLAT, depthBuffer: false })
	size(w: number, h: number) { this.raw.setSize(w, h); this.mix.setSize(w, h) }
	dispose() { this.raw.dispose(); this.mix.dispose() }
}

export type Point3 = { x: number; y: number; z: number }
export type Target = "cat" | "kamal" | "mill" | "light" | "works" | "lake" | "key" | "nap" | "power" | "lamp" | "leaf" | null
export type Anchor = { el: HTMLElement; chapter: number; point: () => Point3; _x?: string; _y?: string; _h?: boolean }

const UP = new THREE.Vector3(0, 1, 0)
const MIST_DAY = new THREE.Vector3(1, .98, .93)
const MIST_DUSK = new THREE.Vector3(.17, .09, .19)

export class World {
	renderer: THREE.WebGLRenderer
	scene = new THREE.Scene()
	camera = new THREE.PerspectiveCamera(34, 1, .3, 1400)
	/** Chapter position, 0 to 7. Set from the scrollbar, then smoothed here. */
	goal = 0
	at = 0
	/** 0 lets the day follow the scroll. 1 is after dark. */
	dark = 0
	pointer = { x: 0, y: 0, over: false }
	peel = .5
	pan = { goal: 0, at: 0 }
	pixel = 3
	time = 0
	born = 9
	night = 0
	hour = 8.6
	pull = 0
	/** 0 at the desk, 1 back on the hill. Closes the loop through the computer screen. */
	dive = 0
	/** Reduced motion: cut between chapters and hold still. */
	calm = false
	anchors: Anchor[] = []
	readonly triangles: number

	cat = cat()
	kamal = kamal()
	mill = mill()
	light = lighthouse()
	works = waterworks()
	camp = camp()
	flock = flock()
	ridge = ridge()
	stars = constellations()
	room = room()

	get sunward() { return sky.uSun.value }
	get moonward() { return sky.uMoon.value }

	private mirror = new THREE.PerspectiveCamera()
	private sun = new THREE.OrthographicCamera(-30, 30, 30, -30, 1, 220)
	private passes = passes()
	private valley = new Stage()
	private desk = new Stage()
	private wire = new THREE.WebGLRenderTarget(4, 4, { ...FLAT })
	private reflection = new THREE.WebGLRenderTarget(4, 4, { ...FLAT })
	private shadow = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { ...FLAT, depthTexture: new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE, THREE.UnsignedIntType) })
	private glowA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false })
	private glowB = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false })
	private ease = { x: 0, y: 0, brush: 0, play: 0 }
	private view = { w: 1, h: 1, ratio: 1, tall: false }
	private lawns: THREE.Mesh<THREE.InstancedBufferGeometry>[] = []
	private ripple = 0
	private ray = new THREE.Raycaster()
	private hits: { target: Target; object: THREE.Object3D }[] = []
	private slow = 0
	private crtFrame = 0
	private crtDirty = true
	private warming = false
	private gone = false

	// Pre-collected render pass lists (zero scene traversal per frame).
	private casters: { mesh: THREE.Mesh; base: THREE.Material; caster: THREE.ShaderMaterial }[] = []
	private nonCasters: THREE.Object3D[] = []
	private nonCasterVis = new Uint8Array(0)
	private wireMaterials: Ink[] = []
	private roomPickTargets: THREE.Object3D[] = []

	// Scratch math objects reused across frames.
	private _forward = new THREE.Vector3()
	private _right = new THREE.Vector3()
	private _look = new THREE.Vector3()
	private _middle = new THREE.Vector3()
	private _beam = new THREE.Vector3()
	private _mirrorAim = new THREE.Vector3()
	private _touchPos = new THREE.Vector3()
	private _rayCoord = new THREE.Vector2()
	private _pinVec = new THREE.Vector3()
	private _cornerA = new THREE.Vector3()
	private _cornerB = new THREE.Vector3()
	private _aim = { x: 0, y: 0 }
	private _roomAim = { x: 0, y: 0 }

	constructor(canvas: HTMLCanvasElement, small = false) {
		const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" })
		renderer.debug.checkShaderErrors = import.meta.env.DEV
		renderer.outputColorSpace = THREE.LinearSRGBColorSpace
		renderer.autoClear = false
		renderer.info.autoReset = false
		shared.uShadow.value = this.shadow.depthTexture
		shared.uShadowSize.value = SHADOW_SIZE
		water.uMirror.value = this.reflection.texture
		mixer.tWire.value = this.wire.texture
		lens.tGlow.value = this.glowA.texture
		shared.uNoise.value = noiseTexture()
		shared.uGround.value = groundTexture()
		this.build(small)
		this.indexScene()
		let count = 0
		this.scene.traverse(o => {
			const mesh = o as THREE.InstancedMesh
			if (!mesh.isMesh) return
			const g = mesh.geometry as THREE.InstancedBufferGeometry
			const copies = mesh.isInstancedMesh ? mesh.count : g.isInstancedBufferGeometry ? g.instanceCount : 1
			count += (g.index?.count ?? g.attributes.position.count) / 3 * copies
		})
		this.triangles = Math.round(count)
	}

	private indexScene() {
		const wireSet = new Set<Ink>()
		this.scene.traverse(o => {
			const mesh = o as THREE.Mesh
			if (!mesh.isMesh && !(o as THREE.LineSegments).isLineSegments) return
			const mat = mesh.material as Ink | undefined
			if (mat?.caster) this.casters.push({ mesh, base: mat, caster: mat.caster })
			else this.nonCasters.push(mesh)
			if (mesh.isMesh && mat?.isShaderMaterial) wireSet.add(mat)
		})
		this.nonCasterVis = new Uint8Array(this.nonCasters.length)
		this.wireMaterials = Array.from(wireSet)
		this.roomPickTargets = [this.room.capBases, this.room.nap, this.room.power, this.room.lamp, this.room.plant]
	}

	/**
	 * Compiles every shader, then draws every object through every pass once, behind
	 * the splash. Without this the first visit to each place hitches. Compiling happens
	 * off the main thread and the draws are spread over frames, so the splash keeps moving.
	 */
	async warm() {
		const { renderer, casters, camera, room } = this
		const breathe = () => new Promise<void>(done => setTimeout(done, 24))
		camera.layers.enable(DRY)
		const jobs = [renderer.compileAsync(this.scene, camera), renderer.compileAsync(room.scene, room.camera), renderer.compileAsync(this.passes.scene, camera)]
		for (const c of casters) c.mesh.material = c.caster
		jobs.push(renderer.compileAsync(this.scene, this.sun))
		for (const c of casters) c.mesh.material = c.base
		await Promise.all(jobs)
		if (this.gone) return

		const culled: THREE.Object3D[] = []
		for (const scene of [this.scene, this.room.scene]) scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o) } })
		const { goal } = this
		for (const stop of [6, 7]) {
			await breathe()
			if (this.gone) return
			this.warming = true
			this.goal = this.at = stop
			this.update(1 / 60)
			this.stars.root.visible = true
			this.render()
			this.warming = false
		}
		await breathe()
		culled.forEach(o => { o.frustumCulled = true })
		this.goal = this.at = goal
		this.time = 0
		this.born = 9
		this.crtDirty = true
	}

	/** Plays the growing-in. Call when the splash starts to open. */
	arrive() { this.born = 0 }

	private build(small: boolean) {
		const { scene, kamal, cat, hits } = this
		const dry = <T extends THREE.Object3D>(o: T) => { o.traverse(x => x.layers.set(DRY)); return o }
		const some = small ? .5 : 1
		this.lawns = [
			grass({ count: 52000 * some, size: 46, tall: .36, wide: small ? .1 : .075, blades: 3, from: 3.4 }, 1),
			grass({ count: 60000 * some, size: 190, tall: .62, wide: .3, blades: 3, from: 19 }, 2),
		]
		scene.add(dome(), clouds(), terrain(), range(), dry(lake()), ...this.lawns.map(dry), dry(flowers(4600, 60)))
		scene.add(pines(small ? 4200 : 7600), groves(small ? 170 : 280))

		const tree = oak()
		tree.position.set(8.7, height(8.7, -3.4) - .1, -3.4)
		tree.scale.setScalar(1.32)
		tree.rotation.y = .5
		scene.add(tree, bushes([[13.5, 2.5, 1.7], [11.8, 4.4, 1.2], [-9.6, 4.6, 1.5], [-8.2, 6.4, 1], [15, -1, 1.5]], LEAVES.oak))

		kamal.root.position.set(4.3, height(4.3, -.6) - .02, -.6)
		kamal.root.rotation.y = -.92
		cat.root.position.set(1.95, height(1.95, .3), .3)
		cat.root.rotation.y = -.25
		this.works.root.scale.x = -1
		scene.add(kamal.root, cat.root, this.mill.root, this.light.root, this.works.root, this.camp.root, this.ridge.root, dry(this.ridge.country), this.flock.root, this.stars.root, dry(motes(150)))
		scene.updateMatrixWorld()

		// Simple stand-ins catch the pointer. Real meshes would be slower and fussier.
		const hidden = new THREE.MeshBasicMaterial({ visible: false })
		const zone = (target: Target, size: [number, number, number], at: THREE.Vector3) => {
			const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), hidden)
			mesh.position.copy(at)
			mesh.updateMatrixWorld()
			hits.push({ target, object: mesh })
		}
		const over = (o: THREE.Object3D, y: number) => o.position.clone().add(new THREE.Vector3(0, y, 0))
		zone("cat", [1, 1.2, 1], over(cat.root, .5))
		zone("kamal", [1.5, 1.9, 1.7], over(kamal.root, .9))
		zone("mill", [15, 19, 9], over(this.mill.root, 8.5))
		zone("light", [6, 16, 6], over(this.light.root, 7))
		zone("works", [42, 16, 12], new THREE.Vector3(PLACES.works.x, 10, PLACES.works.z))
	}

	resize(width: number, height: number, ratio: number) {
		this.renderer.setPixelRatio(1)
		this.renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false)
		const w = Math.ceil(width / this.pixel), h = Math.ceil(height / this.pixel)
		this.view = { w, h, ratio, tall: width / height < .82 }
		this.fit()
		this.desk.size(w, h)
		this.wire.setSize(w, h)
		this.glowA.setSize(w >> 1, h >> 1)
		this.glowB.setSize(w >> 1, h >> 1)
		lens.uScale.value = this.pixel * ratio
		lens.uScreen.value.set(width * ratio, height * ratio)
	}

	/** Inside the computer the valley is drawn to the shape of the glass instead of the window. */
	private fit() {
		const { w, h } = this.view
		const wide = w / h, glass = GLASS.w / GLASS.h
		const inside = this.pull > 0
		let vw = inside && wide < glass ? Math.round(h * glass) : w
		let vh = inside && wide >= glass ? Math.round(w / glass) : h
		// When settled on the desk, the CRT covers a fraction of the screen so 0.6x is still super-sampled.
		if (this.pull >= .995) {
			vw = Math.max(4, Math.round(vw * .6))
			vh = Math.max(4, Math.round(vh * .6))
		}
		vw = Math.max(4, vw); vh = Math.max(4, vh)
		if (this.valley.raw.width === vw && this.valley.raw.height === vh) return
		this.valley.size(vw, vh)
		this.reflection.setSize(Math.max(4, vw >> 1), Math.max(4, vh >> 1))
		water.uResolution.value.set(vw, vh)
		this.crtDirty = true
	}

	/** Drop detail step by step if this device can't keep up. */
	watch(dt: number) {
		this.slow = lerp(this.slow, dt > .024 ? 1 : 0, .02)
		if (this.time < 6 || this.slow < .6 || this.pixel > 4) return false
		this.slow = 0
		this.pixel++
		this.lawns.forEach(l => { l.geometry.instanceCount = Math.round(l.geometry.instanceCount * .6) })
		return true
	}

	splash(x: number, z: number, power = 1) {
		water.uRipple.value[this.ripple++ % RIPPLES].set(x, z, this.time, power)
	}

	/** Where a pointer ray meets the ground or the lake. */
	private touch() {
		const { origin, direction } = this.ray.ray
		const p = this._touchPos.copy(origin)
		for (let i = 0; i < 90; i++) {
			const h = Math.max(0, height(p.x, p.z))
			if (p.y < h + .05) return p
			p.addScaledVector(direction, Math.max(.25, (p.y - h) * .55))
			if (p.distanceToSquared(origin) > 260 * 260) break
		}
		return null
	}

	private aim() {
		this._rayCoord.set(this.pointer.x, -this.pointer.y)
		this.ray.setFromCamera(this._rayCoord, this.pull > .3 ? this.room.camera : this.camera)
	}

	/** What is under the pointer right now. */
	pick(): { target: Target; key?: string; point?: THREE.Vector3 } {
		this.aim()
		if (this.pull > .3) {
			const { room } = this
			const hit = this.ray.intersectObjects(this.roomPickTargets, true)[0]
			if (!hit) return { target: null }
			if (hit.object === room.capBases && hit.instanceId !== undefined) return { target: "key", key: room.keyCode(hit.instanceId) }
			for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
				if (o === room.nap) return { target: "nap" }
				if (o === room.power) return { target: "power" }
				if (o === room.lamp) return { target: "lamp" }
				if (o === room.plant) return { target: "leaf" }
			}
			return { target: null }
		}
		if (this.at < .4) for (const { target, object } of this.hits) if (this.ray.intersectObject(object).length) return { target }
		const point = this.touch()
		if (point && point.y < .12) return { target: "lake", point }
		return { target: null, point: point ?? undefined }
	}

	private cast() {
		const { sun, camera, renderer, scene, casters, nonCasters, nonCasterVis } = this
		const reach = 32
		camera.getWorldDirection(this._forward)
		const middle = this._middle.copy(camera.position).addScaledVector(this._forward, lerp(20, 40, smooth(.3, 1, this.at) * smooth(7, 6.6, this.at)))
		sun.position.copy(middle).addScaledVector(shared.uLight.value, 110)
		sun.up.set(0, 1, 0)
		sun.lookAt(middle)
		sun.left = sun.bottom = -reach
		sun.right = sun.top = reach
		sun.updateProjectionMatrix()
		sun.updateMatrixWorld()
		// Lock the shadow grid to whole texels so edges never crawl while flying.
		const texel = reach * 2 / SHADOW_SIZE
		const p = middle.applyMatrix4(sun.matrixWorldInverse)
		const dx = p.x - Math.round(p.x / texel) * texel, dy = p.y - Math.round(p.y / texel) * texel
		sun.left -= dx; sun.right -= dx; sun.top -= dy; sun.bottom -= dy
		sun.updateProjectionMatrix()
		shared.uShadowMat.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)

		for (let i = 0; i < casters.length; i++) casters[i].mesh.material = casters[i].caster
		for (let i = 0; i < nonCasters.length; i++) {
			const o = nonCasters[i]
			nonCasterVis[i] = o.visible ? 1 : 0
			o.visible = false
		}
		// Detach uShadow while rendering into this.shadow so WebGL never sees a feedback loop.
		const prevShadow = shared.uShadow.value
		shared.uShadow.value = null
		renderer.setRenderTarget(this.shadow)
		if (this.warming) {
			renderer.setScissorTest(true)
			renderer.setScissor(0, 0, 4, 4)
		}
		renderer.clearDepth()
		renderer.render(scene, sun)
		if (this.warming) renderer.setScissorTest(false)
		shared.uShadow.value = prevShadow
		for (let i = 0; i < nonCasters.length; i++) if (nonCasterVis[i]) nonCasters[i].visible = true
		for (let i = 0; i < casters.length; i++) casters[i].mesh.material = casters[i].base
	}

	update(dt: number) {
		const { camera, ease, room } = this
		const still = this.calm ? 0 : 1
		this.time += dt
		this.born += dt
		shared.uTime.value = this.calm ? 40 : this.time
		this.at = this.calm ? Math.round(this.goal) : damp(this.at, this.goal, 6.5, dt)
		if (Math.abs(this.at - this.goal) < .0004) this.at = this.goal
		const shot = pose(this.at, this.view.tall)
		const dive = this.calm ? 0 : smooth(0, 1, this.dive)
		this.pull = shot.pull * (1 - dive)
		this.fit()
		// The dive ends on the very frame the hill begins with.
		if (dive > 0) {
			shot.day = lerp(shot.day, SHOTS[0].day + 24, dive)
			shot.dark = lerp(shot.dark, SHOTS[0].dark, dive)
		}
		// Take the short way round the clock, so pulling the sun down really sets it.
		this.hour = lerp(shot.day - Math.round((shot.day - shot.dark) / 24) * 24, shot.dark, this.dark)
		setHour(this.hour)
		this.night = shared.uNight.value
		sky.uSunSize.value = shot.sun

		// As the splash opens, trees and grass spring up and settle.
		lens.uBlock.value = 1
		lens.uFade.value = 0
		const g = this.calm ? 1 : clamp((this.born - .08) / 1.15)
		shared.uGrow.value = g >= 1 ? 1 : Math.max(.001, 1 - Math.cos(g * Math.PI * 2.2) * (1 - g) ** 2.4)

		ease.x = damp(ease.x, this.pointer.x * still, 3.4, dt)
		ease.y = damp(ease.y, this.pointer.y * still, 3.4, dt)
		this.pan.at = damp(this.pan.at, this.pan.goal, 7, dt)
		const forward = this._forward.copy(shot.aim).sub(shot.eye)
		const sway = Math.min(1, forward.length() / 24) * .85
		forward.normalize()
		const right = this._right.copy(forward).cross(UP).normalize()
		// The pointer moves the camera itself, so depth stays consistent everywhere.
		camera.position.copy(shot.eye).addScaledVector(right, ease.x * sway)
		camera.position.y -= ease.y * .4 * sway
		if (this.ridge.shake > 0) camera.position.y += Math.sin(this.time * 70) * this.ridge.shake * this.ridge.shake * .3 * still
		const look = this._look.copy(shot.aim).addScaledVector(right, ease.x * .3 * sway)
		const inSky = smooth(4.6, 5, this.at) * smooth(5.4, 5, this.at)
		if (inSky > 0) look.sub(shot.eye).applyAxisAngle(UP, -this.pan.at * inSky).add(shot.eye)
		camera.lookAt(look)
		const wide = this.view.w / this.view.h, glass = GLASS.w / GLASS.h
		const half = Math.tan(shot.fov * Math.PI / 360)
		camera.aspect = this.pull > 0 ? glass : wide
		camera.fov = this.pull > 0 && wide > glass ? Math.atan(half * wide / glass) * 360 / Math.PI : shot.fov
		camera.updateProjectionMatrix()
		camera.projectionMatrix.elements[8] = -shot.x
		camera.projectionMatrix.elements[9] = -shot.y
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
		camera.updateMatrixWorld()
		shared.uLight.value.copy(shot.light).normalize()
		focus.set(camera.position.x + forward.x * 15, camera.position.z + forward.z * 15)

		mixer.uFogAmount.value = shot.fog
		mixer.uRays.value = shot.rays * (1 - this.night) * smooth(-.05, .05, sky.uSun.value.y)
		// The words step aside during a run, and so does the mist behind them.
		ease.play = damp(ease.play, Number(this.ridge.mode === "play" && !this.view.tall), 5, dt)
		mixer.uMist.value.set(shot.mist[0], shot.mist[1] * (1 - ease.play), shot.mist[2], 0)
		// Mist takes the color of the sky behind the words, so ink always reads on it.
		const mist = mixer.uMistColor.value.lerpVectors(sky.uSky.value[2], sky.uFog.value, .4)
		mist.lerp(MIST_DAY, .68 * (1 - smooth(.2, .7, this.night))).multiplyScalar(lerp(1, .42, smooth(.2, 1, this.night)))
		// From sunset on the words are cream, so the mist behind them turns to dusk.
		const dusk = smooth(3.5, 3.85, this.at) * smooth(6.5, 6.25, this.at)
		mist.lerp(MIST_DUSK, dusk * .9)
		mixer.uPeel.value.set(smooth(5.62, 5.92, this.at) * smooth(6.3, 6.08, this.at), damp(mixer.uPeel.value.y, this.peel, 6, dt), 0)

		// Compact only active lamps (power > 0.005) so daylight shaders skip 4/5 lamp loops.
		const n = this.night, flicker = .86 + .14 * Math.sin(this.time * 11) * Math.sin(this.time * 7.3)
		let lampCount = 0
		const pushLamp = (x: number, y: number, z: number, reach: number, r: number, g_: number, b: number, power: number) => {
			if (power <= .005) return
			shared.uLampPos.value[lampCount].set(x, y, z, reach)
			shared.uLampCol.value[lampCount].set(r * power, g_ * power, b * power)
			lampCount++
		}
		pushLamp(3.78, this.kamal.root.position.y + 1.1, -.24, 3.1, .62, .8, 1.02, n * 1.15)
		pushLamp(PLACES.camp.x, this.camp.root.position.y + 1.1, PLACES.camp.z, 15, 1.5, .74, .3, (.25 + n * .9) * flicker)
		pushLamp(PLACES.light.x, 13.5, PLACES.light.z, 24, 1.1, .8, .45, n * .8)
		pushLamp(PLACES.mill.x + 2, this.mill.root.position.y + 4, PLACES.mill.z + 10, 24, 1.2, .72, .34, n * .95)
		pushLamp(PLACES.works.x - 10, 8, PLACES.works.z + 9, 26, 1.15, .7, .36, n * .9)
		shared.uLampCount.value = lampCount

		this._aim.x = ease.x; this._aim.y = -ease.y
		const step = dt * still
		const valleyLit = this.pull < .995 || room.uniforms.uPower.value > .005
		if (valleyLit) {
			if (this.at < 1.2 || this.at > 6.2) {
				this.kamal.screen.power.value = lerp(.35, 1, n)
				this.kamal.update(this.time * still, dt, this._aim)
				this.cat.update(this.time * still, dt, this._aim)
			}
			if (this.at < 2.2 || this.at > 5.4 || this.mill.state.busy) this.mill.update(this.time, step)
			if (this.at < 3.4 || this.at > 5.4 || this.light.voice > .01) this.light.update(this.time, step)
			if ((this.at > 1.8 && this.at < 4.2) || this.at > 5.4 || this.works.demand > .01) this.works.update(this.time, step)
			this.flock.update(this.time, step)
			// Asking to play is asking for motion, even with reduced motion on.
			this.ridge.narrow = this.view.tall
			this.ridge.awake = smooth(.2, .03, Math.abs(this.at - 4))
			if (Math.abs(this.at - 4) < 1) this.ridge.update(this.ridge.mode === "demo" ? step : dt)
		}
		this.stars.seen = smooth(4.5, 4.85, this.at) * smooth(5.6, 5.25, this.at)
		if (this.stars.seen > 0 || this.stars.root.visible) this.stars.update(dt)
		sky.uClear.value = this.stars.seen
		room.uniforms.uType.value = smooth(.9, 1, this.pull) * .8
		if (this.pull > 0) {
			this._roomAim.x = this.pointer.x * still; this._roomAim.y = this.pointer.y * still
			room.update(this.time * still, dt, this.pull, wide, this._roomAim)
		}

		const brush = shared.uBrush.value
		if (this.pull === 0 && this.pointer.over && !this.calm) {
			this.aim()
			const p = this.touch()
			ease.brush = damp(ease.brush, p && p.y > .3 ? 1 : 0, 8, dt)
			if (p) brush.set(damp(brush.x, p.x, 14, dt), 0, damp(brush.z, p.z, 14, dt), ease.brush)
		} else brush.w = damp(brush.w, 0, 6, dt)
	}

	/** Pins page elements to things in the valley. Only updates anchors near the active chapter. */
	pin(width: number, height: number) {
		const p = this._pinVec
		for (let i = 0; i < this.anchors.length; i++) {
			const a = this.anchors[i]
			if (Math.abs(this.at - a.chapter) > .65) continue
			const pt = a.point()
			p.set(pt.x, pt.y, pt.z).project(this.camera)
			const hide = p.z > 1
			if (hide !== a._h) {
				a.el.style.visibility = hide ? "hidden" : ""
				a._h = hide
			}
			if (hide) continue
			const x = ((p.x * .5 + .5) * width).toFixed(1)
			const y = ((.5 - p.y * .5) * height).toFixed(1)
			if (x !== a._x || y !== a._y) {
				a.el.style.transform = `translate3d(${x}px,${y}px,0)`
				a._x = x; a._y = y
			}
		}
	}

	/** The glass as a rectangle on the page, so real text can sit on the screen. */
	screen(width: number, height: number) {
		const { glass, camera } = this.room
		const a = glass.localToWorld(this._cornerA.set(-GLASS.w / 2, GLASS.h / 2, 0)).project(camera)
		const b = glass.localToWorld(this._cornerB.set(GLASS.w / 2, -GLASS.h / 2, 0)).project(camera)
		return { left: (a.x * .5 + .5) * width, top: (.5 - a.y * .5) * height, width: (b.x - a.x) * .5 * width, height: (a.y - b.y) * .5 * height }
	}

	private compose(stage: Stage, camera: THREE.PerspectiveCamera) {
		mixer.tColor.value = stage.raw.textures[0]
		mixer.tNormal.value = stage.raw.textures[1]
		mixer.tDepth.value = stage.raw.depthTexture
		mixer.uNear.value = camera.near
		mixer.uFar.value = camera.far
		mixer.uView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert()
		this.passes.draw(this.renderer, "mix", stage.mix)
	}

	render() {
		const { renderer, scene, camera, mirror, passes, valley, room } = this
		renderer.info.reset()
		const settledCrt = this.pull >= .995
		const needValley = !settledCrt || (room.uniforms.uPower.value > .005 && (this.crtDirty || this.calm || (++this.crtFrame & 1) === 0))
		if (needValley) this.crtDirty = false

		if (needValley) {
			shared.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0)
			shared.uShadowOn.value = 1
			this.cast()

			// Skip lake reflection when looking away from the valley (ridge & night sky).
			if (this.at < 3.6 || this.at > 5.5) {
				mirror.copy(camera)
				mirror.position.y = -camera.position.y
				camera.getWorldDirection(this._forward)
				this._mirrorAim.copy(camera.position).add(this._forward)
				mirror.up.set(0, 1, 0)
				mirror.lookAt(this._mirrorAim.x, -this._mirrorAim.y, this._mirrorAim.z)
				mirror.projectionMatrix.copy(camera.projectionMatrix)
				mirror.projectionMatrix.elements[9] *= -1
				mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
				mirror.updateMatrixWorld()
				mirror.layers.set(0)
				shared.uClip.value = -.1
				shared.uEye.value.copy(mirror.position)
				shared.uShadowOn.value = 0
				renderer.setRenderTarget(this.reflection)
				renderer.clear()
				renderer.render(scene, mirror)
			}
			shared.uClip.value = -1e4
			shared.uShadowOn.value = 1
			shared.uEye.value.copy(camera.position)
			camera.layers.enable(DRY)
			renderer.setRenderTarget(valley.raw)
			renderer.clear()
			renderer.render(scene, camera)
			if (mixer.uPeel.value.x > .001) this.trace()

			this._beam.copy(sky.uSun.value).multiplyScalar(500).add(camera.position)
			camera.getWorldDirection(this._forward)
			const ahead = sky.uSun.value.dot(this._forward) > 0
			this._beam.project(camera)
			mixer.uSunAt.value.set(this._beam.x * .5 + .5, this._beam.y * .5 + .5, Number(ahead))
			this.compose(valley, camera)
		}

		let shown = valley
		if (this.pull > 0) {
			shown = this.desk
			room.uniforms.tValley.value = valley.mix.texture
			mixer.uFogAmount.value = mixer.uRays.value = mixer.uMist.value.y = 0
			room.enter()
			renderer.setRenderTarget(shown.raw)
			renderer.clear()
			renderer.render(room.scene, room.camera)
			this.compose(shown, room.camera)
			room.exit()
		}

		const { blur } = passes
		const { width, height } = this.glowA
		const soften = (from: THREE.Texture, to: THREE.WebGLRenderTarget, x: number, y: number, first = 0) => {
			blur.tMap.value = from; blur.uFirst.value = first; blur.uStep.value.set(x / width, y / height)
			passes.draw(renderer, "blur", to)
		}
		soften(shown.mix.texture, this.glowB, 1.4, 0, 1)
		soften(this.glowB.texture, this.glowA, 0, 1.4)
		soften(this.glowA.texture, this.glowB, 3, 0)
		soften(this.glowB.texture, this.glowA, 0, 3)
		lens.tMix.value = shown.mix.texture
		passes.draw(renderer, "show", null)
	}

	/** Draws the same scene again as bare triangles for the pulled-apart view, scissored to the wireframe strip. */
	private trace() {
		const { renderer, scene, camera, wire, wireMaterials } = this
		const shift = (mixer.uPeel.value.y - .5) * .55
		const maxUvX = (-0.3 - shift) / 1.12 + .5 + .095
		if (maxUvX <= 0) return
		const sw = Math.min(wire.width, Math.ceil(maxUvX * wire.width))
		for (let i = 0; i < wireMaterials.length; i++) wireMaterials[i].wireframe = true
		renderer.setRenderTarget(wire)
		renderer.setScissorTest(true)
		renderer.setScissor(0, 0, sw, wire.height)
		renderer.setClearColor(0x120c18, 1)
		renderer.clear()
		renderer.render(scene, camera)
		renderer.setScissorTest(false)
		renderer.setClearColor(0x000000, 0)
		for (let i = 0; i < wireMaterials.length; i++) wireMaterials[i].wireframe = false
	}

	dispose() {
		this.gone = true
		this.valley.dispose()
		this.desk.dispose()
		for (const target of [this.wire, this.reflection, this.shadow, this.glowA, this.glowB]) target.dispose()
		this.passes.dispose()
		for (const scene of [this.scene, this.room.scene]) scene.traverse(o => {
			const mesh = o as THREE.Mesh
			mesh.geometry?.dispose()
			const material = mesh.material as Ink | undefined
			material?.caster?.dispose()
			material?.dispose?.()
		})
		this.renderer.dispose()
	}
}
