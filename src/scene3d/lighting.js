import * as THREE from 'three';
import { createSunbeamTexture, createDustSpriteTexture } from './textures.js';

export function timeToPeriod(timeStr) {
  const h = parseInt((timeStr || '08:15').split(':')[0], 10);
  if (Number.isNaN(h)) return 'morning';
  if (h < 7 || (h === 7 && parseInt((timeStr || '0').split(':')[1], 10) < 30)) return 'dawn';
  if (h < 12) return 'morning';
  if (h < 15) return 'noon';
  if (h < 18) return 'afternoon';
  return 'evening';
}

const PERIOD_PRESETS = {
  dawn: {
    skyTop: '#5678a8',
    skyMid: '#f2b8a0',
    skyBot: '#fce3c8',
    fogColor: '#e8c8b6',
    hemiSky: '#ffd9c2',
    hemiGround: '#4a433d',
    hemiInt: 0.92,
    sunColor: '#ffb87c',
    sunInt: 1.9,
    sunPos: [-16, 6.2, -3.5],
    indoorInt: 0.9,
    corrInt: 0.85,
    lampEmissive: 1.35,
    seewoEmissive: 0.34,
    beamOpacity: 0.36,
    exposure: 1.04
  },
  morning: {
    skyTop: '#4a8fd9',
    skyMid: '#96c9f7',
    skyBot: '#e3f1ff',
    fogColor: '#d3e5f6',
    hemiSky: '#e8f3ff',
    hemiGround: '#7a7265',
    hemiInt: 1.15,
    sunColor: '#fff5e0',
    sunInt: 2.6,
    sunPos: [-15, 11.5, -2.5],
    indoorInt: 0.35,
    corrInt: 0.45,
    lampEmissive: 0.35,
    seewoEmissive: 0.24,
    beamOpacity: 0.26,
    exposure: 1.08
  },
  noon: {
    skyTop: '#3b82d6',
    skyMid: '#8bc2f5',
    skyBot: '#d9ecff',
    fogColor: '#cfe4f7',
    hemiSky: '#f5f9ff',
    hemiGround: '#8a8275',
    hemiInt: 1.25,
    sunColor: '#fffaf0',
    sunInt: 2.85,
    sunPos: [-12, 16.0, 1.0],
    indoorInt: 0.28,
    corrInt: 0.35,
    lampEmissive: 0.22,
    seewoEmissive: 0.22,
    beamOpacity: 0.16,
    exposure: 1.05
  },
  afternoon: {
    skyTop: '#4e6fa8',
    skyMid: '#e8a878',
    skyBot: '#ffdba8',
    fogColor: '#e9c8a3',
    hemiSky: '#ffe3bd',
    hemiGround: '#6c5a4a',
    hemiInt: 1.05,
    sunColor: '#ffc278',
    sunInt: 2.95,
    sunPos: [-17, 6.8, 3.2],
    indoorInt: 0.42,
    corrInt: 0.5,
    lampEmissive: 0.42,
    seewoEmissive: 0.28,
    beamOpacity: 0.48,
    exposure: 1.10
  },
  evening: {
    skyTop: '#0a1228',
    skyMid: '#162448',
    skyBot: '#293760',
    fogColor: '#16223d',
    hemiSky: '#637aa8',
    hemiGround: '#322f2b',
    hemiInt: 0.55,
    sunColor: '#6d8fd1',
    sunInt: 0.35,
    sunPos: [-14, 10, -4],
    indoorInt: 2.25,
    corrInt: 1.85,
    lampEmissive: 2.4,
    seewoEmissive: 0.52,
    beamOpacity: 0.0,
    exposure: 1.12
  }
};

