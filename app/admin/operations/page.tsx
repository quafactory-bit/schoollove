import type { Metadata } from 'next'
import OperationsClient from './OperationsClient'
import PublicAccountConsole from './PublicAccountConsole'
import Part2ChalkboardConsole from './Part2ChalkboardConsole'
import Part2InstantPhotoConsole from './Part2InstantPhotoConsole'
import Part2FunnelConsole from './Part2FunnelConsole'
import Part2SummonsConsole from './Part2SummonsConsole'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: '초대 프로그램 운영 상태', robots: { index:false, follow:false, nocache:true, noarchive:true } }

export default function OperationsPage() {
  return <main className="mx-auto min-h-screen max-w-6xl bg-gray-50 px-6 py-10">
    <h1 className="text-3xl font-black">초대 프로그램 운영 상태</h1>
    <p className="mb-8 mt-2 text-gray-600">개인 원문 없이 접근·작업·내보내기·사고 상태만 표시합니다.</p>
    <div className="space-y-8"><Part2FunnelConsole /><Part2SummonsConsole /><Part2ChalkboardConsole /><Part2InstantPhotoConsole /><PublicAccountConsole /><OperationsClient /></div>
  </main>
}
