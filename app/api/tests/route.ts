import { NextRequest, NextResponse } from "next/server";
import type { TestPayload } from "@/app/(main)/test/new/components/Api";
import { validateTest, type Question } from "@/interface/test_interface";
import { prisma } from "@/lib/config/prisma";
import { connectDB } from "@/lib/config/mongodb";
import cookiesdb from "@/lib/db/models/cookiesdb";
import User from "@/lib/db/models/User";

const fail = (status: number, message: string, errors?: string[]) =>
  NextResponse.json({ ok: false, message, errors }, { status });

function optionsFor(q: Question) {
  if (q.type === "mcq_single" || q.type === "mcq_multiple") {
    return (q.options ?? []).map((o) => ({ text: o.text, iscorrect: o.isCorrect }));
  }
  if (q.type === "true_false") {
    return [
      { text: "True", iscorrect: q.correctAnswer === true },
      { text: "False", iscorrect: q.correctAnswer === false },
    ];
  }
  return [];
}

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("__sessionToken")?.value;
    if (!token) return fail(401, "Not logged in");

    await connectDB();
    const session = await cookiesdb.findOne({ sessionid: token }, { userid: 1 });
    const makerId = session?.userid;
    if (!makerId) return fail(401, "Invalid session");

    let body: Partial<TestPayload>;
    try {
      body = await request.json();
    } catch {
      return fail(400, "Invalid JSON");
    }

    const { ok, errors, data: test } = validateTest(body.test);
    if (!ok || !test) return fail(422, `Invalid test: ${errors.slice(0, 3).join("; ")}`, errors);

    if (test.access.restricted) {
      const found = (await User.find(
        { username: { $in: test.access.usernames } },
        { username: 1 }
      ).lean()) as unknown as { username: string }[];
      const known = new Set(found.map((u) => u.username));
      const unknown = test.access.usernames.filter((u) => !known.has(u));
      if (unknown.length) {
        return fail(409, `These usernames don't exist: ${unknown.slice(0, 10).join(", ")}`, unknown);
      }
    }

    const created = await prisma.test.create({
      data: {
        name: test.title,
        creator_id: String(makerId),
        is_attempt_many: false,
        is_image: test.imageSubmission.enabled,
        restricted: test.access.restricted,
        duration: test.durationMinutes ?? 30,
        discribe: test.description,

        student: { create: test.access.usernames.map((username) => ({ username })) },
        question: {
          create: test.questions.map((q, i) => ({
            text: q.text,
            explain: q.explanation,
            mark: q.points,
            sno: i + 1,
            type: q.type,
            requiresImage: q.requiresImage,
            acceptedAnswers: q.acceptedAnswers ?? [],
            rubric: q.rubric ?? null,
            options: { create: optionsFor(q) },
          })),
        },
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, message: "Test created", id: created.id }, { status: 201 });
  } catch (e) {
    console.error("create test failed", e);
    return fail(500, "Server error");
  }
}