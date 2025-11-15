const amqp = require('amqplib');

class SimpleRabbitMQ {
  constructor() {
    this.connection = null;
    this.channel = null;
  }

  async connect() {
    try {
      console.log('Connecting to RabbitMQ...');
      this.connection = await amqp.connect('amqp://admin:password123@rabbitmq:5672');
      this.channel = await this.connection.createChannel();
      
      // Create queue for sending email requests to user service
      await this.channel.assertQueue('order-emails', { durable: true });
      
      console.log('RabbitMQ connected');
      
      // Handle connection errors
      this.connection.on('error', (err) => {
        console.error('RabbitMQ error:', err);
      });
      
      this.connection.on('close', () => {
        console.log('RabbitMQ connection closed');
      });
      
    } catch (error) {
      console.error('Failed to connect to RabbitMQ:', error.message);
    }
  }

  // Send email request for order
  async sendOrderEmailRequest(orderData, userEmail, username) {
    if (!this.channel) {
      console.log('RabbitMQ not connected, skipping email');
      return;
    }
    
    try {
      const emailRequest = {
        userEmail: userEmail,
        username: username,
        orderInfo: {
          orderNumber: orderData.orderNumber,
          totalAmount: orderData.totalAmount,
          status: orderData.status
        }
      };
      
      await this.channel.sendToQueue(
        'order-emails',
        Buffer.from(JSON.stringify(emailRequest)),
        { persistent: true }
      );
      
      console.log(`Email request sent for order ${orderData.orderNumber}`);
      
    } catch (error) {
      console.error('Failed to send email request:', error.message);
    }
  }

  // Get user info and send email
  async publishOrderCreated(orderData) {
    // In a real app, you'd get user info from database
    // For now, we'll use placeholder data
    const userEmail = 'user@example.com'; // This should come from user lookup
    const username = 'User'; // This should come from user lookup
    
    await this.sendOrderEmailRequest(orderData, userEmail, username);
  }

  async publishOrderUpdated(orderData) {
    // Similar to above - get user info and send email
    const userEmail = 'user@example.com';
    const username = 'User';
    
    await this.sendOrderEmailRequest(orderData, userEmail, username);
  }

  async publishOrderCancelled(orderData) {
    // Similar to above - get user info and send email  
    const userEmail = 'user@example.com';
    const username = 'User';
    
    await this.sendOrderEmailRequest(orderData, userEmail, username);
  }

  async close() {
    try {
      if (this.channel) {
        await this.channel.close();
      }
      if (this.connection) {
        await this.connection.close();
      }
    } catch (error) {
      console.error('Error closing RabbitMQ connection:', error);
    }
  }
}

module.exports = new SimpleRabbitMQ();