import React from 'react';
import {ExplodedCadFallback, HeroProps} from '../components/CadPrimitives';

const ActiveHero: React.FC<HeroProps> = (props) => {
  return <ExplodedCadFallback {...props} />;
};
export default ActiveHero;
