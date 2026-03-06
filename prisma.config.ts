import path from "node:path";
import { defineConfig } from "prisma/config";

export default defineConfig({
  earlyAccess: true,
  schema: path.join(__dirname, "schema.prisma"),
  datasource: {
    async url() {
      return (
        process.env.DATABASE_URL ??
        "mysql://root:root@127.0.0.1:3306/cursor_repro"
      );
    },
  },
});
