import { SaveWarning } from './components/ui.tsx'
import { useEffect } from 'react'
import { HashRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider, useApp } from './lib/store.tsx'
import { api } from './lib/api.ts'
import { pushEndpoint } from './lib/push.ts'
import Home from './pages/Home.tsx'
import Levels, { UnitPage } from './pages/Levels.tsx'
import { Dictionary, NewWords, Review } from './pages/Words.tsx'
import { DayPatterns, Library, PatternLab } from './pages/Patterns.tsx'
import { CinemaList, ScenePage, UploadScene } from './pages/Cinema.tsx'
import { PodcastList, PodcastPage } from './pages/Podcast.tsx'
import Shadowing from './pages/Shadowing.tsx'
import Coach from './pages/Coach.tsx'
import { GrammarList, GrammarPage } from './pages/Grammar.tsx'
import { Assessment, Placement } from './pages/Test.tsx'
import Errors from './pages/Errors.tsx'
import LabHub, { LabLibrary, LabProgress } from './pages/lab/Hub.tsx'
import PatternStages from './pages/lab/Stages.tsx'
import LabDay, { LabDrill, LabTalk, LabWords } from './pages/lab/Day.tsx'
import LabScene from './pages/lab/Scene.tsx'
import TutorHub from './pages/tutor/Hub.tsx'
import Studio from './pages/tutor/Studio.tsx'
import TutorTalk from './pages/tutor/Talk.tsx'
import Book, { Chapter, Print } from './pages/tutor/Book.tsx'
import ConfusedWords from './pages/tutor/Words.tsx'
import Reflex from './pages/tutor/Reflex.tsx'
import TutorToday, { TutorEval } from './pages/tutor/Today.tsx'
import KalipHome from './pages/kalip/Home.tsx'
import KalipStudy from './pages/kalip/Study.tsx'
import { KalipDayEnd, KalipReview } from './pages/kalip/Review.tsx'
import KalipSearch from './pages/kalip/Search.tsx'
import Today from './pages/kalip/Today.tsx'
import Lesson from './pages/kalip/Lesson.tsx'
import SimpleSettings from './pages/kalip/SimpleSettings.tsx'
import Settings from './pages/Settings.tsx'

const NAV = [['/', '🏠', 'Bugün', 'Today'], ['/levels', '📦', 'Paketler', 'Packs'], ['/lab', '💬', 'Lab', 'Lab'], ['/tutor', '🧑‍🏫', 'Öğretmenim', 'Tutor'], ['/more', '☰', 'Menü', 'Menu']] as const
const MENU = [['/coach', '🗣', 'Konuşma koçu', 'Coach'], ['/tutor', '🧑‍🏫', 'AI İngilizce Öğretmenim', 'AI Tutor'], ['/lab', '💬', 'Speaking Pattern Lab', 'Speaking Pattern Lab'], ['/kalip', '🧪', 'Kalıp Laboratuvarı', 'Pattern Lab 1000'], ['/words', '🗂', 'Yeni kelimeler', 'New words'], ['/review', '🔁', 'Aktif tekrar', 'Review'], ['/dictionary', '🔎', 'Kelime kütüphanesi', 'Word library'],
  ['/patterns', '🧩', 'Cümle kalıpları', 'Patterns'], ['/grammar', '📐', 'Gramer', 'Grammar'], ['/cinema', '🎬', 'English Cinema', 'Cinema'], ['/podcast', '🎙', 'Podcast Studio', 'Podcasts'],
  ['/shadowing', '👥', 'Shadowing', 'Shadowing'], ['/assessment', '📝', 'Değerlendirme', 'Assessment'], ['/placement', '🎯', 'Seviye testi', 'Placement'], ['/errors', '📓', 'Hata defteri', 'Mistakes'], ['/settings', '⚙️', 'Ayarlar', 'Settings']] as const

const SIMPLE = [['/', '📘', 'Ders', 'Lesson'], ['/kalip/review', '🔁', 'Tekrar', 'Review'], ['/kalip/search', '🔎', 'Kalıplar', 'Patterns'], ['/settings', '⚙️', 'Ayarlar', 'Settings']] as const

function Menu() {
  const { t } = useApp()
  return <div className="mx-auto max-w-3xl space-y-4 p-4 pb-28">
    <h1>{t('Menü', 'Menu')}</h1>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {MENU.map(([to, icon, tr, en]) => <Link key={to} to={to} className="card text-center"><div className="text-3xl">{icon}</div>{t(tr, en)}</Link>)}
    </div>
  </div>
}

