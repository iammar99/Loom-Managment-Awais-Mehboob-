import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'

const inputClass =
  'mt-2 w-full rounded-xl border-2 border-line bg-surface px-4 py-4 text-lg text-content focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20'

export default function OwnerLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (signInError) {
        setError(
          signInError.code === 'invalid_credentials'
            ? 'Incorrect email or password. Please try again.'
            : 'Could not log in. Check your internet and try again.',
        )
      } else {
        setSuccess('Login successful.')
      }
    } catch {
      setError('Could not log in. Check your internet and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-primary-dark p-4">
      <div className="w-full max-w-md rounded-2xl border-t-8 border-accent bg-background p-6 shadow-2xl sm:p-10">
        <Link to="/" className="inline-block py-2 text-lg font-semibold text-primary hover:underline">
          ← Back
        </Link>

        <h1 className="mt-4 text-3xl font-bold text-content sm:text-4xl">
          Owner Login
        </h1>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <label className="block text-lg font-semibold text-content">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="block text-lg font-semibold text-content">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-error/10 p-4 text-lg font-semibold text-error">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="rounded-xl bg-success/10 p-4 text-lg font-semibold text-success">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-primary py-4 text-xl font-bold text-white hover:bg-primary-dark focus:outline-none focus:ring-4 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Logging in…' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  )
}