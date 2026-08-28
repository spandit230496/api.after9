import { Router } from 'express';
import { ProductController } from './product.controller.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  listProductsSchema,
  searchProductsSchema,
  productIdParamSchema,
} from './product.validation.js';

const router = Router();

router.get('/search', validate(searchProductsSchema), ProductController.searchProducts);
router.get('/', validate(listProductsSchema), ProductController.listProducts);
router.get('/:id', validate(productIdParamSchema), ProductController.getProductById);

router.post('/', ProductController.createProduct);
router.patch('/:id', ProductController.updateProduct);
router.delete('/:id', ProductController.deleteProduct);

export default router;
