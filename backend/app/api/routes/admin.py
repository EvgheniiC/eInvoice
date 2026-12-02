from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin_token, require_admin_user
from app.db.models import Organization, Plan
from app.schemas.auth import OrgResponse, PlanInfo, SetPlanByEmailRequest, SetPlanRequest
from app.schemas.stats import AdminStatsResponse
from app.services.auth_service import AuthError, OrgContext, set_plan, set_plan_for_email
from app.services.host_status_service import safe_host_status
from app.services.quota_service import build_plan_info_for_org
from app.services.site_stats_service import load_admin_stats

router: APIRouter = APIRouter()


@router.get("/admin/stats", response_model=AdminStatsResponse)
def admin_stats(
    db: Session = Depends(get_db),
    _context: OrgContext = Depends(require_admin_user),
) -> AdminStatsResponse:
    stats: AdminStatsResponse = load_admin_stats(db)
    return stats.model_copy(update={"host": safe_host_status()})


def _response(db: Session, organization: Organization, role: str = "inhaber") -> OrgResponse:
    plan: Plan | None = db.get(Plan, organization.plan_id)
    if plan is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Tarif fehlt.")
    plan_info: PlanInfo = build_plan_info_for_org(db, organization.id, plan)
    return OrgResponse(
        organization_id=organization.id,
        name=organization.name,
        role=role,
        plan=plan_info,
        created_at=organization.created_at,
        history_enabled=organization.history_enabled,
        store_originals_enabled=organization.store_originals_enabled,
        tax_number=organization.tax_number,
        vat_id=organization.vat_id,
        iban=organization.iban,
        accountant_email=organization.accountant_email,
        invoice_contact_name=organization.invoice_contact_name,
        invoice_phone=organization.invoice_phone,
        invoice_email=organization.invoice_email,
        default_buyer_email=organization.default_buyer_email,
        default_buyer_reference=organization.default_buyer_reference,
    )


@router.post(
    "/admin/organizations/{organization_id}/plan",
    response_model=OrgResponse,
    dependencies=[Depends(require_admin_token)],
)
def admin_set_plan(
    organization_id: UUID,
    body: SetPlanRequest,
    db: Session = Depends(get_db),
) -> OrgResponse:
    try:
        organization: Organization = set_plan(
            db, organization_id=organization_id, plan_code=body.plan_code
        )
    except AuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return _response(db, organization)


@router.post(
    "/admin/plans",
    response_model=OrgResponse,
    dependencies=[Depends(require_admin_token)],
)
def admin_set_plan_by_email(
    body: SetPlanByEmailRequest,
    db: Session = Depends(get_db),
) -> OrgResponse:
    try:
        organization: Organization = set_plan_for_email(
            db, email=str(body.email), plan_code=body.plan_code
        )
    except AuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return _response(db, organization)
