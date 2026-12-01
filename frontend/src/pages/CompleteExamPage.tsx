import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Card } from '../components/ui/field'
import { api, type Session } from '../session'
import { formatDateBr } from './examForm'

type Exam = {
  patientName: string
  birthDate: string
  cpf: string
  companyName: string
  companyCnpj?: string
  examType: string
  jobTitle: string
  examDate: string
  answers: Record<string, string>
  fit: string | null
  doctorName?: string
  doctorCrm?: string
}

export function CompleteExamPage({ session }: { session: Session }) {
  const { queueId } = useParams()
  const [exam, setExam] = useState<Exam | null>(null)

  useEffect(() => {
    void api(`/api/exams/queue/${queueId}/consulta`, session.token).then(setExam)
  }, [queueId, session.token])

  if (!exam) return <p>Carregando consulta...</p>
  const answers = exam.answers ?? {}
  return (
    <div className="grid gap-4">
      <Card title="Consulta do atendimento">
        <p className="text-sm">Somente leitura. Alterações devem voltar à ficha do atendimento.</p>
        <dl className="mt-3 grid gap-1 text-sm">
          <div>Paciente: {exam.patientName} — {exam.cpf} — {formatDateBr(exam.birthDate)}</div>
          <div>Empresa: {exam.companyName} — {exam.companyCnpj}</div>
          <div>Exame: {exam.examType} — {exam.jobTitle} — {formatDateBr(exam.examDate)}</div>
          <div>Resultado clínico: {exam.fit ?? 'não informado'}</div>
          <div>Riscos: {answers.ausenciaRiscos === 'sim' ? 'Ausência de riscos' : answers.riscos}</div>
          <div>Conclusão ASO: {answers.asoConclusao} {answers.restricoes ?? ''}</div>
          <div>Médico: {exam.doctorName} {exam.doctorCrm ? `CRM ${exam.doctorCrm}` : ''}</div>
        </dl>
        <button type="button" className="mt-4 text-sm text-teal-800" onClick={() => window.print()}>Imprimir ASO</button>
        <Link className="ml-4 text-sm text-teal-800" to={`/atendimento/${queueId}`}>Voltar à ficha</Link>
      </Card>
      <section className="hidden print:block">
        <h1>Atestado de Saúde Ocupacional</h1>
        <p>{exam.companyName} — {exam.companyCnpj}</p>
        <p>{exam.patientName} — {exam.cpf} — {exam.jobTitle}</p>
        <p>{exam.examType} — {answers.asoConclusao}</p>
        <p>Riscos: {answers.riscos || 'não selecionados'}</p>
        <p>Restrições: {answers.restricoes || '—'}</p>
        <p>{exam.doctorName} {exam.doctorCrm}</p>
      </section>
    </div>
  )
}
