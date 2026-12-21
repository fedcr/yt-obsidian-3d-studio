import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import ActiveHero from './episodes/ActiveHero';
import {RenderProps} from './types';

export const Thumbnail: React.FC<RenderProps> = (props) => {
  return (
    <AbsoluteFill style={{backgroundColor: '#070A0F', fontFamily: "'Inter', 'Liberation Sans', sans-serif"}}>
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,229,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(0,229,255,0.08) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />
      <AbsoluteFill style={{transform: 'translateX(180px)'}}>
        <ThreeCanvas width={1280} height={720} camera={{position: [4.2, 2.3, 4.4], fov: 38}} gl={{antialias: true}}>
          <ambientLight intensity={0.55} />
          <hemisphereLight args={['#D8F6FF', '#080C14', 1.1]} />
          <directionalLight position={[5, 8, 5]} intensity={2.6} color="#FFFFFF" />
          <pointLight position={[-4, 3, -2]} intensity={3.2} color={props.accent} distance={15} />
          <pointLight position={[3, -1, 3]} intensity={2.5} color={props.highlight} distance={15} />
          <ActiveHero progress={0.28} explode={0.72} accent={props.accent} accentAlt={props.accentAlt} highlight={props.highlight} />
        </ThreeCanvas>
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(7,10,15,0.95) 0%, rgba(7,10,15,0.68) 44%, rgba(7,10,15,0.05) 75%)'}} />
      <div style={{position: 'absolute', left: 64, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 610}}>
        <div
          style={{
            display: 'inline-block',
            alignSelf: 'flex-start',
            background: '#FF3D71',
            color: '#FFF',
            fontWeight: 900,
            fontSize: 22,
            letterSpacing: 2,
            padding: '8px 18px',
            borderRadius: 8,
            marginBottom: 20,
          }}
        >
          {props.thumbnailSub || '3D TEARDOWN'}
        </div>
        <div
          style={{
            fontSize: 108,
            fontWeight: 900,
            lineHeight: 0.94,
            color: '#FFFFFF',
            textShadow: '0 8px 32px rgba(0,0,0,0.85)',
            letterSpacing: -3,
          }}
        >
          {props.thumbnailText || 'HIDDEN TRAP'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
