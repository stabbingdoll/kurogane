import React, { useEffect, useRef, useState } from 'react';
import type { EvolutionTier } from '../../engine/auraEssencePrototype';
import {
  acquireAuraWebglSlot,
  releaseWebgl2ContextImmediately,
} from '../../utils/webglContextPool';

// =============================================================================
// VGPU `optimized-black-hole` — FAITHFUL WEBGL2 SINGULARITY SHADER
// Multi-pass GLSL ES 3.00 port of Vercel Labs' official WGSL pipeline
// saved unmodified in `src/vendor/optimized-black-hole/`:
//   1. Exact 64³ deterministic tiled value-noise volume (`noise-volume.mjs`)
//   2. One-shot MRT Schwarzschild geodesic ray bake (`geodesic.wgsl` + `bake.wgsl`)
//      into 4 RGBA16F G-buffer textures (baked ONCE per size!)
//   3. Per-frame G-buffer shading: Keplerian sheared accretion disk (`disk.wgsl`)
//      with Doppler beaming, gravitational redshift & lensed `pcg3d` stars (`stars.wgsl`)
//   4. 3-mip separable HDR Gaussian bloom (`bloom.wgsl`) + ACES tonemap (`composite.wgsl`)
// Supports our Global Aura Studio color wheel, T1-T5 progression, intensity,
// spread, speed, and pointer-driven `sceneYaw` parallax rotation.
// =============================================================================

const NOISE_SIZE = 64;
const NOISE_SEED = 13;

let cachedNoiseData: Uint8Array | null = null;
function getNoiseVolumeData(): Uint8Array {
  if (cachedNoiseData) return cachedNoiseData;
  const fr = Math.fround;
  const fract = (v: number) => fr(v - Math.floor(v));
  const K0 = fr(0.1031);
  const K1 = fr(0.103);
  const K2 = fr(0.0973);
  const K3 = fr(33.33);
  const hash31 = (x: number, y: number, z: number) => {
    let qx = fract(fr(x * K0));
    let qy = fract(fr(y * K1));
    let qz = fract(fr(z * K2));
    const d = fr(fr(fr(qx * fr(qy + K3)) + fr(qy * fr(qz + K3))) + fr(qz * fr(qx + K3)));
    qx = fr(qx + d);
    qy = fr(qy + d);
    qz = fr(qz + d);
    return fract(fr(fr(qx + qy) * qz));
  };
  const lattice = (i: number) => (i < NOISE_SIZE / 2 ? i : i - NOISE_SIZE);
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * NOISE_SIZE);
  const offset = NOISE_SEED * 1024;
  let cursor = 0;
  for (let z = 0; z < NOISE_SIZE; z++) {
    const pz = lattice(z) + offset;
    for (let y = 0; y < NOISE_SIZE; y++) {
      const py = lattice(y);
      for (let x = 0; x < NOISE_SIZE; x++) {
        data[cursor++] = Math.min(255, Math.round(hash31(lattice(x), py, pz) * 255));
      }
    }
  }
  cachedNoiseData = data;
  return data;
}

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  // Top-down UV matching WebGPU clip space so baked disk tilts naturally
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Pass 1: One-shot Schwarzschild geodesic ray-march bake (geodesic.wgsl + bake.wgsl)
const BAKE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 oHit1;
layout(location = 1) out vec4 oHit2;
layout(location = 2) out vec4 oSky;
layout(location = 3) out vec4 oView;

uniform vec2 uResolution;
uniform float uYaw;
uniform float uPitch;
uniform float uOrbitRadius;
uniform float uDiskOuter;
uniform float uFov;
uniform float uCenterX;
uniform float uCenterY;
uniform float uRoll;

const float HORIZON = 1.0;
const float ISCO = 3.0;
const int MAX_STEPS = 420;

vec2 encodeDir(vec3 d) {
  return vec2(d.y, atan(d.z, d.x));
}

