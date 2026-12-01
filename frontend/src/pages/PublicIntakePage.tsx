import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import { Input } from '../components/ui/input'
import { apiUrl } from '../session'
import { maskCpf } from '../components/masks'

type Form = { companyName: string; companyCnpj: string; examType: string; examDate: string; intakeStatus: string }

export function PublicIntakePage() {
  const { token } = useParams()
  const [form, setForm] = useState<Form | null>(null)
  const [cpf, setCpf] = useState('')
  const [name, setName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [step, setStep] = useState<'cpf' | 'dados' | 'revisao' | 'ok'>('cpf')
  const [message, setMessage] = useState('')

  useEffect(() => {
    void fetch(apiUrl(`/api/public/intake/${token}`)).then(async (response) => {
      if (!response.ok) {
        setMessage('Link inválido ou atendimento encerrado.')
        return
      }
      setForm(await response.json())
    })
  }, [token])

  async function lookup(event: FormEvent) {
    event.preventDefault()
    const response = await fetch(apiUrl(`/api/public/intake/${token}/cpf`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf }),
    })
    if (!response.ok) {
      setMessage('Não foi possível continuar.')
      return
    }
    const data = await response.json() as { matched: boolean; name: string; birthDate: string | null }
    setName(data.matched ? data.name : '')
    setBirthDate(data.matched ? data.birthDate ?? '' : '')
    setStep('dados')
  }

  async function submit() {
    const response = await fetch(apiUrl(`/api/public/intake/${token}`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf, name, birthDate, jobTitle }),
    })
    if (!response.ok) {
      setMessage('Confira os dados e tente novamente.')
      return
    }
    setStep('ok')
  }

  if (!form) return <main className="p-6">{message || 'Carregando...'}</main>
  return (
    <main className="mx-auto grid min-h-screen max-w-md gap-4 bg-slate-50 p-4">
      <h1 className="text-lg font-semibold text-teal-900">Dados do atendimento</h1>
      <p className="text-sm text-slate-600">{form.companyName} — {form.examType}</p>
      {step === 'cpf' && (
        <form className="grid gap-3" onSubmit={lookup}>
          <Field label="CPF"><Input inputMode="numeric" value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} required /></Field>
          <Button type="submit">Continuar</Button>
        </form>
      )}
      {step === 'dados' && (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); setStep('revisao') }}>
          <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label="Nascimento"><Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required /></Field>
          <Field label="Cargo/Função"><Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required /></Field>
          <Button type="submit">Revisar</Button>
        </form>
      )}
      {step === 'revisao' && (
        <section className="grid gap-2 text-sm">
          <p>Empresa: {form.companyName}</p>
          <p>CNPJ: {form.companyCnpj}</p>
          <p>Exame: {form.examType} em {form.examDate.split('-').reverse().join('/')}</p>
          <p>Nome: {name}</p>
          <p>CPF: {cpf}</p>
          <p>Nascimento: {birthDate.split('-').reverse().join('/')}</p>
          <p>Cargo: {jobTitle}</p>
          <Button type="button" onClick={() => void submit()}>Enviar</Button>
        </section>
      )}
      {step === 'ok' && <p className="text-teal-800">Preenchimento concluído.</p>}
      {message && <p className="text-sm text-red-700">{message}</p>}
    </main>
  )
}
