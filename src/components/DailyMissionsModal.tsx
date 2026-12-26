import { useState } from 'react';
import { Award, Check, Coins, RefreshCw, Sparkles, X } from 'lucide-react';
import { ALL_CLEAR_BONUS, REFRESH_COST_CREDITS } from '../game/dailyMissions';
import { DailyMissionState, PlayerProfile } from '../game/types';

interface DailyMissionsModalProps {
  profile: PlayerProfile;
  missionState: DailyMissionState;
  onClose: () => void;
  onClaimMission: (missionId: string) => void;
  onClaimAllBonus: () => void;
  onRefreshMissions: () => { success: boolean; reason?: string };
}

export function DailyMissionsModal({
  profile,
  missionState,
  onClose,
  onClaimMission,
  onClaimAllBonus,
  onRefreshMissions,
}: DailyMissionsModalProps) {
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const claimedCount = missionState.missions.filter((m) => m.claimed).length;
  const allClaimed = claimedCount === missionState.missions.length;
  const canClaimBonus = allClaimed && !missionState.allClearClaimed;
  const hasRefreshable = missionState.missions.some((m) => !m.claimed);
  const xpPercent = Math.min(100, Math.round((profile.xp / Math.max(1, profile.xpToNext)) * 100));

  const handleRefresh = () => {
    const res = onRefreshMissions();
    if (!res.success && res.reason) {
      setRefreshNotice(res.reason);
    } else {
      setRefreshNotice('已刷新未领取的今日任务');
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 bg-[#060412]/84 flex items-center justify-center p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="每日任务"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#0f0b24] border-2 border-cyan-400/55 rounded-lg p-5 flex flex-col gap-4 pixel-panel">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-cyan-200 tracking-wide">
              每日任务
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono-num">
              {missionState.dateKey} · 进度 {claimedCount}/3
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭每日任务"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md bg-[#19133a] border border-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Player Level / XP / Credits Bar */}
        <div className="bg-[#161133] border border-fuchsia-500/30 rounded-md p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-mono-num font-bold text-fuchsia-300">LV.{profile.level}</span>
              <span className="text-slate-600">/</span>
              <span className="font-mono-num text-xs text-slate-300">
                EXP {profile.xp}/{profile.xpToNext}
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono-num text-amber-300 font-bold">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{profile.credits.toLocaleString()}</span>
              <span className="text-[11px] font-normal text-amber-200/80">信用点</span>
            </div>
          </div>
          <div className="w-full h-2 bg-[#09071a] overflow-hidden rounded-xs">
            <div
              className="h-full bg-fuchsia-400 origin-left transition-transform duration-200"
              style={{ transform: `scaleX(${xpPercent / 100})` }}
            />
          </div>
        </div>

        {/* Three Daily Random Tasks */}
        <div className="flex flex-col gap-2.5">
          {missionState.missions.map((m) => {
            const pct = Math.min(1, m.progress / Math.max(1, m.target));
            const isComplete = m.progress >= m.target;
            const canClaim = isComplete && !m.claimed;

            return (
              <div
                key={m.id}
                className={`p-3.5 rounded-md border transition-colors flex flex-col gap-2.5 ${
                  canClaim
                    ? 'bg-[#1a143e] border-amber-400/70'
                    : m.claimed
                      ? 'bg-[#120e29]/75 border-white/10 opacity-75'
                      : 'bg-[#14102e] border-cyan-500/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-100 leading-snug">
                      {m.title}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs font-mono-num">
                      <span className="text-slate-300">
                        {Math.floor(m.progress)} / {m.target} {m.unit}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span
                        className={
                          m.rewardType === 'credits' ? 'text-amber-300' : 'text-fuchsia-300'
                        }
                      >
                        +{m.rewardAmount} {m.rewardType === 'credits' ? '信用点' : '经验'}
                      </span>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="shrink-0">
                    {m.claimed ? (
                      <span className="min-h-[40px] px-3 flex items-center gap-1 text-xs text-cyan-300/80">
                        <Check className="w-4 h-4" />
                        已领取
                      </span>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaimMission(m.id)}
                        className="min-h-[40px] px-3.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        领取奖励
                      </button>
                    ) : (
                      <span className="min-h-[40px] px-2 flex items-center font-mono-num text-xs text-slate-400">
                        {Math.floor(pct * 100)}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Stepped Pixel Progress Bar */}
                <div className="w-full h-2 bg-[#09071a] overflow-hidden rounded-xs">
                  <div
                    className={`h-full origin-left transition-transform duration-150 ${
                      m.claimed
                        ? 'bg-cyan-500/60'
                        : isComplete
                          ? 'bg-amber-400'
                          : 'bg-cyan-400'
                    }`}
                    style={{ transform: `scaleX(${pct})` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* All-Clear 3/3 Bonus Section */}
        <div className="p-3.5 rounded-md bg-[#171136] border border-cyan-400/30 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
              <Award className="w-4 h-4 text-amber-300 shrink-0" />
              <span>完成全部 3 项额外奖励</span>
            </div>
            <div className="text-xs text-slate-300 font-mono-num mt-1">
              +{ALL_CLEAR_BONUS.credits} 信用点 · +{ALL_CLEAR_BONUS.xp} 经验
            </div>
          </div>
          {missionState.allClearClaimed ? (
            <span className="text-xs text-cyan-300/80 flex items-center gap-1 whitespace-nowrap">
              <Check className="w-4 h-4" />
              已领取
            </span>
          ) : (
            <button
              type="button"
              disabled={!canClaimBonus}
              onClick={onClaimAllBonus}
              className={`min-h-[42px] px-3.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                canClaimBonus
                  ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer active:scale-95'
                  : 'bg-[#0c0820] text-slate-500 border border-white/10 cursor-not-allowed'
              }`}
            >
              {canClaimBonus ? '领取全勤奖' : `${claimedCount}/3`}
            </button>
          )}
        </div>

        {/* Footer Actions: Refresh Random Tasks */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={!hasRefreshable}
            onClick={handleRefresh}
            className={`min-h-[44px] px-3.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              hasRefreshable
                ? 'bg-[#19133a] hover:bg-[#231b4f] border-fuchsia-400/40 text-fuchsia-200 cursor-pointer'
                : 'bg-[#110d24] border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {missionState.freeRefreshUsed
                ? `刷新任务 (${REFRESH_COST_CREDITS} 信用点)`
                : '免费刷新任务'}
            </span>
          </button>

          {refreshNotice ? (
            <span className="text-xs text-amber-300 truncate flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {refreshNotice}
            </span>
          ) : (
            <span className="text-xs text-slate-400">每日 0:00 自动重置</span>
          )}
        </div>
      </div>
    </div>
  );
}
