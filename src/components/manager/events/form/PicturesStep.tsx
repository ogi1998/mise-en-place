'use client'

import { ImagePlus, Star, X } from 'lucide-react'
import { MAX_PICTURES, PICTURE_TYPES } from '@/lib/pictures'
import { Step } from './FormParts'

type Props = {
  number: number
  pictures: string[]
  /** Not saved yet: adding a picture saves the draft first. */
  isNew: boolean
  /** A copy that isn't saved yet shows the old event's pictures; they are copied with the first save. */
  isCopy: boolean
  error: string
  onAdd: (file: File) => void
  onChange: (pictures: string[]) => void
}

const ICON_BUTTON = 'flex size-9 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40'

export default function PicturesStep({ number, pictures, isNew, isCopy, error, onAdd, onChange }: Props) {
  const full = pictures.length >= MAX_PICTURES

  return (
    <Step number={number} title="Pictures" done={pictures.length > 0}>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {pictures.map((url, index) => (
          <li key={url} className="relative aspect-[4/3] overflow-hidden rounded-control bg-control">
            {/* eslint-disable-next-line @next/next/no-img-element -- already small, from Supabase storage */}
            <img src={url} alt={`Picture ${index + 1}`} className="size-full object-cover" />
            {index === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-chip bg-black/65 px-2 py-0.5 text-label font-medium text-white">First</span>}
            {!isCopy && (
              <div className="absolute top-1.5 right-1.5 flex gap-1">
                {index > 0 && (
                  <button type="button" aria-label={`Make picture ${index + 1} first`} title="Make first" onClick={() => onChange([url, ...pictures.filter((other) => other !== url)])} className={ICON_BUTTON}>
                    <Star size={15} />
                  </button>
                )}
                <button type="button" aria-label={`Remove picture ${index + 1}`} title="Remove" onClick={() => onChange(pictures.filter((other) => other !== url))} className={ICON_BUTTON}>
                  <X size={16} />
                </button>
              </div>
            )}
          </li>
        ))}
        {!full && !isCopy && (
          <li className="relative flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-line-strong text-label text-muted focus-within:outline-2 focus-within:outline-accent hover:bg-hover">
            <ImagePlus size={20} aria-hidden />
            Add a picture
            <input
              type="file"
              aria-label="Add a picture"
              accept={PICTURE_TYPES.join(',')}
              onChange={(event) => {
                const file = event.target.files?.[0]
                // So the same file can be picked again after an error.
                event.target.value = ''
                if (file) onAdd(file)
              }}
              className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
            />
          </li>
        )}
      </ul>
      {error && <p role="alert" className="text-label text-risk">{error}</p>}
      <p className="text-label text-quiet">
        {isCopy
          ? pictures.length ? 'The pictures are copied when you save. You can change them after that.' : 'You can add pictures after you save.'
          : `${full ? 'Four pictures is the most. Remove one to add another.' : 'Up to four; large photos are made smaller.'} Saved at once. For now guests see only the first one.${isNew ? ' Adding a picture saves the draft first.' : ''}`}
      </p>
    </Step>
  )
}
