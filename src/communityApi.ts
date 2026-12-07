import { supabase } from './supabase.ts'

export type Role = 'student' | 'staff'
export type StaffStatus = 'none' | 'pending' | 'approved' | 'rejected'

export type Person = {
  id: number
  name: string | null
  display_name: string | null
  headline: string | null
  bio: string | null
  location: string | null
  interests: string[] | null
  account_role: Role
  staff_status: StaffStatus
  is_creator: boolean
  auth_user_id: string | null
}

export type Education = {
  id: number
  user_id: number
  institution_name: string
  qualification: string | null
  course_name: string | null
  start_date: string | null
  end_date: string | null
  start_year: number | null
  end_year: number | null
  is_current: boolean
  description: string | null
  show_on_cv: boolean
}

export type Skill = {
  id: number
  user_id: number
  skill_name: string
  proficiency_level: string | null
  show_on_cv: boolean
}

export type Experience = {
  id: number
  user_id: number
  company_name: string
  job_title: string
  start_date: string | null
  end_date: string | null
  is_current: boolean
  description: string | null
  show_on_cv: boolean
}

export type Project = {
  id: number
  user_id: number
  project_name: string
  description: string | null
  start_date: string | null
  end_date: string | null
  is_current: boolean
  show_on_cv: boolean
}

export type PrivateDetails = {
  user_id: number
  address: string | null
  phone_number: string | null
  date_of_birth: string | null
  marital_status: string | null
}

export type Like = {
  profile_id: number
  liker_id: number
}

export type PendingStaff = {
  id: number
  name: string | null
  display_name: string | null
  headline: string | null
  email: string | null
}

export type ProfileDetail = {
  education: Education[]
  skills: Skill[]
  experience: Experience[]
  projects: Project[]
}

export type ActivityDraft = {
  kind: 'study' | 'work' | 'project'
  title: string
  place: string
  start: string
  end: string
  current: boolean
  detail: string
  show: boolean
}

const peopleColumns =
  'id, name, display_name, headline, bio, location, interests, account_role, staff_status, is_creator, auth_user_id'

function client() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

function message(error: { message: string }) {
  if (/column|relation|function|schema cache|account_role|staff_status|profile_likes/i.test(error.message)) {
    return 'The community tables are not ready yet. Run the CV profile SQL, then supabase/community.sql, in the Supabase SQL editor.'
  }
  return error.message
}

export function personName(person: { display_name: string | null; name: string | null; email?: string | null }) {
  return person.display_name?.trim() || person.name?.trim() || person.email?.trim() || 'Unnamed'
}

export function formatWhen(
  start: string | null,
  end: string | null,
  current: boolean,
  startYear?: number | null,
  endYear?: number | null,
) {
  const fmt = (value: string) =>
    new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
  if (start || end) {
    const left = start ? fmt(start) : '…'
    const right = current || !end ? 'now' : fmt(end)
    return `${left} – ${right}`
  }
  if (startYear || endYear) return `${startYear ?? '…'} – ${current || !endYear ? 'now' : endYear}`
  return 'Dates not added yet'
}

export async function loadCommunity(userId: string | null) {
  const db = client()
  const peopleQuery = await db.from('users').select(peopleColumns).order('name', { ascending: true })
  if (peopleQuery.error) throw new Error(message(peopleQuery.error))
  const people = (peopleQuery.data ?? []) as Person[]
  const me = userId ? people.find((person) => person.auth_user_id === userId) ?? null : null

  const likesQuery = await db.from('profile_likes').select('profile_id, liker_id')
  if (likesQuery.error) throw new Error(message(likesQuery.error))

  let pending: PendingStaff[] = []
  if (me?.is_creator) {
    const pendingQuery = await db.rpc('pending_staff')
    if (pendingQuery.error) throw new Error(message(pendingQuery.error))
    pending = (pendingQuery.data ?? []) as PendingStaff[]
  }

  return {
    people,
    me,
    likes: (likesQuery.data ?? []) as Like[],
    pending,
  }
}

export async function loadProfile(userId: number): Promise<ProfileDetail> {
  const db = client()
  const [education, skills, experience, projects] = await Promise.all([
    db.from('user_education').select('*').eq('user_id', userId).order('start_date', { ascending: false }),
    db.from('user_skills').select('*').eq('user_id', userId).order('skill_name'),
    db.from('user_experience').select('*').eq('user_id', userId).order('start_date', { ascending: false }),
    db.from('user_projects').select('*').eq('user_id', userId).order('start_date', { ascending: false }),
  ])
  const failed = education.error ?? skills.error ?? experience.error ?? projects.error
  if (failed) throw new Error(message(failed))
  return {
    education: (education.data ?? []) as Education[],
    skills: (skills.data ?? []) as Skill[],
    experience: (experience.data ?? []) as Experience[],
    projects: (projects.data ?? []) as Project[],
  }
}

