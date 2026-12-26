import * as THREE from "three"
import { shared } from "./ink"
import { sky } from "./sky"

const vertex = /* glsl */ `
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

const dither = /* glsl */ `
precision highp float;
float bayer(ivec2 p) {
	const float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
	return m[(p.y & 3) * 4 + (p.x & 3)] / 16. + .03125;
}`

export const mixer = {
	tColor: { value: null as THREE.Texture | null },
	tNormal: { value: null as THREE.Texture | null },
	tDepth: { value: null as THREE.Texture | null },
	tWire: { value: null as THREE.Texture | null },
	uView: { value: new THREE.Matrix4() },
	uNear: { value: .1 },
	uFar: { value: 1000 },
	uFogAmount: { value: 1 },
	uSunAt: { value: new THREE.Vector3() },
	uRays: { value: 1 },
	/** x: side (-1 left, 1 right, 0 bottom, -2 upper left), y: strength, z: reach */
	uMist: { value: new THREE.Vector4(-1, 0, .5, 0) },
	uMistColor: { value: new THREE.Vector3() },
	/** x: amount, y: pointer 0 to 1, z: tilt */
	uPeel: { value: new THREE.Vector3(0, .5, 0) },
}

const mixing = /* glsl */ `
${dither}
in vec2 vUv;
layout(location = 0) out vec4 outColor;
uniform sampler2D tColor, tNormal, tDepth, tWire, uNoise;
uniform mat4 uView;
uniform float uNear, uFar, uFogAmount, uRays, uNight, uTime;
uniform vec3 uFog, uSunAt, uDisc, uLight, uMistColor, uEye, uSun, uSky[4], uPeel;
uniform vec4 uMist;

