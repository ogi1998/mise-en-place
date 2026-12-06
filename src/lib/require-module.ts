import { notFound } from 'next/navigation'
import { isModuleEnabled, type ModuleKey } from '@/lib/modules'
import { requireRestaurant } from '@/lib/require-restaurant'

/** requireRestaurant() for a page that belongs to a module: answers 404 when the restaurant doesn't have it. */
export async function requireModule(module: ModuleKey) {
  const context = await requireRestaurant()
  if (!isModuleEnabled({ id: context.restaurantId }, module)) notFound()
  return context
}
