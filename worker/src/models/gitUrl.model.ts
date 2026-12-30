import mongoose, { Document, Schema } from "mongoose";

export interface IApiRoute {
  method: string;
  path: string;
  auth: boolean;
  fields: Record<string, string>;
}


export type GitUrlStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "failed-2nd-Ai";

export interface IGitUrl extends Document {
  url: string;
  user: mongoose.Types.ObjectId;
  status: GitUrlStatus;
  apiTable: IApiRoute[];
  createdAt: Date;
  updatedAt: Date;
}


const gitUrlSchema = new Schema({
    url: {
        type: String,
        required: true,
        trim: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    status: {
        type: String,
        enum: ["queued", "running", "completed", "failed", "failed-2nd-Ai"],
        default: "queued"
    },
    apiTable: {
    type: [Schema.Types.Mixed],
    default: []
    },
}, {
    timestamps: true
});

export const GitUrl = mongoose.model<IGitUrl>("GitUrl", gitUrlSchema);