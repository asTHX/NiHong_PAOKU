import * as THREE from 'three';
import { ProceduralTextureBundle } from './textures';
import { ObstacleKind, PowerupKind } from './types';

export const LANE_WIDTH = 2.8;
export const ROAD_WIDTH = LANE_WIDTH * 3 + 1.4; // 9.8 units wide

export interface SharedWorldMaterials {
  darkIndigo: THREE.MeshStandardMaterial;
  slateSteel: THREE.MeshStandardMaterial;
  hazardAmber: THREE.MeshStandardMaterial;
  hazardPlateMat: THREE.MeshStandardMaterial;
  laserMagenta: THREE.MeshStandardMaterial;
  cyanNeon: THREE.MeshStandardMaterial;
  magentaNeon: THREE.MeshStandardMaterial;
  amberNeon: THREE.MeshStandardMaterial;
  coupeMaterials: THREE.MeshStandardMaterial[];
  gateBannerMat: THREE.MeshBasicMaterial;
  droneArmorMat: THREE.MeshStandardMaterial;
  shardMat: THREE.MeshStandardMaterial;
  gantryBarMat: THREE.MeshStandardMaterial;
  facadeMats: THREE.MeshStandardMaterial[];
  billboardMats: THREE.MeshBasicMaterial[];
  dispose: () => void;
}

