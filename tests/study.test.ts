import { describe, expect, it } from 'vitest'
import { answerAttempt, createAttempt, emptyProgress, finishAttempt, parseBackup, recordPractice, score } from '../src/lib/study'
import { questionSchema, type Question } from '../src/lib/schema'
import { validateContent } from '../scripts/validate-content'
import { allQuestions, sources, topics } from '../src/data/curriculum'
import { subjects } from '../src/data/subjects-meta'

const question: Question = {
  id: 'test', version: 1, topicId: 'test-topic', prompt: 'Pregunta de prueba del motor', difficulty: 'fundamentos',
  options: ['a', 'b', 'c'].map(id => ({ id, text: id, explanation: 'Dato de prueba, no contenido academico' })),
  correctOptionId: 'a', explanation: 'Explicacion de prueba, no contenido academico',
  references: [{ sourceId: 'fixture', locator: 'Solo tests' }], status: 'verificado-contra-fuentes',
}
const bank = [question, { ...question, id: 'test-2' }]

describe('motor de estudio', () => {
  it('valida el contenido academico', () => {
    const totals = validateContent()
    expect(totals.topics).toBeGreaterThanOrEqual(36)
    expect(totals.questions).toBeGreaterThanOrEqual(300)
    expect(totals.cases).toBe(3)
  })
  it('no duplica preguntas y rechaza cantidades imposibles', () => {
    const attempt = createAttempt([...bank, question], 2, 5, 1000)
    expect(new Set(attempt.questions.map(item => item.id)).size).toBe(2)
    expect(() => createAttempt(bank, 3, 5)).toThrow()
    expect(() => createAttempt(bank, 1, 0)).toThrow()
  })
  it('conserva snapshots frente a cambios del banco', () => {
    const attempt = createAttempt(bank, 2, 5, 1000)
    const original = attempt.questions.find(item => item.id === 'test')!
    expect(original).not.toBe(question)
    expect(original.options).not.toBe(question.options)
    expect(score({ ...attempt, answers: { test: 'a' } }).percent).toBe(50)
    const mutable = structuredClone(question)
    const frozenAttempt = createAttempt([mutable], 1, 5, 1000)
    mutable.options[0].text = 'Cambio editorial posterior'
    expect(frozenAttempt.questions[0].options.find(option => option.id === 'a')!.text).toBe('a')
  })
  it('calcula aciertos, errores y omisiones', () => {
    const attempt = createAttempt(bank, 2, 5, 1000)
    expect(score({ ...attempt, answers: { test: 'b' } })).toMatchObject({ correct: 0, wrong: 1, omitted: 1, percent: 0 })
    expect(score({ ...attempt, answers: { test: 'a', 'test-2': 'a' } }).percent).toBe(100)
  })
  it('impide responder despues de vencer o con opciones ajenas', () => {
    const attempt = createAttempt(bank, 1, 1, 1000)
    expect(() => answerAttempt(attempt, attempt.questions[0].id, 'a', 61_000)).toThrow()
    expect(() => answerAttempt(attempt, attempt.questions[0].id, 'z', 1100)).toThrow()
  })
  it('recupera intentos vencidos al importar y preserva orden', () => {
    const attempt = createAttempt(bank, 2, 1, 1000)
    const progress = { ...emptyProgress(), activeAttempt: attempt }
    expect(parseBackup(JSON.stringify(progress), 2000).activeAttempt).toEqual(attempt)
    const restored = parseBackup(JSON.stringify(progress), 62_000)
    expect(restored.activeAttempt).toBeNull()
    expect(restored.attempts[0].endedAt).toBe(attempt.deadline)
    expect(restored.mistakes).toHaveLength(2)
  })
  it('un acierto retira el error sin perder el historial', () => {
    const progress = finishAttempt({ ...emptyProgress(), activeAttempt: createAttempt([question], 1, 5, 1000) }, 2000)
    const updated = recordPractice(progress, question, 'a')
    expect(updated.mistakes).toEqual([])
    expect(updated.attempts).toHaveLength(1)
  })
  it('rechaza respaldos invalidos y versiones desconocidas', () => {
    expect(() => parseBackup('{')).toThrow()
    expect(() => parseBackup(JSON.stringify({ ...emptyProgress(), schemaVersion: 99 }))).toThrow()
    const attempt = createAttempt([question], 1, 5, 1000)
    expect(() => parseBackup(JSON.stringify({ ...emptyProgress(), activeAttempt: { ...attempt, answers: { unknown: 'a' } } }))).toThrow()
    expect(() => parseBackup(' '.repeat(3_000_001))).toThrow()
  })
  it('valida contrato de respuesta correcta', () => {
    expect(questionSchema.safeParse({ ...question, correctOptionId: 'missing' }).success).toBe(false)
    expect(questionSchema.safeParse({ ...question, options: [question.options[0], question.options[0], question.options[1]] }).success).toBe(false)
  })
  it('cada tema tiene lección, preguntas y fuentes registradas', () => {
    for (const topic of topics) {
      expect(subjects.some(subject => subject.id === topic.subject), `materia de ${topic.id}`).toBe(true)
      expect(topic.lesson.split(/\s+/).length, `lección corta: ${topic.id}`).toBeGreaterThan(150)
      expect(topic.references.length, `sin fuentes: ${topic.id}`).toBeGreaterThan(0)
      expect(allQuestions.filter(question => question.topicId === topic.id).length, `pocas preguntas: ${topic.id}`).toBeGreaterThanOrEqual(6)
    }
    for (const subject of subjects) expect(topics.some(topic => topic.subject === subject.id), `materia vacía: ${subject.id}`).toBe(true)
  })
  it('cada pregunta cita una fuente con localizador y la respuesta correcta está entre las opciones', () => {
    for (const question of allQuestions) {
      expect(question.references.every(reference => sources.some(source => source.id === reference.sourceId) && reference.locator.length > 2), question.id).toBe(true)
      expect(question.options.filter(option => option.id === question.correctOptionId)).toHaveLength(1)
      expect(question.options.every(option => option.explanation.length > 5), `explicación de opciones: ${question.id}`).toBe(true)
    }
  })
  it('toda fuente usada por un tema está inventariada en fuentes.json', async () => {
    const { readFile } = await import('node:fs/promises')
    const registry = JSON.parse(await readFile('fuentes.json', 'utf8')) as { sources: { id: string }[] }
    const used = new Set(topics.flatMap(topic => topic.references.map(reference => reference.sourceId)))
    for (const id of used) expect(registry.sources.some(source => source.id === id), `no inventariada: ${id}`).toBe(true)
  })
})
