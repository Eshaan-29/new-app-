"use client"
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { nanoid } from 'nanoid'
import { createSupabaseBrowserClient } from '@/lib/supabase/browserClient'

const ProfileSchema = z.object({
  name: z.string().min(1, 'Required'),
  university: z.string().min(1, 'Required'),
  bio: z.string().max(280).optional().default(''),
  gender: z.string().optional().default(''),
  pronouns: z.string().optional().default(''),
  grad_year: z.coerce.number().int().min(2000).max(2100).optional(),
  interests: z.string().optional().default(''),
  age_min: z.coerce.number().int().min(18).max(100).default(18),
  age_max: z.coerce.number().int().min(18).max(100).default(30),
  genders: z.string().optional().default(''),
  distance_km: z.coerce.number().int().min(1).max(500).default(50),
})

type ProfileForm = z.infer<typeof ProfileSchema>

export default function ProfilePage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [userId, setUserId] = useState<string | null>(null)
  const [photos, setPhotos] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(ProfileSchema),
    defaultValues: {
      age_min: 18,
      age_max: 30,
      distance_km: 50,
    },
  })

  useEffect(() => {
    let mounted = true
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (!mounted) return
      setUserId(user.id)
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
      if (profile) {
        setValue('name', profile.name ?? '')
        setValue('university', profile.university ?? '')
        setValue('bio', profile.bio ?? '')
        setValue('gender', profile.gender ?? '')
        setValue('pronouns', profile.pronouns ?? '')
        if (profile.grad_year) setValue('grad_year', profile.grad_year)
        setPhotos(Array.isArray(profile.photos) ? profile.photos : [])
      }
      const { data: pref } = await supabase.from('preferences').select('*').eq('user_id', user.id).maybeSingle()
      if (pref) {
        setValue('age_min', pref.age_min)
        setValue('age_max', pref.age_max)
        setValue('distance_km', pref.distance_km)
        setValue('genders', (pref.genders ?? []).join(','))
      }
      setLoading(false)
    })()
    return () => {
      mounted = false
    }
  }, [setValue, supabase])

  const onSubmit = async (values: ProfileForm) => {
    if (!userId) return
    const interests = (values.interests ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const genders = (values.genders ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    await supabase.from('profiles').upsert({
      id: userId,
      name: values.name,
      university: values.university,
      bio: values.bio ?? '',
      gender: values.gender ?? '',
      pronouns: values.pronouns ?? '',
      grad_year: values.grad_year ?? null,
      interests,
      photos,
    })

    await supabase.from('preferences').upsert({
      user_id: userId,
      age_min: values.age_min,
      age_max: Math.max(values.age_min, values.age_max),
      genders,
      distance_km: values.distance_km,
    })
    alert('Profile saved')
  }

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!userId) return
    const file = e.target.files?.[0]
    if (!file) return
    const ext = file.name.split('.').pop() || 'jpg'
    const path = `${userId}/${nanoid()}.${ext}`
    const { error: uploadError } = await supabase.storage.from('profile-photos').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    })
    if (uploadError) {
      alert(`Upload failed: ${uploadError.message}`)
      return
    }
    const { data } = supabase.storage.from('profile-photos').getPublicUrl(path)
    const url = data.publicUrl
    setPhotos((prev) => Array.from(new Set([url, ...prev])))
  }

  if (loading) {
    return <main className="p-6">Loading…</main>
  }

  return (
    <main className="p-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-semibold">Edit Profile</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm">Name</label>
          <input {...register('name')} className="mt-1 w-full border rounded px-3 py-2" />
          {errors.name && <p className="text-sm text-red-600 mt-1">{errors.name.message}</p>}
        </div>
        <div>
          <label className="block text-sm">University</label>
          <input {...register('university')} className="mt-1 w-full border rounded px-3 py-2" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm">Bio</label>
          <textarea {...register('bio')} rows={4} className="mt-1 w-full border rounded px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm">Gender</label>
          <input {...register('gender')} className="mt-1 w-full border rounded px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm">Pronouns</label>
          <input {...register('pronouns')} className="mt-1 w-full border rounded px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm">Graduation year</label>
          <input type="number" {...register('grad_year')} className="mt-1 w-full border rounded px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm">Interests (comma separated)</label>
          <input {...register('interests')} className="mt-1 w-full border rounded px-3 py-2" />
        </div>

        <div className="md:col-span-2 border-t pt-4 mt-2">
          <h3 className="font-medium">Preferences</h3>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm">Age min</label>
              <input type="number" {...register('age_min')} className="mt-1 w-full border rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-sm">Age max</label>
              <input type="number" {...register('age_max')} className="mt-1 w-full border rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-sm">Distance (km)</label>
              <input type="number" {...register('distance_km')} className="mt-1 w-full border rounded px-3 py-2" />
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm">Interested genders (comma separated)</label>
              <input {...register('genders')} className="mt-1 w-full border rounded px-3 py-2" />
            </div>
          </div>
        </div>

        <div className="md:col-span-2 border-t pt-4 mt-2">
          <h3 className="font-medium">Photos</h3>
          <input type="file" accept="image/*" onChange={onUpload} className="mt-2" />
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((url) => (
              <img key={url} src={url} alt="profile" className="w-full h-28 object-cover rounded" />
            ))}
          </div>
        </div>

        <div className="md:col-span-2">
          <button disabled={isSubmitting} type="submit" className="rounded bg-black text-white px-4 py-2">
            {isSubmitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </main>
  )
}

