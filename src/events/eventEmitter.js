import EventEmitter from 'events';

class AppEventEmitter extends EventEmitter {}

export const eventEmitter = new AppEventEmitter();

export const EVENTS = {
  ORDER_CREATED: 'order:created',
  ORDER_CONFIRMED: 'order:confirmed',
  ORDER_PACKED: 'order:packed',
  ORDER_ASSIGNED: 'order:assigned',
  ORDER_OUT_FOR_DELIVERY: 'order:out_for_delivery',
  ORDER_ARRIVED: 'order:arrived',
  ORDER_DELIVERED: 'order:delivered',
  ORDER_CANCELLED: 'order:cancelled',
  ORDER_RETURNED: 'order:returned',
  
  RIDER_LOCATION_UPDATED: 'rider:location_updated',
  
  INSPECTION_STARTED: 'inspection:started',
  INSPECTION_ITEM_ACCEPTED: 'inspection:item_accepted',
  INSPECTION_ITEM_REJECTED: 'inspection:item_rejected',
  INSPECTION_COMPLETED: 'inspection:completed',

  PAYMENT_SUCCESS: 'payment:success',
  PAYMENT_FAILED: 'payment:failed',
  REFUND_PROCESSED: 'payment:refund_processed',
};
