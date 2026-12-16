import { format } from 'prettier/standalone'
import * as babel from 'prettier/plugins/babel'
import * as estree from 'prettier/plugins/estree'
import * as html from 'prettier/plugins/html'
import * as postcss from 'prettier/plugins/postcss'
import { format as sqlFormat } from 'sql-formatter'
import { parse, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import { parse as parseCss } from 'postcss'
import * as scss from 'postcss-scss'
import type { Job, Result } from './tools'

const dialects = { PostgreSQL: 'postgresql', MySQL: 'mysql', SQLite: 'sqlite', MariaDB: 'mariadb', 'SQL Server': 'transactsql' } as const
const languages: Record<string, [string, string]> = {
  JavaScript: ['babel', 'js'], TypeScript: ['babel-ts', 'ts'], JSX: ['babel', 'jsx'], TSX: ['babel-ts', 'tsx'],
  HTML: ['html', 'html'], CSS: ['css', 'css'], SCSS: ['scss', 'scss'],
}

// Remove only parser-identified gaps between block elements. Never serialize a
// repaired DOM or rewrite whitespace in text, attributes, script or pre.
function compactHtml(input: string) {
  const blocks = new Set('html head body header footer nav main div section article aside ul ol li table tr td th thead tbody p h1 h2 h3 form'.split(' '))
  const ranges: [number, number][] = []
  function visit(node: DefaultTreeAdapterTypes.Node) {
    if (!('childNodes' in node) || ['pre', 'script', 'style', 'textarea', 'svg', 'math'].includes(node.nodeName)) return
    const children = node.childNodes
    children.forEach((child, i) => {
      const loc = child.sourceCodeLocation
      if (loc && 'value' in child && /^[\t\n\r ]+$/.test(input.slice(loc.startOffset, loc.endOffset)) && blocks.has(node.nodeName) &&
        (!i || blocks.has(children[i - 1].nodeName)) && (i === children.length - 1 || blocks.has(children[i + 1].nodeName))) {
        ranges.push([loc.startOffset, loc.endOffset])
      } else visit(child)
    })
  }
  const parser = /<!doctype|<html[\s>]/i.test(input) ? parse : parseFragment
  visit(parser(input, { sourceCodeLocationInfo: true }))
  let end = 0
  const parts = ranges.sort((a,b) => a[0] - b[0]).map(([start, stop]) => {
    const part = input.slice(end, start)
    end = stop
    return part
  })
  return parts.join('') + input.slice(end)
}

function compactStyle(input: string, isScss: boolean) {
  const root = (isScss ? scss.parse : parseCss)(input, { from: undefined })
  root.walk(node => {
    const prev = node.prev()
    if (prev?.type !== 'comment') node.raws.before = ''
    if (node.type === 'decl' && !node.prop.startsWith('--') && node.raws.between?.trim() === ':') node.raws.between = ':'
    if (node.type === 'rule' || node.type === 'atrule') {
      if (!node.raws.between?.trim()) node.raws.between = ''
      if (node.last?.type !== 'comment') node.raws.after = ''
    }
  })
  return root.toString(isScss ? scss.stringify : undefined).trim()
}

export async function code({ id, input, options: o }: Job): Promise<Result> {
  if (!input.trim()) throw new Error('Enter code first.')
  if (input.length > 2097152) throw new Error('Code exceeds the workspace limit.')
  const useTabs = o.indent === '\t'
  const tabWidth = useTabs ? 2 : o.indent.length
  if (id === 'sql') {
    try {
      const output = sqlFormat(input, {
        language: dialects[o.dialect as keyof typeof dialects], tabWidth, useTabs,
        keywordCase: o.casing.toLowerCase() as 'upper' | 'lower' | 'preserve',
      })
      return { output, extension: 'sql', status: 'Formatted · ' + o.dialect }
    } catch (error) {
      const position = String(error).match(/line \d+.*?col(?:umn)? \d+/i)?.[0]
      throw new Error('SQL syntax error' + (position ? ' at ' + position : '') + '. Check the dialect, quotes and parentheses.')
    }
  }
  const [parser, extension] = languages[id === 'script' ? o.script : o.styles]
  if (o.mode === 'Format' && (!/^\d+$/.test(o.width) || +o.width < 20 || +o.width > 320)) throw new Error('Use a width of 20–320 columns.')
  try {
    // Parse before minifying. Embedded code is never executed.
    const output = await format(input, { parser, plugins: [babel, estree, html, postcss],
      useTabs, tabWidth, printWidth: +o.width || 80, semi: o.semi, singleQuote: o.single,
      jsxSingleQuote: o.single, embeddedLanguageFormatting: 'off' })
    if (o.mode === 'Minify') return {
      output: parser === 'html' ? compactHtml(input) : compactStyle(input, parser === 'scss'),
      extension, status: 'Minified · Conservative whitespace removal',
    }
    return { output, extension, status: 'Formatted · ' + (id === 'script' ? o.script : o.styles) }
  } catch (error) {
    const loc = (error as {loc?: {start?: {line: number; column: number}}}).loc?.start
    throw new Error((loc ? 'Line ' + loc.line + ', column ' + loc.column + ' · ' : '') + 'Check syntax and selected language.')
  }
}
