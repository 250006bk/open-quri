import { annotationsHandlers } from './handlers/annotations'
import { chatHandlers } from './handlers/chat'
import { materialsHandlers } from './handlers/materials'
import { quizHandlers } from './handlers/quiz'
import { recommendationsHandlers } from './handlers/recommendations'
import { usersHandlers } from './handlers/users'

export const handlers = [
  ...annotationsHandlers,
  ...chatHandlers,
  ...materialsHandlers,
  ...quizHandlers,
  ...recommendationsHandlers,
  ...usersHandlers,
]
