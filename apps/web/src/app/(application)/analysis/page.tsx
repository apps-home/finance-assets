import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { getCurrentUser } from '@/shared/lib/current-user'

import AnalysisClient from './AnalysisClient'

async function AnalysisContent() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/sign-in')
  }

  return <AnalysisClient />
}

export default function AnalysisPage() {
  return (
    <Suspense>
      <AnalysisContent />
    </Suspense>
  )
}

export const metadata: Metadata = {
  title: 'Finance Assets | Análise de Ativos',
  description:
    'Avalie suas ações BR e FIIs, os da wishlist e os da bolsa com filtros fundamentalistas'
}
