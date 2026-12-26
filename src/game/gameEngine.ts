import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CyberAudioEngine } from './audioEngine';
import { CyberRunnerModel } from './cyberRunner';
import { DailyMissionManager, MissionProgressEvent } from './dailyMissions';
import { getSkinById } from './skins';
import { createProceduralTextures, ProceduralTextureBundle } from './textures';
import {
  FeedbackPopup,
  GamePhase,
  HudSnapshot,
  ObstacleKind,
  PowerupKind,
  RunRewardSummary,
  SkinId,
  TrackId,
} from './types';
import {
  buildCyberBlimp,
  buildDataShardModel,
  buildHighwayDeck,
  buildHorizonBackdrop,
  buildObstacleModel,
  buildPowerupModel,
  buildSkyscraper,
  buildStreetLampPair,
  createSharedWorldMaterials,
  LANE_WIDTH,
  SharedWorldMaterials,
} from './worldBuilder';

const STORAGE_BEST_SCORE = 'neon_pulse_best_score_v1';
const STORAGE_BEST_DIST = 'neon_pulse_best_dist_v1';

interface ActiveObstacle {
  active: boolean;
  kind: ObstacleKind;
  mesh: THREE.Group;
  lane: number; // -1, 0, 1
  targetLane: number;
  x: number;
  z: number;
  halfW: number;
  halfZ: number;
  minY: number;
  maxY: number;
  nearMissed: boolean;
  droneSwitched: boolean;
  smashed: boolean;
  smashVx: number;
  smashVy: number;
  smashVz: number;
}

interface ActiveShard {
  active: boolean;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  phase: number;
}

interface ActivePowerup {
  active: boolean;
  kind: PowerupKind;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

const _dummyObj = new THREE.Object3D();
const _tempColor = new THREE.Color();
const _cyanBase = new THREE.Color(0x0891b2);
const _amberBase = new THREE.Color(0xd97706);

export class CyberGameEngine {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private readonly textures: ProceduralTextureBundle;
  private readonly mats: SharedWorldMaterials;
  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly runner: CyberRunnerModel;
  private readonly audio: CyberAudioEngine;
  private readonly missionManager: DailyMissionManager;

  // Environmental scrolling elements
  private readonly streetLamps: THREE.Group[] = [];
  private readonly skyscrapers: { mesh: THREE.Group; side: -1 | 1; xOffset: number }[] = [];
  private readonly cyberBlimp: THREE.Group;
  private readonly trafficMesh: THREE.InstancedMesh;
  private readonly trafficData: { x: number; y: number; z: number; speed: number; scaleZ: number }[] = [];
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainData: { x: number; y: number; z: number; speed: number }[] = [];

  // Pooled gameplay entities
  private readonly obstaclePool: ActiveObstacle[] = [];
  private readonly shardPool: ActiveShard[] = [];
  private readonly powerupPool: ActivePowerup[] = [];

  // Pooled GPU pixel spark particle system
  private readonly maxParticles = 200;
  private readonly particles: Particle[] = [];
  private readonly particlePositions: Float32Array;
  private readonly particleColors: Float32Array;
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particlePoints: THREE.Points;

  // Dynamic soft fill light around runner & active skin accent color
  private readonly runnerGlowLight: THREE.PointLight;
  private activeSkinSparkHex = 0x22d3ee;

  // Game state
  private phase: GamePhase = 'title';
  private score = 0;
  private bestScore = 0;
  private distance = 0;
  private bestDistance = 0;
  private isNewBest = false;
  private shards = 0;
  private combo = 1;
  private maxCombo = 1;
  private comboDecayTimer = 0;
  private speed = 30;
  private health = 3;
  private readonly maxHealth = 3;
  private invulnTimer = 0;
  private lastRunReward: RunRewardSummary | null = null;

  // Powerups & Overdrive
  private overdriveCharge = 0;
  private overdriveActive = false;
  private overdriveTimer = 0;
  private readonly overdriveDuration = 6.5;
  private shieldActive = false;
  private magnetTimer = 0;
  private readonly magnetDuration = 9.0;

  // Player kinematics
  private lane = 0; // -1, 0, 1
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private jumpsRemaining = 2;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isSliding = false;
  private slideTimer = 0;
  private readonly slideDuration = 0.62;
  private doubleJumpSpin = 0;
  private bankAngle = 0;

  // Feel & Comfort-Tuned Visual State
  private smoothBeat = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private damageFlash = 0;
  private hitFlash = 0;
  private popupCounter = 0;
  private activePopup: FeedbackPopup | null = null;
  private popupTimer = 0;

  // Spawner & mission batching
  private spawnDistanceAccum = 0;
  private missionDistAccum = 0;
  private waveCount = 0;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hudEmitAccum = 0;

  // Touch swipe tracking
  private pointerActive = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerConsumed = false;

  // Bound listeners
  private readonly boundResize: () => void;
  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundBlur: () => void;
  private readonly boundPointerDown: (e: PointerEvent) => void;
  private readonly boundPointerMove: (e: PointerEvent) => void;
  private readonly boundPointerUp: () => void;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.audio = new CyberAudioEngine();
    this.missionManager = new DailyMissionManager();

    try {
      this.bestScore = Number(localStorage.getItem(STORAGE_BEST_SCORE) || '0') || 0;
      this.bestDistance = Number(localStorage.getItem(STORAGE_BEST_DIST) || '0') || 0;
    } catch {
      this.bestScore = 0;
      this.bestDistance = 0;
    }

    // 1. Software WebGL detection from GPU renderer string (never userAgent)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Crisp Pixel-Art WebGL Renderer (antialias: false + pixelScale downsampling + CSS pixelated)
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = false;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const { pixelW, pixelH } = this.computePixelDimensions(width, height);
    this.renderer.setSize(pixelW, pixelH, false);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 3. Cozy Midnight-Indigo Pixel Cyberpunk Scene & Atmospheric Horizon Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x09071a);
    this.scene.fog = new THREE.FogExp2(0x130a2b, 0.0072);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // 4. Camera
    const isPortrait = height > width;
    this.camera = new THREE.PerspectiveCamera(isPortrait ? 68 : 60, width / height, 0.1, 320);
    this.camera.position.set(0, 4.4, 8.2);
    this.camera.lookAt(0, 1.5, -14);

