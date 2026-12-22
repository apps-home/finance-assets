import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { getCurrentUser } from '@/shared/lib/current-user'

import IncomeTaxClient from './IncomeTaxClient'

async function IncomeTaxContent() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/sign-in')
  }

  return <IncomeTaxClient />
}

export default function IncomeTaxPage() {
  return (
    <Suspense>
      <IncomeTaxContent />
    </Suspense>
  )
}

export const metadata: Metadata = {
  title: 'Finance Assets | Imposto de Renda',
  description:
    'O que mudou em Bens e Direitos e os proventos do ano para a declaração'
}
