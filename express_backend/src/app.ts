import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import authRouter from "./routes/auth.routes";
import addDetailsRouter from "./routes/addDetails.routes";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/v1/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});


//routes here::

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/add_details", addDetailsRouter);




app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found..." });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: "Invalid JSON payload" });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
