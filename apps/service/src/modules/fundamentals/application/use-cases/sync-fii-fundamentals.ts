import { Injectable, Logger } from '@nestjs/common'

import { FiiDataGateway } from '@/core/http/external/fundamentals/fii-data.gateway'

import { FiiFundamentalsRepository } from '../../domain/fii-fundamentals.repository'
import { FUNDAMENTALS_MAX_AGE_MS, RETRY_COOLDOWN_MS } from './sync-fundamentals'

@Injectable()
export class SyncFiiFundamentalsUseCase {
  private readonly logger = new Logger(SyncFiiFundamentalsUseCase.name)
  private lastAttempt = 0

  constructor(
    private readonly repository: FiiFundamentalsRepository,
    private readonly gateway: FiiDataGateway
  ) {}

  /** Troca o snapshot dos FIIs. Devolve `false` se o provider falhou. */
  async execute(now = new Date()): Promise<boolean> {
    const items = await this.gateway.fetchAll()

    if (!items) {
      this.logger.warn('Could not sync FII fundamentals')
      return false
    }

    await this.repository.replaceAll(
      items.map((item) => ({ ...item, fetchedAt: now }))
    )

    this.logger.log(`Synced fundamentals of ${items.length} FIIs`)
    return true
  }

  /**
   * Sincroniza na hora da consulta se o snapshot não existe ou passou de 24h.
   * Falhas não propagam: a consulta segue com o que houver.
   */
  async ensureFresh(now = Date.now()): Promise<void> {
    const latest = await this.repository.latestFetchedAt()

    if (latest && now - latest.getTime() < FUNDAMENTALS_MAX_AGE_MS) {
      return
    }

    if (now - this.lastAttempt < RETRY_COOLDOWN_MS) {
      return
    }

    this.lastAttempt = now

    try {
      await this.execute(new Date(now))
    } catch (error) {
      this.logger.error(
        'Failed to sync FII fundamentals',
        error instanceof Error ? error.stack : error
      )
    }
  }
}
