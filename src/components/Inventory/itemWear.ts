import * as T from 'three';
import type { ModelId } from './itemModelIds';

// One repeatable mask per viewer. Mid-grey is intact, dark is grime, light is abrasion.
function wearMask(id: ModelId) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let seed = 9137;
  for (const char of id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pixels = ctx.createImageData(512, 512);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 68 + random() * 120;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  for (let i = 0; i < 95; i++) {
    const x = random() * 512, y = random() * 512;
    const size = 6 + random() * 42;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    for (let j = 0; j < 48; j++) {
      const a = random() * Math.PI * 2;
      const d = size * random();
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.6 + random() ** 4 * 4, 0, 7);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(random() * Math.PI);
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = j === 0 ? '#333' : '#ddd';
      ctx.beginPath();
      ctx.moveTo(0, j * 2);
      ctx.lineTo(size * random() * 2, j * 2 + random() * 3);
      ctx.lineTo(0, j * 2 + 1.8);
      ctx.fill();
    }
    ctx.restore();
  }
  const mask = new T.CanvasTexture(canvas);
  mask.wrapS = mask.wrapT = T.RepeatWrapping;
  return mask;
}

export function weatherModel(group: T.Group, id: ModelId) {
  if (['durian', 'kaya_toast', 'nasi_lemak'].includes(id)) return;
  const mask = wearMask(id);
  if (!mask) return;
  const drink = ['kopi_c', 'kopi_o', 'bandung'].includes(id);
  const paper = ['ez_link_card', 'red_packet', 'medkit'].includes(id);
  group.traverse((part) => {
    if (!(part instanceof T.Mesh) || !(part.material instanceof T.MeshStandardMaterial)) return;
    const material = part.material;
    // Leave the liquid, straw and ice clean.
    if (drink && part.position.y >= 0.8 && !(part.geometry instanceof T.TorusGeometry)) return;
    const geometry: T.BufferGeometry = part.geometry;
    const vertices = geometry.getAttribute('position');
    const coords = new T.BufferAttribute(new Float32Array(vertices.count * 3), 3);
    const p = new T.Vector3();
    part.updateMatrix();
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(part.matrix);
      coords.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.setAttribute('wearPosition', coords);
    material.roughness = Math.max(material.roughness, 0.76);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wearMask = { value: mask };
      shader.uniforms.wearAmount = { value: drink ? 0.48 : paper ? 0.78 : 1 };
      shader.uniforms.wearMetal = { value: material.metalness > 0 ? 1 : 0 };
      shader.vertexShader = `
        attribute vec3 wearPosition;
        varying vec3 vWear;
        varying vec2 vWearUv;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vWear = wearPosition;
        vWearUv = uv;
      `);
      shader.fragmentShader = `
        uniform sampler2D wearMask;
        uniform float wearAmount;
        uniform float wearMetal;
        varying vec3 vWear;
        varying vec2 vWearUv;
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 st = (vWear.xy + vec2(0.83, -0.64) * vWear.z) * 0.31 + 0.5;
        float grain = texture2D(wearMask, st).r;
        float patchy = texture2D(wearMask, st * 0.34 + 0.28).r;
        vec2 border = min(vWearUv, 1.0 - vWearUv);
        // Extruded profiles have planar UVs that can extend beyond the unit square.
        float perimeter = min(border.x, border.y);
        float edge = step(0.0, perimeter) * (1.0 - smoothstep(0.0, 0.065, perimeter));
        float baseDirt = smoothstep(0.65, 1.5, -vWear.y) * 0.14;
        float mud = 1.0 - smoothstep(0.16, 0.46, grain + patchy * 0.32 - edge * 0.11 - baseDirt);
        float scratch = smoothstep(0.62, 0.88, grain + edge * 0.17);
        vec3 base = diffuseColor.rgb;
        float grey = dot(base, vec3(0.3, 0.58, 0.12));
        vec3 faded = mix(base, vec3(grey), 0.24) * (0.48 + grain * 0.5 + patchy * 0.31);
        vec3 dirt = mix(vec3(0.052, 0.033, 0.017), vec3(0.19, 0.055, 0.016), wearMetal);
        faded = mix(faded, dirt, mud * 0.84);
        faded = mix(faded, vec3(0.65, 0.58, 0.46), scratch * 0.79);
        diffuseColor.rgb = mix(base, faded, wearAmount);
      `);
    };
  });
  return mask;
}
