import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../Firebase';
import '../styles/theme.css';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate('/admin');
    } catch (err) {
      setError('E-posta veya şifre hatalı.');
    }
    setLoading(false);
  }

  return (
    <div className="defi">
      <div className="page narrow">
        <header className="stack">
          <a href="/" className="back">← Sıralamalara geri dön</a>
          <span className="eyebrow">Dalyan Club</span>
          <h1 className="brand">Biz Bize Defi 2026</h1>
          <p className="muted">Yalnızca admin girişi</p>
        </header>

        <form className="card stack lg" onSubmit={handleLogin}>
          <h2>Giriş yap</h2>
          {error && <div className="alert error" role="alert">{error}</div>}
          <label className="field">
            <span className="label">E-posta</span>
            <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} required />
          </label>
          <label className="field">
            <span className="label">Şifre</span>
            <input type="password" className="input" value={password} onChange={e => setPassword(e.target.value)} required />
          </label>
          <button type="submit" className="btn primary block" disabled={loading}>
            {loading ? 'Giriş yapılıyor...' : 'Giriş yap'}
          </button>
        </form>
      </div>
    </div>
  );
}