vec3 geoAccel(vec3 p, vec3 v) {
  float r2 = max(dot(p, p), 0.0001);
  vec3 h = cross(p, v);
  float h2 = dot(h, h);
  return -1.5 * h2 * p / (r2 * r2 * sqrt(r2));
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 ndc = vec2(vUv.x * 2.0 - 1.0, 1.0 - vUv.y * 2.0);
  vec2 screenPlane = (ndc - vec2(uCenterX, uCenterY)) * vec2(aspect, 1.0);
  float cs = cos(uRoll);
  float sn = sin(uRoll);
  vec2 screen = vec2(screenPlane.x * cs - screenPlane.y * sn, screenPlane.x * sn + screenPlane.y * cs);

  float cp = clamp(uPitch, -1.319, 1.319);
  vec3 pos = vec3(sin(uYaw) * cos(cp) * uOrbitRadius, sin(cp) * uOrbitRadius, cos(uYaw) * cos(cp) * uOrbitRadius);
  vec3 fwd = normalize(-pos);
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  vec3 vel = normalize(fwd * uFov + right * screen.x + up * screen.y);

  float escapeR = max(120.0, uOrbitRadius + 8.0);
  vec2 hit1P = vec2(0.0);
  vec2 hit1D = vec2(0.0);
  vec2 hit2P = vec2(0.0);
  vec2 hit2D = vec2(0.0);
  int hitCount = 0;
  float swallowed = 0.0;
  float escaped = 0.0;

  for (int i = 0; i < MAX_STEPS; i++) {
    float r = length(pos);
    if (r < HORIZON * 1.004) {
      swallowed = 1.0;
      break;
    }
    if (r > escapeR && dot(pos, vel) > 0.0) {
      escaped = 1.0;
      break;
    }
    float stepSize = clamp((r - HORIZON) * 0.048, 0.008, 0.11 * max(1.0, r / 6.0));
    vec3 prevP = pos;
    vec3 prevV = vel;

    vec3 a0 = geoAccel(pos, vel);
    vel += a0 * (0.5 * stepSize);
    pos += vel * stepSize;
    vec3 a1 = geoAccel(pos, vel);
    vel += a1 * (0.5 * stepSize);
    vel = normalize(vel);

    if (hitCount < 2) {
      float pSide = prevP.y >= 0.0 ? 1.0 : -1.0;
      float cSide = pos.y >= 0.0 ? 1.0 : -1.0;
      if (pSide != cSide) {
        float t = clamp(prevP.y / (prevP.y - pos.y), 0.0, 1.0);
        vec3 crossP = mix(prevP, pos, t);
        float pr = length(crossP.xz);
        if (pr >= ISCO && pr <= uDiskOuter) {
          vec2 dir = encodeDir(normalize(mix(prevV, vel, t)));
          if (hitCount == 0) {
            hit1P = crossP.xz;
            hit1D = dir;
          } else {
            hit2P = crossP.xz;
            hit2D = dir;
          }
          hitCount += 1;
        }
      }
    }
  }

  if (swallowed < 0.5 && escaped < 0.5) swallowed = 1.0;

  oHit1 = vec4(hit1P, 0.0, 1.0);
  oHit2 = vec4(hit2P, 0.0, 1.0);
  oSky = vec4(vel, swallowed * 1.0 + escaped * 2.0);
  oView = vec4(hit1D, hit2D);
}`;

// Pass 2: Per-frame G-buffer shading (disk.wgsl + stars.wgsl + shade.wgsl)
const SHADE_FRAG = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uHit1;
uniform sampler2D uHit2;
uniform sampler2D uSky;
uniform sampler2D uView;
uniform sampler3D uNoise;

uniform float uTime;
uniform float uDiskOuter;
uniform float uSceneYaw;
uniform float uDiskBrightness;
uniform float uDiskSpeed;
uniform float uDiskDensity;
uniform float uDiskTurbulence;
uniform float uDiskDoppler;
uniform float uStarBrightness;
uniform float uTierNorm; // 0.2..1.0

const float HORIZON = 1.0;
const float ISCO = 3.0;
const float PI_CONST = 3.14159265359;
const float TAU = 6.28318530718;
const float SHEAR_REF_RADIUS = 6.5;
const float SHEAR_PERIOD = 10.0;
const float FIELD_MEAN = 0.52;
const float DISK_GAIN = 1.35;
const float INV_NOISE_SIZE = 1.0 / 64.0;

struct GSample {
  vec3 position;
  vec2 diskUv;
  vec2 diskPolar;
  vec3 rayDir;
  vec3 viewDir;
  float side;
  bool isHit;
  bool isHole;
  bool escaped;
};

vec3 decodeDir(vec2 e) {
  float h = sqrt(max(1.0 - e.x * e.x, 0.0));
  return vec3(cos(e.y) * h, e.x, sin(e.y) * h);
}

vec3 rotateY(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
}

float wrapAngle(float a) {
  return a - TAU * floor((a + PI_CONST) / TAU);
}

GSample decodeLayer(vec2 plane, vec2 encDir, vec4 sky, int flags) {
  GSample s;
  float pr = length(plane);
  bool hit = pr > ISCO * 0.5;
  float r = max(pr, ISCO);
  float az = atan(plane.y, plane.x);
  vec3 dir = decodeDir(encDir);
  float side = dir.y > 0.0 ? -1.0 : 1.0;
  s.position = hit ? vec3(plane.x, 0.0, plane.y) : vec3(0.0);
  s.diskUv = vec2(clamp((r - ISCO) / max(uDiskOuter - ISCO, 0.001), 0.0, 1.0), (az + PI_CONST) / TAU);
  s.diskPolar = vec2(r, az);
  s.rayDir = sky.xyz;
  s.viewDir = dir;
  s.side = hit ? side : 0.0;
  s.isHit = hit;
  s.isHole = (flags & 1) != 0;
  s.escaped = (flags & 2) != 0;
  return s;
}

GSample rotateSample(GSample g, float a) {
  g.position = rotateY(g.position, a);
  g.viewDir = rotateY(g.viewDir, a);
  g.rayDir = rotateY(g.rayDir, a);
  float az = wrapAngle(g.diskPolar.y - a);
  g.diskPolar = vec2(g.diskPolar.x, az);
  g.diskUv = vec2(g.diskUv.x, (az + PI_CONST) / TAU);
  return g;
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * (3.0 - 2.0 * f);
  return textureLod(uNoise, (i + u + vec3(0.5)) * INV_NOISE_SIZE, 0.0).r;
}

float streakFbm(float angle, float radius, float angScale, float radScale, int octaves, float dA, float dR, float lacA, float lacR, float seed) {
  float value = 0.0;
  float total = 0.0;
  float amp = 0.5;
  float a = angScale;
  float r = radScale;
  float off = seed;
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    float vis = clamp(1.0 - 1.7 * max(dA * a, dR * r), 0.0, 1.0);
    float sv = 0.5;
    if (vis > 0.004) {
      sv = mix(0.5, noise3(vec3(cos(angle) * a, sin(angle) * a, radius * r + off)), vis);
    }
    value += amp * sv;
    total += amp;
    a *= lacA;
    r *= lacR;
    off += 23.7;
    amp *= 0.55;
  }
  return value / max(total, 0.0001);
}

float ridgeFbm(float angle, float radius, float angScale, float radScale, int octaves, float dA, float dR, float lacA, float lacR, float seed) {
  float value = 0.0;
  float total = 0.0;
  float amp = 0.5;
  float a = angScale;
  float r = radScale;
  float off = seed;
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    float vis = clamp(1.0 - 1.7 * max(dA * a, dR * r), 0.0, 1.0);
    float crest = 0.42;
    if (vis > 0.004) {
      float n = noise3(vec3(cos(angle) * a, sin(angle) * a, radius * r + off));
      crest = mix(0.42, pow(1.0 - abs(n * 2.0 - 1.0), 1.35), vis);
    }
    value += amp * crest;
    total += amp;
    a *= lacA;
    r *= lacR;
    off += 41.9;
    amp *= 0.62;
  }
  return value / max(total, 0.0001);
}

vec2 smokeField(float angle, float radius, float angBase, float radBase, float flowRad, float chaos, float outward, float dA, float dR) {
  float warpA = streakFbm(angle, radius, angBase * 0.55, flowRad * 1.6, 2, dA, dR, 1.6, 2.0, 3.7) - 0.5;
  float warpB = streakFbm(angle + 2.4, radius * 1.13, angBase * 2.8, radBase * 0.45, 3, dA, dR, 1.7, 2.0, 61.3) - 0.5;
  float radiusW = radius + (warpA * 1.9 + warpB * 1.25 * outward) * chaos;
  float angleW = angle + (warpB * 0.9 - warpA * 0.35) * chaos * 0.55 / max(radius * 0.22, 0.35);

  float flow = streakFbm(angleW, radiusW, angBase, flowRad, 3, dA, dR, 2.0, 1.12, 131.7);
  float threads = ridgeFbm(angleW, radiusW, angBase * 0.85, radBase, 5, dA, dR, 1.26, 2.05, 0.0);
  float fineVis = clamp(1.0 - 1.7 * max(dA * angBase * 0.85, dR * radBase), 0.0, 1.0);
  float field = mix(flow, flow * 0.22 + threads * 1.05, fineVis);
  float rim = (warpA + warpB * 0.5) * 0.9;
  return vec2(field, rim);
}

vec4 shadeDisk(GSample g, float footprint) {
  float stretch = 5.75;
  float detail = 3.44;
  float turbulence = uDiskTurbulence;
  float doppler = uDiskDoppler;
  float spare0 = 0.43;
  float spare1 = -0.25;
  float spare2 = -0.67;
  float spare3 = 0.69;

  vec2 plane = g.position.xz;
  float radius = g.diskPolar.x;
  float azimuth = g.diskPolar.y;
  float radiusNorm = clamp(g.diskUv.x, 0.0, 1.0);
  vec3 viewDir = g.viewDir;

  float slant = max(abs(viewDir.y), 0.022);
  float grazing = min(1.0 / slant, 34.0);
  vec2 viewPlane = normalize(viewDir.xz + vec2(1e-6, 0.0));
  vec2 radialDir = normalize(plane + vec2(1e-6, 0.0));
  float alignR = clamp(abs(dot(radialDir, viewPlane)), 0.0, 1.0);
  float alignT = sqrt(max(1.0 - alignR * alignR, 0.0));
  float stretchSq = grazing * grazing - 1.0;
  float kR = sqrt(1.0 + stretchSq * alignR * alignR);
  float kT = sqrt(1.0 + stretchSq * alignT * alignT);
  float pixelWorld = footprint / max(detail * kR, stretch * kT / max(radius, ISCO));
  float dR = pixelWorld * kR;
  float dA = pixelWorld * kT / max(radius, ISCO);

  float omega = uDiskSpeed * 0.55 / pow(radius, 1.5);
  float omegaRef = uDiskSpeed * 0.55 / pow(SHEAR_REF_RADIUS, 1.5);
  float dOmega = omega - omegaRef;
  float rigid = fract(uTime * omegaRef / TAU) * TAU;
  float swirl = max(0.0, 0.85 + spare1);
  float flowBase = azimuth - rigid + swirl * log(radius / ISCO);

  float cycle = uTime / SHEAR_PERIOD;
  float u0 = fract(cycle);
  float u1 = fract(cycle + 0.5);
  float shear0 = (u0 - 0.5) * SHEAR_PERIOD;
  float shear1 = (u1 - 0.5) * SHEAR_PERIOD;
  float w0 = 1.0 - abs(2.0 * u0 - 1.0);
  float w1 = 1.0 - w0;
  float angle0 = flowBase - dOmega * shear0;
  float angle1 = flowBase - dOmega * shear1;

  float outward = smoothstep(0.0, 0.92, radiusNorm);
  float fray = max(0.0, 1.0 + spare3);
  float chaos = turbulence * (0.08 + 2.10 * outward * outward) * fray;
  float angBase = stretch * 0.45 * (0.80 + 1.45 * outward * fray);
  float radBase = detail * 2.35;
  float flowRad = detail * 0.105;

  float lobeShift = abs(dOmega) * SHEAR_PERIOD * 0.5 * angBase * 0.85;
  float rho = 1.0 - smoothstep(0.12, 1.1, lobeShift);
  vec2 blended;
  float lobeVariance = 1.0;
  if (rho > 0.98) {
    blended = smokeField(mix(angle1, angle0, w0), radius, angBase, radBase, flowRad, chaos, outward, dA, dR);
  } else {
    vec2 l0 = smokeField(angle0, radius, angBase, radBase, flowRad, chaos, outward, dA, dR);
    vec2 l1 = smokeField(angle1, radius, angBase, radBase, flowRad, chaos, outward, dA, dR);
    blended = mix(l1, l0, w0);
    lobeVariance = sqrt(max(w0 * w0 + w1 * w1 + 2.0 * rho * w0 * w1, 0.25));
  }
  float field = FIELD_MEAN + (blended.x - FIELD_MEAN) / lobeVariance;

  float cloudRate = omegaRef * 0.3;
  float cloudRigid = fract(uTime * cloudRate / TAU) * TAU;
  float cloudAngle = azimuth - cloudRigid + 0.32 * log(radius / ISCO);
  float cloudRaw = streakFbm(cloudAngle, radius, 20.0, 6.8, 2, dA, dR, 1.72, 1.86, 211.7);
  float cloud = smoothstep(0.28, 0.72, cloudRaw);
  field *= mix(0.8, 1.2, cloud);

  float rimNoise = blended.y;
  float innerEdge = smoothstep(0.0, 0.055, radiusNorm);
  float outerEdge = 1.0 - smoothstep(0.42 + rimNoise * 0.30 * fray, 1.0, radiusNorm);
  float envelope = innerEdge * outerEdge * mix(1.0, 0.62, outward);

  float contrast = max(0.2, 1.0 + spare2);
  float lo = 0.50 - 0.16 / contrast;
  float hi = 0.50 + 0.21 / contrast;
  float smoke = clamp(pow(smoothstep(lo, hi, field), 1.0 + 0.9 * contrast) * envelope, 0.0, 1.0);
  float fieldN = clamp((field - (lo - 0.10)) / max(hi - lo + 0.26, 0.02), 0.0, 1.0);
  float emissivity = (mix(0.05, 1.0, pow(fieldN, 1.35)) + 2.2 * pow(fieldN, 5.0)) * envelope;

  float path = pow(grazing, 0.62);
  float thickness = mix(0.30, 0.85, radiusNorm);
  float opticalDepth = smoke * thickness * path * uDiskDensity * 0.95;
  float coverage = 1.0 - exp(-opticalDepth);

  float heat = pow(1.0 - radiusNorm, 1.25);
  vec3 thermal = mix(vec3(0.52, 0.14, 0.03), vec3(1.0, 0.56, 0.17), smoothstep(0.03, 0.5, heat));
  thermal = mix(thermal, vec3(1.0, 0.94, 0.83), pow(heat, 2.2));

  vec3 tangent = normalize(vec3(-plane.y, 0.0, plane.x));
  float orbitalSpeed = min(0.64, 0.94 / sqrt(max(radius - HORIZON, 0.25)));
  float towardObserver = dot(tangent, -normalize(viewDir));
  float beaming = pow(clamp(1.0 / (1.0 - orbitalSpeed * towardObserver), 0.72, 1.55), 1.5 * doppler);
  float redshift = sqrt(max(1.0 - HORIZON / radius, 0.025));
  float facing = g.side >= 0.0 ? 1.0 : 0.82;
  float flux = pow(clamp(ISCO / radius, 0.0, 1.0), 1.7);
  float core = 1.0 + 2.6 * pow(1.0 - radiusNorm, 5.0);
  float faceOn = smoothstep(0.16, 0.75, abs(viewDir.y));
  float lift = 1.0 + 1.55 * (1.0 + spare0) * faceOn;
  float edgeGlow = 1.0 + 0.55 * smoothstep(6.0, 26.0, grazing);

  vec3 source = thermal * beaming * redshift * facing * flux * lift * edgeGlow * core * emissivity;
  return vec4(source * uDiskBrightness * 1.35, coverage);
}

// Minimal pcg3d port from @vgpu/wgsl-std/hash for crisp lensed background stars
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
float unitFloat(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }

vec3 shadeStars(vec3 dir, vec3 ddx, vec3 ddy) {
  vec3 d = normalize(dir);
  vec3 m = abs(d);
  vec2 faceUv;
  float faceId;
  int axis;
  if (m.x >= m.y && m.x >= m.z) { faceUv = d.yz / m.x; faceId = d.x > 0.0 ? 0.0 : 1.0; axis = 0; }
  else if (m.y >= m.z) { faceUv = d.xz / m.y; faceId = d.y > 0.0 ? 2.0 : 3.0; axis = 1; }
  else { faceUv = d.xy / m.z; faceId = d.z > 0.0 ? 4.0 : 5.0; axis = 2; }

  vec2 bProj = axis == 0 ? d.yz / abs(d.x) : axis == 1 ? d.xz / abs(d.y) : d.xy / abs(d.z);
  vec3 dx = d + ddx;
  vec3 dy = d + ddy;
  vec2 jx = (axis == 0 ? dx.yz / abs(dx.x) : axis == 1 ? dx.xz / abs(dx.y) : dx.xy / abs(dx.z)) - bProj;
  vec2 jy = (axis == 0 ? dy.yz / abs(dy.x) : axis == 1 ? dy.xz / abs(dy.y) : dy.xy / abs(dy.z)) - bProj;
  float det = jx.x * jy.y - jx.y * jy.x;
  float safeDet = abs(det) < 1e-24 ? 1e-24 : det;
  mat2 invJ = mat2(vec2(jy.y, -jx.y), vec2(-jy.x, jx.x)) / safeDet;
  float pxPerFace = 1.0 / sqrt(max(abs(det), 1e-24));

  float comp = 1.0 + dot(faceUv, faceUv);
  float root = sqrt(comp);
  float fillScale = 1.0 / (comp * root);
  float radScale = sqrt(comp * root);

  vec3 acc = vec3(0.0);
  float cellsArr[2] = float[2](38.0, 96.0);
  float radArr[2] = float[2](0.0024, 0.0014);
  float peakArr[2] = float[2](1.1, 0.52);
  int seeds[2] = int[2](17, 71);
  for (int sp = 0; sp < 2; sp++) {
    float cells = cellsArr[sp];
    vec2 grid = faceUv * cells;
    vec2 cell = floor(grid);
    uvec3 h = pcg3d(uvec3(ivec3(ivec2(cell), int(faceId) * 131 + seeds[sp])));
    float pres = unitFloat(h.x);
    float fill = clamp(0.75 * fillScale, 0.0, 1.0);
    if (pres <= fill) {
      vec2 jit = vec2(unitFloat(h.y), unitFloat(h.z)) - 0.5;
      vec2 ctr = cell + 0.5 + jit * 0.8;
      vec2 offPx = invJ * ((grid - ctr) / cells);
      float fRad = radArr[sp] * radScale;
      float sPx = clamp(fRad * pxPerFace, 1.0, 3.5);
      float fall = 1.0 - smoothstep(0.0, sPx, length(offPx));
      float flux = inversesqrt(1.0 + (pres / max(fill, 1e-6)) * 168.0);
      float gain = min(1.0, (fRad * pxPerFace) * (fRad * pxPerFace));
      vec3 tint = mix(vec3(1.17, 0.97, 0.74), vec3(0.90, 1.01, 1.18), unitFloat(h.y ^ h.z));
      acc += mix(vec3(1.0), tint, 0.5) * (fall * fall * peakArr[sp] * flux * gain * 1.9);
    }
  }
  return acc * uStarBrightness * (0.45 + 0.55 * uTierNorm);
}

float diskFootprint(GSample g) {
  float angular = 5.75;
  float ang = g.diskPolar.y - min(uTime, SHEAR_PERIOD * 0.5) * (uDiskSpeed * 0.55 / pow(g.diskPolar.x, 1.5));
  vec3 nc = vec3(cos(ang) * angular, sin(ang) * angular, g.diskPolar.x * 3.44);
  return min(max(max(fwidth(nc.x), fwidth(nc.y)), fwidth(nc.z)), 4.0);
}

void main() {
  ivec2 dims = textureSize(uHit1, 0);
  ivec2 tx = ivec2(clamp(vUv * vec2(dims), vec2(0.0), vec2(dims) - 1.0));
  vec4 h1 = texelFetch(uHit1, tx, 0);
  vec4 h2 = texelFetch(uHit2, tx, 0);
  vec4 sky = texelFetch(uSky, tx, 0);
  vec4 vw = texelFetch(uView, tx, 0);
  int flags = int(sky.w + 0.5);

  GSample frontRaw = decodeLayer(h1.xy, vw.xy, sky, flags);
  GSample backRaw = decodeLayer(h2.xy, vw.zw, sky, flags);
  float fpFront = diskFootprint(frontRaw);
  float fpBack = diskFootprint(backRaw);

  vec3 skyDdx = dFdx(frontRaw.rayDir);
  vec3 skyDdy = dFdy(frontRaw.rayDir);

  GSample front = rotateSample(frontRaw, -uSceneYaw);
  GSample back = rotateSample(backRaw, -uSceneYaw);

  vec3 bg = vec3(0.0);
  if (!front.isHole && front.escaped) {
    bg = shadeStars(front.rayDir, rotateY(skyDdx, -uSceneYaw), rotateY(skyDdy, -uSceneYaw));
  }

  vec3 color = bg;
  if (back.isHit && front.isHit) {
    vec4 bs = shadeDisk(back, fpBack);
    color = bs.rgb * bs.a * DISK_GAIN + color * (1.0 - bs.a);
  }
  if (front.isHit) {
    vec4 fs = shadeDisk(front, fpFront);
    color = fs.rgb * fs.a * DISK_GAIN + color * (1.0 - fs.a);
  }

  // Output linear HDR + alpha marker in A (1.0 = hole/disk core for clean stacking)
  outColor = vec4(max(color, vec3(0.0)), front.isHole ? 1.0 : 0.0);
}`;

