import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import ActiveHero from './episodes/ActiveHero';
import {EpisodeData, WordTiming} from './types';

const WHITE = '#FFFFFF';
const INK = '#111827';
const MUTED = '#4B5563';
const RED = '#DC2626';
const BLUE = '#0284C7';

function pickActiveScene(scenes: EpisodeData['scenes'], sec: number) {
  for (let i = 0; i < scenes.length; i++) {
    if (sec >= scenes[i].startSec && sec < scenes[i].endSec) {
      return {scene: scenes[i], index: i};
    }
  }
  const last = Math.max(0, scenes.length - 1);
  return {scene: scenes[last], index: last};
}

const CleanSubtitles: React.FC<{words: WordTiming[]; sec: number; vertical?: boolean}> = ({
  words,
  sec,
  vertical = false,
}) => {
  if (!words || words.length === 0) return null;
  let activeIdx = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i].start <= sec) activeIdx = i;
    else break;
  }
  const start = Math.max(0, activeIdx - 1);
  const chunk = words.slice(start, Math.min(words.length, start + 4));

  return (
    <div
      style={{
        position: 'absolute',
        left: vertical ? 32 : 110,
        right: vertical ? 32 : 110,
        bottom: vertical ? 170 : 42,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          backgroundColor: WHITE,
          border: '3px solid #111827',
          boxShadow: '8px 8px 0px #111827',
          borderRadius: 12,
          padding: vertical ? '14px 22px' : '10px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {chunk.map((w, idx) => {
          const isCurrent = start + idx === activeIdx;
          return (
            <span
              key={`${w.start}-${idx}`}
              style={{
                fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
                fontSize: vertical ? 44 : 34,
                fontWeight: isCurrent ? 900 : 700,
                color: isCurrent ? WHITE : INK,
                backgroundColor: isCurrent ? RED : 'transparent',
                padding: isCurrent ? '2px 10px' : '2px 4px',
                borderRadius: 6,
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const EpisodeVideo: React.FC<{data?: EpisodeData; mode?: 'long' | 'short'; startSec?: number; endSec?: number}> = ({
  data: rawData,
  mode = 'long',
  startSec = 0,
  endSec,
}) => {
  const frame = useCurrentFrame();
  const data = (rawData ?? ({} as EpisodeData)) as EpisodeData;
  const scenes = Array.isArray(data.scenes) && data.scenes.length > 0 ? data.scenes : [{chapter:'01',badge:'TRAP',title:data.title||'Teardown',statLabel:'SPEC',statValue:'100W',startSec:0,endSec:9999,explodeFactor:0.4,cameraPreset:0}];

  const {fps, width, height} = useVideoConfig();
  const vertical = height > width;
  const relSec = frame / fps;
  const absSec = startSec + relSec;
  const {scene, index} = pickActiveScene(scenes, absSec);

  const sceneDur = Math.max(0.01, scene.endSec - scene.startSec);
  const progress = Math.min(1, Math.max(0, (absSec - scene.startSec) / sceneDur));
  const explode = Math.min(1, Math.max(0, (scene.explodeFactor ?? 0.45) * (0.35 + 0.65 * Math.sin(progress * Math.PI))));

  const template = index % 3;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: WHITE,
        color: INK,
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Header editoriale chiaro */}
      <div
        style={{
          position: 'absolute',
          top: vertical ? 44 : 28,
          left: vertical ? 32 : 52,
          right: vertical ? 32 : 52,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px dashed #CBD5E1',
          paddingBottom: 14,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <span
            style={{
              backgroundColor: RED,
              color: WHITE,
              fontWeight: 900,
              fontSize: vertical ? 24 : 18,
              padding: '5px 12px',
              borderRadius: 6,
            }}
          >
            {scene.badge || 'TRAP'}
          </span>
          <span style={{fontSize: vertical ? 28 : 24, fontWeight: 800}}>{scene.title}</span>
        </div>
        <div style={{fontSize: vertical ? 22 : 18, fontWeight: 800, color: MUTED}}>
          {scene.statLabel}: <span style={{color: RED}}>{scene.statValue}</span>
        </div>
      </div>

      {/* Corpo centrale: alterna card notifica/confronto e inserto 3D chiaro */}
      <div
        style={{
          position: 'absolute',
          top: vertical ? 140 : 104,
          bottom: vertical ? 300 : 128,
          left: vertical ? 32 : 52,
          right: vertical ? 32 : 52,
          display: 'flex',
          flexDirection: vertical ? 'column' : 'row',
          gap: 28,
          alignItems: 'stretch',
        }}
      >
        <div
          style={{
            flex: vertical ? '0 0 auto' : '0 0 42%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 20,
          }}
        >
          {/* Card stile notifica / avviso */}
          <div
            style={{
              backgroundColor: '#F8FAFC',
              border: '2px solid #E2E8F0',
              borderLeft: `8px solid ${BLUE}`,
              borderRadius: 16,
              padding: 24,
              boxShadow: '0 10px 24px rgba(15, 23, 42, 0.08)',
            }}
          >
            <div style={{fontSize: 16, fontWeight: 800, color: BLUE}}>SYSTEM ALERT · NOW</div>
            <div style={{fontSize: 28, fontWeight: 900, marginTop: 6}}>{data.title}</div>
            <div style={{fontSize: 18, color: MUTED, marginTop: 6}}>
              {template === 0
                ? 'Hidden throttling detected under load.'
                : template === 1
                  ? 'Spec sheet promise vs real-world output.'
                  : 'Component degradation over repeated cycles.'}
            </div>
          </div>

          {/* Callout tratteggiato con barra rossa */}
          <div
            style={{
              border: '2px dashed #94A3B8',
              borderRadius: 14,
              padding: 20,
              backgroundColor: WHITE,
            }}
          >
            <span
              style={{
                backgroundColor: RED,
                color: WHITE,
                fontWeight: 900,
                fontSize: 22,
                padding: '2px 10px',
                letterSpacing: '0.06em',
              }}
            >
              CH {scene.chapter}
            </span>
            <div style={{marginTop: 12, fontSize: 20, fontWeight: 700, color: INK}}>
              {data.thumbnailSub || 'HARDWARE BREAKDOWN'}
            </div>
          </div>
        </div>

        {/* Inserto 3D su sfondo chiaro */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            borderRadius: 18,
            border: '2px solid #CBD5E1',
            backgroundColor: '#F1F5F9',
            overflow: 'hidden',
          }}
        >
          <ActiveHero
            progress={progress}
            explode={explode}
            accent={RED}
            accentAlt="#111827"
            highlight={BLUE}
            cameraPreset={scene.cameraPreset ?? index}
          />
        </div>
      </div>

      <CleanSubtitles words={data.words} sec={absSec} vertical={vertical} />

      {mode === 'long' ? (
        <Audio src={staticFile(`episodes/${data.episodeId}/master.mp3`)} />
      ) : (
        <Sequence from={0} durationInFrames={Math.max(1, Math.round(((endSec ?? startSec + 45) - startSec) * fps))}>
          <Audio
            src={staticFile(`episodes/${data.episodeId}/master.mp3`)}
            startFrom={Math.round(startSec * fps)}
          />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
