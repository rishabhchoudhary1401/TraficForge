import { Router, Response } from "express";
import { z } from "zod";
import { AuthRequest, requireAuth } from "../middleware/auth.middleware";
import { User } from "../models/user.model";
import { GitUrl } from "../models/gitUrl.model";

const addDetailsRouter = Router();

const addGitUrlSchema = z.object({
  url: z
    .string()
    .trim()
    .pipe(z.url("Invalid Git URL"))
    .refine((val) => val.startsWith("https://") || val.startsWith("http://"), {
      message: "URL must start with http:// or https://",
    }),
});

addDetailsRouter.post("/add_git_url", requireAuth, async (req: AuthRequest, res: Response) => {
    const parsed = addGitUrlSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const user = await User.findById(req.user?.userId);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const gitUrl = await GitUrl.create({
        url: parsed.data.url,
        user: user._id,
        status: "queued"
      });

      res.status(201).json({
        message: "Git URL added successfully",
        gitUrl: {
          id: gitUrl._id,
          url: gitUrl.url,
          user: gitUrl.user,
          createdAt: gitUrl.createdAt,
          status: gitUrl.status
        },
      });
    } catch (error) {
      console.error("Add Git URL error:", error);
      res.status(500).json({ error: "Failed to add Git URL" });
    }
  }
);

export default addDetailsRouter;