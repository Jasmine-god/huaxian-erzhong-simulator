import * as THREE from 'three';
import {
  createTerrazzoTexture,
  createWallDadoTexture,
  createWoodTexture,
  createFacadeTexture,
  createBlackboardTexture,
  drawBlackboardCanvas,
  createSeewoTexture,
  drawSeewoCanvas,
  createBannerTexture,
  createCountdownTexture,
  createClockFaceTexture,
  createBackBoardTexture,
  createCorridorBoardTexture,
  createClassPlaqueTexture,
  createFireHydrantTexture,
  createWindowGlareTexture
} from './textures.js';

export const ROOM = {
  xMin: -4.8,
  xMax: 4.8,
  zMin: -5.6,
  zMax: 5.6,
  height: 3.6,
  wallThick: 0.16,
  corridorXMin: 4.96,
  corridorXMax: 7.76,
  corridorZMin: -10.0,
  corridorZMax: 10.0
};

// 50 desks: 4 paired columns (8 across) x 6 rows = 48 + 2 rear seats = 50
export const DESK_COLS = [-3.56, -2.92, -1.40, -0.76, 0.76, 1.40, 2.92, 3.56];
export const DESK_ROWS = [-2.95, -1.72, -0.49, 0.74, 1.97, 3.20];

export function buildSeatLayout() {
  const seats = [];
  let idx = 0;
  for (let r = 0; r < DESK_ROWS.length; r++) {
    for (let c = 0; c < DESK_COLS.length; c++) {
      const jitterX = (((r * 7 + c * 13) % 7) - 3) * 0.005;
      const jitterZ = (((r * 11 + c * 5) % 7) - 3) * 0.005;
      const jitterYaw = (((r * 5 + c * 9) % 9) - 4) * 0.008;
      seats.push({
        index: idx++,
        row: r,
        col: c,
        x: DESK_COLS[c] + jitterX,
        z: DESK_ROWS[r] + jitterZ,
        yaw: jitterYaw
      });
    }
  }
  // 2 extra rear seats (total = 50)
  seats.push({ index: idx++, row: 6, col: 2, x: -1.40, z: 4.35, yaw: 0.01 });
  seats.push({ index: idx++, row: 6, col: 3, x: -0.76, z: 4.35, yaw: -0.01 });
  return seats;
}

export const SEATS = buildSeatLayout();
export const PLAYER_SEAT_INDEX = 3 * 8 + 4; // Row 4, col 5 (X=0.76, Z=0.74)

