import mongoose from 'mongoose';

/**
 * Mongoose 8: no legacy options. `useNewUrlParser` and `useUnifiedTopology` were removed from the
 * MongoDB driver (4.0+), and passing them only prints a deprecation warning.
 */
export async function connectDb(uri: string): Promise<typeof mongoose> {
  return mongoose.connect(uri);
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
