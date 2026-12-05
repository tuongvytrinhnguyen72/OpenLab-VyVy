import { useCallback, useState } from 'react';
import { AcidRainCanvas } from './thanh-phan/khung-ve-axit-mua';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { InfoCard } from './thanh-phan/the-thong-tin';
import { CameraPresetId, SimulationTelemetry } from './kieu-du-lieu/mo-phong';

export function MuaAcidSimulation() {
  const [emissionLevel, setEmissionLevel] = useState<number>(65);
  const [timeSpeed, setTimeSpeed] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraTriggerId, setCameraTriggerId] = useState<number>(0);
  const [resetTriggerId, setResetTriggerId] = useState<number>(0);

  const [telemetry, setTelemetry] = useState<SimulationTelemetry>({
    rainPh: 4.3,
    lakePh: 6.7,
    cloudAcidity: 0.52,
    damageLevel: 0.08,
    activeStage: 1,
  });

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    setCameraPreset(id);
    setCameraTriggerId((n) => n + 1);
  }, []);

  const handleReset = useCallback(() => {
    setEmissionLevel(0);
    setTimeSpeed(1);
    setIsPlaying(true);
    setCameraPreset('overview');
    setCameraTriggerId((n) => n + 1);
    setResetTriggerId((n) => n + 1);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden select-none bg-[#cce6f7] text-slate-900">
      {/* Full-bleed Interactive 3D Viewport (>85% screen space) */}
      <AcidRainCanvas
        emissionLevel={emissionLevel}
        timeSpeed={timeSpeed}
        isPlaying={isPlaying}
        showLabels={showLabels}
        cameraPreset={cameraPreset}
        cameraTriggerId={cameraTriggerId}
        resetTriggerId={resetTriggerId}
        onTelemetry={setTelemetry}
      />

      {/* Top-Left Collapsible Telemetry & Reaction Card */}
      <InfoCard telemetry={telemetry} emissionLevel={emissionLevel} />

      {/* Bottom Floating Control Pill Bar */}
      <ControlDock
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        emissionLevel={emissionLevel}
        onChangeEmission={setEmissionLevel}
        timeSpeed={timeSpeed}
        onChangeTimeSpeed={setTimeSpeed}
        cameraPreset={cameraPreset}
        onSelectCamera={handleSelectCamera}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((s) => !s)}
        onReset={handleReset}
      />
    </main>
  );
}
