import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import { Input, Select } from '../components/ui/input'
import { maskCnpj, maskCpf } from '../components/masks'
import { apiUrl } from '../session'

const examTypes = [
  ['ADMISSIONAL', 'Admissional'],
  ['DEMISSIONAL', 'Demissional'],
  ['PERIODICO', 'Periódico'],
  ['RETORNO', 'Retorno ao trabalho'],
  ['MUDANCA', 'Mudança de cargo/função'],
  ['ACIDENTE', 'Acidente do trabalho'],
  ['DOENCA_OCUPACIONAL', 'Doença ocupacional'],
  ['DOENCA_NAO_OCUPACIONAL', 'Doença/acidente não ocupacional'],
  ['PARTO', 'Parto'],
] as const

type Lookup = { found: boolean; name: string; cpf: string; birthDate: string | null; sex: string | null; phone: string | null }
type Company = { id: string; cnpj: string | null; name: string; lockedName: boolean }

export function PublicQueuePage() {
  const { token } = useParams()
  const [step, setStep] = useState(1)
  const [cpf, setCpf] = useState('')
  const [lookup, setLookup] = useState<Lookup | null>(null)
  const [name, setName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [sex, setSex] = useState('')
  const [phone, setPhone] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [lockedName, setLockedName] = useState(false)
  const [suggestions, setSuggestions] = useState<Company[]>([])
  const [jobTitle, setJobTitle] = useState('')
  const [examType, setExamType] = useState('ADMISSIONAL')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  async function searchCpf(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    const response = await fetch(apiUrl(`/api/public/clinic/${token}/cpf`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf }),
    })
    const body = await response.json().catch(() => ({ message: 'Não foi possível buscar o CPF.' }))
    if (!response.ok) {
      setMessage(body.detail || body.message || 'Não foi possível buscar o CPF.')
      return
    }
    const found = body as Lookup
    setLookup(found)
    setName(found.name ?? '')
    setBirthDate(found.birthDate ?? '')
    setSex(found.sex ?? '')
    setPhone(found.phone ?? '')
    setStep(2)
  }

  useEffect(() => {
    if (step !== 3 || lockedName || companyName.trim().length < 2) {
      setSuggestions([])
      return
    }
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ name: companyName.trim() })
      void fetch(apiUrl(`/api/public/clinic/${token}/companies?${params}`))
        .then((response) => response.json())
        .then((items: Company[]) => setSuggestions(items))
        .catch(() => setSuggestions([]))
    }, 500)
    return () => window.clearTimeout(timer)
  }, [companyName, lockedName, step, token])

  async function searchCnpj() {
    const digits = cnpj.replace(/\D/g, '')
    if (digits.length !== 14) {
      setLockedName(false)
      setCompanyId('')
      return
    }
    const response = await fetch(apiUrl(`/api/public/clinic/${token}/companies?cnpj=${digits}`))
    const items = (await response.json()) as Company[]
    if (items[0]) {
      setCompanyId(items[0].id)
      setCompanyName(items[0].name)
      setCnpj(maskCnpj(items[0].cnpj ?? digits))
      setLockedName(true)
      setSuggestions([])
    } else {
      setCompanyId('')
      setLockedName(false)
    }
  }

  function pick(company: Company) {
    setCompanyId(company.id)
    setCompanyName(company.name)
    setCnpj(company.cnpj ? maskCnpj(company.cnpj) : '')
    setLockedName(Boolean(company.cnpj))
    setSuggestions([])
  }

  async function finish(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    const response = await fetch(apiUrl(`/api/public/clinic/${token}`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf, name, birthDate: birthDate || null, sex, phone, companyId: companyId || null, cnpj, companyName, jobTitle, examType }),
    })
    const body = await response.json().catch(() => ({ message: 'Não foi possível entrar na fila.' }))
    if (!response.ok) {
      setMessage(body.detail || body.message || 'Não foi possível entrar na fila.')
      return
    }
    setDone(true)
    setMessage(body.message)
  }

  if (done) {
    return <main className="mx-auto grid min-h-screen max-w-md content-center gap-3 p-4"><h1 className="text-2xl font-semibold">Chegada registrada</h1><p>{message}</p></main>
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md gap-4 p-4">
      <p className="text-sm text-slate-500">Passo {step} de 4</p>
      <h1 className="text-2xl font-semibold">Entrar na fila</h1>
      {step === 1 && (
        <form className="grid gap-3" onSubmit={searchCpf}>
          <Field label="CPF"><Input className="h-12 text-lg" inputMode="numeric" required value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} /></Field>
          <Button className="h-12" type="submit">Buscar</Button>
        </form>
      )}
      {step === 2 && (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); setStep(3) }}>
          <p className="text-sm">{lookup?.found ? 'Confira seus dados antes de continuar.' : 'Não encontramos cadastro. Preencha o que souber.'}</p>
          <Field label="Nome"><Input className="h-12" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Nascimento"><Input className="h-12" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></Field>
          <Field label="Sexo">
            <Select value={sex} onChange={(e) => setSex(e.target.value)}>
              <option value="">Não informar</option>
              <option value="F">Feminino</option>
              <option value="M">Masculino</option>
            </Select>
          </Field>
          <Field label="Telefone"><Input className="h-12" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setStep(1)}>Voltar</Button><Button type="submit">Continuar</Button></div>
        </form>
      )}
      {step === 3 && (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); setStep(4) }}>
          <Field label="CNPJ"><Input className="h-12" inputMode="numeric" value={cnpj} onChange={(e) => { setCnpj(maskCnpj(e.target.value)); setLockedName(false); setCompanyId('') }} onBlur={() => void searchCnpj()} /></Field>
          <Field label="Empresa"><Input className="h-12" disabled={lockedName} value={companyName} onChange={(e) => { setCompanyName(e.target.value); setCompanyId('') }} /></Field>
          {suggestions.length > 0 && (
            <ul className="rounded-md border bg-white">
              {suggestions.map((company) => <li key={company.id}><button className="w-full px-3 py-3 text-left text-sm" type="button" onClick={() => pick(company)}>{company.name}</button></li>)}
            </ul>
          )}
          <p className="text-sm text-slate-500">Pode informar o CNPJ, o nome, os dois ou nenhum. A recepção confere o que faltar.</p>
          <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setStep(2)}>Voltar</Button><Button type="submit">Continuar</Button></div>
        </form>
      )}
      {step === 4 && (
        <form className="grid gap-3" onSubmit={finish}>
          <Field label="Cargo/função"><Input className="h-12" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} /></Field>
          <Field label="Tipo de exame">
            <Select value={examType} onChange={(e) => setExamType(e.target.value)}>
              {examTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setStep(3)}>Voltar</Button><Button type="submit">Entrar na fila</Button></div>
        </form>
      )}
      {message && <p className="text-sm text-red-700">{message}</p>}
    </main>
  )
}
