import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { marked } from 'marked'
import { ArrowLeft, ArrowRight, BookOpen, BookmarkCheck, Check, CheckCircle2, ChevronRight, ClipboardCheck, Download, ExternalLink, GraduationCap, Layers, Menu, RotateCcw, Search, Timer, Upload, X, ChartNoAxesCombined } from 'lucide-react'
import { allQuestions, cards, cases, questions, sources, topics } from '../data/curriculum'
import { topicHref, type Topic } from '../data/helpers'
import { subjectById, subjects } from '../data/subjects-meta'
import { answerAttempt, createAttempt, emptyProgress, finishAttempt, parseBackup, recordPractice, score, shuffle, storageKey } from '../lib/study'
import type { Attempt, Progress, Question, Reference } from '../lib/schema'

type SetProgress = Dispatch<SetStateAction<Progress>>
type Mode = 'leer' | 'practicar' | 'tarjetas' | 'casos'

function HealthNotice({ compact = false }: { compact?: boolean }) {
  return <aside className={`health-notice${compact ? ' compact' : ''}`} role="note" aria-label="Aviso de salud"><strong>Material de divulgación y autoestudio.</strong> <span>No reemplaza la consulta con un profesional de la salud ni sirve para diagnosticar o decidir tratamientos.</span></aside>
}

function References({ items }: { items: Reference[] }) {
  return <div className="references">{items.map((reference, index) => {
    const source = sources.find(item => item.id === reference.sourceId)
    return <a key={`${reference.sourceId}-${index}`} href={`/fuentes#${reference.sourceId}`}><BookOpen size={14} />{source?.title ?? reference.sourceId}{reference.pdfPage ? ` · p. ${reference.pdfPage}` : ''}<span>{reference.locator}</span></a>
  })}</div>
}

