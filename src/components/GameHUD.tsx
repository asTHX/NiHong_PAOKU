import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ClipboardList,
  Coins,
  Gamepad2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { RUNNER_SKINS } from '../game/skins';
import { HudSnapshot, MUSIC_TRACKS, SkinId, TrackId } from '../game/types';
import { DailyMissionsModal } from './DailyMissionsModal';
import { SkinShopModal } from './SkinShopModal';
import { TitleLogo } from './TitleLogo';

interface GameHUDProps {
  hud: HudSnapshot;
  showTouchPads: boolean;
  onToggleTouchPads: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onSelectTrack: (track: TrackId) => void;
  onToggleMute: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onJump: () => void;
  onSlide: () => void;
  onOverdrive: () => void;
  onClaimMission: (missionId: string) => void;
  onClaimAllBonus: () => void;
  onRefreshMissions: () => { success: boolean; reason?: string };
  onPurchaseSkin: (skinId: SkinId) => { success: boolean; reason?: string };
  onEquipSkin: (skinId: SkinId) => { success: boolean };
  onPreviewSkin: (skinId: SkinId | null) => void;
}

export function GameHUD({
  hud,
  showTouchPads,
  onToggleTouchPads,
  onStart,
  onPause,
  onResume,
  onReturnTitle,
  onSelectTrack,
  onToggleMute,
  onMoveLeft,
  onMoveRight,
  onJump,
  onSlide,
  onOverdrive,
  onClaimMission,
  onClaimAllBonus,
  onRefreshMissions,
  onPurchaseSkin,
  onEquipSkin,
  onPreviewSkin,
}: GameHUDProps) {
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);

  const currentTrack = MUSIC_TRACKS.find((t) => t.id === hud.trackId) ?? MUSIC_TRACKS[0];
  const overdriveReady = hud.overdriveCharge >= 100 && !hud.overdriveActive;

  const claimableCount =
    hud.dailyMissions.missions.filter((m) => !m.claimed && m.progress >= m.target).length +
    (hud.dailyMissions.missions.every((m) => m.claimed) && !hud.dailyMissions.allClearClaimed ? 1 : 0);
  const completedOrClaimedCount = hud.dailyMissions.missions.filter(
    (m) => m.claimed || m.progress >= m.target,
  ).length;
  const hasAffordableNewSkin = RUNNER_SKINS.some(
    (s) => !hud.profile.ownedSkins.includes(s.id) && hud.profile.credits >= s.price,
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Gentle, Low-Glare Impact Edge Vignette (capped softly at 0.24 opacity) */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: hud.damageFlash * 0.24,
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(244, 63, 94, 0.85) 100%)',
          }}
        />
      )}

      {/* ==================== PLAYING TOP HUD ==================== */}
      {hud.phase === 'playing' && (
        <header className="w-full px-4 sm:px-6 safe-top flex items-start justify-between gap-4">
          {/* Top-Left: Score, Distance, Combo & Armor Bars */}
          <div className="flex flex-col gap-1.5 bg-[#0e0a24]/88 border-2 border-cyan-400/40 rounded-md px-3.5 py-2.5 min-w-[168px] pixel-panel">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono-num text-xl sm:text-2xl font-bold tracking-tight text-cyan-100 leading-none">
                {hud.score.toLocaleString()}
              </span>
              {hud.combo > 1 && (
                <span className="font-mono-num text-sm font-bold text-amber-300">
                  x{hud.combo}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-300 font-mono-num">
              <span>{hud.distance}m</span>
              <span className="text-slate-600">·</span>
              <span>{hud.speedKmh}km/h</span>
              <span className="text-slate-600">·</span>
              <span className="text-cyan-300">{hud.shards}</span>
            </div>

            {/* Armor Pips + Active Buff Labels */}
            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex items-center gap-1" aria-label={`护甲 ${hud.health}/${hud.maxHealth}`}>
                {Array.from({ length: hud.maxHealth }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-6 rounded-xs transition-colors duration-150 ${
                      idx < hud.health ? 'bg-cyan-400' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              {hud.shieldActive && (
                <span className="flex items-center gap-1 text-[11px] font-medium text-cyan-300">
                  <Shield className="w-3.5 h-3.5" />
                  护盾
                </span>
              )}
              {hud.magnetRemaining > 0 && (
                <span className="text-[11px] font-medium text-fuchsia-300">磁力</span>
              )}
            </div>
          </div>

          {/* Top-Right: Beat Visualizer + Touch Pad Toggle + Mute + Pause */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <div
              className="hidden sm:flex items-end gap-1 h-11 px-3 bg-[#0e0a24]/88 border-2 border-fuchsia-500/35 rounded-md pixel-panel"
              aria-hidden="true"
            >
              {[0.55, 0.95, 0.72, 0.85].map((mult, i) => {
                const scaleY = Math.max(0.24, Math.min(1, 0.28 + hud.beatEnergy * mult));
                return (
                  <span
                    key={i}
                    className="w-1.5 h-5 origin-bottom"
                    style={{
                      transform: `scaleY(${scaleY})`,
                      backgroundColor: hud.overdriveActive
                        ? '#fbbf24'
                        : i % 2 === 0
                          ? '#22d3ee'
                          : '#e879f9',
                    }}
                  />
                );
              })}
              <span className="ml-2 text-xs text-slate-200 whitespace-nowrap self-center">
                {currentTrack.title}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleTouchPads}
              aria-label={showTouchPads ? '隐藏屏幕按键' : '显示屏幕按键'}
              title={showTouchPads ? '隐藏屏幕按键' : '显示屏幕按键'}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border-2 transition-colors active:scale-95 ${
                showTouchPads
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                  : 'bg-[#0e0a24]/88 border-white/20 text-slate-300 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? '取消静音' : '静音'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md bg-[#0e0a24]/88 border-2 border-white/20 text-slate-200 hover:text-white transition-colors active:scale-95"
            >
              {hud.muted ? (
                <VolumeX className="w-5 h-5 text-rose-400" />
              ) : (
                <Volume2 className="w-5 h-5 text-cyan-300" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="暂停游戏"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md bg-[#0e0a24]/88 border-2 border-white/20 text-slate-200 hover:text-white transition-colors active:scale-95"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        </header>
      )}

      {/* ==================== FLOATING ACTION / MISSION POPUP ==================== */}
      {hud.phase === 'playing' && hud.popup && (
        <div
          key={hud.popup.id}
          className="fixed top-24 left-1/2 -translate-x-1/2 pointer-events-none"
        >
          <p
            className={`font-pixel text-sm sm:text-base font-bold tracking-wide whitespace-nowrap px-3 py-1 rounded-md bg-[#0e0a24]/85 border ${
              hud.popup.tone === 'amber'
                ? 'text-amber-300 border-amber-400/50'
                : hud.popup.tone === 'pink'
                  ? 'text-fuchsia-300 border-fuchsia-400/50'
                  : hud.popup.tone === 'red'
                    ? 'text-rose-300 border-rose-400/50'
                    : 'text-cyan-200 border-cyan-400/50'
            }`}
          >
            {hud.popup.text}
          </p>
        </div>
      )}

      {/* ==================== PLAYING BOTTOM HUD ==================== */}
      {hud.phase === 'playing' && (
        <div className="w-full px-4 sm:px-6 safe-bottom flex items-end justify-between gap-3">
          {/* Left Thumb Zone */}
          <div className="w-[124px] flex items-center gap-2 pointer-events-auto">
            {showTouchPads && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onMoveLeft();
                  }}
                  aria-label="向左变道"
                  className="min-h-[54px] min-w-[54px] flex items-center justify-center rounded-lg bg-[#0e0a24]/82 border-2 border-cyan-400/50 text-cyan-200 active:scale-95 active:bg-cyan-500/30 transition-transform"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onMoveRight();
                  }}
                  aria-label="向右变道"
                  className="min-h-[54px] min-w-[54px] flex items-center justify-center rounded-lg bg-[#0e0a24]/82 border-2 border-cyan-400/50 text-cyan-200 active:scale-95 active:bg-cyan-500/30 transition-transform"
                >
                  <ArrowRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {/* Center: Overdrive Energy Gauge */}
          <div className="flex-1 max-w-[260px] flex flex-col items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onOverdrive}
              disabled={!overdriveReady}
              className={`w-full min-h-[44px] px-4 py-2 rounded-md border-2 transition-all flex flex-col justify-center gap-1 pixel-panel ${
                overdriveReady
                  ? 'bg-amber-400 border-amber-200 text-slate-950 font-bold cursor-pointer active:scale-95'
                  : hud.overdriveActive
                    ? 'bg-[#2a1707]/90 border-amber-400 text-amber-200'
                    : 'bg-[#0e0a24]/88 border-fuchsia-400/35 text-slate-200 cursor-default'
              }`}
            >
              <div className="w-full flex items-center justify-between text-xs font-medium">
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Zap className="w-3.5 h-3.5" />
                  {hud.overdriveActive
                    ? '超频冲刺中'
                    : overdriveReady
                      ? '点击释放超频'
                      : '超频能量'}
                </span>
                <span className="font-mono-num">
                  {hud.overdriveActive
                    ? `${Math.ceil(hud.overdriveRemaining * 100)}%`
                    : `${hud.overdriveCharge}%`}
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#070516] overflow-hidden">
                <div
                  className={`h-full transition-transform duration-100 origin-left ${
                    hud.overdriveActive || overdriveReady ? 'bg-amber-300' : 'bg-cyan-400'
                  }`}
                  style={{
                    transform: `scaleX(${
                      hud.overdriveActive ? hud.overdriveRemaining : hud.overdriveCharge / 100
                    })`,
                  }}
                />
              </div>
            </button>
          </div>

          {/* Right Thumb Zone */}
          <div className="w-[124px] flex items-center justify-end gap-2 pointer-events-auto">
            {showTouchPads && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSlide();
                  }}
                  aria-label="滑铲"
                  className="min-h-[54px] min-w-[54px] flex items-center justify-center rounded-lg bg-[#0e0a24]/82 border-2 border-fuchsia-400/55 text-fuchsia-200 active:scale-95 active:bg-fuchsia-500/30 transition-transform"
                >
                  <ArrowDown className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onJump();
                  }}
                  aria-label="跳跃"
                  className="min-h-[54px] min-w-[54px] flex items-center justify-center rounded-lg bg-[#0e0a24]/82 border-2 border-cyan-400/50 text-cyan-200 active:scale-95 active:bg-cyan-500/30 transition-transform"
                >
                  <ArrowUp className="w-6 h-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== TITLE SCREEN OVERLAY ==================== */}
      {hud.phase === 'title' && (
        <div className="fixed inset-0 flex flex-col justify-between items-center px-4 sm:px-6 safe-top safe-bottom pointer-events-none">
          {/* Top Bar: Profile + Best Score | Daily Missions + Audio */}
          <div className="w-full max-w-4xl flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs text-slate-200 font-mono-num bg-[#0e0a24]/88 border-2 border-cyan-500/35 rounded-md px-3 py-2 pixel-panel flex items-center gap-2.5">
              <span className="text-fuchsia-300 font-bold">LV.{hud.profile.level}</span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1 text-amber-300">
                <Coins className="w-3.5 h-3.5" />
                {hud.profile.credits.toLocaleString()}
              </span>
              <span className="hidden sm:inline text-slate-600">·</span>
              <span className="hidden sm:inline text-slate-300">
                最高 {hud.bestScore.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  setMissionsOpen(false);
                  setShopOpen(true);
                }}
                className={`min-h-[44px] px-3 flex items-center gap-1.5 rounded-md border-2 text-xs font-medium transition-colors cursor-pointer pixel-panel whitespace-nowrap ${
                  hasAffordableNewSkin
                    ? 'bg-[#211548] border-amber-400 text-amber-200 hover:bg-[#2c1c5d]'
                    : 'bg-[#0e0a24]/88 border-cyan-400/45 text-slate-100 hover:border-fuchsia-400'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-fuchsia-300" />
                <span>皮肤商店</span>
                <span className="font-mono-num text-cyan-300">
                  {hud.profile.ownedSkins.length}/{RUNNER_SKINS.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShopOpen(false);
                  setMissionsOpen(true);
                }}
                className={`min-h-[44px] px-3 flex items-center gap-1.5 rounded-md border-2 text-xs font-medium transition-colors cursor-pointer pixel-panel whitespace-nowrap ${
                  claimableCount > 0
                    ? 'bg-[#211548] border-amber-400 text-amber-200 hover:bg-[#2c1c5d]'
                    : 'bg-[#0e0a24]/88 border-fuchsia-400/45 text-slate-100 hover:border-cyan-400'
                }`}
              >
                <ClipboardList className="w-4 h-4 text-cyan-300" />
                <span>每日任务</span>
                <span className="font-mono-num text-amber-300">
                  {claimableCount > 0 ? `可领 ${claimableCount}` : `${completedOrClaimedCount}/3`}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? '开启音乐' : '静音'}
                className="min-h-[44px] min-w-[44px] px-3 flex items-center gap-1.5 rounded-md bg-[#0e0a24]/88 border-2 border-white/20 text-slate-200 hover:text-white transition-colors cursor-pointer pixel-panel"
              >
                {hud.muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-300" />
                )}
                <span className="hidden sm:inline text-xs whitespace-nowrap">
                  {hud.muted ? '已静音' : '电音'}
                </span>
              </button>
            </div>
          </div>

          {/* Center-Top Pixel Title Lockup */}
          <div className="flex flex-col items-center -mt-4 sm:-mt-8">
            <TitleLogo beatEnergy={hud.beatEnergy} />
          </div>

          {/* Bottom Interactive Action Cluster */}
          <div className="w-full max-w-md flex flex-col items-center gap-3.5 pointer-events-auto">
            {/* Electronic Music Track Selector */}
            <div className="w-full bg-[#0e0a24]/90 border-2 border-fuchsia-500/35 rounded-md p-2 flex flex-col gap-2 pixel-panel">
              <div className="flex items-center justify-between px-1.5 pt-0.5 text-xs text-slate-300">
                <span className="flex items-center gap-1.5 text-cyan-200 font-medium">
                  <Music2 className="w-3.5 h-3.5 text-cyan-400" />
                  背景电子乐曲
                </span>
                <span className="font-mono-num text-fuchsia-300">{currentTrack.bpm} BPM</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MUSIC_TRACKS.map((track) => {
                  const active = track.id === hud.trackId;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onSelectTrack(track.id)}
                      className={`min-h-[46px] px-2 py-1.5 rounded-sm text-left transition-colors border-2 flex flex-col justify-center cursor-pointer ${
                        active
                          ? 'bg-[#1a1847] border-cyan-400 text-white'
                          : 'bg-[#0a071b] border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#141033]'
                      }`}
                    >
                      <span className="text-xs font-semibold truncate">{track.title}</span>
                      <span className="text-[11px] text-slate-400 truncate font-mono-num">
                        {track.bpm} BPM
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Start CTA */}
            <button
              type="button"
              onClick={onStart}
              className="w-full min-h-[54px] rounded-md bg-cyan-400 hover:bg-cyan-300 border-2 border-cyan-200 text-slate-950 font-bold text-base tracking-wider flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap pixel-panel"
            >
              <Play className="w-5 h-5 fill-current" />
              开始奔跑
            </button>

            {/* Single Flat Control Hint Line */}
            <p className="text-xs text-slate-300 text-center bg-[#0e0a24]/82 px-3 py-1.5 rounded-sm border border-white/10">
              滑动屏幕 / WASD 变道 · 上滑跳跃(二段跳) · 下滑滑铲 · Esc 暂停
            </p>
          </div>
        </div>
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {hud.phase === 'paused' && !missionsOpen && !shopOpen && (
        <div className="fixed inset-0 bg-[#060412]/80 flex items-center justify-center p-5 pointer-events-auto">
          <div className="w-full max-w-sm bg-[#0f0b24] border-2 border-cyan-400/50 rounded-lg p-6 flex flex-col gap-5 pixel-panel">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">已暂停</h2>
              <span className="font-mono-num text-sm text-cyan-300">
                {hud.score.toLocaleString()} 分
              </span>
            </div>

            {/* Track Switcher */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-slate-400">切换电音曲目</span>
              <div className="grid grid-cols-3 gap-1.5">
                {MUSIC_TRACKS.map((track) => {
                  const active = track.id === hud.trackId;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onSelectTrack(track.id)}
                      className={`min-h-[44px] px-2 py-1.5 rounded-sm border-2 text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1a1847] border-cyan-400 text-white'
                          : 'bg-[#0a071b] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-medium truncate">{track.title}</div>
                      <div className="text-[10px] font-mono-num text-slate-400">{track.bpm}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full min-h-[48px] rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                继续游戏
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className="min-h-[46px] px-2 rounded-md bg-[#1a133d] hover:bg-[#231a52] text-cyan-200 font-medium text-xs flex items-center justify-center gap-1.5 border border-cyan-400/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4 text-fuchsia-300 shrink-0" />
                  <span>皮肤商店</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMissionsOpen(true)}
                  className="min-h-[46px] px-2 rounded-md bg-[#1a133d] hover:bg-[#231a52] text-amber-200 font-medium text-xs flex items-center justify-center gap-1.5 border border-fuchsia-400/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ClipboardList className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>
                    每日任务 {claimableCount > 0 ? `(${claimableCount})` : `(${completedOrClaimedCount}/3)`}
                  </span>
                </button>
              </div>
              <button
                type="button"
                onClick={onStart}
                className="w-full min-h-[46px] rounded-md bg-[#161133] hover:bg-[#211a4a] text-slate-100 font-medium text-sm flex items-center justify-center gap-2 border border-white/15 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                重新开始
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[44px] rounded-md bg-transparent hover:bg-white/5 text-slate-400 hover:text-slate-200 text-sm transition-colors cursor-pointer"
              >
                返回标题
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== GAME OVER MODAL ==================== */}
      {hud.phase === 'gameover' && !missionsOpen && !shopOpen && (
        <div className="fixed inset-0 bg-[#060412]/82 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto bg-[#0f0b24] border-2 border-fuchsia-400/55 rounded-lg p-5 flex flex-col gap-4 pixel-panel">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">奔跑结束</h2>
                {hud.isNewBest && (
                  <span className="text-xs font-bold text-amber-300">刷新纪录</span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono-num">
                最高 {hud.bestScore.toLocaleString()} 分 · 最远 {hud.bestDistance}m
              </p>
            </div>

            {/* Numeric Run Summary */}
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 py-3 border-y border-white/10">
              <div>
                <div className="text-xs text-slate-400">本次得分</div>
                <div className="font-mono-num text-xl font-bold text-cyan-300 mt-0.5">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">奔跑距离</div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {hud.distance}m
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">收集芯片</div>
                <div className="font-mono-num text-base font-semibold text-fuchsia-300 mt-0.5">
                  {hud.shards}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">最高连击</div>
                <div className="font-mono-num text-base font-semibold text-amber-300 mt-0.5">
                  x{hud.maxCombo}
                </div>
              </div>
            </div>

            {/* Run Currency & XP Earned */}
            {hud.lastRunReward && (
              <div className="flex items-center justify-between text-xs font-mono-num bg-[#161133] border border-cyan-500/25 rounded-md px-3 py-2">
                <span className="text-slate-300">
                  LV.{hud.profile.level} {hud.lastRunReward.leveledUp ? '升级!' : ''}
                </span>
                <span className="text-amber-300">
                  +{hud.lastRunReward.credits} 信用点 · +{hud.lastRunReward.xp} 经验
                </span>
              </div>
            )}

            {/* Inline Daily Missions Quick-Claim Strip */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-cyan-200 font-medium">每日任务进度</span>
                <button
                  type="button"
                  onClick={() => setMissionsOpen(true)}
                  className="text-fuchsia-300 hover:text-fuchsia-200 underline underline-offset-2 cursor-pointer"
                >
                  查看全部
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {hud.dailyMissions.missions.map((m) => {
                  const done = m.progress >= m.target;
                  const canClaim = done && !m.claimed;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-sm bg-[#14102e] border border-white/10 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-200 truncate">{m.title}</div>
                        <div className="font-mono-num text-[11px] text-slate-400">
                          {Math.floor(m.progress)}/{m.target} {m.unit} · +{m.rewardAmount}{' '}
                          {m.rewardType === 'credits' ? '信用点' : '经验'}
                        </div>
                      </div>
                      {m.claimed ? (
                        <span className="text-cyan-300/80 flex items-center gap-0.5 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          已领
                        </span>
                      ) : canClaim ? (
                        <button
                          type="button"
                          onClick={() => onClaimMission(m.id)}
                          className="min-h-[34px] px-2.5 rounded-sm bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shrink-0 cursor-pointer"
                        >
                          领取
                        </button>
                      ) : (
                        <span className="font-mono-num text-slate-400 shrink-0">
                          {Math.floor((m.progress / Math.max(1, m.target)) * 100)}%
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onStart}
                className="w-full min-h-[48px] rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                再来一局
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className={`min-h-[44px] px-2 rounded-md text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    hasAffordableNewSkin
                      ? 'bg-[#211548] hover:bg-[#2c1c5d] border-amber-400 text-amber-200'
                      : 'bg-[#1a133d] hover:bg-[#231a52] border-fuchsia-400/40 text-cyan-200'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                  皮肤商店
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="min-h-[44px] px-2 rounded-md bg-[#161133] hover:bg-[#211a4a] text-slate-200 text-xs border border-white/15 transition-colors cursor-pointer"
                >
                  返回标题
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DAILY MISSIONS MODAL ==================== */}
      {missionsOpen && hud.phase !== 'playing' && (
        <DailyMissionsModal
          profile={hud.profile}
          missionState={hud.dailyMissions}
          onClose={() => setMissionsOpen(false)}
          onClaimMission={onClaimMission}
          onClaimAllBonus={onClaimAllBonus}
          onRefreshMissions={onRefreshMissions}
        />
      )}

      {/* ==================== CHARACTER SKIN SHOP MODAL ==================== */}
      {shopOpen && hud.phase !== 'playing' && (
        <SkinShopModal
          profile={hud.profile}
          onClose={() => setShopOpen(false)}
          onPurchaseSkin={onPurchaseSkin}
          onEquipSkin={onEquipSkin}
          onPreviewSkin={onPreviewSkin}
          onOpenMissions={() => setMissionsOpen(true)}
        />
      )}
    </div>
  );
}