function Shell() {
  const { t, events, day, errors, today, days, due, settings } = useApp()
  const focus = settings.focus
  const { pathname } = useLocation()
  useEffect(() => { scrollTo(0, 0) }, [pathname])
  // Sunucu zamanlayıcısının "eksik görev" ve haftalık rapor bildirimleri için özet
  useEffect(() => {
    const weekAgo = Date.now() - 7 * 86_400_000
    const id = setTimeout(async () => {
      const endpoint = await pushEndpoint().catch(() => null)
      if (!endpoint) return
      await api('push/progress', {
        endpoint, date: today, day, done: Object.keys(days[today] ?? {}).length, due: due.length,
        weekMinutes: Math.round(events.filter((e) => e.ts > weekAgo).reduce((s, e) => s + e.seconds, 0) / 60),
        openErrors: errors.filter((e) => !e.resolved).length,
      }).catch(() => {})
    }, 3000)
    return () => clearTimeout(id)
  }, [events.length, days])
  return <>
    <main>
      <SaveWarning />
      <Routes>
        <Route path="/" element={focus ? <Today /> : <Home />} />
        <Route path="/ders/:day/:section" element={<Lesson />} />
        <Route path="/levels" element={<Levels />} />
        <Route path="/levels/:id" element={<UnitPage />} />
        <Route path="/words" element={<NewWords />} />
        <Route path="/review" element={<Review />} />
        <Route path="/dictionary" element={<Dictionary />} />
        <Route path="/patterns" element={<Library />} />
        <Route path="/patterns/today" element={<DayPatterns />} />
        <Route path="/patterns/day/:day" element={<DayPatterns />} />
        <Route path="/patterns/:id" element={<PatternLab />} />
        <Route path="/cinema" element={<CinemaList />} />
        <Route path="/cinema/upload" element={<UploadScene />} />
        <Route path="/cinema/:day" element={<ScenePage />} />
        <Route path="/podcast" element={<PodcastList />} />
        <Route path="/podcast/:day" element={<PodcastPage />} />
        <Route path="/shadowing" element={<Shadowing />} />
        <Route path="/coach" element={<Coach />} />
        <Route path="/grammar" element={<GrammarList />} />
        <Route path="/grammar/:id" element={<GrammarPage />} />
        <Route path="/assessment" element={<Assessment />} />
        <Route path="/placement" element={<Placement />} />
        <Route path="/lab" element={<LabHub />} />
        <Route path="/lab/library" element={<LabLibrary />} />
        <Route path="/lab/progress" element={<LabProgress />} />
        <Route path="/lab/p/:id" element={<PatternStages />} />
        <Route path="/lab/day/:day" element={<LabDay />} />
        <Route path="/lab/day/:day/words" element={<LabWords />} />
        <Route path="/lab/day/:day/drill" element={<LabDrill />} />
        <Route path="/lab/day/:day/talk" element={<LabTalk />} />
        <Route path="/lab/scene/:day" element={<LabScene />} />
        <Route path="/tutor" element={<TutorHub />} />
        <Route path="/tutor/speak" element={<Studio />} />
        <Route path="/tutor/talk" element={<TutorTalk />} />
        <Route path="/tutor/book" element={<Book />} />
        <Route path="/tutor/book/print" element={<Print />} />
        <Route path="/tutor/book/:id" element={<Chapter />} />
        <Route path="/tutor/words" element={<ConfusedWords />} />
        <Route path="/tutor/reflex" element={<Reflex />} />
        <Route path="/tutor/today" element={<TutorToday />} />
        <Route path="/tutor/today/eval" element={<TutorEval />} />
        <Route path="/kalip" element={focus ? <Today /> : <KalipHome />} />
        <Route path="/kalip/p/:id" element={<KalipStudy />} />
        <Route path="/kalip/review" element={<KalipReview />} />
        <Route path="/kalip/day/:day/end" element={<KalipDayEnd />} />
        <Route path="/kalip/search" element={<KalipSearch />} />
        <Route path="/errors" element={<Errors />} />
        <Route path="/settings" element={focus ? <SimpleSettings /> : <Settings />} />
        <Route path="/settings/all" element={<Settings />} />
        <Route path="/more" element={<Menu />} />
        <Route path="*" element={focus ? <Today /> : <Home />} />
      </Routes>
    </main>
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-3xl">{(focus ? SIMPLE : NAV).map(([to, icon, tr, en]) =>
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex-1 py-2 text-center text-sm ${isActive ? 'font-bold text-brand' : 'muted'}`}><span className="block text-xl">{icon}</span>{t(tr, en)}</NavLink>)}</div>
    </nav>
  </>
}

export default function App() {
  return <AppProvider><HashRouter><Shell /></HashRouter></AppProvider>
}
