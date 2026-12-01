import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import { Input, Select } from '../components/ui/input'
import { lookupCep, maskCep, maskCnpj, maskPhone } from '../components/masks'
import { api, type Session } from '../session'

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

type Review = {
  name: string
  birthDate: string | null
  sex: string | null
  phone: string | null
  rg: string | null
  patientAddress: string | null
  patientCity: string | null
  companyId: string | null
  cnpj: string | null
  companyName: string
  address: string | null
  companyPhone: string | null
  postalCode: string | null
  jobTitle: string | null
  examType: string
}
type Company = { id: string; cnpj: string | null; name: string; address?: string; phone?: string; postalCode?: string }

export function StaffIntakePage({ session }: { session: Session }) {
  const { queueId } = useParams()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [sex, setSex] = useState('')
  const [phone, setPhone] = useState('')
  const [rg, setRg] = useState('')
  const [patientAddress, setPatientAddress] = useState('')
  const [patientCity, setPatientCity] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [companyPhone, setCompanyPhone] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [lockedName, setLockedName] = useState(false)
  const [suggestions, setSuggestions] = useState<Company[]>([])
  const [jobTitle, setJobTitle] = useState('')
  const [examType, setExamType] = useState('ADMISSIONAL')
  const [message, setMessage] = useState('')

  useEffect(() => {
    void api(`/api/queue/${queueId}/review`, session.token).then((review: Review) => {
      setName(review.name ?? '')
      setBirthDate(review.birthDate ?? '')
      setSex(review.sex ?? '')
      setPhone(review.phone ?? '')
      setRg(review.rg ?? '')
      setPatientAddress(review.patientAddress ?? '')
      setPatientCity(review.patientCity ?? '')
      setCompanyId(review.companyId ?? '')
      setCnpj(review.cnpj ? maskCnpj(review.cnpj) : '')
      setCompanyName(review.companyName ?? '')
      setAddress(review.address ?? '')
      setCompanyPhone(review.companyPhone ? maskPhone(review.companyPhone) : '')
      setPostalCode(review.postalCode ? maskCep(review.postalCode) : '')
      setLockedName(Boolean(review.companyId && review.cnpj))
      setJobTitle(review.jobTitle ?? '')
      setExamType(review.examType || 'ADMISSIONAL')
    }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Falha ao carregar.'))
  }, [queueId, session.token])

  useEffect(() => {
    if (lockedName || companyName.trim().length < 2 || companyId) {
      setSuggestions([])
      return
    }
    const timer = window.setTimeout(() => {
      void api(`/api/companies?q=${encodeURIComponent(companyName.trim())}`, session.token)
        .then((items: Company[]) => setSuggestions(items))
        .catch(() => setSuggestions([]))
    }, 500)
    return () => window.clearTimeout(timer)
  }, [companyId, companyName, lockedName, session.token])

  function applyCompany(company: Company) {
    setCompanyId(company.id)
    setCompanyName(company.name)
    setCnpj(company.cnpj ? maskCnpj(company.cnpj) : '')
    setAddress(company.address ?? '')
    setCompanyPhone(company.phone ? maskPhone(company.phone) : '')
    setPostalCode(company.postalCode ? maskCep(company.postalCode) : '')
    setLockedName(Boolean(company.cnpj))
    setSuggestions([])
  }

  async function searchCnpj() {
    const digits = cnpj.replace(/\D/g, '')
    if (digits.length !== 14) {
      setLockedName(false)
      return
    }
    const items = await api(`/api/companies?q=${digits}`, session.token) as Company[]
    const found = items.find((item) => item.cnpj?.replace(/\D/g, '') === digits)
    if (found) applyCompany(found)
    else setLockedName(false)
  }

  async function fillCep(value: string) {
    const masked = maskCep(value)
    setPostalCode(masked)
    if (masked.replace(/\D/g, '').length !== 8) return
    try {
      const found = await lookupCep(masked)
      setAddress(found.address)
      setCity(found.city)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao consultar CEP.')
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    const fullAddress = city && address && !address.includes(city) ? `${address} - ${city}` : address
    try {
      await api(`/api/queue/${queueId}/review`, session.token, {
        method: 'PUT',
        body: JSON.stringify({ name, birthDate: birthDate || null, sex, phone, rg, patientAddress, patientCity, companyId: companyId || null, cnpj, companyName, address: fullAddress, companyPhone, postalCode, jobTitle, examType }),
      })
      navigate('/recepcao')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao gravar.')
    }
  }

  return (
    <form className="grid max-w-xl gap-3" onSubmit={submit}>
      <h2 className="text-lg font-semibold">Conferir cadastro na recepção</h2>
      <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
      <Field label="Nascimento"><Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></Field>
      <Field label="Sexo">
        <Select value={sex} onChange={(e) => setSex(e.target.value)}>
          <option value="">Não informar</option>
          <option value="F">Feminino</option>
          <option value="M">Masculino</option>
        </Select>
      </Field>
      <Field label="Telefone"><Input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} /></Field>
      <Field label="RG"><Input value={rg} onChange={(e) => setRg(e.target.value)} /></Field>
      <Field label="Endereço do paciente"><Input value={patientAddress} onChange={(e) => setPatientAddress(e.target.value)} /></Field>
      <Field label="Cidade do paciente"><Input value={patientCity} onChange={(e) => setPatientCity(e.target.value)} /></Field>
      <h3 className="pt-2 text-sm font-semibold">Empresa</h3>
      <p className="text-sm text-slate-500">Complete ou corrija os mesmos dados do cadastro de empresas. CNPJ de outra empresa já cadastrada passa a usar esse cadastro.</p>
      <Field label="CNPJ"><Input value={cnpj} onChange={(e) => { setCnpj(maskCnpj(e.target.value)); setCompanyId(''); setLockedName(false) }} onBlur={() => void searchCnpj()} /></Field>
      <Field label="Nome"><Input disabled={lockedName} value={companyName} onChange={(e) => { setCompanyName(e.target.value); setCompanyId('') }} /></Field>
      {suggestions.length > 0 && (
        <ul className="rounded-md border bg-white">
          {suggestions.map((company) => (
            <li key={company.id}><button className="w-full px-3 py-2 text-left text-sm" type="button" onClick={() => applyCompany(company)}>{company.name}</button></li>
          ))}
        </ul>
      )}
      <Field label="Telefone da empresa"><Input value={companyPhone} onChange={(e) => setCompanyPhone(maskPhone(e.target.value))} /></Field>
      <Field label="CEP"><Input value={postalCode} onChange={(e) => void fillCep(e.target.value)} /></Field>
      <Field label="Endereço"><Input value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
      <Field label="Cidade"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
      <Field label="Cargo/função"><Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} /></Field>
      <Field label="Tipo de exame">
        <Select value={examType} onChange={(e) => setExamType(e.target.value)}>
          {examTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </Field>
      {message && <p className="text-sm text-red-700">{message}</p>}
      <Button type="submit">Salvar correção</Button>
    </form>
  )
}
