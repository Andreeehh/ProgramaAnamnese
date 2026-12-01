import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import { Input, Select } from '../components/ui/input'
import { api, type Session } from '../session'
import { formatDateBr } from './examForm'

const history = [
  ['antecedentesPessoais', 'Antecedentes pessoais'],
  ['afastamentoTrabalho', 'Afastamento do trabalho'],
  ['cirurgias', 'Cirurgias'],
  ['acidentesTexto', 'Acidentes'],
  ['pcd', 'P.C.D.'],
  ['antecedentesTrabalhistas', 'Antecedentes trabalhistas'],
  ['hv', 'H.V.'],
  ['queixas', 'Queixas e duração'],
] as const

const physical = [
  ['aparelhoRespiratorio', 'Aparelho respiratório'],
  ['aparelhoCirculatorio', 'Aparelho circulatório'],
  ['abdomenTexto', 'Abdômen'],
  ['aparelhoOsteoarticular', 'Aparelho osteoarticular'],
] as const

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
  companyName: string
  companyCnpj?: string
  examType: string
  jobTitle: string
  examDate: string
  answers: Record<string, string>
  fit: string | null
  status: string
}

export function ExamPage({ session }: { session: Session }) {
  const { queueId } = useParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'exame' | 'aso'>('exame')
  const [exam, setExam] = useState<Exam | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [fit, setFit] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    void api(`/api/exams/queue/${queueId}`, session.token).then((loaded: Exam) => {
      setExam(loaded)
      setAnswers(loaded.answers ?? {})
      setFit(loaded.fit ?? '')
    })
  }, [queueId, session.token])

  function set(key: string, value: string) {
    setAnswers((current) => ({ ...current, [key]: value }))
  }

  async function persist() {
    const saved = await api(`/api/exams/queue/${queueId}`, session.token, {
      method: 'PUT',
      body: JSON.stringify({ answers, fit: fit || null }),
    })
    setExam(saved)
    setAnswers(saved.answers ?? {})
  }

  async function save() {
    setMessage('')
    try {
      await persist()
      setMessage('Atendimento gravado.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao gravar.')
    }
  }

  async function finish() {
    setMessage('')
    try {
      await persist()
      await api(`/api/exams/queue/${queueId}/finish`, session.token, { method: 'POST' })
      navigate('/recepcao')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao finalizar.')
    }
  }

  if (!exam) return <p>Carregando ficha...</p>
  const editable = session.role === 'MEDICO' && exam.status === 'EM_ATENDIMENTO'
  const selected = new Set((answers.riscos ?? '').split(',').filter(Boolean))
  const selectedExams = new Set((answers.complementares ?? '').split(',').filter(Boolean))

  function toggle(setName: string, current: Set<string>, key: string) {
    const next = new Set(current)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    const patch: Record<string, string> = { [setName]: [...next].join(',') }
    if (setName === 'complementares' && !next.has(key)) patch[`complementarData_${key}`] = ''
    setAnswers({ ...answers, ...patch })
  }

  return (
    <div className="-m-6 grid h-[calc(100vh-3.5rem)] grid-rows-[auto_auto_1fr_auto]">
      <header className="border-b border-slate-200 bg-white px-4 py-2 text-sm">
        <p className="font-semibold">Exame médico de saúde ocupacional</p>
        <p className="text-slate-600">{exam.patientName} — CPF {exam.cpf} — nasc. {formatDateBr(exam.birthDate)} — {exam.companyName} — {exam.examType} — {exam.jobTitle} — {formatDateBr(exam.examDate)}</p>
      </header>
      <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
        <Button type="button" tabIndex={-1} variant={tab === 'exame' ? 'default' : 'outline'} onClick={() => setTab('exame')}>Exame médico</Button>
        <Button type="button" tabIndex={-1} variant={tab === 'aso' ? 'default' : 'outline'} onClick={() => setTab('aso')}>Atestado de saúde ocupacional</Button>
        {session.role === 'MEDICO' && <Link className="ml-auto self-center text-sm text-teal-800" to={`/atendimento/${queueId}/completo`}>Visualizar atendimento completo</Link>}
      </div>
      <div className="overflow-auto px-4 py-3">
        {tab === 'exame' ? (
          <div className="grid gap-3 xl:grid-cols-2">
            <section>
              <h2 className="mb-2 text-sm font-semibold">Histórico médico</h2>
              <div className="grid gap-2 md:grid-cols-2">
                {history.map(([key, label]) => <Field key={key} label={label}><Input value={answers[key] ?? ''} disabled={!editable} onChange={(e) => set(key, e.target.value)} /></Field>)}
              </div>
            </section>
            <section>
              <h2 className="mb-2 text-sm font-semibold">Exame físico</h2>
              <div className="grid gap-2 md:grid-cols-2">
                <Field label="PA mm Hg"><Input placeholder="120/80" value={answers.pa ?? ''} disabled={!editable} onChange={(e) => set('pa', e.target.value)} /></Field>
                <Field label="FC BPM"><Input inputMode="numeric" value={answers.fc ?? ''} disabled={!editable} onChange={(e) => set('fc', e.target.value)} /></Field>
                {physical.map(([key, label]) => <Field key={key} label={label}><Input value={answers[key] ?? ''} disabled={!editable} onChange={(e) => set(key, e.target.value)} /></Field>)}
              </div>
              <Vision title="Sem óculos" prefix="visaoSem" answers={answers} editable={editable} set={set} />
              <Vision title="Com óculos" prefix="visaoCom" answers={answers} editable={editable} set={set} />
            </section>
          </div>
        ) : (
          <div className="grid gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" disabled={!editable} checked={answers.ausenciaRiscos === 'sim'} onChange={(e) => setAnswers({ ...answers, ausenciaRiscos: e.target.checked ? 'sim' : '', riscos: e.target.checked ? '' : answers.riscos, riscoOutros: e.target.checked ? '' : answers.riscoOutros })} />
              Ausência de riscos ocupacionais
            </label>
            <div className="grid gap-1 md:grid-cols-3 xl:grid-cols-4">
              {risks.map(([key, label]) => <label key={key} className="flex gap-2 text-sm"><input type="checkbox" disabled={!editable || answers.ausenciaRiscos === 'sim'} checked={selected.has(key)} onChange={() => toggle('riscos', selected, key)} />{label}</label>)}
            </div>
            <Field label="Outros riscos"><Input disabled={!editable || answers.ausenciaRiscos === 'sim'} value={answers.riscoOutros ?? ''} onChange={(e) => set('riscoOutros', e.target.value)} /></Field>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {complementares.map(([key, label]) => (
                <div key={key} className="grid gap-1">
                  <label className="flex gap-2 text-sm"><input type="checkbox" disabled={!editable} checked={selectedExams.has(key)} onChange={() => toggle('complementares', selectedExams, key)} />{label}</label>
                  {selectedExams.has(key) && <Input type="date" disabled={!editable} value={answers[`complementarData_${key}`] ?? ''} onChange={(e) => set(`complementarData_${key}`, e.target.value)} />}
                </div>
              ))}
            </div>
            <div className="grid max-w-xl gap-2 md:grid-cols-2">
              <Field label="Outras"><Input disabled={!editable} value={answers.complementarOutras ?? ''} onChange={(e) => set('complementarOutras', e.target.value)} /></Field>
              <Field label="Data de outras"><Input type="date" disabled={!editable} value={answers.complementarOutrasData ?? ''} onChange={(e) => set('complementarOutrasData', e.target.value)} /></Field>
              <Field label="Conclusão do ASO">
                <Select disabled={!editable} value={answers.asoConclusao ?? ''} onChange={(e) => set('asoConclusao', e.target.value)}>
                  <option value="">Selecione</option>
                  <option value="APTO">Apto</option>
                  <option value="APTO_RESTRICOES">Apto com restrições</option>
                  <option value="INAPTO">Inapto</option>
                </Select>
              </Field>
              {answers.asoConclusao === 'APTO_RESTRICOES' && <Field label="Restrições"><Input disabled={!editable} value={answers.restricoes ?? ''} onChange={(e) => set('restricoes', e.target.value)} /></Field>}
            </div>
          </div>
        )}
      </div>
      <footer className="flex flex-wrap items-end gap-3 border-t border-slate-200 bg-white px-4 py-2">
        <div className="w-56">
          <Field label="Resultado clínico">
            <Select value={fit} disabled={!editable} onChange={(e) => setFit(e.target.value)}>
              <option value="">Selecione</option>
              <option value="APTO">Apto(a)</option>
              <option value="INAPTO">Inapto(a)</option>
            </Select>
          </Field>
        </div>
        {editable && (
          <>
            <Button type="button" variant="outline" onClick={() => void save()}>Salvar</Button>
            <Button type="button" onClick={() => void finish()}>Finalizar atendimento</Button>
          </>
        )}
        {message && <p className="pb-2 text-sm text-slate-600">{message}</p>}
      </footer>
    </div>
  )
}

function Vision({ title, prefix, answers, editable, set }: { title: string; prefix: string; answers: Record<string, string>; editable: boolean; set: (key: string, value: string) => void }) {
  const fields = [['DPerto', 'D perto'], ['DLonge', 'D longe'], ['EPerto', 'E perto'], ['ELonge', 'E longe']]
  return (
    <div className="mt-2">
      <h3 className="mb-1 text-sm font-semibold">Visão {title}</h3>
      <div className="grid gap-2 md:grid-cols-4">
        {fields.map(([suffix, label]) => {
          const key = `${prefix}${suffix}`
          return <Field key={key} label={label}><Input value={answers[key] ?? ''} disabled={!editable} onChange={(e) => set(key, e.target.value)} /></Field>
        })}
      </div>
    </div>
  )
}
