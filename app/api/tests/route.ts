import { NextRequest, NextResponse } from "next/server";
import type { AiPayload, TestPayload } from "@/app/(main)/test/new/components/Api";
import { safeParse, validateTest, type Question } from "@/interface/test_interface";
import { askGroqWithSystem } from "@/lib/ai/groqRespone";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";
import { getCurrentTestUser } from "@/lib/tests/access";

const AI_TEST_SYSTEM_PROMPT = `You are Hina, the test authoring assistant in Cosmos. Create a test from the user's request. Return only one valid JSON object, with no markdown or surrounding text, matching this shape:
{
  "title": "Test title",
  "description": "Description of the learning goals",
  "examLevel": "Grade 10",
  "durationMinutes": 30,
  "expiresAt": null,
  "imageSubmission": { "enabled": false },
  "access": { "restricted": false, "usernames": [], "groupIds": [] },
  "questions": [
    {
      "type": "mcq_single",
      "text": "Question text",
      "points": 1,
      "explanation": "Optional explanation",
      "requiresImage": false,
      "options": [
        { "text": "Option A", "isCorrect": true },
        { "text": "Option B", "isCorrect": false }
      ]
    }
  ]
}
Allowed question types: mcq_single, mcq_multiple, true_false, short_answer, long_answer.
For mcq_single, include at least two options with exactly one isCorrect true.
For mcq_multiple, include at least two options with one or more isCorrect true.
For true_false, include correctAnswer as a boolean.
For short_answer, include acceptedAnswers as a non-empty array of strings.
For long_answer, include an optional rubric string. Every question must include requiresImage as a boolean. Use true only when the learner must upload a photo/scan for that question; use false otherwise. Set imageSubmission.enabled to true if at least one question requires an image, and false otherwise. Never mark an image-required question while imageSubmission.enabled is false.
Every question needs text, points, and requiresImage; points must be a whole number from 1 to 100. Include all test-level fields shown in the example. Use access.restricted=false, empty usernames and empty groupIds unless access was explicitly requested.
Return between 1 and 50 questions. Use durationMinutes as a whole number from 1 to 1440, or null if no time limit is requested.
Use the provided exam level if specified. Use expiresAt as null unless an expiry date is specified. Cosmos builder settings for exam level, expiry, access, and image uploads are authoritative and may override these generated fields.
Keep title to 200 characters, description to 2000, examLevel to 80, question text to 2000, option text and accepted answers to 500, and explanations/rubrics to 2000. Use 2 to 10 options per multiple-choice question. Do not add image URLs or HTML. For mathematical content, use valid LaTeX with \\( ... \\) for inline formulas and \\[ ... \\] for display equations in questions, options, explanations, and rubrics. Escape each backslash as \\\\ in the JSON string so the parsed value contains the intended LaTeX delimiters.`;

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
    // Use the same expiry-aware session validation as the rest of the app.
    const maker = await getCurrentTestUser();
    if (!maker) return fail(401, "Not logged in");

    let body: Partial<TestPayload>;
    try {
      body = await request.json();
    } catch {
      return fail(400, "Invalid JSON");
    }

    const requestedCourseId = typeof body.courseId === "string" ? body.courseId.trim() : "";
    let courseId: string | null = null;
    if (requestedCourseId) {
      const course = await prisma.course.findFirst({ where: { id: requestedCourseId, creatorId: maker.id }, select: { id: true } });
      if (!course) return fail(403, "Only the course creator can add a test to this course.");
      courseId = course.id;
    }

    const isAiRequest = request.nextUrl.searchParams.get("isAi") === "true";
    let rawTest: unknown = body.test;

    if (isAiRequest) {
      const aiPayload = body as Partial<AiPayload>;
      const prompt = typeof aiPayload.prompt === "string" ? aiPayload.prompt.trim() : "";
      if (prompt.length < 10) return fail(400, "Please provide a more detailed test description.");
      if (prompt.length > 4000) return fail(413, "The test description is too long.");

      const configuredPrompt = `${prompt}\n\nCosmos builder settings (apply these exactly):\n${JSON.stringify({
        examLevel: aiPayload.examLevel ?? null,
        expiresAt: aiPayload.expiresAt ?? null,
        imageSubmission: aiPayload.imageSubmission ?? { enabled: false },
        access: aiPayload.access ?? { restricted: false, usernames: [], groupIds: [] },
      })}`;
      const generated = await askGroqWithSystem(AI_TEST_SYSTEM_PROMPT, configuredPrompt);
      if (!generated.success || typeof generated.text !== "string" || !generated.text.trim()) {
        return fail(502, "The AI service is unavailable right now. Please try again.");
      }

      let parsed: unknown;
      try {
        const json = generated.text.trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, "");
        parsed = safeParse(json);
      } catch {
        return fail(502, "The AI returned invalid test data. Please try again.");
      }

      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return fail(502, "The AI returned invalid test data. Please try again.");
      }

      rawTest = {
        ...(parsed as Record<string, unknown>),
        examLevel: aiPayload.examLevel ?? null,
        imageSubmission: aiPayload.imageSubmission ?? (parsed as Record<string, unknown>).imageSubmission ?? { enabled: false },
        access: aiPayload.access,
        expiresAt: aiPayload.expiresAt,
      };
    }

    const { ok, errors, data: test } = validateTest(rawTest);
    if (!ok || !test) {
      const status = isAiRequest ? 502 : 422;
      const message = isAiRequest ? "The AI generated an invalid test" : "Invalid test";
      return fail(status, `${message}: ${errors.slice(0, 3).join("; ")}`, errors);
    }

    let allowedUsernames = [...test.access.usernames];
    if (test.access.groupIds?.length) {
      await connectDB();
      const groups = await StudyGroup.find({ _id: { $in: test.access.groupIds }, "members.userId": maker.id }, { _id: 1, members: 1 }).lean();
      const allowedGroups = new Set(groups.map((group) => String(group._id)));
      const unavailableGroups = test.access.groupIds.filter((id) => !allowedGroups.has(id));
      if (unavailableGroups.length) return fail(403, "Choose only groups you belong to.");
      const memberIds = [...new Set(groups.flatMap((group) => group.members.map((member: { userId: unknown }) => String(member.userId))))];
      const members = await User.find({ _id: { $in: memberIds } }, { username: 1 }).lean();
      allowedUsernames = [...new Set([...allowedUsernames, ...members.map((member) => member.username)])];
    }

    if (test.access.restricted) {
      const found = (await User.find(
        { username: { $in: allowedUsernames } },
        { username: 1 }
      ).lean()) as unknown as { username: string }[];
      const known = new Set(found.map((u) => u.username));
      const unknown = allowedUsernames.filter((u) => !known.has(u));
      if (unknown.length) {
        return fail(409, `These usernames don't exist: ${unknown.slice(0, 10).join(", ")}`, unknown);
      }
    }

    const created = await prisma.test.create({
      data: {
        name: test.title,
        creator_id: maker.id,
        examLevel: test.examLevel,
        is_attempt_many: false,
        is_image: test.imageSubmission.enabled,
        restricted: test.access.restricted || Boolean(test.access.groupIds?.length),
        duration: test.durationMinutes,
        discribe: test.description,
        expiresAt: test.expiresAt ? new Date(test.expiresAt) : null,
        courseId,

        student: { create: allowedUsernames.map((username) => ({ username })) },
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

    if (test.access.groupIds?.length) {
      await StudyGroup.updateMany({ _id: { $in: test.access.groupIds }, "members.userId": maker.id }, { $addToSet: { sharedTests: created.id } });
    }

    return NextResponse.json({ ok: true, message: "Test created", id: created.id }, { status: 201 });
  } catch (e) {
    console.error("create test failed", e);
    return fail(500, "Server error");
  }
}
