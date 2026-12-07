/**
 * Diagnostic: list admin accounts in the configured database.
 * Run from server/: node scripts/check_admin.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env'), quiet: true });

const mongoose = require('mongoose');
const Admin = require('../models/Admin');

mongoose
  .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/portfolio')
  .then(async () => {
    const admins = await Admin.find().lean();
    console.log('Admin records:', JSON.stringify(admins, null, 2));
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
