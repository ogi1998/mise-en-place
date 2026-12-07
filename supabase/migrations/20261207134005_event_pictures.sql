-- #53, part 2: pictures of events.

-- Any signed-in user, also a guest who signed in to book, could upload and overwrite files here, and anyone could list
-- them. Now only the server writes, with the secret key, after checking the manager. Showing a picture needs no policy:
-- the bucket is public, so its links keep working.
DROP POLICY "Authenticated users can upload event covers" ON storage.objects;
DROP POLICY "Authenticated users can update event covers" ON storage.objects;
DROP POLICY "Public read event covers" ON storage.objects;

-- The old form had one cover. cover_image itself is dropped in #98.
UPDATE public.events SET pictures = ARRAY[cover_image] WHERE cover_image IS NOT NULL AND pictures = '{}';

-- 'published' was for the old form. The new one always says what it wants; anything that forgets must not go public.
ALTER TABLE public.events ALTER COLUMN status SET DEFAULT 'draft';
