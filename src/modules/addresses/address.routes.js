import { Router } from 'express';
import { AddressController } from './address.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
} from './address.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', AddressController.listAddresses);
router.post('/', validate(createAddressSchema), AddressController.createAddress);
router.patch('/:id', validate(updateAddressSchema), AddressController.updateAddress);
router.delete('/:id', validate(addressIdParamSchema), AddressController.deleteAddress);

export default router;
