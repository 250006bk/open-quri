import { defineConfig, globalIgnores } from 'eslint/config'
import { comments, testing } from '@quri/eslint-config'

export default defineConfig([globalIgnores(['ts-client']), comments, testing])
