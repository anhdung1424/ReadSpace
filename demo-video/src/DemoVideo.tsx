import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { Fragment } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

import { scenes, TRANSITION } from './data';
import { IntroScene, OutroScene, Scene } from './Scene';

/** Thin progress line along the bottom edge. */
const Progress = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        bottom: 0,
        height: 5,
        width: `${interpolate(frame, [0, durationInFrames - 1], [0, 100])}%`,
        background: '#a04e37',
      }}
    />
  );
};

export const DemoVideo = () => (
  <AbsoluteFill style={{ background: '#efe7da' }}>
    <TransitionSeries name="Scenes">
      {scenes.map((scene, i) => (
        <Fragment key={scene.id}>
          {i > 0 && <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: TRANSITION })} />}
          <TransitionSeries.Sequence name={scene.chapter || scene.title || scene.id} durationInFrames={scene.frames}>
            {scene.id === 'intro' ? <IntroScene scene={scene} /> : scene.id === 'ket' ? <OutroScene scene={scene} /> : <Scene scene={scene} />}
          </TransitionSeries.Sequence>
        </Fragment>
      ))}
    </TransitionSeries>
    <Progress />
  </AbsoluteFill>
);
