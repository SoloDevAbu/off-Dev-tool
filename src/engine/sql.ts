import { format as sqlFormat } from 'sql-formatter'
import type { Job, Result } from './tools'

const dialects = { PostgreSQL: 'postgresql', MySQL: 'mysql', SQLite: 'sqlite', MariaDB: 'mariadb', 'SQL Server': 'transactsql' } as const
export async function formatSql({ input, options: o }: Job): Promise<Result> {
  if (!input.trim()) throw new Error('Enter code first.')
  if (input.length > 2097152) throw new Error('Code exceeds the workspace limit.')
  const useTabs = o.indent === '\t'
  const tabWidth = useTabs ? 2 : o.indent.length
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
