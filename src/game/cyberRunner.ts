import * as THREE from 'three';
import { getSkinById, RunnerSkinMeta, SkinBackgear, SkinHeadgear } from './skins';

export interface RunnerAnimState {
  time: number;
  speed: number;
  y: number;
  vy: number;
  isGrounded: boolean;
  isSliding: boolean;
  slideProgress: number; // 0..1
  bankAngle: number;
  doubleJumpSpin: number; // 0..1
  overdrive: boolean;
  shieldActive: boolean;
  invulnActive: boolean;
  hitFlash: number; // 0..1
  beatPulse: number;
  isTitleIdle: boolean;
}

/**
 * Composite Voxel/Pixel Cyberpunk Street Runner (grounded at y = 0)
 * Supports dynamic pixel cyberpunk skins with distinct color palettes, 3D voxel headgear, and back accessories.
 */
export class CyberRunnerModel {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly leftShinPivot = new THREE.Group();
  private readonly rightShinPivot = new THREE.Group();

  private readonly thrusterGlowLeft: THREE.Mesh;
  private readonly thrusterGlowRight: THREE.Mesh;
  private readonly shieldMesh: THREE.Mesh;
  private readonly contactShadow: THREE.Mesh;

  private readonly chromeTrimMat: THREE.MeshStandardMaterial;
  private readonly neonAccentMat: THREE.MeshStandardMaterial;
  private readonly secondaryNeonMat: THREE.MeshStandardMaterial;
  private readonly visorMat: THREE.MeshStandardMaterial;
  private readonly thrusterMat: THREE.MeshBasicMaterial;
  private readonly jacketMat: THREE.MeshStandardMaterial;
  private readonly underSuitMat: THREE.MeshStandardMaterial;

  // Skin-specific 3D voxel accessory groups
  private readonly headgearGroups: Record<SkinHeadgear, THREE.Group>;
  private readonly backgearGroups: Record<SkinBackgear, THREE.Group>;
  private readonly animatedHalo: THREE.Group;
  private readonly animatedTail: THREE.Group;
  private readonly animatedCape: THREE.Group;
  private readonly animatedWings: THREE.Group;

  private readonly primarySkinColor = new THREE.Color('#22d3ee');
  private readonly amberColor = new THREE.Color('#f59e0b');
  private readonly hitColor = new THREE.Color('#f43f5e');
  private readonly tempColor = new THREE.Color();

  private runPhase = 0;

