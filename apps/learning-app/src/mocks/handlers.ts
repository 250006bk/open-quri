import { chatHandlers } from './handlers/chat'
import { materialsHandlers } from './handlers/materials'
import { quizHandlers } from './handlers/quiz'
import { recommendationsHandlers } from './handlers/recommendations'
import { usersHandlers } from './handlers/users'

export const handlers = [
  ...chatHandlers,
  ...materialsHandlers,
  ...quizHandlers,
  ...recommendationsHandlers,
  ...usersHandlers,
]
