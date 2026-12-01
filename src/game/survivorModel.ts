import * as THREE from 'three';
import { SURVIVORS } from './presets';
import { SurvivorId } from '../types/game';

export interface SurvivorBotRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  dispose: () => void;
}

export function buildSurvivorBotRig(survivorId: SurvivorId): SurvivorBotRig {
  const profile = SURVIVORS[survivorId];
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const suitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(profile.suitColor),
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  const gearMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2c2e,
      roughness: 0.45,
      metalness: 0.42,
    }),
  );

  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(profile.visorColor),
      roughness: 0.15,
      metalness: 0.85,
      emissive: 0x11181c,
    }),
  );

  // Torso (grounded via leg height = 0.82)
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.62, 0.26)), suitMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  root.add(torso);

  // Backpack
  const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.16)), gearMat);
  pack.position.set(0, 1.14, -0.19);
  pack.castShadow = true;
  root.add(pack);

  // Head + Hazmat Hood + Visor
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  root.add(head);

  const helmet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), suitMat);
  helmet.castShadow = true;
  head.add(helmet);

  const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.12)), visorMat);
  visor.position.set(0, 0.01, 0.13);
  head.add(visor);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.3, 1.38, 0);
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.54, 8)), suitMat);
    mesh.position.y = -0.27;
    mesh.castShadow = true;
    arm.add(mesh);
    root.add(arm);
    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.12, 0.82, 0);
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 8)), suitMat);
    mesh.position.y = -0.41;
    mesh.castShadow = true;
    leg.add(mesh);
    root.add(leg);
    return leg;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
