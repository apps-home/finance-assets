import { describe, expect, it } from 'vitest'

import { mapHermesRun } from './hermes-agent-run.provider'

describe('mapHermesRun', () => {
  it('should return the output of a completed run', () => {
    expect(
      mapHermesRun({ run_id: 'run_1', status: 'completed', output: 'Done.' })
    ).toEqual({ status: 'completed', output: 'Done.' })
  })

  it('should treat cancelled and interrupted runs as failed', () => {
    expect(mapHermesRun({ status: 'cancelled' })).toEqual({
      status: 'failed',
      error: 'Run cancelled'
    })
    expect(
      mapHermesRun({
        status: 'interrupted',
        error: 'Gateway shutdown interrupted the run.'
      })
    ).toEqual({
      status: 'failed',
      error: 'Gateway shutdown interrupted the run.'
    })
    expect(
      mapHermesRun({ status: 'failed', error: { message: 'boom' } })
    ).toEqual({ status: 'failed', error: 'boom' })
  })

  it('should keep waiting on approvals and unknown outcomes', () => {
    expect(mapHermesRun({ status: 'waiting_for_approval' })).toEqual({
      status: 'waiting'
    })
    expect(mapHermesRun({ status: 'unknown' })).toEqual({ status: 'waiting' })
  })

  it('should treat started and running runs as running', () => {
    expect(mapHermesRun({ status: 'started' })).toEqual({ status: 'running' })
    expect(mapHermesRun({ status: 'running' })).toEqual({ status: 'running' })
    expect(mapHermesRun({})).toEqual({ status: 'running' })
  })
})
