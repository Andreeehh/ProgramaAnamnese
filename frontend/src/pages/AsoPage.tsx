import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { Card, Field } from '../components/ui/field'
import { Input, Select } from '../components/ui/input'
import { api, type Session } from '../session'

const risks = [['calor', 'Calor'], ['frio', 'Frio'], ['ruido', 'Ruído'], ['gases', 'Gases'], ['poeiras', 'Poeiras'], ['microorganismos', 'Microorganismos'], ['peso', 'Movimentação de pesos'], ['postura', 'Postura inadequada']]
const exams = [['avaliacao', 'Avaliação clínica'], ['audiometria', 'Audiometria'], ['ecg', 'ECG'], ['hemograma', 'Hemograma'], ['rx', 'RX do tórax'], ['acuidade', 'Acuidade visual']]

export function AsoPage({ session }: { session: Session }) {
  const { queueId } = useParams()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [fit, setFit] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    void api(`/api/exams/queue/${queueId}`, session.token).then((exam) => {
      setAnswers(exam.answers ?? {})
      setFit(exam.fit ?? '')
      setStatus(exam.status)
    })
  }, [queueId, session.token])

  const selected = new Set((answers.riscos ?? '').split(',').filter(Boolean))
  const complementares = new Set((answers.complementares ?? '').split(',').filter(Boolean))
  const editable = status === 'EM_ATENDIMENTO'

  function toggle(setName: string, current: Set<string>, key: string) {
    const next = new Set(current)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setAnswers({ ...answers, [setName]: [...next].join(',') })
  }

  async function save() {
    try {
      await api(`/api/exams/queue/${queueId}`, session.token, { method: 'PUT', body: JSON.stringify({ answers, fit: fit || null }) })
      setMessage('ASO gravado no mesmo atendimento.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao gravar.')
    }
  }

  return (
    <Card title="Dados do ASO">
      <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" disabled={!editable} checked={answers.ausenciaRiscos === 'sim'} onChange={(e) => setAnswers({ ...answers, ausenciaRiscos: e.target.checked ? 'sim' : '', riscos: e.target.checked ? '' : answers.riscos })} /> Ausência de riscos ocupacionais</label>
      <div className="grid gap-2 md:grid-cols-2">
        {risks.map(([key, label]) => <label key={key} className="flex gap-2 text-sm"><input type="checkbox" disabled={!editable || answers.ausenciaRiscos === 'sim'} checked={selected.has(key)} onChange={() => toggle('riscos', selected, key)} />{label}</label>)}
      </div>
      <Field label="Outros riscos"><Input disabled={!editable} value={answers.riscoOutros ?? ''} onChange={(e) => setAnswers({ ...answers, riscoOutros: e.target.value })} /></Field>
      <div className="mt-4 grid gap-3">
        {exams.map(([key, label]) => (
          <div key={key} className="grid items-center gap-2 md:grid-cols-2">
            <label className="flex gap-2 text-sm"><input type="checkbox" disabled={!editable} checked={complementares.has(key)} onChange={() => toggle('complementares', complementares, key)} />{label}</label>
            {complementares.has(key) && <Input type="date" disabled={!editable} value={answers[`complementarData_${key}`] ?? ''} onChange={(e) => setAnswers({ ...answers, [`complementarData_${key}`]: e.target.value })} />}
          </div>
        ))}
      </div>
      <div className="mt-4 grid max-w-md gap-3">
        <Field label="Conclusão do ASO">
          <Select disabled={!editable} value={answers.asoConclusao ?? ''} onChange={(e) => setAnswers({ ...answers, asoConclusao: e.target.value })}>
            <option value="">Selecione</option>
            <option value="APTO">Apto</option>
            <option value="APTO_RESTRICOES">Apto com restrições</option>
            <option value="INAPTO">Inapto</option>
          </Select>
        </Field>
        {answers.asoConclusao === 'APTO_RESTRICOES' && <Field label="Restrições"><Input disabled={!editable} value={answers.restricoes ?? ''} onChange={(e) => setAnswers({ ...answers, restricoes: e.target.value })} /></Field>}
      </div>
      <div className="mt-4 flex gap-3">
        {editable && <Button type="button" onClick={() => void save()}>Salvar ASO</Button>}
        <Link className="text-sm text-teal-800" to={`/atendimento/${queueId}/completo`}>Consulta somente leitura</Link>
      </div>
      {message && <p className="mt-2 text-sm">{message}</p>}
    </Card>
  )
}
