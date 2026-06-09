import { createContext, useContext } from 'react'
import type { OpenapiQueryClient } from 'openapi-react-query'
import type { Client } from 'openapi-fetch'
import type { paths } from '@quri/contracts/types'

interface ApiContextValue {
  api: OpenapiQueryClient<paths>
  client: Client<paths>
}

const ApiContext = createContext<ApiContextValue | null>(null)

export const ApiProvider = ApiContext.Provider

export function useApi(): OpenapiQueryClient<paths> {
  const value = useContext(ApiContext)
  if (!value) {
    throw new Error('ApiProvider is missing. Wrap your component tree with <ApiProvider>.')
  }
  return value.api
}

export function useClient(): Client<paths> {
  const value = useContext(ApiContext)
  if (!value) {
    throw new Error('ApiProvider is missing. Wrap your component tree with <ApiProvider>.')
  }
  return value.client
}
