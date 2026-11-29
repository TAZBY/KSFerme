
'use client'

import {
  Activity,
  Bird,
  Boxes,
  Egg,
  Factory,
  HeartPulse,
  House,
  Package,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  UserCog,
  CircleHelp,
  type LucideIcon,
} from 'lucide-react'

const iconMap: Record<string, LucideIcon> = {
  house: House,
  factory: Factory,
  bird: Bird,
  activity: Activity,
  boxes: Boxes,
  package: Package,
  truck: Truck,
  'heart-pulse': HeartPulse,
  egg: Egg,
  users: Users,
  'shopping-cart': ShoppingCart,
  wallet: Wallet,
  'user-cog': UserCog,
}

type ModuleIconProps = {
  name: string
  size?: number
  className?: string
}

export default function ModuleIcon({
  name,
  size = 20,
  className,
}: ModuleIconProps) {
  const Icon = iconMap[name] ?? CircleHelp

  return <Icon size={size} className={className} aria-hidden="true" />
}
