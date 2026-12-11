import { prisma } from "../server/prisma.js";
import { resetDemoDatabase } from "../server/seed-data.js";

async function main() {
  await resetDemoDatabase("default");
  console.log("Seeded ClientOS demo database with Meridian Retail scenario.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
