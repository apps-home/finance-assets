export interface PublishJobOptions {
  /** Atraso em ms antes de o job ficar disponível */
  delay?: number
  /** Id do job: um id que já está na fila não é enfileirado de novo */
  jobId?: string
  /** Tentativas (padrão da fila: 3) */
  attempts?: number
  /** Espera entre tentativas (padrão da fila: exponencial a partir de 1 s) */
  backoff?: { type: 'fixed' | 'exponential'; delay: number }
}

export abstract class DomainJobPublisher {
  abstract publish<T>(
    queue: string,
    job: string,
    payload: T,
    opts?: PublishJobOptions
  ): Promise<void>
  abstract publishBulk<T>(
    queue: string,
    jobs: { name: string; data: T; opts?: { delay?: number } }[]
  ): Promise<void>
}
