import { DEFAULT_SKIN_ID, getSkinById, RUNNER_SKINS, RunnerSkinMeta } from './skins';
import { DailyMission, DailyMissionKind, DailyMissionState, PlayerProfile, SkinId } from './types';

const STORAGE_MISSIONS_KEY = 'neon_pulse_daily_missions_v1';
const STORAGE_PROFILE_KEY = 'neon_pulse_player_profile_v1';

interface MissionTemplate {
  kind: DailyMissionKind;
  rewardType: 'credits' | 'xp';
  variants: {
    target: number;
    rewardAmount: number;
    title: string;
    unit: string;
  }[];
}

const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    kind: 'run_distance',
    rewardType: 'credits',
    variants: [
      { target: 500, rewardAmount: 180, title: '累计奔跑 500 米', unit: 'm' },
      { target: 1000, rewardAmount: 280, title: '累计奔跑 1000 米', unit: 'm' },
      { target: 1600, rewardAmount: 380, title: '累计奔跑 1600 米', unit: 'm' },
    ],
  },
  {
    kind: 'collect_shards',
    rewardType: 'xp',
    variants: [
      { target: 10, rewardAmount: 120, title: '收集 10 枚数据芯片', unit: '枚' },
      { target: 25, rewardAmount: 200, title: '收集 25 枚数据芯片', unit: '枚' },
      { target: 45, rewardAmount: 300, title: '收集 45 枚数据芯片', unit: '枚' },
    ],
  },
  {
    kind: 'near_miss',
    rewardType: 'credits',
    variants: [
      { target: 4, rewardAmount: 200, title: '完成 4 次擦身闪避', unit: '次' },
      { target: 8, rewardAmount: 320, title: '完成 8 次擦身闪避', unit: '次' },
    ],
  },
  {
    kind: 'single_run_distance',
    rewardType: 'xp',
    variants: [
      { target: 450, rewardAmount: 160, title: '单局奔跑达到 450 米', unit: 'm' },
      { target: 800, rewardAmount: 260, title: '单局奔跑达到 800 米', unit: 'm' },
    ],
  },
  {
    kind: 'overdrive_use',
    rewardType: 'credits',
    variants: [
      { target: 1, rewardAmount: 220, title: '激活 1 次超频冲刺', unit: '次' },
      { target: 2, rewardAmount: 360, title: '激活 2 次超频冲刺', unit: '次' },
    ],
  },
  {
    kind: 'reach_combo',
    rewardType: 'xp',
    variants: [
      { target: 4, rewardAmount: 150, title: '达成 x4 最高连击', unit: 'x' },
      { target: 6, rewardAmount: 250, title: '达成 x6 最高连击', unit: 'x' },
    ],
  },
  {
    kind: 'smash_obstacles',
    rewardType: 'credits',
    variants: [
      { target: 3, rewardAmount: 240, title: '超频冲撞粉碎 3 个障碍', unit: '个' },
      { target: 6, rewardAmount: 380, title: '超频冲撞粉碎 6 个障碍', unit: '个' },
    ],
  },
  {
    kind: 'powerup_pickup',
    rewardType: 'xp',
    variants: [
      { target: 2, rewardAmount: 150, title: '拾取 2 个护盾或磁力核心', unit: '个' },
      { target: 4, rewardAmount: 260, title: '拾取 4 个护盾或磁力核心', unit: '个' },
    ],
  },
];

export const ALL_CLEAR_BONUS = {
  credits: 300,
  xp: 220,
};

export const REFRESH_COST_CREDITS = 50;

