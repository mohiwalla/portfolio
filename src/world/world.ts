import * as THREE from "three"
import { cat, kamal } from "./friends"
import { shared, type Ink } from "./ink"
import { flowers, focus, grass, groundTexture, height, lake, noiseTexture, PLACES, range, RIPPLES, terrain, water } from "./land"
import { pose } from "./path"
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

/** One picture on its way to the screen: raw color, normals and depth, then the finished frame. */
class Stage {
	raw = new THREE.WebGLRenderTarget(4, 4, { ...FLAT, count: 2, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
	mix = new THREE.WebGLRenderTarget(4, 4, { ...FLAT, depthBuffer: false })
	size(w: number, h: number) { this.raw.setSize(w, h); this.mix.setSize(w, h) }
	dispose() { this.raw.dispose(); this.mix.dispose() }
}

export type Target = "cat" | "kamal" | "mill" | "light" | "works" | "lake" | "key" | "nap" | "power" | "leaf" | null
export type Anchor = { el: HTMLElement; point: () => THREE.Vector3 }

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
	born = 0
	night = 0
	hour = 8.6
	pull = 0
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
	private wire = new THREE.WebGLRenderTarget(4, 4, { ...FLAT, count: 2 })
	private reflection = new THREE.WebGLRenderTarget(4, 4, { ...FLAT, count: 2 })
	private shadow = new THREE.WebGLRenderTarget(2048, 2048, { ...FLAT, depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) })
	private glowA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
	private glowB = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
	private ease = { x: 0, y: 0, brush: 0 }
	private view = { w: 1, h: 1, ratio: 1, tall: false }
	private lawns: THREE.Mesh<THREE.InstancedBufferGeometry>[] = []
	private ripple = 0
	private ray = new THREE.Raycaster()
	private hits: { target: Target; object: THREE.Object3D }[] = []
	private slow = 0

