import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Logger } from '@nestjs/common'
import { Job } from 'bullmq'

import { JOBS, QUEUES } from '@/core/domain/queue/queue.constants'

import { PollStockInsightRunUseCase } from '../../application/use-cases/poll-stock-insight-run'
import type { StockInsightJobData } from '../../application/use-cases/request-stock-insight'
import { StartStockInsightRunUseCase } from '../../application/use-cases/start-stock-insight-run'

@Processor(QUEUES.STOCK_INSIGHTS)
export class StockInsightProcessor extends WorkerHost {
  private readonly logger = new Logger(StockInsightProcessor.name)

  constructor(
    private readonly startRun: StartStockInsightRunUseCase,
    private readonly pollRun: PollStockInsightRunUseCase
  ) {
    super()
  }

  async process(job: Job<StockInsightJobData>): Promise<void> {
    switch (job.name) {
      case JOBS.STOCK_INSIGHT.START:
        await this.startRun.execute(job.data.insightId, {
          isLastAttempt: job.attemptsMade + 1 >= (job.opts.attempts ?? 1)
        })
        break

      case JOBS.STOCK_INSIGHT.POLL:
        await this.pollRun.execute(job.data.insightId, job.data.round ?? 1)
        break

      default:
        this.logger.warn(`Unknown job name: ${job.name}`)
    }
  }
}
