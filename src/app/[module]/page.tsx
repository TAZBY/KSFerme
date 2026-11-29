import { notFound } from 'next/navigation';
import { Shell } from '@/components/shell';
import { modules } from '@/lib/modules';
import { ModuleManager } from '@/components/module-manager';
export default function ModulePage({params}:{params:{module:string}}){const item=modules.find(m=>m.key===params.module);if(!item)notFound();return <Shell><ModuleManager module={item}/></Shell>}