export default function StudyApp({ route = '' }: { route?: string }) {
  const [progress, setProgress] = useState<Progress>(emptyProgress)
  const [ready, setReady] = useState(false)
  const [canPersist, setCanPersist] = useState(true)
  const [notice, setNotice] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const sidebar = useRef<HTMLElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const topic = topics.find(item => route === `${item.subject}/${item.id}`)
  const view = topic ? 'topic' : route === 'simulacro' ? 'exam' : route === 'progreso' ? 'progress' : route === 'fuentes' ? 'sources' : 'catalog'

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    function updateLayout() { setCompact(media.matches); if (!media.matches) setMenuOpen(false) }
    updateLayout()
    media.addEventListener('change', updateLayout)
    return () => media.removeEventListener('change', updateLayout)
  }, [])

  useEffect(() => {
    if (menuOpen) sidebar.current?.querySelector<HTMLButtonElement>('.mobile-close')?.focus()
  }, [menuOpen])

  function closeMenu() { setMenuOpen(false); document.querySelector<HTMLButtonElement>('.mobile-menu')?.focus() }

  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored) setProgress(parseBackup(stored))
    } catch {
      setCanPersist(false)
      setNotice('No pudimos recuperar el progreso. Puedes estudiar sin guardarlo o restablecer los datos desde Mi progreso.')
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready || !canPersist) return
    try { localStorage.setItem(storageKey, JSON.stringify(progress)) }
    catch { setCanPersist(false); setNotice('El navegador no permite guardar datos. Esta sesión continuará sin persistencia.') }
  }, [progress, ready, canPersist])

  useEffect(() => {
    if (ready && topic) setProgress(current => current.lastTopic === topic.id ? current : { ...current, lastTopic: topic.id })
  }, [ready, topic?.id])

  function exportProgress() {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `odontoestudio-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice('Respaldo descargado.')
  }

  async function importProgress(file?: File) {
    if (!file) return
    try {
      if (file.size > 3_000_000) throw new Error('El respaldo supera el tamaño permitido.')
      const restored = parseBackup(await file.text())
      if (!window.confirm('¿Reemplazar el progreso de este navegador por el respaldo?')) return
      setProgress(restored)
      setCanPersist(true)
      setNotice('Respaldo importado.')
    } catch { setNotice('No se pudo importar: el archivo no es un respaldo compatible. Tus datos actuales no cambiaron.') }
    finally { if (importInput.current) importInput.current.value = '' }
  }

  function resetProgress() {
    if (!window.confirm('¿Eliminar el progreso de este navegador? Esta acción no se puede deshacer sin un respaldo.')) return
    try { localStorage.removeItem(storageKey); setCanPersist(true) }
    catch { setCanPersist(false) }
    setProgress(emptyProgress())
    setNotice('Progreso restablecido.')
  }

  const reviewed = topics.filter(item => progress.readTopics.includes(item.id)).length
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Ir al contenido</a>
    <aside ref={sidebar} className={`sidebar ${menuOpen ? 'is-open' : ''}`} aria-label="Navegación principal" inert={compact && !menuOpen} onKeyDown={event => {
      if (!compact || !menuOpen) return
      if (event.key === 'Escape') { event.preventDefault(); closeMenu() }
      if (event.key === 'Tab') {
        const controls = [...(sidebar.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [])]
        const first = controls[0]
        const last = controls.at(-1)
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }}>
      <a className="brand" href="/"><span className="brand-mark"><GraduationCap size={25} /></span><span>Odonto<span className="brand-light">Estudio</span><small>Tu espacio de aprendizaje</small></span></a>
      <button className="icon-button mobile-close" onClick={closeMenu} title="Cerrar menú" aria-label="Cerrar menú"><X /></button>
      <nav className="main-nav">
        <a href="/" aria-current={view === 'catalog' || view === 'topic' ? 'page' : undefined}><BookOpen size={19} />Estudiar</a>
        <a href="/simulacro" aria-current={view === 'exam' ? 'page' : undefined}><ClipboardCheck size={19} />Simulacro{progress.activeAttempt && <span className="nav-dot" aria-label="Intento en curso" />}</a>
        <a href="/progreso" aria-current={view === 'progress' ? 'page' : undefined}><ChartNoAxesCombined size={19} />Mi progreso</a>
      </nav>
      {subjects.map(subject => <details className="sidebar-subject" key={subject.id} open={topic?.subject === subject.id || undefined}><summary className="sidebar-title">{subject.title}</summary>{topics.filter(item => item.subject === subject.id).map(item => <a className={topic?.id === item.id ? 'selected' : ''} href={topicHref(item)} key={item.id}>{progress.readTopics.includes(item.id) ? <CheckCircle2 size={14} /> : <span className="topic-dot" />}{item.shortTitle}</a>)}</details>)}
      <div className="sidebar-bottom"><div className="sidebar-progress"><div><span>Lecturas revisadas</span><strong>{reviewed} / {topics.length}</strong></div><progress value={reviewed} max={topics.length} aria-label="Lecturas revisadas" /></div><a className="source-nav" href="/fuentes"><BookOpen size={16} />Fuentes y alcance<ChevronRight size={15} /></a><small>Un proyecto independiente de estudio.</small></div>
    </aside>
    {menuOpen && <button className="menu-backdrop" onClick={closeMenu} aria-label="Cerrar navegación" tabIndex={-1} />}
    <div className="workspace">
      <header className="topbar"><div><button className="icon-button mobile-menu" title="Abrir menú" aria-label="Abrir menú" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Menu size={22} /></button><a href="/">Mi biblioteca</a><ChevronRight size={14} /><span>{view === 'exam' ? 'Simulacro' : view === 'progress' ? 'Mi progreso' : view === 'sources' ? 'Fuentes' : topic ? subjectById(topic.subject)?.title : 'Temas'}</span></div><span className="local-status"><span className={canPersist ? 'status-dot' : 'status-dot warning'} />{canPersist ? 'Progreso local' : 'Sin guardado'}</span></header>
      <main id="main-content" tabIndex={-1}>
        {view === 'catalog' && <Catalog progress={progress} />}
        {view === 'topic' && topic && <TopicView topic={topic} progress={progress} setProgress={setProgress} ready={ready} />}
        {view === 'exam' && <Exam progress={progress} setProgress={setProgress} ready={ready} />}
        {view === 'progress' && <ProgressView progress={progress} onExport={exportProgress} onImport={() => importInput.current?.click()} onReset={resetProgress} />}
        {view === 'sources' && <SourcesView />}
      </main>
      <footer className="site-footer"><span>OdontoEstudio</span><span>Material de autoestudio · no sustituye evaluación clínica</span><a href="/fuentes">Consultar fuentes</a></footer>
    </div>
    <input hidden ref={importInput} type="file" accept="application/json,.json" aria-label="Importar respaldo" onChange={event => void importProgress(event.target.files?.[0])} />
    {notice && <div className="toast" role="status"><span>{notice}</span><button className="icon-button" title="Cerrar aviso" aria-label="Cerrar aviso" onClick={() => setNotice('')}><X size={18} /></button></div>}
  </div>
}

function Catalog({ progress }: { progress: Progress }) {
  const [search, setSearch] = useState('')
  const current = topics.find(item => item.id === progress.lastTopic) ?? topics[0]
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const matches = topics.filter(topic => normalize(`${topic.title} ${topic.summary} ${topic.unit}`).includes(normalize(search)))
  return <>
    <div className="page-heading"><div><h1>Biblioteca de estudio</h1><p>Lecturas, práctica y repaso de odontología, cada una con sus fuentes.</p></div><span className="edition-tag">{topics.length} temas · {subjects.length} materias</span></div>
    <HealthNotice />
    <div className="catalog-layout">
      <section className="catalog-main" aria-label="Temas de estudio">
        <div className="continue-band"><div><span>{progress.lastTopic ? 'Continúa donde quedaste' : 'Empieza por los fundamentos'}</span><h2>{current.shortTitle}</h2><p>{current.minutes} min de lectura · {questions.filter(question => question.topicId === current.id).length} preguntas</p></div><a className="button primary" href={topicHref(current)}>{progress.lastTopic ? 'Continuar' : 'Estudiar tema'}<ArrowRight size={17} /></a></div>
        <div className="section-toolbar"><h2>Temas de estudio</h2><label className="search-field"><Search size={17} /><input type="search" placeholder="Buscar un tema" aria-label="Buscar un tema" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
        {subjects.filter(subject => matches.some(topic => topic.subject === subject.id)).map(subject => <div className="subject-block" key={subject.id}><h3 className="subject-heading">{subject.title}</h3>{[...new Set(matches.filter(topic => topic.subject === subject.id).map(topic => topic.unit))].map(unit => <section className="unit-list" key={unit}><h4>{unit}</h4>{matches.filter(topic => topic.subject === subject.id && topic.unit === unit).map(topic => <a className="topic-row" key={topic.id} href={topicHref(topic)}><span className={`topic-number ${progress.readTopics.includes(topic.id) ? 'reviewed' : ''}`}>{progress.readTopics.includes(topic.id) ? <Check size={18} /> : String(topics.indexOf(topic) + 1).padStart(2, '0')}</span><span className="topic-row-copy"><strong>{topic.shortTitle}</strong><span>{topic.summary}</span></span><span className="topic-duration">{topic.minutes} min</span><ChevronRight className="row-arrow" size={19} /></a>)}</section>)}</div>)}
        {!matches.length && <div className="empty-state"><Search size={26} /><h3>No encontramos ese tema</h3><button className="button secondary" onClick={() => setSearch('')}>Limpiar búsqueda</button></div>}
      </section>
      <aside className="catalog-aside"><figure className="anatomy-figure"><img src="/images/tooth-section.png" width="960" height="960" alt="Esquema conceptual de un diente con esmalte exterior, dentina y pulpa, sin valor diagnóstico" /><figcaption><strong>Del tejido al proceso</strong><span>Una mirada a la estructura dental.</span></figcaption></figure><div className="aside-note"><h2>Una idea para conectar</h2><p>La severidad de una lesión y su actividad son dimensiones distintas. Estudiarlas por separado ayuda a integrar mejor la información.</p><a href="/cariologia/clasificacion">Repasar clasificación<ArrowRight size={15} /></a></div><div className="module-sources"><h3>Referencias</h3>{sources.map(source => <a key={source.id} href={`/fuentes#${source.id}`}>{source.title}{source.year && source.year !== 'Sin fecha' ? <span> {source.year}</span> : null}</a>)}</div></aside>
    </div>
  </>
}

