import React from 'react';
import {AbsoluteFill} from 'remotion';
import {EpisodeData} from './types';

type ThumbnailProps = {
  data?: Partial<EpisodeData>;
} & Partial<EpisodeData>;

export const Thumbnail: React.FC<ThumbnailProps> = (props) => {
  const raw = (props?.data && typeof props.data === 'object' ? props.data : props) ?? {};
  const title = raw.title || 'USB-C CABLE TRAP';
  const badge = raw.thumbnailText || 'HIDDEN TRAP';
  const sub = raw.thumbnailSub || 'WHITE EDITORIAL TEARDOWN';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#FFFFFF',
        padding: 56,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          alignSelf: 'flex-start',
          backgroundColor: '#DC2626',
          color: '#FFFFFF',
          fontWeight: 900,
          fontSize: 30,
          padding: '8px 20px',
          borderRadius: 8,
        }}
      >
        {badge}
      </div>

      <div
        style={{
          border: '3px dashed #94A3B8',
          borderRadius: 20,
          padding: 44,
          backgroundColor: '#F8FAFC',
        }}
      >
        <div style={{fontSize: 74, fontWeight: 950, lineHeight: 1.05, color: '#111827'}}>{title}</div>
        <div style={{marginTop: 20, fontSize: 32, fontWeight: 800, color: '#DC2626'}}>
          {sub}
        </div>
      </div>
    </AbsoluteFill>
  );
};
