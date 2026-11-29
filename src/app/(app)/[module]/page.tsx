import { notFound } from 'next/navigation'
import { modules } from '@/lib/modules'
import { ModuleManager } from '@/components/module-manager'

// Next.js 15 : les paramètres de route sont fournis sous forme de promesse.
export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: key } = await params
  const item = modules.find((m) => m.key === key)
  if (!item) notFound()
  return <ModuleManager module={item} />
}
