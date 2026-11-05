export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const notFound = (what) => new AppError(404, `${what} not found`);
