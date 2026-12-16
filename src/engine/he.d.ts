declare module 'he' {
  export function encode(value: string, options: { useNamedReferences: boolean; decimal: boolean }): string
  export function decode(value: string): string
}
