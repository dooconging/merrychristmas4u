// 불꽃: 일렁이는 잡음(노이즈)으로 모양을 그린 판. 벽난로와 캠프파이어가 함께 써요.
import * as THREE from 'three';

export const flameGeo = new THREE.PlaneGeometry(1, 1, 1, 1); flameGeo.translate(0, 0.5, 0);
const flameVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const flameFS = `uniform float uTime, uBoost, uSeed; varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  void main(){
    float y = vUv.y, sp = 1.0 + uBoost * 0.9;
    float n = fbm(vec2(vUv.x * 2.6 + uSeed, y * 2.8 - uTime * 1.7 * sp));
    float n2 = fbm(vec2(vUv.x * 5.5 - uSeed * 1.7, y * 4.6 - uTime * 2.6 * sp));
    float x = (vUv.x - 0.5) * 2.0;
    x += (n - 0.5) * 1.0 * y + sin(uTime * 2.7 + uSeed + y * 4.0) * 0.1 * y;
    float width = 0.66 * pow(max(1.0 - y, 0.0), 0.6) * (0.8 + 0.4 * n);
    float body = 1.0 - smoothstep(width * 0.45, width + 0.001, abs(x));
    float top = 1.0 - smoothstep(0.38, 0.95, y + (n2 - 0.5) * 0.65);
    float a = body * top * smoothstep(0.0, 0.12, y);
    float heat = a * (1.2 - y) * (1.0 - 0.55 * smoothstep(0.0, width + 0.001, abs(x)));
    vec3 c = mix(vec3(0.72, 0.1, 0.02), vec3(1.0, 0.42, 0.07), smoothstep(0.04, 0.32, heat));
    c = mix(c, vec3(1.0, 0.78, 0.3), smoothstep(0.3, 0.66, heat));
    c = mix(c, vec3(1.0, 0.96, 0.82), smoothstep(0.7, 0.98, heat));
    gl_FragColor = vec4(c * (1.0 + uBoost * 0.15), a * (0.92 - uBoost * 0.12));
  }`;
// u: { uTime, uBoost } (여러 장이 함께 써요), seed: 판마다 다른 모양
export const flameMat = (u, seed) => new THREE.ShaderMaterial({ uniforms: { ...u, uSeed: { value: seed } }, vertexShader: flameVS, fragmentShader: flameFS,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
