import mongoose, { Document, Schema } from "mongoose";

export type TestCaseSeverity = "critical" | "high" | "medium" | "low";

export interface ITestCase {
  caseId: string;
  order: number;
  method: string;
  path: string;
  category: string;
  description: string;
  headers: Record<string, string>;
  query: Record<string, unknown>;
  body: unknown;
  expectedStatus: number[];
  severity: TestCaseSeverity;
  captures?: Record<string, string>;
  enabled: boolean;
}

export interface ITestMatrix extends Document {
  gitUrl: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  status: "draft" | "approved";
  testCases: ITestCase[];
  createdAt: Date;
  updatedAt: Date;
}

const testCaseSchema = new Schema<ITestCase>(
  {
    caseId: { type: String, required: true, trim: true },
    order: { type: Number, required: true },
    method: { type: String, required: true, uppercase: true, trim: true },
    path: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    headers: { type: Schema.Types.Mixed, default: {} },
    query: { type: Schema.Types.Mixed, default: {} },
    body: { type: Schema.Types.Mixed, default: null },
    expectedStatus: { type: [Number], required: true },
    severity: {
      type: String,
      enum: ["critical", "high", "medium", "low"],
      default: "medium",
    },
    captures: { type: Schema.Types.Mixed, default: undefined },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const testMatrixSchema = new Schema<ITestMatrix>(
  {
    gitUrl: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GitUrl",
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["draft", "approved"],
      default: "draft",
    },
    testCases: {
      type: [testCaseSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const TestMatrix = mongoose.model<ITestMatrix>(
  "TestMatrix",
  testMatrixSchema
);
