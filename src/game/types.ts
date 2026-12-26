export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type TrackId = 'pulse' | 'synth' | 'hyper';

export interface MusicTrackMeta {
  id: TrackId;
  title: string;
  subtitle: string;
  bpm: number;
  accentHex: string;
}

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  {
    id: 'pulse',
    title: '霓虹脉动',
    subtitle: '赛博电音',
    bpm: 128,
    accentHex: '#06b6d4',
  },
  {
    id: 'synth',
    title: '暗夜回响',
    subtitle: '合成波节拍',
    bpm: 134,
    accentHex: '#ec4899',
  },
  {
    id: 'hyper',
    title: '超频疾驰',
    subtitle: '极速鼓打贝斯',
    bpm: 146,
    accentHex: '#f59e0b',
  },
];

export type ObstacleKind = 'laser_low' | 'gate_high' | 'hover_block' | 'patrol_drone';

export type PowerupKind = 'shield' | 'magnet';

export interface FeedbackPopup {
  id: number;
  text: string;
  tone: 'cyan' | 'amber' | 'pink' | 'red';
}

export type DailyMissionKind =
  | 'run_distance'
  | 'single_run_distance'
  | 'collect_shards'
  | 'near_miss'
  | 'overdrive_use'
  | 'reach_combo'
  | 'smash_obstacles'
  | 'powerup_pickup';

export interface DailyMission {
  id: string;
  kind: DailyMissionKind;
  title: string;
  unit: string;
  target: number;
  progress: number;
  rewardType: 'credits' | 'xp';
  rewardAmount: number;
  claimed: boolean;
}

export interface DailyMissionState {
  dateKey: string;
  missions: DailyMission[];
  allClearClaimed: boolean;
  freeRefreshUsed: boolean;
}

export type SkinId =
  | 'neon_runner'
  | 'cyber_ronin'
  | 'vapor_cat'
  | 'matrix_phantom'
  | 'crimson_valkyrie'
  | 'golden_overclock';

export interface PlayerProfile {
  level: number;
  xp: number;
  xpToNext: number;
  credits: number;
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
}

export interface RunRewardSummary {
  credits: number;
  xp: number;
  leveledUp: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  bestDistance: number;
  shards: number;
  combo: number;
  maxCombo: number;
  speedKmh: number;
  health: number;
  maxHealth: number;
  overdriveCharge: number; // 0 to 100
  overdriveActive: boolean;
  overdriveRemaining: number; // 0 to 1
  shieldActive: boolean;
  magnetRemaining: number; // 0 to 1
  beatEnergy: number; // 0 to 1
  muted: boolean;
  trackId: TrackId;
  popup: FeedbackPopup | null;
  damageFlash: number; // 0 to 1
  isNewBest: boolean;
  profile: PlayerProfile;
  dailyMissions: DailyMissionState;
  lastRunReward: RunRewardSummary | null;
}
