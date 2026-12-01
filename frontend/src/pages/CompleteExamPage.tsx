import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Card } from '../components/ui/field'
import { maskCpf } from '../components/masks'
import { api, type Session } from '../session'
import { formatDateBr } from './examForm'

const examTypes = ['Admissional', 'Demissional', 'Periódico', 'Mudança de cargo/função', 'Doença Ocupacional', 'Parto', 'Acidente do Trabalho', 'Doença/Acidente não Ocupacional', 'Retorna ao Trabalho']
const risks = [
  ['calor', 'Calor'], ['umidade', 'Umidade'], ['frio', 'Frio'], ['radiacao', 'Radiação não-ionizante'], ['ruido', 'Ruído'],
  ['gases', 'Gases'], ['solventes', 'Solventes'], ['poeiras', 'Poeiras'], ['limpeza', 'Produtos de limpeza'], ['tintas', 'Tintas'],
  ['microorganismos', 'Microorganismos'], ['peso', 'Movimentação de pesos'], ['esforco', 'Esforço físico'],
  ['repetitivos', 'Movimentos repetitivos'], ['postura', 'Postura inadequada'], ['sentado', 'Predominantemente sentado'], ['empe', 'Predominantemente em pé'],
] as const
const complementares = [
  ['avaliacao', 'Avaliação clínica'], ['audiometria', 'Audiometria'], ['espirometria', 'Espirometria'], ['ecg', 'ECG'],
  ['hemograma', 'Hemograma'], ['chagas', 'Chagas'], ['glicemia', 'Glicemia'], ['rx', 'RX do tórax'],
  ['acuidade', 'Acuidade visual'], ['coproparasitologico', 'Coproparasitológico'], ['coprocultura', 'Coprocultura'], ['vdrl', 'VDRL'],
] as const

type Exam = {
  patientName: string
  birthDate: string
  cpf: string
  rg?: string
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
  const selected = new Set((answers.riscos ?? '').split(',').filter(Boolean))
  const done = new Set((answers.complementares ?? '').split(',').filter(Boolean))

  return (
    <div className="grid gap-4">
      <div className="print:hidden">
        <Card title="Consulta do atendimento">
          <p className="text-sm">Somente leitura. O cargo impresso é o cargo gravado neste exame.</p>
          <dl className="mt-3 grid gap-1 text-sm">
            <div>Paciente: {exam.patientName} — {maskCpf(exam.cpf)} — {formatDateBr(exam.birthDate)}</div>
            <div>Empresa: {exam.companyName} — {exam.companyCnpj}</div>
            <div>Exame: {exam.examType} — {exam.jobTitle} — {formatDateBr(exam.examDate)}</div>
            <div>Conclusão ASO: {answers.asoConclusao} {answers.restricoes ?? ''}</div>
          </dl>
          <button type="button" className="mt-4 text-sm text-teal-800" onClick={() => window.print()}>Imprimir ASO</button>
          <Link className="ml-4 text-sm text-teal-800" to="/exames">Voltar aos exames</Link>
        </Card>
      </div>
      <article className="hidden bg-white p-6 text-sm text-black print:block">
        <header className="mb-4 border-b border-black pb-2 text-center">
          <p className="text-base font-semibold">{exam.doctorName || 'Médico examinador'}</p>
          <p>Médico do Trabalho {exam.doctorCrm ? `— CRM ${exam.doctorCrm}` : ''}</p>
          <h1 className="mt-2 text-lg font-semibold">Atestado de Saúde Ocupacional</h1>
        </header>
        <section className="mb-3 grid grid-cols-2 gap-1">
          <p><strong>Empresa:</strong> {exam.companyName}</p>
          <p><strong>CNPJ:</strong> {exam.companyCnpj || '—'}</p>
          <p><strong>Nome:</strong> {exam.patientName}</p>
          <p><strong>Data de nascimento:</strong> {formatDateBr(exam.birthDate)}</p>
          <p><strong>CPF:</strong> {maskCpf(exam.cpf)}</p>
          <p><strong>RG:</strong> {exam.rg || '—'}</p>
          <p><strong>Função:</strong> {exam.jobTitle}</p>
          <p><strong>Data do exame:</strong> {formatDateBr(exam.examDate)}</p>
        </section>
        <section className="mb-3">
          <p className="font-semibold">Tipo de exame</p>
          <div className="grid grid-cols-3 gap-1">
            {examTypes.map((type) => <p key={type}>{exam.examType === type ? 'X' : ' '} {type}</p>)}
          </div>
        </section>
        <section className="mb-3">
          <p className="font-semibold">Foi clinicamente examinado, estando exposto aos riscos ocupacionais:</p>
          {answers.ausenciaRiscos === 'sim'
            ? <p>X Ausência de riscos ocupacionais</p>
            : <div className="grid grid-cols-3 gap-1">{risks.map(([key, label]) => <p key={key}>{selected.has(key) ? 'X' : ' '} {label}</p>)}</div>}
          {answers.riscoOutros && <p>Outros: {answers.riscoOutros}</p>}
        </section>
        <section className="mb-3">
          <p className="font-semibold">Realizou os seguintes exames complementares:</p>
          <div className="grid grid-cols-2 gap-1">
            {complementares.map(([key, label]) => <p key={key}>{done.has(key) ? 'X' : ' '} {label}{answers[`complementarData_${key}`] ? ` — ${formatDateBr(answers[`complementarData_${key}`])}` : ''}</p>)}
          </div>
          {answers.complementarOutras && <p>Outros: {answers.complementarOutras} {answers.complementarOutrasData ?? ''}</p>}
        </section>
        <section className="mb-8">
          <p><strong>Conclusão:</strong> {answers.asoConclusao || '—'}</p>
          <p><strong>Restrições:</strong> {answers.restricoes || '—'}</p>
        </section>
        <footer className="grid grid-cols-2 gap-8 pt-8">
          <p className="border-t border-black pt-1 text-center">Recebi a 2ª via — assinatura do funcionário</p>
          <p className="border-t border-black pt-1 text-center">Médico examinador<br />{exam.doctorName} {exam.doctorCrm ? `CRM ${exam.doctorCrm}` : ''}</p>
        </footer>
      </article>
    </div>
  )
}
