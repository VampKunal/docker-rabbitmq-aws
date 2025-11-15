const express = require('express');
const Order = require('../models/Order');
const rabbitmqService = require('../services/rabbitmqService');
const { verifyToken, checkOwnership } = require('../middleware/auth');

const router = express.Router();

// Simple validation functions
function validateOrderData(data) {
  const errors = [];
  
  if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
    errors.push('Items are required');
  } else {
    data.items.forEach((item, index) => {
      if (!item.productName) errors.push(`Item ${index + 1}: Product name required`);
      if (!item.quantity || item.quantity < 1) errors.push(`Item ${index + 1}: Valid quantity required`);
      if (!item.price || item.price < 0) errors.push(`Item ${index + 1}: Valid price required`);
    });
  }
  
  if (!data.shippingAddress) {
    errors.push('Shipping address is required');
  } else {
    const addr = data.shippingAddress;
    if (!addr.street) errors.push('Street address required');
    if (!addr.city) errors.push('City required');
    if (!addr.state) errors.push('State required');
    if (!addr.zipCode) errors.push('Zip code required');
    if (!addr.country) errors.push('Country required');
  }
  
  return errors;
}

// GET /api/orders - Get all orders with pagination
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const filter = {};
    if (req.query.userId) filter.userId = req.query.userId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
    
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    
    const total = await Order.countDocuments(filter);
    
    res.json({
      success: true,
      data: orders,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit
      }
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch orders',
      message: error.message
    });
  }
});

// GET /api/orders/:id - Get order by ID (authenticated users only)
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).lean();
    
    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }
    
    // Check if user owns this order
    if (order.userId.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        error: 'Access denied. You can only view your own orders.'
      });
    }
    
    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch order',
      message: error.message
    });
  }
});

// GET /api/orders/user/:userId - Get orders by user ID (user can only access their own orders)
router.get('/user/:userId', verifyToken, checkOwnership, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const orders = await Order.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    
    const total = await Order.countDocuments({ userId: req.params.userId });
    
    res.json({
      success: true,
      data: orders,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit
      }
    });
  } catch (error) {
    console.error('Error fetching user orders:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user orders',
      message: error.message
    });
  }
});

// POST /api/orders - Create new order (authenticated users only)
router.post('/', verifyToken, async (req, res) => {
  try {
    const validationErrors = validateOrderData(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validationErrors
      });
    }
    
    // Use authenticated user's ID
    const userId = req.user.userId;
    const { items, shippingAddress, notes } = req.body;
    
    // Calculate subtotals and total
    let totalAmount = 0;
    const processedItems = items.map(item => {
      const subtotal = item.quantity * item.price;
      totalAmount += subtotal;
      return {
        ...item,
        subtotal
      };
    });
    
    const orderData = {
      userId,
      items: processedItems,
      totalAmount,
      shippingAddress,
      notes
    };
    
    const order = new Order(orderData);
    await order.save();
    
    // Publish order created event
    try {
      await rabbitmqService.publishOrderCreated(order);
    } catch (msgError) {
      console.error('Failed to publish order created event:', msgError);
      // Don't fail the order creation if messaging fails
    }
    
    res.status(201).json({
      success: true,
      data: order,
      message: 'Order created successfully'
    });
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create order',
      message: error.message
    });
  }
});

// PUT /api/orders/:id - Update order (authenticated users only)
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const updateData = req.body;
    
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }
    
    // Check if user owns this order
    if (order.userId.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        error: 'Access denied. You can only modify your own orders.'
      });
    }
    
    // Track changes for messaging
    const changes = {};
    Object.keys(value).forEach(key => {
      if (JSON.stringify(order[key]) !== JSON.stringify(value[key])) {
        changes[key] = {
          old: order[key],
          new: value[key]
        };
      }
    });
    
    // Update order
    Object.assign(order, value);
    await order.save();
    
    // Publish order updated event if there are changes
    if (Object.keys(changes).length > 0) {
      try {
        await rabbitmqService.publishOrderUpdated(order, changes);
      } catch (msgError) {
        console.error('Failed to publish order updated event:', msgError);
      }
    }
    
    res.json({
      success: true,
      data: order,
      message: 'Order updated successfully'
    });
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update order',
      message: error.message
    });
  }
});

// DELETE /api/orders/:id - Cancel order (authenticated users only)
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }
    
    // Check if user owns this order
    if (order.userId.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        error: 'Access denied. You can only cancel your own orders.'
      });
    }
    
    if (order.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: 'Order is already cancelled'
      });
    }
    
    // Only allow cancellation of pending or confirmed orders
    if (!['pending', 'confirmed'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        error: 'Order cannot be cancelled in current status'
      });
    }
    
    order.status = 'cancelled';
    await order.save();
    
    // Publish order cancelled event
    try {
      await rabbitmqService.publishOrderCancelled(order);
    } catch (msgError) {
      console.error('Failed to publish order cancelled event:', msgError);
    }
    
    res.json({
      success: true,
      data: order,
      message: 'Order cancelled successfully'
    });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cancel order',
      message: error.message
    });
  }
});

// GET /api/orders/stats/overview - Get order statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const stats = await Order.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' }
        }
      }
    ]);
    
    const totalOrders = await Order.countDocuments();
    const totalRevenue = await Order.aggregate([
      { $match: { status: { $nin: ['cancelled'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    res.json({
      success: true,
      data: {
        statusBreakdown: stats,
        totalOrders,
        totalRevenue: totalRevenue[0]?.total || 0
      }
    });
  } catch (error) {
    console.error('Error fetching order stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch order statistics',
      message: error.message
    });
  }
});

module.exports = router;