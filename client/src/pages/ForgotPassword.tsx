import { useState, type SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      })
      setSent(true)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not request a password reset. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-[#F3F4F6] px-4 py-8 text-[#111111] sm:py-12">
      <Link
        to="/"
        aria-label="Jomu Mart home"
        className="mb-8 text-2xl font-black tracking-tight focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C86A] sm:mb-10 sm:text-3xl"
      >
        Jomu <span className="text-[#14532D]">Mart</span>
      </Link>

      <section className="w-full max-w-md overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_12px_35px_rgba(17,24,39,0.08)]">
        <header className="border-b border-[#E5E7EB] px-6 py-5 text-center sm:px-8">
          <h1 className="text-2xl font-bold tracking-tight">Forgot password?</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Enter your account email and we’ll send a reset link.
          </p>
        </header>

        {sent ? (
          <div className="px-6 py-7 text-center sm:px-8">
            <p className="text-sm leading-6 text-[#111111]" role="status">
              If an account exists for <strong>{email}</strong>, reset
              instructions may arrive shortly. Check your inbox and spam folder.
              If nothing arrives, you can try again or contact support.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-[#14532D] px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#166534] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C86A]"
            >
              Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 px-6 py-6 sm:px-8 sm:py-8">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-2 block text-sm font-semibold"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-3.5 py-3 text-sm outline-none transition placeholder:text-[#94A3B8] focus:border-[#14532D] focus:ring-2 focus:ring-[#F4C86A]/70"
              />
            </div>

            {error && (
              <p
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                role="alert"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#14532D] px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#166534] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C86A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <footer className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-6 py-5 text-center sm:px-8">
          <Link
            to="/login"
            className="text-sm font-semibold text-[#14532D] underline decoration-[#F4C86A] underline-offset-4 hover:text-[#166534] focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C86A]"
          >
            Return to login
          </Link>
        </footer>
      </section>
    </main>
  )
}
