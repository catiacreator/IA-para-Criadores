import { Router, type Request, type Response } from "express";
import { getAllCustomTools } from "../lib/customToolsDb.js";

const router = Router();

router.get("/", (_req: Request, res: Response) => {
  res.json({ tools: getAllCustomTools() });
});

export default router;