    // 5. Ultra-Soft, Eye-Friendly GPU Bloom (Zero glare, high threshold 0.88, gentle strength 0.22)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(128, Math.floor(pixelW / 2)), Math.max(128, Math.floor(pixelH / 2))),
        0.22,
        0.32,
        0.88,
      );
      this.composer.addPass(this.bloomPass);
    }

    // 6. Calm, Balanced Cyberpunk Pixel Lighting Rig (No blown-out glare)
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x3b0764, 0.95);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0e7ff, 1.05);
    keyLight.position.set(10, 20, 16);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd946ef, 0.72);
    rimLight.position.set(-14, 9, -22);
    this.scene.add(rimLight);

    this.runnerGlowLight = new THREE.PointLight(0x22d3ee, 2.0, 9, 1.8);
    this.runnerGlowLight.position.set(0, 1.6, 1.2);
    this.scene.add(this.runnerGlowLight);

    // 7. Crisp Pixel-Art Textures & Shared Flat-Shaded Materials
    this.textures = createProceduralTextures();
    this.mats = createSharedWorldMaterials(this.textures);

    // 8. Build Pixel Boulevard, Horizon Skyline, Cozy Streetlamps, Skyscrapers & Floating Blimp
    const highway = buildHighwayDeck(this.textures, this.mats);
    this.roadMat = highway.roadMat;
    this.scene.add(highway.group);

    const backdrop = buildHorizonBackdrop(this.textures);
    this.scene.add(backdrop);

    // Floating Pixel Cyber Blimp drifting smoothly across the upper-right night sky
    this.cyberBlimp = buildCyberBlimp(this.textures, this.mats);
    this.cyberBlimp.position.set(22, 26, -110);
    this.scene.add(this.cyberBlimp);

    // Cozy violet cyberpunk streetlamp pairs spaced every 22m
    for (let i = 0; i < 10; i++) {
      const lampPair = buildStreetLampPair(this.mats);
      lampPair.position.z = -i * 22 + 8;
      this.streetLamps.push(lampPair);
      this.scene.add(lampPair);
    }

    // Left & Right Stepped Pixel Skyscrapers with Billboards
    for (let i = 0; i < 24; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const tower = buildSkyscraper(this.textures, this.mats, i, side);
      const xOffset = side * (12.2 + ((i * 2.5) % 8));
      const zPos = -Math.floor(i / 2) * 19 + 8;
      tower.position.set(xOffset, 0, zPos);
      this.skyscrapers.push({ mesh: tower, side, xOffset });
      this.scene.add(tower);
    }

    // 9. Distant Pixel Flying Traffic InstancedMesh
    const trafficCount = 38;
    const trafficGeo = new THREE.BoxGeometry(0.32, 0.2, 2.2);
    const trafficMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.trafficMesh = new THREE.InstancedMesh(trafficGeo, trafficMat, trafficCount);
    this.trafficMesh.frustumCulled = false;
    const trafficColors = [0x38bdf8, 0xf472b6, 0xc084fc, 0xfbbf24];
    for (let i = 0; i < trafficCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.trafficData.push({
        x: side * (10 + Math.random() * 26),
        y: 6 + Math.random() * 24,
        z: -Math.random() * 200,
        speed: (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 26),
        scaleZ: 0.7 + Math.random() * 1.4,
      });
      _tempColor.setHex(trafficColors[i % trafficColors.length]);
      this.trafficMesh.setColorAt(i, _tempColor);
    }
    if (this.trafficMesh.instanceColor) this.trafficMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.trafficMesh);

    // 10. Quiet Vertical Pixel Rain Drops (like Reference Image 1's cozy rain!)
    const rainCount = 72;
    const rainGeo = new THREE.BoxGeometry(0.04, 0.95, 0.04);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainData.push({
        x: (Math.random() - 0.5) * 26,
        y: 1 + Math.random() * 16,
        z: -Math.random() * 80 + 6,
        speed: 14 + Math.random() * 8,
      });
    }
    this.scene.add(this.rainMesh);

    // 11. Hero Voxel Cyber Runner (with pixel tech-jacket & cyber-weave textures + saved skin)
    this.runner = new CyberRunnerModel(
      this.textures.contactShadow,
      this.textures.runnerJacket,
      this.textures.runnerUndersuit,
    );
    const initialSkin = getSkinById(this.missionManager.getProfile().equippedSkin);
    this.runner.applySkin(initialSkin);
    this.activeSkinSparkHex = initialSkin.palette.sparkHex;
    this.scene.add(this.runner.root);

    // 12. Pooled Obstacles, Data Shards & Power-Ups
    const obstacleCounts: Record<ObstacleKind, number> = {
      laser_low: 8,
      gate_high: 7,
      hover_block: 10,
      patrol_drone: 5,
    };
    (Object.keys(obstacleCounts) as ObstacleKind[]).forEach((kind) => {
      for (let i = 0; i < obstacleCounts[kind]; i++) {
        const mesh = buildObstacleModel(kind, this.mats);
        mesh.visible = false;
        this.scene.add(mesh);
        this.obstaclePool.push({
          active: false,
          kind,
          mesh,
          lane: 0,
          targetLane: 0,
          x: 0,
          z: -200,
          halfW: kind === 'hover_block' ? 0.95 : 0.92,
          halfZ: kind === 'hover_block' ? 1.65 : 0.42,
          minY: kind === 'gate_high' ? 1.26 : 0,
          maxY: kind === 'laser_low' ? 1.05 : kind === 'gate_high' ? 2.75 : 2.1,
          nearMissed: false,
          droneSwitched: false,
          smashed: false,
          smashVx: 0,
          smashVy: 0,
          smashVz: 0,
        });
      }
    });

    for (let i = 0; i < 48; i++) {
      const mesh = buildDataShardModel(this.mats);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shardPool.push({ active: false, mesh, x: 0, y: 1, z: -200, phase: i * 0.5 });
    }

    (['shield', 'magnet'] as PowerupKind[]).forEach((kind) => {
      for (let i = 0; i < 3; i++) {
        const mesh = buildPowerupModel(kind, this.mats);
        mesh.visible = false;
        this.scene.add(mesh);
        this.powerupPool.push({ active: false, kind, mesh, x: 0, y: 1.2, z: -200 });
      }
    });

    // 13. Pooled Crisp Pixel Spark Particle System
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleColors = new Float32Array(this.maxParticles * 3);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 1,
        b: 1,
      });
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.34,
      map: this.textures.sparkSprite,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 14. Events
    this.boundResize = this.handleResize.bind(this);
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundBlur = this.handleWindowBlur.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      if (this.phase === 'playing') this.pauseGame();
    };
    this.boundContextRestored = () => {
      this.handleResize();
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('blur', this.boundBlur);
    const canvasEl = this.renderer.domElement;
    canvasEl.addEventListener('pointerdown', this.boundPointerDown);
    canvasEl.addEventListener('pointermove', this.boundPointerMove);
    canvasEl.addEventListener('pointerup', this.boundPointerUp);
    canvasEl.addEventListener('pointercancel', this.boundPointerUp);
    canvasEl.addEventListener('webglcontextlost', this.boundContextLost);
    canvasEl.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.emitHud();
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private computePixelDimensions(width: number, height: number): { pixelW: number; pixelH: number } {
    // Crisp 32-bit HD-2D pixel-art resolution: sharp pixelated edges while preserving fine billboard & vehicle pixel details
    const pixelScale = width < 520 ? 1.55 : 1.85;
    return {
      pixelW: Math.max(220, Math.floor(width / pixelScale)),
      pixelH: Math.max(220, Math.floor(height / pixelScale)),
    };
  }

  // ===================== PUBLIC UI ACTIONS =====================

  public startGame(): void {
    this.audio.unlock();
    this.audio.startMusic();
    this.audio.pauseMusic(false);

    this.phase = 'playing';
    this.score = 0;
    this.distance = 0;
    this.isNewBest = false;
    this.shards = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboDecayTimer = 0;
    this.speed = 32;
    this.health = this.maxHealth;
    this.invulnTimer = 0;
    this.lastRunReward = null;

    this.overdriveCharge = 0;
    this.overdriveActive = false;
    this.overdriveTimer = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;

    this.lane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.jumpsRemaining = 2;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.doubleJumpSpin = 0;
    this.bankAngle = 0;

    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.damageFlash = 0;
    this.hitFlash = 0;
    this.activePopup = null;
    this.popupTimer = 0;
    this.spawnDistanceAccum = 0;
    this.missionDistAccum = 0;
    this.waveCount = 0;

    for (const o of this.obstaclePool) {
      o.active = false;
      o.mesh.visible = false;
    }
    for (const s of this.shardPool) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const p of this.powerupPool) {
      p.active = false;
      p.mesh.visible = false;
    }

    this.spawnShardLine(0, -34, 5, 3.2, 1.05);
    this.spawnWave(-76);
    this.spawnWave(-112);

    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.audio.pauseMusic(true);
    this.missionManager.flushPersistence();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.audio.pauseMusic(false);
    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.audio.pauseMusic(true);
    this.missionManager.flushPersistence();
    this.lane = 0;
    this.isSliding = false;
    this.overdriveActive = false;
    this.emitHud();
  }

  public setTrack(trackId: TrackId): void {
    this.audio.unlock();
    this.audio.setTrack(trackId);
    if (this.phase === 'title') {
      this.audio.startMusic();
      this.audio.pauseMusic(false);
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  // ===================== DAILY MISSION ACTIONS =====================

  public claimMission(missionId: string): void {
    this.audio.unlock();
    const res = this.missionManager.claimMission(missionId);
    if (res.success) {
      this.audio.playRewardClaim(res.leveledUp);
      if (res.leveledUp) {
        this.showPopup(`等级提升至 LV.${this.missionManager.getProfile().level}!`, 'amber');
      }
      this.emitHud();
    }
  }

  public claimAllClearBonus(): void {
    this.audio.unlock();
    const res = this.missionManager.claimAllClearBonus();
    if (res.success) {
      this.audio.playRewardClaim(true);
      this.emitHud();
    }
  }

  public refreshDailyMissions(): { success: boolean; reason?: string } {
    this.audio.unlock();
    const res = this.missionManager.refreshUnclaimedMissions();
    if (res.success) {
      this.audio.playLaneSwitch();
      this.emitHud();
    }
    return res;
  }

  private pushMissionProgress(ev: MissionProgressEvent): void {
    const completed = this.missionManager.recordProgress(ev);
    if (completed.length > 0) {
      this.audio.playMissionComplete();
      this.showPopup(`每日任务达成 · ${completed[0].title}`, 'amber');
    }
  }

  // ===================== CHARACTER SKIN SHOP ACTIONS =====================

  public purchaseSkin(skinId: SkinId): { success: boolean; reason?: string } {
    this.audio.unlock();
    const res = this.missionManager.purchaseSkin(skinId);
    if (res.success && res.skin) {
      this.runner.applySkin(res.skin);
      this.activeSkinSparkHex = res.skin.palette.sparkHex;
      this.audio.playRewardClaim(true);
      this.spawnSparks(this.playerX, this.playerY + 1.1, 0, 22, res.skin.palette.sparkHex);
      this.emitHud();
    }
    return { success: res.success, reason: res.reason };
  }

  public equipSkin(skinId: SkinId): { success: boolean } {
    this.audio.unlock();
    const res = this.missionManager.equipSkin(skinId);
    if (res.success && res.skin) {
      this.runner.applySkin(res.skin);
      this.activeSkinSparkHex = res.skin.palette.sparkHex;
      this.audio.playPowerup();
      this.spawnSparks(this.playerX, this.playerY + 1.0, 0, 14, res.skin.palette.sparkHex);
      this.emitHud();
    }
    return { success: res.success };
  }

  public previewSkin(skinId: SkinId | null): void {
    const targetId = skinId ?? this.missionManager.getProfile().equippedSkin;
    const skin = getSkinById(targetId);
    this.runner.applySkin(skin);
    this.activeSkinSparkHex = skin.palette.sparkHex;
  }

  // ===================== PLAYER CONTROLS =====================

  public triggerMoveLeft(): void {
    if (this.phase !== 'playing') return;
    if (this.lane > -1) {
      this.lane--;
      this.audio.playLaneSwitch();
      this.spawnSparks(this.playerX, this.playerY + 0.5, 0.2, 5, this.activeSkinSparkHex);
    }
  }

  public triggerMoveRight(): void {
    if (this.phase !== 'playing') return;
    if (this.lane < 1) {
      this.lane++;
      this.audio.playLaneSwitch();
      this.spawnSparks(this.playerX, this.playerY + 0.5, 0.2, 5, this.activeSkinSparkHex);
    }
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.jumpBufferTimer = 0.14;
    this.tryExecuteJump();
  }

  public triggerSlide(): void {
    if (this.phase !== 'playing') return;
    if (!this.isGrounded) {
      this.playerVy = Math.min(this.playerVy, -26);
    }
    this.isSliding = true;
    this.slideTimer = this.slideDuration;
    this.audio.playSlide();
    this.spawnSparks(this.playerX, 0.2, 0.3, 8, 0xe879f9);
  }

  public triggerOverdrive(): void {
    if (this.phase !== 'playing') return;
    if (this.overdriveActive || this.overdriveCharge < 100) return;

    this.overdriveActive = true;
    this.overdriveCharge = 0;
    this.overdriveTimer = this.overdriveDuration;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
    this.audio.playOverdrive();
    this.showPopup('超频冲刺 · OVERDRIVE!', 'amber');
    this.spawnSparks(this.playerX, this.playerY + 1.0, 0, 24, 0xf59e0b);
    this.pushMissionProgress({ overdriveDelta: 1 });
    this.emitHud();
  }

  // ===================== INPUT HANDLERS =====================

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;

    if (this.phase === 'title') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }

    if (this.phase !== 'playing') return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        this.triggerMoveLeft();
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        this.triggerMoveRight();
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        e.preventDefault();
        this.triggerJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        e.preventDefault();
        this.triggerSlide();
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyE':
        e.preventDefault();
        this.triggerOverdrive();
        break;
    }
  }

  private handleWindowBlur(): void {
    this.pointerActive = false;
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.phase !== 'playing') return;
    this.pointerActive = true;
    this.pointerConsumed = false;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.pointerActive || this.pointerConsumed || this.phase !== 'playing') return;
    const dx = e.clientX - this.pointerStartX;
    const dy = e.clientY - this.pointerStartY;
    const threshold = 26;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    this.pointerConsumed = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) this.triggerMoveRight();
      else this.triggerMoveLeft();
    } else {
      if (dy < 0) this.triggerJump();
      else this.triggerSlide();
    }
  }

  private handlePointerUp(): void {
    this.pointerActive = false;
    this.pointerConsumed = false;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    const isPortrait = height > width;

    this.camera.aspect = width / height;
    if (this.phase === 'title') {
      this.camera.fov = isPortrait ? 66 : 58;
    }
    this.camera.updateProjectionMatrix();

    const { pixelW, pixelH } = this.computePixelDimensions(width, height);
    this.renderer.setSize(pixelW, pixelH, false);
    if (this.composer && this.bloomPass) {
      this.composer.setSize(pixelW, pixelH);
      this.bloomPass.resolution.set(
        Math.max(128, Math.floor(pixelW / 2)),
        Math.max(128, Math.floor(pixelH / 2)),
      );
    }
  }

  // ===================== SIMULATION LOOP =====================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) * 0.001;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsedTime += dt;
    const rawBeat = this.audio.updateVisualBeat(dt);
    // Low-pass smooth visual beat so lighting breathes gently — ZERO harsh strobing!
    this.smoothBeat = THREE.MathUtils.damp(this.smoothBeat, rawBeat, 5.5, dt);

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);
      } else {
        this.updatePlaying(dt, this.smoothBeat);
      }
    } else if (this.phase === 'title') {
      this.updateTitleShowcase(dt, this.smoothBeat);
    } else if (this.phase === 'gameover') {
      this.updateGameOverIdle(dt, this.smoothBeat);
    }

    this.updateGentleLighting(dt, this.smoothBeat);
    this.updateParticles(dt);

    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.045) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateTitleShowcase(dt: number, beatPulse: number): void {
    const cruiseSpeed = 14;
    this.scrollEnvironment(dt, cruiseSpeed);

    this.runner.root.position.set(0, 0, 0);
    this.runner.root.visible = true;
    this.runner.update(
      {
        time: this.elapsedTime,
        speed: cruiseSpeed,
        y: 0,
        vy: 0,
        isGrounded: true,
        isSliding: false,
        slideProgress: 0,
        bankAngle: Math.sin(this.elapsedTime * 0.7) * 0.04,
        doubleJumpSpin: 0,
        overdrive: false,
        shieldActive: false,
        invulnActive: false,
        hitFlash: 0,
        beatPulse,
        isTitleIdle: true,
      },
      dt,
    );

    const orbitAngle = Math.sin(this.elapsedTime * 0.3) * 0.38;
    const camX = Math.sin(orbitAngle) * 4.8;
    const camZ = 5.9 + Math.cos(orbitAngle) * 1.1;
    const camY = 2.6 + Math.sin(this.elapsedTime * 0.45) * 0.2;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 4, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, 4, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 4, dt);
    this.camera.lookAt(0, 1.55, -18);

    this.runnerGlowLight.position.set(0, 1.6, 1.2);
    this.runnerGlowLight.color.setHex(this.activeSkinSparkHex);
    this.audio.setIntensity(0.25, false);
  }

  private updateGameOverIdle(dt: number, beatPulse: number): void {
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.5);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      this.playerX + Math.sin(this.elapsedTime * 0.35) * 2.2,
      2.5,
      dt,
    );
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 4.7, 2.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 9.4, 2.5, dt);
    this.camera.lookAt(this.playerX, 1.2, -10);

    this.runner.root.visible = true;
    this.runner.update(
      {
        time: this.elapsedTime,
        speed: 0,
        y: this.playerY,
        vy: 0,
        isGrounded: true,
        isSliding: true,
        slideProgress: 1,
        bankAngle: 0,
        doubleJumpSpin: 0,
        overdrive: false,
        shieldActive: false,
        invulnActive: false,
        hitFlash: this.hitFlash,
        beatPulse,
        isTitleIdle: true,
      },
      dt,
    );
  }

  private updatePlaying(dt: number, beatPulse: number): void {
    // 1. Speed & Distance
    const baseTargetSpeed = Math.min(68, 32 + this.distance * 0.017);
    const effectiveSpeed = this.overdriveActive ? baseTargetSpeed * 1.36 : baseTargetSpeed;
    this.speed = THREE.MathUtils.damp(this.speed, effectiveSpeed, 5, dt);

    const intensity = THREE.MathUtils.clamp((this.speed - 30) / 38, 0.25, 1.0);
    this.audio.setIntensity(intensity, this.overdriveActive);

    const stepDist = this.speed * dt;
    this.distance += stepDist;
    const scoreMult = this.combo * (this.overdriveActive ? 2 : 1);
    this.score += stepDist * 2.5 * scoreMult;

    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      this.isNewBest = true;
    }
    if (this.distance > this.bestDistance) {
      this.bestDistance = Math.floor(this.distance);
    }

    // Batch distance updates into DailyMissionManager every ~2 meters
    this.missionDistAccum += stepDist;
    if (this.missionDistAccum >= 2) {
      const wholeMeters = Math.floor(this.missionDistAccum);
      this.missionDistAccum -= wholeMeters;
      this.pushMissionProgress({
        distanceDelta: wholeMeters,
        currentRunDistance: Math.floor(this.distance),
      });
    }

    // 2. Timers
    if (this.combo > 1) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) {
        this.combo = 1;
      }
    }

    if (this.overdriveActive) {
      this.overdriveTimer -= dt;
      if (this.overdriveTimer <= 0) {
        this.overdriveActive = false;
        this.invulnTimer = 1.1;
      }
    }

    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.popupTimer > 0) {
      this.popupTimer -= dt;
      if (this.popupTimer <= 0) this.activePopup = null;
    }

    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);

    // 3. Player Kinematics
    const targetX = this.lane * LANE_WIDTH;
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 16, dt);
    const lateralVel = (this.playerX - prevX) / dt;
    this.bankAngle = THREE.MathUtils.damp(
      this.bankAngle,
      THREE.MathUtils.clamp(-lateralVel * 0.028, -0.34, 0.34),
      14,
      dt,
    );

    if (this.isGrounded) {
      this.coyoteTimer = 0.09;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.isGrounded) {
        this.tryExecuteJump();
      }
    }

    if (!this.isGrounded) {
      const gravity = -52;
      this.playerVy += gravity * dt;
      this.playerY += this.playerVy * dt;

      if (this.doubleJumpSpin > 0) {
        this.doubleJumpSpin = Math.min(1, this.doubleJumpSpin + dt * 2.6);
      }

      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
        this.jumpsRemaining = 2;
        this.doubleJumpSpin = 0;
        this.spawnSparks(this.playerX, 0.08, 0, 6, 0x38bdf8);
      }
    }

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (Math.random() < 0.5 && this.isGrounded) {
        this.spawnSparks(this.playerX + (Math.random() - 0.5) * 0.4, 0.08, 0.35, 1, 0xe879f9);
      }
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    if (this.overdriveActive && Math.random() < 0.55) {
      this.spawnSparks(this.playerX + (Math.random() - 0.5) * 0.5, this.playerY + 0.8, 0.5, 1, 0xf59e0b);
    }

    // Hero Runner Update (Smooth invuln wireframe aura — NO harsh strobing visibility blink!)
    this.runner.root.position.set(this.playerX, 0, 0);
    this.runner.root.visible = true;
    this.runner.update(
      {
        time: this.elapsedTime,
        speed: this.speed,
        y: this.playerY,
        vy: this.playerVy,
        isGrounded: this.isGrounded,
        isSliding: this.isSliding,
        slideProgress: this.isSliding ? 1 - this.slideTimer / this.slideDuration : 0,
        bankAngle: this.bankAngle,
        doubleJumpSpin: this.doubleJumpSpin,
        overdrive: this.overdriveActive,
        shieldActive: this.shieldActive,
        invulnActive: this.invulnTimer > 0,
        hitFlash: this.hitFlash,
        beatPulse,
        isTitleIdle: false,
      },
      dt,
    );

    this.runnerGlowLight.position.set(this.playerX, this.playerY + 1.5, 1.0);
    this.runnerGlowLight.color.setHex(
      this.overdriveActive ? 0xf59e0b : this.hitFlash > 0.2 ? 0xf43f5e : this.activeSkinSparkHex,
    );

    // 4. World Scroll & Wave Spawning
    this.scrollEnvironment(dt, this.speed);

    const waveGap = Math.max(24, 38 - this.speed * 0.19);
    this.spawnDistanceAccum += stepDist;
    if (this.spawnDistanceAccum >= waveGap) {
      this.spawnDistanceAccum = 0;
      this.spawnWave(-142);
    }

    // 5. Entities & Collisions
    this.updateObstacles(dt, stepDist);
    this.updateShards(dt, stepDist);
    this.updatePowerups(dt, stepDist);

    // 6. Chase Camera
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    const baseFov = height > width ? 68 : 60;
    const speedFovBoost = ((this.speed - 32) / 36) * 10 + (this.overdriveActive ? 6 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, baseFov + speedFovBoost, 5, dt);
    this.camera.updateProjectionMatrix();

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.72;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.52;
    const targetCamX = this.playerX * 0.62;
    const targetCamY = 4.25 + this.playerY * 0.42 - (this.isSliding ? 0.55 : 0);
    const targetCamZ = this.overdriveActive ? 7.4 : 8.1;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 10, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 10, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 6, dt);
    this.camera.lookAt(this.playerX * 0.35, 1.55 + this.playerY * 0.2, -18);
    this.camera.rotation.z = THREE.MathUtils.damp(this.camera.rotation.z, this.bankAngle * 0.2, 10, dt);
  }

  private tryExecuteJump(): void {
    const canFirstJump = this.isGrounded || this.coyoteTimer > 0;
    if (canFirstJump && this.jumpsRemaining >= 2) {
      this.isGrounded = false;
      this.isSliding = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpsRemaining = 1;
      this.playerVy = 18.2;
      this.audio.playJump(false);
      this.spawnSparks(this.playerX, 0.1, 0, 8, 0x22d3ee);
    } else if (!this.isGrounded && this.jumpsRemaining === 1) {
      this.jumpsRemaining = 0;
      this.isSliding = false;
      this.jumpBufferTimer = 0;
      this.playerVy = 16.5;
      this.doubleJumpSpin = 0.01;
      this.audio.playJump(true);
      this.spawnSparks(this.playerX, this.playerY + 0.4, 0, 12, 0xf59e0b);
    }
  }

  private scrollEnvironment(dt: number, moveSpeed: number): void {
    const uvSpeed = moveSpeed * 0.08;
    this.textures.roadAlbedo.offset.y += uvSpeed * dt;
    this.textures.roadEmissive.offset.y += uvSpeed * dt;

    // Streetlamps loop
    for (const lamp of this.streetLamps) {
      lamp.position.z += moveSpeed * dt;
      if (lamp.position.z > 20) {
        lamp.position.z -= 10 * 22;
      }
    }

    // Skyscrapers loop
    for (const s of this.skyscrapers) {
      s.mesh.position.z += moveSpeed * dt * 0.85;
      if (s.mesh.position.z > 30) {
        s.mesh.position.z -= 12 * 19;
      }
    }

    // Slowly drifting Cyber Blimp across the distant night sky
    this.cyberBlimp.position.x -= dt * 2.2;
    this.cyberBlimp.position.y = 26 + Math.sin(this.elapsedTime * 0.6) * 1.1;
    if (this.cyberBlimp.position.x < -55) {
      this.cyberBlimp.position.x = 58;
    }

    // Distant flying cyber traffic
    for (let i = 0; i < this.trafficData.length; i++) {
      const t = this.trafficData[i];
      t.z += (t.speed + moveSpeed * 0.5) * dt;
      if (t.z > 32) t.z = -200;
      if (t.z < -210) t.z = 26;
      _dummyObj.position.set(t.x, t.y, t.z);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.scale.set(1, 1, t.scaleZ);
      _dummyObj.updateMatrix();
      this.trafficMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.trafficMesh.instanceMatrix.needsUpdate = true;

    // Gentle vertical pixel rain drops (Reference Image 1 rainy night mood)
    for (let i = 0; i < this.rainData.length; i++) {
      const r = this.rainData[i];
      r.y -= r.speed * dt;
      r.z += moveSpeed * 0.35 * dt;
      if (r.y < 0.2 || r.z > 12) {
        r.y = 12 + Math.random() * 8;
        r.z = -Math.random() * 75;
        r.x = (Math.random() - 0.5) * 26;
      }
      _dummyObj.position.set(r.x, r.y, r.z);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      this.rainMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Comfort-calibrated, non-strobing subtle breathing illumination.
   * Keeps the world richly atmospheric and completely gentle on the eyes!
   */
  private updateGentleLighting(dt: number, smoothBeat: number): void {
    const gentleBreath = smoothBeat * 0.14;
    this.roadMat.emissiveIntensity = 0.68 + gentleBreath + (this.overdriveActive ? 0.14 : 0);
    this.mats.gantryBarMat.emissiveIntensity = 0.8 + smoothBeat * 0.18;

    // Smoothly shift streetlamp/accent tint only during Overdrive — NEVER strobe per beat!
    const targetEmissive = this.overdriveActive ? _amberBase : _cyanBase;
    this.mats.gantryBarMat.emissive.lerp(targetEmissive, Math.min(1, dt * 4));

    this.mats.cyanNeon.emissiveIntensity = 0.92 + gentleBreath;
    this.mats.magentaNeon.emissiveIntensity = 0.92 + gentleBreath;

    if (this.bloomPass) {
      this.bloomPass.strength = 0.2 + smoothBeat * 0.05 + (this.overdriveActive ? 0.06 : 0);
    }
  }

  // ===================== PATTERN-BASED FAIR SPAWNER =====================

  private spawnWave(zPos: number): void {
    this.waveCount++;
    const lanes = [-1, 0, 1];
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = lanes[i];
      lanes[i] = lanes[j];
      lanes[j] = tmp;
    }

    const difficulty = Math.min(1, this.distance / 1400);
    const roll = Math.random();

    if (roll < 0.24) {
      this.spawnObstacle('hover_block', lanes[0], zPos);
      this.spawnObstacle('hover_block', lanes[1], zPos);
      this.spawnShardLine(lanes[2], zPos + 4, 4, 3.0, 1.05);
    } else if (roll < 0.48) {
      const jumpLane = lanes[0];
      this.spawnObstacle('laser_low', -1, zPos);
      this.spawnObstacle('laser_low', 0, zPos);
      this.spawnObstacle('laser_low', 1, zPos);
      this.spawnShardArc(jumpLane, zPos, 5);
    } else if (roll < 0.72) {
      const slideLane = lanes[0];
      this.spawnObstacle('gate_high', slideLane, zPos);
      this.spawnObstacle('hover_block', lanes[1], zPos);
      if (difficulty > 0.2) {
        this.spawnObstacle('laser_low', lanes[2], zPos);
      }
      this.spawnShardLine(slideLane, zPos + 4.5, 4, 2.8, 0.52);
    } else if (roll < 0.88 && difficulty > 0.14) {
      const droneLane = lanes[0];
      this.spawnObstacle('patrol_drone', droneLane, zPos);
      this.spawnObstacle('laser_low', lanes[1], zPos - 4);
      this.spawnShardLine(lanes[2], zPos + 2, 4, 3.0, 1.05);
    } else {
      this.spawnObstacle('hover_block', lanes[0], zPos + 6);
      this.spawnObstacle('gate_high', lanes[1], zPos - 4);
      this.spawnObstacle('laser_low', lanes[2], zPos - 12);
      this.spawnShardLine(lanes[1], zPos - 1, 4, 2.6, 0.55);
    }

    if (this.waveCount % 6 === 0) {
      const kind: PowerupKind = Math.random() < 0.55 ? 'shield' : 'magnet';
      this.spawnPowerup(kind, lanes[2], zPos - 10);
    }
  }

  private spawnObstacle(kind: ObstacleKind, lane: number, zPos: number): void {
    const item = this.obstaclePool.find((o) => !o.active && o.kind === kind);
    if (!item) return;

    item.active = true;
    item.lane = lane;
    item.targetLane = lane;
    item.x = lane * LANE_WIDTH;
    item.z = zPos;
    item.nearMissed = false;
    item.droneSwitched = false;
    item.smashed = false;
    item.smashVx = 0;
    item.smashVy = 0;
    item.smashVz = 0;

    item.mesh.position.set(item.x, 0, item.z);
    item.mesh.rotation.set(0, 0, 0);
    item.mesh.visible = true;
  }

  private spawnShardLine(lane: number, startZ: number, count: number, spacing: number, y: number): void {
    for (let i = 0; i < count; i++) {
      const shard = this.shardPool.find((s) => !s.active);
      if (!shard) return;
      shard.active = true;
      shard.x = lane * LANE_WIDTH;
      shard.y = y;
      shard.z = startZ - i * spacing;
      shard.mesh.position.set(shard.x, shard.y, shard.z);
      shard.mesh.visible = true;
    }
  }

  private spawnShardArc(lane: number, centerZ: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const shard = this.shardPool.find((s) => !s.active);
      if (!shard) return;
      const t = (i / (count - 1)) * 2 - 1;
      shard.active = true;
      shard.x = lane * LANE_WIDTH;
      shard.y = 1.0 + (1 - t * t) * 1.9;
      shard.z = centerZ + t * 5.2;
      shard.mesh.position.set(shard.x, shard.y, shard.z);
      shard.mesh.visible = true;
    }
  }

  private spawnPowerup(kind: PowerupKind, lane: number, zPos: number): void {
    const p = this.powerupPool.find((item) => !item.active && item.kind === kind);
    if (!p) return;
    p.active = true;
    p.x = lane * LANE_WIDTH;
    p.y = 1.3;
    p.z = zPos;
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.visible = true;
  }

  // ===================== COLLISION & ENTITY UPDATES =====================

  private updateObstacles(dt: number, stepDist: number): void {
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + (this.isSliding ? 0.92 : 1.76);
    const playerHalfW = 0.42;
    const playerHalfZ = 0.4;

    for (const o of this.obstaclePool) {
      if (!o.active) continue;

      if (o.smashed) {
        o.mesh.position.x += o.smashVx * dt;
        o.mesh.position.y += o.smashVy * dt;
        o.mesh.position.z += o.smashVz * dt;
        o.smashVy -= 28 * dt;
        o.mesh.rotation.x += dt * 6;
        o.mesh.rotation.z += dt * 5;
        if (o.mesh.position.y < -6 || o.mesh.position.z > 24) {
          o.active = false;
          o.mesh.visible = false;
        }
        continue;
      }

      o.z += stepDist;

      if (o.kind === 'patrol_drone') {
        if (!o.droneSwitched && o.z > -48 && o.z < -26) {
          o.droneSwitched = true;
          const options = [-1, 0, 1].filter((l) => l !== o.lane);
          o.targetLane = options[Math.floor(Math.random() * options.length)];
        }
        const targetX = o.targetLane * LANE_WIDTH;
        const prevX = o.x;
        o.x = THREE.MathUtils.damp(o.x, targetX, 4.8, dt);
        o.mesh.rotation.z = THREE.MathUtils.clamp(-(o.x - prevX) * 2.2, -0.35, 0.35);
        o.mesh.position.y = Math.sin(this.elapsedTime * 5 + o.z) * 0.12;
      } else {
        o.mesh.position.y = 0;
      }

      o.mesh.position.x = o.x;
      o.mesh.position.z = o.z;

      if (o.z > 14) {
        o.active = false;
        o.mesh.visible = false;
        continue;
      }

      const zOverlap = Math.abs(o.z) < o.halfZ + playerHalfZ;
      const xOverlap = Math.abs(this.playerX - o.x) < o.halfW + playerHalfW;
      const yOverlap = playerMaxY > o.minY && playerMinY < o.maxY;

      if (zOverlap && xOverlap && yOverlap) {
        this.handleObstacleImpact(o);
      } else if (!o.nearMissed && o.z > 0.65 && o.z < 3.4) {
        const closeLateral = Math.abs(this.playerX - o.x) < o.halfW + LANE_WIDTH * 0.68;
        const closeVertical = xOverlap && !yOverlap;
        if (closeLateral || closeVertical) {
          o.nearMissed = true;
          this.registerNearMiss();
        }
      }
    }
  }

  private handleObstacleImpact(o: ActiveObstacle): void {
    if (this.overdriveActive) {
      o.smashed = true;
      o.smashVx = (o.x >= this.playerX ? 1 : -1) * (12 + Math.random() * 8);
      o.smashVy = 12 + Math.random() * 6;
      o.smashVz = -18;
      this.score += 180 * this.combo;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
      this.audio.playHit(true);
      this.spawnSparks(o.x, 1.1, o.z, 18, 0xf59e0b);
      this.showPopup('冲撞粉碎 +180', 'amber');
      this.pushMissionProgress({ smashDelta: 1 });
      return;
    }

    if (this.invulnTimer > 0) return;

    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnTimer = 1.4;
      this.hitstopTimer = 0.045;
      this.shakeIntensity = 0.45;
      o.smashed = true;
      o.smashVx = (Math.random() - 0.5) * 14;
      o.smashVy = 11;
      o.smashVz = -14;
      this.audio.playHit(true);
      this.spawnSparks(this.playerX, this.playerY + 1.1, 0, 20, 0x22d3ee);
      this.showPopup('护盾抵挡!', 'cyan');
      this.emitHud();
      return;
    }

    this.health--;
    this.combo = 1;
    this.hitstopTimer = 0.055;
    this.shakeIntensity = 0.65;
    this.damageFlash = 0.8;
    this.hitFlash = 0.9;
    this.audio.playHit(false);
    this.spawnSparks(this.playerX, this.playerY + 1.0, 0, 24, 0xf43f5e);

    o.smashed = true;
    o.smashVx = (Math.random() - 0.5) * 10;
    o.smashVy = 8;
    o.smashVz = -10;

    if (this.health <= 0) {
      this.triggerGameOver();
    } else {
      this.invulnTimer = 1.85;
      this.speed = Math.max(30, this.speed * 0.82);
      this.showPopup('装甲受损!', 'red');
      this.emitHud();
    }
  }

  private registerNearMiss(): void {
    this.combo = Math.min(8, this.combo + 1);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboDecayTimer = 4.8;
    const bonus = 60 * this.combo;
    this.score += bonus;
    this.addOverdriveCharge(10);
    this.audio.playNearMiss();
    this.spawnSparks(this.playerX, this.playerY + 0.9, 0.2, 8, 0x22d3ee);
    this.showPopup(`擦身闪避 +${bonus}`, 'cyan');
    this.pushMissionProgress({ nearMissDelta: 1, combo: this.combo });
  }

  private updateShards(dt: number, stepDist: number): void {
    const magnetOn = this.magnetTimer > 0 || this.overdriveActive;

    for (const s of this.shardPool) {
      if (!s.active) continue;
      s.z += stepDist;

      if (magnetOn && s.z > -18 && s.z < 3) {
        s.x = THREE.MathUtils.damp(s.x, this.playerX, 11, dt);
        s.y = THREE.MathUtils.damp(s.y, this.playerY + 1.0, 11, dt);
      }

      const bobY = s.y + Math.sin(this.elapsedTime * 4.8 + s.phase) * 0.14;
      s.mesh.position.set(s.x, bobY, s.z);
      s.mesh.rotation.y += dt * 3.0;

      if (s.z > 10) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      const dx = s.x - this.playerX;
      const dy = bobY - (this.playerY + (this.isSliding ? 0.55 : 1.05));
      const dz = s.z;
      if (dx * dx + dy * dy + dz * dz < 1.55) {
        s.active = false;
        s.mesh.visible = false;
        this.shards++;
        this.comboDecayTimer = 4.5;
        if (this.shards % 6 === 0) {
          this.combo = Math.min(8, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
        }
        this.score += 25 * this.combo * (this.overdriveActive ? 2 : 1);
        this.addOverdriveCharge(4.5);
        this.audio.playShardPickup(this.combo);
        this.spawnSparks(s.x, bobY, 0, 6, 0x38bdf8);
        this.pushMissionProgress({ shardsDelta: 1, combo: this.combo });
      }
    }
  }

  private updatePowerups(dt: number, stepDist: number): void {
    for (const p of this.powerupPool) {
      if (!p.active) continue;
      p.z += stepDist;
      const bobY = p.y + Math.sin(this.elapsedTime * 4.2) * 0.2;
      p.mesh.position.set(p.x, bobY, p.z);
      p.mesh.rotation.y += dt * 2.2;
      p.mesh.rotation.x += dt * 1.2;

      if (p.z > 10) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const dx = p.x - this.playerX;
      const dy = bobY - (this.playerY + 1.0);
      const dz = p.z;
      if (dx * dx + dy * dy + dz * dz < 1.95) {
        p.active = false;
        p.mesh.visible = false;
        this.audio.playPowerup();
        if (p.kind === 'shield') {
          this.shieldActive = true;
          this.showPopup('能量护盾已激活', 'cyan');
          this.spawnSparks(p.x, bobY, 0, 14, 0x22d3ee);
        } else {
          this.magnetTimer = this.magnetDuration;
          this.showPopup('磁力吸附已激活', 'pink');
          this.spawnSparks(p.x, bobY, 0, 14, 0xf59e0b);
        }
        this.addOverdriveCharge(15);
        this.pushMissionProgress({ powerupDelta: 1 });
      }
    }
  }

  private addOverdriveCharge(amount: number): void {
    if (this.overdriveActive) return;
    const prev = this.overdriveCharge;
    this.overdriveCharge = Math.min(100, this.overdriveCharge + amount);
    if (prev < 100 && this.overdriveCharge >= 100) {
      this.showPopup('超频能量就绪!', 'amber');
    }
  }

  private showPopup(text: string, tone: FeedbackPopup['tone']): void {
    this.popupCounter++;
    this.activePopup = { id: this.popupCounter, text, tone };
    this.popupTimer = 1.4;
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.audio.pauseMusic(true);

    // Flush final fractional distance into missions
    if (this.missionDistAccum > 0) {
      this.missionManager.recordProgress({
        distanceDelta: Math.round(this.missionDistAccum),
        currentRunDistance: Math.floor(this.distance),
      });
      this.missionDistAccum = 0;
    }

    // Grant end-of-run base currency & XP
    this.lastRunReward = this.missionManager.grantRunCompletionRewards(
      Math.floor(this.distance),
      this.shards,
    );
    this.missionManager.flushPersistence();

    try {
      localStorage.setItem(STORAGE_BEST_SCORE, String(Math.floor(this.bestScore)));
      localStorage.setItem(STORAGE_BEST_DIST, String(Math.floor(this.bestDistance)));
    } catch {
      // Ignore storage quota errors
    }
    this.emitHud();
  }

  // ===================== POOLED PIXEL PARTICLES =====================

  private spawnSparks(x: number, y: number, z: number, count: number, hexColor: number): void {
    _tempColor.setHex(hexColor);
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.35;
        p.y = y + (Math.random() - 0.5) * 0.3;
        p.z = z + (Math.random() - 0.5) * 0.3;
        p.vx = (Math.random() - 0.5) * 8.5;
        p.vy = 2.0 + Math.random() * 6.5;
        p.vz = (Math.random() - 0.3) * 7.5;
        p.maxLife = 0.25 + Math.random() * 0.32;
        p.life = p.maxLife;
        p.r = _tempColor.r;
        p.g = _tempColor.g;
        p.b = _tempColor.b;
        spawned++;
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      const idx = i * 3;
      if (!p.active) {
        this.particlePositions[idx + 1] = -999;
        continue;
      }
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.particlePositions[idx + 1] = -999;
        continue;
      }

      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const fade = p.life / p.maxLife;
      this.particlePositions[idx] = p.x;
      this.particlePositions[idx + 1] = p.y;
      this.particlePositions[idx + 2] = p.z;
      this.particleColors[idx] = p.r * fade;
      this.particleColors[idx + 1] = p.g * fade;
      this.particleColors[idx + 2] = p.b * fade;
    }

    if (anyActive) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }
  }

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      bestScore: Math.floor(this.bestScore),
      distance: Math.floor(this.distance),
      bestDistance: Math.floor(this.bestDistance),
      shards: this.shards,
      combo: this.combo,
      maxCombo: this.maxCombo,
      speedKmh: Math.round(this.speed * 3.6),
      health: this.health,
      maxHealth: this.maxHealth,
      overdriveCharge: Math.floor(this.overdriveCharge),
      overdriveActive: this.overdriveActive,
      overdriveRemaining: this.overdriveActive ? Math.max(0, this.overdriveTimer / this.overdriveDuration) : 0,
      shieldActive: this.shieldActive,
      magnetRemaining: Math.max(0, this.magnetTimer / this.magnetDuration),
      beatEnergy: this.smoothBeat,
      muted: this.audio.isMuted(),
      trackId: this.audio.getTrack(),
      popup: this.activePopup,
      damageFlash: this.damageFlash,
      isNewBest: this.isNewBest,
      profile: this.missionManager.getProfile(),
      dailyMissions: this.missionManager.getState(),
      lastRunReward: this.lastRunReward,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('blur', this.boundBlur);

    const canvasEl = this.renderer.domElement;
    canvasEl.removeEventListener('pointerdown', this.boundPointerDown);
    canvasEl.removeEventListener('pointermove', this.boundPointerMove);
    canvasEl.removeEventListener('pointerup', this.boundPointerUp);
    canvasEl.removeEventListener('pointercancel', this.boundPointerUp);
    canvasEl.removeEventListener('webglcontextlost', this.boundContextLost);
    canvasEl.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.missionManager.flushPersistence();
    this.audio.dispose();
    this.textures.dispose();
    this.mats.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
    if (canvasEl.parentNode === this.container) {
      this.container.removeChild(canvasEl);
    }
  }
}
