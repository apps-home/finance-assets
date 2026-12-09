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
  title: 'Finance Assets | Análise de Ações',
  description:
    'Avalie suas ações BR, as da wishlist e as da bolsa com 6 filtros fundamentalistas'
}
