import * as THREE from "three"

/**
 * Every surface in the valley uses this one material. It turns light into five
 * flat steps of color, writes the surface normal beside the color for the
 * outline pass, and builds a matching shadow caster from the same vertex code.
 */

export const LAMPS = 5

/** Shared by reference, so setting a value once reaches every material. */
export const shared = {
	uTime: { value: 0 },
	uLight: { value: new THREE.Vector3(0, 1, 0) },
	uLit: { value: new THREE.Vector3(1, 1, 1) },
	uShade: { value: new THREE.Vector3(1, 1, 1) },
	uNight: { value: 0 },
	uShadow: { value: null as THREE.Texture | null },
	uShadowMat: { value: new THREE.Matrix4() },
	uShadowOn: { value: 1 },
	uNoise: { value: null as THREE.Texture | null },
	uGround: { value: null as THREE.Texture | null },
	uEye: { value: new THREE.Vector3() },
	uRight: { value: new THREE.Vector3(1, 0, 0) },
	uClip: { value: -1e4 },
	uGrow: { value: 1 },
	/** How far the dinosaur has run. Everything in the lane slides by this much. */
	uRun: { value: 0 },
	uLampPos: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 1)) },
	uLampCol: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
	uLampCount: { value: LAMPS },
	uShadowSize: { value: 2048 },
	uBrush: { value: new THREE.Vector4(0, -999, 0, 0) },
}

/** Side length in world units of the square that the ground texture covers. */
export const GROUND = 440

const common = /* glsl */ `
precision highp float;
precision highp int;
uniform float uTime, uNight, uShadowOn, uClip, uGrow, uShadowSize, uRun;
uniform int uLampCount;
uniform vec3 uLight, uLit, uShade, uEye, uRight;
uniform sampler2D uShadow, uNoise, uGround;
uniform mat4 uShadowMat;
uniform vec4 uLampPos[${LAMPS}];
uniform vec3 uLampCol[${LAMPS}];
uniform vec4 uBrush;

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * .1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
vec4 ground(vec2 xz) { return texture(uGround, xz / ${GROUND.toFixed(1)} + .5); }
/** 1 on the ridge, where the ground is a treadmill. The land there is the same all along z, so sliding it is seamless. */
float lane(vec2 p) { return step(106., p.x) * step(p.x, 186.) * step(-32., p.y) * step(p.y, 60.); }
vec2 wind(vec3 p) {
	float gust = texture(uNoise, p.xz * .006 + uTime * vec2(.021, .012)).r;
	float ripple = sin(uTime * 2.3 + p.x * .9 + p.z * .7) * .5 + sin(uTime * 3.7 + p.x * 2.1) * .2;
	return vec2(gust * 1.5 - .55 + ripple * .32, ripple * .35);
}
`

const lighting = /* glsl */ `
float bayer(ivec2 p) {
	const float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
	return m[(p.y & 3) * 4 + (p.x & 3)] / 16. + .03125;
}
float sun(vec3 w, vec3 n) {
	float cloud = texture(uNoise, w.xz * .0032 + uTime * vec2(.0036, .0021)).g;
	float open = mix(.52, 1., smoothstep(.36, .46, cloud));
	if (uShadowOn > 1.5) return 1.;
	if (uShadowOn < .5) return open;
	vec4 s = uShadowMat * vec4(w + n * .05, 1.);
	vec3 q = s.xyz * .5 + .5;
	if (any(lessThan(q, vec3(.004))) || any(greaterThan(q, vec3(.996)))) return open;
	float hit = 0.;
	for (int i = 0; i < 4; i++) {
		vec2 o = vec2(i & 1, i >> 1) - .5;
		hit += step(q.z - .0012, texture(uShadow, q.xy + o / uShadowSize).r);
	}
	return open * hit * .25;
}
float steps(float v, float count) {
	return clamp(floor(v * count + (bayer(ivec2(gl_FragCoord.xy)) - .5) * .32) / (count - 1.), 0., 1.);
}
/** Returns light level 0 to 1. Wrap softens foliage and skin. */
float level(vec3 w, vec3 n, float wrap) {
	float d = clamp((dot(n, uLight) + wrap) / (1. + wrap), 0., 1.);
	return .16 + .17 * (n.y * .5 + .5) + (d > 0. ? d * sun(w, n) * .72 : 0.);
}
vec3 lamps(vec3 w, vec3 n) {
	if (uLampCount == 0) return vec3(0);
	vec3 sum = vec3(0);
	for (int i = 0; i < ${LAMPS}; i++) {
		if (i >= uLampCount) break;
		vec3 d = uLampPos[i].xyz - w;
		float r = uLampPos[i].w;
		float l2 = dot(d, d);
		if (l2 >= r * r) continue;
		float l = sqrt(l2);
		float f = 1. - l / r;
		sum += uLampCol[i] * (f * f * (.35 + .65 * max(0., dot(n, d / max(l, .001)))));
	}
	if (sum.x + sum.y + sum.z <= 0.) return vec3(0);
	return floor(sum * 9. + .5 + (bayer(ivec2(gl_FragCoord.xy)) - .5) * .22) / 9.;
}
vec3 grade(vec3 c, float q, vec3 lamp) {
	// Moonlight drains greens towards plum. Lamps bring the color back.
	float grey = dot(c, vec3(.3, .55, .15));
	vec3 dim = mix(c, vec3(grey * 1.02, grey * .74, grey * 1.02) + vec3(.035, .015, .05), uNight * .58);
	return dim * mix(uShade, uLit, q) + c * lamp;
}
/** Five steps around one base color. Shadows lean teal, highlights lean yellow. */
vec3 ramp(vec3 base, float q) {
	vec3 low = base * vec3(.36, .37, .52);
	vec3 high = min(base * 1.16 + vec3(.055, .045, .0), vec3(1));
	return q < .5 ? mix(low, base * .9, q * 2.) : mix(base * .9, high, q * 2. - 1.);
}
vec3 paint(vec3 base, vec3 w, vec3 n) {
	float q = steps(level(w, n, .12), 5.);
	return grade(ramp(base, q), q, lamps(w, n));
}
vec3 pick(vec3 r[5], float q) { return r[int(clamp(q, 0., 1.) * 4. + .5)]; }
`