export function xpRequiredForLevel(level: number): number {
  return 200 + (level - 1) * 140;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateThreeRandomMissions(dateKey: string, excludeKinds: DailyMissionKind[] = []): DailyMission[] {
  const pool = [...MISSION_TEMPLATES];
  // Shuffle Fisher-Yates
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  // Prefer unseen kinds first when refreshing
  const preferred = pool.filter((t) => !excludeKinds.includes(t.kind));
  const fallback = pool.filter((t) => excludeKinds.includes(t.kind));
  const ordered = [...preferred, ...fallback].slice(0, 3);

  // Guarantee a balanced mix (at least one credits reward and one xp reward)
  return ordered.map((tpl, idx) => {
    const variant = tpl.variants[Math.floor(Math.random() * tpl.variants.length)];
    const rewardType: 'credits' | 'xp' =
      idx === 0 ? 'credits' : idx === 1 ? 'xp' : tpl.rewardType;
    const rewardAmount =
      rewardType === tpl.rewardType
        ? variant.rewardAmount
        : Math.round((variant.rewardAmount * (rewardType === 'credits' ? 1.25 : 0.85)) / 10) * 10;

    return {
      id: `${dateKey}_${tpl.kind}_${Math.random().toString(36).slice(2, 7)}`,
      kind: tpl.kind,
      title: variant.title,
      unit: variant.unit,
      target: variant.target,
      progress: 0,
      rewardType,
      rewardAmount,
      claimed: false,
    };
  });
}

export interface MissionProgressEvent {
  distanceDelta?: number;
  currentRunDistance?: number;
  shardsDelta?: number;
  nearMissDelta?: number;
  overdriveDelta?: number;
  combo?: number;
  smashDelta?: number;
  powerupDelta?: number;
}

export class DailyMissionManager {
  private profile: PlayerProfile;
  private state: DailyMissionState;
  private dirtyAccum = 0;

  constructor() {
    this.profile = this.loadProfile();
    this.state = this.loadOrGenerateMissions();
  }

  private loadProfile(): PlayerProfile {
    const validIds = new Set<string>(RUNNER_SKINS.map((s) => s.id));
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
        const level = Math.max(1, Math.floor(Number(parsed.level) || 1));
        const xp = Math.max(0, Math.floor(Number(parsed.xp) || 0));
        const credits = Math.max(0, Math.floor(Number(parsed.credits) || 0));
        const ownedSet = new Set<SkinId>([DEFAULT_SKIN_ID]);
        if (Array.isArray(parsed.ownedSkins)) {
          for (const id of parsed.ownedSkins) {
            if (typeof id === 'string' && validIds.has(id)) {
              ownedSet.add(id as SkinId);
            }
          }
        }
        const equippedSkin: SkinId =
          typeof parsed.equippedSkin === 'string' && ownedSet.has(parsed.equippedSkin as SkinId)
            ? (parsed.equippedSkin as SkinId)
            : DEFAULT_SKIN_ID;

        return {
          level,
          xp,
          xpToNext: xpRequiredForLevel(level),
          credits,
          ownedSkins: Array.from(ownedSet),
          equippedSkin,
        };
      }
    } catch {
      // Ignore storage read failure
    }
    return {
      level: 1,
      xp: 0,
      xpToNext: xpRequiredForLevel(1),
      credits: 0,
      ownedSkins: [DEFAULT_SKIN_ID],
      equippedSkin: DEFAULT_SKIN_ID,
    };
  }

  private loadOrGenerateMissions(): DailyMissionState {
    const today = getTodayDateKey();
    try {
      const raw = localStorage.getItem(STORAGE_MISSIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DailyMissionState;
        if (parsed.dateKey === today && Array.isArray(parsed.missions) && parsed.missions.length === 3) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage read failure
    }

    const fresh: DailyMissionState = {
      dateKey: today,
      missions: generateThreeRandomMissions(today),
      allClearClaimed: false,
      freeRefreshUsed: false,
    };
    this.persistMissions(fresh);
    return fresh;
  }

  private persistProfile(): void {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage quota errors
    }
  }

  private persistMissions(targetState: DailyMissionState = this.state): void {
    try {
      localStorage.setItem(STORAGE_MISSIONS_KEY, JSON.stringify(targetState));
    } catch {
      // Ignore storage quota errors
    }
  }

  public ensureCurrentDay(): void {
    const today = getTodayDateKey();
    if (this.state.dateKey !== today) {
      this.state = {
        dateKey: today,
        missions: generateThreeRandomMissions(today),
        allClearClaimed: false,
        freeRefreshUsed: false,
      };
      this.persistMissions();
    }
  }

  public getProfile(): PlayerProfile {
    return {
      ...this.profile,
      ownedSkins: [...this.profile.ownedSkins],
    };
  }

  public getState(): DailyMissionState {
    this.ensureCurrentDay();
    return {
      ...this.state,
      missions: this.state.missions.map((m) => ({ ...m })),
    };
  }

  /**
   * Applies live gameplay progress and returns any missions that just reached 100% completion.
   */
  public recordProgress(ev: MissionProgressEvent): DailyMission[] {
    this.ensureCurrentDay();
    const newlyCompleted: DailyMission[] = [];
    let changed = false;

    for (const m of this.state.missions) {
      if (m.claimed) continue;
      const wasDone = m.progress >= m.target;
      let nextVal = m.progress;

      switch (m.kind) {
        case 'run_distance':
          if (ev.distanceDelta) nextVal += ev.distanceDelta;
          break;
        case 'single_run_distance':
          if (ev.currentRunDistance !== undefined) {
            nextVal = Math.max(nextVal, ev.currentRunDistance);
          }
          break;
        case 'collect_shards':
          if (ev.shardsDelta) nextVal += ev.shardsDelta;
          break;
        case 'near_miss':
          if (ev.nearMissDelta) nextVal += ev.nearMissDelta;
          break;
        case 'overdrive_use':
          if (ev.overdriveDelta) nextVal += ev.overdriveDelta;
          break;
        case 'reach_combo':
          if (ev.combo !== undefined) {
            nextVal = Math.max(nextVal, ev.combo);
          }
          break;
        case 'smash_obstacles':
          if (ev.smashDelta) nextVal += ev.smashDelta;
          break;
        case 'powerup_pickup':
          if (ev.powerupDelta) nextVal += ev.powerupDelta;
          break;
      }

      const clamped = Math.min(m.target, nextVal);
      if (clamped !== m.progress) {
        m.progress = clamped;
        changed = true;
        if (!wasDone && m.progress >= m.target) {
          newlyCompleted.push({ ...m });
        }
      }
    }

    if (changed) {
      this.dirtyAccum++;
      if (newlyCompleted.length > 0 || this.dirtyAccum >= 18) {
        this.dirtyAccum = 0;
        this.persistMissions();
      }
    }

    return newlyCompleted;
  }

  public flushPersistence(): void {
    this.dirtyAccum = 0;
    this.persistMissions();
    this.persistProfile();
  }

  public grantRunCompletionRewards(distance: number, shards: number): { credits: number; xp: number; leveledUp: boolean } {
    const credits = Math.max(5, Math.floor(distance / 25) + shards * 2);
    const xp = Math.max(10, Math.floor(distance / 18) + shards * 3);
    const leveledUp = this.addRewards(credits, xp);
    return { credits, xp, leveledUp };
  }

  public claimMission(missionId: string): {
    success: boolean;
    mission?: DailyMission;
    leveledUp: boolean;
  } {
    this.ensureCurrentDay();
    const mission = this.state.missions.find((m) => m.id === missionId);
    if (!mission || mission.claimed || mission.progress < mission.target) {
      return { success: false, leveledUp: false };
    }

    mission.claimed = true;
    const credits = mission.rewardType === 'credits' ? mission.rewardAmount : 0;
    const xp = mission.rewardType === 'xp' ? mission.rewardAmount : 0;
    const leveledUp = this.addRewards(credits, xp);
    this.persistMissions();

    return { success: true, mission: { ...mission }, leveledUp };
  }

  public claimAllClearBonus(): { success: boolean; leveledUp: boolean } {
    this.ensureCurrentDay();
    const allClaimed = this.state.missions.every((m) => m.claimed);
    if (!allClaimed || this.state.allClearClaimed) {
      return { success: false, leveledUp: false };
    }

    this.state.allClearClaimed = true;
    const leveledUp = this.addRewards(ALL_CLEAR_BONUS.credits, ALL_CLEAR_BONUS.xp);
    this.persistMissions();
    return { success: true, leveledUp };
  }

  /**
   * Re-rolls all uncompleted & unclaimed tasks into fresh random tasks (1 free refresh/day, then 50 credits).
   */
  public refreshUnclaimedMissions(): { success: boolean; reason?: string } {
    this.ensureCurrentDay();
    const hasRefreshable = this.state.missions.some((m) => !m.claimed);
    if (!hasRefreshable) {
      return { success: false, reason: '今日任务已全部领取' };
    }

    if (this.state.freeRefreshUsed) {
      if (this.profile.credits < REFRESH_COST_CREDITS) {
        return { success: false, reason: `需要 ${REFRESH_COST_CREDITS} 信用点` };
      }
      this.profile.credits -= REFRESH_COST_CREDITS;
      this.persistProfile();
    } else {
      this.state.freeRefreshUsed = true;
    }

    const existingKinds = this.state.missions.map((m) => m.kind);
    const replacements = generateThreeRandomMissions(this.state.dateKey, existingKinds);
    let repIdx = 0;

    this.state.missions = this.state.missions.map((m) => {
      if (m.claimed) return m;
      const next = replacements[repIdx++] ?? m;
      return next;
    });

    this.persistMissions();
    return { success: true };
  }

  public purchaseSkin(skinId: SkinId): { success: boolean; reason?: string; skin?: RunnerSkinMeta } {
    const skin = getSkinById(skinId);
    if (this.profile.ownedSkins.includes(skin.id)) {
      this.profile.equippedSkin = skin.id;
      this.persistProfile();
      return { success: true, skin };
    }
    if (this.profile.credits < skin.price) {
      return {
        success: false,
        reason: `信用点不足，还差 ${skin.price - this.profile.credits} 信用点`,
      };
    }

    this.profile.credits -= skin.price;
    this.profile.ownedSkins.push(skin.id);
    this.profile.equippedSkin = skin.id;
    this.persistProfile();
    return { success: true, skin };
  }

  public equipSkin(skinId: SkinId): { success: boolean; skin?: RunnerSkinMeta } {
    const skin = getSkinById(skinId);
    if (!this.profile.ownedSkins.includes(skin.id)) {
      return { success: false };
    }
    this.profile.equippedSkin = skin.id;
    this.persistProfile();
    return { success: true, skin };
  }

  private addRewards(credits: number, xp: number): boolean {
    this.profile.credits += credits;
    this.profile.xp += xp;
    let leveledUp = false;

    while (this.profile.xp >= this.profile.xpToNext) {
      this.profile.xp -= this.profile.xpToNext;
      this.profile.level += 1;
      this.profile.xpToNext = xpRequiredForLevel(this.profile.level);
      leveledUp = true;
    }

    this.persistProfile();
    return leveledUp;
  }
}
