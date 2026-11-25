import { defineConfig, globalIgnores } from 'eslint/config'
import { comments, testing } from '@quri/eslint-config'

export default defineConfig([globalIgnores(['out', 'web-dist', 'build', 'release']), comments, testing])
