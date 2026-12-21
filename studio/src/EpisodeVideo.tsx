import React, {useLayoutEffect} from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import ActiveHero from './episodes/ActiveHero';
import {RenderProps, SceneCue} from './types';

const CameraRig: React.FC<{progress: number; preset: number; explode: number; shortMode?: boolean}> = ({
  progress,
  preset,
  explode,
  shortMode,
}) => {
  const {camera} = useThree();
  useLayoutEffect(() => {
    const baseDist = shortMode ? 6.6 : 5.6;
    const angle = progress * Math.PI * 0.8 + (preset % 5) * 1.15;
    const elev = 2.0 + Math.sin(progress * Math.PI * 2 + preset) * 0.75 + explode * 0.65;
    const radius = baseDist - explode * 0.4;
    camera.position.set(Math.cos(angle) * radius, elev, Math.sin(angle) * radius);
    camera.lookAt(0, explode * 0.25, 0);
    camera.updateMatrixWorld();
  }, [camera, progress, preset, explode, shortMode]);
  return null;
};

const getActiveScene = (scenes: SceneCue[], sec: number): SceneCue => {
  for (let i = scenes.length - 1; i >= 0; i--) {
    if (sec >= scenes[i].startSec) return scenes[i];
  }
  return scenes[0] || {
    startSec: 0,
    endSec: 60,
    chapter: '01',
    badge: 'ANALYSIS',
    title: 'Inside The Hardware',
    statLabel: 'EFFICIENCY',
    statValue: '94.2%',
    cameraPreset: 0,
    explodeFactor: 0.4,
    accentHex: '#00E5FF',
  };
};

export const EpisodeVideo: React.FC<RenderProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps, width, height, durationInFrames} = useVideoConfig();
  const sec = frame / fps;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames - 1));
  const scene = getActiveScene(props.scenes, sec);
  const sceneSpan = Math.max(1, scene.endSec - scene.startSec);
  const localT = Math.min(1, Math.max(0, (sec - scene.startSec) / sceneSpan));
  const explode = interpolate(localT, [0, 0.25, 0.8, 1], [0.15, scene.explodeFactor, scene.explodeFactor, 0.3], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const windowWords = props.words.filter((w) => w.end >= sec - 0.15 && w.start <= sec + 1.6).slice(0, 7);
  const bgGrid = {
    backgroundImage:
      'linear-gradient(rgba(0,229,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,229,255,0.06) 1px, transparent 1px)',
    backgroundSize: '56px 56px',
  };

  return (
    <AbsoluteFill style={{backgroundColor: '#0B0E14', fontFamily: "'Inter', 'Liberation Sans', sans-serif", color: '#F1F5F9'}}>
      <AbsoluteFill style={bgGrid} />
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 55% 48%, ${scene.accentHex}22 0%, rgba(11,14,20,0.92) 68%)`,
        }}
      />

      {props.audioFile ? <Audio src={staticFile(props.audioFile)} /> : null}

      <AbsoluteFill>
        <ThreeCanvas width={width} height={height} camera={{position: [4.8, 2.5, 4.8], fov: 40}} gl={{antialias: true}}>
          <ambientLight intensity={0.48} />
          <hemisphereLight args={['#B8ECFF', '#090D16', 0.9]} />
          <directionalLight position={[6, 9, 6]} intensity={2.2} color="#FFFFFF" />
          <directionalLight position={[-6, 4, -5]} intensity={1.3} color={props.accent} />
          <pointLight position={[0, 3.2, -3.5]} intensity={2.4} color={props.accentAlt} distance={14} />
          <pointLight position={[3.5, -1, 3.5]} intensity={1.6} color={props.highlight} distance={12} />
          <CameraRig progress={progress} preset={scene.cameraPreset} explode={explode} shortMode={props.shortMode} />
          <ActiveHero progress={progress} explode={explode} accent={props.accent} accentAlt={props.accentAlt} highlight={props.highlight} />
        </ThreeCanvas>
      </AbsoluteFill>

      {/* Top HUD */}
      <div
        style={{
          position: 'absolute',
          top: props.shortMode ? 72 : 34,
          left: props.shortMode ? 48 : 48,
          right: props.shortMode ? 48 : 48,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div
          style={{
            background: 'rgba(13,19,30,0.78)',
            border: `1px solid ${scene.accentHex}66`,
            borderRadius: 12,
            padding: props.shortMode ? '14px 20px' : '12px 18px',
            maxWidth: props.shortMode ? 680 : 620,
          }}
        >
          <div style={{fontFamily: "'JetBrains Mono', 'DejaVu Sans Mono', monospace", fontSize: props.shortMode ? 22 : 15, letterSpacing: 2, color: scene.accentHex, fontWeight: 700}}>
            CH {scene.chapter} · {scene.badge}
          </div>
          <div style={{fontSize: props.shortMode ? 36 : 26, fontWeight: 800, marginTop: 4, lineHeight: 1.15}}>
            {scene.title}
          </div>
        </div>

        <div
          style={{
            background: 'rgba(13,19,30,0.82)',
            border: '1px solid rgba(255,171,0,0.55)',
            borderRadius: 12,
            padding: props.shortMode ? '14px 20px' : '10px 18px',
            textAlign: 'right',
          }}
        >
          <div style={{fontFamily: "'JetBrains Mono', 'DejaVu Sans Mono', monospace", fontSize: props.shortMode ? 18 : 13, color: '#94A3B8', letterSpacing: 1.5}}>
            {scene.statLabel}
          </div>
          <div style={{fontFamily: "'JetBrains Mono', 'DejaVu Sans Mono', monospace", fontSize: props.shortMode ? 40 : 28, fontWeight: 800, color: '#FFAB00'}}>
            {scene.statValue}
          </div>
        </div>
      </div>

      {/* Captions */}
      {windowWords.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: props.shortMode ? 280 : 68,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: props.shortMode ? 12 : 10,
          }}
        >
          <div
            style={{
              background: 'rgba(6,9,15,0.84)',
              border: '1px solid rgba(148,163,184,0.28)',
              borderRadius: 16,
              padding: props.shortMode ? '18px 28px' : '12px 24px',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: props.shortMode ? 12 : 10,
            }}
          >
            {windowWords.map((w, idx) => {
              const active = sec >= w.start - 0.04 && sec <= w.end + 0.08;
              return (
                <span
                  key={`${w.word}-${idx}`}
                  style={{
                    fontSize: props.shortMode ? 52 : 34,
                    fontWeight: active ? 900 : 700,
                    color: active ? '#00E5FF' : '#F1F5F9',
                    textTransform: props.shortMode ? 'uppercase' : 'none',
                  }}
                >
                  {w.word}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {props.shortMode && progress > 0.88 && (
        <div
          style={{
            position: 'absolute',
            bottom: 130,
            left: 60,
            right: 60,
            textAlign: 'center',
            background: '#00E5FF',
            color: '#051016',
            fontWeight: 900,
            fontSize: 34,
            padding: '18px 24px',
            borderRadius: 14,
          }}
        >
          {props.ctaText || 'WATCH THE FULL 3D BREAKDOWN ↓'}
        </div>
      )}

      {/* Progress Bar */}
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 6, background: '#1E293B'}}>
        <div style={{width: `${progress * 100}%`, height: '100%', background: `linear-gradient(90deg, ${props.accent}, ${props.accentAlt})`}} />
      </div>
    </AbsoluteFill>
  );
};