function TopicView({ topic, progress, setProgress, ready }: { topic: Topic, progress: Progress, setProgress: SetProgress, ready: boolean }) {
  const [mode, setMode] = useState<Mode>('leer')
  const [reviewOnly, setReviewOnly] = useState(false)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const requested = params.get('modo')
    if (requested && ['leer', 'practicar', 'tarjetas', 'casos'].includes(requested)) setMode(requested as Mode)
    setReviewOnly(params.get('repaso') === 'errores')
  }, [])
  function changeMode(next: Mode) {
    setMode(next)
    const url = new URL(location.href)
    url.searchParams.set('modo', next)
    url.searchParams.delete('repaso')
    history.replaceState(null, '', url)
    setReviewOnly(false)
  }
  const topicBank = (reviewOnly ? allQuestions : questions).filter(question => question.topicId === topic.id && (!reviewOnly || progress.mistakes.includes(question.id)))
  return <>
    <a className="back-link" href="/"><ArrowLeft size={16} />{subjectById(topic.subject)?.title}</a>
    <div className="page-heading topic-heading"><div><h1>{topic.title}</h1><p>{topic.summary}</p></div><span className="reading-time"><BookOpen size={16} />{topic.minutes} min</span></div>
    <HealthNotice compact />
    <div className="mode-tabs" role="tablist" aria-label="Actividad del tema">{([{ id: 'leer', label: 'Leer', icon: BookOpen }, { id: 'practicar', label: 'Practicar', icon: ClipboardCheck }, { id: 'tarjetas', label: 'Tarjetas', icon: Layers }, { id: 'casos', label: 'Casos', icon: GraduationCap }] as const).map(tab => <button key={tab.id} id={`tab-${tab.id}`} role="tab" aria-selected={mode === tab.id} aria-controls="activity-panel" onClick={() => changeMode(tab.id)} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); const order: Mode[] = ['leer', 'practicar', 'tarjetas', 'casos']; const next = order[(order.indexOf(mode) + (event.key === 'ArrowRight' ? 1 : 3)) % 4]; changeMode(next); document.getElementById(`tab-${next}`)?.focus() } }} tabIndex={mode === tab.id ? 0 : -1}><tab.icon size={17} />{tab.label}</button>)}</div>
    <section id="activity-panel" role="tabpanel" aria-labelledby={`tab-${mode}`}>
      {mode === 'leer' && <div className="reading-layout"><article className="lesson"><div className="lesson-body" dangerouslySetInnerHTML={{ __html: marked.parse(topic.lesson, { async: false }) as string }} /><div className="reading-actions"><button disabled={!ready} className={`button ${progress.readTopics.includes(topic.id) ? 'secondary' : 'primary'}`} onClick={() => setProgress(current => ({ ...current, readTopics: current.readTopics.includes(topic.id) ? current.readTopics.filter(id => id !== topic.id) : [...current.readTopics, topic.id] }))}><BookmarkCheck size={17} />{progress.readTopics.includes(topic.id) ? 'Lectura revisada' : 'Marcar como revisada'}</button><button className="button text-button" onClick={() => changeMode('practicar')}>Practicar este tema<ArrowRight size={17} /></button></div></article><aside className="reading-aside"><h2>Al terminar</h2><ul>{topic.objectives.map(objective => <li key={objective}>{objective}</li>)}</ul><figure><img src={topic.image} alt="Esquema conceptual de tejidos o categorías de lesión; no es una imagen clínica" width="960" height={topic.id === 'clasificacion' ? '432' : '960'} /></figure><h3>Fuentes de la lectura</h3><References items={topic.references} /><p className="fine-print">Síntesis original contrastada con las fuentes. No implica revisión profesional ni equivalencia con el pénsum.</p></aside></div>}
      {mode === 'practicar' && <QuestionPlayer key={`${topic.id}-${reviewOnly}`} bank={topicBank} progress={progress} setProgress={setProgress} heading={reviewOnly ? 'Repaso de errores' : 'Practica del tema'} />}
      {mode === 'tarjetas' && <Flashcards topic={topic} progress={progress} setProgress={setProgress} />}
      {mode === 'casos' && <CaseStudy topic={topic} progress={progress} setProgress={setProgress} />}
    </section>
  </>
}

