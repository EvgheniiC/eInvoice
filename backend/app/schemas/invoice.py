from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import ClassVar, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

DocumentType = Literal["invoice", "credit_note"]


class ApiModel(BaseModel):
    """Public API DTO. Serialized JSON always includes every declared field."""

    model_config: ClassVar[ConfigDict] = ConfigDict(
        json_schema_serialization_defaults_required=True,
    )


class ParseStatus(str, Enum):
    """High-level parse outcome for the uploaded invoice."""

    SUCCESS = "success"
    PARTIAL = "partial"
    ERROR = "error"
    NOT_IMPLEMENTED = "not_implemented"


class ValidationStatus(str, Enum):
    """EN 16931 / business validation outcome shown in the UI."""

    VALID = "valid"
    INVALID = "invalid"
    WARNING = "warning"
    NOT_CHECKED = "not_checked"


class PartyInfo(ApiModel):
    """Seller or buyer party information."""

    name: Optional[str] = None
    address: Optional[str] = None
    vat_id: Optional[str] = None
    iban: Optional[str] = None


class LineItem(ApiModel):
    """Single invoice line item for UI/export."""

    position: Optional[int] = None
    description: Optional[str] = None
    quantity: Optional[Decimal] = None
    unit: Optional[str] = None
    unit_price: Optional[Decimal] = None
    discount_percent: Optional[Decimal] = None
    discount_amount: Optional[Decimal] = None
    tax_rate: Optional[Decimal] = None
    net_amount: Optional[Decimal] = None
    gross_amount: Optional[Decimal] = None


class TaxBreakdown(ApiModel):
    """VAT rate with its taxable net amount and VAT amount."""

    rate: Decimal
    amount: Optional[Decimal] = None
    net: Optional[Decimal] = Field(
        default=None,
        description="Taxable amount for this VAT rate (BT-116).",
    )


class InvoiceTotals(ApiModel):
    """Invoice monetary totals."""

    net: Optional[Decimal] = None
    tax: Optional[Decimal] = None
    gross: Optional[Decimal] = None
    currency: Optional[str] = None
    allowance: Optional[Decimal] = None
    charge: Optional[Decimal] = None
    tax_breakdown: List[TaxBreakdown] = Field(default_factory=list)


class ValidationIssue(ApiModel):
    """Single validation warning or error for the user."""

    level: str = Field(description="error | warning | info")
    category: str = Field(
        default="business",
        description="schema | business | mismatch | info",
    )
    code: Optional[str] = None
    message: str
    explanation: Optional[str] = Field(
        default=None,
        description="Plain-language explanation of the issue and next action.",
    )
    bt_code: Optional[str] = Field(
        default=None,
        description="EN 16931 BT/BG identifier when known, e.g. BT-1.",
    )
    field: Optional[str] = Field(
        default=None,
        description="Parsed invoice field related to the issue, e.g. invoice_number.",
    )


class ValidationMeta(ApiModel):
    """Standard, profile, and engine information for the validation pass."""

    standard_version: Optional[str] = None
    profile: Optional[str] = None
    profile_id: Optional[str] = None
    engine: str = "business_rules"
    engine_version: Optional[str] = None
    scenarios_version: Optional[str] = None
    full_check_completed: bool = False


class MismatchField(ApiModel):
    """PDF vs XML field comparison result for ZUGFeRD."""

    field: str
    label: str
    xml_value: Optional[str] = None
    pdf_value: Optional[str] = None
    matched: bool


DuplicateMatchKind = Literal["file", "content"]


class EmbeddedDocument(ApiModel):
    """Supplier file embedded in the invoice XML.

    content_base64 is present on the live parse response only.
    Stored history and batch snapshots keep the name, type, and size.
    """

    filename: str
    media_type: str
    size_bytes: int
    content_base64: Optional[str] = None


class DuplicateMatch(ApiModel):
    """Prior processing of the same file or the same invoice key."""

    processed_at: datetime
    message: str
    match: DuplicateMatchKind
    history_id: UUID


class InvoiceParseResponse(ApiModel):
    """Normalized invoice DTO returned to the frontend."""

    status: ParseStatus
    message: str
    filename: str
    file_type: Optional[str] = None
    document_type: Optional[DocumentType] = Field(
        default=None,
        description="invoice | credit_note",
    )
    invoice_number: Optional[str] = None
    issue_date: Optional[str] = None
    due_date: Optional[str] = None
    vin: Optional[str] = None
    license_number: Optional[str] = None
    seller: Optional[PartyInfo] = None
    buyer: Optional[PartyInfo] = None
    totals: Optional[InvoiceTotals] = None
    line_items: List[LineItem] = Field(default_factory=list)
    payment_reference: Optional[str] = None
    validation_status: ValidationStatus = ValidationStatus.NOT_CHECKED
    validation_meta: ValidationMeta = Field(default_factory=ValidationMeta)
    validation_issues: List[ValidationIssue] = Field(default_factory=list)
    mismatch_warnings: List[str] = Field(default_factory=list)
    mismatch_fields: List[MismatchField] = Field(default_factory=list)
    next_steps: List[str] = Field(default_factory=list)
    embedded_documents: List[EmbeddedDocument] = Field(default_factory=list)
    duplicate: Optional[DuplicateMatch] = None
