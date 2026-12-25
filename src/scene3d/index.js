import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { buildClassroomAndCorridor, SEATS, PLAYER_SEAT_INDEX } from './classroomCorridor.js';
import { createLightingSystem, timeToPeriod } from './lighting.js';
import { createCharactersSystem } from './characters.js';

const pSeat = SEATS[PLAYER_SEAT_INDEX];

export const CAMERA_PRESETS = {
  hero: {
    label: '教室全景',
    pos: [-3.75, 2.08, 4.68],
    target: [0.85, 1.38, -3.2],
    fov: 50,
    mode: 'look',
    ceiling: true,
    hidePlayer: false
  },
  seat: {
    label: '我的座位',
    pos: [pSeat.x, 1.26, pSeat.z + 0.34],
    target: [0.15, 1.56, -5.2],
    fov: 52,
    mode: 'look',
    ceiling: true,
    hidePlayer: true
  },
  podium: {
    label: '讲台视角',
    pos: [-0.2, 1.72, -3.95],
    target: [0.0, 1.02, 2.6],
    fov: 56,
    mode: 'look',
    ceiling: true,
    hidePlayer: false
  },
  corridor: {
    label: '走出走廊',
    pos: [6.36, 1.62, -6.1],
    target: [5.55, 1.38, 4.2],
    fov: 54,
    mode: 'walk',
    ceiling: true,
    hidePlayer: false
  },
  cutaway: {
    label: '鸟瞰剖面',
    pos: [12.4, 10.6, 11.4],
    target: [1.3, 0.85, 0.0],
    fov: 42,
    mode: 'orbit',
    ceiling: false,
    hidePlayer: false
  }
};

