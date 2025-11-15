const amqp = require('amqplib');
const emailService = require('./emailService');

class UserRabbitMQ {
  constructor() {
    this.connection = null;
    this.channel = null;
  }

  // Connect to RabbitMQ
  async connect() {
    try {
      console.log('Connecting to RabbitMQ...');
      this.connection = await amqp.connect('amqp://admin:password123@rabbitmq:5672');
      this.channel = await this.connection.createChannel();

      // Create queues
      await this.channel.assertQueue('order-emails', { durable: true });
      
      // Listen for order email requests
      await this.channel.consume('order-emails', async (msg) => {
        if (msg) {
          try {
            const orderData = JSON.parse(msg.content.toString());
            console.log('Received order email request:', orderData);
            
            // Send order email
            await emailService.sendOrderEmail(
              orderData.userEmail, 
              orderData.username, 
              orderData.orderInfo
            );
            
            this.channel.ack(msg);
          } catch (error) {
            console.error('Error processing order email:', error);
            this.channel.nack(msg, false, false);
          }
        }
      });

      console.log('RabbitMQ connected and listening for order emails');
    } catch (error) {
      console.error('RabbitMQ connection failed:', error.message);
      // Retry after 5 seconds
      setTimeout(() => this.connect(), 5000);
    }
  }

  // Send a simple message (not used but available)
  async sendMessage(queue, message) {
    try {
      if (!this.channel) {
        console.log('RabbitMQ not connected');
        return;
      }
      
      await this.channel.sendToQueue(
        queue,
        Buffer.from(JSON.stringify(message)),
        { persistent: true }
      );
      
      console.log('Message sent to', queue);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  }

  // Close connection
  async close() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
    } catch (error) {
      console.error('Error closing RabbitMQ:', error);
    }
  }
}

module.exports = new UserRabbitMQ();