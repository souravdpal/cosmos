'use server'
import type { formRegData } from "@/interface/outh_interfaces";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import Otp from "@/lib/db/models/Otp";
import argon2 from "argon2";
import crypto from "crypto";
import { Types } from "mongoose";
import { transporter } from "@/lib/mail";
import { createRefToken, createSession_token } from "@/lib/cookies/cookies";
import { getClientIp } from "@/lib/client_ip";
import { normalizeUsername, validateUsername } from "@/lib/Username";

const MAX_ATTEMPTS = 5
const LOCK_MS = 24 * 60 * 60 * 1000
const EXPIRY_MS = 5 * 60 * 1000



async function vemail(userId: Types.ObjectId) {
  try {
    const result = await User.updateOne(
      { _id: userId },
      { $set: { emailVerified: true } }
    );

    if (result.matchedCount === 0) {
      return { ok: false, status: 404, message: 'User not found' };
    }

    return { ok: true, status: 200, message: 'Email verified successfully' };
  } catch (error) {
    console.error('Error verifying email:', error);
    return { ok: false, status: 500, message: 'Internal server error' };
  }
}


const handlers = { vemail } as const
type Purpose = keyof typeof handlers

function isPurpose(value: string): value is Purpose {
  return Object.hasOwn(handlers, value)
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

/** Which unique field a MongoDB duplicate-key error (code 11000) is about. */
function duplicateField(e: unknown): "email" | "username" | null {
  const err = e as { code?: number; keyPattern?: Record<string, unknown> } | null
  if (err?.code !== 11000) return null
  if (err.keyPattern?.username) return "username"
  if (err.keyPattern?.email) return "email"
  return null
}

function otpEmailHtml(code: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f4f6f8; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05); overflow: hidden;">
          <tr>
            <td style="padding: 36px 40px 20px 40px; text-align: center; border-bottom: 1px solid #f0f0f0;">
              <span style="font-size: 24px; font-weight: 800; color: #111827; letter-spacing: -0.5px;">
                Test<span style="color: #4f46e5;">Cart</span>
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px; text-align: center;">
              <h1 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 600; color: #111827;">
                Verify your email address
              </h1>
              <p style="margin: 0 0 28px 0; font-size: 14px; line-height: 22px; color: #6b7280;">
                Use the verification code below to complete your sign in. This code is valid for <strong style="color: #111827;">5 minutes</strong>.
              </p>
              <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 18px 24px; display: inline-block; margin-bottom: 28px;">
                <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; letter-spacing: 10px; color: #4f46e5; margin-left: 10px;">
                  ${code}
                </span>
              </div>
              <p style="margin: 0; font-size: 13px; color: #9ca3af; line-height: 18px;">
                If you didn't request this code, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 40px; background-color: #fafafa; text-align: center; border-top: 1px solid #f0f0f0;">
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                &copy; ${new Date().getFullYear()} Cosmos. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export async function registerUser(formData: formRegData) {
  if (!formData || typeof formData !== "object") {
    return { ok: false, status: 400, error: "Invalid data" }
  }
  try {
    await connectDB()
    const name = typeof formData.name === "string" ? formData.name.trim() : ""
    const password = typeof formData.password === "string" ? formData.password : ""
    const email = normalizeEmail(typeof formData.email === "string" ? formData.email : "")
    const username = normalizeUsername(typeof formData.username === "string" ? formData.username : "")

    if (!name || !password || !email) {
      return { ok: false, status: 400, error: "Name, email, and password are required" }
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, status: 400, error: "Enter a valid email address", field: "email" }
    }

    const problem = validateUsername(username)
    if (problem) {
      return { ok: false, status: 400, error: problem, field: "username" }
    }

    // One query for both, so we can say which one is taken
    const clash = await User.findOne({ $or: [{ email }, { username }] }, { email: 1, username: 1 })
    if (clash) {
      return clash.email === email
        ? { ok: false, status: 409, error: "Email already in use", field: "email" }
        : { ok: false, status: 409, error: "Username is already taken", field: "username" }
    }

    const key = await argon2.hash(password, { type: argon2.argon2id })
    const userid = crypto.randomUUID() // public identifier, separate from _id

    await User.create({ userid, name, username, email, key, emailVerified: false })
    return { ok: true, status: 201 }
  } catch (e) {
    // Two people can pass the check above at the same moment; the unique index decides who wins.
    const dup = duplicateField(e)
    if (dup === "username") return { ok: false, status: 409, error: "Username is already taken", field: "username" }
    if (dup === "email") return { ok: false, status: 409, error: "Email already in use", field: "email" }
    console.error("registerUser error:", e)
    return { ok: false, status: 500, error: "Registration failed" }
  }
}

/** Live "is this username free?" check for the register form. */
export async function checkUsername(raw: string) {
  if (typeof raw !== "string") {
    return { ok: false, available: false, message: "Enter a valid username" }
  }
  const username = normalizeUsername(raw)
  const problem = validateUsername(username)
  if (problem) return { ok: false, available: false, message: problem }
  try {
    await connectDB()
    // TODO: rate-limit per IP so this can't be used to list every username
    const taken = await User.exists({ username })
    return taken
      ? { ok: true, available: false, message: "Username is already taken" }
      : { ok: true, available: true, message: "Username is available" }
  } catch (e) {
    console.error("checkUsername error:", e)
    return { ok: false, available: false, message: "Couldn't check right now" }
  }
}

