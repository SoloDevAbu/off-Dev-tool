export interface Options {
  mode: string
  indent: string
  urlSafe: boolean
  automatic: boolean
  version: 'v1' | 'v4' | 'v7'
  quantity: string
  upper: boolean
  compact: boolean
  asJson: boolean
}
export const initial: Options = {
  mode: '', indent: '  ', urlSafe: false, automatic: true, version: 'v4',
  quantity: '1', upper: false, compact: false, asJson: false,
}
