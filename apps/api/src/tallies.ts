import { isDuplicateKeyError } from './middleware/httpError.js';
import { TallyModel, VoteModel } from './models/Tally.js';
import type { TallyDto, TallyRecord } from './models/Tally.js';

/** Counts for the given keys, in the same order. A counter nobody has touched is 0. */
export async function readTallies(keys: readonly string[]): Promise<TallyDto[]> {
  const found = await TallyModel.find({ _id: { $in: keys } }).lean<TallyRecord[]>();
  const counts = new Map(found.map((tally) => [tally._id, tally.count]));
  return keys.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

/** Counts one user once. The vote is stored first, so two identical requests can never both reach `$inc`. */
export async function castVote(key: string, uid: string): Promise<TallyDto & { counted: boolean }> {
  try {
    await VoteModel.create({ tallyKey: key, uid });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
    const [tally] = await readTallies([key]);
    return { key, count: tally?.count ?? 0, counted: false };
  }

  try {
    const tally = await TallyModel.findByIdAndUpdate(
      key,
      { $inc: { count: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: false },
    ).lean<TallyRecord>();
    return { key, count: tally.count, counted: true };
  } catch (err) {
    // Take the vote back, or this user could never be counted.
    await VoteModel.deleteOne({ tallyKey: key, uid });
    throw err;
  }
}
