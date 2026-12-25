import * as THREE from 'three';
import { SEATS, PLAYER_SEAT_INDEX } from './classroomCorridor.js';

const TEACHER_STYLES = {
  xue: { shirt: '#374151', hair: '#111827', skin: '#f2c79b', glasses: true, tie: true },
  zhao: { shirt: '#0e7490', hair: '#3b2b20', skin: '#efc498', glasses: true },
  wu: { shirt: '#be5a83', hair: '#241a16', skin: '#f7d5b0', ponytail: true },
  fan: { shirt: '#78716c', hair: '#292524', skin: '#e8b68c', wide: true },
  liu: { shirt: '#f59e0b', hair: '#3f2d20', skin: '#f5cfb0', bun: true, wide: true }
};

const PATROL_STYLES = {
  bald: { shirt: '#7f1d1d', hair: '#111827', skin: '#e7b185', bald: true },
  leader: { shirt: '#581c87', hair: '#1f2937', skin: '#f5d2b2', ponytail: true },
  mask: { shirt: '#155e75', hair: '#111827', skin: '#f2c79b', mask: true, ponytail: true }
};

const NAMED_STUDENT_STYLE = {
  0: { name: '秦文涵', shirt: '#2b4c7e', hair: '#1f2937', skin: '#f2c79b', glasses: true },
  1: { name: '张铎', shirt: '#9b3a3a', hair: '#111827', skin: '#e8b088' },
  2: { name: '王仁东', shirt: '#316354', hair: '#3f2d20', skin: '#f7d3ac', cap: true },
  3: { name: '焦帅航', shirt: '#b86432', hair: '#292524', skin: '#dfa06f' },
  4: { name: '赵新凯', shirt: '#494270', hair: '#1c1917', skin: '#f2c79b' },
  5: { name: '小琳', shirt: '#b35c7c', hair: '#241a16', skin: '#f7d3ac', ponytail: true }
};

const GENERIC_SHIRTS = ['#2c4a75', '#3b5f8f', '#dce6f2', '#263859', '#4a6e8c', '#cbd5e1', '#365878', '#e5e9f0'];
const GENERIC_SKINS = ['#f2c79b', '#e8b088', '#f7d3ac', '#e2b285'];

function createFigure(style = {}, { seated = false, scale = 1.0 } = {}) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const matShirt = new THREE.MeshStandardMaterial({ color: style.shirt || '#2c4a75', roughness: 0.80 });
  const matPants = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.86 });
  const matSkin = new THREE.MeshStandardMaterial({ color: style.skin || '#f2c79b', roughness: 0.68 });
  const matHair = new THREE.MeshStandardMaterial({ color: style.hair || '#1c1917', roughness: 0.76 });
  const matEye = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4 });

  const bodyW = style.wide ? 0.44 : 0.36;
  const torsoY = seated ? 0.72 : 1.06;
  const torsoH = seated ? 0.48 : 0.56;

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(bodyW * 0.45, torsoH * 0.56, 6, 12), matShirt);
  torso.scale.set(1.06, 1, 0.72);
  torso.position.y = torsoY;
  torso.castShadow = true;
  root.add(torso);

  // Subtle school-uniform collar / shoulder stripe for students
  if (!style.bald && !style.tie) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(bodyW * 0.24, 0.018, 6, 14),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.78 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, torsoY + torsoH * 0.44, 0);
    root.add(collar);
  }

  // Arms tucked cleanly into shoulders (no floating gap!)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-(bodyW * 0.45), torsoY + 0.16, 0);
  root.add(leftArmPivot);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.32, 4, 8), matShirt);
  leftArm.position.y = seated ? -0.14 : -0.18;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(bodyW * 0.45, torsoY + 0.16, 0);
  root.add(rightArmPivot);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.32, 4, 8), matShirt);
  rightArm.position.y = seated ? -0.14 : -0.18;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);

  if (seated) {
    leftArmPivot.rotation.x = -0.82;
    rightArmPivot.rotation.x = -0.82;
  }

  // Legs
  let leftLeg = null, rightLeg = null;
  if (!seated) {
    leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.54, 4, 8), matPants);
    leftLeg.position.set(-0.10, 0.40, 0);
    leftLeg.castShadow = true;
    root.add(leftLeg);
    rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.54, 4, 8), matPants);
    rightLeg.position.set(0.10, 0.40, 0);
    rightLeg.castShadow = true;
    root.add(rightLeg);
  } else {
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.30), matPants);
    lap.position.set(0, 0.49, -0.10);
    root.add(lap);
  }

  // Head pivot for natural bobbing/looking
  const headPivot = new THREE.Group();
  headPivot.position.y = torsoY + (seated ? 0.34 : 0.38);
  root.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), matSkin);
  head.position.y = 0.08;
  head.castShadow = true;
  headPivot.add(head);

  // Eyes (facing +Z locally)
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), matEye);
  eyeL.position.set(-0.052, 0.09, 0.142);
  headPivot.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), matEye);
  eyeR.position.set(0.052, 0.09, 0.142);
  headPivot.add(eyeR);

  // Hair / Hat variants
  if (style.bald) {
    const sheen = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 })
    );
    sheen.position.set(-0.05, 0.19, 0.07);
    headPivot.add(sheen);
  } else if (style.cap) {
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.7 }));
    capDome.position.y = 0.09;
    headPivot.add(capDome);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.025, 0.14), new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.7 }));
    brim.position.set(0, 0.10, 0.14);
    headPivot.add(brim);
  } else {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.164, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), matHair);
    hairCap.position.set(0, 0.095, -0.012);
    headPivot.add(hairCap);
    if (style.ponytail) {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), matHair);
      tail.position.set(0, 0.02, -0.17);
      tail.rotation.x = 0.35;
      headPivot.add(tail);
    }
    if (style.bun) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), matHair);
      bun.position.set(0, 0.22, -0.08);
      headPivot.add(bun);
    }
  }

  // Glasses
  if (style.glasses) {
    const gMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 });
    [-0.052, 0.052].forEach(gx => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12), gMat);
      rim.position.set(gx, 0.09, 0.148);
      headPivot.add(rim);
    });
  }

  // Medical mask for mask patrol teacher
  if (style.mask) {
    const mask = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.08, 0.05),
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.85 })
    );
    mask.position.set(0, 0.03, 0.14);
    headPivot.add(mask);
  }

  // Tie
  if (style.tie) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.02), new THREE.MeshStandardMaterial({ color: '#991b1b' }));
    tie.position.set(0, torsoY + 0.06, 0.14);
    root.add(tie);
  }

  return { root, headPivot, leftArmPivot, rightArmPivot, leftLeg, rightLeg };
}

