import React from 'react';
import {Composition} from 'remotion';
import {z} from 'zod';
import {ColoringShort} from './ColoringShort';
import {DURATION_FRAMES, FPS, HEIGHT, WIDTH} from './lib/constants';
import {TOPIC_IDS} from './topics';

const schema = z.object({
  topicId: z.enum(TOPIC_IDS).describe('Çizilecek ve boyanacak konu'),
  musicFile: z
    .string()
    .nullable()
    .describe('public/ altındaki müzik dosyası, örn. music/fon.mp3. Boş bırakılırsa sessiz.'),
});

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ColoringShort"
      component={ColoringShort}
      durationInFrames={DURATION_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      schema={schema}
      defaultProps={{topicId: 'chick' as const, musicFile: 'music/fon.mp3'}}
    />
  );
};
