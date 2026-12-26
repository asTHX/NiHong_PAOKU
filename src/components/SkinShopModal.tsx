import { useEffect, useState } from 'react';
import { Check, ClipboardList, Coins, Lock, ShoppingBag, Sparkles, X } from 'lucide-react';
import { getSkinById, RUNNER_SKINS, RunnerSkinMeta } from '../game/skins';
import { PlayerProfile, SkinId } from '../game/types';

interface SkinShopModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onPurchaseSkin: (skinId: SkinId) => { success: boolean; reason?: string };
  onEquipSkin: (skinId: SkinId) => { success: boolean };
  onPreviewSkin: (skinId: SkinId | null) => void;
  onOpenMissions: () => void;
}

/**
 * Crisp 16x16 Pixel-Art Cyberpunk Character Portrait matching each 3D voxel skin's headgear, visor, and jacket.
 */
function PixelSkinSprite({ skin, size = 68 }: { skin: RunnerSkinMeta; size?: number }) {
  const { jacketHex, underSuitHex, primaryNeonHex, secondaryNeonHex, visorHex, chromeHex } = skin.palette;

  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="block shrink-0"
      role="img"
      aria-label={skin.name}
    >
      {/* Subtle pixel cyber backdrop */}
      <rect x="0" y="0" width="16" height="16" fill="#09071a" />
      <rect x="1" y="13" width="14" height="2" fill="#131030" />

      {/* Backgear hints behind silhouette */}
      {skin.backgear === 'cyber_katana' && (
        <>
          <rect x="12" y="2" width="1" height="2" fill={secondaryNeonHex} />
          <rect x="11" y="4" width="2" height="1" fill={chromeHex} />
          <rect x="11" y="5" width="1" height="3" fill={primaryNeonHex} />
          <rect x="3" y="10" width="1" height="2" fill={primaryNeonHex} />
        </>
      )}
      {skin.backgear === 'wing_pack' && (
        <>
          <rect x="1" y="6" width="3" height="1" fill={primaryNeonHex} />
          <rect x="2" y="8" width="2" height="1" fill={secondaryNeonHex} />
          <rect x="12" y="6" width="3" height="1" fill={primaryNeonHex} />
          <rect x="12" y="8" width="2" height="1" fill={secondaryNeonHex} />
        </>
      )}
      {skin.backgear === 'halo_ring' && (
        <>
          <rect x="3" y="4" width="1" height="1" fill={primaryNeonHex} />
          <rect x="12" y="4" width="1" height="1" fill={primaryNeonHex} />
          <rect x="2" y="7" width="1" height="1" fill={secondaryNeonHex} />
          <rect x="13" y="7" width="1" height="1" fill={secondaryNeonHex} />
        </>
      )}
      {skin.backgear === 'cyber_tail' && (
        <>
          <rect x="12" y="10" width="2" height="1" fill={jacketHex} />
          <rect x="13" y="9" width="2" height="1" fill={primaryNeonHex} />
        </>
      )}
      {skin.backgear === 'holo_cape' && (
        <>
          <rect x="3" y="8" width="1" height="5" fill={primaryNeonHex} />
          <rect x="12" y="8" width="1" height="5" fill={primaryNeonHex} />
        </>
      )}

      {/* Headgear Variants */}
      {skin.headgear === 'cyber_crest' && (
        <>
          <rect x="7" y="1" width="2" height="2" fill={primaryNeonHex} />
          <rect x="4" y="4" width="1" height="2" fill={primaryNeonHex} />
          <rect x="11" y="4" width="1" height="2" fill={primaryNeonHex} />
        </>
      )}
      {skin.headgear === 'ronin_kasa' && (
        <>
          <rect x="6" y="1" width="4" height="1" fill={primaryNeonHex} />
          <rect x="4" y="2" width="8" height="1" fill={underSuitHex} />
          <rect x="2" y="3" width="12" height="1" fill={jacketHex} />
          <rect x="1" y="4" width="14" height="1" fill={primaryNeonHex} />
        </>
      )}
      {skin.headgear === 'neko_ears' && (
        <>
          <rect x="4" y="1" width="2" height="2" fill={jacketHex} />
          <rect x="5" y="2" width="1" height="1" fill={primaryNeonHex} />
          <rect x="10" y="1" width="2" height="2" fill={jacketHex} />
          <rect x="10" y="2" width="1" height="1" fill={primaryNeonHex} />
          <rect x="6" y="2" width="4" height="1" fill={chromeHex} />
        </>
      )}
      {skin.headgear === 'hood_cowl' && (
        <>
          <rect x="4" y="2" width="8" height="1" fill={jacketHex} />
          <rect x="4" y="3" width="8" height="1" fill={primaryNeonHex} />
          <rect x="4" y="4" width="1" height="4" fill={jacketHex} />
          <rect x="11" y="4" width="1" height="4" fill={jacketHex} />
        </>
      )}
      {skin.headgear === 'valkyrie_wings' && (
        <>
          <rect x="3" y="2" width="1" height="3" fill={primaryNeonHex} />
          <rect x="12" y="2" width="1" height="3" fill={primaryNeonHex} />
          <rect x="6" y="2" width="4" height="1" fill={secondaryNeonHex} />
        </>
      )}
      {skin.headgear === 'pixel_crown' && (
        <>
          <rect x="5" y="1" width="1" height="1" fill={primaryNeonHex} />
          <rect x="7" y="1" width="2" height="1" fill={primaryNeonHex} />
          <rect x="10" y="1" width="1" height="1" fill={primaryNeonHex} />
          <rect x="5" y="2" width="6" height="1" fill={primaryNeonHex} />
          <rect x="7" y="2" width="2" height="1" fill={secondaryNeonHex} />
        </>
      )}

      {/* Helmet Shell & Glowing Cyber Visor */}
      <rect x="5" y="3" width="6" height="4" fill={jacketHex} />
      <rect x="5" y="4" width="6" height="2" fill={visorHex} />
      <rect x="6" y="4" width="2" height="1" fill="#ffffff" fillOpacity="0.6" />

      {/* High Neon Collar */}
      <rect x="4" y="7" width="8" height="1" fill={primaryNeonHex} />

      {/* Tech Jacket Torso & Arms */}
      <rect x="4" y="8" width="8" height="4" fill={jacketHex} />
      <rect x="6" y="8" width="4" height="4" fill={underSuitHex} />
      <rect x="7" y="8" width="2" height="3" fill={secondaryNeonHex} />
      <rect x="3" y="8" width="1" height="3" fill={jacketHex} />
      <rect x="3" y="11" width="1" height="1" fill={primaryNeonHex} />
      <rect x="12" y="8" width="1" height="3" fill={jacketHex} />
      <rect x="12" y="11" width="1" height="1" fill={primaryNeonHex} />

      {/* Cyber Legs & Glowing Boot Soles */}
      <rect x="5" y="12" width="2" height="2" fill={underSuitHex} />
      <rect x="9" y="12" width="2" height="2" fill={underSuitHex} />
      <rect x="5" y="14" width="2" height="1" fill={secondaryNeonHex} />
      <rect x="9" y="14" width="2" height="1" fill={secondaryNeonHex} />
    </svg>
  );
}

