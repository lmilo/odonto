import { progressSchema, type Attempt, type Progress, type Question } from './schema'

export const storageKey = 'odontoestudio.progress.v1'

export function emptyProgress(): Progress {
  return { schemaVersion: 1, readTopics: [], knownCards: [], mistakes: [], attempts: [], activeAttempt: null, lastTopic: null }
}

export function shuffle<Item>(items: readonly Item[], random = Math.random): Item[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1))
    ;[result[index], result[target]] = [result[target], result[index]]
  }
  return result
}

export function createAttempt(bank: Question[], count: number, duration: number, now = Date.now()): Attempt {
  const unique = [...new Map(bank.map(question => [question.id, question])).values()]
  if (!Number.isInteger(count) || count < 1 || count > unique.length || count > 100) {
    throw new Error('La cantidad supera las preguntas disponibles')
  }
  if (!Number.isFinite(duration) || duration < 1 || duration > 180) throw new Error('Duracion invalida')
  return {
    id: crypto.randomUUID(), startedAt: now, deadline: now + duration * 60_000, endedAt: null,
    questions: shuffle(unique).slice(0, count).map(question => {
      const snapshot = structuredClone(question)
      return { ...snapshot, options: shuffle(snapshot.options) }
    }),
    answers: {},
  }
}

export function answerAttempt(attempt: Attempt, questionId: string, optionId: string, now = Date.now()): Attempt {
  if (attempt.endedAt !== null || now >= attempt.deadline) throw new Error('El intento ha finalizado')
  const question = attempt.questions.find(item => item.id === questionId)
  if (!question?.options.some(option => option.id === optionId)) throw new Error('Respuesta invalida')
  return { ...attempt, answers: { ...attempt.answers, [questionId]: optionId } }
}

export function score(attempt: Attempt) {
  const correct = attempt.questions.filter(question => attempt.answers[question.id] === question.correctOptionId).length
  const answered = Object.keys(attempt.answers).length
  const byTopic = [...new Set(attempt.questions.map(question => question.topicId))].map(topicId => {
    const questions = attempt.questions.filter(question => question.topicId === topicId)
    return { topicId, total: questions.length, correct: questions.filter(question => attempt.answers[question.id] === question.correctOptionId).length }
  })
  return { correct, wrong: answered - correct, omitted: attempt.questions.length - answered, percent: Math.round(correct / attempt.questions.length * 100), byTopic }
}

export function finishAttempt(progress: Progress, now = Date.now()): Progress {
  if (!progress.activeAttempt) return progress
  const attempt = { ...progress.activeAttempt, endedAt: Math.min(now, progress.activeAttempt.deadline) }
  const mistakes = new Set(progress.mistakes)
  for (const question of attempt.questions) {
    if (attempt.answers[question.id] === question.correctOptionId) mistakes.delete(question.id)
    else mistakes.add(question.id)
  }
  return { ...progress, activeAttempt: null, attempts: [attempt, ...progress.attempts].slice(0, 50), mistakes: [...mistakes] }
}

export function parseBackup(text: string, now = Date.now()): Progress {
  if (text.length > 3_000_000) throw new Error('El respaldo es demasiado grande')
  const result = progressSchema.safeParse(JSON.parse(text))
  if (!result.success) throw new Error('El respaldo no tiene un formato compatible')
  return result.data.activeAttempt && result.data.activeAttempt.deadline <= now ? finishAttempt(result.data, now) : result.data
}

export function recordPractice(progress: Progress, question: Question, optionId: string): Progress {
  const mistakes = new Set(progress.mistakes)
  if (optionId === question.correctOptionId) mistakes.delete(question.id)
  else mistakes.add(question.id)
  return { ...progress, mistakes: [...mistakes], lastTopic: question.topicId }
}