import { count, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/client";
import { question, questionBank, questionSheet } from "../db/schema";
import { ok } from "../lib/responses";
import { listRecords } from "../services/practices";

export const statsRoutes = new Hono();

/** 工作台首屏：四组计数 + 最近加入的题 + 最近练习，一次请求拿齐 */
statsRoutes.get("/", (c) => {
  const banks = db.select({ n: count() }).from(questionBank).get()?.n ?? 0;
  const questions = db.select({ n: count() }).from(question).get()?.n ?? 0;
  const sheets = db.select({ n: count() }).from(questionSheet).get()?.n ?? 0;
  const starred =
    db
      .select({ n: count() })
      .from(question)
      .where(eq(question.starred, true))
      .get()?.n ?? 0;

  const recentQuestions = db
    .select({
      id: question.id,
      bankId: question.bankId,
      bankName: questionBank.name,
      type: question.type,
      stem: question.stem,
      starred: question.starred,
      familiarity: question.familiarity,
      createdAt: question.createdAt,
    })
    .from(question)
    .innerJoin(questionBank, eq(questionBank.id, question.bankId))
    .orderBy(desc(question.createdAt))
    .limit(10)
    .all();

  return ok(c, {
    counts: { banks, questions, sheets, starred },
    recentQuestions,
    recentPractices: listRecords(5),
  });
});
