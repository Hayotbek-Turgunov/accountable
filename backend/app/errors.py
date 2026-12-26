from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class FieldError(Exception):
    """A rule broken by one field's value. Returned as a 422 like any other validation error."""

    def __init__(self, field: str, message: str):
        self.field = field
        self.message = message


class NotFound(Exception):
    def __init__(self, what: str):
        self.what = what


class Unauthorized(Exception):
    """No token, or one that can't be trusted."""

    def __init__(self, message: str = "Sign in to continue"):
        self.message = message


class Unavailable(Exception):
    """Something the request depends on can't be reached right now. Not the person's fault, so not a 401."""

    def __init__(self, message: str):
        self.message = message


class Locked(Exception):
    def __init__(self, message: str):
        self.message = message


def _message(error: dict) -> str:
    if error.get("type") == "missing":
        return "This is required"
    message = str(error.get("msg", "This value isn't valid"))
    return message.removeprefix("Value error, ")


def install(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for error in exc.errors():
            loc = [part for part in error.get("loc", ()) if part not in ("body", "query", "path")]
            field = str(loc[0]) if loc else "form"
            errors.setdefault(field, _message(error))
        return JSONResponse(status_code=422, content={"detail": "Please check the form", "errors": errors})

    @app.exception_handler(FieldError)
    async def _field(_request: Request, exc: FieldError):
        return JSONResponse(
            status_code=422, content={"detail": "Please check the form", "errors": {exc.field: exc.message}}
        )

    @app.exception_handler(NotFound)
    async def _not_found(_request: Request, exc: NotFound):
        return JSONResponse(status_code=404, content={"detail": f"{exc.what} not found"})

    @app.exception_handler(Unauthorized)
    async def _unauthorized(_request: Request, exc: Unauthorized):
        return JSONResponse(status_code=401, content={"detail": exc.message}, headers={"WWW-Authenticate": "Bearer"})

    @app.exception_handler(Unavailable)
    async def _unavailable(_request: Request, exc: Unavailable):
        return JSONResponse(status_code=503, content={"detail": exc.message})

    @app.exception_handler(Locked)
    async def _locked(_request: Request, exc: Locked):
        return JSONResponse(status_code=409, content={"detail": exc.message})
