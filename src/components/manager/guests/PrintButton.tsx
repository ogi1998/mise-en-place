'use client'

import { Printer } from 'lucide-react'
import Button from '@/components/ui/Button'

export default function PrintButton() {
  return <Button variant="primary" onClick={() => window.print()}><Printer size={16} aria-hidden /> Print or save as PDF</Button>
}
