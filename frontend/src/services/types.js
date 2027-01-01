/** @typedef {{id: string, name: string, salt: string, category: string, form: string, prescriptionRequired: boolean, price: number, stock: number, lowStock: number, expiry: string|null}} Product */
/** @typedef {{product: Product, quantity: number}} CartItem */
/** @typedef {{id: string, userId: string, medicineId: string, fileName: string, status: 'pending'|'approved'|'rejected', createdAt: string}} Prescription */
/** @typedef {{id: string, userId: string, total: number, note: string, status: 'placed'|'fulfilled'|'cancelled', createdAt: string, items?: Array}} Order */
/** @typedef {{token: string, user: {id: string, name: string, email: string, role: string}}} UserSession */
/** @template T @typedef {{items: T[], total: number, page: number, limit: number}} PaginatedResult */
/** @typedef {'medicines'|'suppliers'|'batches'|'prescriptions'|'orders'} Resource */
/**
 * @typedef {Object} PharmacyService
 * @property {(filters: Object, signal?: AbortSignal) => Promise<PaginatedResult<Product>>} catalog
 * @property {(id: string) => Promise<Product>} medicine
 * @property {(details: Object) => Promise<UserSession>} signIn
 * @property {(details: Object) => Promise<UserSession['user']>} register
 * @property {() => Promise<UserSession['user']>} session
 * @property {(resource: Resource, signal?: AbortSignal, page?: number) => Promise<*>} list
 * @property {(resource: Resource, id: string|null, values: Object) => Promise<*>} save
 * @property {(resource: Resource, id: string) => Promise<void>} remove
 * @property {(id: string) => Promise<Order>} order
 * @property {(id: string) => Promise<Blob>} prescriptionFile
 * @property {(signal?: AbortSignal) => Promise<{rows: Product[], name: string, date: string}>} lowStockReport
 * @property {() => Promise<Blob>} lowStockFile
 * @property {(file: File) => Promise<{created: number, rejected: number, errors: Array}>} importBatches
 */

export {};
