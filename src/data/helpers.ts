import { questionSchema, type Question, type Reference } from '../lib/schema'

export type Source = { id: string; title: string; author: string; year: string; url?: string; note: string; pages: number | null; unit?: 'páginas' | 'diapositivas' }
export type Topic = { id: string; subject: string; title: string; shortTitle: string; unit: string; minutes: number; summary: string; objectives: string[]; lesson: string; references: Reference[]; image?: string }

export const ref = (sourceId: string, locator: string, pdfPage?: number): Reference => (pdfPage ? { sourceId, locator, pdfPage } : { sourceId, locator })

export function makeQuestion(topicId: string, suffix: string, prompt: string, answer: string, why: string, distractors: [string, string][], reference: Reference, difficulty: Question['difficulty'] = 'fundamentos'): Question {
  const id = `${topicId}-${suffix}`
  return questionSchema.parse({
    id, topicId, version: 1, prompt, difficulty, correctOptionId: `${id}-0`, explanation: why,
    options: [[answer, why], ...distractors].map(([text, explanation], index) => ({ id: `${id}-${index}`, text, explanation })),
    references: [reference], status: 'verificado-contra-fuentes',
  })
}

export const topicHref = (topic: Pick<Topic, 'subject' | 'id'>) => `/${topic.subject}/${topic.id}`