export function createSharedWorldMaterials(textures: ProceduralTextureBundle): SharedWorldMaterials {
  // Calm, eye-friendly pixel cyberpunk palette (rich indigo/cobalt, magenta, cyan — ZERO blinding emissive values)
  const darkIndigo = new THREE.MeshStandardMaterial({
    color: 0x131630,
    roughness: 0.72,
    metalness: 0.35,
    flatShading: true,
  });

  const slateSteel = new THREE.MeshStandardMaterial({
    color: 0x334168,
    roughness: 0.42,
    metalness: 0.65,
    flatShading: true,
  });

  const hazardAmber = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x92400e,
    emissiveIntensity: 0.42,
    roughness: 0.55,
    metalness: 0.2,
    flatShading: true,
  });

  const hazardPlateMat = new THREE.MeshStandardMaterial({
    map: textures.hazardPlate,
    roughness: 0.52,
    metalness: 0.35,
    flatShading: true,
  });

  const laserMagenta = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.2,
    roughness: 0.3,
    metalness: 0.15,
    flatShading: true,
  });

  const cyanNeon = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.92,
    roughness: 0.3,
    metalness: 0.2,
    flatShading: true,
  });

  const magentaNeon = new THREE.MeshStandardMaterial({
    color: 0xe879f9,
    emissive: 0xc026d3,
    emissiveIntensity: 0.92,
    roughness: 0.3,
    metalness: 0.2,
    flatShading: true,
  });

  const amberNeon = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.98,
    roughness: 0.3,
    metalness: 0.2,
    flatShading: true,
  });

  // Multi-face pixel-art materials for the iconic Pink-Magenta Cyberpunk Hover-Coupe
  // BoxGeometry face order: +X, -X, +Y, -Y, +Z (front facing player), -Z (rear)
  const coupeSideMat = new THREE.MeshStandardMaterial({
    map: textures.coupeBody,
    emissive: 0x4a044e,
    emissiveIntensity: 0.22,
    roughness: 0.34,
    metalness: 0.52,
    flatShading: true,
  });
  const coupeFrontMat = new THREE.MeshStandardMaterial({
    map: textures.coupeFront,
    emissiveMap: textures.coupeFront,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.36,
    metalness: 0.45,
    flatShading: true,
  });
  const coupeRearMat = new THREE.MeshStandardMaterial({
    map: textures.coupeRear,
    emissiveMap: textures.coupeRear,
    emissive: 0xffffff,
    emissiveIntensity: 0.52,
    roughness: 0.36,
    metalness: 0.45,
    flatShading: true,
  });
  const coupeMaterials = [
    coupeSideMat,
    coupeSideMat,
    coupeSideMat,
    darkIndigo,
    coupeFrontMat,
    coupeRearMat,
  ];

  const gateBannerMat = new THREE.MeshBasicMaterial({
    map: textures.gateBanner,
  });

  const droneArmorMat = new THREE.MeshStandardMaterial({
    map: textures.droneArmor,
    roughness: 0.44,
    metalness: 0.55,
    flatShading: true,
  });

  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.08,
    roughness: 0.25,
    metalness: 0.5,
    flatShading: true,
  });

  const gantryBarMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0891b2,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.2,
    flatShading: true,
  });

  // Shared Skyscraper Facade Materials (Separate Albedo & Emissive so concrete stays rich & windows glow cleanly!)
  const facadeMats = textures.buildingFacades.map(
    (pair) =>
      new THREE.MeshStandardMaterial({
        map: pair.albedo,
        emissiveMap: pair.emissive,
        emissive: new THREE.Color(0xe2e8f0),
        emissiveIntensity: 0.85,
        roughness: 0.8,
        metalness: 0.14,
      }),
  );

  const billboardMats = textures.billboards.map(
    (b) =>
      new THREE.MeshBasicMaterial({
        map: b.tex,
        side: THREE.DoubleSide,
      }),
  );

  return {
    darkIndigo,
    slateSteel,
    hazardAmber,
    hazardPlateMat,
    laserMagenta,
    cyanNeon,
    magentaNeon,
    amberNeon,
    coupeMaterials,
    gateBannerMat,
    droneArmorMat,
    shardMat,
    gantryBarMat,
    facadeMats,
    billboardMats,
    dispose: () => {
      darkIndigo.dispose();
      slateSteel.dispose();
      hazardAmber.dispose();
      hazardPlateMat.dispose();
      laserMagenta.dispose();
      cyanNeon.dispose();
      magentaNeon.dispose();
      amberNeon.dispose();
      coupeSideMat.dispose();
      coupeFrontMat.dispose();
      coupeRearMat.dispose();
      gateBannerMat.dispose();
      droneArmorMat.dispose();
      shardMat.dispose();
      gantryBarMat.dispose();
      facadeMats.forEach((m) => m.dispose());
      billboardMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds the high-craft wet pixel-art tiled blue cyber boulevard + sidewalks
 */
export function buildHighwayDeck(
  textures: ProceduralTextureBundle,
  mats: SharedWorldMaterials,
): { group: THREE.Group; roadMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const roadLength = 250;

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAlbedo,
    emissiveMap: textures.roadEmissive,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 0.72,
    roughnessMap: textures.roadRoughness,
    roughness: 0.85,
    metalness: 0.28,
  });

  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLength), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -roadLength / 2 + 24);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Sidewalk curbs & elevated substructure
  const deckBase = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH + 1.8, 1.4, roadLength),
    mats.darkIndigo,
  );
  deckBase.position.set(0, -0.72, -roadLength / 2 + 24);
  group.add(deckBase);

  const railX = ROAD_WIDTH / 2 + 0.35;
  const curbGeo = new THREE.BoxGeometry(0.68, 0.32, roadLength);
  const curbL = new THREE.Mesh(curbGeo, mats.slateSteel);
  curbL.position.set(-railX, 0.16, -roadLength / 2 + 24);
  const curbR = new THREE.Mesh(curbGeo, mats.slateSteel);
  curbR.position.set(railX, 0.16, -roadLength / 2 + 24);

  const neonRailGeo = new THREE.BoxGeometry(0.1, 0.08, roadLength);
  const neonL = new THREE.Mesh(neonRailGeo, mats.cyanNeon);
  neonL.position.set(-railX + 0.32, 0.34, -roadLength / 2 + 24);
  const neonR = new THREE.Mesh(neonRailGeo, mats.magentaNeon);
  neonR.position.set(railX - 0.32, 0.34, -roadLength / 2 + 24);

  group.add(curbL, curbR, neonL, neonR);
  return { group, roadMat };
}

/**
 * Builds cozy pixel cyberpunk streetlamps + slim overhead power line (inspired by Image 2 streetlamps)
 */
