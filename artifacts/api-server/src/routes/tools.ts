import { Router, type Request, type Response } from "express";
import { getAllCustomTools, countCustomTools } from "../lib/customToolsDb.js";

const router = Router();

// Number of static curated tools in tools.ts (updated when tools.ts changes)
const STATIC_TOOL_COUNT = 456;

router.get("/", async (_req: Request, res: Response) => {
  try {
    const [tools, customCount] = await Promise.all([
      getAllCustomTools(),
      countCustomTools(),
    ]);
    res.json({
      tools,
      totalCount: STATIC_TOOL_COUNT + customCount,
      staticCount: STATIC_TOOL_COUNT,
      customCount,
    });
  } catch (err) {
    console.error("Tools fetch error:", err);
    res.json({ tools: [], totalCount: STATIC_TOOL_COUNT, staticCount: STATIC_TOOL_COUNT, customCount: 0 });
  }
});

export default router;