function QuestionPlayer({ bank, progress, setProgress, heading }: { bank: Question[], progress: Progress, setProgress: SetProgress, heading: string }) {
  const [queue, setQueue] = useState(() => shuffle(bank).map(question => ({ ...question, options: shuffle(question.options) })))
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const question = queue[index]
  function submit() {
    if (!selected || !question) return
    setRevealed(true)
    if (selected === question.correctOptionId) setCorrectCount(value => value + 1)
    setProgress(current => recordPractice(current, question, selected))
  }
  function restart() { setQueue(shuffle(bank).map(question => ({ ...question, options: shuffle(question.options) }))); setIndex(0); setSelected(null); setRevealed(false); setCorrectCount(0) }
  if (!bank.length) return <div className="empty-state"><CheckCircle2 size={32} /><h2>No hay errores pendientes en este tema</h2><a className="button primary" href={`${topicHref(topics.find(item => item.id === progress.lastTopic) ?? topics[0])}?modo=practicar`}>Practicar el tema<ArrowRight size={16} /></a></div>
  if (!question) return <div className="session-complete"><CheckCircle2 size={44} /><h2>Sesión completada</h2><p>{correctCount} de {queue.length} respuestas correctas.</p><div className="action-row"><button className="button primary" onClick={restart}><RotateCcw size={17} />Repetir práctica</button><a className="button secondary" href="/progreso">Ver mi progreso<ArrowRight size={17} /></a></div></div>
  return <div className="practice-layout"><section className="question-tool"><div className="question-meta"><span>{heading}</span><span>{index + 1} / {queue.length}</span></div><progress value={index} max={queue.length} aria-label="Preguntas completadas" /><span className="difficulty">{question.difficulty === 'aplicacion' ? 'Aplicación' : 'Fundamentos'}</span><h2>{question.prompt}</h2><fieldset className="answer-options"><legend className="sr-only">Opciones de respuesta</legend>{question.options.map((option, optionIndex) => <label className={`answer-option ${selected === option.id ? 'chosen' : ''} ${revealed && option.id === question.correctOptionId ? 'correct' : ''} ${revealed && selected === option.id && selected !== question.correctOptionId ? 'incorrect' : ''}`} key={option.id}><input name={`question-${question.id}`} type="radio" checked={selected === option.id} disabled={revealed} onChange={() => setSelected(option.id)} /><span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span><span>{option.text}</span>{revealed && option.id === question.correctOptionId && <CheckCircle2 size={19} />}{revealed && selected === option.id && selected !== question.correctOptionId && <X size={19} />}</label>)}</fieldset>{!revealed ? <button className="button primary" disabled={!selected} onClick={submit}>Comprobar respuesta<ArrowRight size={16} /></button> : <><div className={`answer-feedback ${selected === question.correctOptionId ? 'positive' : 'negative'}`} role="status"><strong>{selected === question.correctOptionId ? 'Respuesta correcta' : 'Esta respuesta necesita repaso'}</strong><p>{question.explanation}</p></div><details className="distractors"><summary>Por qué las otras opciones no corresponden</summary>{question.options.filter(option => option.id !== question.correctOptionId).map(option => <p key={option.id}><strong>{option.text}:</strong> {option.explanation}</p>)}</details><References items={question.references} /><button className="button primary" onClick={() => { setIndex(value => value + 1); setSelected(null); setRevealed(false) }}>{index === queue.length - 1 ? 'Terminar práctica' : 'Siguiente pregunta'}<ArrowRight size={16} /></button></>}</section><aside className="practice-aside"><h3>Conecta el concepto</h3><p>Una respuesta acertada distingue lo que sabemos de lo que el enunciado no permite concluir.</p><img src="/images/tooth-section.png" alt="Esquema conceptual de tejidos dentales" width="960" height="960" /><a href="/fuentes">Consultar bibliografía<ArrowRight size={15} /></a></aside></div>
}

