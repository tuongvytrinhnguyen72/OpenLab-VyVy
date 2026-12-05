import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomControlDock } from './thanh-phan/thanh-doc-dieu-khien-duoi';
import { EnergyHudCard } from './thanh-phan/the-hud-nang-luong';
import { PhysicsViewport } from './thanh-phan/khung-nhin-vat-ly';
import {
  computeEnergy,
  SCENES,
  type SceneId,
  type SceneParams,
} from './vat-ly/nang-luong';

export function CoNang3DSimulation() {
  const [activeScene, setActiveScene] = useState<SceneId>('car');
  const [sceneParams, setSceneParams] = useState<Record<SceneId, SceneParams>>({
    car: { ...SCENES.car.defaults },
    paraglider: { ...SCENES.paraglider.defaults },
    satellite: { ...SCENES.satellite.defaults },
  });
  const [isPlaying, setIsPlaying] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [isParamsOpen, setIsParamsOpen] = useState(false);
  const [isHudCollapsed, setIsHudCollapsed] = useState(false);

  // Tracks real-time object position from Three.js without causing frame-by-frame React renders
  const livePositionsRef = useRef<Record<SceneId, number>>({
    car: SCENES.car.defaults.position,
    paraglider: SCENES.paraglider.defaults.position,
    satellite: SCENES.satellite.defaults.position,
  });
  const lastUserPosEditRef = useRef(0);

  const currentParams = sceneParams[activeScene];

  const energy = useMemo(
    () => computeEnergy(activeScene, currentParams),
    [activeScene, currentParams]
  );

  const syncLivePosition = useCallback((sceneId: SceneId) => {
    const liveRounded = Math.round(livePositionsRef.current[sceneId]);
    setSceneParams((prev) => {
      if (Math.round(prev[sceneId].position) === liveRounded) return prev;
      return {
        ...prev,
        [sceneId]: {
          ...prev[sceneId],
          position: liveRounded,
        },
      };
    });
  }, []);

  const handleChangeParam = useCallback(
    (key: 'v' | 'h' | 'm' | 'vOpposite', value: number) => {
      setSceneParams((prev) => ({
        ...prev,
        [activeScene]: {
          ...prev[activeScene],
          [key]: value,
        },
      }));
    },
    [activeScene]
  );

  const handleChangePosition = useCallback(
    (value: number) => {
      lastUserPosEditRef.current = performance.now();
      livePositionsRef.current[activeScene] = value;
      setSceneParams((prev) => ({
        ...prev,
        [activeScene]: {
          ...prev[activeScene],
          position: value,
          positionRev: prev[activeScene].positionRev + 1,
        },
      }));
    },
    [activeScene]
  );

  const handleResetParams = useCallback(() => {
    const def = SCENES[activeScene].defaults;
    lastUserPosEditRef.current = performance.now();
    livePositionsRef.current[activeScene] = def.position;
    setSceneParams((prev) => ({
      ...prev,
      [activeScene]: {
        ...def,
        positionRev: prev[activeScene].positionRev + 1,
      },
    }));
  }, [activeScene]);

  const handleSelectScene = useCallback(
    (id: SceneId) => {
      setActiveScene(id);
      syncLivePosition(id);
    },
    [syncLivePosition]
  );

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((p) => {
      if (p) syncLivePosition(activeScene);
      return !p;
    });
  }, [activeScene, syncLivePosition]);

  const handleToggleParams = useCallback(() => {
    setIsParamsOpen((o) => {
      if (!o) syncLivePosition(activeScene);
      return !o;
    });
  }, [activeScene, syncLivePosition]);

  // Gently keep position slider in sync with the live moving object only while the popover is open
  useEffect(() => {
    if (!isParamsOpen || !isPlaying) return;
    const id = window.setInterval(() => {
      if (performance.now() - lastUserPosEditRef.current < 350) return;
      syncLivePosition(activeScene);
    }, 180);
    return () => window.clearInterval(id);
  }, [isParamsOpen, isPlaying, activeScene, syncLivePosition]);

  // Subtle keyboard shortcuts: 1/2/3 to switch scenes, Space to pause/resume
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') handleSelectScene('car');
      else if (e.key === '2') handleSelectScene('paraglider');
      else if (e.key === '3') handleSelectScene('satellite');
      else if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectScene, handleTogglePlay]);

  return (
    <main className="relative h-full w-full overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Full-viewport interactive 3D simulation (>90% screen area) */}
      <PhysicsViewport
        activeScene={activeScene}
        params={currentParams}
        isPlaying={isPlaying}
        showAnnotations={showAnnotations}
        livePositionsRef={livePositionsRef}
      />

      {/* Top-left compact glassmorphism Energy Card */}
      <EnergyHudCard
        activeScene={activeScene}
        energy={energy}
        isCollapsed={isHudCollapsed}
        onToggleCollapse={() => setIsHudCollapsed((c) => !c)}
      />

      {/* Bottom-center floating pill control bar + on-demand Parameters popover */}
      <BottomControlDock
        activeScene={activeScene}
        params={currentParams}
        isPlaying={isPlaying}
        isParamsOpen={isParamsOpen}
        showAnnotations={showAnnotations}
        onSelectScene={handleSelectScene}
        onTogglePlay={handleTogglePlay}
        onToggleParams={handleToggleParams}
        onToggleAnnotations={() => setShowAnnotations((a) => !a)}
        onChangeParam={handleChangeParam}
        onChangePosition={handleChangePosition}
        onResetParams={handleResetParams}
      />
    </main>
  );
}
