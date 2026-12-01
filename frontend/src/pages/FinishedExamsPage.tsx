import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/field'
import { Input } from '../components/ui/input'
import { api, type Session } from '../session'
import { formatDateBr } from './examForm'

type DoneExam = {
  queueId: string
  patientName: string
  companyName: string
  jobTitle: string
  examDate: string
  examType: string
  fit: string | null
}

export function FinishedExamsPage({ session }: { session: Session }) {
  const [items, setItems] = useState<DoneExam[]>([])
  const [patient, setPatient] = useState('')
  const [date, setDate] = useState('')

  function load(name = patient, examDate = date) {
    const params = new URLSearchParams()
    if (name.trim()) params.set('patient', name.trim())
    if (examDate) params.set('date', examDate)
    const query = params.toString()
    void api(`/api/exams/finished${query ? `?${query}` : ''}`, session.token).then(setItems)
  }

  useEffect(() => {
    void api('/api/exams/finished', session.token).then(setItems)
  }, [session.token])

  return (
    <Card title="Exames realizados">
      <form
        className="mb-3 grid gap-2 sm:grid-cols-[1fr_11rem_auto]"
        onSubmit={(event) => {
          event.preventDefault()
          load()
        }}
      >
        <Input placeholder="Paciente" value={patient} onChange={(event) => setPatient(event.target.value)} />
        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Data do exame" />
        <Button type="submit">Filtrar</Button>
      </form>
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li key={item.queueId} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>
              <strong>{item.patientName}</strong>
              <span className="text-slate-500"> — {item.companyName} — {item.jobTitle} — {item.examType} — {formatDateBr(item.examDate)} — {item.fit ?? 'sem resultado'}</span>
            </span>
            <span className="flex shrink-0 gap-3">
              <Link className="text-teal-800" to={`/atendimento/${item.queueId}/completo`}>ASO</Link>
              <Link className="text-teal-800" to={`/atendimento/${item.queueId}`}>Exame médico</Link>
            </span>
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-slate-500">Nenhum exame finalizado.</li>}
      </ul>
    </Card>
  )
}
