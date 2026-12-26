import * as THREE from 'three';

export interface BuildingFacadeTexPair {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

export interface BillboardAsset {
  tex: THREE.CanvasTexture;
  aspect: number; // width / height
}

export interface ProceduralTextureBundle {
  roadAlbedo: THREE.CanvasTexture;
  roadEmissive: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  buildingFacades: BuildingFacadeTexPair[];
  billboards: BillboardAsset[];
  blimpScreen: THREE.CanvasTexture;
  skyBackdrop: THREE.CanvasTexture;
  coupeBody: THREE.CanvasTexture;
  coupeFront: THREE.CanvasTexture;
  coupeRear: THREE.CanvasTexture;
  gateBanner: THREE.CanvasTexture;
  hazardPlate: THREE.CanvasTexture;
  droneArmor: THREE.CanvasTexture;
  runnerJacket: THREE.CanvasTexture;
  runnerUndersuit: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makePixelCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// 4x4 Ordered Bayer matrix (normalized 0..1) for smooth, authentic 32-bit pixel-art dithering
const BAYER_4X4 = [
  [0 / 16, 8 / 16, 2 / 16, 10 / 16],
  [12 / 16, 4 / 16, 14 / 16, 6 / 16],
  [3 / 16, 11 / 16, 1 / 16, 9 / 16],
  [15 / 16, 7 / 16, 13 / 16, 5 / 16],
];

function bayer4(x: number, y: number): number {
  return BAYER_4X4[y & 3][x & 3];
}

// Crisp 5x7 Pixel Bitmap Font (zero browser font blur, 100% razor-sharp pixel art lettering)
const PIXEL_FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  color: string,
  shadowColor?: string,
): void {
  const upper = text.toUpperCase();
  const drawPass = (ox: number, oy: number, fill: string) => {
    ctx.fillStyle = fill;
    let cx = x + ox;
    for (const ch of upper) {
      const glyph = PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[' '];
      for (let gy = 0; gy < 7; gy++) {
        const row = glyph[gy];
        for (let gx = 0; gx < 5; gx++) {
          if (row[gx] === '1') {
            ctx.fillRect(cx + gx * scale, y + oy + gy * scale, scale, scale);
          }
        }
      }
      cx += 6 * scale;
    }
  };
  if (shadowColor) {
    drawPass(scale, scale, shadowColor);
  }
  drawPass(0, 0, color);
}

// Deterministic pseudo-random generator for reproducible pixel details
function makeRng(seedStart: number): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function createProceduralTextures(): ProceduralTextureBundle {
  const disposable: THREE.Texture[] = [];

  const registerPixelTex = (
    canvas: HTMLCanvasElement,
    repeatX = 1,
    repeatY = 1,
    clamp = false,
    isLinear = false,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    disposable.push(tex);
    return tex;
  };

  // =========================================================================
  // 1. HIGH-DETAIL PIXEL CYBERPUNK WET TILED BOULEVARD (256x256 + Roughness)
  // =========================================================================
  const rw = 256;
  const rh = 256;
  const [roadCanvas, rCtx] = makePixelCanvas(rw, rh);
  const [roadEmCanvas, reCtx] = makePixelCanvas(rw, rh);
  const [roadRoughCanvas, rrCtx] = makePixelCanvas(rw, rh);

  const roadRng = makeRng(4207);

  // Base cool-blue checkered wet cyberpunk street tiles (honoring Reference Image 2!)
  rrCtx.fillStyle = '#b4b4b4';
  rrCtx.fillRect(0, 0, rw, rh);

  for (let y = 0; y < rh; y += 4) {
    for (let x = 0; x < rw; x += 4) {
      const tx = x >> 2;
      const ty = y >> 2;
      const check = (tx + ty) & 1;
      const grain = roadRng();
      if (check) {
        rCtx.fillStyle = grain > 0.85 ? '#263d6e' : '#1e325c';
      } else {
        rCtx.fillStyle = grain > 0.85 ? '#1a2b52' : '#162547';
      }
      rCtx.fillRect(x, y, 4, 4);
      // Subtle pixel bevel highlight on top-left of select tiles
      if (check && grain > 0.65) {
        rCtx.fillStyle = '#2d4982';
        rCtx.fillRect(x, y, 4, 1);
      }
    }
  }

  // Dark indigo-slate pixel sidewalks & tactile curb blocks
  rCtx.fillStyle = '#0e1329';
  rCtx.fillRect(0, 0, 16, rh);
  rCtx.fillRect(rw - 16, 0, 16, rh);
  rrCtx.fillStyle = '#d8d8d8';
  rrCtx.fillRect(0, 0, 16, rh);
  rrCtx.fillRect(rw - 16, 0, 16, rh);

  // Curb stone joints & recessed sidewalk drainage grates
  for (let y = 0; y < rh; y += 16) {
    rCtx.fillStyle = '#1d274d';
    rCtx.fillRect(0, y, 14, 2);
    rCtx.fillRect(rw - 14, y, 14, 2);
    rCtx.fillStyle = '#080b1a';
    rCtx.fillRect(0, y + 14, 16, 2);
    rCtx.fillRect(rw - 16, y + 14, 16, 2);
  }
  for (let y = 24; y < rh; y += 64) {
    // Left & right cyber drain grates
    for (const gx of [18, rw - 28]) {
      rCtx.fillStyle = '#0a0e1f';
      rCtx.fillRect(gx, y, 10, 18);
      rCtx.fillStyle = '#2c3d6b';
      for (let sy = y + 2; sy < y + 16; sy += 3) {
        rCtx.fillRect(gx + 1, sy, 8, 1);
      }
    }
  }

  // Horizontal road expansion joints & bolted cyber-plate rivets
  for (let y = 0; y < rh; y += 64) {
    rCtx.fillStyle = '#0f1833';
    rCtx.fillRect(16, y, rw - 32, 2);
    rCtx.fillStyle = '#2b4375';
    rCtx.fillRect(16, y + 2, rw - 32, 1);
  }

  // Multi-tone 4x4 Bayer dithered neon rain puddles (wet glossy roughness!)
  reCtx.fillStyle = '#000000';
  reCtx.fillRect(0, 0, rw, rh);

  const puddles = [
    { x: 34, y: 26, w: 32, h: 52, col: '#7e22ce', hi: '#c084fc', em: '#3b0764' },
    { x: 184, y: 122, w: 36, h: 64, col: '#be185d', hi: '#f472b6', em: '#500724' },
    { x: 108, y: 74, w: 30, h: 48, col: '#0e7490', hi: '#67e8f9', em: '#083344' },
    { x: 46, y: 168, w: 28, h: 46, col: '#1d4ed8', hi: '#60a5fa', em: '#172554' },
    { x: 168, y: 18, w: 28, h: 44, col: '#9d174d', hi: '#f9a8d4', em: '#4a044e' },
  ];

  for (const p of puddles) {
    for (let py = p.y; py < p.y + p.h; py += 2) {
      for (let px = p.x; px < p.x + p.w; px += 2) {
        const dx = (px - (p.x + p.w / 2)) / (p.w / 2);
        const dy = (py - (p.y + p.h / 2)) / (p.h / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.96 && bayer4(px >> 1, py >> 1) > dist * 0.88) {
          const shimmer = dist < 0.48 && ((py >> 1) % 3 === 0);
          rCtx.fillStyle = shimmer ? p.hi : p.col;
          rCtx.fillRect(px, py, 2, 2);
          rrCtx.fillStyle = '#222222';
          rrCtx.fillRect(px, py, 2, 2);
          if (shimmer) {
            reCtx.fillStyle = p.em;
            reCtx.fillRect(px, py, 2, 2);
          }
        }
      }
    }
  }

  // Crisp glowing pixel curb borders (left cyan, right magenta — restrained & cozy)
  reCtx.fillStyle = '#0891b2';
  reCtx.fillRect(14, 0, 3, rh);
  reCtx.fillStyle = '#67e8f9';
  reCtx.fillRect(15, 0, 1, rh);

  reCtx.fillStyle = '#db2777';
  reCtx.fillRect(rw - 17, 0, 3, rh);
  reCtx.fillStyle = '#f9a8d4';
  reCtx.fillRect(rw - 16, 0, 1, rh);

  // Dashed cyber lane dividers with glowing inner core
  const l1 = Math.floor(rw / 3);
  const l2 = Math.floor((rw * 2) / 3);
  for (let y = 8; y < rh; y += 32) {
    reCtx.fillStyle = '#0e7490';
    reCtx.fillRect(l1 - 2, y, 4, 16);
    reCtx.fillRect(l2 - 2, y, 4, 16);
    reCtx.fillStyle = '#38bdf8';
    reCtx.fillRect(l1 - 1, y + 1, 2, 14);
    reCtx.fillRect(l2 - 1, y + 1, 2, 14);
    rrCtx.fillStyle = '#404040';
    rrCtx.fillRect(l1 - 2, y, 4, 16);
    rrCtx.fillRect(l2 - 2, y, 4, 16);
  }

  // Crisp stepped pixel forward guide chevrons in center of each lane
  const laneCenters = [Math.floor(rw / 6), Math.floor(rw / 2), Math.floor((rw * 5) / 6)];
  for (const cx of laneCenters) {
    for (let y = 36; y < rh; y += 128) {
      reCtx.fillStyle = '#3730a3';
      for (let i = 0; i < 6; i++) {
        reCtx.fillRect(cx - 2 - i * 2, y + i * 2, 4, 2);
        reCtx.fillRect(cx - 2 + i * 2, y + i * 2, 4, 2);
      }
      reCtx.fillStyle = '#6366f1';
      reCtx.fillRect(cx - 1, y, 2, 2);
    }
  }

  const roadAlbedo = registerPixelTex(roadCanvas, 1, 18);
  const roadEmissive = registerPixelTex(roadEmCanvas, 1, 18);
  const roadRoughness = registerPixelTex(roadRoughCanvas, 1, 18, false, true);

  // =========================================================================
  // 2. EXQUISITE PIXEL SKYSCRAPER FACADES (128x256, Separate Albedo & Emissive!)
  // =========================================================================
  interface FacadeStyle {
    top: string;
    mid: string;
    bot: string;
    rib: string;
    winA: string;
    winB: string;
    winWarm: string;
    roof: string;
    belt: string;
    shopSign: string;
    shopTint: string;
    slats: boolean;
  }

  const facadeStyles: FacadeStyle[] = [
    {
      // Style 0: Cobalt -> Magenta Megatower (Reference Image 1)
      top: '#0b1638',
      mid: '#14275c',
      bot: '#6b1868',
      rib: '#070b20',
      winA: '#38bdf8',
      winB: '#f472b6',
      winWarm: '#e0f2fe',
      roof: '#22d3ee',
      belt: '#ec4899',
      shopSign: 'CYBER 24H',
      shopTint: '#a21caf',
      slats: false,
    },
    {
      // Style 1: Violet Arcade & "RESTART" Storefront Block (Reference Image 2!)
      top: '#12102b',
      mid: '#231b4d',
      bot: '#701a75',
      rib: '#0a081a',
      winA: '#e879f9',
      winB: '#38bdf8',
      winWarm: '#fde68a',
      roof: '#f472b6',
      belt: '#22d3ee',
      shopSign: 'RESTART',
      shopTint: '#c026d3',
      slats: true,
    },
    {
      // Style 2: Deep Teal Tech-Corp Highrise
      top: '#0a1b30',
      mid: '#153457',
      bot: '#4c1d95',
      rib: '#060f1c',
      winA: '#67e8f9',
      winB: '#fbbf24',
      winWarm: '#f0f9ff',
      roof: '#38bdf8',
      belt: '#f472b6',
      shopSign: 'SECTOR 09',
      shopTint: '#0e7490',
      slats: false,
    },
    {
      // Style 3: Offworld Dark Indigo Slatted Tower
      top: '#0f1024',
      mid: '#1f1d45',
      bot: '#831843',
      rib: '#070714',
      winA: '#c084fc',
      winB: '#22d3ee',
      winWarm: '#fbcfe8',
      roof: '#e879f9',
      belt: '#f43f5e',
      shopSign: 'OFFWORLD',
      shopTint: '#9d174d',
      slats: true,
    },
  ];

  const buildingFacades: BuildingFacadeTexPair[] = facadeStyles.map((st, idx) => {
    const fw = 128;
    const fh = 256;
    const [aCan, aCtx] = makePixelCanvas(fw, fh);
    const [eCan, eCtx] = makePixelCanvas(fw, fh);
    const rng = makeRng((idx + 1) * 919);

    // 4x4 Bayer dithered vertical architectural bounce gradient
    for (let y = 0; y < fh; y++) {
      const t = y / fh;
      for (let x = 0; x < fw; x++) {
        const b = bayer4(x, y);
        if (t < 0.46) {
          aCtx.fillStyle = t * 2.15 > b ? st.mid : st.top;
        } else if (t < 0.8) {
          const mt = (t - 0.46) / 0.34;
          aCtx.fillStyle = mt > b ? st.bot : st.mid;
        } else {
          aCtx.fillStyle = st.bot;
        }
        aCtx.fillRect(x, y, 1, 1);
      }
    }

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, fw, fh);

    // Architectural outer bevels & structural vertical mullions
    aCtx.fillStyle = st.rib;
    aCtx.fillRect(0, 0, 6, fh);
    aCtx.fillRect(fw - 6, 0, 6, fh);
    for (let x = 32; x < fw - 10; x += 32) {
      aCtx.fillStyle = st.rib;
      aCtx.fillRect(x, 0, 4, fh);
      aCtx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      aCtx.fillRect(x + 4, 0, 1, fh);
    }

    // Crisp bright pixel roof cornice & glowing top trim (signature Image 1 silhouette!)
    aCtx.fillStyle = st.roof;
    aCtx.fillRect(4, 0, fw - 8, 4);
    eCtx.fillStyle = st.roof;
    eCtx.fillRect(6, 0, fw - 12, 3);

    // Optional upper magenta/pink slatted ventilation grilles (inspired by Image 2 top-left!)
    if (st.slats) {
      for (let sy = 10; sy < 34; sy += 12) {
        for (let sx = 10; sx < fw - 14; sx += 28) {
          aCtx.fillStyle = '#09071a';
          aCtx.fillRect(sx, sy, 22, 8);
          for (let bar = 1; bar < 8; bar += 2) {
            aCtx.fillStyle = '#be185d';
            aCtx.fillRect(sx + 1, sy + bar, 20, 1);
            eCtx.fillStyle = '#831843';
            eCtx.fillRect(sx + 2, sy + bar, 18, 1);
          }
        }
      }
    }

    // Detailed multi-pane pixel window bays with dark frames, blinds & AC boxes
    const startY = st.slats ? 42 : 12;
    for (let y = startY; y < fh - 56; y += 10) {
      // Floor concrete ledge every 2 floors
      if ((y - startY) % 20 === 0) {
        aCtx.fillStyle = 'rgba(7, 10, 26, 0.65)';
        aCtx.fillRect(6, y - 2, fw - 12, 2);
      }

      const floorLitChance = rng() > 0.22 ? 0.56 : 0.15;
      for (let x = 10; x < fw - 12; x += 10) {
        // Skip structural rib columns
        if (x % 32 >= 28 || x % 32 <= 3) continue;

        // Window recess frame
        aCtx.fillStyle = '#070a1c';
        aCtx.fillRect(x, y, 7, 6);

        const r = rng();
        if (r < floorLitChance) {
          const pick = rng();
          const col = pick < 0.52 ? st.winA : pick < 0.84 ? st.winB : st.winWarm;
          aCtx.fillStyle = col;
          aCtx.fillRect(x + 1, y + 1, 5, 4);
          // Interior blind/curtain detail on top row of window
          if (rng() > 0.5) {
            aCtx.fillStyle = 'rgba(15, 23, 42, 0.45)';
            aCtx.fillRect(x + 1, y + 1, 5, 1);
          }
          // Only lit windows go into emissive map!
          eCtx.fillStyle = col;
          eCtx.fillRect(x + 1, y + 2, 5, 3);
        } else {
          // Unlit dark reflective glass
          aCtx.fillStyle = '#131d3d';
          aCtx.fillRect(x + 1, y + 1, 5, 4);
          if (rng() > 0.72) {
            aCtx.fillStyle = '#1e2f5c';
            aCtx.fillRect(x + 1, y + 1, 2, 2);
          }
        }

        // Occasional tiny pixel AC unit below window
        if (rng() > 0.88) {
          aCtx.fillStyle = '#334155';
          aCtx.fillRect(x + 1, y + 6, 5, 3);
          aCtx.fillStyle = '#0f172a';
          aCtx.fillRect(x + 2, y + 7, 2, 1);
        }
      }
    }

    // Mid-building horizontal neon fascia & pixel text strip
    const beltY = fh - 52;
    aCtx.fillStyle = '#09071a';
    aCtx.fillRect(6, beltY, fw - 12, 14);
    aCtx.fillStyle = st.belt;
    aCtx.fillRect(6, beltY, fw - 12, 2);
    aCtx.fillRect(6, beltY + 12, fw - 12, 2);
    eCtx.fillStyle = st.belt;
    eCtx.fillRect(6, beltY, fw - 12, 1);
    eCtx.fillRect(6, beltY + 13, fw - 12, 1);

    drawPixelText(aCtx, st.shopSign, 14, beltY + 4, 1, '#e0f2fe', '#3b0764');
    drawPixelText(eCtx, st.shopSign, 14, beltY + 4, 1, st.winA);

    // Street-level glowing cyberpunk storefront glass windows (inspired by Image 2!)
    const shopY = fh - 34;
    aCtx.fillStyle = '#0b0a1f';
    aCtx.fillRect(6, shopY, fw - 12, 34);
    for (const wx of [12, 68]) {
      // Glowing glass bay
      for (let py = shopY + 4; py < fh - 4; py++) {
        const gt = (py - shopY) / 30;
        aCtx.fillStyle = gt < 0.4 ? st.shopTint : '#3b0764';
        aCtx.fillRect(wx, py, 48, 1);
        eCtx.fillStyle = gt < 0.45 ? st.shopTint : '#2e1065';
        eCtx.fillRect(wx + 1, py, 46, 1);
      }
      // Window frame & diagonal pixel glass reflection
      aCtx.fillStyle = '#1e293b';
      aCtx.fillRect(wx, shopY + 3, 48, 2);
      aCtx.fillRect(wx + 23, shopY + 4, 2, 26);
      aCtx.fillStyle = 'rgba(255,255,255,0.28)';
      aCtx.fillRect(wx + 5, shopY + 7, 6, 2);
      aCtx.fillRect(wx + 3, shopY + 9, 6, 2);
      // Interior cyber patron silhouette
      aCtx.fillStyle = '#09071a';
      aCtx.fillRect(wx + 14, shopY + 13, 6, 6);
      aCtx.fillRect(wx + 12, shopY + 19, 10, 11);
      eCtx.fillStyle = '#000000';
      eCtx.fillRect(wx + 14, shopY + 13, 6, 6);
      eCtx.fillRect(wx + 12, shopY + 19, 10, 11);
    }

    return {
      albedo: registerPixelTex(aCan, 1, 1, true),
      emissive: registerPixelTex(eCan, 1, 1, true),
    };
  });

