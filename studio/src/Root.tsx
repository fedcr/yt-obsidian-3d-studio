import React from 'react';
import {Composition} from 'remotion';
import {EpisodeVideo} from './EpisodeVideo';
import {Thumbnail} from './Thumbnail';
import {RenderProps} from './types';

const defaultProps: RenderProps = {
  episodeId: 'ep00',
  title: 'Inside Hardware',
  channelName: 'Obsidian CAD Studio',
  thumbnailText: 'HIDDEN TRAP',
  thumbnailSub: '3D TEARDOWN',
  fps: 24,
  durationInFrames: 240,
  audioFile: '',
  accent: '#00E5FF',
  accentAlt: '#FFAB00',
  highlight: '#FF3D71',
  scenes: [],
  words: [],
  shortMode: false,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="LongVideo"
        component={EpisodeVideo}
        width={1920}
        height={1080}
        fps={24}
        durationInFrames={240}
        defaultProps={defaultProps}
        calculateMetadata={({props}) => ({
          fps: props.fps || 24,
          durationInFrames: Math.max(30, props.durationInFrames || 240),
        })}
      />
      <Composition
        id="ShortVideo"
        component={EpisodeVideo}
        width={1080}
        height={1920}
        fps={24}
        durationInFrames={120}
        defaultProps={{...defaultProps, shortMode: true}}
        calculateMetadata={({props}) => ({
          fps: props.fps || 24,
          durationInFrames: Math.max(30, props.durationInFrames || 120),
        })}
      />
      <Composition
        id="Thumbnail"
        component={Thumbnail}
        width={1280}
        height={720}
        fps={24}
        durationInFrames={1}
        defaultProps={defaultProps}
      />
    </>
  );
};
