import { Schema, model } from 'mongoose';
import type { InferSchemaType } from 'mongoose';

/** One public counter. `_id` is the counter name, e.g. `petition` or `reaction:md-10:proud`. */
const tallySchema = new Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true, default: 0, min: 0 },
});

const voteSchema = new Schema(
  {
    tallyKey: { type: String, required: true },
    uid: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The database, not the code, guarantees one vote per user: a repeat fails with E11000.
voteSchema.index({ tallyKey: 1, uid: 1 }, { unique: true });

export type TallyRecord = InferSchemaType<typeof tallySchema>;

export const TallyModel = model('Tally', tallySchema);
export const VoteModel = model('Vote', voteSchema);

export interface TallyDto {
  key: string;
  count: number;
}
