import * as THREE from 'three';
import { MonsterAIState, MonsterId } from '../types/game';

export interface MonsterRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyeMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Builds an articulated 12+ part procedural 3D Backrooms Monster (Bacteria, Skin-Stealer, Howler).
 * Grounded bottom-center pivot (y = 0) with varied PBR roughness/metalness.
 */
export function buildMonsterRig(monsterId: MonsterId): MonsterRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const isBacteria = monsterId === 'bacteria';
  const isSkin = monsterId === 'skinstealer';

  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isBacteria ? 0x151412 : isSkin ? 0x9b826c : 0x101116,
      roughness: isBacteria ? 0.38 : isSkin ? 0.62 : 0.85,
      metalness: isBacteria ? 0.68 : isSkin ? 0.08 : 0.2,
    }),
  );

  const jointMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isBacteria ? 0x2a2520 : isSkin ? 0x694d42 : 0x222530,
      roughness: isBacteria ? 0.72 : 0.45,
      metalness: isBacteria ? 0.35 : 0.15,
    }),
  );

  const eyeColor = isBacteria ? 0xff9f2e : isSkin ? 0xef3e36 : 0xf4e37b;
  const eyeMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: eyeColor,
      emissive: eyeColor,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  // Pelvis pivot (y = 1.25m for tall looming silhouette)
  const pelvis = new THREE.Group();
  pelvis.position.y = isSkin ? 1.18 : 1.28;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(isSkin ? 0.28 : 0.17, isSkin ? 0.24 : 0.13, 0.24, 10)),
    jointMat,
  );
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  pelvis.add(torso);

  if (isBacteria) {
    // Twisted dual-spine wire columns + rib struts
    const spineGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.95, 8));
    const s1 = new THREE.Mesh(spineGeo, bodyMat);
    s1.position.set(-0.06, 0.48, 0);
    s1.rotation.z = 0.08;
    s1.castShadow = true;
    torso.add(s1);

    const s2 = new THREE.Mesh(spineGeo, bodyMat);
    s2.position.set(0.06, 0.48, 0.03);
    s2.rotation.z = -0.07;
    s2.castShadow = true;
    torso.add(s2);

    // Rib rings
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.18 + r * 0.025, 0.025, 6, 12)),
        jointMat,
      );
      rib.position.set(0, 0.28 + r * 0.16, 0);
      rib.rotation.x = Math.PI / 2 + 0.12;
      rib.castShadow = true;
      torso.add(rib);
    }
  } else {
    // Muscular / gaunt humanoid upper torso + shoulder collar
    const chest = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isSkin ? 0.38 : 0.26, isSkin ? 0.24 : 0.16, 0.88, 10)),
      bodyMat,
    );
    chest.position.y = 0.44;
    chest.scale.set(1.15, 1, 0.78);
    chest.castShadow = true;
    torso.add(chest);

    const collar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isSkin ? 0.88 : 0.64, 0.16, 0.34)),
      jointMat,
    );
    collar.position.y = 0.84;
    collar.castShadow = true;
    torso.add(collar);
  }

  // Dorsal tendrils / spikes for Bacteria & Howler
  if (!isSkin) {
    for (let t = 0; t < 3; t++) {
      const spike = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.035, 0.42, 6)),
        jointMat,
      );
      spike.position.set((t - 1) * 0.12, 0.62 + (t === 1 ? 0.12 : 0), -0.18);
      spike.rotation.x = -0.75;
      spike.castShadow = true;
      torso.add(spike);
    }
  }

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 0.96, 0.05);
  torso.add(head);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8)),
    jointMat,
  );
  neck.position.y = 0.06;
  neck.rotation.x = 0.2;
  head.add(neck);

  const skull = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(isSkin ? 0.22 : 0.18, 12, 10)),
    bodyMat,
  );
  skull.position.y = 0.26;
  skull.scale.set(0.86, isBacteria ? 1.32 : 1.15, 1.05);
  skull.castShadow = true;
  head.add(skull);

  // Glowing eyes
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.034, 8, 8));
  const leftEye = new THREE.Mesh(eyeGeo, eyeMaterial);
  leftEye.position.set(-0.075, 0.28, 0.16);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMaterial);
  rightEye.position.set(0.075, 0.28, 0.16);
  head.add(leftEye, rightEye);

  // Gaping jaw / optical slit
  const jaw = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, isSkin ? 0.1 : 0.14, 0.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090404,
        roughness: 0.9,
        emissive: isSkin ? 0x3b0909 : 0x000000,
      }),
    ),
  );
  jaw.position.set(0, 0.15, 0.14);
  head.add(jaw);

  // Arms builder (articulated shoulder + forearm + claw)
  const makeArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isSkin ? 0.44 : 0.31), 0.82, 0);
    torso.add(shoulder);

    const upperLen = isSkin ? 0.56 : 0.68;
    const upper = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isSkin ? 0.1 : 0.055, isSkin ? 0.08 : 0.042, upperLen, 8)),
      bodyMat,
    );
    upper.position.y = -upperLen * 0.5;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -upperLen;
    shoulder.add(forearm);

    const lowerLen = isSkin ? 0.62 : 0.78;
    const lower = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isSkin ? 0.08 : 0.042, isSkin ? 0.06 : 0.03, lowerLen, 8)),
      jointMat,
    );
    lower.position.y = -lowerLen * 0.5;
    lower.castShadow = true;
    forearm.add(lower);

    // 3 sharp talons
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.018, 0.2, 5)),
        bodyMat,
      );
      claw.position.set(c * 0.028, -lowerLen - 0.08, 0.03);
      claw.rotation.x = Math.PI + 0.25;
      forearm.add(claw);
    }

    return [shoulder, forearm];
  };

  const [leftArm, leftForearm] = makeArm(-1);
  const [rightArm, rightForearm] = makeArm(1);

  // Legs builder (grounded at y = 0!)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(side * (isSkin ? 0.18 : 0.13), 0, 0);
    pelvis.add(hip);

    const legHeight = pelvis.position.y;
    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isSkin ? 0.12 : 0.065, isSkin ? 0.095 : 0.05, legHeight * 0.52, 8)),
      bodyMat,
    );
    thigh.position.y = -legHeight * 0.26;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isSkin ? 0.09 : 0.05, isSkin ? 0.075 : 0.04, legHeight * 0.48, 8)),
      jointMat,
    );
    shin.position.y = -legHeight * 0.75;
    shin.castShadow = true;
    hip.add(shin);

    const foot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isSkin ? 0.16 : 0.11, 0.08, 0.26)),
      bodyMat,
    );
    foot.position.set(0, -legHeight + 0.04, 0.06);
    hip.add(foot);

    return hip;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    pelvis,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    eyeMaterial,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function animateMonsterRig(
  rig: MonsterRig,
  time: number,
  speed: number,
  state: MonsterAIState,
  attackProgress: number, // 0..1 when attacking or grab_lifting
): void {
  const strideFreq = speed > 4 ? 10.5 : 5.8;
  const strideAmp = Math.min(0.85, speed * 0.13);
  const phase = time * strideFreq;

  // Legs
  rig.leftLeg.rotation.x = Math.sin(phase) * strideAmp;
  rig.rightLeg.rotation.x = -Math.sin(phase) * strideAmp;

  // Pelvis vertical bounce
  const basePelvisY = 1.24;
  rig.pelvis.position.y = basePelvisY + Math.abs(Math.sin(phase)) * (speed > 0.2 ? 0.06 : 0.01);

  // Torso forward lean during chase
  const targetLean = state === 'chase' ? 0.28 : state === 'investigate' ? 0.14 : 0.06;
  rig.torso.rotation.x = targetLean + Math.sin(time * 2.5) * 0.04;
  rig.torso.rotation.z = Math.cos(phase) * 0.06;

  // Head twitch / scanning
  if (state === 'investigate') {
    rig.head.rotation.y = Math.sin(time * 3.4) * 0.42;
    rig.head.rotation.z = Math.sin(time * 5.2) * 0.18;
  } else if (state === 'chase') {
    rig.head.rotation.y = Math.sin(time * 14) * 0.08;
    rig.head.rotation.z = 0.22 * Math.sin(time * 7);
  } else {
    rig.head.rotation.y = Math.sin(time * 1.4) * 0.18;
    rig.head.rotation.z = Math.sin(time * 2.1) * 0.08;
  }

  // Eye intensity increases during chase/attack
  rig.eyeMaterial.emissiveIntensity = state === 'chase' || state === 'attack' || state === 'grab_lift' ? 4.0 : 1.9;

  // Arms based on attack state
  if (state === 'grab_lift') {
    // Both arms raised high & clutching forward!
    const liftAngle = -2.1 - Math.sin(attackProgress * Math.PI) * 0.35;
    rig.leftArm.rotation.x = liftAngle;
    rig.rightArm.rotation.x = liftAngle;
    rig.leftArm.rotation.z = 0.25;
    rig.rightArm.rotation.z = -0.25;
    rig.leftForearm.rotation.x = -0.65;
    rig.rightForearm.rotation.x = -0.65;
  } else if (state === 'attack') {
    // Violent forward slash
    const slash = Math.sin(attackProgress * Math.PI);
    rig.rightArm.rotation.x = -0.4 - slash * 2.1;
    rig.rightForearm.rotation.x = -0.3 - slash * 0.5;
    rig.leftArm.rotation.x = -0.8 - slash * 0.6;
    rig.leftForearm.rotation.x = -0.5;
  } else if (state === 'chase') {
    // Reached forward menacingly while running
    rig.leftArm.rotation.x = -0.95 + Math.sin(phase) * 0.35;
    rig.rightArm.rotation.x = -0.95 - Math.sin(phase) * 0.35;
    rig.leftArm.rotation.z = 0.12;
    rig.rightArm.rotation.z = -0.12;
    rig.leftForearm.rotation.x = -0.55;
    rig.rightForearm.rotation.x = -0.55;
  } else {
    rig.leftArm.rotation.x = -Math.sin(phase) * strideAmp * 0.7;
    rig.rightArm.rotation.x = Math.sin(phase) * strideAmp * 0.7;
    rig.leftArm.rotation.z = 0.08;
    rig.rightArm.rotation.z = -0.08;
    rig.leftForearm.rotation.x = -0.25;
    rig.rightForearm.rotation.x = -0.25;
  }
}