export function buildStreetLampPair(mats: SharedWorldMaterials): THREE.Group {
  const g = new THREE.Group();
  const sideX = ROAD_WIDTH / 2 + 0.55;
  const h = 5.6;

  const poleGeo = new THREE.BoxGeometry(0.22, h, 0.22);
  const baseGeo = new THREE.BoxGeometry(0.42, 0.55, 0.42);
  const armGeo = new THREE.BoxGeometry(1.18, 0.18, 0.22);
  const lampHeadGeo = new THREE.BoxGeometry(0.58, 0.14, 0.32);

  // Soft, cozy lilac-pink streetlamp glow cone (non-glaring!)
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xd8b4fe,
    transparent: true,
    opacity: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneGeo = new THREE.ConeGeometry(1.55, 4.6, 6, 1, true);

  for (const dir of [-1, 1] as const) {
    const base = new THREE.Mesh(baseGeo, mats.slateSteel);
    base.position.set(dir * sideX, 0.28, 0);

    const pole = new THREE.Mesh(poleGeo, mats.darkIndigo);
    pole.position.set(dir * sideX, h / 2, 0);

    const arm = new THREE.Mesh(armGeo, mats.slateSteel);
    arm.position.set(dir * (sideX - 0.5), h - 0.12, 0);

    const head = new THREE.Mesh(lampHeadGeo, mats.gantryBarMat);
    head.position.set(dir * (sideX - 0.92), h - 0.24, 0);

    const lightCone = new THREE.Mesh(coneGeo, coneMat);
    lightCone.position.set(dir * (sideX - 0.92), h - 2.65, 0);

    // Subtle vertical neon pipe accent on pole
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.8, 0.08),
      dir === -1 ? mats.cyanNeon : mats.magentaNeon,
    );
    strip.position.set(dir * (sideX - 0.14), 2.3, 0);

    g.add(base, pole, arm, head, lightCone, strip);
  }

  // Thin pixel power cable spanning high overhead between lamps
  const wire = new THREE.Mesh(new THREE.BoxGeometry(sideX * 2, 0.08, 0.08), mats.darkIndigo);
  wire.position.set(0, h + 0.15, 0);
  g.add(wire);

  return g;
}

/**
 * Builds a stepped voxel cyberpunk skyscraper with high-detail pixel facade, rooftop vents, storefront awning & 3D-framed billboards
 */
