import assert from 'node:assert/strict'
import { allQuestions, cards, cases, sources, topics } from '../src/data/curriculum'
import { questionSchema } from '../src/lib/schema'

export function validateContent() {
  for (const collection of [topics, allQuestions, cards, cases, sources]) {
    assert.equal(new Set(collection.map(item => item.id)).size, collection.length, 'IDs duplicados')
  }
  for (const question of allQuestions) {
    questionSchema.parse(question)
    assert.ok(topics.some(topic => topic.id === question.topicId), `Tema inexistente: ${question.id}`)
  }
  for (const resource of [...topics, ...allQuestions, ...cards]) {
    for (const reference of resource.references) {
      const source = sources.find(item => item.id === reference.sourceId)
      assert.ok(source, `Fuente inexistente: ${reference.sourceId}`)
      if (reference.pdfPage) assert.ok(source.pages && reference.pdfPage <= source.pages, 'Pagina fuera del documento')
    }
  }
  assert.ok(questionsForPilot() >= 10)
  assert.ok(cards.filter(card => card.topicId === 'proceso').length >= 10)
  return { topics: topics.length, questions: allQuestions.length, cards: cards.length, cases: cases.length }
}
function questionsForPilot() { return allQuestions.filter(question => question.topicId === 'proceso').length }