export function SkinShopModal({
  profile,
  onClose,
  onPurchaseSkin,
  onEquipSkin,
  onPreviewSkin,
  onOpenMissions,
}: SkinShopModalProps) {
  const [selectedId, setSelectedId] = useState<SkinId>(profile.equippedSkin);
  const [notice, setNotice] = useState<{ text: string; tone: 'cyan' | 'amber' | 'rose' } | null>(null);

  const selectedSkin = getSkinById(selectedId);
  const isOwned = profile.ownedSkins.includes(selectedSkin.id);
  const isEquipped = profile.equippedSkin === selectedSkin.id;
  const canAfford = profile.credits >= selectedSkin.price;
  const missingCredits = Math.max(0, selectedSkin.price - profile.credits);

  // Live 3D runner preview while browsing skins; restore equipped skin when closing shop
  useEffect(() => {
    onPreviewSkin(selectedId);
    return () => {
      onPreviewSkin(null);
    };
  }, [selectedId, onPreviewSkin]);

  const handleSelect = (id: SkinId) => {
    setSelectedId(id);
    setNotice(null);
  };

  const handleAction = () => {
    if (isEquipped) return;
    if (isOwned) {
      const res = onEquipSkin(selectedSkin.id);
      if (res.success) {
        setNotice({ text: `已装备「${selectedSkin.name}」`, tone: 'cyan' });
      }
      return;
    }

    const res = onPurchaseSkin(selectedSkin.id);
    if (res.success) {
      setNotice({ text: `解锁并装备「${selectedSkin.name}」!`, tone: 'amber' });
    } else if (res.reason) {
      setNotice({ text: res.reason, tone: 'rose' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 bg-[#060412]/82 flex items-center justify-center p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="角色皮肤商店"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#0f0b24] border-2 border-fuchsia-400/55 rounded-lg p-5 flex flex-col gap-4 pixel-panel">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-fuchsia-300" />
              <h2 className="font-display text-xl font-bold text-cyan-200 tracking-wide">
                角色皮肤商店
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 font-mono-num">
              已拥有 {profile.ownedSkins.length}/{RUNNER_SKINS.length} · 点击卡片实时预览 3D 造型
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭商店"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md bg-[#19133a] border border-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Credits Balance Strip */}
        <div className="bg-[#161133] border border-cyan-400/30 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono-num">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="text-base font-bold text-amber-300">
              {profile.credits.toLocaleString()}
            </span>
            <span className="text-xs text-amber-200/80">信用点 (Credits)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMissions();
            }}
            className="min-h-[36px] px-2.5 rounded-sm bg-[#21194a] hover:bg-[#2c2163] border border-fuchsia-400/35 text-xs text-cyan-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5 text-fuchsia-300" />
            每日任务赚点
          </button>
        </div>

        {/* Pixel Skins Catalog Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {RUNNER_SKINS.map((skin) => {
            const owned = profile.ownedSkins.includes(skin.id);
            const equipped = profile.equippedSkin === skin.id;
            const selected = selectedId === skin.id;

            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => handleSelect(skin.id)}
                className={`p-2.5 rounded-md border-2 text-left flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#1c1545] border-cyan-400'
                    : equipped
                      ? 'bg-[#171236] border-fuchsia-400/60 hover:border-cyan-400/70'
                      : 'bg-[#120e2a] border-white/12 hover:border-white/30'
                }`}
              >
                <div className="relative p-1 bg-[#09071a] border border-white/10 rounded-xs">
                  <PixelSkinSprite skin={skin} size={64} />
                  {!owned && (
                    <span
                      className="absolute top-1 right-1 bg-[#09071a]/90 p-0.5 border border-white/15"
                      aria-hidden="true"
                    >
                      <Lock className="w-3 h-3 text-slate-400" />
                    </span>
                  )}
                </div>

                <div className="w-full text-center">
                  <div className="text-xs font-bold text-slate-100 truncate">{skin.name}</div>
                  <div className="font-mono-num text-[10px] text-slate-400 truncate mt-0.5">
                    {skin.codename}
                  </div>
                </div>

                {/* Status / Price Row */}
                <div className="w-full pt-1 border-t border-white/10 flex items-center justify-center text-[11px] font-mono-num">
                  {equipped ? (
                    <span className="text-cyan-300 font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      装备中
                    </span>
                  ) : owned ? (
                    <span className="text-slate-300">已拥有</span>
                  ) : (
                    <span
                      className={`flex items-center gap-1 font-bold ${
                        profile.credits >= skin.price ? 'text-amber-300' : 'text-rose-300/90'
                      }`}
                    >
                      <Coins className="w-3 h-3" />
                      {skin.price}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Skin Detail & Purchase / Equip Footer */}
        <div className="bg-[#151032] border-2 border-cyan-500/35 rounded-md p-3.5 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className="p-1 bg-[#09071a] border border-white/15 rounded-xs shrink-0">
              <PixelSkinSprite skin={selectedSkin} size={56} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white truncate">{selectedSkin.name}</h3>
                <span className="font-mono-num text-[11px] text-fuchsia-300 shrink-0">
                  {selectedSkin.codename}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {selectedSkin.description}
              </p>
              <div className="text-[11px] text-cyan-300/90 mt-1.5 flex items-center gap-1">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{selectedSkin.accessoryLabel}</span>
              </div>
            </div>
          </div>

          {notice && (
            <p
              className={`text-xs font-medium px-2.5 py-1.5 rounded-xs bg-[#0c0820] border ${
                notice.tone === 'amber'
                  ? 'text-amber-300 border-amber-400/40'
                  : notice.tone === 'rose'
                    ? 'text-rose-300 border-rose-400/40'
                    : 'text-cyan-200 border-cyan-400/40'
              }`}
            >
              {notice.text}
            </p>
          )}

          <button
            type="button"
            onClick={handleAction}
            disabled={isEquipped || (!isOwned && !canAfford)}
            className={`w-full min-h-[48px] rounded-md font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
              isEquipped
                ? 'bg-[#1a153a] border-2 border-cyan-400/40 text-cyan-300 cursor-default'
                : isOwned
                  ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer active:scale-[0.98]'
                  : canAfford
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer active:scale-[0.98]'
                    : 'bg-[#100c24] border border-white/15 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isEquipped ? (
              <>
                <Check className="w-4 h-4" />
                当前已装备
              </>
            ) : isOwned ? (
              <>立即装备「{selectedSkin.name}」</>
            ) : canAfford ? (
              <>
                <Coins className="w-4 h-4" />
                消耗 {selectedSkin.price} 信用点购买并装备
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                信用点不足 (还差 {missingCredits})
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