function addShadowBox(parent, w, h, d, mat, x, y, z, { cast = true, receive = true, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function buildWallWithOpenings({
  parent,
  axis,          // 'x' means wall normal is along X (spans Z)
  fixedCoord,
  spanMin,
  spanMax,
  yMax,
  thickness,
  openings,      // [{ min, max, y0, y1 }] sorted by min
  material
}) {
  // Horizontal bands: split wall along span into solid piers and opening slices
  let cursor = spanMin;
  const makeSlab = (s0, s1, y0, y1) => {
    const sw = s1 - s0;
    const sh = y1 - y0;
    if (sw <= 0.005 || sh <= 0.005) return;
    const sc = (s0 + s1) / 2;
    const yc = (y0 + y1) / 2;
    const geo = axis === 'x'
      ? new THREE.BoxGeometry(thickness, sh, sw)
      : new THREE.BoxGeometry(sw, sh, thickness);
    // Adjust V UV scale to match actual height so dado line aligns seamlessly across wall segments!
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const v = uv.getY(i);
      uv.setY(i, (y0 + v * sh) / yMax);
    }
    uv.needsUpdate = true;
    const m = new THREE.Mesh(geo, material);
    if (axis === 'x') m.position.set(fixedCoord, yc, sc);
    else m.position.set(sc, yc, fixedCoord);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  };

  for (const op of openings) {
    if (op.min > cursor) {
      makeSlab(cursor, op.min, 0, yMax);
    }
    if (op.y0 > 0) makeSlab(op.min, op.max, 0, op.y0);
    if (op.y1 < yMax) makeSlab(op.min, op.max, op.y1, yMax);
    cursor = op.max;
  }
  if (cursor < spanMax) {
    makeSlab(cursor, spanMax, 0, yMax);
  }
}

export function buildClassroomAndCorridor(scene, maxAnisotropy) {
  const root = new THREE.Group();
  root.name = 'ClassroomAndCorridor';
  scene.add(root);

  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'CeilingGroup';
  root.add(ceilingGroup);

  const outdoorGroup = new THREE.Group();
  outdoorGroup.name = 'OutdoorCampus';
  scene.add(outdoorGroup);

  // ===== Shared Procedural Materials =====
  const classFloorTex = createTerrazzoTexture(maxAnisotropy, { base: '#dcd6c9', grid: '#b8b1a3', repeatX: 6, repeatY: 7 });
  const corrFloorTex = createTerrazzoTexture(maxAnisotropy, { base: '#cfd5dc', grid: '#a8b1bc', cool: true, repeatX: 2.2, repeatY: 13 });
  const classWallTex = createWallDadoTexture(maxAnisotropy, { upper: '#f3efe5', dado: '#cbe0d3', stripe: '#5a8870', repeatX: 2 });
  const corrWallTex = createWallDadoTexture(maxAnisotropy, { upper: '#eceae4', dado: '#c9d7e0', stripe: '#4f7390', repeatX: 3 });
  const birchTex = createWoodTexture(maxAnisotropy, { base: '#dfc497', grain: '#b89460' });
  const oakTex = createWoodTexture(maxAnisotropy, { base: '#a57144', grain: '#7b4f2b', dark: true });
  const facadeTex = createFacadeTexture(maxAnisotropy);
  const glareTex = createWindowGlareTexture();

  const matClassFloor = new THREE.MeshStandardMaterial({ map: classFloorTex, roughness: 0.58, metalness: 0.04 });
  const matCorrFloor = new THREE.MeshStandardMaterial({ map: corrFloorTex, roughness: 0.52, metalness: 0.05 });
  const matClassWall = new THREE.MeshStandardMaterial({ map: classWallTex, roughness: 0.86, metalness: 0.0 });
  const matCorrWall = new THREE.MeshStandardMaterial({ map: corrWallTex, roughness: 0.84, metalness: 0.0 });
  const matCeiling = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.92 });
  const matBeam = new THREE.MeshStandardMaterial({ color: '#e6e2d8', roughness: 0.9 });
  const matBirch = new THREE.MeshStandardMaterial({ map: birchTex, roughness: 0.62 });
  const matOak = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.56 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: '#6b472b', roughness: 0.6 });
  const matAlum = new THREE.MeshStandardMaterial({ color: '#c8d0d8', roughness: 0.34, metalness: 0.62 });
  const matSteelDark = new THREE.MeshStandardMaterial({ color: '#3b4350', roughness: 0.45, metalness: 0.55 });
  const matSteelShiny = new THREE.MeshStandardMaterial({ color: '#d4dce3', roughness: 0.22, metalness: 0.85 });
  const matCurtain = new THREE.MeshStandardMaterial({ color: '#9ab6cf', roughness: 0.92 });
  const matSill = new THREE.MeshStandardMaterial({ color: '#e4e0d5', roughness: 0.55 });
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: '#d8eeff',
    map: glareTex,
    transparent: true,
    opacity: 0.26,
    roughness: 0.12,
    metalness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // ===== 1. Floors & Ceilings =====
  const classFloor = new THREE.Mesh(new THREE.BoxGeometry(9.76, 0.16, 11.36), matClassFloor);
  classFloor.position.set(0, -0.08, 0);
  classFloor.receiveShadow = true;
  root.add(classFloor);

  // Classroom ceiling + cross beams (toggled off in cutaway mode)
  const classCeil = new THREE.Mesh(new THREE.BoxGeometry(9.76, 0.14, 11.36), matCeiling);
  classCeil.position.set(0, ROOM.height + 0.07, 0);
  classCeil.receiveShadow = true;
  ceilingGroup.add(classCeil);

  [-3.2, -0.8, 1.6, 4.0].forEach(bz => {
    addShadowBox(ceilingGroup, 9.6, 0.24, 0.22, matBeam, 0, ROOM.height - 0.12, bz, { cast: false, receive: true });
  });

  // Corridor floor & ceiling (extends Z: -10 .. +10)
  const corrW = ROOM.corridorXMax - ROOM.corridorXMin + 0.12;
  const corrCenterX = (ROOM.corridorXMin + ROOM.corridorXMax) / 2;
  const corrLen = ROOM.corridorZMax - ROOM.corridorZMin;
  const corrFloor = new THREE.Mesh(new THREE.BoxGeometry(corrW, 0.16, corrLen), matCorrFloor);
  corrFloor.position.set(corrCenterX, -0.08, 0);
  corrFloor.receiveShadow = true;
  root.add(corrFloor);

  const corrCeil = new THREE.Mesh(new THREE.BoxGeometry(corrW + 0.18, 0.16, corrLen), matCeiling);
  corrCeil.position.set(corrCenterX + 0.05, ROOM.height + 0.08, 0);
  corrCeil.receiveShadow = true;
  ceilingGroup.add(corrCeil);

  // ===== 2. Walls with Real Openings =====
  // Front wall (Z = -5.68) & Back wall (Z = +5.68)
  addShadowBox(root, 9.76, ROOM.height, ROOM.wallThick, matClassWall, 0, ROOM.height / 2, ROOM.zMin - 0.08, { cast: true, receive: true });
  addShadowBox(root, 9.76, ROOM.height, ROOM.wallThick, matClassWall, 0, ROOM.height / 2, ROOM.zMax + 0.08, { cast: true, receive: true });

  // Left Exterior Wall (X = -4.88) with 3 real window openings
  const leftWindowCenters = [-3.2, 0.0, 3.2];
  const leftOpenings = leftWindowCenters.map(zc => ({ min: zc - 1.25, max: zc + 1.25, y0: 0.95, y1: 2.95 }));
  buildWallWithOpenings({
    parent: root,
    axis: 'x',
    fixedCoord: ROOM.xMin - 0.08,
    spanMin: ROOM.zMin,
    spanMax: ROOM.zMax,
    yMax: ROOM.height,
    thickness: ROOM.wallThick,
    openings: leftOpenings,
    material: matClassWall
  });

  // Left Window frames, sills, mullions, glass, curtains
  leftOpenings.forEach((op, idx) => {
    const zc = (op.min + op.max) / 2;
    const w = op.max - op.min;
    const h = op.y1 - op.y0;
    const yc = (op.y0 + op.y1) / 2;
    // Outer frame
    addShadowBox(root, 0.14, 0.06, w, matAlum, -4.88, op.y1 - 0.03, zc);
    addShadowBox(root, 0.14, 0.06, w, matAlum, -4.88, op.y0 + 0.03, zc);
    addShadowBox(root, 0.14, h, 0.06, matAlum, -4.88, yc, op.min + 0.03);
    addShadowBox(root, 0.14, h, 0.06, matAlum, -4.88, yc, op.max - 0.03);
    // Vertical & horizontal mullions
    addShadowBox(root, 0.07, h, 0.04, matAlum, -4.88, yc, zc);
    addShadowBox(root, 0.07, 0.04, w, matAlum, -4.88, op.y0 + h * 0.68, zc);
    // Window sill
    addShadowBox(root, 0.34, 0.06, w + 0.18, matSill, -4.80, op.y0 - 0.02, zc);
    // Glass pane
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), matGlass);
    pane.position.set(-4.88, yc, zc);
    pane.rotation.y = Math.PI / 2;
    pane.renderOrder = 4;
    root.add(pane);
    // Folded pale-blue curtains flanking window
    [-1, 1].forEach(side => {
      const cz = zc + side * (w / 2 + 0.07);
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.10, h + 0.22, 0.22), matCurtain);
      curtain.position.set(-4.72, yc + 0.02, cz);
      curtain.castShadow = true;
      root.add(curtain);
    });
    // Curtain rod
    addShadowBox(root, 0.04, 0.04, w + 0.62, matAlum, -4.70, op.y1 + 0.14, zc, { cast: false });
  });

  // Right Partition Wall (X = +4.88) connecting classroom and corridor
  const rightOpenings = [
    { min: -4.90, max: -3.85, y0: 0, y1: 2.18, kind: 'doorFront' },
    { min: -2.875, max: -1.125, y0: 1.05, y1: 2.30, kind: 'win' },
    { min: -0.675, max: 1.075, y0: 1.05, y1: 2.30, kind: 'win' },
    { min: 1.525, max: 3.275, y0: 1.05, y1: 2.30, kind: 'win' },
    { min: 3.85, max: 4.90, y0: 0, y1: 2.18, kind: 'doorRear' }
  ];
  buildWallWithOpenings({
    parent: root,
    axis: 'x',
    fixedCoord: ROOM.xMax + 0.08,
    spanMin: ROOM.zMin,
    spanMax: ROOM.zMax,
    yMax: ROOM.height,
    thickness: ROOM.wallThick,
    openings: rightOpenings,
    material: matClassWall
  });

  // Observation window frames & glass
  rightOpenings.filter(o => o.kind === 'win').forEach(op => {
    const zc = (op.min + op.max) / 2;
    const w = op.max - op.min;
    const h = op.y1 - op.y0;
    const yc = (op.y0 + op.y1) / 2;
    addShadowBox(root, 0.18, 0.05, w + 0.06, matAlum, 4.88, op.y1 - 0.025, zc);
    addShadowBox(root, 0.18, 0.05, w + 0.06, matAlum, 4.88, op.y0 + 0.025, zc);
    addShadowBox(root, 0.18, h, 0.05, matAlum, 4.88, yc, op.min + 0.025);
    addShadowBox(root, 0.18, h, 0.05, matAlum, 4.88, yc, op.max - 0.025);
    addShadowBox(root, 0.06, h, 0.04, matAlum, 4.88, yc, zc);
    addShadowBox(root, 0.28, 0.05, w + 0.14, matSill, 4.88, op.y0 - 0.02, zc);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), matGlass);
    pane.position.set(4.88, yc, zc);
    pane.rotation.y = -Math.PI / 2;
    pane.renderOrder = 4;
    root.add(pane);
  });

  // Hinged Front & Rear Doors (clickable!)
  const interactiveDoors = [];
  function createHingedDoor(name, hingeZ, dirZ, peepTop = 1.88, peepBot = 1.24) {
    const hinge = new THREE.Group();
    hinge.name = name;
    hinge.position.set(4.92, 0, hingeZ);
    hinge.userData = { interactiveDoor: true, open: false, openAngle: dirZ > 0 ? 1.32 : -1.32, currentAngle: 0 };
    root.add(hinge);

    const doorW = 1.03;
    const doorH = 2.16;
    const zCenter = dirZ * (doorW / 2);

    // Door frame pieces
    addShadowBox(root, 0.20, 0.07, 1.12, matDarkWood, 4.88, 2.18, hingeZ + dirZ * 0.525);
    addShadowBox(root, 0.20, 2.18, 0.05, matDarkWood, 4.88, 1.09, hingeZ);
    addShadowBox(root, 0.20, 2.18, 0.05, matDarkWood, 4.88, 1.09, hingeZ + dirZ * 1.05);

    // Door leaf constructed around peep window cutout
    const bottomH = peepBot;
    const topH = doorH - peepTop;
    const sideW = 0.28;
    const glassW = doorW - sideW * 2;
    const glassH = peepTop - peepBot;

    const addDoorPart = (w, h, d, mat, lx, ly, lz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(lx, ly, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { doorTarget: hinge };
      hinge.add(m);
      interactiveDoors.push(m);
      return m;
    };

    addDoorPart(0.055, bottomH, doorW, matOak, 0, bottomH / 2, zCenter);
    addDoorPart(0.055, topH, doorW, matOak, 0, peepTop + topH / 2, zCenter);
    addDoorPart(0.055, glassH, sideW, matOak, 0, peepBot + glassH / 2, dirZ * (sideW / 2));
    addDoorPart(0.055, glassH, sideW, matOak, 0, peepBot + glassH / 2, dirZ * (doorW - sideW / 2));

    // Peep window glass + trim
    const peepGlass = new THREE.Mesh(new THREE.PlaneGeometry(glassW, glassH), matGlass);
    peepGlass.position.set(0, peepBot + glassH / 2, zCenter);
    peepGlass.rotation.y = Math.PI / 2;
    peepGlass.renderOrder = 4;
    peepGlass.userData = { doorTarget: hinge };
    hinge.add(peepGlass);
    interactiveDoors.push(peepGlass);

    // Brass handles both sides
    const handleZ = dirZ * (doorW - 0.12);
    addDoorPart(0.08, 0.04, 0.12, matSteelShiny, -0.055, 1.02, handleZ);
    addDoorPart(0.08, 0.04, 0.12, matSteelShiny, 0.055, 1.02, handleZ);
    return hinge;
  }

  const doorFront = createHingedDoor('DoorHingeFront', -4.90, 1, 1.92, 1.18);
  const doorRear = createHingedDoor('DoorHingeRear', 4.90, -1, 1.88, 1.28);

  // ===== 3. Front Teaching Zone =====
  // Raised podium
  addShadowBox(root, 8.9, 0.18, 1.56, matSill, 0, 0.09, -4.82, { cast: false, receive: true });
  addShadowBox(root, 8.92, 0.04, 0.06, matDarkWood, 0, 0.16, -4.04, { cast: false, receive: true });

  // Blackboard backing & aluminum frame
  addShadowBox(root, 5.5, 1.54, 0.05, matAlum, 0, 1.92, -5.56);
  const bb = createBlackboardTexture(maxAnisotropy, 'xue', '08:15');
  const matBlackboard = new THREE.MeshStandardMaterial({ map: bb.texture, roughness: 0.88, metalness: 0.02 });
  const bbMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.38, 1.44), matBlackboard);
  bbMesh.position.set(0, 1.92, -5.525);
  bbMesh.receiveShadow = true;
  root.add(bbMesh);

  // Recessed glowing Seewo Interactive Smartboard (希沃白板) in center
  const seewo = createSeewoTexture(maxAnisotropy, 'xue', '08:15');
  const matSeewo = new THREE.MeshStandardMaterial({
    map: seewo.texture,
    roughness: 0.24,
    metalness: 0.05,
    emissive: new THREE.Color('#dbeafe'),
    emissiveMap: seewo.texture,
    emissiveIntensity: 0.28
  });
  addShadowBox(root, 1.98, 1.22, 0.045, matSteelDark, 0, 1.92, -5.52);
  const seewoMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.14), matSeewo);
  seewoMesh.position.set(0, 1.92, -5.492);
  root.add(seewoMesh);

  // Chalk ledge + colored chalk sticks + eraser
  addShadowBox(root, 5.5, 0.05, 0.14, matAlum, 0, 1.15, -5.50);
  ['#f8fafc', '#fde68a', '#fca5a5', '#93c5fd'].forEach((col, i) => {
    addShadowBox(root, 0.09, 0.018, 0.018, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }), -1.8 + i * 0.16, 1.185, -5.48, { cast: false });
  });
  addShadowBox(root, 0.14, 0.04, 0.06, new THREE.MeshStandardMaterial({ color: '#8c6239', roughness: 0.85 }), 1.45, 1.195, -5.48, { cast: false });

  // Red-gold Motto Banner above blackboard
  const bannerTex = createBannerTexture(maxAnisotropy, '搏击高考 · 决胜滑县二中');
  const matBanner = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.72 });
  addShadowBox(root, 4.9, 0.42, 0.03, matDarkWood, 0, 3.06, -5.56, { cast: false });
  const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.84, 0.38), matBanner);
  bannerMesh.position.set(0, 3.06, -5.538);
  root.add(bannerMesh);

  // Gaokao Countdown board (front-right)
  const cdTex = createCountdownTexture(maxAnisotropy, 168);
  const cdMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.68), new THREE.MeshStandardMaterial({ map: cdTex, roughness: 0.6 }));
  cdMesh.position.set(3.55, 2.38, -5.56);
  root.add(cdMesh);

  // Analog Wall Clock (front-left) with real 3D hands
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-3.45, 2.48, -5.55);
  root.add(clockGroup);
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 32), matSteelDark);
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), new THREE.MeshStandardMaterial({ map: createClockFaceTexture(maxAnisotropy), roughness: 0.5 }));
  clockFace.position.z = 0.032;
  clockGroup.add(clockFace);

  const hourPivot = new THREE.Group();
  hourPivot.position.z = 0.038;
  clockGroup.add(hourPivot);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.01), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
  hourHand.position.y = 0.055;
  hourPivot.add(hourHand);

  const minPivot = new THREE.Group();
  minPivot.position.z = 0.043;
  clockGroup.add(minPivot);
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.19, 0.01), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
  minHand.position.y = 0.08;
  minPivot.add(minHand);

  // Multimedia lectern (多媒体讲台)
  const lec = new THREE.Group();
  lec.position.set(1.52, 0.18, -4.42);
  root.add(lec);
  addShadowBox(lec, 0.92, 0.94, 0.62, matSteelDark, 0, 0.47, 0);
  addShadowBox(lec, 0.96, 0.05, 0.66, matOak, 0, 0.96, 0);
  // Angled PC monitor + keyboard + mic + thermos
  addShadowBox(lec, 0.44, 0.28, 0.03, new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.3 }), -0.14, 1.13, -0.12, { rx: 0.22 });
  addShadowBox(lec, 0.40, 0.24, 0.01, new THREE.MeshStandardMaterial({ color: '#60a5fa', emissive: '#3b82f6', emissiveIntensity: 0.35 }), -0.14, 1.13, -0.10, { rx: 0.22, cast: false });
  addShadowBox(lec, 0.34, 0.02, 0.12, matSteelDark, -0.14, 0.995, 0.14, { cast: false });
  const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.21, 16), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.3, metalness: 0.5 }));
  thermos.position.set(0.30, 1.09, 0.08);
  thermos.castShadow = true;
  lec.add(thermos);
  addShadowBox(lec, 0.26, 0.035, 0.20, new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 }), 0.22, 1.005, -0.12, { ry: -0.2 });

  // Front-left Floor-Standing Air Conditioner (立式空调)
  const ac = new THREE.Group();
  ac.position.set(-4.15, 0, -5.05);
  root.add(ac);
  const matAc = new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.35, metalness: 0.1 });
  addShadowBox(ac, 0.54, 1.78, 0.36, matAc, 0, 0.89, 0);
  addShadowBox(ac, 0.42, 0.38, 0.03, matSteelDark, 0, 1.46, 0.18, { cast: false });
  addShadowBox(ac, 0.16, 0.06, 0.02, new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.75 }), 0, 1.18, 0.185, { cast: false });

  // Water Dispenser (饮水机) front-right corner
  const wd = new THREE.Group();
  wd.position.set(4.15, 0, -5.12);
  root.add(wd);
  addShadowBox(wd, 0.36, 0.94, 0.36, matAc, 0, 0.47, 0);
  const jug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.44, 18),
    new THREE.MeshPhysicalMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55, roughness: 0.15 })
  );
  jug.position.set(0, 1.16, 0);
  wd.add(jug);

  // PA campus speaker near front-right ceiling
  addShadowBox(root, 0.24, 0.32, 0.16, matAc, 4.48, 3.05, -5.36, { ry: -0.45, rx: 0.18 });

  // ===== 4. 50 Student Desks, Chairs & High-School "书山" (InstancedMesh) =====
  const count = SEATS.length;
  const dummy = new THREE.Object3D();

  const deskTopIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.60, 0.028, 0.42), matBirch, count);
  const deskCubbyIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.54, 0.12, 0.36), matSteelDark, count);
  const deskLegIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.74, 0.03), matSteelDark, count * 4);
  const chairSeatIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.028, 0.36), matBirch, count);
  const chairBackIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.22, 0.026), matBirch, count);
  const chairLegIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.024, 0.44, 0.024), matSteelDark, count * 4);

  [deskTopIM, deskCubbyIM, deskLegIM, chairSeatIM, chairBackIM, chairLegIM].forEach(im => {
    im.castShadow = true;
    im.receiveShadow = true;
    root.add(im);
  });

  // Collect book stack instances (muted realistic Chinese high-school textbook covers!)
  const bookColors = ['#3b5b8a', '#9e4747', '#3f6e68', '#b89452', '#e8e5dd', '#4b5563', '#527359', '#6e4e72', '#c8b89a'];
  const bookTransforms = [];
  const bookColorIndices = [];
  const paperTransforms = [];
  const bottleTransforms = [];
  const bottleColors = ['#7dd3fc', '#cbd5e1', '#86efac', '#93c5fd', '#e2e8f0'];
  const bottleColList = [];

  SEATS.forEach((seat, i) => {
    const cos = Math.cos(seat.yaw), sin = Math.sin(seat.yaw);
    const localToWorld = (lx, ly, lz) => [seat.x + lx * cos + lz * sin, ly, seat.z - lx * sin + lz * cos];

    // Desk top at Y = 0.74
    dummy.position.set(...localToWorld(0, 0.74, 0));
    dummy.rotation.set(0, seat.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    deskTopIM.setMatrixAt(i, dummy.matrix);

    // Cubby under desk
    dummy.position.set(...localToWorld(0, 0.65, 0));
    dummy.updateMatrix();
    deskCubbyIM.setMatrixAt(i, dummy.matrix);

    // 4 desk legs
    const dLegs = [[-0.26, -0.17], [0.26, -0.17], [-0.26, 0.17], [0.26, 0.17]];
    dLegs.forEach(([lx, lz], li) => {
      dummy.position.set(...localToWorld(lx, 0.37, lz));
      dummy.updateMatrix();
      deskLegIM.setMatrixAt(i * 4 + li, dummy.matrix);
    });

    // Chair tucked slightly behind desk (+Z)
    const cz = 0.42;
    dummy.position.set(...localToWorld(0, 0.44, cz));
    dummy.updateMatrix();
    chairSeatIM.setMatrixAt(i, dummy.matrix);

    dummy.position.set(...localToWorld(0, 0.68, cz + 0.17));
    dummy.rotation.set(-0.08, seat.yaw, 0);
    dummy.updateMatrix();
    chairBackIM.setMatrixAt(i, dummy.matrix);

    const cLegs = [[-0.16, cz - 0.15], [0.16, cz - 0.15], [-0.16, cz + 0.15], [0.16, cz + 0.15]];
    cLegs.forEach(([lx, lz], li) => {
      dummy.position.set(...localToWorld(lx, 0.22, lz));
      dummy.rotation.set(0, seat.yaw, 0);
      dummy.updateMatrix();
      chairLegIM.setMatrixAt(i * 4 + li, dummy.matrix);
    });

    // Book stacks ("书山") on left or right side of desk
    const isPlayer = i === PLAYER_SEAT_INDEX;
    const stackCount = isPlayer ? 4 : (2 + ((i * 7 + seat.row * 3) % 5));
    const side = (i % 2 === 0) ? -0.18 : 0.18;
    let curY = 0.755;
    for (let b = 0; b < stackCount; b++) {
      const bw = 0.18 + ((i + b * 3) % 3) * 0.018;
      const bd = 0.23 + ((i + b * 5) % 2) * 0.025;
      const bh = 0.024 + ((i * 3 + b) % 3) * 0.008;
      const bYaw = seat.yaw + (((i * 17 + b * 11) % 9) - 4) * 0.045;
      bookTransforms.push({
        pos: localToWorld(side, curY + bh / 2, -0.05),
        scale: [bw, bh, bd],
        yaw: bYaw
      });
      bookColorIndices.push((i * 5 + b * 2) % bookColors.length);
      curY += bh;
    }

    // Open exam sheet/notebook in center of most desks
    if (isPlayer || i % 3 !== 0) {
      paperTransforms.push({
        pos: localToWorld(-side * 0.32, 0.758, 0.04),
        yaw: seat.yaw + (((i * 13) % 7) - 3) * 0.05
      });
    }

    // Translucent water bottle on ~55% of desks
    if (isPlayer || i % 2 === 1) {
      bottleTransforms.push({
        pos: localToWorld(-side * 1.15, 0.845, -0.11)
      });
      bottleColList.push(bottleColors[i % bottleColors.length]);
    }
  });

  // Upload InstancedMeshes for books, papers, bottles
  const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const bookIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bookMat, bookTransforms.length);
  const tmpColor = new THREE.Color();
  bookTransforms.forEach((bt, idx) => {
    dummy.position.set(...bt.pos);
    dummy.rotation.set(0, bt.yaw, 0);
    dummy.scale.set(...bt.scale);
    dummy.updateMatrix();
    bookIM.setMatrixAt(idx, dummy.matrix);
    bookIM.setColorAt(idx, tmpColor.set(bookColors[bookColorIndices[idx]]));
  });
  bookIM.castShadow = true;
  bookIM.receiveShadow = true;
  root.add(bookIM);

  const paperIM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.006, 0.17),
    new THREE.MeshStandardMaterial({ color: '#fafaf7', roughness: 0.92 }),
    paperTransforms.length
  );
  paperTransforms.forEach((pt, idx) => {
    dummy.position.set(...pt.pos);
    dummy.rotation.set(0, pt.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    paperIM.setMatrixAt(idx, dummy.matrix);
  });
  paperIM.receiveShadow = true;
  root.add(paperIM);

  const bottleIM = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.030, 0.032, 0.18, 12),
    new THREE.MeshPhysicalMaterial({ roughness: 0.18, transparent: true, opacity: 0.76 }),
    bottleTransforms.length
  );
  bottleTransforms.forEach((bt, idx) => {
    dummy.position.set(...bt.pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bottleIM.setMatrixAt(idx, dummy.matrix);
    bottleIM.setColorAt(idx, tmpColor.set(bottleColList[idx]));
  });
  root.add(bottleIM);

  // Subtle marker on player's own desk (warm glowing brass pen & open blue notebook)
  const pSeat = SEATS[PLAYER_SEAT_INDEX];
  addShadowBox(root, 0.25, 0.012, 0.18, new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.6 }), pSeat.x - 0.05, 0.762, pSeat.z + 0.06, { ry: 0.08, cast: false });
  addShadowBox(root, 0.012, 0.012, 0.15, new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.5, roughness: 0.3 }), pSeat.x + 0.10, 0.765, pSeat.z + 0.08, { ry: -0.45, cast: false });

  // ===== 5. Ceiling Fluorescent Lights & Rotating Fans =====
  const lampTubeMaterials = [];
  const lampMatBase = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#fff9e8'),
    emissiveIntensity: 0.6,
    roughness: 0.25
  });
  lampTubeMaterials.push(lampMatBase);

  [-2.6, 0.0, 2.6].forEach(lx => {
    [-3.0, 0.2, 3.2].forEach(lz => {
      const g = new THREE.Group();
      g.position.set(lx, 3.16, lz);
      ceilingGroup.add(g);
      addShadowBox(g, 0.22, 0.04, 1.38, matAlum, 0, 0.03, 0, { cast: false });
      addShadowBox(g, 0.02, 0.42, 0.02, matAlum, 0, 0.24, -0.5, { cast: false });
      addShadowBox(g, 0.02, 0.42, 0.02, matAlum, 0, 0.24, 0.5, { cast: false });
      [-0.06, 0.06].forEach(dx => {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.24, 10), lampMatBase);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(dx, -0.02, 0);
        g.add(tube);
      });
    });
  });

  // 4 ceiling fans
  const fans = [];
  [[-1.9, -1.6], [1.9, -1.6], [-1.9, 1.8], [1.9, 1.8]].forEach(([fx, fz]) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 3.12, fz);
    ceilingGroup.add(fg);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), matSteelDark);
    rod.position.y = 0.24;
    fg.add(rod);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16), matAc);
    fg.add(hub);
    const bladeSpin = new THREE.Group();
    fg.add(bladeSpin);
    for (let b = 0; b < 3; b++) {
      const a = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.105), matAc);
      blade.position.set(Math.cos(a) * 0.36, -0.015, Math.sin(a) * 0.36);
      blade.rotation.y = -a;
      bladeSpin.add(blade);
    }
    fans.push(bladeSpin);
  });

  // ===== 6. Back Wall Props (黑板报 + 卫生角 + 流动红旗) =====
  addShadowBox(root, 4.72, 1.42, 0.05, matDarkWood, 0, 1.88, 5.56, { cast: false });
  const backBoardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.56, 1.32),
    new THREE.MeshStandardMaterial({ map: createBackBoardTexture(maxAnisotropy), roughness: 0.88 })
  );
  backBoardMesh.position.set(0, 1.88, 5.525);
  backBoardMesh.rotation.y = Math.PI;
  root.add(backBoardMesh);

  // Hygiene corner (卫生角) back-left
  addShadowBox(root, 0.38, 0.46, 0.32, new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.65 }), -4.15, 0.23, 5.28);
  addShadowBox(root, 0.32, 0.44, 0.28, new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.65 }), -3.72, 0.22, 5.28);
  [-3.28, -3.12, -2.96].forEach((bx, i) => {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.32, 8), matBirch);
    handle.position.set(bx, 0.66, 5.36);
    handle.rotation.z = (i - 1) * 0.06;
    handle.rotation.x = -0.14;
    root.add(handle);
    addShadowBox(root, 0.16, 0.12, 0.06, new THREE.MeshStandardMaterial({ color: i === 2 ? '#e2e8f0' : '#b48a54', roughness: 0.9 }), bx, 0.06, 5.42, { cast: false });
  });

  // Red 流动红旗 pennant with gold trim & star on back wall right
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 256; pCanvas.height = 384;
  const pCtx = pCanvas.getContext('2d');
  pCtx.clearRect(0, 0, 256, 384);
  pCtx.beginPath();
  pCtx.moveTo(16, 16); pCtx.lineTo(240, 16); pCtx.lineTo(240, 276); pCtx.lineTo(128, 368); pCtx.lineTo(16, 276); pCtx.closePath();
  pCtx.fillStyle = '#b91c1c'; pCtx.fill();
  pCtx.lineWidth = 10; pCtx.strokeStyle = '#f5c55a'; pCtx.stroke();
  pCtx.fillStyle = '#fef08a';
  pCtx.font = 'bold 42px "Microsoft YaHei", sans-serif';
  pCtx.textAlign = 'center'; pCtx.textBaseline = 'middle';
  pCtx.fillText('★', 128, 86);
  pCtx.fillText('流 动', 128, 164);
  pCtx.fillText('红 旗', 128, 232);
  const pTex = new THREE.CanvasTexture(pCanvas);
  pTex.colorSpace = THREE.SRGBColorSpace;
  const pennant = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.70),
    new THREE.MeshStandardMaterial({ map: pTex, transparent: true, alphaTest: 0.1, roughness: 0.72, side: THREE.DoubleSide })
  );
  pennant.position.set(3.25, 2.08, 5.535);
  pennant.rotation.y = Math.PI;
  root.add(pennant);

  // ===== 7. Connected Balcony Corridor (X: 4.96..7.76, Z: -10..+10) =====
  // Adjacent classroom extension walls so corridor continues naturally past both ends
  addShadowBox(root, ROOM.wallThick, ROOM.height, 4.4, matCorrWall, ROOM.xMax + 0.08, ROOM.height / 2, -7.8, { cast: true, receive: true });
  addShadowBox(root, ROOM.wallThick, ROOM.height, 4.4, matCorrWall, ROOM.xMax + 0.08, ROOM.height / 2, 7.8, { cast: true, receive: true });

  // End walls closing corridor? Leave open/distant sky with subtle railing so corridor feels airy & real!
  // Adjacent fake closed classroom doors on north/south wings
  [-7.9, 7.9].forEach(dz => {
    addShadowBox(root, 0.06, 2.16, 1.02, matOak, 4.97, 1.08, dz);
    addShadowBox(root, 0.07, 1.24, 1.65, matGlass, 4.97, 1.68, dz + (dz < 0 ? 1.55 : -1.55));
  });

  // Hanging perpendicular Class Plaques
  const plaques = [
    { z: -7.2, label: '高二(1)班' },
    { z: -4.1, label: '高二(2)班' },
    { z: 4.1, label: '高二(2)班' },
    { z: 7.2, label: '高二(3)班' }
  ];
  plaques.forEach(p => {
    const tex = createClassPlaqueTexture(maxAnisotropy, p.label);
    const matP = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.12 });
    addShadowBox(root, 0.56, 0.22, 0.035, matP, 5.28, 2.48, p.z);
    addShadowBox(root, 0.05, 0.05, 0.05, matSteelDark, 4.98, 2.48, p.z, { cast: false });
  });

  // Corridor framed Honor & Culture Boards mounted on X = 4.97 exterior face
  const corrBoards = [
    {
      z: -3.22, title: '月考光荣榜', accent: '#b91c1c',
      lines: ['NO.1  秦文涵   总分 648', 'NO.2  小琳     总分 641', 'NO.3  王仁东   总分 629', 'NO.4  赵新凯   总分 617']
    },
    {
      z: 6.28, title: '滑县二中 · 班级文化', accent: '#1d4ed8',
      lines: ['班风：严勤实活，团结奋进', '学风：惜时如金，追问到底', '口号：今天不拼，更待何时', '班主任：薛攀亚（生物）']
    }
  ];
  corrBoards.forEach(cb => {
    const tex = createCorridorBoardTexture(maxAnisotropy, cb.title, cb.lines, cb.accent);
    const frame = addShadowBox(root, 0.04, 0.88, 1.12, matAlum, 4.98, 1.66, cb.z, { cast: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.80), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
    plane.position.set(5.005, 1.66, cb.z);
    plane.rotation.y = Math.PI / 2;
    root.add(plane);
    void frame;
  });

  // Red Fire Hydrant Cabinet (消火栓 119) on corridor wall
  const hydrantTex = createFireHydrantTexture(maxAnisotropy);
  addShadowBox(root, 0.16, 0.82, 0.56, new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.42 }), 5.04, 1.18, -6.12);
  const hydrantFront = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.80), new THREE.MeshStandardMaterial({ map: hydrantTex, roughness: 0.35 }));
  hydrantFront.position.set(5.125, 1.18, -6.12);
  hydrantFront.rotation.y = Math.PI / 2;
  root.add(hydrantFront);

  // Outer Balcony Parapet Wall + Stainless Guardrail + Structural Columns (X = +7.76)
  addShadowBox(root, 0.22, 1.08, corrLen, matCorrWall, ROOM.corridorXMax, 0.54, 0, { cast: true, receive: true });
  addShadowBox(root, 0.30, 0.06, corrLen + 0.08, matSill, ROOM.corridorXMax, 1.11, 0, { cast: true, receive: true });
  // Stainless steel top rail
  addShadowBox(root, 0.055, 0.055, corrLen, matSteelShiny, ROOM.corridorXMax, 1.34, 0, { cast: false });
  // Vertical rail posts every 1.25m
  for (let z = -9.5; z <= 9.5; z += 1.25) {
    addShadowBox(root, 0.036, 0.24, 0.036, matSteelShiny, ROOM.corridorXMax, 1.22, z, { cast: false });
  }
  // Structural concrete columns supporting balcony roof
  [-9.0, -4.5, 0.0, 4.5, 9.0].forEach(cz => {
    addShadowBox(root, 0.38, ROOM.height, 0.38, matBeam, ROOM.corridorXMax, ROOM.height / 2, cz, { cast: true, receive: true });
  });

  // Distant corridor end partition (stairwell window + safety frame) so hallway feels architecturally complete
  buildWallWithOpenings({
    parent: root,
    axis: 'z',
    fixedCoord: ROOM.corridorZMax - 0.08,
    spanMin: ROOM.corridorXMin - 0.08,
    spanMax: ROOM.corridorXMax + 0.08,
    yMax: ROOM.height,
    thickness: 0.16,
    openings: [{ min: 5.45, max: 7.25, y0: 1.05, y1: 2.55 }],
    material: matCorrWall
  });
  addShadowBox(root, 1.84, 1.52, 0.06, matGlass, 6.35, 1.80, ROOM.corridorZMax - 0.08, { cast: false });
  addShadowBox(root, 1.88, 0.06, 0.14, matAlum, 6.35, 2.56, ROOM.corridorZMax - 0.08, { cast: false });
  addShadowBox(root, 1.88, 0.06, 0.14, matAlum, 6.35, 1.05, ROOM.corridorZMax - 0.08, { cast: false });
  addShadowBox(root, 0.05, 1.52, 0.10, matAlum, 6.35, 1.80, ROOM.corridorZMax - 0.08, { cast: false });

  // Corridor Ceiling Flush Lights
  const corrLampMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#fff7dc'),
    emissiveIntensity: 0.5,
    roughness: 0.3
  });
  lampTubeMaterials.push(corrLampMat);
  [-7.2, -3.6, 0.0, 3.6, 7.2].forEach(cz => {
    addShadowBox(ceilingGroup, 0.24, 0.06, 0.62, corrLampMat, 6.32, ROOM.height - 0.04, cz, { cast: false });
  });

  // ===== 8. Outdoor Campus Courtyard, Opposite Buildings, Trees & Clouds =====
  // Courtyard lawn & red athletic track strip visible outside both windows and balcony
  const matGround = new THREE.MeshStandardMaterial({ color: '#5c8d52', roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), matGround);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -3.4, 0); // 2nd-floor vantage! Makes corridor feel authentically elevated!
  outdoorGroup.add(ground);

  // Subtle paved walkway & red running track glimpse
  const track = new THREE.Mesh(new THREE.PlaneGeometry(12, 90), new THREE.MeshStandardMaterial({ color: '#a84434', roughness: 0.9 }));
  track.rotation.x = -Math.PI / 2;
  track.position.set(-16.5, -3.37, 0);
  outdoorGroup.add(track);

  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(14, 90), new THREE.MeshStandardMaterial({ color: '#c8c4bc', roughness: 0.88 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(17.5, -3.37, 0);
  outdoorGroup.add(plaza);

  // Opposite school buildings on left (-X) and right (+X)
  const matFacade = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.82 });
  const matRoof = new THREE.MeshStandardMaterial({ color: '#8f3a2e', roughness: 0.78 });
  [-28, 30].forEach(bx => {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(8, 15, 56), matFacade);
    bldg.position.set(bx, 4.1, 0);
    outdoorGroup.add(bldg);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.8, 56.8), matRoof);
    roof.position.set(bx, 11.9, 0);
    outdoorGroup.add(roof);
  });

  // Campus trees (tall poplar / campus greenery swaying outside windows)
  const trees = [];
  const matTrunk = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.95 });
  const matLeafA = new THREE.MeshStandardMaterial({ color: '#3f7a3c', roughness: 0.88 });
  const matLeafB = new THREE.MeshStandardMaterial({ color: '#539448', roughness: 0.86 });
  const treeCoords = [
    [-9.5, -7.2], [-9.2, -1.8], [-10.0, 4.0], [-9.4, 9.2],
    [13.5, -8.5], [13.8, -2.5], [13.2, 3.2], [14.0, 8.8], [16.5, -5.4], [16.2, 5.8]
  ];
  treeCoords.forEach(([tx, tz], idx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, -3.4, tz);
    outdoorGroup.add(tg);
    const h = 4.2 + (idx % 3) * 0.9;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, h, 8), matTrunk);
    trunk.position.y = h / 2;
    tg.add(trunk);
    const crown = new THREE.Group();
    crown.position.y = h + 0.6;
    tg.add(crown);
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 8), idx % 2 === 0 ? matLeafA : matLeafB);
    c1.scale.set(1, 1.25, 1);
    crown.add(c1);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), idx % 2 === 0 ? matLeafB : matLeafA);
    c2.position.set(0.7, 0.9, 0.4);
    crown.add(c2);
    const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), matLeafA);
    c3.position.set(-0.6, 0.7, -0.5);
    crown.add(c3);
    trees.push({ group: crown, phase: idx * 1.1 });
  });

  // Drifting clouds outside windows
  const clouds = [];
  const matCloud = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 });
  [
    [-20, 10.5, -14, 1.2], [-22, 12.2, 4, 1.0], [-19, 9.8, 18, 1.4],
    [22, 10.8, -12, 1.3], [21, 12.0, 6, 1.1], [23, 9.5, 20, 1.2]
  ].forEach(([cx, cy, cz, sc], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    [[-1.3, 0, 1.1], [0, 0.35, 1.5], [1.4, -0.05, 1.05]].forEach(([dx, dy, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), matCloud);
      puff.scale.set(1.2, 0.48, 0.85);
      puff.position.set(dx, dy, 0);
      cg.add(puff);
    });
    outdoorGroup.add(cg);
    clouds.push({ group: cg, speed: 0.32 + (idx % 3) * 0.12 });
  });

  // Dynamic updaters
  let lastBoardKey = 'xue|08:15';
  function updateDynamicBoards(teacherKey, timeStr) {
    const key = `${teacherKey || 'xue'}|${timeStr || '08:15'}`;
    if (key === lastBoardKey) return;
    lastBoardKey = key;
    drawBlackboardCanvas(bb.canvas, teacherKey || 'xue', timeStr || '08:15');
    bb.texture.needsUpdate = true;
    drawSeewoCanvas(seewo.canvas, teacherKey || 'xue', timeStr || '08:15');
    seewo.texture.needsUpdate = true;
  }

  function updateClockHands(timeStr) {
    const parts = (timeStr || '08:15').split(':');
    const h = parseInt(parts[0], 10) || 8;
    const m = parseInt(parts[1], 10) || 15;
    minPivot.rotation.z = -(m / 60) * Math.PI * 2;
    hourPivot.rotation.z = -(((h % 12) + m / 60) / 12) * Math.PI * 2;
  }

  updateClockHands('08:15');

  return {
    root,
    ceilingGroup,
    outdoorGroup,
    doorFront,
    doorRear,
    interactiveDoors,
    fans,
    lampTubeMaterials,
    matSeewo,
    matGlass,
    matCloud,
    trees,
    clouds,
    updateDynamicBoards,
    updateClockHands
  };
}
