export type Subject = { id: string; title: string; summary: string }

// Orden de aparición en el catálogo. La organización es provisional: no corresponde a un pénsum oficial.
export const subjects: Subject[] = [
  { id: 'cariologia', title: 'Cariología', summary: 'El proceso de caries, la evaluación de lesiones y el cuidado conservador.' },
  { id: 'patologia', title: 'Patología', summary: 'Resumen de patología oral y general a partir de apuntes de clase.' },
  { id: 'oclusion', title: 'Oclusión y análisis de modelos', summary: 'Ajuste oclusal y análisis de modelos de estudio.' },
  { id: 'historia-clinica', title: 'Historia clínica y normatividad', summary: 'Componentes de la historia clínica y Resolución 1995 de 1999.' },
  { id: 'anestesia', title: 'Anestesia', summary: 'Técnicas de anestesia mandibular.' },
]

export const subjectById = (id: string) => subjects.find(subject => subject.id === id)
