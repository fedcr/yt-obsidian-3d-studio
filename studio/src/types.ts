export type WordTiming = {
  word: string;
  start: number;
  end: number;
};

export type SceneCue = {
  startSec: number;
  endSec: number;
  chapter: string;
  badge: string;
  title: string;
  statLabel: string;
  statValue: string;
  cameraPreset: number;
  explodeFactor: number;
  accentHex: string;
};

export type RenderProps = {
  episodeId: string;
  title: string;
  channelName: string;
  thumbnailText: string;
  thumbnailSub: string;
  fps: number;
  durationInFrames: number;
  audioFile: string;
  accent: string;
  accentAlt: string;
  highlight: string;
  scenes: SceneCue[];
  words: WordTiming[];
  shortMode?: boolean;
  ctaText?: string;
};
