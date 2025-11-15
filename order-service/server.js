const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const orderRoutes = require('./routes/orders');
const rabbitmqService = require('./services/rabbitmqService');

const app = express();
const PORT = process.env.PORT || 3003;

// Security and parsing middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    service: 'order-service',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API routes
app.use('/api/orders', orderRoutes);

// Message consumer setup
const setupMessageConsumers = async () => {
  try {
    // Consumer for inventory updates (if needed)
    await rabbitmqService.consumeMessages(
      rabbitmqService.queues.INVENTORY_UPDATE,
      async (message) => {
        console.log('Received inventory update:', message);
        // Handle inventory update logic here
        // Update order status if items are out of stock, etc.
      }
    );

    // Consumer for user notifications acknowledgment (optional)
    await rabbitmqService.consumeMessages(
      rabbitmqService.queues.USER_NOTIFICATION,
      async (message) => {
        console.log('Notification processed:', message);
        // Handle notification acknowledgments if needed
      }
    );

    console.log('Message consumers set up successfully');
  } catch (error) {
    console.error('Failed to set up message consumers:', error);
  }
};

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    success: false,
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    success: false,
    error: 'Route not found',
    path: req.originalUrl,
    timestamp: new Date().toISOString()
  });
});

// MongoDB connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
};

// Graceful shutdown
const gracefulShutdown = async (signal) => {
  console.log(`Received ${signal}. Starting graceful shutdown...`);
  
  try {
    // Close RabbitMQ connection
    await rabbitmqService.close();
    console.log('RabbitMQ connection closed');
    
    // Close MongoDB connection
    await mongoose.connection.close();
    console.log('MongoDB connection closed');
    
    process.exit(0);
  } catch (error) {
    console.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
};

// Start server
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    
    // Connect to RabbitMQ
    await rabbitmqService.connect();
    
    // Setup message consumers
    await setupMessageConsumers();
    
    // Start HTTP server
    const server = app.listen(PORT, () => {
      console.log(`Order service running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`MongoDB URI: ${process.env.MONGODB_URI ? 'Connected' : 'Not configured'}`);
      console.log(`RabbitMQ URL: ${process.env.RABBITMQ_URL ? 'Connected' : 'Using default'}`);
    });
    
    // Handle server shutdown
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    
    return server;
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start the application
if (require.main === module) {
  startServer();
}

module.exports = app;