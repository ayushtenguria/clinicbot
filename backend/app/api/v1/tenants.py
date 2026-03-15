import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import CurrentUser, DbSession, require_role
from app.models.user import User
from app.schemas.tenant import SignupResponse, TenantCreate, TenantResponse, TenantUpdate
from app.services.auth_service import create_tokens
from app.services.tenant_service import create_tenant, get_tenant, update_tenant

router = APIRouter()


@router.post("/", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
async def register_tenant(body: TenantCreate, db: DbSession):
    tenant, admin_user = await create_tenant(db, body)
    tokens = create_tokens(admin_user)
    return SignupResponse(
        tenant=tenant,
        user=admin_user,
        access_token=tokens.access_token,
        refresh_token=tokens.refresh_token,
    )


@router.get("/me", response_model=TenantResponse)
async def get_my_tenant(
    current_user: CurrentUser,
    db: DbSession,
):
    """Get the current user's tenant."""
    if not current_user.tenant_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No tenant associated")
    tenant = await get_tenant(db, current_user.tenant_id)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    return tenant


@router.get("/{tenant_id}", response_model=TenantResponse)
async def get_tenant_detail(
    tenant_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    if current_user.role != "super_admin" and current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    tenant = await get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    return tenant


@router.put("/{tenant_id}", response_model=TenantResponse)
async def update_tenant_detail(
    tenant_id: uuid.UUID,
    body: TenantUpdate,
    current_user: Annotated[User, Depends(require_role("super_admin", "clinic_admin"))],
    db: DbSession,
):
    if current_user.role != "super_admin" and current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    tenant = await update_tenant(db, tenant_id, body)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    return tenant
