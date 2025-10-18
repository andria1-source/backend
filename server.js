const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');
require('dotenv').config();

const app = express();


app.use(express.json());
app.use(cors());

const MONGO_URI = "mongodb+srv://andriagabadze826_db_user:0IXtzfNOB79yR7Vy@cluster0.j1v1pyt.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0";
const DB_NAME = process.env.DB_NAME || 'schoolbook_db';

const mongoClient = new MongoClient(MONGO_URI);
let db;


mongoClient.connect().then(() => {
  db = mongoClient.db(DB_NAME);
  console.log('✅ Connected to MongoDB:', DB_NAME);


  const securityRoutes = require('./routes/securityRoutes');
  const testRoutes = require('./routes/testRoutes');


  securityRoutes.setDatabase(db);
  testRoutes.setDatabase(db);

  
  app.use('/api/student', securityRoutes);
  app.use('/api/tests', testRoutes);

 
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'Backend running',
      message: '✅ Zero-Knowledge Architecture + FERPA Compliance Active',
      features: [
        '#1: End-to-end encryption (data encrypted before storage)',
        '#3: FERPA compliance (data export, deletion, audit logs)'
      ]
    });
  });


  app.use((err, req, res, next) => {
    console.error('❌ Error:', err);
    res.status(500).json({ error: 'Server error' });
  });


  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 SCHOOLBOOK SECURITY BACKEND');
    console.log('='.repeat(60));
    console.log('✅ Features Enabled:');
    console.log('  #1 - Zero-Knowledge Encryption');
    console.log('  #3 - FERPA Compliance (Export, Delete, Audit)');
    console.log('\n📍 Running on: http://localhost:' + PORT);
    console.log('='.repeat(60) + '\n');
  });
}).catch(err => {
  console.error('❌ MongoDB connection failed:', err);
  process.exit(1);
});