  constructor(
    contactShadowTexture: THREE.Texture,
    runnerJacketTexture?: THREE.Texture,
    runnerUndersuitTexture?: THREE.Texture,
  ) {
    // Grounded pixelated contact shadow
    const shadowGeo = new THREE.PlaneGeometry(1.5, 1.8);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.025;
    this.root.add(this.contactShadow);

    this.root.add(this.bodyPivot);

    // Crisp flat-shaded voxel cyberpunk street-tech materials with pixel weave & jacket seams
    this.underSuitMat = new THREE.MeshStandardMaterial({
      color: 0x0f1224,
      map: runnerUndersuitTexture ?? null,
      roughness: 0.82,
      metalness: 0.14,
      flatShading: true,
    });

    this.jacketMat = new THREE.MeshStandardMaterial({
      color: 0x1a2344,
      map: runnerJacketTexture ?? null,
      roughness: 0.54,
      metalness: 0.34,
      flatShading: true,
    });

    this.chromeTrimMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.32,
      metalness: 0.75,
      flatShading: true,
    });

    this.neonAccentMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 1.0,
      roughness: 0.3,
      metalness: 0.2,
      flatShading: true,
    });

    this.secondaryNeonMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xc026d3,
      emissiveIntensity: 0.92,
      roughness: 0.3,
      metalness: 0.2,
      flatShading: true,
    });

    this.visorMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.4,
      flatShading: true,
    });

    this.thrusterMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });

    // === 1. TORSO (Cyber Street Tech-Jacket + Neon Collar + Thruster Pack) ===
    this.torsoGroup.position.y = 1.12;
    this.bodyPivot.add(this.torsoGroup);

    const jacketTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.32), this.jacketMat);
    jacketTorso.position.set(0, 0.12, 0);
    this.torsoGroup.add(jacketTorso);

    // High-collar cyberpunk jacket rim (visible from chase cam)
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.34), this.neonAccentMat);
    collar.position.set(0, 0.4, 0.02);
    this.torsoGroup.add(collar);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.24), this.underSuitMat);
    waist.position.set(0, -0.16, 0);
    this.torsoGroup.add(waist);

    // Cyber shoulder pads
    const pauldronGeo = new THREE.BoxGeometry(0.2, 0.16, 0.32);
    const leftPauldron = new THREE.Mesh(pauldronGeo, this.jacketMat);
    leftPauldron.position.set(-0.34, 0.28, 0);
    const rightPauldron = new THREE.Mesh(pauldronGeo, this.jacketMat);
    rightPauldron.position.set(0.34, 0.28, 0);
    this.torsoGroup.add(leftPauldron, rightPauldron);

    // Core Dorsal Cyber Pack + Twin Thrusters (shared base)
    const packHousing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.18), this.underSuitMat);
    packHousing.position.set(0, 0.16, 0.21);
    this.torsoGroup.add(packHousing);

    const spineStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.05), this.secondaryNeonMat);
    spineStrip.position.set(0, 0.16, 0.31);
    this.torsoGroup.add(spineStrip);

    const nozzleGeo = new THREE.BoxGeometry(0.09, 0.12, 0.09);
    const nozzleL = new THREE.Mesh(nozzleGeo, this.chromeTrimMat);
    nozzleL.position.set(-0.1, -0.04, 0.22);
    const nozzleR = new THREE.Mesh(nozzleGeo, this.chromeTrimMat);
    nozzleR.position.set(0.1, -0.04, 0.22);
    this.torsoGroup.add(nozzleL, nozzleR);

    const plumeGeo = new THREE.BoxGeometry(0.08, 0.34, 0.08);
    plumeGeo.translate(0, -0.17, 0);
    this.thrusterGlowLeft = new THREE.Mesh(plumeGeo, this.thrusterMat);
    this.thrusterGlowLeft.position.set(-0.1, -0.08, 0.24);
    this.thrusterGlowLeft.rotation.x = 0.3;
    this.thrusterGlowRight = new THREE.Mesh(plumeGeo, this.thrusterMat);
    this.thrusterGlowRight.position.set(0.1, -0.08, 0.24);
    this.thrusterGlowRight.rotation.x = 0.3;
    this.torsoGroup.add(this.thrusterGlowLeft, this.thrusterGlowRight);

    // === 2. SKIN BACKGEAR VARIANTS ===
    const twinThrustersExtra = new THREE.Group();
    const ventL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), this.neonAccentMat);
    ventL.position.set(-0.19, 0.18, 0.22);
    const ventR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), this.neonAccentMat);
    ventR.position.set(0.19, 0.18, 0.22);
    twinThrustersExtra.add(ventL, ventR);
    this.torsoGroup.add(twinThrustersExtra);

    // Cyber Katana (diagonal glowing pixel blade scabbard across back)
    const cyberKatanaGroup = new THREE.Group();
    const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.08, 0.09), this.jacketMat);
    const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 0.11), this.neonAccentMat);
    const tsuba = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.14), this.chromeTrimMat);
    tsuba.position.set(0, 0.52, 0);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), this.secondaryNeonMat);
    hilt.position.set(0, 0.66, 0);
    cyberKatanaGroup.add(scabbard, bladeEdge, tsuba, hilt);
    cyberKatanaGroup.position.set(0.04, 0.22, 0.33);
    cyberKatanaGroup.rotation.z = -0.62;
    this.torsoGroup.add(cyberKatanaGroup);

    // Cyber Neko Tail (segmented glowing pixel tail swaying behind waist)
    this.animatedTail = new THREE.Group();
    this.animatedTail.position.set(0, -0.14, 0.22);
    const tailSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.26), this.underSuitMat);
    tailSeg1.position.set(0, -0.02, 0.14);
    const tailSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.26), this.jacketMat);
    tailSeg2.position.set(0, 0.06, 0.34);
    tailSeg2.rotation.x = 0.35;
    const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.18), this.neonAccentMat);
    tailTip.position.set(0, 0.18, 0.5);
    this.animatedTail.add(tailSeg1, tailSeg2, tailTip);
    this.torsoGroup.add(this.animatedTail);

    // Matrix Holo Cape (pixelated streaming data scarf/cape)
    this.animatedCape = new THREE.Group();
    this.animatedCape.position.set(0, 0.34, 0.26);
    const capeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.04), this.jacketMat);
    capeUpper.position.set(0, -0.22, 0.06);
    capeUpper.rotation.x = 0.22;
    const capeTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.05), this.neonAccentMat);
    capeTrimL.position.set(-0.24, -0.34, 0.11);
    capeTrimL.rotation.x = 0.24;
    const capeTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.05), this.neonAccentMat);
    capeTrimR.position.set(0.24, -0.34, 0.11);
    capeTrimR.rotation.x = 0.24;
    const capeMid = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.04), this.secondaryNeonMat);
    capeMid.position.set(0, -0.54, 0.16);
    capeMid.rotation.x = 0.3;
    this.animatedCape.add(capeUpper, capeTrimL, capeTrimR, capeMid);
    this.torsoGroup.add(this.animatedCape);

    // Valkyrie Photon Pixel Wings
    this.animatedWings = new THREE.Group();
    this.animatedWings.position.set(0, 0.24, 0.28);
    const buildWing = (side: -1 | 1) => {
      const wing = new THREE.Group();
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.08), this.chromeTrimMat);
      strut.position.set(side * 0.34, 0.12, 0.04);
      strut.rotation.z = side * 0.32;
      const feather1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.05), this.neonAccentMat);
      feather1.position.set(side * 0.46, 0.24, 0.06);
      feather1.rotation.z = side * 0.42;
      const feather2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.05), this.secondaryNeonMat);
      feather2.position.set(side * 0.4, 0.04, 0.06);
      feather2.rotation.z = side * 0.2;
      const feather3 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.05), this.neonAccentMat);
      feather3.position.set(side * 0.32, -0.12, 0.06);
      feather3.rotation.z = side * 0.04;
      wing.add(strut, feather1, feather2, feather3);
      return wing;
    };
    this.animatedWings.add(buildWing(-1), buildWing(1));
    this.torsoGroup.add(this.animatedWings);

    // Golden Overclock Floating Pixel Halo Ring
    this.animatedHalo = new THREE.Group();
    this.animatedHalo.position.set(0, 0.32, 0.34);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.06),
        i % 2 === 0 ? this.neonAccentMat : this.secondaryNeonMat,
      );
      seg.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0);
      this.animatedHalo.add(seg);
    }
    this.torsoGroup.add(this.animatedHalo);

    this.backgearGroups = {
      twin_thrusters: twinThrustersExtra,
      cyber_katana: cyberKatanaGroup,
      cyber_tail: this.animatedTail,
      holo_cape: this.animatedCape,
      wing_pack: this.animatedWings,
      halo_ring: this.animatedHalo,
    };

    // === 3. HEAD & PIXEL CYBER HELMET + HEADGEAR VARIANTS ===
    this.headGroup.position.set(0, 0.56, -0.02);
    this.torsoGroup.add(this.headGroup);

    const helmetShell = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.36), this.jacketMat);
    this.headGroup.add(helmetShell);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.2), this.visorMat);
    visor.position.set(0, 0.01, -0.1);
    this.headGroup.add(visor);

    // Headgear 1: Cyber Crest (Default)
    const crestGroup = new THREE.Group();
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.32), this.neonAccentMat);
    crest.position.set(0, 0.19, 0.02);
    const earFinGeo = new THREE.BoxGeometry(0.05, 0.16, 0.1);
    const earL = new THREE.Mesh(earFinGeo, this.neonAccentMat);
    earL.position.set(-0.19, 0.04, 0.04);
    const earR = new THREE.Mesh(earFinGeo, this.neonAccentMat);
    earR.position.set(0.19, 0.04, 0.04);
    crestGroup.add(crest, earL, earR);
    this.headGroup.add(crestGroup);

    // Headgear 2: Ronin Pixel Kasa (Wide stepped cyber samurai hat)
    const kasaGroup = new THREE.Group();
    const brimWide = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.86), this.jacketMat);
    brimWide.position.set(0, 0.14, 0);
    const brimGlow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.9), this.neonAccentMat);
    brimGlow.position.set(0, 0.12, 0);
    const kasaMid = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.56), this.underSuitMat);
    kasaMid.position.set(0, 0.2, 0);
    const kasaTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.28), this.neonAccentMat);
    kasaTop.position.set(0, 0.27, 0);
    kasaGroup.add(brimWide, brimGlow, kasaMid, kasaTop);
    this.headGroup.add(kasaGroup);

    // Headgear 3: Vapor Neko Pixel Cat Ears
    const nekoGroup = new THREE.Group();
    const buildEar = (side: -1 | 1) => {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.1), this.jacketMat);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.12), this.neonAccentMat);
      inner.position.set(0, -0.01, 0);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.08), this.secondaryNeonMat);
      tip.position.set(0, 0.11, 0);
      g.add(outer, inner, tip);
      g.position.set(side * 0.14, 0.24, 0.02);
      g.rotation.z = -side * 0.18;
      return g;
    };
    const headphoneBand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.12), this.chromeTrimMat);
    headphoneBand.position.set(0, 0.18, 0.02);
    nekoGroup.add(buildEar(-1), buildEar(1), headphoneBand);
    this.headGroup.add(nekoGroup);

    // Headgear 4: Matrix Hacker Hood Cowl
    const hoodGroup = new THREE.Group();
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.46), this.jacketMat);
    hoodTop.position.set(0, 0.19, 0.02);
    const hoodSideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.44), this.jacketMat);
    hoodSideL.position.set(-0.2, 0.0, 0.02);
    const hoodSideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.44), this.jacketMat);
    hoodSideR.position.set(0.2, 0.0, 0.02);
    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.1), this.underSuitMat);
    hoodBack.position.set(0, 0.0, 0.21);
    const hoodRim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.06), this.neonAccentMat);
    hoodRim.position.set(0, 0.17, -0.2);
    hoodGroup.add(hoodTop, hoodSideL, hoodSideR, hoodBack, hoodRim);
    this.headGroup.add(hoodGroup);

    // Headgear 5: Valkyrie Side Wings
    const valkHeadGroup = new THREE.Group();
    const vWingL1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.18), this.neonAccentMat);
    vWingL1.position.set(-0.22, 0.12, 0.06);
    vWingL1.rotation.z = 0.36;
    const vWingR1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.18), this.neonAccentMat);
    vWingR1.position.set(0.22, 0.12, 0.06);
    vWingR1.rotation.z = -0.36;
    const vTiara = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), this.secondaryNeonMat);
    vTiara.position.set(0, 0.19, -0.14);
    valkHeadGroup.add(vWingL1, vWingR1, vTiara);
    this.headGroup.add(valkHeadGroup);

    // Headgear 6: Golden Pixel Crown
    const crownGroup = new THREE.Group();
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), this.neonAccentMat);
    crownBase.position.set(0, 0.2, 0);
    const spikeGeo = new THREE.BoxGeometry(0.08, 0.12, 0.08);
    const spikeOffsets: [number, number][] = [
      [-0.14, -0.14],
      [0, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
    ];
    for (const [sx, sz] of spikeOffsets) {
      const sp = new THREE.Mesh(spikeGeo, this.neonAccentMat);
      sp.position.set(sx, 0.29, sz);
      crownGroup.add(sp);
    }
    const crownGem = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.06), this.secondaryNeonMat);
    crownGem.position.set(0, 0.21, -0.2);
    crownGroup.add(crownBase, crownGem);
    this.headGroup.add(crownGroup);

    this.headgearGroups = {
      cyber_crest: crestGroup,
      ronin_kasa: kasaGroup,
      neko_ears: nekoGroup,
      hood_cowl: hoodGroup,
      valkyrie_wings: valkHeadGroup,
      pixel_crown: crownGroup,
    };

    // === 4. ARTICULATED ARMS ===
    const upperArmGeo = new THREE.BoxGeometry(0.14, 0.34, 0.14);
    upperArmGeo.translate(0, -0.15, 0);
    const forearmGeo = new THREE.BoxGeometry(0.13, 0.32, 0.13);
    forearmGeo.translate(0, -0.14, 0);
    const wristGlowGeo = new THREE.BoxGeometry(0.145, 0.07, 0.145);

    this.leftArmPivot.position.set(-0.36, 0.25, 0);
    this.torsoGroup.add(this.leftArmPivot);
    this.leftArmPivot.add(new THREE.Mesh(upperArmGeo, this.jacketMat));
    this.leftForearmPivot.position.set(0, -0.32, 0);
    this.leftArmPivot.add(this.leftForearmPivot);
    const leftWrist = new THREE.Mesh(wristGlowGeo, this.neonAccentMat);
    leftWrist.position.set(0, -0.24, 0);
    this.leftForearmPivot.add(new THREE.Mesh(forearmGeo, this.underSuitMat), leftWrist);

    this.rightArmPivot.position.set(0.36, 0.25, 0);
    this.torsoGroup.add(this.rightArmPivot);
    this.rightArmPivot.add(new THREE.Mesh(upperArmGeo, this.jacketMat));
    this.rightForearmPivot.position.set(0, -0.32, 0);
    this.rightArmPivot.add(this.rightForearmPivot);
    const rightWrist = new THREE.Mesh(wristGlowGeo, this.neonAccentMat);
    rightWrist.position.set(0, -0.24, 0);
    this.rightForearmPivot.add(new THREE.Mesh(forearmGeo, this.underSuitMat), rightWrist);

    // === 5. ARTICULATED LEGS ===
    const thighGeo = new THREE.BoxGeometry(0.17, 0.44, 0.18);
    thighGeo.translate(0, -0.2, 0);
    const shinGeo = new THREE.BoxGeometry(0.15, 0.44, 0.16);
    shinGeo.translate(0, -0.21, 0);
    const bootGeo = new THREE.BoxGeometry(0.18, 0.14, 0.3);
    const soleGlowGeo = new THREE.BoxGeometry(0.19, 0.05, 0.31);

    const buildLeg = (hipPivot: THREE.Group, shinPivot: THREE.Group, sideX: number) => {
      hipPivot.position.set(sideX, -0.22, 0);
      this.torsoGroup.add(hipPivot);
      hipPivot.add(new THREE.Mesh(thighGeo, this.underSuitMat));

      shinPivot.position.set(0, -0.42, 0);
      hipPivot.add(shinPivot);
      const boot = new THREE.Mesh(bootGeo, this.jacketMat);
      boot.position.set(0, -0.44, -0.05);
      const sole = new THREE.Mesh(soleGlowGeo, this.secondaryNeonMat);
      sole.position.set(0, -0.49, -0.05);
      shinPivot.add(new THREE.Mesh(shinGeo, this.jacketMat), boot, sole);
    };

    buildLeg(this.leftLegPivot, this.leftShinPivot, -0.15);
    buildLeg(this.rightLegPivot, this.rightShinPivot, 0.15);

    // === 6. SOFT ENERGY SHIELD OCTAHEDRON ===
    const shieldGeo = new THREE.IcosahedronGeometry(1.2, 0);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldMesh.position.y = 1.05;
    this.shieldMesh.visible = false;
    this.bodyPivot.add(this.shieldMesh);

    // Initialize default skin
    this.applySkin(getSkinById('neon_runner'));
  }

  public applySkin(skin: RunnerSkinMeta): void {
    const p = skin.palette;
    this.jacketMat.color.set(p.jacketHex);
    this.underSuitMat.color.set(p.underSuitHex);
    this.chromeTrimMat.color.set(p.chromeHex);

    this.primarySkinColor.set(p.primaryNeonHex);
    this.neonAccentMat.color.copy(this.primarySkinColor);
    this.neonAccentMat.emissive.copy(this.primarySkinColor);

    this.secondaryNeonMat.color.set(p.secondaryNeonHex);
    this.secondaryNeonMat.emissive.set(p.secondaryNeonHex);

    this.visorMat.color.set(p.visorHex);
    this.visorMat.emissive.set(p.visorHex);

    this.thrusterMat.color.copy(this.primarySkinColor);

    (Object.keys(this.headgearGroups) as SkinHeadgear[]).forEach((key) => {
      this.headgearGroups[key].visible = key === skin.headgear;
    });
    (Object.keys(this.backgearGroups) as SkinBackgear[]).forEach((key) => {
      this.backgearGroups[key].visible = key === skin.backgear;
    });
  }

  public update(state: RunnerAnimState, dt: number): void {
    const strideRate = state.isTitleIdle ? 7.2 : 9.5 + state.speed * 0.2;
    this.runPhase += dt * strideRate;

    // Gentle, comfortable accent tinting (preserves active skin color, no harsh strobing)
    if (state.hitFlash > 0.05) {
      this.tempColor.copy(this.primarySkinColor).lerp(this.hitColor, state.hitFlash * 0.8);
    } else if (state.overdrive) {
      this.tempColor.copy(this.amberColor);
    } else {
      this.tempColor.copy(this.primarySkinColor);
    }
    this.neonAccentMat.color.copy(this.tempColor);
    this.neonAccentMat.emissive.copy(this.tempColor);
    this.neonAccentMat.emissiveIntensity = 0.92 + state.beatPulse * 0.14 + (state.overdrive ? 0.25 : 0);
    this.thrusterMat.color.copy(this.tempColor);

    // Subtle secondary animation for equipped skin back accessories
    if (this.animatedHalo.visible) {
      this.animatedHalo.rotation.z += dt * 1.4;
    }
    if (this.animatedTail.visible) {
      this.animatedTail.rotation.y = Math.sin(this.runPhase * 0.9) * 0.36;
      this.animatedTail.rotation.x = Math.cos(this.runPhase * 0.9) * 0.12;
    }
    if (this.animatedCape.visible) {
      this.animatedCape.rotation.x = 0.18 + Math.sin(state.time * 9) * 0.08 + (state.isGrounded ? 0.1 : 0.24);
    }
    if (this.animatedWings.visible) {
      const flap = Math.sin(state.time * 6.5) * 0.08;
      this.animatedWings.children[0].rotation.y = flap;
      this.animatedWings.children[1].rotation.y = -flap;
    }

    // Grounded Contact Shadow adjusts cleanly with jump height
    const shadowScale = Math.max(0.35, 1 - state.y * 0.16);
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.12,
      0.66 - state.y * 0.14,
    );

    this.bodyPivot.position.y = state.y;
    this.bodyPivot.rotation.z = state.bankAngle;

    if (state.doubleJumpSpin > 0 && state.doubleJumpSpin < 1) {
      this.bodyPivot.rotation.x = -state.doubleJumpSpin * Math.PI * 2;
    } else {
      this.bodyPivot.rotation.x = 0;
    }

    if (state.isSliding) {
      this.torsoGroup.position.y = THREE.MathUtils.damp(this.torsoGroup.position.y, 0.56, 18, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, -0.92, 18, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.65, 18, dt);

      this.leftLegPivot.rotation.x = 1.15;
      this.leftShinPivot.rotation.x = -0.25;
      this.rightLegPivot.rotation.x = 0.25;
      this.rightShinPivot.rotation.x = -1.35;

      this.leftArmPivot.rotation.x = 0.8;
      this.leftForearmPivot.rotation.x = 0.4;
      this.rightArmPivot.rotation.x = -0.6;
      this.rightForearmPivot.rotation.x = 0.5;
    } else if (!state.isGrounded) {
      this.torsoGroup.position.y = THREE.MathUtils.damp(this.torsoGroup.position.y, 1.12, 14, dt);
      const airPitch = THREE.MathUtils.clamp(-state.vy * 0.03 + 0.22, -0.25, 0.42);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, airPitch, 12, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, -airPitch * 0.6, 12, dt);

      this.leftLegPivot.rotation.x = 0.85;
      this.leftShinPivot.rotation.x = -1.25;
      this.rightLegPivot.rotation.x = -0.45;
      this.rightShinPivot.rotation.x = -0.65;

      this.leftArmPivot.rotation.x = -0.9;
      this.leftForearmPivot.rotation.x = 0.9;
      this.rightArmPivot.rotation.x = 0.7;
      this.rightForearmPivot.rotation.x = 0.85;
    } else {
      const s = Math.sin(this.runPhase);
      const c = Math.cos(this.runPhase);
      const bob = Math.abs(c) * 0.09;
      const forwardLean = state.overdrive ? 0.4 : 0.26;

      this.torsoGroup.position.y = THREE.MathUtils.damp(
        this.torsoGroup.position.y,
        1.08 + bob,
        20,
        dt,
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(
        this.torsoGroup.rotation.x,
        forwardLean,
        14,
        dt,
      );
      this.torsoGroup.rotation.y = s * 0.14;
      this.headGroup.rotation.x = THREE.MathUtils.damp(
        this.headGroup.rotation.x,
        -forwardLean * 0.7,
        14,
        dt,
      );

      this.leftLegPivot.rotation.x = s * 1.05;
      this.leftShinPivot.rotation.x = s > 0 ? -s * 0.45 - 0.15 : s * 1.15 - 0.15;
      this.rightLegPivot.rotation.x = -s * 1.05;
      this.rightShinPivot.rotation.x = -s > 0 ? s * 0.45 - 0.15 : -s * 1.15 - 0.15;

      this.leftArmPivot.rotation.x = -s * 0.95;
      this.leftForearmPivot.rotation.x = 1.05 + Math.max(0, -s) * 0.55;
      this.rightArmPivot.rotation.x = s * 0.95;
      this.rightForearmPivot.rotation.x = 1.05 + Math.max(0, s) * 0.55;
    }

    // Smooth, gentle thruster plume (no rapid strobe flicker)
    const thrustActive = !state.isGrounded || state.overdrive || state.isSliding;
    const basePlume = thrustActive ? 1.1 : 0.48 + state.beatPulse * 0.12;
    const gentleWave = 0.94 + Math.sin(state.time * 12) * 0.06;
    const scaleY = basePlume * gentleWave * (state.overdrive ? 1.5 : 1);
    this.thrusterGlowLeft.scale.set(1, scaleY, 1);
    this.thrusterGlowRight.scale.set(1, scaleY, 1);

    // Shield or post-hit grace visual (smooth wireframe aura instead of harsh blinking)
    this.shieldMesh.visible = state.shieldActive || state.overdrive || state.invulnActive;
    if (this.shieldMesh.visible) {
      this.shieldMesh.rotation.y += dt * 1.5;
      this.shieldMesh.rotation.x += dt * 0.7;
      const mat = this.shieldMesh.material as THREE.MeshBasicMaterial;
      mat.color.set(
        state.overdrive ? 0xf59e0b : state.shieldActive ? this.primarySkinColor.getHex() : 0xe879f9,
      );
      mat.opacity = state.invulnActive && !state.shieldActive && !state.overdrive ? 0.24 : 0.34;
    }
  }
}
