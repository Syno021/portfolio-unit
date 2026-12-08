import { useEffect, useRef, useState, type FormEvent } from 'react'
import { setGalaxyZoom } from '../galaxy.ts'
import { supabase } from '../supabase.ts'
import {
  activityError,
  addActivity,
  addSkill,
  formatWhen,
  loadCommunity,
  loadPrivate,
  loadProfile,
  personName,
  removeRow,
  requestStaff,
  reviewStaff,
  savePrivate,
  saveProfile,
  toggleLike,
  withdrawStaff,
  type ActivityDraft,
  type PendingStaff,
  type Person,
  type PrivateDetails,
  type ProfileDetail,
  type Skill,
} from '../communityApi.ts'
import './Community.css'

const groups = [
  { value: 'all', label: 'All' },
  { value: 'staff', label: 'Staff' },
  { value: 'students', label: 'Students' },
] as const

type Group = (typeof groups)[number]['value']

const emptyDraft: ActivityDraft = {
  kind: 'study',
  title: '',
  place: '',
  start: '',
  end: '',
  current: false,
  detail: '',
  show: true,
}

const emptyPrivate: Omit<PrivateDetails, 'user_id'> = {
  address: '',
  phone_number: '',
  date_of_birth: '',
  marital_status: '',
}

function Community({ onHome }: { onHome: () => void }) {
  const [people, setPeople] = useState<Person[]>([])
  const [me, setMe] = useState<Person | null>(null)
  const [likes, setLikes] = useState<{ profile_id: number; liker_id: number }[]>([])
  const [pending, setPending] = useState<PendingStaff[]>([])
  const [group, setGroup] = useState<Group>('all')
  const [menuOpen, setMenuOpen] = useState(false)
  const [selected, setSelected] = useState<Person | null>(null)
  const [detail, setDetail] = useState<ProfileDetail | null>(null)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(supabase !== null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(supabase ? null : 'Supabase is not configured.')
  const [draft, setDraft] = useState<ActivityDraft>(emptyDraft)
  const [skillName, setSkillName] = useState('')
  const [skillLevel, setSkillLevel] = useState('beginner')
  const [profileForm, setProfileForm] = useState({ name: '', headline: '', bio: '', location: '', interests: '' })
  const [privateForm, setPrivateForm] = useState(emptyPrivate)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef(0)
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    return () => {
      window.clearTimeout(closeTimer.current)
      setGalaxyZoom(1)
    }
  }, [])

  async function refresh(keepId?: number) {
    const userId = (await supabase?.auth.getSession())?.data.session?.user.id ?? null
    const loaded = await loadCommunity(userId)
    setPeople(loaded.people)
    setMe(loaded.me)
    setLikes(loaded.likes)
    setPending(loaded.pending)
    if (keepId) {
      const next = loaded.people.find((person) => person.id === keepId) ?? null
      setSelected(next)
      if (next) setDetail(await loadProfile(next.id))
    }
    return loaded.me
  }

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      loadCommunity(data.session?.user.id ?? null)
        .then((loaded) => {
          if (!active) return
          setPeople(loaded.people)
          setMe(loaded.me)
          setLikes(loaded.likes)
          setPending(loaded.pending)
        })
        .catch((reason: unknown) => {
          if (active) setError(reason instanceof Error ? reason.message : 'The community could not load.')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selected) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeProfile()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  function closeProfile() {
    if (!selected || closing) return
    setClosing(true)
    setGalaxyZoom(1)
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setSelected(null)
      setDetail(null)
      setEditing(false)
      setDraft(emptyDraft)
      setClosing(false)
    }, 1100)
  }

  async function openPerson(person: Person, edit: boolean) {
    window.clearTimeout(closeTimer.current)
    setClosing(false)
    setGalaxyZoom(1.82)
    setError(null)
    setSelected(person)
    setEditing(edit)
    setDetail(null)
    try {
      const next = await loadProfile(person.id)
      setDetail(next)
      if (edit) {
        setProfileForm({
          name: person.display_name || person.name || '',
          headline: person.headline || '',
          bio: person.bio || '',
          location: person.location || '',
          interests: (person.interests ?? []).join(', '),
        })
        try {
          const priv = await loadPrivate(person.id)
          setPrivateForm({
            address: priv?.address ?? '',
            phone_number: priv?.phone_number ?? '',
            date_of_birth: priv?.date_of_birth ?? '',
            marital_status: priv?.marital_status ?? '',
          })
        } catch {
          setPrivateForm(emptyPrivate)
        }
      }
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'This profile could not open.')
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'That did not save.')
    } finally {
      setBusy(false)
    }
  }

  const visible = people.filter((person) => {
    if (me && person.id === me.id) return false
    if (group === 'all') return true
    const staff = person.account_role === 'staff' && person.staff_status === 'approved'
    return group === 'staff' ? staff : !staff
  })

  async function signOut() {
    await supabase?.auth.signOut()
    onHome()
  }

  return (
    <section className={`community${selected ? ' is-profile' : ''}`}>
      {!selected && (
      <div className="community-inner">
        <header className="community-hero" onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false)
            menuButton.current?.focus()
          }
        }}>
          <div>
            <h1>Careers IT</h1>
            <p>this is a student project done by software engineering students</p>
          </div>
          <button
            ref={menuButton}
            type="button"
            className="community-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="community-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            Menu
          </button>
          <nav id="community-navigation" className="community-actions" aria-label="Community navigation" data-open={menuOpen}>
            <button type="button" onClick={onHome}>
              Home
            </button>
            {me && (
              <button type="button" onClick={() => {
                setMenuOpen(false)
                void openPerson(me, true)
              }}>
                Profile
              </button>
            )}
            <button type="button" onClick={signOut}>
              Sign out
            </button>
          </nav>
        </header>

        {me?.is_creator && pending.length > 0 && (
          <section className="approval">
            <h2>Staff waiting for your approval</h2>
            <ul>
              {pending.map((person) => (
                <li key={person.id}>
                  <span>
                    <strong>{personName(person)}</strong>
                    <small>{person.email}</small>
                  </span>
                  <span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await reviewStaff(person.id, true)
                          await refresh()
                        })
                      }
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await reviewStaff(person.id, false)
                          await refresh()
                        })
                      }
                    >
                      Decline
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="community-choices" role="group" aria-label="Filter people">
          {groups.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={group === value} onClick={() => setGroup(value)}>
              {label}
            </button>
          ))}
        </div>

        {error && <p className="community-error">{error}</p>}
        {loading && <p className="community-status">Gathering the community…</p>}

        {!loading && (
          <section>
            <h2>People you may know</h2>
            {visible.length === 0 ? (
              <p className="community-status">No one is in this group yet.</p>
            ) : (
              <div className="people-grid">
                {visible.map((person) => (
                  <button key={person.id} type="button" className="person-card" onClick={() => openPerson(person, false)}>
                    <span className="avatar" aria-hidden="true">
                      {personName(person).slice(0, 1).toUpperCase()}
                    </span>
                    <strong>{personName(person)}</strong>
                    <em>{person.headline || 'Profile coming together'}</em>
                    <small>{likes.filter((like) => like.profile_id === person.id).length} likes</small>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
      )}

      {selected && (
        <article className={`profile-page${closing ? ' is-leaving' : ''}`} aria-labelledby="profile-title">
          <div className="profile-page-inner">
            <button type="button" className="profile-back" onClick={closeProfile}>
              Back to the community
            </button>
            <header className="profile-hero">
              <div className="profile-orbit" aria-hidden="true">
                <span>{personName(selected).slice(0, 1).toUpperCase()}</span>
              </div>
              <div className="profile-identity">
                <p className="profile-kicker">{standing(selected)}</p>
                <h2 id="profile-title">{personName(selected)}</h2>
                <p className="profile-headline">{selected.headline || 'A profile still finding its orbit'}</p>
                {selected.location && <p className="profile-location">{selected.location}</p>}
              </div>
              <dl className="profile-stats">
                <div>
                  <dt>Likes</dt>
                  <dd>{likes.filter((like) => like.profile_id === selected.id).length}</dd>
                </div>
                <div>
                  <dt>Studies</dt>
                  <dd>{detail?.education.length ?? '—'}</dd>
                </div>
                <div>
                  <dt>Roles</dt>
                  <dd>{detail?.experience.length ?? '—'}</dd>
                </div>
                <div>
                  <dt>Projects</dt>
                  <dd>{detail?.projects.length ?? '—'}</dd>
                </div>
              </dl>
              <div className="profile-hero-actions">
                {me && selected.id !== me.id && (
                  <button
                    type="button"
                    className="like-button"
                    aria-pressed={likes.some((like) => like.profile_id === selected.id && like.liker_id === me.id)}
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const liked = likes.some((like) => like.profile_id === selected.id && like.liker_id === me.id)
                        await toggleLike(selected.id, me.id, liked)
                        await refresh(selected.id)
                      })
                    }
                  >
                    <Heart />
                    {likes.some((like) => like.profile_id === selected.id && like.liker_id === me.id) ? 'Liked' : 'Like'}
                  </button>
                )}
                {selected.id === me?.id && !editing && (
                  <button type="button" className="like-button" onClick={() => openPerson(me, true)}>
                    Edit your profile
                  </button>
                )}
                {selected.id === me?.id && editing && (
                  <button type="button" className="profile-back" onClick={() => setEditing(false)}>
                    View profile
                  </button>
                )}
              </div>
            </header>

            {selected.bio && <blockquote className="profile-bio">{selected.bio}</blockquote>}
            {selected.interests && selected.interests.length > 0 && (
              <ul className="interest-row">
                {selected.interests.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {error && <p className="community-error">{error}</p>}

            {editing && me && selected.id === me.id ? (
              <Editor
                me={me}
                detail={detail}
                busy={busy}
                draft={draft}
                setDraft={setDraft}
                profileForm={profileForm}
                setProfileForm={setProfileForm}
                privateForm={privateForm}
                setPrivateForm={setPrivateForm}
                skillName={skillName}
                setSkillName={setSkillName}
                skillLevel={skillLevel}
                setSkillLevel={setSkillLevel}
                onSaveProfile={(event) => {
                  event.preventDefault()
                  void run(async () => {
                    await saveProfile(me.id, {
                      ...profileForm,
                      interests: profileForm.interests
                        .split(',')
                        .map((item) => item.trim())
                        .filter(Boolean),
                    })
                    await savePrivate(me.id, {
                      address: privateForm.address || null,
                      phone_number: privateForm.phone_number || null,
                      date_of_birth: privateForm.date_of_birth || null,
                      marital_status: privateForm.marital_status || null,
                    })
                    const nextMe = await refresh(me.id)
                    if (nextMe) setSelected(nextMe)
                  })
                }}
                onActivity={(event) => {
                  event.preventDefault()
                  void run(async () => {
                    await addActivity(me.id, draft)
                    setDraft(emptyDraft)
                    setDetail(await loadProfile(me.id))
                  })
                }}
                onSkill={(event) => {
                  event.preventDefault()
                  void run(async () => {
                    if (!skillName.trim()) throw new Error('Name the skill.')
                    await addSkill(me.id, skillName, skillLevel)
                    setSkillName('')
                    setDetail(await loadProfile(me.id))
                  })
                }}
                onRemove={(table, id) =>
                  run(async () => {
                    await removeRow(table, id)
                    setDetail(await loadProfile(me.id))
                  })
                }
                onRequestStaff={() =>
                  run(async () => {
                    await requestStaff()
                    const nextMe = await refresh(me.id)
                    if (nextMe) setSelected(nextMe)
                  })
                }
                onWithdrawStaff={() =>
                  run(async () => {
                    await withdrawStaff()
                    const nextMe = await refresh(me.id)
                    if (nextMe) setSelected(nextMe)
                  })
                }
              />
            ) : (
              <ProfileBody detail={detail} />
            )}
          </div>
        </article>
      )}
    </section>
  )
}

function standing(person: Person) {
  if (person.is_creator && person.account_role === 'staff' && person.staff_status === 'approved') return 'Project creator · Staff'
  if (person.is_creator) return 'Project creator'
  if (person.account_role === 'staff' && person.staff_status === 'approved') return 'Staff'
  if (person.staff_status === 'pending') return 'Student · waiting on staff approval'
  return 'Student'
}

function Heart() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  )
}

function ProfileBody({ detail }: { detail: ProfileDetail | null }) {
  if (!detail) return <p className="community-status">Opening this profile…</p>
  return (
    <div className="profile-bento">
      <ActivityList
        title="Studying"
        empty="No studies on the map yet."
        rows={detail.education.map((row) => ({
          id: row.id,
          title: row.qualification || row.course_name || 'Study',
          place: row.institution_name,
          when: formatWhen(row.start_date, row.end_date, row.is_current, row.start_year, row.end_year),
          detail: row.description,
          current: row.is_current,
        }))}
      />
      <ActivityList
        title="Working"
        empty="No roles on the map yet."
        rows={detail.experience.map((row) => ({
          id: row.id,
          title: row.job_title,
          place: row.company_name,
          when: formatWhen(row.start_date, row.end_date, row.is_current),
          detail: row.description,
          current: row.is_current,
        }))}
      />
      <ActivityList
        title="Projects"
        empty="No projects launched yet."
        rows={detail.projects.map((row) => ({
          id: row.id,
          title: row.project_name,
          place: '',
          when: formatWhen(row.start_date, row.end_date, row.is_current),
          detail: row.description,
          current: row.is_current,
        }))}
      />
      <section className="profile-card profile-skills">
        <h3>Skills</h3>
        {detail.skills.length === 0 ? (
          <p className="community-status">No skills signaled yet.</p>
        ) : (
          <ul className="skill-list">
            {detail.skills.map((skill) => (
              <li key={skill.id}>
                {skill.skill_name}
                {skill.proficiency_level ? <small>{skill.proficiency_level}</small> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ActivityList({
  title,
  empty,
  rows,
  onRemove,
}: {
  title: string
  empty: string
  rows: { id: number; title: string; place: string; when: string; detail: string | null; current?: boolean }[]
  onRemove?: (id: number) => void
}) {
  return (
    <section className="profile-card">
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p className="community-status">{empty}</p>
      ) : (
        <ol className="timeline">
          {rows.map((row) => (
            <li key={row.id}>
              <div>
                <small>
                  {row.when}
                  {row.current ? <em>Now</em> : null}
                </small>
                <strong>{row.title}</strong>
                {row.place && <span>{row.place}</span>}
                {row.detail && <p>{row.detail}</p>}
              </div>
              {onRemove && (
                <button type="button" onClick={() => onRemove(row.id)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function Editor({
  me,
  detail,
  busy,
  draft,
  setDraft,
  profileForm,
  setProfileForm,
  privateForm,
  setPrivateForm,
  skillName,
  setSkillName,
  skillLevel,
  setSkillLevel,
  onSaveProfile,
  onActivity,
  onSkill,
  onRemove,
  onRequestStaff,
  onWithdrawStaff,
}: {
  me: Person
  detail: ProfileDetail | null
  busy: boolean
  draft: ActivityDraft
  setDraft: (draft: ActivityDraft) => void
  profileForm: { name: string; headline: string; bio: string; location: string; interests: string }
  setProfileForm: (value: { name: string; headline: string; bio: string; location: string; interests: string }) => void
  privateForm: Omit<PrivateDetails, 'user_id'>
  setPrivateForm: (value: Omit<PrivateDetails, 'user_id'>) => void
  skillName: string
  setSkillName: (value: string) => void
  skillLevel: string
  setSkillLevel: (value: string) => void
  onSaveProfile: (event: FormEvent<HTMLFormElement>) => void
  onActivity: (event: FormEvent<HTMLFormElement>) => void
  onSkill: (event: FormEvent<HTMLFormElement>) => void
  onRemove: (table: 'user_education' | 'user_skills' | 'user_experience' | 'user_projects', id: number) => void
  onRequestStaff: () => void
  onWithdrawStaff: () => void
}) {
  const draftProblem = draft.title || draft.place || draft.start || draft.end ? activityError(draft) : null
  return (
    <div className="profile-bento profile-edit">
      <section className="profile-card role-box">
        <h3>Who you are</h3>
        {me.staff_status === 'approved' ? (
          <p>You are staff. The project creator approved you.</p>
        ) : me.staff_status === 'pending' ? (
          <p>You asked to be staff. The project creator still has to approve you.</p>
        ) : me.staff_status === 'rejected' ? (
          <p>The project creator declined the staff claim. You are still a student.</p>
        ) : (
          <p>You are a student. A staff claim waits for the project creator.</p>
        )}
        {me.staff_status === 'approved' ? null : me.staff_status === 'pending' ? (
          <button type="button" disabled={busy} onClick={onWithdrawStaff}>
            Stay a student
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={onRequestStaff}>
            I am staff
          </button>
        )}
      </section>

      <form className="profile-card stack-form" onSubmit={onSaveProfile}>
        <h3>Profile</h3>
        <label>
          Name
          <input value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} required />
        </label>
        <label>
          Headline
          <input value={profileForm.headline} onChange={(event) => setProfileForm({ ...profileForm, headline: event.target.value })} />
        </label>
        <label>
          Bio
          <textarea value={profileForm.bio} onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })} rows={3} />
        </label>
        <label>
          Location
          <input value={profileForm.location} onChange={(event) => setProfileForm({ ...profileForm, location: event.target.value })} />
        </label>
        <label>
          Interests
          <input
            value={profileForm.interests}
            placeholder="interfaces, databases, games"
            onChange={(event) => setProfileForm({ ...profileForm, interests: event.target.value })}
          />
        </label>
        <h3>Private details</h3>
        <p className="community-status">Only you can see this part.</p>
        <label>
          Address
          <input value={privateForm.address ?? ''} onChange={(event) => setPrivateForm({ ...privateForm, address: event.target.value })} />
        </label>
        <label>
          Phone
          <input value={privateForm.phone_number ?? ''} onChange={(event) => setPrivateForm({ ...privateForm, phone_number: event.target.value })} />
        </label>
        <label>
          Date of birth
          <input
            type="date"
            value={privateForm.date_of_birth ?? ''}
            onChange={(event) => setPrivateForm({ ...privateForm, date_of_birth: event.target.value })}
          />
        </label>
        <label>
          Marital status
          <input
            value={privateForm.marital_status ?? ''}
            onChange={(event) => setPrivateForm({ ...privateForm, marital_status: event.target.value })}
          />
        </label>
        <button type="submit" disabled={busy}>
          Save profile
        </button>
      </form>

      {detail && (
        <>
          <ActivityList
            title="Studying"
            empty="No studies on the map yet."
            onRemove={(id) => onRemove('user_education', id)}
            rows={detail.education.map((row) => ({
              id: row.id,
              title: row.qualification || row.course_name || 'Study',
              place: row.institution_name,
              when: formatWhen(row.start_date, row.end_date, row.is_current, row.start_year, row.end_year),
              detail: row.description,
              current: row.is_current,
            }))}
          />
          <ActivityList
            title="Working"
            empty="No roles on the map yet."
            onRemove={(id) => onRemove('user_experience', id)}
            rows={detail.experience.map((row) => ({
              id: row.id,
              title: row.job_title,
              place: row.company_name,
              when: formatWhen(row.start_date, row.end_date, row.is_current),
              detail: row.description,
              current: row.is_current,
            }))}
          />
          <ActivityList
            title="Projects"
            empty="No projects launched yet."
            onRemove={(id) => onRemove('user_projects', id)}
            rows={detail.projects.map((row) => ({
              id: row.id,
              title: row.project_name,
              place: '',
              when: formatWhen(row.start_date, row.end_date, row.is_current),
              detail: row.description,
              current: row.is_current,
            }))}
          />
          <section className="profile-card">
            <h3>Skills</h3>
            <ul className="skill-list">
              {detail.skills.map((skill: Skill) => (
                <li key={skill.id}>
                  {skill.skill_name}
                  <button type="button" onClick={() => onRemove('user_skills', skill.id)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <form className="profile-card stack-form" onSubmit={onActivity}>
        <h3>What you are doing</h3>
        <p className="community-status">Every study, job, and project needs a start and an end date.</p>
        <label>
          Kind
          <select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as ActivityDraft['kind'] })}>
            <option value="study">Studying</option>
            <option value="work">Working</option>
            <option value="project">Project</option>
          </select>
        </label>
        <label>
          {draft.kind === 'work' ? 'Role' : draft.kind === 'project' ? 'Project' : 'Qualification'}
          <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required />
        </label>
        {draft.kind !== 'project' && (
          <label>
            {draft.kind === 'work' ? 'Company' : 'Institution'}
            <input value={draft.place} onChange={(event) => setDraft({ ...draft, place: event.target.value })} required />
          </label>
        )}
        <label>
          Start date
          <input type="date" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} required />
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={draft.current}
            onChange={(event) => setDraft({ ...draft, current: event.target.checked, end: event.target.checked ? '' : draft.end })}
          />
          I am still doing this
        </label>
        {!draft.current && (
          <label>
            End date
            <input type="date" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} required />
          </label>
        )}
        <label>
          Notes
          <textarea value={draft.detail} onChange={(event) => setDraft({ ...draft, detail: event.target.value })} rows={2} />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={draft.show} onChange={(event) => setDraft({ ...draft, show: event.target.checked })} />
          Show on your profile
        </label>
        {draftProblem && <p className="community-error">{draftProblem}</p>}
        <button type="submit" disabled={busy}>
          Add this
        </button>
      </form>

      <form className="profile-card stack-form" onSubmit={onSkill}>
        <h3>Add a skill</h3>
        <label>
          Skill
          <input value={skillName} onChange={(event) => setSkillName(event.target.value)} required />
        </label>
        <label>
          Level
          <select value={skillLevel} onChange={(event) => setSkillLevel(event.target.value)}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
        </label>
        <button type="submit" disabled={busy}>
          Add skill
        </button>
      </form>
    </div>
  )
}

export default Community
