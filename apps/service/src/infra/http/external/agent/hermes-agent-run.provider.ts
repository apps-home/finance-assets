import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { isAxiosError } from 'axios'
import { firstValueFrom } from 'rxjs'

import {
  AgentRunGateway,
  type AgentRunState,
  AgentUnavailableError,
  type StartAgentRunRequest
} from '@/core/http/external/agent/agent-run.gateway'
import { EnvService } from '@/infra/env/env.service'

interface HermesRunResponse {
  run_id?: string
  status?: string
  output?: string | null
  error?: string | { message?: string } | null
}

const REQUEST_TIMEOUT_MS = 15_000

/** Status do Hermes (`GET /v1/runs/{id}`) para o status do domínio */
export function mapHermesRun(data: HermesRunResponse): AgentRunState {
  const error =
    typeof data.error === 'string' ? data.error : data.error?.message

  switch (data.status) {
    case 'completed':
      return { status: 'completed', output: data.output ?? '' }

    case 'failed':
    case 'cancelled':
    case 'interrupted':
      return { status: 'failed', error: error ?? `Run ${data.status}` }

    case 'waiting_for_approval':
    case 'unknown':
      return { status: 'waiting' }

    default:
      return { status: 'running' }
  }
}

/**
 * Hermes Agent pelo API server (`/v1/runs`), na rede interna do Docker.
 * Sem `HERMES_API_URL` e `HERMES_API_KEY`, fica desligado.
 */
@Injectable()
export class HermesAgentRunProvider implements AgentRunGateway {
  private readonly logger = new Logger(HermesAgentRunProvider.name)

  constructor(
    private readonly httpService: HttpService,
    private readonly env: EnvService
  ) {}

  isEnabled(): boolean {
    return Boolean(
      this.env.get('HERMES_API_URL') && this.env.get('HERMES_API_KEY')
    )
  }

  async start(request: StartAgentRunRequest): Promise<{ runId: string }> {
    const model = this.env.get('HERMES_MODEL')
    const provider = this.env.get('HERMES_PROVIDER')

    const data = await this.call<HermesRunResponse>('post', '/v1/runs', {
      body: {
        input: request.input,
        instructions: request.instructions,
        session_id: request.sessionId,
        ...(model ? { model } : {}),
        ...(provider ? { provider } : {})
      },
      headers: { 'Idempotency-Key': request.key }
    })

    if (!data?.run_id) {
      throw new AgentUnavailableError('Hermes did not return a run id')
    }

    return { runId: data.run_id }
  }

  async get(runId: string): Promise<AgentRunState> {
    try {
      const data = await this.call<HermesRunResponse>(
        'get',
        `/v1/runs/${encodeURIComponent(runId)}`
      )

      return mapHermesRun(data ?? {})
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) {
        return { status: 'not_found' }
      }

      throw error
    }
  }

  async stop(runId: string): Promise<void> {
    try {
      await this.call('post', `/v1/runs/${encodeURIComponent(runId)}/stop`, {
        body: {}
      })
    } catch (error) {
      this.logger.warn(
        `Failed to stop Hermes run ${runId}`,
        error instanceof Error ? error.message : error
      )
    }
  }

  private async call<T>(
    method: 'get' | 'post',
    path: string,
    options: { body?: unknown; headers?: Record<string, string> } = {}
  ): Promise<T | undefined> {
    const baseUrl = this.env.get('HERMES_API_URL')?.replace(/\/+$/, '')
    const apiKey = this.env.get('HERMES_API_KEY')

    if (!baseUrl || !apiKey) {
      throw new AgentUnavailableError('Hermes is not configured')
    }

    try {
      const { data } = await firstValueFrom(
        this.httpService.request<T>({
          method,
          url: `${baseUrl}${path}`,
          data: options.body,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...options.headers
          },
          timeout: REQUEST_TIMEOUT_MS
        })
      )

      return data
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined

      // Fora do ar, ocupado (503/429) ou sem resposta: falha temporária
      if (status === undefined || status === 429 || status >= 500) {
        throw new AgentUnavailableError(
          `Hermes ${method.toUpperCase()} ${path} failed${status ? ` with ${status}` : ''}`
        )
      }

      throw error
    }
  }
}
