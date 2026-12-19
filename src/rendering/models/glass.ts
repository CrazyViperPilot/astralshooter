import {
  DataTexture,
  DoubleSide,
  EquirectangularReflectionMapping,
  MeshPhysicalMaterial,
  RGBAFormat,
  SRGBColorSpace,
} from 'three'

export function canopyGlass() {
  const width = 384
  const height = 192
  const pixels = new Uint8Array(width * height * 4)
  for (let row = 0; row < height; row++) {
    const y = row / (height - 1)
    for (let col = 0; col < width; col++) {
      const x = col / (width - 1)
      const curved = 0.41 + 0.13 * Math.sin(x * Math.PI * 2 + 0.6) + 0.022 * Math.sin(x * Math.PI * 4)
      const edge = Math.exp(-Math.abs(y - curved) * 46)
      const rim = Math.exp(-Math.abs(y - curved - 0.034) * 118)
      const sky = Math.exp(-Math.pow((y - 0.61) * 4.1, 2))
      const cloud =
        Math.pow(0.5 + 0.5 * Math.sin(x * 49 + y * 23 + 0.22 * Math.sin(x * 121)), 3) *
        Math.exp(-Math.pow((y - curved - 0.067) * 14, 2))
      const softbox = Math.exp(-Math.pow((x - 0.74) * 6, 2) - Math.pow((y - 0.79) * 6.5, 2))
      const index = (row * width + col) * 4
      pixels[index] = Math.min(255, 8 + 34 * sky + 103 * edge + 35 * rim + 46 * cloud + 140 * softbox)
      pixels[index + 1] = Math.min(255, 19 + 64 * sky + 147 * edge + 52 * rim + 53 * cloud + 141 * softbox)
      pixels[index + 2] = Math.min(255, 29 + 82 * sky + 180 * edge + 71 * rim + 67 * cloud + 142 * softbox)
      pixels[index + 3] = 255
    }
  }
  const map = new DataTexture(pixels, width, height, RGBAFormat)
  map.colorSpace = SRGBColorSpace
  map.mapping = EquirectangularReflectionMapping
  map.needsUpdate = true
  const glass = new MeshPhysicalMaterial({
    color: 0x164653,
    emissive: 0x092b34,
    emissiveIntensity: 0.65,
    flatShading: true,
    metalness: 0.34,
    roughness: 0.23,
    envMap: map,
    envMapIntensity: 1.65,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
    ior: 1.48,
    side: DoubleSide,
  })
  return glass
}
