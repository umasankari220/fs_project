const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');


// Load env vars first
dotenv.config({ path: require('path').join(__dirname, '.env') });

const { connectDB } = require('./config/db');

// Import models so Sequelize registers them before sync
require('./models/User');
require('./models/Service');
require('./models/Request');
require('./models/Review');
require('./models/Payment');

// Route files
const auth = require('./routes/authRoutes');
const users = require('./routes/userRoutes');
const services = require('./routes/serviceRoutes');
const requests = require('./routes/requestRoutes');
const reviews = require('./routes/reviewRoutes');
const payments = require('./routes/paymentRoutes');

const app = express();

// CORS must be first — before body parser and all routes
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  process.env.FRONTEND_URL
].filter(Boolean);

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || origin.startsWith('http://localhost:')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // handle preflight for all routes

// Security headers
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200 // generous limit for development
});
app.use('/api', limiter);

app.use(cookieParser());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Body parser
app.use(express.json({ limit: '50mb' }));

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads'))); // 10mb to support base64 images

// Mount routers
app.use('/api/auth', auth);
app.use('/api/users', users);
app.use('/api/services', services);
app.use('/api/requests', requests);
app.use('/api/reviews', reviews);
app.use('/api/payments', payments);

// Basic route
app.get('/', (req, res) => {
  res.send('API is running...');
});

// Global error handler — catches multer errors and any unhandled middleware errors
app.use((err, req, res, next) => {
  console.error('[Global Error]', err.message, err.stack);
  
  let statusCode = err.status || err.statusCode || 500;
  let message = err.message || 'Server Error';

  if (err.name === 'MulterError') {
    statusCode = 413;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File too large. Maximum size is 50MB.';
    }
  }

  res.status(statusCode).json({
    success: false,
    error: message,
  });
});

const BASE_PORT = Number(process.env.PORT) || 5000;

let server;
function startServer(port, attempt = 0) {
  const MAX_ATTEMPTS = 10;
  server = app
    .listen(port, () => {
      process.env.PORT = String(port);
      console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${port}`);
    })
    .on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && attempt < MAX_ATTEMPTS) {
        console.log(`Port ${port} is in use. Trying port ${port + 1}...`);
        startServer(port + 1, attempt + 1);
        return;
      }
      console.error('Server failed to start:', err);
      process.exit(1);
    });
}

// Connect DB first, then start server
connectDB().then(() => startServer(BASE_PORT));

process.on('unhandledRejection', (err) => {
  console.log(`Error: ${err.message}`);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
});