type Uniforms = Record<string, THREE.IUniform>
type Options = {
	/** Extra declarations for both stages. */
	head?: string
	/** Helpers for the fragment stage only. These may use the lighting functions. */
	tools?: string
	/** Vertex code. May change p, n and w (world position), and write to varyings. */
	vert?: string
	/** Fragment code. Must set col. May set n, glow, and line (0 disables outlines). */
	frag?: string
	/** Optional minimal discard-only fragment code for the shadow caster pass (avoids sampling uShadow). */
	castFrag?: string
	/** Enable planar reflection clipping (if (vW.y < uClip) discard;). Keep false on meshes above water to preserve Early-Z. */
	clip?: boolean
	uniforms?: Uniforms
	side?: THREE.Side
	cast?: boolean
	depthWrite?: boolean
	depthTest?: boolean
	/** Skip outline and fog, for things that belong to the sky. */
	sky?: boolean
	blending?: THREE.Blending
}

export type Ink = THREE.ShaderMaterial & { caster?: THREE.ShaderMaterial }

export function ink(options: Options = {}): Ink {
	const uniforms = { ...shared, ...options.uniforms }
	const vertex = /* glsl */ `
	${common}
	in vec3 tint;
	out vec3 vW, vN, vC, vP;
	out vec2 vUv;
	${(options.head ?? "").replaceAll("varying", "out")}
	void main() {
		vec3 p = position, n = normal;
		vUv = uv; vC = tint; vP = position;
		#ifdef USE_INSTANCING_COLOR
			vC *= instanceColor;
		#endif
		mat4 m = modelMatrix;
		#ifdef USE_INSTANCING
			m = modelMatrix * instanceMatrix;
		#endif
		vec4 w = m * vec4(p, 1.);
		vec3 origin = m[3].xyz;
		n = mat3(m) * n;
		${options.vert ?? ""}
		vW = w.xyz; vN = n;
		gl_Position = projectionMatrix * viewMatrix * w;
	}`
	const head = (options.head ?? "").replaceAll("varying", "in").replace(/attribute [^;]+;/g, "")
	const added = options.blending === THREE.AdditiveBlending
	const material = new THREE.ShaderMaterial({
		glslVersion: THREE.GLSL3,
		uniforms,
		side: options.side ?? THREE.FrontSide,
		depthWrite: options.depthWrite ?? true,
		depthTest: options.depthTest ?? true,
		vertexShader: vertex.replaceAll("attribute", "in"),
		fragmentShader: /* glsl */ `
		${common}
		${lighting}
		in vec3 vW, vN, vC, vP;
		in vec2 vUv;
		${head}
		${options.tools ?? ""}
		layout(location = 0) out vec4 outColor;
		layout(location = 1) out vec4 outNormal;
		void main() {
			${options.clip ? "if (vW.y < uClip) discard;" : ""}
			vec3 n = normalize(vN);
			if (!gl_FrontFacing) n = -n;
			vec3 col = vec3(1);
			float glow = 0., line = 1.;
			${options.frag ?? "col = paint(vC, vW, n);"}
			outColor = vec4(col, glow);
			outNormal = ${added ? "vec4(0)" : `vec4(n * .5 + .5, ${options.sky ? "0." : "line * .5 + .5"})`};
		}`,
	}) as Ink
	if (options.blending) {
		material.blending = options.blending
		material.transparent = true
	}
	if (options.cast !== false && !options.sky) {
		const hasDiscard = Boolean(options.castFrag || options.frag?.includes("discard"))
		material.caster = new THREE.ShaderMaterial({
			glslVersion: THREE.GLSL3,
			uniforms,
			side: THREE.DoubleSide,
			colorWrite: false,
			vertexShader: material.vertexShader,
			fragmentShader: options.castFrag ? /* glsl */ `
			precision highp float;
			precision highp int;
			in vec3 vW, vN, vC, vP;
			in vec2 vUv;
			${head}
			layout(location = 0) out vec4 outColor;
			void main() {
				${options.castFrag}
				outColor = vec4(1);
			}` : hasDiscard ? /* glsl */ `
			${common}
			${lighting}
			in vec3 vW, vN, vC, vP;
			in vec2 vUv;
			${head}
			${options.tools ?? ""}
			layout(location = 0) out vec4 outColor;
			void main() {
				outColor = vec4(1);
				vec3 n = vN, col; float glow, line;
				${options.frag}
			}` : /* glsl */ `
			precision highp float;
			layout(location = 0) out vec4 outColor;
			void main() { outColor = vec4(1); }`,
		})
	}
	return material
}