export function createLightingSystem(scene, renderer, roomHandles) {
  // Procedural vertical gradient sky dome
  const skyUniforms = {
    topColor: { value: new THREE.Color('#4a8fd9') },
    midColor: { value: new THREE.Color('#96c9f7') },
    bottomColor: { value: new THREE.Color('#e3f1ff') }
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), skyMat);
  scene.add(skyDome);

  const fog = new THREE.FogExp2('#d3e5f6', 0.006);
  scene.fog = fog;

  // Main lights
  const hemi = new THREE.HemisphereLight('#e8f3ff', '#7a7265', 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff5e0', 2.6);
  sun.position.set(-15, 11.5, -2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10.5;
  sun.shadow.camera.right = 10.5;
  sun.shadow.camera.top = 10.5;
  sun.shadow.camera.bottom = -10.5;
  sun.shadow.camera.near = 1.0;
  sun.shadow.camera.far = 42.0;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.028;
  scene.add(sun);

  // Soft interior bounce/fluorescent lights
  const indoorLightA = new THREE.PointLight('#fff4df', 0.35, 16, 1.2);
  indoorLightA.position.set(-1.0, 2.95, -1.8);
  scene.add(indoorLightA);

  const indoorLightB = new THREE.PointLight('#fff4df', 0.35, 16, 1.2);
  indoorLightB.position.set(1.2, 2.95, 2.1);
  scene.add(indoorLightB);

  // Soft front board accent so blackboard stays readable at dusk/evening
  const boardLight = new THREE.PointLight('#fff8eb', 0.45, 10, 1.3);
  boardLight.position.set(0, 2.85, -4.4);
  scene.add(boardLight);

  // Corridor ceiling lights
  const corrLightA = new THREE.PointLight('#fff6e0', 0.45, 14, 1.25);
  corrLightA.position.set(6.35, 3.05, -2.8);
  scene.add(corrLightA);

  const corrLightB = new THREE.PointLight('#fff6e0', 0.45, 14, 1.25);
  corrLightB.position.set(6.35, 3.05, 3.2);
  scene.add(corrLightB);

  // Volumetric sunbeam shafts streaming through 3 left windows
  const sunbeamTex = createSunbeamTexture();
  const beamMat = new THREE.MeshBasicMaterial({
    map: sunbeamTex,
    color: '#ffe8b8',
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const beamsGroup = new THREE.Group();
  beamsGroup.name = 'Sunbeams';
  scene.add(beamsGroup);
  [-3.2, 0.0, 3.2].forEach(wz => {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 5.4), beamMat);
    shaft.position.set(-2.65, 1.35, wz);
    shaft.rotation.z = -0.92;
    shaft.rotation.y = Math.PI / 2;
    shaft.renderOrder = 5;
    beamsGroup.add(shaft);

    const shaftCross = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 5.0), beamMat);
    shaftCross.position.set(-2.65, 1.35, wz);
    shaftCross.rotation.z = -0.92;
    shaftCross.rotation.y = Math.PI / 2 + 0.35;
    shaftCross.renderOrder = 5;
    beamsGroup.add(shaftCross);
  });

  // Floating sunlit chalk dust motes
  const dustCount = 240;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSpeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = -4.5 + Math.random() * 7.2;
    dustPos[i * 3 + 1] = 0.55 + Math.random() * 2.55;
    dustPos[i * 3 + 2] = -4.8 + Math.random() * 9.6;
    dustSpeed[i] = 0.08 + Math.random() * 0.14;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: createDustSpriteTexture(),
    color: '#fff6d6',
    size: 0.044,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Outdoor Rain Particles (positioned outside left windows & corridor balcony)
  const rainCount = 320;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSpeed = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side < 0 ? (-5.8 - Math.random() * 8.0) : (8.5 + Math.random() * 9.0);
    const y = -2 + Math.random() * 12;
    const z = -12 + Math.random() * 24;
    rainPos[i * 6] = x;
    rainPos[i * 6 + 1] = y;
    rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x - 0.08;
    rainPos[i * 6 + 4] = y - 0.55;
    rainPos[i * 6 + 5] = z;
    rainSpeed[i] = 10 + Math.random() * 5;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.58 })
  );
  rainLines.visible = false;
  scene.add(rainLines);

  // Outdoor Snow Particles
  const snowCount = 260;
  const snowPos = new Float32Array(snowCount * 3);
  const snowPhase = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    snowPos[i * 3] = side < 0 ? (-5.8 - Math.random() * 9.0) : (8.4 + Math.random() * 9.5);
    snowPos[i * 3 + 1] = -2 + Math.random() * 12;
    snowPos[i * 3 + 2] = -12 + Math.random() * 24;
    snowPhase[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: createDustSpriteTexture(),
      color: '#ffffff',
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    })
  );
  snowPoints.visible = false;
  scene.add(snowPoints);

  let currentPeriod = 'morning';
  let currentWeather = 'sunny';
  let fanSpeed = 2.6;

  function applyEnvironment(period, weather) {
    currentPeriod = PERIOD_PRESETS[period] ? period : 'morning';
    currentWeather = weather || 'sunny';
    const p = PERIOD_PRESETS[currentPeriod];

    let skyTop = new THREE.Color(p.skyTop);
    let skyMid = new THREE.Color(p.skyMid);
    let skyBot = new THREE.Color(p.skyBot);
    let fogCol = new THREE.Color(p.fogColor);
    let fogDensity = 0.0065;
    let sunMul = 1.0;
    let beamMul = 1.0;
    let exposure = p.exposure;
    fanSpeed = 2.4;

    if (currentWeather === 'rain') {
      skyTop.lerp(new THREE.Color('#475569'), 0.65);
      skyMid.lerp(new THREE.Color('#64748b'), 0.65);
      skyBot.lerp(new THREE.Color('#94a3b8'), 0.6);
      fogCol.lerp(new THREE.Color('#7c8b9c'), 0.6);
      fogDensity = 0.016;
      sunMul = 0.48;
      beamMul = 0.0;
      fanSpeed = 1.0;
    } else if (currentWeather === 'snow') {
      skyTop.lerp(new THREE.Color('#7f94ab'), 0.55);
      skyMid.lerp(new THREE.Color('#cbd5e1'), 0.55);
      skyBot.lerp(new THREE.Color('#eef2f6'), 0.55);
      fogCol.lerp(new THREE.Color('#dbe3ec'), 0.55);
      fogDensity = 0.014;
      sunMul = 0.72;
      beamMul = 0.15;
      fanSpeed = 0.0;
    } else if (currentWeather === 'fog') {
      fogCol.lerp(new THREE.Color('#d6dde6'), 0.65);
      fogDensity = 0.036;
      sunMul = 0.62;
      beamMul = 0.25;
      fanSpeed = 1.2;
    } else if (currentWeather === 'heat') {
      skyMid.lerp(new THREE.Color('#fcd39d'), 0.25);
      exposure = p.exposure + 0.05;
      beamMul = 1.25;
      fanSpeed = 6.2;
    }

    skyUniforms.topColor.value.copy(skyTop);
    skyUniforms.midColor.value.copy(skyMid);
    skyUniforms.bottomColor.value.copy(skyBot);
    fog.color.copy(fogCol);
    fog.density = fogDensity;

    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemiInt * (currentWeather === 'rain' ? 0.85 : 1.0);

    sun.color.set(p.sunColor);
    sun.intensity = p.sunInt * sunMul;
    sun.position.set(...p.sunPos);

    const indoorBoost = (currentWeather === 'rain' || currentWeather === 'fog') && currentPeriod !== 'evening' ? 0.55 : 0;
    indoorLightA.intensity = p.indoorInt + indoorBoost;
    indoorLightB.intensity = p.indoorInt + indoorBoost;
    boardLight.intensity = p.indoorInt * 0.6 + 0.25;
    corrLightA.intensity = p.corrInt + indoorBoost * 0.6;
    corrLightB.intensity = p.corrInt + indoorBoost * 0.6;

    roomHandles.lampTubeMaterials.forEach(mat => {
      mat.emissiveIntensity = p.lampEmissive + (indoorBoost > 0 ? 0.75 : 0);
    });
    roomHandles.matSeewo.emissiveIntensity = p.seewoEmissive;

    beamMat.opacity = p.beamOpacity * beamMul;
    beamMat.color.set(currentPeriod === 'afternoon' || currentPeriod === 'dawn' ? '#ffd796' : '#fff3c4');
    beamsGroup.visible = beamMat.opacity > 0.02;
    dustMat.opacity = beamMat.opacity > 0.02 ? 0.32 : (currentPeriod === 'evening' ? 0.14 : 0.08);

    if (roomHandles.matCloud) {
      roomHandles.matCloud.color.set(currentPeriod === 'evening' ? '#334155' : (currentWeather === 'rain' ? '#94a3b8' : '#ffffff'));
      roomHandles.matCloud.opacity = currentPeriod === 'evening' ? 0.45 : 0.88;
    }

    rainLines.visible = currentWeather === 'rain';
    snowPoints.visible = currentWeather === 'snow';

    renderer.toneMappingExposure = exposure;
  }

  function update(dt, elapsed) {
    // Rotate ceiling fans
    if (fanSpeed > 0.01) {
      roomHandles.fans.forEach((f, idx) => {
        f.rotation.y += dt * (fanSpeed + idx * 0.08);
      });
    }

    // Drifting dust motes
    const dp = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      dp[i * 3 + 1] += Math.sin(elapsed * 0.8 + i) * 0.0012;
      dp[i * 3] += dt * dustSpeed[i] * 0.18;
      if (dp[i * 3] > 3.2) dp[i * 3] = -4.5;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // Rain streaks
    if (rainLines.visible) {
      const rp = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        const dy = rainSpeed[i] * dt;
        rp[i * 6 + 1] -= dy;
        rp[i * 6 + 4] -= dy;
        if (rp[i * 6 + 1] < -3.2) {
          const y = 9.5 + Math.random() * 2;
          rp[i * 6 + 1] = y;
          rp[i * 6 + 4] = y - 0.55;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // Snowflakes
    if (snowPoints.visible) {
      const sp = snowGeo.attributes.position.array;
      for (let i = 0; i < snowCount; i++) {
        sp[i * 3 + 1] -= 1.2 * dt;
        sp[i * 3 + 2] += Math.sin(elapsed * 0.9 + snowPhase[i]) * dt * 0.45;
        if (sp[i * 3 + 1] < -3.2) sp[i * 3 + 1] = 10.0;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
  }

  applyEnvironment('morning', 'sunny');
  return { applyEnvironment, update, beamsGroup };
}
