export interface IValidationError {
    field: string;
    message: string;
}


export default class AppError extends Error {
    readonly statusCode: number;
    readonly errors: IValidationError[] | undefined;

    constructor(
        statusCode: number,
        message: string,
        validationErrors?: IValidationError[]
    ) {
        super(message);

        this.name = 'AppError';
        this.statusCode = statusCode;
        this.errors = validationErrors;
    }
}
