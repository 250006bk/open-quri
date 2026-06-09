import { chatHandlers } from './handlers/chat'
import { materialsHandlers } from './handlers/materials'
import { quizHandlers } from './handlers/quiz'
import { usersHandlers } from './handlers/users'

export const handlers = [...chatHandlers, ...materialsHandlers, ...quizHandlers, ...usersHandlers]
