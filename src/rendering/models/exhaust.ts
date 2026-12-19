import { AdditiveBlending, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three'

const vertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }
`

const exhaust = `
  uniform float time;
  varying vec2 vUv;
  void main() {
    float z = vUv.y;
    float x = 2.0 * abs(vUv.x - 0.5);
    float shimmer = 1.0 + 0.075 * sin(z * 51.0 - time * 38.0) + 0.048 * sin(z * 112.0 - time * 23.0);
    float narrowing = mix(.85, .42, smoothstep(0.0, .9, z));
    float violet = exp(-x*x * (5.0 + 3.0*z) / narrowing);
    float cyan = exp(-x*x * (17.0 - 8.0*z) / narrowing);
    float core = exp(-x*x * 70.0) * exp(-z * 16.0);
    float decay = exp(-z * 4.8) * (1.0 - smoothstep(.47, 1.0, z));
    float edge = 1.0 - smoothstep(.70, 1.0, x);
    vec3 col = mix(vec3(.015,.13,1.1), vec3(.08,.83,1.6), cyan);
    col = mix(col, vec3(.54,1.2,1.9), core);
    gl_FragColor = vec4(col, (violet * .43 + core * .53) * decay * edge * shimmer);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const halo = `
  uniform float time;
  varying vec2 vUv;
  void main() {
    float r = length(vUv * 2.0 - 1.0);
    float strength = exp(-r*r * 5.2) * (1.0 - smoothstep(.67,1.0,r));
    vec3 col = mix(vec3(0.017,.44,1.54),vec3(.52,1.12,1.73),exp(-r*r*14.0));
    gl_FragColor = vec4(col,strength * (.62 + .07 * sin(time * 29.0)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function exhaustPlumes(parent: Group) {
  const trails = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: exhaust,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  })
  const light = new ShaderMaterial({
    uniforms: trails.uniforms,
    vertexShader: vertex,
    fragmentShader: halo,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  })
  const plume = new PlaneGeometry(1.38, 4.35).translate(0, 2.175, 0).rotateX(Math.PI / 2)
  const disc = new PlaneGeometry(2.07, 2.07)
  for (const x of [-2.4, 2.4]) {
    const glow = new Mesh(disc, light)
    glow.position.set(x, -0.265, 4.38)
    glow.renderOrder = 8
    glow.onBeforeRender = () => {
      light.uniforms.time.value = performance.now() * 0.001
    }
    parent.add(glow)
    for (let i = 0; i < 3; i++) {
      const streak = new Mesh(plume, trails)
      streak.rotation.z = (i * Math.PI) / 3
      streak.position.set(x, -0.265, 4.365)
      streak.renderOrder = 8
      parent.add(streak)
    }
  }
}