// Pass 3: HDR bloom downsample & separable Gaussian blur (bloom.wgsl)
const BLOOM_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uSource;
uniform vec2 uSourceSize;
uniform vec2 uDirection;
uniform float uSigma;
uniform int uMode; // 0 = downsample, 1 = blur

void main() {
  vec2 texel = 1.0 / max(uSourceSize, vec2(1.0));
  if (uMode == 0) {
    vec2 off = texel * 0.5;
    vec3 c = (
      texture(uSource, clamp(vUv + vec2(-off.x, -off.y), vec2(0.0), vec2(1.0))).rgb +
      texture(uSource, clamp(vUv + vec2( off.x, -off.y), vec2(0.0), vec2(1.0))).rgb +
      texture(uSource, clamp(vUv + vec2(-off.x,  off.y), vec2(0.0), vec2(1.0))).rgb +
      texture(uSource, clamp(vUv + vec2( off.x,  off.y), vec2(0.0), vec2(1.0))).rgb
    ) * 0.25;
    outColor = vec4(c, 1.0);
  } else {
    float sigma = max(uSigma, 0.5);
    float inv2 = 0.5 / (sigma * sigma);
    float w0 = 1.0;
    float w1 = exp(-1.0 * inv2);
    float w2 = exp(-4.0 * inv2);
    float w3 = exp(-9.0 * inv2);
    float w4 = exp(-16.0 * inv2);
    float p12 = w1 + w2;
    float p34 = w3 + w4;
    float o12 = (w1 + 2.0 * w2) / max(p12, 1e-6);
    float o34 = (3.0 * w3 + 4.0 * w4) / max(p34, 1e-6);
    float norm = w0 + 2.0 * (p12 + p34);
    vec2 stepV = uDirection * texel;
    vec3 c = texture(uSource, vUv).rgb * w0;
    c += texture(uSource, clamp(vUv + stepV * o12, vec2(0.0), vec2(1.0))).rgb * p12;
    c += texture(uSource, clamp(vUv - stepV * o12, vec2(0.0), vec2(1.0))).rgb * p12;
    c += texture(uSource, clamp(vUv + stepV * o34, vec2(0.0), vec2(1.0))).rgb * p34;
    c += texture(uSource, clamp(vUv - stepV * o34, vec2(0.0), vec2(1.0))).rgb * p34;
    outColor = vec4(c / norm, 1.0);
  }
}`;

// Pass 4: Combine 3-mip bloom, ACES tonemap, optional color-wheel tint (composite.wgsl)
const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uScene;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform sampler2D uBloom3;
uniform float uBloomStrength;
uniform vec3 uTintColor;
uniform float uTintStrength; // 0 = exact VGPU monochrome silver/black Interstellar look!
uniform float uOpaque; // 1 = solo deep space, 0 = stacked blend

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3(0.0), vec3(1.0));
}

void main() {
  vec4 raw = texture(uScene, vUv);
  vec3 bloom =
    texture(uBloom1, vUv).rgb * 0.50 +
    texture(uBloom2, vUv).rgb * 0.32 +
    texture(uBloom3, vUv).rgb * 0.18;
  vec3 hdr = raw.rgb + bloom * uBloomStrength;
  vec3 color = aces(hdr * 1.15);

  vec2 centered = vUv - vec2(0.5);
  float vignette = 1.0 - smoothstep(0.52, 1.18, length(centered) * 1.55);
  color *= mix(0.72, 1.0, vignette);
  color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.2));

  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  // Preserve iconic monochrome Interstellar look at tintStrength=0; tint midtones cleanly while
  // keeping event horizon pitch black & white-hot inner photon ring sparkling!
  vec3 mono = vec3(luma);
  vec3 tNorm = uTintColor / max(0.05, max(uTintColor.r, max(uTintColor.g, uTintColor.b)));
  vec3 tinted = mix(tNorm * pow(luma, 0.88) * 1.15, vec3(1.0), smoothstep(0.78, 1.0, luma) * 0.75);
  vec3 finalRgb = clamp(mix(mono, tinted, clamp(uTintStrength, 0.0, 1.0)), vec3(0.0), vec3(1.0));

  float edgeFade = 1.0 - smoothstep(0.32, 0.58, max(abs(centered.x), abs(centered.y) * 0.92));
  float stackAlpha = clamp(max(raw.a * 0.92, smoothstep(0.04, 0.42, luma)) * mix(0.65, 1.0, edgeFade), 0.0, 1.0);
  outColor = vec4(finalRgb, mix(stackAlpha, 1.0, uOpaque));
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('shader create failed');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`shader compile error: ${log}`);
  }
  return s;
}

function link(gl: WebGL2RenderingContext, frag: string): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  const p = gl.createProgram()!;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`program link error: ${log}`);
  }
  return p;
}

function createFloatTarget(
  gl: WebGL2RenderingContext,
  internalFormat: number,
  type: number,
  w: number,
  h: number,
  filter: number
) {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, w, h };
}

export interface SingularityBlackHoleCanvasProps {
  width: number;
  height: number;
  borderRadius: number;
  tier: EvolutionTier;
  intensity?: number; // 0..3.0 (disk brightness)
  spread?: number; // 0..2.0 (HDR bloom strength & radius)
  speed?: number; // 0..3.0 (disk swirl speed; 0 = paused)
  density?: number; // 0.2..2.5 (disk optical density multiplier)
  turbulence?: number; // 0..2.0 (disk plasma turbulence multiplier)
  doppler?: number; // 0..2.0 (relativistic Doppler beaming multiplier)
  starBrightness?: number; // 0..2.5 (lensed starfield brightness multiplier)
  cameraRollDeg?: number; // -45..45 deg (disk tilt angle)
  cameraPitchDeg?: number; // 2..35 deg (camera elevation)
  cameraZoom?: number; // 0.6..1.5 (black hole scale/zoom)
  tintColor?: readonly [number, number, number]; // normalized RGB 0..1
  tintStrength?: number; // 0..1 (0 = iconic monochrome Interstellar black hole)
  opaque?: boolean; // true when solo, false when stacked over another Aura
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  compact?: boolean;
  bypassPoolLimit?: boolean;
  zIndex?: number;
  canvasElRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  onAvailabilityChange?: (available: boolean) => void;
}

export const SingularityBlackHoleCanvas: React.FC<SingularityBlackHoleCanvasProps> = ({
  width,
  height,
  borderRadius,
  tier,
  intensity = 1.0,
  spread = 1.0,
  speed = 1.0,
  density = 1.0,
  turbulence = 1.0,
  doppler = 1.0,
  starBrightness = 1.0,
  cameraRollDeg = -15,
  cameraPitchDeg = 9,
  cameraZoom = 1.0,
  tintColor = [0.68, 0.42, 1.0],
  tintStrength = 0.0,
  opaque = true,
  pointerRef,
  compact = false,
  bypassPoolLimit = false,
  zIndex,
  canvasElRef,
  onAvailabilityChange,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const onAvailabilityRef = useRef(onAvailabilityChange);
  onAvailabilityRef.current = onAvailabilityChange;
  const propsRef = useRef({
    tier,
    intensity,
    spread,
    speed,
    density,
    turbulence,
    doppler,
    starBrightness,
    cameraRollDeg,
    cameraPitchDeg,
    cameraZoom,
    tintColor,
    tintStrength,
    opaque,
  });
  propsRef.current = {
    tier,
    intensity,
    spread,
    speed,
    density,
    turbulence,
    doppler,
    starBrightness,
    cameraRollDeg,
    cameraPitchDeg,
    cameraZoom,
    tintColor,
    tintStrength,
    opaque,
  };
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;
    let cv: HTMLCanvasElement | null = null;
    let glRef: WebGL2RenderingContext | null = null;
    let releaseSlot: (() => void) | null = null;
    let deleteResources: (() => void) | null = null;

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      teardown(true);
    };

    const teardown = (triggerFallback: boolean) => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      if (cv) {
        cv.removeEventListener('webglcontextlost', onContextLost);
      }
      try {
        if (glRef && !glRef.isContextLost()) {
          deleteResources?.();
        }
      } catch {
        // ignore GL cleanup errors on lost context
      }
      releaseWebgl2ContextImmediately(glRef);
      glRef = null;
      if (cv) {
        cv.remove();
        cv = null;
      }
      if (canvasElRef) canvasElRef.current = null;
      releaseSlot?.();
      releaseSlot = null;
      if (triggerFallback) {
        setUnavailable(true);
        onAvailabilityRef.current?.(false);
      }
    };

    const priority = !compact && bypassPoolLimit ? 'hero' : compact ? 'compact' : 'normal';
    releaseSlot = acquireAuraWebglSlot('singularity', priority, () => teardown(true));
    if (!releaseSlot) {
      setUnavailable(true);
      onAvailabilityRef.current?.(false);
      return;
    }

    cv = document.createElement('canvas');
    cv.style.width = '100%';
    cv.style.height = '100%';
    cv.style.display = 'block';
    cv.style.pointerEvents = 'none';
    cv.addEventListener('webglcontextlost', onContextLost, false);
    host.replaceChildren(cv);
    if (canvasElRef) canvasElRef.current = cv;

    const gl = cv.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      teardown(true);
      return;
    }
    glRef = gl;

    // Require float or half-float render target support for accurate geodesic G-buffer
    const hasFloat = Boolean(gl.getExtension('EXT_color_buffer_float'));
    const hasHalfFloat = Boolean(gl.getExtension('EXT_color_buffer_half_float'));
    if (!hasFloat && !hasHalfFloat) {
      teardown(true);
      return;
    }
    const linearFloat = Boolean(gl.getExtension('OES_texture_float_linear'));
    const internalFmt = hasFloat ? gl.RGBA16F : gl.RGBA16F;
    const texType = hasFloat && !hasHalfFloat ? gl.FLOAT : gl.HALF_FLOAT;
    const bloomFilter = texType === gl.FLOAT && !linearFloat ? gl.NEAREST : gl.LINEAR;

    setUnavailable(false);
    onAvailabilityRef.current?.(true);

    const dpr = Math.min(compact ? 1.25 : 1.75, window.devicePixelRatio || 1);
    const bw = Math.max(24, Math.floor(width * dpr));
    const bh = Math.max(24, Math.floor(height * dpr));
    cv.width = bw;
    cv.height = bh;

    let bakeProg: WebGLProgram;
    let shadeProg: WebGLProgram;
    let bloomProg: WebGLProgram;
    let compProg: WebGLProgram;
    try {
      bakeProg = link(gl, BAKE_FRAG);
      shadeProg = link(gl, SHADE_FRAG);
      bloomProg = link(gl, BLOOM_FRAG);
      compProg = link(gl, COMPOSITE_FRAG);
    } catch (err) {
      console.warn('[SingularityBlackHoleCanvas] shader init failed:', err);
      teardown(true);
      return;
    }

    const quadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Upload deterministic 64³ 3D noise volume
    const noiseTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, noiseTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.R8,
      NOISE_SIZE,
      NOISE_SIZE,
      NOISE_SIZE,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      getNoiseVolumeData()
    );
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);

    // MRT G-buffer (4 textures, baked ONCE!)
    const hit1Tgt = createFloatTarget(gl, internalFmt, texType, bw, bh, gl.NEAREST);
    const hit2Tgt = createFloatTarget(gl, internalFmt, texType, bw, bh, gl.NEAREST);
    const skyTgt = createFloatTarget(gl, internalFmt, texType, bw, bh, gl.NEAREST);
    const viewTgt = createFloatTarget(gl, internalFmt, texType, bw, bh, gl.NEAREST);
    const gFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, gFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hit1Tgt.tex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, hit2Tgt.tex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, skyTgt.tex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT3, gl.TEXTURE_2D, viewTgt.tex, 0);
    gl.drawBuffers([
      gl.COLOR_ATTACHMENT0,
      gl.COLOR_ATTACHMENT1,
      gl.COLOR_ATTACHMENT2,
      gl.COLOR_ATTACHMENT3,
    ]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // HDR Scene + 3-mip bloom chain
    const sceneTgt = createFloatTarget(gl, internalFmt, texType, bw, bh, bloomFilter);
    const b1w = Math.max(8, Math.floor(bw / 2));
    const b1h = Math.max(8, Math.floor(bh / 2));
    const b2w = Math.max(4, Math.floor(b1w / 2));
    const b2h = Math.max(4, Math.floor(b1h / 2));
    const b3w = Math.max(2, Math.floor(b2w / 2));
    const b3h = Math.max(2, Math.floor(b2h / 2));
    const b1A = createFloatTarget(gl, internalFmt, texType, b1w, b1h, bloomFilter);
    const b1B = createFloatTarget(gl, internalFmt, texType, b1w, b1h, bloomFilter);
    const b2A = createFloatTarget(gl, internalFmt, texType, b2w, b2h, bloomFilter);
    const b2B = createFloatTarget(gl, internalFmt, texType, b2w, b2h, bloomFilter);
    const b3A = createFloatTarget(gl, internalFmt, texType, b3w, b3h, bloomFilter);
    const b3B = createFloatTarget(gl, internalFmt, texType, b3w, b3h, bloomFilter);

    // Geodesic bake helper — runs once on mount, and fast re-bakes (~4ms) ONLY if
    // the user drags Camera Tilt, Elevation, or Zoom!
    const DISK_OUTER = 9.0;
    const bakeU = {
      resolution: gl.getUniformLocation(bakeProg, 'uResolution'),
      yaw: gl.getUniformLocation(bakeProg, 'uYaw'),
      pitch: gl.getUniformLocation(bakeProg, 'uPitch'),
      orbitRadius: gl.getUniformLocation(bakeProg, 'uOrbitRadius'),
      diskOuter: gl.getUniformLocation(bakeProg, 'uDiskOuter'),
      fov: gl.getUniformLocation(bakeProg, 'uFov'),
      centerX: gl.getUniformLocation(bakeProg, 'uCenterX'),
      centerY: gl.getUniformLocation(bakeProg, 'uCenterY'),
      roll: gl.getUniformLocation(bakeProg, 'uRoll'),
    };
    let bakedRoll = Number.NaN;
    let bakedPitch = Number.NaN;
    let bakedZoom = Number.NaN;

    const runGeodesicBake = (rollDeg: number, pitchDeg: number, zoom: number) => {
      const rollRad = (rollDeg * Math.PI) / 180;
      const pitchRad = (pitchDeg * Math.PI) / 180;
      gl.bindFramebuffer(gl.FRAMEBUFFER, gFbo);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(bakeProg);
      gl.uniform2f(bakeU.resolution, bw, bh);
      gl.uniform1f(bakeU.yaw, 0.0);
      gl.uniform1f(bakeU.pitch, pitchRad);
      gl.uniform1f(bakeU.orbitRadius, 14.5);
      gl.uniform1f(bakeU.diskOuter, DISK_OUTER);
      gl.uniform1f(bakeU.fov, 2.15 * Math.max(0.5, Math.min(1.8, zoom)));
      gl.uniform1f(bakeU.centerX, 0.0);
      gl.uniform1f(bakeU.centerY, 0.04);
      gl.uniform1f(bakeU.roll, rollRad);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      bakedRoll = rollDeg;
      bakedPitch = pitchDeg;
      bakedZoom = zoom;
    };

    // Cache uniform locations
    const shadeU = {
      hit1: gl.getUniformLocation(shadeProg, 'uHit1'),
      hit2: gl.getUniformLocation(shadeProg, 'uHit2'),
      sky: gl.getUniformLocation(shadeProg, 'uSky'),
      view: gl.getUniformLocation(shadeProg, 'uView'),
      noise: gl.getUniformLocation(shadeProg, 'uNoise'),
      time: gl.getUniformLocation(shadeProg, 'uTime'),
      diskOuter: gl.getUniformLocation(shadeProg, 'uDiskOuter'),
      sceneYaw: gl.getUniformLocation(shadeProg, 'uSceneYaw'),
      diskBrightness: gl.getUniformLocation(shadeProg, 'uDiskBrightness'),
      diskSpeed: gl.getUniformLocation(shadeProg, 'uDiskSpeed'),
      diskDensity: gl.getUniformLocation(shadeProg, 'uDiskDensity'),
      diskTurbulence: gl.getUniformLocation(shadeProg, 'uDiskTurbulence'),
      diskDoppler: gl.getUniformLocation(shadeProg, 'uDiskDoppler'),
      starBrightness: gl.getUniformLocation(shadeProg, 'uStarBrightness'),
      tierNorm: gl.getUniformLocation(shadeProg, 'uTierNorm'),
    };
    const bloomU = {
      source: gl.getUniformLocation(bloomProg, 'uSource'),
      sourceSize: gl.getUniformLocation(bloomProg, 'uSourceSize'),
      direction: gl.getUniformLocation(bloomProg, 'uDirection'),
      sigma: gl.getUniformLocation(bloomProg, 'uSigma'),
      mode: gl.getUniformLocation(bloomProg, 'uMode'),
    };
    const compU = {
      scene: gl.getUniformLocation(compProg, 'uScene'),
      bloom1: gl.getUniformLocation(compProg, 'uBloom1'),
      bloom2: gl.getUniformLocation(compProg, 'uBloom2'),
      bloom3: gl.getUniformLocation(compProg, 'uBloom3'),
      bloomStrength: gl.getUniformLocation(compProg, 'uBloomStrength'),
      tintColor: gl.getUniformLocation(compProg, 'uTintColor'),
      tintStrength: gl.getUniformLocation(compProg, 'uTintStrength'),
      opaque: gl.getUniformLocation(compProg, 'uOpaque'),
    };

    const runBloomMip = (
      srcTex: WebGLTexture,
      srcW: number,
      srcH: number,
      tgtA: ReturnType<typeof createFloatTarget>,
      tgtB: ReturnType<typeof createFloatTarget>,
      sigma: number
    ) => {
      gl.useProgram(bloomProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(bloomU.source, 0);
      gl.uniform2f(bloomU.sourceSize, srcW, srcH);
      gl.uniform1i(bloomU.mode, 0);
      gl.uniform1f(bloomU.sigma, sigma);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tgtA.fbo);
      gl.viewport(0, 0, tgtA.w, tgtA.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.uniform1i(bloomU.mode, 1);
      gl.uniform2f(bloomU.sourceSize, tgtA.w, tgtA.h);
      gl.bindTexture(gl.TEXTURE_2D, tgtA.tex);
      gl.uniform2f(bloomU.direction, 1, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tgtB.fbo);
      gl.viewport(0, 0, tgtB.w, tgtB.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindTexture(gl.TEXTURE_2D, tgtB.tex);
      gl.uniform2f(bloomU.direction, 0, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tgtA.fbo);
      gl.viewport(0, 0, tgtA.w, tgtA.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    let lastTime = performance.now();
    let lastDraw = -Infinity;
    let simTime = 4.0;
    let sceneYaw = 0;
    const FRAME_INTERVAL = compact ? 50 : 20; // silky ~50fps hero / 20fps strip

    deleteResources = () => {
      if (!gl) return;
      [hit1Tgt, hit2Tgt, skyTgt, viewTgt, sceneTgt, b1A, b1B, b2A, b2B, b3A, b3B].forEach((tg) => {
        gl!.deleteFramebuffer(tg.fbo);
        gl!.deleteTexture(tg.tex);
      });
      gl.deleteFramebuffer(gFbo);
      gl.deleteTexture(noiseTex);
      gl.deleteBuffer(quadBuf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(bakeProg);
      gl.deleteProgram(shadeProg);
      gl.deleteProgram(bloomProg);
      gl.deleteProgram(compProg);
    };

    const tick = (now: number) => {
      if (disposed || !gl || gl.isContextLost()) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastDraw < FRAME_INTERVAL) return;
      const dt = Math.min(0.05, Math.max(0.0, (now - lastTime) / 1000));
      lastTime = now;
      lastDraw = now;

      const {
        tier: t,
        intensity: amt,
        spread: spr,
        speed: spd,
        density: dens,
        turbulence: turb,
        doppler: dopp,
        starBrightness: sBright,
        cameraRollDeg: cRoll,
        cameraPitchDeg: cPitch,
        cameraZoom: cZoom,
        tintColor: tc,
        tintStrength: ts,
        opaque: opq,
      } = propsRef.current;

      if (cRoll !== bakedRoll || cPitch !== bakedPitch || cZoom !== bakedZoom) {
        runGeodesicBake(cRoll, cPitch, cZoom);
      }

      simTime += dt * Math.max(0, spd);
      const ptr = pointerRef.current;
      const targetYaw = ptr.active ? ptr.x * 0.24 : Math.sin(simTime * 0.14) * 0.06;
      sceneYaw += (targetYaw - sceneYaw) * (1 - Math.exp(-dt / 0.28));

      const tierNorm = Math.max(0.2, Math.min(1.0, t / 5));
      const tierBright = [0, 0.26, 0.44, 0.62, 0.78, 0.92][t] ?? 0.75;
      const tierDensity = ([0, 0.68, 0.92, 1.15, 1.32, 1.48][t] ?? 1.38) * Math.max(0.15, dens);
      const tierBloom = [0, 0.42, 0.65, 0.88, 1.05, 1.25][t] ?? 1.0;

      gl.bindVertexArray(vao);

      // Pass 2: Shade G-buffer into HDR target
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTgt.fbo);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(shadeProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, hit1Tgt.tex);
      gl.uniform1i(shadeU.hit1, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, hit2Tgt.tex);
      gl.uniform1i(shadeU.hit2, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, skyTgt.tex);
      gl.uniform1i(shadeU.sky, 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, viewTgt.tex);
      gl.uniform1i(shadeU.view, 3);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_3D, noiseTex);
      gl.uniform1i(shadeU.noise, 4);

      gl.uniform1f(shadeU.time, simTime);
      gl.uniform1f(shadeU.diskOuter, DISK_OUTER);
      gl.uniform1f(shadeU.sceneYaw, sceneYaw);
      gl.uniform1f(shadeU.diskBrightness, tierBright * amt);
      gl.uniform1f(shadeU.diskSpeed, 0.75);
      gl.uniform1f(shadeU.diskDensity, tierDensity);
      gl.uniform1f(shadeU.diskTurbulence, 4.46 * Math.max(0, turb));
      gl.uniform1f(shadeU.diskDoppler, 1.21 * Math.max(0, dopp));
      gl.uniform1f(
        shadeU.starBrightness,
        Math.min(3.0, (0.55 + tierNorm * 0.65) * Math.max(0, sBright))
      );
      gl.uniform1f(shadeU.tierNorm, tierNorm);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 3: 3-mip separable HDR bloom
      const sigma = 1.5 * Math.max(0.35, spr);
      runBloomMip(sceneTgt.tex, bw, bh, b1A, b1B, sigma);
      runBloomMip(b1A.tex, b1w, b1h, b2A, b2B, sigma);
      runBloomMip(b2A.tex, b2w, b2h, b3A, b3B, sigma);

      // Pass 4: Composite + ACES tonemap -> card canvas
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTgt.tex);
      gl.uniform1i(compU.scene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b1A.tex);
      gl.uniform1i(compU.bloom1, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, b2A.tex);
      gl.uniform1i(compU.bloom2, 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, b3A.tex);
      gl.uniform1i(compU.bloom3, 3);
      gl.uniform1f(compU.bloomStrength, tierBloom * Math.max(0.2, amt * 0.72) * (0.55 + spr * 0.45));
      gl.uniform3f(compU.tintColor, tc[0], tc[1], tc[2]);
      gl.uniform1f(compU.tintStrength, ts);
      gl.uniform1f(compU.opaque, opq ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      teardown(false);
    };
  }, [width, height, compact, pointerRef, bypassPoolLimit]);

  if (unavailable) return null;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-aura-layer="singularity"
      data-layer-z={zIndex ?? 2}
      style={{
        position: 'absolute',
        inset: 0,
        width,
        height,
        borderRadius,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: zIndex ?? 2,
      }}
    />
  );
};
