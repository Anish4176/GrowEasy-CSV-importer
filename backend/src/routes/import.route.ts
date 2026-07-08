import { Router } from "express";
import { uploadCsv } from "../middleware/upload.middleware";
import { importCsv } from "../controllers/import.controller";

const router = Router();

router.post("/import", uploadCsv.single("file"), importCsv);

export default router;
