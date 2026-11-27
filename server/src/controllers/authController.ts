import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma'

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000
const PASSWORD_RESET_COOLDOWN_MS = 60 * 1000
const PASSWORD_RESET_RESPONSE = {
  message: 'If an account exists for that email, a password reset link will be sent.',
}

const hashResetToken = (token: string) =>
  createHash('sha256').update(token).digest('hex')

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]!
  })

const sendPasswordResetEmail = async (
  email: string,
  name: string,
  resetUrl: string,
  apiKey: string,
  from: string,
) => {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Reset your Jomu Mart password',
      html: `<p>Hello ${escapeHtml(name)},</p><p>We received a request to reset the password for your Jomu Mart account. Use the link below within one hour to choose a new password:</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email. Your password will not change.</p>`,
      text: `Hello ${name},\n\nWe received a request to reset the password for your Jomu Mart account. Use this link within one hour to choose a new password:\n${resetUrl}\n\nIf you did not request this, you can ignore this email. Your password will not change.`,
    }),
    signal: AbortSignal.timeout(10_000),
  })

  if (!response.ok) {
    throw new Error(`Resend rejected password reset email (HTTP ${response.status})`)
  }
}

export const register = async (req: Request, res: Response) => {
  try {
    const firstName =
      typeof req.body?.firstName === 'string' ? req.body.firstName.trim() : ''
    const lastName =
      typeof req.body?.lastName === 'string' ? req.body.lastName.trim() : ''
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : ''
    const dateOfBirth =
      typeof req.body?.dateOfBirth === 'string' ? req.body.dateOfBirth : ''
    const gender = typeof req.body?.gender === 'string' ? req.body.gender : ''
    const password =
      typeof req.body?.password === 'string' ? req.body.password : ''

    if (!firstName || !lastName || !email || !phone || !dateOfBirth || !gender || !password) {
      return res.status(400).json({ message: 'Complete all required registration fields' })
    }
    if (firstName.length > 100 || lastName.length > 100) {
      return res.status(400).json({ message: 'Names must be 100 characters or fewer' })
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address' })
    }
    if (phone.length > 32) {
      return res.status(400).json({ message: 'Enter a valid phone number' })
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      return res.status(400).json({ message: 'Enter a valid date of birth' })
    }
    const parsedDateOfBirth = new Date(`${dateOfBirth}T00:00:00.000Z`)
    if (
      Number.isNaN(parsedDateOfBirth.getTime()) ||
      parsedDateOfBirth.toISOString().slice(0, 10) !== dateOfBirth ||
      parsedDateOfBirth > new Date()
    ) {
      return res.status(400).json({ message: 'Enter a valid date of birth' })
    }
    if (gender !== 'Male' && gender !== 'Female') {
      return res.status(400).json({ message: 'Choose Male or Female' })
    }
    if (
      password.length < 8 ||
      Buffer.byteLength(password, 'utf8') > 72 ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      return res.status(400).json({
        message:
          'Password must be at least 8 characters and include an uppercase letter, a number, and a special character',
      })
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not defined in environment variables')
    }

    const existingUser = await prisma.user.findUnique({ where: { email } })
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        name: `${firstName} ${lastName}`,
        firstName,
        lastName,
        email,
        phone,
        dateOfBirth: parsedDateOfBirth,
        gender,
        password: hashedPassword,
      },
    })

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      jwtSecret,
      { expiresIn: '7d' }
    )

    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
      },
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Something went wrong during registration' })
  }
}

export const requestPasswordReset = async (req: Request, res: Response) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : ''
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address' })
    }

    const apiKey = process.env.RESEND_API_KEY?.trim()
    const from = process.env.PASSWORD_RESET_FROM?.trim()
    const frontendUrl = process.env.FRONTEND_URL?.trim()
    if (!apiKey || !from || !frontendUrl) {
      console.error(
        'Password reset is unavailable: RESEND_API_KEY, PASSWORD_RESET_FROM, and FRONTEND_URL must be configured',
      )
      return res.status(503).json({
        message: 'Password reset is temporarily unavailable. Please try again later.',
      })
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    })
    if (!user) {
      return res.status(202).json(PASSWORD_RESET_RESPONSE)
    }

    const now = new Date()
    const recentToken = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        createdAt: { gt: new Date(now.getTime() - PASSWORD_RESET_COOLDOWN_MS) },
      },
      select: { id: true },
    })
    if (recentToken) {
      return res.status(202).json(PASSWORD_RESET_RESPONSE)
    }

    const token = randomBytes(32).toString('hex')
    const tokenHash = hashResetToken(token)
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS)
    await prisma.$transaction(async (transaction) => {
      await transaction.passwordResetToken.deleteMany({
        where: { userId: user.id },
      })
      await transaction.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      })
    })

    const resetUrl = new URL('/reset-password', frontendUrl)
    resetUrl.searchParams.set('token', token)

    try {
      await sendPasswordResetEmail(
        user.email,
        user.name,
        resetUrl.toString(),
        apiKey,
        from,
      )
    } catch (error) {
      console.error('Password reset email delivery failed:', error)
      try {
        await prisma.passwordResetToken.deleteMany({ where: { tokenHash } })
      } catch (cleanupError) {
        console.error('Failed to remove undelivered password reset token:', cleanupError)
      }
    }

    // Keep the response the same for existing and unknown emails to prevent
    // account enumeration. Provider failures are logged without exposing whether
    // an address belongs to an account.
    return res.status(202).json(PASSWORD_RESET_RESPONSE)
  } catch (error) {
    console.error('Failed to request password reset:', error)
    return res.status(500).json({ message: 'Could not process password reset request' })
  }
}

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ message: 'This password reset link is invalid or expired' })
    }
    if (
      password.length < 8 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and no more than 72 bytes',
      })
    }

    const tokenHash = hashResetToken(token)
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true },
    })
    if (!resetToken || resetToken.expiresAt <= new Date()) {
      if (resetToken) {
        await prisma.passwordResetToken.deleteMany({ where: { id: resetToken.id } })
      }
      return res.status(400).json({ message: 'This password reset link is invalid or expired' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)
    const now = new Date()
    const changed = await prisma.$transaction(async (transaction) => {
      const consumed = await transaction.passwordResetToken.deleteMany({
        where: { id: resetToken.id, expiresAt: { gt: now } },
      })
      if (consumed.count !== 1) return false

      await transaction.user.update({
        where: { id: resetToken.userId },
        data: { password: hashedPassword },
      })
      await transaction.passwordResetToken.deleteMany({
        where: { userId: resetToken.userId },
      })
      return true
    })

    if (!changed) {
      return res.status(400).json({ message: 'This password reset link is invalid or expired' })
    }

    return res.json({ message: 'Password updated. You can now sign in.' })
  } catch (error) {
    console.error('Failed to reset password:', error)
    return res.status(500).json({ message: 'Could not reset password' })
  }
}

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }
    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not defined in environment variables')
    }
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET as string,
      { expiresIn: '7d' }
    )

    res.status(200).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Something went wrong during login' })
  }
}


