import { Composition } from 'remotion';

import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from './data';
import { DemoVideo } from './DemoVideo';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition id="ReadSpaceDemo" component={DemoVideo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
  );
};
