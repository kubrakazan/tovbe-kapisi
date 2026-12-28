export type Strand = 'input' | 'output' | 'language' | 'fluency'
export type Skill = 'vocab' | 'listening' | 'reading' | 'grammar' | 'sentence' | 'speaking'

export interface Word {
  id: string; w: string; pos: string; tr: string; ex: [string, string][]; col: string[]; syn: string; ant: string
  day: number; ipaUS: string; ipaUK: string; cefr: string | null; zipf: number
  img?: { file: string; author: string; license: string; source: string }
}
export interface Pattern {
  id: string; day: number; frame: string; tr: string; use: string; logic: string; roles: string[]; cat: string
  ex: { parts: string[]; tr: string }[]; neg: [string, string]; q: [string, string]
  topic: string; level: 'A2' | 'B1' | 'B2'; mistake: [wrong: string, right: string, why: string]
  ask: [string, string]; ans: number // ask sorusunun örnek cevabı: ex[ans]
}
export interface Podcast { day: number; title: string; topic: string; lines: [string, string][]; qs: { q: string; opts: string[] }[]; talk: string[] }
export interface Scene { day: number; title: string; place: string; bg: string; speakers: [string, string]; lines: [0 | 1, string, string][]; seconds: number }
export interface GrammarTopic {
  id: string; title: string; titleTr: string; day: number; rule: string
  forms: { label: string; parts: [string, string][] }[]
  compare: { a: { title: string; en: string; tr: string }; b: { title: string; en: string; tr: string }; note: string }
  examples: [string, string][]; quiz: { q: string; opts: string[]; why: string }[]; speak: string[]
  timeline: { label: string; at: number; kind: string }[] | null; visual: [string, string][] | null
}

export type WordStatus = 'new' | 'learning' | 'review_needed' | 'remembering' | 'mastered'
export type Evidence = 'recall' | 'listening' | 'use' | 'speaking'

export interface SrsCard {
  due: number; stability: number; difficulty: number; elapsed_days: number; scheduled_days: number
  reps: number; lapses: number; state: number; last_review?: number; learning_steps: number
}
export interface ItemProgress {
  id: string; card: SrsCard; step: number; lastOk: boolean; introduced: string; seen: number; correct: number; wrong: number
  evidence: Record<Evidence, string[]> // başarılı olunan günler
  own: string[]
}
export interface ActivityEvent { id?: number; ts: number; date: string; strand: Strand; seconds: number; module: string }
export interface ErrorEntry {
  id?: number; ts: number; module: string; kind: 'word' | 'pattern' | 'quiz' | 'speaking' | 'dictation'
  prompt: string; answer: string; correct: string; note?: string; ref?: string; resolved: number
  count?: number // aynı hatanın kaç kez yapıldığı
}
export interface ResultEvent {
  id?: number; ts: number; date: string; skill: Skill; ok: boolean; review?: boolean
  ref?: string // kalıp kimliği
  ms?: number // cevap verme süresi
  free?: boolean // öğrencinin kendi kurduğu cümle (dil bilgisi doğruluğu ölçümü)
}

export type StudyMode = 'intense' | 'standard' | 'quick'
export interface Settings {
  uiLang: 'tr' | 'en'; theme: 'system' | 'light' | 'dark'; mode: StudyMode
  accent: 'US' | 'UK'; rate: number; reminderTime: string; timezone: string; focus: boolean /* yalnızca günlük kalıp dersi */; onboarded: boolean
  chat: 'none' | 'anthropic' | 'openai'; tts: 'browser' | 'openai' | 'elevenlabs'; stt: 'browser' | 'openai'
}
export interface Profile {
  skills: Record<Skill, number>; placedAt: string | null; startDate: string
  assessments: { day: number; date: string; scores: Partial<Record<Skill, number>> }[]
}
export interface DayState { done: Record<string, boolean> }

export interface SessionFix { original: string; corrected: string; explanation: string; important: boolean; uncertain?: boolean; patternId?: string }
/** Bir konuşma ve ondan üretilen ders ("Benim İngilizce Kitabım"ın bir bölümü). */
export interface TutorSession {
  id: string; ts: number; date: string; topic: string; kind: 'speech' | 'chat'; ai: boolean
  original: string; corrected: string; natural?: string; simple?: string
  fixes: SessionFix[]; unclear: { text: string; interpretation: string }[]
  vocabulary: { word: string; tr: string; example: string }[]; confused: { pair: string; note: string }[]
  strengths: string[]; nextStep: string; patternIds: string[]; audio?: string
}
