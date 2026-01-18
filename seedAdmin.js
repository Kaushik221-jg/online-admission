const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Admin = require('./models/Admin');

dotenv.config();

// 🔁 Use correct env variable name
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const email = 'jgkaushik71@gmail.com';
  const existingAdmin = await Admin.findOne({ email });

  if (existingAdmin) {
    console.log('ℹ️ Admin already exists');
  } else {
    await Admin.create({ email });
    console.log('✅ Admin created');
  }

  mongoose.disconnect();
}).catch(err => {
  console.error('❌ DB Error:', err);
});
