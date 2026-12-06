import * as THREE from 'three'

/**
 * "Inverted hull" ink outline: draw the back faces of each object pushed out a
 * little along their normals, in a flat dark colour. The result reads as a
 * hand-inked edge around every piece of furniture.
 */
export function inkMaterial(color: string, thickness: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { color: { value: new THREE.Color(color) }, thickness: { value: thickness } },
    vertexShader: /* glsl */ `
      uniform float thickness;
      void main() {
        vec3 p = position + normalize(normal) * thickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      void main() { gl_FragColor = vec4(color, 1.0); }
    `,
  })
}
