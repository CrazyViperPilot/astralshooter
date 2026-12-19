import * as T from 'three'
import { ship } from './models/ship'
// Render the distant sky once. fBm layers mapped onto the limb of a sphere.
const sky = `
varying vec2 vUv;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float n(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
}
float clouds(vec2 p){
 float r=0.,a=.54;
 for(int i=0;i<8;i++){r+=a*n(p);p=mat2(1.6,1.31,-1.31,1.6)*p+13.41;a*=.52;}
 return r;
}
void main(){
 vec2 uv=vec2(vUv.x,1.-vUv.y),p=uv*vec2(1.78,1.);
 vec2 q=p-vec2(2.03,1.56);
 float radius=1.37,d=length(q)-radius;
 float f=clouds(p*3.+3.);
 float gas=clouds(p*5.+f*3.);
 vec3 col=vec3(.007,.017,.041)+vec3(.085,.20,.31)*pow(gas,3.)*2.;
 col+=vec3(.13,.21,.24)*smoothstep(.38,.84,gas)*exp(-abs(p.y-.7+p.x*.45)*4.);
 for(int i=0;i<3;i++){
 vec2 stars=p*vec2(270.-float(i)*106.);
 vec2 cell=floor(stars);
 float b=hash(cell+7.);
 float delta=length(fract(stars)-.5);
 col+=step(.965+float(i)*.013,b)*exp(-delta*delta*(40.+float(i)*135.))*hash(cell)*vec3(.91,.97,1.);
 }
 vec3 ice=vec3(.32,.68,1.);
 float glow=exp(-abs(d)*9.);
 if(d<0.){
 vec3 norm=vec3(q/radius,sqrt(max(0.,1.-dot(q,q)/(radius*radius))));
 float sun=max(0.,dot(norm,normalize(vec3(-.44,-.68,-.95))));
 vec2 ocean=vec2(atan(norm.x,norm.y),norm.z)*2.;
 float land=clouds(ocean*6.+4.);
 float eddy=clouds(ocean*vec2(16.,30.)+land*4.);
 float storm=clouds(ocean*vec2(41.,78.)+eddy*3.);
 float haze=smoothstep(.35,.8,.38*eddy+.62*storm);
 col=vec3(.014,.025,.052)+sun*mix(vec3(.045,.15,.25),vec3(.61,.73,.77),haze)*1.6;
 col+=vec3(.97,.49,.21)*smoothstep(.72,.86,storm)*smoothstep(.54,.7,land)*(.35+hash(p*1831.))*.65;
 col+=ice*.43*glow;
 }else col+=ice*glow*.23;
 col+=ice*(.5*exp(-abs(d)*51.)+.85*exp(-abs(d)*270.));
 float flare=length((p-vec2(.972,.688))*vec2(.82,1.));
 col+=vec3(.91,.64,.41)*.034/max(.016,flare)*exp(-flare*4.);
 col+=vec3((hash(gl_FragCoord.xy)-.5)*.032);
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
}`
export class Orbit {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(36, 1, 0.1, 180)
  craft = ship()
  sky = new T.WebGLRenderTarget(1440, 810, { type: T.HalfFloatType })
  rocks = new T.Group()
  constructor(renderer: T.WebGLRenderer) {
    const quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: sky,
      }),
    )
    renderer.setRenderTarget(this.sky)
    renderer.render(quad, new T.Camera())
    renderer.setRenderTarget(null)
    quad.material.dispose()
    quad.geometry.dispose()
    this.scene.background = this.sky.texture
    const sun = new T.DirectionalLight(0xffe6c9, 3.8)
    sun.position.set(-5, 9, -4)
    const rim = new T.DirectionalLight(0x7ddcff, 6)
    rim.position.set(1, 4, 7)
    const edge = new T.DirectionalLight(0xff7832, 2)
    edge.position.set(-4, -2, -6)
    this.scene.add(this.craft, sun, rim, edge, new T.HemisphereLight(0xc3e6ff, 0x647ba1, 1.27))
    this.camera.position.set(-16, 8, -11)
    this.camera.lookAt(0, 0, 0)
    this.scene.add(this.camera)
    this.camera.add(this.rocks)
    const rock = new T.IcosahedronGeometry(1, 1),
      mat = new T.MeshStandardMaterial({ color: 0x344256, roughness: 0.91, flatShading: true })
    const attr = rock.attributes.position
    for (let i = 0; i < attr.count; i++) {
      const a = attr.getX(i),
        b = attr.getY(i),
        c = attr.getZ(i),
        k = 0.86 + 0.19 * Math.sin(29 * a + 47 * b + c * 13)
      attr.setXYZ(i, a * k, b * k, c * k)
    }
    let seed = 127
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 135; i++) {
      const m = new T.Mesh(rock, mat),
        x = (rnd() - 0.5) * 60
      m.position.set(x, (rnd() - 0.5) * 10 + 9 - x * 0.39, -32 - rnd() * 21)
      const size = 0.055 + 0.81 * Math.pow(rnd(), 6)
      m.scale.set(size, 0.63 * size, 0.73 * size)
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6)
      this.rocks.add(m)
    }
  }
  draw(renderer: T.WebGLRenderer, time: number) {
    const w = innerWidth,
      h = innerHeight,
      a = w / h
    this.camera.fov = (2 * Math.atan(Math.max(0.263, 0.475 / a)) * 180) / Math.PI
    this.camera.setViewOffset(w, h, -w * (a < 1 ? 0.23 : 0.184), h * (a < 1 ? -0.22 : -0.017), w, h)
    this.craft.rotation.set(
      0.04 * Math.sin(time * 0.4),
      0.15 + 0.09 * Math.sin(time * 0.23),
      -0.16 + 0.045 * Math.cos(time * 0.41),
    )
    this.craft.position.y = 0.12 * Math.sin(time * 0.81)
    this.rocks.position.x = Math.sin(time * 0.027) * 4
    renderer.render(this.scene, this.camera)
  }
}
