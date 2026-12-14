import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App'

test('the local interface check can be repeated', () => {
  render(<App />)
  const status = screen.getByRole('status')
  const initial = status.textContent
  fireEvent.click(screen.getByRole('button', { name: 'Check interface' }))
  expect(status.textContent).toBe('Interface check passed.')
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
  expect(status.textContent).toBe(initial)
})
