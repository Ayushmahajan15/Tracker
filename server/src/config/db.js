const mongoose = require('mongoose');

let memoryServer = null;

// Connects to MONGO_URI. With USE_IN_MEMORY_DB=true (or the --in-memory-db
// flag, used by `npm run dev:memory`), starts a throwaway in-memory MongoDB
// instead: handy for a quick demo with no MongoDB installed. Data is lost
// when the server stops.
async function connectDB() {
  let uri = process.env.MONGO_URI;
  const useMemory =
    process.env.USE_IN_MEMORY_DB === 'true' || process.argv.includes('--in-memory-db');

  if (useMemory) {
    // Required lazily: it is a dev dependency and not needed in production.
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('job-tracker');
    console.log('Using in-memory MongoDB (data is not persisted)');
  }

  if (!uri) {
    throw new Error('MONGO_URI is not set. Copy .env.example to .env and fill it in.');
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDB, disconnectDB };
