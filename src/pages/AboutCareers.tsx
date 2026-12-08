import { useEffect, useId, useRef, useState } from 'react'
import './AboutCareers.css'

const offerings = [
  {
    title: 'Short courses',
    question: 'What short courses can I take?',
    keywords: /\b(short|courses?|excel|microsoft|azure|comptia|ai fundamentals)\b/i,
    description: 'Build practical skills with courses such as Excel 365, AI Fundamentals, CompTIA A+, and Microsoft Azure.',
    link: '/programmes/?section=short-courses',
    action: 'Browse short courses',
  },
  {
    title: 'Learnerships',
    question: 'What learnerships are available?',
    keywords: /\blearnerships?\b/i,
    description: 'Explore work-based training in technology, office administration, human resources, and early childhood development.',
    link: '/learnerships/',
    action: 'Explore learnerships',
  },
  {
    title: 'Full qualifications',
    question: 'Can I earn a full qualification?',
    keywords: /\b(qualifications?|certificates?|nqf|diplomas?)\b/i,
    description: 'Find formal qualifications in fields such as software development, data science, cloud administration, and management.',
    link: '/programmes/?section=qualifications',
    action: 'Browse qualifications',
  },
  {
    title: 'Cisco Networking Academy',
    question: 'What Cisco courses are offered?',
    keywords: /\b(cisco|python|linux|networking)\b/i,
    description: 'Explore training in networking, cybersecurity, Python, Linux, and IT support.',
    link: '/cisco-networking-academy/',
    action: 'See Cisco courses',
  },
  {
    title: 'Corporate and group training',
    keywords: /\b(corporate|group|team|on[ -]site)\b/i,
    description: 'Arrange training for a team online, on site, or through a combination of both.',
    link: '/corporate-training/',
    action: 'View group training',
  },
  {
    title: 'EISA exam centre',
    keywords: /\b(eisa|exams?|assessments?)\b/i,
    description: 'Find out how to book an External Integrated Summative Assessment for your occupational qualification.',
    link: '/eisa-exams/',
    action: 'View exam bookings',
  },
]

export default function AboutCareers() {
  const heading = useRef<HTMLHeadingElement>(null)
  const chatButton = useRef<HTMLButtonElement>(null)
  const chatId = useId()
  const [chatOpen, setChatOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [asked, setAsked] = useState('')
  const [answer, setAnswer] = useState<(typeof offerings)[number] | null>(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  return (
    <section className="careers-about" aria-labelledby="careers-about-title">
      <div className="careers-about-inner">
        <a className="pill-button" href="#">Back to the student project</a>
        <h1 id="careers-about-title" ref={heading} tabIndex={-1}>About Careers IT</h1>
        <p>Explore the courses, learnerships, and training services offered by Careers IT in South Africa.</p>
        <a className="pill-button careers-catalogue" href="https://careersit.co.za/programmes/">View the full programme catalogue</a>
        <ul className="careers-offerings">
          {offerings.map(({ title, description, link, action }) => (
            <li key={title}>
              <h2>{title}</h2>
              <p>{description}</p>
              <a className="pill-button" href={`https://careersit.co.za${link}`}>{action}</a>
            </li>
          ))}
        </ul>
        <nav className="careers-about-links" aria-label="More from Careers IT">
          <a className="pill-button" href="https://careersit.co.za/register-now/">Book a course</a>
          <a className="pill-button" href="https://careersit.co.za/events/">Events and briefings</a>
        </nav>
      </div>
      <div className="careers-chat" onKeyDown={(event) => {
        if (event.key === 'Escape' && chatOpen) {
          setChatOpen(false)
          chatButton.current?.focus()
        }
      }}>
        <button
          type="button"
          ref={chatButton}
          className="pill-button careers-chat-toggle"
          aria-expanded={chatOpen}
          aria-controls={chatId}
          onClick={() => setChatOpen((open) => !open)}
        >
          Ask me about our courses
        </button>
        <section id={chatId} className="careers-chat-panel" aria-label="Course questions" hidden={!chatOpen}>
          <h2>Choose a question</h2>
          <div className="careers-chat-questions">
            {offerings.filter((offering) => offering.question).map((offering) => (
              <button key={offering.title} type="button" className="pill-button" aria-pressed={answer === offering} onClick={() => {
                setAsked(offering.question ?? '')
                setAnswer(offering)
              }}>
                {offering.question}
              </button>
            ))}
          </div>
          <div className="careers-chat-answer" aria-live="polite">
            {asked && <p><strong>You asked:</strong> {asked}</p>}
            {answer ? (
              <>
                <p>{answer.description}</p>
                <a href={`https://careersit.co.za${answer.link}`}>{answer.action}</a>
              </>
            ) : asked && (
              <p>Try asking about a specific course or <a href="https://careersit.co.za/programmes/">browse the full programme catalogue</a>.</p>
            )}
          </div>
          <form className="careers-chat-form" onSubmit={(event) => {
            event.preventDefault()
            const question = draft.trim()
            if (!question) return
            const specific = offerings.slice(1).find((offering) => offering.keywords.test(question))
            const shortCourses = offerings[0]
            setAsked(question)
            setAnswer(specific ?? (shortCourses.keywords.test(question) ? shortCourses : null))
            setDraft('')
          }}>
            <label htmlFor={`${chatId}-question`}>Your question</label>
            <input
              id={`${chatId}-question`}
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about a course…"
              maxLength={300}
            />
            <button className="pill-button" type="submit" disabled={!draft.trim()}>Send</button>
          </form>
        </section>
      </div>
    </section>
  )
}
