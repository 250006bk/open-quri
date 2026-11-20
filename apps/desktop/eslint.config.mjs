import { defineConfig, globalIgnores } from 'eslint/config'
import { comments } from '@quri/eslint-config'

export default defineConfig([globalIgnores(['out', 'web-dist', 'build', 'release']), comments])
