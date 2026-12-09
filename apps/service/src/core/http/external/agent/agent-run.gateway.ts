export interface StartAgentRunRequest {
  /** Chave de idempotência: o mesmo valor devolve o mesmo run, sem começar outro */
  key: string
  sessionId: string
  instructions: string
  input: string
}

/**
 * - `running`: ainda trabalhando
 * - `waiting`: parado esperando algo (aprovação, estado desconhecido); continua sendo consultado até o prazo
 * - `completed`: terminou, com `output`
 * - `failed`: falhou, foi cancelado ou interrompido
 * - `not_found`: o agente não conhece mais o run (status expirado)
 */
export type AgentRunStatus =
  | 'running'
  | 'waiting'
  | 'completed'
  | 'failed'
  | 'not_found'

export interface AgentRunState {
  status: AgentRunStatus
  output?: string
  error?: string
}

/** O agente está fora do ar ou ocupado: quem chamou deve tentar de novo mais tarde */
export class AgentUnavailableError extends Error {
  constructor(message = 'Agent is unavailable') {
    super(message)
    this.name = 'AgentUnavailableError'
  }
}

/**
 * Agente de IA que executa uma tarefa em segundo plano (hoje, o Hermes Agent).
 * `start` e `get` lançam `AgentUnavailableError` em falha temporária.
 */
export abstract class AgentRunGateway {
  abstract isEnabled(): boolean
  abstract start(request: StartAgentRunRequest): Promise<{ runId: string }>
  abstract get(runId: string): Promise<AgentRunState>
  abstract stop(runId: string): Promise<void>
}
