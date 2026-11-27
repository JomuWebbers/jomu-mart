import { useState, type SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { apiRequest } from '../lib/api'
import { useAuth } from '../context/useAuth'

export default function Register() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState<'Male' | 'Female' | ''>('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const passwordRules = [
    { label: 'Minimum 8 characters', valid: password.length >= 8 },
    { label: 'At least one uppercase letter', valid: /[A-Z]/.test(password) },
    { label: 'At least one number', valid: /\d/.test(password) },
    { label: 'At least one special character', valid: /[^A-Za-z0-9]/.test(password) },
  ]
  const passwordValid = passwordRules.every((rule) => rule.valid)

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!passwordValid) {
      toast.error('Please meet all password requirements.')
      return
    }
    if (new TextEncoder().encode(password).length > 72) {
      toast.error('Password must be no more than 72 bytes.')
      return
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }
    if (!gender) {
      toast.error('Please select your gender.')
      return
    }

    setLoading(true)
    try {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          firstName,
          lastName,
          email,
          phone,
          dateOfBirth,
          gender,
          password,
        },
      })
      login(data.user, data.token)
      toast.success('Account created!')
      navigate('/')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Registration failed',
      )
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full rounded-md border border-[#D1D5DB] bg-white px-3.5 py-3 text-sm text-[#111111] outline-none transition placeholder:text-[#94A3B8] focus:border-[#14532D] focus:ring-2 focus:ring-[#F4C86A]/70'

  return (
    <main className="flex min-h-screen flex-col items-center bg-[#F3F4F6] px-4 py-8 text-[#111111] sm:py-12">
      <Link
        to="/"
        aria-label="Jomu Mart home"
        className="mb-8 text-2xl font-black tracking-tight focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C86A] sm:mb-10 sm:text-3xl"
      >
        Jomu <span className="text-[#14532D]">Mart</span>
      </Link>

      <section className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_12px_35px_rgba(17,24,39,0.08)]">
        <header className="border-b border-[#E5E7EB] px-6 py-5 text-center sm:px-8">
          <h1 className="text-2xl font-bold tracking-tight">Create Account</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Join Jomu Mart to shop and sell across Nigeria
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 px-6 py-6 sm:px-8 sm:py-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="register-first-name"
                className="mb-2 block text-sm font-semibold"
              >
                First Name
              </label>
              <input
                id="register-first-name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                maxLength={100}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="register-last-name"
                className="mb-2 block text-sm font-semibold"
              >
                Last Name
              </label>
              <input
                id="register-last-name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                maxLength={100}
                required
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-2 block text-sm font-semibold"
            >
              Email Address
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              required
              className={inputClass}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="register-phone"
                className="mb-2 block text-sm font-semibold"
              >
                Phone Number
              </label>
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={32}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="register-date-of-birth"
                className="mb-2 block text-sm font-semibold"
              >
                Date of Birth
              </label>
              <input
                id="register-date-of-birth"
                type="date"
                autoComplete="bday"
                max={new Date().toISOString().slice(0, 10)}
                value={dateOfBirth}
                onChange={(event) => setDateOfBirth(event.target.value)}
                required
                className={inputClass}
              />
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 block text-sm font-semibold">Gender</legend>
            <div className="grid grid-cols-2 gap-3">
              {(['Male', 'Female'] as const).map((option) => (
                <label
                  key={option}
                  className={`flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-[#F4C86A]/70 ${
                    gender === option
                      ? 'border-[#14532D] bg-[#F0FDF4] text-[#14532D]'
                      : 'border-[#D1D5DB] bg-white text-[#111111] hover:border-[#14532D]'
                  }`}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={option}
                    checked={gender === option}
                    onChange={() => setGender(option)}
                    required
                    className="size-4 accent-[#14532D]"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="register-password"
              className="mb-2 block text-sm font-semibold"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              maxLength={72}
              required
              aria-describedby="password-requirements"
              className={inputClass}
            />
            <ul
              id="password-requirements"
              className="mt-3 grid gap-2 text-xs sm:grid-cols-2"
              aria-label="Password requirements"
            >
              {passwordRules.map(({ label, valid }) => (
                <li
                  key={label}
                  className={`flex items-center gap-2 ${
                    valid ? 'text-[#14532D]' : 'text-[#64748B]'
                  }`}
                >
                  {valid ? (
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  ) : (
                    <X aria-hidden="true" className="size-4 shrink-0" />
                  )}
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="mb-2 block text-sm font-semibold"
            >
              Confirm Password
            </label>
            <input
              id="register-confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              maxLength={72}
              required
              aria-invalid={Boolean(confirmPassword && password !== confirmPassword)}
              className={inputClass}
            />
            {confirmPassword && password !== confirmPassword && (
              <p className="mt-1.5 text-xs text-red-600" role="alert">
                Passwords do not match.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-[#14532D] px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#166534] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C86A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <footer className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-6 py-5 text-center sm:px-8">
          <p className="text-sm text-[#64748B]">Already have an account?</p>
          <Link
            to="/login"
            className="mt-3 inline-flex w-full items-center justify-center rounded-md border border-[#14532D] bg-white px-4 py-3 text-sm font-bold text-[#14532D] transition-colors hover:bg-[#F0FDF4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C86A]"
          >
            Sign in
          </Link>
        </footer>
      </section>
    </main>
  )
}