	constructor(canvas: HTMLCanvasElement, small = false) {
		const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" })
		renderer.outputColorSpace = THREE.LinearSRGBColorSpace
		renderer.autoClear = false
		renderer.info.autoReset = false
		shared.uShadow.value = this.shadow.depthTexture
		water.uMirror.value = this.reflection.textures[0]
		mixer.tWire.value = this.wire.textures[0]
		lens.tGlow.value = this.glowA.texture
		shared.uNoise.value = noiseTexture()
		shared.uGround.value = groundTexture()
		this.build(small)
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

	/**
	 * Draws every object through every pass once, behind the intro. Without this,
	 * the GPU driver compiles shaders mid-flight and the first visit to each place hitches.
	 */
	warm() {
		const culled: THREE.Object3D[] = []
		for (const scene of [this.scene, this.room.scene]) scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o) } })
		const { goal } = this
		for (const stop of [6, 7]) {
			this.goal = this.at = stop
			this.update(1 / 60)
			this.stars.root.visible = true
			this.render()
		}
		culled.forEach(o => { o.frustumCulled = true })
		this.goal = this.at = goal
		this.time = this.born = 0
	}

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
		scene.add(kamal.root, cat.root, this.mill.root, this.light.root, this.works.root, this.camp.root, this.ridge.root, this.flock.root, this.stars.root, dry(motes(150)))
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
		const vw = inside && wide < glass ? Math.round(h * glass) : w
		const vh = inside && wide >= glass ? Math.round(w / glass) : h
		if (this.valley.raw.width === vw && this.valley.raw.height === vh) return
		this.valley.size(vw, vh)
		this.reflection.setSize(vw, vh)
		water.uResolution.value.set(vw, vh)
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
		const p = origin.clone()
		for (let i = 0; i < 90; i++) {
			const h = Math.max(0, height(p.x, p.z))
			if (p.y < h + .05) return p
			p.addScaledVector(direction, Math.max(.25, (p.y - h) * .55))
			if (p.distanceTo(origin) > 260) break
		}
		return null
	}

	private aim() {
		this.ray.setFromCamera(new THREE.Vector2(this.pointer.x, -this.pointer.y), this.pull > .3 ? this.room.camera : this.camera)
	}

	/** What is under the pointer right now. */
	pick(): { target: Target; key?: string; point?: THREE.Vector3 } {
		this.aim()
		if (this.pull > .3) {
			const { room } = this
			const hit = this.ray.intersectObjects([...room.caps, room.nap, room.power, room.plant], true)[0]
			for (let o: THREE.Object3D | null = hit?.object ?? null; o; o = o.parent) {
				if (o.userData.key) return { target: "key", key: o.userData.key }
				if (o === room.nap) return { target: "nap" }
				if (o === room.power) return { target: "power" }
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
		const { sun, camera, renderer, scene } = this
		const reach = 32
		const forward = camera.getWorldDirection(new THREE.Vector3())
		const middle = camera.position.clone().addScaledVector(forward, lerp(20, 40, smooth(.3, 1, this.at) * smooth(7, 6.6, this.at)))
		sun.position.copy(middle).addScaledVector(shared.uLight.value, 110)
		sun.up.set(0, 1, 0)
		sun.lookAt(middle)
		sun.left = sun.bottom = -reach
		sun.right = sun.top = reach
		sun.updateProjectionMatrix()
		sun.updateMatrixWorld()
		// Lock the shadow grid to whole texels so edges never crawl while flying.
		const texel = reach * 2 / 2048
		const p = middle.applyMatrix4(sun.matrixWorldInverse)
		const dx = p.x - Math.round(p.x / texel) * texel, dy = p.y - Math.round(p.y / texel) * texel
		sun.left -= dx; sun.right -= dx; sun.top -= dy; sun.bottom -= dy
		sun.updateProjectionMatrix()
		shared.uShadowMat.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)

		const swapped: [THREE.Mesh, THREE.Material][] = [], hidden: THREE.Object3D[] = []
		scene.traverseVisible(o => {
			const mesh = o as THREE.Mesh
			if (!mesh.isMesh && !(o as THREE.LineSegments).isLineSegments) return
			const caster = (mesh.material as Ink).caster
			if (caster) { swapped.push([mesh, mesh.material as THREE.Material]); mesh.material = caster }
			else hidden.push(mesh)
		})
		hidden.forEach(o => { o.visible = false })
		renderer.setRenderTarget(this.shadow)
		renderer.clear()
		renderer.render(scene, sun)
		hidden.forEach(o => { o.visible = true })
		swapped.forEach(([mesh, material]) => { mesh.material = material })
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
		this.pull = shot.pull
		this.fit()
		// Take the short way round the clock, so pulling the sun down really sets it.
		this.hour = lerp(shot.day - Math.round((shot.day - shot.dark) / 24) * 24, shot.dark, this.dark)
		setHour(this.hour)
		this.night = shared.uNight.value
		sky.uSunSize.value = shot.sun

		// The world draws itself in: fat pixels resolve, then the trees spring up.
		const birth = this.calm ? 1 : clamp(this.born / 2.2)
		lens.uBlock.value = birth < 1 ? Math.max(1, Math.round(2 ** (5 * (1 - smooth(0, .62, birth))))) : 1
		lens.uFade.value = 1 - smooth(0, .3, birth)
		const g = clamp((birth - .24) / .76)
		shared.uGrow.value = g >= 1 ? 1 : Math.max(.001, 1 - Math.cos(g * Math.PI * 2.2) * (1 - g) ** 2.4)

		ease.x = damp(ease.x, this.pointer.x * still, 3.4, dt)
		ease.y = damp(ease.y, this.pointer.y * still, 3.4, dt)
		this.pan.at = damp(this.pan.at, this.pan.goal, 7, dt)
		const forward = shot.aim.clone().sub(shot.eye)
		const sway = Math.min(1, forward.length() / 24) * .85
		forward.normalize()
		const up = new THREE.Vector3(0, 1, 0)
		const right = forward.clone().cross(up).normalize()
		// The pointer moves the camera itself, so depth stays consistent everywhere.
		camera.position.copy(shot.eye).addScaledVector(right, ease.x * sway)
		camera.position.y -= ease.y * .4 * sway
		const look = shot.aim.clone().addScaledVector(right, ease.x * .3 * sway)
		const inSky = smooth(4.6, 5, this.at) * smooth(5.4, 5, this.at)
		if (inSky > 0) look.sub(shot.eye).applyAxisAngle(up, -this.pan.at * inSky).add(shot.eye)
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
		mixer.uMist.value.set(...shot.mist, 0)
		// Mist takes the color of the sky behind the words, so ink always reads on it.
		const mist = mixer.uMistColor.value.lerpVectors(sky.uSky.value[2], sky.uFog.value, .4)
		mist.lerp(new THREE.Vector3(1, .98, .93), .68 * (1 - smooth(.2, .7, this.night))).multiplyScalar(lerp(1, .42, smooth(.2, 1, this.night)))
		// From sunset on the words are cream, so the mist behind them turns to dusk.
		const dusk = smooth(3.5, 3.85, this.at) * smooth(6.5, 6.25, this.at)
		mist.lerp(new THREE.Vector3(.17, .09, .19), dusk * .9)
		mixer.uPeel.value.set(smooth(5.62, 5.92, this.at) * smooth(6.3, 6.08, this.at), damp(mixer.uPeel.value.y, this.peel, 6, dt), 0)

		const n = this.night, flicker = .86 + .14 * Math.sin(this.time * 11) * Math.sin(this.time * 7.3)
		const lamp = (i: number, x: number, y: number, z: number, reach: number, color: [number, number, number], power: number) => {
			shared.uLampPos.value[i].set(x, y, z, reach)
			shared.uLampCol.value[i].set(...color).multiplyScalar(power)
		}
		lamp(0, 3.78, this.kamal.root.position.y + 1.1, -.24, 3.1, [.62, .8, 1.02], n * 1.15)
		lamp(1, PLACES.camp.x, this.camp.root.position.y + 1.1, PLACES.camp.z, 15, [1.5, .74, .3], (.25 + n * .9) * flicker)
		lamp(2, PLACES.light.x, 13.5, PLACES.light.z, 24, [1.1, .8, .45], n * .8)
		lamp(3, PLACES.mill.x + 2, this.mill.root.position.y + 4, PLACES.mill.z + 10, 24, [1.2, .72, .34], n * .95)
		lamp(4, PLACES.works.x - 10, 8, PLACES.works.z + 9, 26, [1.15, .7, .36], n * .9)

		const aim = { x: ease.x, y: -ease.y }
		const step = dt * still
		this.kamal.screen.power.value = lerp(.35, 1, n)
		this.kamal.update(this.time * still, dt, aim)
		this.cat.update(this.time * still, dt, aim)
		this.mill.update(this.time, step)
		this.light.update(this.time, step)
		this.works.update(this.time, step)
		this.flock.update(this.time, step)
		if (Math.abs(this.at - 4) < 1) this.ridge.update(step)
		this.stars.seen = smooth(4.5, 4.85, this.at) * smooth(5.6, 5.25, this.at)
		this.stars.update(dt)
		sky.uClear.value = this.stars.seen
		room.uniforms.uType.value = smooth(.9, 1, this.pull) * .8
		if (this.pull > 0) room.update(this.time * still, dt, this.pull, wide, { x: this.pointer.x * still, y: this.pointer.y * still })

		const brush = shared.uBrush.value
		if (this.pull === 0 && this.pointer.over && !this.calm) {
			this.aim()
			const p = this.touch()
			ease.brush = damp(ease.brush, p && p.y > .3 ? 1 : 0, 8, dt)
			if (p) brush.set(damp(brush.x, p.x, 14, dt), 0, damp(brush.z, p.z, 14, dt), ease.brush)
		} else brush.w = damp(brush.w, 0, 6, dt)
	}

	/** Pins page elements to things in the valley. */
	pin(width: number, height: number) {
		for (const { el, point } of this.anchors) {
			const p = point().project(this.camera)
			el.style.transform = `translate3d(${((p.x * .5 + .5) * width).toFixed(1)}px,${((.5 - p.y * .5) * height).toFixed(1)}px,0)`
			el.style.visibility = p.z > 1 ? "hidden" : ""
		}
	}

	/** The glass as a rectangle on the page, so real text can sit on the screen. */
	screen(width: number, height: number) {
		const { glass, camera } = this.room
		const corner = (x: number, y: number) => glass.localToWorld(new THREE.Vector3(x * GLASS.w / 2, y * GLASS.h / 2, 0)).project(camera)
		const a = corner(-1, 1), b = corner(1, -1)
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
		shared.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0)
		shared.uShadowOn.value = 1
		this.cast()

		if (this.at < 3.6 || this.at > 4.9) {
			mirror.copy(camera)
			mirror.position.y = -camera.position.y
			const aim = camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()))
			mirror.up.set(0, 1, 0)
			mirror.lookAt(aim.x, -aim.y, aim.z)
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

		const beam = sky.uSun.value.clone().multiplyScalar(500).add(camera.position)
		const ahead = beam.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())) > 0
		beam.project(camera)
		mixer.uSunAt.value.set(beam.x * .5 + .5, beam.y * .5 + .5, Number(ahead))
		this.compose(valley, camera)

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

	/** Draws the same scene again as bare triangles for the pulled-apart view. */
	private trace() {
		const { renderer, scene, camera } = this
		const changed = new Set<Ink>()
		scene.traverseVisible(o => {
			const mesh = o as THREE.Mesh
			const material = mesh.material as Ink | undefined
			if (mesh.isMesh && material?.isShaderMaterial) { material.wireframe = true; changed.add(material) }
		})
		renderer.setRenderTarget(this.wire)
		renderer.setClearColor(0x120c18, 1)
		renderer.clear()
		renderer.render(scene, camera)
		renderer.setClearColor(0x000000, 0)
		changed.forEach(m => { m.wireframe = false })
	}

	dispose() {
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
