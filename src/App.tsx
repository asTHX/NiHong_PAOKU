import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { CyberGameEngine } from './game/gameEngine';
import { HudSnapshot, SkinId, TrackId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  bestScore: 0,
  distance: 0,
  bestDistance: 0,
  shards: 0,
  combo: 1,
  maxCombo: 1,
  speedKmh: 115,
  health: 3,
  maxHealth: 3,
  overdriveCharge: 0,
  overdriveActive: false,
  overdriveRemaining: 0,
  shieldActive: false,
  magnetRemaining: 0,
  beatEnergy: 0,
  muted: false,
  trackId: 'pulse',
  popup: null,
  damageFlash: 0,
  isNewBest: false,
  profile: {
    level: 1,
    xp: 0,
    xpToNext: 200,
    credits: 0,
    ownedSkins: ['neon_runner'],
    equippedSkin: 'neon_runner',
  },
  dailyMissions: {
    dateKey: '',
    missions: [],
    allClearClaimed: false,
    freeRefreshUsed: false,
  },
  lastRunReward: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CyberGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState(false);

  const [showTouchPads, setShowTouchPads] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768;
  });

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    try {
      const engine = new CyberGameEngine(container, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => engineRef.current?.startGame(), []);
  const handlePause = useCallback(() => engineRef.current?.pauseGame(), []);
  const handleResume = useCallback(() => engineRef.current?.resumeGame(), []);
  const handleReturnTitle = useCallback(() => engineRef.current?.returnToTitle(), []);
  const handleSelectTrack = useCallback((track: TrackId) => engineRef.current?.setTrack(track), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleMoveLeft = useCallback(() => engineRef.current?.triggerMoveLeft(), []);
  const handleMoveRight = useCallback(() => engineRef.current?.triggerMoveRight(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleSlide = useCallback(() => engineRef.current?.triggerSlide(), []);
  const handleOverdrive = useCallback(() => engineRef.current?.triggerOverdrive(), []);
  const handleToggleTouchPads = useCallback(() => setShowTouchPads((prev) => !prev), []);
  const handleClaimMission = useCallback((id: string) => engineRef.current?.claimMission(id), []);
  const handleClaimAllBonus = useCallback(() => engineRef.current?.claimAllClearBonus(), []);
  const handleRefreshMissions = useCallback(
    () => engineRef.current?.refreshDailyMissions() ?? { success: false },
    [],
  );
  const handlePurchaseSkin = useCallback(
    (skinId: SkinId) => engineRef.current?.purchaseSkin(skinId) ?? { success: false },
    [],
  );
  const handleEquipSkin = useCallback(
    (skinId: SkinId) => engineRef.current?.equipSkin(skinId) ?? { success: false },
    [],
  );
  const handlePreviewSkin = useCallback(
    (skinId: SkinId | null) => engineRef.current?.previewSkin(skinId),
    [],
  );

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[#09071a]">
      {/* Dedicated isolated WebGL canvas mount with crisp pixel-art rendering */}
      <div ref={canvasMountRef} className="pixel-canvas-host absolute inset-0 w-full h-full" />

      {webglError ? (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-[#09071a]">
          <h1 className="font-display text-2xl font-bold text-cyan-300">霓虹极速 · NEON PULSE</h1>
          <p className="mt-3 text-sm text-slate-300 max-w-sm">
            当前浏览器环境暂不支持 WebGL 3D 渲染，请开启硬件加速或更换支持 WebGL2 的浏览器后重试。
          </p>
        </div>
      ) : (
        <GameHUD
          hud={hud}
          showTouchPads={showTouchPads}
          onToggleTouchPads={handleToggleTouchPads}
          onStart={handleStart}
          onPause={handlePause}
          onResume={handleResume}
          onReturnTitle={handleReturnTitle}
          onSelectTrack={handleSelectTrack}
          onToggleMute={handleToggleMute}
          onMoveLeft={handleMoveLeft}
          onMoveRight={handleMoveRight}
          onJump={handleJump}
          onSlide={handleSlide}
          onOverdrive={handleOverdrive}
          onClaimMission={handleClaimMission}
          onClaimAllBonus={handleClaimAllBonus}
          onRefreshMissions={handleRefreshMissions}
          onPurchaseSkin={handlePurchaseSkin}
          onEquipSkin={handleEquipSkin}
          onPreviewSkin={handlePreviewSkin}
        />
      )}
    </main>
  );
}
