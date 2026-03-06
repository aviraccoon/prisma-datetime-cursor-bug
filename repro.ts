/**
 * Reproduction: compound cursor with DateTime returns 0 rows via driver adapter.
 *
 * Setup:
 *   1. Create a MySQL database and set DATABASE_URL
 *   2. npx prisma db push
 *   3. bun repro.ts
 *
 * Expected: both cursor queries return rows after the cursor position.
 * Actual: the DateTime compound cursor returns 0 rows.
 */

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaMariaDb({
  host: "127.0.0.1",
  port: 3306,
  user: "root",
  password: "",
  database: "cursor_repro",
  connectionLimit: 2,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  // Seed test data
  await prisma.event.deleteMany();
  const rows = [];
  for (let day = 1; day <= 10; day++) {
    rows.push({
      appId: 1,
      createdAt: new Date(`2025-01-${String(day).padStart(2, "0")}`),
      value: day * 100,
    });
  }
  await prisma.event.createMany({ data: rows });
  console.log("Seeded 10 rows for appId=1\n");

  // Get the 3rd row to use as cursor position
  const firstThree = await prisma.event.findMany({
    where: { appId: 1 },
    orderBy: { createdAt: "asc" },
    take: 3,
  });
  const cursorRow = firstThree[2];
  console.log("Cursor row:", {
    appId: cursorRow.appId,
    createdAt: cursorRow.createdAt,
  });

  // Test 1: Compound cursor with DateTime — BROKEN (returns 0 rows)
  console.log("\n--- Test 1: Compound cursor with DateTime (via adapter) ---");
  const withCursor = await prisma.event.findMany({
    where: { appId: 1 },
    cursor: {
      appId_createdAt: {
        appId: cursorRow.appId,
        createdAt: cursorRow.createdAt,
      },
    },
    orderBy: { createdAt: "asc" },
    take: 3,
    skip: 1,
  });
  console.log(`Result: ${withCursor.length} rows (expected: 3)`);
  if (withCursor.length > 0) {
    console.log(
      "Rows:",
      withCursor.map((r) => r.createdAt.toISOString().slice(0, 10)),
    );
  }

  // Test 2: WHERE-based equivalent — WORKS
  console.log("\n--- Test 2: WHERE-based equivalent (works) ---");
  const withWhere = await prisma.event.findMany({
    where: { appId: 1, createdAt: { gt: cursorRow.createdAt } },
    orderBy: { createdAt: "asc" },
    take: 3,
  });
  console.log(`Result: ${withWhere.length} rows (expected: 3)`);
  if (withWhere.length > 0) {
    console.log(
      "Rows:",
      withWhere.map((r) => r.createdAt.toISOString().slice(0, 10)),
    );
  }

  // Workaround: convert DateTime cursor to WHERE condition
  console.log("\n--- Workaround ---");
  console.log("Replace cursor with equivalent WHERE:");
  console.log("  cursor: { appId_createdAt: { appId, createdAt } }  // broken");
  console.log("  where:  { appId, createdAt: { gt: createdAt } }    // works");

  await prisma.$disconnect();
}

main().catch(console.error);
