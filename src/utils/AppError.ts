export interface IValidationError {
    field: string;
    message: string;
}

export default class AppError extends Error {
    constructor(
        readonly statusCode: number,
        message: string,
        readonly errors?: IValidationError[]
    ) {
        super(message);
        this.name = 'AppError';
    }
}
