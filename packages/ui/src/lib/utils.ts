import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function withDir<T extends object>(props: T, dir: 'ltr' | 'rtl'): T & { dir: 'ltr' | 'rtl' } {
  return { ...props, dir }
}
