import type {Topic} from '../lib/types';
import {butterfly} from './butterfly';
import {chick} from './chick';

/**
 * Konu kaydı. Yeni bir konu eklemek için:
 *  1) src/topics/<konu>.ts dosyasında bir Topic nesnesi oluştur,
 *  2) buraya ekle. Başka bir kod değişikliği gerekmez.
 */
export const TOPICS = {
  chick,
  butterfly,
} satisfies Record<string, Topic>;

export type TopicId = keyof typeof TOPICS;
export const TOPIC_IDS = Object.keys(TOPICS) as [TopicId, ...TopicId[]];

export const getTopic = (id: string): Topic => {
  const topic = (TOPICS as Record<string, Topic>)[id];
  if (!topic) {
    throw new Error(`Bilinmeyen konu "${id}". Kullanılabilir konular: ${TOPIC_IDS.join(', ')}`);
  }
  return topic;
};
