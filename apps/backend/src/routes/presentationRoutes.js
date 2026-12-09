import { Router } from 'express';
import { decisions, responses } from '../controllers/presentationController.js';
import { validate } from '../middlewares/validate.js';
import { comparisonBody } from '../validations/presentationValidation.js';

const router = Router();

router.post('/decisions', validate({ body: comparisonBody }), decisions);
router.post('/responses', validate({ body: comparisonBody }), responses);

export default router;
