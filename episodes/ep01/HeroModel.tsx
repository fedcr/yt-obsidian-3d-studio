import React from 'react';
import {ExplodedCadFallback, HeroProps} from '../../components/CadPrimitives';
const HeroModel: React.FC<HeroProps> = (props) => <ExplodedCadFallback {...props} />;
export default HeroModel;