export function createCharactersSystem(scene) {
  const charGroup = new THREE.Group();
  charGroup.name = 'Characters';
  scene.add(charGroup);

  // ===== Active Teacher on Podium =====
  let teacherObj = null;
  let currentTeacherKey = null;
  function setTeacher(teacherKey = 'xue') {
    const key = TEACHER_STYLES[teacherKey] ? teacherKey : 'xue';
    if (key === currentTeacherKey && teacherObj) return;
    if (teacherObj) charGroup.remove(teacherObj.root);
    currentTeacherKey = key;
    teacherObj = createFigure(TEACHER_STYLES[key], { seated: false, scale: 1.0 });
    // Stand left of Seewo smartboard so board stays crisp and visible!
    teacherObj.root.position.set(-1.35, 0.18, -4.55);
    teacherObj.root.rotation.y = 0.22; // facing students (+Z)
    charGroup.add(teacherObj.root);
  }

  // ===== Seated Students (28 figures + Player figure) =====
  const students = [];
  let playerFigure = null;
  // Choose balanced occupancy so classroom feels alive & full without visual clutter
  const occupiedIndices = [
    0, 1, 2, 3, 4, 5, 7,
    8, 10, 11, 13, 14, 15,
    17, 18, 19, 21, 22, 23,
    24, 26, 27, 29, 30, 31,
    33, 35, 36, 38, 41, 44, 47,
    PLAYER_SEAT_INDEX
  ];
  const uniqueOccupied = [...new Set(occupiedIndices)].filter(i => i < SEATS.length);

  uniqueOccupied.forEach((seatIdx, listIdx) => {
    const seat = SEATS[seatIdx];
    const isPlayer = seatIdx === PLAYER_SEAT_INDEX;
    const style = isPlayer
      ? { shirt: '#f5b921', hair: '#111827', skin: '#f2c79b' }
      : (NAMED_STUDENT_STYLE[listIdx] || {
          shirt: GENERIC_SHIRTS[seatIdx % GENERIC_SHIRTS.length],
          hair: seatIdx % 4 === 0 ? '#33241a' : '#18181b',
          skin: GENERIC_SKINS[seatIdx % GENERIC_SKINS.length],
          ponytail: seatIdx % 3 === 0,
          glasses: seatIdx % 5 === 0
        });
    const fig = createFigure(style, { seated: true, scale: 0.94 });
    fig.root.position.set(seat.x, 0, seat.z + 0.36);
    fig.root.rotation.y = Math.PI + seat.yaw; // facing blackboard (-Z)
    charGroup.add(fig.root);
    students.push({ fig, phase: seatIdx * 0.73, isPlayer });
    if (isPlayer) playerFigure = fig;
  });

  // ===== Patrol Teacher in Corridor (X = 5.95) =====
  let patrolObj = null;
  let currentPatrolKey = null;
  let patrolActive = false;
  let patrolZ = 0.85;
  let patrolDir = 1;
  let patrolPause = 0.6;

  function setPatrol(patrolKey) {
    if (!patrolKey) {
      patrolActive = false;
      if (patrolObj) patrolObj.root.visible = false;
      return;
    }
    const key = PATROL_STYLES[patrolKey] ? patrolKey : 'bald';
    if (key !== currentPatrolKey || !patrolObj) {
      if (patrolObj) charGroup.remove(patrolObj.root);
      currentPatrolKey = key;
      patrolObj = createFigure(PATROL_STYLES[key], { seated: false, scale: 1.03 });
      charGroup.add(patrolObj.root);
    }
    patrolActive = true;
    patrolObj.root.visible = true;
    patrolObj.root.position.set(5.95, 0, patrolZ);
  }

  function setPlayerVisible(visible) {
    if (playerFigure) playerFigure.root.visible = !!visible;
  }

  function update(dt, elapsed) {
    // Teacher subtle lecturing gesture
    if (teacherObj) {
      teacherObj.headPivot.rotation.y = Math.sin(elapsed * 0.7) * 0.25;
      teacherObj.rightArmPivot.rotation.x = -0.35 + Math.sin(elapsed * 1.8) * 0.28;
      teacherObj.leftArmPivot.rotation.x = -0.15 + Math.cos(elapsed * 1.1) * 0.12;
    }

    // Seated students subtle breathing / writing motion
    students.forEach(st => {
      if (!st.fig.root.visible) return;
      st.fig.headPivot.rotation.x = 0.08 + Math.sin(elapsed * 1.2 + st.phase) * 0.08;
      st.fig.rightArmPivot.rotation.x = -0.85 + Math.sin(elapsed * 3.1 + st.phase) * 0.06;
    });

    // Patrol teacher walking corridor & peeking inside classroom windows
    if (patrolActive && patrolObj && patrolObj.root.visible) {
      if (patrolPause > 0) {
        patrolPause -= dt;
        // Turn toward classroom windows (-X)
        patrolObj.root.rotation.y = THREE.MathUtils.lerp(patrolObj.root.rotation.y, -Math.PI / 2, dt * 4);
        patrolObj.headPivot.rotation.x = Math.sin(elapsed * 2.0) * 0.08;
        if (patrolObj.leftLeg) patrolObj.leftLeg.rotation.x = 0;
        if (patrolObj.rightLeg) patrolObj.rightLeg.rotation.x = 0;
      } else {
        const speed = currentPatrolKey === 'mask' ? 0.95 : (currentPatrolKey === 'leader' ? 1.25 : 1.45);
        const prevZ = patrolZ;
        patrolZ += patrolDir * speed * dt;
        if (patrolZ > 5.0) { patrolZ = 5.0; patrolDir = -1; }
        if (patrolZ < -5.0) { patrolZ = -5.0; patrolDir = 1; }
        patrolObj.root.position.z = patrolZ;

        // Pause briefly when crossing observation window centers (-2.0, 0.2, 2.4)
        for (const wz of [-2.0, 0.2, 2.4]) {
          if ((prevZ < wz && patrolZ >= wz) || (prevZ > wz && patrolZ <= wz)) {
            patrolPause = 1.65;
            break;
          }
        }
        const targetYaw = patrolDir > 0 ? 0 : Math.PI;
        patrolObj.root.rotation.y = targetYaw;
        const swing = Math.sin(elapsed * 6.0) * 0.34;
        if (patrolObj.leftLeg) patrolObj.leftLeg.rotation.x = swing;
        if (patrolObj.rightLeg) patrolObj.rightLeg.rotation.x = -swing;
        patrolObj.leftArmPivot.rotation.x = -swing * 0.6;
        patrolObj.rightArmPivot.rotation.x = swing * 0.6;
      }
    }
  }

  setTeacher('xue');
  setPatrol(null);

  return { setTeacher, setPatrol, setPlayerVisible, update };
}
