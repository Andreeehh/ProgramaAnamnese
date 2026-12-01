import { useParams } from 'react-router-dom'

export function QrPage() {
  const { token } = useParams()
  const url = `${window.location.origin}/p/${token}`
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}`
  return (
    <section className="grid max-w-sm gap-3">
      <h2 className="text-lg font-semibold">QR Code do atendimento</h2>
      <img alt="QR Code do atendimento" src={src} width={240} height={240} />
      <p className="break-all text-sm text-slate-600">{url}</p>
    </section>
  )
}
