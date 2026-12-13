const express = require('express');
const saleController = require('../controllers/saleController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { saleIdValidator, createSaleValidator } = require('../validators/saleValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', saleController.listSales);
router.get('/:id', saleIdValidator, validate, saleController.getSaleById);
router.post('/', createSaleValidator, validate, saleController.createSale);

module.exports = router;