function Flashcards({ topic, progress, setProgress }: { topic: Topic, progress: Progress, setProgress: SetProgress }) {
  const deck = cards.filter(card => card.topicId === topic.id)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const card = deck[index]
  function next(known: boolean) {
    setProgress(current => ({ ...current, knownCards: known ? [...new Set([...current.knownCards, card.id])] : current.knownCards.filter(id => id !== card.id) }))
    setIndex(value => value + 1)
    setFlipped(false)
  }
  if (!card) return <div className="session-complete"><Layers size={42} /><h2>Terminaste las tarjetas</h2><p>{deck.filter(item => progress.knownCards.includes(item.id)).length} de {deck.length} marcadas como recordadas.</p><div className="action-row"><button className="button primary" onClick={() => { setIndex(0); setFlipped(false) }}><RotateCcw size={17} />Repasar de nuevo</button><a className="button secondary" href="/progreso">Mi progreso</a></div></div>
  return <section className="flashcard-section"><div className="question-meta"><span>Tarjetas del tema</span><span>{index + 1} / {deck.length}</span></div><div className={`flashcard ${flipped ? 'flipped' : ''}`}><Layers size={26} /><h2>{flipped ? 'Respuesta' : card.front}</h2>{flipped ? <p>{card.back}</p> : <button className="button secondary" onClick={() => setFlipped(true)}><RotateCcw size={17} />Ver respuesta</button>}</div>{flipped && <><References items={card.references} /><div className="action-row"><button className="button secondary" onClick={() => next(false)}><RotateCcw size={17} />Volver a repasar</button><button className="button primary" onClick={() => next(true)}><Check size={17} />La recuerdo</button></div></>}</section>
}

function CaseStudy({ topic, progress, setProgress }: { topic: Topic, progress: Progress, setProgress: SetProgress }) {
  const available = cases.filter(item => item.topicId === topic.id)
  const [caseId, setCaseId] = useState(available[0]?.id ?? '')
  const item = available.find(entry => entry.id === caseId)
  if (!item) return <div className="empty-state"><GraduationCap size={32} /><h2>No hay casos publicados en este tema</h2><p>Casos disponibles: clasificación, actividad y detección.</p><a className="button primary" href="/cariologia/clasificacion?modo=casos">Estudiar un caso de clasificación<ArrowRight size={17} /></a></div>
  return <section className="case-section">{available.length > 1 && <label>Caso<select value={caseId} onChange={event => setCaseId(event.target.value)}>{available.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}</select></label>}<div className="case-intro"><div><span className="edition-tag">Caso ficticio · educativo</span><h2>{item.title}</h2><p>{item.context}</p></div><figure><img src={item.image} alt="Esquema conceptual de apoyo; la respuesta se fundamenta en la descripción escrita, no en una imagen clínica" width="960" height={item.topicId === 'clasificacion' ? '432' : '960'} /><figcaption>Esquema original de apoyo, no evidencia diagnóstica.</figcaption></figure></div><QuestionPlayer key={caseId} bank={[item.question]} progress={progress} setProgress={setProgress} heading="Razonamiento del caso" /></section>
}

