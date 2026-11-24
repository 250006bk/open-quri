interface EnvLike {
  VITE_MATERIAL_CARD_LAYOUT_ENABLED?: string
}

/** 3 列化でカードが約 248px に縮み長い教材名が読みにくくなりうるため、実データで確かめるまで既定では無効にする。 */
export function isMaterialCardLayoutEnabled(env: EnvLike = import.meta.env as EnvLike): boolean {
  return env.VITE_MATERIAL_CARD_LAYOUT_ENABLED === 'true'
}
