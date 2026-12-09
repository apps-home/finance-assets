import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'

import { AgentRunGateway } from '@/core/http/external/agent/agent-run.gateway'

import { HermesAgentRunProvider } from './hermes-agent-run.provider'

@Module({
  imports: [HttpModule],
  providers: [{ provide: AgentRunGateway, useClass: HermesAgentRunProvider }],
  exports: [AgentRunGateway]
})
export class AgentRunModule {}
