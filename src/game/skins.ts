import { SkinId } from './types';

export type SkinHeadgear =
  | 'cyber_crest'
  | 'ronin_kasa'
  | 'neko_ears'
  | 'pixel_crown'
  | 'hood_cowl'
  | 'valkyrie_wings';

export type SkinBackgear =
  | 'twin_thrusters'
  | 'cyber_katana'
  | 'cyber_tail'
  | 'halo_ring'
  | 'holo_cape'
  | 'wing_pack';

export interface RunnerSkinPalette {
  jacketHex: string;
  underSuitHex: string;
  primaryNeonHex: string;
  secondaryNeonHex: string;
  visorHex: string;
  chromeHex: string;
  sparkHex: number;
}

export interface RunnerSkinMeta {
  id: SkinId;
  name: string;
  codename: string;
  price: number;
  description: string;
  accessoryLabel: string;
  headgear: SkinHeadgear;
  backgear: SkinBackgear;
  palette: RunnerSkinPalette;
}

export const RUNNER_SKINS: RunnerSkinMeta[] = [
  {
    id: 'neon_runner',
    name: '霓虹行者',
    codename: 'RUNNER-01',
    price: 0,
    description: '标准街区夜跑装甲，高领青光夹克搭配双联推进背包。',
    accessoryLabel: '量子头冠 · 双联推进器',
    headgear: 'cyber_crest',
    backgear: 'twin_thrusters',
    palette: {
      jacketHex: '#1a2344',
      underSuitHex: '#0f1224',
      primaryNeonHex: '#22d3ee',
      secondaryNeonHex: '#e879f9',
      visorHex: '#e879f9',
      chromeHex: '#64748b',
      sparkHex: 0x22d3ee,
    },
  },
  {
    id: 'cyber_ronin',
    name: '赛博浪人',
    codename: 'RONIN-X',
    price: 180,
    description: '暗绯色像素斗笠与背负式高频武士刀，穿梭霓虹雨夜。',
    accessoryLabel: '霓虹像素斗笠 · 高频武士刀',
    headgear: 'ronin_kasa',
    backgear: 'cyber_katana',
    palette: {
      jacketHex: '#2e1036',
      underSuitHex: '#15091d',
      primaryNeonHex: '#f43f5e',
      secondaryNeonHex: '#38bdf8',
      visorHex: '#38bdf8',
      chromeHex: '#94a3b8',
      sparkHex: 0xf43f5e,
    },
  },
  {
    id: 'vapor_cat',
    name: '电波黑猫',
    codename: 'NEKO-88',
    price: 320,
    description: '像素全息猫耳耳机与发光机械猫尾，街头最灵动的电波客。',
    accessoryLabel: '全息猫耳 · 机械脉冲尾',
    headgear: 'neko_ears',
    backgear: 'cyber_tail',
    palette: {
      jacketHex: '#23164a',
      underSuitHex: '#120b29',
      primaryNeonHex: '#f472b6',
      secondaryNeonHex: '#67e8f9',
      visorHex: '#67e8f9',
      chromeHex: '#a78bfa',
      sparkHex: 0xf472b6,
    },
  },
  {
    id: 'matrix_phantom',
    name: '矩阵幽灵',
    codename: 'GHOST-00',
    price: 480,
    description: '深黑兜帽与荧光数据披风，宛如穿梭在主干网里的零号代码。',
    accessoryLabel: '黑客像素兜帽 · 数据披风',
    headgear: 'hood_cowl',
    backgear: 'holo_cape',
    palette: {
      jacketHex: '#0d2622',
      underSuitHex: '#071412',
      primaryNeonHex: '#34d399',
      secondaryNeonHex: '#22d3ee',
      visorHex: '#4ade80',
      chromeHex: '#475569',
      sparkHex: 0x34d399,
    },
  },
  {
    id: 'crimson_valkyrie',
    name: '绯红女武神',
    codename: 'VALK-07',
    price: 680,
    description: '星辉白紫装甲搭配像素双翼推力器，高速滑行破开雨幕。',
    accessoryLabel: '羽翼头饰 · 像素光子双翼',
    headgear: 'valkyrie_wings',
    backgear: 'wing_pack',
    palette: {
      jacketHex: '#3b1d5e',
      underSuitHex: '#1c1033',
      primaryNeonHex: '#c084fc',
      secondaryNeonHex: '#fb7185',
      visorHex: '#fb7185',
      chromeHex: '#cbd5e1',
      sparkHex: 0xc084fc,
    },
  },
  {
    id: 'golden_overclock',
    name: '黄金超频',
    codename: 'GOLD-99',
    price: 920,
    description: '黑曜石涂装镶嵌像素金冠与悬浮光环，霓虹之城的终极传说。',
    accessoryLabel: '像素金冠 · 悬浮能量光环',
    headgear: 'pixel_crown',
    backgear: 'halo_ring',
    palette: {
      jacketHex: '#1f1924',
      underSuitHex: '#0e0b12',
      primaryNeonHex: '#fbbf24',
      secondaryNeonHex: '#38bdf8',
      visorHex: '#fde047',
      chromeHex: '#f59e0b',
      sparkHex: 0xfbbf24,
    },
  },
];

export const DEFAULT_SKIN_ID: SkinId = 'neon_runner';

export function getSkinById(id: string | undefined): RunnerSkinMeta {
  return RUNNER_SKINS.find((s) => s.id === id) ?? RUNNER_SKINS[0];
}
