import { AdditiveBlending, Color, ShaderMaterial } from 'three'

// Evaluate the shortest distance between each eye ray and a finite bolt in local space.
// Unlike a billboard, the bolt remains round when seen head-on in stereo.
export function pulse(hostile: boolean) {
  return new ShaderMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    uniforms: { tint: { value: new Color(hostile ? 0xff2036 : 0x18ff9e) } },
    vertexShader: `
    varying vec3 localEye;
    varying vec3 surface;
    void main(){
      mat4 mv=modelViewMatrix*instanceMatrix;
      localEye=inverse(mv)[3].xyz;
      surface=position;
      gl_Position=projectionMatrix*mv*vec4(position,1.);
    }`,
    fragmentShader: `
    uniform vec3 tint;
    varying vec3 surface;
    varying vec3 localEye;
    void main(){
      vec3 ray=normalize(surface-localEye);
      float t=-dot(localEye.xy,ray.xy)/max(dot(ray.xy,ray.xy),0.000001);
      float z=clamp(localEye.z+t*ray.z,0.,2.55);
      vec3 delta=vec3(0.,0.,z)-localEye;
      float r=length(cross(ray,delta));
      float taper=1.-.67*smoothstep(.35,2.55,z);
      float d=r/taper;
      float plasma=exp(-d*d*155.);
      float halo=exp(-d*d*19.)*.52;
      float core=1.-smoothstep(.021,.048,d);
      float tip=length(cross(ray,localEye));
      vec3 rgb=tint*(plasma*2.7+halo+.38*exp(-tip*tip*9.))+vec3(1.6)*core;
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`,
  })
}
