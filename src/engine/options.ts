export const fields = ['Name', 'Email', 'Address', 'Phone', 'Company', 'Job title', 'Username', 'City', 'Country', 'UUID']
export const utilityDefaults = {
  pattern: "([A-Z]+)-([0-9]+)", flags: "g", replacement: "$1 #$2", query: "$.books[*].title",
  level: "Line", unified: false, ignoreSpace: false, ignoreCase: false,
  find: "", substitute: "", prefix: "", suffix: "", draft: "Auto",
  script: 'JavaScript', styles: 'HTML', width: '80', single: false, semi: true,
  dialect: 'PostgreSQL', casing: 'Upper', entity: 'Named', delimiter: 'Comma', headers: true,
  nested: 'JSON cells', table: false, attributes: true, namespaces: true,
  length: '20', lowercase: true, uppercase: true, digits: true, symbols: true,
  exclude: false, alphabet: 'Alphanumeric', custom: '', monotonic: false,
  algorithm: 'SHA-256', format: 'Hex', secret: '', keyFormat: 'UTF-8', expected: '',
  locale: 'en', seed: '', columns: fields.slice(0, 5), fileType: 'JSON',
  size: '512', dark: '#111318', light: '#ffffff', correction: 'M', imageType: 'PNG',
  network: '', security: 'WPA', person: '', phone: '', email: '',
}
export type UtilityOptions = typeof utilityDefaults

export interface Options extends UtilityOptions {
  units?: string
  zone?: string
  destinations?: string[]
  twelve?: boolean
  occurrence?: string
  background?: string
  backing?: string
  harmony?: string
  count?: number
  rotation?: number
  locked?: Record<number, string>
  paletteFormat?: string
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
  ...utilityDefaults, mode: '', indent: '  ', urlSafe: false, automatic: true, version: 'v4',
  quantity: '1', upper: false, compact: false, asJson: false,
}
