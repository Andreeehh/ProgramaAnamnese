import { useEffect, useState } from 'react'
import { api, type Session } from '../session'

export function ClinicQrPage({ session }: { session: Session }) {
  const [token, setToken] = useState('')
  const [name, setName] = useState('')

  useEffect(() => {
    void api('/api/clinic/checkin', session.token).then((link: { token: string; clinicName: string }) => {
      setToken(link.token)
      setName(link.clinicName)
    })
  }, [session.token])

  if (!token) return <p>Gerando QR Code da clínica...</p>
  const url = `${window.location.origin}/fila/${token}`
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}`
  return (
    <section className="grid max-w-sm gap-3">
      <h2 className="text-lg font-semibold">QR Code da clínica {name}</h2>
      <p className="text-sm text-slate-600">O paciente já cadastrado informa o CPF e entra na fila. Quem não estiver cadastrado deve procurar a recepção.</p>
      <img alt="QR Code da clínica" src={src} width={240} height={240} />
      <p className="break-all text-sm text-slate-600">{url}</p>
    </section>
  )
}
