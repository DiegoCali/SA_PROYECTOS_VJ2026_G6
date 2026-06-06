export class ApiResponse<T> {
    constructor(
        public success: boolean,
        public data?: T,
        public error?: string,
        public statusCode?: number
    ) {}

    static success<T>(data: T, statusCode: number = 200): ApiResponse<T> {
        return new ApiResponse<T>(true, data, undefined, statusCode);
    }

    static error(message: string, statusCode: number = 500): ApiResponse<null> {
        return new ApiResponse<null>(false, undefined, message, statusCode);
    }
}