export async function sendOtp(email: string, purpose: string) {
  if (!isPurpose(purpose)) {
    return { ok: false, status: 400, message: "Invalid request" }
  }
  try {
    await connectDB()
    const user = await User.findOne({ email: normalizeEmail(email) }, { _id: 1 })
    if (!user) {
      return { ok: false, status: 404, message: "User not found" }
    }

    const old = await Otp.findOne({ userid: user._id, purpose })
    if (old?.lockedUntil) {
      if (old.lockedUntil > new Date()) {
        return { ok: false, status: 429, message: "Max attempts reached. Try again later." }
      }
      await Otp.deleteOne({ _id: old._id })
    }

    const code = crypto.randomInt(1000, 10000).toString()

    // attempt is only set on insert, so resending a code does not reset the counter
    await Otp.findOneAndUpdate(
      { userid: user._id, purpose },
      {
        $set: { otp: code, createdAt: new Date() },
        $setOnInsert: { attempt: 0 },
      },
      { upsert: true, returnDocument: "after" }
    )

    await transporter.sendMail({
      from: `"Cosmos" <${process.env.EMAIL_USER}>`,
      to: normalizeEmail(email),
      subject: `${code} is your Cosmos verification code`,
      html: otpEmailHtml(code),
    })

    return { ok: true, status: 200 }
  } catch (e) {
    console.error("sendOtp error:", e)
    return { ok: false, status: 500, message: "Could not send code" }
  }
}

export async function verifyOtp(email: string, code: string, purpose: string) {
  if (!isPurpose(purpose)) {
    return { ok: false, status: 400, err: "Invalid request" }
  }
  try {
    await connectDB()
    const user = await User.findOne({ email: normalizeEmail(email) }, { _id: 1 })
    if (!user) {
      return { ok: false, status: 400, err: "Invalid or expired code" }
    }

    const record = await Otp.findOne({ userid: user._id, purpose })
    if (!record) {
      return { ok: false, status: 400, err: "Invalid or expired code" }
    }

    if (record.lockedUntil && record.lockedUntil > new Date()) {
      return { ok: false, status: 429, err: "Too many attempts. Try again later." }
    }

    // Expired: reject but keep the record so attempt count is not reset
    if (Date.now() - record.createdAt.getTime() > EXPIRY_MS) {
      return { ok: false, status: 400, err: "OTP has expired" }
    }

    if (record.otp !== code) {
      const updated = await Otp.findOneAndUpdate(
        { _id: record._id },
        { $inc: { attempt: 1 } },
        { returnDocument: "after" }
      )
      if (updated && updated.attempt >= MAX_ATTEMPTS) {
        await Otp.updateOne(
          { _id: record._id },
          { $set: { lockedUntil: new Date(Date.now() + LOCK_MS) } }
        )
        return { ok: false, status: 429, err: "Too many attempts. Try again later." }
      }
      return { ok: false, status: 400, err: "Invalid code" }
    }

    // Deleting is the gate: only one concurrent request can win it
    const del = await Otp.deleteOne({ _id: record._id })
    if (del.deletedCount !== 1) {
      return { ok: false, status: 400, err: "Invalid or expired code" }
    }

    const result = await handlers[purpose](user._id)
    if (!result.ok) return result

    // Email verified: start a real session so the proxy lets the user into /
    const ip = await getClientIp()
    const refRes = await createRefToken(ip, user._id)
    if (!refRes.ok || !refRes.refToken) {
      return { ok: false, status: 500, err: "could not start session" }
    }

    const sessionRes = await createSession_token(refRes.refToken)
    if (!sessionRes.ok) {
      return { ok: false, status: 500, err: "could not start session" }
    }

    return { ok: true, status: 200 }
  } catch (e) {
    console.error("verifyOtp error:", e)
    return { ok: false, status: 500, err: "Server verification error" }
  }
}

/** `identifier` is an email address or a username. Usernames can't contain "@", so the two never clash. */
export async function login(identifier: string, password: string) {
  if (typeof identifier !== "string" || typeof password !== "string" || !identifier.trim() || !password) {
    return { ok: false, status: 400, err: "Email/username and password are required" }
  }
  try {
    await connectDB()

    const id = identifier.trim().toLowerCase()
    const isEmail = id.includes("@") && !id.startsWith("@")
    const query = isEmail ? { email: id } : { username: normalizeUsername(id) }

    const user = await User.findOne(query, {
      key: 1,
      _id: 1,
      emailVerified: 1,
      isVerfied: 1,
      email: 1,
    })
    const valid = user ? await argon2.verify(user.key, password) : false

    // Same response for unknown account and wrong password
    if (!user || !valid) {
      return { ok: false, status: 401, err: "invalid email/username or password" }
    }

    if (user.emailVerified !== true && user.isVerfied !== true) {
      // Password was correct, so it is safe to hand back the email: the form needs it to send the code
      return { ok: false, status: 403, err: "email not verified", email: user.email as string }
    }

    // TODO: add rate limiting per account and per IP here

    const ip = await getClientIp()
    const refRes = await createRefToken(ip, user._id)
    if (!refRes.ok || !refRes.refToken) {
      return { ok: false, status: 500, err: "could not create session" }
    }

    const sessionRes = await createSession_token(refRes.refToken)
    if (!sessionRes.ok) {
      return { ok: false, status: 500, err: "could not create session" }
    }

    return { ok: true, status: 200 }
  } catch (e) {
    console.error("login error:", e)
    return { ok: false, status: 500, err: "internal server error" }
  }
}
