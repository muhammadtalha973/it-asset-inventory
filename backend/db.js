/**
 * db.js - connect to MongoDB with Mongoose.
 *
 * Mongoose keeps a connection pool internally, so we connect ONCE when the
 * server starts and every request reuses it.
 *
 * MONGODB_URI examples:
 *   Local:          mongodb://127.0.0.1:27017/it_inventory
 *   MongoDB Atlas:  mongodb+srv://user:password@cluster0.xxxxx.mongodb.net/it_inventory
 */
const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Optional: DNS_SERVERS=8.8.8.8,1.1.1.1
 * A "mongodb+srv://" address needs a DNS lookup of an SRV record. Some
 * computers/networks give Node a DNS server that refuses it
 * ("querySrv ECONNREFUSED"); this setting makes Node ask public DNS instead.
 * Leave it empty on hosting platforms like Render.
 */
function useCustomDnsServers() {
  const servers = (process.env.DNS_SERVERS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (servers.length) dns.setServers(servers);
}

// Only fields defined in a schema can be used in queries (typos fail loudly)
mongoose.set('strictQuery', true);

async function connect(uri = process.env.MONGODB_URI) {
  useCustomDnsServers();
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000, // give up after 10s if the server is unreachable
  });
  return mongoose.connection;
}

async function disconnect() {
  await mongoose.disconnect();
}

/** true if the database answers a ping (used by /api/health) */
async function ping() {
  if (mongoose.connection.readyState !== 1) return false;
  await mongoose.connection.db.admin().ping();
  return true;
}

module.exports = { connect, disconnect, ping };
