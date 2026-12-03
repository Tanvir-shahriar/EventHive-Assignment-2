export interface IValidationError {
    field: string;
    message: string;
}

class AppError extends Error {
    readonly statusCode: number;
    readonly errors: IValidationError[] | undefined;

    constructor(statusCode: number, message: string, errors?: IValidationError[]) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
        this.errors = errors;
    }
}

export default AppError;
