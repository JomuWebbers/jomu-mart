
import { randomUUID } from 'crypto'
import { Request, Response } from 'express'
import prisma from '../lib/prisma'
import {
  getStreamChatServer,
  streamApiKey,
  streamUserId,
  streamDisplayName,
  ensureSupportChannel,
} from '../lib/stream'
import type { AuthRequest } from '../middleware/authMiddleware'

const GUEST_SESSION_WINDOW_MS = 15 * 60 * 1000
const MAX_GUEST_SESSIONS_PER_WINDOW = 5
const guestSessionAttempts = new Map<string, { count: number; startedAt: number }>()

function isGuestSessionRateLimited(ip: string): boolean {
  const now = Date.now()
  if (guestSessionAttempts.size > 1000) {
    for (const [address, attempt] of guestSessionAttempts) {
      if (now - attempt.startedAt >= GUEST_SESSION_WINDOW_MS) {
        guestSessionAttempts.delete(address)
      }
    }
  }
  const attempt = guestSessionAttempts.get(ip)
  if (!attempt || now - attempt.startedAt >= GUEST_SESSION_WINDOW_MS) {
    guestSessionAttempts.set(ip, { count: 1, startedAt: now })
    return false
  }
  if (attempt.count >= MAX_GUEST_SESSIONS_PER_WINDOW) return true
  attempt.count += 1
  return false
}

export const createGuestSupportSession = async (req: Request, res: Response) => {
  try {
    const body =
      typeof req.body === 'object' && req.body !== null ? req.body : {}
    const fullName =
      typeof body.fullName === 'string' ? body.fullName.trim() : ''
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const phone = typeof body.phone === 'string' ? body.phone.trim() : ''

    if (
      !fullName ||
      fullName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !/^[+()\d\s-]{7,24}$/.test(phone)
    ) {
      return res.status(400).json({
        message: 'Enter a valid name, email address, and phone number',
      })
    }

    if (isGuestSessionRateLimited(req.ip || 'unknown')) {
      return res.status(429).json({
        message: 'Too many chat requests. Please try again in 15 minutes.',
      })
    }

    const admin = await prisma.user.findFirst({
      where: { role: 'admin' },
      select: { id: true, name: true, role: true },
    })
    if (!admin) {
      return res.status(503).json({ message: 'Support is unavailable right now' })
    }

    const guestId = randomUUID()
    const userId = streamUserId(`guest_${guestId}`)
    const server = getStreamChatServer()
    const channelId = `support-guest_${guestId}`

    await ensureSupportChannel({
      server,
      userId: `guest_${guestId}`,
      userName: fullName,
      adminId: admin.id,
      adminName: admin.name,
    })
    await server.upsertUser({
      id: userId,
      name: fullName,
      email,
      phone,
    })

    res.status(201).json({
      token: server.createToken(userId),
      apiKey: streamApiKey,
      userId,
      name: fullName,
      channelId,
    })
  } catch (error) {
    console.error('Failed to create guest support session:', error)
    res.status(500).json({ message: 'Could not start support chat' })
  }
}

export const createStreamToken = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!userId) {
      return res.status(401).json({ message: 'Not authorized' })
    }

    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const server = getStreamChatServer()
    const sid = streamUserId(user.id)
    const name = streamDisplayName(user.role, user.name)

    await server.upsertUser({ id: sid, name })
    const token = server.createToken(sid)

    res.json({ token, apiKey: streamApiKey, userId: sid, name })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Failed to create chat token' })
  }
}

export const getSupportAgent = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!userId) {
      return res.status(401).json({ message: 'Not authorized' })
    }

    const admin = await prisma.user.findFirst({ where: { role: 'admin' } })
    if (!admin) {
      return res.status(404).json({ message: 'No support agent configured yet' })
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true },
    })
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const server = getStreamChatServer()
    const sid = streamUserId(admin.id)
    const name = streamDisplayName(admin.role, admin.name)

    await server.upsertUser({ id: sid, name })

    // Create/repair the customer's support channel here, server-side, instead
    // of letting the browser create it.
    //
    // ChatContext.tsx calls chatClient.channel(...) + watch() from the client,
    // which is a user-scoped request. If the channel does not already exist,
    // that becomes a GetOrCreateChannel the user has no permission for, and
    // Stream rejects it with error 17:
    //   "GetOrCreateChannel failed ... not allowed to perform action
    //    ReadChannel in scope 'messaging'"  (a 403 in the console)
    // and the widget hangs on "Connecting to support..." forever.
    //
    // This client holds the API secret, so it can both create the channel and
    // add the customer as a member. The browser then only ever WATCHES an
    // existing channel it belongs to, which is always permitted.
    await ensureSupportChannel({
      server,
      userId: user.id,
      userName: user.name,
      adminId: admin.id,
      adminName: admin.name,
    })

    res.json({ agentId: sid, agentName: name })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Failed to fetch support agent' })
  }
}