float far(ivec2 p) {
	float z = texelFetch(tDepth, p, 0).r * 2. - 1.;
	return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
}
void main() {
	ivec2 p = ivec2(gl_FragCoord.xy), edge = textureSize(tColor, 0) - 1;
	vec4 c = texelFetch(tColor, p, 0);
	vec4 n = texelFetch(tNormal, p, 0);
	vec3 col = c.rgb;
	float glow = c.a;
	float rawZ = texelFetch(tDepth, p, 0).r * 2. - 1.;
	float d = 2. * uNear * uFar / (uFar + uNear - rawZ * (uFar - uNear));
	float b = bayer(p);
	bool solid = n.a > .25;

	if (n.a > .75) {
		vec3 nn = n.xyz * 2. - 1.;
		float cut = 0., crease = 0.;
		const ivec2 around[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
		for (int i = 0; i < 4; i++) {
			ivec2 o = clamp(p + around[i], ivec2(0), edge);
			float other = far(o);
			cut = max(cut, smoothstep(.0, 1., (other - d - .035 * d * .3 - .05) * 9.));
			vec4 m = texelFetch(tNormal, o, 0);
			if (m.a > .75 && abs(other - d) < .22 + d * .01) crease = max(crease, (1. - dot(nn, m.xyz * 2. - 1.)) * step(dot(nn, vec3(.3, 1., .2)), dot(m.xyz * 2. - 1., vec3(.3, 1., .2))));
		}
		float fade = smoothstep(130., 40., d);
		col = mix(col, col * vec3(.27, .22, .33), cut * fade * .92 * (1. - glow));
		col *= 1. - smoothstep(.25, .8, crease) * .34 * fade * (1. - glow);
	}

	if (solid) {
		vec4 at = uView * vec4(vUv * 2. - 1., rawZ, 1.);
		vec3 world = at.xyz / at.w;
		float away = max(0., d - 22.);
		float low = exp(-max(0., world.y - 3.) * .016);
		float f = 1. - exp(-pow(away * .0024, .96) * (.62 + low * .5));
		vec3 ray = normalize(world - uEye);
		vec3 tone = mix(uFog, uDisc, pow(max(0., dot(ray, uSun)), 10.) * .35 * (1. - uNight));
		f = floor(min(f, .94) * uFogAmount * 26. + b) / 26.;
		col = mix(col, tone, f * (1. - glow * .75));
	}

	// Shafts of light: march towards the sun and count how much open sky we cross.
	if (uRays > .01 && uSunAt.z > 0.) {
		vec2 way = uSunAt.xy - vUv;
		float open = 0.;
		for (int i = 0; i < 12; i++) {
			vec2 s = vUv + way * (float(i) + b) / 12.;
			vec2 inside = step(vec2(0), s) * step(s, vec2(1));
			open += (1. - step(.25, texture(tNormal, s).a)) * inside.x * inside.y;
		}
		float beam = open / 12. * exp(-length(way * vec2(1.7, 1.)) * 1.9) * uRays;
		beam = floor(beam * 18. + b) / 18.;
		col = mix(col, uDisc, beam * (solid ? .42 : .13));
	}

	if (uPeel.x > .001) {
		// Slide the pointer to pull the picture apart into the passes that made it.
		float lean = (vUv.y - .5) * .16;
		float span = (vUv.x + lean - .5) * 1.12 + .5;
		float shift = (uPeel.y - .5) * .55;
		float slot = floor((span + shift) * 5.);
		float seam = fract((span + shift) * 5.);
		vec3 raw = col;
		if (slot < 1.) raw = texelFetch(tWire, p, 0).rgb;
		else if (slot < 2.) raw = solid ? mix(mix(vec3(1., .93, .68), vec3(.95, .42, .36), clamp(d / 90., 0., 1.)), vec3(.24, .1, .32), clamp((d - 70.) / 160., 0., 1.)) : vec3(.12, .06, .17);
		else if (slot < 3.) raw = solid ? n.xyz : vec3(.5, .5, 1.) * .42;
		else if (slot < 4.) raw = c.rgb;
		if (seam < .012 && slot > 0. && slot < 5.) raw = vec3(1., .93, .8);
		float cover = step(b, uPeel.x * 1.1);
		col = mix(col, raw, cover);
		glow *= 1. - cover * step(slot, 3.5);
	}

	// Ground mist behind the words. It drifts, and it is drawn in the same pixels.
	if (uMist.y > .001) {
		vec2 q = vUv;
		float swirl = texture(uNoise, vec2(q.x * .55 + uTime * .006, q.y * .9 - uTime * .003)).r - .5;
		// -2 keeps to the upper left, so whatever runs along the bottom stays clear.
		float across = uMist.x < -1.5 ? max(q.x, (1. - q.y) * 1.14) : uMist.x < -.5 ? q.x : uMist.x > .5 ? 1. - q.x : q.y;
		float m = smoothstep(uMist.z, uMist.z * .28, across + swirl * .3);
		m = floor(m * uMist.y * 15. + b) / 15.;
		col = mix(col, uMistColor, clamp(m, 0., 1.));
		glow *= 1. - m;
	}

	// Snap to a small palette. The pattern in the gradients comes from here.
	col = floor(clamp(col, 0., 1.) * 40. + .5) / 40.;
	outColor = vec4(col, glow);
}`

const blurring = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
uniform sampler2D tMap;
uniform vec2 uStep;
uniform float uFirst;
void main() {
	if (uFirst > .5) {
		vec4 c = texture(tMap, vUv);
		vec3 sum = c.rgb * c.a * .244;
		const float w[3] = float[3](.206, .122, .050);
		for (int i = 1; i <= 3; i++) {
			vec2 o = uStep * float(i);
			vec4 a = texture(tMap, vUv + o);
			vec4 b = texture(tMap, vUv - o);
			sum += (a.rgb * a.a + b.rgb * b.a) * w[i - 1];
		}
		outColor = vec4(sum, 1.);
	} else {
		// 5-tap bilinear Gaussian matching the 9-tap kernel on LinearFilter targets.
		vec3 sum = texture(tMap, vUv).rgb * .227027;
		vec2 o1 = uStep * 1.384615;
		vec2 o2 = uStep * 3.230769;
		sum += (texture(tMap, vUv + o1).rgb + texture(tMap, vUv - o1).rgb) * .316216;
		sum += (texture(tMap, vUv + o2).rgb + texture(tMap, vUv - o2).rgb) * .070270;
		outColor = vec4(sum, 1.);
	}
}`

export const lens = {
	tMix: { value: null as THREE.Texture | null },
	tGlow: { value: null as THREE.Texture | null },
	uScale: { value: 3 },
	uBlock: { value: 1 },
	uFade: { value: 0 },
	uFadeColor: { value: new THREE.Vector3() },
	uScreen: { value: new THREE.Vector2() },
}

const showing = /* glsl */ `
${dither}
in vec2 vUv;
layout(location = 0) out vec4 outColor;
uniform sampler2D tMix, tGlow;
uniform float uScale, uBlock, uFade;
uniform vec3 uFadeColor;
uniform vec2 uScreen;
void main() {
	vec2 at = gl_FragCoord.xy / uScale;
	vec2 cell = floor(at / uBlock) * uBlock + floor(uBlock * .5);
	ivec2 size = textureSize(tMix, 0);
	vec3 col = texelFetch(tMix, clamp(ivec2(cell), ivec2(0), size - 1), 0).rgb;
	col += texture(tGlow, at / vec2(size)).rgb * .7;
	vec2 v = gl_FragCoord.xy / uScreen - .5;
	col *= 1. - dot(v, v) * .16;
	col = mix(col, uFadeColor, step(bayer(ivec2(at)), uFade * 1.05));
	outColor = vec4(col, 1.);
}`

const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
	glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader, uniforms, depthTest: false, depthWrite: false,
})

export function passes() {
	const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
	quad.frustumCulled = false
	const camera = new THREE.Camera()
	const blur = { tMap: { value: null as THREE.Texture | null }, uStep: { value: new THREE.Vector2() }, uFirst: { value: 0 } }
	const materials = {
		mix: material(mixing, { ...mixer, ...sky, ...shared }),
		blur: material(blurring, blur),
		show: material(showing, lens),
	}
	// One quad per material, only so they can all be compiled ahead of time.
	const scene = new THREE.Scene()
	for (const material of Object.values(materials)) scene.add(new THREE.Mesh(quad.geometry, material))
	return {
		blur, scene,
		draw(renderer: THREE.WebGLRenderer, name: keyof typeof materials, target: THREE.WebGLRenderTarget | null) {
			quad.material = materials[name]
			renderer.setRenderTarget(target)
			renderer.render(quad, camera)
		},
		dispose() {
			quad.geometry.dispose()
			Object.values(materials).forEach(m => m.dispose())
		},
	}
}
