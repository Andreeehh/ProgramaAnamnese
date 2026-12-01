import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './layout/AppShell'
import { ClinicsPage } from './pages/ClinicsPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { LoginPage } from './pages/LoginPage'
import { PatientsPage } from './pages/PatientsPage'
import { AsoPage } from './pages/AsoPage'
import { CompleteExamPage } from './pages/CompleteExamPage'
import { ExamPage } from './pages/ExamPage'
import { FinishedExamsPage } from './pages/FinishedExamsPage'
import { ClinicQrPage } from './pages/ClinicQrPage'
import { PublicIntakePage } from './pages/PublicIntakePage'
import { PublicQueuePage } from './pages/PublicQueuePage'
import { QrPage } from './pages/QrPage'
import { StaffIntakePage } from './pages/StaffIntakePage'
import { ReceptionPage } from './pages/ReceptionPage'
import { UsersPage } from './pages/UsersPage'
import { loadSession, type Session } from './session'

export default function App() {
  const [session, setSession] = useState<Session | null>(loadSession)

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/entrar" element={<LoginPage onLogin={setSession} />} />
        <Route path="/p/:token" element={<PublicIntakePage />} />
        <Route path="/fila/:token" element={<PublicQueuePage />} />
        <Route element={session ? <AppShell session={session} /> : <Navigate to="/entrar" replace />}>
          <Route path="/clinicas" element={session?.role === 'MASTER' ? <ClinicsPage session={session} /> : <Navigate to="/recepcao" replace />} />
          <Route path="/usuarios" element={session?.role === 'MASTER' ? <UsersPage session={session} /> : <Navigate to="/recepcao" replace />} />
          <Route path="/recepcao" element={session && session.role !== 'MASTER' ? <ReceptionPage session={session} /> : <Navigate to="/clinicas" replace />} />
          <Route path="/atendimento/:queueId" element={session && session.role !== 'MASTER' ? <ExamPage session={session} /> : <Navigate to="/clinicas" replace />} />
          <Route path="/atendimento/:queueId/completo" element={session && session.role !== 'MASTER' ? <CompleteExamPage session={session} /> : <Navigate to="/clinicas" replace />} />
          <Route path="/exames" element={session && session.role !== 'MASTER' ? <FinishedExamsPage session={session} /> : <Navigate to="/clinicas" replace />} />
          <Route path="/atendimento/:queueId/aso" element={session?.role === 'MEDICO' ? <AsoPage session={session} /> : <Navigate to="/recepcao" replace />} />
          <Route path="/recepcao/qr/:token" element={session?.role === 'SECRETARIA' ? <QrPage /> : <Navigate to="/recepcao" replace />} />
          <Route path="/recepcao/qr-clinica" element={session && session.role !== 'MASTER' ? <ClinicQrPage session={session} /> : <Navigate to="/entrar" replace />} />
          <Route path="/recepcao/ficha/:queueId" element={session?.role === 'SECRETARIA' ? <StaffIntakePage session={session} /> : <Navigate to="/recepcao" replace />} />
          <Route path="/pacientes" element={session && session.role !== 'MASTER' ? <PatientsPage session={session} /> : <Navigate to="/clinicas" replace />} />
          <Route path="/empresas" element={session && session.role !== 'MASTER' ? <CompaniesPage session={session} /> : <Navigate to="/clinicas" replace />} />
        </Route>
        <Route path="*" element={<Navigate to={session?.role === 'MASTER' ? '/clinicas' : session ? '/recepcao' : '/entrar'} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
