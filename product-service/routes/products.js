const express = require('express');
const Product = require('../models/Product');

const router = express.Router();

// Create a new product (simple)
router.post('/', async (req, res) => {
  try {
    const { name, price, description = '' } = req.body;
    if (!name || price == null) {
      return res.status(400).json({ error: 'name and price are required' });
    }

    const product = await Product.create({ name, price, description });
    return res.status(201).json(product);
  } catch (err) {
    console.error('Create product error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all products
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    return res.json(products);
  } catch (err) {
    console.error('List products error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get a product by id
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Not found' });
    return res.json(product);
  } catch (err) {
    return res.status(400).json({ error: 'Invalid id' });
  }
});

// Update a product
router.put('/:id', async (req, res) => {
  try {
    const { name, price, description } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (price !== undefined) update.price = price;
    if (description !== undefined) update.description = description;

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true }
    );
    if (!product) return res.status(404).json({ error: 'Not found' });
    return res.json(product);
  } catch (err) {
    return res.status(400).json({ error: 'Invalid id' });
  }
});

// Delete a product
router.delete('/:id', async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Not found' });
    return res.json({ message: 'Deleted' });
  } catch (err) {
    return res.status(400).json({ error: 'Invalid id' });
  }
});

module.exports = router;

