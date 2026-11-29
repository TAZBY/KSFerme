import { notFound } from 'next/navigation'
import { modules } from '@/lib/modules'
import { ModuleManager } from '@/components/module-manager'

export default function ModulePage({ params }: { params: { module: string } }) {
  const item = modules.find((m) => m.key === params.module)
  if (!item) notFound()
  return <ModuleManager module={item} />
}