export function buildSkyscraper(
  textures: ProceduralTextureBundle,
  mats: SharedWorldMaterials,
  variantIndex: number,
  side: -1 | 1,
): THREE.Group {
  const g = new THREE.Group();

  const w = 7.5 + (variantIndex % 4) * 2.0;
  const d = 8.5 + ((variantIndex * 3) % 5) * 1.5;
  const h = 22 + ((variantIndex * 7) % 28);

  const facadeMat = mats.facadeMats[variantIndex % mats.facadeMats.length];

  // Main tower shaft (grounded nicely so street-level glowing shopfronts sit right along the boulevard!)
  const baseTower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  baseTower.position.y = h / 2 - 0.3;
  g.add(baseTower);

  // Underground plinth extension so towers never float above the boulevard edges
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 12, d + 0.3), mats.darkIndigo);
  plinth.position.y = -6.3;
  g.add(plinth);

  // Street-level cyber storefront awning facing the road
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, d * 0.86), mats.slateSteel);
  awning.position.set(-side * (w / 2 + 0.45), 3.6, 0);
  const awningNeon = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.12, d * 0.84),
    variantIndex % 2 === 0 ? mats.magentaNeon : mats.cyanNeon,
  );
  awningNeon.position.set(-side * (w / 2 + 0.98), 3.55, 0);
  g.add(awning, awningNeon);

  // Stepped pixel crown block + rooftop HVAC box
  const crownH = 2.6 + (variantIndex % 3) * 1.2;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, crownH, d * 0.7), mats.darkIndigo);
  crown.position.y = h + crownH / 2 - 0.3;
  g.add(crown);

  const acBox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 1.8), mats.slateSteel);
  acBox.position.set(side * 1.4, h + 0.3, -1.2);
  g.add(acBox);

  // Signature crisp cyan or magenta rooftop trim (Image 1 aesthetic!)
  const trimMat = variantIndex % 3 === 1 ? mats.magentaNeon : mats.cyanNeon;
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.36, d * 0.74), trimMat);
  roofTrim.position.y = h + crownH - 0.3;
  g.add(roofTrim);

  // Vertical glowing magenta/cyan edge neon tube (Image 2 right-side tower aesthetic!)
  const verticalTube = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, h * 0.74, 0.24),
    side === 1 ? mats.magentaNeon : mats.cyanNeon,
  );
  verticalTube.position.set(-side * (w / 2 + 0.14), h * 0.46, d * 0.36);
  g.add(verticalTube);

  // Rooftop antenna mast + subtle aviation beacon tip
  const spire = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.5, 0.22), mats.slateSteel);
  spire.position.y = h + crownH + 2.45;
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), mats.laserMagenta);
  beacon.position.y = h + crownH + 5.25;
  g.add(spire, beacon);

  // 3D-Framed High-Craft Pixel-Art Neon Billboard facing the boulevard
  const bIdx = variantIndex % textures.billboards.length;
  const bAsset = textures.billboards[bIdx];
  const signMat = mats.billboardMats[bIdx];

  const isTall = bAsset.aspect < 0.75;
  const signH = isTall ? 7.2 : bAsset.aspect > 1.6 ? 3.2 : 4.2;
  const signW = signH * bAsset.aspect;

  const signGroup = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.28, signH + 0.28, 0.26), mats.darkIndigo);
  const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
  faceFront.position.z = 0.15;
  const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
  faceBack.position.z = -0.15;
  faceBack.rotation.y = Math.PI;
  signGroup.add(housing, faceFront, faceBack);

  const faceX = -side * (w / 2 + 0.95);
  const signY = Math.min(h * 0.44, 11.2);
  signGroup.position.set(faceX, signY, 0);
  signGroup.rotation.y = side === -1 ? Math.PI / 2 - 0.15 : -Math.PI / 2 + 0.15;

  const bracketTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.22), mats.slateSteel);
  bracketTop.position.set(-side * (w / 2 + 0.42), signY + signH * 0.3, 0);
  const bracketBot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.22), mats.slateSteel);
  bracketBot.position.set(-side * (w / 2 + 0.42), signY - signH * 0.3, 0);
  g.add(signGroup, bracketTop, bracketBot);

  return g;
}

/**
 * Builds the iconic floating Pixel Cyber Blimp (honoring Image 1 top-right!)
 */
export function buildCyberBlimp(
  textures: ProceduralTextureBundle,
  mats: SharedWorldMaterials,
): THREE.Group {
  const g = new THREE.Group();

  // Stepped voxel blimp hull
  const hullMain = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.0, 4.6), mats.darkIndigo);
  const hullUpper = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.8, 3.6), mats.slateSteel);
  hullUpper.position.y = 2.3;
  const hullNoseL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 3.1), mats.slateSteel);
  hullNoseL.position.x = -6.9;
  const hullNoseR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 3.1), mats.slateSteel);
  hullNoseR.position.x = 6.9;

  // Tail fins & gondola cabin
  const finTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.32), mats.cyanNeon);
  finTop.position.set(5.4, 2.5, 0);
  const finBot = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 2.4), mats.slateSteel);
  finBot.position.set(0, -2.4, 0);

  // Crisp 128x48 pixel broadcast screen on front face (+Z)
  const screenMat = new THREE.MeshBasicMaterial({ map: textures.blimpScreen });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 3.1), screenMat);
  screen.position.set(0, 0, 2.36);

  // Soft magenta underside trim lights
  const trim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.24, 0.24), mats.magentaNeon);
  trim.position.set(0, -1.85, 2.35);

  g.add(hullMain, hullUpper, hullNoseL, hullNoseR, finTop, finBot, screen, trim);
  return g;
}

/**
 * Builds the 512x288 High-Craft Pixel Cyberpunk Night Sky & Two-Layer Megacity Panorama
 */
export function buildHorizonBackdrop(textures: ProceduralTextureBundle): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 32, -210);

  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyBackdrop,
    fog: false,
    depthWrite: false,
  });
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(288, 162), skyMat);
  g.add(skyPlane);

  return g;
}

/**
 * Builds composite pixel-textured voxel cyberpunk obstacle models (bottom-center grounded at y = 0)
 */