function Exam({ progress, setProgress, ready }: { progress: Progress, setProgress: SetProgress, ready: boolean }) {
  const [topicId, setTopicId] = useState('all')
  const [difficulty, setDifficulty] = useState('all')
  const [count, setCount] = useState(10)
  const [duration, setDuration] = useState(10)
  const [index, setIndex] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [resultId, setResultId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const attempt = progress.activeAttempt
  const bank = questions.filter(question => (topicId === 'all' || question.topicId === topicId) && (difficulty === 'all' || question.difficulty === difficulty))
  const effectiveCount = Math.min(count, bank.length)
  useEffect(() => { const interval = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(interval) }, [])
  useEffect(() => {
    if (attempt && attempt.deadline <= now) {
      setResultId(attempt.id)
      setProgress(current => finishAttempt(current, now))
    }
  }, [attempt, now, setProgress])
  function begin() {
    try {
      setProgress(current => ({ ...current, activeAttempt: createAttempt(bank, effectiveCount, duration) }))
      setIndex(0); setResultId(null); setError('')
    } catch { setError('Revisa cantidad y duración antes de comenzar.') }
  }
  const result = progress.attempts.find(item => item.id === resultId)
  if (result) return <><div className="page-heading"><div><h1>Resultado del simulacro</h1><p>Autoevaluación, no nota oficial.</p></div></div><Results attempt={result} /><div className="action-row"><button className="button primary" onClick={() => setResultId(null)}><RotateCcw size={17} />Nuevo simulacro</button><a className="button secondary" href="/progreso">Repasar mis errores<ArrowRight size={17} /></a></div></>
  if (attempt) {
    const question = attempt.questions[Math.min(index, attempt.questions.length - 1)]
    const remaining = Math.max(0, Math.ceil((attempt.deadline - now) / 1000))
    return <><div className="page-heading"><div><h1>Simulacro en curso</h1><p>{Object.keys(attempt.answers).length} de {attempt.questions.length} respondidas</p></div><span className={`exam-timer ${remaining < 60 ? 'urgent' : ''}`} role="timer" aria-label="Tiempo restante"><Timer size={19} />{Math.floor(remaining / 60).toString().padStart(2, '0')}:{(remaining % 60).toString().padStart(2, '0')}</span></div><section className="question-tool exam-tool"><div className="question-meta"><span>Pregunta {index + 1}</span><span>{attempt.questions.length} en total</span></div><h2>{question.prompt}</h2><fieldset className="answer-options"><legend className="sr-only">Opciones de respuesta</legend>{question.options.map((option, optionIndex) => <label key={option.id} className={`answer-option ${attempt.answers[question.id] === option.id ? 'chosen' : ''}`}><input type="radio" name={`exam-${question.id}`} checked={attempt.answers[question.id] === option.id} onChange={() => setProgress(current => {
      if (!current.activeAttempt) return current
      if (Date.now() >= current.activeAttempt.deadline) return finishAttempt(current)
      return { ...current, activeAttempt: answerAttempt(current.activeAttempt, question.id, option.id) }
    })} /><span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span><span>{option.text}</span></label>)}</fieldset><div className="exam-controls"><button className="button secondary" disabled={index === 0} onClick={() => setIndex(value => value - 1)}><ArrowLeft size={16} />Anterior</button>{index < attempt.questions.length - 1 ? <button className="button primary" onClick={() => setIndex(value => value + 1)}>Siguiente<ArrowRight size={16} /></button> : <button className="button primary" onClick={() => { if (window.confirm('¿Entregar el simulacro? Las preguntas sin responder cuentan como omisiones.')) { setResultId(attempt.id); setProgress(current => finishAttempt(current)) } }}>Entregar simulacro<Check size={16} /></button>}</div></section><nav className="question-navigation" aria-label="Preguntas del simulacro">{attempt.questions.map((item, questionIndex) => <button className={`${questionIndex === index ? 'current' : ''} ${attempt.answers[item.id] ? 'answered' : ''}`} key={item.id} aria-label={`Ir a pregunta ${questionIndex + 1}${attempt.answers[item.id] ? ', respondida' : ''}`} aria-current={questionIndex === index ? 'step' : undefined} onClick={() => setIndex(questionIndex)}>{questionIndex + 1}</button>)}</nav>{error && <p role="alert" className="form-error">{error}</p>}</>
  }
  return <><div className="page-heading"><div><h1>Simulacro</h1><p>Una pausa para poner a prueba lo aprendido.</p></div><span className="edition-tag">Autoevaluación</span></div><div className="exam-setup-layout"><section className="exam-setup"><h2>Prepara tu sesión</h2><label className="form-field">Temas<select value={topicId} onChange={event => setTopicId(event.target.value)}><option value="all">Todos los temas</option>{subjects.map(subject => <optgroup key={subject.id} label={subject.title}>{topics.filter(topic => topic.subject === subject.id).map(topic => <option key={topic.id} value={topic.id}>{topic.shortTitle}</option>)}</optgroup>)}</select></label><div className="form-columns"><label className="form-field">Preguntas<input type="number" min={1} max={bank.length} value={effectiveCount} onChange={event => setCount(Number(event.target.value))} /><span>{bank.length} disponibles</span></label><label className="form-field">Duración (minutos)<input type="number" min={1} max={180} value={duration} onChange={event => setDuration(Number(event.target.value))} /></label></div><details className="advanced-settings"><summary>Ajustes de dificultad</summary><label className="form-field">Nivel<select value={difficulty} onChange={event => setDifficulty(event.target.value)}><option value="all">Fundamentos y aplicación</option><option value="fundamentos">Fundamentos</option><option value="aplicacion">Aplicación</option></select></label></details><button className="button primary" disabled={!ready || effectiveCount < 1 || !Number.isInteger(effectiveCount) || duration < 1 || duration > 180} onClick={begin}><ClipboardCheck size={18} />Comenzar simulacro<ArrowRight size={17} /></button>{error && <p className="form-error" role="alert">{error}</p>}</section><aside className="exam-aside"><Timer size={29} /><h2>Tu próxima evaluación</h2><p>{effectiveCount} preguntas · {duration} minutos</p><ul><li>Un punto por respuesta correcta.</li><li>Errores y omisiones no restan puntos.</li><li>Soluciones al finalizar el intento.</li></ul>{progress.attempts.length > 0 && <div className="last-result"><h3>Último resultado</h3><strong>{score(progress.attempts[0]).percent}%</strong><button className="button text-button" onClick={() => setResultId(progress.attempts[0].id)}>Revisar intento<ArrowRight size={15} /></button></div>}</aside></div></>
}

function Results({ attempt }: { attempt: Attempt }) {
  const result = score(attempt)
  return <section className="results"><div className="results-summary"><div><strong>{result.percent}<span>%</span></strong><p>Respuestas correctas</p></div><dl><div><dt>Aciertos</dt><dd>{result.correct}</dd></div><div><dt>Errores</dt><dd>{result.wrong}</dd></div><div><dt>Omisiones</dt><dd>{result.omitted}</dd></div></dl></div><h2>Por tema</h2><div className="topic-results">{result.byTopic.map(item => <div key={item.topicId}><span>{topics.find(topic => topic.id === item.topicId)?.shortTitle ?? item.topicId}</span><progress value={item.correct} max={item.total} aria-label={`Aciertos en ${item.topicId}`} /><strong>{item.correct} / {item.total}</strong></div>)}</div><h2>Revisión del intento</h2><div className="result-review">{attempt.questions.map((question, index) => <details key={question.id}><summary><span className={attempt.answers[question.id] === question.correctOptionId ? 'result-correct' : 'result-wrong'}>{attempt.answers[question.id] === question.correctOptionId ? <CheckCircle2 size={18} /> : <X size={18} />}</span><span>{index + 1}. {question.prompt}</span></summary><p><strong>Tu respuesta:</strong> {question.options.find(option => option.id === attempt.answers[question.id])?.text ?? 'Sin responder'}</p><p><strong>Respuesta correcta:</strong> {question.options.find(option => option.id === question.correctOptionId)?.text}</p><p>{question.explanation}</p>{question.options.filter(option => option.id !== question.correctOptionId).map(option => <p className="fine-print" key={option.id}><strong>{option.text}:</strong> {option.explanation}</p>)}<References items={question.references} /></details>)}</div></section>
}

function ProgressView({ progress, onExport, onImport, onReset }: { progress: Progress, onExport: () => void, onImport: () => void, onReset: () => void }) {
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const attempt = progress.attempts.find(item => item.id === attemptId)
  const mistakes = allQuestions.filter(question => progress.mistakes.includes(question.id))
  const read = topics.filter(topic => progress.readTopics.includes(topic.id)).length
  const remembered = cards.filter(card => progress.knownCards.includes(card.id)).length
  return <><div className="page-heading"><div><h1>Mi progreso</h1><p>Lo que has revisado y lo que merece otra mirada.</p></div><div className="action-row"><button className="icon-button" onClick={onExport} title="Exportar respaldo" aria-label="Exportar respaldo"><Download size={20} /></button><button className="icon-button" onClick={onImport} title="Importar respaldo" aria-label="Importar respaldo"><Upload size={20} /></button></div></div><section className="progress-summary" aria-label="Resumen de progreso"><div><BookOpen size={22} /><strong>{read}<span> / {topics.length}</span></strong><span>Lecturas revisadas</span></div><div><Layers size={22} /><strong>{remembered}<span> / {cards.length}</span></strong><span>Tarjetas recordadas</span></div><div><RotateCcw size={22} /><strong>{mistakes.length}</strong><span>Preguntas por repasar</span></div></section><div className="progress-columns"><section><h2>Tu avance por tema</h2><div className="progress-topic-list">{topics.map(topic => <a href={topicHref(topic)} key={topic.id}><span>{topic.shortTitle}</span><span className={progress.readTopics.includes(topic.id) ? 'read-badge' : 'pending-badge'}>{progress.readTopics.includes(topic.id) ? 'Revisada' : 'Pendiente'}</span><ChevronRight size={16} /></a>)}</div></section><section><h2>Repaso de errores</h2>{!mistakes.length ? <div className="quiet-empty"><CheckCircle2 size={25} /><p>No hay preguntas pendientes de repaso.</p><a href="/simulacro">Hacer un simulacro<ArrowRight size={15} /></a></div> : [...new Set(mistakes.map(question => question.topicId))].map(topicId => <a className="review-link" key={topicId} href={`${topicHref(topics.find(topic => topic.id === topicId) ?? topics[0])}?modo=practicar&repaso=errores`}><span>{topics.find(topic => topic.id === topicId)?.shortTitle}<small>{mistakes.filter(question => question.topicId === topicId).length} preguntas</small></span><ArrowRight size={17} /></a>)}</section></div><section className="attempt-history"><h2>Historial de simulacros</h2>{!progress.attempts.length ? <p className="muted">Aún no hay intentos finalizados.</p> : <div className="history-list">{progress.attempts.map(item => <button key={item.id} onClick={() => setAttemptId(attemptId === item.id ? null : item.id)} aria-expanded={attemptId === item.id}><span>{new Date(item.endedAt!).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</span><span>{item.questions.length} preguntas</span><strong>{score(item).percent}%</strong><ChevronRight size={17} /></button>)}</div>}{attempt && <Results attempt={attempt} />}</section><section className="backup-notice"><div><h2>Datos de este navegador</h2><p>El progreso no se sincroniza entre dispositivos. Borrar los datos del navegador lo elimina; conserva un respaldo para recuperarlo.</p></div><button className="button secondary danger" onClick={onReset}><RotateCcw size={17} />Restablecer progreso</button></section></>
}

function SourcesView() {
  return <><div className="page-heading"><div><h1>Fuentes y alcance</h1><p>La evidencia detrás de cada lectura y actividad.</p></div></div><div className="sources-layout"><article><h2>Bibliografía utilizada</h2>{sources.map(source => <section id={source.id} className="bibliography-entry" key={source.id}><h3>{source.title}</h3><p>{source.author}{source.year && source.year !== 'Sin fecha' ? ` · ${source.year}` : ''}</p><p>{source.note}</p>{source.url ? <a className="external-link" target="_blank" rel="noopener noreferrer" href={source.url}>Consultar {source.id === 'iccms-guia-2014' ? 'portal ICCMS' : 'referencia'}<ExternalLink size={15} /></a> : <p className="fine-print">Documento de clase sin enlace público; no se redistribuye.</p>}</section>)}<h2>Material recibido y pendiente</h2><p>El libro Dental Caries (2015), el documento Caries Dental y las notas Cario forman parte del inventario, pero aún no sustentan ninguna lectura de esta versión. Los apuntes de clase y la presentación de la Resolución 1995 sí se usan, redactados con palabras propias, y no se redistribuyen. No se presentan como leídos por otras personas ni como material oficial de la universidad.</p><p>El enlace de ILERNA sobre Black está pendiente de contraste por su terminología en clases III y IV; no se utilizó para validar las respuestas de este banco.</p><h2>Qué cubre esta versión</h2><p>{topics.length} temas en {subjects.length} materias: {subjects.map(subject => subject.title).join(', ')}. El pénsum de la cohorte y el programa de las asignaturas no están confirmados; esta organización no implica correspondencia oficial con ningún semestre ni cobertura completa de la carrera.</p><h2>Cómo interpretar los casos</h2><p>Las viñetas son ficticias y originales. Los esquemas son conceptuales, no fotografías clínicas. Los ejercicios se resuelven desde sus datos escritos y no permiten diagnosticar pacientes ni elegir prescripciones.</p></article><aside className="sources-aside"><BookOpen size={28} /><h2>Trazabilidad, sin promesas</h2><p>“Verificado contra fuentes” significa contraste documental. No constituye aprobación profesional, revisión por la universidad ni garantía clínica.</p><p>Referencias revisadas el 6 de octubre de 2026. La guía de 2014 se estudia como bibliografía, no como prueba automática de vigencia de todo tratamiento.</p><h3>Imágenes e iconos</h3><p>Esquemas originales: CC BY 4.0. Iconos Lucide: ISC. Tipografías autohospedadas: SIL Open Font License.</p><a href="/images/provenance.json">Procedencia de esquemas<ExternalLink size={15} /></a></aside></div></>
}