export function createSceneManager() {
  let container = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let room = null;
  let lighting = null;
  let characters = null;
  let initialized = false;
  let active = true;
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;

  let currentPreset = 'hero';
  let lookYaw = 0;
  let lookPitch = 0;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  const keys = new Set();

  let tween = null;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  // State synced from game + explore overrides
  const state = {
    scene: 'classroom',
    teacher: 'xue',
    patrol: null,
    time: '08:15',
    weather: 'sunny'
  };
  const overrides = {
    timeOverride: null,   // 'dawn' | 'morning' | 'afternoon' | 'evening' | null
    weatherOverride: null,
    patrolDemo: null      // 'bald' | 'leader' | 'mask' | null
  };

  function calcYawPitch(pos, target) {
    const dir = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos)).normalize();
    const pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95));
    const yaw = Math.atan2(-dir.x, -dir.z);
    return { yaw, pitch };
  }

  function applyLookCamera() {
    camera.rotation.order = 'YXZ';
    camera.rotation.y = lookYaw;
    camera.rotation.x = lookPitch;
    camera.rotation.z = 0;
  }

  function syncEnvironment() {
    if (!initialized) return;
    const period = overrides.timeOverride || timeToPeriod(state.time);
    const weather = overrides.weatherOverride || state.weather || 'sunny';
    const patrol = overrides.patrolDemo !== null ? overrides.patrolDemo : state.patrol;
    lighting.applyEnvironment(period, weather);
    room.updateDynamicBoards(state.teacher, state.time);
    room.updateClockHands(state.time);
    characters.setTeacher(state.teacher);
    characters.setPatrol(patrol);
  }

  function setPreset(name, instant = false) {
    if (!initialized || !CAMERA_PRESETS[name]) return;
    currentPreset = name;
    const p = CAMERA_PRESETS[name];
    room.ceilingGroup.visible = p.ceiling;
    characters.setPlayerVisible(!p.hidePlayer);
    if (lighting && lighting.beamsGroup) {
      lighting.beamsGroup.visible = p.ceiling && lighting.beamsGroup.visible;
    }

    const fromPos = camera.position.clone();
    const toPos = new THREE.Vector3(...p.pos);
    const toTarget = new THREE.Vector3(...p.target);
    const { yaw: targetYaw, pitch: targetPitch } = calcYawPitch(p.pos, p.target);

    if (p.mode === 'orbit') {
      controls.enabled = true;
      controls.target.copy(toTarget);
      if (instant) {
        camera.position.copy(toPos);
        camera.fov = p.fov;
        camera.updateProjectionMatrix();
        controls.update();
        tween = null;
      } else {
        tween = {
          t: 0,
          dur: 0.72,
          fromPos,
          toPos,
          fromFov: camera.fov,
          toFov: p.fov,
          mode: 'orbit',
          toTarget
        };
      }
    } else {
      controls.enabled = false;
      if (instant) {
        camera.position.copy(toPos);
        lookYaw = targetYaw;
        lookPitch = targetPitch;
        camera.fov = p.fov;
        camera.updateProjectionMatrix();
        applyLookCamera();
        tween = null;
      } else {
        const fromQuat = camera.quaternion.clone();
        const tmpCam = camera.clone();
        tmpCam.position.copy(toPos);
        tmpCam.rotation.order = 'YXZ';
        tmpCam.rotation.set(targetPitch, targetYaw, 0);
        tween = {
          t: 0,
          dur: 0.68,
          fromPos,
          toPos,
          fromQuat,
          toQuat: tmpCam.quaternion.clone(),
          fromFov: camera.fov,
          toFov: p.fov,
          mode: p.mode,
          targetYaw,
          targetPitch
        };
      }
    }
    syncEnvironment();
  }

  function toggleDoors(forceState) {
    if (!room) return false;
    const targetOpen = typeof forceState === 'boolean' ? forceState : !room.doorFront.userData.open;
    room.doorFront.userData.open = targetOpen;
    room.doorRear.userData.open = targetOpen;
    return targetOpen;
  }

  function resize() {
    if (!initialized || !container) return;
    const w = container.clientWidth || 960;
    const h = container.clientHeight || 540;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function bindEvents(dom) {
    dom.addEventListener('pointerdown', e => {
      dragging = true;
      dragMoved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener('pointermove', e => {
      if (!dragging || !active) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
      lastX = e.clientX;
      lastY = e.clientY;

      if (CAMERA_PRESETS[currentPreset].mode !== 'orbit' && !tween) {
        lookYaw -= dx * 0.0045;
        lookPitch = THREE.MathUtils.clamp(lookPitch - dy * 0.0038, -0.75, 0.65);
        applyLookCamera();
      }
    });

    window.addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved && active && dom.contains(e.target)) {
        // Click raycast on doors
        const rect = dom.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(room.interactiveDoors, false);
        if (hits.length > 0 && hits[0].object.userData.doorTarget) {
          const hinge = hits[0].object.userData.doorTarget;
          hinge.userData.open = !hinge.userData.open;
        }
      }
    });

    dom.addEventListener('wheel', e => {
      if (CAMERA_PRESETS[currentPreset].mode === 'orbit') return;
      e.preventDefault();
      camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 30, 72);
      camera.updateProjectionMatrix();
    }, { passive: false });

    window.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      keys.add(e.code);
    });
    window.addEventListener('keyup', e => {
      keys.delete(e.code);
    });
    window.addEventListener('resize', resize);
  }

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    if (!active || !initialized) return;

    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    elapsed += dt;

    // Camera transition tween
    if (tween) {
      tween.t += dt / tween.dur;
      const u = Math.min(1, tween.t);
      const ease = 1 - Math.pow(1 - u, 3);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, ease);
      camera.fov = THREE.MathUtils.lerp(tween.fromFov, tween.toFov, ease);
      camera.updateProjectionMatrix();

      if (tween.mode === 'orbit') {
        controls.update();
      } else {
        camera.quaternion.slerpQuaternions(tween.fromQuat, tween.toQuat, ease);
      }

      if (u >= 1) {
        if (tween.mode !== 'orbit') {
          lookYaw = tween.targetYaw;
          lookPitch = tween.targetPitch;
          applyLookCamera();
        }
        tween = null;
      }
    } else if (CAMERA_PRESETS[currentPreset].mode === 'orbit') {
      controls.update();
    } else if (CAMERA_PRESETS[currentPreset].mode === 'walk') {
      // WASD / Arrow walking in corridor
      const speed = 3.2 * dt;
      let moveFwd = 0, moveSide = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveFwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveFwd -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveSide -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveSide += 1;
      if (moveFwd || moveSide) {
        const fwd = new THREE.Vector3(-Math.sin(lookYaw), 0, -Math.cos(lookYaw));
        const right = new THREE.Vector3(Math.cos(lookYaw), 0, -Math.sin(lookYaw));
        camera.position.addScaledVector(fwd, moveFwd * speed);
        camera.position.addScaledVector(right, moveSide * speed);
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, 5.25, 7.25);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -8.8, 8.8);
      }
    }

    // Smooth door swing animations
    [room.doorFront, room.doorRear].forEach(hinge => {
      const target = hinge.userData.open ? hinge.userData.openAngle : 0;
      hinge.userData.currentAngle = THREE.MathUtils.lerp(hinge.userData.currentAngle, target, Math.min(1, dt * 6));
      hinge.rotation.y = hinge.userData.currentAngle;
    });

    // Subtle tree sway & cloud drift
    room.trees.forEach(tr => {
      tr.group.rotation.z = Math.sin(elapsed * 0.8 + tr.phase) * 0.035;
      tr.group.rotation.x = Math.cos(elapsed * 0.6 + tr.phase) * 0.02;
    });
    room.clouds.forEach(cl => {
      cl.group.position.z += cl.speed * dt;
      if (cl.group.position.z > 28) cl.group.position.z = -28;
    });

    lighting.update(dt, elapsed);
    characters.update(dt, elapsed);

    renderer.render(scene, camera);
  }

  function init(containerEl) {
    if (initialized) return true;
    container = containerEl;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      console.warn('WebGL unavailable, falling back to 2D canvas:', err);
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, (container.clientWidth || 960) / (container.clientHeight || 540), 0.1, 180);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.5;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.enabled = false;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    room = buildClassroomAndCorridor(scene, maxAniso);
    lighting = createLightingSystem(scene, renderer, room);
    characters = createCharactersSystem(scene);

    initialized = true;
    resize();
    setPreset('hero', true);
    bindEvents(renderer.domElement);

    lastTime = performance.now();
    rafId = requestAnimationFrame(animate);
    return true;
  }

  function updateState(partial = {}) {
    Object.assign(state, partial);
    if (!initialized) return;
    syncEnvironment();
  }

  function setExploreOverrides(partial = {}) {
    Object.assign(overrides, partial);
    if (!initialized) return;
    syncEnvironment();
  }

  function setActive(flag) {
    active = !!flag;
    if (active && initialized) {
      resize();
      lastTime = performance.now();
    }
  }

  return {
    init,
    updateState,
    setPreset,
    setExploreOverrides,
    toggleDoors,
    resize,
    setActive,
    isInitialized: () => initialized,
    getPreset: () => currentPreset
  };
}
