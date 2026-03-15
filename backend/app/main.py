from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import v1_router
from app.config import settings


def create_app() -> FastAPI:
    application = FastAPI(
        title="ClinicBot API",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    origins = [o.strip() for o in settings.CORS_ORIGINS.split(",")]
    application.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(v1_router, prefix="/api/v1")

    @application.get("/health", tags=["health"])
    async def health_check():
        return {"status": "healthy"}

    return application


app = create_app()
