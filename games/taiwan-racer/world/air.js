import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 空氣：隨高度變稀的霧，面向太陽的方向偏暖。透過 airy() 套到遊戲自己的材質上，
 * 不會動到 three.js 的共用著色器（大廳其他 3D 遊戲也在用同一份引擎）。
 */
export const AIR = {
  airColor: { value: new THREE.Color() },
  airSun: { value: new THREE.Color() },
  airDir: { value: new THREE.Vector3(0, 1, 0) },
  airInfo: { value: new THREE.Vector3(0.0005, 0.01, 0) } // 濃度、隨高度衰減、基準海拔
};

export const AIR_GLSL = `
  uniform vec3 airColor, airSun, airDir, airInfo;
  vec3 breathe(vec3 col, vec3 p, vec3 eye) {
    vec3 v = p - eye; float d = length(v); v /= max(d, .001);
    float h = airInfo.y * v.y * d;
    float mean = abs(h) > .001 ? (1. - exp(-h)) / h : 1.;
    float amount = 1. - exp(-airInfo.x * exp(-airInfo.y * max(0., eye.y - airInfo.z)) * mean * d);
    float s = max(dot(v, airDir), 0.);
    return mix(col, mix(airColor, airSun, pow(s, 5.) * .85), clamp(amount, 0., 1.));
  }`;

/** 給 three.js 內建材質加上空氣；extra(shader) 可再追加自己的修改 */
export function airy(mat, extra = null, key = '') {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, AIR);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAir;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 q = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vAir = (modelMatrix * q).xyz; }`);
    // 霧要在色調映射之前混入，亮度才正確
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAir;\n${AIR_GLSL}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = breathe(gl_FragColor.rgb, vAir, cameraPosition);');
    extra?.(sh);
  };
  mat.customProgramCacheKey = () => `racer-${key}`;
  return mat;
}

export function setAir(mood, sun) {
  AIR.airColor.value.set(mood.fog.color);
  AIR.airSun.value.set(mood.fog.sun);
  AIR.airDir.value.copy(sun);
  AIR.airInfo.value.set(mood.fog.density, mood.fog.fall, mood.fog.base);
}
