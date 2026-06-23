import { useState } from 'react'
import './index.css'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import AdminDashboard from './pages/AdminDashboard'
import RegisterPage from './pages/RegisterPage'

function App() {
  const [page, setPage] = useState('home')
  const [user, setUser] = useState(null)

  const handleLogin = (userData) => {
    setUser(userData)
    setPage('admin')
  }

  const handleLogout = () => {
    setUser(null)
    setPage('home')
  }

  const handleNavigate = (pageName) => {
    setPage(pageName)
  }

  switch (page) {
    case 'home':
      return <HomePage onLogin={() => setPage('login')} onNavigate={handleNavigate} />
    case 'login':
      return <LoginPage onBack={() => setPage('home')} onNavigate={setPage} onLogin={handleLogin} />
    case 'register':
      return <RegisterPage onBack={() => setPage('home')} onSuccess={() => setPage('login')} />
    case 'admin':
      return <AdminDashboard user={user} onLogout={handleLogout} />
    default:
      return <HomePage onLogin={() => setPage('login')} onNavigate={handleNavigate} />
  }
}

export default App