  // =========================================================================
  // 3. SIX HIGH-CRAFT PIXEL-ART NEON BILLBOARDS (Real Pixel Font + Art!)
  // =========================================================================
  const drawBillboard = (
    w: number,
    h: number,
    drawer: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ): BillboardAsset => {
    const [c, ctx] = makePixelCanvas(w, h);
    drawer(ctx, w, h);
    return {
      tex: registerPixelTex(c, 1, 1, true),
      aspect: w / h,
    };
  };

  const billboards: BillboardAsset[] = [
    // 0: "NEXT GEN GAMING" Cyan Holo-Screen with Cyber Portrait (Image 1 top-left!)
    drawBillboard(96, 68, (ctx, w, h) => {
      // Deep cyan panel with dithered glow & scanlines
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const t = x / w;
          ctx.fillStyle = t > bayer4(x, y) ? '#0891b2' : '#06b6d4';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Crisp neon outer border
      ctx.fillStyle = '#cffafe';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillRect(0, h - 2, w, 2);
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(w - 2, 0, 2, h);
      ctx.fillStyle = '#083344';
      ctx.fillRect(2, 2, w - 4, 2);
      ctx.fillRect(2, h - 4, w - 4, 2);

      // Stylized pixel face portrait on right half
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(58, 10, 28, 42);
      ctx.fillStyle = '#155e75';
      ctx.fillRect(54, 14, 34, 20); // hair framing
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(62, 18, 20, 22); // face highlight
      // Glowing cyber eyes
      ctx.fillStyle = '#083344';
      ctx.fillRect(64, 24, 6, 4);
      ctx.fillRect(74, 24, 6, 4);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(66, 25, 3, 2);
      ctx.fillRect(76, 25, 3, 2);
      // Visor cheek line & lip
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(68, 34, 7, 2);

      // Crisp 5x7 Pixel Text: NEXT / GEN / GAMING
      drawPixelText(ctx, 'NEXT', 7, 10, 2, '#ecfeff', '#083344');
      drawPixelText(ctx, 'GEN', 7, 28, 2, '#a5f3fc', '#083344');
      drawPixelText(ctx, 'GAMING', 7, 48, 1, '#083344');
      // Subtle CRT scanlines
      ctx.fillStyle = 'rgba(8, 51, 68, 0.22)';
      for (let y = 4; y < h - 4; y += 3) {
        ctx.fillRect(3, y, w - 6, 1);
      }
    }),

    // 1: Pink Retro Gamepad Arcade Sign (Image 1 right-side!)
    drawBillboard(80, 68, (ctx, w, h) => {
      ctx.fillStyle = '#701a75';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#fdf2f8';
      ctx.fillRect(5, 5, w - 10, h - 10);

      // Soft dithered pink glow inside screen
      for (let y = 5; y < h - 5; y++) {
        if (y > 46) {
          ctx.fillStyle = '#fbcfe8';
          ctx.fillRect(5, y, w - 10, 1);
        }
      }

      // Detailed pixel retro gamepad with shading & highlights
      ctx.fillStyle = '#be185d';
      ctx.fillRect(18, 20, 44, 22);
      ctx.fillRect(14, 28, 14, 22);
      ctx.fillRect(52, 28, 14, 22);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(20, 22, 40, 16);
      ctx.fillRect(16, 30, 10, 16);
      ctx.fillRect(54, 30, 10, 16);
      // Specular top edge
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(22, 22, 36, 2);
      // Crisp D-pad
      ctx.fillStyle = '#fdf2f8';
      ctx.fillRect(26, 26, 4, 12);
      ctx.fillRect(22, 30, 12, 4);
      // Colored ABXY buttons
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(48, 26, 4, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(54, 30, 4, 4);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(48, 34, 4, 4);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(42, 30, 4, 4);
      // Label
      drawPixelText(ctx, 'ARCADE', 22, 53, 1, '#831843');
    }),

    // 2: Tall Vertical Violet Portrait + "RESTART / BEGIN" (Image 2 left!)
    drawBillboard(64, 128, (ctx, w, h) => {
      // Dithered magenta-to-indigo poster backdrop
      for (let y = 0; y < h; y++) {
        const t = y / h;
        for (let x = 0; x < w; x++) {
          ctx.fillStyle = t > bayer4(x, y) ? '#2e1065' : '#86198f';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Luminous pink perimeter frame
      ctx.fillStyle = '#f0abfc';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillRect(0, h - 2, w, 2);
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(w - 2, 0, 2, h);

      // Shaded pixel cyber-character portrait
      ctx.fillStyle = '#4a044e';
      ctx.fillRect(14, 14, 36, 44); // hair silhouette
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(20, 22, 24, 26); // face
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(20, 40, 24, 8); // jaw shadow
      // Cyber eyes & neon visor accent
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(23, 30, 6, 4);
      ctx.fillRect(35, 30, 6, 4);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(25, 31, 3, 2);
      ctx.fillRect(37, 31, 3, 2);
      // Tech collar & shoulders
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(10, 52, 44, 30);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(16, 52, 32, 4);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(12, 60, 40, 20);

      // Dark bottom caption plate + crisp pixel typography
      ctx.fillStyle = '#15082e';
      ctx.fillRect(3, 86, w - 6, 38);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(5, 86, w - 10, 2);
      drawPixelText(ctx, 'RESTART', 11, 94, 1, '#f0abfc', '#4a044e');
      drawPixelText(ctx, 'BEGIN', 17, 108, 1, '#67e8f9');
    }),

    // 3: Round Cyan「玩」Lantern Emblem (Image 1 lower-right!)
    drawBillboard(72, 72, (ctx, w, h) => {
      ctx.fillStyle = '#09071a';
      ctx.fillRect(0, 0, w, h);

      // Multi-ring pixel circle lantern with subtle top-to-bottom cyan dither
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dx = x - w / 2 + 0.5;
          const dy = y - h / 2 + 0.5;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < 32) {
            if (d > 29) {
              ctx.fillStyle = '#cffafe';
            } else if (d > 27) {
              ctx.fillStyle = '#0891b2';
            } else {
              const gt = (y / h) * 0.9;
              ctx.fillStyle = gt > bayer4(x, y) ? '#0891b2' : '#22d3ee';
            }
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }

      // Crisp pixel-art 「玩」 kanji centered
      ctx.fillStyle = '#083344';
      // Left radical 王
      ctx.fillRect(16, 22, 13, 3);
      ctx.fillRect(21, 22, 3, 25);
      ctx.fillRect(17, 33, 11, 3);
      ctx.fillRect(15, 45, 14, 3);
      // Right radical 元
      ctx.fillRect(34, 20, 17, 3);
      ctx.fillRect(32, 30, 21, 3);
      ctx.fillRect(36, 33, 3, 15);
      ctx.fillRect(33, 46, 5, 3);
      ctx.fillRect(44, 33, 3, 14);
      ctx.fillRect(44, 45, 10, 3);
      ctx.fillRect(51, 41, 3, 6);
    }),

    // 4: "BOTS" Arcade Neon Banner with Pixel Robot Face (Image 1 bottom-center!)
    drawBillboard(96, 48, (ctx, w, h) => {
      ctx.fillStyle = '#0c1a38';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillRect(0, h - 2, w, 2);
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(w - 2, 0, 2, h);

      // Cute pixel robot mascot icon on left
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(8, 12, 22, 22);
      ctx.fillStyle = '#083344';
      ctx.fillRect(11, 16, 16, 10);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(13, 19, 4, 4);
      ctx.fillRect(21, 19, 4, 4);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(17, 7, 4, 5);
      ctx.fillRect(13, 29, 12, 2);

      // Crisp BOTS pixel text + equalizer bars
      drawPixelText(ctx, 'BOTS', 38, 12, 2, '#67e8f9', '#083344');
      const eq = [4, 7, 5, 8, 6, 3, 7, 5, 8, 4];
      eq.forEach((eh, i) => {
        ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fbbf24';
        ctx.fillRect(38 + i * 5, 38 - eh, 3, eh);
      });
    }),

    // 5: "SOFT DRINK" Violet-Pink Corner Neon Sign (Image 1 upper-right!)
    drawBillboard(84, 64, (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          ctx.fillStyle = (y / h) > bayer4(x, y) ? '#4c1d95' : '#7e22ce';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillRect(0, h - 2, w, 2);
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(w - 2, 0, 2, h);

      // Pixel cyber soda cup with straw on left
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(10, 20, 18, 28);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(12, 24, 14, 18);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(8, 16, 22, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(18, 8, 3, 10);
      ctx.fillRect(20, 8, 6, 3);

      drawPixelText(ctx, 'SOFT', 36, 14, 2, '#67e8f9', '#2e1065');
      drawPixelText(ctx, 'DRINK', 36, 36, 1, '#f9a8d4', '#2e1065');
      drawPixelText(ctx, '2099', 36, 48, 1, '#fde047');
    }),
  ];

  // =========================================================================
  // 4. FLOATING CYBER BLIMP SCREEN (128x48 — Detailed Pixel Broadcast!)
  // =========================================================================
  const blimpAsset = drawBillboard(128, 48, (ctx, w, h) => {
    ctx.fillStyle = '#082f49';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(1, 1, w - 2, h - 2);
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(4, 4, w - 8, h - 8);

    // Pixel news/ad avatar frame on left
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(8, 8, 28, 32);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(14, 12, 16, 14);
    ctx.fillRect(10, 27, 24, 13);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(16, 17, 12, 3);

    // Crisp broadcast text & neon data bar graph
    drawPixelText(ctx, 'NEON LIVE', 42, 10, 1, '#e0f2fe');
    drawPixelText(ctx, 'PULSE 99', 42, 22, 1, '#67e8f9');
    for (let i = 0; i < 12; i++) {
      const bh = 4 + ((i * 5) % 8);
      ctx.fillStyle = i % 3 === 0 ? '#f472b6' : '#38bdf8';
      ctx.fillRect(42 + i * 6, 40 - bh, 4, bh);
    }
    // Scanlines
    ctx.fillStyle = 'rgba(7, 89, 133, 0.25)';
    for (let y = 4; y < h - 4; y += 2) {
      ctx.fillRect(4, y, w - 8, 1);
    }
  });
  const blimpScreen = blimpAsset.tex;

  // =========================================================================
  // 5. HIGH-CRAFT PIXEL NIGHT SKY + TWO-LAYER MEGACITY PANORAMA (512x288)
  // =========================================================================
  const skyW = 512;
  const skyH = 288;
  const [skyCanvas, skCtx] = makePixelCanvas(skyW, skyH);
  const skyRng = makeRng(8841);

  // Silky 4x4 Bayer dithered indigo -> deep violet -> cozy street magenta horizon
  const skyStops = ['#060416', '#0e0929', '#190d40', '#2d1157', '#58126b', '#86198f'];
  for (let y = 0; y < skyH; y++) {
    const pos = (y / skyH) * (skyStops.length - 1);
    const idx = Math.min(skyStops.length - 2, Math.floor(pos));
    const frac = pos - idx;
    for (let x = 0; x < skyW; x++) {
      skCtx.fillStyle = frac > bayer4(x, y) ? skyStops[idx + 1] : skyStops[idx];
      skCtx.fillRect(x, y, 1, 1);
    }
  }

  // Crisp tiny pixel stars in upper night sky
  for (let i = 0; i < 95; i++) {
    const sx = Math.floor(skyRng() * skyW);
    const sy = Math.floor(skyRng() * 84);
    skCtx.fillStyle = skyRng() > 0.7 ? '#bae6fd' : '#818cf8';
    skCtx.fillRect(sx, sy, 1, 1);
    if (skyRng() > 0.9) {
      skCtx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      skCtx.fillRect(sx - 1, sy, 3, 1);
      skCtx.fillRect(sx, sy - 1, 1, 3);
    }
  }

  // Sculpted layered pixel cyberpunk clouds with indigo shadows & violet rim highlights
  const clouds = [
    { x: 24, y: 20, w: 96, h: 12 },
    { x: 52, y: 12, w: 48, h: 8 },
    { x: 164, y: 30, w: 112, h: 14 },
    { x: 196, y: 20, w: 56, h: 10 },
    { x: 326, y: 18, w: 104, h: 12 },
    { x: 364, y: 28, w: 72, h: 10 },
    { x: 422, y: 40, w: 78, h: 10 },
  ];
  for (const cl of clouds) {
    skCtx.fillStyle = '#140f3b';
    skCtx.fillRect(cl.x, cl.y, cl.w, cl.h);
    skCtx.fillStyle = '#1f1857';
    skCtx.fillRect(cl.x + 4, cl.y + 2, cl.w - 8, cl.h - 4);
    skCtx.fillStyle = '#31257a';
    skCtx.fillRect(cl.x + 8, cl.y, cl.w - 16, 2);
  }

  // Iconic subtle magenta pixel sky clock motif in upper center (honoring Image 1!)
  drawPixelText(skCtx, '12:02:08', 210, 22, 2, '#c026d3', '#3b0764');

  // Layer 1: Far hazy megacity skyline silhouettes (atmospheric depth)
  for (let x = 0; x < skyW; x += 26) {
    const th = 95 + Math.floor(skyRng() * 88);
    const tw = 20 + Math.floor(skyRng() * 14);
    const ty = skyH - th;
    skCtx.fillStyle = '#16113b';
    skCtx.fillRect(x, ty, tw, th);
    skCtx.fillStyle = '#261b5e';
    skCtx.fillRect(x + 1, ty, tw - 2, 2);
    // Spire antenna
    if (skyRng() > 0.5) {
      skCtx.fillStyle = '#1f174d';
      skCtx.fillRect(x + Math.floor(tw / 2), ty - 14, 1, 14);
      skCtx.fillStyle = '#f43f5e';
      skCtx.fillRect(x + Math.floor(tw / 2), ty - 15, 1, 2);
    }
  }

  // Layer 2: Hero midground pixel megacity towers (cobalt -> dithered magenta + cyan roofs!)
  const midTowers = [
    { x: 14, w: 46, h: 146 },
    { x: 64, w: 36, h: 118 },
    { x: 106, w: 56, h: 174 },
    { x: 166, w: 48, h: 158 },
    { x: 218, w: 66, h: 190 },
    { x: 288, w: 52, h: 168 },
    { x: 344, w: 42, h: 132 },
    { x: 392, w: 54, h: 156 },
    { x: 452, w: 44, h: 138 },
  ];

  for (const t of midTowers) {
    const ty = skyH - t.h;
    // Dithered cobalt-to-magenta facade
    for (let y = ty; y < skyH; y++) {
      const f = (y - ty) / t.h;
      for (let x = t.x; x < t.x + t.w; x++) {
        const b = bayer4(x, y);
        if (f < 0.48) {
          skCtx.fillStyle = f * 2.1 > b ? '#132759' : '#0b183d';
        } else if (f < 0.82) {
          skCtx.fillStyle = (f - 0.48) * 2.9 > b ? '#6d1666' : '#16295e';
        } else {
          skCtx.fillStyle = '#9d174d';
        }
        skCtx.fillRect(x, y, 1, 1);
      }
    }
    // Dark side shadow edge
    skCtx.fillStyle = '#070e26';
    skCtx.fillRect(t.x, ty, 3, t.h);
    // Stepped pixel roof deck + signature bright cyan roof rim!
    skCtx.fillStyle = '#0c1c47';
    skCtx.fillRect(t.x + 8, ty - 8, t.w - 16, 8);
    skCtx.fillStyle = '#22d3ee';
    skCtx.fillRect(t.x + 1, ty, t.w - 2, 2);
    skCtx.fillRect(t.x + 8, ty - 8, t.w - 16, 2);

    // Dense crisp pixel window grids
    for (let wy = ty + 8; wy < skyH - 22; wy += 6) {
      for (let wx = t.x + 5; wx < t.x + t.w - 5; wx += 5) {
        if (((wx * 13 + wy * 7) % 13) < 5) {
          const wCol = (wx + wy) % 4 === 0 ? '#67e8f9' : (wx + wy) % 3 === 0 ? '#f472b6' : '#38bdf8';
          skCtx.fillStyle = wCol;
          skCtx.fillRect(wx, wy, 3, 2);
        } else {
          skCtx.fillStyle = 'rgba(6, 10, 28, 0.55)';
          skCtx.fillRect(wx, wy, 3, 2);
        }
      }
    }
  }

  // Stylized pixel magenta cyber-wing hologram projected across center megatowers
  skCtx.fillStyle = 'rgba(236, 72, 153, 0.72)';
  for (let i = 0; i < 9; i++) {
    skCtx.fillRect(226 + i * 3, 158 + i * 4, 56 - i * 5, 2);
  }

  const skyBackdrop = registerPixelTex(skyCanvas, 1, 1, true);

  // =========================================================================
  // 6. FOREGROUND PIXEL-ART TEXTURES (Cyber Coupe, Gates, Drones, Hero Suit!)
  // =========================================================================

  // 6A. Pink-Magenta Cyberpunk Pixel Hover-Coupe Body Livery (128x128 — Image 2!)
  const [cbCan, cbCtx] = makePixelCanvas(128, 128);
  for (let y = 0; y < 128; y++) {
    const t = y / 128;
    for (let x = 0; x < 128; x++) {
      const b = bayer4(x, y);
      if (t < 0.35) {
        cbCtx.fillStyle = t * 2.8 > b ? '#ec4899' : '#f43f5e';
      } else if (t < 0.72) {
        cbCtx.fillStyle = (t - 0.35) * 2.7 > b ? '#be185d' : '#ec4899';
      } else {
        cbCtx.fillStyle = '#831843';
      }
      cbCtx.fillRect(x, y, 1, 1);
    }
  }
  // Metallic specular racing highlight + dark panel seams + cyber cooling vents
  cbCtx.fillStyle = '#fbcfe8';
  cbCtx.fillRect(8, 12, 112, 3);
  cbCtx.fillStyle = '#22d3ee';
  cbCtx.fillRect(0, 62, 128, 4); // electric cyan side accent stripe
  cbCtx.fillStyle = '#3b0764';
  cbCtx.fillRect(0, 66, 128, 3);
  // Slatted hood vents & door seams
  for (let vy = 22; vy < 52; vy += 6) {
    cbCtx.fillStyle = '#1e1036';
    cbCtx.fillRect(22, vy, 26, 3);
    cbCtx.fillRect(80, vy, 26, 3);
  }
  cbCtx.fillStyle = '#190a2e';
  cbCtx.fillRect(62, 0, 2, 128);
  const coupeBody = registerPixelTex(cbCan, 1, 1, true);

  // 6B. Cyber Coupe Front Fascia (96x48 — Quad Headlights + Intake Grille)
  const [cfCan, cfCtx] = makePixelCanvas(96, 48);
  cfCtx.fillStyle = '#be185d';
  cfCtx.fillRect(0, 0, 96, 48);
  cfCtx.fillStyle = '#ec4899';
  cfCtx.fillRect(0, 0, 96, 16);
  // Dark recessed intake & bumper splitter
  cfCtx.fillStyle = '#0f0a1f';
  cfCtx.fillRect(10, 22, 76, 18);
  cfCtx.fillStyle = '#1e293b';
  for (let gy = 25; gy < 38; gy += 4) {
    cfCtx.fillRect(14, gy, 68, 2);
  }
  // Glowing quad amber-white cyber headlights
  for (const hx of [8, 66]) {
    cfCtx.fillStyle = '#fef08a';
    cfCtx.fillRect(hx, 8, 22, 10);
    cfCtx.fillStyle = '#ffffff';
    cfCtx.fillRect(hx + 2, 10, 18, 4);
    cfCtx.fillStyle = '#f59e0b';
    cfCtx.fillRect(hx, 16, 22, 2);
  }
  // Cyan cyber license plate glow
  cfCtx.fillStyle = '#22d3ee';
  cfCtx.fillRect(36, 26, 24, 10);
  drawPixelText(cfCtx, '2099', 38, 28, 1, '#083344');
  const coupeFront = registerPixelTex(cfCan, 1, 1, true);

  // 6C. Cyber Coupe Rear Louvers & Full-Width LED Taillight Bar (96x48)
  const [crCan, crCtx] = makePixelCanvas(96, 48);
  crCtx.fillStyle = '#831843';
  crCtx.fillRect(0, 0, 96, 48);
  crCtx.fillStyle = '#0f0a1f';
  crCtx.fillRect(6, 10, 84, 20);
  // Full-width pixel crimson-magenta cyber taillight bar
  crCtx.fillStyle = '#f43f5e';
  crCtx.fillRect(8, 14, 80, 10);
  crCtx.fillStyle = '#fda4af';
  crCtx.fillRect(10, 17, 76, 4);
  for (let x = 20; x < 76; x += 8) {
    crCtx.fillStyle = '#881337';
    crCtx.fillRect(x, 14, 2, 10);
  }
  // Dual square pixel thrusters / exhausts
  crCtx.fillStyle = '#38bdf8';
  crCtx.fillRect(16, 34, 16, 8);
  crCtx.fillRect(64, 34, 16, 8);
  const coupeRear = registerPixelTex(crCan, 1, 1, true);

  // 6D. Overhead Cyber Gate Banner ("<< SLIDE >>" Pixel Signage, 128x48)
  const [gbCan, gbCtx] = makePixelCanvas(128, 48);
  gbCtx.fillStyle = '#110d2b';
  gbCtx.fillRect(0, 0, 128, 48);
  // Top & bottom diagonal hazard stripes
  for (let x = -16; x < 144; x += 12) {
    gbCtx.fillStyle = '#f59e0b';
    for (let i = 0; i < 6; i++) {
      gbCtx.fillRect(x + i, i, 6, 1);
      gbCtx.fillRect(x + i, 42 + i, 6, 1);
    }
  }
  gbCtx.fillStyle = '#1e1b4b';
  gbCtx.fillRect(4, 8, 120, 32);
  gbCtx.fillStyle = '#22d3ee';
  gbCtx.fillRect(4, 8, 120, 2);
  gbCtx.fillRect(4, 38, 120, 2);
  drawPixelText(gbCtx, '<< SLIDE >>', 16, 17, 2, '#67e8f9', '#083344');
  // Metallic corner rivets
  gbCtx.fillStyle = '#94a3b8';
  for (const [rx, ry] of [[7, 11], [118, 11], [7, 34], [118, 34]]) {
    gbCtx.fillRect(rx, ry, 3, 3);
  }
  const gateBanner = registerPixelTex(gbCan, 1, 1, true);

  // 6E. Industrial Cyber Caution Hazard Plating (64x64)
  const [hpCan, hpCtx] = makePixelCanvas(64, 64);
  hpCtx.fillStyle = '#161830';
  hpCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      if (((x + y) >> 3) & 1) {
        hpCtx.fillStyle = '#d97706';
        hpCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  // Dark steel recessed frame border
  hpCtx.fillStyle = '#0f1224';
  hpCtx.fillRect(0, 0, 64, 5);
  hpCtx.fillRect(0, 59, 64, 5);
  hpCtx.fillRect(0, 0, 5, 64);
  hpCtx.fillRect(59, 0, 5, 64);
  hpCtx.fillStyle = '#475569';
  hpCtx.fillRect(5, 5, 54, 2);
  const hazardPlate = registerPixelTex(hpCan, 1, 1, true);

  // 6F. Security Patrol Drone Pixel Armor (64x64)
  const [daCan, daCtx] = makePixelCanvas(64, 64);
  daCtx.fillStyle = '#181c3a';
  daCtx.fillRect(0, 0, 64, 64);
  daCtx.fillStyle = '#29335c';
  daCtx.fillRect(4, 4, 56, 56);
  daCtx.fillStyle = '#0f1329';
  daCtx.fillRect(8, 8, 48, 48);
  // Panel bevel lines & cooling louvers
  daCtx.fillStyle = '#334168';
  daCtx.fillRect(10, 10, 44, 2);
  daCtx.fillRect(10, 31, 44, 2);
  for (let y = 16; y < 28; y += 3) {
    daCtx.fillStyle = '#090b1a';
    daCtx.fillRect(14, y, 36, 2);
  }
  // Status micro-LEDs
  daCtx.fillStyle = '#22d3ee';
  daCtx.fillRect(14, 40, 6, 4);
  daCtx.fillStyle = '#f43f5e';
  daCtx.fillRect(44, 40, 6, 4);
  const droneArmor = registerPixelTex(daCan, 1, 1, true);

  // 6G. Hero Pixel Tech-Jacket Detail Map (64x64 — grayscale luminance so it tints cleanly per Skin!)
  const [rjCan, rjCtx] = makePixelCanvas(64, 64);
  rjCtx.fillStyle = '#d4d4d4';
  rjCtx.fillRect(0, 0, 64, 64);
  // Subtle pixel carbon-weave texture
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      if (((x >> 1) + (y >> 1)) & 1) {
        rjCtx.fillStyle = '#c2c2c2';
        rjCtx.fillRect(x, y, 2, 2);
      }
    }
  }
  // High-craft jacket panel seams, shoulder armor bevels, center zip & cyber pockets
  rjCtx.fillStyle = '#ffffff';
  rjCtx.fillRect(2, 2, 60, 3);
  rjCtx.fillRect(2, 2, 3, 60);
  rjCtx.fillStyle = '#737373';
  rjCtx.fillRect(0, 58, 64, 6);
  rjCtx.fillRect(30, 0, 4, 64); // center tech zipper seam
  rjCtx.fillStyle = '#e5e5e5';
  for (let y = 4; y < 56; y += 6) {
    rjCtx.fillRect(31, y, 2, 2); // zip teeth
  }
  // Chest armor plate borders
  rjCtx.fillStyle = '#8c8c8c';
  rjCtx.fillRect(8, 12, 18, 2);
  rjCtx.fillRect(38, 12, 18, 2);
  rjCtx.fillRect(8, 34, 18, 12);
  rjCtx.fillRect(38, 34, 18, 12);
  rjCtx.fillStyle = '#ededed';
  rjCtx.fillRect(10, 36, 14, 2);
  rjCtx.fillRect(40, 36, 14, 2);
  const runnerJacket = registerPixelTex(rjCan, 1, 1, true);

  // 6H. Hero Pixel Undersuit Ribbed Cyber-Weave Map (64x64 — grayscale tintable per Skin)
  const [ruCan, ruCtx] = makePixelCanvas(64, 64);
  ruCtx.fillStyle = '#c8c8c8';
  ruCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 4) {
    ruCtx.fillStyle = '#999999';
    ruCtx.fillRect(0, y, 64, 1);
    for (let x = (y % 8 === 0 ? 0 : 4); x < 64; x += 8) {
      ruCtx.fillStyle = '#e2e2e2';
      ruCtx.fillRect(x, y + 1, 3, 2);
    }
  }
  const runnerUndersuit = registerPixelTex(ruCan, 1, 1, true);

  // =========================================================================
  // 7. PIXELATED CONTACT SHADOW & CRISP PIXEL SPARK SPRITE
  // =========================================================================
  const [shCanvas, shCtx] = makePixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - 15.5) / 14;
      const dy = (y - 15.5) / 14;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.94 && bayer4(x, y) > (d - 0.35) * 1.4) {
        shCtx.fillStyle = d < 0.52 ? 'rgba(6, 4, 18, 0.76)' : 'rgba(6, 4, 18, 0.38)';
        shCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  const contactShadow = registerPixelTex(shCanvas, 1, 1, true);

  const [spCanvas, spCtx] = makePixelCanvas(8, 8);
  spCtx.fillStyle = '#ffffff';
  spCtx.fillRect(2, 2, 4, 4);
  spCtx.fillStyle = 'rgba(255,255,255,0.6)';
  spCtx.fillRect(1, 2, 1, 4);
  spCtx.fillRect(6, 2, 1, 4);
  spCtx.fillRect(2, 1, 4, 1);
  spCtx.fillRect(2, 6, 4, 1);
  const sparkSprite = registerPixelTex(spCanvas, 1, 1, true);

  return {
    roadAlbedo,
    roadEmissive,
    roadRoughness,
    buildingFacades,
    billboards,
    blimpScreen,
    skyBackdrop,
    coupeBody,
    coupeFront,
    coupeRear,
    gateBanner,
    hazardPlate,
    droneArmor,
    runnerJacket,
    runnerUndersuit,
    contactShadow,
    sparkSprite,
    dispose: () => {
      disposable.forEach((t) => t.dispose());
    },
  };
}