export async function loadPrivate(userId: number) {
  const db = client()
  const { data, error } = await db.from('user_private').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(message(error))
  return (data as PrivateDetails | null) ?? null
}

export async function saveProfile(
  id: number,
  input: { name: string; headline: string; bio: string; location: string; interests: string[] },
) {
  const db = client()
  const { error } = await db
    .from('users')
    .update({
      name: input.name,
      display_name: input.name,
      headline: input.headline || null,
      bio: input.bio || null,
      location: input.location || null,
      interests: input.interests,
    })
    .eq('id', id)
  if (error) throw new Error(message(error))
}

export async function savePrivate(userId: number, input: Omit<PrivateDetails, 'user_id'>) {
  const db = client()
  const { error } = await db.from('user_private').upsert({ user_id: userId, ...input })
  if (error) throw new Error(message(error))
}

function yearOf(value: string) {
  return value ? Number(value.slice(0, 4)) : null
}

export function activityError(draft: ActivityDraft) {
  if (!draft.title.trim() || (draft.kind !== 'project' && !draft.place.trim())) return 'Add what you are doing, and where.'
  if (!draft.start) return 'Add the start date.'
  if (!draft.current && !draft.end) return 'Add the end date, or mark that you are still doing it.'
  if (draft.end && draft.end < draft.start) return 'The end date needs to be after the start date.'
  return null
}

export async function addActivity(userId: number, draft: ActivityDraft) {
  const problem = activityError(draft)
  if (problem) throw new Error(problem)
  const db = client()
  const end = draft.current ? null : draft.end
  if (draft.kind === 'study') {
    const { error } = await db.from('user_education').insert({
      user_id: userId,
      institution_name: draft.place.trim(),
      qualification: draft.title.trim(),
      course_name: draft.detail.trim() || null,
      start_date: draft.start,
      end_date: end,
      start_year: yearOf(draft.start),
      end_year: yearOf(end ?? ''),
      is_current: draft.current,
      description: draft.detail.trim() || null,
      show_on_cv: draft.show,
    })
    if (error) throw new Error(message(error))
    return
  }
  if (draft.kind === 'work') {
    const { error } = await db.from('user_experience').insert({
      user_id: userId,
      company_name: draft.place.trim(),
      job_title: draft.title.trim(),
      description: draft.detail.trim() || null,
      start_date: draft.start,
      end_date: end,
      is_current: draft.current,
      show_on_cv: draft.show,
    })
    if (error) throw new Error(message(error))
    return
  }
  const { error } = await db.from('user_projects').insert({
    user_id: userId,
    project_name: draft.title.trim(),
    description: draft.detail.trim() || null,
    start_date: draft.start,
    end_date: end,
    is_current: draft.current,
    show_on_cv: draft.show,
  })
  if (error) throw new Error(message(error))
}

export async function addSkill(userId: number, name: string, level: string) {
  const db = client()
  const { error } = await db.from('user_skills').insert({
    user_id: userId,
    skill_name: name.trim(),
    proficiency_level: level || null,
    show_on_cv: true,
  })
  if (error) throw new Error(message(error))
}

export async function removeRow(table: 'user_education' | 'user_skills' | 'user_experience' | 'user_projects', id: number) {
  const db = client()
  const { error } = await db.from(table).delete().eq('id', id)
  if (error) throw new Error(message(error))
}

export async function toggleLike(profileId: number, likerId: number, liked: boolean) {
  const db = client()
  const query = liked
    ? db.from('profile_likes').delete().eq('profile_id', profileId).eq('liker_id', likerId)
    : db.from('profile_likes').insert({ profile_id: profileId, liker_id: likerId })
  const { error } = await query
  if (error) throw new Error(message(error))
}

export async function requestStaff() {
  const db = client()
  const { error } = await db.rpc('request_staff')
  if (error) throw new Error(message(error))
}

export async function withdrawStaff() {
  const db = client()
  const { error } = await db.rpc('withdraw_staff')
  if (error) throw new Error(message(error))
}

export async function reviewStaff(target: number, approve: boolean) {
  const db = client()
  const { error } = await db.rpc('review_staff', { target, approve })
  if (error) throw new Error(message(error))
}
