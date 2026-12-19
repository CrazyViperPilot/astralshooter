import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js'
import { Station } from './station'
import { Models } from './models'
import type { State, Settings } from '../core/types'

export class View {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(78, 1, 0.04, 450)
  station: Station
  models: Models
  post: EffectComposer
  shock = 0
  lamp = new T.SpotLight(0xd7e9ff, 98, 36, 0.86, 0.75, 2)
  constructor(
    public renderer: T.WebGLRenderer,
    s: State,
    cfg: Settings,
  ) {
    this.scene.add(this.camera)
    this.camera.fov = cfg.fov
    this.station = new Station(this.scene, s.level, cfg)
    this.scene.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.receiveShadow = cfg.shadows
    })
    this.lamp.position.set(0.35, 0.54, -0.48)
    this.lamp.target.position.set(0, 0, -12)
    this.lamp.castShadow = cfg.shadows
    this.lamp.shadow.mapSize.setScalar(cfg.quality === 3 ? 1024 : 512)
    this.lamp.shadow.camera.near = 0.6
    this.lamp.shadow.normalBias = 0.035
    this.camera.add(this.lamp, this.lamp.target)
    this.models = new Models(this.scene, this.camera, cfg)
    renderer.shadowMap.enabled = cfg.shadows
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    this.post = new EffectComposer(renderer)
    this.post.addPass(new RenderPass(this.scene, this.camera))
    if (cfg.bloom) this.post.addPass(new UnrealBloomPass(new T.Vector2(512, 256), 0.29, 0.35, 1.12))
    this.post.addPass(new OutputPass())
    if (cfg.aa) this.post.addPass(new FXAAPass())
    if (!renderer.xr.isPresenting) this.resize(cfg)
    else this.camera.aspect = 1.65
  }
  resize(cfg: Settings) {
    this.renderer.setPixelRatio(cfg.resolution)
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.post.setPixelRatio(cfg.resolution)
    this.post.setSize(innerWidth, innerHeight)
  }
  draw(s: State, dt: number, cfg: Settings, head?: T.PerspectiveCamera) {
    this.camera.position.copy(s.player.p)
    this.camera.quaternion.copy(s.player.q)
    if (s.events.some((e) => e.type === 'hurt')) this.shock = 0.04
    if (cfg.shake) {
      this.camera.rotateX(this.shock * Math.sin(s.time * 75))
      this.camera.rotateZ(this.shock * Math.sin(s.time * 92))
    }
    this.shock *= Math.exp(-dt * 12)
    this.station.update(s, dt)
    this.models.update(s, dt, this.station.visibleAt)
    this.renderer.info.reset()
    if (head) {
      this.models.vrCockpit()
      this.camera.updateMatrixWorld()
      this.renderer.render(this.scene, head)
    } else if (cfg.aa || cfg.bloom) this.post.render(dt)
    else this.renderer.render(this.scene, this.camera)
  }
  dispose() {
    this.lamp.dispose()
    this.station.dispose()
    this.models.dispose()
    for (const pass of this.post.passes) pass.dispose()
    this.post.dispose()
    this.scene.clear()
  }
}
