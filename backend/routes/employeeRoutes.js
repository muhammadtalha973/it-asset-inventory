const express = require('express');
const c = require('../controllers/employeeController');

const router = express.Router();

router.get('/', c.listEmployees);
router.post('/', c.createEmployee);
router.get('/:id', c.getEmployee);
router.put('/:id', c.updateEmployee);
router.delete('/:id', c.deleteEmployee);

module.exports = router;
