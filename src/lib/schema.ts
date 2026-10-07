import { z } from 'zod'

export const referenceSchema = z.object({
  sourceId: z.string().min(1),
  locator: z.string().min(1),
  pdfPage: z.number().int().positive().optional(),
})

export const questionSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  topicId: z.string().min(1),
  prompt: z.string().min(10),
  difficulty: z.enum(['fundamentos', 'aplicacion']),
  options: z.array(z.object({ id: z.string(), text: z.string(), explanation: z.string() })).min(3).max(5),
  correctOptionId: z.string(),
  explanation: z.string().min(10),
  references: z.array(referenceSchema).min(1),
  status: z.literal('verificado-contra-fuentes'),
}).superRefine((question, context) => {
  const identifiers = question.options.map(option => option.id)
  if (new Set(identifiers).size !== identifiers.length || !identifiers.includes(question.correctOptionId)) {
    context.addIssue({ code: 'custom', message: 'Opciones duplicadas o respuesta correcta inexistente' })
  }
})

export const attemptSchema = z.object({
  id: z.string().min(1),
  startedAt: z.number().nonnegative(),
  deadline: z.number().nonnegative(),
  endedAt: z.number().nonnegative().nullable(),
  questions: z.array(questionSchema).min(1).max(100),
  answers: z.record(z.string(), z.string()),
}).superRefine((attempt, context) => {
  const identifiers = attempt.questions.map(question => question.id)
  if (new Set(identifiers).size !== identifiers.length || attempt.deadline <= attempt.startedAt) {
    context.addIssue({ code: 'custom', message: 'Intento con preguntas repetidas o fechas invalidas' })
  }
  if (attempt.endedAt !== null && attempt.endedAt < attempt.startedAt) {
    context.addIssue({ code: 'custom', message: 'El intento termina antes de iniciar' })
  }
  for (const [questionId, optionId] of Object.entries(attempt.answers)) {
    const question = attempt.questions.find(item => item.id === questionId)
    if (!question?.options.some(option => option.id === optionId)) {
      context.addIssue({ code: 'custom', message: 'Respuesta ajena al intento' })
    }
  }
})

export const progressSchema = z.object({
  schemaVersion: z.literal(1),
  readTopics: z.array(z.string()).max(1000),
  knownCards: z.array(z.string()).max(5000),
  mistakes: z.array(z.string()).max(5000),
  attempts: z.array(attemptSchema).max(50),
  activeAttempt: attemptSchema.nullable(),
  lastTopic: z.string().nullable(),
}).superRefine((progress, context) => {
  if (progress.activeAttempt?.endedAt !== null && progress.activeAttempt !== null) {
    context.addIssue({ code: 'custom', message: 'El intento activo ya esta finalizado' })
  }
  if (progress.attempts.some(attempt => attempt.endedAt === null)) {
    context.addIssue({ code: 'custom', message: 'Historial con intento sin finalizar' })
  }
})

export type Reference = z.infer<typeof referenceSchema>
export type Question = z.infer<typeof questionSchema>
export type Attempt = z.infer<typeof attemptSchema>
export type Progress = z.infer<typeof progressSchema>