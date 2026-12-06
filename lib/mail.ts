import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
    service : "gmail",
    auth :{
        user : process.env.EMAIL_USER,
        pass : process.env.EMAIL_PASS,
    }
})

function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character] ?? character)
}

export async function sendFinalizedMarksEmail(input: {
    to: string
    studentName: string
    testName: string
    marks: number
    maxMarks: number
}) {
    const studentName = escapeHtml(input.studentName)
    const testName = escapeHtml(input.testName)
    const score = `${input.marks} / ${input.maxMarks}`
    const percent = input.maxMarks > 0 ? Math.round((input.marks / input.maxMarks) * 100) : 0
    const configuredOrigin = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` :
        process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "")
    const dashboardUrl = configuredOrigin ? `${configuredOrigin.replace(/\/$/, "")}/test/dashboard` : ""
    const resultLinkText = dashboardUrl ? `\n\nOpen your Cosmos dashboard to see question feedback: ${dashboardUrl}\n` : "\n\nOpen Cosmos and choose Results to review your question feedback.\n"
    const resultLinkHtml = dashboardUrl ? `<p style="margin:24px 0"><a href="${dashboardUrl}" style="display:inline-block;padding:13px 18px;border-radius:12px;background:#4f46e5;color:#fff;text-decoration:none;font-weight:bold">View finalized result</a></p>` : ""

    await transporter.sendMail({
        from: `"Cosmos" <${process.env.EMAIL_USER}>`,
        to: input.to,
        subject: `Your ${input.testName.replace(/[\r\n]+/g, " ")} result is ready`,
        text: `Hi ${input.studentName},\n\nYour teacher has finalized your marks for ${input.testName}.\n\nFinal score: ${score} (${percent}%).${resultLinkText}`,
        html: `<!doctype html><html><body style="margin:0;background:#f1f5f9;padding:32px 16px;font-family:Arial,sans-serif;color:#0f172a"><table role="presentation" style="max-width:560px;margin:auto;background:#fff;border-radius:20px;padding:32px;width:100%"><tr><td><p style="margin:0;color:#4f46e5;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Cosmos · Result update</p><h1 style="margin:12px 0 8px;font-size:24px">Your marks are finalized</h1><p style="color:#475569;line-height:1.6">Hi ${studentName}, your teacher has finished reviewing <strong>${testName}</strong>.</p><div style="margin:24px 0;padding:20px;border-radius:16px;background:#eef2ff;text-align:center"><p style="margin:0;color:#475569;font-size:13px">Final score</p><p style="margin:8px 0 0;color:#312e81;font-size:32px;font-weight:bold">${score}</p><p style="margin:6px 0 0;color:#64748b;font-size:13px">${percent}%</p></div><p style="color:#475569;line-height:1.6">Open your dashboard to review your answers, teacher feedback, and explanations.</p>${resultLinkHtml}<p style="color:#94a3b8;font-size:12px">This message was sent because your teacher finalized your test marks.</p></td></tr></table></body></html>`,
    })
}
