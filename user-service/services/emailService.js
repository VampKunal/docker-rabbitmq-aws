const nodemailer = require('nodemailer');

// Simple email service
class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: 'ethereal.user@ethereal.email',
        pass: 'ethereal.pass'
      }
    });
  }

  // Send welcome email
  async sendWelcomeEmail(userEmail, username) {
    try {
      const html = `
        <h2>Welcome ${username}!</h2>
        <p>Thank you for joining our platform.</p>
        <p>You can now start using our services.</p>
      `;

      const result = await this.transporter.sendMail({
        from: '"Your App" <noreply@yourapp.com>',
        to: userEmail,
        subject: 'Welcome!',
        html: html
      });

      console.log('Welcome email sent:', result.messageId);
      console.log('Preview:', nodemailer.getTestMessageUrl(result));
      return true;
    } catch (error) {
      console.log('Email error:', error.message);
      return false;
    }
  }

  // Send login notification
  async sendLoginAlert(userEmail, username) {
    try {
      const html = `
        <h2>Login Alert</h2>
        <p>Hi ${username},</p>
        <p>You just logged into your account at ${new Date().toLocaleString()}.</p>
        <p>If this wasn't you, please contact support.</p>
      `;

      const result = await this.transporter.sendMail({
        from: '"Your App Security" <security@yourapp.com>',
        to: userEmail,
        subject: 'Login Alert',
        html: html
      });

      console.log('Login alert sent:', result.messageId);
      console.log('Preview:', nodemailer.getTestMessageUrl(result));
      return true;
    } catch (error) {
      console.log('Email error:', error.message);
      return false;
    }
  }

  // Send order confirmation email
  async sendOrderEmail(userEmail, username, orderInfo) {
    try {
      const html = `
        <h2>Order Confirmation</h2>
        <p>Hi ${username},</p>
        <p>Your order has been ${orderInfo.status}!</p>
        <p><strong>Order Number:</strong> ${orderInfo.orderNumber}</p>
        <p><strong>Total Amount:</strong> $${orderInfo.totalAmount}</p>
        <p>Thank you for your order!</p>
      `;

      const result = await this.transporter.sendMail({
        from: '"Your App Orders" <orders@yourapp.com>',
        to: userEmail,
        subject: `Order ${orderInfo.status} - ${orderInfo.orderNumber}`,
        html: html
      });

      console.log('Order email sent:', result.messageId);
      console.log('Preview:', nodemailer.getTestMessageUrl(result));
      return true;
    } catch (error) {
      console.log('Email error:', error.message);
      return false;
    }
  }
}

module.exports = new EmailService();