export function buildObstacleModel(kind: ObstacleKind, mats: SharedWorldMaterials): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'laser_low') {
    // Low Hurdle — Jump Over (Textured hazard pedestals + dual steady plasma rails)
    const halfW = 1.04;
    const baseGeo = new THREE.BoxGeometry(0.46, 0.26, 0.62);
    const postGeo = new THREE.BoxGeometry(0.3, 0.96, 0.38);

    const baseL = new THREE.Mesh(baseGeo, mats.hazardPlateMat);
    baseL.position.set(-halfW, 0.13, 0);
    const baseR = new THREE.Mesh(baseGeo, mats.hazardPlateMat);
    baseR.position.set(halfW, 0.13, 0);

    const postL = new THREE.Mesh(postGeo, mats.slateSteel);
    postL.position.set(-halfW, 0.6, 0);
    const postR = new THREE.Mesh(postGeo, mats.slateSteel);
    postR.position.set(halfW, 0.6, 0);

    const capGeo = new THREE.BoxGeometry(0.34, 0.14, 0.42);
    const capL = new THREE.Mesh(capGeo, mats.hazardAmber);
    capL.position.set(-halfW, 1.12, 0);
    const capR = new THREE.Mesh(capGeo, mats.hazardAmber);
    capR.position.set(halfW, 1.12, 0);

    // Blocky voxel laser energy bars (steady, non-blinding rose-magenta)
    const beamGeo = new THREE.BoxGeometry(halfW * 2, 0.13, 0.13);
    const beam1 = new THREE.Mesh(beamGeo, mats.laserMagenta);
    beam1.position.y = 0.42;
    const beam2 = new THREE.Mesh(beamGeo, mats.laserMagenta);
    beam2.position.y = 0.84;

    g.add(baseL, baseR, postL, postR, capL, capR, beam1, beam2);
  } else if (kind === 'gate_high') {
    // Overhead Cyber Gate — Slide Under (Crisp pixel "<< SLIDE >>" banner + hazard pillars)
    const halfW = 1.15;
    const pillarGeo = new THREE.BoxGeometry(0.32, 2.78, 0.46);
    const pillarL = new THREE.Mesh(pillarGeo, mats.darkIndigo);
    pillarL.position.set(-halfW, 1.39, 0);
    const pillarR = new THREE.Mesh(pillarGeo, mats.darkIndigo);
    pillarR.position.set(halfW, 1.39, 0);

    const footGeo = new THREE.BoxGeometry(0.44, 0.36, 0.56);
    const footL = new THREE.Mesh(footGeo, mats.hazardPlateMat);
    footL.position.set(-halfW, 0.18, 0);
    const footR = new THREE.Mesh(footGeo, mats.hazardPlateMat);
    footR.position.set(halfW, 0.18, 0);

    const beamBox = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2 + 0.36, 1.14, 0.56),
      mats.darkIndigo,
    );
    beamBox.position.set(0, 2.08, 0);

    // High-contrast pixel "<< SLIDE >>" banner mounted on player-facing front (+Z)
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 2 + 0.14, 0.86),
      mats.gateBannerMat,
    );
    banner.position.set(0, 2.08, 0.3);

    const lowerBar = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, 0.15, 0.6),
      mats.magentaNeon,
    );
    lowerBar.position.set(0, 1.46, 0);

    const upperTrim = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2 + 0.38, 0.14, 0.6),
      mats.cyanNeon,
    );
    upperTrim.position.set(0, 2.68, 0);

    g.add(pillarL, pillarR, footL, footR, beamBox, banner, lowerBar, upperTrim);
  } else if (kind === 'hover_block') {
    // Iconic Pink-Magenta Cyberpunk Pixel Sports Hover-Coupe (with custom pixel livery, quad headlights & taillights!)
    const lowerBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.16, 0.68, 3.65),
      mats.coupeMaterials,
    );
    lowerBody.position.set(0, 0.62, 0);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.6, 1.95), mats.darkIndigo);
    cabin.position.set(0, 1.24, -0.15);

    // Roof scoop & cyan neon roof rail
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.5), mats.slateSteel);
    roofTrim.position.set(0, 1.56, -0.18);

    // Sleek rear cyber spoiler wing
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.13, 0.44), mats.magentaNeon);
    spoiler.position.set(0, 1.44, -1.58);
    const strutGeo = new THREE.BoxGeometry(0.14, 0.46, 0.24);
    const strutL = new THREE.Mesh(strutGeo, mats.slateSteel);
    strutL.position.set(-0.76, 1.16, -1.58);
    const strutR = new THREE.Mesh(strutGeo, mats.slateSteel);
    strutR.position.set(0.76, 1.16, -1.58);

    // Glowing sloped cyan windshield facing player (+Z)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.44, 0.12), mats.cyanNeon);
    windshield.position.set(0, 1.22, 0.86);
    windshield.rotation.x = -0.28;

    // Side dark wheel wells / hover pods with glowing pixel wheel hubs
    const podGeo = new THREE.BoxGeometry(0.24, 0.46, 0.84);
    const hubGeo = new THREE.BoxGeometry(0.28, 0.22, 0.42);
    const wheelCoords: [number, number][] = [
      [-1.08, 1.05],
      [1.08, 1.05],
      [-1.08, -1.05],
      [1.08, -1.05],
    ];
    for (const [wx, wz] of wheelCoords) {
      const pod = new THREE.Mesh(podGeo, mats.darkIndigo);
      pod.position.set(wx, 0.42, wz);
      const hub = new THREE.Mesh(hubGeo, mats.cyanNeon);
      hub.position.set(wx, 0.42, wz);
      g.add(pod, hub);
    }

    // Subtle hover underglow strip
    const underGlow = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 2.75), mats.cyanNeon);
    underGlow.position.set(0, 0.22, 0);

    g.add(lowerBody, cabin, roofTrim, spoiler, strutL, strutR, windshield, underGlow);
  } else {
    // 'patrol_drone' — Pixel-Armored Security Hover-Drone
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.7, 0.98), mats.droneArmorMat);
    core.position.y = 1.25;

    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.66), mats.slateSteel);
    crown.position.y = 1.68;

    const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.08), mats.cyanNeon);
    antenna.position.set(0.22, 1.9, -0.1);

    const sensorEye = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.22, 0.14), mats.laserMagenta);
    sensorEye.position.set(0, 1.24, 0.52);

    const wingGeo = new THREE.BoxGeometry(0.56, 0.18, 0.56);
    const wingL = new THREE.Mesh(wingGeo, mats.droneArmorMat);
    wingL.position.set(-0.84, 1.32, 0);
    const wingR = new THREE.Mesh(wingGeo, mats.droneArmorMat);
    wingR.position.set(0.84, 1.32, 0);

    const thrustL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), mats.cyanNeon);
    thrustL.position.set(-0.84, 1.2, 0);
    const thrustR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), mats.cyanNeon);
    thrustR.position.set(0.84, 1.2, 0);

    const scanCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.8, 1.1, 6, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    scanCone.position.y = 0.62;

    g.add(core, crown, antenna, sensorEye, wingL, wingR, thrustL, thrustR, scanCone);
  }

  return g;
}

/**
 * Builds a blocky voxel Data Shard crystal + halo frame
 */
export function buildDataShardModel(mats: SharedWorldMaterials): THREE.Group {
  const g = new THREE.Group();
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mats.shardMat);
  crystal.scale.set(0.82, 1.22, 0.82);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 4, 8), mats.cyanNeon);
  ring.rotation.x = Math.PI / 3;

  g.add(crystal, ring);
  return g;
}

/**
 * Builds a voxel Power-Up Core (Shield or Magnet)
 */
export function buildPowerupModel(kind: PowerupKind, mats: SharedWorldMaterials): THREE.Group {
  const g = new THREE.Group();
  const coreMat = kind === 'shield' ? mats.cyanNeon : mats.amberNeon;
  const ringMat = kind === 'shield' ? mats.slateSteel : mats.magentaNeon;

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 8), ringMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 8), coreMat);
  ring2.rotation.y = Math.PI / 2;

  g.add(core, ring1, ring2);
  return g;
}
