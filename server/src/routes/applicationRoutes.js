const express = require('express');
const controller = require('../controllers/applicationController');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

// Express 5 forwards errors thrown in async handlers to the error handler,
// so the controllers need no try/catch wrappers.
router.get('/', controller.listApplications);
router.post('/', controller.createApplication);

// Must be declared before '/:id', otherwise "stats" would be read as an id.
router.get('/stats', controller.getStats);

router.get('/:id', validateObjectId, controller.getApplication);
router.patch('/:id', validateObjectId, controller.updateApplication);
router.delete('/:id', validateObjectId, controller.deleteApplication);

module.exports = router;
