import { Router } from 'express';
import { CategoryController } from './category.controller.js';

const router = Router();

router.get('/', CategoryController.listCategories);
router.post('/', CategoryController.createCategory);
router.patch('/:id', CategoryController.updateCategory);
router.delete('/:id', CategoryController.deleteCategory);

export default router;
